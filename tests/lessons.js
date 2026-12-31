// plays lessons as a person would: every card, then every question, most of them answered right and some wrong, to the
// result page. node lessons.js [how many for each language] [the first one]   WORDS=ui: terms in the language itself
const { LANGS, open, start, check, end, pool, rich, lessonsOf } = require("./lib.js");
const HOW = +(process.argv[2] || 5),
  FROM = +(process.argv[3] || 0),
  TERM = process.env.WORDS || "la";
// the question on show, out of React's own tree
const now = () => {
  const el = document.getElementById("ana-screen"),
    key = Object.keys(el).find((k) => k.startsWith("__reactFiber"));
  let f = el[key];
  while (f.return) f = f.return;
  f = f.stateNode.current;
  let hit = null;
  const walk = (x) => {
    for (; x && !hit; x = x.sibling) {
      if (x.type && x.type.name === "QuizScreen") return void (hit = x);
      walk(x.child);
    }
  };
  walk(f);
  if (!hit) return null;
  const H = [];
  for (let h = hit.memoizedState; h; h = h.next) H.push(h.memoizedState);
  const qs = H.find((x) => Array.isArray(x) && x.length && x[0] && x[0].prompt),
    q = qs[H[0]];
  return { m: H[0], n: qs.length, kind: q.kind || "choice", retry: !!q.retry, la: q.item && q.item.la, de: q.item && q.item.de, id: q.item && q.item.id, prompt: q.prompt, pairs: q.pairs && q.pairs.length, steps: q.steps && q.steps.length, cards: q.cards && q.cards.length, a: q.mark && (q.mark.a || [q.mark.b[0] + q.mark.b[2] / 2, q.mark.b[1] + q.mark.b[3] / 2]), explain: q.explain };
};
const tap = (p, sel, k = 0) =>
  p.evaluate(
    ([sel, k]) => {
      const e = document.querySelectorAll(sel)[k];
      return e ? (e.scrollIntoView({ block: "center" }), e.click(), !0) : !1;
    },
    [sel, k],
  );
const press = (p, ...T) =>
  p.evaluate((T) => {
    const b = [...document.querySelectorAll("button")].reverse().find((b) => T.some((t) => b.textContent.trim() === _T(t)) && !b.disabled);
    return b ? (b.click(), !0) : !1;
  }, T);
