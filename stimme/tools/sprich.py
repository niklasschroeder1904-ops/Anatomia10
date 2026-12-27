# sounds -> speech: one voice per language, the silence around it cut, all equally loud
import warnings; warnings.filterwarnings('ignore')
import numpy as np, onnxruntime as ort, json, os
from piper_tts import PiperVoice, SynthesisConfig
R=22050
VO={'de':('de_DE-kerstin-medium',None),'sv':('sv_SE-nst-medium',None),'nb':('no_NO-talesyntese-medium',None),'es':('es_ES-davefx-medium',None),'en':('en_US-ljspeech-high',None)}
_c={}
def voice(n):
    if n not in _c: _c[n]=PiperVoice.load(f'modelle/{n}.onnx')
    return _c[n]
def raw(name,ph,speed=1.12,noise=None,w=None,sid=None):
    v=voice(name); ids=v.phonemes_to_ids(list(ph)); a=v.phoneme_ids_to_audio(ids,SynthesisConfig(length_scale=speed,noise_scale=noise,noise_w_scale=w,speaker_id=sid))
    return np.asarray(a,dtype=np.float32).squeeze()
def trim(a,pre=0.02,post=0.05):
    """the speech alone: some voices hum for a moment before it, with a gap between"""
    n=int(R*0.01); m=len(a)//n; e=np.sqrt(np.mean(a[:m*n].reshape(m,n)**2,axis=1)); d=20*np.log10(e/(e.max() or 1)+1e-6)
    on=np.where(d>-20)[0]
    if not len(on): return a
    i=on[0]
    while i>0 and not (d[i-1]<-46 and (i<2 or d[i-2]<-46)): i-=1
    j=np.where(d>-26)[0][-1]
    while j<m-1 and not (d[j+1]<-44 and (j>m-3 or d[j+2]<-44)): j+=1
    s=max(0,i*n-int(pre*R)); t=min(len(a),(j+1)*n+int(post*R)); b=a[s:t].copy()
    k=min(len(b)//4,int(0.012*R)); b[:k]*=np.linspace(0,1,k); k=min(len(b)//4,int(0.05*R)); b[-k:]*=np.linspace(1,0,k); return b
def loud(a,target=-19.0):
    # by the loud parts of the speech (blocks of 50 ms over a fifth of the loudest), the peaks kept under -1 dB
    n=int(R*0.05); q=[np.mean(a[i:i+n]**2) for i in range(0,max(1,len(a)-n),n)]; q=np.array(q) if q else np.array([np.mean(a**2)])
    r=np.sqrt(np.mean(q[q>q.max()*0.05])) or 1e-6; g=10**(target/20)/r; b=a*g; p=np.abs(b).max(); lim=10**(-1/20)
    if p>lim:
        # soft limit
        b=np.where(np.abs(b)>lim*0.8, np.sign(b)*(lim*0.8+(lim*0.2)*np.tanh((np.abs(b)-lim*0.8)/(lim*0.2))), b)
    return b.astype(np.float32)
def say(lang,ph,**k):
    n,sid=VO[lang]; return loud(trim(raw(n,ph+'.',sid=sid,**k)))
