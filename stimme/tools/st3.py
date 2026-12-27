# Supertonic 3: text -> speech, a whole list at once, 44.1 kHz brought down to the 22.05 kHz the other tools use
import sys,json,os,types,importlib.util,numpy as np,onnxruntime as ort
from scipy.signal import resample_poly
P='st3/pk/supertonic-1.3.1/supertonic'
# only the core of the package (no downloads, no server)
pk=types.ModuleType('stcore'); pk.__path__=[P]; sys.modules['stcore']=pk
for m in ('config','core'):
    s=importlib.util.spec_from_file_location('stcore.'+m,f'{P}/{m}.py'); q=importlib.util.module_from_spec(s); sys.modules['stcore.'+m]=q; s.loader.exec_module(q)
C=sys.modules['stcore.core']; _t=None; _s={}
def engine():
    global _t
    if _t is None:
        o=ort.SessionOptions(); o.intra_op_num_threads=int(os.environ.get('FADEN','4')); o.inter_op_num_threads=1
        f=lambda n: ort.InferenceSession(f'st3/onnx/{n}.onnx',o,providers=['CPUExecutionProvider'])
        _t=C.Supertonic(json.load(open('st3/onnx/tts.json')),C.UnicodeProcessor('st3/onnx/unicode_indexer.json'),f('duration_predictor'),f('text_encoder'),f('vector_estimator'),f('vocoder'))
    return _t
def style(n):
    if n not in _s:
        d=json.load(open(f'st3/voice_styles/{n}.json')); a=lambda k: np.array(d[k]['data'],dtype=np.float32).reshape(d[k]['dims'])
        _s[n]=(a('style_ttl'),a('style_dp'))
    return _s[n]
def say(T,lang,v='F1',steps=8,speed=1.0,seed=None,half=True):
    """a list of texts -> a list of recordings"""
    if seed is not None: np.random.seed(seed)
    t,d=style(v); k=len(T); S=C.Style(np.repeat(t,k,0),np.repeat(d,k,0)); w,n=engine()(T,S,total_step=steps,speed=speed,lang=lang); R=[]
    for a,x in zip(w.reshape(k,-1),np.asarray(n).reshape(-1)):
        a=a[:int(x*44100)]; R.append(resample_poly(a,1,2).astype(np.float32) if half else a)
    return R
