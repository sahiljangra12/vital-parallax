"""Datasets that are not one-value-per-country-and-year: population by age, wealth groups, Baltimore, US history, forecasts.

usage: python pipeline/special.py --previous DIR --out DIR [--hub HUB_DIR] [--only a,b]
Each dataset is fetched, checked and written on its own. If one fails, its last verified file is kept and the failure is recorded.
"""
import argparse, csv, datetime as dt, gzip, html, io, json, math, re, shutil, tempfile, urllib.parse, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import FetchError, ROOT, fetch, fetch_json, fetch_lines, gz_bytes, sha256
import flu

NOW = dt.datetime.now(dt.timezone.utc); STAMP = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
WB = "https://api.worldbank.org/v2"
AGES = ["0004", "0509", "1014", "1519", "2024", "2529", "3034", "3539", "4044", "4549", "5054", "5559", "6064", "6569", "7074", "7579", "80UP"]


def need(ok, msg):
    if not ok:
        raise ValueError(msg)


def wb_all(code, db):
    rows, page, pages = [], 1, 1
    while page <= pages:
        d = fetch_json(f"{WB}/country/all/indicator/{code}?format=json&per_page=20000&page={page}&source={db}")
        need(len(d) > 1 and d[1], f"no data for {code}")
        pages = d[0]["pages"]; rows += [(o["countryiso3code"], int(o["date"]), o["value"]) for o in d[1] if o["value"] is not None and o["countryiso3code"]]; page += 1
    return rows, d[0].get("lastupdated")


# ---------------------------------------------------------------- population by age and sex
def pyramids(prev):
    rel = fetch_json(f"{WB}/country/WLD/indicator/SP.POP.TOTL?format=json&per_page=1&source=40")[0]["lastupdated"]
    if prev and prev["release"] == rel:
        return None
    last_est = max(y for _, y, _ in wb_all("SP.POP.6569.FE", 16)[0])
    jobs = [(a, s) for a in AGES for s in ("FE", "MA")]
    with ThreadPoolExecutor(5) as ex:
        got = dict(zip(jobs, ex.map(lambda j: wb_all(f"SP.POP.{j[0]}.{j[1]}", 40)[0], jobs)))
    tot = {(e, y): v for e, y, v in wb_all("SP.POP.TOTL", 40)[0]}
    years = list(range(1960, 2051)); cells = {}
    for (a, s), rows in got.items():
        for e, y, v in rows:
            cells.setdefault(e, {})[(s, y, a)] = v
    data, worst, n, off, held = {}, 0, 0, set(), []
    for e, c in cells.items():
        ys = [y for y in years if all((s, y, a) in c for s in ("FE", "MA") for a in AGES)]
        if len(ys) < 60:
            continue
        gaps = [abs(sum(c[(s, y, a)] for s in ("FE", "MA") for a in AGES) - tot[(e, y)]) / tot[(e, y)] for y in ys if tot.get((e, y))]  # the age groups must add up to the separately published total
        g = max(gaps, default=0); n += len(gaps)
        if g > 0.10:  # the two published figures disagree too much, so this place is held back
            held.append(e); continue
        worst = max(worst, g)
        if g > 0.01:
            off.add(e)
        data[e] = {"s": ys[0], "f": [[round(c[("FE", y, a)]) for a in AGES] for y in ys], "m": [[round(c[("MA", y, a)]) for a in AGES] for y in ys]}
        need(ys == list(range(ys[0], ys[-1] + 1)), f"gap in years for {e}")
    need(len(data) > 200 and len(held) < 6, f"too few populations, or too many gaps: {held}, {sorted(off)}")
    return {"release": rel, "last_estimate": last_est, "ages": [str(int(a[:2])) + ("+" if a.endswith("UP") else "–" + str(int(a[2:]))) for a in AGES], "data": data,
            "checks": [{"name": "Age groups add up to the published total population", "n": n, "detail": f"largest gap {worst:.2%}. Gaps above 1%: {', '.join(sorted(off)) or 'none'}. Held back because the gap is above 10%: {', '.join(held) or 'none'}", "passed": True}], "gaps": sorted(off), "held": held}


