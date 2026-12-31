// the page before iOS's question about notifications (iPhone app, RemindHint), the switch for the small questions and how many of
// them come: iOS never asks before the page, the page comes once and at the right moment, without the questions the reminders stay as
// many as they were, and no day has two questions, whatever is changed in the settings. node hint.js [looks|flow|days]
// PIC=folder: pictures
const { LANGS, D, open, start, check, end, pool, rich, lessonsOf, look, now, press, answer } = require("./lib.js");
const PART = process.argv[2] || "";
// an iPhone that answers as Reminders.swift does. ios: what it says about notifications ("ask": not asked yet; late: it says nothing
// before says() lets it), asks: how often iOS has asked, sent: what the page has told it; dead: without Live Activities
const phone = (o) => {
  Object.assign(window, { __anaRemind: 9, ios: o.ios || "ask", asks: 0, sent: [] }, o.w || {});
  const tell = () => o.late || setTimeout(() => window.__anaRemindStatus && window.__anaRemindStatus({ auth: window.ios, live: !o.dead, auto: !0, plan: !0 }), 30),
    on = (t) => {
      const m = JSON.parse(t);
      window.sent.push(m);
      window.ios === "ask" && ((m.type === "plan" && m.on && m.ask) || m.type === "test") ? window.asks++ : tell();
    };
  window.says = (x) => ((o.late = 0), (window.ios = x), tell());
  window.webkit = { messageHandlers: new Proxy({}, { get: (x, n) => (typeof n === "string" ? { postMessage: (t) => n === "reminders" && on(t) } : void 0), has: () => !0 }) };
};
const HINT = "[data-remind-hint]",
  GO = "[data-hint-go]",
  is = (p, s) => p.evaluate((s) => !!document.querySelector(s), s),
  asked = (p) => p.evaluate(() => [window.asks, window.sent.filter((m) => m.type === "plan").map((m) => m.ask)]),
  // does it come within a while?
  comes = (p, s = HINT, ms = 4000) => p.waitForSelector(s, { timeout: ms }).then(
    () => !0,
    () => !1,
  );

// what the page and the settings look like
async function looks(b, L) {
  const J = LANGS.flatMap((ui) => [[ui, 320, 568], [ui, 375, 647], [ui, 390, 760, 1], [ui, 834, 1112]]);
  await pool(J, 3, async ([ui, w, h, dark]) => {
    const p = await open(b, { ui, w, h, dark, dpr: process.env.PIC ? 2 : 1, state: rich(L), init: phone, arg: {} }),
      n = `${ui} ${w}`;
    try {
      check(`${n}: it comes`, await comes(p, HINT, 9000));
      await p.waitForTimeout(800);
      const r = await p.evaluate(look),
        g = await p.evaluate(([GO]) => [document.querySelector(GO).getBoundingClientRect().bottom - innerHeight, document.documentElement.scrollHeight - innerHeight, [...document.querySelectorAll("[data-hint]")].map((e) => e.dataset.hint).join()], [GO]);
      check(`${n}: no forms or placeholders left`, !r.forms.length, r.forms);
      check(`${n}: nothing cut off, not wider than the screen`, !r.cut.length && r.over <= 0, [r.over, r.cut]);
      check(`${n}: all of it in view`, g[0] <= 0 && g[1] <= 0, g);
      check(`${n}: the three kinds`, g[2] === "remind,live,quiz", g[2]);
      await p.shot(`hint-${ui}-${w}`);
      await p.evaluate(() => window.says("on"));
      for (const on of [1, 0]) {
        await p.go({ name: "settings" });
        await p.evaluate((on) => {
          const e = document.querySelector("[data-remind-quiz]"),
            s = e.querySelector('[role="switch"]');
          (s.getAttribute("aria-checked") === "true") !== !!on && s.click();
          e.scrollIntoView({ block: "center" });
        }, on);
        await p.waitForTimeout(200);
        const q = await p.evaluate(look);
        check(`${n}: the switch ${on ? "on" : "off"}: nothing cut off, no forms left`, !q.cut.length && !q.forms.length && q.over <= 0, [q.over, q.forms, q.cut]);
        await p.shot(`switch-${on ? "on" : "off"}-${ui}-${w}`);
      }
      const miss = await p.evaluate(() => [...(window.__i18nMiss || [])]);
      check(`${n}: every text has a translation, no errors, no file missing`, !miss.length && !p.err.length && !p.miss.length, [miss.slice(0, 5), p.err.slice(0, 2), p.miss.slice(0, 3)]);
    } catch (e) {
      check(n, !1, String(e).slice(0, 300));
    }
    await p.ctx.close();
  });
}

