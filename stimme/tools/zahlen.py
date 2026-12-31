# how many names of each set are right, and how long they are: zahlen.py [store…]
import sys,sqlite3,numpy as np,ziel,abstand
from abstand import err
V={'rec.db':'klar','rec-F5.db':'sanft','rec-M1.db':'mann'}; tot=0; mins=0
for f in sys.argv[1:] or V:
    d=sqlite3.connect('file:'+f+'?mode=ro',uri=True,timeout=60)
    for k in ('fr','it','pl','la-fr','la-it','la-pl'):
        abstand.lang=k[-2:]; R={r[0]:r for r in ziel.items(k)}; X=[(t,err(R[t][2],h),n) for t,h,n in d.execute('select t,heard,length(pcm) from c where k=?',(k,)) if t in R]
        if not X: continue
        e=np.array([x[1] for x in X]); m=sum(x[2] for x in X)/2/22050/60; tot+=len(X); mins+=m
        print(V.get(f,f),k.ljust(5),len(X),'of',len(R),'| wrong %.1f %%'%(100*e.mean()),'| <= 5 %%: %d %%'%(100*(e<=.05).mean()),'| > 14 %%: %d'%(e>.14).sum(),'| > 25 %%: %d'%(e>.25).sum(),'| %.0f min'%m)
print(tot,'names, %.1f hours'%(mins/60))
