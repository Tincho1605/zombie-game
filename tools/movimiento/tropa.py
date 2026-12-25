"""Movimientos de quien lleva armas o herramientas: soldados, guerrilla, bandidos, supervivientes y civiles."""
from clips import *

def G_(gunpos, gun, **k): return dict({'handR': GRIP['R'], 'handL': GRIP['L']}, gunpos=gunpos, gun=gun, **k)
def onda(t, a, s=0, k=3):
    """Vaivén irregular y periódico: la respiración y el pulso no son un péndulo."""
    r = np.random.RandomState(s); return a/1.4*sum(sin(2*pi*(i*t+r.rand()))*r.uniform(.6, 1.2)/i**.8 for i in range(1, k+1))
PLANTADO = dict(thL=(-.52, 0, .04), shL=(.60, 0, 0), thR=(.24, 0, -.10), shR=(.42, 0, 0), ftR=(-.3, 0, -.4))
def apunta(t): return G_((-.09+onda(t, .003, 1), -.22+onda(t, .004, 2), -.01+onda(t, .005, 3)), (onda(t, .010, 4), 0, onda(t, .012, 5)), root=(.02, 0, .35), pos=(onda(t, .008, 6), -.03+onda(t, .006, 7), -.055), spine=(.17+onda(t, .012, 8, 2), 0, -.1), chest=(.07, 0, -.25+onda(t, .012, 5)), head=(.03, .15, .02), **PLANTADO)
def apunta2(t): return G_((-.10+onda(t, .003, 11), -.21+onda(t, .004, 12), -.015+onda(t, .005, 13)), (onda(t, .012, 14), 0, onda(t, .010, 15)), root=(.03, 0, .22), pos=(onda(t, .010, 16), -.04, -.085), spine=(.22+onda(t, .012, 18, 2), 0, -.05), chest=(.06, 0, -.17+onda(t, .010, 15)), head=(-.02, .16, .02), thL=(-.62, 0, .10), shL=(.80, 0, 0), thR=(.10, 0, -.14), shR=(.62, 0, 0), ftR=(-.3, 0, -.35))
def rodilla(t): return G_((-.09+onda(t, .003, 21), -.24+onda(t, .004, 22), -.01+onda(t, .004, 23)), (onda(t, .008, 24), 0, onda(t, .010, 25)), root=(.04, 0, .3), pos=(0, .05, -.42), spine=(.14+onda(t, .012, 26, 2), 0, -.1), chest=(.05, 0, -.2+onda(t, .010, 25)), head=(.02, .15, 0), thL=(-1.49, 0, .05), shL=(1.5, 0, 0), thR=(-.16, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))
POLOS = dict(poleL=(1, -.2, .4), poleR=(-1, -.2, .4))
def cuerpo_a_tierra(t): return G_((-.05+onda(t, .003, 31), -.02+onda(t, .004, 32), .20+onda(t, .004, 33)), (-1.38+onda(t, .008, 34), 0, onda(t, .010, 35)), root=(1.42, 0, .06), pos=(0, -.1, -.78), spine=(-.12+onda(t, .010, 36, 2), 0, -.03), chest=(-.12, 0, -.03+onda(t, .010, 35)), head=(-1.05, 0, 0), thL=(.05, 0, .25), shL=(.05, 0, 0), thR=(-.18, 0, -.42), shR=(.42, 0, 0), ftL=(.9, 0, .4), ftR=(.9, 0, -.4), **POLOS)
def agazapa(t): return G_((-.04, -.20, -.30+onda(t, .008, 41, 2)), (1.05, 0, .35), root=(0, 0, .25), pos=(0, .06, -.50), spine=(.42+onda(t, .02, 42, 2), 0, -.05), chest=(.28, 0, -.1), head=(-.32+onda(t, .06, 43), .05, onda(t, .38, 44)), thL=(-1.62, 0, .12), shL=(1.72, 0, 0), thR=(-.30, 0, -.22), shR=(2.0, 0, 0), ftR=(.55, 0, 0))
def agazapa2(t): a = min(1, max(0, 3.2*sin(2*pi*t)-1.6)); return mezcla(agazapa(t), dict(G_((-.06, -.24, -.16), (.55, 0, .25)), root=(0, 0, .2), pos=(0, .05, -.40), spine=(.28, 0, 0), chest=(.18, 0, 0), head=(-.38, .05, .15), thL=(-1.46, 0, .12), shL=(1.5, 0, 0), thR=(-.12, 0, -.22), shR=(1.72, 0, 0), ftR=(.55, 0, 0)), ease(a))
ESPALDA = dict(gunpos=(.06, .24, .06), gun=(1.5, .5, 0))   # el arma cuelga cruzada a la espalda
def cura(t):
    a = 2*pi*t; e = max(0, sin(a*2)); return dict(ESPALDA, pos=(0, .02, -.46), root=(.10+.06*e, 0, 0), spine=(.46+.09*e, 0, .06*sin(a)), chest=(.30, 0, .08*sin(a*3)), head=(.16, 0, .18*sin(a+.5)), thL=(-1.45, 0, .14), shL=(1.55, 0, 0), thR=(-.14, 0, -.18), shR=(1.75, 0, 0), ftR=(.5, 0, 0), uaL=(-.98+.14*sin(a*3), 0, -.10+.06*sin(a*2)), faL=(-.55+.24*sin(a*3+1), 0, -.25), uaR=(-.98+.14*sin(a*3+2.6), 0, .10), faR=(-.55+.24*sin(a*3+3.6), 0, .25))