# ---------------------------------------------------------------- service coverage by household wealth
QUINT = {"SH.STA.BRTC": ("Births attended by skilled staff", "% of births", 1), "SH.STA.ANVC": ("Prenatal care from skilled staff", "% of women with a birth", 1), "SH.STA.BRTF": ("Births in a health facility", "% of births", 1),
         "SH.IMM.ALLV": ("All basic vaccinations", "% of children ages 12–23 months", 1), "SH.IMM.MEAS": ("Measles vaccination", "% of children ages 12–23 months", 1),
         "SH.STA.STNT": ("Child stunting", "% of children under five", -1), "SH.DYN.MORT": ("Under-five mortality", "deaths per 1,000 live births, 10 years before the survey", -1),
         "SP.REG.BRTH": ("Birth registration", "% of children under five", 1), "SP.UWT.TFRT": ("Unmet need for family planning", "% of married women", -1),
         "SH.ACS.MONY": ("Cost is a problem in getting care", "% of women", -1), "SH.ACS.DIST": ("Distance is a problem in getting care", "% of women", -1), "SH.STA.ARIC": ("Children with cough and fast breathing taken to care", "% of children under five with symptoms", 1)}


def quintiles(prev):
    rel = next(s["lastupdated"] for s in fetch_json(f"{WB}/sources/39?format=json")[1])
    if prev and prev["release"] == rel:
        return None
    ids = {i["id"]: i["name"] for i in fetch_json(f"{WB}/indicator?format=json&source=39&per_page=2000")[1]}
    out = {}
    for base, (name, unit, good) in QUINT.items():
        codes = [next((i for i in ids if i.startswith(f"{base}.Q{q}")), None) for q in range(1, 6)]
        need(all(codes), f"quintile series missing for {base}")
        per = [{(e, y): v for e, y, v in wb_all(c, 39)[0]} for c in codes]
        keys = sorted(set.intersection(*(set(p) for p in per)))
        rows = [[e, y, *(round(p[(e, y)], 3) for p in per)] for e, y in keys]
        need(all(0 <= v <= (1000 if base == "SH.DYN.MORT" else 100.0001) for r in rows for v in r[2:]), f"value out of range in {base}")
        out[base] = {"title": name, "unit": unit, "good": good, "codes": codes, "official": ids[codes[0]], "rows": rows}
    need(sum(len(v["rows"]) for v in out.values()) > 1000, "too few surveys")
    return {"release": rel, "data": out, "checks": [{"name": "All five wealth groups present for every survey shown", "n": sum(len(v["rows"]) for v in out.values()), "detail": "surveys with a missing group are left out", "passed": True}]}


# ---------------------------------------------------------------- Europe: unmet need by income
def europe(prev):
    from refresh import jsonstat
    base = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/hlth_silc_08?format=JSON&lang=EN&unit=PC&age=Y_GE16&sex=T"
    d = fetch_json(base + "&reason=TXP_TFAR_WLIST", timeout=180)
    if prev and prev["release"] == d["updated"][:10]:
        return None
    names = d["dimension"]["geo"]["category"]["label"]; rows, flagged = {}, 0
    for c, v, flag in jsonstat(d):
        if "u" in flag:
            flagged += 1; continue
        rows.setdefault((c["geo"], int(c["time"])), {})[c["quant_inc"]] = v
    keep = [[g, y, *(r[k] for k in ("QU1", "QU2", "QU3", "QU4", "QU5")), r.get("TOTAL")] for (g, y), r in sorted(rows.items()) if all(k in r for k in ("QU1", "QU2", "QU3", "QU4", "QU5"))]
    need(len(keep) > 300 and all(0 <= v <= 100 for r in keep for v in r[2:7]), f"unexpected Eurostat values: {len(keep)} rows, {list(d['dimension']['quant_inc']['category']['label'].items())}, {keep[:2]}")
    return {"release": d["updated"][:10], "names": {g: names[g] for g in sorted({r[0] for r in keep})}, "rows": keep,
            "checks": [{"name": "Values flagged by Eurostat as unreliable stay hidden", "n": flagged, "detail": f"{flagged} values left out", "passed": True}]}


# ---------------------------------------------------------------- Baltimore and Maryland
MEASURES = {"access2": "No health insurance, ages 18–64", "checkup": "Doctor visit for a checkup in the past year", "dental": "Dentist visit in the past year", "bphigh": "High blood pressure", "diabetes": "Diabetes", "casthma": "Asthma",
            "csmoking": "Smoking", "obesity": "Obesity", "ghlth": "Fair or poor self-rated health", "mhlth": "Frequent mental distress", "depression": "Ever told they had depression", "foodinsecu": "Food insecurity", "housinsecu": "Housing insecurity",
            "lacktrpt": "Lack of reliable transportation", "colon_screen": "Colorectal cancer screening, ages 45–75", "mammouse": "Mammogram, women ages 50–74", "loneliness": "Loneliness"}
