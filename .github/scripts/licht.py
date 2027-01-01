# How each structure is marked on its picture (index.html: MARKS, areaLit, MarkGlow), measured from the pictures: written as field
# "c" into window.ANATOMIA_AREAS, four letters for each outlined area in the order of their numbers: the colour of its name and of
# the line to it, then (two) how the area itself lights up, then in which colour it shines beyond its edge where it is thin or tiny.
# Field "s" says where an outline runs without an edge in the picture (a part of a bone, a piece of an artery): there the light ends
# softly (index.html: softEnds), five letters for each such stretch: the outline, its start and its length on the way around.
# Field "h" says how far an area may shine beyond its edges if it is a net or a pattern of many small pieces (reach): no farther
# than what lies between them stays open. Field "g": the colours in which the pieces of an area of several colours shine, a net of
# arteries and veins, a letter for each of its outlines.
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
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
MARK = "window.ANATOMIA_AREAS = "
ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
ZIEL, ZIEL_SCHWARZ = 10.5, 13
# a small area needs more, up to so much where it is as wide as a twentieth of its picture
ZIEL_KLEIN = 17
# fine lines close together that cannot shine beyond their edges, a net, the strands of a tissue, still more
ZIEL_FEIN = 27
# and so far they stand out from what lies between them
APART = 22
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


def points(im, area, core=False):
    """the colours (0 to 1) of the points in an area, at most 3000 of them (core: without those at its edge)"""
    H, W = im.shape[:2]
    P = [[(x * W, y * H) for x, y in outline(s)] for s in area.split(" ")]
    xs, ys = [x for z in P for x, _ in z], [y for z in P for _, y in z]
    x0, y0, x1, y1 = max(0, int(min(xs))), max(0, int(min(ys))), min(W, int(max(xs)) + 2), min(H, int(max(ys)) + 2)
    m = np.zeros((y1 - y0, x1 - x0), bool)
    for z in P:
        i = Image.new("1", (x1 - x0, y1 - y0))
        ImageDraw.Draw(i).polygon([(x - x0, y - y0) for x, y in z], fill=1)
        m ^= np.array(i)
    if core:
        m = np.array(Image.fromarray((np.pad(m, 1) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)))[1:-1, 1:-1] > 0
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


# areas of two strong colours of which one tone would spoil the other, a vein that goes from red to blue, two fields of the cortex, the
# lid of the larynx with its cartilage, nerves of both eyes: each part gets fuller in its own (the two letters for it, see look)
BOTH = {
    "2139_Fetal_Circulation.jpg": {"6": "QQ"},
    "1307_Brodmann_Areas.jpg": {"8": "QQ", "9": "QQ"},
    "2306_The_Larynx.jpg": {"10": "QQ"},
    "1204_Optic_Nerve_vs_Optic_Tract.jpg": {"1": "YU", "3": "YU"},
}


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def aim(im, area):
    """how clear the change of an area has to be, after its size"""
    H, W = im.shape[:2]
    P = [np.array(outline(s)) * [W, H] for s in area.split(" ")]
    s = sum(abs(np.dot(z[:, 0], np.roll(z[:, 1], -1)) - np.dot(z[:, 1], np.roll(z[:, 0], -1))) / 2 for z in P) / len(P)
    return ZIEL_KLEIN - (ZIEL_KLEIN - ZIEL) * float(smooth(np.sqrt(s) / W, 0.05, 0.17))


def many(p):
    """whether an area has several colours, a net of arteries and veins: hardly any tone goes with all of them"""
    _, a, b = lab(p).T
    c = np.hypot(a, b) > 14
    if c.mean() < 0.4:
        return False
    h = np.arctan2(b[c], a[c])
    mid = np.arctan2(np.sin(h).mean(), np.cos(h).mean())
    return bool((np.abs((h - mid + np.pi) % (2 * np.pi) - np.pi) > np.radians(55)).mean() > 0.2)


