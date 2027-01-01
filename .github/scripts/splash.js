// The loading screen (#ana-splash) in Safari's engine (Playwright's WebKit; ENGINE=chromium: in Chrome's): the app's icon in
// large. First alone, the page cut off behind it, at set moments on an iPhone (light and dark, upright and turned), a small one
// and an iPad, photos in the folder "bilder"; then once with the whole page, once against an iPhone's start picture, and once with
// scripts behind it that take a second. Fails when a picture in it is missing, the head
// has not its colours (face, skull, brain, the ground behind it), the eye does not close, something sticks out of the window,
// the words are not in the page's language, it does not go once the app is there, or the page reports a mistake,
// or when it is drawn only after those scripts (the screen stays white until then).
const pw = require("playwright"), fs = require("fs");
const RUNS = [["hell", 393, 852, 0, "de", "Wird geladen …"], ["dunkel", 393, 852, 1, "sv", "Laddar …"], ["klein", 320, 568, 0, "en", "Loading …"], ["quer", 852, 393, 0, "nb", "Laster inn …"], ["ipad", 820, 1180, 0, "es", "Cargando …"],
  ["franz", 375, 667, 1, "fr", "Chargement…"], ["ital", 414, 896, 0, "it", "Caricamento…"], ["poln", 360, 780, 0, "pl", "Ładowanie…"]];
