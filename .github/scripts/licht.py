# How each structure is marked on its picture (index.html: MARKS, areaLit, MarkGlow), measured from the pictures: written as field
# "c" into window.ANATOMIA_AREAS, four letters for each outlined area in the order of their numbers: the colour of its name and of
# the line to it, then (two) how the area itself lights up, then in which colour it shines beyond its edge where it is thin or tiny.
# To be run again when a picture or an outline has changed (needs Pillow and numpy):
#
#     python3 .github/scripts/licht.py            writes index.html
#     python3 .github/scripts/licht.py --pruefen  only tells whether it is up to date
#
# Name and line are blue, green or orange: the one that goes with the colour of the area (LINE_FOR), so that like structures look alike,
# but where that one does not show well enough on this picture and another one shows better, the other (line).
# An area keeps its own colour and only gets stronger in it: a pale one fuller, a light one a little darker, a dark one brighter,
# by as much as it takes to be seen equally well on all of them (ZIEL, a colour distance after CIEDE2000, in the middle of its
# points, at the height of the pulse, a small one more; GLOW: how much of it is seen on the average). What has no colour, the drawings in black and white, takes a light tone of the line's colour;
# what is black there turns that colour itself. Where a vessel or a muscle lies across a pale area, fuller colours would make that
# one shine and not the area: such an area takes a light tone of its own colour (own), which leaves strong colours as they are.
import colorsys, json, os, sys
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
MARK = "window.ANATOMIA_AREAS = "
ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
ZIEL, ZIEL_SCHWARZ = 10.5, 13
# a small area needs more, up to so much where it is as wide as a twentieth of its picture
ZIEL_KLEIN = 17
GLOW = 0.6
rgb = lambda h: np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)]) / 255
# as MARKS in the page: the line, and the light tone for what has no colour of its own
MARKS = {"b": (rgb("1769E0"), rgb("BFD6FF")), "g": (rgb("0A9A4A"), rgb("BFEBCD")), "o": (rgb("E85D00"), rgb("FFD9B8"))}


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


def distances(p, q):
    """how different two sets of points look, point by point (CIEDE2000)"""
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
    return np.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * dC / SC * dH / SH)


def distance(p, q):
    """the same, in the middle"""
    return float(distances(p, q).mean())


# what the page draws (MarkGlow), in the way browsers reckon it
def fuller(p, b, s):
    p = np.clip(p * b, 0, 1)
    y = (p @ np.array([0.213, 0.715, 0.072]))[:, None]
    return np.clip(y + s * (p - y), 0, 1)


def pale(p, b, m):
    return np.clip(p * MARKS[m][1] * b, 0, 1)


def black(p, k, m):
    p = p * MARKS[m][1]
    return p + k * (1 - (1 - p) * (1 - MARKS[m][0]) - p)


# a light tone laid over an area: its colour (one of 64, all around the circle) and how strong it is (OWN: the letter for it)
HUES = np.array([colorsys.hsv_to_rgb(i / 64, 1, 1) for i in range(64)])
OWN = {"A": 0.08, "B": 0.14, "C": 0.2, "D": 0.27, "E": 0.34, "7": 0.42, "8": 0.5, "9": 0.6}


def own(p, h, s):
    return p * (1 - s * (1 - HUES[h]))


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def aim(im, area):
    """how clear the change of an area has to be, after its size"""
    H, W = im.shape[:2]
    P = [np.array(outline(s)) * [W, H] for s in area.split(" ")]
    s = sum(abs(np.dot(z[:, 0], np.roll(z[:, 1], -1)) - np.dot(z[:, 1], np.roll(z[:, 0], -1))) / 2 for z in P) / len(P)
    return ZIEL_KLEIN - (ZIEL_KLEIN - ZIEL) * float(smooth(np.sqrt(s) / W, 0.05, 0.17))