def reptar(t):
    a = t*2*pi; s = sin(a); return G_((-.05, -.10+.06*s, .13), (-1.20, 0, .25+.08*s), root=(1.42, .13*s, .13*s), pos=(.02*s, -.05, -.80), spine=(-.18, .08*s, .13*s), chest=(-.15, .05*s, -.16*s), head=(-.95+.05*sin(2*a), 0, .14*s), thL=(-.34-.34*s, .5+.4*s, .62+.2*s), shL=(.62+.52*s, 0, 0), thR=(-.34+.34*s, -.5+.4*s, -.62+.2*s), shR=(.62-.52*s, 0, 0), ftL=(.7, 0, .4), ftR=(.7, 0, -.4), **POLOS)
def herido(t):
    a = t*2*pi; s = sin(a); d = onda(t, .5, 51); return dict(root=(-1.45+.03*s, .10*d, .05*d), pos=(0, .15, -.85), gunpos=(-.30, -.05, -.35), gun=(.3, 0, 1.5), spine=(.14+.07*s, .06*d, .06), chest=(.12+.06*s, 0, .10*d), head=(.30+.16*onda(t, 1, 52), 0, .55*onda(t, 1, 53)), uaL=(-.02-.06*s, 0, -1.30), faL=(-1.50+.1*d, 0, 0), uaR=(.04+.05*s, 0, 1.15+.15*d), faR=(-1.62, 0, 0), thL=(-.80-.35*onda(t, 1, 54), 0, .16), shL=(1.45+.4*onda(t, 1, 54), 0, 0), thR=(-.12, 0, -.16+.1*d), shR=(.28-.18*onda(t, 1, 55), 0, 0))
def dolido(t):
    """Sigue en pie, pero encogido: una mano en el costado, el peso en una pierna y la respiración a tirones."""
    s = sin(t*4*pi); v = onda(t, 1, 61); return dict(root=(.10, .05+.015*v, .10), pos=(.05+.012*v, .02, -.075+.006*s), spine=(.30+.035*s, .10, .06), chest=(.16+.03*s, .04, -.06), head=(.12+.08*onda(t, 1, 62), -.06, .12*onda(t, 1, 63)), uaL=(.05-.03*s, 0, -.95), faL=(-1.55, 0, 0), uaR=(-.22-.04*s, 0, .10), faR=(-.32+.05*v, 0, 0), thL=(-.16, 0, .10), shL=(.34, 0, 0), thR=(-.02, 0, -.12), shR=(.16, 0, 0), gunpos=(-.24, -.10, -.36), gun=(1.05, 0, .15))
def cargador(base, gp=(-.05, -.22, -.14)):
    """Saca el cargador vacío, lo tira, busca otro en el chaleco, lo encaja de un golpe y monta el arma."""
    def f(t):
        H = [(0, (.0, -.36, .01)), (.13, (.02, -.13, -.16)), (.20, (.03, -.12, -.24)), (.30, (.10, .02, -.38)), (.42, (.14, .10, -.30)), (.55, (.04, -.10, -.24)), (.62, (.02, -.12, -.15)), (.66, (.02, -.12, -.17)), (.74, (.05, .02, .05)), (.80, (.05, .12, .06)), (.88, (.0, -.36, .01)), (1, (.0, -.36, .01))]; h = claves([(q, dict(h=v)) for q, v in H], t)['h']; k = min(1, t/.1)*min(1, (1-t)/.12); g = .05*np.exp(-((t-.63)/.02)**2); p = base(t); p.update(gunpos=(gp[0], gp[1], gp[2]+g), gun=(.25*k-.10*k, .38*k, .30*k), handL=h, head=(.30*k, .1, -.12*k)); return p
    return f
