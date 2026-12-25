/* The App Store pictures: this script is put into the page only for the photos (GitHub's Mac or a test here), never into
   the app. It plays a made-up learner ("Lena") with made-up friends, answers for the server itself (nothing goes to the
   real one), and shows one view after the other: which one stands in scene.json beside the page. */
(function () {
  "use strict";
  var STATE = /*STATE*/, FRIENDS = /*FRIENDS*/, ID = "11111111-1111-4111-8111-111111111111";
  // the clock: 9:41 on the day of the made-up progress, and it goes on from there
  var RD = Date, OFF = new RD(2027, 0, 14, 9, 41, 0).getTime() - RD.now();
  function FD() { var a = arguments; if (!(this instanceof FD)) return new RD(RD.now() + OFF).toString(); var d = a.length === 0 ? new RD(RD.now() + OFF) : a.length === 1 ? new RD(a[0]) : new RD(a[0], a[1], a[2] === undefined ? 1 : a[2], a[3] || 0, a[4] || 0, a[5] || 0, a[6] || 0); Object.setPrototypeOf(d, FD.prototype); return d; }
  FD.prototype = Object.create(RD.prototype); FD.prototype.constructor = FD; Object.setPrototypeOf(FD, RD); FD.now = function () { return RD.now() + OFF; }; FD.UTC = RD.UTC; FD.parse = RD.parse; window.Date = FD;
  // chance: the same in every run
  var seed = 4711; Math.random = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  window.__anaTest = 1; window.__anaFirst = 1;
  // while a photo is taken the page stands still (the 3D model draws again and again, too much for a slow simulator): what asks
  // for the next frame waits until the next view
  var RAF = window.requestAnimationFrame.bind(window), still = false, held = [];
  window.requestAnimationFrame = function (f) { return RAF(function (t) { still ? held.push(f) : f(t); }); };
  var frames = async function (n) { for (; n > 0; n--) await new Promise(function (r) { RAF(r); }); };
  var rest = function (on) { still = on; try { document.getAnimations().forEach(function (a) { var e = a.effect && a.effect.getTiming(); if (e && e.iterations === Infinity) on ? a.pause() : a.play(); }); } catch (e) {} if (!on) held.splice(0).forEach(function (f) { RAF(f); }); };
  // synthetic turns of the 3D model have no real finger
  Element.prototype.setPointerCapture = function () {}; Element.prototype.releasePointerCapture = function () {};
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var exp = Math.floor(FD.now() / 1000) + 86400 * 60, user = { id: ID, aud: "authenticated", role: "authenticated", email: "lena@example.invalid", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, identities: [{ id: "x" }], created_at: "2026-01-01T00:00:00Z" };
  var session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: ID, role: "authenticated", aud: "authenticated", exp: exp, email: user.email }) + ".sig", token_type: "bearer", expires_in: 86400 * 60, expires_at: exp, refresh_token: "none", user: user };
  var lang = "de", mode = "light"; try { lang = localStorage.getItem("shot:lang") || "de"; mode = localStorage.getItem("shot:mode") || "light"; } catch (e) {}
  STATE.scheme = mode;
  try { localStorage.setItem("ana:lang", JSON.stringify({ ui: lang })); localStorage.setItem("ana:anatomia-v1", JSON.stringify(STATE)); localStorage.setItem("anatomia-auth", JSON.stringify(session)); } catch (e) {}
  // the server, played here
  var look = {}; Object.keys(STATE).forEach(function (k) { if (/^av[A-Z]/.test(k) && STATE[k]) look[k[2].toLowerCase() + k.slice(3)] = STATE[k]; });
  var week = 580, rows = [{ id: ID, name: "Lena", me: true, friend: true, xp: STATE.xp, week_xp: week, streak: STATE.streak, look: look }].concat(FRIENDS.map(function (f, i) { return { id: "f" + i, name: f[0], me: false, friend: true, xp: f[1], week_xp: f[2], streak: f[3], look: f[4] }; }));
  var row = null, prof = { id: ID, name: "Lena", friend_code: "LENA2345", public: true, public_at: "2026-12-01T10:00:00Z", grp: "medstud" };
  function answer(path, m, body, one) {
    if (path === "/auth/v1/user") return user;
    if (path.indexOf("/auth/v1/token") === 0) return session;
    if (path === "/rest/v1/profiles") return one ? prof : [prof];
    if (path === "/rest/v1/progress") { if (m === "GET") return one ? row : row ? [row] : []; row = { rev: (row ? row.rev : 0) + 1, data: body && body.data }; return [{ rev: row.rev }]; }
    if (path === "/rest/v1/rpc/leaderboard") return rows;
    if (path === "/rest/v1/rpc/global_board") return { total: 248, me: { rank: 17, value: body && body.period === "week" ? week : STATE.xp }, top: [] };
    if (path === "/rest/v1/rpc/group_board") return { groups: [], mine: "medstud" };
    if (path === "/rest/v1/rpc/friend_requests") return { in: [], out: [] };
    return [];
  }
  var F = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var url = new URL(typeof u === "string" ? u : u.url || String(u), location.href); if (!/supabase\.co$/.test(url.hostname)) return F(u, o);
    var h = (o && o.headers) || (u && u.headers) || {}, acc = h.get ? h.get("accept") : h.Accept || h.accept || "", m = String((o && o.method) || (u && u.method) || "GET").toUpperCase(), body = null; try { body = o && o.body ? JSON.parse(o.body) : null; } catch (e) {}
    return Promise.resolve(new Response(JSON.stringify(answer(url.pathname, m, body, /vnd\.pgrst\.object/.test(acc || ""))), { status: 200, headers: { "Content-Type": "application/json" } }));
  };
  // ---- the views ----
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var until = async function (f, ms) { for (var t = 0; t < (ms || 15000); t += 100) { try { var v = f(); if (v) return v; } catch (e) {} await wait(100); } return null; };
  var go = function (r) { window.__anaGo(r); };
  var btn = function (t, all) { var b = [].slice.call(document.querySelectorAll("button")).filter(function (x) { return x.textContent.trim().indexOf(t) === 0 && x.getBoundingClientRect().height > 0; })[0]; b && b.click(); return !!b; };
  var T = function () { return _T.apply(null, arguments); };
  // all pictures of the page are there
  var pics = async function () { await until(function () { var i = [].slice.call(document.images).filter(function (x) { var r = x.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }); return i.every(function (x) { return x.complete; }); }, 12000); await (document.fonts && document.fonts.ready); };
  var tab = async function (t) { go({ name: "stats" }); await wait(150); go({ name: "home", tab: t }); await wait(900); };
  var card = async function (id, n) { go({ name: "stats" }); await wait(150); go({ name: "learn", lessonId: id }); await wait(900); for (var i = 0; i < n; i++) { btn(T("Weiter")); await wait(450); } };
  var turn = async function (dx, dy) {
    var c = [].slice.call(document.querySelectorAll("canvas")).sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0]; if (!c) return; var r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    var ev = function (k, x, y, el) { el.dispatchEvent(new PointerEvent(k, { pointerId: 7, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, pageX: x, pageY: y, button: k === "pointermove" ? -1 : 0, buttons: k === "pointerup" ? 0 : 1 })); };
    ev("pointerdown", x, y, c); for (var i = 1; i <= 14; i++) { ev("pointermove", x + (dx * i) / 14, y + (dy * i) / 14, c); await wait(30); } ev("pointerup", x + dx, y + dy, c); await wait(900);
  };
  var V = {
    home: async function () { await tab("learn"); },
    practice: async function () { await tab("practice"); },
    atlas: async function () { await tab("atlas"); },
    profile: async function () { await tab("profile"); },
    card: async function (o) { await card(o.lesson, o.item || 0); await wait(1500); },
    d3: async function (o) { await card(o.lesson, o.item || 0); btn(T("3D echt")); var all = '[aria-label="' + T("Ganze Ansicht") + '"]'; await until(function () { return document.querySelector(all); }, 40000); await wait(1700); if (o.free) { btn(T("Fokus")); await wait(500); } if (o.whole) { document.querySelector(all).click(); await wait(900); } for (var i = 0; i < (o.zoom || 0); i++) { btn("+"); await wait(420); } await turn(o.dx || 0, o.dy || 0); },
    flash: async function (o) { var L = findLesson(o.lesson), it = L.items[o.item || 0]; go({ name: "stats" }); await wait(150); go({ name: "flash", cards: [{ item: it, lesson: L, key: L.id + "/" + it.id, box: 2 }].concat(dueCards(STATE, 11)), title: T("Fällige Wiederholungen"), color: C.gold, dark: "#C99A04", back: "home" }); await wait(1700);
      if (o.back) { document.querySelector("[data-swipe] > div:last-child").click(); await wait(1600); } },
    quiz: async function (o) { var s = seed; seed = o.seed || 5; var L = findLesson(o.lesson), IT = L.items.slice(o.item || 0).concat(L.items.slice(0, o.item || 0)), Q = IT.map(function (it) { return makeQuestion(it, L, o.ask || "la-de"); }); seed = s; go({ name: "stats" }); await wait(150); go({ name: "quiz", lessonId: o.lesson, questions: Q }); await wait(1600); if (o.right) { var r = Q[0].options.filter(function (x) { return x.correct; })[0].label, b = [].slice.call(document.querySelectorAll("#ana-screen button")).filter(function (x) { return x.textContent.trim() === r; })[0]; b && b.click(); await wait(1700); } },
    fig: async function (o) { go({ name: "figure", src: o.src, sel: o.sel, from: {} }); await wait(1800); if (o.tap) { btn(o.tap); await wait(1200); scrollTo(0, 0); await wait(300); } },
    avatar: async function (o) { go({ name: "shop", tab: "Avatar" }); await wait(1500); if (o.section) { document.querySelector("[data-avsec=" + o.section + "]").click(); await wait(2600); scrollTo(0, 0); }
      // the note under the chooser speaks of prices (in Taler): Apple wants no prices in the pictures
      var note = T("Aussehen und Farben sind kostenlos. Neue Kleidung und mehr gibt es unten für Taler. Deine Freunde sehen deinen Avatar in der Rangliste."); [].slice.call(document.querySelectorAll("#ana-screen .ana-body")).forEach(function (x) { if (x.textContent === note) x.style.visibility = "hidden"; }); },
    page: async function (o) { go(o.route); await wait(1800); },
    cases: async function (o) { go({ name: "cases", cases: buildCases([CASES[o.i || 0]], 1) }); await wait(1300); if (o.right) { var c = document.querySelector("#ana-screen [data-ok='1']"); c && c.click(); await wait(1700); } },
    friend: async function (o) { go({ name: "friends" }); await until(function () { return document.querySelector("[data-board-row=friend]"); }, 15000); await wait(700); if (!o.name) return; var r = [].slice.call(document.querySelectorAll("[data-board-row=friend]")).filter(function (x) { return x.textContent.indexOf(o.name) >= 0; })[0]; r.querySelector("button").click(); await wait(1400); if (o.duo) { var d = document.querySelector("[data-duo=" + o.duo + "]"); d && d.click(); await wait(1600); } },
  };
  var last = null, busy = false;
  async function show(o) {
    if ((o.lang || "de") !== lang || (o.mode || "light") !== mode) { try { localStorage.setItem("shot:lang", o.lang || "de"); localStorage.setItem("shot:mode", o.mode || "light"); } catch (e) {} location.reload(); return new Promise(function () {}); }
    rest(false); await frames(3); seed = 4711; var err = ""; try { await V[o.kind](o); } catch (e) { err = String(e).slice(0, 200); }
    await pics(); await wait(o.rest || 700); rest(true);
    // the last picture is really on the screen
    await frames(6); await wait(200); window.__shot = { n: o.n, err: err };
    try { await F("http://127.0.0.1:8099/ready?n=" + o.n + "&err=" + encodeURIComponent(err), { mode: "no-cors" }); } catch (e) {}
  }
  async function look4() { if (busy) return; busy = true; try { var r = await F("scene.json?t=" + RD.now(), { cache: "no-store" }); if (r.ok) { var o = JSON.parse(await r.text()); if (o && o.n !== last) { last = o.n; await show(o); } } } catch (e) {} busy = false; }
  addEventListener("load", async function () { await until(function () { return typeof window.__anaGo === "function"; }, 90000); await wait(600); setInterval(look4, 350); });
  window.__shotShow = show;
})();
