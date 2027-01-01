# The web app as the iPhone gets it, on a line as slow as wanted, and the conductor of the test StartTest.swift:
# server.py <simulator> <folder for the films> <name>=<folder of the page> ...
# The pages are handed out as GitHub Pages does it (gzip, ETag, 304, max-age=600). The test tells it what to do (/_...).
import gzip, hashlib, http.server, mimetypes, os, re, signal, subprocess, sys, threading, time, urllib.parse
SIM, OUT = sys.argv[1], sys.argv[2]
SITES = {k: os.path.abspath(v) for k, v in (a.split("=", 1) for a in sys.argv[3:])}
mimetypes.add_type("application/manifest+json", ".webmanifest"); mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("model/gltf-binary", ".glb")
line = {"wait": 0.0, "rate": 0.0, "off": 0, "mode": 0}   # (mode: which of the pages below "probe" is) seconds until the first byte, bytes a second (0: as fast as it can), no connection
t0 = time.time(); packed = {}; film = {}; lock = threading.Lock()
def say(*a): print("%8.3f" % (time.time() - t0), *a, flush=True)
def body(site, path):
    f = os.path.normpath(os.path.join(SITES[site], path or "index.html"))
    if not f.startswith(os.path.normpath(SITES[site])) or not os.path.isfile(f): return None
    k = (f, os.path.getmtime(f))
    with lock:
        if k not in packed:
            b = open(f, "rb").read()
            # the name under the icon: which of the pages it is
            if f.endswith("index.html"): b = re.sub(rb'(apple-mobile-web-app-title" content=")[^"]*', lambda m: m.group(1) + site.encode(), b, count=1)
            if f.endswith(".webmanifest"): b = re.sub(rb'("(?:short_)?name": ")[^"]*', lambda m: m.group(1) + site.encode(), b)
            z = f.endswith((".html", ".js", ".json", ".css", ".webmanifest"))
            packed[k] = (gzip.compress(b, 6) if z else b, z, mimetypes.guess_type(f)[0] or "application/octet-stream", 'W/"%s"' % hashlib.sha1(b).hexdigest()[:16])
        return packed[k]
