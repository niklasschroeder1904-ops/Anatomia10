// helper of the browser tests (Playwright). The app has to be served: python3 -m http.server 8817 --bind 127.0.0.1 (in the
// folder of the repository). PORT or BASE: where; LANGS: which languages, e.g. LANGS=fr,it; PIC: a folder for screenshots
const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
const BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORT || 8817}`,
  ALL = ["de", "en", "fr", "es", "it", "pl", "sv", "nb"],
  LANGS = (process.env.LANGS || ALL.join(",")).split(","),
  LOC = { de: "de-DE", en: "en-US", fr: "fr-FR", es: "es-ES", it: "it-IT", pl: "pl-PL", sv: "sv-SE", nb: "nb-NO" },
  D = Math.floor(Date.now() / 864e5),
  ymd = (n = 0) => {
    const d = new Date(Date.now() - n * 864e5);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },
  // a guest who has seen the introduction and is not asked for an account right now
  GUEST = { guest: { d: D, off: D, pop: D }, tut: 1, level: "alle", xp: 1234, coins: 5700, streak: 5, bestStreak: 9, lastDay: ymd(1) };
let good = 0,
  bad = 0;
const check = (name, ok, more) => {
  ok ? good++ : (bad++, console.log("BAD", name, more === undefined ? "" : JSON.stringify(more).slice(0, 1800)));
  return !!ok;
};
const start = () => chromium.launch();
// o: ui (language), term and name (language of the names), state (the progress), w, h, dpr, dark, still (less motion), sw
async function open(b, o = {}) {
  const ui = o.ui || "de",
    set = {
      viewport: { width: o.w || 390, height: o.h || 844 },
      deviceScaleFactor: o.dpr || 1,
      hasTouch: o.touch !== 0,
      colorScheme: o.dark ? "dark" : "light",
      locale: LOC[ui],
      timezoneId: o.tz,
      reducedMotion: o.still ? "reduce" : "no-preference",
      serviceWorkers: o.sw ? "allow" : "block",
    },
    // dir: a browser of its own that keeps its files there (in the others the memory is all there is for them)
    c = o.dir ? await chromium.launchPersistentContext(o.dir, set) : await b.newContext(set),
    p = await c.newPage();
  p.ctx = c;
  p.err = [];
  p.miss = [];
  p.on("pageerror", (e) => p.err.push(String((e && e.stack) || e).slice(0, 400)));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && p.err.push(m.text().slice(0, 400)));
  p.on("response", (r) => r.status() >= 400 && p.miss.push(r.status() + " " + r.url().replace(BASE, "")));
  // nothing leaves the computer: the server of the accounts is not asked
  await c.route(
    (u) => !String(u).startsWith(BASE) && /^https?:/.test(String(u)),
    (r) => (o.net ? o.net(r) : r.abort()),
  );
  await p.addInitScript(
    ([lang, state, real]) => {
      if (!real) window.__anaTest = 1;
      if (sessionStorage.getItem("__set")) return;
      sessionStorage.setItem("__set", "1");
      if (lang) localStorage.setItem("ana:lang", JSON.stringify(lang));
      if (state) localStorage.setItem("ana:anatomia-v1", JSON.stringify(state));
    },
    [o.lang === null ? null : { ui, term: o.term || "la", name: o.name || ui, ...(o.lang || {}) }, o.state === undefined ? GUEST : o.state, !!o.real],
  );
  if (o.init) await p.addInitScript(o.init, o.arg);
  // another time than now (the clock of the page stands still then)
  if (o.now) await p.clock.setFixedTime(new Date(o.now));
  p.home = async (q = "") => {
    await p.goto(`${BASE}/index.html${q}`);
    if (!o.real) await p.waitForFunction(() => typeof window.__anaGo === "function", null, { timeout: 60000 });
  };
  if (!o.stay) await p.home();
  p.go = async (v, ms = 350) => {
    await p.evaluate((x) => window.__anaGo(x), v);
    await p.waitForTimeout(ms);
  };
  p.shot = (n, full) => (process.env.PIC ? p.screenshot({ path: path.join(process.env.PIC, n + ".png"), fullPage: !!full }) : null);
  return p;
}
// several at once, n at a time
async function pool(list, n, f) {
  const q = [...list.entries()];
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let x; (x = q.shift()); ) await f(x[1], x[0]);
    }),
  );
}
async function end(b) {
  b && (await b.close());
  console.log(`${good} ok, ${bad} failed`);
  process.exit(bad ? 1 : 0);
}
// a progress with something in every place: lessons done, cards due, mistakes, days, a plan. L: the lessons [{id, items}]
const rich = (L, more = {}) => {
  const s = { ...GUEST, best: {}, tests: {}, srs: {}, errors: {}, log: {}, jokers: 2, letters: 1, freezes: 1, tokens: 2, owned: [], claimed: [], lastLesson: L[6].id };
  L.slice(0, 14).forEach((l, i) => {
    s.best[l.id] = i % 4 ? 1 : 0.8;
    l.items.forEach((x, j) => (s.srs[`${l.id}/${x}`] = { box: 1 + ((i + j) % 4), due: D - 1, wrong: j % 3 === 0 ? 1 : 0 }));
  });
  L.slice(2, 8).forEach((l) => l.items.slice(0, 3).forEach((x, j) => (s.errors[`${l.id}/${x}`] = { n: j + 1, day: ymd(1) })));
  for (let i = 1; i < 12; i++) if (i !== 6) s.log[ymd(i)] = 40 + ((i * 37) % 90);
  return { ...s, ...more };
};
const lessonsOf = (p) => p.evaluate(() => ALL_LESSONS.map((l) => ({ id: l.id, unit: l.unitId, items: l.items.map((i) => i.id) })));
// what is wrong on the page as it stands: forms or placeholders left over, wider than the screen, cut off (in the page: p.evaluate(look))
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
module.exports = { BASE, ALL, LANGS, LOC, GUEST, D, ymd, start, open, check, end, pool, rich, lessonsOf, look, fs, path };
