# medical Latin as it is spoken in German, Swedish, Norwegian, Spanish, English, French, Italian and Polish, in the sounds the voices have learnt
import re
from betonung import stress
V='aeiouy'
TOK=['sch','ch','ph','th','rh','qu','ck','bb','cc','dd','ff','gg','ll','mm','nn','pp','rr','ss','tt','zz']
def split(w):
    """the word as a list of units: ('V', letters, number) and ('C', letters)"""
    s,N=stress(w); at={a:(b,i) for i,(a,b) in enumerate(N)}; U=[]; i=0
    while i<len(w):
        if i in at: b,k=at[i]; U.append(['V',w[i:b],k]); i=b; continue
        for t in TOK:
            if w.startswith(t,i) and all(j not in at for j in range(i,i+len(t))): U.append(['C',t]); i+=len(t); break
        else: U.append(['C',w[i]]); i+=1
    return U,s,len(N)
LIQ={'l','r','rh'}; STOP={'b','c','d','f','g','p','t','ch','ph','th'}
def is_open(U,j):
    """does the syllable of the vowel U[j] end with it"""
    c=[]; k=j+1
    while k<len(U) and U[k][0]=='C': c.append(U[k][1]); k+=1
    if k==len(U): return not c
    if not c: return True
    if len(c)==1: return c[0] not in('x','sch') and not (len(c[0])==2 and c[0][0]==c[0][1])
    if len(c)==2 and c[0] in STOP and c[1] in LIQ: return True
    return False
front=lambda U,k: k<len(U) and U[k][0]=='V' and (U[k][1][0] in 'eiy' or U[k][1] in('ae','oe'))
vow=lambda U,k: 0<=k<len(U) and U[k][0]=='V'
def marks(s,n):
    """the stress marks by syllable: main, and a light one before it in long words"""
    M={s:'ˈ'}
    if s>=2: M[0]='ˌ'
    if s>=4: M[s-2]='ˌ'
    return M
# prefixes that end their syllable whatever follows ("sub-occipitalis", "inter-osseus")
PRE=re.compile(r'^(sub|inter|ab|ad|ob|trans)(?=[a-z]{3})')
NOPRE=re.compile(r'^(abdo|aditus|adip|adeno|obliq|obex|interni|interna|internu|subul|subic|transit|ob[aeiou]|ab[aeiou]|ad[aeiou])')

# ---------------------------------------------------------------- German
DE_X={'calcitonin':'kaltsiːtoːnˈiːn','kiesselbachi':'kˈiːsəlbaxiː','wernicke':'vˈɛɾnɪkə','broca':'brˈoːkɑː','tabatière':'tabatjˈɛːɾ','os':'ˈɔs','et':'ɛt',
 'pes':'pˈeːs','diploe':'dˈiːploːeː','lien':'lˈiːɛn','raphe':'rˈɑːfeː','psoas':'psˈoːas','iliopsoas':'ˌiːliːoːpsˈoːas','facies':'fˈɑːtsiːɛs','paries':'pˈɑːriːɛs','stapes':'ʃtˈɑːpɛs','willisii':'vɪlˈɪsiːiː',
 'brachii':'brˈaxiːiː','brachium':'brˈaxiːʊm','antebrachii':'antəbrˈaxiːiː','antebrachium':'antəbrˈaxiːʊm','atlas':'ˈatlas','et.':'ɛt'}
