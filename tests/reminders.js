// the words of the reminders, of the countdown on the lock screen and of the widget (iPhone app) in every language: each with
// every number it can meet, nothing left over, none longer than there is room for; and how many come: never more on a day than the
// settings promise, whatever else there is to say. node reminders.js [texts|days]   SHOW=1: the longest ones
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
                : k === "goalok"
                  ? [remDays(Math.min(7, n)), fmtN(n * 37)]
                : k === "goal"
                  ? [lessonsN(Math.min(8, n))]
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
  // (few, normal and many a day; with and without a learning time of one's own)
  for (const st of [0, 1, 2, 5, 22])
    for (const [h, m, remindK, remindTime] of [[7, 5, "hard"], [12, 40, "mid", 1140], [18, 10, "hard", 1290], [21, 50, "soft", 420], [23, 45, "hard", 5]])
      for (const ls of [0, 1, 3]) {
        const now = new Date();
        now.setHours(h, m, 0, 0);
        const P = remindPlan({ ...base, remindK, remindTime, streak: st, lastDay: st ? day(ls ? 1 : 0) : ls ? day(9) : null, freezes: ls === 3 ? 2 : 0, plan: ls === 1 ? { goal: "med", ex: calStr(new Date(Date.now() + 9 * 864e5)) } : base.plan }, now);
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
// plans on many days, in the page: with an exam, a duel, a guest's word, a chosen time at any minute, with and without a streak
const counts = () => {
  const Real = Date,
    MAX = { soft: 3, mid: 6, hard: 11 },
    bad = { many: [], near: [], own: [], ownNear: [], clock: [], lost: [], sixty: 0 },
    seen = { plans: 0, most: {}, owns: 0, lost: 0, exam: 0, duel: 0, goal: 0 },
    put = (k, v) => bad[k].length < 6 && bad[k].push(v);
  let T = null;
  class Now extends Real {
    constructor(...a) {
      a.length ? super(...a) : super(T == null ? Real.now() : T);
    }
    static now() {
      return T == null ? Real.now() : T;
    }
  }
  window.Date = Now;
  // the sentences that say what happens at midnight: not while a Serien-Schutz covers the day
  const GONE = /ist deine Serie weg|alles weg|Serie Geschichte|deine Serie verloren|Flamme aus\.|wieder bei 0|läuft in .+ ab|einfach weg|wegwerfen|seidenen Faden|musst du aber selbst ran/,
    day = (d, n = 0) => calStr(new Real(d.getFullYear(), d.getMonth(), d.getDate() - n, 12)),
    make = (now, o) => {
      const L = ALL_LESSONS.slice(0, 9),
        s = { ...DEFAULT_STATE, tut: 1, level: "alle", xp: 900, coins: 300, freezes: o.fr || 0, best: Object.fromEntries(L.map((l) => [l.id, 1])), srs: {}, log: {}, remind: !0, remindAsk: 1, remindHint: 1, remindTime: o.mine, guest: o.guest ? { d: 1, off: 1, pop: 1 } : void 0 };
      if (o.how) s.remindK = o.how;
      if (o.exam) s.plan = { ex: day(now, -o.exam), t: 1 };
      if (o.streak) for (let i = ((s.streak = s.bestStreak = o.streak), (s.lastDay = day(now, 1)), 0); i < o.streak; i++) s.log[day(now, i + 1)] = 60;
      else ((s.streak = 0), (s.lastDay = day(now, 3)), (s.log[s.lastDay] = 50));
      // (a goal of the week of which one day is missing on its Sunday)
      if (o.goal) ((s.week = { days: 7, lessons: 14, since: day(now, 30), t: 1 }), (s.lessonLog = Object.fromEntries(Object.keys(s.log).map((k) => [k, 2]))));
      return s;
    };
  for (const how of [null, "soft", "mid", "hard"])
    for (const mine of [null, 0, 12, 455, 750, 990, 1035, 1140, 1265, 1320, 1400, 1432, 1439])
      for (const [i, o] of [{ streak: 6, guest: 1 }, { streak: 6, exam: 1, duel: 1, goal: 1 }, { streak: 6, fr: 1, exam: 3 }, { streak: 0, exam: 5, duel: 1 }, { streak: 1, fr: 2, duel: 1 }].entries())
        for (let d = 0; d < 9; d++) {
          const now = new Real(2027, 2, 24 + d * 5 + i, d % 3 === 2 ? 15 : 0, d % 3 === 2 ? 40 : 0, 30);
          T = now.getTime();
          CLOUD.user = o.guest ? null : { id: "u" };
          CLOUD.vs = o.duel ? { off: 0, duels: [{ id: "d1", name: "Mia", ends: new Real(T + (1 + (d % 4)) * 864e5).toISOString(), mine: 1 }], teams: [] } : null;
          const P = remindPlan(make(now, { ...o, how, mine }), now),
            I = P.items.map((x) => [x.at, x]).sort((a, b) => a[0] - b[0]),
            W = [how, mine, i, d],
            per = {};
          (seen.plans++, I.length > 60 && bad.sixty++);
          I.forEach(([t, x], j) => {
            const a = new Real(t),
              k = calStr(a);
            per[k] = (per[k] || 0) + 1;
            (x.kind === "plan" && seen.exam++, x.kind === "versus" && seen.duel++, x.pic && /medal|strong/.test(x.pic) && seen.goal++);
            j && t - I[j - 1][0] < 3e5 && put("near", [...W, x.title, I[j - 1][1].title, new Real(t).toString().slice(0, 21)]);
            if (mine != null) {
              // the chosen minute of this day and of its neighbours
              const gap = Math.min(...[-1, 0, 1].map((q) => Math.abs(new Real(a.getFullYear(), a.getMonth(), a.getDate() + q, 0, mine).getTime() - t)));
              gap === 0 ? seen.owns++ : gap < 12e5 && put("ownNear", [...W, x.title, a.toString().slice(0, 21)]);
            }
            // the days that a Serien-Schutz covers
            const nth = Math.round((new Real(a.getFullYear(), a.getMonth(), a.getDate(), 12) - new Real(now.getFullYear(), now.getMonth(), now.getDate(), 12)) / 864e5);
            if (o.streak && UI_LANG === "de" && GONE.test(x.title + " | " + x.body)) nth < (o.fr || 0) ? put("lost", [...W, nth, x.title, x.body]) : seen.lost++;
          });
          for (const k in per) {
            const h = how || "mid";
            (per[k] > MAX[h] && put("many", [...W, k, per[k]]), (seen.most[h] = Math.max(seen.most[h] || 0, per[k])));
          }
          // with the streak alive one of the day after comes exactly at the chosen time
          if (mine != null && o.streak && o.fr !== 0) {
            const t = new Real(now.getFullYear(), now.getMonth(), now.getDate() + (o.fr || 0), 0, mine).getTime(),
              n = I.filter((x) => x[0] === t).length;
            t > T + 6e4 && n !== 1 && put("own", [...W, n, new Real(t).toString().slice(0, 21)]);
          }
          // the countdown on the lock screen (it makes a sound of its own) a quarter of an hour away from it at least
          mine != null && P.days.forEach((x) => x.want && Math.abs(x.at - new Real(new Real(x.at).setHours(0, mine, 0, 0)).getTime()) < 9e5 && put("clock", [...W, x.day, new Real(x.at).toString().slice(16, 21)]));
        }
  // nothing chosen is the same as "mid"
  T = new Real(2027, 2, 24, 0, 1).getTime();
  const at = (how) => JSON.stringify(remindPlan(make(new Real(T), { streak: 6, how }), new Real(T)).items);
  const same = at(null) === at("mid") && at(null) !== at("hard");
  // Sunday evening, what is said about the week. learnt: so many days up to Saturday, two lessons each; n: what has to stand for {0}
  const say = (k) => REM_TX[k].map(([h, b]) => [h, new RegExp("^" + b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{\d\\\}/g, "(.+?)") + "$")]),
    SAY = { goalok: say("goalok"), goal: say("goal"), week: say("week") },
    sunday = [];
  for (const [goal, learnt, kind, n, today] of [
    [[5, 10], 6, "goalok", "6 Tage"],
    [[7, 14], 6, "goal", "2 Lektionen"],
    [[7, 12], 6, "goal", "1 Lektion"],
    [[5, 15], 6, "goal", "3 Lektionen"],
    [[5, 16], 6, "week", "6 Tage"],
    [[7, 14], 5, "week", "5 Tage"],
    [null, 4, "week", "4 Tage"],
    [[5, 10], 4, "goalok", "5 Tage", 1],
    [[5, 11], 4, "goal", "1 Lektion", 1],
  ]) {
    const now = new Real(2027, 3, 11, 12, 0);
    T = now.getTime();
    const s = make(now, { streak: learnt });
    s.lessonLog = Object.fromEntries(Object.keys(s.log).map((k) => [k, 2]));
    today && ((s.log[day(now)] = 60), (s.lessonLog[day(now)] = 2), (s.lastDay = day(now)), s.streak++);
    s.week = goal ? { days: goal[0], lessons: goal[1], since: day(now, 40), t: 1 } : { off: 1, t: 1 };
    const got = remindPlan(s, now)
      .items.filter((x) => calStr(new Real(x.at)) === day(now))
      .flatMap((x) => Object.entries(SAY).flatMap(([k, L]) => L.filter(([h]) => h === x.title).map(([, r]) => [k, String((r.exec(x.body) || [])[1]).replace(/\xA0/g, " "), new Real(x.at).getHours()])));
    (got.length !== 1 || got[0][0] !== kind || got[0][1] !== n || got[0][2] < 17 || got[0][2] > 20) && sunday.push([goal, learnt, kind, n, got]);
  }
  // a joint challenge: the word in its middle (y) and on its last day (z), by days only while there are enough of them left
  const team = [];
  for (const [o, want] of [
    [{ kind: "days", days: 5, goal: 5, n: 4, last: 0 }, "z"],
    [{ kind: "days", days: 5, goal: 5, n: 3, last: 0 }, ""],
    [{ kind: "xp", days: 7, goal: 1500, n: 100, last: 0 }, "z"],
    [{ kind: "days", days: 14, goal: 12, n: 6, last: 6 }, "y"],
    [{ kind: "days", days: 14, goal: 12, n: 3, last: 6 }, ""],
  ]) {
    const now = new Real(2027, 3, 11, 12, 0);
    T = now.getTime();
    CLOUD.user = { id: "u" };
    CLOUD.vs = { off: 0, duels: [], teams: [{ id: "t1", name: "Lena", mine: !1, won: !1, me: o.n, they: o.n, coins: 100, ...o, first: day(now, o.days - 1 - o.last), last: day(now, -o.last) }] };
    const s = make(now, { streak: 3 }),
      H = Object.fromEntries(["y", "z"].map((k) => [k, REM_TX[k].map(([h]) => h.replace("{0}", "Lena"))])),
      got = [...new Set(remindPlan(s, now).items.filter((x) => calStr(new Real(x.at)) === day(now)).flatMap((x) => Object.keys(H).filter((k) => H[k].includes(x.title))))].join();
    got !== want && team.push([o, want, got]);
  }
  window.Date = Real;
  return { bad, seen, same, sunday, team };
};
const days = async (b) => {
  const p = await open(b, { tz: "Europe/Berlin", init: () => (window.__anaRemind = 9) }),
    { bad, seen, same, sunday, team } = await p.evaluate(counts);
  console.log("days:", JSON.stringify(seen));
  check("how many: never more on a day than the settings promise", !bad.many.length && !bad.sixty, bad.many);
  check("how many: and as many as that on most days", seen.most.soft === 3 && seen.most.mid === 6 && seen.most.hard === 11, seen.most);
  check("how many: without a choice as with the middle one", same);
  check("none within five minutes of another one", !bad.near.length, bad.near);
  check("the chosen time: one comes exactly then", !bad.own.length && seen.owns > 500, [seen.owns, bad.own]);
  check("the chosen time: no other one within twenty minutes, over midnight, too", !bad.ownNear.length, bad.ownNear);
  check("the chosen time: nor the countdown on the lock screen within a quarter of an hour", !bad.clock.length, bad.clock);
  check("a day that a Serien-Schutz covers: nothing is said to be lost at midnight", !bad.lost.length && seen.lost > 50, [seen.lost, bad.lost]);
  check("on Sunday evening: what the week's goal still lacks, that it is reached, or else the week", !sunday.length, sunday);
  check("a joint challenge has its word only as long as it can be won", !team.length, team);
  check("the exam, a duel and the week's goal had their word", seen.exam > 20 && seen.duel > 20 && seen.goal > 3, seen);
  check("days: no errors", !p.err.length, p.err.slice(0, 2));
  await p.ctx.close();
};
(async () => {
  const b = await start(),
    only = process.argv[2];
  if (!only || only === "days") await days(b);
  if (only === "days") return end(b);
  const p0 = await open(b),
    L = await lessonsOf(p0),
    R = {};
  await p0.ctx.close();
  await pool(LANGS, 4, async (ui) => {
    const p = await open(b, { ui, state: rich(L) });
    await p.go({ name: "stats" });
    R[ui] = await p.evaluate(run);
    const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
    check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 9));
    // one o'clock is one hour alone: "a la 1:15", "all'1:15"; every other one as it stands
    if (ui === "es" || ui === "it") {
      const H = await p.evaluate(() => Object.keys(I18N_T).filter((k) => /\b(a las|d?alle) \{0\}/i.test(I18N_T[k])).map((k) => [_T(k, "1:15"), _T(k, "10:15"), _T(k, "21:15")])),
        bad = H.filter(([a, b, c]) => !/\b(a la |d?all')1:15/i.test(a) || !/\b(a las|d?alle) 10:15/i.test(b) || !/\b(a las|d?alle) 21:15/i.test(c));
      check(`${ui}: one o'clock, and the other hours`, H.length > 1 && !bad.length, [H.length, bad]);
    }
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