// when it comes, and that iOS asks only after it
async function flow(b, L) {
  const ONCE = { tut: 1, level: "alle", needAccount: 0, guest: { d: D }, xp: 0, coins: 0, streak: 0, best: {}, srs: {}, log: {}, lastDay: null },
    T = [
      [
        "after the first lesson",
        async (p, n) => {
          await p.waitForTimeout(1500);
          check(`${n}: not before anything is learnt`, !(await is(p, HINT)) && (await asked(p))[0] === 0);
          await p.evaluate(() => window.__anaQuiz(nextOf(REM.s).lesson.id));
          await p.waitForTimeout(500);
          for (let i = 0, q; i < 40 && (q = await p.evaluate(now)); i++) {
            if (await press(p, "Weiter", "Fertig", "Ergebnis ansehen")) {
              await p.waitForTimeout(260);
              continue;
            }
            await answer(p, q, 1);
          }
          await p.waitForSelector("[data-stars]", { state: "attached", timeout: 9000 });
          await p.waitForTimeout(900);
          let [k, A] = await asked(p);
          check(`${n}: on the result iOS has not asked`, k === 0 && A.length > 0 && !A.includes(!0) && !(await is(p, HINT)), [k, A]);
          // on to the next lesson: the day's flame and a new level come first
          await press(p, "Nächste Lektion") || (await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent.startsWith(_T("Nächste Lektion"))).click()));
          const way = [];
          for (let i = 0; i < 80 && !(await is(p, HINT)); i++) {
            const x = await p.evaluate(() => {
              const e = document.querySelector("[data-flame-go],[data-scene-go]");
              return e && +getComputedStyle(e).opacity > 0.95 ? (e.click(), e.dataset.flameGo ? "flame" : "scene") : e ? "" : REM.at;
            });
            x && way[way.length - 1] !== x && way.push(x);
            await p.waitForTimeout(200);
          }
          check(`${n}: it comes after the day's flame, before the next lesson`, (await is(p, HINT)) && way[0] === "flame" && !way.includes("learn"), way);
          [k, A] = await asked(p);
          check(`${n}: until then iOS has not asked`, k === 0 && !A.includes(!0), [k, A]);
          await p.waitForTimeout(700);
          await p.click(GO);
          await p.waitForTimeout(900);
          [k, A] = await asked(p);
          check(`${n}: the button makes iOS ask, over this page`, k >= 1 && A[A.length - 1] === !0 && (await is(p, HINT)), [k, A]);
          await p.evaluate(() => window.says("on"));
          await p.waitForTimeout(500);
          check(`${n}: answered: on to the next lesson`, !(await is(p, HINT)) && (await p.evaluate(() => REM.at)) === "learn");
          await p.go({ name: "home", tab: "learn" }, 1500);
          check(`${n}: it does not come again`, !(await is(p, HINT)));
        },
        { state: ONCE, w: { __anaFlame: 1 } },
      ],
      [
        "on the menu, learnt on another device",
        async (p, n) => {
          check(`${n}: it comes`, (await comes(p)) && (await asked(p))[0] === 0);
          await p.waitForTimeout(600);
          await p.click(GO);
          await p.waitForTimeout(700);
          check(`${n}: then iOS asks`, (await asked(p))[0] >= 1);
          await p.evaluate(() => window.says("denied"));
          await p.waitForTimeout(400);
          check(`${n}: a no leads on, too`, (await p.evaluate(() => REM.at)) === "home");
          await p.go({ name: "stats" });
          await p.go({ name: "home" }, 1300);
          check(`${n}: and it stays away`, !(await is(p, HINT)));
          check(`${n}: kept on the device only`, await p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1")).remindHint === 1 && ["remindHint", "remindQuiz"].every((k) => SYNC_LOCAL.includes(k) && !(k in syncPick({ ...REM.s, [k]: 1 })))));
        },
      ],
      [
        "a second tap leads on without an answer",
        async (p, n) => {
          await comes(p);
          await p.waitForTimeout(600);
          await p.click(GO);
          await p.waitForTimeout(500);
          await p.click(GO);
          await p.waitForTimeout(300);
          check(n, (await p.evaluate(() => REM.at)) === "home");
        },
      ],
      ...[
        ["allowed already", { ios: "on" }],
        ["forbidden already", { ios: "denied" }],
        ["reminders switched off", {}, { remind: !1 }],
        ["seen before: iOS asks by itself", {}, { remindHint: 1 }, 1],
        ["nothing learnt", {}, { lastDay: null, log: {}, best: {}, streak: 0 }],
      ].map(([n, a, s, k = 0]) => [
        n,
        async (p) => {
          await p.waitForTimeout(2200);
          const [q] = await asked(p);
          check(`it stays away: ${n}`, !(await is(p, HINT)) && (k ? q >= 1 : q === 0), q);
        },
        { ...a, more: s },
      ]),
      [
        "in a lesson",
        async (p, n) => {
          await p.go({ name: "learn", lessonId: "oberarmmuskeln" });
          await p.evaluate(() => window.says("ask"));
          await p.waitForTimeout(1500);
          check(`${n}: not there`, !(await is(p, HINT)));
          await p.go({ name: "home" }, 0);
          check(`${n}: but on the menu after it`, await comes(p));
        },
        { late: 1 },
      ],
      [
        "a dialog is open",
        async (p, n) => {
          const A = "[data-account-dialog]";
          check(`${n}: the word on an account is there`, await is(p, A));
          await p.waitForTimeout(1600);
          check(`${n}: it does not come over it`, !(await is(p, HINT)) && (await is(p, A)));
          await p.click("[data-dialog-later]");
          await p.waitForTimeout(1300);
          check(`${n}: nor right after it`, !(await is(p, HINT)));
          await p.go({ name: "stats" });
          await p.go({ name: "home" }, 0);
          check(`${n}: but the next time`, await comes(p));
        },
        { more: { needAccount: 0, guest: { d: D - 9, pop: D - 5, off: D } }, w: { __anaFirst: 1 } },
      ],
      [
        "the example in the settings",
        async (p, n) => {
          await p.go({ name: "settings" }, 600);
          await p.evaluate(() => document.querySelector('[data-remind-btn="test"]').click());
          check(`${n}: the page goes before it`, (await comes(p)) && (await asked(p))[0] === 0 && !(await p.evaluate(() => window.sent.some((m) => m.type === "test"))));
          await p.waitForTimeout(500);
          await p.click(GO);
          await p.waitForTimeout(700);
          check(`${n}: then iOS asks`, (await asked(p))[0] >= 1);
          await p.evaluate(() => window.says("on"));
          await p.waitForTimeout(600);
          const r = await p.evaluate(() => {
            const c = document.querySelector("[data-remind-card]").getBoundingClientRect();
            return [REM.at, window.sent.filter((m) => m.type === "test").length, c.top < innerHeight && c.bottom > 0];
          });
          check(`${n}: back in the settings, and the example comes`, r[0] === "settings" && r[1] === 1 && r[2], r);
        },
        { more: { lastDay: null, log: {}, best: {}, streak: 0 } },
      ],
      [
        "without Live Activities",
        async (p, n) => {
          await comes(p);
          check(n, (await p.evaluate(() => [...document.querySelectorAll("[data-hint]")].map((e) => e.dataset.hint).join())) === "remind,warn,quiz");
        },
        { dead: 1 },
      ],
      [
        "the switch",
        async (p, n) => {
          const last = () => p.evaluate(() => window.sent.filter((m) => m.type === "plan").pop()),
            flip = async () => {
              await p.evaluate(() => document.querySelector('[data-remind-quiz] [role="switch"]').click());
              await p.waitForTimeout(650);
              return last();
            };
          await p.go({ name: "settings" }, 700);
          const a = await last(),
            c = await flip(),
            d = await flip(),
            q = (P) => P.items.filter((x) => x.quiz || x.kind === "mini").length;
          check(`${n}: questions, none, questions again`, q(a) > 0 && q(c) === 0 && q(d) === q(a), [q(a), q(c), q(d)]);
          check(`${n}: as many reminders at the same times without them`, JSON.stringify(a.items.map((x) => x.at)) === JSON.stringify(c.items.map((x) => x.at)));
        },
        // (a streak that lasts over the whole plan)
        { ios: "on", more: { freezes: 40 } },
      ],
    ];
  await pool(T, 3, async ([n, f, o = {}]) => {
    const p = await open(b, { state: o.state || { ...rich(L), ...(o.more || {}) }, init: phone, arg: o });
    try {
      await f(p, n);
      check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2));
    } catch (e) {
      check(n, !1, String(e).slice(0, 300));
    }
    await p.ctx.close();
  });
  // the web page: there is no iPhone app, nothing comes
  const p = await open(b, { state: rich(L) });
  await p.waitForTimeout(1500);
  check("not in the browser", !(await is(p, HINT)));
  await p.ctx.close();
}

