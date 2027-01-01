// what a question asks for has to be seen. Every structure asked with a "?" on its picture: the "?" is whole in the frame and at its line, the
// end of that line is in the frame, a small structure is shown larger, and its name after the answer is whole in the frame. And the questions
// with one wrong name: four numbers apart from each other, at their lines, one structure lit after the other.
// Drawn as in the app, for a phone; every third one for a small phone, every third one for a tablet (ALL=1: all). node tests/asked.js [every n-th]
const { open, start, check, end, pool } = require("./lib.js");
const EVERY = +(process.argv[2] || 1);
// (in the page) size: [width and height of the frame, its name, which third]
const run = async ({ part, parts, every, size: [W, H, name, third] }) => {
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
    // drawn, and nothing moves any more: in each of these there are so many
    still = async (X, sel, count = 1) => {
      for (let k = 0, same = 0, last = ""; k < 240; k++) {
        await frame();
        if (!X.every((x) => [...x.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth) && x.querySelectorAll(sel).length >= count && !x.querySelector('[data-zoompane="wait"]'))) continue;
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
        const B = L.slice(a, a + 8),
          show = (done) => root.render(B.map((q, j) => h("div", { key: a + j, "data-one": "1", style: { marginBottom: 20 } }, draw(q, done)))),
          all = () => [...document.querySelectorAll("#k [data-one]")];
        show(!1);
        for (let k = 0; k < 60 && all().length !== B.length; k++) await frame();
        await still(all(), sel, count);
        for (let k = 0; late && k < 60 && all().some(late); k++) await frame();
        all().forEach((x, j) => asked(x, B[j]));
        show(!0);
        await frame();
        await still(all(), '[data-zf="1"]');
        all().forEach((x, j) => answered(x, B[j]));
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
        E = ends(x, "[data-quizline]");
      times(x) > 1.05 && n.larger++;
      within(r, F) || bad(q, 'the "?" is cut off', [box(r), box(F)]);
      if (E.length) {
        const g = Math.min(...E.map((e) => gap(r, e[0])));
        g < 3.5 || bad(q, 'the "?" is away from its line', +g.toFixed(1));
        E.some((e) => gap(F, e[1]) < 1) || bad(q, "the end of its line is not in the frame", E[0][1].map(Math.round));
      }
      tiny(x) && bad(q, "the structure is tiny", [x.querySelector("[data-look]").dataset.look, +times(x).toFixed(2)]);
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
