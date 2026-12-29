"""Fetch -> validate -> compare -> snapshot. A failed series keeps its last verified version; nothing is ever invented.

usage: python pipeline/refresh.py --previous DIR --out DIR [--force]
"""
import argparse, csv, datetime as dt, gzip, io, json, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import pandas as pd
from common import FetchError, ROOT, fetch, fetch_json, gz_bytes, registry, sha256, write_json
from validate import check, compare_versions

WB = "https://api.worldbank.org/v2"
SCHEMA = 1
MINIMUM = 100  # a first run with fewer valid indicators is refused
NOW = dt.datetime.now(dt.timezone.utc)
# World Bank economies that are not UN member or observer states. A neutral label, not a political determination.
TERRITORIES = set("ABW ASM BMU CHI CUW CYM FRO GIB GRL GUM HKG IMN MAC MAF MNP NCL PRI PYF SXM TCA VGB VIR XKX TWN".split())
EU_GEO = {"EL": "GRC", "UK": "GBR"}  # Eurostat's own codes; every other country uses ISO 3166-1 alpha-2
WHO_LICENSE = "CC BY-NC-SA 3.0 IGO"


def clean(t):
    return re.sub(r"\s+", " ", (t or "")).strip()


def entities():
    raw = fetch_json(f"{WB}/country?format=json&per_page=500")[1]
    out = {}
    for c in raw:
        agg = c["region"]["id"] == "NA"
        out[c["id"]] = {"code": c["id"], "iso2": c["iso2Code"], "name": clean(c["name"]),
                        "type": "aggregate" if agg else ("territory" if c["id"] in TERRITORIES else "country"),
                        "region": None if agg else c["region"]["id"], "income": None if agg else c["incomeLevel"]["id"],
                        "region_name": None if agg else clean(c["region"]["value"]),
                        "income_name": None if agg else clean(c["incomeLevel"]["value"]),
                        "capital": clean(c.get("capitalCity")) or None,
                        "lat": float(c["latitude"]) if c.get("latitude") else None,
                        "lon": float(c["longitude"]) if c.get("longitude") else None}
    if sum(e["type"] != "aggregate" for e in out.values()) < 190:
        raise FetchError("country list is incomplete")
    regions = {e["region"]: e["region_name"] for e in out.values() if e["region"]}
    incomes = {e["income"]: e["income_name"] for e in out.values() if e["income"]}
    for code, e in out.items():
        if e["type"] == "aggregate":
            e["group"] = ("world" if code == "WLD" else "region" if code in regions else "income" if code in incomes else "other")
    return out


WB_DB = {"wdi": 2, "hnp": 16}


def wb_version(db):
    return fetch_json(f"{WB}/country/WLD/indicator/SP.POP.TOTL?format=json&per_page=1&source={WB_DB[db]}")[0].get("lastupdated")


def wb_series(ind, ents):
    db = WB_DB[ind["source"]]
    rows, page, pages, info = [], 1, 1, {}
    while page <= pages:
        d = fetch_json(f"{WB}/country/all/indicator/{ind['code']}?format=json&per_page=20000&page={page}&source={db}")
        if len(d) < 2 or d[1] is None:
            raise FetchError(f"no data for {ind['code']}: {json.dumps(d)[:160]}")
        info, pages = d[0], d[0]["pages"]
        for o in d[1]:
            code = o["countryiso3code"] or {e["iso2"]: c for c, e in ents.items()}.get(o["country"]["id"], "")
            if o["value"] is not None and code:
                rows.append((code, int(o["date"]), float(o["value"])))
        page += 1
    m = fetch_json(f"{WB}/sources/{db}/series/{ind['code']}/metadata?format=json")
    md = {x["id"].replace("_", "").replace(" ", "").lower(): clean(x["value"]) for x in m["source"][0]["concept"][0]["variable"][0]["metatype"]}
    name = md.get("indicatorname", "")
    lic = md.get("licensetype", "")
    meta = {"official_name": name, "definition": md.get("longdefinition") or md.get("shortdefinition", ""),
            "aggregation": md.get("aggregationmethod", ""), "limitations": md.get("limitationsandexceptions", ""),
            "method": md.get("statisticalconceptandmethodology", ""), "relevance": md.get("developmentrelevance", ""),
            "original_source": md.get("source", ""), "periodicity": md.get("periodicity", "Annual"), "license": lic,
            "release": info.get("lastupdated"), "source_url": f"https://data.worldbank.org/indicator/{ind['code']}" if db == 2 else "https://databank.worldbank.org/source/health-nutrition-and-population-statistics"}
    return rows, meta


