#!/usr/bin/env python3
"""shoot.py <Anatomia.app> <iphone|ipad> <languages> <folder> : the views of the App Store pictures as real photos of the
running app, taken in Apple's simulator (runs on a Mac with Xcode).

A new simulator is made for each run: the iPhone with 6.9" (1320 x 2868) or the iPad with 13" (2064 x 2752). The views stand
in scenes.json. Which one is on show is told to the page (scene.js) by the file scene.json in the app's web folder; the page
reports on 127.0.0.1:8099 when it is ready, then the photo is taken (without a report after a while all the same)."""
import http.server, json, os, plistlib, subprocess, sys, threading, time, urllib.parse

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
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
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


def tell(web, o):
    tmp = web + "/scene.tmp"
    json.dump(o, open(tmp, "w", encoding="utf8"), ensure_ascii=False)
    os.replace(tmp, web + "/scene.json")


scenes = json.load(open(HERE + "/scenes.json", encoding="utf8"))
boot(LANGS[0])
sim(600, "install", udid, APP)
web = None
missing = 0
for k, lang in enumerate(LANGS):
    # the date in the iPad's status bar: in the language of the picture, so the iPad starts once for each
    if k and KIND == "ipad":
        sim(120, "shutdown", udid, check=False, tries=1)
        boot(lang)
    if k == 0 or KIND == "ipad":
        web = sim(60, "get_app_container", udid, BUNDLE, "app").strip() + "/Web"
        if os.path.exists(web + "/scene.json"):
            os.remove(web + "/scene.json")
        sim(240, "launch", udid, BUNDLE, "-AppleLanguages", "(%s)" % lang, "-AppleLocale", LOCALE[lang])
        say("App gestartet", lang)
    os.makedirs("%s/%s" % (OUT, lang), exist_ok=True)
    for i, o in enumerate(scenes):
        if o.get("only") and lang not in o["only"]:
            continue
        key = lang + "-" + o["n"]
        appearance(o.get("mode", "light"))
        tell(web, {**o, "n": key, "lang": lang})
        t = time.time()
        with bell:
            ok = bell.wait_for(lambda: key in ready, 420 if i == 0 or o["kind"] == "d3" else 150)
        time.sleep(1)
        got = photo("%s/%s/%s.png" % (OUT, lang, o["n"]))
        missing += not ok or not got
        say(key, "%.0f s" % (time.time() - t), "fertig" if ok else "KEINE MELDUNG", ready.get(key, ""), "" if got else "KEIN FOTO")
sim(120, "shutdown", udid, check=False, tries=1)
sim(120, "delete", udid, check=False, tries=1)
say("ohne Meldung oder Foto:", missing)
