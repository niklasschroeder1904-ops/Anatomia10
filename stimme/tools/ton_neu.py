# Italian names with the stress on a wrong vowel (abstand.slip) are taken out of the store, in both sets if they share the recording,
# so that aufnehmen.py records them anew: ton_neu.py <store>
import sys,sqlite3,ziel,abstand
d=sqlite3.connect(sys.argv[1],timeout=1500); abstand.lang='it'; R={k:{r[0]:r for r in ziel.items(k)} for k in ('la-it','it')}
B={k:{t for t,h in d.execute('select t,heard from c where k=?',(k,)) if t in R[k] and abstand.slip(R[k][t][2],h)} for k in R}
X={t for k in B for t in B[k]}
for k in R:
    T=[t for t in X if t in B[k] or t in R[k] and R['la-it' if k=='it' else 'it'].get(t,[0]*3)[1:3]==R[k][t][1:3]]; n=d.total_changes
    d.executemany('delete from c where k=? and t=?',[(k,t) for t in T]); d.commit(); print(k,len(B[k]),'wrong,',d.total_changes-n,'taken out |',' · '.join(sorted(T))[:1500])
