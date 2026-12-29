"""Weekly operations report in Markdown. Public information only."""
import datetime as dt, json, subprocess
from pathlib import Path
now = dt.datetime.now(dt.timezone.utc); m = json.loads(Path("snapshot/current/manifest.json").read_text()); q = json.loads(Path("snapshot/current/quarantine.json").read_text()); x = json.loads(Path("snapshot/current/crosscheck.json").read_text())["tests"]
def gh(*a):
    r = subprocess.run(["gh", *a], capture_output=True, text=True); return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else []
since = (now - dt.timedelta(days=7)).strftime("%Y-%m-%d"); runs = gh("run", "list", "--limit", "100", "--created", f">={since}", "--json", "name,conclusion,startedAt,updatedAt")
print(f"## VitalParallax weekly report, {now:%Y-%m-%d}\n\n### Data\n- Version {m['version']}: {m['n_indicators']} indicators, {m['n_observations']:,} observations\n- On hold: {len(q)}" + "".join(f"\n  - {i['title']}: {i['reasons'][0][:140]}" for i in q))
print(f"- Independent checks: {sum(t['passed'] for t in x)} of {len(x)} agree" + "".join(f"\n  - differs: {t['name']}" for t in x if not t["passed"]))
wk = [h for h in m["history"] if h["at"] >= since]; print(f"- Data versions this week: {len(wk)}")
print("\n### Automation\n| Workflow | Runs | Failed | Minutes |\n|---|---|---|---|")
for n in sorted({r["name"] for r in runs}):
    g = [r for r in runs if r["name"] == n]; mins = sum((dt.datetime.fromisoformat(r["updatedAt"]) - dt.datetime.fromisoformat(r["startedAt"])).total_seconds() for r in g) / 60; print(f"| {n} | {len(g)} | {sum(r['conclusion'] == 'failure' for r in g)} | {mins:.0f} |")
print("\nActions minutes are free for public repositories.\n\n### Waiting for a person\n- Research status: no study has been reviewed by an outside expert.\n- Approve unit or definition changes in registry/approved-changes.json when a series is on hold for that reason.")
for f in ("cross.log", "repro.log", "links.log"):
    if Path(f).exists(): print(f"\n### {f}\n```\n{Path(f).read_text()[-2500:]}\n```")
