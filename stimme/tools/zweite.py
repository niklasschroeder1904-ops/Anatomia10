# a second round for names that the voice reads wrongly however often it speaks them: written another way (English: the ch, ae and
# the like of Latin and Greek words as an English reader would write their sound; German: a few words) or read as another language reads it (Latin in
# the Nordic languages and in Spanish). The listening program decides again: REC=<store> zweite.py <set> <voice>
import os,sys,re,time,sqlite3,numpy as np
import st3ov,ziel,ensay,abstand
from hoeren_ov import hear; from sprich import trim,loud; from abstand import err
EN={'aorta':'Ayorta|Ay-orta','aortae':'Ayortee','aorticus':'Ayorticus','aortic':'Ayortic|Ay-ortic','brachii':'Braykee-eye|Braykiai','brachial':'Braykial|Braykeeal','brachialis':'Braykialis|Braykiaylis','brachium':'Braykium','antebrachium':'Anti-braykium','antebrachii':'Anti-braykee-eye|Anti-braykiai','antebrachial':'Anti-braykial','intercostobrachial':'Intercosto-braykial','coracobrachialis':'Coraco-braykialis|Coraco-braykiaylis','brachioradialis':'Braykio-raydialis|Braykio-radialis','brachiocephalic':'Braykio-cephalic|Braykiosefalic','brachiocephalicus':'Braykio-cephalicus',
'bronchus':'Bronkus','bronchi':'Bronkai|Bronk-eye','bronchial':'Bronkial','bronchiole':'Bronkiole','bronchomediastinal':'Bronko-mediastinal','bronchopulmonary':'Bronko-pulmonary','trachea':'Traykia|Traykeea','tracheal':'Traykial','cricotracheal':'Cricotraykial|Crico-traykial','trochlea':'Trocklia|Troklia','trochlear':'Trocklear|Troklear','supratrochlear':'Supra-trocklear|Supratroklear','arachnoid':'Araknoid','subarachnoid':'Sub-araknoid|Subaraknoid',
'concha':'Konka','conchae':'Konkee','choanae':'Koanee|Ko-anee','nuchal':'Nookal|Newkal','choroid':'Koroid','choroidal':'Koroidal','cochlea':'Cocklia|Koklia','cochlear':'Cocklear|Koklear','vestibulocochlear':'Vestibulo-cocklear|Vestibulokoklear','splanchnic':'Splanknic','ischium':'Iskium','ischii':'Iskee-eye|Iskiai','ischial':'Iskial','ischiopubic':'Iskio-pubic','ischioanal':'Iskio-aynal','ischiocavernosus':'Iskio-cavernosus','ischiofemoral':'Iskio-femoral','trochanter':'Trokanter','intertrochanteric':'Inter-trokanteric','trochanteric':'Trokanteric',
'chorda':'Korda','chordae':'Kordee','tendineae':'Tendinnee-ee|Tendinee','chiasm':'Kyazm|Kiasm','chiasmatic':'Kyazmatic|Kiasmatic','suprachiasmatic':'Supra-kyazmatic|Suprakiasmatic','synchondrosis':'Sinkondrosis','achilles':'Akillees','chyli':'Kylie|Kyelye','bochdalek':'Bokdalek','cupula':'Kewpyula|Cupyula','uvula':'Yoovyula|Uvyula','uvulae':'Yoovyulee|Uvyulee','ulna':'Ullna|Ul-na','ileum':'Illium|Illeum','iliopsoas':'Ilio-soas|Illio-so-as','psoas':'Soas|So-as','mucus':'Mewcus','manus':'Maynus','talus':'Taylus',
'labii':'Laybee-eye|Laybiai','labium':'Laybium','majus':'Mayjus','caecum':'Seecum','cavum':'Kayvum','cava':'Kayva','vera':'Veera','thymic':'Thigh-mic|Thymick','isthmus':'Ismus','omohyoid':'Ohmo-hyoid','diaphragm':'Diafram','bunion':'Bunnion|Bunyon','hamate':'Haymate','radiata':'Raydiayta|Raydeeahta','serrata':'Serrayta','arcuata':'Arkyuayta|Arcuayta','arcuatum':'Arkyuaytum|Arcuaytum','conjugata':'Conjugayta','veli':'Veelye','palatini':'Palatyny','nasi':'Nayzye|Nayzai','oculi':'Ockyulye|Okkyulai','thenar':'Theener','hepar':'Heepar','palatum':'Palaytum','mediale':'Meedialee|Mediaylee','laterale':'Lateraylee','collaterale':'Collateraylee','rami':'Raymye|Raymai','hiatus':'High-aytus','vagina':'Vajyna','tissue':'Tishoo','nasion':'Nayzion','caudati':'Cawdaytye','striatum':'Stry-aytum','jejunales':'Jejoonaylees','ileales':'Illeeaylees'}
W=re.compile(r"[^\W\d_]+")
def en(t,base,i):
    """the name with the i-th way of writing each of its words; None if it has none of them"""
    H=[0]
    def f(m):
        a=EN.get(m.group(0).lower())
        if not a: return None
        H[0]+=1; a=a.split('|'); return a[min(i,len(a)-1)]
    o=W.findall(t); b=W.findall(base)
    if len(o)!=len(b): base=t; b=o
    it=iter([f(re.match(r'.*',w)) or x for w,x in zip(o,b)]); r=W.sub(lambda m: next(it),base); return r if H[0] else None