DE_L={'a':'ɑː','e':'eː','i':'iː','o':'oː','u':'uː','y':'yː','ae':'ɛː','oe':'øː','au':'aʊ','eu':'ɔø','ei':'aɪ'}
DE_S={'a':'a','e':'ɛ','i':'ɪ','o':'ɔ','u':'ʊ','y':'ʏ','ae':'ɛ','oe':'œ','au':'aʊ','eu':'ɔø','ei':'aɪ'}
def de(w):
    if w in DE_X: return DE_X[w]
    m=PRE.match(w)
    U,s,n=split(w); M=marks(s,n); r=''
    for j,u in enumerate(U):
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''
        if u[0]=='V':
            v,k=u[1],u[2]; st=M.get(k,''); op=is_open(U,j); main=k==s
            tail=''.join(x[1] for x in U[j+1:])
            if m and not NOPRE.match(w) and k==len([x for x in U[:j] if x[0]=='V']) and k==(1 if m.group(1)=='inter' else 0): op=False
            if v=='i' and vow(U,j+1) and not main and p in('t',) and r.endswith('ts'): r+='j'; continue
            if n==1: x=DE_L[v] if (tail=='' or len(tail)==1) else DE_S[v]
            elif main: x=DE_L[v] if op else DE_S[v]
            elif tail=='': x=DE_L[v]
            elif tail=='s' and v=='e': x='eː'
            elif tail=='n' and v=='e' and p: x='ə' if U[j-1][0]=='C' else 'ɛ'
            elif tail=='r' and v=='e': r+=st+'ɜ'; break
            elif tail=='r' and v in 'oau': x=DE_L[v]
            elif op: x='a' if v=='a' else DE_L[v]
            else: x=DE_S[v]
            r+=st+x; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0
        if c in('b','bb'): x='p' if (last or nx[:1] in 'cdsftpvxk' and nx[:1]!='' and not b4) else 'b'
        elif c=='c': x='ts' if f else 'k'
        elif c=='cc': x='kts' if f else 'k'
        elif c=='sch': x='sç' if not i0 else 'ʃ'
        elif c=='ch':
            q=U[j-1][1] if j and U[j-1][0]=='V' else ''
            x=('ç' if f else 'k') if i0 else ('x' if q[-1:] in('a','o','u') and q!='eu' else 'ç')
        elif c in('d','dd'): x='t' if last or (nx=='v') else 'd'
        elif c in('f','ff','ph'): x='f'
        elif c in('g','gg'): x='k' if last else 'ɡ'
        elif c=='h': x='h'
        elif c=='n' and nx[:1] in('g','k','q','x') or c=='n' and nx in('c','cc') and not front(U,j+2) : x='ŋ'
        elif c in('n','nn'): x='n'
        elif c=='qu': x='kv'
        elif c in('r','rr','rh'): x='r' if b4 else 'ɾ'
        elif c=='s':
            if i0: x='z' if b4 else ('ʃ' if nx in('p','t') and not (nx=='p' and len(U)>2 and U[2][1]=='l') else 's')
            elif nx=='c' and front(U,j+2): x='s'
            elif nx in('p','t') and vow(U,j-1) and re.match(r'(spin|stern|styl)',w[len(''.join(y[1] for y in U[:j])):]): x='ʃ'
            elif b4 and (vow(U,j-1) or p in('n','l','r','m')) and not re.match(r'^trans',w): x='z'
            else: x='s'
        elif c=='ss': x='s'
        elif c in('t','tt','th'):
            x='ts' if c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x') else 't'
        elif c in('v','w'): x='v'
        elif c=='u': x='v'
        elif c=='x': x='ks'
        elif c in('z','zz'): x='ts'
        elif c=='ck': x='k'
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r

# ---------------------------------------------------------------- Swedish and Norwegian
SV={'L':{'a':'ɑː','e':'eː','i':'iː','o':'uː','u':'ʉː','y':'yː','ae':'ɛː','oe':'øː','au':'ɑːʉː','eu':'eːʉː','ei':'ɛj'},
    'S':{'a':'a','e':'ɛ','i':'ɪ','o':'ɔ','u':'ɵ','y':'y','ae':'ɛ','oe':'œ','au':'ɑːʉː','eu':'eːʉː','ei':'ɛj'},
    'U':{'a':'a','e':'eː','i':'iː','o':'uː','u':'ʉː','y':'yː','ae':'eː','oe':'øː','au':'ɑːʉː','eu':'eːʉː','ei':'ɛj'},'or':'ɔr','a':'a'}
NB={'L':{'a':'a','e':'eː','i':'iː','o':'uː','u':'ʉː','y':'yː','ae':'ɛː','oe':'øː','au':'aʊ','eu':'eːʉː','ei':'aɪ'},
    'S':{'a':'ɑ','e':'ɛ','i':'ɪ','o':'ɔ','u':'ʉ','y':'y','ae':'ɛ','oe':'œ','au':'aʊ','eu':'eːʉː','ei':'aɪ'},
    'U':{'a':'ɑ','e':'eː','i':'iː','o':'uː','u':'ʉː','y':'yː','ae':'eː','oe':'øː','au':'aʊ','eu':'eːʉː','ei':'aɪ'},'or':'uːr','a':'ɑ'}