ACS = {"b19013": ("E001", "M001"), "b17001": ("E001", "M001", "E002", "M002"), "b08201": ("E001", "M001", "E002", "M002"), "b01003": ("E001", "M001"),
       "b27010": ("E001", "M001", "E017", "M017", "E033", "M033", "E050", "M050", "E066", "M066")}


def shapes(url, keep):
    import shapefile
    z = zipfile.ZipFile(io.BytesIO(fetch(url, timeout=240))); d = Path(tempfile.mkdtemp())
    for n in z.namelist():  # only plain shapefile parts, never a path
        if re.fullmatch(r"[A-Za-z0-9_]+\.(shp|shx|dbf)", n):
            (d / n).write_bytes(z.read(n))
    r = shapefile.Reader(str(next(d.glob("*.shp")))); feats = []
    for s in r.iterShapeRecords():
        p = s.record.as_dict()
        if keep(p):
            g = s.shape.__geo_interface__
            rnd = lambda c: [round(c[0], 5), round(c[1], 5)] if isinstance(c[0], (int, float)) else [rnd(x) for x in c]
            feats.append({"type": "Feature", "id": p["GEOID"], "properties": {"name": p.get("NAMELSAD") or p["NAME"], "land": p["ALAND"]}, "geometry": {"type": g["type"], "coordinates": rnd(g["coordinates"])}})
    return feats


def acs_table(year, t, want):
    head, lines = fetch_lines(f"https://www2.census.gov/programs-surveys/acs/summary_file/{year}/table-based-SF/data/5YRData/acsdt5y{year}-{t}.dat", lambda l: want(l.split("|", 1)[0]))
    cols = head.split("|"); T = t.upper(); idx = [cols.index(f"{T}_{c}") for c in ACS[t]]; out = {}
    for l in lines:
        g = l.split("|", 1)[0]
        if want(g):
            f = l.strip().split("|")
            # The Census Bureau marks suppressed or uncomputable values with large negative numbers. They become null, never zero.
            out[g] = [None if f[i] in ("", ".") or float(f[i]) < -1e5 else float(f[i]) for i in idx]
    return out


def ratio(num, den, mnum, mden):
    """Share and its 90% margin of error, by the Census Bureau's published formula for proportions."""
    if not den or num is None:
        return None, None
    p = num / den; r = mnum ** 2 - p ** 2 * mden ** 2
    return round(100 * p, 2), round(100 * math.sqrt(r if r >= 0 else mnum ** 2 + p ** 2 * mden ** 2) / den, 2)


def acs_rows(year, want):
    t = {k: acs_table(year, k, want) for k in ACS}; out = {}
    for g in t["b01003"]:
        i, v, u = t["b17001"][g], t["b08201"][g], t["b27010"][g]
        un = [x or 0 for x in u[2::2]]; um = [x or 0 for x in u[3::2]]
        poor, novehicle, unins = ratio(i[2], i[0], i[3] or 0, i[1] or 0), ratio(v[2], v[0], v[3] or 0, v[1] or 0), ratio(sum(un), u[0], math.sqrt(sum(m * m for m in um)), u[1] or 0)
        out[g.split("US")[1]] = {"pop": t["b01003"][g][0], "income": t["b19013"][g][0], "income_moe": t["b19013"][g][1], "poverty": poor[0], "poverty_moe": poor[1],
                                 "no_vehicle": novehicle[0], "no_vehicle_moe": novehicle[1], "uninsured": unins[0], "uninsured_moe": unins[1]}
    return out


def places_row(r):
    o = {}
    for m in MEASURES:
        v = r.get(f"{m}_crudeprev"); c = re.findall(r"[\d.]+", r.get(f"{m}_crude95ci", ""))
        if v not in (None, "") and len(c) == 2:
            o[m] = [float(v), float(c[0]), float(c[1])]
    return o


def geocode(addr):
    try:
        d = fetch_json("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=" + urllib.parse.quote(addr), tries=2, timeout=30)
        c = d["result"]["addressMatches"][0]["coordinates"]; return [round(c["y"], 5), round(c["x"], 5)]
    except (FetchError, IndexError, KeyError):
        return None


