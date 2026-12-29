"""VP-2026-005. Missing data in global health comparisons. Reads data.csv.gz, writes results.json."""
import json, sys
from pathlib import Path
import pandas as pd
D = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else D / "results.json"
raw = pd.read_csv(D / "data.csv.gz"); C = raw[raw.indicator == "country"].drop_duplicates("code").set_index("code"); d = raw[raw.indicator != "country"]; INC = ["LIC", "LMC", "UMC", "HIC"]; LAST = 2025; WINDOW = 5
KIND = {"life-expectancy": "modelled", "maternal-mortality": "modelled", "health-spending-pc-ppp": "modelled", "maternal-mortality-national": "measured", "death-registration": "measured", "physicians": "measured", "hospital-beds": "measured", "wasting": "measured", "skilled-birth": "measured", "financial-hardship": "measured", "food-insecurity": "measured", "psychiatrists": "measured", "handwashing": "measured", "stunting": "modelled"}
rows = []
for i, k in KIND.items():
    g = d[d.indicator == i]; last = g.groupby("code").year.max(); rec = last[last > LAST - WINDOW].index
    rows.append({"id": i, "kind": k, "ever": int(len(last)), "recent": int(len(rec)), "median_year": float(last.median()), **{f"recent_{q}": 100 * sum(1 for c in rec if C.income.get(c) == q) / int((C.income == q).sum()) for q in INC}})
m = d[d.indicator == "maternal-mortality"].sort_values("year").groupby("code").value.last(); reg = d[d.indicator == "death-registration"].groupby("code").year.max(); has = set(reg[reg > LAST - 10].index)
a, b = m[[c in has for c in m.index]], m[[c not in has for c in m.index]]
out = {"study": "VP-2026-005", "countries": len(C), "by_income": {q: int((C.income == q).sum()) for q in INC}, "window": [LAST - WINDOW + 1, LAST], "indicators": rows,
       "mean_recent": {k: {q: float(pd.DataFrame([r for r in rows if r["kind"] == k])[f"recent_{q}"].mean()) for q in INC} for k in ("measured", "modelled")},
       "maternal": {"with_registration": {"n": len(a), "median": float(a.median())}, "without_registration": {"n": len(b), "median": float(b.median())}, "all_median": float(m.median()), "bias_if_dropped": float(a.median() - m.median())}}
OUT.write_text(json.dumps(out, indent=1)); print(json.dumps(out["mean_recent"]), out["maternal"]); print(pd.DataFrame(rows).round(0).to_string())
