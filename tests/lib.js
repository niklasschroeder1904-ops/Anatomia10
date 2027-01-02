// helper of the browser tests (Playwright). The app has to be served: python3 -m http.server 8817 --bind 127.0.0.1 (in the
// folder of the repository). PORT or BASE: where; LANGS: which languages, e.g. LANGS=fr,it; PIC: a folder for screenshots
const pw = require("playwright"),
  // ENGINE=webkit: in Safari's engine, where Playwright has it
  engine = pw[process.env.ENGINE || "chromium"],
  fs = require("fs"),
  path = require("path");
const BASE = process.env.BASE || `http://127.0.0.1:${process.env.PORT || 8817}`,
  ALL = ["de", "en", "fr", "es", "it", "pl", "sv", "nb"],
  LANGS = (process.env.LANGS || ALL.join(",")).split(","),
  LOC = { de: "de-DE", en: "en-US", fr: "fr-FR", es: "es-ES", it: "it-IT", pl: "pl-PL", sv: "sv-SE", nb: "nb-NO" },
  // the day n days ago, and today's number as the app counts it (dayNum: the calendar day here)
  ymd = (n = 0) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },
  D = Date.parse(ymd()) / 864e5,
  // a guest who has seen the introduction and is not asked for an account right now
  GUEST = { guest: { d: D, off: D, pop: D }, tut: 1, level: "alle", xp: 1234, coins: 5700, streak: 5, bestStreak: 9, lastDay: ymd(1) };
let good = 0,
  bad = 0;
const check = (name, ok, more) => {
  ok ? (good++, process.env.OK && console.log("ok ", name)) : (bad++, console.log("BAD", name, more === undefined ? "" : JSON.stringify(more).slice(0, 1800)));
  return !!ok;
};
const start = () => engine.launch();
// o: ui (language), term and name (language of the names), state (the progress), w, h, dpr, dark, still (less motion), sw
// a browser that hangs must not hold the whole test up: the result of f, or "late" after ms
const within = (ms, f) => {
  let t;
  return Promise.race([f, new Promise((r) => (t = setTimeout(r, ms, "late")))]).finally(() => clearTimeout(t));
};
// a page is put away
const shut = async (p) => (await within(20000, p.ctx.close())) === "late" && console.log("(a page did not close within 20 seconds)");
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
    c = o.dir ? await engine.launchPersistentContext(o.dir, set) : await b.newContext(set),
    p = await c.newPage();
  p.ctx = c;
  p.err = [];
  p.miss = [];
  // what it was asked for last, in case it no longer answers
  const ask = p.evaluate.bind(p);
  p.evaluate = (f, ...a) => ((p.last = String(f).replace(/\s+/g, " ").slice(0, 160)), ask(f, ...a));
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
  b && (await within(20000, b.close()));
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
// a made-up server of the accounts with one account that several pages may share: its progress (with the number the real table gives each
// version) and answers to the app's calls. rpc: { name: (arguments, server) => the answer, or [status, error] }; lose: names of calls whose
// answer gets lost on the way, once each. A page is signed in with net: srv.net and init: srv.login
const server = (rpc = {}) => {
  const S = { row: null, rpc, calls: [], lose: [] },
    uid = "00000000-0000-4000-8000-000000000001",
    user = { id: uid, aud: "authenticated", role: "authenticated", email: "test@example.org", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  S.profile = { name: "Test", friend_code: "ABCD2345", public: true, public_at: "2026-01-01T00:00:00Z", grp: "medstud" };
  S.login = `localStorage.getItem("anatomia-auth") || localStorage.setItem("anatomia-auth", ${JSON.stringify(JSON.stringify({ access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 360000, expires_at: Math.round(Date.now() / 1000) + 360000, user }))})`;
  S.net = async (r) => {
    const q = r.request(),
      u = new URL(q.url()),
      m = q.method(),
      one = /object\+json/.test(q.headers().accept || ""),
      body = q.postData() ? JSON.parse(q.postData()) : {},
      send = (v, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(v) });
    if (!/supabase\.co$/.test(u.hostname)) return r.abort();
    if (m === "OPTIONS") return send({});
    const fn = (u.pathname.match(/\/rpc\/(\w+)$/) || [])[1];
    if (fn) {
      S.calls.push([fn, body]);
      const f = S.rpc[fn],
        a = f ? f(body, S) : [404, { code: "PGRST202", message: "no function " + fn }];
      if (S.lose.includes(fn)) return ((S.lose = S.lose.filter((x) => x !== fn)), r.abort());
      return Array.isArray(a) && typeof a[0] === "number" ? send(a[1], a[0]) : send(a);
    }
    if (/\/auth\/v1\/user/.test(u.pathname)) return send(user);
    if (/\/profiles$/.test(u.pathname)) return (m === "PATCH" && Object.assign(S.profile, body), send(one ? S.profile : [S.profile]));
    if (/\/progress$/.test(u.pathname)) {
      if (m === "GET") return one && !S.row ? send({ code: "PGRST116", message: "0 rows", details: "The result contains 0 rows" }, 406) : send(one ? S.row : S.row ? [S.row] : []);
      // written only on top of the version the page knows
      if (m === "PATCH" && (!S.row || u.searchParams.get("rev") !== "eq." + S.row.rev)) return send([]);
      if (m === "POST" && S.row) return send({ code: "23505", message: "duplicate key" }, 409);
      return ((S.row = { rev: (S.row ? S.row.rev : 0) + 1, data: body.data }), send([{ rev: S.row.rev }], m === "POST" ? 201 : 200));
    }
    return send({}, 404);
  };
  return S;
};
// what is wrong on the page as it stands: forms, placeholders or the sign of a Taler left over (its coin takes its place), wider than the screen, cut off (in the page: p.evaluate(look))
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
  return { forms: T.filter((t) => /\[[^\]]*\|[^\]]*\]|\{\d\}|undefined|NaN|\[object|\u{1FA99}/u.test(t)).slice(0, 5), over: document.documentElement.scrollWidth - innerWidth, cut, len: T.join("").length };
};
// the question on show, out of React's own tree
const now = () => {
  const el = document.getElementById("ana-screen"),
    key = Object.keys(el).find((k) => k.startsWith("__reactFiber"));
  let f = el[key];
  while (f.return) f = f.return;
  f = f.stateNode.current;
  let hit = null;
  const walk = (x) => {
    for (; x && !hit; x = x.sibling) {
      if (x.type && x.type.name === "QuizScreen") return void (hit = x);
      walk(x.child);
    }
  };
  walk(f);
  if (!hit) return null;
  const H = [];
  for (let h = hit.memoizedState; h; h = h.next) H.push(h.memoizedState);
  const qs = H.find((x) => Array.isArray(x) && x.length && x[0] && x[0].prompt),
    q = qs[H[0]];
  return { m: H[0], n: qs.length, kind: q.kind || "choice", retry: !!q.retry, la: q.item && q.item.la, de: q.item && q.item.de, id: q.item && q.item.id, prompt: q.prompt, pairs: q.pairs && q.pairs.length, steps: q.steps && q.steps.length, cards: q.cards && q.cards.length, a: q.mark && (q.mark.a || [q.mark.b[0] + q.mark.b[2] / 2, q.mark.b[1] + q.mark.b[3] / 2]), mark: q.mark && { li: q.mark.li, b: q.mark.b }, explain: q.explain };
};
const tap = (p, sel, k = 0) =>
  p.evaluate(
    ([sel, k]) => {
      const e = document.querySelectorAll(sel)[k];
      return e ? (e.scrollIntoView({ block: "center" }), e.click(), !0) : !1;
    },
    [sel, k],
  );
