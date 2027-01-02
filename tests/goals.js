// the small goals: "Erste Schritte" (each step leads somewhere, at the end a chest with a piece of clothing), how far a topic is, the
// topic's test that opens its lessons, the week's goal (what is suggested, the first week, its chest, the result of the last one) and
// the card at the start of a semester. node goals.js [steps|week|far|change|raise|why|rules|round|semester|topic]
const { LANGS, GUEST, open, start, check, end, pool, look, shut, round, choose } = require("./lib.js");
const PART = process.argv[2] || "",
  // a Wednesday; its week began on the 11th
  WED = "2027-01-13T12:00:00",
  day = (d) => `2027-01-${String(d).padStart(2, "0")}`,
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1"))),
  text = (p, s) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent).join(" | "), s),
  tap = async (p, s, ms = 450) => (await p.click(s, { timeout: 6000 }), await p.waitForTimeout(ms)),
  has = async (p, s) => !!(await p.$(s)),
  // as it is right after the introduction
  NEW = { ...GUEST, guest: { d: 20000, off: 30000, pop: 30000 }, iceGift: 1, tutGift: 1, coins: 150, freezes: 1, xp: 0, streak: 0, lastDay: null, remindHint: 9 },
  calm = async (p, n) => {
    const l = await p.evaluate(look);
    (check(`${n}: nothing cut off or left over`, !l.forms.length && !l.cut.length && l.over <= 0, l), check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2)));
  },
  home = (p) => p.go({ name: "home", tab: "learn" }, 400);

const steps = async (b) => {
  const p = await open(b, { ui: LANGS[0], state: NEW, now: WED, w: 360, h: 640 }),
    n = "first steps";
  await home(p);
  check(`${n}: the gift counts as the first one`, (await p.getAttribute("[data-steps]", "data-steps")) === "1/6", await text(p, "[data-steps]"));
  check(`${n}: closed only the next step is there`, (await p.$$("[data-step]")).length === 1 && (await p.getAttribute("[data-step]", "data-step")) === "figure");
  check(`${n}: nothing else asks for a goal meanwhile`, !(await has(p, "[data-week-hint],[data-sem-card],[data-week-card]")));
  await tap(p, "[data-steps-head]");
  check(`${n}: open there are all six`, (await p.$$("[data-step]")).length === 6);
  check(`${n}: the test says what it is good for`, (await text(p, "[data-step=test]")).includes(await p.evaluate(() => _T("Bestanden öffnet er das ganze Thema."))), await text(p, "[data-step=test]"));
  await calm(p, n);
  // each step leads somewhere
  const to = {
    figure: "[data-avatar-looks]",
    lesson: "[data-piccard]",
    chest: "[data-daily]",
    week: "[data-week-page]",
    test: "[data-quiz],[data-ok]",
  };
  for (const [k, q] of Object.entries(to)) {
    await home(p);
    (await has(p, '[data-steps-head][aria-expanded="false"]')) && (await tap(p, "[data-steps-head]", 150));
    await tap(p, `[data-step=${k}]`, 700);
    check(`${n}: "${k}" leads to its page`, (await has(p, q)) && !(await has(p, "[data-steps]")), (await text(p, "#ana-screen")).slice(0, 160));
  }
  await home(p);
  (await has(p, '[data-steps-head][aria-expanded="false"]')) && (await tap(p, "[data-steps-head]", 150));
  await tap(p, "[data-steps-off]");
  check(`${n}: put away for good`, !(await has(p, "[data-steps]")) && !!(await saved(p)).stepsOff);
  // (only the list: with the last of them its chest is there all the same)
  const w = await open(b, { ui: LANGS[0], now: WED, state: { ...NEW, stepsOff: 1, figOk: 1, best: { "gl-lage": 1 }, log: { [day(13)]: 80 }, salt: "s0", tests: { "g-sprache": 0.9 } } });
  await home(w);
  check(`${n}: put away with five of six: no chest yet`, !(await has(w, "[data-steps],[data-chests]")), await text(w, "[data-daily-tile]"));
  (await w.evaluate(() => (window.__anaFlame = 1)), await w.go({ name: "week" }, 400), await tap(w, "[data-week-save]", 1700));
  check(`${n}: put away, and the last one still brings the chest`, "f//1" in ((await saved(w)).chests || {}), (await saved(w)).chests);
  (await home(w), check(`${n}: put away: it is opened on the start page`, (await has(w, "[data-scene=chest]")) || (await has(w, "[data-chests='1']")), await text(w, "[data-daily-tile]")));
  await shut(w);
  (await calm(p, n + " (away)"), await shut(p));
  // an old learner never sees them
  const o = await open(b, { ui: LANGS[0], state: { ...GUEST, xp: 900, best: { "gl-lage": 1 } }, now: WED });
  await home(o);
  check(`${n}: not for who was here before`, !(await has(o, "[data-steps]")));
  await shut(o);
  // (signed in on a second device, an old account brings its days with it: learnt before the day of the gift)
  for (const [d, want] of [[5, !1], [13, !0]]) {
    const a = await open(b, { ui: LANGS[0], state: { ...NEW, iceGift: 20270113, lastDay: day(d), log: { [day(d)]: 50 } }, now: WED });
    await home(a);
    check(`${n}: learnt first on the ${d}th, begun with this version on the 13th`, (await has(a, "[data-steps]")) === want);
    await shut(a);
  }
  // the last one done: a silver chest with a piece of clothing for sure
  const q = await open(b, { ui: LANGS[0], now: WED, state: { ...NEW, figOk: 1, best: { "gl-lage": 1 }, log: { [day(13)]: 80 }, chests: { [`d/${day(13)}/0/e-lesson`]: "c10" }, tests: { "g-sprache": 0.9 } } });
  await home(q);
  check(`${n}: five of six`, (await q.getAttribute("[data-steps]", "data-steps")) === "5/6" && (await q.getAttribute("[data-step]", "data-step")) === "week", await text(q, "[data-steps]"));
  await q.evaluate(() => (window.__anaFlame = 1));
  (await tap(q, "[data-step=week]"), await tap(q, "[data-week-save]", 1700));
  const s = await saved(q);
  check(`${n}: the last one brings the chest`, "f//1" in (s.chests || {}), s.chests);
  check(`${n}: and it is there to be opened at once`, (await has(q, "[data-scene=chest]")), (await text(q, "#ana-screen")).slice(0, 200));
  (check(`${n}: no errors at the end`, !q.err.length, q.err.slice(0, 2)), await shut(q));
  // whoever takes months over them: an opened chest is forgotten after two months, but not while the steps are there
  // (the word of the chests stays, and says that one was opened)
  for (const [k, more, want] of [["a step once done stays done", { salt: "s0" }, "3/6 0"], ["never opened one", { chests: {} }, "2/6 0"], ["put away, an old chest is forgotten as well", { stepsOff: 1 }, "- 0"]]) {
    const r = await open(b, { ui: LANGS[0], now: WED, state: { ...NEW, figOk: 1, lastDay: "2026-10-20", log: { "2026-10-20": 80 }, chests: { "d/2026-10-20/0/e-lesson": "c10" }, ...more } });
    await home(r);
    const have = await r.evaluate(() => `${(document.querySelector("[data-steps]") || { dataset: { steps: "-" } }).dataset.steps} ${Object.keys(fixProgress(JSON.parse(localStorage.getItem("ana:anatomia-v1"))).chests).length}`);
    check(`${n}: ${k}`, have === want, have);
    await shut(r);
  }
};

