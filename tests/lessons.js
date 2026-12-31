// plays lessons as a person would: every card, then every question, most of them answered right and some wrong, to the
// result page. node lessons.js [how many for each language] [the first one]   WORDS=ui: terms in the language itself
const { LANGS, open, start, check, end, pool, rich, lessonsOf, now, press, answer } = require("./lib.js");
const HOW = +(process.argv[2] || 5),
  FROM = +(process.argv[3] || 0),
  TERM = process.env.WORDS || "la";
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
