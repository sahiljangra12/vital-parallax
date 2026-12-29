"""Verification layers 1-4: source, structure, meaning and statistics. Pure functions, so tests can feed them bad data."""
import math
import re
import numpy as np

OPEN_LICENSE = re.compile(r"CC[\s-]*BY[\s-]*(3|4)|CC0|public domain|creative commons attribution", re.I)
RESTRICTED = re.compile(r"NC|ND|restricted|non-?commercial", re.I)


def bounds(kind, unit):
    if kind == "share":
        return (0, 100)
    if kind in ("count", "ratio", "rate") or kind.startswith("money"):
        return (0, math.inf)
    if kind == "years":
        return (0, 120)
    if kind == "growth":
        return (-200, math.inf)  # log growth rates can fall below -100
    if kind == "index":
        m = re.search(r"\((\d+)[–-](\d+)\)$", unit)
        if m and int(m[2]) <= 100:
            return (int(m[1]), int(m[2]))
        return (0, math.inf)
    return (-math.inf, math.inf)


WHO_TERMS = "CC BY-NC-SA 3.0 IGO"  # WHO data may be republished without charge, with credit and on the same terms. Files that hold it say so.


def license_ok(text):
    return text == WHO_TERMS or bool(text) and bool(OPEN_LICENSE.search(text)) and not RESTRICTED.search(text)


def check(rows, meta, entity_codes, this_year):
    """rows: [(entity, year, value)]. Returns {'status','errors','flags','stats'}; any error blocks publication."""
    errors, flags = [], []
    if not license_ok(meta.get("license", "")):
        errors.append(f"L1 licence does not clearly allow redistribution: {meta.get('license') or 'not stated'}")
    if not meta.get("official_name"):
        errors.append("L1 official indicator name is missing")
    if not meta.get("unit"):
        errors.append("L2 unit is missing")
    if not rows:
        return {"status": "failed", "errors": errors + ["L2 no observations"], "flags": flags, "stats": {}}
    seen, bad_ent, bad_year, bad_val = set(), set(), 0, 0
    dup = 0
    for e, y, v in rows:
        if (e, y) in seen:
            dup += 1
        seen.add((e, y))
        if e not in entity_codes:
            bad_ent.add(e)
        if not isinstance(y, int) or not 1700 <= y <= this_year:
            bad_year += 1
        if not isinstance(v, (int, float)) or isinstance(v, bool) or not math.isfinite(v):
            bad_val += 1
    if dup:
        errors.append(f"L2 {dup} duplicate entity-year records")
    if bad_ent:
        errors.append(f"L2 unknown entity codes: {sorted(bad_ent)[:5]}")
    if bad_year:
        errors.append(f"L2 {bad_year} invalid years")
    if bad_val:
        errors.append(f"L2 {bad_val} non-numeric values")
    if errors and (bad_val or bad_year):
        return {"status": "failed", "errors": errors, "flags": flags, "stats": {}}  # later checks need clean types
    lo, hi = bounds(meta["kind"], meta["unit"])
    tol = 1e-6 if math.isinf(hi) else (hi - lo) * 1e-4
    out = [(e, y, v) for e, y, v in rows if v < lo - tol or v > hi + tol]
    if out:
        share = len(out) / len(rows)
        msg = f"L3 {len(out)} of {len(rows)} values outside [{lo}, {hi}], e.g. {out[0]}"
        (errors if share > 0.002 else flags).append(msg)
    # L4: unusually large single-year jumps, robust to scale. A flag prompts a look; it never deletes a value.
    series = {}
    for e, y, v in rows:
        series.setdefault(e, []).append((y, v))
    jumps = []
    for e, s in series.items():
        s.sort()
        ys = np.array([a for a, _ in s]); vs = np.array([b for _, b in s], float)
        if len(vs) < 8:
            continue
        d = np.diff(vs)[np.diff(ys) == 1]
        if len(d) < 6:
            continue
        mad = np.median(np.abs(d - np.median(d)))
        if mad > 0 and np.max(np.abs(d - np.median(d))) > 40 * mad:
            jumps.append(e)
    if jumps:
        flags.append(f"L4 large year-to-year jumps in {len(jumps)} entities, e.g. {', '.join(sorted(jumps)[:6])}")
    if len({v for _, _, v in rows}) < 3:
        errors.append("L4 series is practically constant")
    vals = np.array([v for _, _, v in rows], float)
    return {"status": "failed" if errors else "passed", "errors": errors, "flags": flags,
            "stats": {"n": len(rows), "entities": len(series), "min": float(vals.min()), "median": float(np.median(vals)),
                      "max": float(vals.max())}}


def compare_versions(old, new, old_meta, new_meta):
    """Returns (blocking reasons, summary) for a candidate version against the last verified one. old/new: {(entity, year): value}."""
    reasons = []
    if old_meta and old_meta.get("unit") != new_meta.get("unit"):
        reasons.append(f"unit changed from '{old_meta.get('unit')}' to '{new_meta.get('unit')}'")
    if not old:
        return reasons, {"added": len(new), "removed": 0, "revised": 0}
    removed = old.keys() - new.keys()
    added = new.keys() - old.keys()
    common = old.keys() & new.keys()
    rel = [abs(new[k] - old[k]) / max(abs(old[k]), 1e-9) for k in common if abs(old[k]) > 1e-9]
    revised = sum(1 for k in common if not math.isclose(old[k], new[k], rel_tol=1e-6, abs_tol=1e-9))
    if len(removed) > 0.3 * len(old):
        reasons.append(f"{len(removed)} of {len(old)} earlier observations disappeared")
    if rel and float(np.median(rel)) > 0.25:
        reasons.append(f"median revision is {np.median(rel):.0%}, which suggests a change of unit or definition")
    return reasons, {"added": len(added), "removed": len(removed), "revised": revised}