# German: "Quer-" came out as "Ker-", "Aorta" as "Auta", the z of "Zehen" and "Zähne" as s, the last sound of "Arterie" was missing
DE=[[(r'Qu','Kw'),(r'qu','kw'),(r'Aort','Aorrt'),(r'aort','aorrt'),(r'rterie\b','rteriä'),(r'\bZ(?=[aeouäöü])','Ts'),(r'tchen\b','t-chen'),(r'\bkoan','ko-an')],
    [(r'Qu','Kw'),(r'qu','kw'),(r'Aort','A-orrt'),(r'aort','a-orrt'),(r'rterie\b','rteri-e'),(r'\bZehen\b','Zehenn'),(r'tchen\b','dchen'),(r'\bkoan','ko-ahn')]]
def de(x,i):
    y=x
    for a,b in DE[i]: y=re.sub(a,b,y)
    return y if y!=x else None
# "Aorta" has three syllables: a and o side by side, not "au" (which the measure takes for nearly the same)
def slip(k,t,h): return .1 if k[-2:]=='de' and len(re.findall('aort',t.lower()))>len(re.findall('[aɑ]ː?[ɑɔo]',h)) else 0.
S=lambda k,t: (ziel.D[k]['n'].get(t) or {}).get('s') or t
def ways(k,r):
    t,x,_,_,la=r; l=k[-2:]
    if l=='en':
        A=[en(t,x,0),en(t,x,1)]; A=[(a,'en') for i,a in enumerate(A) if a and a not in A[:i]]; return [(*a,8,.95) for a in A]+[(*a,10,.88) for a in A] if A else []
    # (only the neighbours: a German reading has German r and s; its own words a Nordic language reads itself, but for a few)
    if l=='de': A=[(a,'de') for a in (de(x,0),de(x,1)) if a]; return [(*a,8,.95) for a in A]+[(*a,10,.9) for a in A[:1]]
    if k=='la-nb': A=[(S('la-sv',t),'sv'),(S('la-sv',t),'da')]
    elif k=='la-sv': A=[(S('la-nb',t),'na'),(S('la-nb',t),'da')]
    elif k=='la-es': A=[(S('la-es',t).replace('ch','c'),'es'),(S('la-sv',t),'it')]
    elif k=='sv': A=[(t,'de')] if re.search(r'(?i)skelet|genu\b',t) else [(re.sub(r'(?i)gelé','schelé',t).replace('ch','k').replace('ae','e').replace('Portio','Portsio'),'sv')]
    elif k=='es': A=[(re.sub(r'(?i)coa','cooá',t,1),'es'),(t,'it')]
    else: A=[]
    A=[a for i,a in enumerate(A) if a[0]!=x and a not in A[:i] or a[1] not in (l,'na')]; return [(*a,8,.95) for a in A]
AB={'de':.06,'la-de':.08,'en':.05,'la-en':.12,'la-nb':.13,'la-sv':.14,'la-es':.18,'sv':.17,'es':.2}
def run(k,v):
    abstand.lang=k[-2:]
    if k not in AB: return
    db=sqlite3.connect(os.environ.get('REC','rec.db'),timeout=60); t0=time.time(); E={t:(n,e+slip(k,t,h)) for t,n,e,h in db.execute('select t,takes,e,heard from c where k=?',(k,))}
    J=[(r,w) for r in ziel.items(k) if r[0] in E and E[r[0]][1]>AB[k] and re.search(os.environ.get('NUR',''),r[0]) for w in ways(k,r)]; J.sort(key=lambda j:(j[1][1],j[1][2],j[1][3],len(j[1][0]))); alt=np.mean([e for _,e in E.values()]); now={t:e for t,(_,e) in E.items()}; new={}
    for i in range(0,len(J),10):
        b=J[i:i+10]
        for q in sorted({j[1][1:] for j in b}):
            c=[j for j in b if j[1][1:]==q]; A=[loud(trim(a),-17.0) for a in st3ov.say([j[1][0] for j in c],q[0],v,q[1],q[2],seed=(hash((i,77))&0xffff))]; H=hear(A)
            for (r,w),a,h in zip(c,A,H):
                e=err(r[2],h) if r[2] else 0.; n=len(a)/22050; want=.35+.065*len(r[0])
                if n>want*2.2 or n<want*.35: e+=.3
                p=slip(k,r[0],''.join(h)); e+=p
                # (another language's reading only where it is plainly the right one: its accent comes with it)
                own=w[1]=={'nb':'na'}.get(k[-2:],k[-2:])
                if e<now[r[0]]-.02 and (own or e<=.10 and e<E[r[0]][1]-.08):
                    now[r[0]]=float(e); new[r[0]]=(w[0],w[1],''.join(h)); db.execute('update c set takes=?,e=?,how=?,heard=?,pcm=? where k=? and t=?',(E[r[0]][0],float(e-p),w[1]+': '+w[0],''.join(h),(np.clip(a,-1,1)*32767).astype('<i2').tobytes(),k,r[0]))
        if i%200==0: db.commit()
    db.commit(); print(k,v,'zweite Runde:',len({r[0] for r,_ in J}),'Namen,',len(new),'besser | falsch vorher %.1f %%, jetzt %.1f %% | %.0f s'%(100*alt,100*np.mean(list(now.values())),time.time()-t0),flush=True)
    if '-v' in sys.argv: [print('  %3.0f > %3.0f'%(100*E[t][1],100*now[t]),t[:44].ljust(44),w[1],w[0][:44].ljust(44),w[2]) for t,w in sorted(new.items(),key=lambda x: now[x[0]]-E[x[0]][1])[:int(os.environ.get('N','40'))]]
if __name__=='__main__': run(sys.argv[1],sys.argv[2])
