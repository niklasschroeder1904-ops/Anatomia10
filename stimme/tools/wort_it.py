# names of persons in Italian and Polish names, spelled as they are spoken: for the sounds to compare with and for the voice
import re
IT=dict(kiesselbach='chisselbac',koch='coc',mcburney='mecbèrni',purkinje='purchinie',waldeyer='valdàier',peyer='pàier',wernicke='vernicche',willis='uillis',brown='bràun')
PL={'séquarda':'sekarda','meckela':'mekela','wernickego':'wernikego','musculus':'muskulus','obliquus':'oblikwus','internus':'internus','abdominis':'abdominis'}
# (what only eSpeak reads wrongly: "płciowy" as "pułkownik-…", McB as letters)
def espeak(t,l): return re.sub(r'\bmcburneya\b','Makburneja',re.sub('(?<=p)łci(?=[oaeu])','łć',t),flags=re.I) if l=='pl' else say(t,TON) if l=='it' else t
def say(t,T): return re.sub(r"[^\W\d_]+",lambda m: (lambda w,r: w if r is None else r[:1].upper()+r[1:] if w[:1].isupper() else r)(m.group(0),T.get(m.group(0).lower())),t)
# only for the voice: Latin names in Italian where it reads an English word ("triceps" as "try-ceps") or swallows a sound
VI=[(r'^pes$','pès'),(r'^lens$','lènz'),(r'^dens$','dèns'),(r'^dìploe$','dìplo-e'),(r'^gànglion$','gàngghlion'),(r'sigmoìd','sìgmo-ìd'),(r'àzigos$','àzzigos'),(r'^trachea$','trachèa'),(r'^sclera$','sclèra'),(r'^bregma$','brègma'),
    (r'czio','kzio'),(r'^zona$','zzòna'),(r'^(tr|b)iceps$',r'\1ìceps'),(r'^lambda$','làmmbda'),(r'^timociti$','timo-cìti'),(r'^diafragma$','diafràgma'),(r'trapezoìd','trapezzo-ìd'),(r'^perineurium$','perine-ùrium'),(r'^fauces$','fàuces'),
    (r'lambdoìd','làmbdo-ìd'),(r'aracnoìd','aràk-no-ìd'),(r'^larinx$','làrinx'),(r'^iatus$','iàtus'),(r'^aòrticus$','a-òrticus')]
W=re.compile(r"[^\W\d_]+")
def lat(s):
    def f(m):
        o=m.group(0); y=o.lower()
        for a,b in VI: y=re.sub(a,b,y)
        return o if y==o.lower() else y[:1].upper()+y[1:] if o[:1].isupper() else y
    return W.sub(f,s)
# another way for the retakes: an accent on every stressed vowel; t: the text for the voice, s: its sounds, word by word
def akz(t,s,G=dict(zip('aeiou','àèìòù')),V='aeiouɛɔʊɪjwə'):
    P=s.split()
    if len(W.findall(t))!=len(P): return t
    it=iter(P)
    def f(m):
        w=m.group(0); p=next(it)
        if re.search('[àèéìòóù]',w) or 'ˈ' not in p: return w
        L=[i for i,c in enumerate(w.lower()) if c in 'aeiou']; n=len([c for c in p[:p.index('ˈ')] if c in V])
        if len(L)!=len([c for c in p if c in V]) or n>=len(L): return w
        i=L[n]; return w[:i]+G[w[i].lower()]+w[i+1:]
    return W.sub(f,t)
# Italian words: the voice puts the stress on the wrong vowel of many a rare word ("amigdàla"), an accent sets it right (the acute one works
# best, on every vowel). Where eSpeak is wrong too, the dictionary (Treccani) counts
TON={w.translate(str.maketrans('áéíóú','aeiou')):w for w in """cervíce cremastére massetére mesentére guaína guaíne appendíci mesoappendíce peronéo poplitéo poplitéa poplitéi anconéo ténar ipoténar pulvínar cúpfer
 abdóminis oblíquus intérnus músculus cárdias cárnee cóane coána colédoco epitálamo glútea glútee gónadi ileococcígeo pubococcígeo macrófago metáfisi metencéfalo mielencéfalo rombencéfalo modíolo neuroipófisi póstero
 trapezóide aponéurosi vérnicche chísselbac""".split()}
TON.pop('coana',None); TON.update(mucosae='mucóse',emiazygos='emiázzigos',azygos='ázzigos',kupffer='cúpfer')
AKUT=str.maketrans('àèìòùÀÈÌÒÙ','áéíóúÁÉÍÓÚ')
def acc(w,p):
    """the word with an accent on its stressed vowel; p: its sounds"""
    q=re.sub('[ˌːʲ]','',p); S=[(c,q[i-1:i]=='ˈ') for i,c in enumerate(q) if c in 'aeiouɛɔʊɪjw']; j=0
    for i,c in enumerate(w.lower()):
        if c not in 'aeiou' or j>=len(S): continue
        if S[j][0] in {'e':'eɛ','o':'oɔ','u':'uʊw','i':'iɪj'}.get(c,c):
            if S[j][1]: return w[:i]+w[i].translate(str.maketrans('aeiouAEIOU','áéíóúÁÉÍÓÚ'))+w[i+1:]
            j+=1
    return w
def ton(t):
    from ph import ph
    def f(m):
        o=m.group(0); w=o.lower()
        if re.search('[àèéìòóù]$',w) or len(w)<4: return o
        if re.search('[àèéìòóùáíú]',w): return o.translate(AKUT)
        y=TON.get(w) or (acc(w,ph('it',w).strip()) if len(re.findall('[aeiou]',w))>2 else w)
        return y[:1].upper()+y[1:] if o[:1].isupper() else y
    # (a capital G at the start makes it ramble on for seconds: everything small)
    return ''.join(c for c in vi(W.sub(f,t[:1].lower()+t[1:])))
VT=[(r'^gánglio$','gán-ghlio'),(r'^osso$','òs-so'),(r'^fáscia$','fá-scia'),(r'^cuóre$','cuore'),(r'^íleo$','íle-o'),(r'^guaína$','gu-aína'),(r'^schéletro$','skéletro'),(r'^denti$','dénti'),(r'^dente$','dénte'),(r'^cúneo$','cùneo'),(r'sigmoidé','sígmo-idé'),(r'^pene$','pène'),(r'^polso$','pòlso'),
    (r'^pneumocíti$','pneumo-cíti'),(r'^emiázzigos$','emi-ázzigos'),(r'^cóclea$','cócle-a'),(r'^sclera$','scléra'),(r'^bregma$','brégma'),(r'^lambda$','làmmbda'),(r'^zona$','zzóna'),(r'^diafrámma$','diafràmma')]
def vi(s):
    def f(m):
        o=m.group(0); y=o.lower()
        for a,b in VT: y=re.sub(a,b,y)
        return o if y==o.lower() else y[:1].upper()+y[1:] if o[:1].isupper() else y
    return W.sub(f,s)
