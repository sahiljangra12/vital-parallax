"""Reruns a study from its frozen data and compares every number with the published results. Tolerance: 1e-5 relative."""
import json, math, re, shutil, subprocess, sys, tempfile
from pathlib import Path
rid = sys.argv[1] if len(sys.argv) > 1 else ""
if not re.fullmatch(r"AO-\d{4}-\d{3}", rid): sys.exit("usage: reproduce.py AO-2026-001")
root = Path(__file__).resolve().parent.parent / "research/investigations"
if not (root / rid).exists(): sys.exit(f"{rid} does not exist")
old = json.loads((root / rid / "results.json").read_text())
with tempfile.TemporaryDirectory() as t:
    shutil.copytree(root / rid, Path(t) / "a/b" / rid); shutil.copy(root / "common.py", Path(t) / "a/b/common.py")
    subprocess.run([sys.executable, str(Path(t) / "a/b" / rid / "analyze.py")], check=True, stdout=subprocess.DEVNULL)
    new = json.loads((Path(t) / "a/b" / rid / "results.json").read_text())
n = [0]; bad = []
def cmp(a, b, p):
    if isinstance(a, dict) and isinstance(b, dict) and a.keys() == b.keys(): [cmp(a[k], b[k], f"{p}.{k}") for k in a]
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b): [cmp(x, y, f"{p}[{i}]") for i, (x, y) in enumerate(zip(a, b))]
    else:
        n[0] += 1; ok = math.isclose(a, b, rel_tol=1e-5, abs_tol=1e-9) if isinstance(a, (int, float)) and isinstance(b, (int, float)) else a == b
        if not ok: bad.append(f"{p}: {a} != {b}")
cmp(old, new, rid)
print(f"{rid}: {n[0]} values compared, {len(bad)} differ"); print("\n".join(bad[:20]))
sys.exit(bool(bad))
