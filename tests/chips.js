// small places with fixed room: the choices of the reminders in the settings (as in the iPhone app), the rows of buttons and
// the bar at the bottom. No label may take a second line or be cut, on the smallest phone too. node chips.js
const { LANGS, open, start, check, end, pool, rich, lessonsOf } = require("./lib.js");
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  await pool(LANGS, 4, async (ui) => {
    for (const w of [320, 375]) {
      const p = await open(b, {
        ui,
        w,
        h: 640,
        state: rich(L),
        init: () => {
          // the iPhone app around the page (all it can do), without an iPhone: the messages are only noted
          window.__msg = [];
          const h = (n) => ({ postMessage: (m) => window.__msg.push([n, m]) });
          window.webkit = { messageHandlers: new Proxy({}, { get: (o, n) => (typeof n === "string" ? h(n) : undefined), has: () => true }) };
          window.__anaRemind = 9;
        },
      });
      await p.go({ name: "settings" }, 500);
      const at = async (name, sel, more = "") => {
        const r = await p.evaluate(
          ([sel]) =>
            [...document.querySelectorAll(sel)].filter((e) => e.textContent.trim()).map((e) => {
              const r = document.createRange();
              r.selectNodeContents(e);
              const L = new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top / 6))),
                a = e.getBoundingClientRect(),
                t = r.getBoundingClientRect();
              return { t: e.textContent.trim(), lines: Math.max(1, Math.round(t.height / (parseFloat(getComputedStyle(e).fontSize) * 1.25))), out: t.width > a.width + 1 || t.right > innerWidth || a.right > innerWidth + 1, h: Math.round(a.height) };
            }),
          [sel],
        );
        check(`${ui} ${w} ${name}: there`, r.length > 0, sel);
        const bad = r.filter((x) => x.lines > 1 || x.out);
        check(`${ui} ${w} ${name}: one line each, nothing cut`, !bad.length, bad);
      };
      if (await p.evaluate(() => !!remBridge())) {
        await at("how strong", "[data-remind-how]");
        if (await p.evaluate(() => remVer() > 1)) await at("tone", "[data-remind-tone]");
      } else check(`${ui} ${w}: the reminders are there`, false);
      await p.shot(`chips-${ui}-${w}`, true);
      await p.go({ name: "home", tab: "learn" }, 500);
      await at("levels", "[data-levels] button");
      await at("systems", "[data-sysbtn] > span:last-child");
      await at("bar", "[data-tab] span:not([data-tab-mark]):not(:has(*))");
      check(`${ui} ${w}: no errors`, !p.err.length, p.err.slice(0, 2));
      await p.ctx.close();
    }
  });
  await end(b);
})();
