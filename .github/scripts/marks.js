// The marks on the pictures in Safari's engine (Playwright's WebKit; ENGINE=chromium: in Chrome's): some cards of the lessons,
// each up close and as the whole picture, one after the other in the same place, so that every line is measured anew after a
// change of size. Fails when no marked structure is in view, or the blue line around it (rand: how much of it, in percent) or
// in the start view its blue name (schrift: its points; up close it can lie outside) is not to be seen, and when the line is
// thick (dick: how many px wide the blue is, in the middle of all places). Only told: how much of the structure is blue
// (darauf; a vein is, by itself).
// Then the structure at the strongest moment of its pulse: its whole area has to change (licht: how much a point's colour does,
// in the middle), nothing beside it (daneben), and with its colours left as they are the copy lies exactly on the picture
// (versatz). At the end the pulse itself, as it runs. Photos in the folder "bilder" (…_licht: at its strongest).
const pw = require("playwright"), fs = require("fs");
const CARDS = [["schaedel", "frontale"], ["atl-706-2", "fossa-hypophysialis"], ["atl-2101-2", "gaster-intestinum"], ["arm-arterien", "a-brach"], ["atl-1122-4", "mm-adductores"], ["wirbelsaeule", "hws"], ["mimik-kau", "zygom"], ["atl-815-1", "ossa-carpi"], ["speicheldruesen", "sp-parotis"], ["hohlvenen-pfortader", "vcs"], ["atl-704-4", "septum-nasi"], ["basalganglien", "bg-striat"]];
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
    const s = document.createElement("style"); s.textContent = ".ana-part-glow,.ana-ping,.ana-zoomin{animation:none!important}"; document.head.appendChild(s);
    const l = document.createElement("style"); l.id = "licht"; document.head.appendChild(l);
    window.__root = ReactDOM.createRoot(document.getElementById("k"));
  });
  fs.mkdirSync("bilder", { recursive: true });
  let bad = 0, n = 0;
  // the light of a marked structure: 0 not to be seen, 1 at its strongest, "gleich": there, with its colours as they are
  const light = (k) => p.evaluate((k) => {
    document.getElementById("licht").textContent = `[data-glow]{animation:none!important;opacity:${k ? 1 : 0}!important}` + (k === "gleich" ? "[data-glow]>div{filter:none!important}[data-glow]>div>div:not([data-dim]){display:none!important}" : "");
  }, k).then(() => p.waitForTimeout(250));
  // two photos of a card: how much a point differs in the areas (away from their edges) and beside them, in the middle
  const differ = (a, b) => p.evaluate(async ([a, b]) => {
    const load = async (s) => { const im = new Image(); im.src = "data:image/png;base64," + s; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); return [x.getImageData(0, 0, c.width, c.height).data, c.width, c.height]; };
    const [A, w, h] = await load(a), [B] = await load(b), box = document.querySelector("#k [data-limg]").getBoundingClientRect(), S = document.querySelector("#k [data-area]"), R = S.getBoundingClientRect(), k = w / box.width, m = document.createElement("canvas"); m.width = w; m.height = h;
    const x = m.getContext("2d", { willReadFrequently: true }); x.setTransform(R.width * k, 0, 0, R.height * k, (R.left - box.left) * k, (R.top - box.top) * k);
    [...S.querySelectorAll("clipPath path")].forEach((q) => x.fill(new Path2D(q.getAttribute("d").replace(/^M[^Z]*Z/, "")), "evenodd"));
    const I = x.getImageData(0, 0, w, h).data, on = (u, v) => u >= 0 && v >= 0 && u < w && v < h && I[4 * (v * w + u) + 3] > 127; let si = 0, ni = 0, so = 0, no = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const i = 4 * (v * w + u), d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])), c = +on(u, v) + +on(u - 3, v) + +on(u + 3, v) + +on(u, v - 3) + +on(u, v + 3); c === 5 ? ((si += d), ni++) : c === 0 && ((so += d), no++); }
    return [ni > 40 ? +(si / ni).toFixed(1) : null, +(so / Math.max(1, no)).toFixed(2)];
  }, [a, b]);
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
      await light(0);
      await p.waitForTimeout(450);
      const el = await p.$("#k [data-limg]"), png = await el.screenshot(), name = `${les}_${it}_${view}`.replace(/[^\w-]/g, "_"); fs.writeFileSync(`bilder/${name}.png`, png);
      // the photo, pixel by pixel: how much of the line around the structure is blue; how much of the structure is
      const r = await p.evaluate(async (src) => {
        const im = new Image(); im.src = src; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const D = x.getImageData(0, 0, c.width, c.height).data, blue = (u, v) => { u = Math.round(u); v = Math.round(v); if (u < 0 || v < 0 || u >= c.width || v >= c.height) return null; const i = 4 * (v * c.width + u); return D[i] < 110 && D[i + 1] > 60 && D[i + 1] < 175 && D[i + 2] > 170; },
          // a point of the line, which is hardly wider than a point: also one that is half blue, half light edge
          line = (u, v) => { u = Math.round(u); v = Math.round(v); if (u < 0 || v < 0 || u >= c.width || v >= c.height) return !1; const i = 4 * (v * c.width + u); return D[i] < 165 && D[i + 2] > 150 && D[i + 2] - D[i] > 65 && D[i + 2] > D[i + 1] + 25; };
        const box = document.querySelector("#k [data-limg]").getBoundingClientRect(), S = document.querySelector("#k [data-area]"), R = S.getBoundingClientRect(), k = c.width / box.width, P = [...S.querySelectorAll("clipPath path")].map((q) => q.getAttribute("d").replace(/^M[^Z]*Z/, ""));
        let on = 0, all = 0, over = 0, inn = 0;
        const thick = [];
        for (const d of P) {
          const q = document.createElementNS("http://www.w3.org/2000/svg", "path"); q.setAttribute("d", d); const g = document.createElementNS("http://www.w3.org/2000/svg", "svg"); g.setAttribute("viewBox", "0 0 1 1"); g.style.cssText = "position:absolute;width:10px;height:10px;visibility:hidden"; g.appendChild(q); document.body.appendChild(g);
          const L = q.getTotalLength(), N = 160, a = document.createElement("canvas").getContext("2d"), pa = new Path2D(d);
          for (let j = 0; j < N; j++) {
            const s = q.getPointAtLength((L * j) / N), t = q.getPointAtLength((L * (j + 0.5)) / N), X = (z) => ((R.left - box.left + z.x * R.width) * k), Y = (z) => ((R.top - box.top + z.y * R.height) * k), dx = X(t) - X(s), dy = Y(t) - Y(s), l = Math.hypot(dx, dy); if (l < 0.01) continue;
            // outside the structure: 1.5 px beside its edge
            for (const o of [1, -1]) {
              const u = X(s) - (dy / l) * o * 1.5 * k, v = Y(s) + (dx / l) * o * 1.5 * k, w = [((u / k + box.left - R.left) / R.width), ((v / k + box.top - R.top) / R.height)], e = blue(u, v); if (e == null) continue;
              if (P.some((d2) => a.isPointInPath(new Path2D(d2), w[0], w[1], "evenodd"))) { inn++; e && over++; } else { all++; let h = 0; for (let m = 0.25; m < 4; m += 0.25) line(X(s) - (dy / l) * o * m * k, Y(s) + (dx / l) * o * m * k) && h++; h && (on++, thick.push(h / 4)); }
            }
          }
          g.remove();
        }
        thick.sort((q, r) => q - r);
        let text = 0; for (let i = 0; i < D.length; i += 4) D[i] < 60 && D[i + 1] > 60 && D[i + 1] < 120 && D[i + 2] > 170 && text++;
        return { rand: all ? Math.round((100 * on) / all) : 0, dick: thick[thick.length >> 1] || 0, punkte: all, darauf: inn ? Math.round((100 * over) / inn) : 0, schrift: text, name: [...document.querySelectorAll("#k [data-lit]")].map((q) => q.textContent).join(", ").slice(0, 40), linie: document.querySelectorAll("#k [data-litline] polyline").length };
      }, "data:image/png;base64," + png.toString("base64"));
      n++;
      await light(1);
      const lit = await el.screenshot(); fs.writeFileSync(`bilder/${name}_licht.png`, lit);
      await light("gleich");
      const same = await el.screenshot(), b64 = (x) => x.toString("base64");
      [r.licht, r.daneben] = await differ(b64(png), b64(lit)); [r.versatz] = await differ(b64(png), b64(same));
      const ok = r.rand >= 80 && r.dick <= 1.6 && r.punkte > 20 && (view === "2" || (r.name !== "" && r.schrift > 300)) && (r.licht === null || (r.licht >= 11 && r.versatz < 2)) && r.daneben < 0.2;
      ok || bad++;
      console.log(ok ? "ok  " : "FAIL", name.padEnd(46), JSON.stringify(r));
    }
  }
  // the pulse as it runs: the light comes and goes, in time with the line
  const run = await p.evaluate(async () => {
    document.getElementById("licht").textContent = ".ana-part-glow{animation:ana-pulse-part 1.6s ease-in-out infinite!important}";
    const g = document.querySelector("#k [data-glow]"), r = document.querySelector("#k [data-area]"), o = [], f = (e) => +getComputedStyle(e).opacity;
    g.style.display = "none"; g.getBoundingClientRect(); g.style.display = "";
    for (let i = 0; i < 34; i++) { await new Promise((q) => setTimeout(q, 50)); o.push([f(g), f(r)]); }
    return { von: Math.min(...o.map((x) => x[0])), bis: Math.max(...o.map((x) => x[0])), linie: [Math.min(...o.map((x) => x[1])), Math.max(...o.map((x) => x[1]))] };
  });
  const goes = run.von < 0.2 && run.bis > 0.8 && run.linie[0] < 0.65 && run.linie[1] > 0.9;
  goes || bad++;
  console.log(goes ? "ok  " : "FAIL", "der Puls", JSON.stringify(run));
  er.length && (bad++, console.log("Seitenfehler", er.slice(0, 3)));
  console.log(n, "Ansichten,", bad, "schlecht"); await b.close(); process.exit(bad ? 1 : 0);
})();