def look(p, m, ziel=ZIEL, broad=False, core=None):
    """how an area with these points and a mark of the colour m lights up: two letters, and the function that does it (broad: no
    vessel, no nerve, see breadth; core: the points that show its colour, if its edges have another one, see tinged)"""
    L, a, b = lab(p).T
    C, light = np.hypot(a, b), float(L.mean())
    # what is solid black (a dot, an arrow, a hole) turns the colour of the line itself; a muscle drawn in tones of dark grey does not
    if np.median(L) < 30 and np.median(C) < 20 and ((L > 6) & (L < 70)).mean() < 0.3:
        return "_" + ALPH[40], lambda q: black(q, 0.8, m)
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
    s, mixed = float(np.clip(1 + 28 / c, 1.3, 4)), np.median(C) > 18 and many(p)

    def fit(dark):
        b = 1.2 + max(0, 52 - light) * 0.006 if dark else 1 - (0.06 + 0.0025 * min(c, 60)) * (1 - 0.6 * pure)
        for t in np.arange(0.5, 1.75, 0.05):
            B, S = float(np.clip(1 + (b - 1) * t, 0.76, 1.42)), float(np.clip(1 + (s - 1) * t, 1.15, 1.8 if mixed else 4.15))
            if distance(p, fuller(p, B, S)) >= ziel:
                break
        return B, S

    # a strong colour of middle lightness, a vessel, gets brighter as a dark one does; but where that would turn a broad red into
    # orange, a chamber of the heart, a muscle, it stays red and only gets fuller. So does an area of several colours that would
    # turn glaring pink in one of them
    B, S = fit(light < 52 + 8 * smooth(c, 35, 55))
    if light >= 52 and B > 1:
        B0, S0 = fit(False)
        q, r = lab(fuller(p, B0, S0)), lab(fuller(p, B, S))
        x, y, d = np.median(q, 0), np.median(r, 0), distance(p, fuller(p, B0, S0))
        red = 25 <= np.degrees(np.arctan2(x[2], x[1])) <= 55
        pink = mixed and ((np.hypot(r[:, 1], r[:, 2]) > 55) & (np.degrees(np.arctan2(r[:, 2], r[:, 1])) % 360 > 285)).mean() > 0.08
        if (broad and red and d >= 7 and np.hypot(x[1], x[2]) >= np.hypot(y[1], y[2])) or (pink and d >= 6):
            B, S = B0, S0
    u, v = round((round(B, 2) - 0.7) * 80), round((round(S, 2) - 1) * 20)
    as_is = lambda q: fuller(q, 0.7 + u / 80, 1 + v / 20)
    if mixed:
        # (pale and of several colours, a socket of many bones, a disc with vessels on it: a light orange over all of them)
        return tone(p, ziel, 6) if light >= 60 else (ALPH[u] + ALPH[v], as_is)
    # purple and pink would turn glaring, all there is to see of the picture: purple grows blue, pink red
    x = np.median(lab(as_is(p)), 0)
    i = float(np.degrees(np.arctan2(x[2], x[1])) % 360)
    if (i > 302 or i < 8) and np.hypot(x[1], x[2]) >= 26:
        return tone(p, ziel, 40 if 270 < h < 352 - 0.8 * (min(max(c, 20), 40) - 20) else 2)
    # a hollow, white as paper, beside something coloured in one area would turn grey: it takes a light tone of that colour
    paper, drawn = (L > 92) & (C < 6), C > 14
    if B < 1 and paper.mean() > 0.1 and drawn.mean() > 0.2:
        return tone(p, ziel, of=p[drawn])
    # the noise in a pale area would turn into specks of all colours
    _, a1, b1 = lab(as_is(p)).T
    d = np.abs((np.arctan2(b1, a1) - np.arctan2(np.median(b1), np.median(a1)) + np.pi) % (2 * np.pi) - np.pi)
    if np.median(C) <= 18 and ((d > np.radians(45)) & (np.hypot(a1, b1) > 10)).mean() > 0.06:
        return tone(p, ziel, of=core)
    if ziel > ZIEL_KLEIN and distance(p, as_is(p)) < ziel:
        k, f = tone(p, ziel)
        if distance(p, f(p)) > distance(p, as_is(p)):
            return k, f
    n = shining(p, as_is)
    if len(p) >= 40 and light >= 55 and np.median(C) <= 26 and 0.012 < n <= 0.16:
        k, f = tone(p, ziel)
        if k and shining(p, f) < 0.3 * n and spoilt(p, f) <= max(0.02, 0.35 * n):
            return k, f
    return ALPH[u] + ALPH[v], as_is


def tinged(p, core):
    """whether an area has another colour further in (core) than all its points together: light strands between strong colours take
    some of these at their edges"""
    if len(core) <= 0.3 * len(p):
        return False
    a, b = np.median(lab(p), 0), np.median(lab(core), 0)
    turn = np.degrees(np.arctan2(a[2], a[1]) - np.arctan2(b[2], b[1]))
    return bool(np.hypot(b[1], b[2]) >= 4 and abs((turn + 180) % 360 - 180) > 60)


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


