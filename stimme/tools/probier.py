# which spelling does the voice read right? probier.py <set> <list> [voices] [seeds]; a line of the list: pattern|spelling;spelling;…[|name;name]
# The pattern (a regular expression) is looked for in the words of the text for the voice; each spelling is tried in up to three
# names (or those given), by each voice, against "=" (as it is now); the mean share of wrong sounds is shown
import os,sys,re,time,numpy as np
import st3ov,ziel,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err,rough
k,f=sys.argv[1:3]; V=(sys.argv[3] if len(sys.argv)>3 else 'F3,F5,M1').split(','); ns=int(sys.argv[4]) if len(sys.argv)>4 else 2; l=k[-2:]; abstand.lang=l
R={r[0]:r for r in ziel.items(k)}; J=[]; O=[]; W=re.compile(r"[^\W\d_]+(?:-[^\W\d_]+)*")
def put(p,s,x):
    def f(m):
        o=m.group(0); y=p.sub(s,o.lower()); return o if y==o.lower() else y[:1].upper()+y[1:] if o[:1].isupper() else y
    return W.sub(f,x)
for z in open(f,encoding='utf8'):
    z=z.strip()
    if not z or z[0]=='#': continue
    w,S,*N=z.split('|'); p=re.compile(w); O.append(w); has=lambda t: t in R and any(p.search(o.lower()) for o in W.findall(R[t][1]))
    N=[t for t in N[0].split(';') if has(t)] if N else []; N=N or sorted([t for t in R if has(t)],key=lambda t:(len(t)>26,abs(len(t)-15)))[:3]
    if not N: print('nothing with',w)
    for s in ['=']+S.split(';'):
        for t in N:
            x=R[t][1] if s=='=' else put(p,s,R[t][1])
            for v in V:
                for sd in range(ns): J.append((v,x,t,w,s,sd))
t0=time.time(); H={}
for v in V:
    X=sorted([j for j in J if j[0]==v],key=lambda j:len(j[1]))
    for i in range(0,len(X),24):
        c=X[i:i+24]; A=[loud(trim(a),-17.) for a in st3ov.say([j[1] for j in c],l,v,8,.95,seed=i+5)]
        for j,h in zip(c,hear(A)): H[j]=''.join(h)
for w in O:
    G={}
    for j,h in H.items():
        if j[3]==w: G.setdefault(j[4],[]).append((err(R[j[2]][2],h),j,h))
    if not G: continue
    print('##',w,rough(R[next(iter(G.values()))[0][1][2]][2]))
    for s,L in sorted(G.items(),key=lambda g: np.mean([x[0] for x in g[1]])):
        L.sort(key=lambda x:x[1][2]); by=' '.join('%s %2.0f'%(v,100*np.mean([x[0] for x in L if x[1][0]==v])) for v in V)
        print('  %4.1f'%(100*np.mean([x[0] for x in L])),s.ljust(12),by,'|',' · '.join(x[1][1]+' '+x[2] for x in L[::max(1,len(L)//4)][:4]))
print('%d takes, %.0f s'%(len(J),time.time()-t0))