def cargador_corto(t):
    h = claves([(0, dict(h=(.03, .01, -.075))), (.2, dict(h=(.03, .02, -.16))), (.38, dict(h=(.16, .10, -.38))), (.56, dict(h=(.02, .02, -.20))), (.62, dict(h=(.02, .02, -.13))), (.74, dict(h=(.02, .06, .04))), (.82, dict(h=(.03, .10, .03))), (1, dict(h=(.03, .01, -.075)))], t)['h']; k = min(1, t/.1)*min(1, (1-t)/.12); return dict(handR=GRIP['R'], handL=h, gunpos=(-.05, -.44+.12*k, .02-.12*k), gun=(-.35*k, .3*k, .1*k), root=(0, 0, .15), pos=(0, 0, -.04), spine=(.14, 0, 0), head=(.28*k, 0, 0), **PASOS)
PASOS = dict(thL=(-.48, 0, .05), shL=(.55, 0, 0), thR=(.26, 0, -.1), shR=(.38, 0, 0), ftR=(-.3, 0, -.3))
def pico(t):
    """Picar: carga el peso atrás, sube la herramienta y la deja caer con el cuerpo entero."""
    hi = dict(gunpos=(-.05, -.32, .22), gun=(-1.05, 0, .15), root=(-.06, 0, -.05), pos=(0, .07, -.02), spine=(-.12, 0, 0), chest=(-.10, 0, -.1), head=(-.10, 0, 0)); lo = dict(gunpos=(-.05, -.36, -.36), gun=(.95, 0, .15), root=(.22, 0, .05), pos=(0, -.10, -.09), spine=(.50, 0, .1), chest=(.25, 0, .05), head=(-.25, 0, 0)); md = dict(lo, gun=(.75, 0, .15), gunpos=(-.05, -.34, -.32), spine=(.46, 0, .1)); return dict(claves([(0, lo), (.10, lo), (.22, md), (.58, hi), (.68, hi), (.86, lo), (1, lo)], t), handR=(-.02, .12, -.03), handL=(0, -.22, 0), thL=(-.55, 0, .08), shL=(.65, 0, 0), thR=(.22, 0, -.1), shR=(.38, 0, 0), ftR=(-.3, 0, 0))
def anota(t): a = 2*pi*t; return G_((onda(t, .02, 61), -.36, -.20+onda(t, .015, 62)), (.25, 0, 1.3+onda(t, .10, 63)), pos=(onda(t, .02, 64), 0, 0), root=(0, onda(t, .02, 65), 0), spine=(.12, 0, onda(t, .06, 66)), head=(.30+onda(t, .10, 67), 0, onda(t, .30, 68)), thL=(-.10, 0, .06), shL=(.14, 0, 0), thR=(.05, 0, -.07), shR=(.12, 0, 0))
def rebusca(t): a = t*2*pi; return dict(pos=(0, .05, -.44), root=(.04, 0, .05*sin(a)), spine=(.42+.06*sin(a+1), 0, .12*sin(a)), chest=(.22, 0, .08*sin(a*2)), head=(.10+onda(t, .10, 71), 0, .30*sin(a+.4)), uaL=(-.95+.30*sin(a*2), 0, -.05), faL=(-.75+.30*sin(a*2+1), 0, 0), uaR=(-.95+.30*sin(a*2+2.4), 0, .05), faR=(-.75+.30*sin(a*2+3), 0, 0), thL=(-1.4, 0, .1), shL=(1.5, 0, 0), thR=(-.1, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))
def duerme(t): s = sin(t*2*pi); return dict(root=(-1.50, 0, 0), pos=(0, .15, -.86), spine=(.04+.025*s, 0, 0), chest=(.03+.025*s, 0, 0), head=(.10, 0, .25), uaL=(.08, 0, -1.35), faL=(-1.55, 0, 0), uaR=(-.05, 0, .22), faR=(-.2, 0, 0), thL=(-.25, 0, .1), shL=(.5, 0, 0), thR=(-.05, 0, -.1), shR=(.1, 0, 0), gunpos=(-.44, .06, -.20), gun=(1.5, .1, 0))
DOS = dict(handR=(0, .20, 0), handL=(0, .06, 0))
def empellon(kind):
    """Empujar con el cuerpo: las dos palmas, el fusil atravesado o la mano libre si la otra lleva algo."""
    M = {'mano': (dict(handR=(-.10, 0, 0), handL=(.10, 0, 0)), (0, -.20, -.06), (0, -.43, -.01), (0, 0, 0), (0, 0, 0)), 'fusil': (dict(handR=GRIP['R'], handL=GRIP['L']), (-.12, -.19, -.14), (-.12, -.37, -.03), (.25, 0, 1.15), (.05, 0, 1.30)),
         'pist': (dict(handR=GRIP['R'], handL=(.24, .02, .02)), (-.13, -.22, -.06), (-.13, -.42, -.01), (-.5, 0, .1), (-.25, 0, .1)), 'palo': (dict(handR=(0, .20, 0), handL=(.25, .20, 0)), (-.13, -.34, .04), (-.13, -.50, .08), (-1.15, 0, .1), (-.75, 0, .1))}[kind]
    def f(t):
        a = dict(M[0], gunpos=M[1], gun=M[3], pos=(0, .04, -.05), root=(-.03, 0, 0), spine=(-.05, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), **PASOS); b = dict(a, gunpos=M[2], gun=M[4], pos=(0, -.14, -.06), root=(.14, 0, 0), spine=(.26, 0, 0), chest=(.10, 0, 0), head=(-.35, 0, 0)); return claves([(0, a), (.26, b), (.48, b), (1, a)], t)
    return f
