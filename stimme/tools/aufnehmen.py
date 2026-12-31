# records the names of a set, listens to every one and takes the bad ones again; keeps the best take of each (rec.db), can be
# stopped and goes on where it was: aufnehmen.py <set> <voice> [how many]. REC=<file>: the store, one for each voice; TAKES: at most
# so many takes of a name
import os,sys,json,re,time,sqlite3,random,numpy as np
import st3ov,ziel,sonder,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err,rough
TAG={'nb':'na'}; BAT=int(os.environ.get('BAT','10'))
db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60); db.execute('pragma journal_mode=wal'); db.execute('create table if not exists c (k text, t text, takes int, e real, how text, heard text, pcm blob, primary key(k,t))'); db.commit()
def parts(w,l):
    """a compound with a hyphen between its parts: read more clearly"""
    if len(w)<9 or not w.isalpha(): return w
    if l=='de':
        import wort_de; c=wort_de.comp(w)
        if not c:
            return w
        n=[len(p) for p,_ in c]
        if len(n)==1:
            # in the dictionary as a whole: cut where the longest known last part begins
            for i in range(4,len(w)-3):
                b=w[i:]
                if wort_de.look(b[:1].upper()+b[1:],True) and wort_de.comp(w[:i],1): return w[:i]+'-'+b[:1].upper()+b[1:]
            return w
        a=w[:sum(n[:-1])]; return a+'-'+w[len(a):][:1].upper()+w[len(a)+1:]
    if l in('sv','nb'):
        import nst; s=nst.split(w.lower(),nst.load(l))
        if s and len(s)>1: b=s[-1]; return w[:len(w)-len(b)]+'-'+b
    return w
def ways(r,l):
    """the takes of a name, one after the other: (text for the voice, steps, speed)"""
    t,x,p,_,la=r; t=x if sonder.has(t) else t; W=[(x,6,.95),(x,8,.95)]
    if la:
        W+=[(t,8,.95),(x,10,.88),(x+'!',8,.95),(t,10,.9)]
        if l=='it': import wort_it; W[2]=(wort_it.akz(x,p),8,.95)
    # (a small first letter reads better at times, never worse on the whole)
    elif l in('fr','it','pl'):
        W+=[(x[:1].lower()+x[1:],8,.95),(x,10,.88),(t if t!=x and l!='it' else x+',',10,.9),(x+'!',8,.95)]
        if l=='fr': import wort_fr; W[2]=(wort_fr.mute(W[2][0]),8,.95)
    else:
        y=re.sub(r"[^\W\d_]+",lambda m: parts(m.group(0),l),t)
        W+=[(y,8,.95),(y,10,.88),(x,10,.88),(t[:1].upper()+t[1:]+'!',8,.95)]
    return W
# Norwegian names: Piper's Norwegian voice, from sounds (the dictionary's or eSpeak's); the takes: (sounds, noise, speed)
def piper(J):
    from sprich import raw; from ph import ph
    return [raw('no_NO-talesyntese-medium',(r[2] if w[0]=='nst' else ph('nb',r[0]).strip())+'.',speed=w[2],noise=w[1],w=w[1]) for r,w in J]
PW=[('nst',.333,1.15),('espeak',.333,1.15),('nst',.5,1.15),('nst',.333,1.3),('espeak',.5,1.25),('nst',.6,1.2)]
def twin(k,l,R):
    """the same name in the sister set (Latin and living names have some in common): once recorded, taken over"""
    if l not in('fr','it','pl'): return
    o=k[3:] if k.startswith('la-') else 'la-'+k; P={r[0]:r[1:3] for r in ziel.items(o)}; T=[(r[0],) for r in R if P.get(r[0])==r[1:3]]
    n=db.total_changes; db.executemany('insert or ignore into c select ?,t,takes,e,how,heard,pcm from c where k=? and t=?',[(k,o,t) for t, in T]); db.commit(); print(k,len(T),'Namen auch in',o,'| übernommen',db.total_changes-n,flush=True)
def run(k,v,limit=None):
    abstand.lang=l=k[-2:]; R=ziel.items(k)[:limit]; twin(k,l,R); good=.13 if k=='la-en' else .10 if k.startswith('la-') else .14; t0=time.time(); made=0
    have={t:(n,e) for t,n,e in db.execute('select t,takes,e from c where k=?',(k,))}; ST={r[0]:list(have.get(r[0],(0,9))) for r in R}
    for take in range(min(6,int(os.environ.get('TAKES','6')))):
        J=[r for r in R if ST[r[0]][0]<=take and ST[r[0]][1]>good]
        if not J: continue
        J=[(r,PW[take] if v=='piper' else ways(r,l)[take]) for r in J]; J.sort(key=lambda j:(j[1][1],j[1][2],len(j[0][0]) if v=='piper' else len(j[1][0])))
        for i in range(0,len(J),BAT):
            b=J[i:i+BAT]
            for key in sorted({(j[1][1],j[1][2]) for j in b}):
                c=[j for j in b if (j[1][1],j[1][2])==key]
                A=[loud(trim(a),-17.0) for a in (piper(c) if v=='piper' else st3ov.say([j[1][0] for j in c],TAG.get(l,l),v,key[0],key[1],seed=(hash((take,i))&0xffff)))]; H=hear(A)
                for (r,w),a,h in zip(c,A,H):
                    e=err(r[2],h) if r[2] else 0.; made+=1; s=ST[r[0]]
                    # a much too long or short take is a slip of the voice
                    n=len(a)/22050; want=.35+.065*len(r[0])
                    if n>want*2.2 or n<want*.35: e+=.3
                    if e<s[1]: db.execute('insert or replace into c values (?,?,?,?,?,?,?)',(k,r[0],take+1,float(e),w[0],''.join(h),(np.clip(a,-1,1)*32767).astype('<i2').tobytes())); s[1]=e
                    else: db.execute('update c set takes=? where k=? and t=?',(take+1,k,r[0]))
                    s[0]=take+1
            if i//BAT%20==0: db.commit()
        db.commit(); E=np.array([ST[r[0]][1] for r in R]); print(k,v,'Durchgang',take+1,len(J),'Namen','| falsch %.1f %%, schlechtestes Zehntel %.0f %%, über der Grenze %d'%(100*E.mean(),100*np.sort(E)[-max(1,len(E)//10):].mean(),(E>good).sum()),'| %.0f s, %.2f s je Aufnahme'%(time.time()-t0,(time.time()-t0)/max(1,made)),flush=True)
if __name__=='__main__': run(sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else None)
