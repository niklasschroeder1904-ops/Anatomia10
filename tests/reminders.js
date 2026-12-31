// the words of the reminders, of the countdown on the lock screen and of the widget (iPhone app) in every language: each with
// every number it can meet, nothing left over, none longer than there is room for. node reminders.js   SHOW=1: the longest ones
const { LANGS: L0, open, start, check, end, pool, rich, lessonsOf } = require("./lib.js"),
  LANGS = L0.includes("de") ? L0 : ["de", ...L0];
const run = () => {
  const T = [],
    add = (k, t, m) => T.push([k, String(t), m]),
    N = [1, 2, 3, 4, 5, 9, 11, 12, 21, 22, 25, 101, 365],
    kinds = Object.keys(REM_TX);
  // every text with every number: days of the streak, minutes left, cards due, lessons missing
  for (const k of kinds)
    REM_TX[k].forEach(([ti, bo], i) =>
      N.forEach((n, j) => {
        const a =
          k === "v" || k === "w" || k === "y" || k === "z"
            ? ["Alexandra", 50 + n]
            : k === "p"
              ? [remDays(n), j % 2 ? lessonsN(n) : _T("deine fälligen Karten")]
              : k === "week"
                ? [remDays(Math.min(7, n)), fmtN(n * 37)]
                : k === "k"
                  ? [fmtN(n * 1234)]
                  : k === "o"
                    ? [n, remDays(n)]
                    : [n, remDays(n), remLeft([1, 7, 34, 60, 95, 150, 400][j % 7] * 6e4), n, n + 1, ALL_LESSONS[(j * 37 + i) % ALL_LESSONS.length].title, n * 5, xpLevel(n * 90).title, lessonsN(n), UNITS[(j + i) % UNITS.length].title];
        add("title " + k + i, _T(ti, ...a), 60);
        add("text " + k + i, _T(bo, ...a), 178);
      }),
    );
  for (const k in LIVE_TX) LIVE_TX[k].forEach(([, x], i) => add("lock screen " + k + i, _T(x), k === "saved" ? 75 : 46));
  // whole plans: states and times of the day
  const base = JSON.parse(localStorage.getItem("ana:anatomia-v1")),
    day = (n) => calStr(new Date(Date.now() - n * 864e5));
  window.webkit = { messageHandlers: { reminders: { postMessage() {} } } };
  window.__anaRemind = 9;
  let plans = 0;
  for (const st of [0, 1, 2, 5, 22])
    for (const [h, m] of [[7, 5], [12, 40], [18, 10], [21, 50], [23, 45]])
      for (const ls of [0, 1, 3]) {
        const now = new Date();
        now.setHours(h, m, 0, 0);
        const P = remindPlan({ ...base, streak: st, lastDay: st ? day(ls ? 1 : 0) : ls ? day(9) : null, freezes: ls === 3 ? 2 : 0, plan: ls === 1 ? { goal: "med", ex: calStr(new Date(Date.now() + 9 * 864e5)) } : base.plan }, now);
        plans++;
        P.items.forEach((x) => (add("title", x.title, 60), add("text", x.body, x.kind === "mini" ? 230 : 178), x.sub && add("small question", x.sub, 110), x.quiz && (add("answer", x.quiz.yes, 60), add("answer", x.quiz.no, 60), add("why", x.quiz.why, 230), add("then", x.quiz.then, 110))));
        for (const d of [...P.days, P.activity, P.demo]) (add("head", d.head, 32), add("lock title", d.title, 46), add("message", d.message, 75), add("chip", d.chip, 16), add("button", d.button, 20), add("until", d.until, 24), add("lost title", d.lostTitle, 32), add("lost message", d.lostMessage, 75), add("lost chip", d.lostChip, 16), add("lost button", d.lostButton, 20));
        for (const d of P.widget.days) (add("widget unit", d.unit, 16), add("widget line", d.calm, 32), add("widget line", d.late, 32), add("widget line", d.last, 32), add("widget cards", d.cards, 26), d.exam && add("widget exam", d.exam, 40));
        for (const k in P.actions) add("action " + k, P.actions[k], 34);
        (add("next", P.widget.nextLabel, 22), add("review", P.widget.review, 18), add("away", P.widget.away, 60), add("snooze", P.snooze.title, 60), add("snooze", P.snooze.body, 178));
      }
  for (let k = 0; k < 6; k++) {
    const e = remExample(base, k);
    (add("example title", e.title, 60), add("example", e.body, 230));
  }
  // one of each text
  const S = new Map();
  T.forEach((x) => S.has(x[0] + x[1]) || S.set(x[0] + x[1], x));
  return { T: [...S.values()], plans, n: kinds.reduce((a, k) => a + REM_TX[k].length, 0) };
};
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0),
    R = {};
  await p0.ctx.close();
  await pool(LANGS, 4, async (ui) => {
    const p = await open(b, { ui, state: rich(L) });
    await p.go({ name: "stats" });
    R[ui] = await p.evaluate(run);
    const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
    check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 9));
    check(`${ui}: no errors`, !p.err.length, p.err.slice(0, 2));
    await p.ctx.close();
  });
  for (const ui of LANGS) {
    const { T, plans, n } = R[ui],
      odd = T.filter(([, t]) => !t.trim() || /\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|\bNaN\b|\[object|\bnull\b/.test(t)),
      long = T.filter(([, t, m]) => [...t].length > m);
    console.log(ui, T.length, "texts", n, "kinds of words", plans, "plans");
    check(`${ui}: nothing left over`, !odd.length, odd.slice(0, 6));
    check(`${ui}: none too long`, !long.length, long.map(([k, t]) => [k, [...t].length, t]).slice(0, 14));
    if (process.env.SHOW) {
      const M = {};
      T.forEach(([k, t]) => ((k = k.replace(/ [a-z]+\d+$/, "")), (!M[k] || [...t].length > [...M[k]].length) && (M[k] = t)));
      for (const k in M) console.log("   ", k, [...M[k]].length, M[k].slice(0, 90));
    }
  }
  await end(b);
})();
