# French words that are read otherwise than they look: a spelling that eSpeak and the voice read right (the last s that is spoken,
# ch as k, a single l, Latin words); say(text) puts them into a name, for the voice (voice=1) without those that it reads by itself
import re
T={}
# the bone is "osse", the bones are "o"
PL=re.compile(r"\b(?:O|o)s(?= (?:cunéiformes|du carpe|du tarse|métacarpiens|métatarsiens|pariétaux|sésamoïdes)\b)")
for s in '''abdominis abdominisse|abducens abducinsse|accumbens acombinsse|atlas atlasse|auris orisse|axis axisse|azygos azigosse|hémiazygos émiazigosse|biceps bicèpse|triceps tricèpse|quadriceps kouadricèpse
biliaris biliarisse|calcanéus calcanéusse|calcaneus calcanéusse|cavitas cavitasse|cervicalis cervicalisse|clivus clivusse|crus crusse|cunéus cunéusse|précunéus précunéusse|fundus fondusse|incus incusse
internus internusse|iliopsoas iliopsoasse|psoas psoasse|malleus maléusse|modiolus modiolusse|nucléus nucléusse|nucleus nucléusse|obliquus oblikuusse|oris orisse|pallidus palidusse|pancréas pancréasse|pancreas pancréasse
pelvis pelvisse|pes pèsse|plexus plexusse|pubis pubisse|pulposus pulposusse|pénis pénisse|rachis rachisse|stapes stapèsse|talus talusse|testis testisse|thoracis toracisse|transversalis transversalisse|uncus onkusse
vermis vermisse|vertebralis vertébralisse|glutealis glutéalisse|coccyx coxisse|his isse|willis ouilisse|dos dô
antebrachium antébrakiome|brachial brakial|brachiale brakiale|brachiales brakiales|brachiocéphalique brakiocéphalique|brachiocéphaliques brakiocéphaliques|brachioradial brakioradial|brachium brakiome
coracobrachial coracobrakial|intercostobrachial intercostobrakial|chiasma kiasma|chiasmatique kiasmatique|suprachiasmatique suprakiasmatique|choanes koanes|cholédoque kolédoque|choroïde koroïde|choroïdienne koroïdienne
cricotrachéal cricotrakéal|trachéal trakéal|trachéales trakéales|trachéaux trakéaux|intertrochantérique intertrokantérique|trochanter trokantère|trochantérique trokantérique|ischiatique iskiatique|ischio iskio
ischiocaverneux iskiocaverneux|ischiofémoral iskiofémoral|ischiopubienne iskiopubienne|ischium iskiome|koch kok|nuchal nukal|nuchale nukale|synchondrose sinkondrose
area aréa|brown braoune|cavea cavéa|deltoidea deltoïdéa|griffith grifite|hassall assal|thyroidea tiroïdéa|wernicke vernique|kupffer koupfère|peyer péyère
cæcum sécome|iléocæcale iléossécale|buccinateur bucsinateur|lacerum lacérome|magnum mag-nome|crémaster crémastère|gaster gastère|masséter massétère|vomer vomère|ostium ostyome|ostiums ostyomes
linguale lingouale|sublinguale sublingouale|sublinguaux sublingouaux|linguaux lingouaux|quadrants kadrants
axillaire axilaire|axillaires axilaires|capillaire capilaire|capillaires capilaires|maxillaire maxilaire|maxillaires maxilaires|mamillaire mamilaire|papillaire papilaire|papillaires papilaires|tonsillaire tonsilaire
cœliaque séliaque|cœliaques séliaques|henlé enn-lé|henle enn-lé|lemnisque lèmnisque|mcburney makburnè|tonsille tonsile|tonsilles tonsiles|cheville cheviille|sourcil sourci|œsophage ésophage|œsophagien ésophagien|œsophagiens ésophagiens|œsophagienne ésophagienne|œsophagiennes ésophagiennes'''.replace('\n','|').split('|'):
    a,b=s.split(' '); T[a]=b
