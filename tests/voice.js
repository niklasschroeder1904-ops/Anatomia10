// who says the names: the app's own recordings where there are any for the language, else the device's voice right away, without
// asking for files that are not there; the choice of the voice in the settings; what the iPhone app has with it; names that follow
// each other quickly; and names that come too late. node voice.js
const { LANGS, GUEST, open, start, shut, within, check, end, pool, rich, lessonsOf, fs, path } = require("./lib.js");
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0),
    REC = await p0.evaluate(() => [REC_LANGS, VOICES, REC_V]);
  await p0.ctx.close();
  await pool(
    LANGS.flatMap((ui) => ["la", ui].map((term) => [ui, term])),
    4,
    async ([ui, term]) => {
      const p = await open(b, { ui, term, name: term === ui ? (ui === "en" ? "de" : "en") : ui, state: rich(L) }),
        id = `${ui} with ${term}`,
        has = REC[0].includes(ui);
      await p.evaluate(() => ((window.__said = []), (window.__rec = [])));
      await p.go({ name: "learn", lessonId: "oberarmmuskeln" }, 200);
      await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({ said: window.__said, rec: window.__rec, on: recOn(), lang: termVoice(), set: recSet(termVoice().slice(0, 2)) }));
      check(`${id}: recordings or not`, r.on === has, r);
      if (has) {
        // (no sound comes out here, but the pack with the name is found and played)
        check(`${id}: the list of the names is there`, fs.existsSync(path.resolve(__dirname, "../stimme", `${r.set}.${REC[2]}.json`)), r.set);
        const n = await p.evaluate(async () => {
          const M = await recIndex(recSet(termVoice().slice(0, 2)));
          let miss = [];
          for (const l of ALL_LESSONS) for (const i of l.items) M.has(speakText(i.la)) || miss.push(i.la);
          return [M.size, miss.length, miss.slice(0, 5)];
        });
        check(`${id}: every name of the lessons is recorded`, !n[1], n);
      } else {
        check(`${id}: the device says the name`, r.said.length === 1 && r.said[0][1].startsWith(ui), r.said);
      }
      check(`${id}: no file is missing`, !p.miss.length, p.miss.slice(0, 5));
      await p.go({ name: "settings" }, 500);
      const s = await p.evaluate(() => ({ opts: [...document.querySelectorAll("[data-voicesrc-opt]")].map((e) => e.dataset.voicesrcOpt), auto: !!document.querySelector("[data-autosay]") }));
      check(`${id}: the voices to choose from`, s.auto && (has ? s.opts.length === (term === "nb" ? 2 : REC[1].length + 1) : !s.opts.length), s);
      check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      await p.ctx.close();
    },
  );
  // the iPhone app: it has the first voice with it in most languages (all but those that the Xcode project's step "Copy web app" leaves
  // out). Where it has not, a name comes from the website and is kept; without the network the iPhone's voice speaks what is not there yet
  const out = [...fs.readFileSync(path.resolve(__dirname, "../ios/Anatomia.xcodeproj/project.pbxproj"), "utf8").matchAll(/--exclude='\/stimme\/klar\/\*(\w+)\[-\.\]\*'/g)].map((m) => m[1]);
  await pool(
    LANGS.filter((ui) => REC[0].includes(ui)).flatMap((ui) => ["la", ui].map((term) => [ui, term])),
    4,
    async ([ui, term]) => {
      let net = !0;
      const id = `${ui} with ${term}, iPhone app`,
        away = out.includes(ui),
        site = [],
        own = [],
        p = await open(b, {
          ui,
          term,
          name: term === ui ? (ui === "en" ? "de" : "en") : ui,
          state: rich(L),
          init: () => {
            window.__anaVoice = 2;
            window.__app = [];
            // (a message without a name only says that the one before is no longer wanted)
            window.webkit = { messageHandlers: { voice: { postMessage: (m) => m.say && window.__app.push([!!m.play && m.play.length > 2000, m.say]) } } };
          },
          net: (r) => {
            const f = /\/Anatomia10\/stimme\/([\w./-]+)/.exec(r.request().url());
            f && net && site.push(f[1]);
            return f && net ? r.fulfill({ path: path.resolve(__dirname, "../stimme", f[1]), headers: { "access-control-allow-origin": "*" } }) : r.abort();
          },
        }),
        // what the app is asked to say when a lesson opens: [a recording?, the name]
        first = async (lessonId) => {
          await p.evaluate(() => (window.__app = []));
          await p.go({ name: "learn", lessonId }, 0);
          await p.waitForFunction(() => window.__app.length, null, { timeout: 9000 }).catch(() => {});
          return p.evaluate(() => window.__app[0]);
        };
      p.on("request", (r) => /\/stimme\//.test(r.url()) && !/Anatomia10/.test(r.url()) && own.push(r.url()));
      check(`${id}: with it or not, as in the Xcode project`, (await p.evaluate(() => recAway(recSet(termVoice().slice(0, 2), VOICES[0])))) === away, out);
      let r = await first("oberarmmuskeln");
      check(`${id}: the recording is played`, r && r[0], r);
      check(`${id}: it comes from the right place`, away ? site.length > 1 && !own.length : own.length > 1 && !site.length, [site.slice(0, 3), own.slice(0, 3)]);
      net = !1;
      await p.home();
      r = await first("oberarmmuskeln");
      check(`${id}: again without the network`, r && r[0], r);
      r = await first(L[L.length - 1].id);
      check(`${id}: another name without the network`, r && r[0] === !away && r[1], r);
      await p.go({ name: "settings" }, 500);
      await p.evaluate(() => document.querySelector("[data-info='voice']").click());
      await p.waitForTimeout(200);
      check(
        `${id}: what the settings say about it`,
        term === "nb" || (await p.evaluate((x) => document.querySelector("[data-info-text='voice']").textContent.includes(_T(x, _T("Frau, klar"))), away ? "Jeder Name wird beim ersten Mal geladen und geht danach auch offline. Lässt er sich nicht laden, spricht die Stimme deines Geräts." : "„{0}“ ist in der App dabei. Bei den anderen wird jeder Name beim ersten Mal geladen und geht danach auch offline. Lässt er sich nicht laden, springt „{0}“ ein.")),
      );
      check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      await p.ctx.close();
    },
  );
  // the voice chosen in the settings: it says the example, the names in the lessons, too, and also after a new start
  await pool(
    LANGS.filter((ui) => REC[0].includes(ui)).flatMap((ui) => (ui === LANGS[0] ? [...REC[1], "dev"] : REC[1].slice(-1)).map((v) => [ui, v])),
    4,
    async ([ui, v]) => {
      const id = `${ui}, voice ${v}`,
        p = await open(b, { ui, state: rich(L) }),
        // who said the next name: the set of recordings, or "dev"
        who = async (f) => {
          await p.evaluate(() => ((window.__said = []), (window.__rec = [])));
          await f();
          await p.waitForFunction(() => window.__rec.length + window.__said.length, null, { timeout: 15000 }).catch(() => {});
          return p.evaluate(() => (window.__said.length ? "dev" : (window.__rec[0] || [])[0]));
        },
        lesson = () => p.go({ name: "learn", lessonId: "oberarmmuskeln" }, 0),
        ok = (r) => r && r.split("/")[0] === v;
      await p.go({ name: "settings" }, 500);
      let r = await who(() => p.click(`[data-voicesrc-opt="${v}"]`));
      check(`${id}: says the example`, ok(r), r);
      await p.waitForTimeout(300);
      r = await p.getAttribute("[data-voicesrc]", "data-voicesrc");
      check(`${id}: stays chosen`, r === v, r);
      r = await who(lesson);
      check(`${id}: says the names in a lesson`, ok(r), r);
      await p.home();
      r = await who(lesson);
      check(`${id}: after a new start, too`, ok(r), r);
      check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      await shut(p);
    },
  );
  // a name that comes too late is not said: the recording still on its way, or the iPhone not ready with the sound (some headphones take
  // seconds), and the learner already at the next card or at a question, which the name might even give away
  await pool(
    LANGS.slice(0, 2).flatMap((ui) => [0, 1].map((app) => [ui, app])),
    4,
    async ([ui, app]) => {
      const id = `${ui}, too late, ${app ? "iPhone app" : "website"}`;
      let slow = 0;
      const p = await open(b, {
        ui,
        state: { ...rich(L), autoSay: !0 },
        init: app
          ? () => {
              // stands in for the app, by the rules of NameVoice.swift: one wish after the other, of those that wait only the newest, and a name for
              // which the sound is ready only when the page wants something else is not said
              const S = (window.__S = { newest: 0, slow: 0, heard: [], turn: Promise.resolve() });
              window.__anaVoice = 2;
              const say = (m) => {
                const n = ++S.newest;
                S.turn = S.turn.then(async () => {
                  if (n !== S.newest || !m.say) return;
                  await new Promise((r) => setTimeout(r, S.slow));
                  n === S.newest && S.heard.push(m.say);
                });
              };
              window.webkit = { messageHandlers: { voice: { postMessage: say } } };
            }
          : undefined,
      });
      // (on the website the recordings come slowly)
      await p.route(/\/stimme\/.*\.(bin|opus|pack|json)/, async (r) => (slow && (await new Promise((f) => setTimeout(f, slow))), r.continue().catch(() => {})));
      const heard = () => p.evaluate((a) => (a ? window.__S.heard.slice() : (window.__rec || []).map((x) => x[1])), app),
        clear = () => p.evaluate((a) => (a ? (window.__S.heard = []) : (window.__rec = [])), app),
        // (the lesson's own names, in order)
        N = await p.evaluate((a) => ALL_LESSONS.find((l) => l.id === "gl-gewebe").items.map((x) => (a ? sayAs(speakText(x.la), termVoice().slice(0, 2)) : speakText(x.la))), app),
        // the button that leads on: to the next card (1), from the last one to the questions (2)
        on = () =>
          p.evaluate(() => {
            const f = (s) => [...document.querySelectorAll("button")].find((x) => x.getClientRects().length && x.textContent.trim() === _T(s)),
              [a, b] = [f("Weiter"), f("Quiz starten")];
            return a ? (a.click(), 1) : b ? (b.click(), 2) : 0;
          });
      // at an easy pace each name is said, once
      await p.go({ name: "learn", lessonId: "gl-gewebe" }, 0);
      for (let i = 0; i < 40 && !(await heard()).length; i++) await p.waitForTimeout(150);
      await on();
      for (let i = 0; i < 40 && (await heard()).length < 2; i++) await p.waitForTimeout(150);
      let r = await heard();
      check(`${id}: at an easy pace each name is said`, r.join() === N.slice(0, 2).join(), [r, N.slice(0, 3)]);
      await p.home();
      await clear();
      // slowly: through all the cards and into the questions before the first name could be heard
      app ? await p.evaluate(() => (window.__S.slow = 1500)) : (slow = 1000);
      await p.go({ name: "learn", lessonId: "gl-gewebe" }, 0);
      const way = [];
      for (let i = 0; i < N.length; i++) (await p.waitForTimeout(60), way.push(await on()));
      check(`${id}: through the cards to the questions`, way.join("") === "1".repeat(N.length - 1) + "2", way);
      await p.waitForTimeout(4500);
      r = await heard();
      check(`${id}: none is said over the questions`, !r.length, r);
      // a listening question that goes away again ("Kann gerade nicht hören")
      await clear();
      await p.evaluate(() => {
        const d = document.body.appendChild(document.createElement("div"));
        window.__root = ReactDOM.createRoot(d);
        window.__root.render(React.createElement(HearBox, { q: { say: "Musculus biceps brachii" }, color: "#1CB0F6", done: !1, onDeaf: () => 0 }));
      });
      await p.waitForSelector("[data-hear]");
      await p.waitForTimeout(300);
      await p.evaluate(() => window.__root.unmount());
      await p.waitForTimeout(4500);
      r = await heard();
      check(`${id}: nor the name of a listening question that is gone`, !r.length, r);
      check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      await shut(p);
    },
  );
  // another voice chosen while the example of the one before is still loading: only the new one is heard
  await pool(LANGS.slice(0, 1), 1, async (ui) => {
    const p = await open(b, { ui, state: rich(L) });
    await p.route(/\/stimme\/mann\//, async (r) => (await new Promise((f) => setTimeout(f, 900)), r.continue().catch(() => {})));
    await p.go({ name: "settings" }, 500);
    await p.evaluate(() => ((window.__said = []), (window.__rec = [])));
    await p.click("[data-voicesrc-opt=mann]");
    await p.waitForTimeout(250);
    await p.click("[data-voicesrc-opt=dev]");
    await p.waitForTimeout(3500);
    const r = await p.evaluate(() => [window.__said.length, window.__rec]);
    check(`${ui}: the example of the voice before does not come later`, r[0] === 1 && !r[1].length, r);
    await shut(p);
  });
  // the first name of a new page, at once and then another one while it is still being opened: the page goes on, and the last one is said.
  // On Linux, Safari's engine stands still for good when a sound is taken away while it is being opened (recCalm)
  LANGS.includes("de") &&
    (await pool(Array.from({ length: 12 }, (_, i) => i), 3, async (i) => {
      const id = `a new page, ${i + 1}`,
        p = await open(b, { still: i % 2, state: { ...GUEST, unlocked: { "gl-gewebe": 1 } } }),
        // the page answers for so many tenths of a second
        goes = async (n) => {
          for (; n > 0; n--) {
            if ((await within(8000, p.evaluate(() => 1))) === "late") return !1;
            await p.waitForTimeout(100);
          }
          return !0;
        },
        next = (ms) => p.evaluate((ms) => { const f = () => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Weiter").click(); ms == null ? f() : setTimeout(f, ms); }, ms),
        // the names said so far, as soon as x is the last of them (opening the first sound takes its time); else how things stand
        said = async (x) => {
          let r;
          for (let k = 0; k < 40; k++) {
            r = await p.evaluate(() => [(window.__rec || []).map((y) => y[1]), window.__said, REC.free, REC.el && [REC.el.readyState, REC.el.networkState, REC.el.error && REC.el.error.code, REC.el.getAttribute("src")]]);
            if (r[0][r[0].length - 1] === x) break;
            await p.waitForTimeout(200);
          }
          return r;
        };
      await p.go({ name: "learn", lessonId: "gl-gewebe" }, 0);
      const one = await goes(8);
      check(`${id}: goes on with the first name`, one);
      if (one) {
        const N = await p.evaluate(() => ALL_LESSONS.find((l) => l.id === "gl-gewebe").items.map((x) => speakText(x.la)));
        let r = await said(N[0]);
        check(`${id}: the first name is said`, r[0].join() === N[0], r);
        // three cards in a row
        await next();
        await next(i * 9);
        await next(40 + i * 17);
        const two = await goes(10);
        check(`${id}: goes on when names follow each other`, two);
        r = two && (await said(N[3]));
        two && check(`${id}: the last one is said`, r[0][r[0].length - 1] === N[3], [r, N.slice(0, 5)]);
        check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      }
      await shut(p);
    }));
  await end(b);
})();
