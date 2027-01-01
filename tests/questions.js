// makes the questions of all lessons, topics, pictures and cases in every language and looks at them without showing them: each
// needs one right answer among different ones, must not give it away, and must not have a form or a placeholder left over.
// node questions.js [rounds]   WORDS=ui: the terms to learn are not Latin but words of the language itself
const { LANGS, open, start, check, end, pool } = require("./lib.js");
const N = +(process.argv[2] || 1),
  TERM = process.env.WORDS || "la";
const run = async ([lo, hi, N]) => {
  const out = {},
    n = {},
    add = (k, x) => ((out[k] = out[k] || []).length < 400 && out[k].push(x), 0),
    low = (x) => String(x == null ? "" : x).trim().toLowerCase(),
    odd = (x) => typeof x === "string" && /\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|\bNaN\b|\[object|\bnull\b/.test(x),
    // the answer as whole words in the question
    has = (s, a) => {
      const w = low(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return w.length > 3 && new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, "u").test(low(s));
    },
    dup = (A) => A.map(low).filter((x, i, a) => a.indexOf(x) !== i),
    look = (q, at) => {
      if (!q) return add("a question is missing", at);
      const k = q.kind || (q.byFact ? "fact" : q.mark || q.showFig ? "picture" : "name"),
        id = `${at} ${k} ${(q.item && q.item.id) || ""}`;
      n[k] = (n[k] || 0) + 1;
      for (const f of ["prompt", "sub", "explain"]) odd(q[f]) && add("form or placeholder left", [id, f, q[f]]);
      q.prompt || /^picture/.test(at) || add("no question text", id);
      const O = q.options || [],
        T = O.map((o) => o.label);
      if (O.length) {
        const right = O.filter((o) => o.correct);
        right.length === 1 || add("not one right answer", [id, right.length]);
        O.length >= 2 || add("fewer than two answers", [id, T]);
        dup(T).length && add("the same answer twice", [id, T]);
        T.some((x) => !low(x) || odd(x)) && add("empty or odd answer", [id, T]);
        // (which of … does not belong: names stand in the question on purpose)
        if (right[0] && k !== "intruder" && (q.byFact || k === "gap") && has(q.prompt, right[0].label)) add("the question names the answer", [id, right[0].label, q.prompt]);
      } else if (!["pairs", "type", "swipe", "multi", "order", "point", "error", "hear"].includes(k)) add("no answers", id);
      if (k === "pairs") {
        q.pairs.length >= 3 || add("fewer than three pairs", id);
        (dup(q.pairs.map((x) => x.l)).length || dup(q.pairs.map((x) => x.r)).length) && add("the same twice in pairs", [id, q.pairs.map((x) => [x.l, x.r])]);
        q.pairs.some((x) => !low(x.l) || !low(x.r) || odd(x.l) || odd(x.r) || low(x.l) === low(x.r)) && add("odd pair", [id, q.pairs.map((x) => [x.l, x.r])]);
      }
      if (k === "swipe")
        q.cards.forEach((c) => {
          (!low(c.head) || !low(c.body) || odd(c.head) || odd(c.body) || odd(c.why)) && add("odd card", [id, c.head, c.body]);
          !c.ok && low(c.body) === low(c.why) && add("a wrong card that is right", [id, c.head, c.body]);
          c.ok && c.how === "name" && low(c.body) !== low(c.why) && add("a right card that is wrong", [id, c.head, c.body, c.why]);
        });
      if (k === "multi") {
        const R = q.choices.filter((c) => c.correct);
        (R.length < 2 || R.length === q.choices.length) && add("all or too few right", [id, R.length, q.choices.length]);
        dup(q.choices.map((c) => c.label)).length && add("the same choice twice", [id, q.choices.map((c) => c.label)]);
      }
      if (k === "order") {
        dup(q.steps.map((x) => x.t)).length && add("the same step twice", [id, q.steps.map((x) => x.t)]);
        q.steps.some((x) => !low(x.t) || odd(x.t) || odd(x.u)) && add("odd step", [id, q.steps.map((x) => x.t)]);
      }
      if (k === "error") {
        (q.chips.length !== 4 || q.chips.filter((x) => x.li === q.bad).length !== 1 || new Set(q.chips.map((x) => x.li)).size !== 4) && add("not four structures, one of them named wrongly", [id, q.chips.map((x) => x.li), q.bad]);
        dup(q.chips.map((x) => x.t)).length && add("the same name twice in the picture", [id, q.chips.map((x) => x.t)]);
        q.chips.some((x) => !low(x.t) || odd(x.t)) && add("odd name in the picture", [id, q.chips.map((x) => x.t)]);
      }
    };
  const pause = () => new Promise((r) => setTimeout(r));
  for (let r = 0; r < N; r++)
    for (const l of ALL_LESSONS.slice(lo, hi)) {
      for (const q of buildLessonQuiz(l)) look(q, l.id);
      await pause();
    }
  if (!lo) {
    for (const u of UNITS) for (const q of buildUnitTest(u, 12)) look(q, "topic " + u.id);
    for (const f of figuresData().figures) for (const q of buildFigureQuiz(f.src)) look(q, "picture " + f.src);
    // the cases: answers made of names
    for (const c of CASES) {
      n.case = (n.case || 0) + 1;
      const O = c.options || c.o || [];
      for (const x of [c.text, c.question, c.explain, ...O.map((o) => (typeof o === "string" ? o : o.label))]) (!low(x) || odd(x)) && add("odd text in a case", [c.id, x]);
      dup(O.map((o) => (typeof o === "string" ? o : o.label))).length && add("the same answer twice in a case", [c.id, O]);
    }
  }
  return { out, n };
};
(async () => {
  const b = await start(),
    all = {},
    cnt = {},
    P = 4,
    jobs = LANGS.flatMap((ui) => Array.from({ length: P }, (_, k) => [ui, k]));
  await pool(jobs, 4, async ([ui, k]) => {
    const p = await open(b, { ui, term: TERM === "ui" ? ui : TERM, name: TERM === "ui" ? (ui === "de" ? "en" : "de") : ui }),
      m = await p.evaluate(() => ALL_LESSONS.length),
      r = await p.evaluate(run, [Math.floor((m * k) / P), Math.floor((m * (k + 1)) / P), N]);
    all[ui] = all[ui] || {};
    cnt[ui] = cnt[ui] || {};
    for (const x in r.out) all[ui][x] = [...(all[ui][x] || []), ...r.out[x]];
    for (const x in r.n) cnt[ui][x] = (cnt[ui][x] || 0) + r.n[x];
    // (numbers are the same in all languages)
    const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
    check(`${ui} ${k}: every text has a translation`, !miss.length, miss.slice(0, 9));
    check(`${ui} ${k}: no errors`, !p.err.length, p.err.slice(0, 2));
    await p.ctx.close();
  });
  for (const ui of LANGS) {
    console.log(ui, Object.values(cnt[ui]).reduce((a, x) => a + x, 0), "questions", JSON.stringify(cnt[ui]));
    const K = Object.keys(all[ui]);
    check(`${ui}: questions as they should be`, !K.length, K.map((x) => x + ": " + all[ui][x].length));
    if (process.env.SHOW) for (const x of K) for (const y of all[ui][x].slice(0, +process.env.SHOW)) console.log("   ", ui, x, JSON.stringify(y).slice(0, 420));
  }
  await end(b);
})();
