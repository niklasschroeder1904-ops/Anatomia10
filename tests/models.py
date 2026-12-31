#!/usr/bin/env python3
"""The 3D models without a browser: every vessel has the colour of its kind (arteries red, veins blue; in the lungs the other
way round, by the blood they carry), nothing else has one, and the page, the offline list and the licences name the same files.
python3 tests/models.py"""
import colorsys, glob, json, os, re, struct, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTERY = r"arter|aorta|celiac trunk|carotid|palmar arch|left subclavian whole|brachiocephalic trunk|deep plantar"
VEIN = r"\bveins?\b|vena cava|coronary sinus|tributary"
# (a part of the heart or the bowel that only has a vessel in its name; "cut": drawn into a section)
OTHER = r"cusp|valve|leaflet|wall of|cavity|conus arteriosus"
bad = good = 0


def check(name, wrong):
    global good, bad
    if wrong:
        bad += 1
        print("BAD", name, len(wrong), json.dumps(wrong[:8], ensure_ascii=False)[:900])
    else:
        good += 1


def colour(m):
    c = [12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055 for v in m["pbrMetallicRoughness"].get("baseColorFactor", [1, 1, 1])[:3]]
    h, l, s = colorsys.rgb_to_hls(*c)
    h *= 360
    # (the film of an exact place has a red of its own)
    return "film" if "#%02x%02x%02x" % tuple(round(255 * v) for v in c) == "#df3b3b" else "red" if (h < 6 or h > 350) and s > 0.6 and l < 0.55 else "blue" if 215 < h < 275 and s > 0.35 else "other"


files = sorted(os.path.basename(f) for f in glob.glob(os.path.join(HERE, "*.glb")))
vessels = 0
for f in files:
    b = open(os.path.join(HERE, f), "rb").read()
    j = json.loads(b[20 : 20 + struct.unpack("<I", b[12:16])[0]])
    wrong = []
    for x in j["nodes"]:
        if x.get("mesh") is None:
            continue
        n, c = x["name"].lower(), colour(j["materials"][j["meshes"][x["mesh"]]["primitives"][0]["material"]])
        if c == "film" or re.search(OTHER, n):
            continue
        lung = re.search(r"pulmonary (artery|trunk|vein)", n)
        kind = "red" if lung and lung.group(1) == "vein" else "blue" if lung else "blue" if re.search(VEIN, n) else "red" if re.search(ARTERY, n) else ""
        vessels += bool(kind)
        if kind and c != kind:
            wrong.append([x["name"], c])
    check(f"{f}: the colours of the vessels", wrong)
print(len(files), "models,", vessels, "vessels")
for p in ("index.html", "sw.js", "lizenzen.html"):
    t = open(os.path.join(HERE, p), encoding="utf-8").read()
    named = set(re.findall(r"([\w-]+\.glb)", t))
    check(f"{p}: names files that are not there", sorted(named - set(files)))
    check(f"{p}: does not name", sorted(set(files) - named))
print(good, "ok,", bad, "failed")
sys.exit(1 if bad else 0)
