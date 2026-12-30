// The marks on the pictures in Safari's engine (Playwright's WebKit; ENGINE=chromium: in Chrome's): some cards of the lessons,
// each up close and as the whole picture, one after the other in the same place, so that every line is measured anew after a
// change of size. Fails when no marked structure is in view, or the line around it in its colour (rand: how much of it, in
// percent) or in the start view its name in that colour (schrift: its points; up close it can lie outside) is not to be seen, and
// when the line is thick (dick: how many px wide its colour is, in the middle of all places). Only told: how much of the
// structure has the line's colour (darauf). The cards must not all have the same colour.
// Then how the structure is lit: its whole area is a little stronger than without (licht: how much a point's colour differs, in
// the middle), nothing beside it (daneben), and with its colours left as they are the copy lies exactly on the picture (versatz);
// that also in the picture made larger over the whole screen, where a copy drawn too small would be blurred. At last nothing of
// it moves. Photos in the folder "bilder" (…_ohne: without the light).
const pw = require("playwright"), fs = require("fs");
const CARDS = [["schaedel", "frontale"], ["atl-706-2", "fossa-hypophysialis"], ["atl-2101-2", "gaster-intestinum"], ["arm-arterien", "a-brach"], ["atl-1122-4", "mm-adductores"], ["wirbelsaeule", "hws"], ["mimik-kau", "zygom"], ["atl-815-1", "ossa-carpi"], ["speicheldruesen", "sp-parotis"], ["hohlvenen-pfortader", "vcs"], ["atl-704-4", "septum-nasi"], ["basalganglien", "bg-striat"], ["atl-2610-3", "medulla"]];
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
  const colours = new Set(), b64 = (x) => x.toString("base64");
  // the light of a marked structure: 1 as it is in the app, 0 without, "gleich": all of it there, with its colours as they are
  // (still through a filter, which Safari gives a layer of its own)
  const light = (k) => p.evaluate((k) => {
    document.getElementById("licht").textContent = k === 1 ? "" : `[data-glow]{opacity:${k ? 1 : 0}!important}[data-glow]>div{filter:brightness(1)!important}[data-glow]>div>div:not([data-dim]){display:none!important}`;
  }, k).then(() => p.waitForTimeout(250));
  // two photos of a card: how much a point differs in the areas (away from their edges) and beside them, in the middle (all: the
  // photos show the whole window, not the picture's box)
  const differ = (a, b, all) => p.evaluate(async ([a, b, all]) => {
    const load = async (s) => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); return [x.getImageData(0, 0, c.width, c.height).data, c.width, c.height]; };
    const [A, w, h] = await load(a), [B] = await load(b), last = (s) => [...document.querySelectorAll(s)].pop(), box = all ? { left: 0, top: 0, width: innerWidth } : last("[data-limg]").getBoundingClientRect(), S = last("[data-area]"), R = S.getBoundingClientRect(), k = w / box.width, m = document.createElement("canvas"); m.width = w; m.height = h;
    const x = m.getContext("2d", { willReadFrequently: true }); x.setTransform(R.width * k, 0, 0, R.height * k, (R.left - box.left) * k, (R.top - box.top) * k);
    [...S.querySelectorAll("clipPath path")].forEach((q) => x.fill(new Path2D(q.getAttribute("d").replace(/^M[^Z]*Z/, "")), "evenodd"));
    const I = x.getImageData(0, 0, w, h).data, on = (u, v) => u >= 0 && v >= 0 && u < w && v < h && I[4 * (v * w + u) + 3] > 127; let si = 0, ni = 0, so = 0, no = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const i = 4 * (v * w + u), d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])), c = +on(u, v) + +on(u - 3, v) + +on(u + 3, v) + +on(u, v - 3) + +on(u, v + 3); c === 5 ? ((si += d), ni++) : c === 0 && ((so += d), no++); }
    return [ni > 40 ? +(si / ni).toFixed(1) : null, +(so / Math.max(1, no)).toFixed(2)];
  }, [a, b, all]);
  for (const [les, it0] of CARDS) {
    const it = await p.evaluate(([les, i]) => {
      const L = ALL_LESSONS.find((x) => x.id === les);
      if (!L || !L.items.some((x) => x.id === i)) return null;
      window.__root.render(React.createElement(AtlasView, { key: les, plates: platesFor(les), lesson: L, itemId: i, color: L.color || "#2563eb", height: 300 }));
      return i;
    }, [les, it0]);
    if (!it) { console.log("fehlt", les, it0); bad++; continue; }
    for (const view of ["1", "2"]) {
      if (view === "2") { const z = await p.$('#k button[aria-pressed]'); if (!z) break; await z.click(); }
      await p.waitForFunction(() => { const i = [...document.querySelectorAll("#k img")]; return i.length && i.every((x) => x.complete && x.naturalWidth) && document.querySelector("#k [data-area]"); }, null, { timeout: 30000 }).catch(() => {});
      await light(1);
      await p.waitForTimeout(450);
      const el = await p.$("#k [data-limg]"), png = await el.screenshot(), name = `${les}_${it}_${view}`.replace(/[^\w-]/g, "_"); fs.writeFileSync(`bilder/${name}.png`, png);
      // the photo, pixel by pixel: how much of the line around the structure has its colour; how much of the structure has
      const r = await p.evaluate(async (src) => {
        const im = new Image(); im.src = src; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const box = document.querySelector("#k [data-limg]").getBoundingClientRect(), S = document.querySelector("#k [data-area]"), col = [...S.querySelectorAll("path[stroke]")].map((q) => q.getAttribute("stroke")).find((q) => q !== "#fff"), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), L = rgb(col), K = rgb(markInk(col));
        const D = x.getImageData(0, 0, c.width, c.height).data, at = (u, v) => { u = Math.round(u); v = Math.round(v); if (u < 0 || v < 0 || u >= c.width || v >= c.height) return null; const i = 4 * (v * c.width + u); return [D[i], D[i + 1], D[i + 2]]; }, far = (q, k) => Math.max(...q.map((v, i) => Math.abs(v - k[i]))),
          full = (u, v) => { const q = at(u, v); return q && far(q, L) < 60; },
          // a point of the line, which is hardly wider than a point: also one that is half its colour, half light edge
          line = (u, v) => { const q = at(u, v); if (!q) return !1; const g = L.map((v) => 255 - v), t = q.reduce((s, v, i) => s + (255 - v) * g[i], 0) / g.reduce((s, v) => s + v * v, 0); return t > 0.45 && t < 1.25 && far(q, g.map((v) => 255 - v * t)) < 45; };
        const R = S.getBoundingClientRect(), k = c.width / box.width, P = [...S.querySelectorAll("clipPath path")].map((q) => q.getAttribute("d").replace(/^M[^Z]*Z/, ""));
        let on = 0, all = 0, over = 0, inn = 0;
        const thick = [];
        for (const d of P) {
          const q = document.createElementNS("http://www.w3.org/2000/svg", "path"); q.setAttribute("d", d); const g = document.createElementNS("http://www.w3.org/2000/svg", "svg"); g.setAttribute("viewBox", "0 0 1 1"); g.style.cssText = "position:absolute;width:10px;height:10px;visibility:hidden"; g.appendChild(q); document.body.appendChild(g);
          const L = q.getTotalLength(), N = 160, a = document.createElement("canvas").getContext("2d");
          for (let j = 0; j < N; j++) {
            const s = q.getPointAtLength((L * j) / N), t = q.getPointAtLength((L * (j + 0.5)) / N), X = (z) => ((R.left - box.left + z.x * R.width) * k), Y = (z) => ((R.top - box.top + z.y * R.height) * k), dx = X(t) - X(s), dy = Y(t) - Y(s), l = Math.hypot(dx, dy); if (l < 0.01) continue;
            // outside the structure: 1.5 px beside its edge
            for (const o of [1, -1]) {
              const u = X(s) - (dy / l) * o * 1.5 * k, v = Y(s) + (dx / l) * o * 1.5 * k, w = [((u / k + box.left - R.left) / R.width), ((v / k + box.top - R.top) / R.height)], e = full(u, v); if (e == null) continue;
              if (P.some((d2) => a.isPointInPath(new Path2D(d2), w[0], w[1], "evenodd"))) { inn++; e && over++; } else { all++; let h = 0; for (let m = 0.25; m < 4; m += 0.25) line(X(s) - (dy / l) * o * m * k, Y(s) + (dx / l) * o * m * k) && h++; h && (on++, thick.push(h / 4)); }
            }
          }
          g.remove();
        }
        thick.sort((q, r) => q - r);
        let text = 0; for (let i = 0; i < D.length; i += 4) far([D[i], D[i + 1], D[i + 2]], K) < 50 && text++;
        return { farbe: col, rand: all ? Math.round((100 * on) / all) : 0, dick: thick[thick.length >> 1] || 0, punkte: all, darauf: inn ? Math.round((100 * over) / inn) : 0, schrift: text, name: [...document.querySelectorAll("#k [data-lit]")].map((q) => q.textContent).join(", ").slice(0, 40), linie: document.querySelectorAll("#k [data-litline] polyline").length };
      }, "data:image/png;base64," + png.toString("base64"));
      n++;
      colours.add(r.farbe);
      await light(0);
      const off = await el.screenshot(); fs.writeFileSync(`bilder/${name}_ohne.png`, off);
      await light("gleich");
      const same = await el.screenshot();
      [r.licht, r.daneben] = await differ(b64(off), b64(png)); [r.versatz] = await differ(b64(off), b64(same));
      const ok = r.rand >= 80 && r.dick <= 1.9 && r.punkte > 20 && (view === "2" || (r.name !== "" && r.schrift > 100)) && (r.licht === null || (r.licht >= 6 && r.versatz < 2)) && r.daneben < 0.2;
      ok || bad++;
      console.log(ok ? "ok  " : "FAIL", name.padEnd(46), JSON.stringify(r));
    }
    if (!LARGE.includes(les)) continue;
    // over the whole screen, made about four times as large around the structure
    await light(1);
    await p.click("#k [data-limg]"); await p.waitForFunction(() => document.querySelectorAll("[data-limg]").length === 2, null, { timeout: 9000 }); await p.waitForTimeout(500);
    const mid = () => p.evaluate(() => { const S = [...document.querySelectorAll("[data-area]")].pop(), R = S.getBoundingClientRect(), v = S.querySelector("clipPath path").getAttribute("d").replace(/^M[^Z]*Z/, "").match(/[\d.]+ [\d.]+/g).map((t) => t.split(" ").map(Number)); return [R.left + (R.width * v.reduce((s, q) => s + q[0], 0)) / v.length, R.top + (R.height * v.reduce((s, q) => s + q[1], 0)) / v.length]; });
    for (let i = 0; i < 10; i++) { const [x, y] = await mid(); await p.mouse.move(Math.max(20, Math.min(373, x)), Math.max(90, Math.min(760, y))); await p.mouse.wheel(0, -100); await p.waitForTimeout(60); }
    await p.waitForTimeout(600);
    const g = await p.evaluate(() => { const q = [...document.querySelectorAll("[data-limg]")].pop(); return +(q.getBoundingClientRect().width / q.offsetWidth).toFixed(1); }), full = async () => b64(await p.screenshot()), [s1, s0, s2] = [await full(), await light(0).then(full), await light("gleich").then(full)];
    fs.writeFileSync(`bilder/${les}_gross.png`, Buffer.from(s1, "base64"));
    const [li, da] = await differ(s0, s1, 1), [ve] = await differ(s0, s2, 1), ok = g > 3 && li >= 6 && da < 0.2 && ve < 2;
    ok || bad++; console.log(ok ? "ok  " : "FAIL", (les + " groß").padEnd(46), JSON.stringify({ mal: g, licht: li, daneben: da, versatz: ve }));
    await light(1); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  }
  console.log(colours.size > 1 ? "ok  " : "FAIL", "Farben", [...colours].join(" ")); colours.size > 1 || bad++;
  // nothing of a mark moves: no animation on it, and two photos some time apart are the same
  const el = await p.$("#k [data-limg]"), one = b64(await el.screenshot()), run = await p.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest("#k [data-limg]")).length); await p.waitForTimeout(700);
  const [d1, d2] = await differ(one, b64(await el.screenshot())), rests = run === 0 && !d1 && !d2;
  rests || bad++;
  console.log(rests ? "ok  " : "FAIL", "nichts bewegt sich", JSON.stringify([run, d1, d2]));
  er.length && (bad++, console.log("Seitenfehler", er.slice(0, 3)));
  console.log(n, "Ansichten,", bad, "schlecht"); await b.close(); process.exit(bad ? 1 : 0);
})();
