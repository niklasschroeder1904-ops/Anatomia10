// one account on several devices, and what can go wrong on the way to its server (a made-up one, lib.js): the progress arrives there but
// the answer does not, the app is closed while it sends, two devices learn and open chests without a connection, a joint challenge is
// collected and the answer gets lost; then an account and a progress that has grown without it, one that was moved by a file or a guest's,
// and the streak of both; two tabs, also with an answer that comes too late, both at the same moment or with the same question, an account
// set back from a backup, a browser without room, a file loaded while signed in; an upload that arrives late, three devices, a progress that
// cannot be read, a new start while signed in; signing out while it is being agreed, on a slow line, without a connection or without any
// answer, and who signs in after that. Nothing is counted twice and nothing is lost.
// node sync.js [answer|closed|joint|two|merge|meet|keep|late|broken|out]
const { LANGS, GUEST, open, server, start, check, end, pool, shut, ymd, round, press } = require("./lib.js");
const ui = LANGS[0],
  TODAY = ymd(0),
  CHEST = `s/${TODAY}/2/10`,
  // what can be counted twice
  NUMS = ["coins", "xp", "jokers", "letters", "freezes", "tokens"],
  nums = (s) => NUMS.map((k) => s[k]).join(),
  STATE = { ...GUEST, xp: 1000, coins: 1000, jokers: 0, letters: 0, freezes: 0, tokens: 0, streakGift: 5, lastDay: TODAY, best: { "gl-lage": 1 }, log: { [TODAY]: 120 }, stepsOff: 1, figOk: 1, tutGift: 1, salt: "a", chests: { [CHEST]: 0 }, week: { off: 1, t: 1 } },
  account = (rpc = {}) =>
    server({
      leaderboard: () => [0, 1].map((i) => ({ id: "f" + i, name: "Lernfreund " + i, me: i === 1, look: null, streak: i, xp: 5000, week_xp: 900 - 100 * i })),
      friend_requests: () => ({ in: [], out: [] }),
      versus: () => ({ now: new Date().toISOString(), duels: [], teams: [] }),
      global_board: () => ({ top: [], me: null, total: 0 }),
      group_board: () => ({ mine: null, groups: [], top: [], me: null, size: 0 }),
      week_prizes: () => [404, { code: "PGRST202", message: "no function week_prizes" }],
      ...rpc,
    }),
  // the way to it. off: no connection. lose: the next upload arrives, its answer does not, and the connection is gone. hold: the
  // next upload arrives (hold is called then), its answer never comes. late: the next one seems lost and arrives only just before the
  // one after it
  line = (srv) => {
    const L = { off: !1, lose: !1, hold: null, late: !1, wait: null };
    L.net = async (r) => {
      if (L.off) return r.abort();
      const up = r.request().method() === "PATCH" && /\/progress$/.test(new URL(r.request().url()).pathname);
      if (up && L.wait) {
        const q = L.wait;
        ((L.wait = null), await srv.net({ request: () => q, fulfill: async () => {}, abort: async () => {} }));
      }
      if (up && L.late) return ((L.late = !1), (L.wait = r.request()), r.abort());
      if (!up || !(L.lose || L.hold)) return srv.net(r);
      await srv.net({ request: () => r.request(), fulfill: async () => {}, abort: async () => {} });
      const f = L.hold;
      if (((L.hold = null), f)) return (f(), new Promise(() => {}));
      return ((L.lose = !1), (L.off = !0), r.abort());
    };
    return L;
  },
  ready = (p) => p.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("take"), CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile), null, { timeout: 30000 }),
  device = async (b, srv, L, o = {}) => {
    const p = await open(b, { ui, state: STATE, net: (L || srv).net, init: srv.login, ...o });
    return (await ready(p), await sync(p), p);
  },
  // until it is through (another device may have been quicker: then it goes once more by itself)
  sync = async (p, ok = !0) => {
    await p.evaluate(async () => {
      for (let i = 0; i < 40 && (CLOUD.busy || CLOUD.again); i++) await new Promise((f) => setTimeout(f, 100));
      await cloudSync();
      for (let i = 0; i < 40 && (CLOUD.busy || CLOUD.again); i++) await new Promise((f) => setTimeout(f, 100));
    });
    ok && (await p.waitForFunction(() => CLOUD.status === "ok" && !CLOUD.busy, null, { timeout: 15000 }));
  },
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1"))),
  // a change of the progress in the page, as a round saves it
  change = (p, f, arg) => p.evaluate(([f, arg]) => new Promise((ok) => cloudApply((q) => new Function("q", "arg", "return (" + f + ")(q, arg)")(q, arg)).then(() => ok())), [String(f), arg]),
  learnt = (q, n) => ({ ...q, coins: q.coins + n, xp: q.xp + n }),
  opens = (q, k) => chestOpen({ ...q, coins: q.coins + 500, xp: q.xp + 500 }, k, q.salt),
  buys = (q, k) => { const x = SHOP.filter((v) => v.price >= 300 && v.win == null)[0]; return chestOpen({ ...q, coins: q.coins - x.price, owned: [...(q.owned || []), x.id] }, k, q.salt); },
  // the app opened in a second tab beside it
  beside = async (p) => {
    const q = await p.ctx.newPage();
    await q.addInitScript("window.__anaTest = 1");
    await q.goto(p.url());
    await q.waitForFunction(() => typeof window.__anaGo === "function" && CLOUD.user, null, { timeout: 30000 });
    return q;
  },
  quiet = (p, n) => check(`${n}: no errors`, !p.err.length && !p.forms, p.err.slice(0, 2));

// ---- the upload arrives, its answer does not; then it goes on
const answers = async (b) =>
  pool(
    [
      ["learnt, and then more", learnt, 500, (p) => change(p, learnt, 20)],
      ["learnt, and nothing more", learnt, 500, null],
      ["learnt, and a chest opened", opens, CHEST, null],
      ["bought, and a chest opened", buys, CHEST, null],
      ["learnt, and a chest opened after it", learnt, 500, (p) => change(p, opens, CHEST)],
    ],
    3,
    async ([m, f, arg, then]) => {
      const n = "a lost answer, " + m,
        srv = account(),
        L = line(srv),
        p = await device(b, srv, L),
        rev = srv.row.rev;
      await change(p, f, arg);
      L.lose = !0;
      await sync(p, !1);
      check(`${n}: it has arrived, the page does not know it`, srv.row.rev === rev + 1 && (await p.evaluate(() => CLOUD.status)) !== "ok", [rev, srv.row.rev]);
      then && (await then(p));
      const want = nums(await saved(p));
      L.off = !1;
      await sync(p);
      await sync(p);
      const s = await saved(p);
      check(`${n}: counted once, here and in the account`, nums(s) === want && nums(srv.row.data) === want, [want, nums(s), nums(srv.row.data)]);
      (quiet(p, n), await shut(p));
    },
  );

// ---- the app is put away (it sends then) and closed before the answer is there; then it is opened again
const closed = async (b) =>
  pool([["right after a chest was opened", 1], ["on the start page", 0]], 2, async ([m, film]) => {
    const n = "closed while it sends, " + m,
      srv = account(),
      L = line(srv),
      p = await device(b, srv, L);
    await change(p, learnt, 70);
    if (film) {
      await p.evaluate(() => (window.__anaFlame = 1));
      await p.go({ name: "chest", ids: [CHEST] }, 300);
      await p.waitForFunction(() => +getComputedStyle(document.querySelector("[data-sc=hint]")).opacity > 0.9, null, { timeout: 9000 });
      await p.mouse.click(195, 420);
      await p.waitForFunction((k) => typeof JSON.parse(localStorage.getItem("ana:anatomia-v1")).chests[k] == "string", CHEST, { timeout: 5000 });
    }
    const z = await saved(p),
      want = nums(z),
      there = new Promise((f) => (L.hold = f));
    await p.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: !0 });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await there;
    await p.home();
    await ready(p);
    await sync(p);
    const s = await saved(p);
    check(`${n}: opened again: the same numbers, here and in the account`, nums(s) === want && nums(srv.row.data) === want, [want, nums(s), nums(srv.row.data)]);
    check(`${n}: and the chest as it was`, s.chests[CHEST] === z.chests[CHEST] && srv.row.data.chests[CHEST] === z.chests[CHEST] && (typeof z.chests[CHEST] == "string") === !!film, [z.chests, s.chests]);
    (quiet(p, n), await shut(p));
  });

