# where a Latin word is stressed: index of the stressed syllable (from nuclei), by the weight of the last but one syllable,
# the endings that are always long or short, and the words that follow neither
import re
from silben import nuclei, weight
LONG=re.compile(r'(alis|ale|ales|ali|aris|are|ares|atus|ata|atum|ati|atae|ator|orum|arum|osus|osa|osum|osi|osae|ivus|iva|ivum|ivi|ivae|ura|urae|uram|onis|ones|onem|ores|oris|ora|ina|inae|inum|ini|inus|osis|amen|umen|omen)$')
SHORT=re.compile(r'(ulus|ula|ulum|uli|ulae|ulis|olus|ola|olum|oli|olae|icus|ica|icum|ici|icae|idus|ida|idum|idi|idae|idis|ides|idum)$')
# against the endings above, or without one: L the last but one is long (and stressed), S it is short (the one before is)
L='''abducens anserinus aponeurosis calcarinus caninus carotis cartilago cervicis choanae communes communis corona dendritum
dentinum detrusor duodeni duodenum endocrinum enamelum gonadae helicotrema intestinum hepatocyti hepatocytus macrophagocyti
macrophagocytus podocytus thymocyti hyalina jejunum lacuna masseter masseteris mediana mediani medianum medianus mediastinum
membrana membranae mesocolon nephroni obliqua obliquae obliqui obliquum obliquus olecrani olecranon opponens oxyphilae postrema
procerus pulvinar pylorus radicis saphena saphenus scaleni scalenus suprema systema thoracis trigonum ureter ureterum umbilicus
vesica vesicae anconeus coccygeus glossopharyngeus glutea gluteae gluteus iliococcygeus pubococcygeus iliopsoas interphalangeae
metacarpophalangeae laryngea laryngei laryngeus meningea meningeus oesophageae oesophageus palatopharyngeus parapharyngeum
retropharyngeum stylopharyngeus pharyngea pharyngeum pharyngeus perinei perineum peritoneum poplitea poplitei popliteum popliteus
trachea tracheae triquetrum urethra urethrae flexoris levatoris pronatoris extensoris abdomen foramen gingiva palatum palati
syndesmosis synchondrosis'''.split()
S_='''abdominis acinus aditus corpora corporis femoris pectoris temporis marginis foramina laminae lamina retina retinae organum
camera cavitas clitoris orbita orbitae prostata prostatae encephali mesencephali diencephali telencephali skeleton hypothenar
intima intimi intimus interpositi maximus minimi minimus tuberositas extremitas trigemini trigeminus femina homines lateris
hallucis indicis pollicis tendinum tendinis tendines cartilagines canini_ asperi aspera'''.split()
EX={**{w:-2 for w in L},**{w:-3 for w in S_}}
def stress(w):
    w=w.lower(); N=nuclei(w); n=len(N)
    if n<=2: return 0,N
    if w in EX: return n+EX[w],N
    k=weight(w)[0]
    if k=='schwer': return n-2,N
    if k in('hiat','muta'): return n-3,N
    if SHORT.search(w) and not re.search(r'(oris|ora)$',w): return n-3,N
    if LONG.search(w): return n-2,N
    return n-3,N
def show(w):
    s,N=stress(w); a=N[s][0]; b=N[s][1]; return w[:a]+w[a:b].upper()+w[b:]
if __name__=='__main__':
    import json,sys
    d=json.load(open('woerter.json',encoding='utf-8')); W=sorted(d['W'])
    r=[show(w) for w in W if len(nuclei(w))>2]
    print(len(r)); print(' '.join(r))
