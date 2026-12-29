#!/usr/bin/env python3
"""shoot.py <Anatomia.app> <iphone|ipad> <languages> <folder> : the views of the App Store pictures as real photos of the
running app, taken in Apple's simulator (runs on a Mac with Xcode).

A new simulator is made for each run: the iPhone with 6.9" (1320 x 2868) or the iPad with 13" (2064 x 2752). The views stand
in scenes.json. Which one is on show is told to the page (scene.js) by the file scene.json in the app's web folder; the page
reports on 127.0.0.1:8099 when it is ready, then the photo is taken. Without a report the app is started once more; a view
that is still missing then makes the run fail (the photos are kept all the same)."""
import http.server, json, os, plistlib, shutil, subprocess, sys, threading, time, urllib.parse

APP, KIND, LANGS, OUT = sys.argv[1], sys.argv[2], sys.argv[3].split(","), sys.argv[4]
HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = {"iphone": ["iPhone 17 Pro Max", "iPhone 16 Pro Max"], "ipad": ["iPad Pro 13-inch (M5)", "iPad Pro 13-inch (M4)"]}[KIND]
LOCALE = {"de": "de_DE", "en": "en_US", "es": "es_ES", "sv": "sv_SE", "nb": "nb_NO"}
BUNDLE = "de.anatomia.app"
T0 = time.time()


def say(*a):
    print("%5.0f s" % (time.time() - T0), *a, flush=True)


def sim(limit, *a, check=True, tries=3):
    """a call to the simulator with a time limit, repeated when it hangs or fails (a slow Mac does not always answer);
    gives its output, None when it never worked (check: then the script ends)"""
    for k in range(tries):
        try:
            r = subprocess.run(["xcrun", "simctl", *a], capture_output=True, text=True, timeout=limit)
            if r.returncode == 0:
                return r.stdout
            why = "%d %s" % (r.returncode, (r.stderr or r.stdout).strip()[:300])
        except subprocess.TimeoutExpired:
            why = "keine Antwort nach %d s" % limit
        say("simctl", *a[:1], "Versuch", k + 1, "->", why)
        time.sleep(5)
    if check:
        sys.exit("simctl %s: aufgegeben" % a[0])
    return None


# ---- the page's reports
ready = {}
bell = threading.Condition()


class Page(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        if u.path == "/note":
            say("die Seite:", q.get("t", [""])[0])
        else:
            with bell:
                ready[q.get("n", [""])[0]] = q.get("err", [""])[0]
                bell.notify_all()
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

    def log_message(self, *a):
        pass


threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 8099), Page).serve_forever, daemon=True).start()

# ---- a new simulator with the newest iOS
d = json.loads(sim(120, "list", "devicetypes", "runtimes", "-j"))
rt = sorted((r for r in d["runtimes"] if r.get("isAvailable") and ".iOS-" in r["identifier"]), key=lambda r: [int(x) for x in r["version"].split(".")])[-1]
types = {t["name"]: t["identifier"] for t in d["devicetypes"]}
can = {t["identifier"] for t in rt.get("supportedDeviceTypes", [])} or set(types.values())
name = next(n for n in NAMES if types.get(n) in can)
udid = sim(120, "create", "App-Store-Bilder " + KIND, types[name], rt["identifier"]).strip()
say(name, rt["name"], udid)


def language(lang):
    """the simulator's own language (the date in the iPad's status bar), written while it is switched off"""
    p = os.path.expanduser("~/Library/Developer/CoreSimulator/Devices/%s/data/Library/Preferences" % udid)
    os.makedirs(p, exist_ok=True)
    f = p + "/.GlobalPreferences.plist"
    g = plistlib.load(open(f, "rb")) if os.path.exists(f) else {}
    g.update(AppleLanguages=[LOCALE[lang].replace("_", "-"), lang], AppleLocale=LOCALE[lang])
    plistlib.dump(g, open(f, "wb"), fmt=plistlib.FMT_BINARY)


def status_bar():
    z = time.strftime("%z")
    bar = ["--dataNetwork", "wifi", "--wifiMode", "active", "--wifiBars", "3", "--cellularMode", "active", "--cellularBars", "4", "--operatorName", "", "--batteryState", "discharging", "--batteryLevel", "100"]
    # the iPad shows the date as well: the day of the made-up progress
    t = "2027-01-14T09:41:00.000" + z[:3] + ":" + z[3:] if KIND == "ipad" else "9:41"
    say("Statusleiste", t, sim(180, "status_bar", udid, "override", "--time", t, *bar, check=False, tries=4) is not None)


def boot(lang):
    language(lang)
    sim(300, "boot", udid, check=False, tries=1)
    sim(1200, "bootstatus", udid, "-b", check=False, tries=1)
    status_bar()
    say("gestartet auf", lang)


look = None


def appearance(mode):
    """the simulator dark for a dark view: the clock and the symbols beside it follow the device"""
    global look
    if mode != look:
        if sim(90, "ui", udid, "appearance", mode, check=False) is not None:
            look = mode


def photo(f):
    """a photo of the screen; again until two in a row are the same (what is shown can lag behind on a slow Mac)"""
    last = None
    for _ in range(5):
        t = f + ".tmp.png"
        if os.path.exists(t):
            os.remove(t)
        sim(90, "io", udid, "screenshot", "--type=png", "--mask=ignored", t, check=False, tries=1)
        if not os.path.exists(t):
            continue
        os.replace(t, f)
        now = open(f, "rb").read()
        if now == last:
            return True
        last = now
        time.sleep(1.5)
    return last is not None


