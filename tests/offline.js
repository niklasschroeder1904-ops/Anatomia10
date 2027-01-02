// the app without a connection, and the change from an older version to this one, with the service worker on.
// node offline.js        OLD=folder of an older version: also the update from it (progress and language stay)
const http = require("http"),
  os = require("os"),
  { LANGS, open, start, check, end, pool, rich, lessonsOf, GUEST, fs, path } = require("./lib.js");
const HERE = path.resolve(__dirname, ".."),
  TYPE = { html: "text/html", js: "text/javascript", json: "application/json", webmanifest: "application/manifest+json", png: "image/png", jpg: "image/jpeg", webp: "image/webp", glb: "model/gltf-binary" };
// a server of its own, whose folder can change (a new version is put online) and which can be gone
const serve = () => {
  const s = { root: HERE, off: false, n: 0 },
    h = http.createServer((q, r) => {
      if (s.off) return q.socket.destroy();
      s.n++;
      const f = path.join(s.root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
      if (!f.startsWith(s.root)) return r.writeHead(403).end();
      fs.readFile(f, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { "Content-Type": TYPE[f.split(".").pop()] || "application/octet-stream", "Cache-Control": "max-age=600" }).end(d)));
    });
  return new Promise((ok) => h.listen(0, "127.0.0.1", () => ((s.url = `http://127.0.0.1:${h.address().port}`), (s.stop = () => (h.closeAllConnections(), h.close())), ok(s))));
};
// waits until one service worker is at work, not the one with the name not, and has these files: its name
const ready = async (p, files, not = "", n = 200) => {
  for (let k = 0; k < n; k++) {
    const name = await p.evaluate(
      async ([files, not]) => {
        const R = await navigator.serviceWorker.getRegistration();
        if (!R || !R.active || R.active.state !== "activated" || R.installing || R.waiting) return "";
        const K = await caches.keys();
        if (K.length !== 1 || K[0] === not) return "";
        const c = await caches.open(K[0]);
        for (const f of files) if (!(await c.match(f, { ignoreSearch: !0 }))) return "";
        return K[0];
      },
      [files, not],
    );
    if (name) return name;
    await p.waitForTimeout(200);
  }
  // (what there is instead)
  const is = await p.evaluate(async (files) => {
    const R = (await navigator.serviceWorker.getRegistration()) || {},
      K = await caches.keys();
    return {
      page: window.ANA_V,
      ...Object.fromEntries(["installing", "waiting", "active"].map((k) => [k, R[k] && R[k].state])),
      caches: await Promise.all(K.map(async (k) => [k, (await (await caches.open(k)).keys()).length, (await Promise.all(files.map(async (f) => !(await (await caches.open(k)).match(f, { ignoreSearch: !0 })) && f))).filter(Boolean)])),
    };
  }, files);
  throw new Error("no service worker with " + files.join(" ") + ": " + JSON.stringify(is));
};
const text = (p) => p.evaluate(() => document.body.innerText);
(async () => {
  const b = await start(),
    p0 = await open(b),
    L = await lessonsOf(p0);
  await p0.ctx.close();
  const page = async (S, ui, o = {}) => {
    const dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), "ana-")),
      p = await open(null, { dir, ui, sw: 1, stay: 1, state: rich(L, { autoSay: !1 }), ...o, net: (r) => (r.request().url().startsWith(S.url) ? r.continue() : r.abort()) });
    p.end = async () => (await p.ctx.close(), S.stop(), fs.rmSync(dir, { recursive: !0, force: !0 }));
    // the app closed, and its browser with it, and started again with all that it had kept
    p.anew = async () => (await p.ctx.close(), page(S, ui, { ...o, dir }));
    p.at = async () => (await p.goto(S.url + "/index.html"), await p.waitForFunction(() => typeof window.__anaGo === "function", null, { timeout: 60000 }));
    return p;
  };
  await pool(LANGS, 2, async (ui) => {
    const S = await serve(),
      p = await page(S, ui);
    try {
      await p.at();
      const own = ui === "de" ? ["./physikum-de.js"] : [`./i18n-${ui}.js`, `./names-${ui}.js`, `./physikum-${ui}.js`];
      await ready(p, own);
      await p.waitForTimeout(500);
      S.off = !0;
      p.err.length = 0;
      await p.at();
      check(`${ui}: starts without a connection`, (await p.evaluate(() => UI_LANG)) === ui);
      const learn = await p.evaluate(() => _T("Lernen"));
      check(`${ui}: in its language`, (await text(p)).includes(learn), learn);
      await p.evaluate(() => window.__anaGo({ name: "phys" }));
      await p.waitForTimeout(900);
      check(`${ui}: the exam questions are there`, /160/.test(await text(p)), (await text(p)).slice(0, 200));
      await p.evaluate(() => window.__anaGo({ name: "learn", lessonId: "oberarmmuskeln" }));
      await p.waitForTimeout(500);
      check(`${ui}: a card is there`, /M\. biceps brachii/.test(await text(p)));
      const miss = (await p.evaluate(() => [...(window.__i18nMiss || [])])).filter((x) => /\p{L}/u.test(x));
      check(`${ui}: every text has a translation`, !miss.length, miss.slice(0, 9));
      check(`${ui}: no errors`, !p.err.filter((e) => !/ERR_|Failed to fetch|net::/.test(e)).length, p.err.slice(0, 2));
    } catch (e) {
      check(`${ui}: without a connection`, !1, String(e).slice(0, 300));
    }
    await p.end();
  });
  if (process.env.OLD) {
    // a picture that both versions have, and one that is no longer in the app
    const list = fs.readFileSync(path.join(HERE, "sw.js"), "utf8"),
      PICS = [fs.readdirSync(process.env.OLD).find((f) => /^\d\w+\.jpg$/.test(f) && list.includes(`"./${f}"`)), "no-longer-there.jpg"];
    await pool(LANGS, 2, async (ui) => {
      // the language as the phone has it (none chosen)
      const S = await serve();
      let p = await page(S, ui, { lang: null });
      S.root = path.resolve(process.env.OLD);
      try {
        await p.at();
        const was = await p.evaluate(() => [window.ANA_V, UI_LANG, JSON.parse(localStorage.getItem("ana:anatomia-v1")).xp]);
        const c0 = await ready(p, []);
        await p.evaluate(async (F) => {
          const c = await caches.open((await caches.keys())[0]);
          for (const f of F) await c.put("./" + f, new Response("x", { headers: { "x-was": "1" } }));
        }, PICS);
        S.root = HERE;
        await p.at();
        await p.waitForTimeout(400);
        const is = await p.evaluate(() => [window.ANA_V, UI_LANG, JSON.parse(localStorage.getItem("ana:anatomia-v1")).xp]);
        check(`${ui}: the new version is there at once`, is[0] !== was[0], [was, is]);
        check(`${ui}: in the phone's language`, is[1] === ui, [was, is]);
        check(`${ui}: the progress stays`, is[2] === was[2] && was[2] === GUEST.xp, [was, is]);
        const own = ui === "de" ? ["./physikum-de.js"] : [`./i18n-${ui}.js`, `./names-${ui}.js`, `./physikum-${ui}.js`];
        // (one update in thirty leaves the new worker waiting for the old one, which has nothing more to do: only in a browser that
        // Playwright listens to, never in 200 updates without it. Then the next start of the app has to bring it)
        await ready(p, own, c0, 60).catch(async (e) => {
          if (!/"waiting":"installed"/.test(e)) throw e;
          console.log(`${ui}: the new worker waits, the app is started again`);
          p = await p.anew();
          await p.at();
          await ready(p, own, c0);
        });
        const c = await p.evaluate(async () => (await caches.keys())[0]);
        check(`${ui}: the new files are kept`, c === is[0] || c.endsWith(String(is[0]).replace(/^\D+/, "")), [c, is[0]]);
        const pics = await p.evaluate(async (F) => {
          const c = await caches.open((await caches.keys())[0]);
          return Promise.all(F.map(async (f) => ((await c.match("./" + f)) || new Response()).headers.get("x-was")));
        }, PICS);
        check(`${ui}: its pictures are carried over, one that is gone is not`, pics[0] === "1" && !pics[1], [PICS, pics]);
        S.off = !0;
        await p.waitForTimeout(1500);
        await p.at();
        check(`${ui}: also without a connection after it`, (await p.evaluate(() => UI_LANG)) === ui);
        check(`${ui}: no errors after the update`, !p.err.filter((e) => !/ERR_|Failed to fetch|net::/.test(e)).length, p.err.slice(0, 2));
      } catch (e) {
        check(`${ui}: update`, !1, String(e).slice(0, 300));
      }
      await p.end();
    });
  }
  await end(b);
})();
