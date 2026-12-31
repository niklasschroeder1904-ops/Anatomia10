# names whose spelling for the voice has changed since are taken out of the store, so that aufnehmen.py records them anew:
#   neu_auf.py merken            before a change: keeps how every name of the six sets is spelled now (neu_auf.json)
#   neu_auf.py <store> <set>…    after it
import sys,json,sqlite3,ziel
A=sys.argv[1:]
if A==['merken']: json.dump({k:{r[0]:r[1] for r in ziel.items(k)} for k in ('fr','it','pl','la-fr','la-it','la-pl')},open('neu_auf.json','w'),ensure_ascii=False); sys.exit()
O=json.load(open('neu_auf.json')); d=sqlite3.connect(A[0],timeout=1500)
for k in A[1:]:
    T=[(k,r[0]) for r in ziel.items(k) if O[k].get(r[0])!=r[1]]; n=d.total_changes; d.executemany('delete from c where k=? and t=?',T); d.commit()
    print(k,len(T),'names written another way now,',d.total_changes-n,'taken out |',' · '.join(t for _,t in T[:6]))
