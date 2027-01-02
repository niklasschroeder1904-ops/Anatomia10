# the answers of the accounts' server, in the page itself: no account is made and no mail goes out
p = "index.html"
t = open(p, encoding="utf-8").read()
assert t.count("<head>") == 1
js = """<head><script>
(function () {
  var real = window.fetch, mail = "lisa.beispiel@example.org", id = "00000000-0000-4000-8000-000000000001",
    b = function (x) { return btoa(JSON.stringify(x)).replace(/=+$/, "").replace(/[+]/g, "-").replace(/[/]/g, "_"); },
    user = function () { var d = new Date().toISOString(); return { id: id, aud: "authenticated", role: "authenticated", email: mail, phone: "", created_at: d, confirmation_sent_at: d, updated_at: d, app_metadata: {}, user_metadata: {}, identities: [{ id: id, provider: "email" }] }; },
    say = function (status, x) { return new Promise(function (f) { setTimeout(function () { f(new Response(JSON.stringify(x), { status: status, headers: { "content-type": "application/json" } })); }, 500); }); };
  window.fetch = function (u, o) {
    var s = String((u && u.url) || u), q = {};
    if (s.indexOf("supabase.co") < 0) return real.apply(window, arguments);
    try { q = JSON.parse((o && o.body) || "{}"); } catch (e) {}
    var path = new URL(s).pathname, e = Math.floor(Date.now() / 1000) + 3600;
    if (path === "/auth/v1/signup") return say(200, user());
    if (path === "/auth/v1/verify")
      return q.token === "482913"
        ? say(200, { access_token: b({ alg: "HS256", typ: "JWT" }) + "." + b({ sub: id, exp: e, aud: "authenticated", role: "authenticated" }) + ".x", token_type: "bearer", expires_in: 3600, expires_at: e, refresh_token: "r", user: user() })
        : say(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
    if (path === "/auth/v1/token") return say(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" });
    if (path === "/rest/v1/profiles") return say(200, { name: "Lisa", friend_code: "ABCD1234", public: false, public_at: null, grp: null });
    return say(200, []);
  };
  // the form fills itself in: no keyboard is open when the button is tapped
  setInterval(function () {
    var f = document.querySelector('[data-account-form="up"]');
    f && [["input[name=nickname]", "Lisa"], ["input[name=email]", mail], ["input[type=password]", "geheim-123"]].forEach(function (x) {
      var e = f.querySelector(x[0]);
      if (!e || e.value) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, x[1]);
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }, 500);
})();
</script>"""
open(p, "w", encoding="utf-8").write(t.replace("<head>", js))
print("ok")
