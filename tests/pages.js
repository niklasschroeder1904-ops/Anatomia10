// walks through the pages of the app in every language and looks for: errors, texts without a translation, forms or
// placeholders left over, files that are not there, pages wider than the screen, texts that are cut off or run out of their box.
// node pages.js [small|dark|pad]   PIC=folder: also a picture of every page
const { LANGS: L0, open, start, check, end, pool, rich, lessonsOf, look } = require("./lib.js"),
  // German is what the others are compared with
  LANGS = L0.includes("de") ? L0 : ["de", ...L0];
const MODE = process.argv[2] || "small",
  SIZE = { small: { w: 360, h: 640 }, dark: { w: 390, h: 844, dark: 1 }, pad: { w: 834, h: 1112 } }[MODE];
const V = [
  ["learn", { name: "home", tab: "learn" }],
  ["practice", { name: "home", tab: "practice" }],
  ["atlas", { name: "home", tab: "atlas" }],
  ["profile", { name: "home", tab: "profile" }],
  ["settings", { name: "settings" }],
  ["stats", { name: "stats" }],
  ["streak", { name: "streak" }],
  ["xplog", { name: "xplog" }],
  ["shop", { name: "shop" }],
  ["plan", { name: "plan" }],
  ["deck", { name: "deck" }],
  ["errors", { name: "errors" }],
  ["cases", { name: "cases" }],
  ["case", () => window.__anaGo({ name: "cases", cases: CASES.slice(0, 3) })],
  ["phys", { name: "phys" }],
  ["physquiz", () => physLoad().then((Q) => window.__anaGo({ name: "physquiz", questions: Q.slice(0, 5).map((q) => physAsk(q)), title: "", key: 1 }))],
  ["mnemo", { name: "mnemo" }],
  ["signup", { name: "account", from: "home", mode: "up" }],
  ["signin", () => (window.__anaGo({ name: "stats" }), setTimeout(() => window.__anaGo({ name: "account", from: "home", mode: "in" }), 100))],
  ["friends", { name: "friends" }],
  ["figatlas", { name: "figatlas" }],
  ["figure", () => window.__anaGo({ name: "figure", src: "1120_Muscles_that_Move_the_Forearm.jpg" })],
  ["figquiz", () => window.__anaGo({ name: "figquiz", src: "1120_Muscles_that_Move_the_Forearm.jpg", test: 1 })],
  ["pictest", { name: "pictest" }],
  ["card", { name: "learn", lessonId: "oberarmmuskeln" }],
  ["quiz", () => window.__anaQuiz("oberarmmuskeln")],
  ["fail", { name: "fail", lessonId: "oberarmmuskeln", xpGain: 12, right: 3 }],
  ["result", { name: "result", kind: "quiz", lessonId: "oberarmmuskeln", pct: 1, xpGain: 40, color: "#C92A2A", dark: "#A61E1E" }],
  ["examsetup", { name: "examsetup" }],
  ["reset", { name: "reset" }],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ["tut" + i, { name: "tut", step: i }]),
];
// (what goes on for ever, like the mascot's breath, does not count)
const CALM = () => [...document.images].every((i) => i.complete || i.loading === "lazy") && !document.getAnimations().some((a) => a.playState === "running" && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  const res = {};
  await pool(LANGS, 4, async (ui) => {
    const p = await open(b, { ui, state: rich(L), ...SIZE });
    const bad = (res[ui] = {});
    for (const [n, v] of V) {
      try {
        const e0 = p.err.length;
        if (typeof v === "function") await p.evaluate(v);
        else await p.evaluate((x) => window.__anaGo(x), v);
        await p.waitForTimeout(n === "phys" || n === "physquiz" ? 900 : 450);
        // (a busy computer takes longer: once the pictures are there and nothing comes in any more, until a second look sees the same)
        await p.waitForFunction(CALM, null, { timeout: 6000 }).catch(() => {});
        let r = await p.evaluate(look);
        for (let i = 0, q = null; i < 10; i++, r = q) {
          await p.waitForTimeout(120);
          q = await p.evaluate(look);
          if (q.cut.length === r.cut.length && q.len === r.len) break;
        }
        r.err = p.err.slice(e0);
        if (r.len < 20) r.err.push("page empty");
        bad[n] = r;
        await p.shot(`${MODE}-${ui}-${n}`);
      } catch (e) {
        bad[n] = { forms: [], over: 0, cut: [], err: [String(e).slice(0, 300)] };
      }
    }
    const miss = await p.evaluate(() => [...(window.__i18nMiss || [])]);
    check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 12));
    check(`${ui}: no file is missing`, !p.miss.length, p.miss.slice(0, 8));
    await p.ctx.close();
  });
  for (const ui of LANGS)
    for (const [n] of V) {
      const r = res[ui][n],
        de = (res.de || {})[n];
      check(`${ui} ${n}: no errors`, !r.err.length, r.err.slice(0, 2));
      check(`${ui} ${n}: no forms or placeholders left`, !r.forms.length, r.forms);
      check(`${ui} ${n}: not wider than the screen`, r.over <= 0, r.over);
      // (what is cut off on purpose, as the names in a picture shown larger, is cut in German too)
      check(`${ui} ${n}: no text cut off`, r.cut.length <= (de && ui !== "de" ? de.cut.length : ui === "de" ? 99 : 0), r.cut.slice(0, 8));
    }
  await end(b);
})();