def look(p, m, ziel=ZIEL):
    """how an area with these points and a mark of the colour m lights up: two letters, and the function that does it"""
    L, a, b = lab(p).T
    C, light = np.hypot(a, b), float(L.mean())
    if np.median(C) < 4:
        u = round(float(np.clip((88 - light) / 100, 0, 0.3)), 2)
        if light >= 35 and distance(p, pale(p, 1 + u, m)) >= 9:
            return "-" + ALPH[round(u * 100)], lambda q: pale(q, 1 + u, m)
        for k in np.arange(0.16, 1.0, 0.04):
            if distance(p, black(p, k, m)) >= ZIEL_SCHWARZ:
                break
        k = round(round(float(k), 2) * 50)
        return "_" + ALPH[k], lambda q: black(q, k / 50, m)
    c, h = max(4.0, float(np.percentile(C, 75))), float(np.degrees(np.arctan2(b.mean(), a.mean())) % 360)
    # colours that are strongest when they are light (yellow, green, turquoise) turn brown when made darker: they hardly are
    pure = smooth(h, 45, 80) * (1 - smooth(h, 205, 245))
    s = float(np.clip(1 + 28 / c, 1.3, 4))
    b = 1.2 + max(0, 52 - light) * 0.006 if light < 52 else 1 - (0.06 + 0.0025 * min(c, 60)) * (1 - 0.6 * pure)
    for t in np.arange(0.5, 1.75, 0.05):
        B, S = float(np.clip(1 + (b - 1) * t, 0.76, 1.42)), float(np.clip(1 + (s - 1) * t, 1.15, 4.15))
        if distance(p, fuller(p, B, S)) >= ziel:
            break
    u, v = round((round(B, 2) - 0.7) * 80), round((round(S, 2) - 1) * 20)
    as_is = lambda q: fuller(q, 0.7 + u / 80, 1 + v / 20)
    n = shining(p, as_is)
    if len(p) >= 40 and light >= 55 and np.median(C) <= 26 and 0.012 < n <= 0.16:
        k, f = tone(p, ziel)
        if k and shining(p, f) < 0.3 * n and spoilt(p, f) <= max(0.02, 0.35 * n):
            return k, f
    return ALPH[u] + ALPH[v], as_is


def seen(p, f):
    """how colourful the points of an area are, before and as the page shows them lit, and by how much their hue turns"""
    A, B = lab(p), lab((1 - GLOW) * p + GLOW * f(p))
    turn = np.arctan2(B[:, 2], B[:, 1]) - np.arctan2(A[:, 2], A[:, 1])
    return np.hypot(A[:, 1], A[:, 2]), np.hypot(B[:, 1], B[:, 2]), np.degrees(np.abs((turn + np.pi) % (2 * np.pi) - np.pi))


def shining(p, f):
    """how much of an area gains much more colour than the area as a whole and sticks out of it: something that lies across it"""
    a, b, _ = seen(p, f)
    return float(((b - a > np.median(b - a) + 9) & (b > np.median(b) + 26) & (a > np.median(a) + 16)).mean())


def spoilt(p, f):
    """how much of an area loses its colour or gets another one"""
    a, b, turn = seen(p, f)
    return float((((a > 5) & (turn > 45)) | ((a > 9) & (turn > 28)) | ((a > 6) & (b < a - 3.5))).mean())


def tone(p, ziel=ZIEL):
    """the light tone of its own colour that makes an area as clear as the others (letters and function), if there is one"""
    c = np.median(lab(p), 0)
    for l, s in OWN.items():
        t = np.array([np.median(lab(own(p, h, s)), 0) for h in range(64)])
        turn = np.abs((np.arctan2(t[:, 2], t[:, 1]) - np.arctan2(c[2], c[1]) + np.pi) % (2 * np.pi) - np.pi)
        h = int(np.argmin(np.where(np.hypot(t[:, 1], t[:, 2]) > np.hypot(c[1], c[2]), turn, 9)))
        f = lambda q, h=h, s=s: own(q, h, s)
        if distance(p, f(p)) >= ziel or l == "9":
            return l + ALPH[h], f
    return None, None


def beside(im, area):
    """the colours along the edge of an area where the line runs: those just inside and those just outside of it"""
    H, W = im.shape[:2]
    P = [np.array(outline(s)) * [W, H] for s in area.split(" ")]
    ends = [np.roll(z, -1, 0) for z in P]

    def inside(x, y):
        n = 0
        for a, b in zip(P, ends):
            c = (a[:, 1] > y) != (b[:, 1] > y)
            n += int(np.count_nonzero(x < (b[c, 0] - a[c, 0]) * (y - a[c, 1]) / (b[c, 1] - a[c, 1]) + a[c, 0]))
        return n % 2 == 1

    d, step, o = max(1.5, 0.0055 * W), max(1.0, sum(np.hypot(*(b - a).T).sum() for a, b in zip(P, ends)) / 90), ([], [])
    for a, b in ((a, b) for z in zip(P, ends) for a, b in zip(*z)):
        l = np.hypot(*(b - a))
        for t in np.arange(min(step, l) / 2, l, step):
            for s in (1, -1):
                x, y = a + (b - a) * t / l + s * d * np.array([a[1] - b[1], b[0] - a[0]]) / l
                if 0 <= x < W and 0 <= y < H:
                    o[0 if inside(x, y) else 1].append(im[int(y), int(x)] / 255)
    return [np.array(x) for x in o]