SV_X={'calcitonin':'kalsiːtuːnˈiːn','kiesselbachi':'kˈɪsəlbakiː','wernicke':'vˈɛrnɪkə','tabatière':'tabatjˈɛːr','os':'ˈuːs','et':'ɛt','diploe':'dˈiːpluːeː','psoas':'psˈuːas','iliopsoas':'ˌiːliːuːpsˈuːas'}
NB_X={'calcitonin':'kɑlsiːtuːnˈiːn','kiesselbachi':'kˈɪsəlbɑkiː','wernicke':'vˈarnɪkə','tabatière':'tɑbɑtjˈɛːr','os':'ˈuːs','et':'ɛt','diploe':'dˈiːpluːeː','psoas':'psˈuːɑs','iliopsoas':'ˌiːliːuːpsˈuːɑs'}
def nord(w,T,X,sv):
    if w in X: return X[w]
    U,s,n=split(w); M=marks(s,n); r=''; m=PRE.match(w)
    for j,u in enumerate(U):
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''
        if u[0]=='V':
            v,k=u[1],u[2]; st=M.get(k,''); op=is_open(U,j); main=k==s; tail=''.join(x[1] for x in U[j+1:])
            if m and not NOPRE.match(w) and k==(1 if m.group(1)=='inter' else 0): op=False
            e_r=v=='e' and nx[:1]=='r' and not sv
            if n==1: x=T['L'][v] if len(tail)<=1 else T['S'][v]
            elif main: x=T['L'][v] if op else ('a' if e_r else T['S'][v])
            elif tail=='': x=T['a'] if v=='a' else T['U'][v]
            elif tail=='s' and v=='e': x='eː'
            elif tail in('n','r') and v=='e': x='ə'
            elif tail=='r' and v=='o': r+=st+T['or']; break
            elif op: x=T['U'][v]
            else: x='a' if e_r else T['S'][v]
            r+=st+x; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0
        if c=='c': x='s' if f else 'k'
        elif c=='cc': x='ks' if f else 'k'
        elif c=='sch': x='sk'
        elif c in('ch','ck'): x='k'
        elif c in('ph','ff'): x='f'
        elif c in('th','tt'): x='t'
        elif c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x'): x='ts'
        elif c=='g' and nx=='n' and vow(U,j-1): x='ŋ'
        elif c in('g','gg'): x='ɡ'
        elif c=='n' and (nx[:1] in('g','k','q','x') or nx in('c','cc') and not front(U,j+2) or nx=='ch'): x='ŋ'
        elif c=='qu': x='kv'
        elif c in('v','w','u'): x='v'
        elif c=='x': x='ks'
        elif c in('z','zz'): x='s'
        elif c=='rh': x='r'
        elif c=='s' and nx=='c' and front(U,j+2): x=''
        elif len(c)==2 and c[0]==c[1]: x='ɡ' if c[0]=='g' else c[0]
        else: x=c
        r+=x
    if sv:
        for a,b in(('rs','ʂ'),('rt','ʈ'),('rd','ɖ'),('rn','ɳ'),('rl','ɭ')): r=re.sub(a+r'(?!ː)',b,r)
    else: r=re.sub(r'rs(?=[ˈˌ]?[aeiouyɑɛɪɔʉœ])','rʃ',r)
    return r
sv=lambda w: nord(w,SV,SV_X,True)
nb=lambda w: nord(w,NB,NB_X,False)

# ---------------------------------------------------------------- Spanish
ES_V={'a':'a','e':'e','i':'i','o':'o','u':'u','y':'i','ae':'e','oe':'e','au':'aʊ','eu':'eʊ','ei':'eɪ'}
ES_X={'calcitonin':'kˌalθitonˈin','kiesselbachi':'kˈiselβaki','wernicke':'bˈeɾnike','tabatière':'taβatjˈeɾ','et':'et','diploe':'dˈiploe'}
def es(w,prev=''):
    if w in ES_X: return ES_X[w]
    U,s,n=split(w); M=marks(s,n); r=''
    for j,u in enumerate(U):
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''
        if u[0]=='V':
            v,k=u[1],u[2]; st=M.get(k,''); main=k==s
            if v in('i','y') and vow(U,j+1) and not main and j and not vow(U,j-1) and U[j+1][1]!='i' and not (len(U)>j-2>=0 and U[j-2][0]=='C' and U[j-1][1] in LIQ): r+='j'; M.pop(k,None) if k in M else None; continue
            if v=='u' and vow(U,j+1) and not main and j and not vow(U,j-1) and U[j+1][1]!='u': r+='w'; continue
            x=ES_V[v]
            if x=='e' and nx in('n','nn') and not last and j+2<len(U) and not vow(U,j+2): x='ɛ'
            r+=st+x; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0
        q=(prev[-1:] if i0 else r[-1:]); soft=bool(q) and q not in 'nmŋ'
        if c=='c': x='θ' if f else 'k'
        elif c=='cc': x='kθ' if f else 'k'
        elif c=='sch': x='sk'
        elif c in('ch','ck','k'): x='k'
        elif c in('ph','ff'): x='f'
        elif c in('th','tt'): x='t'
        elif c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x'): x='θ'
        elif c in('g','gg'): x='x' if f else ('ɣ' if soft else 'ɡ')
        elif c in('b','bb','v','w'): x='β' if soft else 'b'
        elif c in('d','dd'): x='ð' if soft and q!='l' else 'd'
        elif c=='n' and (nx[:1] in('k','q','x') or nx in('c','cc','g') and not front(U,j+2) or nx=='ch'): x='ŋ'
        elif c=='qu': x='kw'
        elif c=='u': x='w'
        elif c=='x': x='ks' if not i0 else 's'
        elif c in('z','zz'): x='θ'
        elif c=='j': x='ʝ'
        elif c=='h': x=''
        elif c in('rr','rh'): x='r'
        elif c=='r': x='r' if i0 or q in 'nls' and q else 'ɾ'
        elif c=='p' and i0 and nx in('s','t','n'): x=''
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r