def pistola(t): return dict(handR=GRIP['R'], handL=(.03, .01, -.075), gunpos=(-.05+onda(t, .004, 81), -.44, .02+onda(t, .005, 82)), gun=(onda(t, .012, 83), 0, onda(t, .012, 84)), root=(.03, 0, .15), pos=(onda(t, .008, 85), -.03, -.055), spine=(.17+onda(t, .012, 86, 2), 0, -.05), chest=(.05, 0, -.08), head=(.0, .05, 0), **PASOS)

# ---------- sobre captura ----------
ALTA = dict(gunpos=(-.05, -.27, -.20), gun=(.35, 0, .75)); BAJA = dict(gunpos=(-.08, -.26, -.24), gun=(.45, 0, .55)); MIRA = dict(gunpos=(-.09, -.24, -.02), gun=(0, 0, 0)); RASA = dict(gunpos=(-.09, -.24, -.07), gun=(.08, 0, .05))
def de_frente(P, a=.12, w=.8):
    """Gira cintura y pecho para que el tronco mire adelante aunque la cadera vaya sesgada; `a` es el sesgo que conserva, hombro izquierdo por delante."""
    v = P.W[:, 2]@np.array([0, -1., 0]); d = (np.arctan2(v[:, 0].mean(), -v[:, 1].mean())+a)*w; L = P.local(); gira(P, L, 'spine', z=-d*.5); gira(P, L, 'chest', z=-d*.5); return P.deLocal(L)
def cuelga(C, tk, z=1., tronco=0., **k):
    """Con las manos libres: lo que lleve va a la espalda y los brazos hacen lo que hacía la persona captada."""
    P = anda(C, tk, zancada=z, estilo=suelto(tronco), **k); return empuna(P, ESPALDA['gunpos'], ESPALDA['gun'], {}, 0, 0, 0, .8)
def armado(C, tk, hold, z=1., tronco=.05, firme=.35, mundo=0., cabeza=.5, retraso=1.2, giro=0., rapido=1., frente=None, **k):
    P = anda(C, tk, zancada=z, estilo=soldado(tronco, 0, giro, 0, firme), rapido=rapido, **k)
    if frente is not None: de_frente(P, frente)
    return empuna(P, hold['gunpos'], hold['gun'], hold.get('manos', GRIP), mundo, 0, cabeza, retraso)
def suelto(tronco=.03, baja=0.):
    def f(P, L):
        gira(P, L, 'spine', tronco); gira(P, L, 'head', -tronco); lleva(P, L, 'jaw', 0); lleva(P, L, 'gun', 0)
        if baja: [lleva(P, L, b+q, x, 0, z*g, baja) for q, g in (('L', 1), ('R', -1)) for b, x, z in (('ua', -.10, .10), ('fa', -.40, 0))]
    return f
