// the chests: the chances of what is in them (by many rolls), which ones have been earned, what opening one does to the progress, two
// devices of an account, the film of each kind with its own vibration, where they are opened (result, challenges, streak, a joint
// challenge), what the page of the chances says, the Taler a result names, and the shop, that shows what only chests hold and sells none
// of it. node chests.js [rolls|state|film|later|pages|coins|joint|shop]
const { LANGS, GUEST, open, server, start, check, end, pool, look, shut, ymd, now, press, answer, round, choose } = require("./lib.js");
const PART = process.argv[2] || "",
  ui = LANGS[0],
  TODAY = ymd(0),
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1"))),
  text = (p, s) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(" | "), s),
  tap = async (p, s, ms = 450) => (await p.click(s, { timeout: 20000 }), await p.waitForTimeout(ms)),
  has = async (p, s) => !!(await p.$(s)),
  quiet = (p, n) => check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2)),
  STATE = { ...GUEST, coins: 100, jokers: 0, letters: 0, freezes: 0, tokens: 0, lastDay: TODAY, best: { "gl-lage": 1 }, log: { [TODAY]: 120 }, stepsOff: 1, figOk: 1, salt: "a" };

// ---- what is in them ----
const rolls = async (b) => {
  const n = "chances",
    p = await open(b, { ui, state: STATE }),
    N = 24000,
    R = await p.evaluate((N) => {
      const o = [];
      for (let k = 0; k < 4; k++) {
        const c = {},
          h = {},
          r = [0, 0, 0],
          ids = {};
        let sum = 0,
          help = 0,
          most = 0;
        for (let i = 0; i < N; i++) {
          // (as they come in the app: another day and another kind of chest, one word for the whole progress)
          const g = chestRead(chestRoll(`d/2027-${i % 12}-${i % 28}/${k}/x${i}`, "s" + (i % 97), []));
          ((c[g.c] = (c[g.c] || 0) + 1), (sum += g.c));
          const a = Object.keys(CHEST_HELP).find((q) => g[q]);
          a && (help++, (h[a] = (h[a] || 0) + 1));
          g.o && (r[SHOP.find((q) => q.id === g.o).win]++, (ids[g.o] = (ids[g.o] || 0) + 1));
          most = Math.max(most, g.c);
        }
        o.push({ c, h, r, sum: sum / N, help, most, ids, T: CHESTS[k] });
      }
      return o;
    }, N),
    // is a share as it should be: within four times the spread that chance allows
    near = (got, n, want) => Math.abs(got / n - want) < 4 * Math.sqrt((want * (1 - want)) / n) + 1e-9;
  R.forEach((q, k) => {
    const all = q.T.coins.reduce((a, [, w]) => a + w, 0),
      bad = q.T.coins.filter(([v, w]) => !near(q.c[v] || 0, N, w / all)).map(([v, w]) => [v, w / all, (q.c[v] || 0) / N]),
      pieces = q.r.reduce((a, v) => a + v, 0),
      rare = q.T.rare.reduce((a, v) => a + v, 0);
    check(`${n}: ${k}: each sum of Taler comes as often as it should`, !bad.length && Object.keys(q.c).length === q.T.coins.length, bad);
    check(`${n}: ${k}: help in ${q.T.help} of 100`, near(q.help, N, q.T.help / 100), q.help / N);
    check(`${n}: ${k}: each kind of help`, Object.entries(q.T.what).every(([a, [w]]) => near(q.h[a] || 0, q.help, w / Object.values(q.T.what).reduce((x, [y]) => x + y, 0))), q.h);
    check(`${n}: ${k}: a piece of clothing in ${q.T.piece} of 100`, near(pieces, N, q.T.piece / 100), pieces / N);
    check(`${n}: ${k}: special, rare and legendary`, q.r.every((v, i) => near(v, pieces, q.T.rare[i] / rare)), q.r);
    check(`${n}: ${k}: also the small one can hold something precious`, q.r[2] > 0 && q.most === Math.max(...q.T.coins.map(([v]) => v)) && q.most >= 300, [q.r, q.most]);
  });
  const up = (f) => R.every((q, k) => !k || f(q) > f(R[k - 1]));
  check(`${n}: the harder the challenge, the better: Taler`, up((q) => q.sum), R.map((q) => q.sum));
  check(`${n}: the harder the challenge, the better: helps, clothes, legendary ones`, up((q) => q.help) && up((q) => q.r.reduce((a, v) => a + v, 0)) && up((q) => q.r[2]), R.map((q) => [q.help, q.r]));
  check(`${n}: every piece can be found`, R.every((q, k) => !k || Object.keys(q.ids).length === 26), R.map((q) => Object.keys(q.ids).length));
  const S = await p.evaluate(() => {
    const W = SHOP.filter((q) => q.win != null),
      some = (had, n = 600) => Array.from({ length: n }, (_, i) => chestRoll("f//1", "w" + i, had)),
      all = W.map((q) => q.id),
      one = some(all.slice(1)).map(chestRead),
      none = some(all).map(chestRead);
    return {
      n: W.length,
      price: W.filter((q) => q.price != null).map((q) => q.id),
      same: some([]).every((v, i) => v === chestRoll("f//1", "w" + i, [])),
      differ: new Set(some([])).size,
      always: some([]).every((v) => chestRead(v).o),
      last: one.every((g) => g.o === all[0]),
      // (the rarer, the more; as often as the piece would have been)
      instead: none.every((g) => !g.o && [150, 300, 600].includes(g.x)) && ((c) => c[150] > c[300] && c[300] > c[600] && c[600] > 0)(none.reduce((c, g) => ((c[g.x] = (c[g.x] || 0) + 1), c), {})),
      // (another chest of the same day, another word: something else is in it)
      free: new Set(Array.from({ length: 200 }, (_, i) => chestRoll("d/2027-01-01/3", "v" + i, []))).size,
    };
  });
  check(`${n}: 26 pieces, none with a price`, S.n === 26 && !S.price.length, S);
  check(`${n}: the same chest holds the same on every device`, S.same);
  check(`${n}: the word of the progress makes the difference`, S.free > 50 && S.differ > 100, [S.free, S.differ]);
  check(`${n}: "Erste Schritte" always holds a piece`, S.always);
  check(`${n}: what one has does not come again: the last one missing is found`, S.last);
  check(`${n}: with all of them there are Taler instead`, S.instead);
  (quiet(p, n), await shut(p));
};

