# Latin words: syllables and the weight of the last but one
import re
# two vowels that are one sound; eu and ei only where the word has them from the Greek
EU=re.compile(r'(pleur|neur|leuc|rheum|pneum|zeug|teur|^eu|deut|pseud|gleut)',re.I)
EI=re.compile(r'(cleid|meibom|cheir|leio|eiac)',re.I)
def nuclei(w):
    """[(start, end)] of the vowels that make a syllable"""
    w=w.lower(); N=[]; i=0; n=len(w)
    eu={m.start()+m.group(0).lower().index('eu') for m in EU.finditer(w)}
    ei={m.start()+m.group(0).lower().index('ei') for m in EI.finditer(w)}
    while i<n:
        c=w[i]
        if c in 'aeiouy':
            if c=='u' and i and w[i-1]=='q': i+=1; continue
            # gu before a vowel after n: lin-gua, un-guis, san-guis
            if c=='u' and i>1 and w[i-2:i]=='ng' and i+1<n and w[i+1] in 'aeio' and re.search(r'(lingu|ungui|sangui|inguin)',w): 
                if not w.startswith('inguin',max(0,i-3)): i+=1; continue
            two=w[i:i+2]
            if two in('ae','oe') and not re.search(r'(aer$|aeris|aero|coer|dioec)',w): N.append((i,i+2)); i+=2; continue
            if two=='au' and not w.startswith('aumb',i): N.append((i,i+2)); i+=2; continue
            if two=='eu' and i in eu: N.append((i,i+2)); i+=2; continue
            if two=='ei' and i in ei: N.append((i,i+2)); i+=2; continue
            N.append((i,i+1)); i+=1; continue
        i+=1
    return N
def cons(s):
    """how many consonants stand between two vowels (ch, ph, th, rh, qu are one; x and z two)"""
    s=re.sub(r'qu','q',s.lower()); s=re.sub(r'(c|p|t|r)h',r'\1',s); s=s.replace('h','')
    return sum(2 if c in 'xz' else 1 for c in s)
MUTA=re.compile(r'^(ch|ph|th|[bcdfgpt])[lr]h?$',re.I)
def weight(w):
    """heavy / light / hiat / muta / short word, for the last but one syllable"""
    N=nuclei(w)
    if len(N)<3: return 'kurz',N
    a,b=N[-2]; c=N[-1][0]; m=w[b:c].lower()
    if b-a==2: return 'schwer',N
    if m=='' : return 'hiat',N
    if m=='u' or m=='gu': return 'hiat',N
    if MUTA.match(m): return 'muta',N
    return ('schwer' if cons(m)>1 else 'leicht'),N