def tone(p, ziel=ZIEL, hue=None, of=None):
    """the light tone of its own colour that makes an area as clear as the others (letters and function), if there is one; or one of
    another colour (hue), or of the colour of some of its points (of)"""
    of = p if of is None else of
    c = np.median(lab(of), 0)
    for l, s in OWN.items():
        h = hue
        if h is None:
            t = np.array([np.median(lab(own(of, h, s)), 0) for h in range(64)])
            turn = np.abs((np.arctan2(t[:, 2], t[:, 1]) - np.arctan2(c[2], c[1]) + np.pi) % (2 * np.pi) - np.pi)
            h = int(np.argmin(np.where(np.hypot(t[:, 1], t[:, 2]) > np.hypot(c[1], c[2]), turn, 9)))
            # (no purple, no pink: the next blue or red)
            h = 40 if 41 <= h < 53 else 2 if h >= 53 and h < 62 else h
        f = lambda q, h=h, s=s: own(q, h, s)
        if distance(p, f(p)) >= ziel or l == "9":
            return l + ALPH[h], f
    return None, None


def between(im, area):
    """the colours of what lies between the fine lines of an area: up to 2 points beside them"""
    H, W = im.shape[:2]
    m = np.zeros((H, W), bool)
    for s in area.split(" "):
        i = Image.new("1", (W, H))
        ImageDraw.Draw(i).polygon([(x * W, y * H) for x, y in outline(s)], fill=1)
        m ^= np.array(i)
    o = np.array(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    return im[o & ~m] / 255


def apart(p, out, l, ziel):
    """fine light lines that would light up in the colour of what lies between them (out) take a light tone of another one, the next to
    their own in which they stand out from it: how they light up (l: as look says)"""
    mid = lambda q: np.median(q, 0)[None]
    clear = lambda f: distance(mid(f(p)), mid(out))
    if clear(l[1]) >= APART or np.median(lab(p)[:, 0]) < 78 or l[0][0] in "-_":
        return l
    k = tone(p, ziel)[0]
    h = ALPH.index(k[1]) if k else 6
    # (no purple, no greenish yellow; the hues are 64 all around)
    for d in (0, 4, -4, 6, -6, 8, -8, 11, -11, 16, -16, 22, -22, 32):
        i = (h + d) % 64
        if 10 <= i <= 17 or 45 <= i <= 61:
            continue
        f = lambda q, i=i: own(q, i, 0.6)
        if clear(f) >= APART and distance(p, f(p)) >= 0.7 * ziel:
            return "9" + ALPH[i], f
    return l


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
    if many(p):
        # (of what there is most of: between red and blue there would be purple)
        t, c = np.arctan2(b, a), np.hypot(a, b) > 14
        near = lambda x: c & (np.abs((t - x + np.pi) % (2 * np.pi) - np.pi) < 0.6)
        p = p[near(max(np.arange(-3, 3.2, 0.2), key=lambda x: near(x).sum()))]
    r, g, b = np.median(p, 0)
    h = colorsys.rgb_to_hls(r, g, b)[0] * 360
    h = 40 if 40 < h < 78 else 226 if 248 < h < 292 else 350 if 292 <= h < 346 else h
    at = lambda h: round(h / 360 * 62) % 62
    if len(out) < 3:
        return ALPH[at(h)]
    over = lambda c: float(np.percentile(distances(out, 0.4 * out + 0.6 * c), 40))
    near = [h] + [x for x in ((h + d) % 360 for d in (22, -22, 36, -36, 50, -50)) if not (46 < x < 95 or 255 < x < 340)]
    s = [over(SHINE[at(x)]) for x in near]
    return ALPH[at(next((x for x, y in zip(near, s) if y >= 15), near[int(np.argmax(s))]))]


def line(p, near, out, broad=False):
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
        lit = look(p, k, broad=broad)[1]
        s[k] = min(np.percentile(distances(x, np.repeat(v[0][None], len(x), 0)), 25) for x in [(1 - GLOW) * x + GLOW * lit(x) for x in (near, p)] + [out])
    best = max(s, key=s.get)
    return best if s[m] < 28 and s[best] >= s[m] + 4 else m


def sample(im, x, y):
    """the values of a picture at any points, between its own ones too"""
    H, W = im.shape[:2]
    x, y = np.clip(x, 0, W - 1.001), np.clip(y, 0, H - 1.001)
    i, j = x.astype(int), y.astype(int)
    u, v = (x - i)[:, None], (y - j)[:, None]
    return (im[j, i] * (1 - u) + im[j, i + 1] * u) * (1 - v) + (im[j + 1, i] * (1 - u) + im[j + 1, i + 1] * u) * v


# so much of what lies between the pieces of an area its shine may fill (of the area's own size)
OPEN = 0.2
# from here on an area is no vessel any more (see breadth)
BROAD = 12


def breadth(im, area):
    """how broad an area is on the whole, in thousandths of the picture's width: a vessel some 5 to 12, a muscle 15 and more"""
    H, W = im.shape[:2]
    m, l = np.zeros((H, W), bool), 0
    for s in area.split(" "):
        z = np.array(outline(s)) * [W, H]
        i = Image.new("1", (W, H))
        ImageDraw.Draw(i).polygon([tuple(v) for v in z], fill=1)
        m ^= np.array(i)
        l += np.hypot(*(np.roll(z, -1, 0) - z).T).sum()
    return 2000 * m.sum() / max(l, 1) / W


def reach(im, area):
    """how far an area may shine beyond its edges if it is a net or a pattern of many small pieces, the cells of a tissue, folds, twigs
    (13 and more: as far as any other), and how thick its lines are, both in thousandths of the picture's width"""
    H, W = im.shape[:2]
    P = [np.array(outline(s)) * [W, H] * 1000 / W for s in area.split(" ")]
    if len(P) < 4:
        return 13, 99
    A = np.concatenate(P)
    x0, y0 = A.min(0) - 15
    w, h = (A.max(0) + 15 - [x0, y0]).astype(int) + 1
    m = np.zeros((h, w), bool)
    for z in P:
        i = Image.new("1", (int(w), int(h)))
        ImageDraw.Draw(i).polygon([tuple(v) for v in z - [x0, y0]], fill=1)
        m ^= np.array(i)
    n, big, last = m.sum(), Image.fromarray((m * 255).astype(np.uint8)), 0
    thick = 2 * n / sum(np.hypot(*(np.roll(z, -1, 0) - z).T).sum() for z in P) if len(P) > 7 else 99
    for r in range(1, 14):
        # (as far as r out and back again: gaps up to 2 r wide are filled)
        big = big.filter(ImageFilter.MaxFilter(3))
        if r in (1, 2, 3, 4, 5, 6, 8, 10, 13):
            c = big
            for _ in range(r):
                c = c.filter(ImageFilter.MinFilter(3))
            if np.count_nonzero(np.array(c)) - n > OPEN * n:
                return last, thick
            last = r
    return last, thick


# a stretch without an edge counts from so much of the picture's width on; so short a piece with one between two of them does not
# end them (a line from a name crosses the outline there)
ENDS, GAP = 0.018, 0.012


def ends(im, area):
    """the stretches of an area's outlines where the picture shows no edge (im: the picture in CIELAB, a little smoothed)"""
    H, W = im.shape[:2]
    u, o = max(1.0, W / 1100), ""
    for zi, s in enumerate(area.split(" ")[:64]):
        z = np.array(outline(s)) * [W, H]
        l = np.hypot(*(np.roll(z, -1, 0) - z).T)
        T = l.sum()
        if T < ENDS * W:
            continue
        # points along it, and how the colours change across it: from one side to the other, or to a line drawn there
        n = max(12, int(T / (1.5 * u)))
        at, c = np.arange(n) * T / n, np.r_[0, np.cumsum(l)]
        i = np.clip(np.searchsorted(c, at, "right") - 1, 0, len(z) - 1)
        p = z[i] + (np.roll(z, -1, 0) - z)[i] * ((at - c[i]) / np.maximum(l[i], 1e-6))[:, None]
        d = np.roll(p, -4, 0) - np.roll(p, 4, 0)
        d = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-6)[:, None]
        q = np.array([sample(im, *(p + d * k * u).T) for k in range(-6, 7)])
        a, b, m = q[:3].mean(0), q[-3:].mean(0), q[3:10, :, 0]
        e = np.max([np.linalg.norm(a - b, axis=1) / 7, (np.minimum(a[:, 0], b[:, 0]) - m.min(0)) / 8, (m.max(0) - np.maximum(a[:, 0], b[:, 0])) / 8, np.linalg.norm(q[3:11] - q[:8], axis=2).max(0) / 9], 0)
        e = np.convolve(np.r_[e[-2:], e, e[:2]], np.ones(5) / 5, "valid")
        no = (e < 1) & (p > 2.5 * u).all(1) & (p[:, 0] < W - 2.5 * u) & (p[:, 1] < H - 2.5 * u)
        if no.all():
            r = [(0, n)]
        elif not no.any():
            continue
        else:
            s0 = int(np.argmin(no))
            ch = np.diff(np.r_[0, np.roll(no, -s0).astype(int), 0])
            r = []
            for x, y in zip(np.nonzero(ch == 1)[0], np.nonzero(ch == -1)[0]):
                if r and (x - sum(r[-1])) * T / n < GAP * W:
                    r[-1] = (r[-1][0], int(y) - r[-1][0])
                else:
                    r.append((int(x), int(y - x)))
            if len(r) > 1 and (n - sum(r[-1]) + r[0][0]) * T / n < GAP * W:
                x, y = r.pop()
                r[0] = (x - n, y + (n - x - y) + sum(r[0]))
            r = [(x + s0, y) for x, y in r]
        for x, y in r:
            if y * T / n >= ENDS * W:
                f = lambda v: ALPH[v >> 6] + ALPH[v & 63]
                o += ALPH[zi] + f(round((x % n) / n * 4095)) + f(min(4095, round(y / n * 4095)))
    return o