# ---------------------------------------------------------------- English (as said in American medical schools)
EN_X={'calcitonin':'kˌælsɪtˈoʊnɪn','kiesselbachi':'kˈiːsəlbˌɑːkaɪ','wernicke':'vˈɜːnɪkə','tabatière':'tˌæbɐtjˈɛɹ','os':'ˈɑːs','et':'ɛt','diploe':'dˈɪploʊˌiː','psoas':'sˈoʊəs','iliopsoas':'ˌɪlioʊsˈoʊəs',
 'fascia':'fˈæʃiə','fasciae':'fˈæʃiˌiː','trachea':'tɹˈeɪkiə','tracheae':'tɹˈeɪkiˌiː','biceps':'bˈaɪsɛps','triceps':'tɹˈaɪsɛps','quadriceps':'kwˈɑːdɹɪsɛps','facies':'fˈeɪʃiːz','paries':'pˈɛɹiːz','brachii':'bɹˈeɪkiˌaɪ','brachium':'bɹˈeɪkiəm',
 'cerebrum':'sɚɹˈiːbɹəm','cerebri':'sˈɛɹəbɹˌaɪ','vertebra':'vˈɜːtɪbɹə','vertebrae':'vˈɜːtɪbɹˌiː','gluteus':'ɡlˈuːɾiəs','glutea':'ɡlˈuːɾiə','gluteae':'ɡlˈuːɾiˌiː','uterus':'jˈuːɾɚɹəs','uteri':'jˈuːɾɚɹˌaɪ','ureter':'jˈʊɹɪɾɚ','urethra':'jʊɹˈiːθɹə','urethrae':'jʊɹˈiːθɹiː',
 'masseter':'mæsˈiːɾɚ','masseteris':'mˌæsɪtˈɛɹɪs','pancreas':'pˈæŋkɹiəs','larynx':'lˈæɹɪŋks','pharynx':'fˈæɹɪŋks','abdomen':'ˈæbdəmən','abdominis':'æbdˈɑːmɪnɪs','umbilicus':'ʌmbˈɪlɪkəs','duodenum':'dˌuːoʊdˈiːnəm','duodeni':'dˌuːoʊdˈiːnaɪ','patella':'pɐtˈɛlə',
 'meningea':'mənˈɪndʒiə','meningeus':'mənˈɪndʒiəs','laryngeus':'lɚɹˈɪndʒiəs','laryngea':'lɚɹˈɪndʒiə','laryngei':'lɚɹˈɪndʒiˌaɪ','pharyngeus':'fɚɹˈɪndʒiəs','pharyngea':'fɚɹˈɪndʒiə','pharyngeum':'fɚɹˈɪndʒiəm','glossopharyngeus':'ɡlˌɑːsoʊfɚɹˈɪndʒiəs','palatopharyngeus':'pˌælətoʊfɚɹˈɪndʒiəs','stylopharyngeus':'stˌaɪloʊfɚɹˈɪndʒiəs','retropharyngeum':'ɹˌɛtɹoʊfɚɹˈɪndʒiəm','parapharyngeum':'pˌæɹəfɚɹˈɪndʒiəm',
 'coccygeus':'kɑːksˈɪdʒiəs','iliococcygeus':'ˌɪlioʊkɑːksˈɪdʒiəs','pubococcygeus':'pjˌuːboʊkɑːksˈɪdʒiəs','coccygis':'kɑːksˈaɪdʒɪs','oesophagus':'ɪsˈɑːfəɡəs','oesophagi':'ɪsˈɑːfəɡˌaɪ','oesophageus':'ɪsˌɑːfədʒˈiːəs','oesophageae':'ɪsˌɑːfədʒˈiːiː',
 'anus':'ˈeɪnəs','ani':'ˈeɪnaɪ','lien':'lˈaɪən','cor':'kˈɔːɹ','pes':'pˈiːz','clitoris':'klˈɪɾɚɹɪs','ischii':'ˈɪskiˌaɪ','iliacus':'ɪlˈaɪəkəs','iliaca':'ɪlˈaɪəkə','iliacae':'ɪlˈaɪəkˌiː','iliacum':'ɪlˈaɪəkəm','acinus':'ˈæsɪnəs','dorsum':'dˈɔːɹsəm','retina':'ɹˈɛtɪnə','retinae':'ɹˈɛtɪnˌiː','digiti':'dˈɪdʒɪtˌaɪ',
 'popliteus':'pˌɑːplɪtˈiːəs','poplitea':'pˌɑːplɪtˈiːə','poplitei':'pˌɑːplɪtˈiːaɪ','popliteum':'pˌɑːplɪtˈiːəm'}
