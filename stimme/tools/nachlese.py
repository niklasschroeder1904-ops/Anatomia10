# the last round for French, Italian and Polish: names that the first listener is not sure of are heard by the second one (Whisper, who
# knows the language), many at once; those that he does not understand either are spoken a dozen times more, also written another
# way, and both choose: REC=<store> nachlese.py <set> <voice> [from] [-v]
import os,sys,re,json,time,sqlite3,zlib,numpy as np
import st3ov,ziel,fluester,abstand,sonder
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
import importlib.util
sp=importlib.util.spec_from_file_location('auf',os.path.join(os.path.dirname(os.path.abspath(__file__)),'aufnehmen.py')); auf=importlib.util.module_from_spec(sp); sp.loader.exec_module(auf)
A=[a for a in sys.argv[1:] if a[0]!='-']; k,v=A[:2]; ab=float(A[2]) if len(A)>2 else .08; l=abstand.lang=k[-2:]; t0=time.time()
# (Polish: the first listener is unsure of a thousand names, and the second one understands nearly all of them: for the first voice
# every one is heard, for the others the four hundred worst)
if k=='pl' and v!='F3': ab=max(ab,.12)
db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60); R={r[0]:r for r in ziel.items(k)}; F=f'gehoert-{v}.json'; K=json.load(open(F)) if os.path.exists(F) else {}
pcm=lambda b: np.frombuffer(b,'<i2').astype(np.float32)/32767; key=lambda t,b: f'{k}|{t}|{zlib.crc32(b)}'
# what is written the same way counts as right: small words, the plural's s that nobody hears, accents
def flat(s):
    import unicodedata
    s=s.lower().replace('œ','e').replace('æ','e'); s=re.sub(r"\b(le|la|les|du|de|des|d|l|et)\b",'',s) if l=='fr' else s
    s=''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c)) if l!='pl' else s
    return re.sub(r'(s|x|es|e)\b','',s) if l=='fr' else s
def off(t,w): W=w.split(); return min([fluester.off(flat(t),flat(' '.join(W[:n]))) for n in range(1,len(W)+1)] or [1.])
def write(X):
    M=[(t,b) for t,b in X if key(t,b) not in K]
    # (kept now and then: whoever stops it does not lose what was heard)
    for i in range(0,len(M),120):
        for (t,b),w in zip(M[i:i+120],fluester.write_many([pcm(b) for _,b in M[i:i+120]],l,12)): K[key(t,b)]=w
        json.dump(K,open(F+'.neu','w'),ensure_ascii=False); os.replace(F+'.neu',F)
    return [K[key(t,b)] for t,b in X]
Q=[(t,err(R[t][2],h),b) for t,h,b in db.execute('select t,heard,pcm from c where k=?',(k,)) if t in R and not sonder.has(t)]; m0=np.mean([q[1] for q in Q]); Q=[q for q in Q if q[1]>ab]
O=[(t,e,w,off(t,w)) for (t,e,_),w in zip(Q,write([(t,b) for t,_,b in Q]))]; B=[o for o in O if o[3]>.2]; t1=time.time()
J=[]
for t,e,w,o in B:
    r=R[t]; W=auf.ways(r,l)[1:]+[(r[1].lower() if r[1]!=r[1].lower() else r[1].capitalize(),8,.95),(r[1],8,.82)]; J+=[(r,x,sd) for sd in (11,12) for x in dict.fromkeys(W)]
J.sort(key=lambda j:(j[1][1],j[1][2],j[2],len(j[1][0]))); T={}
for i in range(0,len(J),24):
    b=J[i:i+24]
    for q in sorted({(j[1][1],j[1][2],j[2]) for j in b}):
        c=[j for j in b if (j[1][1],j[1][2],j[2])==q]; X=[loud(trim(a),-17.0) for a in st3ov.say([j[1][0] for j in c],l,v,q[0],q[1],seed=q[2]*97+i)]
        for (r,x,_),a,h in zip(c,X,hear(X)):
            d=len(a)/22050; want=.35+.065*len(r[0]); T.setdefault(r[0],[]).append((err(r[2],h)+(.3 if d>want*2.2 or d<want*.35 else 0),x[0],''.join(h),(np.clip(a,-1,1)*32767).astype('<i2').tobytes()))
for t in T: T[t]=sorted(T[t],key=lambda x:x[0])[:5]
P=[(t,x) for t in T for x in T[t]]; G={}
for (t,x),w in zip(P,write([(t,x[3]) for t,x in P])): G.setdefault(t,[]).append((x[0]+.5*off(t,w),w,x))
json.dump(K,open(F,'w'),ensure_ascii=False); out=[]
for t,e,w,o in B:
    c=min(G[t],key=lambda c:c[0])
    if c[0]<e+.5*o-.04: out.append((e+.5*o-c[0],t,w,c[1],c[2][1])); db.execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(c[2][0]),c[2][1],c[2][2],c[2][3],k,t))
db.commit(); print(k,v,'Nachlese:',len(O),'Namen gehört,',len(B),'nicht verstanden,',len(out),'verbessert | %.0f + %.0f s'%(t1-t0,time.time()-t1),flush=True)
if '-v' in sys.argv:
    print('verbessert:'); [print('   ',t[:40].ljust(40),'|',w[:34].ljust(34),'>',g[:34].ljust(34),'|',x[:40]) for _,t,w,g,x in sorted(out,reverse=True)[:60]]
    N={o[1] for o in out}; print('geblieben:'); [print('   ',t[:40].ljust(40),'|',w[:40].ljust(40),'| %.0f %.0f'%(100*o,100*e)) for t,e,w,o in sorted(B,key=lambda x:-x[3]) if t not in N][:0]
    for t,e,w,o in sorted(B,key=lambda x:-x[3]):
        if t not in N: print('   ',t[:40].ljust(40),'|',w[:40].ljust(40),'| %.0f %.0f'%(100*o,100*e))
