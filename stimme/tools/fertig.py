# the best takes of the sets -> packs for the website: fertig.py <folder> <version> <set> ... (REC=<file>: the store)
import os,sys,sqlite3,numpy as np,ziel,packen
db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60)
def lead(a,s=.02):
    # the faint hiss before the first sound goes, so that the name comes at once
    n=220; m=len(a)//n; e=np.sqrt(np.mean(a[:m*n].reshape(m,n)**2,1)); d=20*np.log10(e/(e.max() or 1)+1e-6); on=[i for i in range(m-2) if d[i]>-34 and d[i:i+3].mean()>-34]
    a=a[max(0,(on[0] if on else 0)*n-int(.035*22050)):].copy(); k=min(len(a)//4,170); a[:k]*=np.linspace(0,1,k); return np.concatenate([np.zeros(int(22050*s),np.float32),a])
for k in sys.argv[3:] if __name__=='__main__' else []:
    R=ziel.items(k); C={t:np.frombuffer(b,'<i2').astype(np.float32)/32767 for t,b in db.execute('select t,pcm from c where k=?',(k,))}; T=[r[0] for r in R]; M=[t for t in T if t not in C]
    if M: print(k,'fehlen',len(M),M[:5]); continue
    n,p=packen.pack(k,T,[lead(C[t]) for t in T],sys.argv[1],sys.argv[2]); d=sum(len(C[t]) for t in T)/22050
    print(k,len(T),'Namen',p,'Pakete','%.1f MB'%(n/1e6),'%.0f min'%(d/60),'%.1f kbit/s'%(n*8/d/1000),flush=True)
