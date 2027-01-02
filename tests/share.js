// the picture to share: every kind of it is drawn in every language, its button stands where there is something to show, and the
// picture reaches the phone's share sheet, the iPhone app or a file. node tests/share.js [draw|pages|film|give]; LANGS, PIC: see lib.js
const fs = require("fs"),
  path = require("path"),
  { start, open, shut, pool, check, end, GUEST, LANGS, ymd } = require("./lib");
const only = process.argv[2],
  part = (n) => !only || only === n,
  log = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [ymd(i), 40])),
  S = (o) => ({ ...GUEST, coins: 840, xp: 2400, streak: 12, bestStreak: 15, lastDay: ymd(0), log: log(12), salt: "x1", ...o }),
  // a Monday: last week's
  last = (() => ymd(((new Date().getDay() + 6) % 7) + 7))(),
  duel = (me, they) => {
    const D = (n) => ({ p: n * 9, r: n, s: Array.from({ length: 10 }, (_, i) => (i < n ? 9 : 0)) });
    return { name: "result", kind: "duel", duel: { id: 1, name: "Mika", ends: new Date(Date.now() + 864e5).toISOString(), me: D(me), they: D(they) }, xpGain: 40, pct: 0.9, color: "#C92A2A", dark: "#A61E1E", wrong: [] };
  },
  profile = (p) => p.evaluate(() => document.querySelector('[data-tab="profile"]').click()),
  sheet = (p) => p.waitForSelector("[data-share-sheet] img[data-share-pic]", { timeout: 15000 }),
  // what the browser is handed: a made-up share sheet that says how it ends
  hand = (how) => `
    window.__got = [];
    Object.defineProperty(navigator, "canShare", { configurable: true, value: (x) => !!(x && x.files && x.files.length) });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (x) => {
      window.__got.push({ n: x.files.length, name: x.files[0].name, type: x.files[0].type, size: x.files[0].size, keys: Object.keys(x).join(), tap: !navigator.userActivation || navigator.userActivation.isActive });
      if (${JSON.stringify(how)} === "no") throw new DOMException("closed", "AbortError");
      if (${JSON.stringify(how)} === "bad") throw new TypeError("does not work");
    } });`,
  // the iPhone app: v is what it says it can do
  iphone = (v) => `
    window.__got = [];
    window.webkit = { messageHandlers: { share: { postMessage: (x) => { window.__got.push({ head: String(x.image || "").slice(0, 23), size: String(x.image || "").length, name: x.name, text: x.text, url: x.url }); setTimeout(() => window.__anaShared && window.__anaShared({ ok: true, type: "x" }), 50); } } } };
    ${v ? `window.__anaShare = ${v};` : ""}`;