async function answer(p, q, ok) {
  const wait = (ms) => p.waitForTimeout(ms);
  if (q.kind === "type") {
    await p.fill("[data-type-input]", ok ? (Math.random() < 0.5 ? q.la : q.de) : "xyzxyz");
    await press(p, "Antwort prüfen");
  } else if (q.kind === "multi") {
    const n = await p.evaluate(() => document.querySelectorAll('[data-mok="1"]').length);
    for (let k = 0; k < (ok ? n : 1); k++) await tap(p, '[data-mok="1"]', k);
    if (!ok) await tap(p, "[data-multi]:not([data-mok])");
    await wait(60);
    await press(p, "Antwort prüfen");
  } else if (q.kind === "pairs") {
    if (!ok) for (let k = 0; k < 2; k++) (await tap(p, `[data-pair="l${k}"]`), await wait(40), await tap(p, `[data-pair="r${(k + 1) % q.pairs}"]`), await wait(60));
    for (let k = 0; k < q.pairs; k++) (await tap(p, `[data-pair="l${k}"]`), await wait(40), await tap(p, `[data-pair="r${k}"]`), await wait(60));
  } else if (q.kind === "swipe") {
    for (let k = 0; k < q.cards; k++) {
      await tap(p, ok ? '[data-swipe][data-ok="1"]' : "button[data-swipe]:not([data-ok])");
      await wait(720);
    }
  } else if (q.kind === "order") {
    // (one tap picks a row up, the next puts it there; a wrong answer: the last one on top)
    const want = ok ? [...Array(q.steps).keys()] : [q.steps - 1, ...Array(q.steps - 1).keys()],
      at = (k) =>
        p.evaluate((k) => {
          const e = [...document.querySelectorAll("[data-step]")].find((x) => x.dataset.step === String(k));
          e.scrollIntoView({ block: "center" });
          const r = e.getBoundingClientRect();
          return [[...document.querySelectorAll("[data-step]")].indexOf(e), r.left + 40, r.top + r.height / 2];
        }, k),
      nth = (i) => p.evaluate((i) => +document.querySelectorAll("[data-step]")[i].dataset.step, i);
    for (let i = 0; i < want.length; i++) {
      let [j, x, y] = await at(want[i]);
      if (j === i) continue;
      await p.mouse.click(x, y);
      await wait(50);
      [j, x, y] = await at(await nth(i));
      await p.mouse.click(x, y);
      await wait(50);
    }
    await press(p, "Antwort prüfen");
  } else if (q.kind === "point") {
    const r = await p.evaluate(() => {
      const im = [...document.querySelectorAll("#ana-screen img")].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
      im.closest('[style*="overflow"]').scrollIntoView({ block: "center" });
      const a = im.getBoundingClientRect(),
        // what of the picture is on show
        f = [a.left, a.top, a.right, a.bottom];
      for (let e = im.parentElement; e && e !== document.body; e = e.parentElement)
        if (getComputedStyle(e).overflow !== "visible") {
          const b = e.getBoundingClientRect();
          f[0] = Math.max(f[0], b.left);
          f[1] = Math.max(f[1], b.top);
          f[2] = Math.min(f[2], b.right);
          f[3] = Math.min(f[3], b.bottom);
        }
      return { l: a.left, t: a.top, w: a.width, h: a.height, f };
    });
    // (a wrong one: the corner of what is on show that is furthest away)
    const T = [r.l + q.a[0] * r.w, r.t + q.a[1] * r.h],
      far = [r.f[0] + 12, r.f[2] - 12].flatMap((x) => [r.f[1] + 12, r.f[3] - 12].map((y) => [x, y])).sort((a, b) => Math.hypot(b[0] - T[0], b[1] - T[1]) - Math.hypot(a[0] - T[0], a[1] - T[1]))[0],
      pt = ok ? T : far;
    await p.mouse.click(...pt);
    // (a double tap would zoom: one tap counts a moment later)
    await wait(420);
  } else if (q.kind === "error") {
    // (the picture takes the tap: the name nearest to it counts)
    const c = await p.evaluate((sel) => {
      const e = document.querySelector(sel);
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, ok ? '[data-chip-bad="1"]' : "[data-chip]:not([data-chip-bad])");
    await p.mouse.click(...c);
    await wait(420);
  } else {
    await p.evaluate((ok) => {
      const o = document.querySelector('[data-ok="1"]'),
        e = ok ? o : o && [...o.parentElement.children].find((x) => x !== o && !x.disabled);
      e && (e.scrollIntoView({ block: "center" }), e.click());
    }, ok);
  }
  await wait(140);
}
// the answer's panel: right or wrong, wide enough, not higher than two thirds of the window
const panel = () => {
  const e = document.querySelector(".ana-slide-up");
  if (!e) return null;
  const r = e.getBoundingClientRect(),
    t = e.innerText;
  return { ok: t.includes(_T("Richtig!")), no: t.includes(_T("Nicht ganz.")), h: r.height / innerHeight, over: document.documentElement.scrollWidth - innerWidth, odd: /\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|\bNaN\b|\[object/.test(document.body.innerText), t: t.slice(0, 200) };
};
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  const jobs = LANGS.flatMap((ui, u) => Array.from({ length: HOW }, (_, k) => [ui, (FROM + u * 7 + Math.floor((L.length / HOW) * k)) % L.length])),
    kinds = {};
  await pool(jobs, 4, async ([ui, i]) => {
    const l = L[i],
      name = `${ui} ${l.id}`,
      p = await open(b, { ui, term: TERM === "ui" ? ui : TERM, name: TERM === "ui" ? (ui === "en" ? "de" : "en") : ui, w: i % 2 ? 360 : 390, h: i % 2 ? 640 : 844, dark: i % 3 === 0, state: rich(L, { autoSay: !1 }), still: 1 });
    try {
      await p.go({ name: "learn", lessonId: l.id }, 300);
      for (let k = 0; k < l.items.length + 4; k++) {
        const odd = await p.evaluate(() => (/\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|\bNaN\b|\[object/.exec(document.body.innerText) || [""])[0]);
        if (odd) check(`${name} card ${k}: no forms or placeholders`, !1, odd);
        if (await press(p, "Quiz starten")) break;
        if (!(await press(p, "Weiter", "Alle zeigen", "Überspringen"))) break;
        await p.waitForTimeout(60);
      }
      await p.waitForTimeout(250);
      let n = 0,
        last = "";
      for (; n < 60; n++) {
        const q = await p.evaluate(now);
        if (!q) break;
        const ok = q.retry || n % 6 !== 4;
        kinds[q.kind] = (kinds[q.kind] || 0) + 1;
        await answer(p, q, ok);
        const r = await p.evaluate(panel),
          id = `${name} question ${q.m + 1} ${q.kind} ${q.id || ""}`;
        if (!check(`${id}: answered`, !!r, q.prompt)) {
          await p.shot("lesson-" + ui + "-" + l.id + "-" + q.m);
          break;
        }
        check(`${id}: ${ok ? "right" : "wrong"} is taken as such`, ok ? r.ok : r.no, [q.prompt, r.t]);
        check(`${id}: the panel fits`, r.h < 0.72 && r.over <= 0, [r.h, r.over]);
        check(`${id}: no forms or placeholders`, !r.odd, r.t);
        await press(p, "Weiter");
        await p.waitForTimeout(90);
        last = q.kind;
      }
      await p.waitForTimeout(400);
      const end = await p.evaluate(() => document.body.innerText.slice(0, 160));
      check(`${name}: to the result page (${n} questions)`, n > 3 && (await p.evaluate(() => !document.querySelector(".ana-slide-up") && /XP/.test(document.body.innerText))), [last, end]);
      const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
      check(`${name}: every text has a translation`, !miss.length, miss.slice(0, 9));
      check(`${name}: no errors`, !p.err.length, p.err.slice(0, 2));
      check(`${name}: no file is missing`, !p.miss.length, p.miss.slice(0, 5));
    } catch (e) {
      check(`${name}: played through`, !1, String(e).slice(0, 300));
    }
    await p.ctx.close();
  });
  console.log("kinds", JSON.stringify(kinds));
  await end(b);
})();
