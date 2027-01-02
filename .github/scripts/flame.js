// The streak's page after the day's first round (FlamePage) in Safari's engine (Playwright's WebKit; ENGINE=chromium: in
// Chrome's), which draws the iPhone app and Safari: the round is done, the app opens with the page. Photos of some of its moments
// on an iPhone (light and dark), a small one and an iPad, in the folder "bilder". Fails when the flame is not drawn (cold: grey,
// lit: orange), a text is missing or cut off, a tap does not jump to the end, the button does not lead on, or the page reports
// a mistake. Only told: whether WebGL moves the flame (else its picture shows), and how many pictures a second there are.
const pw = require("playwright"), fs = require("fs");
const RUNS = [["hell", 393, 852, 12, 0, "de"], ["dunkel", 393, 852, 30, 1, "de"], ["klein", 320, 568, 100, 0, "es"], ["ipad", 820, 1180, 7, 0, "en"]], AT = [0.3, 0.86, 1.02, 1.4, 4];
(async () => {
  const b = await pw[process.env.ENGINE || "webkit"].launch(process.env.ENGINE === "chromium" ? { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } : {});
  console.log(await b.version());
  fs.mkdirSync("bilder", { recursive: true });
  const one = async ([name, width, height, days, dark, ui]) => {
    const er = [], bad = [], c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", colorScheme: dark ? "dark" : "light" }), p = await c.newPage();
    p.on("pageerror", (e) => er.push(e.message));
    await p.addInitScript(([days, ui]) => {
      ((window.__anaTest = 1), (window.__anaFlame = 1));
      if (sessionStorage.getItem("ci")) return;
      sessionStorage.setItem("ci", "1");
      const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, "0")).join("-"); }, log = {};
      for (let i = 0; i < Math.min(days, 40); i++) log[day(i)] = 40;
      ((window.__flameT = 0), localStorage.setItem("ana:lang", JSON.stringify({ ui })));
      localStorage.setItem("ana:anatomia-v1", JSON.stringify({ needAccount: 0, guest: { d: Math.floor(Date.now() / 864e5), off: Math.floor(Date.now() / 864e5), pop: 99999 }, tut: 1, level: "alle", xp: 900, coins: 200, plan: { off: 1 }, streak: days, streakGift: days, lastDay: day(0), log, sound: true, streakNote: { days, daily: 30, chests: days % 10 ? [] : [`s/${day(0)}/${days % 50 ? 2 : 3}/${days}`] } }));
    }, [days, ui]);
    await p.goto((process.env.URL || "http://127.0.0.1:8080") + "/index.html");
    await p.waitForSelector("[data-flame-page]", { timeout: 90000 });
    // it has begun once its canvas has the size of the window; before, only the ground is there
    const begun = () => p.waitForFunction(() => document.querySelector('canvas[data-fl="dust"]').width === innerWidth * 2, null, { timeout: 20000 });
    (await p.evaluate(() => document.querySelector('canvas[data-fl="dust"]').width !== 300 || ["num", "title", "say", "week", "gold", "go"].every((w) => +getComputedStyle(document.querySelector(`[data-fl="${w}"]`)).opacity === 0))) || bad.push("vor dem Anfang schon etwas zu sehen");
    await begun();
    const gl = await p.evaluate(() => getComputedStyle(document.querySelector('canvas[data-fl="flame"]')).visibility === "visible");
    const share = [];
    for (const t of AT) {
      await p.evaluate((t) => new Promise((r) => { window.__flameT = t; requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))); }), t);
      const png = await p.screenshot({ path: `bilder/flamme-${name}-${String(t).replace(".", "_")}.png` });
      // the middle of the flame, pixel by pixel: how much is orange or yellow, how much grey
      if (t === 0.3 || t === 4) share.push(await p.evaluate(async (src) => {
        const im = new Image(); im.src = src; await im.decode(); const k = im.width / innerWidth, r = document.querySelector('canvas[data-fl="flame"]').getBoundingClientRect(), c = document.createElement("canvas"); ((c.width = Math.round(r.width * 0.3 * k)), (c.height = Math.round(r.height * 0.4 * k)));
        const x = c.getContext("2d"); x.drawImage(im, (r.left + r.width * 0.3) * k, (r.top + r.height * 0.25) * k, c.width, c.height, 0, 0, c.width, c.height); const D = x.getImageData(0, 0, c.width, c.height).data; let o = 0, g = 0;
        for (let i = 0; i < D.length; i += 4) (D[i] > 215 && D[i + 1] > 90 && D[i + 2] < 110 && o++, D[i + 2] > D[i] && D[i] < 215 && g++);
        return [Math.round((400 * o) / D.length), Math.round((400 * g) / D.length)];
      }, "data:image/png;base64," + png.toString("base64")));
    }
    share[0][1] > 60 || bad.push("kalt nicht grau"); share[1][0] > 60 || bad.push("brennt nicht");
    const z = await p.evaluate(() => { const P = document.querySelector("[data-flame-page]"), q = (w) => P.querySelector(`[data-fl="${w}"]`), g = q("go").getBoundingClientRect(), out = [...P.querySelectorAll("[data-fl=title],[data-fl=say],[data-fl=week] *,[data-fl=gold] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -0.5 || r.right > innerWidth + 0.5); }).length; return { title: q("title").innerText, say: q("say").innerText, gold: q("gold").innerText.replace(/\s+/g, " "), num: [...P.querySelectorAll("[data-roll]")].map((e) => { const b = e.parentElement.getBoundingClientRect(); return ([...e.children].find((c) => Math.abs(c.getBoundingClientRect().top - b.top) < 3) || {}).innerText; }).join(""), go: g.bottom <= innerHeight + 0.5 && g.top > 0, out }; });
    z.title.includes(String(days)) || bad.push("Titel"); z.num === String(days) || bad.push("Zahl " + z.num); z.say && z.gold || bad.push("Text fehlt"); z.go || bad.push("Knopf nicht im Bild"); z.out && bad.push("Text ragt hinaus");
    // now with its clock running: a tap jumps to the end, the button leads on
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")); s.streakNote = { days: s.streak, daily: 30, chests: [] }; localStorage.setItem("ana:anatomia-v1", JSON.stringify(s)); });
    await p.reload(); await p.waitForSelector("[data-flame-page]", { timeout: 90000 }); await begun();
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(), f = () => { n++; const t = performance.now() - t0; t > 1500 ? r(Math.round((n * 1e3) / t)) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    await p.evaluate(() => document.querySelector("[data-flame-page]").click()); await p.waitForTimeout(250);
    (await p.evaluate(() => +getComputedStyle(document.querySelector("[data-flame-go]")).opacity > 0.98)) || bad.push("Tippen springt nicht ans Ende");
    await p.click("[data-flame-go]"); await p.waitForTimeout(500);
    (await p.evaluate(() => !document.querySelector("[data-flame-page]") && !!document.querySelector("[data-tabbar]"))) || bad.push("der Knopf führt nicht weiter");
    er.length && bad.push("Seitenfehler: " + er.slice(0, 2).join(" | "));
    console.log(bad.length ? "FAIL" : "ok  ", name.padEnd(7), JSON.stringify({ webgl: gl, "kalt/heiß": share, "Bilder/s": fps, ...z }), bad.join(", ")); await c.close();
    return bad.length;
  };
  let n = 0;
  for (const r of RUNS) n += (await one(r).catch((e) => (console.log("FAIL", r[0], String(e).slice(0, 400)), 1))) ? 1 : 0;
  console.log(RUNS.length, "Ansichten,", n, "schlecht"); await b.close(); process.exit(n ? 1 : 0);
})();
