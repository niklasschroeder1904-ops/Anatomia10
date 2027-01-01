// the shop: every price is on its article and is what a purchase costs, the texts that name prices or savings fit the list, the
// pieces that only chests hold say how rare they are instead and cannot be bought, and all of it has room on the smallest phone.
// node shop.js
const { LANGS, GUEST, open, start, check, end, pool, look } = require("./lib.js");
const saved = () => JSON.parse(localStorage.getItem("ana:anatomia-v1"));
// the articles on show whose button does not say their price
const tags = () =>
  SHOP.map((x) => [x.id, x.win == null ? fmtNum(x.price) : RARE[x.win], document.querySelector(`#shop-${x.id} button`)]).filter(([, n, e]) => e && e.textContent.trim() !== n).map(([id, n, e]) => [id, n, e.textContent]);
// a larger pack against as many small ones: what its text says is saved, and what it is
const packs = () => {
  const by = (id) => SHOP.find((x) => x.id === id),
    P = [["joker15", "joker5", 3], ["letter30", "letter10", 3], ["xp2-30", "xp2-15", 2], ["xp2-60", "xp2-15", 4], ["xp2-180", "xp2-15", 12]].map(([a, b, n]) => [a, fmtNum(n * by(b).price - by(a).price), by(a).desc]);
  return P.filter(([, n, t]) => !t.split(" \xB7 ").pop().split(/ (?=\D)/).includes(n));
};
// the sheet of a locked lesson: a tap on one that the search finds, of the topic with the most lessons
const locked = async (p) => {
  await p.go({ name: "home", tab: "learn" }, 400);
  await p.locator("[data-search], input[type=search], input").first().fill("nerv");
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const B = Object.fromEntries([...document.querySelectorAll("button[aria-label]")].map((b) => [b.getAttribute("aria-label"), b])),
      of = (l) => ALL_LESSONS.filter((x) => x.unitId === l.unitId).length;
    B[_T("{0}, gesperrt", ALL_LESSONS.filter((l) => B[_T("{0}, gesperrt", l.title)]).sort((x, y) => of(y) - of(x))[0].title)].click();
  });
  await p.waitForTimeout(250);
};
const buy = async (p, id) => {
  await p.evaluate((id) => document.querySelector(`#shop-${id} button`).click(), id);
  await p.waitForTimeout(120);
  return p.evaluate(saved);
};
(async () => {
  const b = await start(),
    all = LANGS.map((ui) => async () => {
      const p = await open(b, { ui, w: 320, h: 568, still: 1, state: { ...GUEST, coins: 98765, tokens: 0 } }),
        bad = await p.evaluate(packs);
      check(`${ui}: a pack says what it saves`, !bad.length, bad);
      let n = 0;
      await p.go({ name: "shop", tab: "Avatar" }, 400);
      // the avatar's things one kind at a time, then the other tabs
      for (const [tab, c] of await p.evaluate(() => [...[...document.querySelectorAll("[data-shopcat]")].map((e) => ["Avatar", e.dataset.shopcat]), ["Designs"], ["Effekte"], ["Hilfen"]])) {
        await p.evaluate(([tab, c]) => (c ? document.querySelector(`[data-shopcat="${c}"]`) : [...document.querySelectorAll("[data-shoptabs] button")].find((e) => e.textContent === _T(tab))).click(), [tab, c]);
        await p.waitForTimeout(200);
        const t = await p.evaluate(tags),
          v = await p.evaluate(look);
        n += await p.evaluate(() => document.querySelectorAll("[id^=shop-]").length);
        check(`${ui}, ${c || tab}: the prices of the list, with room for them`, !t.length && !v.forms.length && !v.cut.length && v.over <= 0, [t, v]);
        await p.shot(`shop-${ui}-${(c || tab).replace(/\W+/g, "")}`);
      }
      const N = await p.evaluate(() => SHOP.filter((x) => !x.old).length);
      check(`${ui}: every article was there`, n === N, [n, N]);
      await locked(p);
      const s = await p.evaluate(() => {
          const by = (id) => fmtNum(SHOP.find((x) => x.id === id).price);
          return { t: document.querySelector("[data-unlock-sheet]").textContent, want: [by("unlock1"), by("unlock3"), fmtNum(98765)] };
        }),
        v = await p.evaluate(look);
      check(`${ui}: a locked lesson, what one and three tokens cost`, s.want.every((x) => s.t.includes(` ${x} `)) && !v.forms.length && !v.cut.length && v.over <= 0, [s, v]);
      await p.shot(`shop-${ui}-lock`);
      const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
      check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 9));
      check(`${ui}: no errors`, !p.err.length, p.err.slice(0, 2));
      await p.ctx.close();
    }),
    p0 = await open(b, { still: 1 }),
    price = await p0.evaluate(() => Object.fromEntries(SHOP.map((x) => [x.id, x.price])));
  await p0.ctx.close();
  // bought: the price is gone and the article is there; a Taler too few: nothing happens
  const goods = { "av-print-star": "Avatar", "theme-mint": "Designs", "fx-konfetti": "Effekte", joker5: "Hilfen", freeze3: "Hilfen", heart4: "Hilfen", "xp2-15": "Hilfen" },
    got = (s, id) => ({ joker5: s.jokers === 5, freeze3: s.freezes === 3, "xp2-15": (s.xpBoostUntil || 0) > Date.now() })[id] ?? (s.owned || []).includes(id),
    trade = Object.entries(goods).flatMap(([id, tab]) =>
      [0, 1].map((few) => async () => {
        const p = await open(b, { still: 1, state: { ...GUEST, coins: price[id] - few, jokers: 0, freezes: 0, owned: [] } });
        await p.go({ name: "shop", tab }, 300);
        const s = await buy(p, id);
        check(`${id}, ${few ? "a Taler too few: not bought" : "just enough: bought for its price"}`, few ? s.coins === price[id] - 1 && !got(s, id) : s.coins === 0 && got(s, id), [price[id], s.coins, s.owned]);
        check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
        await p.ctx.close();
      }),
    ),
    // a whole topic: the tokens that are missing are bought along with it, three at a time where they fit
    topic = [0, 1].map((few) => async () => {
      const p = await open(b, { still: 1, state: { ...GUEST, coins: 98765, tokens: 1 } });
      await locked(p);
      const n = +(await p.evaluate(() => document.querySelector("[data-unlock-all]").dataset.unlockAll)),
        // (one is there already)
        c = Math.floor((n - 1) / 3) * price.unlock3 + ((n - 1) % 3) * price.unlock1,
        q = await open(b, { still: 1, state: { ...GUEST, coins: c - few, tokens: 1 } });
      await p.ctx.close();
      await locked(q);
      await q.evaluate(() => document.querySelector("[data-unlock-all]").click());
      await q.waitForTimeout(150);
      const go = await q.evaluate(() => {
        const x = document.querySelector("[data-unlock-topic]");
        return x && (x.click(), !0);
      });
      await q.waitForTimeout(250);
      const s = await q.evaluate(saved),
        open1 = Object.keys(s.unlocked || {}).length;
      check(`a topic of ${n} locked lessons, ${few ? "a Taler too few: stays locked" : "just enough: open for the price of the missing tokens"}`, few ? !go && s.coins === c - 1 && !open1 : go && s.coins === 0 && s.tokens === 0 && open1 === n, [n, c, go, s.coins, s.tokens, open1]);
      await q.ctx.close();
    });
  // a piece that only chests hold: with all the Taler of the world a tap opens the page with the chances, and nothing is bought
  const only = async () => {
    const p = await open(b, { still: 1, state: { ...GUEST, coins: 9999999, owned: [] } }),
      L = await p.evaluate(() => [SHOP.filter((x) => x.win != null).map((x) => x.id), SHOP.filter((x) => x.win != null && (x.price != null || x.old)).map((x) => x.id)]);
    check("the pieces from chests have no price", L[0].length === 26 && !L[1].length, L);
    for (const id of L[0]) {
      const s = await p.evaluate((id) => SHOP.find((x) => x.id === id).cat, id);
      await p.go({ name: "shop", tab: "Avatar" }, 120);
      await p.evaluate((c) => document.querySelector(`[data-shopcat="${c}"]`).click(), s);
      await p.waitForTimeout(80);
      const q = await buy(p, id);
      check(`${id}: not for Taler`, q.coins === 9999999 && !(q.owned || []).includes(id) && (await p.evaluate(() => !!document.querySelector('[aria-modal="true"]'))), [q.coins, q.owned]);
      await p.keyboard.press("Escape");
      await p.waitForTimeout(60);
    }
    check("the pieces from chests: no errors", !p.err.length, p.err.slice(0, 2));
    await p.ctx.close();
  };
  await pool([...all, ...trade, ...topic, only], 4, (f) => f());
  await end(b);
})();
