// days and reviews: a card goes on only when it is new or due, a new day begins at midnight where the learner is, "yesterday" is right
// on the days the clocks change, too (the streak, its Serien-Schutz), a clock that was wrong for a while costs no streak, the flashcards
// tell what was known in their first round, and an exam handed in without a single answer is no day of the streak.
// node days.js [cards|clock|rounds]
const { LANGS, GUEST, open, start, check, end, pool, now, tap, press, answer, round } = require("./lib.js");
const PART = process.argv[2] || "",
  ui = LANGS[0],
  DAY = 864e5,
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1"))),
  clock = (p, t) => p.clock.setFixedTime(new Date(t)),
  calm = (p, n) => check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2));

// a card over nine weeks: the day, whether the answer is right; then its box and the days until it is due
const WAY = [
  // new, and again on the same day
  [0, 1, 1, 1],
  [0, 1, 1, 1],
  [0, 1, 1, 1],
  [1, 1, 2, 2],
  [1, 1, 2, 2],
  // a day early, then each time on its day
  [2, 1, 2, 1],
  [3, 1, 3, 4],
  [7, 1, 4, 8],
  [15, 1, 5, 16],
  [31, 1, 6, 32],
  [63, 1, 6, 32],
  // wrong long before it is due; right on the same day and on the next one
  [64, 0, 1, 1],
  [64, 1, 1, 1],
  [65, 1, 2, 2],
];
const cards = [["Europe/Berlin", "2027-01-11T00:30:00+01:00"], ["Europe/Berlin", "2027-01-11T18:00:00+01:00"], ["America/New_York", "2027-01-11T20:00:00-05:00"], ["Pacific/Auckland", "2027-01-11T09:00:00+13:00"]].map(([tz, t0]) => async (b) => {
  const p = await open(b, { ui, tz, now: t0 }),
    n = `${tz} ${t0.slice(11, 16)}`,
    at = (d) => clock(p, Date.parse(t0) + d * DAY);
  // rate: an answer on card k, then the review of its structure; A and B: two cards of the same one
  await p.evaluate(() => {
    window.T = {};
    window.rate = (k, ok) => {
      T = srsUpdate(T, k, !!ok);
      const c = srsOf(T, k);
      return [c.box, c.due - dayNum()];
    };
    window.AB = ["atl-1105-7/m-gastrocnemius", "unterschenkel/gastro"];
  });
  const bad = [];
  for (const [d, ok, box, due] of WAY) {
    await at(d);
    const r = await p.evaluate((ok) => rate("oberarmmuskeln/bizeps", ok), ok);
    (r[0] !== box || r[1] !== due) && bad.push({ day: d, right: ok, is: r, want: [box, due] });
  }
  check(`${n}: one box on when it is new or due, never twice a day`, !bad.length, bad);
  await at(0);
  const s0 = await p.evaluate(() => [sameCards(AB[0]).includes(AB[1]), rate(AB[0], 1), rate(AB[1], 1), T[AB[0]], T[AB[1]]]);
  await at(1);
  const s1 = await p.evaluate(() => [rate(AB[1], 1), T[AB[0]].box]);
  check(`${n}: two cards of one structure go on together, once a day`, s0[0] && `${s0[1]} ${s0[2]}` === "1,1 1,1" && s0[3].box === 1 && s0[4].box === 1 && `${s1}` === "2,2,2", [s0, s1]);
  // due in a year: the clock was wrong when it was answered
  const far = await p.evaluate(() => ((T = { x: { box: 3, due: dayNum() + 365, wrong: 0 } }), rate("x", 1)));
  check(`${n}: a day that lies too far ahead does not hold a card up`, `${far}` === "4,8", far);
  // the last minute of the day and the first one of the next: how many cards are due
  const night = Date.parse(t0.slice(0, 10) + "T23:59:30" + t0.slice(19)),
    N = [];
  await at(0);
  await p.evaluate(() => ((T = {}), rate("oberarmmuskeln/bizeps", 1)));
  for (const t of [Date.parse(t0), night, night + 6e4]) (await clock(p, t), N.push(await p.evaluate(() => [dueCards({ srs: T, best: {} }, 99).length, dueByDay({ srs: T, best: {} }, 3).join()])));
  check(`${n}: due tomorrow is due from midnight on`, JSON.stringify(N) === '[[0,"0,1,1"],[0,"0,1,1"],[1,"1,1,1"]]', N);
  calm(p, n);
  await p.ctx.close();
});

