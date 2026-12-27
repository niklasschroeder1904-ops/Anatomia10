# one name by hand: many takes of several ways to write it, the best by both listeners is kept:
# REC=<store> einzeln.py <set> <voice> <name> <spelling|spelling…> [language]
import os,sys,sqlite3,numpy as np,st3ov,ziel,zweite,fluester
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
k,v,t=sys.argv[1:4]; L=sys.argv[4].split('|'); l=k[-2:]; tag=sys.argv[5] if len(sys.argv)>5 else {'nb':'na'}.get(l,l); r={x[0]:x for x in ziel.items(k)}[t]; B=[]
for seed in range(4):
    for st,sp in ((8,.95),(10,.88)):
        A=[loud(trim(a),-17.0) for a in st3ov.say(L,tag,v,st,sp,seed=seed*7+st)]
        for x,a,h in zip(L,A,hear(A)): B.append((err(r[2],h)+zweite.slip(k,t,''.join(h)),x,''.join(h),a))
B.sort(key=lambda b: b[0]); C=[]
for e,x,h,a in B[:9]: w=fluester.write(a,l); C.append((e+.5*fluester.off(t,w),e,x,h,w,a))
C.sort(key=lambda c: c[0]); [print('%3.0f %3.0f'%(100*c[0],100*c[1]),c[2].ljust(20),c[3].ljust(26),c[4]) for c in C[:4]]; s,e,x,h,w,a=C[0]
d=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60); d.execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(e-zweite.slip(k,t,h)),tag+': '+x,h,(np.clip(a,-1,1)*32767).astype('<i2').tobytes(),k,t)); d.commit()
