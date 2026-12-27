# a recording as bare Opus packets, all of the same size (hard CBR), 20 ms each, mono
import av,numpy as np
from scipy.signal import resample_poly
RATE=16000; SIZE=RATE//400; SKIP=312
def encode(a,rate=RATE):
    """22.05 kHz floats -> bytes: n packets of rate/400 bytes"""
    x=resample_poly(np.asarray(a,np.float64),320,147).astype(np.float32); n=-(-(len(x)+SKIP)//960); x=np.pad(x,(0,n*960-len(x)))
    c=av.CodecContext.create('libopus','w'); c.sample_rate=48000; c.layout='mono'; c.format='flt'; c.bit_rate=rate; c.options={'vbr':'off','application':'voip','frame_duration':'20','compression_level':'10'}
    P=[]
    for i in range(n):
        f=av.AudioFrame.from_ndarray(np.clip(x[None,i*960:(i+1)*960],-1,1),format='flt',layout='mono'); f.sample_rate=48000; f.pts=i*960; P+=[bytes(p) for p in c.encode(f)]
    P+=[bytes(p) for p in c.encode(None)]; P=P[:n]; assert all(len(p)==rate//400 for p in P),{len(p) for p in P}
    return b''.join(P)
HEAD=lambda: b'OpusHead'+bytes([1,1])+SKIP.to_bytes(2,'little')+(48000).to_bytes(4,'little')+b'\0\0\0'
def decode(b,size=SIZE):
    c=av.CodecContext.create('libopus','r'); c.extradata=HEAD(); O=[]
    for i in range(0,len(b),size):
        p=av.Packet(b[i:i+size]); p.pts=i//size*960
        O+=[f.to_ndarray() for f in c.decode(p)]
    O+=[f.to_ndarray() for f in c.decode(None)]; x=np.concatenate([o.astype(np.float32)/(32768 if o.dtype==np.int16 else 1) for o in O],axis=1)[0]; return resample_poly(x,147,320).astype(np.float32)
