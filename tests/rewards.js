// the pages that came with the chests, each in the state it is for and in every language, small and light, smaller still and dark: the
// gift at the start, the first steps, what is near, the chests (pages, films, shop), the week's goal, the time to learn, the Taler of the
// week, a joint challenge, the picture to share. Nothing is cut off, left over or without a translation, and nothing fails.
// node tests/rewards.js [start|chest|film|week|time|prize|team|share]; PIC=folder: also a picture of each
const { LANGS: L0, GUEST, open, server, start, check, end, pool, look, shut, ymd } = require("./lib.js");
const PART = process.argv[2] || "",
  // German first: what is cut off there on purpose may be in the others, too
  LANGS = L0.includes("de") ? L0 : ["de", ...L0],
  SIZES = [["small", { w: 360, h: 640 }], ["tiny", { w: 320, h: 568, dark: 1 }]],
  // a Wednesday; its week began on the 11th
  WED = "2027-01-13T12:00:00",
  day = (d) => `2027-01-${String(d).padStart(2, "0")}`,
  log = (...D) => Object.fromEntries(D.map((d) => [day(d), 60])),
  // the whole progress of the running app, and what its films do: t a second, or none
  put = ([x, t]) => {
    ((window.__anaFlame = t == null ? 0 : 1), (window.__scT = t == null ? null : t), (window.__flameT = t == null ? null : t));
    const el = document.getElementById("ana-screen"),
      find = (y) => {
        for (; y; y = y.sibling) {
          if (y.type && y.type.name === "AnatomiaApp") return y;
          const z = find(y.child);
          if (z) return z;
        }
        return null;
      };
    let f = el[Object.keys(el).find((k) => k.startsWith("__reactFiber"))];
    while (f.return) f = f.return;
    find(f.stateNode.current).memoizedState.queue.dispatch(() => fixProgress(x));
  },
  // the words with which a chest holds what is wanted
  words = () => {
    const W = {},
      find = (k, id, f, had = []) => {
        for (let i = 0; i < 30000; i++) if (f(chestRead(chestRoll(id, "s" + i, had)))) return void (W[k] = "s" + i);
      },
      win = (g) => (g.o ? SHOP.find((q) => q.id === g.o).win : -1),
      help = (g) => Object.keys(CHEST_HELP).find((k) => g[k]);
    [0, 1, 2, 3].forEach((k) => find("plain" + k, ID(k), (g) => win(g) < 0 && !help(g)));
    [0, 1, 2].forEach((w) => find("win" + w, ID(2), (g) => win(g) === w && help(g)));
    Object.keys(CHEST_HELP).forEach((h, i) => find("help" + i, ID(1), (g) => win(g) < 0 && help(g) === h));
    W.all = SHOP.filter((q) => q.win != null).map((q) => q.id);
    find("full", ID(3), (g) => g.x > 300, W.all);
    return W;
  },
  ID = (k) => `s/${day(13)}/${k}/5`,
  S = (o) => ({ ...GUEST, coins: 340, xp: 2400, streak: 12, bestStreak: 15, lastDay: day(13), log: log(8, 9, 10, 11, 12, 13), lessonLog: {}, best: { "gl-lage": 1 }, figOk: 1, stepsOff: 1, plan: { off: 1 }, week: { off: 1 }, salt: "s0", chests: {}, ...o }),
  H = { name: "home", tab: "learn" },
  P = { name: "home", tab: "practice" },
  C = (...L) => Object.fromEntries(L.map((k) => [k, 0])),
  DAY = { day: day(13), ids: ["e-lesson", "m-run", "h-lessons"], n: { lessons: 1, best: 6 }, got: [], left: 0, seen: [] },
  DC = [`d/${day(13)}/0/e-lesson`, `d/${day(13)}/1/m-run`, `d/${day(13)}/2/h-lessons`, `d/${day(13)}/3`],
  // (new: a result page has not shown them yet)
  done = (k, more = [], fresh) => ({ daily: { ...DAY, done: DAY.ids.slice(0, k), seen: fresh ? [] : DAY.ids.slice(0, k) }, chests: C(...DC.slice(0, k === 3 ? 4 : k), ...more) }),
  RES = { name: "result", kind: "quiz", lessonId: "gl-lage", pct: 1, xpGain: 120, coins: 60, color: "#E4574C", dark: "#B23B32", wrong: [] },
  NEW = { ...GUEST, guest: { d: 20000, off: 30000, pop: 30000 }, iceGift: 1, tutGift: 1, coins: 150, freezes: 1, xp: 0, streak: 0, lastDay: null, remindHint: 9 },
  click = (q) => `document.querySelector(${JSON.stringify(q)}).click()`,
  // (the page's clock stands still)
  wait = (q) => `new Promise((f) => { let n = 0; const g = () => (document.querySelector(${JSON.stringify(q)}) || n++ > 80 ? f() : setTimeout(g, 60)); g(); })`,
  end_ = 30;

