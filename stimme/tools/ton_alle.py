# where the listener hears long vowels: on the stressed ones? ton_alle.py <store> <set>…
import sys,re,sqlite3,collections,ziel
VO='aeiouɛɔʊɪəʌɑæɐɨʉʏyøœɜɒ'
for k in sys.argv[2:]:
    R={r[0]:r for r in ziel.items(k)}; C=collections.Counter(); W=collections.Counter(); n=0
    for t,h in sqlite3.connect('file:'+sys.argv[1]+'?mode=ro',uri=True,timeout=60).execute('select t,heard from c where k=?',(k,)):
        if t not in R: continue
        P=[re.sub('[ˌː̃]','',x) for x in R[t][2].split()]; q=[h[i+1:i+2]=='ː' for i,c in enumerate(h) if c in VO]; N=[len([c for c in x if c in VO]) for x in P]
        if len(q)!=sum(N): C['?']+=1; continue
        at=0
        for x,m in zip(P,N):
            L=[i for i in range(m) if q[at+i]]; at+=m
            if m>1 and 'ˈ' in x:
                s=len([c for c in x[:x.index('ˈ')] if c in VO]); r='right' if s in L else 'none' if not L else 'WRONG'; C[r]+=1
                if r=='WRONG': W[x+'→'+','.join(str(i) for i in L)]+=1
    print(k,dict(C),'|',' '.join(f'{w} {c}' for w,c in W.most_common(45))[:1500])
