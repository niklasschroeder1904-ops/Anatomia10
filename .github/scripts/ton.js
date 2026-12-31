// throw-away: does a page in Playwright's WebKit still answer while a sound plays? (1) a page with nothing but an audio element,
// (2) the app reading a card aloud, (3) a locked lesson opened with less motion, voice off and on
const { webkit } = require("playwright"), http = require("http");
const within = (ms, f) => { let t; return Promise.race([f, new Promise((r) => (t = setTimeout(r, ms, "HANGS")))]).finally(() => clearTimeout(t)); };
const T = process.env.NAME || "", G = { guest: { d: 1e5, off: 1e5, pop: 1e5 }, tut: 1, level: "alle", xp: 1234, coins: 5700, streak: 5, bestStreak: 9, tokens: 9 };
(async () => {
  const s = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end("<!doctype html><title>x</title><button id=b>x</button>"); }).listen(8099);
  const go = async (name, f, o = {}) => {
    const b = await webkit.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: !0, ...o }), p = await c.newPage(); p.setDefaultTimeout(15000);
    const t = Date.now(); let r; try { r = await within(40000, f(p)); } catch (e) { r = "error " + String(e).slice(0, 200); }
    console.log(T, "|", name, "|", JSON.stringify(r), "|", ((Date.now() - t) / 1000).toFixed(1) + " s"); await within(8000, b.close());
  };
  const wav = () => { const n = 400, b = new Uint8Array(44 + n), d = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); }; w(0, "RIFF"); d.setUint32(4, 36 + n, !0); w(8, "WAVE"); w(12, "fmt "); d.setUint32(16, 16, !0); d.setUint16(20, 1, !0); d.setUint16(22, 1, !0); d.setUint32(24, 8e3, !0); d.setUint32(28, 8e3, !0); d.setUint16(32, 1, !0); d.setUint16(34, 8, !0); w(36, "data"); d.setUint32(40, n, !0); b.fill(128, 44); return URL.createObjectURL(new Blob([b], { type: "audio/wav" })); };
  const alive = async (p, n = 12) => { let worst = 0; for (let i = 0; i < n; i++) { const t = Date.now(); if ((await within(12000, p.evaluate(() => 1))) === "HANGS") return "no answer after " + i + " x 0.2 s"; worst = Math.max(worst, Date.now() - t); await p.waitForTimeout(200); } return "answers, slowest " + worst + " ms"; };
  for (let k = 0; k < 2; k++) {
    await go("only an audio element, played", async (p) => { await p.goto("http://127.0.0.1:8099/"); await p.evaluate((w) => { window.a = new Audio(); a.src = eval("(" + w + ")()"); window.r = "-"; a.play().then(() => (r = "plays"), (e) => (r = e.name)); }, wav.toString()); const x = await alive(p); return [x, /no answer/.test(x) ? "" : await p.evaluate(() => [r, a.currentTime, a.ended])]; });
    await go("only an audio element, another sound at once", async (p) => { await p.goto("http://127.0.0.1:8099/"); await p.evaluate((w) => { const f = eval("(" + w + ")"); window.a = new Audio(); a.src = f(); window.r = "-"; a.play().then(() => (r = "plays"), (e) => (r = e.name)); setTimeout(() => { a.src = f(); a.play().then(() => (r += " plays"), (e) => (r += " " + e.name)); }, 30); }, wav.toString()); const x = await alive(p); return [x, /no answer/.test(x) ? "" : await p.evaluate(() => [r, a.currentTime, a.ended])]; });
    for (const [n, still, say] of [["voice off", 1, !1], ["voice on", 1, !0], ["voice on, with motion", 0, !0]])
      await go("the app, a lesson opened by a tap, " + n, async (p) => {
        await p.addInitScript((s) => { window.__anaTest = 1; localStorage.setItem("ana:lang", JSON.stringify({ ui: "de", term: "la", name: "de" })); localStorage.setItem("ana:anatomia-v1", JSON.stringify(s)); }, { ...G, autoSay: say, unlocked: { "gl-gewebe": 1 } });
        await p.goto("http://127.0.0.1:8080/index.html"); await p.waitForFunction(() => typeof window.__anaGo === "function", null, { timeout: 30000 });
        await p.evaluate(() => { window.__anaGo({ name: "learn", lessonId: "gl-gewebe" }); }); const x = await alive(p);
        return [x, /no answer/.test(x) ? "" : await p.evaluate(() => [window.__rec, window.__said, REC.kind, REC.el && [REC.el.paused, REC.el.ended, REC.el.currentTime]])];
      }, { reducedMotion: still ? "reduce" : "no-preference" });
  }
  s.close(); process.exit();
})();
