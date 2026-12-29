"""Turns the word VitalParallax into outlines from IBM Plex Sans (SIL Open Font License), so logo files need no font. Run once: python scripts/build-wordmark.py FONT.ttf"""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
def run(weight, word, x, size=40, base=46, track=-0.02):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": weight, **({"wdth": 100} if any(a.axisTag == "wdth" for a in TTFont(sys.argv[1])["fvar"].axes) else {})}); k = size / f["head"].unitsPerEm; gs = f.getGlyphSet(); cm = f.getBestCmap(); out = []
    for ch in word:
        g = cm[ord(ch)]; p = SVGPathPen(gs, lambda v: f"{v:.2f}".rstrip("0").rstrip(".")); gs[g].draw(TransformPen(p, (k, 0, 0, -k, x, base))); out.append(p.getCommands()); x += gs[g].width * k + size * track
    return "".join(out), x
a, x = run(640, "Vital", 78); b, end = run(380, "Parallax", x)
json.dump({"a": a, "b": b, "start": 78, "end": round(end, 1)}, open("src/content/wordmark.json", "w"))
print("width", end)