def paso_giro(f, n=2):
    """Pasitos en el sitio para recolocarse al girar sin arrastrar los pies."""
    e = lambda u: .07*sin(pi*np.clip(u, 0, 1)); return dict(paso=dict(L=lambda t: (0, 0, e(t/.42)), R=lambda t: (0, 0, e((t-.5)/.42))))

def lanzador(O, C, m, arma):
    def pon(n, i, P, dur, loop, dt=None, **ex):
        if dt: P = remuestra(P, dt, loop)
        O.append((n if i == 0 else f'{n}~{i+1}', P, dur, loop, dict(ex, **medidas_(P))))
    def muere(n, i, P0, f0, dur, corta, **kw): P = tumba(cae(C, P0, int(f0*P0.T), dur, arma=arma, **kw), m, 0.); pon(n, i, P, corta, 0, .045, fin=[round(float(P.p[-1, 0]), 3), round(float(-P.p[-1, 1]), 3)]); return P
    return pon, muere
def muertes(muere, Q, R, A, civil=False):
    """Bajas: el cuerpo cede según dónde le dan y qué estaba haciendo."""
    muere('die_a', 0, A, .2, 1.7, 1.5, golpe=[(0, 'chest', (4, 60, 5), .15)], tono=(.16, .35, .5)); muere('die_a', 1, A, .6, 1.8, 1.6, golpe=[(0, 'uaL', (-6, 60, 4), 0), (.02, 'chest', (0, 25, 0), .1)], tono=(.18, .35, .4), sem=2); muere('die_a', 2, Q, .3, 1.7, 1.5, golpe=[(0, 'head', (3, 12, 2), .12)], tono=(.03, .06, .06), sem=3); muere('die_a', 3, Q, .7, 1.9, 1.7, golpe=[(0, 'spine', (6, 20, 0), 0)], tono=(.10, .7, .7), fuerza=.8, busca=dict(spine=(.6, 0, 0), chest=(.4, 0, 0)), sem=4)
    fr = (0, .38*R.dist/R.dur, 0); muere('die_b', 0, R, .3, 1.9, 1.6, golpe=[(0, 'chest', (3, 18, 0), .1)], vel=fr, tono=(.10, .35, .6), sem=5); muere('die_b', 1, R, .8, 1.9, 1.6, golpe=[(0, 'uaR', (0, 30, 0), 0)], vel=fr, tono=(.12, .3, .5), sem=6)
    if not civil:
        for i in range(2): f, g1, g2, gr = ONDA[i]; vuela(muere, i, Q, f, g1, g2, gr, suelta=.02)

