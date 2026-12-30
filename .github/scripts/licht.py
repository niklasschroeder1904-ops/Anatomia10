# How each marked structure lights up on its picture (index.html: areaLit, MarkGlow), measured from the pictures: written as field
# "c" into window.ANATOMIA_AREAS, two letters for each outlined area in the order of their numbers. To be run again when a
# picture or an outline has changed (needs Pillow and numpy):
#
#     python3 .github/scripts/licht.py            writes index.html
#     python3 .github/scripts/licht.py --pruefen  only tells whether it is up to date
#
# An area keeps its own colour and only gets stronger in it: a pale one fuller, a light one a little darker, a dark one brighter,
# by as much as it takes to be seen equally well on all of them (ZIEL, a colour distance after CIEDE2000, in the middle of its
# points). What has no colour, the drawings in black and white, takes a light blue; what is black there turns blue itself.
import json, os, sys
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
MARK = "window.ANATOMIA_AREAS = "
ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
ZIEL, ZIEL_SCHWARZ = 10.5, 13
PALE, BLUE = np.array([0xBF, 0xD6, 0xFF]) / 255, np.array([0x17, 0x69, 0xE0]) / 255


def outline(s):
    """one outline as it is written in the page (decodeArea): points from 0 to 1"""
    r, o, a = ALPH.index, [], 4
    x, y = r(s[0]) * 32 + r(s[1]), r(s[2]) * 32 + r(s[3])
    o.append((x, y))
    while a < len(s):
        if s[a] == ".":
            x, y, a = r(s[a + 1]) * 32 + r(s[a + 2]), r(s[a + 3]) * 32 + r(s[a + 4]), a + 5
        else:
            x, y, a = x + r(s[a]) - 32, y + r(s[a + 1]) - 32, a + 2
        o.append((x, y))
    return [(x / 1023, y / 1023) for x, y in o]


def points(im, area):
    """the colours (0 to 1) of the points in an area, at most 3000 of them"""
    H, W = im.shape[:2]
    P = [[(x * W, y * H) for x, y in outline(s)] for s in area.split(" ")]
    xs, ys = [x for z in P for x, _ in z], [y for z in P for _, y in z]
    x0, y0, x1, y1 = max(0, int(min(xs))), max(0, int(min(ys))), min(W, int(max(xs)) + 2), min(H, int(max(ys)) + 2)
    m = np.zeros((y1 - y0, x1 - x0), bool)
    for z in P:
        i = Image.new("1", (x1 - x0, y1 - y0))
        ImageDraw.Draw(i).polygon([(x - x0, y - y0) for x, y in z], fill=1)
        m ^= np.array(i)
    p = im[y0:y1, x0:x1][m].astype(float) / 255
    return p if len(p) <= 3000 else p[np.random.default_rng(1).choice(len(p), 3000, False)]


def lab(c):
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    x = c @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def distance(p, q):
    """how different two sets of points look, in the middle (CIEDE2000)"""
    (L1, a1, b1), (L2, a2, b2) = lab(p).T, lab(q).T
    Cm = (np.hypot(a1, b1) + np.hypot(a2, b2)) / 2
    G = 0.5 * (1 - np.sqrt(Cm**7 / (Cm**7 + 25.0**7)))
    a1, a2 = a1 * (1 + G), a2 * (1 + G)
    C1, C2 = np.hypot(a1, b1), np.hypot(a2, b2)
    h1, h2 = np.degrees(np.arctan2(b1, a1)) % 360, np.degrees(np.arctan2(b2, a2)) % 360
    dh = h2 - h1
    dh = np.where(C1 * C2 == 0, 0, np.where(dh > 180, dh - 360, np.where(dh < -180, dh + 360, dh)))
    dL, dC, dH = L2 - L1, C2 - C1, 2 * np.sqrt(C1 * C2) * np.sin(np.radians(dh / 2))
    Lm, Cm, hs = (L1 + L2) / 2, (C1 + C2) / 2, h1 + h2
    hm = np.where(np.abs(h1 - h2) > 180, np.where(hs < 360, hs / 2 + 180, hs / 2 - 180), hs / 2)
    cos = lambda x: np.cos(np.radians(x))
    T = 1 - 0.17 * cos(hm - 30) + 0.24 * cos(2 * hm) + 0.32 * cos(3 * hm + 6) - 0.2 * cos(4 * hm - 63)
    SL, SC, SH = 1 + 0.015 * (Lm - 50) ** 2 / np.sqrt(20 + (Lm - 50) ** 2), 1 + 0.045 * Cm, 1 + 0.015 * Cm * T
    RT = -2 * np.sqrt(Cm**7 / (Cm**7 + 25.0**7)) * np.sin(np.radians(60 * np.exp(-(((hm - 275) / 25) ** 2))))
    return float(np.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * dC / SC * dH / SH).mean())