// ---- the progress ----
const state = async (b) => {
  const n = "progress",
    p = await open(b, { ui, state: STATE }),
    R = await p.evaluate(() => {
      const o = {},
        T = todayStr(),
        day = (k) => calShift(T, -k),
        ids = ["e-lesson", "m-rev20", "h-xp"].map((q) => (DAILY_BY[q] ? q : null)),
        by = (t) => Object.values(DAILY_BY).find((q) => q.tier === t).id,
        I = [by(0), by(1), by(2)],
        base = { ...DEFAULT_STATE, coins: 100, salt: "z", stepsOff: 1, tut: 1 },
        d = (done, x = {}) => ({ ...base, daily: { day: T, ids: I, n: {}, done, seen: [], got: [], ...x } }),
        keys = (s) => Object.keys(s.chests || {}).filter((k) => s.chests[k] === 0).sort().join(" ");
      o.I = I;
      o.one = keys(chestFill(d([I[0]])));
      o.three = keys(chestFill(d(I)));
      const f = chestFill(d(I));
      o.twice = chestFill(f) === f;
      // collected in a version without chests: no second time; the one for all three only with a chest of its own day
      o.old = keys(chestFill(d([I[0]], { got: [I[0]] })));
      o.oldAll = keys(chestFill(d(I, { got: I })));
      o.none = keys(chestFill(d([])));
      o.past = keys(chestFill({ ...d(I), daily: { ...d(I).daily, day: day(40) } }));
      o.pastDay = day(40);
      // Taler of a day in an older version that were not collected wait on, also on the day after
      const lf = dailyOf({ ...base, daily: { day: day(1), ids: I, n: {}, done: [I[0]], seen: [], got: [], left: 30, leftDay: day(2) } });
      o.left = [lf.day === T, lf.left, lf.leftDay === day(2), dailyLeft({ ...base, daily: lf }).coins - base.coins];
      // each help where it belongs, whatever its name is in here
      o.helps = Object.entries({ j: "jokers", l: "letters", f: "freezes", t: "tokens" }).map(([a, k]) => {
        for (let i = 0; i < 20000; i++) {
          const q = `s/${T}/2/h${i}`,
            z = chestOpen({ ...base, jokers: 0, letters: 0, freezes: 0, tokens: 0, chests: { [q]: 0 } }, q, "z"),
            w = chestRead(z.chests[q]);
          if (w[a]) return ["jokers", "letters", "freezes", "tokens"].map((v) => (v === k ? z[v] === w[a] && z[v] > 0 : z[v] === 0)).every(Boolean);
        }
        return null;
      });
      // all pieces found: the Taler instead of one are added too
      const every = SHOP.filter((q) => q.win != null).map((q) => q.id);
      o.full = Array.from({ length: 60 }, (_, i) => `s/${T}/3/q${i}`).map((q) => {
        const z = chestOpen({ ...base, owned: every, chests: { [q]: 0 } }, q, "z"),
          w = chestRead(z.chests[q]);
        return [w.x, z.coins - base.coins === w.c + w.x && z.owned.length === every.length];
      });
      // opening: once, and everything is added
      const id = dailyChest(T, I[2]),
        a = chestOpen(f, id, "z"),
        g = chestRead(a.chests[id]);
      o.add = [a.coins - f.coins === g.c + g.x, Object.entries(CHEST_HELP).every(([q, k]) => (a[k] || 0) - (f[k] || 0) === g[q]), (a.owned || []).length - (f.owned || []).length === (g.o ? 1 : 0), typeof a.chests[id] == "string"];
      o.again = chestOpen(a, id, "z") === a;
      o.stranger = chestOpen(f, "d/1999-01-01/3", "z") === f;
      // a chest opened long ago is forgotten, one that waits is not
      const old = chestFill({ ...base, chests: { [`s/${day(70)}/1/5`]: "c20", [`s/${day(70)}/2/10`]: 0, [`s/${day(20)}/2/20`]: "c40" } });
      o.pruned = Object.keys(old.chests).map((k) => k.split("/")[3]).sort().join();
      // the small ones first
      o.order = chestWait(f).map(chestKind).join();
      // ---- two devices: B what both had, L this one, R the account's
      const B = { ...f },
        pick = (s, k) => chestOpen(s, k, "z"),
        M = (l, r, b = B) => syncMerge(b, l, r),
        sum = (s) => [s.coins, s.jokers || 0, s.letters || 0, s.freezes || 0, s.tokens || 0, (s.owned || []).slice().sort().join("+")].join(),
        K = chestWait(f);
      const all = K.reduce(pick, f);
      o.merge = {
        "one side opened": sum(M(pick(B, K[0]), B)) === sum(pick(B, K[0])) && sum(M(B, pick(B, K[0]))) === sum(pick(B, K[0])),
        "both opened the same": sum(M(pick(B, K[3]), pick(B, K[3]))) === sum(pick(B, K[3])),
        "each another one": sum(M(pick(B, K[0]), pick(B, K[3]))) === sum(pick(pick(B, K[0]), K[3])),
        "both opened all": sum(M(all, K.slice().reverse().reduce(pick, f))) === sum(all),
        "opened stays opened": keys(M(B, all)) === "" && keys(M(all, B)) === "",
        // (the two meet for the first time, or the chest is newer than what both had: no common state says who is right)
        "opened on one, nothing in common": [{}, { ...B, chests: {} }].every((b) => keys(M(B, all, b)) === "" && keys(M(all, B, b)) === ""),
      };
      // opened on both, and all Taler spent on this device
      const spent = { ...pick(B, K[3]), coins: 0 },
        rest = M(spent, pick(B, K[3])).coins;
      o.spent = rest;
      // 200 chests, each opened on both devices in another order
      const many = { ...base, chests: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`d/${day(i % 20)}/${i % 4}/q${i}`, 0])) },
        W = chestWait(many),
        l = W.reduce(pick, many),
        r = W.slice().reverse().reduce(pick, many),
        m = M(l, r, many);
      o.many = [m.coins - 100, W.reduce((a, k) => { const g = chestRead(r.chests[k]); return a + g.c + g.x; }, 0), new Set(m.owned).size === m.owned.length];
      return o;
    });
  const C = (i) => `d/${TODAY}/${i}/${R.I[i]}`,
    all = [C(0), C(1), C(2), `d/${TODAY}/3`].sort().join(" ");
  check(`${n}: an easy challenge brings the wooden chest`, R.one === C(0), R.one);
  check(`${n}: all three bring wood, silver, gold and the crystal one`, R.three === all, R.three);
  check(`${n}: looked at again nothing changes`, R.twice);
  check(`${n}: a challenge collected in an older version has no chest`, R.old === "" && R.oldAll === "", [R.old, R.oldAll]);
  check(`${n}: nothing done, no chest`, R.none === "", R.none);
  check(`${n}: what was done on a day long past still waits`, R.past === all.split(TODAY).join(R.pastDay), R.past);
  check(`${n}: Taler left from an older version wait on, the next day too, and are collected once`, R.left.join() === "true,30,true,30", R.left);
  check(`${n}: a Joker, letters, a Serien-Schutz, a Token: each where it belongs`, R.helps.every((v) => v === !0), R.helps);
  check(`${n}: all pieces found: the Taler instead are added`, R.full.every((v) => v[1]) && R.full.some((v) => v[0] > 0), R.full.filter((v) => !v[1]).slice(0, 4));
  check(`${n}: opening adds the Taler, the helps and the piece`, R.add.every(Boolean), R.add);
  check(`${n}: a chest is opened once`, R.again && R.stranger);
  check(`${n}: opened ones are forgotten after two months, waiting ones never`, R.pruned === "10,20", R.pruned);
  check(`${n}: the best one comes last`, R.order === "0,1,2,3", R.order);
  Object.entries(R.merge).forEach(([k, v]) => check(`${n}: two devices: ${k}`, v));
  check(`${n}: two devices: opened on both, the Taler spent on one: nothing is given twice`, R.spent === 0, R.spent);
  check(`${n}: two devices: 200 chests opened on both count once`, R.many[0] === R.many[1] && R.many[2], R.many);
  (quiet(p, n), await shut(p));
};

