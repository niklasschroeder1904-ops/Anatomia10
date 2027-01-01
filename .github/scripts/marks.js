// The marks on the pictures in Safari's engine (Playwright's WebKit; ENGINE=chromium: in Chrome's): some cards of the lessons,
// each up close and as the whole picture, one after the other in the same place. What is marked pulses as a whole, in its own
// colour: at the height of its pulse it is seen well (licht: how much a point's colour differs from the picture without, in the
// middle; mehr: at most), nothing beside it (daneben; a thin structure shines a little beyond its edge: nothing further away than
// that), at its low there is only the picture (leer), and with its colours left as they are the copy lies exactly on the picture
// (versatz). No line is around it (rand: how much of its edge has the colour of its name, in percent), but its name has that
// colour in the start view (schrift: its points; up close it can lie outside), and so has the line between them. The cards must not all
// have the same colour.
// Then the picture made larger over the whole screen, where it rests and a copy drawn too small would be blurred; a question whose
// long narrow picture opens larger by itself: it pulses there, too. That it really comes and goes. At last a question with one wrong
// name: four numbers in their colours, and the four structures light up one after the other.
// Photos in the folder "bilder" (…_ohne: without the light).
const pw = require("playwright"), fs = require("fs");
const CARDS = [["schaedel", "frontale"], ["atl-706-2", "fossa-hypophysialis"], ["atl-2101-2", "gaster-intestinum"], ["arm-arterien", "a-brach"], ["atl-1122-4", "mm-adductores"], ["wirbelsaeule", "hws"], ["mimik-kau", "zygom"], ["atl-815-1", "ossa-carpi"], ["speicheldruesen", "sp-parotis"], ["hohlvenen-pfortader", "vcs"], ["atl-704-4", "septum-nasi"], ["basalganglien", "bg-striat"], ["atl-2610-3", "medulla"], ["hirnnerven", "cn4"]];
const LARGE = ["schaedel", "atl-1122-4", "speicheldruesen", "hohlvenen-pfortader", "atl-2610-3"];
(async () => {
  const b = await pw[process.env.ENGINE || "webkit"].launch(), p = await b.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 }), er = [];
  p.on("pageerror", (e) => er.push(e.message));
  await p.addInitScript(() => { window.__anaTest = 1; try { localStorage.setItem("ana:lang", JSON.stringify({ ui: "de" })); } catch {} });
  await p.goto((process.env.URL || "http://127.0.0.1:8080") + "/index.html");
  await p.waitForFunction(() => typeof window.__anaGo === "function", null, { timeout: 90000 });
  console.log(await b.version(), await p.evaluate(() => [window.ANA_V, navigator.userAgent].join(" · ")));
  await p.evaluate(() => {
    document.body.innerHTML = '<div id="k" style="width:360px;margin:16px;background:#fff"></div>';
    const c = document.createElement("style"); c.textContent = FONT_CSS; document.head.appendChild(c);
    const s = document.createElement("style"); s.textContent = ".ana-zoomin{animation:none!important}"; document.head.appendChild(s);
    const l = document.createElement("style"); l.id = "licht"; document.head.appendChild(l);
    window.__root = ReactDOM.createRoot(document.getElementById("k"));
  });
  fs.mkdirSync("bilder", { recursive: true });
  let bad = 0, n = 0;
  const colours = new Set(), b64 = (x) => x.toString("base64"), say = (ok, name, r) => { ok || bad++; console.log(ok ? "ok  " : "FAIL", name.padEnd(46), JSON.stringify(r)); };
  // the pulse: as it is in the app (none), at its height ("voll") or its low ("leer"; both still a layer of their own, as when it
  // pulses), not there at all ("weg"), "gleich": at its height, its colours as they are (still through a filter)
  const light = (k) => p.evaluate((k) => {
    const f = (v) => `[data-glow]{animation:none!important;opacity:${v}!important;will-change:opacity}`;
    document.getElementById("licht").textContent = k === "voll" ? f(1) : k === "leer" ? f(0.0001) : k === "weg" ? "[data-glow]{display:none!important}" : k === "gleich" ? f(1) + "[data-glow]>div{filter:brightness(1)!important}[data-glow]>div>div:not([data-dim]),[data-shine]{display:none!important}" : "";
  }, k).then(() => p.waitForTimeout(250));
  // two photos: how much a point differs in the areas (away from their edges) and beside them, in the middle, and at most in or close
  // to them (all: the photos show the whole window, not the picture's box)
  const differ = (a, b, all) => p.evaluate(async ([a, b, all]) => {
    const load = async (s) => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); return [x.getImageData(0, 0, c.width, c.height).data, c.width, c.height]; };
    const [A, w, h] = await load(a), [B] = await load(b), last = (s) => [...document.querySelectorAll(s)].pop(), box = all ? { left: 0, top: 0, width: innerWidth } : last("[data-limg]").getBoundingClientRect(), S = last("[data-area]"), R = S.getBoundingClientRect(), k = w / box.width, far = last("[data-shine]") ? 14 : 3, P = [...S.querySelectorAll("path")].map((q) => new Path2D(q.getAttribute("d")));
    const mask = (edge) => { const m = document.createElement("canvas"); m.width = w; m.height = h; const x = m.getContext("2d", { willReadFrequently: true }), T = new DOMMatrix([R.width * k, 0, 0, R.height * k, (R.left - box.left) * k, (R.top - box.top) * k]); P.forEach((q) => { const z = new Path2D(); z.addPath(q, T); x.fill(z, "evenodd"); if (edge) { x.lineWidth = 2 * edge * k; x.lineJoin = "round"; x.stroke(z); } }); return x.getImageData(0, 0, w, h).data; };
    const I = mask(0), O = mask(far), on = (u, v) => u >= 0 && v >= 0 && u < w && v < h && I[4 * (v * w + u) + 3] > 127; let si = 0, ni = 0, so = 0, no = 0, top = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const i = 4 * (v * w + u), d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (!O[i + 3]) { so += d; no++; } else { top = Math.max(top, d); if (on(u, v) && on(u - 3, v) && on(u + 3, v) && on(u, v - 3) && on(u, v + 3)) { si += d; ni++; } } }
    return [ni > 40 ? +(si / ni).toFixed(1) : null, +(so / Math.max(1, no)).toFixed(2), top];
  }, [a, b, all]);
  const four = async (photo) => { const s = {}; for (const k of ["voll", "leer", "gleich", "weg"]) { await light(k); s[k] = b64(await photo()); } await light(); return s; };
  // a question's picture is there (sel: and what belongs to it), and at rest: it may start a moment later to become larger, and glides there
  const rests = async (sel) => {
    await p.waitForFunction((sel) => { const i = [...document.querySelectorAll("#k img")]; return i.length && i.every((x) => x.complete && x.naturalWidth) && document.querySelector("#k " + sel); }, sel, { timeout: 30000 });
    for (let k = 0, same = 0, last = ""; k < 90 && same < 9; k++) {
      await p.waitForTimeout(110);
      const t = await p.evaluate(() => { const r = document.querySelector("#k [data-limg]").getBoundingClientRect(); return [r.left, r.top, r.width].map((v) => v.toFixed(1)).join(); });
      same = t === last ? same + 1 : 0; last = t;
    }
  };
  for (const [les, it0] of CARDS) {
    const it = await p.evaluate(([les, i]) => {
      const L = ALL_LESSONS.find((x) => x.id === les);
      if (!L || !L.items.some((x) => x.id === i)) return null;
      window.__root.render(React.createElement(AtlasView, { key: les, plates: platesFor(les), lesson: L, itemId: i, color: L.color || "#2563eb", height: 300 }));
      return i;
    }, [les, it0]);
    if (!it) { say(false, `${les} ${it0} fehlt`, 0); continue; }
    for (const view of ["1", "2"]) {
      if (view === "2") { const z = await p.$('#k button[aria-pressed]'); if (!z) break; await z.click(); }
      await p.waitForFunction(() => { const i = [...document.querySelectorAll("#k img")]; return i.length && i.every((x) => x.complete && x.naturalWidth) && document.querySelector("#k [data-area]"); }, null, { timeout: 30000 }).catch(() => {});
      await light();
      await p.waitForTimeout(450);
      const el = await p.$("#k [data-limg]"), name = `${les}_${it}_${view}`.replace(/[^\w-]/g, "_"), s = await four(() => el.screenshot());
      fs.writeFileSync(`bilder/${name}.png`, Buffer.from(s.voll, "base64")); fs.writeFileSync(`bilder/${name}_ohne.png`, Buffer.from(s.weg, "base64"));
      // the photo, pixel by pixel: how much of the structure's edge has the colour of its name, and how much of the photo has
      const r = await p.evaluate(async (src) => {
        const im = new Image(); im.src = "data:image/png;base64," + src; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const q = (s) => [...document.querySelectorAll("#k " + s)], hex = (c) => "#" + c.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, "0")).join("").toUpperCase(), way = [...new Set(q("[data-litline] polyline[stroke]").map((e) => e.getAttribute("stroke")))], ink = [...new Set(q("[data-lit]").map((e) => hex(getComputedStyle(e).color)))], M = Object.values(MARKS).find((m) => m.line === way[0] || m.ink === ink[0]);
        if (!M) return { farbe: null, eins: !way.length && !ink.length, rand: 0, name: "" };
        const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), L = rgb(M.line), K = rgb(M.ink), D = x.getImageData(0, 0, c.width, c.height).data, far = (i, k) => Math.max(Math.abs(D[i] - k[0]), Math.abs(D[i + 1] - k[1]), Math.abs(D[i + 2] - k[2]));
        const box = document.querySelector("#k [data-limg]").getBoundingClientRect(), S = document.querySelector("#k [data-area]"), R = S.getBoundingClientRect(), k = c.width / box.width; let on = 0, all = 0;
        for (const e of S.querySelectorAll("path")) {
          const G = e.getTotalLength(); for (let j = 0; j < 600; j++) { const z = e.getPointAtLength((G * j) / 600), u = (R.left - box.left + z.x * R.width) * k, v = (R.top - box.top + z.y * R.height) * k; let h = 0; if (u < 4 || v < 4 || u > c.width - 5 || v > c.height - 5) continue; all++; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) far(4 * ((Math.round(v) + a) * c.width + Math.round(u) + b), L) < 45 && (h = 1); on += h; }
        }
        let text = 0; for (let i = 0; i < D.length; i += 4) far(i, K) < 50 && text++;
        return { farbe: M.line, eins: way.every((c) => c === M.line) && ink.every((c) => c === M.ink), rand: all ? Math.round((100 * on) / all) : 0, schein: q("[data-shine]").length > 0, schrift: text, name: q("[data-lit]").map((e) => e.textContent).join(", ").slice(0, 40), linie: q("[data-litline] polyline").length };
      }, s.voll);
      n++;
      r.farbe && colours.add(r.farbe);
      // (leer: in the middle; the letters over a layer are drawn a little otherwise than without)
      [r.licht, r.daneben, r.mehr] = await differ(s.weg, s.voll); [r.versatz] = await differ(s.weg, s.gleich); const l0 = await differ(s.weg, s.leer); r.leer = Math.max(l0[0] || 0, l0[1]);
      say(r.eins && (r.schein || r.rand <= 20) && (view === "2" || (r.name !== "" && r.schrift > 100)) && (r.licht === null || (r.licht >= 8 && r.versatz < 2)) && r.mehr >= 30 && r.daneben < 0.2 && r.leer < 1, name, r);
    }
    if (!LARGE.includes(les)) continue;
    // over the whole screen, made about four times as large around the structure: it rests there
    await p.click("#k [data-limg]"); await p.waitForFunction(() => document.querySelectorAll("[data-limg]").length === 2, null, { timeout: 9000 }); await p.waitForTimeout(500);
    const mid = () => p.evaluate(() => { const S = [...document.querySelectorAll("[data-area]")].pop(), R = S.getBoundingClientRect(), v = S.querySelector("path").getAttribute("d").split("Z")[0].match(/[\d.]+ [\d.]+/g).map((t) => t.split(" ").map(Number)); return [R.left + (R.width * v.reduce((s, q) => s + q[0], 0)) / v.length, R.top + (R.height * v.reduce((s, q) => s + q[1], 0)) / v.length]; });
    for (let i = 0; i < 10; i++) { const [x, y] = await mid(); await p.mouse.move(Math.max(20, Math.min(373, x)), Math.max(90, Math.min(760, y))); await p.mouse.wheel(0, -100); await p.waitForTimeout(60); }
    await p.waitForTimeout(600);
    // (not at its height here but as it is: at rest it is no layer of its own)
    const g = await p.evaluate(() => { const q = [...document.querySelectorAll("[data-limg]")].pop(), s = getComputedStyle([...document.querySelectorAll("[data-glow]")].pop()); return [+(q.getBoundingClientRect().width / q.offsetWidth).toFixed(1), s.animationName, s.opacity]; }), full = async () => b64(await p.screenshot()), s1 = await full(); await light("weg"); const s0 = await full(); await p.evaluate(() => (document.getElementById("licht").textContent = "[data-glow]>div{filter:brightness(1)!important}[data-glow]>div>div:not([data-dim]),[data-shine]{display:none!important}")); await p.waitForTimeout(250); const s2 = await full(); await light();
    fs.writeFileSync(`bilder/${les}_gross.png`, Buffer.from(s1, "base64"));
    const [li, da] = await differ(s0, s1, 1), [ve] = await differ(s0, s2, 1); say(g[0] > 3 && g[1] === "none" && li >= 6 && da < 0.2 && ve < 2, les + " groß", { mal: g, licht: li, daneben: da, versatz: ve });
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  }
  say(colours.size > 1, "Farben", [...colours].join(" "));
  // a question whose picture, long and narrow, opens larger by itself
  await p.evaluate(() => { const les = "arm-arterien", M = quizMarksFor(les)["a-brach"], P = platesFor(les); window.__root.render(React.createElement(ZoomPane, { focus: !0, key: "frage" }, (s) => React.createElement(QuizPlate, { plate: P[Math.min(M.i, P.length - 1)], mark: M, height: 260, zs: s }))); });
  await rests("[data-glow]");
  const q = await p.evaluate(() => { const i = document.querySelector("#k [data-limg]"); return [+(i.getBoundingClientRect().width / i.offsetWidth).toFixed(1), getComputedStyle(document.querySelector("#k [data-glow]")).animationName]; }), s = await four(() => p.screenshot()), [li, da, me] = await differ(s.weg, s.voll, 1), [, , ve] = await differ(s.weg, s.gleich, 1); fs.writeFileSync("bilder/frage.png", Buffer.from(s.voll, "base64")); fs.writeFileSync("bilder/frage_gleich.png", Buffer.from(s.gleich, "base64")); fs.writeFileSync("bilder/frage_ohne.png", Buffer.from(s.weg, "base64"));
  // (versatz here: at most, only told: a layer of its own can be a little softer than the picture)
  say(q[0] > 1.2 && q[1] === "ana-area-glow" && me >= 30 && da < 0.2, "Frage, größer geöffnet", { mal: q, licht: li, daneben: da, mehr: me, versatz: ve });
  // it comes and goes
  const o = []; for (let i = 0; i < 16; i++) { o.push(await p.evaluate(() => +(+getComputedStyle(document.querySelector("#k [data-glow]")).opacity).toFixed(2))); await p.waitForTimeout(115); }
  say(Math.min(...o) < 0.15 && Math.max(...o) > 0.85, "es pulsiert", o);
  // one of four names is wrong (always the same question: chance is played from a fixed start)
  const Z = await p.evaluate(() => {
    const chance = Math.random; let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const q = (window.__q = makeErrorQuestion(ALL_LESSONS.find((l) => l.id === "schaedel"))); Math.random = chance;
    window.__root.render(React.createElement(ErrorPicture, { key: "falsch", q, height: 270 }));
    return q.chips.map((c) => c.t);
  });
  await rests("[data-num]"); await p.waitForTimeout(600);
  // how high each of the four stands, for a little more than one round: one after the other, as they are numbered
  const T = []; for (let i = 0; i < 52; i++) { T.push(await p.evaluate(() => [...document.querySelectorAll("#k [data-glow]")].map((e) => +(+getComputedStyle(e).opacity).toFixed(2)))); await p.waitForTimeout(100); }
  const turn = T.map((o) => o.findIndex((v) => v > 0.6)).filter((v, i, a) => v >= 0 && v !== a[i - 1]), lit = [], near = [];
  // each one alone lights up where its structure lies (its outline is put there for differ); the numbers stand still
  await p.addStyleTag({ content: ".ana-turn-num{animation:none!important}#k [data-glow]:not(.allein){display:none!important}" }); await light("weg");
  const off = b64(await p.screenshot());
  for (let i = 0; i < 4; i++) {
    await p.evaluate((i) => {
      document.querySelectorAll("#k [data-glow]").forEach((e, k) => e.classList.toggle("allein", k === i)); document.querySelectorAll("#k [data-area]").forEach((e) => e.remove());
      const d = wholeArea(__q.plate.src, __q.chips[i].li).flat().map((z) => "M" + z.map((v) => v.join(" ")).join("L") + "Z").join("");
      document.querySelector("#k [data-limg] img").parentNode.insertAdjacentHTML("beforeend", `<svg data-area="1" viewBox="0 0 1 1" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;visibility:hidden"><path d="${d}"/></svg>`);
    }, i);
    await light("voll"); const on = b64(await p.screenshot()), r = await differ(off, on, 1); lit.push(r[0]); near.push(r[1]); i === 1 && fs.writeFileSync("bilder/falscher_name.png", Buffer.from(on, "base64"));
  }
  // and how much of the photo has the colour of each number
  const ink = await p.evaluate(async (src) => { const C = [...document.querySelectorAll("#k [data-num]")].map((e) => [e, ...e.querySelectorAll("*")].map((x) => getComputedStyle(x).backgroundColor.match(/[\d.]+/g).map(Number)).find((c) => c.length < 4 || c[3] > 0.9)), im = new Image(); im.src = "data:image/png;base64," + src; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height).data; return C.map((K) => { let n = 0; for (let i = 0; i < D.length; i += 4) Math.max(Math.abs(D[i] - K[0]), Math.abs(D[i + 1] - K[1]), Math.abs(D[i + 2] - K[2])) < 24 && n++; return n; }); }, off);
  say(turn.length > 3 && turn.every((v, i) => v === (turn[0] + i) % 4) && T.every((o) => o.length === 4 && o.filter((v) => v > 0.6).length < 2) && lit.every((v) => v === null || v >= 6) && near.every((v) => v < 0.2) && ink.every((v) => v > 400), "ein Name ist falsch", { reihe: turn.join(" "), licht: lit, daneben: near, zahlen: ink, namen: Z.join(", ") });
  er.length && (bad++, console.log("Seitenfehler", er.slice(0, 3)));
  console.log(n, "Ansichten,", bad, "schlecht"); await b.close(); process.exit(bad ? 1 : 0);
})();