def picture(kv):
    name, v = kv
    im = np.asarray(Image.open(os.path.join(ROOT, name)).convert("RGB"))
    o, e = "", lab(np.asarray(Image.fromarray(im).filter(ImageFilter.GaussianBlur(0.9))) / 255)
    e = {k: s for k, s in ((k, ends(e, v["a"][k])) for k in sorted(v["a"], key=int)) if s}
    h, g = {}, {}
    for k in sorted(v["a"], key=int):
        p = points(im, v["a"][k])
        near, out = beside(im, v["a"][k])
        broad = breadth(im, v["a"][k]) >= BROAD
        m = line(p, near, out, broad)
        r, thick = reach(im, v["a"][k])
        net = r < 5 and thick < 11
        core = points(im, v["a"][k], True)
        core = core if tinged(p, core) else None
        l = look(p, m, ZIEL_FEIN if net else aim(im, v["a"][k]), broad, core)
        l = (apart(p, between(im, v["a"][k]), l, ZIEL_FEIN) if net else l)[0]
        l = BOTH.get(name, {}).get(k, l)
        if r < 13:
            h[k] = ALPH[r]
        o += m + l + (ALPH[round(ALPH.index(l[1]) / 64 * 62) % 62] if l[0] in OWN and (net or l[1] in ALPH[40] + ALPH[2]) else shine(p if core is None or l[0] not in OWN else core, out, m, l))
        z = v["a"][k].split(" ")
        if len(z) > 1 and many(p):
            # (each piece in its own colour: the arteries red, the veins blue)
            q = [(points(im, s), beside(im, s)[1]) for s in z]
            g[k] = "".join(shine(a if len(a) > 2 else p, b, m, l) for a, b in q)
    return name, (o, e, h, g)


