# names that came later -> one more pack at the end of a set's list, all others stay as they are:
# nachtrag.py <folder of the voice> <version> <set> … [=<name>] (REC=<file>: the store). With =<name>: this name, which was read
# wrongly, once more; what comes later in the list counts
import os,sys,json,sqlite3,numpy as np,ziel,opus
from fertig import lead
PER=12
db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60)
W=[a[1:] for a in sys.argv[3:] if a[0]=='=']
for k in [a for a in sys.argv[3:] if a[0]!='=']:
    folder,ver=sys.argv[1:3]; f=f'{folder}/{k}.{ver}.json'; P=json.load(open(f,encoding='utf-8'))['p']; have={t for p in P for t in p[::2]}; T=W or [r[0] for r in ziel.items(k) if r[0] not in have]
    C={t:db.execute('select pcm from c where k=? and t=?',(k,t)).fetchone() for t in T}; M=[t for t in T if not C[t]]
    if M: print(k,'fehlen',len(M),M[:5]); continue
    for i in range(0,len(T),PER):
        m=[opus.encode(lead(np.frombuffer(C[t][0],'<i2').astype(np.float32)/32767)) for t in T[i:i+PER]]
        open(f'{folder}/{k}-{len(P)}.{ver}.bin','wb').write(b''.join(m)); P.append([y for t,b in zip(T[i:i+PER],m) for y in (t,len(b)//opus.SIZE)])
    json.dump({'p':P},open(f,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':')); print(k,'neu:',T,flush=True)
