// what a question asks for has to be seen. Every structure asked with a "?" on its picture: the "?" is whole in the frame, in the middle of
// its box and at its line, the end of that line is in the frame and at the structure, or the "?" itself stands there, a small structure is
// shown larger, and its name after the answer is whole in the frame. And the questions with one wrong name: four numbers apart from each
// other, at their lines, which end at the four structures that light up.
// Drawn as in the app, for a phone; every third one for a small phone, every third one for a tablet (ALL=1: all). node tests/asked.js [every n-th]
const { open, start, check, end, pool } = require("./lib.js");
const EVERY = +(process.argv[2] || 1);
// (in the page) size: [width and height of the frame, its name, which third]
const run = async ({ part, parts, every, size: [W, H, name, third] }) => {
  // so near to the edge of its structure a line may end. Not so where the picture has a bracket or a ring around what is meant (RING), and a
  // "?" without a line stands at it, except beside a field in the colour of the structure or above the lines of its parts (FIELD)
  const NEAR = 0.02,
    RING = new Set(
      "Plexus brachialis|Plexus cervicalis|Plexus lumbalis|Plexus sacralis|Auris externa|Auris media|Auris interna|Paries thoracis|Fauces|Papillae foliatae|Papilla vallata|Epiphysis proximalis|Metaphysis|Diaphysis|Epiphysis distalis|Ossa metacarpi|Ossa tarsi|Ossa metatarsalia|Lobus flocculonodularis|Radices C5–Th1|Corpus mandibulae|Ramus mandibulae".split("|"),
    ),
    FIELD = new Set(["Cavitas oris", "Pharynx", "Fossae cranii"]);
  document.body.innerHTML = `<div id="k" style="width:${W}px;margin:16px"></div>`;
  const c = document.createElement("style");
  // (only where things are is asked: the pictures and their light need not be painted)
  c.textContent = FONT_CSS + "#k img { visibility: hidden !important; } #k [data-glow] { display: none !important; }";
  document.head.appendChild(c);
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 16px 'Atkinson Hyperlegible'`))).catch(() => {});
  const h = React.createElement,
    root = ReactDOM.createRoot(document.getElementById("k")),
    R = (e) => e.getBoundingClientRect(),
    out = [],
    n = { asked: 0, larger: 0, wrong: 0 },
    mine = (k) => k % every === 0 && Math.floor(k / every) % parts === part && (third == null || Math.floor(k / every / parts) % 3 === third),
    // (after a frame: what React still has to do comes first)
    frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r))),
    // drawn, and nothing moves any more: in each of these there are so many (a picture may take its time to arrive)
    still = async (X, sel, count = 1) => {
      const t0 = performance.now();
      while (performance.now() - t0 < 30000 && !X.every((x) => [...x.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth))) await frame();
      for (let k = 0, same = 0, last = ""; k < 240; k++) {
        await frame();
        if (!X.every((x) => x.querySelectorAll(sel).length >= count && !x.querySelector('[data-zoompane="wait"]'))) continue;
        const t = X.flatMap((x) => [...x.querySelectorAll(sel + ", [data-limg]")]).map((e) => ((r) => [r.left, r.top, r.width].map((v) => v.toFixed(1)).join())(R(e))).join("|");
        same = t === last ? same + 1 : 0;
        last = t;
        if (same > 3) return;
      }
    },
    within = (r, f, d = 1.5) => r.left >= f.left - d && r.right <= f.right + d && r.top >= f.top - d && r.bottom <= f.bottom + d,
    // from a point to a box
    gap = (r, [x, y]) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)),
    // both ends of the lines in an svg, on the screen
    ends = (x, sel) =>
      [...x.querySelectorAll(sel + " polyline")].map((l) => {
        const m = l.getScreenCTM(),
          at = (k) => ((q) => [q.x, q.y])(l.getPointAtLength(k).matrixTransform(m));
        return [at(0), at(l.getTotalLength())];
      }),
    box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round),
    // the picture itself on the screen (of some only a part is shown)
    pic = (x) => R(x.querySelector("[data-limg] img")),
    // how far a place on the screen lies from what lights up with a label of the picture (the picture's width: 1)
    away = (x, src, li, [a, b], name) => {
      const d = labelsFor(src),
        e = pic(x);
      return RING.has(bareName(name, "la")) || d.labels[li].br || !(wholeArea(src, li) || []).length ? 0 : areaGap(d, li, [(a - e.left) / e.width, (b - e.top) / e.height]);
    },
    times = (x) => ((e) => (e ? R(e).width / e.offsetWidth : 1))(x.querySelector("[data-limg]")),
    // too small to be seen well, though it could be shown larger as a whole (f: the side of a square as large as all that is marked, b: where that lies)
    tiny = (x) => {
      const A = x.querySelector("[data-look]"),
        e = x.querySelector("[data-limg]");
      if (!A || !e) return !1;
      const { f, b } = JSON.parse(A.dataset.look),
        F = x.querySelector("[data-zoompane]"),
        s = times(x);
      return f * s < 11 && s < 3.4 && 1.55 * (b[2] - b[0]) * e.offsetWidth < F.clientWidth - 80 && 1.55 * (b[3] - b[1]) * e.offsetHeight < F.clientHeight - 64;
    },
    // some at once, one below the other: as they are asked, then answered
    // (late: what may still be to come)
    some = async (L, draw, sel, count, asked, answered, late) => {
      for (let a = 0; a < L.length; a += 8) {
        // (at: which ones these are, and whether they are answered. Those before them stay until React has drawn these)
        const B = L.slice(a, a + 8),
          at = (done) => a + (done ? "!" : "?"),
          show = (done) => root.render(B.map((q, j) => h("div", { key: a + j, "data-one": at(done), style: { marginBottom: 20 } }, draw(q, done)))),
          all = (done) => [...document.querySelectorAll(`#k [data-one="${at(done)}"]`)],
          drawn = async (done) => {
            show(done);
            for (let k = 0; k < 600 && all(done).length !== B.length; k++) await frame();
          };
        await drawn(!1);
        await still(all(), sel, count);
        for (let k = 0; late && k < 60 && all().some(late); k++) await frame();
        all().forEach((x, j) => asked(x, B[j]));
        await drawn(!0);
        await still(all(!0), '[data-zf="1"]');
        all(!0).forEach((x, j) => answered(x, B[j]));
      }
    },
    bad = (q, t, x) => out.push([name, q.l.id, q.la, q.plate.src.split("/").pop().slice(0, 30), t, x]),
    named = (x, q) => {
      const t = x.querySelector('[data-zf="1"]');
      t ? within(R(t), R(x.querySelector("[data-zoompane]")), 2.5) || bad(q, "its name after the answer is cut off", [box(R(t)), box(R(x.querySelector("[data-zoompane]")))]) : bad(q, "its name after the answer is missing");
    };
  const Q = [],
    seen = new Set();
  for (const l of ALL_LESSONS) {
    const P = platesFor(l.id) || [],
      M = quizMarksFor(l.id) || {};
    for (const i of l.items) {
      const mark = M[i.id],
        plate = mark && P[Math.min(mark.i || 0, P.length - 1)];
      if (!plate || mark.li == null || !labelsFor(plate.src) || seen.has(plate.src + "|" + mark.li)) continue;
      seen.add(plate.src + "|" + mark.li);
      Q.push({ l, la: i.la, plate, mark });
    }
  }
  await some(
    Q.filter((q, k) => mine(k)),
    (q, done) => h(ZoomPane, { focus: !0 }, (zs) => h(QuizPlate, { plate: q.plate, mark: q.mark, reveal: done ? "ok" : !1, revealText: done ? q.la : void 0, height: H, zs })),
    '[data-zf="1"]',
    1,
    (x, q) => {
      n.asked++;
      const z = x.querySelector('[data-zf="1"]');
      if (!z) return bad(q, "nothing is asked");
      const F = R(x.querySelector("[data-zoompane]")),
        r = R(z),
        T = document.createRange(),
        E = ends(x, "[data-quizline]");
      times(x) > 1.05 && n.larger++;
      within(r, F) || bad(q, 'the "?" is cut off', [box(r), box(F)]);
      T.selectNodeContents(z);
      const off = ((t) => (t.top + t.bottom - r.top - r.bottom) / 2)(R(T));
      Math.abs(off) < 0.35 || bad(q, 'the "?" is not in the middle of its box', +off.toFixed(2));
      if (E.length) {
        const g = Math.min(...E.map((e) => gap(r, e[0])));
        g < 3.5 || bad(q, 'the "?" is away from its line', +g.toFixed(1));
        E.some((e) => gap(F, e[1]) < 1) || bad(q, "the end of its line is not in the frame", E[0][1].map(Math.round));
        const o = Math.min(...E.map((e) => away(x, q.plate.src, q.mark.li, e[1], q.la)));
        o < NEAR || bad(q, "its line does not end at the structure", +o.toFixed(3));
      } else {
        const o = away(x, q.plate.src, q.mark.li, [(r.left + r.right) / 2, (r.top + r.bottom) / 2], q.la);
        o < 0.06 || FIELD.has(q.la) || bad(q, 'the "?" is away from the structure, without a line', +o.toFixed(3));
      }
      if (tiny(x)) {
        const i = x.querySelector("[data-limg] img");
        bad(q, "the structure is tiny", [x.querySelector("[data-look]").dataset.look, +times(x).toFixed(2), x.querySelector("[data-zoompane]").dataset.zoompane, i.complete, i.naturalWidth]);
      }
    },
    named,
    tiny,
  );
  // one name is wrong
  await some(
    ALL_LESSONS.filter((l, k) => mine(k)).flatMap((l) => {
      const q = l.items && makeErrorQuestion(l);
      return q ? [{ l, q, la: q.chips.map((c) => c.t).join(", "), plate: q.plate }] : [];
    }),
    ({ q }, done) => h(ErrorPicture, { q, done, height: H }),
    "[data-num]",
    4,
    (x, q) => {
      n.wrong++;
      const F = R(x.querySelector("[data-zoompane]")),
        N = [...x.querySelectorAll("[data-num]")].map((e) => R(e.firstElementChild)),
        E = ends(x, "[data-numlines]");
      if (N.length !== 4) return bad(q, "not four numbers", N.length);
      N.forEach((r, a) => {
        within(r, F) || bad(q, "number " + (a + 1) + " is cut off", [box(r), box(F)]);
        N.slice(a + 1).some((v) => Math.hypot(r.left - v.left, r.top - v.top) < 0.9 * r.width) && bad(q, "number " + (a + 1) + " lies on another", box(r));
        E.some((e) => gap(r, e[0]) < 3.5) || bad(q, "number " + (a + 1) + " is away from its line", box(r));
      });
      E.every((e) => gap(F, e[1]) < 1.5) || bad(q, "the end of a line is not in the frame", E.map((e) => e[1].map(Math.round)));
      q.q.chips.forEach((c, k) => {
        const e = pic(x),
          t = [e.left + c.a[0] * e.width, e.top + c.a[1] * e.height],
          o = away(x, q.plate.src, c.li, t, labelsFor(q.plate.src).labels[c.li].la);
        E.some((l) => Math.hypot(l[1][0] - t[0], l[1][1] - t[1]) < 2) || bad(q, "the line of number " + (k + 1) + " ends elsewhere", t.map(Math.round));
        o < NEAR || bad(q, "the line of number " + (k + 1) + " does not end at its structure", +o.toFixed(3));
      });
      x.querySelectorAll("[data-glow]").length === 4 || bad(q, "not four structures lit", x.querySelectorAll("[data-glow]").length);
    },
    named,
  );
  root.unmount();
  return { out, n };
};
(async () => {
  const b = await start(),
    SIZES = [
      [370, 270, "phone"],
      [288, 220, "small phone", 1],
      [640, 430, "tablet", 2],
    ].map((s) => (process.env.ALL ? s.slice(0, 3) : s)),
    parts = 4,
    sum = {},
    T = Date.now();
  await pool(SIZES.flatMap((size) => Array.from({ length: parts }, (_, part) => [size, part])), 4, async ([size, part]) => {
    // (with less motion everything is at its place at once)
    const p = await open(b, { ui: "de", w: size[0] + 32, h: 900, still: !0 }),
      r = await p.evaluate(run, { part, parts, every: EVERY, size });
    for (const k in r.n) ((sum[size[2]] = sum[size[2]] || {}), (sum[size[2]][k] = (sum[size[2]][k] || 0) + r.n[k]));
    check(`${size[2]} ${part}: what is asked for is seen`, !r.out.length, [r.out.length, ...r.out.slice(0, 12)]);
    if (process.env.SHOW) r.out.slice(0, +process.env.SHOW).forEach((x) => console.log("  ", JSON.stringify(x)));
    check(`${size[2]} ${part}: no errors`, !p.err.length, p.err.slice(0, 2));
    await p.ctx.close();
  });
  for (const k in sum) console.log(k, JSON.stringify(sum[k]));
  check("small structures are shown larger on a phone", EVERY > 1 || (sum.phone.larger > 300 && sum.phone.larger < 0.6 * sum.phone.asked), sum.phone);
  check("questions with one wrong name", EVERY > 1 || sum.phone.wrong > 200, sum.phone);
  process.env.OK && console.log(Math.round((Date.now() - T) / 1000) + " s");
  await end(b);
})();
