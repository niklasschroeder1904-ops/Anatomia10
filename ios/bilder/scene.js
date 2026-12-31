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
  // the field that stands for a picture still loading would be more or less strong on each photo: it rests. What is marked on a
  // picture pulses: all photos show it at its height
  var css = document.createElement("style"); css.textContent = ".ana-wait { animation: none !important } .ana-area-glow, .ana-part-glow { animation: none !important; opacity: 1 !important } .ana-ping { animation: none !important }"; document.documentElement.appendChild(css);
  // the 3D model is drawn again and again, and large: too much for a simulator without a graphics card, which then loses all
  // pictures drawn so far. So it is drawn only now and then (pace: ms between two frames), on the iPad without smoothed edges,
  // and in each further try in fewer pixels. The time it is told is always that of the pulse's height (every 1.6 seconds)
  var RAF = window.requestAnimationFrame.bind(window), CAF = window.cancelAnimationFrame.bind(window), pace = 0, later = {}, no = 1e9, drawn = 0, probe = null, seen = 0;
  var tablet = Math.min(screen.width, screen.height) > 700, turnNo = 0; try { turnNo = +localStorage.getItem("shot:try") || 0; } catch (e) {}
  window.requestAnimationFrame = function (f) {
    if (!pace) return RAF(f);
    var id = ++no, go = function () { if (!later[id]) return; clearTimeout(later[id].t); later[id].r = later[id].r || RAF(function (t) { delete later[id]; f(Math.ceil(t / 1600) * 1600); drawn++; probe && probe(); }); }; later[id] = { t: setTimeout(go, pace), go: go }; return id;
  };
  var nudge = function () { Object.keys(later).forEach(function (id) { later[id].go(); }); };
  window.cancelAnimationFrame = function (id) { var x = later[id]; if (!x) return CAF(id); clearTimeout(x.t); x.r && CAF(x.r); delete later[id]; };
  var frames = async function (n) { for (; n > 0; n--) await new Promise(function (r) { RAF(r); }); };
  var more = async function (n) { var d = drawn + n; await until(function () { return drawn >= d; }, 60000); };
  var ratio = window.devicePixelRatio, less = 0; try { Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: function () { return less || ratio; } }); } catch (e) {}
  var ctx = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, o) { return /^webgl/.test(k) && o && (tablet || turnNo) ? ctx.call(this, k, Object.assign({}, o, { antialias: false })) : ctx.apply(this, arguments); };
  // does a canvas show anything? (a small copy of it is looked at)
  var filled = function (c) { try { var t = document.createElement("canvas"); t.width = t.height = 24; var x = ctx.call(t, "2d", { willReadFrequently: true }); x.drawImage(c, 0, 0, 24, 24); var d = x.getImageData(0, 0, 24, 24).data, n = 0; for (var i = 3; i < d.length; i += 4) d[i] > 60 && n++; return n > 12; } catch (e) { return true; } };
  var model = function () { return [].slice.call(document.querySelectorAll("canvas")).filter(function (c) { return !c.closest("[data-av-preview],[data-look]") && c.getAttribute("data-av-ready") == null; }).sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0]; };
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
  // on show: neither beyond the window's edge nor cut off by a box around it (the left column on the iPad scrolls by itself, and
  // the app draws the avatars further down only when they come into view)
  var shown = function (x) { var r = x.getBoundingClientRect(), t = Math.max(r.top, 0), b = Math.min(r.bottom, innerHeight); for (var p = x, s; r.width > 0 && b > t && p; p = p.parentElement) { s = getComputedStyle(p); if (p !== x && p !== document.body && p !== document.documentElement && s.overflowY !== "visible") { r = p.getBoundingClientRect(); t = Math.max(t, r.top); b = Math.min(b, r.bottom); } if (s.position === "fixed") break; } return r.width > 0 && b > t; };
  // the avatars on show (each is drawn into a canvas once its layers are loaded: that takes its time on a slow Mac)
  var avatars = function () { return [].slice.call(document.querySelectorAll("canvas[data-av]")).filter(shown); };
  var open = function () { return avatars().filter(function (c) { return !c.getAttribute("data-av-ready"); }).length; };
  // all pictures of the page are there. The avatars come one after the other, a second or two for each on a slow Mac, and the
  // iPad shows some thirty of them: as long as more get ready, there is no hurry
  var pics = async function () { await until(function () { return [].slice.call(document.images).filter(shown).every(function (x) { return x.complete; }); }, 12000); for (var n = open(), t = 0; n && t < 45000; t += 300) { await wait(300); var now = open(); if (now < n) t = 0; n = now; } await (document.fonts && document.fonts.ready); };
  var tab = async function (t) { go({ name: "stats" }); await wait(150); go({ name: "home", tab: t }); await wait(900); };
  var card = async function (id, n) { go({ name: "stats" }); await wait(150); go({ name: "learn", lessonId: id }); await wait(900); for (var i = 0; i < n; i++) { btn(T("Weiter")); await wait(450); } };
  // turned by so many degrees (a finger's way over the whole height is one full turn)
  // at once: the app lets a model glide on after a turn, a slow Mac then takes the photo somewhere on its way
  var stiff = function () { var O = window.THREE && window.THREE.OrbitControls; O && Object.defineProperty(O.prototype, "enableDamping", { configurable: true, get: function () { return false; }, set: function () {} }); };
  var turn = async function (deg, tilt) {
    var c = [].slice.call(document.querySelectorAll("canvas")).sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0]; if (!c) return; var r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = (r.height * deg) / 360, dy = (r.height * tilt) / 360;
    var ev = function (k, x, y, el) { el.dispatchEvent(new PointerEvent(k, { pointerId: 7, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, pageX: x, pageY: y, button: k === "pointermove" ? -1 : 0, buttons: k === "pointerup" ? 0 : 1 })); };
    ev("pointerdown", x, y, c); for (var i = 1; i <= 14; i++) { ev("pointermove", x + (dx * i) / 14, y + (dy * i) / 14, c); await wait(30); } ev("pointerup", x + dx, y + dy, c); await wait(900);
  };
  var V = {
    home: async function () { await tab("learn"); },
    practice: async function () { await tab("practice"); },
    atlas: async function () { await tab("atlas"); },
    profile: async function () { await tab("profile"); },
    card: async function (o) { await card(o.lesson, o.item || 0); await wait(1500);
      // made larger in the card, as with two fingers
      if (o.pinch) { var p = document.querySelector("[data-pinch]"), q = p.getBoundingClientRect(); for (var i = 0; i < o.pinch; i++) { p.dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, deltaY: -25, clientX: q.left + q.width * 0.45, clientY: q.top + q.height * 0.45, bubbles: true, cancelable: true })); await wait(300); } await wait(700); } },
    d3: async function (o) {
      var all = '[aria-label="' + T("Ganze Ansicht") + '"]'; pace = [1200, 2600, 4000][Math.min(turnNo, 2)]; less = [0, 1.5, 1][Math.min(turnNo, 2)];
      stiff(); await card(o.lesson, o.item || 0); btn(T("3D echt")); await until(function () { return document.querySelector(all); }, 90000); await more(3);
      if (o.free) { btn(T("Fokus")); await more(1); } if (o.whole) { document.querySelector(all).click(); await more(2); } for (var i = 0; i < (o.zoom || 0); i++) { btn("+"); await more(2); }
      await turn(o.deg || 0, o.tilt || 0);
      // drawn at all? (looked at right after drawing, later the picture cannot be read any more)
      seen = 0; probe = function () { var c = model(); if (c && filled(c)) seen++; }; await more(2); probe = null; if (!seen) throw "3D leer";
    },
    flash: async function (o) { var L = findLesson(o.lesson), it = L.items[o.item || 0]; go({ name: "stats" }); await wait(150); go({ name: "flash", cards: [{ item: it, lesson: L, key: L.id + "/" + it.id, box: 2 }].concat(dueCards(STATE, 11)), title: T("Fällige Wiederholungen"), color: C.gold, dark: "#C99A04", back: "home" }); await wait(1700);
      if (o.back) { document.querySelector("[data-swipe] > div:last-child").click(); await wait(1600); }
      // on the iPad there is room for the whole picture: up close, the names at its edge would be cut off
      if (o.whole && innerWidth > 700) { var w = document.querySelector("[data-whole=whole]"); w && w.click(); await wait(1200); } },
    quiz: async function (o) { var s = seed; seed = o.seed || 5; var L = findLesson(o.lesson), IT = L.items.slice(o.item || 0).concat(L.items.slice(0, o.item || 0)), Q = IT.map(function (it) { return makeQuestion(it, L, o.ask || "la-de"); }); seed = s; go({ name: "stats" }); await wait(150); go({ name: "quiz", lessonId: o.lesson, questions: Q }); await wait(1600); if (o.right) { var r = Q[0].options.filter(function (x) { return x.correct; })[0].label, b = [].slice.call(document.querySelectorAll("#ana-screen button")).filter(function (x) { return x.textContent.trim() === r; })[0]; b && b.click(); await wait(1700); } },
    fig: async function (o) { go({ name: "figure", src: o.src, sel: o.sel, from: {} }); await wait(1800); if (o.tap) { btn(o.tap); await wait(1200); scrollTo(0, 0); await wait(300); } },
    avatar: async function (o) { go({ name: "shop", tab: "Avatar" }); await wait(1500); if (o.section) { document.querySelector("[data-avsec=" + o.section + "]").click(); await wait(2600); scrollTo(0, 0); }
      // the note under the chooser speaks of prices (in Taler): Apple wants no prices in the pictures
      var note = T("Aussehen und Farben sind kostenlos. Neue Kleidung und mehr gibt es unten für Taler. Deine Freunde sehen deinen Avatar in der Rangliste."); [].slice.call(document.querySelectorAll("#ana-screen .ana-body")).forEach(function (x) { if (x.textContent === note) x.style.visibility = "hidden"; }); },
    page: async function (o) { go(o.route); await wait(1800); },
    cases: async function (o) { go({ name: "cases", cases: buildCases([CASES[o.i || 0]], 1) }); await wait(1300); if (o.right) { var c = document.querySelector("#ana-screen [data-ok='1']"); c && c.click(); await wait(1700); } },
    friend: async function (o) { go({ name: "friends" }); await until(function () { return document.querySelector("[data-board-row=friend]"); }, 15000); await wait(700); if (!o.name) return; var r = [].slice.call(document.querySelectorAll("[data-board-row=friend]")).filter(function (x) { return x.textContent.indexOf(o.name) >= 0; })[0]; r.querySelector("button").click(); await wait(1400); if (o.duo) { var d = document.querySelector("[data-duo=" + o.duo + "]"); d && d.click(); await wait(1600); } },
  };
  // on: the view on show since the page was loaded (a page that began again shows the start page, not the view)
  // view: the view the tries belong to (the next one begins with the first try again)
  var last = null, busy = false, on = null, view = ""; try { view = localStorage.getItem("shot:view") || ""; } catch (e) {}
  var base = function (n) { return String(n).replace(/~\d+$/, ""); };
  var report = async function (o, err) { window.__shot = { n: o.n, err: err }; try { await F("http://127.0.0.1:8099/ready?n=" + o.n + "&err=" + encodeURIComponent(err), { mode: "no-cors" }); } catch (e) {} };
  // a line for the Mac's log
  var note = async function (t) { try { await F("http://127.0.0.1:8099/note?t=" + encodeURIComponent(t), { mode: "no-cors" }); } catch (e) {} };
  async function show(o) {
    // the same view painted anew (hidden and shown again: that drops what was painted, in all layers, also those of the bars at
    // the top and the bottom): the photo must stay the same. Now and then the simulator leaves out a piece of the page, or
    // tears a button or the letters. The 3D model is drawn once more as well
    if (o.again && on === base(o.n)) { var r = document.getElementById("root").style; r.visibility = "hidden"; await frames(4); await wait(150); r.visibility = ""; await frames(4); if (Object.keys(later).length) { var d = drawn; nudge(); await until(function () { return drawn > d; }, 30000); } await frames(6); await wait(600); return report(o, ""); }
    if ((o.lang || "de") !== lang || (o.mode || "light") !== mode) { try { localStorage.setItem("shot:lang", o.lang || "de"); localStorage.setItem("shot:mode", o.mode || "light"); } catch (e) {} location.reload(); return new Promise(function () {}); }
    if (view !== base(o.n)) { view = base(o.n); turnNo = 0; try { localStorage.setItem("shot:view", view); localStorage.setItem("shot:try", 0); } catch (e) {} }
    pace = less = 0; seed = 4711; var err = "", t0 = RD.now();
    // should the 3D model take the whole page down with it, the next start counts as the next try
    if (o.kind === "d3") try { localStorage.setItem("shot:try", Math.min(turnNo + 1, 3)); } catch (e) {} try { await V[o.kind](o); } catch (e) { err = String(e).slice(0, 200); }
    // the model is drawn once more and then stands still
    if (o.kind === "d3") { pace = 36e5; await more(1); }
    await pics(); await wait(o.rest || 700); await frames(6); await wait(200);
    // pictures lost, or the view not as it should be: from the start with less to draw, three times at most
    var lost = avatars().filter(function (c) { return !c.getAttribute("data-av-ready") || !filled(c); }).length;
    if (lost) err += " " + lost + " Avatare leer";
    if (err) await note(o.n + ", Versuch " + (turnNo + 1) + " nach " + Math.round((RD.now() - t0) / 1000) + " s:" + err + " (von " + avatars().length + " nicht gezeichnet: " + open() + ")");
    if (err && turnNo < 3) { try { localStorage.setItem("shot:try", turnNo + 1); } catch (e) {} location.reload(); return new Promise(function () {}); }
    // figures that the app had to draw again, for the log
    var redo = window.__avLost || []; if (redo.length) await note(o.n + ": " + redo.length + " Figuren neu gezeichnet, zuerst " + redo[0]); window.__avLost = [];
    if (turnNo) err += " Versuch " + (turnNo + 1); try { localStorage.setItem("shot:try", 0); } catch (e) {} turnNo = 0; on = base(o.n);
    await report(o, err);
  }
  async function look4() { if (busy) return; busy = true; try { var r = await F("scene.json?t=" + RD.now(), { cache: "no-store" }); if (r.ok) { var o = JSON.parse(await r.text()); if (o && o.n !== last) { last = o.n; await show(o); } } } catch (e) {} busy = false; }
  addEventListener("load", async function () { await until(function () { return typeof window.__anaGo === "function"; }, 90000); await wait(600); setInterval(look4, 350); });
  window.__shotShow = show;
})();
