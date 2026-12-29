"""Retrospective scoring of published FluSight forecasts. Reads the public CDC hub; it never submits or changes anything.

usage: python pipeline/flu.py HUB_DIR OUT.json
Score: weighted interval score (WIS) as defined for the FluSight hub, over its 23 quantiles. Lower is better.
"""
import datetime as dt, json, sys
from pathlib import Path
import numpy as np
import pandas as pd

MODELS = {"FluSight-baseline": "CDC baseline", "FluSight-ensemble": "CDC ensemble", "SahilLab-Trio": "Trio (Sahil Lab)"}
Q = np.array([.01, .025, .05, .1, .15, .2, .25, .3, .35, .4, .45, .5, .55, .6, .65, .7, .75, .8, .85, .9, .95, .975, .99])
TARGET = "wk inc flu hosp"


def wis(y, q):
    """q: n x 23 matrix of quantiles. WIS written as the mean quantile (pinball) loss times two."""
    y = np.asarray(y, float)[:, None]
    return (2 * np.where(y >= q, Q * (y - q), (1 - Q) * (q - y))).mean(axis=1)


def season(d):
    y = d.year if d.month >= 8 else d.year - 1
    return f"{y}-{str(y + 1)[2:]}"


def load(hub, model):
    out = []
    for f in sorted((hub / "model-output" / model).glob("*.csv")):
        ref = dt.date.fromisoformat(f.name[:10])
        d = pd.read_csv(f, dtype={"location": str, "output_type_id": str}, low_memory=False)
        d = d[(d["target"] == TARGET) & (d["output_type"] == "quantile")]
        if d.empty:
            continue
        d = d.assign(q=d["output_type_id"].astype(float).round(3), value=pd.to_numeric(d["value"]))
        w = d.pivot_table(index=["location", "horizon", "target_end_date"], columns="q", values="value", aggfunc="first").reindex(columns=Q.round(3))
        w = w.dropna().reset_index(); w.insert(0, "ref", ref.isoformat()); w.insert(0, "model", model); out.append(w)
    return pd.concat(out, ignore_index=True)


