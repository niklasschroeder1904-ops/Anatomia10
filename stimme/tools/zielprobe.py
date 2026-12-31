# where the rules for Latin and what eSpeak reads from the spelling for the voice disagree: zielprobe.py <lang>
import sys,re,json,laut,abstand,collections
from ph import ph
l=sys.argv[1]; abstand.lang=l; D=json.load(open('namen.json',encoding='utf8')); N=D['la-'+l]['n']; S=set.intersection(*[set(D[k]['n']) for k in D if k.startswith('la-')])
W={}
for t in S:
    a=re.findall(r'[^\W\d_]+',t); b=re.findall(r'[^\W\d_]+',N[t]['s'])
    if len(a)==len(b):
        for x,y in zip(a,b): W.setdefault(x.lower(),y.lower())
E=[]
for w,s in W.items():
    if len(w)<3: continue
    a,b=getattr(laut,l)(w),ph(l,s).strip(); E.append((abstand.dist(abstand.rough(a),abstand.rough(b)),w,s,a,b))
E.sort(reverse=True); print(l,len(E),'words, disagree',sum(e[0]>0 for e in E),'more than a sound',sum(e[0]>=.6 for e in E))
n=int(sys.argv[2]) if len(sys.argv)>2 else 60
for d,w,s,a,b in E[:n]: print('%.1f'%d,w,'|',s,'|',abstand.rough(a),'|',abstand.rough(b))
