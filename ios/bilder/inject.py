#!/usr/bin/env python3
"""inject.py <index.html> : puts scene.js with the made-up progress into the page - only for the App Store pictures (on
GitHub's Mac or in a test), the changed page is never committed."""
import json, os, sys

here = os.path.dirname(os.path.abspath(__file__))


def script():
    js = open(os.path.join(here, "scene.js"), encoding="utf8").read()
    d = json.load(open(os.path.join(here, "lena.json"), encoding="utf8"))
    for k in ("state", "friends"):
        assert js.count("/*%s*/" % k.upper()) == 1, k
        js = js.replace("/*%s*/" % k.upper(), json.dumps(d[k], ensure_ascii=False, separators=(",", ":")))
    assert "</script" not in js.lower()
    return js


if __name__ == "__main__":
    p = sys.argv[1]
    s = open(p, encoding="utf8").read()
    assert s.count("<head>") == 1 and "__shotShow" not in s
    open(p, "w", encoding="utf8").write(s.replace("<head>", "<head><script>" + script() + "</script>", 1))
    print("scene.js steht in", p)