// places on the head in % of its box, and what colour is there
const SPOTS = { Gesicht: [30, 75, (r, g, b) => r > 200 && g > 130 && g < 215 && b > 100 && b < 190 && r - b > 40], "Schädel": [80, 42.5, (r, g, b) => r > 195 && g > 180 && b > 150 && r - b < 80], Gehirn: [36, 20, (r, g, b) => r > 200 && b > g + 5 && g < 190], Auge: [26.2, 59, (r, g, b) => r > 200 && g > 200 && b > 200] };
(async () => {
  const b = await pw[process.env.ENGINE || "webkit"].launch(), URL = (process.env.URL || "http://127.0.0.1:8080") + "/index.html";
  console.log(await b.version()); fs.mkdirSync("bilder", { recursive: true });
  // it stands still, or is not to be seen yet, until all of it is ready and on the screen
  const moves = (p) => p.waitForFunction(() => { const e = document.getElementById("ana-splash"); return !e || !/as-(wait|still)/.test(e.className); }, null, { timeout: 20000 });
  const open = async (width, height, dark, ui, cut) => {
    const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", colorScheme: dark ? "dark" : "light" }), p = await c.newPage(); p.er = [];
    p.on("pageerror", (e) => p.er.push(e.message));
    await p.addInitScript((ui) => { window.__anaSplashTest = 1; localStorage.setItem("ana:lang", JSON.stringify({ ui })); localStorage.setItem("ana:anatomia-v1", JSON.stringify({ needAccount: 0, guest: { d: Math.floor(Date.now() / 864e5), off: Math.floor(Date.now() / 864e5), pop: 99999 }, tut: 1, xp: 50 })); }, ui);
    if (cut) await p.route("**/index.html", (r) => { const t = fs.readFileSync("index.html", "utf8"); r.fulfill({ contentType: "text/html; charset=utf-8", body: t.slice(0, t.indexOf("<!-- /ana-splash -->")) }); });
    await p.goto(URL, { waitUntil: cut ? "load" : "commit" }); await moves(p); return p;
  };
  const one = async ([name, width, height, dark, ui, words]) => {
    const bad = [], p = await open(width, height, dark, ui, true);
    const pics = await p.evaluate(async () => { await Promise.all(["700 40px", "500 20px"].map((f) => document.fonts.load(f + " 'Fredoka Start'", "\u0141a"))); const O = []; for (const e of document.querySelectorAll(".as-pic, .as-iris, .as-lid")) { const im = new Image(); im.src = e.src || getComputedStyle(e).backgroundImage.slice(5, -2); await im.decode().catch(() => {}); O.push(im.naturalWidth); } return O; });
    (pics.length === 5 && pics.every((n) => n > 50)) || bad.push("Bilder " + pics); const seen = {};
    for (const t of [0.05, 1.34, 2.5, 4.6]) {
      await p.evaluate((t) => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t * 1000; }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))); }, t);
      const png = await p.screenshot({ path: `bilder/laden-${name}-${String(t).replace(".", "_")}.png` });
      const at = [...Object.values(SPOTS).map(([a, b]) => [a, b]), [33, 53]];
      seen[t] = await p.evaluate(async ([src, at]) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement("canvas"); ((c.width = im.width), (c.height = im.height)); const x = c.getContext("2d"); x.drawImage(im, 0, 0); const k = im.width / innerWidth, r = document.querySelector(".as-logo").getBoundingClientRect(), px = (a, b) => [...x.getImageData(Math.round(a * k), Math.round(b * k), 1, 1).data].slice(0, 3); return [...at.map(([a, b]) => px(r.left + (r.width * a) / 100, r.top + (r.height * b) / 100)), px(3, 3), px(innerWidth - 3, innerHeight - 3)]; }, ["data:image/png;base64," + png.toString("base64"), at]);
    }
    // whole from the start in Safari; in Chrome the halves are still apart then
    const wk = await p.evaluate(() => document.documentElement.classList.contains("as-wk"));
    for (const t of wk ? [0.05, 4.6] : [4.6]) Object.entries(SPOTS).forEach(([w, [, , f]], i) => f(...seen[t][i]) || bad.push(`${w} bei ${t} s: ${seen[t][i]}`));
    const lid = seen[1.34][4]; SPOTS.Gesicht[2](...lid) || bad.push("Auge geht nicht zu: " + lid);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 9), [top, low] = seen[4.6].slice(-2);
    near(top, dark ? [31, 58, 143] : [61, 120, 255]) || bad.push("Grund oben " + top); near(low, dark ? [10, 20, 64] : [28, 63, 208]) || bad.push("Grund unten " + low);
    const z = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), l = q(".as-logo"), w = q(".as-word"), o = q(".as-load"), out = [l, w, o, q(".as-ecg")].filter((r) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).length; return { kopf: Math.round(l.width), mitte: Math.round(((l.top + l.bottom) / 2 / innerHeight) * 100), schief: Math.round(Math.abs(w.left + w.right - innerWidth) / 2), drüber: Math.round(l.bottom - w.top), out, text: document.querySelector(".as-load").textContent, word: document.querySelector(".as-word").textContent }; });
    z.out && bad.push("ragt hinaus"); z.schief > 2 && bad.push("nicht in der Mitte"); z.text === words || bad.push("Text " + z.text); z.word === "Anatomin." || bad.push(z.word); z.drüber > 0 && bad.push("Schrift auf dem Kopf"); p.er.length && bad.push("Seitenfehler: " + p.er.slice(0, 2).join(" | "));
    console.log(bad.length ? "FAIL" : "ok  ", name.padEnd(7), JSON.stringify({ Bilder: pics, ...z }), bad.join(", ")); await p.context().close(); return bad.length;
  };
  // with the whole page: it goes once the app is there, and nothing of it stays
  const all = async () => {
    const p = await open(393, 852, 0, "de"), t0 = Date.now(); await p.waitForSelector("#ana-splash", { timeout: 20000 }); await p.waitForFunction(() => !document.getElementById("ana-splash"), null, { timeout: 40000 });
    const z = await p.evaluate(() => ({ klassen: document.documentElement.className, leiste: !!document.querySelector("[data-tabbar]") })); await p.screenshot({ path: "bilder/laden-danach.png" });
    const bad = !!z.klassen || !z.leiste || p.er.length > 0; console.log(bad ? "FAIL" : "ok  ", "danach ", JSON.stringify({ ...z, "weg nach": ((Date.now() - t0) / 1000).toFixed(1) + " s" }), p.er.slice(0, 2).join(" | ")); await p.context().close(); return bad;
  };
  // opened from the home screen of an iPhone: its start picture (startup/) stands on the whole screen before the page, and the page
  // begins below the bar at the top. The head has to be where it was in the picture: in a window as high as the page, and in one
  // that is still as high as the screen for a moment (as when the service worker answers at once), from the second start on
  const home = async () => {
    const W = 402, H = 874, BAR = 62, bad = [], seen = [], c = await b.newContext({ viewport: { width: W, height: H - BAR }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: "block",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" }), p = await c.newPage(), pic = fs.readFileSync(`startup/${W * 3}x${H * 3}.jpg`).toString("base64");
    await p.addInitScript(() => {
      window.__anaSplashTest = 1; Object.defineProperty(navigator, "standalone", { get: () => true }); Object.defineProperty(screen, "width", { get: () => 402 }); Object.defineProperty(screen, "height", { get: () => 874 });
      // as on an iPhone: requestAnimationFrame does not come before there is something to be seen
      const raf = window.requestAnimationFrame.bind(window), there = () => { const m = document.querySelector("#ana-splash .as-mid"); return !document.getElementById("ana-splash") || (m && getComputedStyle(m).display !== "none"); };
      window.requestAnimationFrame = (f) => { const go = (t) => (there() ? f(t) : raf(go)); return raf(go); };
      // how long it is ready but not shown: from the end of its script on
      new MutationObserver(() => { const e = document.getElementById("ana-splash"), w = e && /as-wait/.test(e.className); if (w) window.__w0 = window.__w0 || performance.now(); else if (window.__w0) window.__w1 = window.__w1 || performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
    await p.route("**/index.html", (r) => { const t = fs.readFileSync("index.html", "utf8"); r.fulfill({ contentType: "text/html; charset=utf-8", body: t.slice(0, t.indexOf("<!-- /ana-splash -->")) }); });
    const look = async (name) => {
      await moves(p); await p.evaluate(() => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 50; }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))); });
      const png = await p.screenshot({ path: `bilder/laden-start-${name}.png` });
      // how far the two are apart (0 to 255), over the head and over the ground beside it
      const d = await p.evaluate(async ([pic, png, bar]) => {
        const at = async (src, y) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement("canvas"); ((c.width = 1206), (c.height = 1200)); const x = c.getContext("2d"); x.drawImage(im, 0, -y); return x.getImageData(0, 0, 1206, 1200).data; };
        const A = await at("data:image/jpeg;base64," + pic, 600), B = await at("data:image/png;base64," + png, 600 - bar * 3); let s = 0; for (let i = 0; i < A.length; i += 4) s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
        return +(s / (A.length / 4) / 3).toFixed(2);
      }, [pic, png.toString("base64"), BAR]);
      seen.push(name + " " + d); d < 4 || bad.push(`${name}: nicht an der Stelle des Startbilds (${d})`);
    };
    await p.goto(URL); await moves(p); const w = await p.evaluate(() => Math.round(window.__w1 - window.__w0)); seen.push("nach " + w + " ms"); w < 900 || bad.push("erst nach dem Zeitlimit gezeigt"); await look("erster");
    await p.evaluate(() => (window.anaSplashDone(), new Promise((r) => setTimeout(r, 2200)))); (await p.evaluate(() => localStorage.getItem("anatomia-bar"))) === H + " " + BAR || bad.push("Leiste nicht gemerkt");
    // (the app is closed and opened again: the session's storage is a new one then)
    await p.evaluate(() => sessionStorage.clear()); await p.setViewportSize({ width: W, height: H }); await p.goto(URL); await look("hoch"); await p.setViewportSize({ width: W, height: H - BAR }); await look("niedrig");
    (await p.evaluate(() => window.__w0 || 0)) || bad.push("wartet beim zweiten Öffnen nicht");
    // back after iOS has taken the page out of its memory: it is loaded again without a start picture, so it does not wait
    await p.goto(URL); await moves(p); (await p.evaluate(() => window.__w0 || 0)) && bad.push("wartet auch beim Zurückkommen"); await look("zurück");
    console.log(bad.length ? "FAIL" : "ok  ", "start  ", JSON.stringify(seen), bad.join(", ")); await c.close(); return bad.length;
  };
  // the very first start, no service worker yet: the whole page is there at once, and its scripts keep the browser from drawing for a
  // second. Opened from the home screen, the loading screen must not be laid out before them and drawn after them: in between it is white.
  // And when it is drawn, its pictures and letters are all there
  const first = async (sa) => {
    const c = await b.newContext({ viewport: { width: 402, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: "block", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148" }), p = await c.newPage(), bad = []; p.er = [];
    p.on("pageerror", (e) => p.er.push(e.message));
    await p.addInitScript((sa) => {
      window.__anaSplashTest = 1; sa && Object.defineProperty(navigator, "standalone", { get: () => true });
      // what is there in the first moment in which something stands on its ground
      const look = () => { const m = document.querySelector(".as-load") && document.querySelector("#ana-splash .as-mid"); if (!m || getComputedStyle(m).display === "none") return requestAnimationFrame(look); window.__seen = [...m.querySelectorAll("img")].filter((x) => x.complete && x.naturalWidth > 50).length + (document.fonts.check('700 20px "Fredoka Start"', "A") ? 10 : 0); };
      requestAnimationFrame(look);
      // and when it is laid out: until then its class says that it waits
      new MutationObserver(() => { const e = document.getElementById("ana-splash"); if (e && /as-wait/.test(e.className)) window.__w = 0; else if (window.__w === 0) window.__w = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }, sa);
    await p.route("**/index.html", (r) => { const t = fs.readFileSync("index.html", "utf8"); r.fulfill({ contentType: "text/html; charset=utf-8", body: t.slice(0, t.indexOf("<!-- /ana-splash -->")) + "<script>var from = performance.now(); while (performance.now() - from < 1000); var to = performance.now();</script></body></html>" }); });
    await p.goto(URL); await moves(p); await p.waitForTimeout(300);
    const z = await p.evaluate(() => ({ angeordnet: Math.round(window.__w || 0), gezeichnet: Math.round((performance.getEntriesByName("first-contentful-paint")[0] || {}).startTime || -1), Skripte: [Math.round(window.from), Math.round(window.to)], da: window.__seen }));
    z.gezeichnet > 0 || bad.push("nicht gezeichnet"); sa && z.gezeichnet - z.angeordnet > 400 && bad.push("dazwischen weiß"); sa && z.da !== 15 && bad.push("nicht ganz da: " + z.da); p.er.length && bad.push("Seitenfehler: " + p.er.slice(0, 2).join(" | "));
    console.log(bad.length ? "FAIL" : "ok  ", sa ? "erster, Home-Bildschirm" : "erster, im Browser", JSON.stringify(z), bad.join(", ")); await c.close(); return bad.length;
  };
  const ok = (x) => x.catch((e) => (console.log("FAIL", String(e).slice(0, 400)), 1)), R = await Promise.all([...RUNS.map(one), all()].map(ok));
  // (these measure times: each of them alone, when the others are done)
  R.push(await ok(home()));
  for (const sa of [0, 1]) R.push(await ok(first(sa)));
  const n = R.filter(Boolean).length;
  console.log(R.length, "Ansichten,", n, "schlecht"); await b.close(); process.exit(n ? 1 : 0);
})();