// every half hour around a change of the clocks, and far from Greenwich: today, yesterday and the number of the day as the browser's
// calendar for that place has them, and a streak learnt up to yesterday goes on without a Serien-Schutz
const ZONES = [
  ["Europe/Berlin", "2027-03-27", "2027-10-30"],
  ["America/New_York", "2027-03-13", "2027-11-06"],
  // the clocks change at midnight
  ["Asia/Beirut", "2027-03-27", "2027-10-30"],
  // by half an hour
  ["Australia/Lord_Howe", "2027-04-03", "2027-10-02"],
  ["America/Los_Angeles", "2027-02-10"],
  ["Asia/Kolkata", "2027-02-10"],
  ["Pacific/Kiritimati", "2027-02-10"],
  ["Pacific/Pago_Pago", "2027-02-10"],
];
const days = ZONES.flatMap(([tz, ...L]) =>
  L.map((from) => async (b) => {
    const p = await open(b, { ui, tz, now: from + "T12:00:00Z" }),
      bad = [];
    for (let h = -12; h < 72; h += 0.5) {
      const t = Date.parse(from) + h * 36e5;
      await clock(p, t);
      const r = await p.evaluate(
        ([t, tz]) => {
          const today = new Intl.DateTimeFormat("sv-SE", { timeZone: tz }).format(t),
            n = Date.parse(today) / 864e5,
            before = new Date((n - 1) * 864e5).toISOString().slice(0, 10),
            s = { streak: 20, lastDay: before, freezes: 1 };
          return [[todayStr(), yesterdayStr(), dayNum(), settleStreak(s) === s, liveStreak(s)], [today, before, n, !0, 20]];
        },
        [t, tz],
      );
      `${r[0]}` === `${r[1]}` || bad.push([new Date(t).toISOString().slice(0, 16), ...r]);
    }
    check(`${tz}, ${from}: today, yesterday and the streak, every half hour`, !bad.length, [bad.length, ...bad.slice(0, 4)]);
    calm(p, `${tz}, ${from}`);
    await p.ctx.close();
  }),
);
// a clock that was wrong for a while (another date set by hand, a tablet that had run out of power): once it is right again the streak is
// what the days learnt say, and no Serien-Schutz is gone for it
const T0 = "2027-01-15",
  day = (k) => new Date(Date.parse(T0) + k * DAY).toISOString().slice(0, 10),
  SIX = { streak: 6, bestStreak: 6, freezes: 2, xp: 600, lastDay: day(-1), log: Object.fromEntries([-6, -5, -4, -3, -2, -1].map((k) => [day(k), 100])), iced: [], iceNote: null };