// name, progress, where to, what must be there, and: js (then), t (films: at that second), ms (how long it takes)
const PAGES = {
  start: [
    ["gift", { ...NEW, tut: undefined, coins: 0, tutGift: 0 }, { name: "tut", step: 6 }, "[data-tut-gift]"],
    ["first steps, closed", NEW, H, "[data-steps]"],
    ["first steps, open", NEW, H, "[data-steps-off]", { js: click("[data-steps-head]") }],
    ["what is near", S(), H, "[data-near]"],
    ["result: what it brought, what is near", S(), RES, "[data-round-coins]", { ms: 900 }],
    ["result: the topic is open", S(), { name: "result", kind: "test", unitId: "g-sprache", pct: 0.9, passed: true, opened: 5, xpGain: 160, coins: 100, color: "#E4574C", dark: "#B23B32", wrong: [] }, "[data-round-coins]", { ms: 900 }],
    ["result: one lesson is open", S(), { name: "result", kind: "test", unitId: "g-sprache", pct: 0.9, passed: true, opened: 1, xpGain: 160, coins: 100, color: "#E4574C", dark: "#B23B32", wrong: [] }, "[data-round-coins]", { ms: 900 }],
  ],
  chest: [
    ["challenges, none done", S({ daily: { ...DAY, done: [] } }), P, "[data-daily]"],
    ["challenges, one chest", S(done(1)), P, "[data-daily-row=open]"],
    ["challenges, all chests and others", S(done(3, [ID(1), `w/${day(4)}/2`, `f//1`])), P, "[data-daily-row=open]"],
    ["challenges, explained", S(done(1)), P, "[data-chest-odds-open]", { js: click("[data-daily] [aria-expanded]") }],
    ["what can be in them", S(done(1)), P, "[data-chest-sheet]", { js: `${click("[data-daily] [aria-expanded]")}; setTimeout(() => ${click("[data-chest-odds-open]")}, 150)`, ms: 900 }],
    ["start page, one chest", S(done(1)), H, "[data-daily-tile]"],
    ["start page, chests", S(done(2)), H, "[data-daily-tile]"],
    ["result with a chest", S(done(1, [], 1)), RES, "[data-daily-banner]", { ms: 900 }],
    ["result with all four", S(done(3, [], 1)), RES, "[data-daily-banner]", { ms: 900 }],
    ["the streak's page", S(), { name: "streak" }, "[data-flame],canvas,#ana-screen"],
    ["the streak's page, a new one", S({ streak: 1, bestStreak: 1, log: log(13) }), { name: "streak" }, "#ana-screen"],
    ...["Kopf", "Gesicht", "Hals", "In der Hand", "Auf dem Rücken", "Kleidung", "Schuhe"].map((c) => [`shop, ${c}`, S({ owned: ["av-viking", "av-cape"] }), { name: "shop", tab: "Avatar" }, "[data-shopcat]", { js: `(document.querySelector('[data-shopcat="${c}"]') || document.querySelector("[data-shopcat]")).click()`, ms: 700 }]),
  ],
  film: (W) => [
    ...[0, 1, 2, 3].map((k) => [`chest ${k}, closed`, S({ salt: W["plain" + k], chests: C(ID(k)) }), { name: "chest", ids: [ID(k)] }, "[data-sc=hint]", { t: 1.05, ms: 900 }]),
    ...[0, 1, 2, 3].map((k) => [`chest ${k}`, S({ salt: W["plain" + k], chests: C(ID(k)) }), { name: "chest", ids: [ID(k)] }, "[data-chest-won]", { t: end_, ms: 900 }]),
    ...[0, 1, 2].map((w) => [`a piece of clothing, rarity ${w}, and a help`, S({ salt: W["win" + w], chests: C(ID(2), ID(0)) }), { name: "chest", ids: [ID(2), ID(0)] }, "[data-chest-piece]", { t: end_, ms: 900 }]),
    ...[0, 1, 2, 3].map((h) => [`help ${h}`, S({ salt: W["help" + h], chests: C(ID(1)) }), { name: "chest", ids: [ID(1)] }, "[data-chest-won]", { t: end_, ms: 900 }]),
    ["all pieces found", S({ salt: W.full, owned: W.all, chests: C(ID(3)) }), { name: "chest", ids: [ID(3)] }, "[data-chest-won]", { t: end_, ms: 900 }],
    ...[DC[0], DC[3], `w/${day(4)}/1`, `w/${day(4)}/0/p`, `t/${day(12)}/2/x`, "f//1"].map((id) => [`what for: ${id}`, S({ salt: "s3", chests: C(id) }), { name: "chest", ids: [id] }, "[data-chest-won]", { t: end_, ms: 900 }]),
    // (the day's note lies in the progress until the page is left)
    ["a day of the streak with a chest", S({ streak: 5, streakNote: { days: 5, daily: 20, chests: [ID(1)] }, chests: C(ID(1)) }), { name: "flame", next: { name: "home" } }, "[data-flame-page]", { t: end_, ms: 900 }],
    ["a day of the streak with two", S({ streak: 50, streakNote: { days: 50, daily: 50, chests: [ID(1), ID(3)] }, chests: C(ID(1), ID(3)) }), { name: "flame", next: { name: "home" } }, "[data-flame-page]", { t: end_, ms: 900 }],
    ["a day before the next chest", S({ streak: 4, streakNote: { days: 4, daily: 10, chests: [] } }), { name: "flame", next: { name: "home" } }, "[data-flame-page]", { t: end_, ms: 900 }],
    ["some days before it", S({ streak: 12, streakNote: { days: 12, daily: 30, chests: [] } }), { name: "flame", next: { name: "home" } }, "[data-flame-page]", { t: end_, ms: 900 }],
  ],
  week: (() => {
    const run = { days: 4, lessons: 8, since: "2026-12-28", t: 1 },
      LW = (D, n) => ({ log: { ...log(...D), ...log(12, 13) }, lessonLog: Object.fromEntries([...D.map((d) => [day(d), n]), [day(12), 2], [day(13), 1]]) }),
      W = { name: "week" };
    return [
      ["start page, a goal is offered", S({ week: null, best: { "gl-lage": 1, "gl-ebenen": 1, "gl-bewegung": 1 } }), H, "[data-week-hint]"],
      ["start page, a goal runs", S({ ...LW([], 0), week: run, weekSeen: day(11) }), H, "[data-week-card]"],
      ["start page, last week reached", S({ ...LW([4, 5, 7, 9], 3), week: run }), H, "[data-week-result]"],
      ["start page, last week in part", S({ ...LW([4, 5], 1), week: run }), H, "[data-week-result]"],
      ["start page, last week a pause", S({ ...LW([], 1), week: run }), H, "[data-week-result]"],
      ["its page, new", NEW, W, "[data-week-page]"],
      ["its page, own weeks", S({ ...LW([4, 5, 7], 3), week: null }), W, "[data-week-page]"],
      ["its page, with an exam", S({ ...LW([4, 5, 7], 3), week: null, plan: { ex: "2027-03-20", r: 4 } }), W, "[data-week-page]"],
      ["its page, running", S({ ...LW([], 0), week: run, weekSeen: day(11) }), W, "[data-week-page]"],
      ["its page, reached", S({ log: log(11, 12, 13), lessonLog: { [day(11)]: 9 }, week: { ...run, days: 3 }, weekSeen: day(11) }), W, "[data-week-page]"],
      ["its page, all seven days", S({ ...LW([], 0), week: run, weekSeen: day(11) }), W, "[data-week-page]", { js: click("[data-week-day='7']") }],
    ];
  })(),
  time: [
    ["when, new", S(), { name: "when" }, "[data-remind-when]"],
    ["when, in the morning", S(), { name: "when" }, "[data-remind-when]", { js: click('[data-when="480"]') }],
    ["when, with a habit", S({ remAt: [1030, 1035, 1040, 1033, 1036] }), { name: "when" }, "[data-remind-when]"],
    ["settings, no time", S(), { name: "settings" }, "[data-remind-card]", { js: `document.querySelector("[data-remind-card]").scrollIntoView({ block: "center" })` }],
    ["settings, a time", S({ remindTime: 1140 }), { name: "settings" }, "[data-remind-card]", { js: `document.querySelector("[data-remind-card]").scrollIntoView({ block: "center" })` }],
    ["before iOS asks, a time", S({ remindTime: 1140 }), { name: "remind" }, "[data-remind-hint]"],
    ["settings, the vibrations to try", S(), { name: "settings" }, '[data-vibe-try="chest3"]', { js: `document.querySelector('[data-vibe-try="chest3"]').scrollIntoView({ block: "center" })` }],
  ],
};
// the iPhone app with reminders that are not allowed yet
const iphone = () => {
  window.__anaRemind = 9;
  window.webkit = { messageHandlers: new Proxy({}, { get: (x, n) => (typeof n === "string" ? { postMessage: () => n === "reminders" && setTimeout(() => window.__anaRemindStatus && window.__anaRemindStatus({ auth: "ask", live: true, auto: true, plan: true }), 30) } : void 0), has: () => !0 }) };
};
const res = {};
// one page on show, looked at; the texts without a translation are collected by the app
const see = async (p, part, ui, size, name, q, ms = 450) => {
  await p.waitForTimeout(ms);
  const r = await p.evaluate(look);
  ((r.err = p.err.splice(0)), (r.miss = p.miss.splice(0)), (r.q = !!(await p.$(q))));
  // (the days on the streak's page roll in behind an edge)
  r.cut = r.cut.filter((x) => !/^\d$/.test(x));
  r.tx = await p.evaluate(() => [...(window.__i18nMiss || [])].splice(0));
  (((res[part] = res[part] || {})[name] = res[part][name] || {})[`${ui} ${size}`] = r);
  await p.shot(`${part}-${name.replace(/[^\p{L}\d]+/gu, "_")}-${size}-${ui}`);
};
const walk = async (b, part, ui, size, o) => {
  const p = await open(b, { ui, state: S(), now: WED, init: part === "time" ? iphone : undefined, ...o }),
    L = typeof PAGES[part] == "function" ? PAGES[part](await p.evaluate(`(${words})()`.replace("() => {", `() => { const ID = (k) => \`s/${day(13)}/\${k}/5\`;`))) : PAGES[part];
  for (const [name, state, go, q, { js, t, ms } = {}] of L) {
    try {
      // (away from the page before, so that nothing of it stays)
      await p.evaluate(() => window.__anaGo({ name: "stats" }));
      await p.evaluate(put, [state, t]);
      await p.go(go, 250);
      await p.evaluate(wait(js ? "#ana-screen button" : q));
      if (js) (await p.evaluate(js), await p.evaluate(wait(q)));
      await see(p, part, ui, size, name, q, ms);
    } catch (e) {
      ((res[part] = res[part] || {})[name] = res[part][name] || {})[`${ui} ${size}`] = { forms: [], over: 0, cut: [], err: [String(e).slice(0, 300)], miss: [], tx: [], q: !1 };
    }
  }
  await shut(p);
};

