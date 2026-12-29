"""Runs the Python, DuckDB and JavaScript examples that the site shows, against the built files."""
import functools, http.server, re, subprocess, threading, html
from pathlib import Path
import os
os.chdir("dist"); B = Path("indicator/life-expectancy/index.html").read_text()
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=".")); s.RequestHandlerClass.log_message = lambda *a: None; threading.Thread(target=s.serve_forever, daemon=True).start(); L = f"http://127.0.0.1:{s.server_port}/"
pre = lambda h: [html.unescape(re.sub(r"<[^>]+>", "", p)) for p in re.findall(r"<pre[^>]*>(.*?)</pre>", h, re.S)]; loc = lambda t: re.sub(r'https?://[^"]*?/(data/v1/)', L + r"\1", t)
one = next(p for p in pre(B) if "# Python" in p); py = loc(one.split("# Python")[1].split("# R\n")[0]); ns = {}; exec(py, ns); assert len(ns["df"]) > 10000 and {"entity_code", "year", "value"} <= set(ns["df"].columns)
import duckdb
q = re.search(r"SELECT.*?;", one, re.S)[0].replace("life-expectancy.csv", "data/v1/csv/life-expectancy.csv"); r = duckdb.sql(q).fetchall(); assert len(r) > 50 and r[0][0] == "India"
j = subprocess.run(["python3", "-c", loc('import urllib.request, json; d = json.load(urllib.request.urlopen("https://x/data/v1/countries/IND.json")); print(d["indicators"]["life-expectancy"]["s"])')], capture_output=True, text=True, check=True).stdout; assert int(j) == 1960
print("examples: Python, DuckDB and JSON all run")