const wrong = [
  // the clock's day, and whether something is learnt; then streak, Serien-Schutz and days covered
  ["ten days ahead, looked only", SIX, [[10, 0, 0, 2, 0], [0, 0, 6, 2, 0], [0, 1, 7, 2, 0]]],
  ["ten days ahead and learnt there", SIX, [[10, 1, 1, 2, 0], [0, 0, 6, 2, 0], [0, 1, 7, 2, 0], [0, 1, 7, 2, 0], [1, 1, 8, 2, 0]]],
  // (today was covered then, and may stay so: once it is learnt, its Serien-Schutz comes back)
  ["two days ahead, looked only", SIX, [[2, 0, 6, 0, 2], [0, 0, 6, 1, 1], [0, 1, 7, 2, 0]]],
  // (tomorrow's comes back tomorrow: something was learnt on a day after it)
  ["two days ahead and learnt there", SIX, [[2, 1, 7, 0, 2], [0, 0, 7, 0, 2], [0, 1, 8, 1, 1], [0, 1, 8, 1, 1], [1, 1, 9, 2, 0], [2, 1, 9, 2, 0], [3, 1, 10, 2, 0]]],
  // (without a Serien-Schutz the streak seems lost, and begins again tomorrow: once it is today again, it is the one from before)
  ["a day ahead and learnt there, no Serien-Schutz", { ...SIX, freezes: 0 }, [[1, 1, 1, 0, 0], [0, 0, 6, 0, 0], [0, 1, 7, 0, 0], [1, 1, 8, 0, 0], [2, 1, 9, 0, 0]]],
  // (and nothing more on that day: it was learnt on, whatever the clock said)
  ["a day ahead and learnt there, then only looked", { ...SIX, freezes: 0 }, [[1, 1, 1, 0, 0], [0, 0, 6, 0, 0], [1, 0, 6, 0, 0], [2, 1, 7, 0, 0]]],
  ["in 1970", SIX, [[-20833, 1, 1, 2, 0], [0, 0, 6, 2, 0], [0, 1, 7, 2, 0]]],
  ["two days behind", SIX, [[-2, 1, 6, 2, 0], [0, 0, 6, 2, 0], [0, 1, 7, 2, 0]]],
  ["twenty days behind, something learnt long before that", { ...SIX, log: { ...SIX.log, [day(-30)]: 10 } }, [[-20, 0, 6, 2, 0], [0, 0, 6, 2, 0], [0, 1, 7, 2, 0]]],
  ["four hundred days behind", SIX, [[-400, 0, 6, 2, 0], [-400, 1, 1, 2, 0], [0, 1, 7, 2, 0]]],
  // another device is a day ahead and has covered today; or the date has gone back with a flight
  ["today covered already", { ...SIX, freezes: 1, lastDay: T0, iced: [T0] }, [[0, 0, 6, 1, 1], [0, 1, 7, 2, 0], [0, 1, 7, 2, 0], [1, 1, 8, 2, 0]]],
  ["learnt tomorrow, today covered", { ...SIX, streak: 7, freezes: 1, lastDay: day(1), iced: [T0], log: { ...SIX.log, [day(1)]: 50 } }, [[0, 1, 8, 2, 0], [0, 1, 8, 2, 0], [1, 1, 8, 2, 0], [2, 1, 9, 2, 0]]],
].map(([n, s, L]) => async (b) => {
  const p = await open(b, { ui, tz: "Europe/Berlin", now: T0 + "T12:00:00Z" });
  let q = { ...s };
  const got = [],
    both = [];
  for (const [k, learn] of L) {
    await clock(p, Date.parse(T0) + k * DAY + 12 * 36e5);
    q = await p.evaluate(([s, learn]) => { const u = settleStreak(s); return withMeta(s, learn ? { ...u, ...learnDay(u), xp: (u.xp || 0) + 50 } : u); }, [q, learn]);
    got.push([k, learn, q.streak, q.freezes, q.iced.length]);
    q.iced.forEach((d) => q.log[d] != null && both.push(d));
  }
  check(`the clock ${n}`, `${got}` === `${L}` && !both.length, { got: got.join(" | "), want: L.join(" | "), both });
  calm(p, `the clock ${n}`);
  await p.ctx.close();
});
// the same at random: four weeks, on every fourth day the clock is wrong
wrong.push(async (b) => {
  const p = await open(b, { ui, tz: "Europe/Berlin", now: "2027-01-04T12:00:00Z" }),
    bad = await p.evaluate((DAY) => {
      const D0 = Date,
        bad = [];
      let T = 0;
      Date = class extends D0 { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } };
      for (let seed = 1; seed <= 400; seed++) {
        let x = seed * 7919,
          s = { ...DEFAULT_STATE, freezes: 50, streak: 0, lastDay: null, log: {}, iced: [] };
        const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648,
          right = new Set();
        for (let d = 0; d < 28; d++) {
          const off = d < 2 || d === 27 || rnd() < 0.75 ? 0 : [1, -1, 10, -5, null][Math.floor(rnd() * 5)];
          T = off === null ? (0.5 + (d % 2)) * DAY : Date.UTC(2027, 0, 10 + d + off, 12);
          for (let k = Math.floor(rnd() * 3); k >= 0; k--) {
            s = settleStreak(s);
            if (d && d < 27 && rnd() > 0.6) continue;
            s = withMeta(s, { ...s, ...learnDay(s), xp: (s.xp || 0) + 50 });
            off === 0 && right.add(d);
          }
        }
        s = settleStreak(s);
        (s.streak < right.size || s.freezes + s.iced.length !== 50 || s.iced.some((d) => s.log[d] != null) || s.lastDay !== todayStr()) && bad.push([seed, s.streak, right.size, s.freezes, s.iced.length, s.lastDay]);
      }
      Date = D0;
      return bad;
    }, DAY);
  check("the clock wrong now and then, 400 times four weeks: no day learnt and no Serien-Schutz is lost", !bad.length, [bad.length, ...bad.slice(0, 4)]);
  calm(p, "the clock wrong now and then");
  await p.ctx.close();
});
// something is learnt on every single day, with no or hardly any Serien-Schutz, and now and then the app is opened once more with a wrong
// clock, sometimes for a lesson: not one of the days is lost
wrong.push(async (b) => {
  const p = await open(b, { ui, tz: "Europe/Berlin", now: "2027-01-04T12:00:00Z" }),
    bad = await p.evaluate((DAY) => {
      const D0 = Date,
        bad = [];
      let T = 0;
      Date = class extends D0 { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } };
      for (let seed = 1; seed <= 1000; seed++) {
        let x = seed * 7919,
          s = { ...DEFAULT_STATE, freezes: seed % 3, streak: 0, lastDay: null, log: {}, iced: [] };
        const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648,
          way = [];
        for (let d = 0; d < 21; d++) {
          const more = rnd() < 0.3 ? 1 : 0,
            at = Math.floor(rnd() * 2);
          for (let k = 0; k <= more; k++) {
            const no = more && k === at,
              off = no ? [1, 2, -1, -2, 10, -5, null][Math.floor(rnd() * 7)] : 0;
            T = off === null ? (0.5 + (d % 2)) * DAY : Date.UTC(2027, 0, 10 + d + off, 12);
            s = settleStreak(s);
            const learn = !no || rnd() < 0.5;
            learn && (s = withMeta(s, { ...s, ...learnDay(s), xp: (s.xp || 0) + 50 }));
            no && way.push(`${d}:${off}${learn ? " learnt" : ""}`);
          }
        }
        T = Date.UTC(2027, 0, 30, 20);
        s = settleStreak(s);
        (s.streak < 21 || s.freezes + s.iced.length < seed % 3) && bad.push([seed, s.streak, s.freezes, s.iced.length, way.join(", ")]);
      }
      Date = D0;
      return bad;
    }, DAY);
  check("learnt on every day, and now and then opened with a wrong clock: 1,000 times three weeks, no day is lost", !bad.length, [bad.length, ...bad.slice(0, 4)]);
  calm(p, "learnt on every day, the clock wrong now and then");
  await p.ctx.close();
});
// and with a real lesson, the day covered already: it counts, the Serien-Schutz comes back, the reminders still come before it
wrong.push(async (b) => {
  const p = await open(b, { ui, tz: "Europe/Berlin", now: T0 + "T12:00:00Z", state: { ...GUEST, ...SIX, freezes: 1, lastDay: T0, iced: [T0], week: { off: 1, t: 1 } } }),
    n = "a lesson on a day covered already",
    done = () => p.evaluate(() => new Promise((ok) => cloudApply((q) => (ok([dayDone(q), liveStreak(q)]), q)))),
    a = await done();
  await round(p, "gl-ebenen", !0);
  const s = await saved(p),
    z = await done();
  check(`${n}: not done before, done after it`, `${a}|${z}` === "false,6|true,7", [a, z]);
  check(`${n}: a day of the streak, and the Serien-Schutz is back`, s.streak === 7 && s.freezes === 2 && !s.iced.length && s.log[T0] > 0, [s.streak, s.freezes, s.iced, s.log]);
  calm(p, n);
  await p.ctx.close();
});
// what else counts days: the first day an exam can be on, the last one with new lessons, the bars of the last 14 days
const dates = [
  ["2027-10-31T00:30:00+02:00", "2027-11-01"],
  ["2027-10-31T23:30:00+01:00", "2027-11-01"],
  ["2027-03-27T23:30:00+01:00", "2027-03-28"],
  ["2027-03-29T00:30:00+02:00", "2027-03-30"],
].map(([t, tomorrow]) => async (b) => {
  const p = await open(b, { ui, tz: "Europe/Berlin", now: t }),
    n = `Berlin, ${t.slice(0, 16)}`,
    last = new Date(Date.parse(tomorrow) + 18 * DAY).toISOString().slice(0, 10),
    ex = new Date(Date.parse(tomorrow) + 23 * DAY).toISOString().slice(0, 10);
  await p.go({ name: "plan" }, 400);
  const min = await p.evaluate(() => document.querySelector("#ana-exam-date").min);
  check(`${n}: an exam from tomorrow on`, min === tomorrow, [min, tomorrow]);
  await p.go({ name: "stats" }, 300);
  const B = await p.evaluate(() => [...document.querySelectorAll("#ana-screen [title]")].map((e) => (e.title.match(/\d{4}-\d\d-\d\d/) || [])[0]).filter(Boolean));
  check(`${n}: fourteen days, each of them once, up to today`, B.length === 14 && B.every((d, i) => Date.parse(d) === Date.parse(tomorrow) - (14 - i) * DAY), B);
  // 24 days to go, the last four of them without new lessons; with more than seven lessons a day there are new ones until the exam
  for (const open of [100, 491]) {
    await p.evaluate(
      ([ex, open]) => {
        const k = "ana:anatomia-v1";
        localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), best: Object.fromEntries(ALL_LESSONS.slice(open).map((l) => [l.id, 1])), plan: { ex, r: 4 } }));
      },
      [ex, open],
    );
    await p.home();
    await p.go({ name: "plan" }, 400);
    const x = await p.evaluate((d) => [document.querySelector("[data-exam-text]").textContent, fmtDay(d), _T("Jeden Tag neue Lektionen bis zur Prüfung.")], last);
    check(`${n}: the last day with new lessons, ${open} open`, x[0].includes(x[1]) === (open < 200) && x[0].includes(x[2]) === (open > 200), x);
  }
  calm(p, n);
  await p.ctx.close();
});

