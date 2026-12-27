# NST transcription -> the sounds the Swedish and Norwegian voices have learnt
import re
NB=[('{*I','aɪ'),('{*u0','aʊ'),('A*I','aɪ'),('9*Y','øy'),('A*u0','aʊ'),('O*Y','ɔy'),('A:','a'),('{:','ɛː'),('e:','eː'),('i:','iː'),('o:','oː'),('u:','uː'),('}:','ʉː'),('y:','yː'),('2:','øː'),('9:','øː'),('u0','ʉ'),('t`','rt'),('d`','rd'),('n`','rn'),('l`','rl'),('s`','ʃ'),('A','ɑ'),('{','a'),('E','ɛ'),('e','ɛ'),('@','ə'),('I','ɪ'),('i','ɪ'),('O','ɔ'),('o','ɔ'),('U','ʊ'),('u','ʊ'),('Y','y'),('2','œ'),('9','œ'),('C','x'),('S','ʃ'),('N','ŋ'),('g','ɡ')]
SV=[('a*U','aʊ'),('E*U','ɛʊ'),('A:','ɑː'),('E:','ɛː'),('{:','ɛː'),('e:','eː'),('i:','iː'),('o:','oː'),('u:','uː'),('}:','ʉː'),('y:','yː'),('2:','øː'),('9:','øː'),('u0','ɵ'),('x\\','ɧ'),("s'",'ɕ'),('t`','ʈ'),('d`','ɖ'),('n`','ɳ'),('l`','ɭ'),('s`','ʂ'),('E','ɛ'),('e','ə'),('@','ə'),('I','ɪ'),('i','ɪ'),('O','ɔ'),('o','ɔ'),('U','ʊ'),('u','ʊ'),('Y','y'),('2','œ'),('9','œ'),('{','ɛ'),('S','ʃ'),('N','ŋ'),('g','ɡ')]
VOW=set('aeiouyæøɑɐɛəɪɔʊʉɵœɜ')
def conv(s,l,first=True,only=True):
    """first: the first part of a compound (or a whole word); only: the whole word"""
    s=s.replace('""','"'); s=re.sub(r'([nl])`=',r'r@\1',s); s=re.sub(r'=?([nlmr])=',r'@\1',s); s=re.sub(r'=([nlmr])',r'@\1',s)
    T=NB if l=='nb' else SV; out=''; st=''
    i=0
    while i<len(s):
        c=s[i]
        if c=='"': st='ˈ' if first else 'ˌ'; i+=1; continue
        if c=='%': st='ˌ'; i+=1; continue
        if c in '$*¤_- ': i+=1; continue
        for a,b in T:
            if s.startswith(a,i): i+=len(a); x=b; break
        else: x=c; i+=1
        if st and x[0] in VOW: x=st+x; st=''
        out+=x
    out=re.sub(r'r([nls])r([tdns])',r'r\1\2',out)
    if l=='nb' and out.endswith('ə'): out=out[:-1]+'a'
    return out