// ---- signed in: the Taler of the week, a joint challenge
const monday = (k = 0) => ymd(((new Date().getDay() + 6) % 7) - 7 * k),
  XP = [1240, 980, 980, 610, 420, 90],
  F = (i) => ({ name: ["Mia", "Test", "Ben", "Ida", "Max", "Lea"][i], me: i === 1, look: null, streak: i }),
  rank = (v) => 1 + XP.filter((x) => x > v).length,
  top = XP.map((v, i) => ({ ...F(i), rank: rank(v), value: v })),
  team = (i, o) => ({ id: "t-" + i, friend: "f0", name: "Lena", look: null, mine: !1, kind: "xp", goal: 1500, days: 7, coins: 100, first: ymd(3), last: ymd(-3), n: 900, me: 500, they: 400, won: !1, took: !1, ...o }),
  signed = async (b, part, ui, size, o) => {
    const Z = { open: !1, few: 0 },
      PLACES = [
        { board: "world", grp: null, place: 4, n: 128, xp: 2310, coins: 150 },
        { board: "group", grp: "medstud", place: 2, n: 41, xp: 2310, coins: 200 },
        { board: "friends", grp: null, place: 1, n: 6, xp: 2310, coins: 150 },
      ],
      srv = server({
        leaderboard: () => XP.slice(0, Z.few || 9).map((v, i) => ({ ...F(i), id: "f" + i, xp: 5000 + v, week_xp: v })),
        global_board: () => ({ top, me: top[1], total: XP.length }),
        group_board: () => ({ mine: "medstud", groups: [{ grp: "medstud", rank: 1, value: 700, n: 6 }], top, me: top[1], size: 41 }),
        friend_requests: () => ({ in: [], out: [] }),
        versus: () => ({ now: new Date().toISOString(), duels: [], teams: part === "team" ? [team(0, { first: null, last: null, coins: 40, goal: 3, days: 3, kind: "days" }), team(1, { won: !0, n: 1500 }), team(2, { kind: "days", goal: 12, days: 14, coins: 220, n: 5 }), team(3, { coins: 40, days: 3, n: 610, goal: 600, won: !0, took: !0 })] : [] }),
        week_prizes: () => ({ last: monday(-1), from: new Date(Date.now() + (Z.open ? 5 : -1) * 36e5).toISOString(), open: Z.open, pay: { world: [500, 350, 250, 150, 100], group: [300, 200, 150, 100, 50], friends: [150, 100, 75, 50, 25] }, weeks: Z.open ? [] : [{ id: monday(-1), coins: 500, took: !1, places: PLACES }, { id: monday(-2), coins: 25, took: !1, places: [{ ...PLACES[2], place: 5, coins: 25 }] }] }),
      }),
      st = { ...S({ log: { [ymd(0)]: 120 }, lastDay: ymd(0) }), chests: { [`t/${ymd(-3)}/1/t-3`]: "c40" } },
      p = await open(b, { ui, state: st, net: srv.net, init: srv.login, ...o }),
      board = async (k) => (await p.evaluate((k) => localStorage.setItem("anatomia-board", k), k), await p.go({ name: "stats" }, 50), await p.go({ name: "friends" }, 500));
    await p.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("take"), CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile), null, { timeout: 20000 });
    const T = (n, q, ms) => see(p, part, ui, size, n, q, ms);
    if (part === "team") {
      await p.go({ name: "versus" }, 700);
      await T("joint challenges", "[data-team-row=won] [data-vs-take]");
      for (const [kind, n] of [["xp", "XP"], ["days", "days"]])
        for (const d of [3, 14]) {
          await p.go({ name: "stats" }, 50);
          await p.go({ name: "vsnew", mode: "team" }, 500);
          await p.evaluate(([k, d]) => [`[data-team-kind="${k}"]`, `[data-team-days="${d}"]`].forEach((q) => document.querySelector(q) && document.querySelector(q).click()), [kind, d]);
          await T(`a new one: ${n}, ${d} days`, "[data-team-say]");
        }
    } else {
      await p.go({ name: "friends" }, 300);
      await p.waitForFunction(() => CLOUD.prizes, null, { timeout: 20000 });
      for (const k of ["friends", "groups", "world"]) (await board(k), await T(`leaderboard ${k}, two weeks to collect`, "[data-prize]"));
      (await p.go(H, 500), await T("start page: Taler to collect", "#ana-screen"));
      (await p.go({ name: "home", tab: "profile" }, 500), await T("profile: Taler to collect", "#ana-screen"));
      for (const [n, L] of [["three boards", PLACES], ["second place", [{ ...PLACES[2], place: 2, coins: 100 }]], ["fifth place", [{ ...PLACES[2], place: 5, coins: 25 }]]]) {
        await p.evaluate(() => ((window.__anaFlame = 1), (window.__scT = 30)));
        await p.go({ name: "prize", prize: { id: monday(-1), coins: L.reduce((a, q) => a + q.coins, 0), places: L }, n: L.reduce((a, q) => a + q.coins, 0), had: 340 }, 900);
        await T("the podium, " + n, "[data-prize-won]");
      }
      await p.evaluate(() => ((window.__anaFlame = 0), (window.__scT = null)));
      // hidden from the boards; a week that is not closed yet; too few on the board
      await p.evaluate(() => cloudSet({ profile: { ...CLOUD.profile, public: !1 } }));
      (await board("world"), await T("leaderboard world, hidden", "[data-prize-strip]"));
      await p.evaluate(([w]) => cloudSet({ profile: { ...CLOUD.profile, public: !0 }, prizes: { ...CLOUD.prizes, open: !0, from: Date.now() + 5 * 36e5, weeks: [] }, board: CLOUD.board.slice(0, 2) }), [1]);
      (await board("friends"), await T("leaderboard friends, two of them, last week still open", "[data-prize-strip]"));
    }
    await shut(p);
  },
  // the picture to share: the sheet with its buttons
  share = async (b, part, ui, size, o) => {
    const fake = () => {
        Object.defineProperty(navigator, "canShare", { configurable: !0, value: () => !0 });
        Object.defineProperty(navigator, "share", { configurable: !0, value: async () => {} });
      },
      p = await open(b, { ui, state: S(), now: WED, init: fake, ...o });
    await p.evaluate(() => ((CLOUD.started = Promise.resolve()), cloudSet({ user: { id: "u1", email: "a@b.c" }, ready: 1, status: "ok", profile: { name: "Mika", friend_code: "ABCD2345", public: !0 } })));
    await p.go({ name: "home", tab: "profile" }, 600);
    await see(p, part, ui, size, "profile", "[data-share]");
    await p.evaluate(click("[data-share]"));
    await p.evaluate(wait("[data-share-sheet] img[data-share-pic]"));
    await see(p, part, ui, size, "its sheet", "[data-share-sheet] img[data-share-pic]");
    await shut(p);
  };

