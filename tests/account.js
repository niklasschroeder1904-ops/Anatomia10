// a new account and the code from its mail: the field for it is there with the tap on "Konto anlegen", the code is checked as soon as
// it is complete, and then one is signed in. Then the other ways in and out: the links of the mails, pages that wait to be shown, taps on
// notifications, a session that ends or has run out. The server is played here: no mail goes out. node account.js     PIC=folder: pictures
const { LANGS, GUEST, D, open, start, check, end, pool, look, ymd, now, answer, press } = require("./lib.js");
const MAIL = "lisa.beispiel@example.org",
  PW = "geheim-123",
  CODE = "482913",
  ID = "00000000-0000-4000-8000-000000000001",
  b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the server of the accounts: what it was asked (log), and how it stands (o: code, confirmed, old: the account was there before, down: the
// paths that fail, row: the account's progress, null for none yet, dead: no answer at all, gone: the session is not
// known any more, ...)
function server(o = {}) {
  const S = { code: CODE, confirmed: !1, log: [], pw: PW, ...o },
    now = () => new Date().toISOString(),
    user = () => ({
      id: ID,
      aud: "authenticated",
      role: "authenticated",
      email: MAIL,
      phone: "",
      created_at: S.old ? "2026-12-01T10:00:00Z" : now(),
      confirmation_sent_at: now(),
      updated_at: now(),
      app_metadata: {},
      user_metadata: {},
      identities: S.taken ? [] : [{ id: ID, provider: "email" }],
    }),
    session = () => {
      const t = Math.floor(Date.now() / 1e3) + 3600;
      return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ID, exp: t, aud: "authenticated", role: "authenticated" })}.x`, token_type: "bearer", expires_in: 3600, expires_at: t, refresh_token: "r", user: user() };
    },
    bad = (status, error_code, msg) => [status, { code: status, error_code, msg }],
    answer = (path, method, body, q, rev) => {
      if (path === "/auth/v1/signup") return S.soon ? bad(429, "over_email_send_rate_limit", `For security purposes, you can only request this after ${S.soon} seconds.`) : [200, user()];
      if (path === "/auth/v1/verify") return body.token === S.code && body.email === MAIL ? [200, session()] : bad(403, "otp_expired", "Token has expired or is invalid");
      if (path === "/auth/v1/resend") return S.soon ? bad(429, "over_email_send_rate_limit", `For security purposes, you can only request this after ${S.soon} seconds.`) : [200, {}];
      if (path === "/auth/v1/token" && body.refresh_token) return S.gone ? bad(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found") : [200, session()];
      if (path === "/auth/v1/token") return body.password !== S.pw ? bad(400, "invalid_credentials", "Invalid login credentials") : S.confirmed ? [200, session()] : bad(400, "email_not_confirmed", "Email not confirmed");
      if (path === "/auth/v1/user") return [200, user()];
      if (path === "/rest/v1/profiles") {
        const p = { name: (body && body.name) || "Lisa", friend_code: "ABCD1234", public: !1, public_at: null, grp: null };
        return [200, /object/.test(q.accept || "") ? p : [p]];
      }
      // (written only on top of the version the page knows)
      if (path === "/rest/v1/progress" && "row" in S) {
        if (method === "GET") return [200, S.row ? [S.row] : []];
        if (method === "PATCH" && (!S.row || rev !== "eq." + S.row.rev)) return [200, []];
        return ((S.row = { rev: (S.row ? S.row.rev : 0) + 1, data: body.data }), [200, [{ rev: S.row.rev }]]);
      }
      return [200, []];
    };
  S.session = session;
  // the address one of its mails leads to: its link is opened (kind: signup, recovery)
  S.link = (kind) => ((t) => `#access_token=${t.access_token}&expires_in=3600&expires_at=${t.expires_at}&refresh_token=r&token_type=bearer&type=${kind}`)(session());
  S.asked = (p) => S.log.filter((x) => x.path === p);
  S.net = async (r) => {
    const u = new URL(r.request().url()),
      method = r.request().method(),
      head = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (!/supabase\.co$/.test(u.hostname) || S.off) return r.abort();
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: head });
    let body = null;
    try {
      body = r.request().postDataJSON();
    } catch {}
    S.log.push({ path: u.pathname, method, body });
    if (S.dead) return new Promise(() => {});
    await wait(S.slow || 60);
    const [status, json] = S.down && S.down.test(u.pathname) ? [500, { code: "57014", message: "canceling statement due to statement timeout" }] : answer(u.pathname, method, body, r.request().headers(), u.searchParams.get("rev"));
    await r.fulfill({ status, headers: head, contentType: "application/json", body: JSON.stringify(json) }).catch(() => {});
  };
  return S;
}
// a page with the form of a new account filled in: first, a new device (the welcome page), else a guest
async function form(b, S, o = {}) {
  const p = await open(b, { w: 390, h: 844, net: S.net, ...(o.first ? { state: null, init: () => (window.__anaFirst = 1) } : {}), ...o });
  if (o.first) await p.click('[data-welcome="up"]');
  else await p.go({ name: "account", from: "home", mode: "up" });
  await p.fill('input[name="nickname"]', "Lisa");
  await p.fill('input[name="email"]', MAIL);
  await p.fill('input[name="password"]', PW);
  return p;
}
const code = (p) =>
    p.evaluate(() => {
      const e = document.querySelector("[data-code]");
      return e && { v: e.value, focus: document.activeElement === e, auto: e.autocomplete, mode: e.inputMode, step: e.closest("[data-code-step]").dataset.codeStep };
    }),
  msg = (p) => p.evaluate(() => ((e) => (e ? [e.dataset.cloudMsg, e.textContent] : null))(document.querySelector("[data-cloud-msg]"))),
  kept = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("anatomia-code") || "null")),
  inside = (p) => p.waitForFunction(() => CLOUD.user && !document.querySelector("[data-code-step]"), null, { timeout: 8000 }).then(
    () => !0,
    () => !1,
  ),
  sent = (p) => p.waitForSelector('[data-code-step="sent"]', { timeout: 8000 });
const say = (p, t) => p.evaluate((x) => _T(x), t);