def small(f):
    """a copy of the photo with a quarter of its points in each direction: its rows (None when it cannot be made)"""
    w, h = {"iphone": (330, 717), "ipad": (516, 688)}[KIND]
    b = f + ".bmp"
    try:
        subprocess.run(["sips", "-z", str(h), str(w), "-s", "format", "bmp", f, "--out", b], capture_output=True, timeout=90)
        d = open(b, "rb").read()
        os.remove(b)
    except (OSError, subprocess.TimeoutExpired):
        return None
    num = lambda at, n: int.from_bytes(d[at : at + n], "little", signed=True)
    start, w, h, n = num(10, 4), num(18, 4), abs(num(22, 4)), num(28, 2) // 8
    row = (w * n + 3) // 4 * 4
    return [d[start + y * row : start + y * row + w * n] for y in range(h)]


def strip(rows):
    """is a strip black over the whole width (a piece of the page that was not drawn)? The app's own darkest colour is a dark
    blue"""
    return any(sum(x < 4 for x in r) > 0.6 * len(r) for r in rows or [])


def same(a, b):
    """the same picture, but for the last bit of a smoothed edge"""
    return bool(a and b) and len(a) == len(b) and all(p == q or max(abs(x - y) for x, y in zip(p, q)) < 14 for p, q in zip(a, b))


def heard(key, limit):
    with bell:
        return bell.wait_for(lambda: key in ready, limit)


def shot(o, key, f):
    """the photo of the view on show: the page is painted anew and photographed again until two of the photos are the same
    and without a black strip (the simulator now and then leaves out a piece); gives how often, 0 without an agreement and
    None when the page does not answer any more"""
    had, n = [], 0
    for k in range(6):
        if k:
            # painted anew, later the whole view from the start
            tell(web, {**o, "n": "%s~%d" % (key, k), "lang": LANG, **({"again": k} if k < 4 else {})})
            if not heard("%s~%d" % (key, k), 420):
                n = None
                break
            time.sleep(0.6)
        g = "%s~%d.png" % (f[:-4], k)
        if not photo(g):
            continue
        n += 1
        s = small(g)
        if strip(s):
            say(key, "schwarzer Streifen im Foto", n)
            continue
        if any(same(s, x) for _, x in had):
            os.replace(g, f)
            for x, _ in had:
                os.remove(x)
            return n
        had.append((g, s))
    # no two the same: the last one counts, all of them are kept to look at
    if had:
        shutil.copy(had[-1][0], f)
    return n and 0


def launch(lang):
    sim(240, "launch", udid, BUNDLE, "-AppleLanguages", "(%s)" % lang, "-AppleLocale", LOCALE[lang])
    say("App gestartet", lang)


def tell(web, o):
    tmp = web + "/scene.tmp"
    json.dump(o, open(tmp, "w", encoding="utf8"), ensure_ascii=False)
    os.replace(tmp, web + "/scene.json")


scenes = json.load(open(HERE + "/scenes.json", encoding="utf8"))
want = json.load(open(HERE + "/auswahl.json", encoding="utf8"))["ansichten"]
scenes = [o for o in scenes if not want or o["n"] in want]
boot(LANGS[0])
sim(600, "install", udid, APP)
web = None
missing = 0
for k, lang in enumerate(LANGS):
    LANG = lang
    # the date in the iPad's status bar: in the language of the picture, so the iPad starts once for each
    if k and KIND == "ipad":
        sim(120, "shutdown", udid, check=False, tries=1)
        boot(lang)
    if k == 0 or KIND == "ipad":
        web = sim(60, "get_app_container", udid, BUNDLE, "app").strip() + "/Web"
        if os.path.exists(web + "/scene.json"):
            os.remove(web + "/scene.json")
        launch(lang)
    os.makedirs("%s/%s" % (OUT, lang), exist_ok=True)
    for o in scenes:
        if o.get("only") and lang not in o["only"]:
            continue
        key = lang + "-" + o["n"]
        appearance(o.get("mode", "light"))
        tell(web, {**o, "n": key, "lang": lang})
        t = time.time()
        ok = heard(key, 420)
        if not ok:
            # the page hangs, or begins again and again: the app from the start, and the same view once more
            say(key, "keine Meldung, die App noch einmal")
            sim(60, "terminate", udid, BUNDLE, check=False, tries=1)
            launch(lang)
            ok = heard(key, 420)
        time.sleep(1)
        f = "%s/%s/%s.png" % (OUT, lang, o["n"])
        if o.get("puls"):
            # to look at a mark while it pulses: a few photos in a row
            for j in range(4):
                sim(90, "io", udid, "screenshot", "--type=png", "--mask=ignored", "%s-%d.png" % (f[:-4], j + 1), check=False, tries=1)
            say(key, "Kontrollfotos")
            continue
        n = shot(o, key, f)
        got = os.path.exists(f)
        # what the page says is wrong ("Versuch 2" alone is not: then it worked with the second try)
        ok = ok and n is not None and not ready.get(key, "").split("Versuch")[0].strip()
        missing += not ok or not got
        say(key, "%.0f s" % (time.time() - t), "fertig" if ok else "NICHT GELUNGEN", ready.get(key, "keine Meldung"), "%d Fotos, zwei gleich" % n if n else "KEINE ZWEI GLEICHEN" if got else "KEIN FOTO")
sim(120, "shutdown", udid, check=False, tries=1)
sim(120, "delete", udid, check=False, tries=1)
say("nicht gelungen:", missing)
sys.exit(1 if missing else 0)