const press = (p, ...T) =>
  p.evaluate((T) => {
    const b = [...document.querySelectorAll("button")].reverse().find((b) => T.some((t) => b.textContent.trim() === _T(t)) && !b.disabled);
    return b ? (b.click(), !0) : !1;
  }, T);
async function answer(p, q, ok) {
  const wait = (ms) => p.waitForTimeout(ms);
  if (q.kind === "type") {
    await p.fill("[data-type-input]", ok ? (Math.random() < 0.5 ? q.la : q.de) : "xyzxyz");
    await press(p, "Antwort prüfen");
  } else if (q.kind === "multi") {
    const n = await p.evaluate(() => document.querySelectorAll('[data-mok="1"]').length);
    for (let k = 0; k < (ok ? n : 1); k++) await tap(p, '[data-mok="1"]', k);
    if (!ok) await tap(p, "[data-multi]:not([data-mok])");
    await wait(60);
    await press(p, "Antwort prüfen");
  } else if (q.kind === "pairs") {
    if (!ok) for (let k = 0; k < 2; k++) (await tap(p, `[data-pair="l${k}"]`), await wait(40), await tap(p, `[data-pair="r${(k + 1) % q.pairs}"]`), await wait(60));
    for (let k = 0; k < q.pairs; k++) (await tap(p, `[data-pair="l${k}"]`), await wait(40), await tap(p, `[data-pair="r${k}"]`), await wait(60));
  } else if (q.kind === "swipe") {
    for (let k = 0; k < q.cards; k++) {
      await tap(p, ok ? '[data-swipe][data-ok="1"]' : "button[data-swipe]:not([data-ok])");
      await wait(720);
    }
  } else if (q.kind === "order") {
    // (one tap picks a row up, the next puts it there; a wrong answer: the last one on top)
    const want = ok ? [...Array(q.steps).keys()] : [q.steps - 1, ...Array(q.steps - 1).keys()],
      at = (k) =>
        p.evaluate((k) => {
          const e = [...document.querySelectorAll("[data-step]")].find((x) => x.dataset.step === String(k));
          e.scrollIntoView({ block: "center" });
          const r = e.getBoundingClientRect();
          return [[...document.querySelectorAll("[data-step]")].indexOf(e), r.left + 40, r.top + r.height / 2];
        }, k),
      nth = (i) => p.evaluate((i) => +document.querySelectorAll("[data-step]")[i].dataset.step, i);
    for (let i = 0; i < want.length; i++) {
      let [j, x, y] = await at(want[i]);
      if (j === i) continue;
      await p.mouse.click(x, y);
      await wait(50);
      [j, x, y] = await at(await nth(i));
      await p.mouse.click(x, y);
      await wait(50);
    }
    await press(p, "Antwort prüfen");
  } else if (q.kind === "point") {
    const r = await p.evaluate(([mark, at]) => {
      const im = [...document.querySelectorAll("#ana-screen img")].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
      im.closest('[style*="overflow"]').scrollIntoView({ block: "center" });
      const a = im.getBoundingClientRect(),
        // what of the picture is on show
        f = [a.left, a.top, a.right, a.bottom];
      for (let e = im.parentElement; e && e !== document.body; e = e.parentElement)
        if (getComputedStyle(e).overflow !== "visible") {
          const b = e.getBoundingClientRect();
          f[0] = Math.max(f[0], b.left);
          f[1] = Math.max(f[1], b.top);
          f[2] = Math.min(f[2], b.right);
          f[3] = Math.min(f[3], b.bottom);
        }
      // all that counts as the structure: the tips of its lines, its outlines (the layers of a wall stand in the artery and in the vein
      // beside it) and its name in the picture
      const G = pointTarget(im.getAttribute("src"), mark.li) || { tips: [], areas: [] },
        W = G.areas.flat(),
        [bx, by, bw, bh] = mark.b || [0, 0, -1, -1],
        right = [at, ...G.tips, ...W.flat()].map((v) => [a.left + v[0] * a.width, a.top + v[1] * a.height]),
        // a wrong place: of what is on show the one that is furthest from all of it
        far = Array.from({ length: 81 }, (_, i) => [f[0] + 12 + ((f[2] - f[0] - 24) * (i % 9)) / 8, f[1] + 12 + ((f[3] - f[1] - 24) * Math.floor(i / 9)) / 8])
          .filter(([x, y]) => {
            const [u, v] = [(x - a.left) / a.width, (y - a.top) / a.height];
            return !W.some((w) => inPoly(w, u, v)) && !(u > bx - 0.03 && u < bx + bw + 0.03 && v > by - 0.04 && v < by + bh + 0.04);
          })
          .map((v) => [Math.min(...right.map((u) => Math.hypot(u[0] - v[0], u[1] - v[1]))), v])
          .sort((u, v) => v[0] - u[0])[0];
      return { l: a.left, t: a.top, w: a.width, h: a.height, far: far[1] };
    }, [q.mark, q.a]);
    const pt = ok ? [r.l + q.a[0] * r.w, r.t + q.a[1] * r.h] : r.far;
    await p.mouse.click(...pt);
    // (a double tap would zoom: one tap counts a moment later)
    await wait(420);
  } else if (q.kind === "error") {
    // (the picture takes the tap: the name nearest to it counts)
    const c = await p.evaluate((sel) => {
      const e = document.querySelector(sel);
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, ok ? '[data-chip-bad="1"]' : "[data-chip]:not([data-chip-bad])");
    await p.mouse.click(...c);
    await wait(420);
  } else {
    await p.evaluate((ok) => {
      const o = document.querySelector('[data-ok="1"]'),
        e = ok ? o : o && [...o.parentElement.children].find((x) => x !== o && !x.disabled);
      e && (e.scrollIntoView({ block: "center" }), e.click());
    }, ok);
  }
  await wait(140);
}
// a whole round of a lesson, as a learner plays it: every answer right, or none
async function round(p, id, ok) {
  await p.evaluate((id) => window.__anaQuiz(id), id);
  await p.waitForTimeout(450);
  for (let i = 0, q; i < 90 && (q = await p.evaluate(now)); i++) {
    if (!(await press(p, "Weiter", "Fertig", "Ergebnis ansehen"))) await answer(p, q, ok);
    await p.waitForTimeout(110);
  }
  await p.waitForTimeout(600);
}
// a round of questions with answers to choose from (a topic's test, cases), until its result: the right one each time, or another
async function choose(p, right) {
  for (let i = 0; i < 140; i++) {
    const r = await p.evaluate((right) => {
      if (document.querySelector("[data-round-coins],[data-stars]")) return "end";
      const on = (e) => e.offsetWidth && !e.disabled,
        go = [...document.querySelectorAll("button")].filter(on).reverse().find((x) => ["Weiter", "Nächste Frage", "Zum Ergebnis", "Ergebnis ansehen", "Fertig", "Los geht's", "Nächster Fall"].some((t) => x.textContent.trim() === _T(t)));
      if (go) return (go.click(), "on");
      const o = [...document.querySelectorAll('[data-ok="1"]')].find(on);
      if (!o) return "";
      const q = right ? o : [...o.parentElement.querySelectorAll("button")].find((x) => on(x) && x !== o);
      return ((q || o).click(), "answer");
    }, right);
    if (r === "end") break;
    await p.waitForTimeout(r ? 130 : 260);
  }
}
module.exports = { now, tap, press, answer, round, choose, within, shut, BASE, ALL, LANGS, LOC, GUEST, D, ymd, start, open, server, check, end, pool, rich, lessonsOf, look, fs, path };
