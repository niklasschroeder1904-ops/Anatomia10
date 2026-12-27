# the Carnegie Mellon dictionary (English) in the voice's signs
import re
A={'AA':'ɑː','AE':'æ','AH':'ʌ','AO':'ɔː','AW':'aʊ','AY':'aɪ','B':'b','CH':'tʃ','D':'d','DH':'ð','EH':'ɛ','ER':'ɚ','EY':'eɪ','F':'f','G':'ɡ','HH':'h','IH':'ɪ','IY':'iː','JH':'dʒ','K':'k','L':'l','M':'m','N':'n','NG':'ŋ','OW':'oʊ','OY':'ɔɪ','P':'p','R':'ɹ','S':'s','SH':'ʃ','T':'t','TH':'θ','UH':'ʊ','UW':'uː','V':'v','W':'w','Y':'j','Z':'z','ZH':'ʒ'}
_d=None
def load():
    global _d
    if _d is None:
        _d={}
        for z in open('lex/cmudict.txt',encoding='latin1'):
            if z.startswith(';;;') or not z.split('#')[0].strip(): continue
            q=z.split('#')[0].split(); w=q[0].lower()
            if w not in _d and '(' not in w: _d[w]=q[1:]
    return _d
def word(w):
    q=load().get(w)
    if not q: return None
    r=''
    for p in q:
        m=re.match(r'([A-Z]+)(\d?)',p); s,k=m.groups(); x='ə' if s=='AH' and k=='0' else A[s]; r+={'1':'ˈ','2':'ˌ'}.get(k,'')+x
    return r