// ---- a joint challenge: the server counts it as collected, its answer gets lost
const joint = async (b) =>
  pool([["the page is left and opened again", 0], ["the app is closed and opened again", 1]], 2, async ([m, again]) => {
    const n = "a joint challenge, a lost answer, " + m,
      T = { id: "11111111-0000-4000-8000-000000000001", friend: "f0", name: "Lena", look: null, mine: !1, kind: "xp", goal: 1500, days: 7, coins: 200, first: ymd(6), last: TODAY, n: 1600, me: 900, they: 700, won: !0, took: !1 },
      srv = account({ versus: () => ({ now: new Date().toISOString(), duels: [], teams: [{ ...T }] }), team_take: () => (T.took ? { ok: !1, error: "took" } : ((T.took = !0), { ok: !0, coins: T.coins })) }),
      p = await device(b, srv, null, { state: { ...STATE, chests: {} } }),
      mine = async () => Object.entries((await saved(p)).chests || {}).filter(([k]) => k[0] === "t");
    await p.go({ name: "versus" }, 300);
    await p.waitForSelector("[data-vs-take]", { timeout: 20000 });
    srv.lose = ["team_take"];
    await p.click("[data-vs-take]");
    await p.waitForTimeout(900);
    check(`${n}: nothing yet, and it can be tapped again`, !(await mine()).length && T.took && !!(await p.$("[data-vs-take]")), await mine());
    again ? (await p.home(), await ready(p)) : await p.go({ name: "friends" }, 700);
    await p.go({ name: "versus" }, 300);
    await p.waitForSelector("[data-vs-take]", { timeout: 20000 });
    await p.click("[data-vs-take]");
    await p.waitForTimeout(1400);
    check(`${n}: its chest comes, one`, (await mine()).length === 1, await mine());
    const s = await saved(p);
    await p.go({ name: "friends" }, 500);
    await p.go({ name: "versus" }, 900);
    check(`${n}: and is not to be had again`, !(await p.$("[data-vs-take]")) && nums(await saved(p)) === nums(s));
    (quiet(p, n), await shut(p));
  });

// ---- two devices that were without a connection: what each has learnt is added, what both have opened counts once
const two = async (b) => {
  const n = "two devices",
    srv = account(),
    [LA, LB] = [line(srv), line(srv)],
    A = await device(b, srv, LA),
    B = await device(b, srv, LB),
    a0 = await saved(A),
    b0 = await saved(B);
  check(`${n}: they begin with the same`, nums(a0) === nums(b0), [nums(a0), nums(b0)]);
  LA.off = LB.off = !0;
  // each does a lesson of its own, all of it right, and opens the same chest
  await Promise.all([round(A, "gl-ebenen", !0), round(B, "gl-bewegung", !0)]);
  const [a1, b1] = [await saved(A), await saved(B)];
  for (const p of [A, B]) await change(p, (q, k) => chestOpen(q, k, q.salt), CHEST);
  const a2 = await saved(A),
    won = Object.fromEntries(NUMS.map((k) => [k, a2[k] - a1[k]]));
  LA.off = LB.off = !1;
  for (const p of [A, B, A, B]) await sync(p);
  const [a3, b3] = [await saved(A), await saved(B)],
    want = NUMS.map((k) => a0[k] + (a1[k] - a0[k]) + (b1[k] - b0[k]) + won[k]).join();
  check(`${n}: the same on both and in the account`, nums(a3) === nums(b3) && nums(a3) === nums(srv.row.data), [nums(a3), nums(b3), nums(srv.row.data)]);
  check(`${n}: both lessons count, the chest once`, nums(a3) === want && a3.best["gl-ebenen"] != null && a3.best["gl-bewegung"] != null && (a3.lessonLog || {})[TODAY] === 2, [want, nums(a3), a3.lessonLog]);
  check(`${n}: the chest is open on both, with the same in it`, typeof a3.chests[CHEST] == "string" && a3.chests[CHEST] === b3.chests[CHEST], [a3.chests, b3.chests]);
  (quiet(A, n), quiet(B, n), await shut(A), await shut(B));
};

// ---- bringing two progresses together, case by case
const merge = async (b) => {
  const n = "brought together",
    p = await open(b, { ui }),
    R = await p.evaluate(() => {
      const o = {},
        T = todayStr(),
        Y = yesterdayStr(),
        Y2 = calShift(T, -2),
        c = (v) => JSON.parse(JSON.stringify(v)),
        K = ["coins", "xp", "jokers", "letters", "freezes", "tokens"],
        N = (s) => K.map((k) => s[k]).join(),
        S = { ...DEFAULT_STATE, xp: 1500, coins: 680, jokers: 3, letters: 4, freezes: 2, tokens: 0, tut: 1, tutGift: 150, iceGift: 1, lastDay: T, streak: 5, best: { "gl-lage": 1 }, chests: { [`d/${Y}/0/x`]: "c30", [`s/${Y}/1/5`]: "c60 j1", [`w/${Y}/2`]: "c80 f1" } };
      // the same progress on both sides, and no common state known (moved by a file, then signed in)
      o.same = [N(S), N(syncMerge({}, c(S), c(S))), N(syncMerge(null, c(S), c(S)))];
      // a Serien-Schutz was used for the same day on both, and one was won on one of them
      const B = { freezes: 1, lastDay: Y2, streak: 5, iced: [] },
        A1 = { ...B, freezes: 1, lastDay: Y, iced: [Y] },
        A2 = { ...B, freezes: 0, lastDay: Y, iced: [Y] };
      o.ice = [syncMerge(B, A2, A1).freezes, syncMerge(B, A1, A2).freezes];
      // learnt on one, bought on the other
      const Q = { ...S, coins: 1000, xp: 1000, owned: [] },
        L = { ...Q, coins: 1070, xp: 1120 },
        Z = { ...Q, coins: 600, owned: ["av-viking"] },
        m = syncMerge(Q, L, Z);
      o.shop = [m.coins, m.xp, m.owned.join()];
      // the same done on both without knowing of each other: it is paid once, or costs once; what each did besides counts in full
      const it = SHOP.find((v) => v.price >= 300 && v.win == null),
        ac = ACHIEVEMENTS.find((v) => v.reward > 0),
        day = (d, more) => ({ day: d, ids: ["a", "b", "c"], n: {}, done: [], seen: [], got: [], left: 0, ...more }),
        X = { ...Q, streak: 4, lastDay: Y, log: { [Y]: 50 }, claimed: [], chests: {}, daily: day(Y, { left: 30 }) },
        P = streakDaily(5),
        // [what, on one, on the other, what has to come out]
        D = [
          ["bought", { coins: 1000 - it.price, owned: [it.id] }, { coins: 1040 - it.price, owned: [it.id] }, 1040 - it.price, (m) => m.owned.join() === it.id],
          ["an achievement", { coins: 1000 + ac.reward, claimed: [ac.id] }, { coins: 1040 + ac.reward, claimed: [ac.id] }, 1040 + ac.reward, (m) => m.claimed.join() === ac.id],
          ["the day of the streak", { coins: 1010 + P, streak: 5, lastDay: T, log: { [Y]: 50, [T]: 60 } }, { coins: 1030 + P, streak: 5, lastDay: T, log: { [Y]: 50, [T]: 80 } }, 1040 + P, (m) => m.streak === 5],
          ["Taler left from an older version, collected on one", { daily: day(T, { left: 30 }) }, { coins: 1030, daily: day(T) }, 1030, (m) => !m.daily.left],
          ["Taler left from an older version, collected on both", { coins: 1030, daily: day(T) }, { coins: 1030, daily: day(T) }, 1030, (m) => !m.daily.left],
          ["challenges collected", { daily: day(T, { done: ["a"], got: ["a"], left: 30 }) }, { daily: day(T, { done: ["b"], got: ["b"], left: 30 }) }, 1000, (m) => [...m.daily.got].sort().join() === "a,b"],
        ];
      o.once = D.flatMap(([w, a, z, want, ok]) => [[a, z], [z, a]].map(([l, r]) => ((m) => [w, m.coins, want, ok(m)])(syncMerge(c(X), c({ ...X, ...l }), c({ ...X, ...r }))))).filter((v) => v[1] !== v[2] || !v[3]);
      // the gifts of the beginning: each once, also when both devices have got them
      const G = { ...DEFAULT_STATE, tut: 1 },
        g = tutGive(c(G));
      o.gift = [g.coins - G.coins, N(g), N(syncMerge(G, c(g), c(g))), N(syncMerge({}, c(g), c(g)))];
      // ... and something learnt on one of them since; before there was any account, and with the 60 Taler of an older version
      const more = (v) => ({ ...v, coins: v.coins + 70, xp: 120, log: { [T]: 120 } }),
        ice = (v, d) => ({ ...v, freezes: 1, iceGift: d }),
        old = { ...c(G), coins: G.coins + 60, tutGift: 1 };
      o.gift2 = [[G, more(ice(g, 5)), ice(g, 9)], [G, ice(g, 9), more(ice(g, 5))], [{}, more(ice(g, 5)), ice(g, 9)], [G, more(ice(g, 5)), ice(old, 9)], [G, ice(old, 9), more(ice(g, 5))]].map(([b, l, r]) => ((m) => [m.coins - G.coins, m.freezes, m.iceGift].join())(syncMerge(c(b), c(l), c(r))));
      // the week's goal: the one that was set last, whole
      const W = (d, l, t) => ({ ...S, week: { days: d, lessons: l, since: Y, t } });
      o.week = [syncMerge(W(3, 6, 1), W(5, 10, 9), W(4, 20, 5)).week, syncMerge(W(3, 6, 1), W(4, 20, 5), W(5, 10, 9)).week].map((w) => w.days + "/" + w.lessons);
      // what an account must never hold: what belongs to this device only, and the numbers of the uploads in the progress here
      const u = syncPick({ ...S, remindTime: 1140, remindK: "hard", ups: undefined });
      o.pick = ["remindTime", "remindK"].filter((k) => k in u).join();
      return o;
    });
  check(`${n}: the same on both sides stays as it is`, R.same[0] === R.same[1] && R.same[0] === R.same[2], R.same);
  check(`${n}: a Serien-Schutz used on both is used once, the one that was won stays`, R.ice.join() === "1,1", R.ice);
  check(`${n}: learnt here, bought there`, R.shop.join() === "670,1120,av-viking", R.shop);
  check(`${n}: the same bought, collected or learnt on both counts once`, !R.once.length, R.once);
  check(`${n}: the gift of the beginning comes once`, R.gift[0] === 150 && R.gift[1] === R.gift[2] && R.gift[1] === R.gift[3], R.gift);
  check(`${n}: also when something was learnt on one of them since`, R.gift2.every((v) => v === "220,1,5"), R.gift2);
  check(`${n}: the week's goal set last is the one that counts`, R.week.join() === "5/10,5/10", R.week);
  check(`${n}: the learning time and how many reminders stay on the device`, R.pick === "", R.pick);
  (quiet(p, n), await shut(p));
};