// some months of life with the app, in the page: plans several times a day, each in place of the one before, and now and then another
// setting. keep: with what the page remembers of its questions
const life = ([keep, off, seed]) => {
  const Real = Date,
    base = JSON.parse(localStorage.getItem("ana:anatomia-v1"));
  let T = new Real(2027, 0, 11, 6, 30).getTime(),
    r = seed,
    plan = null;
  class Now extends Real {
    constructor(...a) {
      a.length ? super(...a) : super(T);
    }
    static now() {
      return T;
    }
  }
  window.Date = Now;
  Object.assign(window, { __anaRemind: 9, webkit: { messageHandlers: { reminders: { postMessage: (t) => (plan = JSON.parse(t)) } } } });
  localStorage.removeItem("ana:remquiz");
  const rnd = (n) => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0), (r >>> 8) % n),
    // the usual time: none, morning, about noon, afternoon, evening
    HAB = [null, 460, 690, 790, 905, 1000, 1170],
    came = {},
    facts = new Set(),
    // (no cards due: those would come instead of the question)
    s = { ...base, freezes: 0, log: {}, srs: Object.fromEntries(Object.entries(base.srs).map(([k, v]) => [k, { ...v, due: 1e5 }])), remindQuiz: off ? !1 : !0 };
  let n = 0,
    asks = 0;
  for (let d = 0; d < 90; d++) {
    const day = new Real(2027, 0, 11 + d),
      at = (m) => new Real(day.getFullYear(), day.getMonth(), day.getDate(), 0, m).getTime();
    // the lesson of the day before was done late: the streak goes on, today's is open
    Object.assign(s, { streak: 5 + d, lastDay: calStr(new Real(2027, 0, 10 + d)) });
    if (d % 9 === 0) {
      const h = HAB[rnd(HAB.length)];
      s.remAt = h == null ? [] : Array(6).fill(h);
    }
    for (const m of [400 + rnd(200), 640 + rnd(100), 755 + rnd(40), 800 + rnd(80), 900 + rnd(200), 1130 + rnd(200)]) {
      // what has come since the plan before
      const t = at(m);
      for (const x of (plan || { items: [] }).items) {
        if (x.at <= T || x.at > t) continue;
        n++;
        if (x.quiz) came[x.quiz.id] = (came[x.quiz.id] || 0) + 1;
        else if (x.pic.startsWith("quiz-")) (facts.add(x.title), (asks += x.body.includes("?")));
      }
      T = t;
      keep || localStorage.removeItem("ana:remquiz");
      rnd(3) === 0 && (s.remindK = [null, "soft", "mid"][rnd(3)]);
      remPost({ ...s }, !0);
    }
  }
  window.Date = Real;
  return { n, days: Object.keys(came).length, most: Math.max(0, ...Object.values(came)), twice: Object.values(came).filter((x) => x > 1).length, facts: facts.size, asks };
};
async function days(b, L) {
  const p = await open(b, { state: rich(L) });
  await p.go({ name: "stats" });
  const run = async (n, keep, off) => {
      const R = [];
      for (let x = 1; x <= n; x++) R.push(await p.evaluate(life, [keep, off, x * 7919]));
      return R;
    },
    on = await run(4, 1, 0),
    off = await run(2, 1, 1),
    old = await run(4, 0, 0),
    sum = (R, k) => R.reduce((a, x) => a + x[k], 0);
  check("a day has one question at most", on.every((x) => x.most === 1), on);
  check("they still come about every third day", on.every((x) => x.days >= 15 && x.days <= 32), on.map((x) => x.days));
  check("(this finds a second one when the page does not remember the first)", sum(old, "twice") > 0, old);
  check("switched off, none comes", off.every((x) => x.most === 0) && sum(off, "n") > 500, off);
  check("nor a fact that asks something", sum(off, "asks") === 0 && sum(on, "asks") > 0, [sum(off, "asks"), sum(on, "asks")]);
  const N = await p.evaluate(() => [REM_TX.fact.length, REM_TX.fact.filter((x) => !x[1].includes("?")).length]);
  check("every fact has its turn", Math.max(...on.map((x) => x.facts)) === N[0] && Math.max(...off.map((x) => x.facts)) === N[1] && N[1] >= 5, [on.map((x) => x.facts), off.map((x) => x.facts), N]);
  console.log("days with a question", on.map((x) => x.days).join(), "of 90; without the memory", sum(old, "twice"), "days with two");
  check("no errors", !p.err.length, p.err.slice(0, 2));
  await p.ctx.close();
}
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  if (!PART || PART === "days") await days(b, L);
  if (!PART || PART === "flow") await flow(b, L);
  if (!PART || PART === "looks") await looks(b, L);
  await end(b);
})();