def soldados(nombre, C, m):
    O = []; pon, muere = lanzador(O, C, m, True); pesado = nombre in ('s_mg', 's_at', 's_flame', 'b_mg', 'b_rpg'); lanza = nombre in ('s_at', 'b_rpg'); bandido = nombre[0] == 'b'; tr = .10 if pesado else .06
    I = []
    for i, tk in enumerate(('quieto', 'mira', 'otea')): P = armado(C, tk, BAJA, tronco=(.05, -.62, .06)[i], firme=.5, cabeza=.0, retraso=0); I.append(P); pon('idle', i, P, P.dur, 1, .11)
    for i, tk in enumerate(('descansa', 'inquieto')): P = armado(C, tk, BAJA, tronco=.04, firme=.15, cabeza=0, retraso=1.5, abre=.02); pon('idle', 3+i, P, P.dur, 1, .11)
    pon('march', 0, armado(C, 'paseo', BAJA, 1.15, tr), 0, 1, .045); pon('march', 1, armado(C, 'normal', BAJA, 1.15, tr+.03), 0, 1, .045)
    J = armado(C, 'trota', ALTA, 1.08, tr+.05, baja=.01); pon('jog', 0, J, 0, 1, .032); J2 = armado(C, 'trota2', ALTA, 1.0, tr, cabeza=.4); pon('jog', 1, J2, 0, 1, .034)
    R1 = armado(C, 'corre', ALTA, 1.22, tr+.08, baja=.015, rapido=1.12); pon('run', 0, R1, 0, 1, .030); R2 = armado(C, 'corre2', ALTA, 1.26, tr+.10, baja=.02, rapido=1.12); pon('run', 1, R2, 0, 1, .030)
    A = armado(C, 'decidido', MIRA, 1.16, .16, .6, mundo=.9, cabeza=.75, baja=.055, retraso=.8); pon('walk', 0, A, 0, 1, .040); pon('walk', 1, armado(C, 'firme', MIRA, 1.30, .18, .6, mundo=.9, cabeza=.75, baja=.06, retraso=.8), 0, 1, .040)
    # apuntando: cada dirección tiene su propio paso, y lo mismo agachado
    ap_ = dict(mundo=.9, cabeza=.75, retraso=.8, firme=.4, frente=.12); T_ = .04 if pesado else 0; SUF = dict(A='_a', I='_i', D='_d')
    pon('walk', 2, armado(C, 'asalta', MIRA, 1.22, .02+T_, baja=.02, **ap_), 0, 1, .040); pon('walk', 3, armado(C, 'asalta2', MIRA, 1.30, .02+T_, baja=.02, **ap_), 0, 1, .040)
    for q, z in (('A', 1.35), ('I', 1.25), ('D', 1.25)): pon('walk'+q, 0, armado(C, 'asalta'+SUF[q], MIRA, z, .02+T_, baja=.03, **ap_), 0, 1, .036)
    for q, z in (('', 1.15), ('A', 1.3), ('I', 1.12), ('D', 1.12)): pon('sneak'+q, 0, armado(C, 'agacha'+SUF.get(q, ''), RASA, z, .06, baja=.10, **ap_), 0, 1, .036)
    A0 = dicta(C, apunta, 20, 2.6, True, 'planta', abre=.03); pon('fire', 0, A0, 2.6, 1); pon('fire', 1, dicta(C, apunta2, 20, 2.9, True, 'planta', abre=.045), 2.9, 1); V_ = armado(C, 'vigila', MIRA, 1, .10+T_, baja=.035, abre=.05, **dict(ap_, frente=.22)); pon('fire', 2, V_, V_.dur, 1, .11)
    for n, f, d in (('kneel', rodilla, 2.7), ('prone', cuerpo_a_tierra, 2.8), ('low', agazapa, 4.2), ('low~2', agazapa2, 5.0), ('heal', cura, 2.4), ('hurt', herido, 3.4)): O.append((n, dicta(C, f, max(20, int(d*11)), d, True, 'libre', malla_=m), d, 1, {}))
    P = dicta(C, reptar, 24, 1.3, True, 'libre', malla_=m); P.dist = .98*C.H; pon('crawl', 0, P, 1.3, 1)
    def arrastra_(P, L): gira(P, L, 'spine', .55); gira(P, L, 'chest', .32); gira(P, L, 'head', -.55); lleva(P, L, 'uaL', -.98, 0, -.02, .9); lleva(P, L, 'faL', -.22, 0, 0, .9); lleva(P, L, 'uaR', -.98, 0, .02, .9); lleva(P, L, 'faR', -.22, 0, 0, .9); lleva(P, L, 'jaw', 0)
    D = anda(C, 'paseo', zancada=1.0, baja=.13, estilo=arrastra_); D = empuna(D, ESPALDA['gunpos'], ESPALDA['gun'], {}, 0, 0, 0, .8); pon('drag', 0, D, 0, 1, .05)
    P = golpea(C, 'hachazo', 1.0, (.12, .72), estilo=soldado(.04, firme=0.)); P = empuna(P, BAJA['gunpos'], BAJA['gun'], dict(L=GRIP['L']), 0, 0, 0, 1., bucle=False); pon('throw', 0, P, 1.0, 0)
    pon('reload', 0, dicta(C, cargador(rodilla), 40, 1.9, False, 'libre', brio=1.3, malla_=m), 1.9, 0); pon('reload', 1, dicta(C, cargador(apunta), 40, 1.9, False, 'planta', brio=1.3), 1.9, 0)
    pon('giro', 0, dicta(C, lambda t: dict(apunta(t), pos=(.02*sin(2*pi*t), -.03, -.06)), 14, .62, True, 'planta', **paso_giro(0)), .62, 1)
    muertes(muere, I[0], R1, A0); [O.__setitem__(k, (o[0], o[1], o[2] or o[1].dur, o[3], o[4])) for k, o in enumerate(O)]; return O

