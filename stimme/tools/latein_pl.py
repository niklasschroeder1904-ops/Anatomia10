# Latin in Polish, two things the voice likes to do as in Polish words: a soft s or z before i ("oshis" for "ossis"), and g before e
# as in "Dschungel". Lists the names where the recogniser hears it: latein_pl.py <store>…
import sys,re,sqlite3,ziel
R={r[0]:r for r in ziel.items('la-pl') if r[4]}
for f in sys.argv[1:]:
    H=[(t,h) for t,h in sqlite3.connect('file:'+f+'?mode=ro',uri=True,timeout=60).execute("select t,heard from c where k='la-pl'") if t in R]
    for name,X in (('soft s, z',[(t,h) for t,h in H if re.search("[sz]'i",R[t][1]) and re.search('[ʃɕʒʑ]',h) and not re.search('sch|sz|ż|ś',R[t][1])]),('g as in Dschungel',[(t,h) for t,h in H if h.count('dʒ')>R[t][2].count('dʒ') and not re.search(r'\d',t)])):
        print(f,name+':',len(X),' · '.join(f'{t} [{h}]' for t,h in X[:14]))
