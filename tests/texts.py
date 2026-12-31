#!/usr/bin/env python3
"""The translation files without a browser: every text of the page is there in every language, with the same places for
numbers and names; the names and the exam questions are complete; the legal pages have every language.
python3 tests/texts.py"""
import json, os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["en", "es", "fr", "it", "pl", "sv", "nb"]
bad = 0
good = 0


def check(name, wrong):
    global good, bad
    if wrong:
        bad += 1
        print("BAD", name, len(wrong), json.dumps(wrong[:6], ensure_ascii=False)[:900])
    else:
        good += 1


def read(f):
    return open(os.path.join(HERE, f), encoding="utf-8").read()


def data(f, pat):
    s = read(f)
    return json.JSONDecoder().raw_decode(s[re.search(pat, s).end():])[0]


page = read("index.html")
keys = set()
for m in re.finditer(r'\b_T\(\s*("(?:[^"\\]|\\.)*")', page):
    s = re.sub(r"\\x([0-9a-fA-F]{2})", r"\\u00\1", m.group(1))
    s = re.sub(r"\\u\{([0-9a-fA-F]+)\}", lambda x: chr(int(x.group(1), 16)), s)
    keys.add(json.loads(s))
keys = {k for k in keys if re.search(r"[A-Za-zÄÖÜäöü]{2}", k)}
print(len(keys), "texts in the page")

T = {l: data(f"i18n-{l}.js", r"I18N\." + l + " = ") for l in LANGS}
N = {l: data(f"names-{l}.js", r"NAMES\." + l + " = ") for l in LANGS}
P = {l: data(f"physikum-{l}.js", r"\)\." + l + "=") for l in ["de"] + LANGS}
places = lambda s: sorted(re.findall(r"\{\d\}", s))
allt = set().union(*(T[l]["t"] for l in LANGS))
allf = set().union(*(T[l]["f"] for l in LANGS))
alln = set().union(*(N[l] for l in LANGS))
for l in LANGS:
    t, f, n = T[l]["t"], T[l]["f"], N[l]
    check(f"{l}: texts of the page", sorted(k for k in keys if k not in t))
    check(f"{l}: as many texts as the others", sorted(k for k in allt if k not in t))
    check(f"{l}: as many explanations as the others", sorted(k for k in allf if k not in f))
    check(f"{l}: as many names as the others", sorted(k for k in alln if k not in n))
    check(f"{l}: nothing empty", [k for d in (t, f) for k, v in d.items() if not str(v).strip()] + [k for k, v in n.items() if not str(v).strip()])
    check(f"{l}: places for numbers and names", [[k, v] for k, v in t.items() if set(places(k)) - set(places(v)) or set(places(v)) - set(places(k))])
    # only Polish has forms to choose from, always three (the number may stand in the text before it)
    form = re.compile(r"\[[^\[\]]*\|[^\[\]]*\]")
    check(f"{l}: forms after a number", [[k, v] for k, v in t.items() for x in form.findall(v) if l != "pl" or x.count("|") != 2])
    if l == "fr":
        check("fr: a space that does not break before : ; ! ? and in « »", [[k, v] for d in (t, f) for k, v in d.items() if re.search(r"[^\d] [:;!?»]|« ", v)])
    q, de = P[l], P["de"]
    check(f"{l}: the exam questions", [a[0] for a, b in zip(q, de) if a[0] != b[0] or a[3:4] + a[5:] != b[3:4] + b[5:] or len(a[2]) != 5 or len(set(a[2])) != 5 or not a[1].strip() or not a[4].strip()] + (["number"] if len(q) != len(de) else []))
for f in ["impressum.html", "datenschutz.html", "nutzung.html", "lizenzen.html", "hilfe.html"]:
    if not os.path.exists(os.path.join(HERE, f)):
        check(f"{f} is there", ["missing"])
        continue
    s = read(f)
    check(f"{f}: every language", [l for l in ["de"] + LANGS if not re.search(r'<section[^>]*\b(?:lang|id)="' + l + '"', s)])
v = re.search(r'ANA_V = "([^"]+)"', page).group(1)
check("the same version in index.html and sw.js", [] if f'CACHE = "{v}"' in read("sw.js") else [v])
print(good, "ok,", bad, "failed")
sys.exit(1 if bad else 0)
