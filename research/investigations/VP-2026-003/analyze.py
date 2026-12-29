"""VP-2026-003. How FluSight forecasts did at each horizon. Reads data.csv.gz, writes results.json. Scores come from pipeline/flu.py."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
D = Path(__file__).parent; OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else D / "results.json"
d = pd.read_csv(D / "data.csv.gz", dtype={"group": str}); rng = np.random.default_rng(20261229)
t = d[d.part == "date"].copy(); t["day"] = pd.to_datetime(t.group); t["season"] = [f"{x.year if x.month >= 8 else x.year - 1}" for x in t.day]


def boot(x):
    """Blocks of four weeks are drawn together, because errors in neighbouring weeks are related."""
    b, e, n = x.wis.to_numpy(), x.rel_wis.to_numpy(), len(x); k = int(np.ceil(n / 4)); r = []
    for _ in range(4000):
        i = np.concatenate([np.arange(s, s + 4) % n for s in rng.integers(0, n, k)])[:n]; r.append(e[i].sum() / b[i].sum())
    return [float(v) for v in np.quantile(r, [.025, .975])]


pick = lambda part: [{"group": r.group, "model": r.model, "n": int(r.n), "dates": int(r.dates), **{c: float(getattr(r, c)) for c in ("wis", "rel_wis", "lwis", "rel_lwis", "mae", "c50", "c95")}} for r in d[d.part == part].itertuples()]
out = {"study": "VP-2026-003", "seasons": pick("season"), "horizons": pick("horizon"), "trio": pick("trio"),
       "weekly": {"n": len(t), "ratio_of_weekly_means": float(t.rel_wis.sum() / t.wis.sum()), "ci": boot(t), "weeks_ensemble_better": int((t.rel_wis < t.wis).sum()), "by_date": [[r.group, r.wis, r.rel_wis] for r in t.itertuples()]}}
OUT.write_text(json.dumps(out, indent=1)); print({k: v for k, v in out["weekly"].items() if k != "by_date"}); print([(r["group"], round(r["rel_wis"], 3), round(r["c95"], 3)) for r in out["horizons"] if r["model"] != "FluSight-baseline"])
