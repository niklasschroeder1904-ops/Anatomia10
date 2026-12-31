# single names by hand: many takes of several ways to write them, the best by both listeners is kept if it beats what is there:
#   REC=<store> einzeln.py <set> <voice> <name> '<spelling|spelling…>' [language]
#   REC=<store> einzeln.py <voice> <list>          (one line a name: set|name|spelling|spelling…)
import os,sys,sqlite3,numpy as np,st3ov,ziel,zweite,fluester,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
I={}
def one(k,v,t,L,tag=None):
    l=abstand.lang=k[-2:]; tag=tag or {'nb':'na'}.get(l,l); r=I.setdefault(k,{x[0]:x for x in ziel.items(k)})[t]; B=[]; slip=lambda h: zweite.slip(k,t,h)
    for seed in range(int(os.environ.get('RUNDEN','4'))):
        for st,sp in ((8,.95),(10,.88)):
            A=[loud(trim(a),-17.0) for a in st3ov.say(L,tag,v,st,sp,seed=seed*7+st)]
            for x,a,h in zip(L,A,hear(A)): h=''.join(h); B.append((err(r[2],h)+slip(h),x,h,a))
    B.sort(key=lambda b: b[0]); C=[]
    for e,x,h,a in B[:9]: w=fluester.write(a,l); C.append((e+.5*fluester.off(t,w),e,x,h,w,a))
    C.sort(key=lambda c: c[0]); print('==',k,v,t,'|',r[2]); [print('%3.0f %3.0f'%(100*c[0],100*c[1]),c[2].ljust(20),c[3].ljust(26),c[4]) for c in C[:4]]; s,e,x,h,w,a=C[0]
    d=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=1500)
    h0,b0=d.execute('select heard,pcm from c where k=? and t=?',(k,t)).fetchone(); w0=fluester.write(np.frombuffer(b0,'<i2').astype(np.float32)/32767,l); s0=err(r[2],h0)+slip(h0)+.5*fluester.off(t,w0)
    print('there: %3.0f'%(100*s0),h0,w0,'-> new' if s<s0 else '-> stays',flush=True)
    if s<s0: d.execute('update c set e=?,how=?,heard=?,pcm=? where k=? and t=?',(float(e-slip(h)),tag+': '+x,h,(np.clip(a,-1,1)*32767).astype('<i2').tobytes(),k,t)); d.commit()
A=sys.argv[1:]
if len(A)==2:
    for z in open(A[1],encoding='utf8'):
        z=z.strip('\n').split('|')
        if len(z)>2: one(z[0],A[0],z[1],z[2:])
else: one(A[0],A[1],A[2],A[3].split('|'),A[4] if len(A)>4 else None)