def base_year_unit(unit, official):
    """Copy the price base year out of the official name, so a rebasing shows up as a unit change."""
    m = re.search(r"constant (\d{4})(?: US\$| international \$)?", official)
    unit = unit.replace("constant ", f"constant {m[1]} ") if m and unit.startswith("constant ") else unit
    m = re.search(r"\$(\d+(?:\.\d+)?) a day \((\d{4}) PPP\)", official)
    return f"{unit}, living below ${m[1]} a day ({m[2]} PPP)" if m else unit


def who_names():
    return {i["IndicatorCode"]: clean(i["IndicatorName"]) for i in fetch_json("https://ghoapi.azureedge.net/api/Indicator")["value"]}


def who_series(ind, ents, names):
    """One WHO Global Health Observatory indicator. The registry names the exact sex and age group, and any other row is ignored."""
    code, *dims = ind["code"].split(";")
    body = fetch_json(f"https://ghoapi.azureedge.net/api/{code}", timeout=180)
    want, rows, ci, seen, dates, others = set(dims), [], {}, set(), [], {}
    for o in body["value"]:
        got = {o[k] for k in ("Dim1", "Dim2", "Dim3") if o.get(k)}
        if got != want:
            others[tuple(sorted(got))] = others.get(tuple(sorted(got)), 0) + 1
            continue
        code3 = o["SpatialDim"] if o["SpatialDimType"] == "COUNTRY" else "WLD" if o["SpatialDimType"] == "GLOBAL" else None
        if code3 not in ents or o["NumericValue"] is None or o.get("TimeDimType") != "YEAR":
            continue
        k = (code3, int(o["TimeDim"]))
        if k in seen:
            raise ValueError(f"{code}: more than one value for {k}")
        seen.add(k); rows.append((*k, float(o["NumericValue"]))); dates.append(o["Date"][:10])
        lo, hi = o.get("Low"), o.get("High")
        if lo is not None and hi is not None and lo <= o["NumericValue"] <= hi and hi > lo:
            ci[k] = (float(lo), float(hi))
    if not rows:
        raise ValueError(f"{code}: no rows for {sorted(want)}; the source has {sorted(others.items(), key=lambda x: -x[1])[:8]}")
    return rows, {"official_name": names.get(code, code), "definition": "", "aggregation": "World values are WHO's own estimates. WHO regions are not shown, because they differ from the World Bank regions used here.",
                  "limitations": "", "method": "", "relevance": "", "original_source": "World Health Organization, Global Health Observatory", "periodicity": "Varies by indicator",
                  "license": WHO_LICENSE, "release": max(dates), "source_url": f"https://ghoapi.azureedge.net/api/{code}", "_ci": ci,
                  "interval": "WHO uncertainty interval, as published" if ci else ""}


def jsonstat(d):
    """Yield (coordinates, value, flag) from a JSON-stat 2.0 cube."""
    ids, size = d["id"], d["size"]
    labels = {i: sorted(d["dimension"][i]["category"]["index"], key=d["dimension"][i]["category"]["index"].get) for i in ids}
    for k, v in d["value"].items():
        n, c = int(k), {}
        for i, z in zip(reversed(ids), reversed(size)):
            c[i] = labels[i][n % z]; n //= z
        yield c, v, d.get("status", {}).get(k, "")