// (the first lessons are enough to begin with: a week's goal is offered after three)
const THREE = { "gl-lage": 1, "gl-ebenen": 1, "gl-bewegung": 1 };
const week = async (b) => {
  const n = "the week's goal",
    p = await open(b, { ui: LANGS[0], now: WED, state: { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, log: { [day(13)]: 60 }, lastDay: day(13), lessonLog: { [day(13)]: 1 } } });
  await home(p);
  await tap(p, "[data-week-hint] button");
  check(`${n}: who is new to it is offered 4 days and 8 lessons`, (await p.getAttribute("[data-week-tip]", "data-week-tip")) === "4/8 new", await text(p, "[data-week-tip]"));
  const lines = [await text(p, "[data-week-tip] .ana-display"), await text(p, "[data-week-lessons] span")];
  check(`${n}: no number is at the end of a line, torn from its word`, lines.every((v) => /\d\xA0/.test(v) && !/\d /.test(v)), lines);
  await calm(p, n + ", its page");
  await tap(p, "[data-week-day='6']", 150);
  const L = () => p.getAttribute("[data-week-lessons]", "data-week-lessons");
  check(`${n}: more days, as many lessons a day`, (await L()) === "12", await L());
  check(`${n}: and a better chest`, (await p.getAttribute("[data-week-chest]", "data-week-chest")) === "2");
  (await tap(p, "[data-week-step='1']", 100), await tap(p, "[data-week-step='-1']", 100), await tap(p, "[data-week-step='-1']", 100));
  check(`${n}: a lesson more or less`, (await L()) === "11", await L());
  await tap(p, "[data-week-use]", 150);
  check(`${n}: back to what was suggested`, (await L()) === "8" && (await p.getAttribute("[data-week-day='4']", "aria-checked")) === "true");
  // (Wednesday to Sunday: 5 of 7 days)
  check(`${n}: the first week counts from today on`, (await p.getAttribute("[data-week-mid]", "data-week-mid")) === "3/6", await text(p, "[data-week-mid]"));
  // one day and one lesson: the wooden chest, and nothing is promised for half of it
  (await tap(p, "[data-week-day='1']", 120), await tap(p, "[data-week-step='-1']", 120));
  const small = await text(p, "[data-week-chest]");
  check(`${n}: a small goal: one chest, none for half of it`, (await L()) === "1" && (await p.getAttribute("[data-week-chest]", "data-week-chest")) === "0" && (LANGS[0] !== "de" || !small.includes("nur eins davon")), small);
  await tap(p, "[data-week-use]", 150);
  await tap(p, "[data-week-save]");
  const s = await saved(p);
  check(`${n}: kept`, s.week && s.week.days === 4 && s.week.lessons === 8 && s.week.since === day(13), s.week);
  check(`${n}: and on the start page`, (await p.getAttribute("[data-week-card]", "data-week-card")) === "1/3 1/6", await text(p, "[data-week-card]"));
  await calm(p, n + ", the start page");
  // none wanted any more
  (await tap(p, "[data-week-card]"), await tap(p, "[data-week-none]"));
  check(`${n}: none wanted: nothing asks for it`, (await saved(p)).week.off === 1 && !(await has(p, "[data-week-card],[data-week-hint]")), (await saved(p)).week);
  await shut(p);

  // the week after: the result, once
  const old = { ...GUEST, coins: 300, xp: 900, best: { "gl-lage": 1 }, plan: { off: 1 }, week: { days: 3, lessons: 5, since: "2026-12-28", t: 1 } },
    LW = (d, l) => ({ log: Object.fromEntries(d.map((x) => [x, 50])), lessonLog: Object.fromEntries(d.map((x, i) => [x, i ? 1 : l])) });
  for (const [name, more, ok, chests] of [
    ["reached", LW([day(4), day(6), day(9)], 3), "1", { [`w/${day(4)}/1`]: 0 }],
    // (half of a goal: a wooden chest, but not when the whole goal has no better one)
    ["days only", LW([day(4), day(6), day(9)], 0), "0", { [`w/${day(4)}/0/p`]: 0 }],
    ["days only, a small goal", { ...LW([day(4), day(6)], 0), week: { days: 2, lessons: 2, since: "2026-12-28", t: 1 } }, "0", {}],
    // ("about" eight lessons: seven are enough once the week is over, six are not)
    ["one lesson short", { ...LW([day(4), day(6), day(8), day(9)], 4), week: { days: 4, lessons: 8, since: "2026-12-28", t: 1 } }, "1", { [`w/${day(4)}/2`]: 0 }],
    ["two lessons short", { ...LW([day(4), day(6), day(8), day(9)], 3), week: { days: 4, lessons: 8, since: "2026-12-28", t: 1 } }, "0", { [`w/${day(4)}/0/p`]: 0 }],
    ["days only, a larger goal", { ...LW([day(4), day(6), day(8), day(9)], 0), week: { days: 4, lessons: 8, since: "2026-12-28", t: 1 } }, "0", { [`w/${day(4)}/0/p`]: 0 }],
    ["lessons only, a larger goal", { ...LW([day(4), day(6)], 8), week: { days: 4, lessons: 8, since: "2026-12-28", t: 1 } }, "0", { [`w/${day(4)}/0/p`]: 0 }],
    ["a pause", LW([day(1)], 1), "0", {}],
    // (the goal was set on the Saturday after five days of learning, on the Wednesday after two)
    ["set on its Saturday", { ...LW([day(4), day(5), day(6), day(7), day(8)], 2), week: { days: 4, lessons: 8, since: day(9), t: 1 } }, "0", {}],
    ["set on its Wednesday", { ...LW([day(4), day(5), day(6), day(7)], 2), week: { days: 5, lessons: 20, since: day(6), t: 1 } }, "0", {}],
  ]) {
    const q = await open(b, { ui: LANGS[0], now: WED, state: { ...old, ...more } });
    await home(q);
    check(`${n}, last week ${name}: its result`, (await q.getAttribute("[data-week-result]", "data-week-result")) === ok, await text(q, "[data-week-result]"));
    const c = Object.fromEntries(Object.entries(await q.evaluate(() => chestFill(JSON.parse(localStorage.getItem("ana:anatomia-v1"))).chests || {})).filter(([k]) => k[0] === "w"));
    check(`${n}, last week ${name}: its chest`, JSON.stringify(c) === JSON.stringify(chests), c);
    // what the card says is the whole week, also when the goal began in the middle of it
    const all = Object.keys((more.log ? more : old).log).filter((d) => d >= day(4) && d <= day(10)).length,
      say = (await text(q, "[data-week-result]")).replace(/\xA0/g, " ");
    ok === "0" && LANGS[0] === "de" && check(`${n}, last week ${name}: as many days as were learnt`, all ? say.includes(`Letzte Woche: ${all} Tag`) && !say.includes("Pause") && say.includes("Dein Ziel galt erst ab") === /^set/.test(name) : say.includes("Pause"), say);
    check(`${n}, last week ${name}: "almost all" is said only then`, (await has(q, "[data-week-about]")) === (name === "one lesson short"));
    await calm(q, `${n}, last week ${name}`);
    if (ok === "1") (await tap(q, "[data-week-keep]"), check(`${n}: seen, the new week runs`, (await saved(q)).weekSeen === day(11) && (await has(q, "[data-week-card]")) && !(await has(q, "[data-week-result]"))));
    else (await tap(q, "[data-week-change]"), check(`${n}: "Ändern" leads to its page`, await has(q, "[data-week-page='1']")));
    await shut(q);
  }
};