// ---- the film ----
const film = async (b) => {
  // a word with which the chest holds: a help and a piece of clothing / neither
  const q = await open(b, { ui, state: STATE }),
    W = await q.evaluate(() =>
      [0, 1, 2, 3].map((k) => {
        const id = k === 3 ? "d/2027-01-01/3" : `s/2027-01-01/${k}/${[5, 5, 10][k]}`,
          find = (f) => {
            for (let i = 0; i < 9000; i++) if (f(chestRead(chestRoll(id, "s" + i, [])))) return "s" + i;
          };
        return { id, rich: find((g) => g.o && Object.keys(CHEST_HELP).some((a) => g[a])), poor: find((g) => !g.o) };
      }),
    );
  await shut(q);
  const HAP = [];
  const J = [0, 1, 2, 3].flatMap((k) => ["rich", "poor"].map((w) => ({ k, w })));
  await pool(J, 4, async ({ k, w }) => {
    const n = `film ${k} (${w})`,
      { id, [w]: salt } = W[k],
      rich = w === "rich",
      p = await open(b, { ui, w: 360, h: 640, state: { ...STATE, salt, chests: { [id]: 0 } } });
    await p.evaluate(() => (window.__anaFlame = 1));
    await p.go({ name: "chest", ids: [id], next: { name: "home" } }, 300);
    await p.waitForSelector("[data-scene=chest]", { timeout: 30000 });
    // it stands there and waits for a tap (it opens by itself after four seconds); until then it is closed, also if the app is left now
    // (all at once: on a busy computer it would open by itself before the tap, and the tap would then leave out the rest of the film)
    const c0 = await (await p.waitForFunction(() => {
      const e = document.querySelector("[data-sc=hint]");
      return +getComputedStyle(e).opacity > 0.9 && { s: JSON.parse(localStorage.getItem("ana:anatomia-v1")), say: e.innerText, felt: (window.__hap || []).some((h) => /^chest/.test(h)) };
    }, null, { timeout: 30000 })).jsonValue();
    await p.mouse.click(180, 220);
    check(`${n}: closed, nothing of it is counted yet`, c0.s.coins === 100 && c0.s.chests[id] === 0 && !(c0.s.owned || []).length, [c0.s.coins, c0.s.chests]);
    check(`${n}: closed at first, and it says what to do`, /Truhe|chest|cofre|coffre|forziere|skrzyn|kist/i.test(c0.say) && !c0.felt, c0.say);
    // with the tap it is the learner's, long before the film is over
    const go = await (await p.waitForFunction((id) => typeof (JSON.parse(localStorage.getItem("ana:anatomia-v1")).chests || {})[id] == "string" && [+getComputedStyle(document.querySelector("[data-sc=go]")).opacity], id, { timeout: 15000 })).jsonValue();
    const s = await saved(p),
      g = await p.evaluate((v) => chestRead(v), s.chests[id]);
    check(`${n}: saved as it opens`, s.coins === 100 + g.c + g.x && (!g.o || s.owned.includes(g.o)) && go[0] < 0.5, [s.coins, g, go]);
    await p.waitForFunction(() => { const e = document.querySelector("[data-sc=go]"); return e && +getComputedStyle(e).opacity > 0.95; }, null, { timeout: 30000 });
    const H = await p.evaluate(() => [window.__hap || [], window.__sfx || []]);
    check(`${n}: its own vibration and sound`, H[0].includes("chest" + k) && H[1].includes("chest" + k) && !H[0].some((h) => /^chest/.test(h) && h !== "chest" + k), H);
    check(`${n}: a find is felt too`, H[0].includes("prize") === rich && H[1].includes("prize") === rich, H);
    const card = await text(p, "[data-sc=card]");
    check(`${n}: what was in it stands there`, card.includes(String(g.c)) && (await has(p, "[data-chest-piece]")) === rich, card);
    if (rich) {
      await tap(p, "[data-chest-wear]", 300);
      const t = await saved(p),
        on = await p.evaluate((id) => Object.entries(SHOP.find((q) => q.id === id).apply)[0], g.o);
      check(`${n}: put on with a tap`, t[on[0]] === on[1] && (await p.getAttribute("[data-chest-wear]", "data-chest-wear")) === "on", [on, t[on[0]]]);
      check(`${n}: a picture of it can be shared`, await has(p, "[data-share=piece]"));
    }
    const l = await p.evaluate(look);
    check(`${n}: nothing cut off or left over`, !l.forms.length && !l.cut.length && l.over <= 0, l);
    await p.waitForTimeout(400);
    await tap(p, "[data-scene-go]", 500);
    check(`${n}: then on`, !(await has(p, "[data-scene=chest]")));
    HAP[k] = await p.evaluate((k) => hapMs(HAP_SETS["chest" + k]()), k);
    (quiet(p, n), await shut(p));
  });
  // felt apart without looking: another rhythm, not only stronger (phones with Android know no strength), and the longer the more precious
  const long = HAP.map((m) => m.reduce((a, v) => a + v, 0)),
    beat = HAP.map((m) => m.slice(0, 9).map((v) => Math.round(v / 20)).join());
  check("vibration: four rhythms", new Set(beat).size === 4, beat);
  check("vibration: the more precious the longer", long.every((v, i) => !i || v > long[i - 1] * 1.3), long);
  check("vibration: none too long for a phone with Android (99 parts)", HAP.every((m) => m.length < 99), HAP.map((m) => m.length));
  // for a screen reader and the keyboard: it begins in the film, the hint is gone once the chest is open, Escape leads on then, and not before
  {
    const n = "film, read out",
      p = await open(b, { ui, state: { ...STATE, chests: { [W[1].id]: 0 } } }),
      at = () => p.evaluate(() => { const S = document.querySelector("[data-scene]"); return !S ? "gone" : [document.activeElement === S, S.querySelector("[data-sc=hint]").getAttribute("aria-hidden") || ""].join(); });
    await p.evaluate(() => (window.__anaFlame = 1));
    await p.go({ name: "chest", ids: [W[1].id], next: { name: "home" } }, 300);
    await p.waitForFunction(() => +getComputedStyle(document.querySelector("[data-sc=hint]")).opacity > 0.9, null, { timeout: 30000 });
    check(`${n}: the focus is in it`, (await at()) === "true,", await at());
    (await p.keyboard.press("Escape"), await p.waitForTimeout(200));
    check(`${n}: Escape leaves it closed`, (await at()) === "true," && (await saved(p)).chests[W[1].id] === 0, await at());
    (await p.keyboard.press("Enter"), await p.waitForTimeout(200));
    check(`${n}: Enter opens it, and the hint is no longer read`, (await at()) === "true,true" && typeof (await saved(p)).chests[W[1].id] == "string", await at());
    (await p.keyboard.press("Escape"), await p.waitForTimeout(300), await p.keyboard.press("Escape"), await p.waitForTimeout(500));
    check(`${n}: Escape jumps to its end, then on`, (await at()) === "gone", await at());
    (quiet(p, n), await shut(p));
  }
  // less motion: the chest stands open at once
  const r = await open(b, { ui, still: 1, state: { ...STATE, salt: W[1].rich, chests: { [W[1].id]: 0 } } });
  await r.go({ name: "chest", ids: [W[1].id], next: { name: "home" } }, 1200);
  check("film: with less motion all of it is there at once", +(await r.evaluate(() => getComputedStyle(document.querySelector("[data-sc=go]")).opacity)) > 0.95 && (await has(r, "[data-chest-piece]")));
  (quiet(r, "less motion"), await shut(r));
  // ... with the own figure on the card of a piece and on the podium, although it comes later than the page; and nothing hangs over the texts
  for (const [n, o, go, [x, y, w, h]] of [
    ["card of a piece", { salt: W[1].rich, chests: { [W[1].id]: 0 } }, { name: "chest", ids: [W[1].id], next: { name: "home" } }, [125, 95, 90, 85]],
    ["podium", {}, { name: "prize", prize: { id: "2026-12-28", places: [{ board: "friends", place: 1, n: 6, coins: 150 }] }, n: 150, had: 100, next: { name: "home" } }, [150, 75, 60, 110]],
  ]) {
    // (its pictures are held back until the page has been there for a while)
    const p = await open(b, { ui, w: 360, h: 640, still: 1, stay: 1, state: { ...STATE, ...o } });
    let held = [];
    await p.route(/\/av\//, (r) => (held ? held.push(r) : r.continue()));
    await p.home();
    // (how many colours there are in that place: an empty card has a handful)
    const many = () =>
      p.evaluate(([x, y, w, h]) => {
        const c = document.querySelector("[data-sc=front]"), k = c.width / c.clientWidth, d = c.getContext("2d").getImageData(x * k, y * k, w * k, h * k).data, S = new Set();
        for (let i = 0; i < d.length; i += 4) d[i + 3] > 200 && S.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
        return S.size;
      }, [x, y, w, h]);
    await p.go(go, 1500);
    const k0 = await many(),
      L = held;
    ((held = null), L.forEach((r) => r.continue()));
    await p.waitForTimeout(1500);
    const k = await many();
    check(`film: with less motion the own figure comes, too: ${n}`, L.length > 0 && k > 60 && k > k0 * 1.5, [L.length, k0, k]);
    (quiet(p, n), await shut(p));
  }
};

// ---- several in a row: "Später" leaves the others closed; and the app left in the middle
const later = async (b) => {
  const K = [`s/${TODAY}/1/5`, `s/${TODAY}/2/10`, `s/${TODAY}/3/50`],
    two = async (o = {}) => {
      const p = await open(b, { ui, w: 360, h: 640, state: { ...STATE, chests: Object.fromEntries(K.map((k) => [k, 0])) }, ...o });
      await p.evaluate(() => (window.__anaFlame = 1));
      await p.go({ name: "chest", ids: K, next: { name: "home" } }, 300);
      await p.waitForFunction(() => +getComputedStyle(document.querySelector("[data-sc=hint]")).opacity > 0.9, null, { timeout: 30000 });
      return p;
    },
    opened = async (p) => K.map((k) => p.C && (typeof p.C[k] == "string" ? 1 : 0)).join(""),
    see = async (p) => ((p.C = (await saved(p)).chests), opened(p)),
    done = (p) => p.waitForFunction(() => { const e = document.querySelector("[data-sc=go]"); return e && +getComputedStyle(e).opacity > 0.95; }, null, { timeout: 30000 });
  await pool(
    [
      async () => {
        const n = "three chests",
          p = await two();
        const way = () => { const e = document.querySelector("[data-scene-later]"); return !!e && !e.disabled && +getComputedStyle(e).opacity > 0.9; };
        // (it comes a moment after the button; on a busy computer the film takes longer for that)
        (await p.mouse.click(180, 220), await done(p), await p.waitForFunction(way, null, { timeout: 6000 }).catch(() => {}));
        check(`${n}: one is open, and there is a way to leave the others`, (await see(p)) === "100" && (await p.evaluate(way)), [await see(p), await p.evaluate(() => { const e = document.querySelector("[data-scene-later]"); return e && [e.disabled, getComputedStyle(e).opacity]; })]);
        await tap(p, "[data-scene-later]", 500);
        check(`${n}: "Später": the others wait on, closed`, (await see(p)) === "100" && !(await has(p, "[data-scene]")), await see(p));
        await p.go({ name: "home", tab: "practice" }, 500);
        check(`${n}: and are found among the challenges`, (await p.$$("[data-daily] [data-daily-row=open]")).length >= 1, await text(p, "[data-daily]"));
        (quiet(p, n), await shut(p));
      },
      async () => {
        const n = "the app is left before the tap",
          p = await two();
        await p.home();
        check(`${n}: the chests are still closed`, (await see(p)) === "000" && (await saved(p)).coins === 100, await see(p));
        (quiet(p, n), await shut(p));
      },
      async () => {
        const n = "the app is left right after the tap",
          p = await two();
        await p.mouse.click(180, 220);
        await p.waitForTimeout(250);
        await p.home();
        const s = await saved(p),
          g = await p.evaluate((v) => chestRead(v), s.chests[K[0]]);
        check(`${n}: what was in it is there, the others wait`, (await see(p)) === "100" && s.coins === 100 + g.c + g.x, [await see(p), s.coins, g]);
        (quiet(p, n), await shut(p));
      },
      async () => {
        const n = "nobody taps",
          p = await two();
        await p.waitForFunction((k) => typeof (JSON.parse(localStorage.getItem("ana:anatomia-v1")).chests || {})[k] == "string", K[0], { timeout: 30000 });
        check(`${n}: it opens by itself`, (await see(p)) === "100", await see(p));
        (quiet(p, n), await shut(p));
      },
      // the first chest is opened from the start page, and with it the list "Erste Schritte" is done: its chest comes after that one (and
      // after the others that wait), never under it
      ...[0, 1].map((more) => async () => {
        const n = `"Erste Schritte" done by opening ${more ? "the first of two chests" : "a chest"}`,
          d = `d/${TODAY}/0/e-lesson`,
          day = +TODAY.replace(/-/g, ""),
          p = await open(b, {
            ui,
            w: 360,
            h: 640,
            state: {
              // (salt: the word for what is in them, there since the first one was opened)
              ...STATE, salt: void 0, stepsOff: void 0, coins: 200, iceGift: day, tutGift: 150, figOk: 1, xp: 120, streak: 1, streakGift: 1, lastDay: TODAY, log: { [TODAY]: 120 }, lessonLog: { [TODAY]: 1 }, best: { "gl-lage": 1 }, tests: { "g-sprache": 0.9 },
              week: { days: 4, lessons: 8, since: TODAY, t: Date.now() }, weekSeen: TODAY, chests: { [d]: 0, ...(more ? { [K[0]]: 0 } : {}) },
              daily: { day: TODAY, ids: ["e-lesson", "m-run", "h-xp"], n: { lessons: 1 }, done: ["e-lesson"], seen: ["e-lesson"], got: ["e-lesson"], left: 0 },
            },
          }),
          L = [];
        await p.evaluate(() => (window.__anaFlame = 1));
        await p.go({ name: "home", tab: "learn" }, 600);
        await tap(p, "[data-chests]", 300);
        let most = 0;
        for (let i = 0; i < 170; i++) {
          const F = await p.evaluate(() => [...document.querySelectorAll("[data-scene]")].map((e) => (e.querySelector("[data-chest-id]") || { dataset: {} }).dataset.chestId)),
            k = F.join("+");
          ((most = Math.max(most, F.length)), k && k !== L[L.length - 1] && L.push(k));
          if (!F.length && i > 20) break;
          // (opened, then on)
          await p.evaluate(() => {
            const S = [...document.querySelectorAll("[data-scene]")].filter((e) => !e.closest("[inert]")).pop(),
              on = (s, v) => ((e) => (e && +getComputedStyle(e).opacity > v ? e : null))(S && S.querySelector(s)),
              go = on("[data-scene-go]", 0.98),
              hint = on("[data-sc=hint]", 0.9);
            go ? go.click() : hint && S.querySelector("[data-chest-id]").click();
          });
          await p.waitForTimeout(150);
        }
        const C = (await saved(p)).chests;
        check(`${n}: one after the other, never two at once`, most === 1 && L.join(" ") === [d, ...(more ? [K[0]] : []), "f//1"].join(" "), [most, L]);
        check(`${n}: all of them are open`, [d, ...(more ? [K[0]] : []), "f//1"].every((k) => typeof C[k] == "string") && !(await p.$$("[inert]")).length, C);
        (quiet(p, n), await shut(p));
      }),
      // what the page of the chances says is what the chests do
      async () => {
        const n = "the chances",
          p = await open(b, { ui, w: 320, h: 568, state: { ...STATE, chests: { [K[0]]: 0 } } });
        await p.go({ name: "home", tab: "practice" }, 500);
        await tap(p, "[data-daily] [aria-expanded]", 250);
        await tap(p, "[data-chest-odds-open]", 400);
        for (const k of [0, 1, 2, 3]) {
          await tap(p, `[data-chest-odds="${k}"]`, 200);
          const r = await p.evaluate((k) => {
            const c = CHESTS[k],
              all = c.coins.reduce((a, q) => a + q[1], 0),
              L = [...document.querySelectorAll(`[data-chest-exact="${k}"] [data-odd]`)].map((e) => +e.dataset.odd),
              want = [...c.coins.map((q) => (100 * q[1]) / all), ...Object.values(c.what).map(([w]) => (c.help * w) / 100), ...c.rare.map((w) => (c.piece * w) / 100)],
              near = (a, b) => Math.abs(a - b) < 0.006,
              sum = (a) => a.reduce((x, y) => x + y, 0);
            return { one: L.length === want.length && L.every((v, i) => near(v, want[i])), coins: sum(L.slice(0, c.coins.length)), help: sum(L.slice(c.coins.length, c.coins.length + 4)), piece: sum(L.slice(-3)), T: [c.help, c.piece], open: document.querySelectorAll("[data-chest-exact]").length };
          }, k);
          check(`${n}: ${k}: each one as it is rolled, together 100, ${r.T.join(" and ")}`, r.one && Math.abs(r.coins - 100) < 0.05 && Math.abs(r.help - r.T[0]) < 0.05 && Math.abs(r.piece - r.T[1]) < 0.05 && r.open === 1, r);
          const l = await p.evaluate(look);
          check(`${n}: ${k}: nothing cut off or left over`, !l.forms.length && !l.cut.length && l.over <= 0, l);
        }
        await p.keyboard.press("Escape");
        await p.waitForTimeout(250);
        check(`${n}: put away again, the page is alive`, !(await has(p, "[data-chest-sheet]")) && (await p.evaluate(() => ![...document.body.children].some((e) => e.inert))));
        (quiet(p, n), await shut(p));
      },
    ],
    3,
    (f) => f(),
  );
};

// ---- the Taler a result names are those that were added
const coins = async (b) => {
  const S = { ...STATE, coins: 1000, autoSay: !1, streak: 2, week: { off: 1 }, daily: { day: TODAY, ids: [], n: {}, done: [], seen: [], got: [] } },
    T = [
      ["a lesson, all right", (p) => round(p, "gl-ebenen", !0)],
      ["a topic's test, passed", async (p) => (await p.evaluate(() => { const u = UNITS[0]; window.__anaGo({ name: "test", unitId: u.id, questions: buildUnitTest(u, testSize(u.lessons.length)) }); }), await p.waitForTimeout(700), await choose(p, !0))],
      ["a topic's test, failed", async (p) => (await p.evaluate(() => { const u = UNITS[1]; window.__anaGo({ name: "test", unitId: u.id, questions: buildUnitTest(u, testSize(u.lessons.length)) }); }), await p.waitForTimeout(700), await choose(p, !1))],
      ["cases", async (p) => (await p.go({ name: "cases", cases: [] }, 100), await p.evaluate(() => window.__anaGo({ name: "cases", cases: CASES.slice(0, 3) })), await p.waitForTimeout(700), await choose(p, !0))],
    ];
  await pool(T, 2, async ([n, f]) => {
    const p = await open(b, { ui, state: S }),
      a = (await saved(p)).coins;
    await f(p);
    await p.waitForTimeout(1300);
    const z = (await saved(p)).coins,
      said = await p.evaluate(() => [...document.querySelectorAll("[data-round-coins]")].map((e) => e.dataset.roundCoins).join());
    check(`${n}: the result names the Taler it has brought`, z > a && +said === z - a, [a, z, said, (await text(p, "#ana-screen")).slice(0, 120)]);
    (quiet(p, n), await shut(p));
  });
};

// ---- where they are opened ----
const pages = async (b) => {
  const I = await (async () => {
    const p = await open(b, { ui, state: STATE }),
      r = await p.evaluate(() => [0, 1, 2].map((t) => Object.values(DAILY_BY).find((q) => q.tier === t).id));
    return (await shut(p), r);
  })();
  const day = (done, x = {}) => ({ day: TODAY, ids: I, n: {}, done, seen: done, got: [], ...x }),
    T = [
      // the page of the challenges: three wait, opened one after the other, the best one last
      async () => {
        const n = "challenges",
          p = await open(b, { ui, state: { ...STATE, daily: day(I) } });
        await p.go({ name: "home", tab: "practice" }, 700);
        check(`${n}: four chests wait`, (await p.$$("[data-daily-row=open]")).length === 4 && (await p.evaluate(() => chestWait(cloudLocal()).length)) === 4, await text(p, "[data-daily]"));
        await p.evaluate(() => (window.__anaFlame = 1));
        await tap(p, "[data-daily-row=open]", 900);
        check(`${n}: a tap on a row opens its chest over the page`, (await has(p, "[data-scene=chest]")) && (await p.evaluate(() => document.querySelector("#ana-screen").inert === true)), await text(p, "[data-sc=title]"));
        await p.mouse.click(190, 260);
        await p.waitForFunction(() => { const e = document.querySelector("[data-sc=go]"); return e && +getComputedStyle(e).opacity > 0.95; }, null, { timeout: 30000 });
        (await p.waitForTimeout(400), await tap(p, "[data-scene-go]", 700));
        check(`${n}: closed again the page is there, one chest less`, !(await has(p, "[data-scene=chest]")) && (await p.evaluate(() => chestWait(cloudLocal()).length)) === 3 && (await p.evaluate(() => !document.querySelector("#ana-screen").inert)));
        (quiet(p, n), await shut(p));
      },
      // two devices came together: the chest of a challenge of today that is not among today's three has a row, too
      async () => {
        const n = "a challenge from the other device",
          p = await open(b, { ui, state: { ...STATE, daily: day([I[0]]), chests: { [`d/${TODAY}/1/m-nowhere`]: 0 } } });
        const other = await p.evaluate((I) => Object.values(DAILY_BY).find((q) => q.tier === 1 && !I.includes(q.id)).id, I);
        await p.evaluate(([T, k]) => cloudApply((q) => { const c = { ...q.chests, [`d/${T}/1/${k}`]: 0 }; delete c[`d/${T}/1/m-nowhere`]; return { ...q, chests: c }; }), [TODAY, other]);
        await p.go({ name: "home", tab: "practice" }, 700);
        check(`${n}: two wait, and both can be opened there`, (await p.evaluate(() => chestWait(cloudLocal()).length)) === 2 && (await p.$$("[data-daily-row=open]")).length === 2, [await text(p, "[data-daily]")]);
        (quiet(p, n), await shut(p));
      },
      // the start page's tile opens all that wait
      async () => {
        const n = "start page",
          p = await open(b, { ui, state: { ...STATE, daily: day([I[0], I[1]]) } });
        await p.go({ name: "home", tab: "learn" }, 700);
        check(`${n}: the tile says that chests wait`, (await has(p, "[data-daily-tile]")) && /2/.test(await text(p, "[data-daily-tile]")), await text(p, "[data-daily-tile]"));
        // (without films, as in the other tests: opened at once)
        await tap(p, "[data-daily-tile]", 600);
        const s = await saved(p);
        check(`${n}: both are opened`, Object.values(s.chests).filter((v) => typeof v == "string").length === 2 && s.coins > 100, s.chests);
        (quiet(p, n), await shut(p));
      },
      // a whole round on the fifth day in a row: its result, the flame, the silver chest, then the menu
      async () => {
        const n = "streak",
          p = await open(b, { ui, state: { ...STATE, autoSay: !1, streak: 4, bestStreak: 4, streakGift: 0, lastDay: ymd(1), log: { [ymd(1)]: 60 }, best: {}, chests: {} } });
        await p.evaluate(() => window.__anaQuiz("gl-lage"));
        await p.waitForTimeout(350);
        for (let i = 0, q; i < 60 && (q = await p.evaluate(now)); i++) {
          await answer(p, q, !0);
          await press(p, "Weiter");
          await p.waitForTimeout(90);
        }
        await p.waitForSelector("[data-stars]", { state: "attached", timeout: 30000 });
        const k = `s/${TODAY}/1/5`,
          s = await saved(p);
        check(`${n}: the fifth day brings a silver chest`, s.streak === 5 && s.chests[k] === 0, [s.streak, s.chests]);
        check(`${n}: the result says what the round has brought in Taler`, +(await p.getAttribute("[data-round-coins]", "data-round-coins")) >= 60, await text(p, "[data-round-coins]"));
        await p.evaluate(() => (window.__anaFlame = 1));
        const seen = [];
        for (let i = 0; i < 40; i++) {
          const a = await p.evaluate(() => (document.querySelector("[data-scene]") ? document.querySelector("[data-scene]").dataset.scene : document.querySelector("[data-flame-page]") ? "flame" : document.querySelector('[data-tabbar]:not([data-tabbar="off"])') ? "home" : "result"));
          seen[seen.length - 1] !== a && seen.push(a);
          if (a === "home") break;
          (a === "result" && (await press(p, "Zur Übersicht"))) || (await p.evaluate(() => (document.querySelector("[data-scene-go],[data-flame-go]") || document.body).click()));
          await p.waitForTimeout(450);
        }
        check(`${n}: flame, chest, menu`, seen.filter((x) => x !== "level").join(" ") === "result flame chest home", seen);
        const z = await saved(p);
        check(`${n}: the chest is opened`, typeof z.chests[k] == "string", z.chests);
        // which days bring one
        const r = await p.evaluate(() => ({ d: [1, 4, 5, 9, 10, 15, 20, 49, 50, 60, 100].map((v) => streakChest(v)).join(), next: [0, 1, 5, 12, 49].map((v) => JSON.stringify(streakNext(v))) }));
        check(`${n}: after 5 days silver, every 10 gold, every 50 crystal`, r.d === "-1,-1,1,-1,2,-1,2,-1,3,2,3", r);
        (quiet(p, n), await shut(p));
      },
      // two at once (the streak, the week's goal), the second one put off: it waits with the others, its page does not come again after
      // the next round
      async () => {
        const n = "put off",
          p = await open(b, { ui, state: { ...STATE, autoSay: !1, streak: 4, bestStreak: 4, streakGift: 0, lastDay: ymd(1), log: { [ymd(1)]: 60 }, best: {}, chests: {}, week: { days: 1, lessons: 1, since: ymd(40), t: 1 } } }),
          left = async () => Object.entries((await saved(p)).chests).filter(([q, v]) => v === 0 && /^[sw]/.test(q)).length,
          way = async () => {
            const seen = [];
            await p.evaluate(() => (window.__anaFlame = 1));
            for (let i = 0; i < 40; i++) {
              const a = await p.evaluate(() => (document.querySelector("[data-scene]") ? document.querySelector("[data-scene]").dataset.scene : document.querySelector("[data-flame-page]") ? "flame" : document.querySelector('[data-tabbar]:not([data-tabbar="off"])') ? "home" : "result"));
              seen[seen.length - 1] !== a && seen.push(a);
              if (a === "home") break;
              (a === "result" && (await press(p, "Zur Übersicht"))) || (await p.evaluate(() => (document.querySelector("[data-scene-later]") || document.querySelector("[data-scene-go],[data-flame-go]") || document.body).click()));
              await p.waitForTimeout(450);
            }
            await p.evaluate(() => (window.__anaFlame = 0));
            return seen.filter((x) => x !== "level").join(" ");
          };
        await round(p, "gl-lage", !0);
        check(`${n}: the round brings two`, (await left()) === 2, (await saved(p)).chests);
        const one = await way();
        check(`${n}: their page comes, one is opened, the other waits`, one === "result flame chest home" && (await left()) === 1, [one, (await saved(p)).chests]);
        await round(p, "gl-ebenen", !0);
        const two = await way();
        check(`${n}: after the next round it does not come again, and still waits`, two === "result home" && (await left()) === 1, [two, (await saved(p)).chests]);
        (quiet(p, n), await shut(p));
      },
      // on the result of the round that finished a challenge: its chest is opened right there
      async () => {
        const n = "result",
          p = await open(b, { ui, state: { ...STATE, daily: day([I[0]], { seen: [] }) } });
        await p.go({ name: "result", kind: "quiz", lessonId: "gl-lage", pct: 1, xpGain: 120, coins: 60, color: "#E4574C", dark: "#B23B32", wrong: [] }, 1200);
        check(`${n}: the challenge is named, its chest waits`, (await p.getAttribute("[data-daily-claim]", "data-daily-claim")) === "1", await text(p, "[data-daily-banner]"));
        await tap(p, "[data-daily-claim]", 700);
        const s = await saved(p),
          v = s.chests[`d/${TODAY}/0/${I[0]}`],
          g = await p.evaluate((v) => chestRead(v), v);
        check(`${n}: a tap opens it, what was in it is there`, typeof v == "string" && s.coins === 100 + g.c + g.x && (await p.getAttribute("[data-daily-claim]", "data-daily-claim")) === "done", [v, s.coins]);
        check(`${n}: and the result says what it was`, (await text(p, "[data-daily-banner]")).includes(String(g.c + g.x)), await text(p, "[data-daily-banner]"));
        (quiet(p, n), await shut(p));
      },
    ];
  await pool(T, 3, (f) => f());
};

// ---- a joint challenge with a friend ----
const joint = async (b) => {
  const n = "joint challenge",
    F = { id: "f1", name: "Lena", me: false, look: null, streak: 3, xp: 2000, week_xp: 400 },
    team = (i, coins, o) => ({ id: "t-" + i, friend: "f1", name: "Lena", look: null, mine: !1, kind: "xp", goal: 1500, days: 7, coins, first: ymd(3), last: ymd(-3), n: 1500, me: 800, they: 700, won: !0, took: !1, ...o }),
    T = [team(0, 40), team(1, 100), team(2, 250), team(3, 100, { won: !1, n: 400 }), team(4, 40, { took: !0 })];
  let lost = !0;
  const srv = server({
      leaderboard: () => [{ id: "me", name: "Test", me: !0, look: null, streak: 5, xp: 1234, week_xp: 300 }, F],
      friend_requests: () => ({ in: [], out: [] }),
      versus: () => ({ now: new Date().toISOString(), duels: [], teams: T }),
      team_take: ({ team }) => {
        const t = T.find((x) => x.id === team);
        if (!t || t.took) return { ok: !1, error: "took" };
        return ((t.took = !0), { ok: !0, coins: t.coins });
      },
    }),
    p = await open(b, { ui, state: STATE, net: srv.net, init: srv.login });
  await p.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("take"), CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile), null, { timeout: 20000 });
  await p.go({ name: "versus" }, 900);
  check(`${n}: three can be opened`, (await p.$$("[data-team-row=won] [data-vs-take]")).length === 3, await text(p, "[data-vs-joint]"));
  check(`${n}: the start page says so`, await p.evaluate(() => vsNewsText(vsNews(CLOUD.vs)) === _T("Eine Truhe wartet auf dich!")));
  for (const k of [1, 2, 3]) await tap(p, "[data-team-row=won] [data-vs-take]", 900);
  const s = await saved(p),
    L = Object.entries(s.chests || {}).filter(([k]) => k[0] === "t");
  check(`${n}: 3 days silver, 7 days gold, 14 days crystal`, L.map(([k]) => k.split("/").slice(2).join("/")).sort().join() === "1/t-0,2/t-1,3/t-2", L);
  check(`${n}: they are opened, and counted for the achievements`, L.every(([, v]) => typeof v == "string") && s.vs.t === 3, [L, s.vs]);
  const sum = await p.evaluate((V) => V.reduce((a, v) => a + chestRead(v).c + chestRead(v).x, 0), L.map(([, v]) => v));
  check(`${n}: the chest's Taler, not the server's`, s.coins === 100 + sum, [s.coins, sum]);
  check(`${n}: nothing is left to open`, !(await has(p, "[data-vs-take]")), await text(p, "[data-vs-joint]"));
  (quiet(p, n), await shut(p));
  // the server's answer takes its time, and who asked has gone on to a lesson: nothing gets in the way, the chest waits with the others
  const L2 = "joint challenge, a late answer";
  T.forEach((t) => ((t.took = t.id !== "t-1"), (t.won = !0)));
  let go;
  const gate = new Promise((f) => (go = f)),
    q = await open(b, { ui, state: STATE, init: srv.login, net: async (r) => (/rpc\/team_take/.test(r.request().url()) && r.request().method() === "POST" && (await gate), srv.net(r)) });
  await q.waitForFunction(() => (CLOUD.ask && CLOUD.ask.done("merge"), CLOUD.user && CLOUD.ready && CLOUD.status === "ok" && CLOUD.profile), null, { timeout: 20000 });
  await q.evaluate(() => (window.__anaFlame = 1));
  await q.go({ name: "versus" }, 900);
  await q.click("[data-team-row=won] [data-vs-take]");
  await q.evaluate(() => window.__anaQuiz("gl-ebenen"));
  await q.waitForTimeout(500);
  const a = await q.evaluate(now);
  (go(), await q.waitForTimeout(1800));
  const z = await q.evaluate(now);
  check(`${L2}: the lesson goes on`, !!a && !!z && a.id === z.id && !(await has(q, "[data-scene]")), [a && a.id, z && z.id]);
  check(`${L2}: its chest waits`, (await saved(q)).chests[`t/${ymd(-3)}/2/t-1`] === 0, (await saved(q)).chests);
  // (the page of the challenges says so, and a tap opens it)
  await q.go({ name: "versus" }, 900);
  check(`${L2}: nothing says that it was opened`, (await q.$$("[data-team-open]")).length === 1, await text(q, "[data-vs-joint]"));
  await tap(q, "[data-team-open]", 900);
  check(`${L2}: a tap opens it`, await has(q, "[data-scene=chest]"), (await text(q, "#ana-screen")).slice(0, 160));
  (quiet(q, L2), await shut(q));
};

