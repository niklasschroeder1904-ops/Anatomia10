// the very first start: no language chosen, nothing saved, the browser's language. The first page, its choice of the language, the
// whole introduction by hand up to the first lesson with its gifts, the same when it is left out, and the forms of the account. node first.js     PIC=folder: pictures
const { ALL, LANGS, LOC, open, start, check, end, pool, look } = require("./lib.js");
// Taler, the gift that was noted, Serien-Schutz: what someone who begins has
const GIFTS = "150,150,1",
  gifts = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")) || {}; return [s.coins, s.tutGift, s.freezes].join(); });
(async () => {
  const b = await start();
  await pool(LANGS, 4, async (ui) => {
    const p = await open(b, { ui, lang: null, state: null, w: 360, h: 640, stay: 1, init: () => (window.__anaFirst = 1) }),
      at = async (name) => {
        await p.waitForTimeout(450);
        const r = await p.evaluate(look);
        check(`${ui} ${name}: no forms or placeholders left`, !r.forms.length, r.forms);
        check(`${ui} ${name}: not wider than the screen`, r.over <= 0, r.over);
        check(`${ui} ${name}: no text cut off`, !r.cut.length, r.cut);
        await p.shot(`first-${ui}-${name}`);
        return r;
      },
      lang = () => p.evaluate(() => [UI_LANG, TERM_LANG, NAME_LANG, document.documentElement.lang]);
    try {
      await p.home();
      await p.waitForSelector("[data-gate]", { timeout: 9000 });
      const l = await lang();
      check(`${ui}: starts in the browser's language, with the Latin names`, l[0] === ui && l[1] === "la" && l[2] === ui && l[3] === ui, l);
      await at("welcome");
      // the choice of the language on the first page: another one and back
      const other = ALL[(ALL.indexOf(ui) + 3) % ALL.length];
      await p.click("[data-lang-pick]");
      check(`${ui}: all languages to choose from`, (await p.$$eval("[data-lang]", (E) => E.map((e) => e.dataset.lang).sort().join())) === [...ALL].sort().join());
      await at("languages");
      await p.click(`[data-lang="${other}"]`);
      await p.waitForFunction((l) => typeof UI_LANG === "string" && UI_LANG === l && document.querySelector("[data-gate]"), other, { timeout: 30000 });
      check(`${ui}: ${other} picked`, (await lang())[0] === other);
      await p.click("[data-lang-pick]");
      await p.click(`[data-lang="${ui}"]`);
      await p.waitForFunction((l) => typeof UI_LANG === "string" && UI_LANG === l && document.querySelector("[data-gate]"), ui, { timeout: 30000 });
      // the account's forms
      await p.click('[data-welcome="up"]');
      await at("signup");
      await p.click('[data-account-tab="in"]');
      await at("signin");
      await p.home();
      await p.click('[data-welcome="guest"]');
      // the introduction
      const seen = [];
      for (let i = 0; i < 14; i++) {
        await p.waitForTimeout(500);
        const pg = await p.evaluate(() => (document.querySelector("[data-tut]") || { dataset: {} }).dataset.tut);
        if (!pg) break;
        if (seen[seen.length - 1] !== pg) (seen.push(pg), await at("tut-" + pg));
        // what the page asks for before it goes on: a goal, a tap on the picture, the pairs
        if (pg === "goal") await p.click("[data-goal]");
        if (pg === "pairs")
          for (const k of await p.$$eval("[data-pair]", (E) => E.map((e) => e.dataset.pair).filter((x) => x[0] === "l")))
            (await p.click(`[data-pair="${k}"]`), await p.click(`[data-pair="r${k.slice(1)}"]`));
        if (pg === "tap") {
          const B = await p.evaluate(() => {
            const r = document.querySelector("[data-tut-body]").getBoundingClientRect();
            return [r.left, r.top, r.width, Math.min(r.height, innerHeight - r.top - 90)];
          });
          find: for (let y = 0.05; y < 1; y += 0.07)
            for (let x = 0.2; x < 0.85; x += 0.06) {
              await p.mouse.click(B[0] + x * B[2], B[1] + y * B[3]);
              if (await p.evaluate(() => (document.querySelector("[data-tut-next]") || {}).disabled === !1)) break find;
            }
        }
        const go = (await p.$("[data-tut-next]")) || (await p.$("[data-tut-go]")) || (await p.$("[data-tut-lesson]")) || (await p.$("[data-tut]"));
        await go.click();
      }
      check(`${ui}: the introduction has all its pages`, seen.length >= 6, seen);
      await at("after");
      check(`${ui}: its gift is there, once, and one Serien-Schutz`, (await gifts(p)) === GIFTS, await gifts(p));
      const miss = await p.evaluate(() => [...(window.__i18nMiss || [])]);
      check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 12));
      check(`${ui}: no errors`, !p.err.length, p.err.slice(0, 2));
      check(`${ui}: no file is missing`, !p.miss.length, p.miss.slice(0, 5));
    } catch (e) {
      check(`${ui}: first start`, !1, String(e).slice(0, 400));
      await p.shot(`first-${ui}-stuck`);
    }
    await p.ctx.close();
  });
  // left out on its first page, in the middle of it, and the app closed and opened again on the gift's page
  await pool([["at once", 0, 0], ["in the middle", 3, 0], ["opened again", 3, 1]], 3, async ([m, pages, again]) => {
    const p = await open(b, { lang: null, state: null, w: 360, h: 640, stay: 1, init: () => (window.__anaFirst = 1) }),
      n = `left out, ${m}`;
    try {
      await p.home();
      await p.waitForSelector("[data-gate]", { timeout: 9000 });
      await p.click('[data-welcome="guest"]');
      await p.waitForTimeout(600);
      for (let i = 0; i < pages; i++) {
        if (await p.$("[data-goal]")) await p.click("[data-goal]");
        await ((await p.$("[data-tut-next]:not([disabled])")) || (await p.$("[data-tut-go]")) || (await p.$("[data-tut-skip]"))).click();
        await p.waitForTimeout(500);
      }
      again && (await p.home(), await p.waitForTimeout(900));
      (await p.$("[data-tut-skip]")) && (await p.click("[data-tut-skip]"));
      await p.waitForTimeout(700);
      check(`${n}: the gifts are there all the same, once`, (await gifts(p)) === GIFTS, await gifts(p));
      check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2));
    } catch (e) {
      check(`${n}: goes through`, !1, String(e).slice(0, 400));
    }
    await p.ctx.close();
  });
  await end(b);
})();