def civiles(nombre, C, m):
    O = []; pon, muere = lanzador(O, C, m, True); I = []; tabla = nombre == 'c_sci'; H = dict(gunpos=(-.0, -.33, -.24), gun=(.25, 0, 1.3)) if tabla else BAJA
    for i, tk in enumerate(('quieto', 'mira', 'otea')): P = armado(C, tk, H, tronco=(.04, -.60, .04)[i], firme=.3, cabeza=0, retraso=0); I.append(P); pon('idle', i, P, P.dur, 1, .11)
    for i, tk in enumerate(('descansa', 'inquieto') if tabla else ('brazos_c', 'bolsas', 'abatido', 'jarras', 'inquieto')): P = armado(C, tk, H, tronco=.03, firme=.1, cabeza=0, retraso=1.) if tabla else cuelga(C, tk); pon('idle', 3+i, P, P.dur, 1, .11)
    for i, tk in enumerate(('normal', 'tranquilo')): pon('walk', i, armado(C, tk, H, 1.1, .05, cabeza=.3), 0, 1, .045)
    if not tabla:
        for i, (tk, z) in enumerate((('bolsillos', 1.1), ('receloso', 1.1), ('apura', 1.0))): pon('walk', 2+i, cuelga(C, tk, z), 0, 1, .045)
        for i, (tk, z) in enumerate((('vuelve', 1.35), ('cubre', 1.4))): pon('jog', 1+i, cuelga(C, tk, z), 0, 1, .034)
    J = armado(C, 'trota', H if tabla else ALTA, 1.05, .08); pon('jog', 0, J, 0, 1, .032); R = armado(C, 'corre', H if tabla else ALTA, 1.1, .12, rapido=1.05); pon('run', 0, R, 0, 1, .030)
    pon('mine', 0, dicta(C, pico, 34, 1.35, True, 'planta', brio=.95), 1.35, 1); pon('work', 0, dicta(C, anota, 34, 4.2, True, 'planta'), 4.2, 1); pon('hurt', 0, dicta(C, herido, 34, 3.4, True, 'libre', malla_=m), 3.4, 1); pon('low', 0, dicta(C, agazapa, 34, 4.2, True, 'libre', malla_=m), 4.2, 1)
    muertes(muere, I[0], R, I[0], True); [O.__setitem__(k, (o[0], o[1], o[2] or o[1].dur, o[3], o[4])) for k, o in enumerate(O)]; return O