// ---- the shop ----
const shop = async (b) => {
  const n = "shop",
    own = ["av-wizard", "av-cape"],
    p = await open(b, { ui, state: { ...STATE, coins: 99999, owned: own } });
  await p.go({ name: "shop", tab: "Avatar" }, 600);
  const cats = await p.$$eval("[data-shopcat]", (L) => L.map((e) => e.dataset.shopcat));
  let seen = [];
  for (const c of cats) {
    await tap(p, `[data-shopcat="${c}"]`, 250);
    seen.push(...(await p.$$eval("[data-win]", (L) => L.map((e) => [e.id.slice(5), e.querySelectorAll("button").length, !!e.querySelector("[data-win-more]"), /\d/.test((e.querySelector("button") || {}).textContent || "")]))));
  }
  check(`${n}: all 26 are shown`, seen.length === 26 && new Set(seen.map((q) => q[0])).size === 26, seen.length);
  check(`${n}: none has a price, however rich one is`, seen.every(([id, , more, num]) => (own.includes(id) ? !more : more && !num)), seen.filter(([id, , more, num]) => (own.includes(id) ? more : !more || num)));
  await tap(p, '[data-shopcat="Kopf"]', 250);
  await tap(p, '[data-win-more="av-viking"]', 400);
  check(`${n}: a tap tells where it comes from`, await has(p, "[data-chest-sheet]"));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  check(`${n}: nothing was bought`, (await saved(p)).coins === 99999 && (await saved(p)).owned.length === 2);
  // the app's own way to buy refuses it as well
  await tap(p, "#shop-av-wizard button", 300);
  check(`${n}: what has been found is put on`, (await saved(p)).avHead === "wizard");
  // every piece has its pictures, on both figures
  const miss = await p.evaluate(async () => {
    const o = [];
    for (const q of SHOP.filter((x) => x.win != null))
      for (const g of ["m", "f"]) {
        const l = { ...AV_DEFAULT, body: g, ...Object.fromEntries(Object.entries(AV_KEYS).filter(([, f]) => q.apply[f] != null).map(([c, f]) => [c, q.apply[f]])) },
          L = { ...AV_DEFAULT, body: g };
        try {
          const a = await av3Get(l, "stand"),
            b = await av3Get(L, "stand"),
            [x, y] = [a, b].map((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data);
          let d = 0;
          for (let i = 0; i < x.length; i += 40) Math.abs(x[i] - y[i]) + Math.abs(x[i + 3 - (i % 4)] - y[i + 3 - (i % 4)]) > 24 && d++;
          d < 20 && o.push([q.id, g, d]);
        } catch (e) {
          o.push([q.id, g, String(e).slice(0, 80)]);
        }
      }
    return o;
  });
  check(`${n}: each piece is seen on both figures`, !miss.length, miss);
  (check(`${n}: no picture is missing`, !p.miss.length, p.miss.slice(0, 4)), quiet(p, n), await shut(p));
};

(async () => {
  const b = await start(),
    T = { rolls, state, film, later, pages, coins, joint, shop };
  await pool(Object.entries(T).filter(([k]) => !PART || k === PART), 4, ([, f]) => f(b));
  await end(b);
})();
