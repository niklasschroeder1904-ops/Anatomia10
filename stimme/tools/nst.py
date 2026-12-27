# the NST dictionaries (CC0) for Swedish and Norwegian names: words looked up, compounds put together from their parts
import json,re,os,collections
P={'nb':'lex/NSTs norske leksikon/nor030224NST.pron/nor030224NST.pron','sv':'lex/NST svensk leksikon/swe030224NST.pron/swe030224NST.pron'}
def words(l):
    D=json.load(open('namen.json',encoding='utf-8')); W=collections.Counter()
    for t in D[l]['n']:
        for w in re.findall(r"[^\W\d_]+",t): W[w.lower()]+=1
    return W
_L={}
def load(l):
    if l not in _L: _L[l]=_load(l)
    return _L[l]
def _load(l):
    f=f'lex/{l}.json'
    if os.path.exists(f): return json.load(open(f,encoding='utf-8'))
    L={}
    for z in open(P[l],encoding='latin1'):
        q=z.rstrip('\r\n').split(';')
        if len(q)<12 or not q[11]: continue
        w=q[0].lower()
        if w not in L and 1<len(w)<34 and ' ' not in w and '_' not in w: L[w]=q[11]
    json.dump(L,open(f,'w',encoding='utf-8'),ensure_ascii=False); return L
def split(w,L,depth=0):
    """a compound as parts that are in the dictionary, the last part as long as possible"""
    if w in L: return [w]
    if depth>2: return None
    for i in range(3,len(w)-2):
        b=w[i:]
        if b in L and len(b)>2:
            for a in (w[:i],w[:i-1] if w[i-1] in 'se-' else None):
                if a and len(a)>2:
                    r=split(a.strip('-'),L,depth+1)
                    if r: return r+[b]
    return None
if __name__=='__main__':
    for l in('sv','nb'):
        L=load(l); W=words(l); a=b=0; miss=[]; syms=collections.Counter()
        for w in W:
            s=split(w,L)
            if s is None: miss.append(w); continue
            a+=len(s)==1; b+=len(s)>1
            for p in s: syms.update(re.findall(r'\*?[A-Za-z@{}&0-9\\]`?[0]?:?|[^A-Za-z@{}]',L[p]))
        print(l,len(L),'Einträge; Wörter',len(W),'direkt',a,'zusammengesetzt',b,'fehlen',len(miss)); print('  ',' '.join(miss[:150])); print('  ',syms.most_common(80))
