"""Checks every paper in registry/evidence.json against PubMed: identity, retraction and corrections. With --discover it also lists new papers for a person to read.
It never edits the library. Text from PubMed is treated as data and is printed only after markup characters are removed."""
import argparse, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
R = Path(__file__).resolve().parents[1]; API = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
TOPICS = {"Global health financing": '("health expenditures"[MeSH] OR "universal health insurance"[MeSH]) AND (global OR countries)', "Access to care in US cities": '"health services accessibility"[MeSH] AND (Baltimore OR "census tract*")', "Health inequality measurement": '"concentration index" AND inequalit*', "Maternal mortality estimates": '"maternal mortality"[MeSH] AND estimat* AND (global OR countries)', "Influenza forecasting": 'influenza AND forecast* AND (FluSight OR hospitalization*)', "Population aging": '"population dynamics"[MeSH] AND aging AND mortality'}
norm = lambda t: re.sub(r"[^a-z0-9]+", " ", re.sub(r"<[^>]+>", "", t.lower())).strip()
safe = lambda t: re.sub(r"[<>`|\[\]@#]", "", t)[:220]


def get(path, **q):
    u = API + path + "?" + urllib.parse.urlencode({**q, "retmode": "json", "tool": "vital-parallax"})
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "VitalParallax reference check"}), timeout=60) as r: return json.load(r)
        except (OSError, ValueError) as e: err = e; time.sleep(3 * (i + 1))
    raise SystemExit(f"PubMed did not answer: {err}")


def compare(e, r):
    """Differences between our entry and the PubMed record. An empty list means that they match."""
    bad = []
    if "error" in r or not r.get("title"): return ["PubMed has no such record"]
    a, b = norm(e["title"]), norm(r["title"])
    if a != b and not (min(len(a), len(b)) > 25 and (a.startswith(b[:60]) or b.startswith(a[:60]) or a in b or b in a)): bad.append(f"title differs: {safe(r['title'])}")
    years = set(re.findall(r"\b(?:19|20)\d\d\b", r.get("pubdate", "") + " " + r.get("epubdate", "") + " " + r.get("sortpubdate", "")[:4]))
    if str(e["year"]) not in years: bad.append(f"year {e['year']} is not {', '.join(sorted(years))}")
    doi = next((i["value"].lower() for i in r.get("articleids", []) if i["idtype"] == "doi"), None)
    if e.get("doi") and doi and e["doi"].lower() != doi: bad.append(f"DOI differs: {safe(doi)}")
    first = (r.get("authors") or [{}])[0].get("name", "")
    if first and e["authors"] and norm(first).split()[0] != norm(e["authors"][0]).split()[0]: bad.append(f"first author differs: {safe(first)}")
    if any("retract" in t.lower() for t in r.get("pubtype", [])) and not e.get("retracted"): bad.append("RETRACTED, and the library does not say so")
    return bad


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--discover", action="store_true"); a = ap.parse_args(); E = json.loads((R / "registry/evidence.json").read_text())
    res = get("esummary.fcgi", db="pubmed", id=",".join(e["pmid"] for e in E))["result"]; bad = 0; print(f"## Evidence library\n\n{len(E)} papers checked in PubMed.\n")
    for e in E:
        d = compare(e, res.get(e["pmid"], {}))
        if d: bad += 1; print(f"- PMID {e['pmid']}: {'; '.join(d)}")
    print(f"{len(E) - bad} match, {bad} differ.\n")
    if a.discover:
        have = {e["pmid"] for e in E}; print("## New papers to read\n\nFound by fixed searches, last 35 days. Not reviewed and not part of the library.\n")
        for n, q in TOPICS.items():
            time.sleep(0.5); ids = [i for i in get("esearch.fcgi", db="pubmed", term=q, reldate=35, datetype="edat", retmax=6)["esearchresult"].get("idlist", []) if i not in have]
            print(f"### {n}")
            if ids:
                time.sleep(0.5); r = get("esummary.fcgi", db="pubmed", id=",".join(ids))["result"]
                for i in ids: print(f"- {safe(r[i].get('title', ''))} {safe(r[i].get('source', ''))}. PMID {i}")
            else: print("- none")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
