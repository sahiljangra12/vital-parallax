"""VP-2026-001. Health spending and life expectancy across countries. Reads data.csv.gz, writes results.json."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
D = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else D / "results.json"
d = pd.read_csv(D / "data.csv.gz"); rng = np.random.default_rng(20261229)
w = d.pivot_table(index=["code", "name", "region"], columns=["indicator", "year"], values="value")
S, L, G, P, H = "health-spending-pc-ppp", "life-expectancy", "gdp-per-capita-ppp", "population-65-plus", "hiv-prevalence"


def ols(y, *x):
    X = np.column_stack([np.ones(len(y)), *x]); b, *_ = np.linalg.lstsq(X, y, rcond=None); e = y - X @ b; bread = np.linalg.inv(X.T @ X); h = np.einsum("ij,jk,ik->i", X, bread, X)
    V = bread @ (X.T * (e / (1 - h)) ** 2) @ X @ bread  # HC3: robust to unequal spread
    df = len(y) - X.shape[1]; t = stats.t.ppf(.975, df); se = np.sqrt(np.diag(V)); return b, b - t * se, b + t * se, 1 - (e @ e) / ((y - y.mean()) @ (y - y.mean())), e


def year(y):
    x = w.xs(y, axis=1, level="year"); x = x.dropna(subset=[S, L]); ls = np.log2(x[S]); b, lo, hi, r2, e = ols(x[L].to_numpy(), ls.to_numpy()); n = len(x)
    boot = [stats.spearmanr(x[S].iloc[i], x[L].iloc[i])[0] for i in (rng.integers(0, n, n) for _ in range(2000))]
    g = x.dropna(subset=[G]); bg, lg, hg, rg, _ = ols(g[L].to_numpy(), np.log2(g[S]).to_numpy(), np.log2(g[G]).to_numpy()); _, _, _, r_gdp, _ = ols(g[L].to_numpy(), np.log2(g[G]).to_numpy())
    top = x[x[S] > x[S].quantile(2 / 3)]; noregion = x[x.index.get_level_values("region") != "SSF"]; res = pd.Series(e, x.index)
    show = {c: {"name": k[1], "life": float(x.loc[k, L]), "spend": float(x.loc[k, S]), "residual": float(res[k])} for k in x.index for c in [k[0]] if c in ("USA", "JPN", "IND", "CRI", "DEU", "CAN", "GBR", "ZAF", "BRA", "NGA", "LKA", "CHN")}
    return {"n": n, "spearman": float(stats.spearmanr(x[S], x[L])[0]), "spearman_ci": [float(v) for v in np.quantile(boot, [.025, .975])], "per_doubling": [float(v[1]) for v in (b, lo, hi)], "r2": float(r2),
            "per_doubling_gdp_adjusted": [float(v[1]) for v in (bg, lg, hg)], "gdp_coefficient": [float(v[2]) for v in (bg, lg, hg)], "r2_with_gdp": float(rg), "r2_gdp_only": float(r_gdp), "n_gdp": len(g),
            "spearman_top_third": float(stats.spearmanr(top[S], top[L])[0]), "n_top_third": len(top), "spearman_without_ssa": float(stats.spearmanr(noregion[S], noregion[L])[0]), "n_without_ssa": len(noregion), "countries": show,
            "points": [[k[0], k[1], round(float(v[S]), 1), round(float(v[L]), 2)] for k, v in x.iterrows()]}


a, b = w.xs(2000, axis=1, level="year"), w.xs(2019, axis=1, level="year"); c = pd.DataFrame({"dl": b[L] - a[L], "ds": np.log2(b[S] / a[S])}).dropna()
out = {"study": "VP-2026-001", "main": year(2023), "before_covid": year(2019), "first_year": year(2000),
       "change": {"n": len(c), "spearman": float(stats.spearmanr(c.ds, c.dl)[0]), "p": float(stats.spearmanr(c.ds, c.dl)[1]), "median_gain": float(c.dl.median()), "median_growth": float(2 ** c.ds.median())}}
OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False)); print({k: (v if k == "change" else {q: r for q, r in v.items() if q not in ("points", "countries")}) if isinstance(v, dict) else v for k, v in out.items()})
