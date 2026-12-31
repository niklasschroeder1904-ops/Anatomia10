# what was heard measured again with the present rules: neu_messen.py <store> <set> [how many to show] [write]
import sys,sqlite3,ziel,abstand
s,k=sys.argv[1:3]; n=int(sys.argv[3]) if len(sys.argv)>3 else 30; abstand.lang=k[-2:]; R={r[0]:r for r in ziel.items(k)}; d=sqlite3.connect(s,timeout=60)
Q=[(abstand.err(R[t][2],h),e,t,how,h) for t,e,how,h in d.execute('select t,e,how,heard from c where k=?',(k,)) if t in R]; Q.sort(reverse=True)
print(k,len(Q),'names, wrong before %.1f %%, now %.1f %%'%(100*sum(q[1] for q in Q)/len(Q),100*sum(q[0] for q in Q)/len(Q)),'| good (<= 5 %%): %d, > 14 %%: %d, > 25 %%: %d'%(sum(q[0]<=.05 for q in Q),sum(q[0]>.14 for q in Q),sum(q[0]>.25 for q in Q)))
for e,o,t,how,h in Q[:n]: print('%3.0f %3.0f'%(100*e,100*o),t[:40].ljust(40),'|',(how if how!=t else '=')[:36].ljust(36),'|',abstand.rough(R[t][2])[:34].ljust(34),'|',abstand.rough(h)[:34].ljust(34),'|',h[:44])
if 'write' in sys.argv: d.executemany('update c set e=? where k=? and t=?',[(float(q[0]),k,q[2]) for q in Q]); d.commit()
