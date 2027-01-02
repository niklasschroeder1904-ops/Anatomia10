// the Taler for a place on the week's leaderboards, with a made-up server of the accounts (lib.js): what the page shows, that they are
// counted once - on two devices, and when the server's answer got lost -, that a late answer gets in nobody's way, what the podium
// sounds and feels like, and that an older server without them changes nothing.
// node prizes.js
const { LANGS, GUEST, open, server, start, check, end, pool, look, shut, ymd, now, round } = require("./lib.js");
const ui = LANGS[0],
  monday = (k = 0) => ymd(((new Date().getDay() + 6) % 7) - 7 * k),
  LAST = monday(-1),
  PAY = { world: [500, 350, 250, 150, 100], group: [300, 200, 150, 100, 50], friends: [150, 100, 75, 50, 25] },
  PLACES = [
    { board: "world", grp: null, place: 4, n: 128, xp: 2310, coins: 150 },
    { board: "group", grp: "medstud", place: 2, n: 41, xp: 2310, coins: 200 },
    { board: "friends", grp: null, place: 1, n: 6, xp: 2310, coins: 150 },
  ],
  // the boards: me (980 XP) shares the second place
  XP = [1240, 980, 980, 610, 420, 90],
  who = (i) => ({ name: i === 1 ? "Test" : "Lernfreund " + i, me: i === 1, look: null, streak: i }),
  // (o.X: other XP; o.gone: whom I have blocked, missing on the boards of everyone and of the group, but counted in the places)
  boards = (o = {}) => {
    const X = o.X || XP,
      T = X.map((v, i) => ({ ...who(i), rank: 1 + X.filter((x) => x > v).length, value: v })),
      see = T.filter((x, i) => !(o.blocked || []).includes(i));
    return {
    leaderboard: () => X.slice(0, o.few || 9).map((v, i) => ({ ...who(i), id: "f" + i, xp: 5000 + v, week_xp: v })),
    global_board: () => ({ top: see, me: T[1], total: o.total || X.length }),
    group_board: () => ({ mine: "medstud", groups: [{ grp: "medstud", rank: 1, value: 700, n: X.length, per: 700, total: 4200 }], top: see, me: T[1], size: X.length }),
    friend_requests: () => ({ in: [], out: [] }),
    versus: () => ({ duels: [], teams: [] }),
    };
  },
  // the server's part of the prizes: a week is handed out once (supabase/schema.sql, 12.)
  prizes = (o = {}) => {
    const W = { id: LAST, coins: 500, took: false, places: PLACES, ...o.week };
    return {
      ...boards(o),
      week_prizes: () => ({ last: LAST, from: o.from || new Date(Date.now() - 36e5).toISOString(), open: !!o.open, pay: PAY, weeks: o.open ? [] : [W] }),
      week_take: ({ week }) => (o.gone || week !== W.id ? { ok: false, error: "gone" } : W.took ? { ok: false, error: "took" } : ((W.took = true), { ok: true, coins: W.coins })),
    };
  },
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1"))),
  text = (p, s) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(" | "), s),
  STATE = { ...GUEST, coins: 340, lastDay: ymd(0), best: { "gl-lage": 1 }, log: { [ymd(0)]: 120 }, stepsOff: 1, figOk: 1 },
  // a page that is signed in, on the leaderboards
  device = async (b, srv, o = {}) => {
    const p = await open(b, { ui, state: STATE, net: srv.net, init: srv.login, ...o });
    // (a second device of the account: asked which progress counts, the account's)
    await p.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("take"), CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile), null, { timeout: 20000 });
    await p.go({ name: "friends" }, 300);
    o.old || (await p.waitForFunction(() => CLOUD.prizes, null, { timeout: 20000 }));
    await p.waitForTimeout(250);
    return p;
  },
  quiet = (p, n) => check(`${n}: no errors`, !p.err.length && !p.forms, p.err.slice(0, 2)),
  take = async (p, ms = 700) => (await p.click("[data-prize-take]"), await p.waitForTimeout(ms));