// more days missing than the week still has: nothing impossible is asked for, only what may still come
const far = async (b) => {
  const n = "the days do not suffice";
  // [what, today, learnt on, lessons, goal, what the page says, the chest beside it, whether the card counts down]
  for (const [name, now, L, l, g, want, k, last] of [
    ["Sunday, one of four", 17, [11], 2, [4, 8], "far", 0, 0],
    ["Sunday, three of four", 17, [11, 12, 13], 2, [4, 8], "left", 2, 1],
    ["Sunday, three of four, one of them today", 17, [11, 12, 17], 2, [4, 8], "far", 0, 0],
    ["Sunday, all of the lessons", 17, [11], 8, [4, 8], "far", 0, 0],
    // (about as many are enough, as at the end of the week)
    ["Sunday, seven of eight lessons", 17, [11], 7, [4, 8], "far", 0, 0],
    ["Saturday, two of four", 16, [11, 12], 2, [4, 8], "left", 2, 0],
    ["Saturday, one of four", 16, [11], 2, [4, 8], "far", 0, 0],
    ["Sunday, a small goal", 17, [], 0, [2, 2], "far", 0, 0],
    ["Wednesday, none of seven", 13, [], 0, [7, 7], "far", 0, 0],
  ]) {
    const p = await open(b, { ui: LANGS[0], now: `2027-01-${now}T12:00:00`, w: 320, h: 568, state: { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, log: Object.fromEntries(L.map((d) => [day(d), 50])), lastDay: L.length ? day(L[L.length - 1]) : null, lessonLog: l ? { [day(11)]: l } : {}, weekSeen: day(11), week: { days: g[0], lessons: g[1], since: "2026-12-01", t: 1 } } });
    await home(p);
    const c = (await text(p, "[data-week-card]")).replace(/\xA0/g, " ");
    LANGS[0] === "de" && check(`${n}: ${name}: the card`, c.includes("Letzter Tag") === !!last && c.includes("noch ") === !!last, c);
    await calm(p, `${n}: ${name}, the card`);
    await p.go({ name: "week" }, 400);
    const s = (await text(p, "[data-week-say]")).replace(/\xA0/g, " "),
      pic = await p.evaluate(() => ((document.querySelector("[data-week-now] [data-chest-pic]") || { dataset: {} }).dataset.chestPic));
    check(`${n}: ${name}: the page`, (await p.getAttribute("[data-week-say]", "data-week-say")) === want && (pic == null || +pic === k), [s, pic]);
    const more = Math.ceil(g[1] * 0.85 - 1e-9) - l;
    LANGS[0] === "de" && check(`${n}: ${name}: what may still come`, s.includes("Holztruhe") === (want === "far" && g[1] > 2) && s.includes(`noch ${more} Lektion`) === (want === "far" && g[1] > 2 && more > 0), s);
    await calm(p, `${n}: ${name}`);
    // with just as many lessons as it said, that chest is there on Monday; with one less it is not
    if (want === "far" && g[1] > 2) {
      const A = await saved(p);
      for (const [k, d] of [[Math.max(0, more), 1], [more - 1, 0]]) {
        if (k < 0) continue;
        const q = await open(b, { ui: LANGS[0], now: "2027-01-18T09:00:00", state: { ...A, lessonLog: { [day(11)]: l + k } } });
        check(`${n}: ${name}, ${k} lessons more: the chest on Monday`, (await q.evaluate(() => Object.keys(fixProgress(JSON.parse(localStorage.getItem("ana:anatomia-v1"))).chests || {}).filter((c) => c[0] === "w").join())) === (d ? `w/${day(11)}/0/p` : ""), (await saved(q)).chests);
        await shut(q);
      }
    }
    await shut(p);
  }
  // the question at the start of a week: the first days of it were missed, and the goal wants every one of them. Then it says so
  for (const [name, L, d, want] of [["seven days, one missed", [12], 7, 1], ["seven days, none missed", [11, 12], 7, 0], ["six days, two missed", [], 6, 1], ["six days, one missed", [11], 6, 0]]) {
    const p = await open(b, { ui: LANGS[0], now: WED, w: 320, h: 568, state: { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, log: Object.fromEntries([4, 5, 6, 7, 8, 9, 10, ...L].map((x) => [day(x), 50])), lastDay: day(L.length ? L[L.length - 1] : 10), freezes: 9, lessonLog: { [day(4)]: 20 }, week: { days: d, lessons: 14, since: "2026-12-01", t: 1 } } });
    await home(p);
    const c = await text(p, "[data-week-result]"),
      say = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")); return weekFarText(s, weekNow(s)); });
    check(`${n}: the card of a new week, ${name}`, c.includes(say) === !!want && (want || c.includes(`${d}\xA0`)), [c, say]);
    await calm(p, `${n}: the card of a new week, ${name}`);
    await shut(p);
  }
};

// the page of the goal: so many days, then so many lessons
const pick = async (p, d, l, save = !0) => {
  await tap(p, `[data-week-day='${d}']`, 120);
  for (let i = 0; i < 70; i++) {
    const v = +(await p.getAttribute("[data-week-lessons]", "data-week-lessons"));
    if (v === l) break;
    await tap(p, `[data-week-step='${v < l ? 1 : -1}']`, 40);
  }
  save && (await tap(p, "[data-week-save]"));
};