// ---- an account and a progress that has grown without it: no state is known that both had ----
const START = { tut: 1, tutGift: 150, iceGift: 20000, freezes: 1, figOk: 1, coins: 150, xp: 0, best: {} };
const meet = async (b) => {
  const n = "met for the first time",
    p = await open(b, { ui }),
    R = await p.evaluate(() => {
      const T = todayStr(),
        ago = (k) => calShift(T, -k),
        c = (v) => JSON.parse(JSON.stringify(v)),
        K = ["coins", "xp", "jokers", "letters", "freezes", "tokens"],
        N = (v) => K.map((k) => v[k]).join(),
        bad = [],
        // what comes out, whichever of the two is this device; base: a state that both had
        say = (what, a, z, f, want, base = {}) => [[a, z], [z, a]].forEach(([l, r], i) => ((m) => m === want || bad.push([what + (i ? ", the other way round" : ""), m, want]))(f(syncMerge(c(base), c(l), c(r))))),
        // learnt on each of the days a to z (as many days ago), but not on those
        days = (a, z, not = []) => Object.fromEntries(Array.from({ length: a - z + 1 }, (_, i) => a - i).filter((k) => !not.includes(k)).map((k) => [ago(k), 90 + ((k * 37) % 60)])),
        day = (k, more) => ({ day: ago(k), ids: ["e-lesson", "m-run", "h-xp"], n: {}, done: [], seen: [], got: [], left: 0, ...more }),
        // a lesson k days ago; opened today: a day missed takes its Serien-Schutz, or the streak is lost; a chest opened
        learn = (v, k, x = 100) => ({
          ...v,
          xp: v.xp + x,
          coins: v.coins + 30,
          log: { ...v.log, [ago(k)]: ((v.log || {})[ago(k)] || 0) + x },
          lessonLog: { ...v.lessonLog, [ago(k)]: ((v.lessonLog || {})[ago(k)] || 0) + 1 },
          streak: v.lastDay === ago(k) ? v.streak : v.lastDay === ago(k + 1) && v.streak > 0 ? v.streak + 1 : 1,
          lastDay: v.lastDay > ago(k) ? v.lastDay : ago(k),
        }),
        opened = (v) => ({ ...settleStreak(v), daily: day(0) }),
        chest = (v, k) => ({ ...v, chests: { ...v.chests, [k]: "c60 j1" }, coins: v.coins + 60, jokers: v.jokers + 1 }),
        // last learnt the day before yesterday
        V = {
          ...DEFAULT_STATE, tut: 1, tutGift: 150, iceGift: 1, salt: "s1", xp: 2400, coins: 4225, jokers: 3, letters: 4, freezes: 2, tokens: 1, streak: 12, bestStreak: 12, lastDay: ago(2), log: days(13, 2), lessonLog: { [ago(2)]: 2 },
          best: { "gl-lage": 1 }, chests: { [`d/${ago(2)}/0/x`]: "c30", [`s/${ago(4)}/1/10`]: "c60 f1" }, daily: day(2, { n: { lessons: 2, correct: 34, best: 34 } }),
        },
        // ... the same from a version without chests, and two that have opened their first chest only after the move
        V7 = (({ salt, chests, lessonLog, iceGift, ...v }) => ({ ...v, tutGift: 1 }))(c(V));
      // 1. one progress, moved by a file and used on since: what stands on both was there once
      [["", V, V], [", from a version without chests", V7, V7], [", each with a word of its own for the chests", { ...V, salt: "s3" }, { ...V, salt: "s4" }]].forEach(([w, v, u]) => {
        say("moved" + w + ", opened on a later day", opened(v), u, N, N(opened(v)));
        say("moved" + w + ", learnt on one of them since", learn(opened(v), 0), u, N, N(learn(opened(v), 0)));
        say("moved" + w + ", learnt on one, the other one opened", learn(opened(v), 0), opened(u), N, N(learn(opened(v), 0)));
        say("moved" + w + ", learnt on both since", learn(learn(v, 1), 0), learn(opened(u), 0, 150), (m) => [m.xp, m.log[ago(1)], m.log[T], m.coins].join(), [v.xp + 250, 100, 150, v.coins + 60].join());
        say("moved" + w + ", a chest opened on one, learnt on the other", learn(v, 1), chest(u, `s/${ago(1)}/1/15`), (m) => [m.coins, m.jokers, m.freezes, m.chests[`s/${ago(1)}/1/15`]].join(), [v.coins + 90, v.jokers + 1, v.freezes, "c60 j1"].join());
      });
      // (learnt on the day of the move, before it and after it)
      say("moved, learnt on the same day", { ...learn(V, 2), daily: day(2, { n: { lessons: 3, correct: 44, best: 34 } }) }, V, (m) => [N(m), m.log[ago(2)] - V.log[ago(2)], m.lessonLog[ago(2)], m.daily.n.lessons, m.daily.n.correct].join(), [N(learn(V, 2)), 100, 3, 3, 44].join());
      // 2. a guest's and an account's: the presents of the beginning come once, everything else counts in full, also where both happen to
      // have the same number of something
      const G = { ...DEFAULT_STATE, tut: 1, tutGift: 150, iceGift: 5, salt: "s2", xp: 60, coins: 210, jokers: 1, letters: 2, freezes: 2, streak: 1, bestStreak: 1, lastDay: T, log: { [T]: 60 }, lessonLog: { [T]: 1 }, best: { "gl-lage": 1 }, chests: { [`d/${T}/1/m-run`]: "c60 j1 f1" }, daily: day(0, { n: { lessons: 1 } }) },
        A = { ...V, jokers: 1, letters: 2, freezes: 1, coins: 210, lastDay: T, log: { ...V.log, [T]: 60 }, lessonLog: { [T]: 1 } };
      say("a guest and an account", G, A, (m) => [N(m), m.log[T], m.lessonLog[T]].join(), [270, 2460, 2, 4, 2, 1, 120, 2].join());
      // (both of them began today with the same lesson)
      say("two that began on the same day", { ...G, xp: 160, log: { [T]: 160 } }, { ...G, salt: "s5", chests: {}, jokers: 0, freezes: 1, coins: 150 }, N, [210, 220, 1, 4, 2, 0].join());
      // (what was chosen on one of them counts, not what the app begins with)
      say("a level and a look chosen on one of them", { ...G, level: "physikum", pathSkin: "lava" }, A, (m) => [m.level, m.theme, m.pathSkin].join(), "physikum,papier,lava");
      // 3. the streak: the days in a row of both, whoever has learnt on them
      const Q = (v, log) => ({ ...V, xp: 2400, freezes: 0, iceGift: 0, iced: [], streak: 24, bestStreak: 24, lastDay: ago(1), log: log || days(24, 1), ...v }),
        row = (m) => [m.streak, m.bestStreak, m.freezes, (m.iced || []).map((d) => dayGap(d, T)).join("+"), m.lastDay === T ? "today" : m.lastDay].join("/"),
        g = { ...G, freezes: 1, chests: {} };
      say("a guest's lesson after 24 days", g, Q(), row, "25/25/1//today");
      say("... after a day on which nobody has learnt", g, Q({ streak: 1 }, days(24, 1, [2])), row, "2/24/1//today");
      say("... with a Serien-Schutz in between", g, Q({ streak: 23, iced: [ago(4)] }, days(24, 1, [4])), row, "24/24/1/4/today");
      say("... yesterday missed", g, Q({ streak: 23, lastDay: ago(2) }, days(24, 2)), row, "1/24/1//today");
      say("... yesterday missed, and the account has a Serien-Schutz", g, Q({ streak: 23, lastDay: ago(2), freezes: 1 }, days(24, 2)), row, "24/24/1/1/today");
      // (two devices of one account; here without a connection)
      const B = Q({ streak: 10, bestStreak: 24, lastDay: ago(2) }, days(11, 2)),
        I = { ...B, freezes: 1 };
      say("learnt there yesterday, here today", learn(opened(B), 0), learn(B, 1), row, "12/24/0//today", B);
      say("... with a Serien-Schutz used here for yesterday: it comes back", learn(opened(I), 0), learn(I, 1), row, "12/24/1//today", I);
      say("a Serien-Schutz used for a day learnt on the other", opened(I), learn(I, 1), row, `11/24/1//${ago(1)}`, I);
      say("a Serien-Schutz used on both", { ...opened(I), coins: 1 }, opened(I), (m) => [m.streak, m.freezes, m.iced.length].join(), "10,0,1", I);
      say("a streak that is lost", { ...opened(B), coins: 1 }, { ...B, freezes: 3 }, (m) => [m.streak, m.freezes].join(), "0,3", B);
      say("... on both", { ...opened(B), coins: 1 }, { ...opened(B), freezes: 3 }, (m) => [m.streak, m.freezes].join(), "0,3", B);
      say("... and learnt again since", learn(opened(B), 0), { ...B, freezes: 3, coins: 1 }, (m) => [m.streak, m.freezes].join(), "1,3", B);
      return bad;
    });
  check(`${n}: a progress that was moved counts once, two different ones in full, the streak is that of both`, !R.length, R);
  (quiet(p, n), await shut(p));
  // ... and as it happens: loaded on a second device, opened there on a later day, then signed in. Nobody is asked, nothing doubles
  const srv = account(),
    Z = { ...STATE, xp: 2400, coins: 4225, freezes: 2, tutGift: 150, iceGift: 1, lastDay: ymd(2), streak: 5, log: Object.fromEntries([2, 3, 4, 5, 6].map((d) => [ymd(d), 90])), chests: { [`d/${ymd(2)}/0/x`]: "c30" } },
    a = await device(b, srv, null, { state: Z }),
    was = (await saved(a)).freezes;
  await shut(a);
  const q = await device(b, srv, null, { state: { ...Z, coins: 4285, chests: { ...Z.chests, [`s/${ymd(3)}/1/5`]: "c60" } } }),
    s = await saved(q);
  check("moved by a file, then signed in: nothing is doubled, and nobody is asked", was === 1 && [s.coins, s.xp, s.freezes].join() === "4285,2400,1" && [srv.row.data.coins, srv.row.data.xp, srv.row.data.freezes].join() === "4285,2400,1", [was, nums(s), nums(srv.row.data)]);
  (quiet(q, "moved by a file"), await shut(q));
  // an account whose introduction was done on another device, and nothing learnt yet: it keeps its figure, level and Taler on a device where
  // somebody else has done the introduction before, or where the own one was left early
  const HERS = { ...START, level: "physikum", coins: 90, avSkin: "s2", avBody: "m", owned: ["av-top-red"], avTop: "av-top-red", salt: "h" };
  for (const [n, mine, who] of [
    ["somebody else's introduction", { ...START, level: "pflege", coins: 30, avSkin: "s5", avBody: "w", owned: ["av-top-blue"], avTop: "av-top-blue", salt: "o" }, "00000000-0000-4000-8000-000000000009"],
    ["the introduction left early", { ...START, salt: "o" }, null],
  ]) {
    const S = account();
    S.row = { rev: 3, data: HERS };
    const x = await device(b, S, null, { state: { ...GUEST, xp: 0, streak: 0, lastDay: null, ...mine }, init: S.login + (who ? `; localStorage.getItem("anatomia-sync") || localStorage.setItem("anatomia-sync", '{"uid":"${who}","rev":7,"base":{}}')` : "") }),
      of = (v) => [v.level, v.avSkin, v.avBody, v.avTop].join(),
      got = await saved(x);
    check(`${n}: the account keeps its figure, its level and its Taler`, of(got) === of(HERS) && of(S.row.data) === of(HERS) && S.row.data.coins === 90, [of(got), got.coins, of(S.row.data), S.row.data.coins]);
    (quiet(x, n), await shut(x));
  }
};