EN_T={'a':'eɪ','e':'iː','i':'aɪ','o':'oʊ','u':'uː','y':'aɪ','ae':'iː','oe':'iː','au':'ɔː','eu':'uː','ei':'aɪ'}
EN_K={'a':'æ','e':'ɛ','i':'ɪ','o':'ɑː','u':'ʌ','y':'ɪ','ae':'ɛ','oe':'ɛ','au':'ɔː','eu':'uː','ei':'aɪ'}
EN_R={'a':'ɑːɹ','e':'ɜː','i':'ɜː','o':'ɔːɹ','u':'ɜː','y':'ɜː','ae':'ɜː','oe':'ɜː'}
EN_RO={'a':'ɛɹ','e':'ɪɹ','i':'aɪɹ','o':'ɔːɹ','u':'ʊɹ','y':'aɪɹ','ae':'ɪɹ','oe':'ɪɹ','eu':'ʊɹ','au':'ɔːɹ'}
# first parts of compounds with their own vowel
EN_P=[('sterno','stˌɜːnoʊ'),('cleido','klˌaɪdoʊ'),('stylo','stˌaɪloʊ'),('hyo','hˌaɪoʊ'),('mylo','mˌaɪloʊ'),('genio','dʒˌiːnioʊ'),('thyro','θˌaɪɹoʊ'),('crico','kɹˌaɪkoʊ'),('omo','ˌoʊmoʊ'),('ilio','ˌɪlioʊ'),('pubo','pjˌuːboʊ'),('ischio','ˌɪskioʊ'),('costo','kˌɑːstoʊ'),('cerebro','sˌɛɹəbɹoʊ'),('spino','spˌaɪnoʊ'),
 ('neuro','nˌʊɹoʊ'),('gastro','ɡˌæstɹoʊ'),('naso','nˌeɪzoʊ'),('palato','pˌælətoʊ'),('sacro','sˌeɪkɹoʊ'),('tibio','tˌɪbioʊ'),('radio','ɹˌeɪdioʊ'),('ulno','ˌʌlnoʊ'),('humero','hjˌuːmɚɹoʊ'),('coraco','kˌɔːɹəkoʊ'),('acromio','ɐkɹˌoʊmioʊ'),('thoraco','θˌɔːɹəkoʊ'),('vestibulo','vɛstˌɪbjʊloʊ'),('cochleo','kˌɑːklioʊ'),
 ('temporo','tˌɛmpɚɹoʊ'),('parieto','pɚɹˌaɪətoʊ'),('occipito','ɑːksˌɪpɪtoʊ'),('fronto','fɹˌʌntoʊ'),('spheno','sfˌiːnoʊ'),('pterygo','tˌɛɹɪɡoʊ'),('bulbo','bˌʌlboʊ'),('musculo','mˌʌskjʊloʊ'),('brachio','bɹˌeɪkioʊ'),('atrio','ˌeɪtɹioʊ'),('ventriculo','vɛntɹˌɪkjʊloʊ'),('hepato','hˌɛpətoʊ'),('duodeno','dˌuːoʊdˌiːnoʊ'),
 ('pancreatico','pˌæŋkɹiˌæɾɪkoʊ'),('arytaeno','ˌæɹɪtˌiːnoʊ'),('aryteno','ˌæɹɪtˌiːnoʊ'),('glosso','ɡlˌɑːsoʊ'),('infra','ˌɪnfɹə'),('supra','sˌuːpɹə'),('inter','ˌɪntɚ'),('retro','ɹˌɛtɹoʊ'),('semi','sˌɛmi'),('sub','sˌʌb'),('trans','tɹˌæns'),('para','pˌæɹə'),('hypo','hˌaɪpoʊ'),('epi','ˌɛpɪ'),('peri','pˌɛɹɪ'),('endo','ˌɛndoʊ'),('meso','mˌɛzoʊ'),('meta','mˌɛɾə'),('post','pˌoʊst'),('pre','pɹˌiː'),('prae','pɹˌiː'),
 ('ante','ˌæntɪ'),('antero','ˌæntɚɹoʊ'),('postero','pˌɑːstɚɹoʊ'),('calcaneo','kælkˌeɪnioʊ'),('talo','tˌeɪloʊ'),('tarso','tˌɑːɹsoʊ'),('carpo','kˌɑːɹpoʊ'),('metacarpo','mˌɛɾəkˌɑːɹpoʊ'),('recto','ɹˌɛktoʊ'),('vesico','vˌɛsɪkoʊ'),('urogenital','jˌʊɹoʊdʒˈɛnɪtəl'),('cardio','kˌɑːɹdioʊ'),('myo','mˌaɪoʊ'),('dia','dˌaɪə'),('bi','baɪ'),('tri','tɹaɪ'),('juxta','dʒˌʌkstə'),('uncovertebr','ˌʌŋkoʊvˌɜːtɪbɹ')]
