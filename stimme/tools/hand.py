# names that no new take made better, written by hand in several ways: hand.py <list> ; a line: voice|set|name|spelling;spelling;…[|language …]
# many takes of each, heard by both listeners as they sound after packing; the best stays if it is better than what is there
import os,sys,re,time,sqlite3,numpy as np
import st3ov,ziel,zweite,fluester,opus,fertig,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
D={'F3':'rec.db','F5':'rec-F5.db','M1':'rec-M1.db'}; pack=lambda x: opus.decode(opus.encode(fertig.lead(x))); I={}
def off(t,w): W=w.split(); return min([fluester.off(t,' '.join(W[:n])) for n in range(1,len(W)+1)] or [1.])
for z in open(sys.argv[1],encoding='utf-8'):
    z=z.strip()
    if not z or z[0]=='#': continue
    v,k,t,W,*L=z.split('|'); l=abstand.lang=k[-2:]; L=(L[0].split() if L else [{'nb':'na'}.get(l,l)]); W=W.split(';'); I[k]=I.get(k) or {x[0]:x for x in ziel.items(k)}; r=I[k][t]; t0=time.time()
    heard=lambda A: fluester.write_many([pack(x) for x in A],l)
    c=sqlite3.connect(D[v],timeout=120); e,how,h,p=c.execute('select e,how,heard,pcm from c where k=? and t=?',(k,t)).fetchone(); w=heard([np.frombuffer(p,'<i2').astype(np.float32)/32767])[0]; now=e+zweite.slip(k,t,h)+.5*off(t,w); C=[]
    for seed in range(3):
        B=[]
        for tag in L:
            for st,sp in ((8,.95),(10,.88),(12,.95)):
                A=[loud(trim(a),-17.0) for a in st3ov.say(W,tag,v,st,sp,seed=seed*11+st+len(t))]
                for x,a,q in zip(W,A,hear(A)): d=len(a)/22050; want=.35+.065*len(t); B.append((err(r[2],q)+zweite.slip(k,t,''.join(q))+(.3 if d>want*2.2 or d<want*.35 else 0),tag+': '+x,''.join(q),a))
        B.sort(key=lambda b: b[0]); C+=[(b[0]+.5*off(t,g),*b[:3],g,b[3]) for b,g in zip(B[:7],heard([b[3] for b in B[:7]]))]; C.sort(key=lambda b: b[0])
        if C[0][0]<.03: break
    b=C[0]; ok=b[0]<now-.04
    if ok: c.execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(b[1]-zweite.slip(k,t,b[3])),b[2],b[3],(np.clip(b[5],-1,1)*32767).astype('<i2').tobytes(),k,t)); c.commit()
    c.close(); print('%s %-5s %-22s %3.0f %-16s %-22s %s %3.0f %-16s %-22s %s  %.0f s'%(v,k,t[:22],100*now,h[:16],w[:22],'>' if ok else '=',100*b[0],b[3][:16],b[4][:22],b[2],time.time()-t0),flush=True)