// a goal is changed, or set at the edge of a week
const change = async (b) => {
  const n = "the goal is changed",
    LAST = { log: { [day(4)]: 50, [day(6)]: 50, [day(9)]: 50, [day(12)]: 50 }, lessonLog: { [day(4)]: 5, [day(12)]: 1 } },
    base = { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, stepsOff: 1, lastDay: day(12), ...LAST },
    chests = (p) => p.evaluate(() => Object.keys(fixProgress(JSON.parse(localStorage.getItem("ana:anatomia-v1"))).chests || {}).filter((k) => k[0] === "w").join(" "));
  // in the middle of a week, to a smaller one: kept, the week before stays with the goal it had
  const p = await open(b, { ui: LANGS[0], now: WED, state: { ...base, weekSeen: day(11), week: { days: 7, lessons: 20, since: "2026-12-28", t: 1 } } });
  (await home(p), await tap(p, "[data-week-card]"));
  await pick(p, 3, 5);
  let s = await saved(p);
  check(`${n}: kept`, s.week.days === 3 && s.week.lessons === 5 && s.week.since === "2026-12-28", s.week);
  check(`${n}: the goal of the weeks before is remembered`, s.week.was && s.week.was.mon === day(11) && s.week.was.days === 7 && s.week.was.lessons === 20, s.week);
  check(`${n}: and no chest for last week, which was not enough for the goal of then`, (await chests(p)) === "", await chests(p));
  // once more in the same week: still the goal from before it
  (await home(p), await tap(p, "[data-week-card]"), await pick(p, 2, 4));
  s = await saved(p);
  check(`${n}: a second time: still the one from before this week`, s.week.days === 2 && s.week.lessons === 4 && s.week.was.days === 7 && (await chests(p)) === "", s.week);
  (check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2)), await shut(p));
  // set for the first time on a Monday: nothing is said about last week, and nothing is paid for it
  const q = await open(b, { ui: LANGS[0], now: "2027-01-11T12:00:00", state: { ...base, log: { [day(4)]: 50, [day(6)]: 50, [day(9)]: 50 }, lessonLog: { [day(4)]: 9 }, lastDay: day(9) } });
  (await home(q), await tap(q, "[data-week-hint] button"), await pick(q, 3, 5), await home(q));
  check(`a goal set on a Monday: no result of last week, no chest for it`, !(await has(q, "[data-week-result]")) && (await chests(q)) === "" && (await q.getAttribute("[data-week-card]", "data-week-card")) === "0/3 0/5", [await chests(q), await text(q, "[data-week-card]")]);
  await shut(q);
  // on a Sunday, with what was learnt today: that would be all it takes, so it begins on Monday
  const o = await open(b, { ui: LANGS[0], now: "2027-01-17T12:00:00", state: { ...base, lastDay: day(17), log: { ...LAST.log, [day(17)]: 50 }, lessonLog: { [day(17)]: 2 } } });
  (await home(o), await tap(o, "[data-week-hint] button"));
  check(`a goal set on a Sunday: it says that it begins on Monday`, (await has(o, "[data-week-late]")) && !(await has(o, "[data-week-mid]")), await text(o, "[data-week-chest]"));
  await pick(o, 4, 8);
  check(`a goal set on a Sunday: kept for Monday`, (await saved(o)).week.since === day(18) && (await chests(o)) === "", (await saved(o)).week);
  (await home(o), check(`a goal set on a Sunday: the start page says so`, (await o.getAttribute("[data-week-card]", "data-week-card")) === "monday", await text(o, "[data-week-card]")));
  await calm(o, "a goal set on a Sunday");
  await shut(o);
  // set on a Saturday for Monday. On the Sunday, with nothing learnt yet, the page says the same, and "it stays like that" leaves it so;
  // another goal can begin on that day
  const SAT = { ...base, lastDay: day(16), log: { ...LAST.log, [day(16)]: 50 }, lessonLog: { [day(16)]: 4 }, week: { days: 4, lessons: 8, since: day(18), t: 1 }, weekSeen: day(11) },
    u = await open(b, { ui: LANGS[0], now: "2027-01-17T12:00:00", state: SAT });
  await u.go({ name: "week" }, 400);
  check(`a goal for Monday, on the Sunday before: the page still says so`, (await has(u, "[data-week-late]")) && !(await has(u, "[data-week-mid]")), await text(u, "[data-week-chest]"));
  await tap(u, "[data-week-save]");
  check(`a goal for Monday, on the Sunday before: kept as it is`, (await saved(u)).week.since === day(18) && (await chests(u)) === "", (await saved(u)).week);
  await u.go({ name: "week" }, 400);
  await pick(u, 5, 10, !1);
  check(`a goal for Monday, on the Sunday before: another one can begin today`, (await has(u, "[data-week-mid='1/1']")) && !(await has(u, "[data-week-late]")), await text(u, "[data-week-chest]"));
  await tap(u, "[data-week-save]");
  check(`a goal for Monday, on the Sunday before: and it does`, (await saved(u)).week.since === day(17) && (await saved(u)).week.days === 5, (await saved(u)).week);
  await calm(u, "a goal for Monday, on the Sunday before");
  await shut(u);
  // this week's chest waits, the goal was put away and another one is set: a second chest is not promised for this week
  const v = await open(b, { ui: LANGS[0], now: "2027-01-15T12:00:00", state: { ...base, weekSeen: day(11), chests: { [`w/${day(11)}/2`]: 0 }, week: { off: 1, t: 1 } } });
  await v.go({ name: "week" }, 400);
  check(`this week's chest waits, and a new goal is set: it begins on Monday`, (await has(v, "[data-week-late]")) && !(await has(v, "[data-week-mid]")), await text(v, "[data-week-chest]"));
  await pick(v, 2, 2);
  check(`this week's chest waits, and a new goal is set: kept for Monday`, (await saved(v)).week.since === day(18) && (await chests(v)) === `w/${day(11)}/2`, [(await saved(v)).week, await chests(v)]);
  await calm(v, "this week's chest waits, and a new goal is set");
  await shut(v);
  // this week's chest is opened already: a goal raised now counts from Monday on
  const g = await open(b, { ui: LANGS[0], now: WED, state: { ...base, weekSeen: day(11), chests: { [`w/${day(11)}/0`]: "c20" }, week: { days: 1, lessons: 1, since: "2026-12-28", t: 1 } } });
  (await home(g), await tap(g, "[data-week-card]"), await pick(g, 5, 12), await g.go({ name: "week" }, 400));
  check(`${n}: after its chest: the page says from when it counts`, (await g.getAttribute("[data-week-say]", "data-week-say")) === "gone" && !(await chests(g)).includes(`w/${day(11)}/2`), [await text(g, "[data-week-say]"), await chests(g)]);
  await shut(g);
  // the days before the goal are pale: they do not count
  const m = await open(b, { ui: LANGS[0], now: WED, state: { ...base, log: { [day(11)]: 50, [day(12)]: 50, [day(13)]: 50 }, lastDay: day(13), week: { days: 4, lessons: 8, since: day(13), t: 1 } } });
  await m.go({ name: "week" }, 400);
  check(`the days before the goal are pale`, (await m.$$("[data-pale]")).length === 2, (await m.$$("[data-pale]")).length);
  await shut(m);
};

