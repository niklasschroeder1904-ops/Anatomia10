# the three voices against each other: a name that the second listener (Whisper) understands from one voice but not from another is
# spoken anew by that other one: vergleich.py <set> <from> <to> [<name> …] ; names in the order of the lessons, as they sound
# after packing (further names can be given). The stores: rec.db (F3), rec-F5.db, rec-M1.db
import os,sys,re,time,sqlite3,numpy as np
import st3ov,ziel,zweite,fluester,opus,fertig,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
import importlib.util
sp=importlib.util.spec_from_file_location('auf',os.path.join(os.path.dirname(os.path.abspath(__file__)),'aufnehmen.py')); auf=importlib.util.module_from_spec(sp); sp.loader.exec_module(auf)
k,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); l=abstand.lang=k[-2:]; tag={'nb':'na'}.get(l,l); t0=time.time(); D={'F3':'rec.db','F5':'rec-F5.db','M1':'rec-M1.db'}
R=[r for r in ziel.items(k)[a:b]]+[r for r in ziel.items(k) if r[0] in sys.argv[4:]]; DB={v:sqlite3.connect(d,timeout=60) for v,d in D.items()}
pack=lambda x: opus.decode(opus.encode(fertig.lead(x)))
heard=lambda A: fluester.write_many([pack(x) for x in A],l)
# (with its short window the listener sometimes writes a name twice: only as far as it fits counts)
def off(t,w): W=w.split(); return min([fluester.off(t,' '.join(W[:n])) for n in range(1,len(W)+1)] or [1.])
G={}
for v in D:
    Q=[DB[v].execute('select e,heard,pcm from c where k=? and t=?',(k,r[0])).fetchone() for r in R]
    for r,(e,h,_),w in zip(R,Q,heard([np.frombuffer(q[2],'<i2').astype(np.float32)/32767 for q in Q])): G[r[0],v]=[off(r[0],w),e+zweite.slip(k,r[0],h),w]
print(k,len(R),'Namen in drei Stimmen gehört, %.0f s'%(time.time()-t0),flush=True); n=m=0
for r in R:
    t=r[0]; best=min(G[t,v][0] for v in D)
    for v in D:
        o,e,w=G[t,v]
        if o-best<(.25 if len(t)<14 else .3) and not (t in sys.argv[4:] and o>.15): continue
        n+=1; W=[]
        for x,st,s in auf.ways(r,l)+[(c[0],c[2],c[3]) for c in zweite.ways(k,r) if c[1]==tag]+[(re.sub('([.!?]*)$',z,auf.ways(r,l)[0][0],count=1),st,s) for z in ('!',',') for st,s in ((10,.9),(12,.95))]:
            if (x,st,s) not in W: W.append((x,st,s))
        B=[]
        for seed in (21,22):
            for q in sorted({(c[1],c[2]) for c in W}):
                X=[c[0] for c in W if (c[1],c[2])==q]; A=[loud(trim(y),-17.0) for y in st3ov.say(X,tag,v,q[0],q[1],seed=seed+len(t))]
                for x,y,h in zip(X,A,hear(A)):
                    f=err(r[2],h)+zweite.slip(k,t,''.join(h)); d=len(y)/22050; want=.35+.065*len(t); B.append((f+(.3 if d>want*2.2 or d<want*.35 else 0),x,''.join(h),y))
        B.sort(key=lambda c: c[0]); C=[]
        for (f,x,h,y),g in zip(B[:7],heard([c[3] for c in B[:7]])): C.append((f+.5*off(t,g),f,x,h,g,y))
        c=min(C,key=lambda c: c[0]); ok=c[0]<e+.5*o-.05
        if ok:
            m+=1; DB[v].execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(c[1]-zweite.slip(k,t,c[3])),tag+': '+c[2],c[3],(np.clip(c[5],-1,1)*32767).astype('<i2').tobytes(),k,t)); DB[v].commit()
        print('  ',v,t.ljust(30),'|',w[:28].ljust(28),'>' if ok else '=',(c[4][:28] if ok else '').ljust(28),'|',c[2] if ok else '','| %.0f -> %.0f'%(100*(e+.5*o),100*c[0]),flush=True)
print(k,a,b,'|',n,'Aufnahmen schlechter als eine andere Stimme,',m,'verbessert, %.0f s'%(time.time()-t0),flush=True)