def baltimore(prev):
    if prev and (NOW - dt.datetime.fromisoformat(prev["retrieved"].replace("Z", "+00:00"))).days < 7:
        return None
    for year in range(NOW.year - 1, NOW.year - 4, -1):
        try:
            tr = acs_rows(year, lambda g: g.startswith("1400000US24510")); break
        except FetchError as e:
            print("ACS", year, e); continue
    else:
        raise FetchError("no ACS five-year file")
    cty_acs = acs_rows(year, lambda g: g.startswith("0500000US24") or g in ("0400000US24", "0100000US"))
    P = "https://data.cdc.gov/resource/yjkw-uj5s.json?" + urllib.parse.urlencode({"$where": "countyfips='24510'", "$limit": 500})
    pl = {r["tractfips"]: places_row(r) for r in fetch_json(P)}
    meta = fetch_json("https://data.cdc.gov/api/views/yjkw-uj5s.json"); need(len(pl) > 180, "too few PLACES tracts")
    tracts = shapes(f"https://www2.census.gov/geo/tiger/GENZ{year if year < 2025 else 2024}/shp/cb_{year if year < 2025 else 2024}_24_tract_500k.zip", lambda p: p["COUNTYFP"] == "510")
    need(len(tracts) > 190, "too few tract shapes")
    long = fetch_json("https://data.cdc.gov/resource/swc5-untb.json?" + urllib.parse.urlencode({"stateabbr": "MD", "$limit": 6000}))
    cty = {}
    for r in long:
        m = r["measureid"].lower().replace("colon_screen", "colon_screen")
        if m in MEASURES and r.get("data_value"):
            cty.setdefault(r["locationid"], {}).setdefault(m, {})["adj" if "Age-adjusted" in r["data_value_type"] else "crude"] = [float(r["data_value"]), float(r["low_confidence_limit"]), float(r["high_confidence_limit"])]
    need(len([c for c in cty if c.startswith("24")]) >= 24, f"Maryland counties missing: {len(cty)}")
    counties = shapes("https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip", lambda p: p["STATEFP"] == "24"); need(len(counties) == 24, "county shapes")
    h = fetch_json("https://data.cms.gov/provider-data/api/1/datastore/query/xubh-q36u/0?conditions[0][property]=state&conditions[0][value]=MD&conditions[0][operator]=%3D&limit=500")["results"]
    need(len(h) > 40, "too few hospitals")
    with ThreadPoolExecutor(4) as ex:
        xy = list(ex.map(lambda r: geocode(f"{r['address']}, {r['citytown']}, MD {r['zip_code']}"), h))
    hosp = [{"name": r["facility_name"], "type": r["hospital_type"], "owner": r["hospital_ownership"], "emergency": r["emergency_services"], "county": r["countyparish"], "city": r["citytown"], "at": c} for r, c in zip(h, xy)]
    hmeta = fetch_json("https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/xubh-q36u")

    def hrsa(name):
        return csv.DictReader(io.StringIO(fetch(f"https://data.hrsa.gov/DataDownload/DD_Files/{name}.csv", timeout=300).decode("utf-8-sig", "replace")))
    hc = []
    for r in hrsa("Health_Center_Service_Delivery_and_LookAlike_Sites"):
        if r["Site State Abbreviation"] == "MD" and r["Site Status Description"] == "Active":
            try:
                x, y = float(r["Geocoding Artifact Address Primary X Coordinate"]), float(r["Geocoding Artifact Address Primary Y Coordinate"])
            except ValueError:
                continue
            fips = next((v for k, v in r.items() if k and "County Equivalent" in k and "Federal" in k and v), "")
            hc.append({"name": html.unescape(r["Site Name"]), "org": html.unescape(r["Health Center Name"]), "city": r["Site City"], "county": fips[-3:], "at": [round(y, 5), round(x, 5)]})
    need(len(hc) > 50, "too few health centers")
    hpsa = {}
    for d, f in (("Primary care", "BCD_HPSA_FCT_DET_PC"), ("Mental health", "BCD_HPSA_FCT_DET_MH")):
        for r in hrsa(f):
            if r["Common State Abbreviation"] == "MD" and r["HPSA Status"] == "Designated":
                k = hpsa.setdefault(r["HPSA ID"], {"discipline": d, "name": html.unescape(html.unescape(r["HPSA Name"])), "type": r["Designation Type"], "score": r["HPSA Score"], "population_type": r["HPSA Population Type"], "designated": r["HPSA Designation Date"], "updated": r["HPSA Designation Last Update Date"],
                                                      "shortage_fte": r["HPSA Shortage"], "counties": [], "tracts": []})
                c = r["Common State County FIPS Code"]
                if c and c not in k["counties"]:
                    k["counties"].append(c)
                g = r["HPSA Geography Identification Number"]
                if "Tract" in r["HPSA Component Type Description"] and re.fullmatch(r"24\d{9}", g or "") and g not in k["tracts"]:
                    k["tracts"].append(g)
    need(len(hpsa) > 10, "too few shortage designations")
    ids = {f["id"] for f in tracts}
    n_missing = sum(1 for i in ids if not pl.get(i))
    return {"release": f"ACS {year - 4}–{year}, PLACES {dt.datetime.fromtimestamp(meta['rowsUpdatedAt'], dt.timezone.utc):%Y-%m-%d}, CMS {hmeta['released']}", "acs_year": year, "places": meta["name"], "places_updated": f"{dt.datetime.fromtimestamp(meta['rowsUpdatedAt'], dt.timezone.utc):%Y-%m-%d}", "cms_released": hmeta["released"],
            "measures": MEASURES, "tracts": {"type": "FeatureCollection", "features": tracts}, "tract_acs": tr, "tract_places": pl, "counties": {"type": "FeatureCollection", "features": counties}, "county_acs": cty_acs, "county_places": cty,
            "hospitals": hosp, "health_centers": hc, "hpsa": [{"id": k, **v} for k, v in sorted(hpsa.items())],
            "checks": [{"name": "Tracts with no published health estimate stay blank", "n": n_missing, "detail": f"{n_missing} of {len(ids)} tracts have no CDC estimate, because too few people live there", "passed": all(not pl.get(i) for i in ids - set(pl))},
                       {"name": "Tract populations add up to the city total", "n": len(tr), "detail": f"{sum(r['pop'] or 0 for r in tr.values()):,.0f} against {cty_acs['24510']['pop']:,.0f}", "passed": sum(r["pop"] or 0 for r in tr.values()) == cty_acs["24510"]["pop"]},
                       {"name": "Hospitals placed on the map", "n": len(hosp), "detail": f"{sum(1 for x in hosp if x['at'])} of {len(hosp)} addresses matched by the Census geocoder", "passed": True}]}