// a goal reached and raised, put away, or corrected: the week stays what it was, and the goal can always be found again
const raise = async (b) => {
  const ui = LANGS[0],
    M = day(11),
    base = { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, salt: "s0", weekSeen: M, lastDay: day(14), log: { [M]: 50, [day(12)]: 50, [day(13)]: 50, [day(14)]: 50 }, lessonLog: { [M]: 8 }, week: { days: 4, lessons: 8, since: "2026-12-28", t: 1 } },
    page = (now, state) => open(b, { ui, now: `2027-01-${now}:00`, state }),
    tip = (p) => p.getAttribute("[data-week-tip]", "data-week-tip");
  for (const [name, c, card] of [["after its chest", "c90", "later"], ["while its chest waits", 0, "4/6 8/14"]]) {
    const n = `a goal raised ${name}`,
      p = await page("14T18:00", { ...base, chests: { [`w/${M}/2`]: c } });
    (await p.go({ name: "week" }, 400), await pick(p, 6, 14), await home(p));
    check(`${n}: the card`, (await has(p, "[data-week-later]")) === !!c && (c || (await p.getAttribute("[data-week-card]", "data-week-card")) === card), await text(p, "[data-week-card]"));
    ui === "de" && c && check(`${n}: still reached`, (await text(p, "[data-week-card]")).replace(/\xA0/g, " ") === "Wochenziel geschafft!Ab nächster Woche: 6 Tage und 14 Lektionen›", await text(p, "[data-week-card]"));
    await calm(p, n);
    const q = await page("18T09:00", { ...(await saved(p)), weekSeen: M });
    await home(q);
    check(`${n}: on Monday the week was reached`, (await q.getAttribute("[data-week-result]", "data-week-result")) === "1" && !(await has(q, "[data-week-about]")), await text(q, "[data-week-result]"));
    await calm(q, n + ", Monday");
    (await shut(p), await shut(q));
  }
  // put away after its chest and set again: one chest a week, so it begins with the next
  const o = await page("15T18:00", { ...base, chests: { [`w/${M}/2`]: "c90" }, week: { off: 1, t: 1 } });
  await o.go({ name: "week" }, 400);
  check(`set again after this week's chest: nothing is promised for this week`, (await has(o, "[data-week-late]")) && !(await has(o, "[data-week-mid]")), await text(o, "[data-week-chest]"));
  await tap(o, "[data-week-save]");
  check(`set again after this week's chest: it begins on Monday`, (await saved(o)).week.since === day(18), (await saved(o)).week);
  await shut(o);
  // so small that today is enough for it, then corrected: this week counts
  const s = await page("11T18:00", { ...base, log: { [M]: 50 }, lastDay: M, lessonLog: { [M]: 2 }, week: void 0, weekSeen: void 0 });
  (await s.go({ name: "week" }, 400), await pick(s, 1, 2, !1));
  check(`a goal that today already reaches: it says so`, (await has(s, "[data-week-late]")) && (ui !== "de" || (await text(s, "[data-week-late]")) === "Für diese Woche hast du schon genug gelernt. Dein Ziel zählt ab nächster Woche."), await text(s, "[data-week-late]"));
  await tap(s, "[data-week-save]");
  const s1 = (await saved(s)).week.since;
  (await s.go({ name: "week" }, 400), await pick(s, 4, 8), await home(s));
  check(`a goal that today already reaches, then a larger one: this week counts`, s1 === day(18) && (await saved(s)).week.since === M && (await s.getAttribute("[data-week-card]", "data-week-card")) === "1/4 2/8", [s1, (await saved(s)).week]);
  await shut(s);
  // what is suggested goes by what was learnt, not by the goal just set; of a first week only its rest was reached
  const t = await page("18T09:00", { ...base, weekSeen: day(18) });
  await t.go({ name: "week" }, 400);
  const t0 = await tip(t);
  (await pick(t, 7, 40), await t.go({ name: "week" }, 400));
  check(`the suggestion does not follow the goal that was just set`, t0 === (await tip(t)) && t0 === "5/10 own", [t0, await tip(t)]);
  await shut(t);
  const f = await page("18T09:00", { ...base, log: { "2026-11-02": 50, [day(14)]: 50, [day(15)]: 50 }, lastDay: day(15), lessonLog: { [day(14)]: 5 }, weekSeen: day(18), week: { days: 4, lessons: 8, since: day(14), t: 1 } });
  await f.go({ name: "week" }, 400);
  check(`the suggestion after a first week of which only the rest counted`, (await tip(f)) === "3/6 own", await tip(f));
  await shut(f);
  // last week's result: until Wednesday, and only until this week's goal is reached
  for (const [now, L, l, goal, want] of [["13T12:00", [], 0, [4, 8], !0], ["14T12:00", [], 0, [4, 8], !1], ["11T12:00", [11], 1, [1, 1], !1]]) {
    const r = await page(now, { ...base, weekSeen: "", log: { [day(5)]: 50, ...Object.fromEntries(L.map((d) => [day(d), 50])) }, lastDay: L.length ? day(L[0]) : day(5), lessonLog: l ? { [day(L[0])]: l } : {}, week: { days: goal[0], lessons: goal[1], since: "2026-12-28", t: 1 } });
    await home(r);
    check(`the result of last week, ${now}, goal ${goal}`, (await has(r, "[data-week-result]")) === want && (await has(r, "[data-week-card]")) === !want, await text(r, "[data-week-result],[data-week-card]"));
    await shut(r);
  }
  // put away once: the settings lead to it, and back
  const z = await page("14T12:00", { ...base, week: { off: 1, t: 1 } });
  (await home(z), check(`put away: nothing on the start page`, !(await has(z, "[data-week-hint],[data-week-card]"))));
  (await z.go({ name: "settings" }, 400), await tap(z, "[data-week-set='0']"));
  check(`put away: the settings lead to it`, await has(z, "[data-week-page]"));
  await tap(z, "[data-week-save]");
  check(`set there: back in the settings`, (await has(z, "[data-week-set='1']")) && (await saved(z)).week.days > 0, (await saved(z)).week);
  await calm(z, "the settings with a goal");
  await shut(z);
};

// a round that was not enough is no lesson for the goal; the chest comes with the one that reaches it
const rounds = async (b) => {
  const n = "lessons for the goal",
    p = await open(b, { ui: LANGS[0], now: WED, state: { ...GUEST, coins: 300, xp: 900, best: {}, plan: { off: 1 }, stepsOff: 1, figOk: 1, autoSay: false, lastDay: day(12), log: { [day(12)]: 50 }, salt: "s0", chests: {}, weekSeen: day(11), week: { days: 1, lessons: 2, since: "2026-12-28", t: 1 } } }),
    have = async () => {
      const s = await saved(p);
      return `${(s.lessonLog || {})[day(13)] || 0} ${Object.keys(s.chests || {}).filter((k) => k[0] === "w").join()}`.trim();
    };
  await round(p, "gl-lage", !1);
  check(`${n}: a failed round does not count`, (await have()) === "0", await have());
  await round(p, "gl-lage", !0);
  check(`${n}: a finished one does`, (await have()) === "1", await have());
  await round(p, "gl-ebenen", !0);
  check(`${n}: the second reaches the goal and brings its chest`, (await have()) === `2 w/${day(11)}/0`, await have());
  (check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2)), await shut(p));
};

// a topic that is finished is always said on the result page, also on a small phone with a challenge done in the same round; how many
// lessons are missing only where there is room for it
const near = async (b) => {
  const B3 = ["gl-lage", "gl-ebenen", "gl-bewegung"],
    T = [
      ["the last lesson of a topic", 360, 640, 2, 1, "3/3", /ist fertig|is done|terminad|complétée|termin|completat|ferdig|ukończon|klar/i],
      ["the last lesson of a topic, a larger phone", 390, 844, 2, 1, "3/3", /./],
      ["the one before", 360, 640, 1, 0, "2/3", /1/],
      ["the one before, and a challenge", 360, 640, 1, 1, null],
      ["the one before, and a challenge, a larger phone", 390, 844, 1, 1, "2/3", /1/],
    ];
  await pool(T, 3, async ([n, w, h, k, done, want, say]) => {
    const p = await open(b, {
      ui: LANGS[0], w, h, now: WED,
      state: {
        ...GUEST, coins: 300, xp: 900, best: Object.fromEntries(B3.slice(0, k).map((l) => [l, 1])), plan: { off: 1 }, week: { off: 1 }, stepsOff: 1, figOk: 1, autoSay: !1, lastDay: day(13), streak: 1, streakGift: 1, log: { [day(13)]: 50 }, salt: "s0", chests: {},
        // (done: the first lesson of the day, so a challenge is done with it; else all three are done already)
        daily: ((ids) => ({ day: day(13), ids, n: {}, done: done ? [] : ids, seen: done ? [] : ids, got: done ? [] : ids, left: 0 }))(["e-lesson", "m-run", "h-xp"]),
      },
    });
    await round(p, B3[k], !0);
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const e = document.querySelector("[data-near-result]"), b = document.querySelector("[data-stars]"); return [!!b, e && e.dataset.nearResult, e && e.textContent.replace(/\xa0/g, " "), !!document.querySelector("[data-daily-banner]")]; });
    check(`${n}: ${want || "nothing"} on the result page`, r[0] && r[1] === want && (!want || say.test(r[2])), r);
    (check(`${n}: no errors`, !p.err.length, p.err.slice(0, 2)), await shut(p));
  });
};

