#!/usr/bin/env python3
"""The translation files without a browser: every text of the page is there in every language, with the same places for
numbers and names; the names and the exam questions are complete; the legal pages have every language.
python3 tests/texts.py"""
import html, json, os, re, sys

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
# the lists a text is chosen from
for m in re.finditer(r"^(?:const )? *(?:SC_SAY|FLAME_TX|FLAME_MILES) = [{\[](.*?)[}\]][;,]$", page, re.S | re.M):
    for x in re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(1)):
        x = re.sub(r"\\x([0-9a-fA-F]{2})", r"\\u00\1", x)
        keys.add(json.loads('"' + re.sub(r"\\u\{([0-9a-fA-F]+)\}", lambda y: chr(int(y.group(1), 16)), x) + '"'))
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
        check("fr: a space that does not break before : ; ! ? and in « »", [[k, v] for d in (t, f, n) for k, v in d.items() if re.search(r"[^\d] [:;!?»]|« |[^\s:;!?.…\d}/][:;!?»](?=\s|$)|«\S", v)])
    q, de = P[l], P["de"]
    check(f"{l}: the exam questions", [a[0] for a, b in zip(q, de) if a[0] != b[0] or a[3:4] + a[5:] != b[3:4] + b[5:] or len(a[2]) != 5 or len(set(a[2])) != 5 or not a[1].strip() or not a[4].strip()] + (["number"] if len(q) != len(de) else []))
MAIL = "support@anatomin.app"
for f in ["impressum.html", "datenschutz.html", "nutzung.html", "lizenzen.html", "hilfe.html"]:
    if not os.path.exists(os.path.join(HERE, f)):
        check(f"{f} is there", ["missing"])
        continue
    s = read(f)
    check(f"{f}: every language", [l for l in ["de"] + LANGS if not re.search(r'<section[^>]*\b(?:lang|id)="' + l + '"', s)])
    # whom to write to: one address, in every language, the link and what it shows (it stands there as numbers, so that collectors of addresses
    # do not find it. What is reported in the app goes another way: supabase/functions/report)
    s, n = html.unescape(s), {"impressum.html": 2, "datenschutz.html": 2, "nutzung.html": 1, "hilfe.html": 1}.get(f, 0) * (1 + len(LANGS))
    a = re.findall(r'<a href="mailto:([^"]*)">([^<]*)</a>', s)
    x = [list(y) for y in a if set(y) != {MAIL}] + ([y for y in re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]*\w", s) if y != MAIL] if n else [])
    check(f"{f}: the address to write to", x + ([f"{len(a)} instead of {n} links"] if len(a) != n else []))
# the iPhone app: its few texts of its own, in the words of the page
def strings(f):
    p = os.path.join(HERE, "ios", f)
    return dict(re.findall(r'^"((?:[^"\\]|\\.)+)" = "((?:[^"\\]|\\.)+)";$', open(p, encoding="utf-8").read(), re.M)) if os.path.exists(p) else {}


for f in ["Anatomia/%s.lproj/Localizable.strings", "Anatomia/%s.lproj/AppShortcuts.strings", "AnatomiaWidgets/%s.lproj/Localizable.strings"]:
    de = strings(f % "de")
    check(f"ios {f}: German", [] if de and all(k == v for k, v in de.items()) else [de])
    for l in LANGS:
        x = strings(f % l)
        check(f"ios {f % l}: every text", sorted(set(de) ^ set(x)) + [k for k in x if k.count("$") != x[k].count("$")])
how = next(k for k in T["en"]["t"] if "„Countdown starten“" in k)
for l in LANGS:
    # the action's name as the settings give it, and the example in the widgets' gallery as the page writes it
    n = strings(f"Anatomia/{l}.lproj/Localizable.strings").get("Countdown starten", "?")
    check(f"{l}: the settings name the action as iOS shows it", [] if n in T[l]["t"][how] else [n, T[l]["t"][how]])
    x = strings(f"AnatomiaWidgets/{l}.lproj/Localizable.strings")
    check(f"{l}: the widget's example in the page's words", [[k, v, T[l]["t"][k]] for k, v in x.items() if k in T[l]["t"] and k != "Herzklappen" and v != T[l]["t"][k]])
p = read("ios/Anatomia/Info.plist")
check("ios Info.plist: every language", [l for l in ["de"] + LANGS if f"<string>{l}</string>" not in p])
# what iOS shows when it asks for a permission (adding a picture to the photos): the German in Info.plist, each language in its own file
asks = dict(re.findall(r"<key>(NS\w+UsageDescription)</key>\s*<string>([^<]*)</string>", p))
why = {l: strings(f"Anatomia/{l}.lproj/InfoPlist.strings") for l in ["de"] + LANGS}
check("ios permissions: German", [] if asks and why["de"] == asks else [asks, why["de"]])
for l in LANGS:
    check(f"ios permissions: {l}", sorted(set(asks) ^ set(why[l])) + [[k, v] for k, v in why[l].items() if v == asks.get(k) or "Anatomin" not in v])
p = read("ios/Anatomia.xcodeproj/project.pbxproj")
check("ios project: every language", [l for l in ["de"] + LANGS if p.count(f"path = {l}.lproj/") != 4 or not re.search(r"knownRegions = \([^)]*\b" + l + ",", p)])
v = re.search(r'ANA_V = "([^"]+)"', page).group(1)
check("the same version in index.html and sw.js", [] if f'CACHE = "{v}"' in read("sw.js") else [v])
print(good, "ok,", bad, "failed")
sys.exit(1 if bad else 0)
