# Latin written for an English reader, for the new voice: the soft c, ch, ae and oe as English says them
import re
def say(t,ae='ee',ti='shi'):
    def w(m):
        x=m.group(0)
        if len(x)<3 or x[1:]!=x[1:].lower(): return x
        x=x.lower(); F=r'(?=[eiy]|ae|oe)'
        for a,b in ((r'^fasci(?=ae?$|am$)','fashi'),(r'cc'+F,'ks'),(r'sc'+F,'s'),(r'c'+F,'s'),(r'sch','sk'),(r'ch','k'),(r'([^stx])ti(?=[aeou])',r'\1'+ti),(r'ae(?!r$)',ae),(r'^diploe$','diplohee'),(r'(?<!pl)oe',ae),(r'^x','z')): x=re.sub(a,b,x)
        return x
    r=re.sub(r'[A-Za-z]+',w,t); return r[:1].upper()+r[1:]
if __name__=='__main__':
    import sys,random,numpy as np,ziel,st3ov
    from hoeren_ov import hear; from sprich import trim,loud; from abstand import err,rough
    random.seed(31); R=[r for r in ziel.items('la-en') if r[4] and 4<len(r[0])<42]; R=random.sample(sorted(R,key=lambda r:r[0]),80)
    for nme,f in (('roh',lambda t:t),('ee shi',say),('e shi',lambda t: say(t,'e')),('ee sh',lambda t: say(t,'ee','sh'))):
        X=sorted(((f(r[0]),r) for r in R),key=lambda x:len(x[0])); A=[]
        for i in range(0,80,10): A+=[loud(trim(a)) for a in st3ov.say([x for x,_ in X[i:i+10]],'en',sys.argv[1],8,.95,seed=3+i)]
        H=[]; 
        for i in range(0,80,10): H+=hear(A[i:i+10])
        E=[err(r[2],h) for (_,r),h in zip(X,H)]; print(nme.ljust(8),'%.1f %%'%(100*np.mean(E)),' | '.join(f'{X[k][0]} {rough(X[k][1][2])} > {rough("".join(H[k]))}' for k in np.argsort(E)[-5:]),flush=True)
