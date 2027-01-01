# the new version tells the server when it was drawn (start.yml)
t = open("neu/index.html", encoding="utf8").read()
for a, b in (("function seen() { sp &&", """function seen() {
    try { var F = performance.getEntriesByName("first-contentful-paint")[0]; navigator.sendBeacon("/_seen?" + new URLSearchParams({ start: window.__start | 0, decoded: window.__ready | 0, warm: window.__warm | 0, shown: window.__shown | 0, first: F ? F.startTime | 0 : -1, second: performance.now() | 0, worker: !!sw, again: again ? 1 : 0, high: innerHeight })); } catch (e) {}
    sp &&"""),
    ("    shown = 1;\n", "    shown = 1; window.__shown = performance.now();\n"),
    ('  if (wk) sp.classList.add("as-still");\n', '  if (wk) sp.classList.add("as-still");\n  window.__start = performance.now();\n'),
    ("        if (!pen || shown) return;\n", "        window.__ready = performance.now(); if (!pen || shown) return;\n"), ("        pen.getImageData(0, 0, 1, 1);\n", "        pen.getImageData(0, 0, 1, 1); window.__warm = performance.now();\n")):
    assert t.count(a) == 1, (t.count(a), a)
    t = t.replace(a, b)
open("neu/index.html", "w", encoding="utf8").write(t)
