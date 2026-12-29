"""VP-2026-004. Access to care across Baltimore census tracts. Reads data.csv.gz, writes results.json."""
import json, math, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
D = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else D / "results.json"
raw = pd.read_csv(D / "data.csv.gz", dtype={"tract": str}); rng = np.random.default_rng(20261229)
pts = {k: raw[raw.tract == k][["lat", "lon"]].to_numpy(float) for k in ("hospital", "health center")}; t = raw[raw.tract.str.startswith("24") & (raw["pop"] > 0) & raw.poverty.notna()].copy()


def km(lat, lon, P):
    a, b, c, d = map(np.radians, (lat, lon, P[:, 0], P[:, 1])); h = np.sin((c - a) / 2) ** 2 + np.cos(a) * np.cos(c) * np.sin((d - b) / 2) ** 2; return float((2 * 6371 * np.arcsin(np.sqrt(h))).min())


t["km_hospital"] = [km(r.lat, r.lon, pts["hospital"]) for r in t.itertuples()]; t["km_center"] = [km(r.lat, r.lon, pts["health center"]) for r in t.itertuples()]
t = t.sort_values(["poverty", "tract"]).reset_index(drop=True); cum = t["pop"].cumsum() - t["pop"] / 2; t["fifth"] = np.minimum(4, (cum / t["pop"].sum() * 5).astype(int))


def wmean(g, c):
    g = g[g[c].notna()]; return float((g[c] * g["pop"]).sum() / g["pop"].sum())


def share_ci(g, c):
    """Population-weighted share. The interval combines the tract margins of error the Census Bureau publishes (90%), rescaled to 95%."""
    g = g[g[c].notna()]; w = g["pop"] / g["pop"].sum(); v = float((w * g[c]).sum()); m = math.sqrt(float(((w * g[c + "_moe"]) ** 2).sum())) * 1.96 / 1.645; return [v, v - m, v + m]


fifths = [{"fifth": i + 1, "tracts": len(g), "pop": int(g["pop"].sum()), "poverty": wmean(g, "poverty"), "poverty_range": [float(g.poverty.min()), float(g.poverty.max())], "uninsured": share_ci(g, "uninsured"), "no_vehicle": share_ci(g, "no_vehicle"), "places_uninsured": wmean(g, "places_uninsured"), "places_dental": wmean(g, "places_dental"),
           "places_transport": wmean(g, "places_transport"), "km_center": wmean(g, "km_center"), "km_hospital": wmean(g, "km_hospital"), "hpsa_primary": 100 * wmean(g, "hpsa_primary"), "hpsa_mental": 100 * wmean(g, "hpsa_mental")} for i, g in t.groupby("fifth")]


def rho(a, b):
    x = t[[a, b]].dropna(); n = len(x); bs = [stats.spearmanr(x[a].iloc[i], x[b].iloc[i])[0] for i in (rng.integers(0, n, n) for _ in range(2000))]; return [float(stats.spearmanr(x[a], x[b])[0]), *(float(v) for v in np.quantile(bs, [.025, .975])), n]


out = {"study": "VP-2026-004", "tracts": len(t), "pop": int(t["pop"].sum()), "city": {"uninsured": share_ci(t, "uninsured"), "no_vehicle": share_ci(t, "no_vehicle"), "hpsa_primary": 100 * wmean(t, "hpsa_primary"), "hpsa_mental": 100 * wmean(t, "hpsa_mental"), "km_center": wmean(t, "km_center"), "km_hospital": wmean(t, "km_hospital"), "within_1km": 100 * float(t.loc[t.km_center <= 1, "pop"].sum() / t["pop"].sum())},
       "fifths": fifths, "corr": {"poverty_uninsured_survey": rho("poverty", "uninsured"), "poverty_uninsured_model": rho("poverty", "places_uninsured"), "poverty_no_vehicle": rho("poverty", "no_vehicle"), "poverty_km_center": rho("poverty", "km_center"), "poverty_km_hospital": rho("poverty", "km_hospital"), "survey_model": rho("uninsured", "places_uninsured")},
       "unreliable_uninsured": float(100 * (t.uninsured_moe / 1.645 > 0.3 * t.uninsured).mean()), "facilities": {k: len(v) for k, v in pts.items()}, "points": [[r.tract, r.poverty, r.uninsured, None if pd.isna(r.places_uninsured) else r.places_uninsured, round(r.km_center, 2)] for r in t.itertuples()]}
OUT.write_text(json.dumps(out, indent=1)); print({k: v for k, v in out.items() if k != "points"})