def en(w,first=True):
    if w in EN_X: return EN_X[w]
    if first:
        for a,b in sorted(EN_P,key=lambda t:-len(t[0])):
            if w.startswith(a) and len(w)-len(a)>=5 and re.search('[aeiouy]',w[len(a):]) and stress(w)[0]>=len(__import__('silben').nuclei(a)):
                rest=w[len(a):]
                # the stress of the whole word, in the rest
                return b+en_core(rest,stress(w)[0]-len(__import__('silben').nuclei(a)),inner=True)
    return en_core(w,None)
def en_core(w,s0,inner=False):
    if s0 is None and w in EN_X: return EN_X[w]
    if inner and w in EN_X and stress(w)[0]==s0: return EN_X[w]
    # -oideus, -oidea, -oidale: oi is one sound
    m=re.search(r'oid(eus|ea|ei|eae|eum|ale|alis|ales)$',w)
    U,s,n=split(w); s=s if s0 is None else s0; M=marks(s,n); r=''; skip=0
    for j,u in enumerate(U):
        if skip: skip-=1; continue
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''; pos=len(''.join(x[1] for x in U[:j]))
        if u[0]=='V':
            v,k=u[1],u[2]; st=M.get(k,''); op=is_open(U,j); main=k==s; tail=''.join(x[1] for x in U[j+1:])
            if m and pos==m.start():
                r+=('ˈ' if m.group(1) in('eus','ea','ei','eae','eum') else '')+'ɔɪ'; skip=1; continue
            if v=='i' and vow(U,j+1) and not main:
                if r.endswith('ʃ'): r+='i'; continue
                r+=st+'i'; continue
            if n==1:
                x=EN_T[v] if tail=='' else (EN_R[v] if tail[0]=='r' else (EN_K[v]))
                if tail[:1]=='r': skip=1
            elif main:
                ante=k<=n-3
                if nx in('r','rr','rh'):
                    if op and nx=='r': x=(EN_RO[v] if not ante or (j+3<len(U) and U[j+2][1] in('i','e') and vow(U,j+3)) else {'a':'æɹ','e':'ɛɹ','i':'ɪɹ','o':'ɔːɹ','u':'ʊɹ','y':'ɪɹ'}.get(v,EN_RO.get(v,'ɛɹ'))); skip=1
                    elif nx=='rr': x=EN_K[v]
                    else: x=EN_R.get(v,EN_K[v]+'ɹ'); skip=1
                elif not op: x=EN_K[v]
                elif not ante: x=EN_T[v]
                else:
                    civ=j+3<len(U) and U[j+2][0]=='V' and U[j+2][1] in('i','e') and vow(U,j+3)
                    x=EN_T[v] if (civ and v not in('i','y')) or v=='u' or vow(U,j+1) else EN_K[v]
                if v=='u' and x=='uː' and p[-1:] in('c','b','p','m','f','v','h','k','') : x='juː'
            elif tail=='': x={'a':'ə','e':'i','i':'aɪ','o':'oʊ','u':'uː','y':'i','ae':'iː','oe':'iː'}.get(v,EN_T[v]); st=st or ('ˌ' if v in('i','ae') and k-s>=2 else '')
            elif tail=='s': x={'a':'ə','e':'iː','i':'ɪ','o':'oʊ','u':'ə','y':'ɪ'}.get(v,EN_K[v])
            elif tail=='m': x='ə'
            elif tail=='n': x='ɑː' if v=='o' else 'ə'
            elif tail=='r': r+=st+'ɚ'; break
            elif nx in('r',) and not vow(U,j+2): x={'a':'ɑːɹ','o':'ɔːɹ'}.get(v,'ɚ'); skip=1
            elif nx=='r': x={'a':'ɚɹ','e':'ɚɹ','i':'ɚɹ','o':'ɚɹ','u':'ʊɹ'}.get(v,'ɚɹ'); skip=1
            elif v=='u' and op: x='jʊ' if p[-1:] in('c','b','p','m','f','v','g','n','l','') and nx in('l','ll') or p[-1:] in('c','b','p','m','f') else 'ʊ'
            elif v in('au','ei','eu'): x=EN_K[v]
            elif st: x=EN_K[v] if not (op and vow(U,j+1)) else EN_T[v]
            elif v=='o' and op: x='oʊ' if vow(U,j+1) else 'ə'
            elif v=='a': x='ɐ' if k==0 else 'ə'
            elif v in('e','i','y','ae','oe'): x='ɪ' if not vow(U,j+1) else 'i'
            else: x={'o':'ə','u':'ə'}.get(v,EN_K[v])
            r+=st+x; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0 and not inner
        ci=nx=='i' and vow(U,j+2) and U[j+1][2]!=s
        if c=='c': x='ʃ' if ci else ('s' if f else 'k')
        elif c=='cc': x='ks' if f else 'k'
        elif c=='sch': x='sk'
        elif c in('ch','ck','k'): x='k'
        elif c in('ph','ff'): x='f'
        elif c=='th': x='θ'
        elif c=='t' and ci and p not in('s','t','x'): x='ʃ'
        elif c in('t','tt'): x='ɾ' if vow(U,j-1) and b4 and U[j+1][2]!=s and U[j+1][2]-1==s else 't'
        elif c in('g','gg'): x='dʒ' if f else 'ɡ'
        elif c=='n' and (nx in('k','qu','x') or nx in('c','cc','g') and not front(U,j+2) or nx=='ch'): x='ŋ'
        elif c=='qu': x='kw'
        elif c=='u': x='w'
        elif c=='x': x='z' if i0 else 'ks'
        elif c in('z','zz'): x='z'
        elif c=='j': x='dʒ'
        elif c=='h': x='h' if b4 and (i0 or vow(U,j-1) or True) else ''
        elif c in('r','rr','rh'): x='ɹ'
        elif c=='p' and i0 and nx in('s','t','n'): x=''
        elif c=='s' and nx=='c' and front(U,j+2): x=''
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r
# ---------------------------------------------------------------- Italian, Polish and French
IT_V={'a':'a','e':'e','i':'i','o':'o','u':'u','y':'i','ae':'e','oe':'e','au':'aʊ','eu':'eʊ','ei':'eɪ'}
IT_X={'calcitonin':'kaltʃitonˈin','kiesselbachi':'kˈiselbaki','wernicke':'vˈernike','tabatière':'tabatjˈɛr','et':'et','diploe':'dˈiploe'}
def it(w):
    """Italian: c and g soft before e and i, sc one sound, gn one sound, h silent, double consonants"""
    if w in IT_X: return IT_X[w]
    U,s,n=split(w); M=marks(s,n); r=''
    for j,u in enumerate(U):
        p=U[j-1][1] if j else ''; nx=U[j+1][1] if j+1<len(U) else ''
        if u[0]=='V': r+=M.get(u[2],'')+IT_V[u[1]]; continue
        c=u[1]; f=front(U,j+1); i0=j==0
        if c=='c': x='' if p=='s' and f else 'tʃ' if f else 'k'
        elif c=='cc': x='tʃ' if f else 'k'
        elif c=='s' and nx=='c' and front(U,j+2): x='ʃ'
        elif c=='sch': x='sk'
        elif c in('ch','ck','k'): x='k'
        elif c in('ph','ff'): x='f'
        elif c in('th','tt'): x='t'
        elif c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x'): x='ts'
        elif c=='g' and nx=='n': x='ɲ'
        elif c=='n' and p=='g': x=''
        elif c in('g','gg'): x='dʒ' if f else 'ɡ'
        elif c=='n' and (nx in('k','qu') or nx in('c','g') and not front(U,j+2) or nx=='ch'): x='ŋ'
        elif c in('qu',): x='kw'
        elif c=='u': x='w'
        elif c=='x': x='ks'
        elif c in('z','zz'): x='dz'
        elif c=='j': x='j'
        elif c=='h': x=''
        elif c in('r','rr','rh'): x='r'
        elif c=='s': x='z' if vow(U,j-1) and vow(U,j+1) else 's'
        elif c in('v','w'): x='v'
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r
PL_V={'a':'a','e':'ɛ','i':'i','o':'ɔ','u':'u','y':'i','ae':'ɛ','oe':'ɛ','au':'aw','eu':'ɛw','ei':'ɛj'}
PL_X={'calcitonin':'kaltsitˈɔɲin','kiesselbachi':'kiselbˈaxi','wernicke':'vɛrɲˈikɛ','tabatière':'tabatjˈɛr','et':'ɛt','diploe':'diplˈɔɛ'}
def pl(w):
    """Polish: c is ts before e and i, ch and h one sound, qu kf, an s between vowels voiced, -tio- tsjo"""
    if w in PL_X: return PL_X[w]
    U,s,n=split(w); M=marks(s,n); r=''
    for j,u in enumerate(U):
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''
        if u[0]=='V':
            v,k=u[1],u[2]
            if v=='i' and vow(U,j+1) and k!=s and r.endswith('ts') and p in('t','c'): r+='j'; continue
            r+=M.get(k,'')+PL_V[v]; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0
        if c=='c': x='ts' if f else 'k'
        elif c=='cc': x='kts' if f else 'k'
        elif c=='sch': x='sx'
        elif c in('ch','h'): x='x'
        elif c in('ck','k'): x='k'
        elif c in('ph','ff'): x='f'
        elif c in('th','tt'): x='t'
        elif c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x'): x='ts'
        elif c in('g','gg'): x='ɡ'
        elif c=='n' and (nx in('k','qu','g') or nx=='c' and not front(U,j+2)): x='ŋ'
        elif c=='qu': x='kf'
        elif c=='u': x='v'
        elif c=='x': x='ks'
        elif c in('z','zz'): x='z'
        elif c in('v','w'): x='v'
        elif c=='j': x='j'
        elif c in('r','rr','rh'): x='r'
        elif c=='s': x='z' if vow(U,j-1) and b4 or nx=='m' else 's'
        elif c in('d','dd') and last: x='t'
        elif c in('b','bb') and (last or nx[:1] in('s','t','c')): x='p'
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r
FR_V={'a':'a','e':'ɛ','i':'i','o':'ɔ','u':'y','y':'i','ae':'e','oe':'e','au':'o','eu':'ø','ei':'ɛi'}
FR_X={'calcitonin':'kalsitɔnˈin','kiesselbachi':'kisɛlbakˈi','wernicke':'vɛʁnˈik','tabatière':'tabatjˈɛʁ','et':'ˈɛt','diploe':'diplɔˈe','lien':'liˈɛn'}
def fr(w):
    """French: u is y, -um is om, vowels before n and m at the end of a syllable are nasal, g and j soft, an s between vowels voiced"""
    if w in FR_X: return FR_X[w]
    U,s,n=split(w); r=''; skip=False
    for j,u in enumerate(U):
        if skip: skip=False; continue
        last=j==len(U)-1; p=U[j-1][1] if j else ''; nx=U[j+1][1] if not last else ''; tail=''.join(x[1] for x in U[j+1:])
        if u[0]=='V':
            v=u[1]
            # a nasal vowel: before n or m and another consonant (not at the end of the word, not before h or a second n)
            if nx in('n','m') and j+2<len(U) and U[j+2][0]=='C' and U[j+2][1] not in('h','n','m') and v in FR_N: r+=FR_N[v]; skip=True; continue
            if tail=='m' and v=='u': r+='ɔ'; continue
            if v=='i' and vow(U,j+1) and r[-1:] in('s','ʃ') and p=='t': r+='j'; continue
            r+='e' if v=='e' and is_open(U,j) and not tail=='' else 'e' if v=='e' and tail=='' else FR_V[v]; continue
        c=u[1]; b4=vow(U,j+1); f=front(U,j+1); i0=j==0
        if c=='c': x='' if p=='s' and f else 's' if f else 'k'
        elif c=='cc': x='ks' if f else 'k'
        elif c=='sch': x='sk'
        elif c in('ch','ck','k'): x='k'
        elif c in('ph','ff'): x='f'
        elif c in('th','tt'): x='t'
        elif c=='t' and nx=='i' and vow(U,j+2) and U[j+1][2]!=s and p not in('s','t','x'): x='s'
        elif c in('g','gg'): x='ʒ' if f else 'ɡ'
        elif c=='qu': x='kɥ' if f else 'kw' if nx!='u' else 'k'
        elif c=='u': x='ɥ' if f else 'w'
        elif c=='x': x='ks'
        elif c in('z','zz'): x='z'
        elif c in('v','w'): x='v'
        elif c=='j': x='ʒ'
        elif c=='h': x=''
        elif c in('r','rr','rh'): x='ʁ'
        elif c=='s': x='z' if vow(U,j-1) and b4 else 's'
        elif len(c)==2 and c[0]==c[1]: x=c[0]
        else: x=c
        r+=x
    return r
FR_N={'a':'ɑ̃','e':'ɛ̃','i':'ɛ̃','o':'ɔ̃','u':'ɔ̃','y':'ɛ̃','ae':'ɛ̃'}
if __name__=='__main__':
    import sys
    for t in sys.argv[1:]:
        W=t.lower().split(); print(t); 
        for n,f in(('de',de),('sv',sv),('nb',nb),('es',es),('en',en),('fr',fr),('it',it),('pl',pl)): print('   ',n,' '.join(f(w) for w in W))