(async () => {
  const b = await start(),
    parts = ["start", "chest", "film", "week", "time", "prize", "team", "share"].filter((k) => !PART || PART.split(",").includes(k)),
    jobs = parts.flatMap((k) => LANGS.flatMap((ui) => SIZES.map(([n, o]) => [k, ui, n, o])));
  await pool(jobs, 4, ([k, ui, n, o]) => (k === "prize" || k === "team" ? signed : k === "share" ? share : walk)(b, k, ui, n, o).catch((e) => check(`${k} ${ui} ${n}: went through`, !1, String(e).slice(0, 300))));
  for (const [part, N] of Object.entries(res))
    for (const [name, R] of Object.entries(N))
      for (const [at, r] of Object.entries(R)) {
        const n = `${part}, ${name}, ${at}`,
          de = R["de " + at.split(" ")[1]];
        check(`${n}: it is the page`, r.q);
        check(`${n}: no errors, no file is missing`, !r.err.length && !r.miss.length, [r.err.slice(0, 2), r.miss.slice(0, 4)]);
        check(`${n}: no forms or placeholders left`, !r.forms.length, r.forms);
        check(`${n}: fits`, r.over <= 0 && r.cut.length <= (at.startsWith("de") || !de ? 0 : de.cut.length), [r.over, r.cut.slice(0, 6)]);
        check(`${n}: every text has a translation`, !r.tx.length, r.tx.slice(0, 6));
      }
  await end(b);
})();
