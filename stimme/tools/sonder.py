# numbers and letters inside a name, written out for the voice
import re
Z={'de':'eins zwei drei vier fünf siebzehn neununddreißig vierzig einundvierzig zweiundvierzig vierundvierzig fünfundvierzig','en':'one two three four five seventeen thirty-nine forty forty-one forty-two forty-four forty-five',
 'es':'uno|dos|tres|cuatro|cinco|diecisiete|treinta y nueve|cuarenta|cuarenta y uno|cuarenta y dos|cuarenta y cuatro|cuarenta y cinco','sv':'ett två tre fyra fem sjutton trettionio fyrtio fyrtioett fyrtiotvå fyrtiofyra fyrtiofem','nb':'en to tre fire fem sytten trettini førti førtien førtito førtifire førtifem'}
N=[1,2,3,4,5,17,39,40,41,42,44,45]
Z={l:dict(zip(N,(s.split('|') if '|' in s else s.split()))) for l,s in Z.items()}
B={'de':dict(VPL='Vau-Pe-El',VPM='Vau-Pe-Em',AV='A-Vau',CCD='Ce-Ce-De',S='Ess',T='Te',Th='Te-Ha',C='Ce'),'en':dict(VPL='V P L',VPM='V P M',AV='A V',CCD='C C D',T='T',C='C'),'es':dict(VPL='uve pe ele',VPM='uve pe eme',AV='a uve',CCD='ce ce de',T='te',C='ce'),
 'sv':dict(VPL='ve-pe-ell',VPM='ve-pe-emm',AV='a-ve',AC='a-se',CCD='se-se-de',S='ess',T='te',C='se'),'nb':dict(VPL='ve-pe-ell',VPM='ve-pe-emm',AV='a-ve',AC='a-se',CCD='se-se-de',S='ess',T='te',Th='te-hå',C='se')}
RE=re.compile(r'\b(VPL|VPM|AV|AC|CCD|Th(?=\d)|T(?=\d|-|$)|C(?=\d)|S(?=-))|\d+')
def has(t): return bool(RE.search(t))
def write(t,l,x=None):
    """the text for the voice, or None when there is nothing to write out"""
    if not RE.search(t): return None
    if l=='en':
        for a,b in (('1st','first'),('2nd','second'),('3rd','third'),('5th','fifth'),('12th','twelfth')): x=re.sub(r'\b'+a+r'\b',b,x or t)
    def f(m):
        s=m.group(0)
        if s.isdigit(): return ' '+Z[l].get(int(s),s)
        return B[l].get(s,s)
    return re.sub(r'\s+',' ',RE.sub(f,x or t)).strip()
if __name__=='__main__':
    import json
    D=json.load(open('namen.json',encoding='utf-8'))
    for k in D: print(k,' | '.join(f'{t} = {write(t,k[-2:],D[k]["n"][t]["s"])}' for t in D[k]['n'] if has(t)))
