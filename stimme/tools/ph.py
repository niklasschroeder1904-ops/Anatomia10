import sys,warnings; warnings.filterwarnings('ignore')
from piper_tts.phonemize_espeak import EspeakPhonemizer
E=EspeakPhonemizer()
def ph(v,t): return ' | '.join(''.join(s) for s in E.phonemize(v,t))
if __name__=='__main__':
    T=sys.argv[2:]
    for t in T: print(t.ljust(34), '   '.join(f'{v}: {ph(v,t)}' for v in sys.argv[1].split(',')))
