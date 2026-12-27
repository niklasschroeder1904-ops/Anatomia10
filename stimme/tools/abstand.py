# how far what is heard is from what should be said: sounds in rough classes, the share of wrong ones
import re
MAP=[('ɑːʉː','au'),('eːʉː','eu'),('tʃ','C'),('dʒ','J'),('kv','kv'),('kw','kv'),('ɡv','gv'),('ɡw','gv'),('ɔɪ','oi'),('ɔø','oi'),('aɪ','ai'),('eɪ','ei'),('aʊ','au'),('oʊ','o'),('ɛj','ei'),('ʒ','S'),('ʃ','S'),('ʂ','S'),('ɕ','S'),('ɧ','S'),('ç','x'),('x','x'),('ɣ','g'),('ɡ','g'),('β','b'),('ð','d'),('θ','s'),('z','s'),('ʁ','r'),('ɹ','r'),('ɾ','r'),('ɽ','r'),('ʈ','t'),('ɖ','d'),('ɳ','n'),('ɭ','l'),('ŋ','n'),('ɲ','n'),('ʎ','l'),('ʝ','j'),('w','v'),('ɚ','er'),('ɝ','er'),('ɜː','er'),('ɜ','er'),('ʋ','v'),('ɫ','l'),('ʔ',''),
 ('ɑ','a'),('ɐ','a'),('æ','a'),('ʌ','a'),('ɒ','o'),('ɛ','e'),('ə','e'),('ᵻ','i'),('ɪ','i'),('ɨ','i'),('ɔ','o'),('ʊ','u'),('ʉ','u'),('ɯ','u'),('ɵ','u'),('ø','o'),('œ','o'),('ʏ','y'),('y','u')]
def rough(s):
    s=re.sub(r'[ˈˌː̩̃ʲʰˑ .\-]','',s)
    for a,b in MAP: s=s.replace(a.replace('ː',''),b)
    return re.sub(r'(.)\1',r'\1',s)
VOW='aeiou'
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
def err(want,heard):
    a,b=rough(want),rough(''.join(heard)); return dist(a,b)/max(1,len(a))
