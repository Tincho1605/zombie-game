"""Los modos y sistemas se mezclan en la misma clase: dos funciones con el mismo nombre se pisan sin avisar. Aquí se buscan."""
import sys
import re,glob
M={}
g=open('src/game/game.js').read(); L=re.search(r'for \(const M of \[([^\]]+)\]',g).group(1).split(', ')
src={f:open(f).read() for f in glob.glob('src/game/*.js')}
def metodos(t): return set(re.findall(r'^  (?:async |get |set )?([a-zA-Z_]\w*)\s*\(.*\)\s*\{',t,re.M))-{'if','for','while','switch'}
cl=g.split('export class Game')[1]; M['Game']=metodos(cl)-{'if','for','while'}
for m in L:
    for f,t in src.items():
        i=re.search(r'export const '+m+r' = \{',t)
        if i:
            b=t[i.end():]; e=re.search(r'^\};',b,re.M); M[m]=metodos(b[:e.start()] if e else b)
            for x in re.findall(r'^'+m+r'\.(\w+) = function',t,re.M): M[m].add(x)
    if m not in M: print('sin',m)
D={}
for m,s in M.items():
    for k in s: D.setdefault(k,[]).append(m)
mal=[(k,v) for k,v in D.items() if len(v)>1]
for k,v in mal: print('FALLO',k,v)
print('metodos', sum(map(len, M.values())), 'modulos', len(M))
sys.exit(1 if mal else 0)
