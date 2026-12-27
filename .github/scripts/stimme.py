# The recorded names in Safari on an iPhone simulator, through safaridriver (port 4444) and the page on port 8080:
# stimme.py <simulator>. Fails when a name does not play to its end, or the device's voice had to help out.
import glob, json, sys, time, urllib.request

def call(method, path, body=None, wait=240):
    r = urllib.request.Request("http://127.0.0.1:4444" + path, None if body is None else json.dumps(body).encode(), {"Content-Type": "application/json"}, method=method)
    try:
        return json.load(urllib.request.urlopen(r, timeout=wait))["value"]
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path}: {e.read().decode()[:600]}")

for tries in range(3):
    try:
        s = call("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "Safari", "platformName": "iOS", "safari:useSimulator": True, "safari:deviceUDID": sys.argv[1]}}})
        break
    except OSError as e:
        print("noch nicht bereit:", e); time.sleep(10)
else:
    sys.exit("safaridriver antwortet nicht")
print("Safari", s["capabilities"].get("browserVersion"), s["capabilities"].get("safari:platformVersion", ""), s["capabilities"].get("safari:deviceName", ""))
P = "/session/" + s["sessionId"]
js = lambda t, *a: call("POST", P + "/execute/sync", {"script": t, "args": list(a)})
# the silence that opens the way is 0.05 s long, the name longer: it began to play and came to its end
def heard(e):
    i = next((i for i, x in enumerate(e) if x.startswith("playing:") and float(x[8:]) > 0.3), None)
    return i is not None and any(x.startswith("ended") for x in e[i:])
bad = 0
try:
    for ui, own in (("de", "Oberarmknochen"), ("en", "Clavicle"), ("es", "Clavícula"), ("sv", "Nyckelbenet"), ("nb", "Kragebeinet")):
        # (the last one as a file of Apple's kind, which older iPhones need)
        for term, name, kind in (("la", "Musculus biceps brachii", ""), (ui, own, ""), (ui, own, "caf")):
            if kind and ui != "de": continue
            if not glob.glob(f"stimme/{'la-' if term == 'la' else ''}{ui}.*.json"):
                print("noch nicht aufgenommen:", ui, term); continue
            call("POST", P + "/url", {"url": "http://127.0.0.1:8080/index.html"})
            js("localStorage.setItem('ana:lang', JSON.stringify({ ui: arguments[0], term: arguments[1], name: arguments[2] }))", ui, term, ui if term == "la" else "la")
            call("POST", P + "/url", {"url": "http://127.0.0.1:8080/index.html?" + ui + term})
            for _ in range(60):
                if js("return typeof speakTerm === 'function' && typeof REC === 'object' && document.readyState === 'complete' && TERM_LANG === arguments[0]", term): break
                time.sleep(1)
            else:
                sys.exit("die Seite startet nicht")
            # a button of its own, tapped through the driver: a real tap, as an iPhone wants it before it plays anything
            js("""window.__e = []; const b = document.createElement('button'); b.id = 'zz'; b.textContent = 'ton'; b.style.cssText = 'position:fixed;left:20px;top:200px;width:200px;height:120px;z-index:2147483647;background:#fff';
              const say = window.speechSynthesis && window.speechSynthesis.speak; if (say) window.speechSynthesis.speak = (u) => window.__e.push('Geraet:' + u.text);
              const el = recEl(); ['playing', 'ended', 'error'].forEach((k) => el.addEventListener(k, () => window.__e.push(k + ':' + (el.duration || 0).toFixed(2)), true));
              b.onclick = () => speakTerm(arguments[0]); document.body.appendChild(b); if (arguments[1]) REC.kind = arguments[1];""".replace("arguments[0]", json.dumps(name)).replace("arguments[1]", json.dumps(kind)))
            b = call("POST", P + "/element", {"using": "css selector", "value": "#zz"})
            call("POST", P + f"/element/{list(b.values())[0]}/click", {})
            t, e = time.time(), []
            while time.time() - t < 15:
                e = js("return window.__e")
                if heard(e) or any(x.startswith("Geraet") for x in e): break
                time.sleep(0.3)
            ok = heard(e) and not any(x.startswith("Geraet") for x in e)
            rest = js("return [recOn(), !!REC.el.getAttribute('src'), REC.free, REC.kind]")
            ok = ok and rest[:3] == [True, False, True] and (not kind or rest[3] == kind)
            bad += not ok
            print("gut " if ok else "FEHLER", ui, term, name, e, rest, flush=True)
finally:
    call("DELETE", P)
sys.exit(1 if bad else 0)