// ---- where the progress is kept: two tabs of one browser, a browser without room, a file, an older version on the other device
const keep = async (b) => {
  const lesson = (q, id) => ({ ...q, best: { ...q.best, [id]: 1 }, xp: q.xp + 100, coins: q.coins + 30 }),
    both = (s) => [s.xp, s.coins, Object.keys(s.best).sort().join("+")].join();
  // two tabs: what one of them has kept is not written over by the other
  {
    const n = "two tabs",
      srv = account(),
      p = await device(b, srv),
      q = await p.ctx.newPage();
    await q.addInitScript("window.__anaTest = 1");
    await q.goto(p.url());
    await q.waitForFunction(() => typeof window.__anaGo === "function" && CLOUD.user && CLOUD.status === "ok" && CLOUD.profile, null, { timeout: 30000 });
    await change(p, lesson, "gl-ebenen");
    await q.waitForTimeout(300);
    await change(q, lesson, "gl-bewegung");
    await p.waitForTimeout(300);
    (await sync(q), await sync(p));
    const a = both(await saved(p)),
      want = "1200,1060,gl-bewegung+gl-ebenen+gl-lage";
    check(`${n}: a lesson in each, both are there`, a === want && both(srv.row.data) === want, [a, both(srv.row.data)]);
    // (and on the page: what the first one shows is not the older one)
    await p.bringToFront();
    const shown = await p.evaluate(() => new Promise((ok) => cloudApply((v) => v).then((v) => ok(Object.keys(v.best).length))));
    check(`${n}: the page that did not learn it knows it, too`, shown === 3, shown);
    (quiet(p, n), await shut(p));
  }
  // two tabs: the account's answer to one of them is long on its way. Meanwhile the other one opens a chest, learns and sends it. What
  // the late answer does not have yet was not taken back
  {
    const n = "two tabs, a late answer",
      srv = account();
    let hold = null,
      asked = 0,
      q = null;
    const net = async (r) => {
        if (r.request().method() !== "GET" || !/\/progress$/.test(new URL(r.request().url()).pathname)) return srv.net(r);
        // (how often the second tab asks)
        r.request().frame().page() === q && asked++;
        if (!hold) return srv.net(r);
        const f = hold;
        let a = null;
        ((hold = null), await srv.net({ request: () => r.request(), fulfill: async (o) => (a = o), abort: async () => {} }), await f());
        return r.fulfill(a);
      },
      p = await device(b, srv, { net });
    q = await p.ctx.newPage();
    await q.addInitScript("window.__anaTest = 1");
    await q.goto(p.url());
    await q.waitForFunction(() => typeof window.__anaGo === "function" && CLOUD.user && CLOUD.status === "ok" && CLOUD.profile, null, { timeout: 30000 });
    await sync(q);
    const was = await saved(p),
      rev = srv.row.rev;
    hold = async () => {
      (await change(p, opens, CHEST), await change(p, lesson, "gl-ebenen"), await sync(p));
      await q.waitForTimeout(300);
    };
    asked = 0;
    await sync(q);
    const mid = await saved(p),
      N = asked;
    (await change(q, lesson, "gl-bewegung"), await sync(q), await sync(p));
    const z = await saved(p),
      won = Object.fromEntries(NUMS.map((k) => [k, mid[k] - was[k] - ({ coins: 530, xp: 600 }[k] || 0)]));
    check(`${n}: it was overtaken, and is asked for once more`, !hold && srv.row.rev > rev && N === 2, [rev, srv.row.rev, N]);
    check(`${n}: nothing is taken back`, typeof mid.chests[CHEST] == "string" && won.coins > 0 && won.xp === 0 && NUMS.every((k) => won[k] >= 0), [was.chests, nums(was), mid.chests, nums(mid)]);
    check(`${n}: nor later on`, NUMS.every((k) => z[k] === mid[k] + ({ coins: 30, xp: 100 }[k] || 0)) && nums(z) === nums(srv.row.data) && Object.keys(z.best).length === 3, [nums(mid), nums(z), nums(srv.row.data)]);
    (quiet(p, n), await shut(p));
  }
  // two tabs at the same moment, after another device has learnt: both hold the same answer, one of them is quicker and brings it in. The
  // other one does not bring it in a second time
  {
    const n = "two tabs at the same moment",
      srv = account(),
      p = await device(b, srv),
      q = await beside(p);
    (await ready(q), await sync(q));
    const was = await saved(p);
    srv.row = { rev: srv.row.rev + 1, data: { ...srv.row.data, xp: srv.row.data.xp + 100, coins: srv.row.data.coins + 10 } };
    await change(p, learnt, 5);
    await q.waitForTimeout(300);
    // (the second tab stands still right before what came goes into its progress)
    await q.evaluate(() => {
      const f = CLOUD.apply,
        on = new Promise((ok) => (window.__on = ok));
      CLOUD.apply = (g) => ((CLOUD.apply = f), (window.__held = 1), on.then(() => f(g)));
      cloudSync();
    });
    await q.waitForFunction(() => window.__held);
    await sync(p);
    await q.evaluate(() => window.__on());
    await q.waitForTimeout(900);
    (await sync(q), await sync(p));
    const z = await saved(p);
    check(`${n}: what the other device has learnt is added once`, [z.xp - was.xp, z.coins - was.coins, srv.row.data.xp - was.xp].join() === "105,15,105", [nums(was), nums(z), nums(srv.row.data)]);
    check(`${n}: nor does it ask on and on`, (await q.evaluate(() => [CLOUD.again, CLOUD.busy, CLOUD.tries])).every((v) => !v), await q.evaluate(() => [CLOUD.again, CLOUD.busy, CLOUD.tries]));
    (quiet(p, n), await shut(p));
  }
  // two tabs, and both ask which progress counts: answered in one of them, the question goes in the other one, too. (Answered there as well,
  // the account's progress came in twice)
  for (const how of ["merge", "take"]) {
    const n = `two tabs, the question in both, ${how === "merge" ? "brought together" : "the account's taken"}`,
      srv = account();
    srv.row = { rev: 7, data: { ...STATE, xp: 5000, coins: 800, salt: "zz", best: { "gl-ebenen": 1 }, log: { [ymd(3)]: 400 }, lastDay: ymd(3), chests: {} } };
    const p = await open(b, { ui, state: STATE, net: srv.net, init: srv.login }),
      q = await beside(p),
      asks = (t) => t.waitForFunction(() => !!CLOUD.ask, null, { timeout: 15000 }).then(() => !0, () => !1);
    check(`${n}: asked in both`, (await asks(p)) && (await asks(q)));
    await q.evaluate((a) => CLOUD.ask.done(a), how);
    await q.waitForFunction(() => CLOUD.status === "ok" && !CLOUD.busy && !CLOUD.again, null, { timeout: 15000 });
    const gone = await p.waitForFunction(() => !CLOUD.ask, null, { timeout: 4000 }).then(() => !0, () => !1);
    check(`${n}: answered in one, it is gone in the other`, gone);
    gone || (await p.evaluate((a) => CLOUD.ask.done(a), how));
    (await sync(p), await sync(q));
    const z = await saved(p),
      want = how === "merge" ? 6000 : 5000;
    check(`${n}: counted once, here and in the account`, z.xp === want && srv.row.data.xp === want && z.coins === srv.row.data.coins && z.coins <= 1800, [want, nums(z), nums(srv.row.data)]);
    (quiet(p, n), await shut(p));
  }
  // the account's progress is set back, from a backup: what was learnt since is on the device, and comes back to the account. Another
  // device that was quicker has brought its own part back already: then both count
  for (const other of [0, 1]) {
    const n = `set back from a backup${other ? ", another device was quicker" : ""}`,
      srv = account(),
      p = await device(b, srv);
    const old = JSON.parse(JSON.stringify(srv.row));
    for (const id of ["gl-ebenen", "gl-bewegung"]) (await change(p, lesson, id), await change(p, learnt, 5), await sync(p));
    const a = await saved(p),
      rev = srv.row.rev;
    srv.row = other ? { rev: old.rev + 1, data: { ...a, coins: a.coins + 70, xp: a.xp + 200, best: { ...a.best, "gl-zelle": 1 } } } : old;
    (await change(p, learnt, 1), await sync(p), await sync(p));
    const z = await saved(p),
      want = [a.coins + 1 + (other ? 70 : 0), a.xp + 1 + (other ? 200 : 0), other ? 4 : 3].join();
    check(`${n}: nothing is lost`, old.rev < rev && [z.coins, z.xp, Object.keys(z.best).length].join() === want && [srv.row.data.coins, srv.row.data.xp, Object.keys(srv.row.data.best).length].join() === want, [old.rev, rev, want, nums(z), nums(srv.row.data), Object.keys(z.best)]);
    (quiet(p, n), await shut(p));
  }
  // the browser has no room left: what is learnt goes to the account all the same
  {
    const n = "a browser without room",
      srv = account(),
      p = await device(b, srv);
    await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("no room", "QuotaExceededError"); }; });
    for (const id of ["gl-ebenen", "gl-bewegung"]) (await change(p, lesson, id), await sync(p));
    await sync(p);
    check(`${n}: two lessons, both are in the account, once`, both(srv.row.data) === "1200,1060,gl-bewegung+gl-ebenen+gl-lage", both(srv.row.data));
    (quiet(p, n), await shut(p));
  }
  // room for little only: the progress is not kept, what is known of the account would be. At the next start the older progress meets the
  // account as it was then, and nothing seems to have been taken back
  {
    const n = "a browser with little room",
      srv = account(),
      p = await device(b, srv);
    await p.evaluate(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith("ana:")) throw new DOMException("no room", "QuotaExceededError"); return f.call(this, k, v); }; });
    for (const id of ["gl-ebenen", "gl-bewegung"]) (await change(p, lesson, id), await sync(p));
    await p.home();
    (await ready(p), await sync(p));
    const a = both(await saved(p));
    check(`${n}: opened again, both lessons are there`, a === "1200,1060,gl-bewegung+gl-ebenen+gl-lage" && both(srv.row.data) === a, [a, both(srv.row.data)]);
    (quiet(p, n), await shut(p));
  }
  // a file loaded while signed in: an old one of this progress takes nothing from the account; another one's is asked about
  for (const [n, file, answer, want] of [
    ["an old file of this progress", { ...STATE, xp: 400, coins: 300, best: {}, log: {}, chests: {} }, null, "1100,1030,gl-ebenen+gl-lage"],
    ["a file of another progress, brought together", { ...STATE, xp: 400, coins: 300, salt: "zz", best: { "gl-bewegung": 1 }, log: { [ymd(3)]: 400 }, lastDay: ymd(3), chests: {} }, "merge", "1500,1270,gl-bewegung+gl-ebenen+gl-lage"],
    ["a file of another progress, the account's taken", { ...STATE, xp: 400, coins: 300, salt: "zz", best: { "gl-bewegung": 1 }, log: { [ymd(3)]: 400 }, lastDay: ymd(3), chests: {} }, "take", "1100,1030,gl-ebenen+gl-lage"],
  ]) {
    const srv = account(),
      p = await device(b, srv);
    (await change(p, lesson, "gl-ebenen"), await sync(p));
    await p.evaluate((v) => loadProgressFile({ app: "anatomia", v: 1, data: { "ana:anatomia-v1": JSON.stringify(v) } }), file);
    await p.home();
    const asked = await p.waitForFunction(() => (CLOUD.ask ? 2 : CLOUD.user && CLOUD.status === "ok" && CLOUD.profile ? 1 : 0), null, { timeout: 30000 }).then((h) => h.jsonValue());
    answer && asked === 2 && (await p.evaluate((a) => CLOUD.ask.done(a), answer));
    (await ready(p), await sync(p));
    const s = await saved(p);
    // (the present of the beginning, 60 Taler at that time, counts once for both)
    const got = both(s);
    check(`${n}: ${answer ? "asked" : "not asked"}`, (asked === 2) === !!answer, asked);
    check(`${n}: nothing of the account is lost`, got === want && both(srv.row.data) === both(s), [got, both(srv.row.data)]);
    (quiet(p, n), await shut(p));
  }
  // (in the settings, with a lesson that the account does not have yet: it goes there first. Without a connection nothing is loaded)
  {
    const n = "a file, and a lesson not sent yet",
      srv = account(),
      L = line(srv),
      p = await device(b, srv, L),
      file = { name: "anatomin-fortschritt.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "anatomia", v: 1, data: { "ana:anatomia-v1": JSON.stringify({ ...STATE, xp: 400, coins: 300, best: {}, log: {}, chests: {} }) } })) },
      want = "1100,1030,gl-ebenen+gl-lage";
    p.on("dialog", (d) => d.accept());
    await p.go({ name: "settings" }, 400);
    await change(p, lesson, "gl-ebenen");
    L.off = !0;
    await p.evaluate(() => (window.__old = 1));
    await p.setInputFiles("[data-load-file]", file);
    const said = await p.waitForFunction(() => ((e) => e && e.textContent === _T("Keine Verbindung. Bitte prüfe dein Internet."))(document.querySelector("[data-move-msg]")), null, { timeout: 20000 }).then(() => 1, () => 0);
    check(`${n}: without a connection it says so, and everything stays`, said && (await p.evaluate(() => window.__old === 1)) && both(await saved(p)) === want && both(srv.row.data) === "1000,1000,gl-lage", [said, both(await saved(p)), both(srv.row.data)]);
    L.off = !1;
    if (said) {
      await p.setInputFiles("[data-load-file]", file);
      await p.waitForFunction(() => !window.__old && typeof CLOUD == "object", null, { timeout: 20000 });
      (await ready(p), await sync(p));
      const s = await saved(p);
      check(`${n}: the lesson is in the account, and here again`, both(srv.row.data) === want && both(s) === want, [both(srv.row.data), both(s)]);
    }
    (quiet(p, n), await shut(p));
  }
  // the other device sends many times before the first one comes back and hears that its own upload had arrived
  {
    const n = "twenty uploads later",
      srv = account(),
      L = line(srv),
      p = await device(b, srv, L);
    await change(p, learnt, 500);
    L.lose = !0;
    await sync(p, !1);
    const q = await device(b, srv, null, { state: { ...STATE, coins: 0, xp: 0, best: {}, log: {}, salt: void 0, chests: {} } });
    for (let i = 0; i < 20; i++) (await change(q, learnt, 1), await sync(q));
    L.off = !1;
    (await sync(p), await sync(p));
    const s = await saved(p);
    check(`${n}: still counted once`, [s.coins, s.xp].join() === "1520,1520" && [srv.row.data.coins, srv.row.data.xp].join() === "1520,1520", [nums(s), nums(srv.row.data)]);
    (quiet(p, n), quiet(q, n), await shut(p), await shut(q));
  }
  // an older version has made a closed one of an opened chest: it stays open
  {
    const n = "an older version on the other device",
      srv = account(),
      p = await device(b, srv);
    (await change(p, opens, CHEST), await sync(p));
    const was = await saved(p);
    srv.row = { rev: srv.row.rev + 1, data: { ...srv.row.data, chests: { ...srv.row.data.chests, [CHEST]: 0 } } };
    await sync(p);
    const s = await saved(p);
    check(`${n}: an opened chest stays open`, s.chests[CHEST] === was.chests[CHEST] && srv.row.data.chests[CHEST] === was.chests[CHEST] && nums(s) === nums(was), [was.chests, nums(was), s.chests, nums(s), srv.row.data.chests]);
    (quiet(p, n), await shut(p));
  }
  // yesterday was learnt on the other device. Here the Serien-Schutz would take it: its page waits until the account has answered, and
  // does not come then; without an answer it comes after a while
  for (const [n, other, slow, want] of [
    ["learnt elsewhere yesterday", !0, 1500, "nothing"],
    ["missed yesterday", !1, 1500, "the page"],
    ["missed yesterday, and no answer", !1, 0, "the page"],
  ]) {
    const srv = account(),
      Z = { ...STATE, streak: 6, bestStreak: 6, freezes: 2, lastDay: ymd(2), log: Object.fromEntries([2, 3, 4, 5, 6, 7].map((d) => [ymd(d), 90])), chests: {} },
      a = await device(b, srv, null, { state: { ...Z, lastDay: ymd(1), log: { ...Z.log, [ymd(1)]: 90 }, streak: 7, bestStreak: 7 } });
    // (this device knows the account's progress from the day before yesterday)
    const rev = srv.row.rev;
    await shut(a);
    const data = other ? srv.row.data : { ...Z };
    srv.row = { rev: rev + 1, data };
    const net = async (r) => (/\/progress/.test(r.request().url()) && r.request().method() === "GET" ? (slow ? (await new Promise((f) => setTimeout(f, slow)), srv.net(r)) : void 0) : srv.net(r)),
      p = await open(b, { ui, state: Z, net, stay: 1, init: `${srv.login}; window.__anaFlame = 1; localStorage.getItem("anatomia-sync") || localStorage.setItem("anatomia-sync", ${JSON.stringify(JSON.stringify({ uid: "00000000-0000-4000-8000-000000000001", rev, base: (({ iceNote, ...v }) => v)(Z) }))})` }),
      t0 = Date.now();
    await p.home();
    let first = null;
    while (Date.now() - t0 < 14000) {
      if (await p.evaluate(() => !!document.querySelector("[data-scene=iced]"))) { first = Date.now() - t0; break; }
      if (slow && Date.now() - t0 > slow + 4500) break;
      await p.waitForTimeout(150);
    }
    const s = await saved(p);
    check(`${n}: ${want}`, want === "nothing" ? first === null && s.freezes === 2 && !s.iceNote && s.streak === 7 : first !== null && first > (slow || 7000) && s.freezes === 1, [first, s.freezes, s.iceNote, s.streak]);
    (quiet(p, n), await shut(p));
  }
};

