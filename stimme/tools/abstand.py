# how far what is heard is from what should be said: sounds in rough classes, the share of wrong ones
import re,unicodedata
# the language that is listened to (French tells y from u)
lang=''
MAP=[('tɕ','C'),('dʑ','J'),('tʂ','C'),('dʐ','J'),('ʑ','S'),('ʐ','S'),('ɥ','y'),('ɑːʉː','au'),('eːʉː','eu'),('tʃ','C'),('dʒ','J'),('kv','kv'),('kw','kv'),('ɡv','gv'),('ɡw','gv'),('ɔɪ','oi'),('ɔø','oi'),('aɪ','ai'),('eɪ','ei'),('aʊ','au'),('oʊ','o'),('ɛj','ei'),('ʒ','S'),('ʃ','S'),('ʂ','S'),('ɕ','S'),('ɧ','S'),('ç','x'),('x','x'),('ɣ','g'),('ɡ','g'),('β','b'),('ð','d'),('θ','s'),('z','s'),('ʁ','r'),('ɹ','r'),('ɾ','r'),('ɽ','r'),('ʈ','t'),('ɖ','d'),('ɳ','n'),('ɭ','l'),('ŋ','n'),('ɲ','n'),('ʎ','l'),('ʝ','j'),('w','v'),('ɚ','er'),('ɝ','er'),('ɜː','er'),('ɜ','er'),('ʋ','v'),('ɫ','l'),('ʔ',''),
 ('ɑ','a'),('ɐ','a'),('æ','a'),('ʌ','a'),('ɒ','o'),('ɛ','e'),('ə','e'),('ᵻ','i'),('ɪ','i'),('ɨ','i'),('ɔ','o'),('ʊ','u'),('ʉ','u'),('ɯ','u'),('ɵ','u'),('ø','o'),('œ','o'),('ʏ','y'),('y','u')]
def rough(s):
    s=unicodedata.normalize('NFC',s)
    # French: the vowel of "rein" sounds like that of "rang" to the listener; before k and g a vowel through the nose ends in ng
    if lang=='fr': s=re.sub('[ɛœæ]̃','a',s).replace('ŋ','')
    s=re.sub(r'[ˈˌː̩̃ʲʰˑ .,!?\-]','',s)
    # French, Italian, Polish: whether an i or u before a vowel is a sound of its own does not matter; Polish has one h
    if lang in('fr','it','pl'): s=s.replace('j','i').replace('kw','ku').replace('w','u'); s=s.replace('h','x') if lang=='pl' else s
    # French: an r is often heard as another sound of the throat; whether an e is mute does not matter
    if lang=='fr': s=re.sub('[xχqɣʀh]','ʁ',s).replace('ə','')
    for a,b in MAP:
        if lang=='fr' and a=='y': continue
        s=s.replace(a.replace('ː',''),b)
    # (French: whether an n or m is heard after a vowel through the nose does not matter)
    if lang=='fr': s=re.sub('(?<=[aeiouy])[nm](?=[bpdtkgfvszSJCr])','',s)
    return re.sub(r'(.)\1',r'\1',s)
def fine(s):
    """Polish: the listener writes y (ɨ) mostly as e, a w after a vowel with an l and another vowel ("alv" for "ow"), an r at the start before a
    consonant with a vowel before it; "czo" as "to", "ł" before o often not at all"""
    s=unicodedata.normalize('NFC',s); s=re.sub('^[ɛeəɜʌ]ː?r(?=[dtk])','r',s); s=re.sub('[ɔoɑaɛeʌə]ː?[lw]?(?=v)','o',s); s=re.sub('ɨ|ɪ|y(?!ː)','e',s); s=re.sub('(?<![aɔoe])(tʂ|tʃ)(?=[ɔo])','t',s); s=re.sub('(?<=[pbtdkɡsxfvʃʂ])w(?=[ɔoua])','',s)
    return rough(s)
VOW='aeiouy'
def dist(a,b):
    """edit distance; two vowels count half, voiced for voiceless a quarter"""
    P={frozenset(x) for x in ('bp','dt','gk','fv','sS','mn','rl','jx','vb','ie','oa','ou')}
    n,m=len(a),len(b); D=[[0]*(m+1) for _ in range(n+1)]
    for i in range(n+1): D[i][0]=i*(1)
    for j in range(m+1): D[0][j]=j
    for i in range(1,n+1):
        for j in range(1,m+1):
            x,y=a[i-1],b[j-1]; c=0 if x==y else .4 if frozenset((x,y)) in P or (x in VOW and y in VOW) else 1
            q=.6 if x in 'rh' or x in VOW else 1; w=.6 if y in 'rh' or y in VOW else 1
            D[i][j]=min(D[i-1][j-1]+c,D[i-1][j]+q,D[i][j-1]+w)
    return D[n][m]
VO='aeiouɛɔʊɪəʌɑæɐɨ'
def slip(want,h):
    """Italian: is a word of three and more syllables stressed on the wrong vowel? (a stressed vowel is long, and the listener marks long ones)"""
    q=[h[i+1:i+2]=='ː' for i,c in enumerate(h) if c in VO]; P=[re.sub('[ˌː]','',x) for x in want.split()]; N=[len([c for c in x if c in VO]) for x in P]; at=0
    if len(q)!=sum(N): return 0
    for x,k in zip(P,N):
        L=[i for i in range(k) if q[at+i]]; at+=k
        if k>2 and 'ˈ' in x and L and len([c for c in x[:x.index('ˈ')] if c in VO]) not in L: return 1
    return 0
def err(want,heard):
    f=fine if lang=='pl' else rough; h=''.join(heard); a,b=f(want),f(h); return dist(a,b)/max(1,len(a))+(.15*slip(want,h) if lang=='it' else 0)