if __name__ == "__main__":
    page = os.path.join(ROOT, "index.html")
    t = open(page, encoding="utf-8").read()
    at = t.index(MARK) + len(MARK)
    data, end = json.JSONDecoder().raw_decode(t[at:])
    with Pool() as pool:
        new = dict(pool.map(picture, [(k, v) for k, v in data.items() if v["a"]], chunksize=2))
    old = {k: (v["c"], *(v.get(f, {}) for f in "shg")) for k, v in data.items() if v.get("c")}
    other = [k for k in data if new.get(k) != old.get(k)]
    print(sum(len(c[0]) // 4 for c in new.values()), "Flächen auf", len(new), "Bildern,", sum(len(c[1]) for c in new.values()), "laufen irgendwo weich aus,", sum(len(c[2]) for c in new.values()), "scheinen weniger weit;", len(other), "Bilder neu" + (": " + ", ".join(other[:8]) if other else ""))
    if "--pruefen" in sys.argv:
        sys.exit(1 if other else 0)
    for k, v in data.items():
        for f in "cshg":
            v.pop(f, None)
        if k in new:
            v["c"] = new[k][0]
            for f, x in zip("shg", new[k][1:]):
                if x:
                    v[f] = x
    open(page, "w", encoding="utf-8").write(t[:at] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + t[at + end :])