// the rules behind it, counted without a page
const rules = async (b) => {
  const n = "the week's rules",
    q = await open(b, { ui: LANGS[0], now: WED, state: GUEST }),
    R = await q.evaluate(() => {
      const MON = "2027-01-11",
        D = (d) => `2027-01-${String(d).padStart(2, "0")}`,
        // learnt on these days, and so many lessons on the first of them
        s = (L, l, week, more) => ({ log: Object.fromEntries(L.map((d) => [d, 50])), lessonLog: l ? { [L[0]]: l } : {}, week, ...more }),
        G = (days, lessons, more) => ({ days, lessons, since: "2026-12-01", t: 1, ...more }),
        W = (v) => Object.keys(chestFill(v).chests || {}).filter((k) => k[0] === "w").join(" "),
        o = {};
      o.kinds = [[1, 1], [2, 5], [3, 3], [3, 4], [3, 5], [3, 9], [4, 7], [4, 8], [5, 6], [5, 17], [6, 15], [6, 16], [7, 13], [7, 14], [7, 60]].map(([days, lessons]) => weekKind({ days, lessons })).join("");
      // "about" so many lessons holds only once the week is over
      o.about = [8, 7, 6].map((l) => W(s([D(4), D(5), D(6), D(7)], l, G(4, 8))));
      o.running = [7, 8].map((l) => W(s([D(11), D(12), D(13)], l, G(3, 8))));
      // the goal of then
      const was = G(3, 5, { was: { mon: MON, days: 7, lessons: 20 } });
      o.was = [W(s([D(4), D(5), D(6)], 5, was)), W(s([D(4), D(5), D(6)], 5, G(3, 5))), weekNeed({ week: was }, D(4)).days, weekNeed({ week: was }, MON).days];
      // not opened for weeks: the chests of up to four weeks, as long as the goal is still the one of then
      const X = ["2026-12-21", "2026-12-22", "2026-12-23"];
      o.back = [W(s(X, 5, G(3, 5))), W(s(X, 5, G(3, 5, { t: +calDate("2026-12-29") }))), W(s(["2026-12-07", "2026-12-08", "2026-12-09"], 5, G(3, 5))), W(s(X, 5, G(3, 5, { since: "2027-01-04" })))];
      // in the week in which it was set only the rest counts
      o.pale = weekNow(s([D(11), D(12), D(13)], 9, { days: 4, lessons: 8, since: D(13), t: 1 })).got;
      o.none = [weekNeed({ week: { days: 4, lessons: 8, since: D(18) } }, MON), weekNeed({ week: { off: 1 } }, MON), weekNeed({}, MON)];
      // every goal set on every day: none of the first week asks for more than the week has days left
      o.first = [];
      for (let d = 1; d < 8; d++)
        for (let l = 1; l < 61; l++)
          for (let a = 0; a < 7; a++) {
            const w = weekNeed({ week: { days: d, lessons: l, since: calShift(MON, a) } }, MON);
            (w.days > 7 - a || w.days > d || w.lessons > l || w.days < 1 || w.lessons < 1 || ![0, 1, 2, 3].includes(weekKind(w))) && o.first.push([d, l, a, w]);
          }
      // one chest a week, also when the goal is raised after it was reached
      const s1 = chestFill({ week: { days: 1, lessons: 1, since: "2027-01-04" }, weekSeen: MON, log: { [D(11)]: 9, [D(12)]: 9, [D(13)]: 9 }, lessonLog: { [D(11)]: 9 } });
      o.one = [W(s1), W({ ...s1, week: { days: 3, lessons: 9, since: "2027-01-04" } }), W({ ...s1, chests: { ...s1.chests, [`w/${MON}/0`]: "c10" }, week: { days: 3, lessons: 9, since: "2027-01-04" } })];
      // ---- what is suggested. n days with l lessons each in the weeks w (1: last week)
      const mk = (n, l, w = [1, 2, 3], more) => {
          const v = { best: {}, log: {}, lessonLog: {}, ...more };
          w.forEach((w) => {
            for (let d = 0; d < n; d++) ((v.log[calShift(MON, -7 * w + d)] = 40), l && (v.lessonLog[calShift(MON, -7 * w + d)] = l));
          });
          return v;
        },
        tip = (v) => ((t) => `${t.days}/${t.lessons} ${t.why}${t.one ? " one" : ""}${t.fits ? " fits" : ""}`)(weekTip(v)),
        two = (a, b) => ({ log: { ...a.log, ...b.log }, lessonLog: { ...a.lessonLog, ...b.lessonLog } });
      o.tips = {
        new: tip({}),
        "three days this week": tip(s([D(11), D(12), D(13)], 3)),
        "back after months": tip(mk(3, 2, [9, 10])),
        "only last week": tip(mk(3, 2, [1])),
        "last week was better": tip(two(mk(2, 1, [2, 3]), mk(5, 3, [1]))),
        "every week the same": tip(mk(4, 2)),
        // (more is never fewer days)
        "seven days, seven, six": tip(two(two(mk(7, 3, [1]), mk(7, 3, [2])), mk(6, 3, [3]))),
      };
      // what it says of the weeks before: "a little more" is more than before (less than a day on average: the page says it was quiet)
      o.said = [
        ["one day in three weeks", weekTip(two(mk(1, 1, [2]), mk(1, 1, [5]))), 0],
        ["six days, the lessons not counted yet", weekTip(mk(6, 0)), 6, !1],
        ["seven days, the lessons not counted yet", weekTip(mk(7, 0)), 7, !1],
        ["six days, three lessons on each", weekTip(mk(6, 3)), 6, !0],
        ["four days", weekTip(mk(4, 0)), 4, !0],
      ].filter(([, t, d, m]) => t.why !== "own" || t.had[0] !== d || (m != null && t.more !== m));
      // every state of a week on a Wednesday: the days do not suffice exactly when learning on all that are left is not enough
      o.far = [];
      for (let m = 0; m < 8; m++)
        for (let d = 1; d < 8; d++) {
          const L = [11, 12, 13].filter((_, i) => m & (1 << i)).map(D),
            v = s(L, 0, G(d, 9)),
            z = s([...new Set([...L, 13, 14, 15, 16, 17].map((x) => (typeof x == "number" ? D(x) : x)))], 0, G(d, 9));
          weekFar(v, weekNow(v)) === weekDays(weekNow(z)) && o.far.push([m, d]);
        }
      // a little more than before, never less, within reason
      o.more = [[1, 1], [2, 1], [3, 2], [5, 3], [6, 9], [7, 2], [7, 20], [4, 0]].map(([n, l]) => [n, l, weekTip(mk(n, l))]).filter(([n, l, t]) => t.days < Math.max(2, n) || t.days > Math.max(6, n) || t.lessons < Math.max(t.days, Math.min(60, n * l)) || t.lessons > 60 || t.why !== "own");
      // a goal just reached is the least
      const r = weekTip({ ...mk(5, 2, [1]), week: G(5, 10) });
      o.least = [r.days >= 5, r.lessons >= 10];
      // an exam, near and far: what is left of it in the time there is
      o.exam = [];
      o.whys = {};
      for (let i = 1; i < 320; i += 3) {
        const t = weekTip({ ...mk(4, 2), plan: { ex: calShift(D(13), i) } });
        o.whys[t.why + (t.fits ? " fits" : "")] = (o.whys[t.why + (t.fits ? " fits" : "")] || 0) + 1;
        (t.days < 1 || t.days > 7 || t.lessons < t.days || (t.why === "much" && !(t.open > 0)) || !["own", "exam", "much"].includes(t.why)) && o.exam.push([i, t]);
      }
      // close to an exam, with seven days kept for repeating and 22 lessons left: [lessons a day, days to learn and to repeat, the suggestion]
      const one = { best: Object.fromEntries(ALL_LESSONS.slice(22).map((l) => [l.id, 1])), level: "alle" };
      o.close = [12, 10, 9, 8, 7, 3].map((i) => {
        const v = { ...one, plan: { ex: calShift(D(13), i), r: 7 } },
          E = examPlan(v);
        return [E.T, E.learn + E.rest === i, weekTip({ ...mk(4, 2), ...v }).why].join(" ");
      });
      // who does just what the plan says for each day: the days kept for repeating are never fewer than it has said, and all is learnt
      // before them
      o.plan = [];
      for (const d of [3, 5, 7, 8, 10, 14, 20, 28, 45])
        for (const all of [1, 5, 10, 22, 36, 50, 80, 120, 160, 200]) {
          let open = all,
            said = 0;
          for (let i = d; i > 0 && open > 0; i--) {
            const E = examPlan({ best: Object.fromEntries(ALL_LESSONS.slice(open).map((l) => [l.id, 1])), level: "alle", plan: { ex: calShift(D(13), i), r: restDays(d) } });
            if (E.open !== open || E.rest < said || E.learn + E.rest > i || (E.learn === 1 && E.T < open)) { o.plan.push([d, all, i, said, E]); break; }
            ((said = E.rest), (open -= Math.min(open, E.T)));
          }
          open > 0 && o.plan.push([d, all, "left", open]);
        }
      // an exam within the week: on all the days there are, and all the lessons that are open
      o.near = [1, 2, 3, 4, 5, 6].flatMap((i) => [1, 3, 10].filter((n) => n <= 7 * i).map((n) => [i, n, weekTip({ ...mk(4, 2), best: Object.fromEntries(ALL_LESSONS.slice(n).map((l) => [l.id, 1])), level: "alle", plan: { ex: calShift(D(13), i), r: 7 } })])).filter(([i, n, t]) => t.why !== "exam" || t.days !== i || t.lessons !== Math.max(i, n) || t.open !== n);
      // finished lessons are kept for 400 days
      const many = Object.fromEntries(Array.from({ length: 420 }, (_, i) => [calShift(D(12), -i), 1])),
        k1 = lessonBump(many),
        k2 = lessonBump(lessonBump({ [D(12)]: 3 }));
      o.kept = [Object.keys(k1).length, k1[D(13)], k1[calShift(D(12), -398)], k1[calShift(D(12), -399)], JSON.stringify(k2), lessonBump(null)[D(13)]];
      return o;
    });
  check(`${n}: finished lessons are counted for their day and kept for 400 days`, JSON.stringify(R.kept) === JSON.stringify([400, 1, 1, null, JSON.stringify({ [day(12)]: 3, [day(13)]: 2 }), 1]), R.kept);
  const M = `w/${day(11)}`,
    L = `w/${day(4)}`;
  check(`${n}: the chest for a goal`, R.kinds === "000111122223233", R.kinds);
  check(`${n}: "about" so many lessons, once the week is over`, JSON.stringify(R.about) === JSON.stringify([L + "/2", L + "/2", L + "/0/p"]), R.about);
  check(`${n}: in the running week all of them`, JSON.stringify(R.running) === JSON.stringify(["", M + "/1"]), R.running);
  check(`${n}: a week is measured by the goal it had`, JSON.stringify(R.was) === JSON.stringify(["", L + "/1", 7, 3]), R.was);
  check(`${n}: chests of weeks without the app`, JSON.stringify(R.back) === JSON.stringify(["w/2026-12-21/1", "", "", ""]), R.back);
  check(`${n}: what was learnt before it was set does not count`, R.pale.days === 1 && R.pale.lessons === 0, R.pale);
  check(`${n}: no goal, nothing to reach`, R.none.every((v) => v === null), R.none);
  check(`${n}: the first week asks for no more than it has days`, !R.first.length, R.first.slice(0, 4));
  check(`${n}: one chest a week, the better one while it waits`, JSON.stringify(R.one) === JSON.stringify([M + "/0", M + "/1", M + "/0"]), R.one);
  check(`${n}: when the days do not suffice any more`, !R.far.length, R.far);
  check(`${n}: the suggestions`, JSON.stringify(R.tips) === JSON.stringify({ new: "4/8 new", "three days this week": "4/8 new", "back after months": "4/8 back", "only last week": "4/7 own one", "last week was better": "5/15 own one", "every week the same": "5/10 own", "seven days, seven, six": "7/23 own" }), R.tips);
  check(`${n}: what is said of the weeks before is true`, !R.said.length, R.said);
  check(`${n}: the suggestion is a little more than before, within reason`, !R.more.length, R.more);
  check(`${n}: and not less than a goal just reached`, R.least.every(Boolean), R.least);
  check(`${n}: close to an exam the days for repeating give way`, JSON.stringify(R.close) === JSON.stringify(["5 true exam", "6 true exam", "6 true exam", "6 true exam", "6 true exam", "8 true much"]), R.close);
  check(`${n}: with an exam, near or far`, !R.exam.length && R.whys.much > 0 && R.whys.exam > 0, [R.whys, R.exam.slice(0, 3)]);
  check(`${n}: the plan for an exam keeps what it has said, day by day`, !R.plan.length, [R.plan.length, ...R.plan.slice(0, 3)]);
  check(`${n}: an exam within the week: all the days there are`, !R.near.length, R.near.slice(0, 4));
  await shut(q);
};

