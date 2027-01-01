# the kinds of the new version that are filmed next to each other (start.yml); every one of them tells the server when it was drawn
t = open("neu/index.html", encoding="utf8").read()
def but(t, *L):
    for a, b in L:
        assert t.count(a) == 1, (t.count(a), a)
        t = t.replace(a, b)
    return t
t = but(t, ("function seen() { drawn = 1;", """function seen() { drawn = 1;
    try { var F = performance.getEntriesByName("first-contentful-paint")[0]; navigator.sendBeacon("/_seen?" + new URLSearchParams({ shown: window.__shown | 0, first: F ? F.startTime | 0 : -1, second: performance.now() | 0, worker: !!sw, hidden: document.hidden, high: innerHeight, turns: window.__turns | 0 })); } catch (e) {}"""),
    ("    shown = 1;\n", "    shown = 1; window.__shown = performance.now();\n"), ("turn++ + ", "(window.__turns = turn++) + "))
open("neu/index.html", "w", encoding="utf8").write(t)
open("neuc/index.html", "w", encoding="utf8").write(but(t, ('  if (wk) sp.classList.add("as-still");\n', ""), ('pen = wk && document.createElement("canvas").getContext("2d");', "pen = null;")))
open("neud/index.html", "w", encoding="utf8").write(but(t, ("  if (wk && !sw) {\n", "  if (0) {\n")))
open("neue/index.html", "w", encoding="utf8").write(but(t, ("  if (wk && !sw) {\n", "  if (wk) {\n")))
