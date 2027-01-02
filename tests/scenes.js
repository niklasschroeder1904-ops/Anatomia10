// the small films of the app: which come after a round and on the menu, in which order, and what follows them; that their words fit in
// every language; what is left of them for people who want less motion; and the small ones (padlock, medal, crown, the mascot after a run
// of right answers, the vertebra on the learning path)
const { LANGS, GUEST, ymd, start, open, check, end, pool, look, lessonsOf, now, press, answer, within, shut, fs, path } = require("./lib.js");
const http = require("http");
// node tests/scenes.js [chain|pages|less|small]: only that part. PIC=folder: also photos of the moments in FILM
const part = process.argv[2],
  PIC = process.env.PIC,
  FILM = { level: [0.6, 1.25, 1.6, 2.2], chest: [0.5, 1.25, 1.9, 2.6], iced: [0.6, 1.3, 1.6, 2.4], "three stars": [0.5, 1.1, 1.7], "one star": [1.1], exam: [0.5, 0.9, 1.3], heart: [0.7, 1.5, 2.6], lock: [0.3, 0.62, 0.9, 1.4, 1.75], medal: [0.3, 0.8, 1.4, 2.4] },
  run = (n, L, k, f) => pool(!part || part === n ? L : [], k, async (x) => (await within(180000, f(x))) === "late" && check(`${n}, ${[].concat(x).filter((y) => typeof y != "function" && typeof y != "object").join(" ")}: comes to an end`, !1)),
  ON = () => (window.__anaFlame = 1),
  // which of the pages is on show
  at = () => {
    const a = document.querySelector("[data-scene]"),
      f = document.querySelector("[data-flame-page]");
    return a ? a.dataset.scene : f ? "flame" : document.querySelector('[data-tabbar]:not([data-tabbar="off"])') ? "home" : REPORT.route || "?";
  },
  // more in the progress of the running app
  put = (x) => {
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
    find(f.stateNode.current).memoizedState.queue.dispatch((s) => ({ ...s, ...x }));
  },
  saved = () => JSON.parse(localStorage.getItem("ana:anatomia-v1") || "{}"),
  RES = { name: "result", kind: "quiz", lessonId: "oberarmmuskeln", pct: 1, xpGain: 100, color: "#C92A2A", dark: "#A61E1E", wrong: [], bonus: 10 },
  FAIL = { name: "fail", lessonId: "oberarmmuskeln", xpGain: 12, right: 3, total: 8 },
  EXAM = { name: "examresult", result: { correct: 18, total: 20, answers: [], seconds: 400 }, cfg: {}, xpGain: 120, coins: 40 },
  PHYS = { name: "physresult", result: { L: [1, 1, 1, 0].map((ok, i) => ({ ok: !!ok, a: ok ? 0 : 1, q: { id: "t" + i, t: "herz", q: "?", o: ["a", "b", "c", "d", "e"], r: 0, x: "x" } })), s: 200, timed: 0 }, xpGain: 40, coins: 10 },
  today = ymd(0),
  // chests that wait: of a streak of five, ten and fifty days, and a wooden one of a challenge; word: what is in them
  C5 = `s/${today}/1/5`,
  C10 = `s/${today}/2/10`,
  C50 = `s/${today}/3/50`,
  C0 = `d/${today}/0/e-lesson`,
  chests = (...L) => ({ salt: "a", chests: Object.fromEntries(L.map((k) => [k, 0])) });
