"""Freeze the inputs of each investigation from a verified snapshot. Run once per study; afterwards the extract never changes.
usage: python scripts/freeze.py snapshot"""
import csv, gzip, io, json, sys
from pathlib import Path
S = Path(sys.argv[1]); R = Path("research/investigations"); man = json.loads((S / "current/manifest.json").read_text()); cat = {c["id"]: c for c in json.loads((S / "current/catalog.json").read_text())}
ents = json.loads((S / "current/entities.json").read_text()); idx = json.loads((S / "special/index.json").read_text())
obs = {}
for r in csv.DictReader(io.StringIO(gzip.decompress((S / "current/observations.csv.gz").read_bytes()).decode())):
    obs.setdefault(r["indicator"], []).append((r["entity"], int(r["year"]), r["value"]))
def save(study, rows, head, ids=(), special=()):
    d = R / study
    if (d / "provenance.json").exists() and "--force" not in sys.argv:
        print(study, "already frozen"); return
    b = io.StringIO(); w = csv.writer(b, lineterminator="\n"); w.writerow(head); w.writerows(rows)
    with gzip.GzipFile(d / "data.csv.gz", "wb", mtime=0) as f:
        f.write(b.getvalue().encode())
    (d / "provenance.json").write_text(json.dumps({"snapshot": man["version"], "rows": len(rows), "indicators": [{k: cat[i][k] for k in ("id", "code", "source", "official_name", "release", "license", "retrieved")} for i in ids], "datasets": [{"id": s, **{k: idx[s][k] for k in ("title", "publisher", "release", "retrieved", "license")}} for s in special]}, indent=1, ensure_ascii=False)); print(study, len(rows))
def panel(ids, lo, hi):
    return [(i, e, ents[e]["name"], ents[e]["income"], ents[e]["region"], y, v) for i in ids for e, y, v in obs[i] if ents[e]["type"] != "aggregate" and lo <= y <= hi]
H = ["indicator", "code", "name", "income", "region", "year", "value"]
a = ["life-expectancy", "health-spending-pc-ppp", "gdp-per-capita-ppp", "population-65-plus", "hiv-prevalence", "population-total"]; save("VP-2026-001", panel(a, 2000, 2024), H, a)
a = ["life-expectancy", "death-rate", "population-65-plus", "population-total"]; save("VP-2026-002", panel(a, 2000, 2024), H, a)
f = json.loads(gzip.decompress((S / "special/forecasts.json.gz").read_bytes())); save("VP-2026-003", [("season", k, r["model"], r["n"], x["n_dates"], *(repr(r[c]) for c in ("wis", "rel_wis", "lwis", "rel_lwis", "mae", "c50", "c95"))) for k, x in f["results"]["seasons"].items() for r in x["rows"]] + [("horizon", k, r["model"], r["n"], x["n_dates"], *(repr(r[c]) for c in ("wis", "rel_wis", "lwis", "rel_lwis", "mae", "c50", "c95"))) for k, x in f["results"]["horizons"].items() for r in x["rows"]] + [("date", d, "both", "", "", repr(b), repr(e), "", "", "", "", "") for d, b, e in f["results"]["by_date"]] + [("trio", k, r["model"], r["n"], x["n_dates"], *(repr(r[c]) for c in ("wis", "rel_wis", "lwis", "rel_lwis", "mae", "c50", "c95"))) for k, x in f["results"]["trio"].items() for r in x["rows"]], ["part", "group", "model", "n", "dates", "wis", "rel_wis", "lwis", "rel_lwis", "mae", "c50", "c95"], special=["forecasts"])
b = json.loads(gzip.decompress((S / "special/baltimore.json.gz").read_bytes()))
def center(g):
    """Area centroid of the largest ring, enough for straight-line distances inside a city."""
    P = g["coordinates"] if g["type"] == "Polygon" else max(g["coordinates"], key=lambda p: len(p[0])); r = P[0]; A = X = Y = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:]):
        c = x0 * y1 - x1 * y0; A += c; X += (x0 + x1) * c; Y += (y0 + y1) * c
    return X / (3 * A), Y / (3 * A)
pc = {t for h in b["hpsa"] if h["discipline"] == "Primary care" for t in h["tracts"]}; mh = {t for h in b["hpsa"] if h["discipline"] == "Mental health" for t in h["tracts"]}
hos = [h["at"] for h in b["hospitals"] if h["at"] and h["emergency"] == "Yes"]; hc = [h["at"] for h in b["health_centers"]]
rows = []
for t in b["tracts"]["features"]:
    q, p, (x, y) = b["tract_acs"][t["id"]], b["tract_places"].get(t["id"], {}), center(t["geometry"])
    rows.append((t["id"], *(q[k] for k in ("pop", "income", "poverty", "poverty_moe", "uninsured", "uninsured_moe", "no_vehicle", "no_vehicle_moe")), *(p.get(k, [""])[0] for k in ("access2", "dental", "checkup", "lacktrpt", "ghlth")), int(t["id"] in pc), int(t["id"] in mh), round(x, 5), round(y, 5)))
save("VP-2026-004", rows + [("hospital", *[""] * 15, h[1], h[0]) for h in hos] + [("health center", *[""] * 15, h[1], h[0]) for h in hc], ["tract", "pop", "income", "poverty", "poverty_moe", "uninsured", "uninsured_moe", "no_vehicle", "no_vehicle_moe", "places_uninsured", "places_dental", "places_checkup", "places_transport", "places_poor_health", "hpsa_primary", "hpsa_mental", "lon", "lat"], special=["baltimore"])
a = ["life-expectancy", "maternal-mortality", "maternal-mortality-national", "death-registration", "physicians", "hospital-beds", "stunting", "wasting", "skilled-birth", "financial-hardship", "food-insecurity", "psychiatrists", "health-spending-pc-ppp", "handwashing"]
save("VP-2026-005", [(i, e, ents[e]["name"], ents[e]["income"], ents[e]["region"], y, v) for i in a for e, y, v in obs[i] if ents[e]["type"] == "country" and 2010 <= y] + [("country", c, e["name"], e["income"], e["region"], 0, 1) for c, e in ents.items() if e["type"] == "country"], H, a)