// ---- an upload that arrives late, and what three devices tell each other
const late = async (b) => {
  {
    const n = "an upload that arrives after the next one was sent",
      srv = account(),
      L = line(srv),
      p = await device(b, srv, L);
    await change(p, learnt, 500);
    L.late = !0;
    await sync(p, !1);
    check(`${n}: it has not arrived`, srv.row.data.xp === 1000 && !!L.wait, srv.row.data.xp);
    await change(p, learnt, 200);
    (await sync(p), await sync(p));
    const s = await saved(p);
    check(`${n}: both counted once`, [s.xp, s.coins, srv.row.data.xp, srv.row.data.coins].join() === "1700,1700,1700,1700" && !L.wait, [nums(s), nums(srv.row.data)]);
    // (the numbers by which a device knows its own uploads again: one for each device, however often it sends)
    const q = await device(b, srv, null, { state: { ...STATE, coins: 0, xp: 0, best: {}, log: {}, salt: void 0, chests: {} } });
    for (let i = 0; i < 6; i++) for (const d of [p, q]) (await change(d, learnt, d === p ? 1 : 2), await sync(d));
    check(`${n}: one number for each device is kept`, (srv.row.data.ups || []).length > 0 && srv.row.data.ups.length <= 2, srv.row.data.ups);
    await sync(p);
    check(`${n}: and everything is there`, [(await saved(p)).xp, srv.row.data.xp].join() === "1718,1718", [(await saved(p)).xp, srv.row.data.xp]);
    (quiet(p, n), quiet(q, n), await shut(p), await shut(q));
  }
  // what two sides have both heard of is added once: a Serien-Schutz that comes back (the day was learnt on the third device), a day
  // missed on both, the Taler of a week and of a duel, the streak's Taler of a day
  const p = await open(b, { ui, state: STATE }),
    d = (k) => ymd(k),
    Z = { ...STATE, freezes: 5, streak: 4, bestStreak: 4, lastDay: d(1), chests: {}, log: { [d(4)]: 50, [d(3)]: 50, [d(1)]: 50 }, iced: [d(2)], iceNote: null };
  for (const [n, l, r, f] of [
    ["a Serien-Schutz both got back", { freezes: 6, iced: [], log: { ...Z.log, [d(2)]: 40 }, xp: 1040 }, { freezes: 6, iced: [], log: { ...Z.log, [d(2)]: 40 }, xp: 1040, coins: 1001 }, (o) => [o.freezes, o.iced.length] + "" === "6,0"],
    ["a Serien-Schutz one of them got back", { freezes: 6, iced: [], log: { ...Z.log, [d(2)]: 40 }, xp: 1040 }, { coins: 1100 }, (o) => [o.freezes, o.iced.length, o.coins] + "" === "6,0,1100"],
    ["today covered on both", { freezes: 4, iced: [d(2), d(0)], lastDay: d(0) }, { freezes: 4, iced: [d(2), d(0)], lastDay: d(0), coins: 1100 }, (o) => [o.freezes, o.iced.length] + "" === "4,2"],
    ["today covered on one, learnt on the other", { freezes: 4, iced: [d(2), d(0)], lastDay: d(0) }, { streak: 5, lastDay: d(0), log: { ...Z.log, [d(0)]: 60 }, xp: 1060 }, (o) => [o.freezes, o.iced.length, o.streak] + "" === "5,1,5"],
    ["the Taler of a week on both", { coins: 1500, gave: { "week-2026-12-21": 500 }, weekGot: ["2026-12-21"] }, { coins: 1540, gave: { "week-2026-12-21": 500 }, weekGot: ["2026-12-21"], xp: 1040 }, (o) => [o.coins, o.gave["week-2026-12-21"], o.weekGot] + "" === "1540,500,2026-12-21"],
    ["the Taler of a duel on both", { coins: 1025, gave: { "duel-d1": 25 }, vs: { w: 1 } }, { coins: 1025, gave: { "duel-d1": 25 }, vs: { w: 1 }, xp: 1040 }, (o) => [o.coins, o.vs.w] + "" === "1025,1"],
    ["two different duels", { coins: 1025, gave: { "duel-d1": 25 }, vs: { w: 1 } }, { coins: 1025, gave: { "duel-d2": 25 }, vs: { w: 1 }, xp: 1040 }, (o) => [o.coins, o.vs.w] + "" === "1050,2"],
  ]) {
    const o = await p.evaluate(([b, l, r]) => [syncMerge(b, l, r), syncMerge(b, r, l)], [Z, { ...Z, ...l }, { ...Z, ...r }]);
    check(`brought together: ${n}`, f(o[0]) && f(o[1]), o.map((v) => [v.freezes, v.iced, v.streak, v.coins, v.gave, v.vs]));
  }
  (quiet(p, "brought together"), await shut(p));
};

