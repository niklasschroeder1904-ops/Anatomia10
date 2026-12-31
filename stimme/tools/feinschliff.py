# short names that the first listener was not sure of are heard by a second one (Whisper, which knows the language); where he does not
# understand them either, the voice speaks them a dozen times more and both choose: REC=<store> feinschliff.py <set> <voice> [from]
import os,sys,re,time,sqlite3,numpy as np
import st3ov,ziel,zweite,fluester,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
import importlib.util
sp=importlib.util.spec_from_file_location('auf',os.path.join(os.path.dirname(os.path.abspath(__file__)),'aufnehmen.py')); auf=importlib.util.module_from_spec(sp); sp.loader.exec_module(auf)
k,v=sys.argv[1:3]; ab=float(sys.argv[3]) if len(sys.argv)>3 else .11; l=abstand.lang=k[-2:]; tag={'nb':'na'}.get(l,l); t0=time.time()
db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60); R={r[0]:r for r in ziel.items(k)}
Q=[(t,e+zweite.slip(k,t,h),p) for t,e,h,p in db.execute('select t,e,heard,pcm from c where k=? and e>? order by e desc',(k,ab)) if t in R and len(t.split())<3 and not re.search(r'\d',t)]
pcm=lambda b: np.frombuffer(b,'<i2').astype(np.float32)/32767; n=m=0; out=[]
for t,e,p in Q:
    w=fluester.write(pcm(p),l); o=fluester.off(t,w); n+=1
    if o<=.2: continue
    r=R[t]; W=[]
    for x,st,s in auf.ways(r,l)+[(a[0],a[2],a[3]) for a in zweite.ways(k,r) if a[1]==tag]:
        if (x,st,s) not in W: W.append((x,st,s))
    B=[]
    for seed in (11,12):
        for key in sorted({(a[1],a[2]) for a in W}):
            X=[a[0] for a in W if (a[1],a[2])==key]; A=[loud(trim(a),-17.0) for a in st3ov.say(X,tag,v,key[0],key[1],seed=seed+len(t))]
            for x,a,h in zip(X,A,hear(A)):
                f=err(r[2],h)+zweite.slip(k,t,''.join(h)); d=len(a)/22050; want=.35+.065*len(t); B.append((f+(.3 if d>want*2.2 or d<want*.35 else 0),x,''.join(h),a))
    B.sort(key=lambda b: b[0]); C=[]
    for f,x,h,a in B[:4]: g=fluester.write(a,l); C.append((f+.5*fluester.off(t,g),f,x,h,g,a))
    c=min(C,key=lambda c: c[0])
    if c[0]<e+.5*o-.05:
        m+=1; out.append((e+.5*o-c[0],t,w,c[4],c[2])); db.execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(c[1]-zweite.slip(k,t,c[3])),tag+': '+c[2],c[3],(np.clip(c[5],-1,1)*32767).astype('<i2').tobytes(),k,t)); db.commit()
print(k,v,'Feinschliff:',n,'Namen gehört,',m,'verbessert, %.0f s'%(time.time()-t0),flush=True)
if '-v' in sys.argv: [print('   ',t.ljust(30),'|',w[:26].ljust(26),'>',g[:26].ljust(26),'|',x) for _,t,w,g,x in sorted(out,reverse=True)[:40]]
