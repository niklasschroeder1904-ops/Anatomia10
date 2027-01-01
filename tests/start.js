// how the app opens once its service worker is there (sw.js, openApp): the loading screen at once, whatever the connection does,
// and after it the newest version there is.  node start.js
const http = require("http"),
  os = require("os"),
  { open, start, check, end, fs, path } = require("./lib.js");
const HERE = path.resolve(__dirname, ".."),
  TYPE = { html: "text/html; charset=utf-8", js: "text/javascript", json: "application/json", webmanifest: "application/manifest+json", png: "image/png", jpg: "image/jpeg", webp: "image/webp" },
  NOW = fs.readFileSync(path.join(HERE, "sw.js"), "utf8").match(/^const CACHE = "([^"]+)"/)[1],
  // the versions after this one: the same app under another number
  next = (n) => NOW.replace(/\d+$/, (x) => +x + n);
// a server of its own. page, worker: which version it has of the app's page and of sw.js; wait: how long it takes to answer;
// cut: it breaks off in the middle of the page; hang: it takes the question and never answers; off: it is gone
const serve = async () => {
  const s = { page: NOW, worker: NOW, wait: 0, asked: [], held: [] },
    h = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"),
        f = path.join(HERE, u);
      s.asked.push(u);
      if (s.off) return q.socket.destroy();
      if (s.hang) return s.held.push(q.socket);
      if (!f.startsWith(HERE)) return r.writeHead(403).end();
      setTimeout(
        () =>
          fs.readFile(f, (e, d) => {
            if (e) return r.writeHead(404).end();
            const v = u === "/index.html" ? s.page : u === "/sw.js" ? s.worker : NOW;
            if (v !== NOW) d = Buffer.from(d.toString("utf8").replaceAll(NOW, v));
            r.writeHead(200, { "Content-Type": TYPE[f.split(".").pop()] || "application/octet-stream", "Cache-Control": "max-age=600", "Content-Length": d.length });
            if (s.cut && u === "/index.html") return r.write(d.subarray(0, d.length >> 1), () => setTimeout(() => r.destroy(), 50));
            r.end(d);
          }),
        s.wait,
      );
    });
  await new Promise((ok) => h.listen(0, "127.0.0.1", ok));
  s.url = `http://127.0.0.1:${h.address().port}`;
  s.stop = () => (h.closeAllConnections(), h.close());
  return s;
};
(async () => {
  const S = await serve(),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "ana-")),
    // (as somebody opens it: with the loading screen, which the other tests leave out)
    p = await open(null, { dir, sw: 1, stay: 1, real: 1, init: () => {
      window.__anaSplashTest = 1;
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
      // the first moment in which something stands on the loading screen's ground: are its pictures and letters there, and is the rest of the page not?
      const look = () => {
        const m = document.querySelector(".as-load") && document.querySelector("#ana-splash .as-mid");
        if (!m || getComputedStyle(m).display === "none") return requestAnimationFrame(look);
        const L = [...m.querySelectorAll("img")];
        window.__firstLook = { pics: L.length, there: L.filter((x) => x.complete && x.naturalWidth > 50).length, word: document.fonts.check('700 20px "Fredoka Start"', "A"), rest: !!document.getElementById("root") };
      };
      requestAnimationFrame(look);
    }, net: (r) => (r.request().url().startsWith(S.url) ? r.continue() : r.abort()) });
  // opens the app; what there is after ms: the loading screen, the app's own part; then when the app was there, and its version
  const go = async (o = {}, at = "/") => {
    Object.assign(S, { page: NOW, worker: NOW, wait: 0, cut: 0, hang: 0, off: 0, asked: [] }, o);
    // (questions that were never answered end when the connection is back: until then they hold up the change to a new service worker)
    S.held.splice(0).forEach((x) => x.destroy());
    p.err.length = 0;
    const t = Date.now();
    await p.goto(S.url + at, { waitUntil: "commit" });
    await p.waitForSelector("#ana-splash .as-word", { state: "attached", timeout: 9000 }).catch(() => {});
    const seen = Date.now() - t,
      rest = await p.evaluate(() => !!document.getElementById("root"));
    await p.waitForFunction(() => document.getElementById("root") && document.getElementById("root").childElementCount && window.ANA_V, null, { timeout: 30000 });
    const app = Date.now() - t;
    await p.waitForFunction(() => !document.getElementById("ana-splash"), null, { timeout: 30000 }).catch(() => {});
    return { seen, rest, app, look: await p.evaluate(() => window.__firstLook), gone: !(await p.$("#ana-splash")), v: await p.evaluate(() => window.ANA_V), paint: await p.evaluate(() => Math.round((performance.getEntriesByType("paint")[0] || {}).startTime || -1)), err: p.err.filter((e) => !/ERR_|Failed to fetch|net::/.test(e)) };
  };
  // the service worker of this version is at work, and the only one
  const ready = async (v) => {
    for (let i = 0; i < 150; i++) {
      const k = await p.evaluate(async () => {
        const R = await navigator.serviceWorker.getRegistration(), K = await caches.keys();
        return R && R.active && R.active.state === "activated" && !R.installing && !R.waiting && navigator.serviceWorker.controller && K.length === 1 ? K[0] : "";
      });
      if (k === v) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  const fine = (n, r) => check(`${n}: no errors, the loading screen goes`, !r.err.length && r.gone, r);
  try {
    let r = await go();
    check("first visit: the app is there", r.v === NOW, r);
    fine("first visit", r);
    check("first visit: the service worker is at work after it", await ready(NOW));
    r = await go();
    check("again: this version", r.v === NOW, r);
    check("again: only the question for the version, not the page itself", S.asked.includes("/sw.js") && !S.asked.includes("/index.html"), S.asked);
    check("again: the loading screen is whole from its first moment, before the rest of the page", r.look && r.look.pics === 5 && r.look.there === 5 && r.look.word && !r.look.rest, r.look);
    fine("again", r);

    r = await go({ wait: 1500 });
    check("slow connection: the loading screen does not wait for it", r.seen < 1000 && !r.rest, r);
    check("slow connection: this version", r.v === NOW && r.app > 1400, r);
    fine("slow connection", r);
    r = await go({ hang: 1 });
    check("no answer at all: the loading screen is there", r.seen < 1000 && !r.rest, r);
    check("no answer at all: the app opens after a short wait", r.v === NOW && r.app < 6000, r);
    fine("no answer at all", r);
    r = await go({ off: 1 });
    check("no connection: opens at once", r.v === NOW && r.seen < 1000 && r.app < 3000, r);
    fine("no connection", r);
    r = await go({ off: 1 }, "/index.html?x=1#y");
    check("no connection: also under its other address", r.v === NOW, r);

    r = await go({ worker: next(1), page: next(1), cut: 1 });
    check("a new version, but the connection breaks in the middle of it: the one that is here, whole", r.v === NOW, r);
    fine("broken off", r);
    r = await go({ worker: next(1) });
    check("a new version whose page is not online yet: the one that is here", r.v === NOW, r);
    await p.waitForTimeout(1500);
    check("... and its service worker is not taken yet", await ready(NOW));
    r = await go({ worker: next(1), page: next(1), wait: 200 });
    check("a new version: there at once", r.v === next(1), r);
    check("a new version: the loading screen does not wait for it", r.seen < 1000 && !r.rest, r);
    fine("a new version", r);
    check("a new version: its service worker is at work after it", await ready(next(1)));
    r = await go({ worker: next(1), page: next(1), off: 1 });
    check("... and it opens without a connection", r.v === next(1), r);
    fine("the new version without a connection", r);

    // the legal pages are pages of their own
    Object.assign(S, { off: 0, page: next(1), worker: next(1) });
    await p.goto(S.url + "/impressum.html");
    check("the legal notice is not the app", !(await p.$("#root")) && (await p.title()).length > 3, await p.title());
    S.off = 1;
    await p.goto(S.url + "/impressum.html");
    check("... also without a connection", !(await p.$("#root")) && (await p.title()).length > 3, await p.title());
  } catch (e) {
    check("start", false, String((e && e.stack) || e).slice(0, 600));
  }
  await p.ctx.close();
  S.stop();
  fs.rmSync(dir, { recursive: true, force: true });
  await end();
})();
