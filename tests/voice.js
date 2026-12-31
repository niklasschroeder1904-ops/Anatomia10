// who says the names: the app's own recordings where there are any for the language, else the device's voice right away, without
// asking for files that are not there; the choice of the voice in the settings; and names that follow each other quickly. node voice.js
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
        said = () => p.evaluate(() => (window.__rec || []).map((x) => x[1]));
      await p.go({ name: "learn", lessonId: "gl-gewebe" }, 0);
      const one = await goes(8);
      check(`${id}: goes on with the first name`, one);
      if (one) {
        const N = await p.evaluate(() => ALL_LESSONS.find((l) => l.id === "gl-gewebe").items.map((x) => speakText(x.la)));
        check(`${id}: the first name is said`, (await said()).join() === N[0], await said());
        // three cards in a row
        await next();
        await next(i * 9);
        await next(40 + i * 17);
        const two = await goes(10);
        check(`${id}: goes on when names follow each other`, two);
        two && check(`${id}: the last one is said`, (await said()).pop() === N[3], [await said(), N.slice(0, 5)]);
        check(`${id}: no errors`, !p.err.length, p.err.slice(0, 2));
      }
      await shut(p);
    }));
  await end(b);
})();