// a lesson played to its end; wrong: the first question on this structure gets a wrong answer
const play = async (p, id, wrong) => {
  await p.evaluate((id) => window.__anaQuiz(id), id);
  await p.waitForTimeout(350);
  for (let i = 0, q; i < 60 && (q = await p.evaluate(now)); i++) {
    const no = wrong && q.id === wrong;
    no && (wrong = null);
    await answer(p, q, !no);
    await press(p, "Weiter");
    await p.waitForTimeout(90);
  }
  await p.waitForSelector("[data-stars]", { state: "attached", timeout: 9000 });
};
const NEW = { ...GUEST, autoSay: !1, streak: 0, lastDay: null, xp: 0 };
const rounds = [
  async (b) => {
    const p = await open(b, { ui, tz: "Europe/Berlin", now: "2027-01-11T18:00:00+01:00", still: 1, state: NEW }),
      seen = () =>
        p.evaluate(() => {
          const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")),
            L = findLesson("oberarmmuskeln");
          return [L.items.map((i) => srsOf(s.srs, cardKey(L.id, i.id))).map((c) => c && `${c.box}/${c.due - dayNum()}`).join(" "), dueByDay(s, 2).join(), L.items.length];
        });
    for (const k of [1, 2, 3]) {
      await play(p, "oberarmmuskeln");
      const [r, due, n] = await seen();
      check(`a new lesson, round ${k} of the day: all its cards are due tomorrow`, r === Array(n).fill("1/1").join(" ") && due === `0,${n}`, [r, due]);
    }
    await p.go({ name: "stats" }, 300);
    const sure = await p.evaluate(() => [...document.querySelectorAll("#ana-screen .ana-body")].map((e) => e.innerText.replace(/\s+/g, " ").trim()).find((t) => t.endsWith(_T("Karten sicher im Langzeitgedächtnis")) && t.length < 99));
    check("and none of them counts as known for long", / 0 /.test(` ${sure.replace(/\D+/g, " ")} `), sure);
    calm(p, "a lesson three times a day");
    await p.ctx.close();
  },
  // a structure of two lessons: wrong at first, then right in the same round. The other lesson has it as known
  async (b) => {
    const p = await open(b, { ui, still: 1, state: NEW }),
      known = (errors) =>
        p.evaluate((errors) => {
          const s = JSON.parse(localStorage.getItem("ana:anatomia-v1"));
          return [s.srs["atl-1105-7/m-gastrocnemius"], Object.keys(s.errors), knownIn(errors ? { ...s, errors } : s, findLesson("unterschenkel")).has("gastro")];
        }, errors);
    await play(p, "atl-1105-7", "m-gastrocnemius");
    const [c, E, on] = await known(),
      off = (await known({ "atl-1105-7/m-gastrocnemius": { n: 1 } }))[2];
    check("wrong, then right on the same day: due tomorrow, no longer in the error book", c.box === 1 && c.wrong === 1 && !E.length, [c, E]);
    check("right the last time it was asked: known in another lesson; wrong the last time: not", on && !off, [on, off]);
    calm(p, "a structure of two lessons");
    await p.ctx.close();
  },
  // half an hour before midnight on the day with 25 hours, half an hour after it behind the one with 23: opened, then a lesson
  ...[["2027-10-31T23:30:00+01:00", "2027-10-30"], ["2027-03-29T00:30:00+02:00", "2027-03-28"]].map(([t, lastDay]) => async (b) => {
    const p = await open(b, { ui, tz: "Europe/Berlin", now: t, still: 1, state: { ...GUEST, autoSay: !1, streak: 20, bestStreak: 20, streakGift: 20, lastDay, freezes: 1, log: { [lastDay]: 50 } } });
    await p.waitForTimeout(400);
    const a = await saved(p);
    await play(p, "atl-1105-7");
    const z = await saved(p);
    check(`${t.slice(0, 16)}: the streak goes on, the Serien-Schutz stays`, a.streak === 20 && a.freezes === 1 && z.streak === 21 && z.freezes === 1 && !(z.iced || []).length, [a.streak, a.freezes, z.streak, z.freezes, z.iced]);
    calm(p, t);
    await p.ctx.close();
  }),
  // learnt in Tokyo on the 3rd, then it is the 2nd in Honolulu: the streak stays, and goes on two days later
  async (b) => {
    const n = "the date goes back by a day",
      F = { ...GUEST, autoSay: !1, bestStreak: 48, streakGift: 48, freezes: 0 };
    let s = { ...F, streak: 48, lastDay: "2027-02-03", log: { "2027-02-02": 50, "2027-02-03": 50 } };
    for (const [day, want, last] of [["02", 48, "2027-02-03"], ["03", 48, "2027-02-03"], ["04", 49, "2027-02-04"]]) {
      const p = await open(b, { ui, tz: "Pacific/Honolulu", now: `2027-02-${day}T12:00:00-10:00`, still: 1, state: s });
      await p.waitForTimeout(300);
      const live = await p.evaluate(() => liveStreak(JSON.parse(localStorage.getItem("ana:anatomia-v1"))));
      await play(p, "atl-1105-7");
      const z = await saved(p);
      check(`${n}: on the ${+day}th`, live === 48 && z.streak === want && z.lastDay === last, [live, z.streak, z.lastDay]);
      // (the Taler for the streak come once for each of its days, and the day's XP count as learnt)
      check(`${n}: the Taler and the XP of the ${+day}th`, !z.streakCoins && !!z.streakNote === (want > 48) && z.log[`2027-02-${day}`] > (s.log[`2027-02-${day}`] || 0) && !(z.xlog || {})[`2027-02-${day}`], [z.streakNote, z.log, z.xlog]);
      calm(p, n);
      (await p.ctx.close(), (s = { ...s, streak: z.streak, lastDay: z.lastDay, log: z.log }));
    }
  },
  // the page of a Serien-Schutz tells of yesterday: when it was not seen on its day, it does not come later on
  ...[["yesterday was covered", "2027-01-10", 1], ["the day before yesterday was covered, and its page was not seen then", "2027-01-09", 0]].map(([n, iced, want]) => async (b) => {
    const D = (k) => new Date(Date.parse("2027-01-11") - k * DAY).toISOString().slice(0, 10),
      p = await open(b, { ui, tz: "Europe/Berlin", now: "2027-01-11T18:00:00+01:00", still: 1, init: "window.__anaFlame = 1", state: { ...GUEST, autoSay: !1, streak: 6, bestStreak: 9, streakGift: 99, freezes: 1, lastDay: "2027-01-10", log: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(D).filter((v) => v !== iced).map((v) => [v, 50])), iced: [iced], iceNote: { days: 6, miss: 1, left: 1 }, week: { off: 1, t: 1 }, stepsOff: 1 } });
    await p.waitForTimeout(900);
    const at = await p.evaluate(() => (document.querySelector("[data-scene]") || { dataset: {} }).dataset.scene || ""),
      z = await saved(p);
    check(`${n}: ${want ? "the page tells it" : "no page, and nothing waits any more"}`, at === (want ? "iced" : "") && (want ? 1 : !z.iceNote) && z.streak === 6, [at, z.iceNote, z.streak]);
    calm(p, n);
    await p.ctx.close();
  }),
  // five flashcards: two of them not known at first, one of these not in the second round either
  async (b) => {
    const p = await open(b, { ui, still: 1, tz: "Europe/Berlin", now: "2027-01-11T18:00:00+01:00", state: { ...GUEST, autoSay: !1, streakGift: 5, lastDay: "2027-01-11" } }),
      a = await saved(p);
    await p.evaluate(() => {
      const L = findLesson("oberarmmuskeln");
      window.__anaGo({ name: "flash", title: L.title, color: L.color, dark: L.dark, cards: L.items.slice(0, 5).map((i) => ({ item: i, lesson: L, key: cardKey(L.id, i.id) })) });
    });
    await p.waitForTimeout(350);
    for (const ok of [1, 0, 1, 0, 1, 0, 1, 1]) {
      await press(p, "Umdrehen");
      await p.waitForTimeout(80);
      check("flashcards: a card is turned over and rated", await press(p, ok ? "Gewusst" : "Nochmal"));
      await p.waitForTimeout(80);
    }
    await p.waitForTimeout(500);
    const t = await p.evaluate(() => [[...document.querySelectorAll("#ana-screen .ana-body")].map((e) => e.innerText.replace(/\s+/g, " ").trim()).find((t) => t.endsWith(_T("im ersten Anlauf gewusst"))), _T("im ersten Anlauf gewusst")]),
      z = await saved(p);
    check("three of five cards known at once: 60 %", /^60\D/.test(t[0]), t);
    check("each card known in the end brings its XP and its Taler", z.xp - a.xp === 25 && z.coins - a.coins === 5, [z.xp - a.xp, z.coins - a.coins]);
    const B = Object.values(z.srs).map((c) => c.box).join();
    check("known only after another look: they come again tomorrow like the others", B === "1,1,1,1,1", B);
    calm(p, "flashcards");
    await p.ctx.close();
  },
  // an exam and a mock exam of the Physikum-Training, handed in without an answer and with a wrong one; late: its time runs out
  ...[["exam", 0], ["exam", 1], ["exam", 0, 1], ["exam", 1, 1], ["phys", 0], ["phys", 1]].map(([k, one, late]) => async (b) => {
    const t0 = Date.parse("2027-01-11T18:00:00+01:00"),
      p = await open(b, { ui, still: 1, tz: "Europe/Berlin", now: t0, state: { ...GUEST, autoSay: !1, streakGift: 5, lastDay: "2027-01-10" } }),
      a = await saved(p),
      n = `${k === "exam" ? "an exam" : "a mock exam"} ${one ? "with one wrong answer" : "without an answer"}${late ? ", the time is up" : ""}`;
    if (k === "exam") (await p.go({ name: "examsetup" }), await press(p, "Prüfung starten"));
    else (await p.go({ name: "phys" }, 300), await p.waitForSelector("[data-phys-exam]", { timeout: 20000 }), await tap(p, "[data-phys-exam]"));
    await p.waitForTimeout(400);
    // (the first question with answers to choose from)
    for (let i = 0; one && i < 15; i++) {
      if (await p.evaluate(() => ((o) => !!o && ([...o.parentElement.children].find((x) => x !== o).click(), !0))(document.querySelector('[data-ok="1"]')))) break;
      await press(p, "Weiter");
      await p.waitForTimeout(80);
    }
    await p.waitForTimeout(80);
    if (late) (await clock(p, t0 + 36e5), await p.waitForTimeout(1500));
    else {
      await tap(p, "[data-exam-overview],[data-phys-overview]");
      await p.waitForTimeout(150);
      await press(p, "Trotzdem abgeben");
    }
    await p.waitForTimeout(500);
    const z = await saved(p),
      X = (k === "exam" ? z.exams : z.physX) || [];
    check(`${n}: it is handed in, nothing right`, X.length === 1 && !(k === "exam" ? X[0].correct : X[0].c), X);
    check(
      one ? `${n}: the day counts for the streak` : `${n}: no day of the streak, no Taler for one`,
      one ? z.streak === a.streak + 1 && z.lastDay === "2027-01-11" && z.coins > a.coins : z.streak === a.streak && z.lastDay === a.lastDay && z.coins === a.coins && !z.streakNote && !Object.keys(z.log || {}).length,
      [a.streak, z.streak, a.lastDay, z.lastDay, z.coins - a.coins, z.streakNote, z.log],
    );
    calm(p, n);
    await p.ctx.close();
  }),
];
(async () => {
  const b = await start(),
    all = { cards, clock: [...days, ...wrong, ...dates], rounds };
  await pool(
    Object.keys(all).flatMap((k) => (!PART || PART === k ? all[k] : [])),
    4,
    async (f, i) => {
      try {
        await f(b);
      } catch (e) {
        check(`part ${i}`, !1, String((e && e.stack) || e).slice(0, 600));
      }
    },
  );
  await end(b);
})();