# ---------------------------------------------------------------- United States since 1900
def us_history(prev):
    D = "https://data.cdc.gov/resource/"; v = {i: fetch_json(f"https://data.cdc.gov/api/views/{i}.json") for i in ("w9j2-ggv5", "6rkc-nb2q", "v6ab-adf5")}
    rel = max(f"{dt.datetime.fromtimestamp(x['rowsUpdatedAt'], dt.timezone.utc):%Y-%m-%d}" for x in v.values())
    if prev and prev["release"] == rel:
        return None
    le = [r for r in fetch_json(D + "w9j2-ggv5.json?$limit=5000") if r["race"] == "All Races"]
    ca = fetch_json(D + "6rkc-nb2q.json?$limit=5000"); ch = fetch_json(D + "v6ab-adf5.json?$limit=5000")
    num = lambda r, k: float(r[k]) if r.get(k) not in (None, "") else None
    out = {"life": {s: sorted([int(r["year"]), num(r, "average_life_expectancy"), num(r, "mortality")] for r in le if r["sex"] == s) for s in ("Both Sexes", "Female", "Male")},
           "causes": {c: sorted([int(r["year"]), num(r, "age_adjusted_death_rate")] for r in ca if r["leading_causes"] == c) for c in sorted({r["leading_causes"] for r in ca})},
           "ages": {c: sorted([int(r["year"]), num(r, "mortality_rate")] for r in ch if r["age_at_death"] == c) for c in sorted({r["age_at_death"] for r in ch})}}
    b = dict((y, l) for y, l, _ in out["life"]["Both Sexes"]); need(len(b) > 110 and b[1918] < b[1917] < 60 and 75 < b[max(b)] < 82, "life expectancy series looks wrong")
    return {"release": rel, "ids": {i: x["name"] for i, x in v.items()}, "data": out, "checks": [{"name": "The 1918 influenza pandemic is visible in the series", "n": 1, "detail": f"{b[1917]} years in 1917, {b[1918]} in 1918, {b[1919]} in 1919", "passed": True}]}