// what stands under the suggestion: right with small numbers, too
const why = async (b) => {
  if (LANGS[0] !== "de") return;
  const n = "why so much",
    // so many days three weeks ago, two and one, with so many lessons each; and one day long before
    H = (l, ...W) => {
      const v = { log: { "2026-11-02": 40 }, lessonLog: {} };
      W.forEach((d, w) => {
        for (let i = 0; i < d; i++) {
          const k = new Date(Date.UTC(2026, 11, 21 + 7 * w + i)).toISOString().slice(0, 10);
          ((v.log[k] = 40), l && (v.lessonLog[k] = l));
        }
      });
      return v;
    };
  let ids = null;
  for (const [name, more, want] of [
    ["one day in three weeks", H(0, 0, 1, 0), "In den letzten Wochen war es ruhig. Fang klein an, das reicht schon."],
    ["one day in three weeks with two lessons", H(2, 0, 1, 0), "In den letzten Wochen war es ruhig. Fang klein an, das reicht schon."],
    ["one day last week", H(0, 0, 0, 1), "Letzte Woche war es 1 Tag. Ein kleines Stück mehr bringt dich weiter."],
    ["one day last week with two lessons", H(2, 0, 0, 1), "Letzte Woche waren es 1 Tag und 2 Lektionen. Ein kleines Stück mehr bringt dich weiter."],
    ["one day every week", H(0, 1, 1, 1), "In den letzten Wochen war es im Schnitt 1 Tag. Ein kleines Stück mehr bringt dich weiter."],
    ["three days every week", H(2, 3, 3, 3), "In den letzten Wochen waren es im Schnitt 3 Tage und 6 Lektionen. Ein kleines Stück mehr bringt dich weiter."],
    ["a pause of weeks", H(0, 0, 0, 0), "Schön, dass du wieder da bist! Fang entspannt an: lieber öfter kurz als einmal lang. Das sind rund 10 Minuten am Lerntag."],
    ["new", {}, "Ein guter Anfang: lieber öfter kurz als einmal lang. Das sind rund 10 Minuten am Lerntag."],
    ["one lesson before an exam in four days", "2027-01-17", "Bis zu deiner Prüfung ist noch 1 Lektion offen. Die schaffst du ohne Stress."],
    ["one lesson before an exam in two weeks", "2027-01-27", "So bist du auch rechtzeitig vor deiner Prüfung fertig."],
  ]) {
    const S = typeof more == "string" ? { best: Object.fromEntries(ids.slice(1).map((k) => [k, 1])), plan: { ex: more } } : more,
      p = await open(b, { ui: LANGS[0], now: WED, state: { ...GUEST, coins: 300, xp: 900, best: THREE, plan: { off: 1 }, level: "alle", ...S } });
    ids = ids || (await p.evaluate(() => ALL_LESSONS.map((l) => l.id)));
    await p.go({ name: "week" }, 400);
    const t = (await text(p, "[data-week-tip]")).replace(/\xA0/g, " ");
    check(`${n}: ${name}`, t.includes(want) && !/(^|\D)0 (Tage|Lektion)|waren es 1 Tag\.|sind noch 1 Lektion/.test(t), t);
    await calm(p, `${n}: ${name}`);
    await shut(p);
  }
};