// ---- a progress that cannot be read, or has things in it that do not belong there; a new start
const broken = async (b) => {
  // the text itself is broken, or gone: it is put aside, and the account gives its progress. Without an account the app begins anew
  for (const [signed, text] of [[!0, '{"xp": 13'], [!1, '{"xp": 13'], [!0, null]]) {
    const n = `a ${text ? "broken text" : "text that is gone"}, ${signed ? "signed in" : "without an account"}`,
      srv = account();
    if (signed) {
      const a = await device(b, srv);
      (await change(a, learnt, 300), await sync(a), await shut(a));
    }
    const p = await open(b, {
      ui,
      state: STATE,
      net: srv.net,
      init: `${signed ? srv.login : ""}; sessionStorage.getItem("x") || (sessionStorage.setItem("x", "1"), ${text ? `localStorage.setItem("ana:anatomia-v1", '${text}')` : 'localStorage.removeItem("ana:anatomia-v1")'}, localStorage.setItem("anatomia-sync", ${JSON.stringify(JSON.stringify({ uid: "00000000-0000-4000-8000-000000000001", rev: 1, base: STATE }))}));`,
    });
    signed && (await ready(p), await sync(p));
    const s = signed ? await saved(p) : await p.evaluate(() => new Promise((ok) => cloudApply((q) => q).then(ok)));
    check(`${n}: ${signed ? "the account's progress is back" : "a new progress"}`, signed ? [s.xp, s.coins, srv.row.data.xp] + "" === "1300,1300,1300" : s && !s.xp, [s && s.xp, srv.row && srv.row.data.xp]);
    check(`${n}: ${text ? "the text is kept" : "nothing is put aside"}`, (await p.evaluate(() => localStorage.getItem("anatomia-broken"))) === text);
    (quiet(p, n), await shut(p));
  }
  // parts of it are of the wrong kind: what is right stays, the rest is as at the beginning, and every page opens
  {
    const n = "parts of the wrong kind",
      p = await open(b, {
        ui,
        state: { ...STATE, coins: 340, xp: "1200", jokers: -4, log: [1], best: { "gl-lage": 1, "gl-ebenen": null, x: "a" }, srs: { "gl-lage/gl-med": null, y: 5 }, errors: "no", owned: null, claimed: [null, "a-l1"], iced: { a: 1 }, chests: [0], ans: { Kopf: 3 }, daily: { d: 4, list: [null] }, week: "x", plan: 7, lessonLog: null, remAt: {}, vs: 3, gave: [], weekGot: "2026", equipped: null, streakNote: 4, iceNote: "x" },
      }),
      s = await p.evaluate(() => new Promise((ok) => cloudApply((q) => q).then(ok)));
    check(`${n}: what was right is there`, s.coins === 340 && JSON.stringify(s.best) === '{"gl-lage":1}' && s.jokers === 0 && (!s.iced || Array.isArray(s.iced)) && Array.isArray(s.owned) && s.claimed.join() === "a-l1", [s.coins, s.best, s.jokers, s.iced, s.owned, s.claimed]);
    for (const r of [{ name: "home", tab: "learn" }, { name: "home", tab: "profile" }, { name: "streak" }, { name: "shop" }, { name: "week" }, { name: "settings" }]) {
      await p.go(r, 250);
      check(`${n}: ${r.name}${r.tab ? " " + r.tab : ""} opens`, (await p.evaluate(() => document.getElementById("ana-screen").innerText.length)) > 60);
    }
    await p.evaluate(() => window.__anaGo({ name: "home", tab: "learn" }));
    await round(p, "gl-ebenen", !0);
    const z = await saved(p);
    check(`${n}: a lesson counts`, z.best["gl-ebenen"] === 1 && z.coins > 340 && Object.keys(z.log).length > 0, [z.best, z.coins, z.log]);
    (quiet(p, n), await shut(p));
  }
  // starting over: signed in it says that the account is meant as well, and does it
  {
    const n = "starting over",
      say = (p) => p.evaluate(() => document.getElementById("ana-screen").innerText),
      acc = (p) => p.evaluate(() => _T("Damit f\xE4ngst du komplett von vorn an, auch in deinem Konto und auf allen Ger\xE4ten, auf denen du angemeldet bist. Gel\xF6scht wird:")),
      srv = account(),
      p = await device(b, srv),
      q = await open(b, { ui, state: STATE });
    for (const v of [p, q]) await v.go({ name: "reset" }, 400);
    check(`${n}: signed in, the account is named`, (await say(p)).includes(await acc(p)));
    check(`${n}: without an account it is not`, !(await say(q)).includes(await acc(q)) && (await say(q)).length > 100);
    for (const t of ["App zur\xFCcksetzen", "Ja, alles l\xF6schen und neu anfangen"]) {
      await press(p, t);
      await p.waitForTimeout(300);
    }
    (await ready(p), await sync(p));
    const s = await saved(p);
    check(`${n}: the account begins anew, too`, !s.xp && !srv.row.data.xp && !Object.keys(srv.row.data.best || {}).length, [s.xp, srv.row.data.xp, srv.row.data.best]);
    (quiet(p, n), quiet(q, n), await shut(p), await shut(q));
  }
  // starting over after signing out: only this device is meant. Signed in again, the account gives back what it has
  {
    const n = "starting over while signed out",
      srv = account(),
      p = await device(b, srv),
      had = nums(srv.row.data);
    await p.evaluate(() => cloudSignOut());
    await p.go({ name: "reset" }, 400);
    for (const t of ["App zur\xFCcksetzen", "Ja, alles l\xF6schen und neu anfangen"]) {
      await press(p, t);
      await p.waitForTimeout(300);
    }
    const s = await saved(p);
    check(`${n}: this device begins anew, the account does not`, !s.xp && !Object.keys(s.best || {}).length && nums(srv.row.data) === had, [s.xp, had, nums(srv.row.data)]);
    await p.home();
    (await ready(p), await sync(p));
    const z = await saved(p);
    check(`${n}: signed in again, all of it is back`, nums(z) === had && nums(srv.row.data) === had && Object.keys(z.best).length > 0, [had, nums(z), nums(srv.row.data)]);
    (quiet(p, n), await shut(p));
  }
};

