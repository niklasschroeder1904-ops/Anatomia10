# what the packs on the website really hold: pack_hoeren.py <folder stimme> <voice> <set> <name>…
import sys,json,opus,numpy as np
from hoeren_ov import hear; from sprich import loud
W,v,k=sys.argv[1:4]; P=json.load(open(f'{W}/{v}/{k}.4.json',encoding='utf8'))['p']; at={}
for i,p in enumerate(P):
    o=0
    for t,n in zip(p[::2],p[1::2]): at[t]=(i,o,n); o+=n
for t in sys.argv[4:]:
    i,o,n=at[t]; b=open(f'{W}/{v}/{k}-{i}.4.bin','rb').read()[o*opus.SIZE:(o+n)*opus.SIZE]; a=opus.decode(b); print(v,k,t,'pack',i,'%.2f s'%(len(a)/22050),''.join(hear([a.astype(np.float32)])[0]))
