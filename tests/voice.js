// who says the names: the app's own recordings where there are any for the language, else the device's voice right away, without
// asking for files that are not there; the choice of the voice in the settings; what the iPhone app has with it; and names that follow
// each other quickly. node voice.js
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
            window.webkit = { messageHandlers: { voice: { postMessage: (m) => window.__app.push([!!m.play && m.play.length > 2000, m.say]) } } };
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
