"""VP-2026-002. Population aging and the crude death rate. Reads data.csv.gz, writes results.json."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
D = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else D / "results.json"
d = pd.read_csv(D / "data.csv.gz"); w = d.pivot_table(index=["code", "name"], columns=["indicator", "year"], values="value"); C, L, A, P = "death-rate", "life-expectancy", "population-65-plus", "population-total"


def fit(x):
    y = x[C].to_numpy(); r2 = lambda *v: 1 - ((y - (X := np.column_stack([np.ones(len(y)), *v])) @ np.linalg.lstsq(X, y, rcond=None)[0]) ** 2).sum() / ((y - y.mean()) ** 2).sum(); X = np.column_stack([np.ones(len(y)), x[L], x[A]]); b = np.linalg.lstsq(X, y, rcond=None)[0]
    return {"n": len(x), "cdr_life": float(stats.spearmanr(x[C], x[L])[0]), "cdr_old": float(stats.spearmanr(x[C], x[A])[0]), "r2_life": float(r2(x[L])), "r2_old": float(r2(x[A])), "r2_both": float(r2(x[L], x[A])), "per_year_life": float(b[1]), "per_point_old": float(b[2])}


big = w[P][2019] >= 1e6; y = {k: w.xs(k, axis=1, level="year").dropna() for k in (2000, 2019, 2024)}; both = y[2000].index.intersection(y[2019].index); a, b = y[2000].loc[both], y[2019].loc[both]
up = b[L] > a[L]; cu = b[C] > a[C]; ob = both[big.reindex(both).fillna(False).to_numpy()]; rows = pd.DataFrame({"c0": a[C], "c1": b[C], "l0": a[L], "l1": b[L], "o0": a[A], "o1": b[A]}); par = rows[up & cu].loc[lambda t: t.index.isin(ob)].assign(d=lambda t: t.c1 - t.c0).sort_values("d", ascending=False)
pairs = {k: {q: float(y[2024].xs(k, level="code")[v].iloc[0]) for q, v in (("cdr", C), ("life", L), ("old", A))} for k in ("JPN", "KEN", "DEU", "IND", "BGR", "NGA", "QAT", "USA", "BRA")}
out = {"study": "VP-2026-002", "y2024": fit(y[2024]), "y2019": fit(y[2019]), "large_only_2024": fit(y[2024].loc[lambda t: t[P] >= 1e6]), "change": {"n": len(both), "life_up": int(up.sum()), "both_up": int((up & cu).sum())},
       "examples": pairs, "paradox": [[i[0], i[1], *(round(float(r[k]), 2) for k in ("c0", "c1", "l0", "l1", "o0", "o1"))] for i, r in par.head(12).iterrows()], "points": [[i[0], i[1], round(float(r[A]), 2), round(float(r[C]), 2), round(float(r[L]), 2)] for i, r in y[2024].iterrows()]}
OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False)); print({k: v for k, v in out.items() if k != "points"})
