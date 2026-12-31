// who says the names: the app's own recordings where there are any for the language, else the device's voice right away, without
// asking for files that are not there; and the choice of the voice in the settings. node voice.js
const { LANGS, open, start, check, end, pool, rich, lessonsOf, fs, path } = require("./lib.js");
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
  await end(b);
})();
