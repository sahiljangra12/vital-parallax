"""Expected values for src/lib/epi.ts and equity.ts, from SciPy and NumPy. Run: python tests/scientific/reference_epi.py. verify.R repeats them in R."""
import json
from pathlib import Path
import numpy as np
from scipy import stats
from scipy.stats import contingency as ct
out = {"two": [], "rates": [], "std": [], "wm": [], "gap": []}
for a, n1, c, n0 in ((30, 1000, 15, 1000), (3, 40, 9, 55), (480, 1200, 300, 1500), (1, 500, 7, 520)):
    w = stats.binomtest(a, n1).proportion_ci(method="wilson"); rr = ct.relative_risk(a, n1, c, n0); r = rr.confidence_interval(0.95); o = ct.odds_ratio([[a, n1 - a], [c, n0 - c]], kind="sample"); k = o.confidence_interval(0.95)
    p, q = a / n1, c / n0; se = np.sqrt(p * (1 - p) / n1 + q * (1 - q) / n0); z = stats.norm.ppf(.975)
    out["two"].append({"in": [a, n1, c, n0], "wilson": [p, w.low, w.high], "rr": [rr.relative_risk, r.low, r.high], "or": [o.statistic, k.low, k.high], "rd": [p - q, p - q - z * se, p - q + z * se]})
for x1, t1, x0, t0 in ((120, 50000, 80, 52000), (4, 1000, 11, 900)):
    b = np.log(x1 / t1 / (x0 / t0)); s = np.sqrt(1 / x1 + 1 / x0); z = stats.norm.ppf(.975); out["rates"].append({"in": [x1, t1, x0, t0], "irr": [float(np.exp(v)) for v in (b, b - z * s, b + z * s)]})
for d, n, w in (([60, 45, 110, 200], [40000, 38000, 18000, 4000], [26, 40, 26, 8]), ([5, 20, 90, 400], [10000, 30000, 30000, 30000], [26, 40, 26, 8])):
    d, n, w = map(lambda v: np.array(v, float), (d, n, w)); w = w / w.sum(); r = float((w * d / n).sum()); s = float(np.sqrt((w ** 2 * d / n ** 2).sum())); out["std"].append({"d": d.tolist(), "n": n.tolist(), "w": w.tolist(), "crude": float(d.sum() / n.sum()), "adj": [r, r - 1.959963984540054 * s, r + 1.959963984540054 * s]})
v, w = [12.5, 30, None, 8.2], [1400, 200, 90, 330]; ok = [i for i, x in enumerate(v) if x is not None]; out["wm"].append({"v": v, "w": w, "value": float(np.average([v[i] for i in ok], weights=[w[i] for i in ok]))})
for y in ([12.7, 25, 41, 66, 87.1], [50, 50, 50, 50, 50], [30, 22, 18, 11, 5]):
    y = np.array(y, float); n = len(y); r = (np.arange(n) + .5) / n; out["gap"].append({"y": y.tolist(), "slope": float(np.polyfit(r, y, 1)[0]), "conc": float(2 * np.cov(y, r, bias=True)[0, 1] / y.mean())})
Path(__file__).with_name("epi.json").write_text(json.dumps(out, indent=1))