def stop():
    p = film.pop("p", None)
    if p:
        p.send_signal(signal.SIGINT)
        try: p.wait(60)
        except subprocess.TimeoutExpired: p.kill()
        say("film", film.pop("n"), "done")
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass
    def text(self, s, code=200):
        b = s.encode(); self.send_response(code); self.send_header("Content-Type", "text/plain; charset=utf-8"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_HEAD(self): self.do_GET()
    # what a page tells about its start
    def do_POST(self):
        u = urllib.parse.urlsplit(self.path); self.rfile.read(int(self.headers.get("Content-Length") or 0)); say("page", u.path, dict(urllib.parse.parse_qsl(u.query)))
        if line["off"]: self.close_connection = True; return self.connection.close()
        self.text("ok")
    def do_GET(self):
        u = urllib.parse.urlsplit(self.path); q = dict(urllib.parse.parse_qsl(u.query)); p = urllib.parse.unquote(u.path)
        if p.startswith("/_"): return self.order(p, q)
        site, _, rest = p[1:].partition("/")
        if site in SITES and "/" not in p[1:]: self.send_response(301); self.send_header("Location", p + "/"); self.send_header("Content-Length", "0"); return self.end_headers()
        if site == "probe" and rest in ("", "index.html"): return self.probe()
        page = rest in ("", "index.html", "sw.js") or rest.endswith(".js")
        if page: say("ask ", self.command, p, "|", self.headers.get("Sec-Fetch-Dest", "-"), self.headers.get("If-None-Match") and "if-none-match" or "", "(no line)" if line["off"] else "")
        if line["off"]: self.close_connection = True; return self.connection.close()
        r = body(site, rest) if site in SITES else None
        time.sleep(line["wait"])
        if not r: return self.text("not there", 404)
        b, z, kind, tag = r; same = self.headers.get("If-None-Match", "").replace("W/", "") == tag.replace("W/", "")
        self.send_response(304 if same else 200); self.send_header("ETag", tag); self.send_header("Cache-Control", "max-age=600"); self.send_header("Vary", "Accept-Encoding")
        if not same:
            self.send_header("Content-Type", kind + ("; charset=utf-8" if z else "")); self.send_header("Content-Length", str(len(b)))
            if z: self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        if same or self.command == "HEAD": return
        n = 16384; t = time.time()
        for i in range(0, len(b), n):
            self.wfile.write(b[i:i + n])
            if line["rate"]: time.sleep(max(0, t + (i + n) / line["rate"] - time.time()))
        if page: say("sent", p, len(b), "bytes in %.2f s" % (time.time() - t))
    # a page to find out when iOS takes the start picture away: blue is the start picture, orange the page's own ground, green what is on it
    def probe(self):
        m = int(line["mode"]); say("ask  probe", m)
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Cache-Control", "no-store"); self.send_header("Transfer-Encoding", "chunked"); self.end_headers()
        def out(s): b = s.encode(); self.wfile.write(b"%x\r\n" % len(b) + b + b"\r\n"); self.wfile.flush(); say("     part", len(b))
        ground = '<div style="position:fixed;top:0;right:0;bottom:0;left:0;background:linear-gradient(#00aa44,#008833);color:#fff;font:20px/1.4 sans-serif;padding:80px 20px">'
        text = "what is on the page " * 30; busy = "for (var t = Date.now(); Date.now() - t < 1500;);"
        out('<!doctype html><html style="background:#ff8800"><head><meta charset="utf-8"><title>probe</title><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes">'
            '<meta name="apple-mobile-web-app-title" content="probe"><link rel="apple-touch-icon" href="./icon-v2-180.png"><link rel="apple-touch-startup-image" media="screen and (device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" href="./startup/1206x2622.jpg">'
            '<!-- ' + "x" * 4000 + ' --></head><body style="margin:0">'
            + {4: ground, 5: '<div id="x" style="display:none">' + ground + text + '</div></div><script>setTimeout(function () { document.getElementById("x").style.display = ""; }, 2500)</script>', 2: ground + text + "<script>document.body.offsetWidth;" + busy + "</script>", 3: ground + text + "</div><script>" + busy + "</script>", 0: ground + text}.get(m, ""))
        if m in (1, 4): time.sleep(2.5); out((ground if m == 1 else "") + text + "</div>")
        if m == 5: time.sleep(4)
        out("</body></html>"); self.wfile.write(b"0\r\n\r\n")
    def order(self, p, q):
        say("order", p, q)
        if p == "/_line": line.update({k: float(v) for k, v in q.items()})
        elif p == "/_film":
            stop(); film["n"] = q["name"]
            film["p"] = subprocess.Popen(["xcrun", "simctl", "io", SIM, "recordVideo", "--codec=h264", "--force", f"{OUT}/{q['name']}.mp4"], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            # it says "Recording started" once it films
            while True:
                l = film["p"].stderr.readline().decode()
                if not l or "started" in l: break
        elif p == "/_cut": stop()
        # iOS takes the page's process away (it does so when memory is short); the web app itself is still there
        elif p == "/_drop":
            n = subprocess.run(["pgrep", "-f", "CoreSimulator.*com.apple.WebKit.WebContent"], capture_output=True, text=True).stdout.split(); a = subprocess.run(["pgrep", "-f", "/Web.app/Web"], capture_output=True, text=True).stdout.split()
            say("drop", n, "web app", a); subprocess.run(["pkill", "-KILL", "-f", "CoreSimulator.*com.apple.WebKit.WebContent"])
        # another version of the page is online from now on
        elif p == "/_swap": SITES[q["site"]] = SITES[q["to"]]
        elif p == "/_photo": subprocess.run(["xcrun", "simctl", "io", SIM, "screenshot", f"{OUT}/{q['name']}.png"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif p == "/_look": subprocess.run(["xcrun", "simctl", "ui", SIM, "appearance", q["mode"]], stdout=subprocess.DEVNULL)
        # the web app's process goes: the next start is a cold one
        elif p == "/_kill":
            r = subprocess.run("ps -axo pid,command | grep -E '/Web.app/Web( |$)|com.apple.WebKit' | grep CoreSimulator | grep -v grep", shell=True, capture_output=True, text=True).stdout; say(re.sub(r"/Library/\S*?/(?=[^/ ]+( |$))", "", r)[:900])
            subprocess.run(["pkill", "-f", "/Web.app/Web"]); time.sleep(1)
        self.text("ok")
s = http.server.ThreadingHTTPServer(("127.0.0.1", 8080), H); s.daemon_threads = True
say("ready", SITES); s.serve_forever()
