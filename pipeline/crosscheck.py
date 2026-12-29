"""Layers 4-5 and Pass B: a second, independent look at a snapshot, using SQLite instead of pandas.

Derived values are recalculated, official aggregates are rebuilt, sampled values are fetched again through a different
API query, and selected series are compared with a second publisher. usage: python pipeline/crosscheck.py DIR [--offline]
"""
import csv, gzip, io, json, math, random, sqlite3, statistics, sys
from pathlib import Path
from common import FetchError, fetch_json, sha256, write_json

d = Path(sys.argv[1]); offline = "--offline" in sys.argv
man = json.loads((d / "manifest.json").read_text())
for f, h in man["files"].items():
    if sha256((d / f).read_bytes()) != h:
        raise SystemExit(f"integrity check failed for {f}")
ents = json.loads((d / "entities.json").read_text()); cat = {c["id"]: c for c in json.loads((d / "catalog.json").read_text())}
db = sqlite3.connect(":memory:")
db.execute("create table o(i text, e text, y int, v real, primary key(i,e,y)) without rowid")
db.executemany("insert into o values(?,?,?,?)", ((r["indicator"], r["entity"], int(r["year"]), float(r["value"])) for r in csv.DictReader(io.StringIO(gzip.decompress((d / "observations.csv.gz").read_bytes()).decode()))))
db.execute("create table e(c text primary key, t text, r text, g text)")
db.executemany("insert into e values(?,?,?,?)", ((c, e["type"], e["region"], e["income"]) for c, e in ents.items()))
tests = []


def record(name, kind, n, ok, tol, detail, blocking=True):
    tests.append({"name": name, "kind": kind, "n": n, "passed": bool(ok), "tolerance": tol, "detail": detail, "blocking": blocking})
    print("PASS" if ok else "FAIL" if blocking else "NOTE", name, "|", detail)


def ratio_test(name, num, den, target, scale=1, tol=0.02, note="", blocking=True):
    q = db.execute("""select a.v*?/b.v, c.v, a.e, a.y from o a join o b on b.i=? and b.e=a.e and b.y=a.y join o c on c.i=? and c.e=a.e and c.y=a.y
                      join e on e.c=a.e where a.i=? and e.t<>'aggregate' and b.v>0 and c.v>0""", (scale, den, target, num)).fetchall()
    if not q:
        return
    off = [(e, y) for r, t, e, y in q if abs(r - t) / t > tol]
    record(name, "recalculation", len(q), len(off) / len(q) < 0.02, f"{tol:.0%} per value, 98% of values", f"{len(q) - len(off)} of {len(q)} values agree. {note}".strip(), blocking)


ratio_test("Health spending share equals spending per person divided by GDP per person", "health-spending-pc", "gdp-per-capita", "health-spending-gdp", 100, 0.10, "WHO divides by the GDP it held at the time, and the World Bank has revised GDP since, so some gaps are expected.", False)
ratio_test("Out-of-pocket share equals out-of-pocket spending divided by total spending", "out-of-pocket-pc-ppp", "health-spending-pc-ppp", "out-of-pocket-share", 100, 0.05)
ratio_test("Government share of GDP equals its share of health spending times the health share of GDP", "government-health-pc-ppp", "health-spending-pc-ppp", "government-health-share", 100, 0.05)
ratio_test("Old-age dependency ratio equals ages 65 and over divided by ages 15 to 64", "population-65-plus", "population-15-64", "dependency-ratio-old", 100, 0.01)
ratio_test("Child dependency ratio equals ages 0 to 14 divided by ages 15 to 64", "population-0-14", "population-15-64", "dependency-ratio-young", 100, 0.01)