# what the page draws (MarkGlow), in the way browsers reckon it
def fuller(p, b, s):
    p = np.clip(p * b, 0, 1)
    y = (p @ np.array([0.213, 0.715, 0.072]))[:, None]
    return np.clip(y + s * (p - y), 0, 1)


def pale(p, b):
    return np.clip(p * PALE * b, 0, 1)


def blue(p, k):
    p = p * PALE
    return p + k * (1 - (1 - p) * (1 - BLUE) - p)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def look(p):
    """the two letters for an area with these points"""
    L, a, b = lab(p).T
    C, light = np.hypot(a, b), float(L.mean())
    if np.median(C) < 4:
        u = round(float(np.clip((88 - light) / 100, 0, 0.3)), 2)
        if light >= 35 and distance(p, pale(p, 1 + u)) >= 9:
            return "-" + ALPH[round(u * 100)]
        for k in np.arange(0.16, 1.0, 0.04):
            if distance(p, blue(p, k)) >= ZIEL_SCHWARZ:
                break
        return "_" + ALPH[round(round(float(k), 2) * 50)]
    c, h = max(4.0, float(np.percentile(C, 75))), float(np.degrees(np.arctan2(b.mean(), a.mean())) % 360)
    # colours that are strongest when they are light (yellow, green, turquoise) turn brown when made darker: they hardly are
    pure = smooth(h, 45, 80) * (1 - smooth(h, 205, 245))
    s = float(np.clip(1 + 28 / c, 1.3, 4))
    b = 1.2 + max(0, 52 - light) * 0.006 if light < 52 else 1 - (0.06 + 0.0025 * min(c, 60)) * (1 - 0.6 * pure)
    for t in np.arange(0.5, 1.75, 0.05):
        B, S = float(np.clip(1 + (b - 1) * t, 0.76, 1.42)), float(np.clip(1 + (s - 1) * t, 1.15, 4.15))
        if distance(p, fuller(p, B, S)) >= ZIEL:
            break
    return ALPH[round((round(B, 2) - 0.7) * 80)] + ALPH[round((round(S, 2) - 1) * 20)]


def picture(kv):
    name, v = kv
    im = np.asarray(Image.open(os.path.join(ROOT, name)).convert("RGB"))
    return name, "".join(look(points(im, v["a"][k])) for k in sorted(v["a"], key=int))


if __name__ == "__main__":
    page = os.path.join(ROOT, "index.html")
    t = open(page, encoding="utf-8").read()
    at = t.index(MARK) + len(MARK)
    data, end = json.JSONDecoder().raw_decode(t[at:])
    with Pool() as pool:
        new = dict(pool.map(picture, [(k, v) for k, v in data.items() if v["a"]], chunksize=2))
    old = {k: v["c"] for k, v in data.items() if v.get("c")}
    other = [k for k in data if new.get(k) != old.get(k)]
    print(sum(len(c) // 2 for c in new.values()), "Flächen auf", len(new), "Bildern;", len(other), "Bilder neu" + (": " + ", ".join(other[:8]) if other else ""))
    if "--pruefen" in sys.argv:
        sys.exit(1 if other else 0)
    for k, v in data.items():
        v.pop("c", None)
        if k in new:
            v["c"] = new[k]
    open(page, "w", encoding="utf-8").write(t[:at] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + t[at + end :])
