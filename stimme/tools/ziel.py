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
def living(t,l): return ' '.join(x for x in (word(w,l) for w in WORT.findall(t.replace('-',' '))) if x)
def latin(t,l):
    F=getattr(laut,l); return ' '.join(NUM(w,l) if w.isdigit() or re.fullmatch(r'[A-Z]h?',w) else F(w.lower()) for w in re.findall(r'[^\W\d_]+|\d+',t))
def items(k):
    """[(text, text for the voice, sounds, lesson)] in the order of the lessons"""
    l=k[-2:]; N=D[k]['n']; R=[]
    for t,v in N.items():
        la=k.startswith('la-') and t in SAME
        R.append((t,(ensay.say(t) if l=='en' else v['s']) if la else t,latin(t,l) if la else living(t,l),v.get('i') if v.get('i') is not None else 10**6,la))
    # (the sounds of a written-out number or letter are those of the words)
    for j,(t,x,p,i,la) in enumerate(R):
        y=sonder.write(t,l,x)
        if y: R[j]=(t,y,living(sonder.write(t,l),l),i,la)
    return sorted(R,key=lambda x:x[3])
if __name__=='__main__':
    import sys
    for k in sys.argv[1:]:
        R=items(k); print(k,len(R),'lateinisch',sum(r[4] for r in R)); [print('   ',r[0],'|',r[1],'|',r[2]) for r in R[:4]+R[900:906]+[r for r in R if not r[4]][:8]]