def main(hub, out):
    hub = Path(hub)
    obs = pd.read_csv(hub / "target-data/target-hospital-admissions.csv", dtype={"location": str})
    names = dict(zip(obs["location"], obs["location_name"]))
    truth = obs.dropna(subset=["value"]).set_index(["location", "date"])["value"]
    f = pd.concat([load(hub, m) for m in MODELS], ignore_index=True)
    f["horizon"] = f["horizon"].astype(int)
    # Alignment. Every reference date is a Saturday, and the target week ends exactly horizon x 7 days later.
    ref, end = pd.to_datetime(f["ref"]), pd.to_datetime(f["target_end_date"])
    aligned = ((end - ref).dt.days == 7 * f["horizon"]) & (ref.dt.dayofweek == 5)
    checks = {"rows": len(f), "misaligned": int((~aligned).sum())}
    f = f[aligned & (f["horizon"] >= 0)]
    f["obs"] = [truth.get(k, np.nan) for k in zip(f["location"], f["target_end_date"])]
    scored = f.dropna(subset=["obs"]).copy()
    # Leakage. A forecast is due on the Wednesday before its reference date. The first published value for the target week must be later.
    ts = pd.read_parquet(hub / "target-data/time-series.parquet")
    ts = ts[ts["target"] == TARGET].assign(as_of=lambda d: d["as_of"].astype(str).str[:10], target_end_date=lambda d: d["target_end_date"].astype(str).str[:10])
    first = ts.groupby("target_end_date")["as_of"].min(); oldest = ts["as_of"].min()
    pairs = scored[["ref", "target_end_date"]].drop_duplicates()
    due = (pd.to_datetime(pairs["ref"]) - pd.Timedelta(days=3)).dt.strftime("%Y-%m-%d")
    seen = pairs["target_end_date"].map(first)
    known = seen.notna() & (seen > oldest)  # weeks already present in the oldest archived version cannot be tested this way
    checks.update(leak_pairs_checked=int(known.sum()), leak_pairs=int(len(pairs)), leaks=int((seen[known] <= due[known]).sum()), oldest_version=oldest, truth_version=max(ts["as_of"]))
    qcols = list(Q.round(3)); M = scored[qcols].to_numpy(float); y = scored["obs"].to_numpy(float)
    scored["wis"] = wis(y, M); scored["ae"] = np.abs(y - M[:, 11]); scored["err"] = M[:, 11] - y
    scored["c50"] = (y >= M[:, 6]) & (y <= M[:, 16]); scored["c95"] = (y >= M[:, 1]) & (y <= M[:, 21])
    scored["w95"] = M[:, 21] - M[:, 1]
    # FluSight also ranks on log(1 + x), so that large states do not dominate.
    scored["lwis"] = wis(np.log1p(y), np.log1p(np.clip(M, 0, None)))
    scored["season"] = [season(dt.date.fromisoformat(r)) for r in scored["ref"]]
    key = ["ref", "location", "horizon"]

    def summary(models, sel):
        """Average scores on exactly the same forecasts for every model compared."""
        s = scored[scored["model"].isin(models) & sel]
        n = s.groupby(key)["model"].nunique(); common = n[n == len(models)].index
        s = s.set_index(key).loc[common].reset_index() if len(common) else s.iloc[:0]
        rows = []
        for m in models:
            d = s[s["model"] == m]
            if d.empty:
                return None
            rows.append({"model": m, "n": len(d), "wis": d["wis"].mean(), "lwis": d["lwis"].mean(), "mae": d["ae"].mean(), "rmse": float(np.sqrt((d["err"] ** 2).mean())),
                         "bias": d["err"].mean(), "c50": d["c50"].mean(), "c95": d["c95"].mean(), "w95": d["w95"].mean()})
        b = next(r for r in rows if r["model"] == "FluSight-baseline")
        for r in rows:
            r["rel_wis"] = r["wis"] / b["wis"]; r["rel_lwis"] = r["lwis"] / b["lwis"]
        return {"dates": sorted(s["ref"].unique())[0::max(1, len(s["ref"].unique()) - 1)][:2], "n_dates": int(s["ref"].nunique()), "locations": int(s["location"].nunique()), "rows": rows}

    states = scored["location"] != "US"
    two, three = ["FluSight-baseline", "FluSight-ensemble"], list(MODELS)
    res = {"seasons": {}, "horizons": {}, "trio": {}, "by_date": []}
    for s in sorted(scored["season"].unique()):
        r = summary(two, states & (scored["season"] == s))
        if r:
            res["seasons"][s] = r
    for h in range(4):
        res["horizons"][str(h)] = summary(two, states & (scored["horizon"] == h))
    res["trio"]["all"] = summary(three, states)
    for h in range(4):
        r = summary(three, states & (scored["horizon"] == h))
        if r:
            res["trio"][str(h)] = r
    g = scored[states & scored["model"].isin(two)].groupby(["ref", "model"])["wis"].mean().unstack()
    res["by_date"] = [[r, round(a, 3), round(b, 3)] for r, a, b in zip(g.index, g[two[0]], g[two[1]]) if a == a and b == b]
    # National forecasts for the browser: median, 50% and 95% interval, with the outcome. Only target weeks that already have an outcome.
    nat = {}
    for loc in ["US", "24", "06", "48", "36", "12"]:
        d = scored[scored["location"] == loc]
        o = truth[loc]; last = scored["target_end_date"].max()
        nat[loc] = {"name": names[loc], "obs": [[k, float(v)] for k, v in o.sort_index().items() if "2023-09-01" <= k <= last],
                    "fc": {m: [[r["ref"], r["horizon"], *(round(float(r[c]), 1) for c in (.025, .25, .5, .75, .975))] for _, r in d[d["model"] == m].iterrows()] for m in MODELS}}
    json.dump({"schema": 1, "source": "cdcepi/FluSight-forecast-hub", "target": TARGET, "models": MODELS, "checks": checks, "results": res, "series": nat},
              open(out, "w"), separators=(",", ":"), allow_nan=False, default=lambda v: v.item())
    if checks["leaks"] or checks["misaligned"] > 0.001 * checks["rows"]:
        raise SystemExit(f"forecast alignment check failed: {checks}")
    print("flu:", checks, {s: round(r["rows"][1]["rel_wis"], 3) for s, r in res["seasons"].items()})


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
