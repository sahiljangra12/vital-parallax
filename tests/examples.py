"""Runs the Python, DuckDB and JavaScript examples that the site shows, against the built files."""
import functools, http.server, re, subprocess, threading, html
from pathlib import Path
import os
os.chdir("dist"); B = Path("indicator/life-expectancy/index.html").read_text(); D = Path("downloads/index.html").read_text()
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=".")); s.RequestHandlerClass.log_message = lambda *a: None; threading.Thread(target=s.serve_forever, daemon=True).start(); L = f"http://127.0.0.1:{s.server_port}/"
pre = lambda h: [html.unescape(re.sub(r"<[^>]+>", "", p)) for p in re.findall(r"<pre[^>]*>(.*?)</pre>", h, re.S)]; loc = lambda t: re.sub(r'https?://[^"]*?/(data/v1/)', L + r"\1", t)
one = next(p for p in pre(B) if "# Python" in p); py = loc(one.split("# Python")[1].split("# R\n")[0]); ns = {}; exec(py, ns); assert len(ns["df"]) > 10000 and {"entity_code", "year", "value"} <= set(ns["df"].columns)
import duckdb
q = re.search(r"SELECT.*?;", one, re.S)[0].replace("life-expectancy.csv", "data/v1/csv/life-expectancy.csv"); r = duckdb.sql(q).fetchall(); assert len(r) > 50 and r[0][0] == "India"
P = pre(D); a = loc(next(p for p in P if "urllib.request" in p)); out = subprocess.run(["python3", "-c", a], capture_output=True, text=True, check=True).stdout; assert 60 < float(out) < 80, out
j = loc(next(p for p in P if "await fetch" in p)); o2 = subprocess.run(["node", "--input-type=module", "-e", j], capture_output=True, text=True, check=True).stdout; assert float(o2) == float(out)
ns = {}; exec(loc(next(p for p in P if "panel = pd.concat" in p)), ns); assert ns["wide"].notna().all(axis=1).sum() > 5000
print("examples: Python, DuckDB, JavaScript and pandas panel all run")