q = db.execute("""select a.v+b.v+c.v from o a join o b on b.i='population-15-64' and b.e=a.e and b.y=a.y join o c on c.i='population-65-plus' and c.e=a.e and c.y=a.y where a.i='population-0-14'""").fetchall()
record("The three age groups add up to 100%", "recalculation", len(q), all(abs(x[0] - 100) < 0.01 for x in q), "0.01 points", f"largest gap {max(abs(x[0] - 100) for x in q):.4f} points")
q = db.execute("""select a.v+b.v+coalesce(c.v,0) from o a join o b on b.i='private-health-share' and b.e=a.e and b.y=a.y left join o c on c.i='external-health-share' and c.e=a.e and c.y=a.y join e on e.c=a.e where a.i='government-health-share' and e.t<>'aggregate'""").fetchall()
ok = sum(abs(x[0] - 100) < 2 for x in q)
record("Government, private and external health spending add up to 100%", "recalculation", len(q), ok / max(1, len(q)) > 0.95, "2 points, 95% of values", f"{ok} of {len(q)} country-years add up", blocking=False)
for lo, hi, name in (("neonatal-mortality", "infant-mortality", "Newborn mortality is never above infant mortality"), ("infant-mortality", "under5-mortality", "Infant mortality is never above under-five mortality"),
                     ("healthy-life-expectancy", "life-expectancy-who", "Healthy life expectancy is never above life expectancy (WHO)"), ("drinking-water-safe", "drinking-water-basic", "Safely managed water never exceeds basic water"),
                     ("sanitation-safe", "sanitation-basic", "Safely managed sanitation never exceeds basic sanitation"), ("hypertension-controlled", "hypertension-treated", "Controlled high blood pressure never exceeds treated"), ("food-insecurity-severe", "food-insecurity", "Severe food insecurity never exceeds moderate or severe")):
    q = db.execute("select a.v,b.v,a.e,a.y from o a join o b on b.i=? and b.e=a.e and b.y=a.y where a.i=?", (hi, lo)).fetchall()
    bad = [(e, y) for a, b, e, y in q if a > b + 0.15]
    record(name, "logic", len(q), len(bad) <= 0.005 * len(q), "99.5% of values", f"{len(bad)} exceptions in {len(q)} pairs" + (f", e.g. {bad[:3]}" if bad else ""), blocking=False)
q = db.execute("""select g.v, 100*ln(p.v/q.v) from o g join o p on p.i='population-total' and p.e=g.e and p.y=g.y join o q on q.i=p.i and q.e=p.e and q.y=p.y-1
                  join e on e.c=g.e where g.i='population-growth' and e.t<>'aggregate'""").fetchall() if sqlite3.sqlite_version_info >= (3, 35) else []
if q:
    ok = sum(abs(a - b) < 0.05 for a, b in q)
    record("Population growth equals the log change of population", "recalculation", len(q), ok / len(q) > 0.97, "0.05 percentage points, 97% of values", f"{ok} of {len(q)} values agree")

q = db.execute("""select w.y, w.v, sum(o.v), count(*) from o w join o on o.i=w.i and o.y=w.y join e on e.c=o.e and e.t<>'aggregate'
                  where w.i='population-total' and w.e='WLD' group by w.y""").fetchall()
worst = max(abs(s - w) / w for _, w, s, _ in q)
record("Countries add up to the published world population", "aggregate", len(q), worst < 0.005, "0.5% (Taiwan, China is in the World Bank world total but not listed separately)", f"largest gap in any year is {worst:.2%}")

for reg in sorted({e["region"] for e in ents.values() if e["region"]}):
    q = db.execute("""select w.v, sum(o.v) from o w join o on o.i=w.i and o.y=w.y join e on e.c=o.e and e.r=? where w.i='population-total' and w.e=? group by w.y""", (reg, reg)).fetchall()
    if q:
        worst = max(abs(s - w) / w for w, s in q)
        record(f"Member countries add up to the published population: {next(e['region_name'] for e in ents.values() if e['region'] == reg)}", "aggregate", len(q), worst < 0.02, "2%", f"largest gap in any year is {worst:.2%}")