# the line for an area whose colour has this hue (up to so many degrees); for one that is nearly grey: a bone, a drawing
LINE_FOR = [(68, "g"), (165, "b"), (300, "o"), (360, "g")]
LINE_PALE = "o"
# a structure shines in its own colour at its fullest (one of 62, all around the circle; yellow a little towards orange: on paper it
# could not be seen); where that one hardly changes what lies beside it, a red muscle among others, in the next one to it that does
# (red: amber, blue: light blue; no yellow, no purple). What has no colour shines in that of its mark ("-")
SHINE = np.array([colorsys.hls_to_rgb(i / 62, 0.5, 0.95) for i in range(62)])


def shine(p, out, m, k):
    """the letter for the colour in which an area with these points (its mark: m, its look: k) shines on what lies beside it"""
    _, a, b = lab(p).T
    if k[0] in "-_" or np.median(np.hypot(a, b)) < 5:
        return "-"
    r, g, b = np.median(p, 0)
    h = colorsys.rgb_to_hls(r, g, b)[0] * 360
    h = 40 if 40 < h < 78 else h
    at = lambda h: round(h / 360 * 62) % 62
    if len(out) < 3:
        return ALPH[at(h)]
    over = lambda c: float(np.percentile(distances(out, 0.4 * out + 0.6 * c), 40))
    near = [h] + [x for x in ((h + d) % 360 for d in (22, -22, 36, -36, 50, -50)) if not (46 < x < 95 or 255 < x < 340)]
    s = [over(SHINE[at(x)]) for x in near]
    return ALPH[at(next((x for x, y in zip(near, s) if y >= 15), near[int(np.argmax(s))]))]


def line(p, near, out):
    """the colour of the line around an area with these points, at its edge and beside it: b, g or o"""
    _, a, b = lab(p).T
    e = lab(near if len(near) > 2 else p).mean(0)
    c, h = np.hypot(e[1], e[2]), np.degrees(np.arctan2(e[2], e[1])) % 360
    m = LINE_PALE if c < 14 or np.median(np.hypot(a, b)) < 4 else next(m for u, m in LINE_FOR if h < u or u == 360)
    if min(len(near), len(out)) < 3:
        return m
    # how well each one shows on most of the way around: against the area's edge and the whole of it, lit, and against what lies
    # beside it
    s = {}
    for k, v in MARKS.items():
        lit = look(p, k)[1]
        s[k] = min(np.percentile(distances(x, np.repeat(v[0][None], len(x), 0)), 25) for x in [(1 - GLOW) * x + GLOW * lit(x) for x in (near, p)] + [out])
    best = max(s, key=s.get)
    return best if s[m] < 28 and s[best] >= s[m] + 4 else m


def picture(kv):
    name, v = kv
    im = np.asarray(Image.open(os.path.join(ROOT, name)).convert("RGB"))
    o = ""
    for k in sorted(v["a"], key=int):
        p = points(im, v["a"][k])
        near, out = beside(im, v["a"][k])
        m = line(p, near, out)
        l = look(p, m, aim(im, v["a"][k]))[0]
        o += m + l + shine(p, out, m, l)
    return name, o


if __name__ == "__main__":
    page = os.path.join(ROOT, "index.html")
    t = open(page, encoding="utf-8").read()
    at = t.index(MARK) + len(MARK)
    data, end = json.JSONDecoder().raw_decode(t[at:])
    with Pool() as pool:
        new = dict(pool.map(picture, [(k, v) for k, v in data.items() if v["a"]], chunksize=2))
    old = {k: v["c"] for k, v in data.items() if v.get("c")}
    other = [k for k in data if new.get(k) != old.get(k)]
    print(sum(len(c) // 4 for c in new.values()), "Flächen auf", len(new), "Bildern;", len(other), "Bilder neu" + (": " + ", ".join(other[:8]) if other else ""))
    if "--pruefen" in sys.argv:
        sys.exit(1 if other else 0)
    for k, v in data.items():
        v.pop("c", None)
        if k in new:
            v["c"] = new[k]
    open(page, "w", encoding="utf-8").write(t[:at] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + t[at + end :])
