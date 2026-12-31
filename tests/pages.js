// walks through the pages of the app in every language and looks for: errors, texts without a translation, forms or
// placeholders left over, files that are not there, pages wider than the screen, texts that are cut off or run out of their box.
// node pages.js [small|dark|pad]   PIC=folder: also a picture of every page
const { LANGS: L0, open, start, check, end, pool, rich, lessonsOf } = require("./lib.js"),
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
// what is wrong on the page as it stands
const look = () => {
  const T = [],
    w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let x;
  while ((x = w.nextNode())) if (x.parentElement && !/^(SCRIPT|STYLE|TITLE)$/.test(x.parentElement.tagName)) T.push(x.nodeValue);
  document.querySelectorAll("[aria-label],[title],[placeholder],[alt]").forEach((e) => ["aria-label", "title", "placeholder", "alt"].forEach((a) => e.getAttribute(a) && T.push(e.getAttribute(a))));
  const cut = [],
    seen = new Set();
  document.querySelectorAll("body *").forEach((e) => {
    if (/^(SCRIPT|STYLE|SVG|PATH|TEXT|TSPAN|OPTION)$/i.test(e.tagName) || e.closest("svg")) return;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return;
    const cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return;
    const r = document.createRange();
    r.selectNodeContents(e);
    const t = r.getBoundingClientRect();
    if (!t.width || !t.height) return;
    for (let a = e, d = 0; a && a !== document.body && d < 9; a = a.parentElement, d++) {
      const c = getComputedStyle(a);
      if (/(auto|scroll)/.test(c.overflowX) || c.position === "fixed") return;
      if (/(hidden|clip)/.test(c.overflowX) || /(hidden|clip)/.test(c.overflowY)) {
        const b = a.getBoundingClientRect(),
          k = (e.textContent || "").trim().slice(0, 60);
        // (a screen reader's text is one pixel large)
        if (b.width > 3 && (t.right > b.right + 2 || t.left < b.left - 2 || (t.bottom > b.bottom + 3 && !/(auto|scroll)/.test(c.overflowY))) && !seen.has(k)) {
          seen.add(k);
          cut.push(k);
        }
        return;
      }
    }
    if (t.right > innerWidth + 2 || t.left < -2) cut.push("out: " + (e.textContent || "").trim().slice(0, 60));
  });
  return { forms: T.filter((t) => /\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|NaN|\[object/.test(t)).slice(0, 5), over: document.documentElement.scrollWidth - innerWidth, cut, len: T.join("").length };
};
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
        const r = await p.evaluate(look);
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
