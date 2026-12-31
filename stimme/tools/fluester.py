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
def write_many(A,l,batch=8):
    """the same for many recordings, about eight times faster: only as long a window as they need, several at once"""
    import ctranslate2; from faster_whisper.tokenizer import Tokenizer
    m=model(); tk=Tokenizer(m.hf_tokenizer,m.model.is_multilingual,task='transcribe',language={'nb':'no'}.get(l,l)); P=tk.sot_sequence+[tk.no_timestamps]; X=[np.pad(resample_poly(a,320,441).astype(np.float32),(3200,4800)) for a in A]; O=[None]*len(X)
    J=sorted(range(len(X)),key=lambda i: len(X[i]))
    for b in range(0,len(J),batch):
        I=J[b:b+batch]; n=max(600,min(3000,-(-len(X[I[-1]])//16000)*100)); F=[]
        for i in I: f=m.feature_extractor(np.pad(X[i],(0,max(0,n*160-len(X[i])))),padding=0)[:,:n]; F.append(np.pad(f,((0,0),(0,n-f.shape[1])),constant_values=f.min()))
        e=ctranslate2.StorageView.from_array(np.ascontiguousarray(np.stack(F).astype(np.float32)))
        for i,q in zip(I,m.model.generate(e,[P]*len(I),beam_size=1,max_length=60,suppress_blank=True,suppress_tokens=[-1])): O[i]=tk.decode(q.sequences_ids[0]).strip()
    return O
norm=lambda s: re.sub(r'[\W_]','',s.lower()).replace('ß','ss').replace('œ','oe').replace('æ','ae')
def lev(a,b):
    D=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        p,D[0]=D[0],i
        for j,y in enumerate(b,1): p,D[j]=D[j],min(D[j]+1,D[j-1]+1,p+(x!=y))
    return D[-1]
def off(want,got):
    a,b=norm(want),norm(got); return lev(a,b)/max(1,len(a))