OWN={'cheville','dos','henlé','henle','lemnisque'}
# what the voice alone reads wrongly (a "nerf" with its f, "-oïde" as "-wide", "isthme" with its t): spellings found by trying several
# with all voices (probier.py)
VO=[(re.compile(a),b) for a,b in ((r'^nerf(s?)$',r'nerre\1'),(r'^muscle$','muskl'),(r'^muscles$','muskles'),(r'^œil$','euye'),(r'^isthme$','isme'),(r'^troncs?$','tron'),(r'^estomac$','estoma'),(r'^pied(s?)$',r'pié\1'),(r'^cul$','ku'),
    (r'^sillon(s?)$',r'siyon\1'),(r'^(orteil|appareil)(s?)$',lambda m: m.group(1)[:-3]+'èye'+m.group(2)),(r'^émail$','émay'),(r'^oreille(s?)$',r'orèye\1'),(r'^cheville(s?)$',r'cheviy\1'),(r'^(pap|pup)ille(s?)$',r'\1iye\2'),(r'arachno','arakno'),(r'oïde(s?)$',r'o-hîde\1'),(r'oïd','o-hid'),
    (r'(ph|l)arynx$',lambda m: ('f' if m.group(1)=='ph' else 'l')+'arainxe'),(r'pharyng(?=[ie])','farainj'),(r'laryng(?=é)','larainj'),(r'pharyngo','faraingo'),(r'laryngo','laraingo'),(r'^sphincter$','sphinctère'),(r'(tr|c)ochlé',lambda m: ('tr' if m.group(1)=='tr' else 'k')+'oklé'),
    (r'^anus$','anuss'),(r'^gyrus$','girusse'),(r'(?<!process)(?<!récess)(?<!so)us$','usse'),(r'^tympan$','tinpan'),(r'lymph','linf'),(r'^fovéa$','fové-a'),(r'^noyaux?$','noiyo'),(r'^mamelon$',"mam'lon"),(r'^interosseux$','inter-osseux'),(r'th?élium$','téliome'),(r'^iléum$','iléome'),
    (r'gastrocném','gastrok-ném'),(r'^ganglion$','gan-glion'),(r'^aort','a-ort'),(r'^annulaire$','annullaire'),(r'splanchn','splankn'),(r'^séliaque(s?)$',r'séli-aque\1'))]
def say(t,voice=0):
    t=PL.sub('\2',t); t=re.sub(r"\b([Oo])s\b",r"\1ss" if voice else r"\1sse",t).replace('\2','Os' if voice else 'Ô')
    if voice: t=re.sub(r'(?i)\b(peti)t(?= [bcdfgjklmnpqrstvxz])',r'\1',t)
    def f(m):
        w=m.group(0); r=w.lower()
        if not (voice and r in OWN): r=T.get(r,r)
        if voice:
            for a,b in VO: r=a.sub(b,r)
        return w if r==w.lower() else r[:1].upper()+r[1:] if w[:1].isupper() else r
    return re.sub(r"[^\W\d_]+",f,t)
# the same for the Latin names, which come already respelled by the app's rules (LA_SAY in index.html)
VL=[(re.compile(a),b) for a,b in ((r'farinx$','fareinxe'),(r'larinx$','larainxe'),(r'falanx$','falankse'),(r'^falx$','falcse'),(r'(?<=[^n])x$','xe'),(r'oïd(?=[aeioué])','o-hid'),(r'farin(?=g)','farein'),(r'larin(?=g)','larein'),(r'^koané$','koh-ané'),
    (r'güin','gu-hin'),(r'^capute$','kapute'),(r'^ulna$','ûlna'),(r'^lingué$','linguhé'),(r'arcu(?=a)','arku-'),(r'magn','mag-n'),(r'^gingiva$','gin-jiva'),(r'^cor$','core'),(r'^mio(?=métr)','mio-'),(r'^timpani$','tinpani'),(r'^osse$','oss'),(r'^lambda$','lambeda'))]
def lat(s):
    def f(m):
        r=m.group(0)
        for a,b in VL: r=a.sub(b,r)
        return r
    return re.sub(r"[^\W\d_]+",f,s)
if __name__=='__main__':
    from ph import ph
    f=lambda w: ph('fr',w).strip().replace('ˈ','').replace('ˌ','')
    print('  '.join(f'{a} > {b} {f(b)}' for a,b in T.items()))
# another way for the retakes: without the s of the plural that nobody hears (the voice says it at times: "côtes" as "cotss")
def mute(s):
    from ph import ph
    def f(m):
        w=m.group(0); return w[:-1] if ph('fr',w.lower()).strip()==ph('fr',w[:-1].lower()).strip() else w
    return re.sub(r"[^\W\d_]{3,}s\b",f,s)
