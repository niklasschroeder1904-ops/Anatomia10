# Whisper as a listener who knows the language: what does it write down, how far is that from the name
import re,numpy as np,os
from faster_whisper import WhisperModel
from scipy.signal import resample_poly
_w=None
def model():
    global _w
    if _w is None: _w=WhisperModel('modelle/whisper',device='cpu',compute_type='int8',cpu_threads=int(os.environ.get('FADEN','4')))
    return _w
def write(a,l):
    x=resample_poly(a,320,441).astype(np.float32); x=np.pad(x,(3200,4800))
    s,_=model().transcribe(x,language={'nb':'no'}.get(l,l),beam_size=1,best_of=1,temperature=0,without_timestamps=True,condition_on_previous_text=False,max_new_tokens=40)
    return ' '.join(t.text for t in s).strip()
norm=lambda s: re.sub(r'[^a-zäöüßåøæñáéíóú0-9]','',s.lower()).replace('ß','ss')
def lev(a,b):
    D=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        p,D[0]=D[0],i
        for j,y in enumerate(b,1): p,D[j]=D[j],min(D[j]+1,D[j-1]+1,p+(x!=y))
    return D[-1]
def off(want,got):
    a,b=norm(want),norm(got); return lev(a,b)/max(1,len(a))
