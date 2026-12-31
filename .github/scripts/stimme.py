# The recorded names in Safari on an iPhone simulator: stimme.py <simulator> (or "-": only the server, for another browser).
# A small server hands out the page with a check added at its end and opens it in the simulator's Safari; the page plays a
# name as the app does (sayRec), without sound, because nobody taps there, tells the server what happened and goes on to the
# next one. Fails when a name does not begin and come to its end.
import http.server, json, os, subprocess, sys, threading, urllib.parse

LANG = {"de": "de-DE", "en": "en-US", "es": "es-ES", "sv": "sv-SE", "nb": "nb-NO", "fr": "fr-FR", "it": "it-IT", "pl": "pl-PL"}
OWN = {"de": "Oberarmknochen", "en": "Clavicle", "es": "Clavícula", "sv": "Nyckelbenet", "nb": "Kragebeinet", "fr": "Clavicule", "it": "Clavicola", "pl": "Obojczyk"}
# (language, kind of name, name, kind of file or "" for the one Safari chooses, voice)
CASES = [(ui, "la", "Musculus biceps brachii", "", "klar") for ui in LANG] + [(ui, ui, OWN[ui], "", "klar") for ui in LANG]
# the same as files of each kind: Apple's, which Safari before 18.4 needs, and Ogg
CASES += [("de", "la", "Musculus biceps brachii", k, "klar") for k in ("caf", "ogg")]
# the other voices
CASES += [("de", t, n, "", v) for v in ("sanft", "mann") if os.path.isdir(f"stimme/{v}") for t, n in (("la", "Musculus biceps brachii"), ("de", OWN["de"]))]

def url(i):
    ui, term, name, kind, voice = CASES[i]
    return "/pruefung.html?" + urllib.parse.urlencode({"i": i, "ui": ui, "term": term, "say": name, "kind": kind, "voice": voice, "lang": LANG[ui]})

HEAD = """<script>window.__anaTest = 1; { const q = new URLSearchParams(location.search), ui = q.get('ui'), term = q.get('term');
  localStorage.setItem('ana:lang', JSON.stringify({ ui, term, name: term === 'la' ? ui : 'la' })); }</script>"""
TAIL = """<script>(async () => {
  const q = new URLSearchParams(location.search), e = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)), r = { i: +q.get('i'), e };
  const heard = () => { const i = e.findIndex((x) => x[0] === 'playing' && x[1] > 0.3); return i >= 0 && e.slice(i).some((x) => x[0] === 'ended'); };
  try {
    for (let i = 0; i < 100 && typeof sayRec !== 'function'; i++) await wait(100);
    // (a cold simulator is slow: the page starts at the same moment)
    const el = recEl(); el.muted = true; REC.wait = 40000;
    ['playing', 'ended', 'error'].forEach((k) => el.addEventListener(k, () => e.push([k, +(el.duration || 0).toFixed(2)]), true));
    REC.kind = q.get('kind') || ''; r.on = recOn(); VOICE.rec = q.get('voice');
    const t = Date.now(); await sayRec(speakText(q.get('say')), q.get('lang'));
    while (Date.now() - t < 50000 && !heard()) await wait(100);
    await wait(100); r.kind = REC.kind; r.left = !!el.getAttribute('src');
  } catch (x) { r.error = String(x); }
  r.ok = heard() && r.left === false; r.ua = navigator.userAgent;
  const n = await fetch('/ergebnis', { method: 'POST', body: JSON.stringify(r) }).then((x) => x.text()); if (n) location.href = n;
})();</script>"""
page = open("index.html", encoding="utf-8").read()
page = page.replace("<head>", "<head>" + HEAD, 1)
at = page.rindex("</body>")
page = (page[:at] + TAIL + page[at:]).encode()
# cold: how often the first name was tried again (see do_POST)
seen, done, cold = {}, threading.Event(), 0

class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        # (Safari drops what it is still loading when it goes on to the next page)
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass
    def give(self, body, kind):
        self.send_response(200); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.path.startswith("/pruefung.html"): self.give(page, "text/html; charset=utf-8")
        else: super().do_GET()
    def do_POST(self):
        global cold
        r = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); i = r["i"]
        # the first name can begin and not come to its end while the simulator is still starting up (on 29 December 2026; opening
        # Safari had taken more than half a minute, and the fifteen names after it were fine): up to three more tries, for this
        # one only. A recording that is broken fails them, too
        if not r["ok"] and not seen and i == 0 and cold < 3:
            cold += 1; r.pop("ua", ""); print("der erste Name noch einmal, der Simulator ist noch kalt:", json.dumps(r, ensure_ascii=False), flush=True)
            return self.give(f"{url(0)}&mal={cold}".encode(), "text/plain")
        if i not in seen:
            seen[i] = r; ua = r.pop("ua", "")
            if len(seen) == 1: print(ua, flush=True)
            print("gut   " if r["ok"] else "FEHLER", *CASES[i], json.dumps(r, ensure_ascii=False), flush=True)
        self.give((url(i + 1) if i + 1 < len(CASES) else "").encode(), "text/plain")
        if len(seen) == len(CASES): done.set()

s = http.server.ThreadingHTTPServer(("127.0.0.1", 8080), Server)
threading.Thread(target=s.serve_forever, daemon=True).start()
print(len(CASES), "Namen", "http://127.0.0.1:8080" + url(0), flush=True)
if sys.argv[1] != "-":
    # a cold simulator is slow: the page is opened again when nothing was heard of it for a while
    for tries in range(5):
        subprocess.run(["xcrun", "simctl", "openurl", sys.argv[1], "http://127.0.0.1:8080" + url(len(seen) if len(seen) < len(CASES) else 0)])
        n = None
        while not done.is_set() and (len(seen), cold) != n:
            n = (len(seen), cold); done.wait(100)
        if done.is_set(): break
        print("nichts gehört, noch einmal", flush=True)
    subprocess.run(["xcrun", "simctl", "io", sys.argv[1], "screenshot", "safari.png"])
else:
    done.wait(100)
bad = [i for i in range(len(CASES)) if not seen.get(i, {}).get("ok")]
print("ohne Fehler" if not bad else f"{len(bad)} von {len(CASES)} nicht gut")
sys.exit(1 if bad else 0)
