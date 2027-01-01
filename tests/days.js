// days and reviews: a card goes on only when it is new or due, a new day begins at midnight where the learner is, "yesterday" is right
// on the days the clocks change, too (the streak, its Serien-Schutz), the flashcards tell what was known in their first round, and an
// exam handed in without a single answer is no day of the streak. node days.js [cards|clock|rounds]
const { LANGS, GUEST, open, start, check, end, pool, now, tap, press, answer } = require("./lib.js");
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
  // (24 days to go, the last four of them without new lessons)
  await p.evaluate((ex) => {
    const k = "ana:anatomia-v1";
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), plan: { ex, r: 4 } }));
  }, ex);
  await p.home();
  await p.go({ name: "plan" }, 400);
  const x = await p.evaluate((d) => [document.querySelector("[data-exam-text]").textContent, fmtDay(d)], last);
  check(`${n}: the last day with new lessons`, x[0].includes(x[1]), x);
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
    all = { cards, clock: [...days, ...dates], rounds };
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