// ---- signing out, a server that does not answer, and two people on one device
const out = async (b) => {
  // (the long waits of the app ten times as fast)
  const fast = "; { const T = window.setTimeout; window.setTimeout = (f, ms, ...a) => T(f, ms >= 5e3 ? ms / 10 : ms, ...a); }",
    dead = () => {
      const srv = account(),
        L = { no: !1, hold: null };
      L.srv = srv;
      L.net = async (r) => {
        const q = r.request(),
          up = q.method() === "PATCH" && /\/progress$/.test(new URL(q.url()).pathname);
        if (L.no && q.method() !== "OPTIONS") return new Promise(() => {});
        if (up && L.hold) await L.hold;
        return srv.net(r).catch(() => {});
      };
      return L;
    },
    // signs out; whether that came to an end within this time. asked: what it asked meanwhile, answered with yes (not with no: then it stays)
    leave = (p, ms) => Promise.race([p.evaluate(() => cloudSignOut().then(() => !0)), new Promise((f) => setTimeout(() => f(!1), ms))]),
    asks = (p, yes = !0) => {
      const A = [];
      p.on("dialog", (d) => (A.push(d.message()), yes ? d.accept() : d.dismiss()));
      return A;
    },
    left = (p) => p.evaluate(() => [!!CLOUD.user, localStorage.getItem("anatomia-auth")].join());
  // the last lesson is done while the one before is still on its way, then at once "Abmelden"
  {
    const n = "signed out while it is being agreed",
      L = dead(),
      p = await device(b, L.srv, L);
    let go = null;
    L.hold = new Promise((ok) => (go = ok));
    await change(p, learnt, 50);
    await p.evaluate(() => void cloudSync());
    await p.waitForFunction(() => CLOUD.busy && JSON.parse(localStorage.getItem("anatomia-sync")).sent, null, { timeout: 9000 });
    await change(p, learnt, 100);
    const end = leave(p, 15000);
    await p.waitForTimeout(500);
    (go(), (L.hold = null));
    check(`${n}: signed out`, (await end) && (await left(p)) === "false,", await left(p));
    check(`${n}: the last lesson is in the account`, [L.srv.row.data.xp, (await saved(p)).xp].join() === "1150,1150", [nums(L.srv.row.data), nums(await saved(p))]);
    (quiet(p, n), await shut(p));
  }
  // in a dead spot nothing is answered any more: signed out all the same, and what could not be sent goes the next time
  {
    const n = "signed out without any answer",
      L = dead(),
      p = await device(b, L.srv, L, { init: L.srv.login + fast }),
      asked = asks(p);
    await change(p, learnt, 100);
    L.no = !0;
    check(`${n}: it comes to an end`, await leave(p, 9000));
    check(`${n}: asked before, once`, asked.length === 1 && /Trotzdem abmelden/.test(asked[0]), asked);
    check(`${n}: signed out, and it stays so`, (await left(p)) === "false,", await left(p));
    check(`${n}: nothing of it is left running`, (await p.evaluate(() => [!!CLOUD.busy, cloudRun.size, CLOUD.status].join())) === "false,0,off", await p.evaluate(() => [!!CLOUD.busy, CLOUD.status]));
    check(`${n}: the progress is still on the device`, (await saved(p)).xp === 1100 && L.srv.row.data.xp === 1000, [(await saved(p)).xp, L.srv.row.data.xp]);
    L.no = !1;
    await p.home();
    (await ready(p), await sync(p));
    check(`${n}: signed in again, it goes to the account`, [(await saved(p)).xp, L.srv.row.data.xp].join() === "1100,1100", [(await saved(p)).xp, L.srv.row.data.xp]);
    (quiet(p, n), await shut(p));
  }
  // the session has run out and there is no connection to renew it: the library would keep it, and the account would be back at the next start
  {
    const n = "signed out with a run-out session, no connection",
      srv = account(),
      L = line(srv),
      p = await device(b, srv, L, { init: srv.login + fast });
    const asked = asks(p);
    L.off = !0;
    await p.evaluate(() => {
      const a = JSON.parse(localStorage.getItem("anatomia-auth"));
      localStorage.setItem("anatomia-auth", JSON.stringify({ ...a, expires_at: Math.round(Date.now() / 1000) - 60, expires_in: 0 }));
    });
    check(`${n}: it comes to an end`, await leave(p, 9000));
    check(`${n}: signed out, and it stays so`, (await left(p)) === "false,", await left(p));
    // (the account has all of it already)
    check(`${n}: not asked about anything that is missing`, !asked.length, asked);
    await shut(p);
  }
  // a slow line: after ten seconds the last lesson is still on its way. It is asked whether to sign out all the same, and who stays has it in
  // the account a little later
  {
    const n = "signed out on a slow line",
      L = dead(),
      p = await device(b, L.srv, L, { init: L.srv.login + fast }),
      asked = asks(p, !1);
    let go = null;
    L.hold = new Promise((ok) => (go = ok));
    await change(p, learnt, 100);
    check(`${n}: it is asked, and with a no one stays signed in`, (await leave(p, 9000)) && asked.length === 1 && (await left(p)).startsWith("true,{"), [asked, await left(p)]);
    (go(), (L.hold = null));
    await p.waitForFunction(() => !CLOUD.busy && CLOUD.status === "ok", null, { timeout: 9000 }).catch(() => {});
    check(`${n}: the last lesson is in the account`, L.srv.row.data.xp === 1100, nums(L.srv.row.data));
    check(`${n}: after that nobody is asked`, (await leave(p, 9000)) && asked.length === 1 && (await left(p)) === "false,", [asked, await left(p)]);
    (quiet(p, n), await shut(p));
  }
  // ... and a whole progress can take longer than a minute on it: that is not given up
  {
    const n = "an upload that takes 75 seconds",
      L = dead(),
      p = await device(b, L.srv, L, { init: L.srv.login + fast });
    let sent = 0;
    p.on("request", (q) => q.method() === "PATCH" && sent++);
    L.hold = new Promise((ok) => setTimeout(ok, 7500));
    await change(p, (q) => ({ ...q, xp: q.xp + 100, pad: "x".repeat(6e4) }));
    await p.evaluate(() => cloudSync());
    check(`${n}: it arrives with the first try`, (await p.evaluate(() => CLOUD.status)) === "ok" && sent === 1 && L.srv.row.data.xp === 1100, [await p.evaluate(() => CLOUD.status), sent, L.srv.row.data.xp]);
    (quiet(p, n), await shut(p));
  }
  // signed out in another tab in the middle of a duel: its result belongs to the account that has played it, and goes once that is back
  {
    const n = "a duel, signed out meanwhile",
      got = [],
      srv = account({ duel_play: (a) => (got.push(a), { ok: !0 }) }),
      p = await device(b, srv),
      q = await beside(p),
      uid = await p.evaluate(() => CLOUD.user.id);
    await q.evaluate(() => cloudSignOut());
    await p.waitForFunction(() => !CLOUD.user, null, { timeout: 9000 });
    await p.evaluate(() => vsSend("d1", { p: 900, r: 6, ms: 4e4, s: [150] }));
    check(`${n}: its result is kept for this account`, !got.length && (await p.evaluate(() => (vsMem("out").d1 || {}).u)) === uid, [got.length, await p.evaluate(() => vsMem("out"))]);
    await p.home();
    await ready(p);
    await p.evaluate(() => cloudVersus(!0));
    check(`${n}: sent once it is signed in again`, got.length > 0 && got.every((x) => x.duel === "d1" && x.res.p === 900) && !(await p.evaluate(() => vsMem("out").d1)), got);
    (quiet(p, n), await shut(p));
  }
  // no answer to the very first question: the menu comes after a while, and the progress when there is an answer
  {
    const n = "a new device, no answer",
      L = dead(),
      a = await device(b, L.srv, L);
    await change(a, learnt, 500);
    (await sync(a), await shut(a));
    L.no = !0;
    const p = await open(b, { ui, state: null, net: L.net, init: L.srv.login + fast + "; window.__anaFirst = 1" }),
      menu = () => p.evaluate(() => !!document.querySelector('[data-tabbar]:not([data-tabbar="off"])'));
    await p.waitForFunction(() => CLOUD.user, null, { timeout: 15000 });
    check(`${n}: it waits for the progress at first`, !(await menu()));
    await p.waitForFunction(() => document.querySelector('[data-tabbar]:not([data-tabbar="off"])'), null, { timeout: 5000 }).catch(() => {});
    check(`${n}: then the menu, without an end to the waiting`, await menu(), await p.evaluate(() => [CLOUD.met, CLOUD.status, document.body.innerText.slice(0, 80)]));
    L.no = !1;
    // (the question without an answer is given up after a minute, here six seconds)
    await p.waitForFunction(() => !CLOUD.busy, null, { timeout: 9000 }).catch(() => {});
    await sync(p, !1);
    check(`${n}: and the progress once there is an answer`, ((await saved(p)) || {}).xp === 1500, [nums((await saved(p)) || {}), await p.evaluate(() => [CLOUD.busy, CLOUD.status])]);
    (quiet(p, n), await shut(p));
  }
  // the account's name and friend code did not come at the start: they are asked for again, not only at the next start
  {
    const n = "the name did not come at the start",
      srv = account();
    let fail = !0;
    const net = (r) => (fail && /\/profiles$/.test(new URL(r.request().url()).pathname) && r.request().method() === "GET" ? r.abort() : srv.net(r)),
      p = await open(b, { ui, state: STATE, net, init: srv.login + "; { const now = Date.now; Date.now = () => now() + (window.__later || 0); }" });
    await p.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("take"), CLOUD.status === "ok"), null, { timeout: 30000 });
    // (the library itself asks four times, with a rest in between)
    await p.waitForTimeout(8000);
    check(`${n}: it is missing`, !(await p.evaluate(() => CLOUD.profile)));
    fail = !1;
    await p.evaluate(() => (window.__later = 2e4));
    await change(p, learnt, 5);
    await sync(p);
    check(`${n}: it is there after the next time`, (await p.waitForFunction(() => CLOUD.profile && CLOUD.profile.friend_code, null, { timeout: 5000 }).then((h) => h.jsonValue(), () => "")) === "ABCD2345");
    (quiet(p, n), await shut(p));
  }
  // two people, one device: what the first one's friends page still waited for does not show up for the second one
  {
    const n = "another person signs in",
      srv = account(),
      late = [],
      HERS = { leaderboard: [{ id: "x", name: "Freundin der Ersten", me: !1, look: null, streak: 1, xp: 9000, week_xp: 950 }], friend_requests: { in: [{ id: "x", name: "Freundin der Ersten", at: ymd(0) }], out: [] } },
      net = async (r) => {
        const fn = (new URL(r.request().url()).pathname.match(/\/rpc\/(\w+)$/) || [])[1];
        if (r.request().method() === "OPTIONS" || !HERS[fn] || late.done) return srv.net(r);
        await new Promise((f) => late.push(f));
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(HERS[fn]) }).catch(() => {});
      },
      p = await device(b, srv, { net }),
      names = () => p.evaluate(() => JSON.stringify([CLOUD.board, CLOUD.reqs]));
    await p.evaluate(() => void [cloudBoard(!0), cloudRequests(!0)].forEach((v) => v.catch(() => {})));
    await p.waitForTimeout(600);
    // (signed out by the server or in another tab: what is on its way is not stopped then)
    late.done = !0;
    await p.evaluate(() => {
      const u = CLOUD.user;
      (cloudSet({ user: null, board: null, reqs: null }), cloudSet({ user: { ...u, id: "00000000-0000-4000-8000-000000000002" } }));
      [cloudBoard(!0), cloudRequests(!0)].forEach((v) => v.catch(() => {}));
    });
    await p.waitForFunction(() => CLOUD.board && CLOUD.reqs, null, { timeout: 9000 });
    const own = await names();
    late.forEach((f) => f());
    await p.waitForTimeout(600);
    check(`${n}: sees the own friends, not those of the one before`, late.length > 1 && own.includes("Lernfreund") && (await names()) === own, [late.length, own.slice(0, 200), (await names()).slice(0, 200)]);
    await shut(p);
  }
  // ... the same by the link of a mail that is opened in a second tab: the library tells the first one, and nobody has signed out in between
  {
    const n = "another person signs in in a second tab",
      srv = account(),
      HERS = { board: [{ id: "x", name: "Freundin der Ersten", me: !1, look: null, streak: 1, xp: 9000, week_xp: 950 }], reqs: { in: [{ id: "x", name: "Freundin der Ersten", at: ymd(0) }], out: [] } },
      p = await device(b, srv),
      q = await beside(p);
    await ready(q);
    await p.evaluate((v) => cloudSet({ ...v, boardAt: Date.now(), reqsAt: Date.now(), vs: { duels: [{ id: "d", name: "Freundin der Ersten" }], teams: [], off: 0 }, vsAt: Date.now() }), HERS);
    await q.evaluate(() => {
      const t = JSON.parse(localStorage.getItem("anatomia-auth"));
      t.user = { ...t.user, id: "00000000-0000-4000-8000-000000000002" };
      localStorage.setItem("anatomia-auth", JSON.stringify(t));
      new BroadcastChannel("anatomia-auth").postMessage({ event: "SIGNED_IN", session: t });
    });
    await p.waitForFunction(() => CLOUD.user && CLOUD.user.id.endsWith("2"), null, { timeout: 9000 }).catch(() => {});
    const now = await p.evaluate(() => [CLOUD.user && CLOUD.user.id.slice(-1), JSON.stringify([CLOUD.board, CLOUD.reqs, CLOUD.vs])]);
    check(`${n}: nothing of the friends of the one before is left`, now[0] === "2" && !now[1].includes("der Ersten"), now);
    const own = await p.evaluate(() => Promise.all([cloudBoard(!1), cloudRequests(!1)]).then((v) => JSON.stringify(v)));
    check(`${n}: the own ones are asked for`, own.includes("Lernfreund") && !own.includes("der Ersten"), own.slice(0, 200));
    await shut(p);
  }
};

(async () => {
  const T = { answer: answers, closed, joint, two, merge, meet, keep, late, broken, out };
  for (const k of process.argv[2] ? [process.argv[2]] : Object.keys(T)) {
    const b = await start();
    await T[k](b);
    await b.close();
  }
  await end();
})();