(async () => {
  const b = await start();
  const T = [
    async () => {
      const srv = server(prizes()),
        p = await device(b, srv),
        n = "one device";
      const card = await text(p, "[data-prize]");
      check(`${n}: the card names the three places and the Taler`, /150/.test(card) && /200/.test(card) && /500/.test(card) && (await p.$$("[data-prize]")).length === 1, card);
      check(`${n}: the strip tells what my place would bring now (shared second: 100)`, (await p.getAttribute("[data-prize-strip=friends]", "data-prize-mine")) === "100", await text(p, "[data-prize-strip]"));
      check(`${n}: a shared place has the same medal`, (await p.$$eval("[data-board-row]", (L) => L.map((e) => e.querySelector("span").textContent).join())) === "🥇,🥈,🥈,4,5,6");
      const l = await p.evaluate(look);
      check(`${n}: nothing cut off or left over`, !l.forms.length && !l.cut.length && l.over <= 0, l);
      await p.shot("prizes-card", 1);
      await p.evaluate(() => (window.__anaFlame = 1));
      await take(p, 500);
      check(`${n}: the podium comes`, (await p.getAttribute("[data-scene]", "data-scene")) === "prize", await text(p, "[data-scene]"));
      const s = await saved(p);
      check(`${n}: 500 Taler more, noted`, s.coins === 840 && `${s.weekGot}` === LAST, [s.coins, s.weekGot]);
      await p.waitForTimeout(4600);
      check(`${n}: the page says what came and what there is now`, /840/.test(await text(p, "[data-prize-won]")) && (await p.$$("[data-prize-row]")).length === 3, await text(p, "[data-prize-won]"));
      await p.click("[data-scene-go]");
      await p.waitForTimeout(400);
      check(`${n}: back on the leaderboards, nothing left to collect`, (await p.$("[data-friends],[data-board-row]")) && !(await p.$("[data-prize]")));
      await p.go({ name: "home", tab: "learn" });
      check(`${n}: the start page does not call any more`, !(await p.$("[data-prize-tile]")));
      quiet(p, n);
      await shut(p);
    },
    async () => {
      const srv = server(prizes()),
        A = await device(b, srv),
        B = await device(b, srv),
        n = "two devices";
      // both show it; the start page and "Profil" call
      await B.go({ name: "home", tab: "learn" });
      check(`${n}: the start page calls`, /500/.test(await text(B, "[data-prize-tile]")), await text(B, "[data-now]"));
      await B.click("[data-prize-tile]");
      await B.waitForTimeout(400);
      check(`${n}: its tile leads to the leaderboards`, !!(await B.$("[data-prize-take]")));
      await take(A);
      await take(B);
      const say = await text(B, "#ana-screen");
      check(`${n}: the second is told it has been collected`, say.includes(await B.evaluate(() => _T("Die Taler hast du schon auf einem anderen Gerät abgeholt."))) && !(await B.$("[data-prize]")));
      check(`${n}: nothing more on the second`, (await saved(B)).coins === 340, (await saved(B)).coins);
      for (const p of [A, B, A]) await p.evaluate(() => cloudSync());
      const [a, c] = [await saved(A), await saved(B)];
      check(`${n}: once on both after the sync`, a.coins === 840 && c.coins === 840 && `${a.weekGot}` === LAST && `${c.weekGot}` === LAST, [a.coins, c.coins, a.weekGot, c.weekGot]);
      (quiet(A, n), quiet(B, n), await shut(A), await shut(B));
    },
    async () => {
      // the server hands them out, but its answer gets lost: the next tap brings them, once
      const srv = server(prizes()),
        p = await device(b, srv),
        n = "a lost answer";
      srv.lose = ["week_take"];
      await take(p);
      check(`${n}: said, and nothing counted yet`, (await saved(p)).coins === 340 && !!(await p.$("[data-prize-take]")), (await saved(p)).coins);
      await take(p);
      const s = await saved(p);
      check(`${n}: the second tap brings them once`, s.coins === 840 && `${s.weekGot}` === LAST && srv.calls.filter((c) => c[0] === "week_take").length === 2, [s.coins, s.weekGot]);
      (quiet(p, n), await shut(p));
    },
    async () => {
      // the same, and the app is closed then and opened again later
      const srv = server(prizes()),
        p = await device(b, srv),
        n = "a lost answer, the app opened again";
      srv.lose = ["week_take"];
      await take(p);
      await p.home();
      await p.waitForFunction(() => CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile, null, { timeout: 20000 });
      await p.go({ name: "friends" }, 300);
      await p.waitForFunction(() => CLOUD.prizes, null, { timeout: 20000 });
      await p.waitForTimeout(400);
      check(`${n}: the card is still there`, !!(await p.$("[data-prize-take]")) && (await saved(p)).coins === 340, (await saved(p)).coins);
      await take(p, 900);
      const s = await saved(p);
      check(`${n}: and brings them, once`, s.coins === 840 && `${s.weekGot}` === LAST && !(await p.$("[data-prize-take]")), [s.coins, s.weekGot]);
      (quiet(p, n), await shut(p));
    },
    async () => {
      // one device asks without a connection: nothing arrives. The other one collects them, then the first one asks again
      const srv = server(prizes());
      let off = !0;
      const A = await device(b, srv, { net: (r) => (off && /rpc\/week_take/.test(r.request().url()) && r.request().method() === "POST" ? ((off = !1), r.abort()) : srv.net(r)) }),
        B = await device(b, srv),
        n = "asked without a connection, collected on the other device";
      await take(A);
      check(`${n}: nothing yet on the first`, (await saved(A)).coins === 340 && !srv.calls.some((c) => c[0] === "week_take"), (await saved(A)).coins);
      await take(B);
      await B.evaluate(() => cloudSync());
      // (they have come with the progress: no podium for Taler that are there already)
      await A.evaluate(() => (window.__anaFlame = 1));
      await take(A, 1200);
      check(`${n}: the first says so, and shows no podium`, !(await A.$("[data-scene]")) && !(await A.$("[data-prize-take]")) && /schon|already/.test(await text(A, "#ana-screen")), (await text(A, "#ana-screen")).slice(0, 300));
      for (const p of [A, B, A]) await p.evaluate(() => cloudSync());
      const [a, c] = [await saved(A), await saved(B)];
      check(`${n}: once on both`, a.coins === 840 && c.coins === 840 && `${a.weekGot}` === LAST, [a.coins, c.coins, a.weekGot]);
      (quiet(A, n), quiet(B, n), await shut(A), await shut(B));
    },
    async () => {
      // the first device's question had got through, only its answer was lost. The other one shows them as collected; then the first one
      // asks again while the other cannot be heard: it counts them, and so has the other one by then. Together they count once
      const srv = server(prizes());
      let deaf = !1;
      const way = (r) => (deaf && /\/progress$/.test(new URL(r.request().url()).pathname) ? r.abort() : srv.net(r)),
        A = await device(b, srv),
        B = await device(b, srv, { net: way }),
        n = "counted on two devices that did not hear of each other";
      srv.lose = ["week_take"];
      await take(A);
      check(`${n}: nothing yet on the first`, (await saved(A)).coins === 340 && srv.calls.filter((c) => c[0] === "week_take").length === 1, (await saved(A)).coins);
      deaf = !0;
      srv.rpc.week_take = ({ week }) => ({ ok: week === LAST, coins: 500 });
      await take(B);
      await round(B, "gl-ebenen", !0);
      const b1 = await saved(B);
      srv.rpc.week_take = () => ({ ok: !1, error: "took" });
      await take(A, 1200);
      const a1 = await saved(A);
      check(`${n}: both have added them`, a1.coins === 840 && b1.coins > 840, [a1.coins, b1.coins]);
      deaf = !1;
      for (const p of [A, B, A, B]) await p.evaluate(() => cloudSync());
      const [a, c] = [await saved(A), await saved(B)];
      check(`${n}: and together once`, a.coins === b1.coins && c.coins === b1.coins && a.xp === b1.xp, [a.coins, c.coins, b1.coins]);
      (quiet(A, n), quiet(B, n), await shut(A), await shut(B));
    },
    async () => {
      // two people share the device: an answer that was lost for the first one is nothing of the second one's, whose Taler of the same week
      // have been collected on another device already
      for (const own of [!1, !0]) {
        const srv = server({ ...prizes(), week_take: () => ({ ok: !1, error: "took" }) }),
          who = own ? "00000000-0000-4000-8000-000000000001" : "00000000-0000-4000-8000-000000000002",
          n = own ? "the lost answer was for this account" : "the lost answer was for somebody else",
          p = await device(b, srv, { init: `${srv.login}; localStorage.setItem("anatomia-vs-take", ${JSON.stringify(JSON.stringify({ [`week-${LAST}-${who}`]: 1 }))})` });
        await take(p, 1200);
        const s = await saved(p);
        check(`${n}: ${own ? "500 Taler" : "no Taler"}`, s.coins === (own ? 840 : 340), s.coins);
        (quiet(p, n), await shut(p));
      }
    },
    async () => {
      // the server's answer takes its time, and who asked has gone on to a lesson meanwhile: no podium over its questions
      const srv = server(prizes()),
        n = "a late answer";
      let go;
      const gate = new Promise((f) => (go = f)),
        p = await device(b, srv, { net: async (r) => (/rpc\/week_take/.test(r.request().url()) && r.request().method() === "POST" && (await gate), srv.net(r)) });
      await p.evaluate(() => (window.__anaFlame = 1));
      await p.click("[data-prize-take]");
      await p.click("[data-topbar] button");
      await p.waitForTimeout(250);
      await p.click("[data-tab=learn]");
      await p.waitForTimeout(250);
      await p.evaluate(() => window.__anaQuiz("gl-ebenen"));
      await p.waitForTimeout(500);
      const a = await p.evaluate(now);
      (go(), await p.waitForTimeout(1800));
      const z = await p.evaluate(now),
        s = await saved(p);
      check(`${n}: the lesson goes on`, !!a && !!z && a.id === z.id && !(await p.$("[data-scene]")), [a && a.id, z && z.id]);
      check(`${n}: the Taler are there`, s.coins === 840 && `${s.weekGot}` === LAST, [s.coins, s.weekGot]);
      (quiet(p, n), await shut(p));
    },
    // what the podium sounds and feels like: with one of the first three places the large one, with the fourth or fifth a small one
    ...[
      ["the first place", PLACES, "podium", 0],
      ["the fourth place", PLACES.slice(0, 1), "podium1", 0],
      ["the first place, less motion", PLACES, "podium", 1],
    ].map(([m, places, want, still]) => async () => {
      const n = "the podium, " + m,
        p = await open(b, {
          ui,
          state: STATE,
          still,
          // everything that is played and felt, one after the other
          init: () => {
            window.__anaFlame = 1;
            window.__log = [];
            for (const k of ["__hap", "__sfx"]) {
              let v;
              Object.defineProperty(window, k, { configurable: !0, get: () => v, set: (x) => ((v = x), window.__log.push(k.slice(2) + ":" + String(x && x[x.length - 1]))) });
            }
          },
        }),
        coins = places.reduce((a, x) => a + x.coins, 0);
      await p.evaluate(() => (window.__log = []));
      await p.go({ name: "prize", prize: { id: LAST, places, coins }, n: coins, had: 340, next: { name: "home" } }, 300);
      await p.waitForFunction(() => { const e = document.querySelector("[data-scene-go]"); return e && +getComputedStyle(e).opacity > 0.95; }, null, { timeout: 15000 });
      await p.waitForTimeout(300);
      const log = await p.evaluate(() => window.__log);
      check(`${n}: heard and felt, each once`, ["hap:", "sfx:"].every((k) => log.filter((x) => x === k + want).length === 1) && !log.some((x) => /podium/.test(x) && !x.endsWith(":" + want)), log);
      (quiet(p, n), await shut(p));
    }),
    async () => {
      // the same, and in between another device got them out of the same account
      const srv = server(prizes()),
        A = await device(b, srv),
        B = await device(b, srv),
        n = "a lost answer, two devices";
      srv.lose = ["week_take"];
      await take(A);
      srv.lose = [];
      // (B has never asked: it is told it is gone; A may have it still)
      await take(B);
      await take(A);
      for (const p of [B, A, B]) await p.evaluate(() => cloudSync());
      const [a, c] = [await saved(A), await saved(B)];
      check(`${n}: once`, a.coins === 840 && c.coins === 840, [a.coins, c.coins]);
      (await shut(A), await shut(B));
    },
    async () => {
      const srv = server(boards()),
        p = await device(b, srv, { old: 1 }),
        n = "an older server";
      check(`${n}: nothing of it on the page, the board as ever`, !(await p.$("[data-prize],[data-prize-strip]")) && (await p.$$("[data-board-row]")).length === 6);
      check(`${n}: asked once only`, srv.calls.filter((c) => c[0] === "week_prizes").length === 1, srv.calls.map((c) => c[0]));
      (quiet(p, n), await shut(p));
    },
    async () => {
      const srv = server(prizes({ open: true, from: new Date(Date.now() + 5 * 36e5).toISOString(), few: 2 })),
        p = await device(b, srv, { w: 320, h: 568 }),
        n = "a week not closed yet";
      const t = await text(p, "[data-prize-strip]");
      check(`${n}: says from when, and that three are needed`, (await p.getAttribute("[data-prize-strip]", "data-prize-mine")) === "0" && /\d/.test(t) && !(await p.$("[data-prize]")), t);
      const l = await p.evaluate(look);
      check(`${n}: nothing cut off on the smallest phone`, !l.forms.length && !l.cut.length && l.over <= 0, l);
      (quiet(p, n), await shut(p));
    },
    async () => {
      // hidden from the leaderboards: there nothing is promised; the friends' board stays
      const srv = server(prizes({ gone: true }));
      srv.profile.public = false;
      const p = await device(b, srv),
        n = "hidden";
      check(`${n}: my friends' board still tells what it would bring`, (await p.getAttribute("[data-prize-strip=friends]", "data-prize-mine")) === "100");
      await take(p);
      check(`${n}: a week that is gone is said to be gone`, (await text(p, "#ana-screen")).includes(await p.evaluate(() => _T("Diese Taler gibt es nicht mehr."))) && (await saved(p)).coins === 340 && !(await p.$("[data-prize]")));
      await p.click("[data-board-scope=world]").catch(() => check(`${n}: the switch to everyone`, 0));
      await p.waitForTimeout(500);
      check(`${n}: nothing promised on everyone's board`, (await p.getAttribute("[data-prize-strip=world]", "data-prize-mine")) === "0", await text(p, "[data-prize-strip]"));
      (quiet(p, n), await shut(p));
    },
    // what the strip over each board promises is what the server would pay: with people I have blocked, at the end, with few people
    ...[
      // [name, XP (mine is the second), whom I have blocked, friends, everyone, group, is the rule of the three people said?]
      ["as they stand", XP, [], 100, 350, 200, 0],
      ["somebody blocked is before me", [1240, 610, 980, 980, 420, 90], [0, 2], 50, 150, 100, 0],
      ["only blocked people are behind me", [1240, 610, 980, 420], [3], 75, 250, 150, 0],
      ["I am the last, somebody before me is blocked", [1240, 610, 980, 700], [2], 0, 0, 0, 0],
      ["all the same XP", [500, 500, 500], [], 0, 0, 0, 0],
      ["two with 100 XP", [500, 400, 90], [], 0, 0, 0, 1],
      ["the third one with 100 XP is blocked, before me", [500, 400, 450, 90], [2], 75, 250, 150, 0],
      ["fewer than 100 XP", [500, 90, 450, 300, 10], [], 0, 0, 0, 0],
    ].map(([m, X, blocked, ...want]) => async () => {
      const srv = server(prizes({ X, blocked })),
        p = await device(b, srv),
        n = "the strip, " + m,
        three = want.pop();
      for (const [i, s] of ["friends", "world", "groups"].entries()) {
        s === "friends" || (await p.click(`[data-board-scope=${s}]`), await p.waitForTimeout(450));
        const r = await p.evaluate(() => [...document.querySelectorAll("[data-prize-strip]")].map((e) => [e.dataset.prizeMine, e.textContent.includes(_T("Die Taler gibt es, sobald mindestens drei Leute in der Woche 100 XP haben."))]));
        check(`${n}: ${s}: ${want[i]} Taler`, r.length === 1 && +r[0][0] === want[i] && r[0][1] === !!three, r);
      }
      (quiet(p, n), await shut(p));
    }),
  ];
  await pool(T, 4, (f) => f());
  await end(b);
})();
