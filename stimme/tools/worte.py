# words that are read wrongly again and again: worte.py <store> <set> [how many]
import sys, sqlite3, re, collections, ziel, abstand
from abstand import rough
abstand.lang = sys.argv[2][-2:]
d = sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True); k = sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 45
R = {r[0]: r for r in ziel.items(k)}; W = collections.defaultdict(list)
for t, e, h in d.execute('select t,e,heard from c where k=?', (k,)):
    if t in R:
        for w in set(re.findall(r'[^\W\d_]+', t.lower())): W[w].append((e, t, h))
A = []
for w, L in W.items():
    if len(w) < 3: continue
    m = sum(x[0] for x in L) / len(L); A.append((m * (len(L) / (len(L) + .7)), m, len(L), w, L))
A.sort(reverse=True)
for s, m, c, w, L in A[:n]:
    L.sort(key=lambda x: len(x[1])); t, h = L[0][1], L[0][2]; print('%3.0f %3d' % (100 * m, c), w.ljust(20), t[:40].ljust(40), rough(R[t][2])[:34].ljust(34), rough(h)[:34])
