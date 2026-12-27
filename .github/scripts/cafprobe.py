# trial: which way of writing a CAF file with Opus Safari opens (cafprobe.py <simulator>)
import http.server, json, math, struct, subprocess, sys, threading, wave, os
raw = open("stimme/la-de-0.1.bin", "rb").read(); N = json.load(open("stimme/la-de.1.json"))["p"][0][1]; raw = raw[:N * 40]
w = wave.open("ton.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(i * .05))) for i in range(72000))); w.close()
for a in (["-f", "caff", "-d", "opus@48000", "-b", "16000"], ["-f", "caff", "-d", "opus@48000"], ["-f", "caff", "-d", "opus@24000"]):
    n = "af%d.caf" % len([f for f in os.listdir(".") if f.startswith("af") and f.endswith(".caf")]); r = subprocess.run(["afconvert", "ton.wav", n, *a], capture_output=True, text=True); print(n, a, r.returncode, r.stderr[-200:])
    if os.path.exists(n):
        b = open(n, "rb").read(); at = 8; print(n, len(b), b[:8].hex())
        while at + 12 <= len(b):
            k = b[at:at + 4].decode("latin1"); z = struct.unpack(">q", b[at + 4:at + 12])[0]; print("  ", k, z, b[at + 12:at + 12 + (min(z, 96) if z > 0 else 32)].hex()); at += 12 + (z if z >= 0 else len(b))
        print(subprocess.run(["afinfo", n], capture_output=True, text=True).stdout[-900:])
ch = lambda k, b: k.encode() + struct.pack(">q", len(b)) + b
def apfel(prime=312):
    k = struct.pack(">IIIiIII", 0x800, 48000, 960, -1000, 1, 0, 0)
    return b"caff\0\1\0\0" + ch("desc", struct.pack(">d", 48000.) + b"opus" + struct.pack(">IIIII", 0, 0, 960, 1, 0)) + ch("kuki", k) + ch("chan", struct.pack(">III", 6553601, 0, 0)) + ch("pakt", struct.pack(">qqii", N, N * 960 - prime, prime, 0) + bytes([40]) * N) + ch("data", b"\0\0\0\1" + raw)
def caf(bpp=0, table=True, chan=False, info=False, kuki=False, pakt=True, prime=312):
    o = b"caff\0\1\0\0" + ch("desc", struct.pack(">d", 48000.) + b"opus" + struct.pack(">IIIII", 0, bpp, 960, 1, 0))
    if chan: o += ch("chan", struct.pack(">III", 6553601, 0, 0))
    if info: o += ch("info", struct.pack(">I", 1) + b"encoder\0x\0")
    if kuki: o += ch("kuki", b"OpusHead\1\1" + struct.pack("<HIHB", 312, 48000, 0, 0))
    if pakt: o += ch("pakt", struct.pack(">qqii", N, N * 960 - prime, prime, 0) + (bytes([40]) * N if table else b""))
    return o + ch("data", b"\0\0\0\0" + raw)
V = {"v1-wie-jetzt": caf(40, False), "v2-tabelle": caf(), "v3-kanal": caf(chan=True), "v4-info": caf(chan=True, info=True), "v5-kuki": caf(chan=True, kuki=True), "v6-fest+tabelle": caf(40, True, chan=True), "v7-fest-ohne-pakt": caf(40, False, pakt=False, chan=True), "v8-ohne-vorlauf": caf(chan=True, prime=0), "v9-wie-apfel": apfel()}
for n, b in V.items(): open(n + ".caf", "wb").write(b); print(n, subprocess.run(["afinfo", n + ".caf"], capture_output=True, text=True).stdout.replace("\n", " | ")[-420:])
L = sorted(f for f in os.listdir(".") if f.endswith(".caf"))
PAGE = """<!doctype html><meta charset=utf-8><title>caf</title><script>(async () => { const R = [], a = new Audio(); a.muted = true; const out = { ua: navigator.userAgent, can: ['audio/x-caf', 'audio/caf', 'audio/x-caf; codecs="opus"', 'audio/caf; codecs="opus"', 'audio/ogg; codecs="opus"', 'audio/mp4; codecs="opus"', 'audio/webm; codecs="opus"'].map((t) => t + ':' + a.canPlayType(t)) };
  for (const f of %s) { const b = await (await fetch('/' + f)).arrayBuffer(); for (const t of ['audio/x-caf', 'audio/caf', 'audio/x-caf; codecs="opus"']) { a.src = URL.createObjectURL(new Blob([b], { type: t })); const r = await a.play().then(() => 'spielt ' + a.duration.toFixed(2), (e) => e.name); R.push([f, t, r]); a.pause(); } a.src = '/' + f; R.push([f, 'Adresse', await a.play().then(() => 'spielt ' + a.duration.toFixed(2), (e) => e.name)]); a.pause(); }
  await fetch('/da', { method: 'POST', body: JSON.stringify({ ...out, R }) }); })();</script>""" % json.dumps(L)
done = threading.Event()
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".caf": "audio/x-caf"}
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith("/probe.html"): b = PAGE.encode(); self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        else: super().do_GET()
    def do_POST(self):
        r = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); print(r["ua"]); print(r["can"]); [print("  ", *x) for x in r["R"]]; sys.stdout.flush(); self.send_response(204); self.end_headers(); done.set()
s = http.server.ThreadingHTTPServer(("127.0.0.1", 8081), H); threading.Thread(target=s.serve_forever, daemon=True).start()
subprocess.run(["xcrun", "simctl", "launch", sys.argv[1], "com.apple.mobilesafari"], timeout=300)
for i in range(8):
    try: subprocess.run(["xcrun", "simctl", "openurl", sys.argv[1], "http://127.0.0.1:8081/probe.html?%d" % i], timeout=200)
    except subprocess.TimeoutExpired: print("zu langsam")
    if done.wait(60): break
