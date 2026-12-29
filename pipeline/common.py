"""Shared helpers. Standard library plus pandas/numpy only. Everything that arrives from outside is treated as untrusted data."""
import csv, gzip, hashlib, io, json, os, random, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = "VitalParallax-data-pipeline (+https://github.com/sahiljangra12/vital-parallax)"
MAX_BYTES = 200 * 1024 * 1024
ALLOWED_HOSTS = {"api.worldbank.org", "ghoapi.azureedge.net", "ec.europa.eu", "data.cdc.gov", "data.cms.gov", "data.hrsa.gov",
                 "www2.census.gov", "geocoding.geo.census.gov", "raw.githubusercontent.com", "api.crossref.org", "www.ebi.ac.uk"}


class FetchError(RuntimeError):
    pass


def fetch(url, tries=5, timeout=90, opener=urllib.request.urlopen, sleep=time.sleep):
    """GET with an explicit timeout, bounded retries and exponential backoff. Only allow-listed hosts."""
    host = url.split("/")[2]
    if host not in ALLOWED_HOSTS or not url.startswith("https://"):
        raise FetchError(f"host not allowed: {host}")
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
            with opener(req, timeout=timeout) as r:
                body = r.read(MAX_BYTES + 1)
                if len(body) > MAX_BYTES:
                    raise FetchError("response too large")
                if r.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
                return body
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code}"
            if e.code in (400, 401, 403, 404):
                break
        except Exception as e:  # network errors, timeouts, truncated bodies
            err = f"{type(e).__name__}: {e}"
        if i < tries - 1:
            sleep(min(60, 2 ** i + random.random()))
    raise FetchError(f"{url} -> {err}")


def fetch_lines(url, keep, timeout=300):
    """Read a very large text file line by line and hold on to the header and the wanted rows only."""
    if url.split("/")[2] not in ALLOWED_HOSTS or not url.startswith("https://"):
        raise FetchError("host not allowed")
    err = None
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=timeout) as r:
                head = r.readline().decode("latin-1").strip()
                return head, [l.decode("latin-1").strip() for l in r if keep(l[:40].decode("latin-1"))]
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise FetchError(f"{url} -> HTTP 404") from e
            err = e
        except Exception as e:  # network errors and truncated bodies
            err = e
        time.sleep(3 * (i + 1))
    raise FetchError(f"{url} -> {err}")


def fetch_json(url, **kw):
    return json.loads(fetch(url, **kw))


def registry():
    with open(ROOT / "registry/indicators.tsv", encoding="utf-8") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    for r in rows:
        r["topics"] = r["topics"].split(",")
        r["decimals"] = int(r["decimals"])
    return rows


def sha256(b):
    return hashlib.sha256(b).hexdigest()


def write_json(path, obj, indent=None):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=indent, sort_keys=False, allow_nan=False,
                               separators=(",", ":") if indent is None else None), encoding="utf-8")


def gz_bytes(data):
    """Deterministic gzip, so identical data always has an identical hash."""
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", mtime=0, compresslevel=9) as f:
        f.write(data)
    return buf.getvalue()
