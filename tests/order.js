// the sequences ("Welchen Weg nimmt das Blut?"): after a wrong answer the right order stands there, under a heading that says
// so; after a right one, and while the question is open, there is no heading. node order.js
const { LANGS, open, start, check, end, pool, now, press, answer } = require("./lib.js");
// what stands there: the heading (and whether it is above the steps, on one line), the steps from top to bottom
const seen = () => {
  const box = document.querySelector("[data-order]"),
    h = box.querySelector("[data-right-order]"),
    S = [...box.querySelectorAll("[data-step]")],
    r = h && h.getBoundingClientRect();
  return {
    head: h ? h.textContent : "",
    want: _T("Richtige Reihenfolge:"),
    above: !!h && r.bottom <= S[0].getBoundingClientRect().top && r.height < 30,
    line: S.map((e) => +e.dataset.step),
    was: box.querySelectorAll("[data-was]").length,
    over: document.documentElement.scrollWidth - innerWidth,
  };
};
const right = (s) => s.line.every((k, i) => k === i);
(async () => {
  const b = await start(),
    jobs = LANGS.flatMap((ui) => [[320, 568], [390, 844], [1280, 800]].map(([w, h]) => ({ ui, w, h })));
  await pool(jobs, 4, async ({ ui, w, h }) => {
    const p = await open(b, { ui, w, h, still: 1 }),
      name = `${ui} ${w}`;
    // a round of one question, the longest sequence
    await p.evaluate(() => {
      const L = ALL_LESSONS[0],
        q = orderQuestion(ORDER_SETS.reduce((a, x) => (x.s.length > a.s.length ? x : a)), L, () => null);
      window.buildLessonQuiz = () => [q];
      window.__anaQuiz(L.id);
    });
    await p.waitForSelector("[data-order] [data-step]");
    await p.waitForTimeout(350);
    let q = await p.evaluate(now),
      s = await p.evaluate(seen);
    check(`${name}: open, without the heading`, q.kind === "order" && !s.head && !right(s), [q.kind, s]);
    await answer(p, q, !1);
    s = await p.evaluate(seen);
    check(`${name}: wrong, the heading above the right order`, s.head && s.head === s.want && s.above && right(s) && s.was > 0 && s.over <= 0, s);
    await p.shot(`order-${ui}-${w}`);
    // it is asked again at the end of the round
    await press(p, "Weiter");
    await p.waitForTimeout(250);
    ((q = await p.evaluate(now)), (s = await p.evaluate(seen)));
    check(`${name}: asked again, without the heading`, q.retry && !s.head && !right(s), [q.retry, s]);
    await answer(p, q, !0);
    s = await p.evaluate(seen);
    check(`${name}: right, without the heading`, !s.head && right(s) && !s.was, s);
    const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
    check(`${name}: every text has a translation`, !miss.length, miss.slice(0, 9));
    check(`${name}: no errors`, !p.err.length, p.err.slice(0, 2));
    await p.ctx.close();
  });
  await end(b);
})();
