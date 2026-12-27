# which sounds the voice misses, by the letters before and after: laute_falsch.py <store> <set> [how many]: aligns what should be
# heard with what is heard and counts, for each wanted sound at its place in the word, how often it comes out as something else
import sys, sqlite3, collections, ziel
from abstand import rough, VOW
d = sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True); k = sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 40
R = {r[0]: r for r in ziel.items(k)}; C = collections.Counter(); T = collections.Counter(); X = collections.defaultdict(list)
def align(a, b):
    N, M = len(a), len(b); D = [[0] * (M + 1) for _ in range(N + 1)]
    for i in range(N + 1): D[i][0] = i
    for j in range(M + 1): D[0][j] = j
    for i in range(1, N + 1):
        for j in range(1, M + 1): D[i][j] = min(D[i-1][j-1] + (0 if a[i-1] == b[j-1] else .5 if a[i-1] in VOW and b[j-1] in VOW else 1.1), D[i-1][j] + 1, D[i][j-1] + 1)
    i, j, o = N, M, []
    while i or j:
        if i and j and abs(D[i][j] - D[i-1][j-1] - (0 if a[i-1] == b[j-1] else .5 if a[i-1] in VOW and b[j-1] in VOW else 1.1)) < 1e-9: o.append((a[i-1], b[j-1])); i -= 1; j -= 1
        elif i and abs(D[i][j] - D[i-1][j] - 1) < 1e-9: o.append((a[i-1], '-')); i -= 1
        else: o.append(('', b[j-1])); j -= 1
    return o[::-1]
for t, h in d.execute('select t,heard from c where k=?', (k,)):
    if t not in R: continue
    w = [rough(x) for x in R[t][2].split()]; a = ''.join(w); st = set(); p = 0
    for x in w: st.add(p); p += len(x)
    O = align(a, rough(h)); i = 0
    for q, (x, y) in enumerate(O):
        if not x: continue
        c = ('^' if i in st else a[i-1]) + x + (a[i+1] if i + 1 < len(a) else '$'); i += 1; T[c] += 1
        if x != y and not (x in VOW and y in VOW) and {x, y} not in ({'s', 'z'}, {'v', 'b'}): C[c] += 1; X[c].append((t, y))
A = sorted(((C[c] / (T[c] + 3) * min(1, (C[c] / 5) ** .3), C[c], T[c], c) for c in C if C[c] >= 3), reverse=True)
for s, m, tt, c in A[:n]: print('%3.0f %%  %3d von %3d' % (100 * m / tt, m, tt), c, collections.Counter(y for _, y in X[c]).most_common(2), [t for t, _ in X[c][:3]])
