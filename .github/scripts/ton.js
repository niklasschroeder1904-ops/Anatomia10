// throw-away: the app reads a card aloud and Playwright's WebKit stops answering about every second time. Where does it stand still, and
// which part of the way to the sound does it?
const { webkit } = require("playwright"), { execSync } = require("child_process");
const within = (ms, f) => { let t; return Promise.race([f, new Promise((r) => (t = setTimeout(r, ms, "HANGS")))]).finally(() => clearTimeout(t)); };
const G = { guest: { d: 1e5, off: 1e5, pop: 1e5 }, tut: 1, level: "alle", xp: 1234, coins: 5700, streak: 5, bestStreak: 9, tokens: 9, unlocked: { "gl-gewebe": 1 } };
const sh = (c) => { try { return execSync(c, { timeout: 60000, maxBuffer: 1e8 }).toString(); } catch (e) { return String(e.stdout || e).slice(0, 4000); } };
(async () => {
  const alive = async (p, n) => { for (let i = 0; i < n; i++) { if ((await within(6000, p.evaluate(() => 1))) === "HANGS") return !1; await p.waitForTimeout(150); } return !0; };
  const one = async (before, after) => {
    const b = await webkit.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: !0 })).newPage();
    await p.addInitScript((s) => { window.__anaTest = 1; localStorage.setItem("ana:lang", JSON.stringify({ ui: "de", term: "la", name: "de" })); localStorage.setItem("ana:anatomia-v1", JSON.stringify(s)); }, { ...G, autoSay: !0 });
    before && (await p.addInitScript(before));
    await p.goto("http://127.0.0.1:8080/index.html"); await p.waitForFunction(() => typeof window.__anaGo === "function", null, { timeout: 30000 });
    after && (await p.evaluate(after));
    await p.evaluate(() => { window.__anaGo({ name: "learn", lessonId: "gl-gewebe" }); });
    return [b, p, await alive(p, 7)];
  };
  // where it stands still
  for (let i = 0; i < 9; i++) {
    const [b, p, ok] = await one();
    if (!i && ok) console.log("RESULT has", JSON.stringify(await p.evaluate(() => [typeof navigator.audioSession, navigator.audioSession && navigator.audioSession.type, typeof window.speechSynthesis, window.speechSynthesis && speechSynthesis.getVoices().length, window.__rec])));
    if (!ok) {
      console.log("RESULT stands still at try", i + 1); console.log(sh("ps -eo pid,stat,pcpu,wchan:24,args | grep -i 'WPE\\|MiniBrowser' | grep -v grep | cut -c1-150"));
      for (const id of sh("pgrep -f WPEWebProcess").trim().split("\n")) console.log("STACK", id, sh(`sudo gdb -p ${id} -batch -ex "thread apply all bt 34" 2>/dev/null | cut -c1-230`));
      await within(4000, b.close()); break;
    }
    await within(4000, b.close());
  }
  const V = {
    "as it is": [],
    "without navigator.audioSession": [() => { Object.defineProperty(Navigator.prototype, "audioSession", { get: () => undefined, configurable: !0 }); }],
    "without speechSynthesis": [() => { Object.defineProperty(window, "speechSynthesis", { get: () => undefined, configurable: !0 }); try { delete window.speechSynthesis; } catch (e) {} }],
    "no silence before the name": [null, () => { REC.free = !0; }],
    "nothing taken out after the end": [() => { HTMLMediaElement.prototype.load = function () {}; const r = Element.prototype.removeAttribute; HTMLMediaElement.prototype.removeAttribute = function (n) { return n === "src" ? undefined : r.call(this, n); }; }],
  };
  for (const [name, [x, y]] of Object.entries(V)) {
    let bad = 0, done = 0; const q = Array.from({ length: 18 }, (_, i) => i), t = Date.now();
    await Promise.all([0, 1, 2].map(async () => { while (q.shift() != null) { try { const [b, , ok] = await one(x, y); ok || bad++; await within(4000, b.close()); } catch (e) { console.log(String(e).slice(0, 200)); } done++; } }));
    console.log("RESULT |", name, "|", bad, "of", done, "stopped answering |", ((Date.now() - t) / 1000).toFixed(0) + " s");
  }
  process.exit();
})();