def supervivientes(nombre, C, m):
    """Quien juega en primera persona del plural: manos vacías, palo, pistola o fusil."""
    kind = nombre[2:]; O = []; fus = kind == 'fusil'; pon, muere = lanzador(O, C, m, kind != 'mano'); I = []
    def coge(P, corre=False):
        if fus: return empuna(P, **{k: v for k, v in (ALTA if corre else BAJA).items()}, cabeza=.3 if corre else 0, retraso=1.)
        if kind == 'mano': return P
        # el arma va en la mano derecha, que conserva el braceo de la captura
        X = P.pos(); Wf = P.W[:, 7]; mano = P.C.mano['R']-P.C.J[7]; h = X[:, 7]+ap(Wf, mano*.95); q = eul(np.full(P.T, 1.15 if kind == 'pist' else .75), np.zeros(P.T), np.zeros(P.T)); G = Wf@q; off = np.array((-.02, .0, -.05) if kind == 'pist' else (0, .20, 0))*P.C.H; P.W[:, 14] = G; P.g = h-ap(G, off); return P
    def mov(tk, z, tronco, corre=False, **k): return coge(anda(C, tk, zancada=z, estilo=soldado(tronco, firme=.25) if fus else suelto(tronco), **k), corre)
    for i, tk in enumerate(('quieto', 'mira', 'otea')): P = coge(anda(C, tk, estilo=soldado((.04, -.60, .04)[i]) if fus else suelto((.04, -.60, .04)[i], (0, .85, .3)[i]))); I.append(P); pon('idle', i, P, P.dur, 1, .11)
    pon('walk', 0, mov('paseo' if nombre[0] == 'v' else 'normal', 1.18, .04), 0, 1, .042); pon('jog', 0, mov('trota', 1.02, .06, True), 0, 1, .032); R = mov('corre' if nombre[0] == 'v' else 'corre2', 1.14, .08, True, rapido=1.05); pon('run', 0, R, 0, 1, .030)
    S = anda(C, 'agacha', zancada=1.0, baja=.06, estilo=(soldado(.02, -.05, firme=.4) if fus else suelto(.0))); pon('sneak', 0, coge(S), 0, 1, .05); SUF = dict(A='_a', I='_i', D='_d')
    for q, z in (('A', 1.1), ('I', 1.), ('D', 1.)): pon('sneak'+q, 0, coge(anda(C, 'agacha'+SUF[q], zancada=z, baja=.06, estilo=(soldado(.02, -.05, firme=.4) if fus else suelto(0.)))), 0, 1, .040)
    def bajo(t):
        p = agazapa(t)
        if fus: return p
        for q in ('handL', 'handR'): p.pop(q)
        p.update(uaL=(-.75, 0, .1), faL=(-.95, 0, -.2), uaR=(-.55, 0, -.1), faR=(-.85, 0, .1))
        if kind != 'mano': p.update(handR=(-.02, 0, -.05) if kind == 'pist' else (0, .20, 0), gunpos=(-.20, -.30, -.30), gun=(.75, 0, .1) if kind == 'pist' else (-.6, 0, .25))
        return p
    pon('low', 0, dicta(C, bajo, 40, 4.2, True, 'libre', malla_=m), 4.2, 1); da = .70 if kind == 'palo' else .62; adel = dict(L=lambda t: (0, -.12*ease(np.clip((t-.24)/.2, 0, 1))*(1-ease(np.clip((t-.7)/.3, 0, 1))), .05*sin(pi*np.clip((t-.24)/.2, 0, 1))+.04*sin(pi*np.clip((t-.7)/.3, 0, 1))))
    if fus: pon('attack', 0, dicta(C, empellon('fusil'), 24, da, False, 'planta', brio=1.7, paso=adel), da, 0)
    for i, (tk, tr, otra) in enumerate(dict(mano=(('directo', (.32, .95), 0), ('gancho', (.28, .86), 1), ('directo2', (.36, .95), 0)), palo=(('hachazo', (.24, .64), 0), ('manotazo', (.13, .42), 0)), pist=(('gancho', (.28, .86), 1),)).get(kind, ())): P = coge(golpea(C, tk, da, tr, bool(otra), suelto(.03), n=22)); pon('attack', i, P, da, 0)
    pon('push', 0, dicta(C, empellon(kind), 20, .5, False, 'planta', brio=1.9, paso=adel), .5, 0)
    f = pistola if kind == 'pist' else apunta; pon('fire', 0, dicta(C, f, 20, 2.6, True, 'planta'), 2.6, 1)
    if kind == 'pist': P = anda(C, 'decidido', zancada=.95, baja=.04, estilo=soldado(.12, firme=.6)); P = empuna(P, (-.05, -.44, .01), (0, 0, 0), dict(R=GRIP['R'], L=(.03, .01, -.075)), .9, 0, .75, .8)
    else: P = armado(C, 'decidido', MIRA, .95, .14, .6, mundo=.9, cabeza=.75, baja=.05, retraso=.8)
    pon('aimwalk', 0, P, 0, 1, .040)
    if kind in ('pist', 'fusil'):   # apuntando de lado y hacia atrás
        for q in 'AID':
            if fus: P = armado(C, 'asalta'+SUF[q], MIRA, 1.1, .02, .4, mundo=.9, cabeza=.75, baja=.02, retraso=.8, frente=.12)
            else: P = empuna(de_frente(anda(C, 'asalta'+SUF[q], zancada=1.1, baja=.02, estilo=soldado(.02, firme=.5)), 0.), (-.05, -.44, .01), (0, 0, 0), dict(R=GRIP['R'], L=(.03, .01, -.075)), .9, 0, .75, .8)
            pon('aimwalk'+q, 0, P, 0, 1, .040)
    pon('reload', 0, dicta(C, cargador_corto if kind == 'pist' else cargador(apunta), 40, 1.9, False, 'planta', brio=1.3), 1.9, 0)
    pon('work', 0, dicta(C, rebusca, 34, 2.6, True, 'libre', malla_=m), 2.6, 1); pon('sleep', 0, dicta(C, duerme, 10, 4, True, 'libre', malla_=m), 4, 1); pon('hurt', 0, dicta(C, dolido, 34, 3.4, True, 'planta'), 3.4, 1)
    pon('giro', 0, dicta(C, lambda t: dict(f(t), pos=(.02*sin(2*pi*t), -.03, -.06)), 14, .62, True, 'planta', **paso_giro(0)), .62, 1)
    muertes(muere, I[0], R, I[0]); [O.__setitem__(k, (o[0], o[1], o[2] or o[1].dur, o[3], o[4])) for k, o in enumerate(O)]; return O
def movimientos(nombre, C, m): return {'z': infectado, 's': soldados, 'b': soldados, 'c': civiles, 'v': supervivientes, 'w': supervivientes}[nombre[0]](nombre, C, m)
