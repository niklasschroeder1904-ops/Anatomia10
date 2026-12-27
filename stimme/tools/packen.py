# the recordings of a set -> small packs of bare Opus packets and the list that says what is where
import json,os,glob,concurrent.futures as cf
import opus
PER=12
def pack(k,T,A,folder,ver):
    """T: the texts in the order of the lessons, A: their recordings"""
    os.makedirs(folder,exist_ok=True); [os.remove(f) for f in glob.glob(f'{folder}/{k}-*.bin')+glob.glob(f'{folder}/{k}.*.json')]
    with cf.ProcessPoolExecutor(int(os.environ.get('FADEN','4'))) as x: M=list(x.map(opus.encode,A,chunksize=20))
    P=[]
    for i in range(0,len(T),PER):
        n=i//PER; open(f'{folder}/{k}-{n}.{ver}.bin','wb').write(b''.join(M[i:i+PER])); P.append([y for t,m in zip(T[i:i+PER],M[i:i+PER]) for y in (t,len(m)//opus.SIZE)])
    json.dump({'p':P},open(f'{folder}/{k}.{ver}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':')); return sum(map(len,M)),len(P)