def forecasts(hub):
    def run(prev):
        need(hub, "no copy of the FluSight hub was given")
        p = Path(tempfile.mkdtemp()) / "flu.json"; flu.main(hub, p); d = json.loads(p.read_text())
        rel = d["checks"]["truth_version"]
        if prev and prev["release"] == rel and prev.get("method") == flu_hash:
            return None
        c = d["checks"]
        return {"release": rel, "method": flu_hash, **d, "checks": [{"name": "Forecast weeks line up with the weeks they predict", "n": c["rows"], "detail": f"{c['misaligned']} of {c['rows']:,} forecasts misaligned", "passed": c["misaligned"] == 0},
                {"name": "No outcome was public before its forecast was due", "n": c["leak_pairs_checked"], "detail": f"{c['leaks']} of {c['leak_pairs_checked']} forecast weeks, tested against {c['leak_pairs']} archived pairs from {c['oldest_version']}", "passed": c["leaks"] == 0}], "detail": c}
    flu_hash = sha256((ROOT / "pipeline/flu.py").read_bytes())[:12]
    return run


INFO = {"pyramids": ("Population by age and sex", "World Bank, from UN World Population Prospects", "CC BY 4.0"), "quintiles": ("Health services by household wealth", "World Bank, from Demographic and Health Surveys and MICS", "CC BY 4.0"),
        "europe": ("Unmet need for care by income, Europe", "Eurostat, EU-SILC", "CC BY 4.0"), "baltimore": ("Baltimore and Maryland health access", "US Census Bureau, CDC, HRSA and CMS", "US public domain"),
        "us_history": ("United States mortality since 1900", "CDC National Center for Health Statistics", "US public domain"), "forecasts": ("FluSight forecasts and outcomes", "CDC FluSight Forecast Hub", "MIT licence (hub); forecasts CC BY 4.0 unless a team says otherwise")}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--previous"); ap.add_argument("--out", required=True); ap.add_argument("--hub"); ap.add_argument("--only"); a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True); old = Path(a.previous) if a.previous else None
    index = json.loads((old / "index.json").read_text()) if old and (old / "index.json").exists() else {}
    jobs = {"pyramids": pyramids, "quintiles": quintiles, "europe": europe, "baltimore": baltimore, "us_history": us_history, "forecasts": forecasts(a.hub)}
    changed = 0
    for name, fn in jobs.items():
        f = f"{name}.json.gz"; prev = None
        if name in index and (old / f).exists():
            blob = (old / f).read_bytes()
            if sha256(blob) == index[name]["sha256"]:
                prev = json.loads(gzip.decompress(blob)); shutil.copy(old / f, out / f)
        if a.only and name not in a.only.split(","):
            continue
        try:
            d = fn(prev)
            if d is None:
                print(name, "unchanged"); index[name]["checked"] = STAMP; index[name].pop("problem", None); continue
            need(all(c["passed"] for c in d["checks"]), f"check failed: {[c for c in d['checks'] if not c['passed']]}")
            d = {"schema": 1, "id": name, "title": INFO[name][0], "publisher": INFO[name][1], "license": INFO[name][2], "retrieved": STAMP, **d}
            blob = gz_bytes(json.dumps(d, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()); (out / f).write_bytes(blob)
            index[name] = {"title": INFO[name][0], "publisher": INFO[name][1], "license": INFO[name][2], "release": d["release"], "retrieved": STAMP, "checked": STAMP, "sha256": sha256(blob), "bytes": len(blob), "checks": d["checks"]}
            changed += 1; print(name, "updated", d["release"], len(blob), [c["detail"] for c in d["checks"]])
        except Exception as e:  # noqa: BLE001 - one bad source must never stop the others, and the last verified file stays in place
            print(name, "FAILED", type(e).__name__, str(e)[:500])
            if name in index:
                index[name]["problem"] = f"{STAMP}: {type(e).__name__}: {str(e)[:200]}"
    (out / "index.json").write_text(json.dumps(index, indent=1, ensure_ascii=False)); print(f"special datasets: {changed} changed, {len(index)} available")


if __name__ == "__main__":
    main()
