# German words -> the sounds of the German voice (eSpeak's signs): from Wiktionary's sounds, compounds put together from
# their parts, Latin words by the Latin rules, the rest by eSpeak
import json,re,functools
from ph import ph
import laut
L=json.load(open('lex/de_laut.json',encoding='utf-8'))
HAND={}
for z in open('hand_de.txt',encoding='utf-8'):
    q=z.split()
    if len(q)==2: HAND[q[0]]=q[1]
STOP=set('enteil elbogen ege webs ekel kinnen selb ach rabs prei wen der hau tast erring ermittel reck schulte gelen klippe finge bind sei tiger deckelt älchen kies trab fas lend ripp pauk wirb haust ren kar dia hass all kommis sur alis radi media nus puden dus mas seter skale langer apo rota toren abs zen zer hans höhl erbe eile eier ist end ers ende pro sen ter ner tel nen sel den dem das die ein'.split())
LAT={w.lower() for t in json.load(open('woerter.json',encoding='utf-8'))['same'] for w in re.findall(r'[^\W\d_]+',t)}
MAP=[('t͡ʃ','tʃ'),('t͡s','ts'),('p͡f','pf'),('d͡ʒ','dʒ'),('aɪ̯','aɪ'),('aʊ̯','aʊ'),('ɔɪ̯','ɔø'),('ɔʏ̯','ɔø'),('ʊɪ̯','uːɪ'),('ɛɪ̯','eɪ'),('n̩','ən'),('l̩','əl'),('m̩','əm'),('ŋ̍','ən'),('ɐ̯','ɾ'),('i̯','j'),('u̯','w'),('y̑','j'),('y̯','j'),('o̯','w'),('e̯','j'),
 ('ɐ','ɜ'),('χ','x'),('ʀ','r'),('ʁ','r'),('ɡ','ɡ'),('g','ɡ'),('ʔ',''),('ʰ',''),('ˑ',''),('̯',''),('͡',''),('̩',''),('̥',''),('̃ː','ː'),('̃',''),('ã','ɑ'),('ɱ','m'),('ʋ','v'),('ɑ','a'),('.',''),('‿',''),(' ',''),('|',''),('(',''),(')',''),('-',''),('—',''),('ʲ',''),('ˌˌ','ˌ')]
VOW='aeiouyæøɑɐɛəɪɔʊʉɵœɜʏ'
def conv(s):
    s=s.replace('’','').replace("'",'ˈ')
    for a,b in MAP: s=s.replace(a,b)
    # long vowels: a: is ɑː for the voice
    s=s.replace('aː','ɑː')
    # r before a consonant or at the end is the tapped one the voice knows there
    o=''
    for i,c in enumerate(s):
        if c=='r':
            n=s[i+1:].lstrip('ˈˌ')[:1]
            o+='r' if n and n in VOW else 'ɾ'
        else: o+=c
    s=o
    # the stress mark stands before the vowel, not before the syllable
    s=re.sub(r'([ˈˌ])([^'+VOW+r'ˈˌ]*)(?=['+VOW+'])',r'\2\1',s)
    s=re.sub(r'[ˈˌ](?=$)','',s); s=re.sub(r'([ˈˌ])[ˈˌ]+',r'\1',s)
    if 'ˈ' not in s:
        s=s.replace('ˌ','ˈ',1) if 'ˌ' in s else re.sub('(['+VOW+'])',r'ˈ\1',s,count=1)
    s=re.sub(r'(?<!ɔ)([eoiuyø])(?!ː)',r'\1ː',s); s=re.sub(r'(?<![eɔaɑ])a$','ɑː',s)
    return s
def look(w,part=False):
    k=w.lower()
    if k in HAND: return HAND[k]
    if part and k in STOP: return None
    for x in (w,w[:1].upper()+w[1:],w.lower(),w.capitalize()):
        for v in L.get(x,[]):
            if '…' in v or '-' in v[:1] or v.endswith('-'): continue
            v=v.strip('[]/ ')
            if len(v)>1: return conv(v)
    if part and len(k)>4 and k in LAT: return laut.de(k)
    return None
sec=lambda s: s.replace('ˈ','ˌ')
def join(P):
    """parts of a compound: the main stress on the first"""
    r=P[0]
    for p in P[1:]: r+=sec(p)
    return r
FUGE=('s','es','n','en','e','er')
@functools.lru_cache(None)
def comp(w,depth=0):
    """a compound: the last part as long as possible"""
    r=look(w,depth>0)
    if r: return [(w,r)]
    if depth>3 or len(w)<6: return None
    lw=w.lower()
    for i in range(3,len(w)-2):
        b=lw[i:]; rb=look(b[:1].upper()+b[1:],True) or (look(b,True) if len(b)>3 else None)
        if not rb: continue
        a=w[:i]
        x=comp(a,depth+1)
        if x: return x+[(b,rb)]
        for f in FUGE:
            if a.lower().endswith(f) and len(a)-len(f)>2:
                x=comp(a[:-len(f)],depth+1)
                if x: return x[:-1]+[(x[-1][0]+f,x[-1][1]+{'s':'s','es':'əs','n':'n','en':'ən','e':'ə','er':'ɜ'}[f])]+[(b,rb)]
    return None
def eS(w): return ph('de',w).strip()
X={}
def wort(w):
    """(sounds, where from)"""
    k=w.lower()
    if k in X: return X[k],'x'
    r=look(w)
    if r: return r,'wikt'
    if k in LAT: return laut.de(k),'latein'
    c=comp(w)
    if c and all(len(p)>2 for p,_ in c): return join([p for _,p in c]),'zus '+'+'.join(p for p,_ in c)
    if re.search(r'(us|um|is|ae|i|ius)$',k) and len(k)>5 and re.fullmatch('[a-z]+',k): return laut.de(k),'latein?'
    return eS(w),'espeak'
if __name__=='__main__':
    import collections
    D=json.load(open('namen.json',encoding='utf-8')); W=collections.Counter()
    for t in D['de']['n']:
        for w in re.findall(r"[^\W\d_]+",t): W[w]+=1
    R={w:wort(w) for w in W}; C=collections.Counter(re.split(' ',v[1])[0] for v in R.values()); print(C)
    for k in ('latein','latein?','espeak'): print(k,' '.join(f'{w}:{R[w][0]}' for w in R if R[w][1]==k)[:6000]); print()
    json.dump(R,open('lex/wort_de.json','w',encoding='utf-8'),ensure_ascii=False)