// photos of some moments; then its clock goes on
const film = async (p, n, T) => {
  if (!PIC || !T) return;
  for (const t of T) {
    await p.evaluate((t) => ((window.__scT = t), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))), t);
    await p.shot(`${n}-${String(t).replace(".", "_")}`);
  }
  await p.evaluate(() => (window.__scT = null));
};
(async () => {
  const b = await start();
  console.log(b.browserType().name(), b.version());
  // ---- the pages after a round, and on the menu
  const CHAIN = [
    ["a round with everything", { streak: 10, lastDay: today, xp: 13000, coins: 900 }, RES, { ...chests(C10), streakNote: { days: 10, daily: 30, chests: [C10] }, chestNote: [C10], levelNote: 7 }, "flame chest level home"],
    ["a round with nothing", { streak: 10, lastDay: today }, RES, null, "home"],
    ["hearts used up, a new level", { streak: 3, lastDay: ymd(1) }, FAIL, { levelNote: 5 }, "level home"],
    ["the menu after a missed day", { streak: 12, lastDay: ymd(2), freezes: 2 }, null, null, "iced home"],
    ["the menu after two missed days", { streak: 12, lastDay: ymd(3), freezes: 2 }, null, null, "iced home"],
    ["the menu, an old flame and a level", { streak: 12, lastDay: ymd(1), streakNote: { days: 12, daily: 30 }, levelNote: 4 }, null, null, "level home"],
    ["the menu, two chests of a round that was broken off", { streak: 12, lastDay: ymd(1), ...chests(C5, C10), chestNote: [C5, C10] }, null, null, "chest home"],
    ["the menu, the flame of today", { streak: 5, lastDay: today, ...chests(C5), streakNote: { days: 5, daily: 20, chests: [C5] }, chestNote: [C5] }, null, null, "flame chest home"],
  ];
  await run("chain", CHAIN, 3, async ([name, state, route, late, want]) => {
    const p = await open(b, { state: { ...GUEST, ...state }, init: ON }),
      seen = [];
    try {
      if (route) {
        await p.go(route, 700);
        late && (await p.evaluate(put, late));
        await p.waitForTimeout(200);
        await press(p, "Zur Übersicht");
      }
      for (let i = 0; i < 6; i++) {
        await p.waitForTimeout(500);
        const k = await p.evaluate(at);
        seen.push(k);
        if (k === "home" || !/^(flame|chest|level|iced)$/.test(k)) break;
        await p.waitForTimeout(1900);
        // (a tap opens the chest or jumps to the end, the next one goes on; two chests come one after the other)
        for (let j = 0; j < 12 && (await p.evaluate(at)) === k; j++) {
          await p.evaluate(() => (document.querySelector("[data-scene-go],[data-flame-go]") || document.body).click());
          await p.waitForTimeout(350);
        }
      }
      check(`${name}: ${want}`, seen.join(" ") === want, seen);
      const s = await p.evaluate(saved);
      check(`${name}: nothing is left to show`, !s.streakNote && !s.levelNote && !s.iceNote && !s.chestNote && !Object.values(s.chests || {}).includes(0), [s.streakNote, s.levelNote, s.iceNote, s.chestNote, s.chests]);
      if (/missed/.test(name)) check(`${name}: the streak is kept`, s.streak === 12 && s.freezes === (/two/.test(name) ? 0 : 1), [s.streak, s.freezes]);
      check(`${name}: no errors`, !p.err.length && !p.miss.length, [p.err.slice(0, 2), p.miss.slice(0, 3)]);
    } catch (e) {
      check(`${name}: went through`, !1, String(e).slice(0, 300));
    }
    await shut(p);
  });
  // ---- the day ends while the app is in the background, where the iPhone lets it run for a moment at midnight (and may close it later
  // that night): that a Serien-Schutz has saved the streak is told when somebody is there to see it
  const away = (now) => {
      const h = () => !!sessionStorage.getItem("__away");
      if (now && !sessionStorage.getItem("__was")) (sessionStorage.setItem("__away", "1"), sessionStorage.setItem("__was", "1"));
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h() ? "hidden" : "visible") });
      Object.defineProperty(document, "hidden", { configurable: true, get: h });
      window.__anaFlame = 1;
    },
    clock = (h, m, s = 0) => new Date(new Date().setHours(h, m, s, 0)),
    NIGHT = [
      ["a day missed, the app in the background", "stays"],
      ["a day missed, the app closed by the phone that night", "goes"],
      ["a day missed, the page loaded in the background", "late"],
    ];
  await run("chain", NIGHT, 3, async ([name, how]) => {
    const late = how === "late",
      p = await open(b, { state: { ...GUEST, streak: 12, lastDay: ymd(1), freezes: 2 }, init: away, arg: late, now: late ? clock(24, 0, 20) : clock(23, 50) });
    try {
      if (!late) {
        await p.waitForTimeout(700);
        check(`${name}: the menu in the evening`, (await p.evaluate(at)) === "home", await p.evaluate(at));
        await p.evaluate(() => (sessionStorage.setItem("__away", "1"), document.dispatchEvent(new Event("visibilitychange"))));
        await p.clock.setFixedTime(clock(24, 0, 20));
        // (what is checked each minute)
        await p.clock.runFor(61000);
      }
      await p.waitForTimeout(700);
      check(`${name}: nothing comes while nobody is looking`, (await p.evaluate(at)) === "home", await p.evaluate(at));
      await p.clock.setFixedTime(clock(31, 0));
      await p.evaluate((go) => (sessionStorage.removeItem("__away"), go && document.dispatchEvent(new Event("visibilitychange"))), how !== "goes");
      how === "goes" && (await p.home());
      await p.waitForTimeout(700);
      const s = await p.evaluate(saved);
      check(`${name}: in the morning it says so`, (await p.evaluate(at)) === "iced" && s.streak === 12 && s.freezes === 1, [await p.evaluate(at), s.streak, s.freezes]);
      check(`${name}: no errors`, !p.err.filter((x) => !/navigator\.vibrate/.test(x)).length && !p.miss.length, [p.err.slice(0, 2), p.miss.slice(0, 3)]);
    } catch (e) {
      check(`${name}: went through`, !1, String(e).slice(0, 300));
    }
    await shut(p);
  });
  // ---- every page in every language: small and light, larger and dark; in German also sideways, on a tablet and a computer
  const PAGES = (i) => [
      ["level", { name: "levelup", n: 2 + (i % 9) }, [5]],
      ["chest", { name: "chest", ids: [[C0, C5, C10, C50][i % 4]] }, [1.25, 7]],
      ["iced", { name: "iced", note: { days: 112, miss: 1 + (i % 3), left: i % 3 } }, [0.6, 5]],
      ["three stars", RES, [3]],
      ["one star", { ...RES, pct: 0.4, wrong: [{ lessonId: "oberarmmuskeln", itemId: "biceps" }] }, [3]],
      ["a test", { ...RES, kind: "test", passed: !0, unitId: "oe-muskeln" }, [3]],
      ["exam", { ...EXAM, result: { ...EXAM.result, correct: [18, 16, 14, 12, 7][i % 5] } }, [3]],
      ["physikum", PHYS, [3]],
      ["heart", FAIL, [1.8, 4.6]],
    ],
    SIZES = [[320, 568, 0], [390, 844, 1], [844, 390, 0], [820, 1180, 1], [1280, 800, 0]],
    jobs = LANGS.flatMap((ui, u) => SIZES.slice(0, ui === "de" ? 5 : 2).flatMap(([w, h, dark], z) => PAGES(u * 2 + z).map((x) => [ui, w, h, dark, ...x])));
  await run("pages", jobs, 4, async ([ui, w, h, dark, name, route, times]) => {
    const p = await open(b, { state: { ...GUEST, ...chests(C0, C5, C10, C50) }, ui, w, h, dark, init: ON }),
      id = `${ui} ${w}x${h} ${name}`;
    try {
      await p.evaluate(() => (window.__scT = 0));
      await p.go(route, 200);
      await p.waitForFunction(() => { const c = document.querySelector("[data-scene] canvas,[data-hero] canvas"); return c && c.width !== 300; }, null, { timeout: 9000 });
      for (const t of times) {
        await p.evaluate((t) => ((window.__scT = t), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))), t);
        const l = await p.evaluate(look);
        check(`${id} ${t} s: fits`, l.over <= 0 && !l.cut.length && !l.forms.length, l);
        // something is drawn (its pictures may still be on their way: up to six seconds)
        const n = await p.evaluate(async () => {
          const count = () => Math.max(...[...document.querySelectorAll("[data-scene] canvas,[data-hero] canvas")].map((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 404) d[i] > 60 && n++; return n; }));
          let n = count();
          for (let i = 0; i < 40 && n <= 60; i++) (await new Promise((r) => setTimeout(r, 150)), (n = count()));
          return n;
        });
        check(`${id} ${t} s: its picture is there`, n > 60, n);
      }
      await p.shot(`scene-${ui}-${w}-${name.replace(/ /g, "")}`);
      await film(p, `scene-${ui}-${w}-${name.replace(/ /g, "")}`, ui === "de" && w < 400 ? FILM[name] : 0);
      const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
      check(`${id}: every text has a translation`, !miss.length, miss.slice(0, 9));
      check(`${id}: no errors, no file is missing`, !p.err.length && !p.miss.length, [p.err.slice(0, 2), p.miss.slice(0, 4)]);
    } catch (e) {
      check(`${id}: is shown`, !1, String(e).slice(0, 300));
    }
    await shut(p);
  });
  // ---- less motion: the end at once, one tap goes on; what is heard is heard once
  await run("less", [["level", { name: "levelup", n: 7 }], ["chest", { name: "chest", ids: [C10] }], ["iced", { name: "iced", note: { days: 12, miss: 1, left: 2 } }]], 3, async ([k, route]) => {
    const p = await open(b, { state: { ...GUEST, ...chests(C10) }, still: 1, init: ON });
    await p.go(route, 200);
    // (a tap in its first half second still belongs to the page before)
    await p.waitForFunction(() => { const c = document.querySelector("[data-scene] canvas"); return c && c.width !== 300; }, null, { timeout: 9000 });
    await p.waitForTimeout(700);
    const o = await p.evaluate(() => [...document.querySelectorAll('[data-scene] [data-sc="title"],[data-scene] [data-sc="card"],[data-scene] [data-sc="go"]')].map((e) => +getComputedStyle(e).opacity));
    check(`${k}, less motion: all of it is there at once`, o.length > 1 && o.every((x) => x === 1), o);
    await p.evaluate(() => document.querySelector("[data-scene-go]").click());
    await p.waitForTimeout(400);
    check(`${k}, less motion: one tap goes on`, (await p.evaluate(at)) === "home", await p.evaluate(at));
    check(`${k}, less motion: no errors`, !p.err.length, p.err);
    await shut(p);
  });
  // ---- the small ones
  // how much of the mascot's skin is to be seen, and how much black
  const mascot = () => { const c = [...document.querySelectorAll("[data-scene] canvas,[data-hero] canvas")].pop(), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0, z = 0; for (let i = 0; i < d.length; i += 164) if (d[i + 3] > 200) d[i] > 215 && d[i + 1] > 130 && d[i + 1] < 205 && d[i + 2] > 95 && d[i + 2] < 185 ? n++ : d[i] + d[i + 1] + d[i + 2] < 24 && z++; return [n, z]; };
  // the streak's page: whether the flame that moves is on show, and whether its picture is
  const flame = () => ["flame", "still"].map((w) => document.querySelector(`[data-fl="${w}"]`).style.visibility).join();
  // the pictures of a page from a slow line: a good half at once, the rest when what this returns is called
  const halves = [],
    line = http.createServer((q, r) => {
      const [k, name] = q.url.split("?")[0].slice(1).split("/"),
        d = fs.readFileSync(path.join(__dirname, "..", path.basename(name))),
        n = Math.floor(d.length * 0.6);
      (r.writeHead(200, { "content-type": "image/webp", "content-length": d.length }), r.write(d.subarray(0, n)));
      const rest = () => r.end(d.subarray(n));
      halves[k] ? halves[k].push(rest) : rest();
    }),
    up = new Promise((f) => line.listen(0, "127.0.0.1", f)),
    slowly = async (p) => {
      await up;
      const k = halves.push([]) - 1;
      await p.route(/\/(mg|an)-[a-z0-9-]+\.webp/, (r) => r.continue({ url: `http://127.0.0.1:${line.address().port}/${k}/${r.request().url().split("/").pop()}` }));
      return () => {
        const L = halves[k];
        ((halves[k] = null), L.forEach((f) => f()));
      };
    };
  const small = async (name, o, f) => {
    const p = await open(b, { state: { ...GUEST, tokens: 9, ...(o.state || {}) }, init: ON, ...o.set });
    try {
      if ((await within(120000, f(p))) === "late") throw new Error("no answer since: " + p.last);
      check(`${name}: no errors, no file is missing`, !p.err.length && !p.miss.length, [p.err.slice(0, 2), p.miss.slice(0, 4)]);
    } catch (e) {
      check(`${name}: went through`, !1, String(e).slice(0, 300));
    }
    await shut(p);
  };
  const p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  // the first locked lesson the search finds: a tap on it brings the sheet with the tokens
  const locked = async (p) => {
      await p.locator("[data-search], input[type=search], input").first().fill("nerv");
      await p.waitForTimeout(400);
      const t = await p.evaluate(() => { const x = [...document.querySelectorAll("button[aria-label]")].find((x) => /gesperrt/i.test(x.getAttribute("aria-label"))); x.click(); return x.getAttribute("aria-label"); });
      await p.waitForTimeout(250);
      return p.evaluate((t) => ALL_LESSONS.filter((x) => t.includes(x.title)).sort((x, y) => y.title.length - x.title.length)[0].id, t);
    },
    unlock = (p) => p.evaluate(() => { const s = document.querySelector("[data-unlock-sheet]"); [...s.querySelectorAll("button")].find((x) => x.textContent.includes("\u{1F511}")).click(); });
  await run(
    "small",
    [
      ...[0, 1].map((still) => () => small(`padlock${still ? ", less motion" : ""}`, { set: { still } }, async (p) => {
        await p.go({ name: "home", tab: "learn" }, 500);
        const id = await locked(p);
        PIC && !still && (await p.evaluate(() => (window.__scT = 0)));
        await unlock(p);
        if (still) await p.waitForTimeout(300);
        else {
          await p.waitForTimeout(250);
          check("padlock: over the page", (await p.evaluate(() => (document.querySelector("[data-over]") || { dataset: {} }).dataset.over)) === "lock");
          await film(p, "scene-lock", FILM.lock);
          await p.waitForFunction(() => !document.querySelector("[data-over]"), null, { timeout: 8000 });
          await p.waitForTimeout(200);
          check("padlock: heard", (await p.evaluate(() => (window.__sfx || []).map(String).join())).includes("key"));
        }
        const s = await p.evaluate(saved);
        check(`padlock${still ? ", less motion" : ""}: a token less, the lesson is open and begins`, s.tokens === 8 && JSON.stringify(s.unlocked || {}).includes(`"${id}"`) && (await p.evaluate(at)) === "learn", [id, s.tokens, s.unlocked, await p.evaluate(at)]);
      })),
      // no WebGL, or it is taken away in the middle: the plain picture of the mascot stands there
      ...[["no WebGL", 1], ["WebGL taken away", 0]].flatMap(([n, no]) => [["level", { name: "levelup", n: 7 }], ["iced", { name: "iced", note: { days: 12, miss: 1, left: 2 } }], ["heart", FAIL]].map(([k, route]) => () => small(`${k}, ${n}`, {}, async (p) => {
        no && (await p.evaluate(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); }; }));
        await p.go(route, 1500);
        no || (await p.evaluate(() => { const g = PUP.g || {}; g.getExtension && g.getExtension("WEBGL_lose_context").loseContext(); }));
        await p.waitForTimeout(3600);
        await p.shot(`scene-${k}-${no ? "nogl" : "lost"}`);
        const [m] = await p.evaluate(mascot);
        check(`${k}, ${n}: the mascot is there`, m > 60, m);
      }))),
      // a slow line: of each picture only a part has come as the film begins. No black box where one of them belongs, also not later
      ...[["level", { name: "levelup", n: 7 }], ["iced", { name: "iced", note: { days: 12, miss: 1, left: 2 } }], ["heart", FAIL], ["stars", RES]].flatMap(([k, route]) => [0, 1].map((still) => () => small(`${k}, a slow line${still ? ", less motion" : ""}`, { set: { still } }, async (p) => {
        const rest = await slowly(p);
        await p.go(route, 1900);
        const [, z0] = await p.evaluate(mascot);
        rest();
        await p.waitForTimeout(3600);
        await p.shot(`scene-${k}-slow${still}`);
        const [m, z] = await p.evaluate(mascot);
        check(`${k}, a slow line${still ? ", less motion" : ""}: the mascot is there, and no black box`, m > 60 && z < m / 4 && z0 < m / 4, [m, z, z0]);
      }))),
      () => small("the streak, a slow line", {}, async (p) => {
        const rest = await slowly(p);
        await p.go({ name: "flame" }, 1900);
        const a = await p.evaluate(flame);
        rest();
        await p.waitForTimeout(1500);
        const z = await p.evaluate(flame);
        check("the streak, a slow line: the flame's picture at first, then the one that moves", a === "hidden,visible" && z === "visible,hidden", [a, z]);
      }),
      // what is to be tapped has to be seen: the chest's film waits for its picture, but not for ever
      ...[["on its way", 1], ["never comes", 0]].map(([m, comes]) => () => small(`a chest, its picture ${m}`, { state: chests(C10), set: { stay: 1 } }, async (p) => {
        const n = `a chest, its picture ${m}`,
          see = () => p.evaluate(() => [+getComputedStyle(document.querySelector("[data-sc=hint]")).opacity, !!scThere(scImg("an-chest-2"))]);
        let rest = () => {};
        // (it is asked for as soon as a chest waits, so the line is slow from the start)
        comes ? (rest = await slowly(p)) : await p.route(/an-chest-2\.webp/, () => {});
        await p.home();
        await p.evaluate(() => (window.__anaFlame = 1));
        await p.go({ name: "chest", ids: [C10] }, 2600);
        const a = await see();
        check(`${n}: nothing to tap yet`, a[0] < 0.1 && !a[1], a);
        // (a tap on the empty page does not open it)
        await p.mouse.click(195, 400);
        check(`${n}: nor is it opened unseen`, (await p.evaluate(saved)).chests[C10] === 0);
        rest();
        await p.waitForFunction(() => +getComputedStyle(document.querySelector("[data-sc=hint]")).opacity > 0.9, null, { timeout: 9000 });
        const z = await see();
        check(`${n}: ${comes ? "then it stands there" : "after a while it goes on without it"}`, z[1] === !!comes, z);
        await p.mouse.click(195, 400);
        await p.waitForTimeout(400);
        check(`${n}: a tap opens it`, typeof (await p.evaluate(saved)).chests[C10] == "string");
      })),
      // a picture that did not come is asked for again the next time
      () => small("the streak, first without its picture", {}, async (p) => {
        const F = /mg-flame\.webp/;
        await p.route(F, (r) => r.abort());
        await p.go({ name: "flame" }, 1900);
        const a = await p.evaluate(flame);
        await p.unroute(F);
        await p.go({ name: "settings" }, 200);
        await p.go({ name: "flame" }, 1900);
        const z = await p.evaluate(flame);
        check("the streak, first without its picture: the next time the flame moves", a === "hidden,visible" && z === "visible,hidden", [a, z]);
      }),
      // left again before its pictures are there. One drawing surface serves them all (the flame in the ice has one of its own): Safari
      // counts also those that were given back until it has tidied up, and when there are more than 16 it takes away the oldest. (Kept in
      // __gl, so that none is tidied up here: what comes out does not depend on when that happens)
      () => small("left at once", { state: chests(C10) }, async (p) => {
        await p.evaluate(() => {
          const f = HTMLCanvasElement.prototype.getContext;
          window.__gl = new Set();
          HTMLCanvasElement.prototype.getContext = function (k, ...a) { const g = f.call(this, k, ...a); return (/webgl/.test(k) && g && __gl.add(g), g); };
        });
        const L = [FAIL, EXAM, RES, { name: "levelup", n: 7 }, { name: "chest", ids: [C10] }, { name: "iced", note: { days: 12, miss: 1, left: 2 } }];
        for (let i = 0; i < 48; i++) {
          await p.go(L[(i + (i >> 3)) % 6], [0, 3, 8, 15, 25, 40, 70, 5][i % 8]);
          await p.go({ name: "settings" }, 0);
        }
        const n = await p.evaluate(() => __gl.size);
        check("left at once: few drawing surfaces", n > 0 && n < 12, n);
      }),
      () => small("medal", {}, async (p) => {
        await p.go({ name: "shop", tab: "Erfolge" }, 500);
        const c = (await p.evaluate(saved)).coins;
        await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => /^\+[\d.]+ abholen$/.test(x.textContent.trim())).click());
        await p.waitForTimeout(300);
        const t = await p.evaluate(() => { const e = document.querySelector('[data-over="medal"]'); return e && e.innerText; });
        check("medal: names what was reached and the Taler", /\S+[\s\S]*\+\d+/.test(t || ""), t);
        await film(p, "scene-medal", FILM.medal);
        // a tap puts it away
        await p.evaluate(() => document.querySelector("[data-over]").click());
        check("medal: a tap puts it away", await p.waitForFunction(() => !document.querySelector("[data-over]"), null, { timeout: 2000 }).then(() => !0, () => !1));
        check("medal: the Taler are there", (await p.evaluate(saved)).coins > c);
      }),
      () => small("crown", {}, async (p) => {
        const D = (r) => ({ p: r * 90, r, s: Array.from({ length: 10 }, (_, i) => (i < r ? 90 : 0)) });
        await p.go({ name: "result", kind: "duel", duel: { id: 1, name: "Mika", ends: new Date(Date.now() + 864e5).toISOString(), me: D(9), they: D(6) }, xpGain: 40, pct: 0.9, color: "#C92A2A", dark: "#A61E1E", wrong: [] }, 1500);
        check("crown: on the head of who won, once", await p.evaluate(() => { const c = [...document.querySelectorAll('img[src*="an-crown"]')]; return c.length === 1 && c[0].naturalWidth > 0 && c[0].getBoundingClientRect().width > 30; }));
        await p.shot("scene-crown");
      }),
      () => small("a run of right answers, then the learning path", { state: { autoSay: !1 }, set: { h: 844 } }, async (p) => {
        const l = L.find((x) => x.id === "oberarmmuskeln");
        // the list of the topic is open, the lesson is started from it
        const tapOn = (w) => p.evaluate((w) => [...document.querySelectorAll("button")].find((x) => x.textContent.includes(w) && !x.dataset.goon && !x.dataset.topicTest).click(), w);
        await p.go({ name: "home", tab: "learn" }, 500);
        await tapOn("Arm & Hand");
        await p.waitForTimeout(250);
        await tapOn("Muskeln von Schulter");
        await p.waitForTimeout(250);
        await tapOn("Oberarmmuskeln");
        await p.waitForTimeout(400);
        for (let k = 0; k < l.items.length + 4; k++) {
          if (await press(p, "Quiz starten")) break;
          if (!(await press(p, "Weiter", "Alle zeigen", "Überspringen"))) break;
          await p.waitForTimeout(60);
        }
        await p.waitForTimeout(250);
        let peek = 0;
        for (let n = 0; n < 60; n++) {
          const q = await p.evaluate(now);
          if (!q) break;
          await answer(p, q, !0);
          if (await p.evaluate(() => !!document.querySelector("[data-combo]"))) {
            peek++;
            PIC && (await p.waitForTimeout(700), await p.shot("scene-peek-" + peek));
            check("a run of right answers: the mascot is there, and no button is under it", await p.evaluate(() => { const c = document.querySelector('[data-hero="peek"]'); return !!c && getComputedStyle(c).pointerEvents === "none"; }));
          }
          await press(p, "Weiter");
          await p.waitForTimeout(90);
        }
        check("a run of right answers: it came", peek > 0, peek);
        await p.waitForTimeout(500);
        for (let k = 0; k < 24 && (await p.evaluate(at)) !== "home"; k++) {
          (await press(p, "Zur Übersicht")) || (await p.evaluate(() => { const x = document.querySelector("[data-scene-go],[data-flame-go]"); x && x.click(); }));
          await p.waitForTimeout(250);
        }
        const a = await p.evaluate(() => document.getAnimations().filter((x) => x.effect && x.effect.target && x.effect.target.dataset && x.effect.target.dataset.bone).length);
        check("the learning path: the vertebra falls into place", a === 1, [a, await p.evaluate(() => [PATH_NEW.id, document.querySelectorAll("[data-spine]").length])]);
      }),
    ],
    2,
    (f) => f(),
  );
  line.close();
  await end(b);
})();