for iid in ("urban-population", "drinking-water-basic", "tuberculosis-incidence"):
    q = db.execute("""select w.y, w.v, sum(o.v*p.v)/sum(p.v), sum(p.v) from o w join o on o.i=w.i and o.y=w.y join e on e.c=o.e and e.t<>'aggregate'
                      join o p on p.i='population-total' and p.e=o.e and p.y=o.y where w.i=? and w.e='WLD' and w.y>=2010 group by w.y""", (iid,)).fetchall()
    if q:
        gap = max(abs(a - b) for _, a, b, _ in q)
        record(f"Population-weighted world average rebuilt: {cat[iid]['title']}", "aggregate", len(q), gap < 3, "3 percentage points (coverage differs by year)", f"largest gap since 2010 is {gap:.2f} points", blocking=False)


def ranks(x):
    o = sorted(range(len(x)), key=x.__getitem__); r = [0.0] * len(x); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and x[o[j + 1]] == x[o[i]]:
            j += 1
        for k in range(i, j + 1):
            r[o[k]] = (i + j) / 2
        i = j + 1
    return r


def cross(name, iid, other, minr, note, year_min=2000):
    """Rank correlation is the test, because one faulty country can dominate an ordinary correlation. Both are reported."""
    mine = {(e, y): v for e, y, v in db.execute("select o.e,o.y,o.v from o join e on e.c=o.e where i=? and e.t<>'aggregate' and y>=?", (iid, year_min))}
    ks = [k for k in mine if k in other]
    if len(ks) < 50:
        record(name, "cross-source", len(ks), False, "at least 50 matched values", "too few matched values", blocking=False); return
    a, b = [mine[k] for k in ks], [other[k] for k in ks]
    r, rs = statistics.correlation(a, b), statistics.correlation(ranks(a), ranks(b))
    md = statistics.median(abs(x - y) for x, y in zip(a, b))
    gap = {}
    for k, x, y in zip(ks, a, b):
        gap.setdefault(k[0], []).append(abs(x - y))
    top = sorted(gap, key=lambda e: -statistics.median(gap[e]))[:3]
    record(name, "cross-source", len(ks), rs > minr, f"rank correlation above {minr}", f"rank correlation {rs:.3f}, correlation {r:.3f}, median absolute difference {md:.3g} {cat[iid]['unit']}. Largest typical gaps: {', '.join(ents[e]['name'] for e in top)}. {note}", blocking=False)


def mine(iid):
    return {(e, y): v for e, y, v in db.execute("select e,y,v from o where i=?", (iid,))}


cross("Life expectancy: World Bank (UN Population Division) against WHO", "life-expectancy", mine("life-expectancy-who"), 0.95, "WHO builds its own life tables, so small gaps are expected, above all during 2020 and 2021.")
cross("Maternal mortality: World Bank against WHO", "maternal-mortality", mine("maternal-mortality-who"), 0.98, "Both carry the same UN inter-agency estimate, so gaps point to different releases.")
cross("Diabetes: International Diabetes Federation against WHO", "diabetes", mine("diabetes-who"), 0.5, "The two differ in age range, method and standard population, so only the ranking is compared.")
if not offline:
    rnd = random.Random(20261229); wdi = [c for c in cat.values() if c["source"] == "wdi"]; ok = n = 0; miss = []
    for c in rnd.sample(wdi, 25):
        rows = db.execute("select o.e,y,v from o join e on e.c=o.e where i=? and e.t<>'aggregate'", (c["id"],)).fetchall()
        e, y, v = rnd.choice(rows)
        try:
            got = fetch_json(f"https://api.worldbank.org/v2/country/{e}/indicator/{c['code']}?format=json&date={y}&source=2", tries=3)[1][0]["value"]
        except (FetchError, KeyError, IndexError, TypeError) as ex:
            print("NOTE sample skipped", c["code"], ex); continue
        n += 1; hit = got is not None and math.isclose(got, v, rel_tol=1e-9); ok += hit
        if not hit:
            miss.append((c["code"], e, y, v, got))
    record("Random values fetched again from the official API", "source", n, ok == n, "exact match", f"{ok} of {n} match {miss[:3] if miss else ''}".strip(), blocking=n > 0)
write_json(d / "crosscheck.json", {"version": man["version"], "tests": tests}, 1)
bad = [t["name"] for t in tests if t["blocking"] and not t["passed"]]
if bad:
    raise SystemExit("blocking checks failed: " + "; ".join(bad))