def eu_series(ind, ents):
    ds, *dims = ind["code"].split(";")
    iso = {e["iso2"]: c for c, e in ents.items() if e["type"] != "aggregate"}
    d = fetch_json(f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{ds}?format=JSON&lang=EN&" + "&".join(dims), timeout=180)
    free = [i for i, z in zip(d["id"], d["size"]) if z > 1 and i not in ("geo", "time")]
    if free:
        raise ValueError(f"{ds}: dimensions left open: " + "; ".join(f"{i}={list(d['dimension'][i]['category']['label'].items())[:12]}" for i in free))
    rows, low = [], 0
    for c, v, flag in jsonstat(d):
        geo = EU_GEO.get(c["geo"]) or iso.get(c["geo"])
        if "u" in flag:  # Eurostat marks these as low reliability
            low += 1; continue
        if geo and v is not None:
            rows.append((geo, int(c["time"][:4]), float(v)))
    note = " ".join(x for x in (d.get("extension", {}).get("description", ""),) if x)
    return rows, {"official_name": clean(d["label"]), "definition": "", "aggregation": "European Union totals are not shown.", "limitations": f"Covers European countries only. {low} values that Eurostat marks as low reliability are left out.",
                  "method": note, "relevance": "", "original_source": "Eurostat", "periodicity": "Annual or by survey round", "license": "CC BY 4.0", "release": d["updated"][:10],
                  "source_url": f"https://ec.europa.eu/eurostat/databrowser/view/{ds}/default/table"}


def withhold(iid, rows, rules):
    """Set aside values that break a documented plausibility rule. They are listed publicly with the source's own number."""
    keep, held = [], []
    for e, y, v in rows:
        r = next((r for r in rules if iid in r["indicators"] and (v > r.get("above", float("inf")) or v < r.get("below", float("-inf")))), None)
        if r:
            held.append({"entity": e, "year": y, "source_value": v, "reason": r["reason"]})
        else:
            keep.append((e, y, v))
    return keep, held


def partial_groups(rows, meta, ents, weight):
    """Set aside group values that rest on too few countries.

    A source may average only the countries that have already reported. When a big economy is still missing, the group value
    jumps although nothing changed. Test, for each of the last six years: the countries with data hold less than 80% of the
    population held by those of the best earlier year, and the world value moves by more than 10%. From there on, group values are withheld.
    """
    if meta["source"] == "who" or meta["kind"] not in ("share", "ratio", "rate", "balance") or not weight:
        return rows, []
    agg = {c for c, e in ents.items() if e["type"] == "aggregate"}; cover, world = {}, {}
    for e, y, v in rows:
        if e == "WLD":
            world[y] = v
        elif e not in agg:
            cover[y] = cover.get(y, 0) + weight.get(e, 0)
    if not world or not cover:
        return rows, []
    last, cut = max(max(world), max(cover)), None
    for y in range(last - 5, last + 1):
        best = max((w for k, w in cover.items() if y - 10 <= k < y), default=0)
        if y in world and y - 1 in world and best and cover.get(y, 0) < 0.8 * best and abs(world[y] - world[y - 1]) > 0.1 * max(abs(world[y - 1]), 1):
            cut = y; break
    if cut is None:
        return rows, []
    why = "Group value from too few countries. Populous countries had not reported this year, so the figure is not comparable with earlier years."
    return [r for r in rows if not (r[0] in agg and r[1] >= cut)], [{"entity": e, "year": y, "source_value": v, "reason": why} for e, y, v in rows if e in agg and y >= cut]


def read_snapshot(d):
    d = Path(d) if d else None
    if not d or not (d / "manifest.json").exists():
        return None
    man = json.loads((d / "manifest.json").read_text())
    blob = (d / "observations.csv.gz").read_bytes()
    if sha256(blob) != man["files"]["observations.csv.gz"]:
        raise SystemExit("previous snapshot failed its integrity check")
    obs = {}
    for r in csv.DictReader(io.StringIO(gzip.decompress(blob).decode())):
        obs.setdefault(r["indicator"], {})[(r["entity"], int(r["year"]))] = float(r["value"])
    ci = {}
    if (d / "intervals.csv.gz").exists():
        for r in csv.DictReader(io.StringIO(gzip.decompress((d / "intervals.csv.gz").read_bytes()).decode())):
            ci.setdefault(r["indicator"], {})[(r["entity"], int(r["year"]))] = (float(r["low"]), float(r["high"]))
    return {"manifest": man, "obs": obs, "ci": ci, "catalog": {c["id"]: c for c in json.loads((d / "catalog.json").read_text())},
            "entities": json.loads((d / "entities.json").read_text()), "validation": json.loads((d / "validation.json").read_text())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--previous"); ap.add_argument("--out", required=True); ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    reg, prev, stamp = registry(), read_snapshot(a.previous), NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    reg_hash = sha256(b"".join((ROOT / f).read_bytes() for f in ("registry/indicators.tsv", "registry/data-rules.json", "pipeline/refresh.py", "pipeline/validate.py")))[:16]
    log = []
    try:
        ents = entities()
    except FetchError as e:
        if not prev:
            raise
        log.append(f"country list unavailable, kept previous: {e}"); ents = prev["entities"]
    results, versions = {}, {}
    old_versions = prev["manifest"].get("source_versions", {}) if prev else {}
    same_registry = prev and prev["manifest"].get("registry_hash") == reg_hash and not a.force
    def guarded(fn):
        def one(ind):
            try:
                return ind["id"], fn(ind)
            except (FetchError, KeyError, IndexError, ValueError, TypeError) as e:
                return ind["id"], f"{type(e).__name__}: {e}"
        return one
    for db in WB_DB:
        try:
            versions[db] = wb_version(db)
            if same_registry and versions[db] == old_versions.get(db):
                log.append(f"{db} unchanged ({versions[db]})")
            else:
                with ThreadPoolExecutor(5) as ex:
                    results.update(ex.map(guarded(lambda i: wb_series(i, ents)), [r for r in reg if r["source"] == db]))
        except FetchError as e:
            log.append(f"{db} unavailable: {e}")
    # WHO and Eurostat publish no single release number. They are read once a week (Monday) or when the registry changes.
    if not same_registry or NOW.weekday() == 0:
        try:
            names = who_names()
            with ThreadPoolExecutor(4) as ex:
                results.update(ex.map(guarded(lambda i: who_series(i, ents, names)), [r for r in reg if r["source"] == "who"]))
            versions["who"] = stamp[:10]
        except (FetchError, KeyError) as e:
            log.append(f"who unavailable: {e}")
        with ThreadPoolExecutor(2) as ex:
            results.update(ex.map(guarded(lambda i: eu_series(i, ents)), [r for r in reg if r["source"] == "eurostat"]))
        versions["eurostat"] = stamp[:10]
    else:
        log.append("who and eurostat: next check on Monday")
    rules = json.loads((ROOT / "registry/data-rules.json").read_text())["rules"]
    if prev and not results:
        print("\n".join(log)); print("NO_CHANGE")
        return
    approved = json.loads((ROOT / "registry/approved-changes.json").read_text())
    obs, cis, catalog, validation, quarantine, updates = {}, {}, [], {}, [], []
    def latest(iid):
        r = results.get(iid)
        rows = r[0] if isinstance(r, tuple) else [(e, y, v) for (e, y), v in prev["obs"].get(iid, {}).items()] if prev else []
        return {e: v for e, y, v in sorted(rows, key=lambda r: r[1]) if ents.get(e, {}).get("type") != "aggregate"}
    weight = latest("population-total")
    for ind in reg:
        iid, r = ind["id"], results.get(ind["id"])
        old = prev["obs"].get(iid) if prev else None
        old_meta = prev["catalog"].get(iid) if prev else None
        reasons = []
        if isinstance(r, tuple):
            rows, meta = r; ci = meta.pop("_ci", {})
            meta = {**{k: ind[k] for k in ("id", "source", "code", "topics", "title", "kind", "decimals", "adj", "num", "den", "est")},
                    "unit": base_year_unit(ind["unit"], meta["official_name"]), **meta}
            rows, held = withhold(ind["id"], rows, rules)
            res = check(rows, meta, ents.keys(), NOW.year)
            if not res["errors"]:
                rows, partial = partial_groups(rows, meta, ents, weight); held += partial
            res["withheld"] = held
            new = {(e, y): v for e, y, v in rows}
            reasons = list(res["errors"])
            diff, summary = compare_versions(old, new, old_meta, meta) if not reasons else ([], {})
            if diff and approved.get(iid) != meta.get("release"):
                reasons += diff
            if not reasons:
                countries = [k for k in new if ents[k[0]]["type"] != "aggregate"]
                yrs = [y for _, y in new]
                meta.update(retrieved=stamp, first_year=min(yrs), last_year=max(yrs), n_obs=len(new), n_countries=len({c for c, _ in countries}),
                            median_latest=int(pd.Series({c: y for c, y in sorted(countries)}).median()) if countries else None)
                obs[iid] = new; cis[iid] = {k: v for k, v in ci.items() if k in new}; meta["n_intervals"] = len(cis[iid]); catalog.append(meta); validation[iid] = {**res, "checked": stamp, "change": summary}
                if any(summary.values()):
                    updates.append({"id": iid, **summary})
                continue
        elif isinstance(r, str):
            reasons = [r]
        if reasons:
            quarantine.append({"id": iid, "code": ind["code"], "source": ind["source"], "title": ind["title"], "reasons": reasons, "at": stamp, "kept_previous": bool(old)})
        if old:
            obs[iid] = old; cis[iid] = prev["ci"].get(iid, {}); catalog.append(old_meta); validation[iid] = prev["validation"].get(iid, {})
    if len(catalog) < (0.9 * len(prev["catalog"]) if prev else MINIMUM):
        print("\n".join(log)); print(json.dumps(quarantine, indent=1)[:6000])
        raise SystemExit(f"only {len(catalog)} indicators passed; refusing to publish")
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    buf = io.StringIO(); w = csv.writer(buf, lineterminator="\n"); w.writerow(["indicator", "entity", "year", "value"])
    for iid in sorted(obs):
        for (e, y), v in sorted(obs[iid].items()):
            w.writerow([iid, e, y, repr(v)])
    blob = gz_bytes(buf.getvalue().encode()); (out / "observations.csv.gz").write_bytes(blob)
    buf = io.StringIO(); w = csv.writer(buf, lineterminator="\n"); w.writerow(["indicator", "entity", "year", "low", "high"])
    for iid in sorted(cis):
        for (e, y), (lo, hi) in sorted(cis[iid].items()):
            w.writerow([iid, e, y, repr(lo), repr(hi)])
    (out / "intervals.csv.gz").write_bytes(gz_bytes(buf.getvalue().encode()))
    write_json(out / "entities.json", ents, 1); write_json(out / "catalog.json", catalog, 1)
    write_json(out / "validation.json", validation, 1); write_json(out / "quarantine.json", quarantine, 1)
    version = NOW.strftime("%Y.%m.%d.%H%M")
    hist = (prev["manifest"].get("history", []) if prev else [])[-60:]
    hist.append({"version": version, "at": stamp, "changed": len(updates), "added": sum(u["added"] for u in updates), "revised": sum(u["revised"] for u in updates),
                 "removed": sum(u["removed"] for u in updates), "quarantined": len(quarantine), "sources": sorted({c["source"] for c in catalog if c["id"] in {u["id"] for u in updates}})})
    write_json(out / "manifest.json", {"schema": SCHEMA, "version": version, "created": stamp, "registry_hash": reg_hash,
        "source_versions": {**old_versions, **versions}, "n_indicators": len(catalog), "n_observations": sum(map(len, obs.values())),
        "files": {f: sha256((out / f).read_bytes()) for f in ("observations.csv.gz", "intervals.csv.gz", "entities.json", "catalog.json", "validation.json", "quarantine.json")}, "history": hist}, 1)
    print("\n".join(log)); print(f"{version}: {len(catalog)} indicators, {sum(map(len, obs.values()))} observations, {len(quarantine)} quarantined")
    for q in quarantine:
        print(" -", q["id"], q["code"], "|", "; ".join(q["reasons"])[:220])


if __name__ == "__main__":
    main()