(async () => {
  const b = await start(),
    T = [];
  // the whole way on a small phone, in every language
  LANGS.forEach((ui) =>
    T.push([
      ui,
      async () => {
        const S = server({ slow: 250 }),
          p = await form(b, S, { ui, first: 1, w: 360, h: 640 });
        // the field has the keyboard with the tap itself, before the server has answered (iOS opens it only then)
        const at = await p.evaluate(() => (document.querySelector("[data-account-submit]").click(), document.activeElement && document.activeElement.id));
        check(`${ui}: the field for the code is there with the tap`, at === "one-time-code", at);
        check(`${ui}: says that the code is being sent`, (await code(p)).step === "sending", await code(p));
        await p.shot(`account-${ui}-sending`);
        await sent(p);
        const c = await code(p);
        check(`${ui}: one field, of the kind the phone's keyboard knows, still with the keyboard`, c.focus && c.auto === "one-time-code" && c.mode === "numeric" && (await p.$$("[data-code-step] input")).length === 1, c);
        check(`${ui}: says where the code went`, (await p.textContent("[data-code-step]")).includes(MAIL));
        const r = await p.evaluate(look);
        check(`${ui}: no forms or placeholders left, not too wide, nothing cut off`, !r.forms.length && r.over <= 0 && !r.cut.length, r);
        check(`${ui}: the field is in the upper half (the keyboard takes the lower one)`, (await p.evaluate(() => document.querySelector("[data-code]").getBoundingClientRect().bottom)) < 330);
        check(`${ui}: no other code for a minute`, await p.isDisabled("[data-code-again]"));
        const u = S.asked("/auth/v1/signup")[0].body;
        check(`${ui}: the mail's language goes along`, u.data.ui === ui && u.data.nickname === "Lisa", u.data);
        check(`${ui}: one tap registers once`, S.asked("/auth/v1/signup").length === 1, S.asked("/auth/v1/signup").length);
        await p.shot(`account-${ui}-code`);
        // a wrong one
        await p.fill("[data-code]", "111111");
        await p.waitForSelector('[data-cloud-msg="bad"]', { timeout: 5000 });
        const w = await code(p);
        check(`${ui}: a wrong code is said, the field is empty again and keeps the keyboard`, (await msg(p))[1] === (await say(p, "Der Code stimmt nicht oder ist abgelaufen.")) && w.v === "" && w.focus, [await msg(p), w]);
        await p.shot(`account-${ui}-wrong`);
        // the right one, as the keyboard puts it in: at once
        await p.fill("[data-code]", CODE);
        check(`${ui}: the right code signs in without another tap`, await inside(p), await msg(p));
        const v = S.asked("/auth/v1/verify").map((x) => [x.body.email, x.body.token, x.body.type].join());
        check(`${ui}: each code asked for once`, v.join(" ") === `${MAIL},111111,email ${MAIL},${CODE},email`, v);
        check(`${ui}: nothing left of the waiting, nothing changed about the account`, !(await kept(p)) && !S.asked("/auth/v1/user").length, [await kept(p), S.asked("/auth/v1/user")]);
        check(`${ui}: no errors`, !p.err.length, p.err);
        await p.ctx.close();
      },
    ]),
  );
  // the ways beside it (in German)
  const way = (name, f) => T.push([name, f]);
  way("typed by hand", async () => {
    const S = server(),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    await p.type("[data-code]", CODE, { delay: 130 });
    check("typed by hand: signed in without a tap on the button", await inside(p), await msg(p));
    check("typed by hand: asked once", S.asked("/auth/v1/verify").length === 1, S.asked("/auth/v1/verify").length);
    check("a guest sees the account, with a welcome", (await msg(p))[0] === "good" && !!(await p.$('[data-account="in"]')), await msg(p));
    await p.shot("account-welcome");
    await p.ctx.close();
  });
  way("a longer code", async () => {
    const S = server({ code: "48291377", slow: 400 }),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    // a rest after the sixth digit, longer than the app waits
    await p.type("[data-code]", "482913", { delay: 60 });
    await p.waitForTimeout(700);
    await p.type("[data-code]", "77", { delay: 60 });
    check("a code of eight digits, typed with a rest: signed in", await inside(p), [await msg(p), await code(p), S.asked("/auth/v1/verify").map((x) => x.body.token)]);
    await p.ctx.close();
  });
  way("pasted with a space", async () => {
    const S = server(),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    await p.fill("[data-code]", "482 913");
    check("pasted with a space: signed in", await inside(p), await msg(p));
    await p.ctx.close();
  });
  way("the address has an account", async () => {
    const S = server({ taken: 1 }),
      p = await form(b, S, { first: 1, w: 360, h: 640 });
    await p.evaluate(() => document.querySelector("[data-account-submit]").scrollIntoView());
    const y = await p.evaluate(() => scrollY);
    await p.click("[data-account-submit]");
    await p.waitForSelector('[data-account-form="up"] [data-cloud-msg="bad"]', { timeout: 5000 });
    const q = await p.evaluate(() => [scrollY, document.querySelector('input[name="email"]').value, document.querySelector('input[name="password"]').value.length, document.querySelector("[data-cloud-msg]").getBoundingClientRect().top]);
    check("the address has an account already: back in the form, where it was, with the reason", y > 0 && Math.abs(q[0] - y) < 80 && q[1] === MAIL && q[2] === PW.length && q[3] > 0 && q[3] < 640, [y, q]);
    check("the address has an account already: nothing waits for a code", !(await kept(p)));
    await p.ctx.close();
  });
  way("registered twice", async () => {
    const S = server({ soon: 37 }),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    const n = +((await p.textContent("[data-code-again]")).match(/\d+/) || [0])[0];
    check("registered twice within a minute: the code from before counts, the next one in 37 seconds", n > 30 && n <= 37, n);
    await p.fill("[data-code]", CODE);
    await inside(p);
    await p.waitForTimeout(600);
    const a = S.asked("/auth/v1/user")[0],
      c = S.asked("/rest/v1/profiles").find((x) => x.method === "PATCH");
    check("registered twice: the password and the name typed last count", a && a.body.password === PW && c && c.body.name === "Lisa" && c.body.public === !1, [a, c]);
    await p.ctx.close();
  });
  way("registered long ago", async () => {
    const S = server({ old: 1 }),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    await p.fill("[data-code]", CODE);
    await inside(p);
    await p.waitForTimeout(600);
    check("registered long ago, never confirmed: the password typed now counts", (S.asked("/auth/v1/user")[0] || { body: {} }).body.password === PW, S.log.map((x) => x.path));
    await p.ctx.close();
  });
  way("signing in, not confirmed", async () => {
    const S = server(),
      p = await open(b, { net: S.net });
    await p.go({ name: "account", from: "home", mode: "in" });
    await p.fill('input[name="email"]', MAIL);
    await p.fill('input[name="password"]', PW);
    await p.click("[data-account-submit]");
    await sent(p);
    check("signing in without ever having confirmed: a new code goes out, and the page says why", S.asked("/auth/v1/resend").length === 1 && (await p.textContent("[data-code-step]")).includes("noch nicht bestätigt"), S.log.map((x) => x.path));
    check("signing in without ever having confirmed: the field has the keyboard", (await code(p)).focus);
    await p.shot("account-late");
    await p.fill("[data-code]", CODE);
    check("signing in without ever having confirmed: signed in with the code", await inside(p), await msg(p));
    await p.ctx.close();
  });
  way("a wrong password", async () => {
    const S = server({ pw: "anders-123" }),
      p = await open(b, { net: S.net });
    await p.go({ name: "account", from: "home", mode: "in" });
    await p.fill('input[name="email"]', MAIL);
    await p.fill('input[name="password"]', PW);
    await p.click("[data-account-submit]");
    await p.waitForSelector('[data-cloud-msg="bad"]', { timeout: 5000 });
    check("a wrong password stays what it was", (await msg(p))[1] === "E-Mail oder Passwort stimmt nicht." && !(await p.$("[data-code-step]")) && !S.asked("/auth/v1/resend").length, await msg(p));
    await p.ctx.close();
  });
  [1, 0].forEach((first) =>
    way(first ? "put away, a new device" : "put away, a guest", async () => {
      const S = server(),
        who = first ? "a new device" : "a guest",
        p = await form(b, S, { first });
      await p.click("[data-account-submit]");
      await sent(p);
      const known = !!(await p.$("[data-code-sign]"));
      await p.home();
      const c = await p.waitForSelector('[data-code-step="sent"]', { timeout: 8000 }).then(
        () => code(p),
        () => null,
      );
      check(`the app was put away (${who}): the field is there again, for the same address`, c && (await p.textContent("[data-code-step]")).includes(MAIL), c);
      // (tapped the link meanwhile: the app cannot sign in by itself any more)
      check(`the app was put away (${who}): a way to signing in, which is not there as long as the password is known`, !!(await p.$("[data-code-sign]")) && !known, known);
      check(`the app was put away (${who}): the password is kept nowhere`, !(await p.evaluate((w) => JSON.stringify({ ...localStorage, ...sessionStorage }).includes(w), PW)));
      await p.fill("[data-code]", CODE);
      check(`the app was put away (${who}): the code still signs in`, await inside(p), await msg(p));
      await p.ctx.close();
      // another address after all: then nothing waits any more
      const q = await form(b, server(), { first });
      await q.click("[data-account-submit]");
      await sent(q);
      await q.click("[data-code-other]");
      check(`another address (${who}): back in the form, as it was filled in`, (await q.inputValue('[data-account-form="up"] input[name="email"]')) === MAIL);
      await q.home();
      await q.waitForTimeout(900);
      check(`another address (${who}): the next start is an ordinary one`, !(await q.$("[data-code-step]")) && !(await kept(q)));
      await q.ctx.close();
    }),
  );
  way("signing in instead", async () => {
    const S = server({ confirmed: !0 }),
      p = await open(b, { net: S.net, init: (m) => localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() - 2 * 6e4 })), arg: MAIL });
    await sent(p);
    await p.click("[data-code-sign]");
    check("confirmed with the link, the app was put away: on to signing in, the address is there", (await p.inputValue('[data-account-form="in"] input[name="email"]')) === MAIL && !(await kept(p)));
    await p.fill('input[name="password"]', PW);
    await p.click("[data-account-submit]");
    check("confirmed with the link, the app was put away: signed in", await inside(p), await msg(p));
    await p.ctx.close();
  });
  [1, 0].forEach((good) =>
    way(good ? "the link opens the app here" : "an old link opens the app here", async () => {
      const S = server({ confirmed: !0 }),
        p = await open(b, {
          net: S.net,
          init: ([m, h]) => {
            if (location.hash || localStorage.getItem("anatomia-code")) return;
            (localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() })), history.replaceState(null, "", h));
          },
          arg: [MAIL, good ? `#access_token=${S.session().access_token}&expires_in=3600&expires_at=${S.session().expires_at}&refresh_token=r&token_type=bearer&type=signup` : "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"],
        });
      const m = await p.waitForSelector("[data-cloud-msg]", { timeout: 8000 }).then(
        () => msg(p),
        () => null,
      );
      good && (await p.waitForSelector('[data-account="in"]', { timeout: 8000 }).catch(() => {}));
      await p.waitForTimeout(500);
      check(good ? "the link opens the app in the same browser: the account with the welcome, not the field for the code" : "an old link opens the app in the same browser: says so above the form for signing in", m && m[0] === (good ? "good" : "bad") && !(await p.$("[data-code-step]")) && !!(await p.$(good ? '[data-account="in"]' : '[data-account-form="in"]')), [m, S.log.map((x) => x.path)]);
      good && check("the link opens the app in the same browser: nothing waits for a code any more", !(await kept(p)));
      await p.ctx.close();
    }),
  );
  way("kept too long", async () => {
    const S = server(),
      p = await open(b, { net: S.net, init: (m) => localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() - 61 * 6e4 })), arg: MAIL });
    await p.waitForTimeout(700);
    check("after an hour the code no longer counts: an ordinary start", !(await p.$("[data-code-step]")));
    await p.ctx.close();
  });
  way("another code", async () => {
    const S = server(),
      p = await open(b, { net: S.net, init: (m) => localStorage.getItem("anatomia-code") || localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() - 2 * 6e4 })), arg: MAIL });
    await sent(p);
    check("after a minute another code can be sent", !(await p.isDisabled("[data-code-again]")));
    await p.click("[data-code-again]");
    await p.waitForSelector('[data-cloud-msg="good"]', { timeout: 5000 });
    check("another code: asked for once, said, and the minute starts again", S.asked("/auth/v1/resend").length === 1 && (await msg(p))[1] === "Der neue Code ist unterwegs. Der alte gilt nicht mehr." && (await p.isDisabled("[data-code-again]")), await msg(p));
    check("another code: the field has the keyboard again", (await code(p)).focus, await code(p));
    await p.shot("account-again");
    await p.ctx.close();
  });
  way("the link instead", async () => {
    const S = server(),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForTimeout(400);
    check("back from the mail without having tapped the link: the field stays, no message", (await code(p)).v === "" && !(await msg(p)), await msg(p));
    // tapped (it opens in the browser): the account is confirmed
    S.confirmed = !0;
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    check("the link in the mail was tapped: back in the app one is signed in, with the welcome", (await inside(p)) && ((await msg(p)) || [])[0] === "good", [await msg(p), S.log.map((x) => x.path)]);
    await p.ctx.close();
  });
  way("a mail scanner", async () => {
    const S = server({ code: "nie", confirmed: !0 }),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    await p.fill("[data-code]", CODE);
    check("a mail scanner has opened the link, the code is used up: signed in all the same", await inside(p), await msg(p));
    await p.ctx.close();
  });
  way("no connection", async () => {
    const S = server(),
      p = await form(b, S);
    await p.click("[data-account-submit]");
    await sent(p);
    S.off = !0;
    await p.fill("[data-code]", CODE);
    await p.waitForSelector('[data-cloud-msg="bad"]', { timeout: 9000 });
    check("no connection: said so, the code stays", (await msg(p))[1] === "Keine Verbindung. Bitte prüfe dein Internet." && (await code(p)).v === CODE, [await msg(p), await code(p)]);
    S.off = !1;
    await p.click("[data-code-submit]");
    check("no connection: with it back, the button does it", await inside(p), await msg(p));
    await p.ctx.close();
  });
  // signed out on a device where a page waits to be shown (it comes instead of the menu): not in place of the welcome page, where it took
  // the way to the forms away. It comes once one is in, or goes on as a guest
  const chest = `s/${ymd(1)}/1/5`,
    days = (...n) => Object.fromEntries(n.map((k) => [ymd(k), 40])),
    AWAY = {
      "a Serien-Schutz": ["iced", { lastDay: ymd(2), freezes: 1, log: days(2, 3, 4) }],
      "a new level": ["level", { lastDay: ymd(1), levelNote: 5, log: days(1, 2, 3) }],
      "a chest": ["chest", { lastDay: ymd(1), chests: { [chest]: 0 }, chestNote: [chest], log: days(1, 2, 3) }],
    },
    away = (S, more, init) =>
      open(b, { net: S.net, state: { needAccount: 1, tut: 1, level: "alle", xp: 1234, coins: 300, streak: 3, bestStreak: 9, ...more }, init: init || (() => (window.__anaFirst = window.__anaFlame = 1)), arg: typeof init === "string" ? void 0 : MAIL }),
    shown = (p) => p.waitForSelector("[data-scene]", { timeout: 15000 }).then((e) => e.getAttribute("data-scene"), () => "");
  Object.entries(AWAY).forEach(([what, [id, more]]) =>
    way(`${what} waits, signing in`, async () => {
      const S = server({ confirmed: !0 }),
        p = await away(S, more);
      await p.waitForSelector("[data-welcome]");
      await p.waitForTimeout(600);
      check(`signed out, ${what} waits: the welcome page`, !(await p.$("[data-scene]")));
      await p.click('[data-welcome="up"]');
      check(`signed out, ${what} waits: the form of a new account opens`, !!(await p.waitForSelector('[data-account-form="up"]', { timeout: 3000 }).catch(() => null)));
      await p.home();
      await p.click('[data-welcome="in"]');
      check(`signed out, ${what} waits: the form for signing in opens`, !!(await p.waitForSelector('[data-account-form="in"]', { timeout: 3000 }).catch(() => null)));
      await p.waitForTimeout(600);
      await p.fill('input[name="email"]', MAIL);
      await p.fill('input[name="password"]', PW);
      await p.click("[data-account-submit]");
      check(`signed out, ${what} waits: signed in`, await inside(p), await msg(p));
      const at = await shown(p);
      check(`signed out, ${what} waits: its page comes then`, at.startsWith(id), at);
      check(`signed out, ${what} waits: no errors`, !p.err.length, p.err);
      await p.ctx.close();
    }),
  );
  way("a page waits, and a new account for its code", async () => {
    const S = server(),
      p = await away(S, AWAY["a Serien-Schutz"][1], (m) => {
        window.__anaFirst = window.__anaFlame = 1;
        sessionStorage.getItem("__code") || (sessionStorage.setItem("__code", 1), localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() - 2 * 6e4 })));
      });
    check("a new account waits for its code, and a page to be shown: the field for the code", !!(await sent(p).catch(() => null)));
    await p.fill("[data-code]", CODE);
    check("a new account waits for its code, and a page to be shown: signed in", await inside(p), await msg(p));
    check("a new account waits for its code, and a page to be shown: it comes then", (await shown(p)).startsWith("iced"));
    await p.ctx.close();
  });
  way("a page waits, on as a guest", async () => {
    const p = await away(server(), AWAY["a Serien-Schutz"][1]);
    await p.click('[data-welcome="guest"]');
    check("signed out, a page waits, on as a guest: it comes", (await shown(p)).startsWith("iced"));
    await p.ctx.close();
  });
  // a new device: after the code the account's progress is waited for once, then comes the introduction. (The menu came up in between and had
  // it agreed again, which put the waiting page back in its place: a few times, and for ever when the server had trouble with the rankings)
  const ROAD = () => {
    window.__road = [];
    const q = (x) => document.querySelector(x),
      f = () => {
        const at = q("[data-code-step]") ? "code" : q("[data-tut]") ? "introduction" : q('[data-tabbar]:not([data-tabbar="off"])') ? "menu" : q("[data-learn-step],[data-lesson]") ? "lesson" : "wait";
        (at !== window.__road[window.__road.length - 1] && window.__road.push(at), requestAnimationFrame(f));
      };
    f();
  };
  [
    ["a new device", {}],
    ["a new device, the rankings fail", { down: /\/rpc\// }],
  ].forEach(([what, o]) =>
    way(what, async () => {
      const S = server({ slow: 120, ...o }),
        p = await form(b, S, { first: 1 });
      await p.click("[data-account-submit]");
      await sent(p);
      await p.evaluate(ROAD);
      await p.fill("[data-code]", CODE);
      await p.waitForSelector("[data-tut]", { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const road = await p.evaluate(() => window.__road.join(" > ")),
        n = S.log.filter((x) => /^\/rest\//.test(x.path)).length;
      check(`${what}: after the code the waiting page once, then the introduction`, road === "code > wait > introduction", road);
      check(`${what}: the server is not asked on and on`, n < 30, n);
      check(`${what}: no errors`, !p.err.length, p.err);
      await p.ctx.close();
    }),
  );
  way("a new device, the progress does not come", async () => {
    const S = server({ down: /\/progress$/ }),
      p = await form(b, S, { first: 1 });
    await p.click("[data-account-submit]");
    await sent(p);
    await p.evaluate(ROAD);
    await p.fill("[data-code]", CODE);
    await p.waitForFunction(() => window.__road.includes("menu"), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(2000);
    const road = await p.evaluate(() => window.__road.join(" > "));
    check("the account's progress does not come: the menu, and it stays", road === "code > wait > menu", road);
    // a lesson meanwhile, and the server works again: not out of it
    await p.go({ name: "learn", lessonId: "gl-lage" });
    S.down = null;
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.waitForFunction(() => CLOUD.met > 1, null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(500);
    check("the account's progress comes later: a lesson goes on", !(await p.$("[data-tut]")) && (await p.evaluate(() => CLOUD.met)) === 2, await p.evaluate(() => [CLOUD.met, CLOUD.status]));
    await p.go({ name: "home", tab: "learn" });
    check("the account's progress comes later: the introduction in place of the menu", !!(await p.$("[data-tut]")));
    await p.ctx.close();
  });
  // ---- a guest who has done the introduction (a figure, a plan, bought something with the present) makes an account, and taps the link in the
  // mail instead of typing the code: it opens in the browser, which is a new device with nothing in it
  const INTRO = { needAccount: 0, guest: { d: D }, tut: 1, tutGift: 150, figOk: 1, coins: 30, xp: 0, freezes: 1, iceGift: 1, level: "alle", avBody: "w", avSkin: "s5", owned: ["av-top-red"], plan: { ex: ymd(-60) }, remindAsk: 1 },
    first = () => (window.__anaFirst = window.__anaFlame = 1),
    // an address that is there only at the first start, as after a tap on a link
    byLink = (h) => `window.__anaFirst = window.__anaFlame = 1; sessionStorage.getItem("__link") || (sessionStorage.setItem("__link", "1"), history.replaceState(null, "", location.pathname + ${JSON.stringify(h)}))`,
    saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("ana:anatomia-v1") || "{}")),
    gifts = (s) => [s.coins, s.freezes, s.tutGift, !!s.iceGift, s.avBody, (s.owned || []).join("+"), !!(s.plan && s.plan.ex)].join(),
    agreed = (p) => p.waitForFunction(() => CLOUD.user && CLOUD.met > 1 && !CLOUD.busy && !CLOUD.again, null, { timeout: 15000 }).then(() => !0, () => !1),
    at = (p) => p.evaluate(() => (document.querySelector("[data-welcome]") ? "welcome" : document.querySelector("[data-code-step]") ? "code" : document.querySelector("[data-tut]") ? "introduction" : document.querySelector("[data-scene]") ? "waiting page" : REM.at)),
    // the page one is on once it is this one, or what there is instead after eight seconds; what it says, in the same way
    till = async (p, want, f = at) => {
      for (let i = 0; i < 40 && JSON.stringify(await f(p)) !== JSON.stringify(want); i++) await p.waitForTimeout(200);
      return f(p);
    },
    says = async (p, text, how = "good") => ((await till(p, [how, text], msg)) || [])[1] === text,
    // the arrow back
    back = (p) => p.evaluate(() => ([...document.querySelectorAll("button")].find((x) => /^Zurück/.test(x.getAttribute("aria-label") || "")).click(), new Promise((f) => setTimeout(f, 500)))),
    // a page that waited to be seen is left (a tap jumps to its end, the next one goes on)
    past = async (p) => {
      for (let i = 0; i < 25 && (await p.$("[data-scene]")); i++) {
        await p.evaluate(() => (document.querySelector("[data-scene-go]") || document.body).click());
        await p.waitForTimeout(350);
      }
    };
  way("the introduction as a guest, then the link", async () => {
    const n = "a guest after the introduction, the link in the mail",
      S = server({ row: null }),
      p = await form(b, S, { state: INTRO, init: first });
    await p.click("[data-account-submit]");
    await sent(p);
    S.confirmed = !0;
    const w = await open(b, { state: null, net: S.net, init: byLink(S.link("signup")) });
    check(`${n}: the browser signs in, with nothing in the account yet`, (await agreed(w)) && S.row && !S.row.data.tut && !S.row.data.coins, S.row);
    await w.ctx.close();
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    check(`${n}: back in the app one is signed in`, (await inside(p)) && (await agreed(p)), await msg(p));
    const want = "30,1,150,true,w,av-top-red,true";
    check(`${n}: figure, plan, what was bought and the presents are still there`, gifts(await saved(p)) === want && gifts(S.row.data) === want, [gifts(await saved(p)), gifts(S.row.data)]);
    check(`${n}: no second introduction`, (await at(p)) === "account", await at(p));
    await p.ctx.close();
  });
  way("the introduction on both sides", async () => {
    // the introduction was gone through in the browser, too: its present counts once
    const there = { xp: 0, coins: 150, tut: 1, tutGift: 150, freezes: 1, iceGift: 1, level: "alle", avBody: "m" },
      S = server({ confirmed: !0, row: { rev: 2, data: there } }),
      p = await open(b, { state: INTRO, net: S.net, init: first });
    await p.go({ name: "account", from: "home", mode: "in" });
    await p.fill('input[name="email"]', MAIL);
    await p.fill('input[name="password"]', PW);
    await p.click("[data-account-submit]");
    check("the introduction on both sides: signed in", await agreed(p), await msg(p));
    const s = await saved(p);
    check("the introduction on both sides: the presents count once", [s.coins, s.freezes, S.row.data.coins, S.row.data.freezes].join() === "30,1,30,1" && (s.owned || []).includes("av-top-red"), [gifts(s), gifts(S.row.data)]);
    await p.ctx.close();
    // and a new device takes what was chosen there
    const X = server({ confirmed: !0, row: { rev: 2, data: there } }),
      q = await open(b, { state: null, net: X.net, init: first });
    await q.click('[data-welcome="in"]');
    await q.fill('input[name="email"]', MAIL);
    await q.fill('input[name="password"]', PW);
    await q.click("[data-account-submit]");
    await agreed(q);
    const there2 = await till(q, "home"),
      z = await saved(q);
    check("the introduction only in the account: a new device takes it, figure and presents", [z.coins, z.freezes, z.avBody, z.tut].join() === "150,1,m,1" && there2 === "home", [gifts(z), there2]);
    await q.ctx.close();
  });
  // ---- the links of the other mails
  way("a new password", async () => {
    const n = "a new password, nothing learnt yet",
      S = server({ confirmed: !0, row: { rev: 1, data: {} } }),
      p = await open(b, { state: null, net: S.net, init: byLink(S.link("recovery")) });
    await p.waitForSelector("[data-new-pw]", { timeout: 9000 }).catch(() => {});
    await agreed(p);
    await p.waitForTimeout(700);
    check(`${n}: the form for it stays`, !!(await p.$("[data-new-pw]")) && (await at(p)) === "account", await at(p));
    await p.fill("[data-new-pw] input", "ganz-neu-123").catch(() => {});
    await press(p, "Passwort speichern");
    const NEW = "Dein neues Passwort ist gespeichert.";
    await says(p, NEW);
    await p.waitForTimeout(700);
    check(`${n}: it is saved, and says so`, (((S.asked("/auth/v1/user").find((x) => x.method === "PUT") || {}).body || {}).password || "") === "ganz-neu-123" && (await says(p, NEW)), [await msg(p), await at(p)]);
    await back(p);
    await p.go({ name: "home", tab: "learn" });
    check(`${n}: the introduction comes after that`, (await till(p, "introduction")) === "introduction", await at(p));
    await p.ctx.close();
  });
  // the phone is back online while the link is being checked (it works only once), and a session from before has run out
  way("a new password, online again meanwhile", async () => {
    const n = "a new password, and the phone is back online while the link is checked",
      S = server({ confirmed: !0, slow: 2500 }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 }, net: S.net, stay: 1, init: `localStorage.getItem("anatomia-auth") || localStorage.setItem("anatomia-auth", ${JSON.stringify(ran(S))}); ${byLink(S.link("recovery"))}` });
    await p.home();
    for (let i = 0; i < 300 && !S.asked("/auth/v1/user").length; i++) await p.waitForTimeout(20);
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    S.slow = 60;
    check(`${n}: its field comes`, !!(await p.waitForSelector("[data-new-pw]", { timeout: 9000 }).catch(() => null)), [await at(p), await p.evaluate(() => [!!CLOUD.user, CLOUD.recovery, location.hash.length])]);
    await p.ctx.close();
  });
  way("a new password, and a page waits", async () => {
    const n = "a new password while a new level waits to be shown",
      S = server({ confirmed: !0 }),
      p = await away(S, AWAY["a new level"][1], byLink(S.link("recovery")));
    check(`${n}: the page comes`, (await shown(p)).startsWith("level"));
    await p.waitForFunction(() => CLOUD.recovery, null, { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(600);
    check(`${n}: it stays`, !!(await p.$("[data-scene]")), await at(p));
    await past(p);
    check(`${n}: then the form`, !!(await p.waitForSelector("[data-new-pw]", { timeout: 5000 }).catch(() => null)), await at(p));
    await p.ctx.close();
  });
  way("a used-up link, nobody signed in", async () => {
    const n = "a used-up link, nobody signed in",
      S = server({ confirmed: !0 }),
      p = await open(b, { state: null, net: S.net, init: byLink("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired") });
    await p.waitForSelector('[data-cloud-msg="bad"]', { timeout: 9000 }).catch(() => {});
    check(`${n}: says so, above the form for signing in`, /abgelaufen/.test(((await msg(p)) || [])[1]) && !!(await p.$('[data-account-form="in"]')), await msg(p));
    await back(p);
    check(`${n}: the arrow leads to the welcome page`, (await till(p, "welcome")) === "welcome", [await at(p), await p.evaluate(() => location.hash)]);
    await p.home();
    check(`${n}: the next start is an ordinary one`, (await till(p, "welcome")) === "welcome" && !(await p.$("[data-cloud-msg]")), await at(p));
    await p.ctx.close();
  });
  // ---- taps on a notification or the widget (the iPhone app calls __anaOpen a moment after the start)
  way("a notification while a page waits", async () => {
    const n = "a tap on a notification, a Serien-Schutz was used",
      p = await away(server(), { needAccount: 0, guest: GUEST.guest, ...AWAY["a Serien-Schutz"][1] });
    await shown(p);
    await p.evaluate(() => window.__anaOpen("lesson"));
    await p.waitForTimeout(900);
    check(`${n}: its page is not taken away`, (await at(p)) === "waiting page", await at(p));
    await past(p);
    check(`${n}: then comes what the notification leads to`, (await till(p, "learn")) === "learn", await at(p));
    await p.ctx.close();
  });
  way("a notification, who it opens something for", async () => {
    const OLD = { ...GUEST, tut: void 0, remindAsk: 1 },
      to = async (what, state, k, want, more) => {
        const p = await open(b, { state, net: server().net, init: first });
        await p.waitForTimeout(500);
        await p.evaluate((x) => window.__anaOpen(x), k);
        await p.waitForTimeout(400);
        check(`a tap on a notification (${k}), ${what}: ${want}`, (await till(p, want)) === want, await at(p));
        await p.ctx.close();
      };
    await to("learnt with a version before the introduction", OLD, "stats", "stats");
    await to("learnt with a version before the introduction", OLD, "lesson", "learn");
    await to("the introduction still to come", { needAccount: 0, guest: { d: D }, xp: 0, coins: 0, freezes: 1, iceGift: 1, level: "alle" }, "stats", "introduction");
    await to("signed out", { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 }, "lesson", "welcome");
  });
  way("a notification while the code is waited for", async () => {
    const n = "a tap on a notification while a code is waited for",
      S = server(),
      p = await form(b, S, { init: first });
    await p.click("[data-account-submit]");
    await sent(p);
    await p.evaluate(() => window.__anaOpen("stats"));
    check(`${n}: it opens`, (await till(p, "stats")) === "stats", await at(p));
    await p.go({ name: "account" });
    const field = await sent(p).then(() => !0, () => !1);
    check(`${n}: the account's page has the field for the code again`, field && (await p.textContent("[data-code-step]")).includes(MAIL), await at(p));
    field && (await p.fill("[data-code]", CODE));
    check(`${n}: and it still signs in`, await inside(p), await msg(p));
    await p.ctx.close();
  });
  way("a page waits for a guest, and the code", async () => {
    const S = server(),
      p = await away(S, { needAccount: 0, guest: GUEST.guest, ...AWAY["a new level"][1] }, (m) => {
        window.__anaFirst = window.__anaFlame = 1;
        sessionStorage.getItem("__code") || (sessionStorage.setItem("__code", 1), localStorage.setItem("anatomia-code", JSON.stringify({ e: m, t: Date.now() - 2 * 6e4 })));
      });
    check("a guest's new account waits for its code, and a page to be shown: the field for the code", !!(await sent(p).then(() => !0, () => !1)));
    check("a guest's new account waits for its code, and a page to be shown: that is still to come", (await saved(p)).levelNote === 5, (await saved(p)).levelNote);
    await p.fill("[data-code]", CODE);
    await inside(p);
    await p.go({ name: "home", tab: "learn" });
    check("a guest's new account waits for its code, and a page to be shown: it comes then", (await shown(p)).startsWith("level"));
    await p.ctx.close();
  });
  way("an invitation before the introduction", async () => {
    const p = await open(b, { state: { needAccount: 0, guest: { d: D }, xp: 0, coins: 0, freezes: 1, iceGift: 1, level: "alle" }, net: server().net, init: first, stay: 1 });
    await p.home("?freund=ABCD2345");
    await p.click('[data-friends-login="up"]');
    await p.waitForSelector('[data-account-form="up"]', { timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(500);
    check("a friend's invitation before the introduction: the button opens the form", !!(await p.$('[data-account-form="up"]')) && (await at(p)) === "account", await at(p));
    await p.ctx.close();
  });
  // ---- the library of the accounts did not come when the form was opened (a moment without a connection)
  ["up", "in"].forEach((how) =>
    way(`the library late, ${how}`, async () => {
      const n = `no connection when the form was opened, then ${how === "up" ? "a new account" : "signing in"}`,
        S = server({ confirmed: how === "in" }),
        p = await open(b, { state: null, net: S.net, init: first, stay: 1 });
      let gone = !0;
      await p.ctx.route(/\/supabase\.js/, (r) => (gone ? r.abort() : r.continue()));
      await p.home();
      await p.click(`[data-welcome="${how}"]`);
      await p.waitForSelector('[data-cloud-msg="bad"]', { timeout: 5000 });
      gone = !1;
      how === "up" && (await p.fill('input[name="nickname"]', "Lisa"));
      await p.fill('input[name="email"]', MAIL);
      await p.fill('input[name="password"]', PW);
      await p.click("[data-account-submit]");
      how === "up" && (await sent(p), await p.fill("[data-code]", CODE));
      check(`${n}: signed in`, await inside(p), [await msg(p), await at(p)]);
      check(`${n}: and on to the introduction`, !!(await p.waitForSelector("[data-tut]", { timeout: 8000 }).catch(() => null)), await at(p));
      await p.ctx.close();
    }),
  );
  // ---- the account deleted: where its page goes with it, the next one says so
  way("deleted right after it was made", async () => {
    const S = server(),
      p = await form(b, S);
    p.on("dialog", (d) => d.accept());
    await p.click("[data-account-submit]");
    await sent(p);
    await p.fill("[data-code]", CODE);
    await inside(p);
    await p.click('[data-delete-account="1"]');
    await p.waitForFunction(() => !CLOUD.user, null, { timeout: 8000 });
    check("an account deleted right after it was made: says so, and asks for no code", (await says(p, "Dein Konto ist gelöscht.")) && !(await p.$("[data-code-step]")), [await msg(p), await at(p)]);
    await p.ctx.close();
  });
  way("deleted in the settings", async () => {
    const S = server({ confirmed: !0 }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1 }, net: S.net, init: byLink(S.link("signup")) });
    p.on("dialog", (d) => d.accept());
    await agreed(p);
    await p.go({ name: "settings" });
    await p.click('[data-delete-account="settings"]');
    await p.waitForFunction(() => !CLOUD.user, null, { timeout: 8000 });
    check("an account deleted in the settings: the welcome page says so", (await till(p, "welcome")) === "welcome" && (await says(p, "Dein Konto ist gelöscht.")), [await msg(p), await at(p)]);
    const r = await p.evaluate(look);
    check("an account deleted in the settings: nothing cut off", !r.cut.length && r.over <= 0, r);
    await p.click('[data-welcome="guest"]');
    await p.go({ name: "account" });
    check("an account deleted in the settings: said once", !(await msg(p)), await msg(p));
    await p.ctx.close();
  });
  // ---- signed out in another tab in the middle of a round: it goes on to its end, then the welcome page comes
  way("signed out in the middle of a round", async () => {
    const n = "signed out in another tab in the middle of a round",
      S = server({ confirmed: !0 }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1, autoSay: !1 }, net: S.net, init: byLink(S.link("signup")) });
    await agreed(p);
    await p.evaluate(() => window.__anaQuiz("gl-lage"));
    await p.waitForFunction(now, null, { timeout: 8000 });
    const q = await p.ctx.newPage();
    await q.addInitScript("window.__anaTest = 1");
    await q.goto(p.url());
    await q.waitForFunction(() => typeof window.__anaGo === "function" && CLOUD.user, null, { timeout: 20000 });
    await q.evaluate(() => cloudSignOut());
    await p.waitForFunction(() => !CLOUD.user, null, { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(500);
    check(`${n}: the questions stay`, !(await p.evaluate(() => CLOUD.user)) && !!(await p.evaluate(now)) && (await at(p)) === "quiz", await at(p));
    for (let i = 0, x; i < 90 && (x = await p.evaluate(now)); i++) {
      if (!(await press(p, "Weiter", "Fertig", "Ergebnis ansehen"))) await answer(p, x, !0);
      await p.waitForTimeout(110);
    }
    check(`${n}: its result is shown`, (await till(p, "result")) === "result", await at(p));
    await p.waitForTimeout(600);
    await press(p, "Zur Übersicht", "Weiter");
    await p.waitForTimeout(700);
    await past(p);
    const home = await till(p, "welcome");
    check(`${n}: then the welcome page`, home === "welcome", home);
    home === "welcome" && (await p.click('[data-welcome="in"]'));
    check(`${n}: the first tap there opens the form`, !!(await p.waitForSelector('[data-account-form="in"]', { timeout: 3000 }).catch(() => null)), await at(p));
    await p.ctx.close();
  });
  // ---- signed in, but the session has run out since, and there is no connection to renew it
  way("a run-out session, no connection", async () => {
    const n = "started without a connection, the session has run out",
      S = server({ confirmed: !0 }),
      t = { ...S.session(), expires_at: Math.floor(Date.now() / 1e3) - 60, expires_in: 0 };
    S.off = !0;
    const p = await open(b, {
        state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 },
        net: S.net,
        init: (x) => {
          window.__anaFirst = window.__anaFlame = 1;
          window.__off = !0;
          Object.defineProperty(navigator, "onLine", { get: () => !window.__off });
          localStorage.getItem("anatomia-auth") || localStorage.setItem("anatomia-auth", x);
        },
        arg: JSON.stringify(t),
      });
    check(`${n}: the menu, as always`, (await till(p, "home")) === "home", await at(p));
    await p.go({ name: "settings" });
    check(`${n}: the settings name the account`, (await p.textContent("[data-account-card]")).includes("Dein Konto") && !!(await p.$('[data-account-card="off"]')), await p.textContent("[data-account-card]"));
    await p.go({ name: "account" });
    check(`${n}: the account's page says that there is no connection, without a form for another one`, (await says(p, "Keine Verbindung. Bitte prüfe dein Internet.", "bad")) && !(await p.$("[data-account-form]")), await msg(p));
    S.off = !1;
    await p.evaluate(() => ((window.__off = !1), window.dispatchEvent(new Event("online")), document.dispatchEvent(new Event("visibilitychange"))));
    check(`${n}: signed in again by itself once it is back`, !!(await p.waitForSelector('[data-account="in"]', { timeout: 20000 }).catch(() => null)), [await msg(p), await p.evaluate(() => [!!CLOUD.user, CLOUD.status])]);
    await p.ctx.close();
  });
  // (the long waits of the app and of the accounts' library ten times as fast)
  const fast = "{ const T = window.setTimeout; window.setTimeout = (f, ms, ...a) => T(f, ms >= 200 ? ms / 10 : ms, ...a); }",
    // signed in with a session that has run out
    ran = (S) => JSON.stringify({ ...S.session(), expires_at: Math.floor(Date.now() / 1e3) - 60, expires_in: 0 });
  // ... or there is one that leads nowhere, and the phone does not notice: the library gives up after half a minute, and then rests for a
  // minute. By hand, or when the phone reports the connection, it goes at once
  ["by hand", "by itself"].forEach((how) =>
    way(`a dead connection, ${how}`, async () => {
      const n = `a run-out session and a dead connection, on again ${how}`,
        S = server({ confirmed: !0, off: !0 }),
        p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 }, net: S.net, init: `${fast}; window.__anaFirst = window.__anaFlame = 1; localStorage.getItem("anatomia-auth") || localStorage.setItem("anatomia-auth", ${JSON.stringify(ran(S))})` }),
        again = '[data-account-again="1"]';
      await p.go({ name: "account" });
      check(`${n}: the account's page says so, with a way to try again`, !!(await p.waitForSelector(again, { timeout: 15000 }).catch(() => null)) && (await says(p, "Keine Verbindung. Bitte prüfe dein Internet.", "bad")), [await msg(p), await p.evaluate(() => CLOUD.status)]);
      if (how === "by hand") {
        await p.click(again, { timeout: 2000 }).catch(() => {});
        await p.waitForTimeout(150);
        const busy = !!(await p.$('[data-account="wait"]'));
        check(`${n}: still none: it says so once more`, busy && !!(await p.waitForSelector(again, { timeout: 5000 }).catch(() => null)) && (await msg(p))[0] === "bad", [busy, await msg(p)]);
      }
      S.off = !1;
      await (how === "by hand" ? p.click(again, { timeout: 2000 }).catch(() => {}) : p.evaluate(() => window.dispatchEvent(new Event("online"))));
      check(`${n}: signed in at once`, !!(await p.waitForSelector('[data-account="in"]', { timeout: 4000 }).catch(() => null)) && !(await msg(p)), [await msg(p), await p.evaluate(() => [!!CLOUD.user, CLOUD.status])]);
      await p.ctx.close();
    }),
  );
  // ... and back to a server that does not know the session any more (a new password was chosen elsewhere): that is no missing connection
  way("a dead connection, then the session is gone", async () => {
    const n = "a run-out session and a dead connection, then the session is gone",
      S = server({ confirmed: !0, off: !0 }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 }, net: S.net, init: `${fast}; window.__anaFirst = window.__anaFlame = 1; sessionStorage.getItem("__in") || (sessionStorage.setItem("__in", "1"), localStorage.setItem("anatomia-auth", ${JSON.stringify(ran(S))}))` });
    await p.go({ name: "account" });
    await p.waitForSelector('[data-account-again="1"]', { timeout: 15000 }).catch(() => {});
    ((S.off = !1), (S.gone = !0));
    await p.click('[data-account-again="1"]', { timeout: 2000 }).catch(() => {});
    check(`${n}: the form to sign in, and nothing of a missing connection`, !!(await p.waitForSelector('[data-account-form="in"]', { timeout: 4000 }).catch(() => null)) && !(await msg(p)), [await msg(p), await at(p)]);
    await p.ctx.close();
  });
  way("no connection on the account's page, then signed in", async () => {
    const n = "no connection on the account's page",
      S = server({ confirmed: !0, off: !0 }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1 }, net: S.net, stay: 1, init: `window.__anaFirst = window.__anaFlame = 1; localStorage.getItem("anatomia-auth") || localStorage.setItem("anatomia-auth", ${JSON.stringify(JSON.stringify(S.session()))})` });
    await p.ctx.route(/\/supabase\.js/, (r) => (S.off ? r.abort() : r.continue()));
    await p.home();
    await p.go({ name: "account" });
    check(`${n}: it says so`, await says(p, "Keine Verbindung. Bitte prüfe dein Internet.", "bad"), await msg(p));
    S.off = !1;
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.waitForSelector('[data-account="in"]', { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(300);
    check(`${n}: signed in by itself, and nothing is said of it any more`, (await p.evaluate(() => !!CLOUD.user)) && !(await msg(p)), await msg(p));
    await p.ctx.close();
  });
  // ---- put away for hours, then signed out in a dead spot: the session would have to be renewed for it. The library is not left trying, it
  // signed out whoever was signed in by the time it got through
  way("signed out in a dead spot, and in again", async () => {
    const n = "a run-out session, signed out without any answer",
      S = server({ confirmed: !0, row: { rev: 3, data: { ...INTRO, xp: 500, best: { "gl-lage": 1 } } } }),
      p = await open(b, { state: { ...GUEST, guest: void 0, needAccount: 1, remindAsk: 1, xp: 0, best: {} }, net: S.net, init: `${fast}; window.__anaFirst = window.__anaFlame = 1; sessionStorage.getItem("__in") || (sessionStorage.setItem("__in", "1"), localStorage.setItem("anatomia-auth", ${JSON.stringify(JSON.stringify(S.session()))}))` });
    p.on("dialog", (d) => d.accept());
    await agreed(p);
    await p.go({ name: "account" });
    S.dead = !0;
    await p.evaluate((x) => localStorage.setItem("anatomia-auth", x), ran(S));
    await p.click('[data-sign-out="1"]');
    check(`${n}: the welcome page`, (await till(p, "welcome")) === "welcome", await at(p));
    S.dead = !1;
    S.log.length = 0;
    await p.click('[data-welcome="in"]');
    await p.fill('input[name="email"]', MAIL);
    await p.fill('input[name="password"]', PW);
    await p.click("[data-account-submit]");
    check(`${n}: signed in again`, await inside(p), [await msg(p), await at(p)]);
    // (what was asked without an answer is given up after a minute, here after six seconds, and then the library tries once more)
    await p.waitForTimeout(8000);
    check(`${n}: and it stays so`, (await p.evaluate(() => !!CLOUD.user && CLOUD.status === "ok")) && !S.asked("/auth/v1/logout").length, [await at(p), await p.evaluate(() => [!!CLOUD.user, CLOUD.status]), S.asked("/auth/v1/logout").length]);
    await p.ctx.close();
  });
  way("dark", async () => {
    const S = server(),
      p = await form(b, S, { dark: 1, w: 402, h: 874, dpr: 2 });
    await p.click("[data-account-submit]");
    await sent(p);
    await p.fill("[data-code]", "4829");
    await p.shot("account-dark");
    const r = await p.evaluate(look);
    check("dark: nothing cut off", !r.cut.length && r.over <= 0, r);
    await p.ctx.close();
  });
  await pool(T, 4, async ([name, f]) => {
    try {
      await f();
    } catch (e) {
      check(`${name}: went through`, !1, String(e).slice(0, 400));
    }
  });
  await end(b);
})();