(async () => {
  const b = await start();
  // every kind, in every language: 1080 x 1350, the words all there and never a name of somebody else
  const draw = async (ui) => {
    const p = await open(b, { ui, w: 360, h: 640, state: S({ best: { x: 1 } }) });
    try {
      const Q = [
          { k: "streak", n: 1 },
          { k: "streak", n: 12 },
          { k: "streak", n: 1365 },
          ...[2, 7, 12].map((n) => ({ k: "level", n })),
          { k: "duel", r: 7, of: 8 },
          { k: "figure" },
          { k: "figure", name: "Maximiliane-Charlotte von W" },
          { k: "week", days: 5, lessons: 14 },
          ...[1, 2, 3, 4, 5].map((n) => ({ k: "place", n, sub: "x" })),
          ...[0, 1, 2, 3].map((chest) => ({ k: "piece", id: "av-crown", chest })),
        ],
        R = await p.evaluate(
          async ([Q]) => {
            const s = cloudLocal(),
              out = [];
            for (const q of Q) {
              const seen = [],
                was = CanvasRenderingContext2D.prototype.fillText;
              CanvasRenderingContext2D.prototype.fillText = function (t, x, y) {
                const m = this.measureText(t).width,
                  k = this.getTransform().a,
                  al = this.textAlign,
                  x0 = this.getTransform().e + x * k - (al === "center" ? (m * k) / 2 : 0);
                seen.push([String(t), Math.round(x0), Math.round(x0 + m * k)]);
                return was.apply(this, arguments);
              };
              try {
                const v = await sharePic(q, s, q.k === "figure" ? "ABCDEFGH" : ""),
                  i = await createImageBitmap(v.file),
                  u = await new Promise((ok) => {
                    const f = new FileReader();
                    ((f.onload = () => ok(f.result)), f.readAsDataURL(v.file));
                  });
                out.push({ q, w: i.width, h: i.height, name: v.file.name, type: v.file.type, kb: v.file.size / 1024, alt: v.alt, seen, u, title: shareOf(q, s).title });
                URL.revokeObjectURL(v.url);
              } catch (e) {
                out.push({ q, err: String((e && e.stack) || e) });
              } finally {
                CanvasRenderingContext2D.prototype.fillText = was;
              }
            }
            return out;
          },
          [Q],
        );
      for (const r of R) {
        const n = `${ui} ${r.q.k}${r.q.n || ""}${r.q.name ? " with a name" : ""}${r.q.chest != null ? r.q.chest : ""}`;
        if (!check(`${n}: drawn`, !r.err, r.err)) continue;
        check(`${n}: 1080 x 1350`, r.w === 1080 && r.h === 1350, [r.w, r.h]);
        check(`${n}: a picture of a fair size`, r.type === "image/jpeg" && r.kb > 60 && r.kb < 900, [r.type, r.kb]);
        check(`${n}: its file's name`, /^anatomin-[a-z0-9]+(-[a-z0-9]+)*\.jpg$/.test(r.name), r.name);
        const words = r.seen.map((v) => v[0]);
        check(`${n}: the app's name, its title`, words.includes("Anatomin") && words.includes(r.title), words);
        check(`${n}: nothing runs over the edge`, r.seen.every(([, a, z]) => a >= 20 && z <= 1060), r.seen.filter(([, a, z]) => a < 20 || z > 1060));
        check(`${n}: no gap left in the words`, !/\{\d\}|undefined|NaN|null/.test(words.join(" ") + r.alt), words);
        check(`${n}: the code only when it is wanted`, words.includes("ABCD-EFGH") === (r.q.k === "figure"), words);
        process.env.PIC && fs.writeFileSync(path.join(process.env.PIC, `${ui}-${r.q.k}${r.q.n || ""}${r.q.name ? "n" : ""}${r.q.chest != null ? r.q.chest : ""}.jpg`), Buffer.from(r.u.split(",")[1], "base64"));
      }
      check(`${ui}: no error`, !p.err.length, p.err);
    } catch (e) {
      check(`${ui}: drawn`, !1, String((e && e.stack) || e));
    }
    await shut(p);
  };
  // where the button stands, and where not
  const films = "window.__anaFlame = 1; window.__scT = 9; window.__flameT = 9;",
    P = [
      ["the profile", S(), "figure", profile],
      ["the days of the streak", S(), "streak", (p) => p.go({ name: "streak" })],
      ["the days without a streak", S({ streak: 0, lastDay: ymd(9), log: {} }), null, (p) => p.go({ name: "streak" })],
      ["the flame", S({ streakNote: { days: 12, daily: 20, chests: [] } }), "streak", (p) => p.go({ name: "flame", next: { name: "home" } }, 1200), films],
      ["a new level", S({ xp: 1600 }), "level", (p) => p.go({ name: "levelup", n: 4, next: { name: "home" } }, 1500), films],
      ["a place in a ranking", S(), "place", (p) => p.go({ name: "prize", prize: { id: last, coins: 100, places: [{ board: "friends", grp: null, place: 2, n: 6, xp: 2310, coins: 100 }] }, n: 100, had: 840 }, 1500), films],
      ["the week's goal", S({ week: { days: 4, lessons: 8, since: last }, chests: { [`w/${last}/1`]: 0 } }), "week", (p) => p.go({ name: "chest", ids: [`w/${last}/1`], next: { name: "home" } }, 1500), films],
      ["a chest of a challenge with coins only", S({ chests: { [`s/${ymd(0)}/0/4`]: 0 } }), null, (p) => p.go({ name: "chest", ids: [`s/${ymd(0)}/0/4`], next: { name: "home" } }, 1500), films, "maybe"],
      ["a duel that is won", S(), "duel", (p) => p.go(duel(9, 6), 1500)],
      ["a duel that is lost", S(), null, (p) => p.go(duel(4, 6), 1500)],
      ["a duel that is drawn", S(), null, (p) => p.go(duel(6, 6), 1500)],
    ];
  const page = async ([n, state, kind, go, init, maybe]) => {
    const p = await open(b, { w: 360, h: 640, state, init });
    try {
      await go(p);
      await p.waitForTimeout(500);
      const at = await p.$$eval("[data-share]", (L) => L.map((v) => v.dataset.share));
      if (!kind) return check(`${n}: no button`, !at.length || (maybe && at.join() === "piece"), at);
      if (!check(`${n}: one button`, at.join() === kind, at)) return;
      await p.click("[data-share]");
      await sheet(p);
      check(`${n}: its picture`, (await p.getAttribute("[data-share-sheet]", "data-share-sheet")) === kind);
      const alt = await p.getAttribute("img[data-share-pic]", "alt");
      check(`${n}: nobody else is named`, !/Mika/.test(alt), alt);
      const before = await p.evaluate(() => !!document.querySelector("[data-scene], [data-flame-page]"));
      // the keys: Enter is not the film's button meanwhile, Escape closes it
      await p.keyboard.press("Enter");
      await p.waitForTimeout(150);
      check(`${n}: Enter does not go on below it`, (await p.evaluate(() => !!document.querySelector("[data-scene], [data-flame-page]"))) === before);
      await p.evaluate(() => document.querySelector("[data-share-sheet]").focus());
      await p.keyboard.press("Escape");
      await p.waitForTimeout(150);
      check(`${n}: Escape closes it`, !(await p.$("[data-share-sheet]")));
      check(`${n}: what lies below is still there`, (await p.$$("[data-share]")).length === 1);
      check(`${n}: no error`, !p.err.length, p.err);
    } catch (e) {
      check(`${n}: works`, !1, [String((e && e.stack) || e), p.err]);
    } finally {
      await shut(p);
    }
  };
  // how it is given away
  const give = [
    ["the browser's share sheet", hand("yes"), async (p) => {
      await p.click("[data-share-go]");
      await p.waitForTimeout(300);
      const g = await p.evaluate(() => window.__got);
      check("shared: one picture, alone, right in the tap", g.length === 1 && g[0].n === 1 && g[0].keys === "files" && g[0].type === "image/jpeg" && g[0].name === "anatomin-das-ist-meine-figur.jpg" && g[0].size > 6e4 && g[0].tap, g);
      check("shared: nothing is said about it", !(await p.$("[data-share-note]")));
      check("shared: it can be saved, too", !!(await p.$("[data-share-save]")));
    }],
    ["the share sheet closed again", hand("no"), async (p) => {
      await p.click("[data-share-go]");
      await p.waitForTimeout(300);
      check("closed again: no word, no file", !(await p.$("[data-share-note]")) && !p.got.length);
      await p.click("[data-share-go]");
      await p.waitForTimeout(200);
      check("closed again: it can be tapped once more", (await p.evaluate(() => window.__got.length)) === 2);
    }],
    ["a share sheet that fails", hand("bad"), async (p) => {
      await p.click("[data-share-go]");
      await p.waitForTimeout(700);
      check("fails: saved as a file instead", p.got.join() === "anatomin-das-ist-meine-figur.jpg" && (await p.getAttribute("[data-share-note]", "data-share-note")) === "1", p.got);
    }],
    ["a browser without one", `Object.defineProperty(navigator, "share", { configurable: true, value: undefined }); Object.defineProperty(navigator, "canShare", { configurable: true, value: undefined });`, async (p) => {
      check("without: only the file is offered", !(await p.$("[data-share-go]")) && !!(await p.$("[data-share-save]")));
      await p.click("[data-share-save]");
      await p.waitForTimeout(700);
      check("without: saved", p.got.join() === "anatomin-das-ist-meine-figur.jpg" && (await p.getAttribute("[data-share-note]", "data-share-note")) === "1", p.got);
    }],
    ["the iPhone app", iphone(2), async (p) => {
      check("iPhone: only its share sheet", !!(await p.$("[data-share-go]")) && !(await p.$("[data-share-save]")));
      await p.click("[data-share-go]");
      await p.waitForTimeout(400);
      const g = await p.evaluate(() => window.__got);
      check("iPhone: the picture with its name", g.length === 1 && g[0].head === "data:image/jpeg;base64," && g[0].size > 8e4 && g[0].size < 12e6 && g[0].name === "anatomin-das-ist-meine-figur.jpg" && g[0].text && g[0].url, g);
      check("iPhone: its answer has been taken", await p.evaluate(() => window.__anaShared == null));
      await p.click("[data-share-go]");
      await p.waitForTimeout(300);
      check("iPhone: once more", (await p.evaluate(() => window.__got.length)) === 2);
    }],
  ];
  const giving = async ([n, init, f]) => {
    const p = await open(b, { w: 360, h: 640, state: S(), init });
    p.got = [];
    p.on("download", (d) => p.got.push(d.suggestedFilename()));
    try {
      await profile(p);
      await p.click("[data-share]");
      await sheet(p);
      await f(p);
      check(`${n}: no error`, !p.err.length, p.err);
    } catch (e) {
      check(`${n}: works`, !1, [String((e && e.stack) || e), p.err]);
    }
    await shut(p);
  };
  // an iPhone app from before: it can't take a picture, so there is no button
  const old = async (v) => {
    const p = await open(b, { w: 360, h: 640, state: S(), init: iphone(v) });
    await profile(p);
    await p.waitForTimeout(400);
    check(`an older iPhone app (${v || "says nothing"}): no button`, !(await p.$("[data-share]")) && !p.err.length, p.err);
    await shut(p);
  };
  // while a film runs the button is not to be seen yet: a tap on its place is one for the film, then it opens the picture
  const films2 = [
      ["the flame", P.find((v) => v[2] === "streak" && v[4]), 1],
      ["a new level", P.find((v) => v[2] === "level"), 1],
      ["a place in a ranking", P.find((v) => v[2] === "place"), 1],
      // (the first tap opens the chest, the second jumps to the end)
      ["the week's goal", P.find((v) => v[2] === "week"), 2],
    ],
    film = async ([n, [, state, , go], taps]) => {
      const p = await open(b, { w: 360, h: 640, state, init: "window.__anaFlame = 1;" });
      const tap = () => p.evaluate(() => document.querySelector("[data-share]").click()),
        open_ = async () => !!(await p.$("[data-share-sheet]")),
        seen = () => p.evaluate(() => +getComputedStyle(document.querySelector("[data-share]")).opacity);
      await go(p);
      await p.waitForSelector("[data-share]", { timeout: 9000 });
      // (a tap of its first half second is not taken; a chest waits for the first one)
      await p.waitForTimeout(900);
      taps > 1 && (await p.waitForFunction(() => +getComputedStyle(document.querySelector('[data-sc="hint"]')).opacity > 0.9, null, { timeout: 9000 }));
      for (let i = 0; i < taps; i++) {
        const was = await seen();
        (await tap(), await p.waitForTimeout(i < taps - 1 ? 500 : 100));
        check(`${n}, the film runs: tap ${i + 1} on the button's place opens no picture`, was < 0.05 && !(await open_()), was);
      }
      await p.waitForFunction(() => +getComputedStyle(document.querySelector("[data-share]")).opacity > 0.95, null, { timeout: 1500 }).catch(() => {});
      const last_ = await seen();
      (await tap(), await p.waitForTimeout(250));
      check(`${n}, the film is over: the button opens it`, last_ > 0.95 && (await open_()), last_);
      check(`${n}, the film runs: no error`, !p.err.length, p.err);
      await shut(p);
    };
  // the own code: only for who is signed in, and only once it is switched on
  const code = async () => {
    const p = await open(b, { w: 360, h: 640, state: S(), init: hand("yes") });
    await p.evaluate(() => {
      CLOUD.started = Promise.resolve();
      cloudSet({ user: { id: "u1", email: "a@example.org" }, ready: !0, status: "ok", profile: { name: "Nele", friend_code: "ABCD2345", public: !0 } });
    });
    await profile(p);
    await p.click("[data-share]");
    await sheet(p);
    const alt = await p.getAttribute("img[data-share-pic]", "alt"),
      one = await p.getAttribute("img[data-share-pic]", "src");
    check("signed in: the own name as its title", /Nele/.test(alt), alt);
    const sw = '[data-share-sheet] [role="switch"]';
    check("signed in: the code is off at first", (await p.getAttribute(sw, "aria-checked")) === "false");
    await p.click(sw);
    await p.waitForFunction((u) => { const i = document.querySelector("img[data-share-pic]"); return i && i.src !== u; }, one, { timeout: 15000 });
    check("signed in: switched on, it is drawn anew", (await p.getAttribute(sw, "aria-checked")) === "true" && !p.err.length, p.err);
    // switched off and "Teilen" right after it: the picture with the code goes nowhere, and the one without it can be shared
    const two = await p.getAttribute("img[data-share-pic]", "src");
    const r = await p.evaluate(async (sw) => {
      const go = document.querySelector("[data-share-go]");
      document.querySelector(sw).click();
      await new Promise((f) => setTimeout(f, 0));
      go.click();
      await new Promise((f) => setTimeout(f, 0));
      return [window.__got.length, go.disabled, !!document.querySelector('[data-share-sheet] [aria-busy="true"]')];
    }, sw);
    check("signed in: switched off, the picture with the code is not handed over any more", r[0] === 0 && r[1] && r[2], r);
    await p.waitForFunction((u) => { const i = document.querySelector("img[data-share-pic]"); return i && i.src !== u && !document.querySelector("[data-share-go]").disabled; }, two, { timeout: 15000 });
    (await p.click("[data-share-go]"), await p.waitForTimeout(300));
    check("signed in: the one without it is", (await p.evaluate(() => window.__got.length)) === 1 && !p.err.length, p.err);
    await shut(p);
    const g = await open(b, { w: 360, h: 640, state: S(), init: hand("yes") });
    await profile(g);
    await g.click("[data-share]");
    await sheet(g);
    check("a guest: no switch for a code", !(await g.$(sw)));
    await shut(g);
  };
  // without a connection: it says so, and the same button tries again
  const lost = async () => {
    const p = await open(b, { w: 360, h: 640, state: S({ avHat: null }), init: hand("yes") }),
      say = () => p.evaluate(() => ((e) => [e.querySelector("[data-share-go]").dataset.shareGo, !!e.querySelector('[aria-busy="true"]'), !!e.querySelector("[data-share-pic]"), (e.querySelector("[data-share-note]") || { dataset: {} }).dataset.shareNote || ""].join())(document.querySelector("[data-share-sheet]")));
    await profile(p);
    await p.waitForTimeout(800);
    let off = !0;
    await p.ctx.route(/\/av\//, (r) => (off ? r.abort() : r.continue()));
    await p.go({ name: "streak" }, 500);
    await p.click("[data-share]");
    await p.waitForSelector("[data-share-note]", { timeout: 15000 });
    check("no connection: it can be tried again", (await say()) === "again,false,false,0", await say());
    (await p.click("[data-share-go]"), await p.waitForTimeout(1200));
    check("no connection: again without one", (await say()) === "again,false,false,0", await say());
    off = !1;
    await p.click("[data-share-go]");
    await sheet(p);
    check("the connection is back: the picture comes", (await say()) === "1,false,true,", await say());
    (await p.click("[data-share-go]"), await p.waitForTimeout(300));
    check("the connection is back: it is shared", (await p.evaluate(() => window.__got.length)) === 1, await p.evaluate(() => window.__got));
    await shut(p);
  };
  await pool(
    [...(part("draw") ? LANGS.map((l) => () => draw(l)) : []), ...(part("pages") ? P.map((v) => () => page(v)) : []), ...(part("film") ? films2.map((v) => () => film(v)) : []), ...(part("give") ? [...give.map((v) => () => giving(v)), () => old(0), () => old(1), code, lost] : [])],
    4,
    (f) => f(),
  );
  await end(b);
})();
