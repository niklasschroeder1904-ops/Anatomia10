# what each name should sound like: the text for the voice and the sounds to compare with, for every set
import json,re,functools
from ph import ph
import laut,ensay,sonder
D=json.load(open('namen.json',encoding='utf-8'))
LA=[k for k in D if k.startswith('la-')]
SAME=set.intersection(*[set(D[k]['n']) for k in LA])
LATW={w.lower() for t in SAME for w in re.findall(r'[^\W\d_]+',t)}
WORT=re.compile(r"[^\W\d_]+(?:'[a-z]+)?|\d+|[,]")
NUM=lambda w,l: ph(l,w).strip()
@functools.lru_cache(None)
def word(w,l):
    k=w.lower()
    if w==',': return ''
    if w.isdigit() or (w.isupper() and len(w)<5 and len(w)>0 and k not in LATW): return NUM(w,l)
    if l=='de':
        import wort_de; return wort_de.wort(w)[0]
    if l in('sv','nb'):
        import nst,nstlaut
        L=nst.load(l); s=nst.split(k,L)
        if s: return ''.join(nstlaut.conv(L[p],l,i==0) for i,p in enumerate(s))
        if k in LATW: return getattr(laut,l)(k)
        return ph(l,w).strip()
    if l=='en':
        # words of everyday English by eSpeak, Latin ones by the medical rules
        import cmu
        return cmu.word(k) or (laut.en(k) if k in LATW else ph('en-us',w).strip())
    return ph(l,w).strip()
def spell(t,l,voice=0):
    """words that eSpeak or the voice would read wrongly, written another way"""
    if l=='fr': import wort_fr; return wort_fr.say(t,voice)
    if l in('it','pl'): import wort_it; t=wort_it.say(t,wort_it.IT if l=='it' else wort_it.PL); return wort_it.espeak(t,l) if not voice else wort_it.ton(t) if l=='it' else t
    return t
def latsay(s,l):
    if l=='fr': import wort_fr; return wort_fr.lat(s)
    if l=='it': import wort_it; return wort_it.lat(s)
    # (without the mark the voice says shi and zhi, as in Polish words; after two s it still does, so one is enough: ossis)
    # ("nge" comes out as in "Dschungel", "tendin" with a soft d: written as in Polish, or with a hyphen, they do not)
    if l=='pl': return re.sub('(?:s(?=si))?([sz])i(?![aeouóąę])',r"\1'i",re.sub('ng(?=e)','ngi',s).replace('tendin','ten-din'))
    return s
def living(t,l):
    if l in('fr','it','pl'): t=spell(t,l); return re.sub(r'\s*\|\s*',' ',ph(l,t.replace('-',' ') if l=='pl' else t)).strip()
    return ' '.join(x for x in (word(w,l) for w in WORT.findall(t.replace('-',' '))) if x)
def latin(t,l):
    F=getattr(laut,l); return ' '.join(NUM(w,l) if w.isdigit() or re.fullmatch(r'[A-Z]h?',w) else F(w.lower()) for w in re.findall(r'[^\W\d_]+|\d+',t))
def items(k):
    """[(text, text for the voice, sounds, lesson)] in the order of the lessons"""
    l=k[-2:]; N=D[k]['n']; R=[]
    for t,v in N.items():
        # (French, Italian, Polish: a name that is the Latin one is read as such in both sets)
        la=t in SAME and (k.startswith('la-') or l in('fr','it','pl')); s=D['la-'+l]['n'][t]['s'] if la and l in('fr','it','pl') else v['s']
        R.append((t,(ensay.say(t) if l=='en' else latsay(s,l)) if la else spell(t,l,1),latin(t,l) if la else living(t,l),v.get('i') if v.get('i') is not None else 10**6,la))
    # (the sounds of a written-out number or letter are those of the words)
    for j,(t,x,p,i,la) in enumerate(R):
        y=sonder.write(t,l,x)
        if y: R[j]=(t,y,living(sonder.write(t,l),l),i,la)
    return sorted(R,key=lambda x:x[3])
if __name__=='__main__':
    import sys
    for k in sys.argv[1:]:
        R=items(k); print(k,len(R),'lateinisch',sum(r[4] for r in R)); [print('   ',r[0],'|',r[1],'|',r[2]) for r in R[:4]+R[900:906]+[r for r in R if not r[4]][:8]]
