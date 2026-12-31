# the sound recogniser on OpenVINO; the same calls as hoeren.hear
import os,json,numpy as np
from scipy.signal import resample_poly
V={v:k for k,v in json.load(open('modelle/laute/vocab.json',encoding='utf-8')).items()}
_r=None
def bauen():
    import torch,openvino as ov
    from transformers import Wav2Vec2ForCTC
    m=Wav2Vec2ForCTC.from_pretrained('modelle/laute',attn_implementation='eager').eval()
    class W(torch.nn.Module):
        def __init__(s): super().__init__(); s.m=m
        def forward(s,x): return s.m(x).logits
    D=torch.export.Dim; e=torch.export.export(W(),(torch.randn(2,32000),),dynamic_shapes=({0:D('b',min=1,max=64),1:D('n',min=4000,max=400000)},),strict=False)
    o=ov.convert_model(e); ov.save_model(o,'modelle/laute_ov.xml',compress_to_fp16=False)
def req():
    global _r
    if _r is None:
        import openvino as ov
        if not os.path.exists('modelle/laute_ov.xml'): bauen()
        c=ov.Core(); c.set_property({'CACHE_DIR':'st3/ovcache'}); _r=c.compile_model('modelle/laute_ov.xml','CPU',{'PERFORMANCE_HINT':'LATENCY','ENABLE_CPU_PINNING':False,'INFERENCE_NUM_THREADS':int(os.environ.get('FADEN','4')),'INFERENCE_PRECISION_HINT':os.environ.get('GENAU','bf16')}).create_infer_request()
    return _r
def flen(n):
    for k,s in((10,5),(3,2),(3,2),(3,2),(3,2),(2,2),(2,2)): n=(n-k)//s+1
    return n
def hear(A,R=22050):
    X=[]
    for a in A:
        x=resample_poly(a,320,441).astype(np.float32); x=np.pad(x,(1600,1600)); X.append((x-x.mean())/(x.std()+1e-7))
    n=-(-max(map(len,X))//8000)*8000; T=np.zeros((len(X),n),np.float32); M=np.zeros((len(X),n),np.int64)
    for i,x in enumerate(X): T[i,:len(x)]=x; M[i,:len(x)]=1
    q=req(); q.infer({0:T}); I=q.get_output_tensor(0).data.argmax(-1); out=[]
    for i,r in enumerate(I):
        s=[]; p=-1
        for t in r[:flen(len(X[i]))]:
            if t!=p and t>3: s.append(V[int(t)])
            p=t
        out.append(s)
    return out
if __name__=='__main__':
    import time,ziel,st3ov,hoeren
    from sprich import trim,loud; from abstand import err
    R=ziel.items('la-de')[100:140]; R.sort(key=lambda r:len(r[1])); A=[]
    for i in range(0,40,10): A+=[loud(trim(a)) for a in st3ov.say([r[1] for r in R[i:i+10]],'de','F5',8,0.95,seed=i)]
    for nme,f in (('OpenVINO',hear),('torch',hoeren.hear)):
        f(A[:10]); t=time.time(); H=[]
        for i in range(0,40,10): H+=f(A[i:i+10])
        print(nme,'%.2f s je Stück'%((time.time()-t)/40),'falsch %.1f %%'%(100*np.mean([err(r[2],h) for r,h in zip(R,H)])),''.join(H[30]),flush=True)