const semester = async (b) => {
  const n = "a new semester",
    S = { ...GUEST, xp: 900, coins: 300, best: { "gl-lage": 1 }, log: { "2027-02-10": 50 } };
  // in each language when the semester begins there
  for (const ui of LANGS) {
    const p = await open(b, { ui, now: "2027-04-03T12:00:00", state: S }),
      r = await p.evaluate(() => {
        const D = [];
        for (let i = 0; i < 365; i++) {
          const d = calShift("2027-01-01", i);
          semNow(d) && D.push(d);
        }
        return { n: D.length, first: D[0], mine: SEM_START[UI_LANG].map((v) => "2027-" + v), on: semNow("2027-" + SEM_START[UI_LANG][0]), off: semNow(calShift("2027-" + SEM_START[UI_LANG][0], 21)) };
      });
    check(`${n} (${ui}): three weeks, twice a year`, r.n === 42 && r.mine.includes(r.first) && r.on === r.mine[0] && !r.off, r);
    if (ui === "de") {
      await home(p);
      check(`${n}: its card, and nothing else that asks`, (await has(p, "[data-sem-card]")) && !(await has(p, "[data-week-hint]")), await text(p, "[data-sem-card]"));
      await p.shot("semester", 1);
      await calm(p, n);
      await tap(p, "[data-sem=week]");
      check(`${n}: leads to the week's goal`, await has(p, "[data-week-page]"));
      await home(p);
      await tap(p, "[data-sem=plan]");
      check(`${n}: and to the exam`, !(await has(p, "[data-sem-card]")) && !(await has(p, "[data-week-page]")), (await text(p, "#ana-screen")).slice(0, 120));
      await home(p);
      await tap(p, "[data-sem-off]");
      check(`${n}: put away until the next one`, !(await has(p, "[data-sem-card]")) && (await saved(p)).semSeen === "2027-04-01", (await saved(p)).semSeen);
    }
    await shut(p);
  }
  // on the morning of an exam nothing asks for the next one
  const x = await open(b, { ui: "de", now: "2027-04-05T08:00:00", state: { ...S, plan: { ex: "2027-04-05" } } });
  await home(x);
  check(`${n}: on the day of an exam`, (await has(x, "[data-sem=week]")) && !(await has(x, "[data-sem=plan]")), await text(x, "[data-sem-card]"));
  await shut(x);
  // who has begun in this semester needs no new start
  const p = await open(b, { ui: "de", now: "2027-04-10T12:00:00", state: { ...S, log: { "2027-04-02": 50 } } });
  await home(p);
  check(`${n}: not for who has just begun`, !(await has(p, "[data-sem-card]")));
  await shut(p);
};

const topic = async (b) => {
  const n = "a topic's test",
    p = await open(b, { ui: LANGS[0], now: WED, state: { ...GUEST, xp: 900, coins: 300, tokens: 0, level: "alle", best: { "gl-lage": 1 }, log: { [day(13)]: 60 }, stepsOff: 1, plan: { off: 1 }, week: { off: 1 } } });
  // the words for how far a topic is, for every topic and every number of lessons
  const R = await p.evaluate(() => {
    const bad = [];
    for (const u of UNITS) {
      const L = u.lessons.map((l) => l.id);
      for (let d = 0; d < L.length; d++) {
        const s = { best: Object.fromEntries(L.slice(0, d).map((l) => [l, 1])), level: "alle" },
          g = nearGoal(s, { id: L[d] }),
          t = g && nearText(g);
        g ? (g.left !== L.length - d || g.d !== d || !t || /undefined|NaN|\{\d\}/.test(t)) && bad.push([u.id, d, g.left, t]) : 0;
      }
    }
    return bad;
  });
  check(`${n}: how far each topic is, in words`, !R.length, R.slice(0, 4));
  await home(p);
  const u = await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")),
        V = levelUnits(UNITS, "alle").find((v) => v.lessons.some((l) => l.id === "gl-lage"));
      return { id: V.id, lock: V.lessons.filter((l) => !lessonOpen(s, levelUnits(UNITS, "alle"), l.id)).map((l) => l.id), n: V.lessons.length };
    });
  check(`${n}: some of its lessons are locked at first`, u.lock.length > 0, u);
  // failed nothing changes; passed all of them are open, and the page says how many that are; passed once more there is nothing to say
  const open_ = () => p.evaluate((u) => {
      const s = JSON.parse(localStorage.getItem("ana:anatomia-v1")),
        V = levelUnits(UNITS, "alle");
      return V.find((v) => v.id === u).lessons.filter((l) => lessonOpen(s, V, l.id)).length;
    }, u.id),
    said = () => p.evaluate(() => [...document.querySelectorAll("[data-opened]")].map((e) => [+e.dataset.opened, e.textContent]));
  for (const [m, ok, want, tell] of [["failed", !1, u.n - u.lock.length, 0], ["passed", !0, u.n, u.lock.length], ["passed once more", !0, u.n, 0]]) {
    await p.evaluate((u) => { const v = UNITS.find((x) => x.id === u); window.__anaGo({ name: "test", unitId: u, questions: buildUnitTest(v, testSize(v.lessons.length)) }); }, u.id);
    await p.waitForTimeout(600);
    await choose(p, ok);
    await p.waitForTimeout(700);
    const [a, z] = [await open_(), await said()];
    check(`${n}, ${m}: ${want} of its lessons are open, the page says ${tell || "nothing"}`, a === want && (tell ? z.length === 1 && z[0][0] === tell && z[0][1].includes(String(tell)) : !z.length), [a, z, u]);
  }
  await calm(p, n);
  await shut(p);
};

(async () => {
  const b = await start(),
    T = { steps, week, far, change, raise, why, rules, round: rounds, near, semester, topic };
  await pool(Object.entries(T).filter(([k]) => !PART || k === PART), 4, ([, f]) => f(b));
  await end(b);
})();
