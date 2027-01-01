// the plans that the iPhone app's tests work with, made by the page itself in every language, on the morning of 14 January 2027
// in Berlin: ios/AnatomiaTests/plan.json (a streak of twelve days: its notifications, countdowns and every sentence of them; in
// every second language with a fixed time to learn, 19:00) and widgets.json (the widget's fourteen days). To be made anew when
// their words or fields change: node ios-plans.js
const { ALL, open, start, fs, path } = require("./lib.js");
const DAY = 864e5,
  NOW = Date.parse("2027-01-14T09:41:00+01:00"),
  OUT = path.resolve(__dirname, "../ios/AnatomiaTests");
(async () => {
  const b = await start(),
    plans = {},
    widgets = {};
  for (const [i, ui] of ALL.entries()) {
    const p = await open(b, { ui, tz: "Europe/Berlin", now: NOW, w: 390, h: 844, init: () => (window.__anaRemind = 9) }),
      // the plan of a progress (more: what is different in it) at a time
      plan = async (more, at = NOW) => {
        await p.clock.setFixedTime(new Date(at));
        return p.evaluate(
          ([more, today]) => {
            // everything learnt up to the heart valves; the cards come back over the next days
            const L = levelUnits(UNITS, "alle").flatMap((u) => u.lessons),
              N = L.findIndex((l) => l.id === "herzklappen"),
              s = { ...DEFAULT_STATE, level: "alle", tut: 1, xp: 7900, coins: 900, streak: 12, bestStreak: 12, freezes: 10, remindHint: 1, best: {}, srs: {}, log: {}, lastLesson: L[N - 1].id, remAt: [1030, 1033, 1040, 1033, 1030], remind: !1, remindLive: !1 },
              d0 = Math.floor(today / 864e5);
            let k = 0;
            L.slice(0, N).forEach((l) => {
              s.best[l.id] = 1;
              l.items.forEach((x) => (s.srs[l.id + "/" + x.id] = { box: 3, due: d0 + (k++ < more.due ? 0 : 1 + Math.floor((k - more.due) / 48)), wrong: 0 }));
            });
            // (the twelve days of the streak; today too only with its lesson done: a day in the calendar counts, settleStreak)
            for (let i = more.done ? 0 : 1; i <= 12; i++) s.log[calShift(calStr(new Date(today)), -i)] = 95 + ((i * 53) % 90);
            const r = remindPlan({ ...s, lastDay: calShift(todayStr(), more.done ? 0 : -1), ...more.s });
            return JSON.parse(JSON.stringify(r));
          },
          [{ due: 10, ...more }, NOW],
        );
      },
      // the countdown as it stands at a time, one day after the other
      each = async (n, more, h = 0) => {
        const L = [];
        for (let i = 0; i < n; i++) L.push((await plan(more, NOW + i * DAY + h)).activity);
        return L;
      },
      ten = 12.3167 * 36e5,
      N = await p.evaluate(() => Object.fromEntries(Object.entries(LIVE_TX).map(([k, v]) => [k, v.length]))),
      { widget, ...P } = await plan(i % 2 ? { s: { remindTime: 1140 } } : {}),
      done = { done: 1, s: { streak: 13 } };
    plans[ui] = {
      ...P,
      finished: await each(8, done),
      every: {
        on: await each(N.on, {}, ten),
        none: await each(N.none, { s: { streak: 0, lastDay: "2027-01-02" } }, ten),
        done: await each(N.done, done, ten),
        lost: await each(N.lost, { s: { freezes: 0 } }, ten),
        saved: await each(N.saved, {}, ten),
        fresh: await each(N.fresh, { s: { streak: 0, lastDay: "2027-01-02" } }, ten),
      },
    };
    widgets[ui] = (await plan({ done: 1, due: 9, s: { freezes: 1, plan: { ex: "2027-01-24" } } })).widget;
    if (p.err.length) console.log(ui, p.err.slice(0, 2));
    await p.ctx.close();
  }
  await b.close();
  const dir = process.argv[2] || OUT;
  fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify(plans));
  fs.writeFileSync(path.join(dir, "widgets.json"), JSON.stringify(widgets, null, 1) + "\n");
  for (const ui of ALL) console.log(ui, plans[ui].items.length, "notifications,", plans[ui].items.filter((x) => x.quiz).length, "with a question,", plans[ui].items.filter((x) => new Date(x.at).toISOString().endsWith("T18:00:00.000Z")).length, "at 19:00,", plans[ui].days.length, "evenings;", widgets[ui].days[0].cards, "·", widgets[ui].days[0].exam);
})();
