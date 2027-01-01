# the kinds of the new version that are filmed next to each other (start.yml); every one of them tells the server when it was drawn
import re
t = open("neu/index.html", encoding="utf8").read()
def but(t, *L):
    for a, b in L:
        assert t.count(a) == 1, (t.count(a), a)
        t = t.replace(a, b)
    return t
t = but(t, ("function seen() { drawn = 1;", """function seen() { drawn = 1;
    try { var F = performance.getEntriesByName("first-contentful-paint")[0]; navigator.sendBeacon("/_seen?" + new URLSearchParams({ start: window.__start | 0, decoded: window.__ready | 0, warm: window.__warm | 0, shown: window.__shown | 0, first: F ? F.startTime | 0 : -1, second: performance.now() | 0, worker: !!sw, kind: performance.navigation.type, high: innerHeight, turns: window.__turns | 0 })); } catch (e) {}"""),
    ("    shown = 1;\n", "    shown = 1; window.__shown = performance.now();\n"), ("turn++ + ", "(window.__turns = turn++) + "),
    ('  if (wk) sp.classList.add("as-still");\n', '  if (wk) sp.classList.add("as-still");\n  window.__start = performance.now();\n'),
    ("        if (!pen || shown) return;\n", "        window.__ready = performance.now(); if (!pen || shown) return;\n"), ("        pen.getImageData(0, 0, 1, 1);\n", "        pen.getImageData(0, 0, 1, 1); window.__warm = performance.now();\n"))
open("neu/index.html", "w", encoding="utf8").write(t)
open("neuf/index.html", "w", encoding="utf8").write(but(t, ("        P.forEach(function (p) { pen.drawImage(p, 0, 0); });\n", ""), ("""        pen.font = "700 40px 'Fredoka Start'"; pen.fillText("A", 9, 40);\n""", ""), ('src="./hold.js?', 'src="data:text/javascript,anaHold()//')))
open("neug/index.html", "w", encoding="utf8").write(but(t, ("  if (wk && !sw) {\n", "  if (0) {\n")))
