# Supertonic 3 on OpenVINO (much faster here); the same calls as st3.say
import os,json,numpy as np,openvino as ov
from scipy.signal import resample_poly
import st3
C=st3.C; _t=None; _q={}
class Sess:
    def __init__(s,n,prec):
        c=core(); s.m=c.compile_model(c.read_model(f'st3/onnx/{n}.onnx'),'CPU',{'PERFORMANCE_HINT':'LATENCY','ENABLE_CPU_PINNING':False,'INFERENCE_NUM_THREADS':int(os.environ.get('FADEN','4')),'INFERENCE_PRECISION_HINT':prec}); s.r=s.m.create_infer_request()
    def run(s,_,d): s.r.infer(d); return [s.r.get_output_tensor(0).data.copy()]
_c=None
def core():
    global _c
    if _c is None: _c=ov.Core(); _c.set_property({'CACHE_DIR':'st3/ovcache'})
    return _c
def engine():
    global _t
    if _t is None:
        P=os.environ.get('GENAU','bf16'); E=object.__new__(C.Supertonic); g=json.load(open('st3/onnx/tts.json'))
        E.cfgs=g; E.text_processor=C.UnicodeProcessor('st3/onnx/unicode_indexer.json'); E.dp_ort=Sess('duration_predictor','f32'); E.text_enc_ort=Sess('text_encoder','f32'); E.vector_est_ort=Sess('vector_estimator',P); E.vocoder_ort=Sess('vocoder',P)
        E.sample_rate=g['ae']['sample_rate']; E.base_chunk_size=g['ae']['base_chunk_size']; E.chunk_compress_factor=g['ttl']['chunk_compress_factor']; E.ldim=g['ttl']['latent_dim']; _t=E
        # few different sizes: every new one costs the engine time
        up=lambda n,k: -(-n//k)*k; tp=E.text_processor
        def text(T,lang):
            i,m=tp(T,lang); n=up(i.shape[1],16)-i.shape[1]; return np.pad(i,((0,0),(0,n))),np.pad(m,((0,0),(0,0),(0,n)))
        E.text_processor=text; old=E.sample_noisy_latent
        def lat(d):
            x,m=old(d); n=up(x.shape[2],8)-x.shape[2]; return np.pad(x,((0,0),(0,0),(0,n))),np.pad(m,((0,0),(0,0),(0,n)))
        E.sample_noisy_latent=lat
    return _t
def say(T,lang,v='F5',steps=8,speed=1.0,seed=None,half=True):
    if seed is not None: np.random.seed(seed)
    t,d=st3.style(v); k=len(T); w,n=engine()(T,C.Style(np.repeat(t,k,0),np.repeat(d,k,0)),total_step=steps,speed=speed,lang=lang); R=[]
    for a,x in zip(w.reshape(k,-1),np.asarray(n).reshape(-1)):
        a=a[:int(x*44100)]; R.append(resample_poly(a,1,2).astype(np.float32) if half else a.copy())
    return R
if __name__=='__main__':
    import time,ziel
    R=[r[1] for r in ziel.items('la-de')[100:140]]; R.sort(key=len)
    for nme,f in (('OpenVINO bf16',say),('ONNX',st3.say)):
        f(R[:10],'de','F5',8,0.95,seed=1); t=time.time(); A=[]
        for i in range(0,40,10): A+=f(R[i:i+10],'de','F5',8,0.95,seed=i)
        print(nme,'%.2f s je Stück'%((time.time()-t)/40),flush=True)
        if nme[0]=='O' and 'B' not in globals(): B=A
    for a,b in list(zip(A,B))[:40:8]: n=min(len(a),len(b)); print('Abweichung dB %.0f'%(10*np.log10(np.mean((a[:n]-b[:n])**2)/np.mean(a[:n]**2))),end=' ')
