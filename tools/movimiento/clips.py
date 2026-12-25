"""Catálogo de movimientos de cada personaje. Un nombre con ~2, ~3… es otra versión del mismo movimiento: el juego las reparte entre los individuos."""
from caidas import *
sin, cos, pi = np.sin, np.cos, np.pi

def remuestra(P, dt, bucle):
    """Reduce fotogramas: los lentos no necesitan tantos."""
    n0 = P.T; n = max(6, int(round(P.dur/dt)) + (0 if bucle else 1)); u = np.arange(n)*n0/n if bucle else np.linspace(0, n0-1, n); a = np.floor(u).astype(int); b = (a+1) % n0 if bucle else np.minimum(a+1, n0-1); f = u-a; W = np.stack([slerp(P.W[a, i], P.W[b, i], f) for i in range(16)], 1); m = lambda V: V[a]*(1-f[:, None])+V[b]*f[:, None]
    Q = Pose(P.C, W, m(P.p), None if P.g is None else m(P.g)); Q.dur, Q.dist, Q.cic, Q.rum = P.dur, P.dist, getattr(P, 'cic', 0), getattr(P, 'rum', 0); return Q

def medidas_(P):
    """Lo que el juego necesita de un ciclo de marcha: metros y pasos por vuelta, y hacia dónde se desplaza el cuerpo (0 al frente, 90° a su izquierda)."""
    r = getattr(P, 'rum', 0); return dict(dist=round(float(P.dist), 3), cic=getattr(P, 'cic', 1) or 1, **({'rum': round(float(r), 3)} if abs(r) > .01 else {})) if P.dist else {}

# ---------- infectados ----------
def z_pie(k): return dict(spine=(k*.5, 0, .1), chest=(k*.55, 0, -.05), head=(-k*.4, .2, .1), uaL=(-.7, 0, .1), faL=(-.7, 0, 0), uaR=(-.4, 0, -.1), faR=(-.5, 0, 0), jaw=(.3, 0, 0), thL=(-.45, 0, .03), shL=(.5, 0, 0), thR=(.28, 0, -.05), shR=(.38, 0, 0), ftL=(-.05, 0, 0), ftR=(-.35, 0, -.1))
def muerde(k, s=1):
    """Agarra con las dos manos, tira de la presa y arranca de un cabezazo."""
    p = z_pie(k); g = dict(p, root=(.20, 0, 0), pos=(0, -.14, 0), spine=(k*.5+.22, 0, .1*s), chest=(.18, 0, 0), uaL=(-1.45, 0, -.18), faL=(-.30, 0, 0), uaR=(-1.40, 0, .18), faR=(-.30, 0, 0), head=(-.35, .1*s, 0), jaw=(1.0, 0, 0)); t1 = dict(g, root=(.10, 0, 0), spine=(k*.4+.34, .12*s, -.15*s), uaL=(-1.0, 0, -.25), faL=(-1.25, 0, 0), uaR=(-.95, 0, .25), faR=(-1.3, 0, 0), head=(.32, .40*s, .25*s), jaw=(.12, 0, 0)); m = dict(t1, head=(.36, .22*s, .42*s)); r = dict(t1, root=(-.06, 0, 0), pos=(0, .04, 0), spine=(k*.15, -.16*s, .30*s), head=(-.55, -.35*s, -.45*s), jaw=(.35, 0, 0)); return lambda t: claves([(0, p), (.18, g), (.38, t1), (.48, m), (.56, t1), (.72, r), (1, p)], t)
def tambalea(k, s):
    """El impacto le echa un hombro atrás, da un paso para no caerse y vuelve a por ti."""
    p = z_pie(k); h = dict(p, root=(-.16, .06*s, -.22*s), pos=(.02*s, .12, -.02), spine=(-.16, .08*s, -.30*s), chest=(-.12, .06*s, -.34*s), head=(-.30, -.25*s, .45*s), uaL=(-.9, 0, .55), faL=(-.5, 0, 0), uaR=(-.7, 0, -.55), faR=(-.6, 0, 0), jaw=(.8, 0, 0)); r = dict(p, root=(.05, 0, .05*s), pos=(0, .05, -.03), spine=(k*.6+.1, 0, .1*s), head=(.1, .15*s, -.1*s)); return lambda t: claves([(0, p), (.10, h), (.30, h), (.62, r), (1, p)], t)
def aulla(k):
    def f(t):
        a = t*2*pi; e = min(1, t*6)*min(1, (1-t)*5); p = z_pie(k); q = dict(p, root=(-.05, 0, 0), spine=(-.40+.05*sin(a*7), .04*sin(a*5), 0), chest=(-.34, 0, 0), head=(-.75+.09*sin(a*9), .1*sin(a*6), 0), uaL=(.45+.08*sin(a*8), 0, .95), faL=(-.7, 0, 0), uaR=(.45+.08*sin(a*8+2), 0, -.95), faR=(-.7, 0, 0), jaw=(1.15, 0, 0)); return mezcla(p, q, e)
    return f
def brota(k, s=1):
    """Sale de la tierra: una mano tantea, luego la otra, la cabeza y los codos; hace fuerza, saca una rodilla y se endereza."""
    up = dict(spine=(0, 0, 0), chest=(-.1, 0, 0), head=(-.35, 0, 0), uaL=(-3.0, 0, .12), faL=(-.1, 0, 0), uaR=(-2.85, 0, -.12), faR=(-.25, 0, 0), thL=(.05, 0, 0), thR=(.05, 0, 0), shL=(.1, 0, 0), shR=(.1, 0, 0), ftL=(.7, 0, 0), ftR=(.7, 0, 0), jaw=(.3, 0, 0)); q = lambda z, **o: dict(up, pos=(0, 0, z), **o)
    codos = dict(uaL=(-1.75, 0, .55), faL=(-.75, 0, 0), uaR=(-1.65, 0, -.55), faR=(-.85, 0, 0)); ap_ = dict(uaL=(-1.15, 0, .45), faL=(-.35, 0, 0), uaR=(-1.05, 0, -.45), faR=(-.40, 0, 0)); b = z_pie(k)
    K = [(0, q(-2.14)), (.07, q(-1.78, uaL=(-2.9, 0, .25), faL=(-.7, 0, 0))), (.12, q(-1.74, uaL=(-2.6, 0, .05), faL=(-1.1, 0, 0))), (.18, q(-1.70, uaL=(-2.95, 0, .3), faL=(-.4, 0, 0), uaR=(-2.95, 0, -.1), faR=(-.6, 0, 0))), (.27, q(-1.52, uaL=(-2.3, 0, .35), faL=(-1.0, 0, 0), uaR=(-2.8, 0, -.25), faR=(-.5, 0, 0), head=(-.6, .1, 0))), (.38, q(-1.14, head=(-.75, .25*s, .2*s), chest=(.05, 0, .1), jaw=(.9, 0, 0), **codos)), (.46, q(-1.16, head=(-.4, -.3*s, -.35*s), chest=(.20, .08, -.1), jaw=(.4, 0, 0), **codos)), (.56, q(-.92, head=(-.8, .1, 0), root=(.25, 0, .05*s), spine=(.30, 0, .1*s), chest=(.1, 0, 0), jaw=(1.0, 0, 0), **ap_)),
         (.70, dict(b, pos=(.02*s, -.06, -.58), root=(.42, .05*s, 0), spine=(.48, 0, .15*s), chest=(.2, 0, 0), head=(-.55, .2, 0), uaL=(-1.05, 0, .35), faL=(-.2, 0, 0), uaR=(-.95, 0, -.35), faR=(-.25, 0, 0), thL=(-1.45, 0, .12), shL=(1.55, 0, 0), thR=(.12, 0, 0), shR=(.35, 0, 0), jaw=(.6, 0, 0))), (.84, dict(b, pos=(0, -.08, -.26), root=(.30, 0, 0), spine=(.48, 0, 0), head=(.1, .3*s, 0), thL=(-1.0, 0, .05), shL=(1.0, 0, 0), thR=(.15, 0, 0), shR=(.4, 0, 0))), (1, b)]
    return lambda t: claves(K, t)
def repta(C, m, s=1, sem=1):
    """Sin piernas útiles: clava una mano, tira de todo el cuerpo y arrastra lo que queda detrás."""
    n = 36; t = np.arange(n)/n; duty = .56; largo = .60; dist = largo/duty; f0 = [0, .5+.07*s]; W = ident(n*16).reshape(n, 16, 3, 3); a = t*2*pi; L = np.stack([eul(np.zeros(n))]*16, 1); r = lambda x, k: ruido(n, x, sem*7+k)
    L[:, 0] = eul(1.38+.03*sin(2*a), .07*sin(a+.4), .10*sin(a)+r(.03, 1)); L[:, 1] = eul(-.20+r(.03, 2), .05*sin(a), .12*sin(a+.3)); L[:, 2] = eul(-.30+.05*sin(2*a+1), 0, .12*sin(a+.6)); L[:, 3] = eul(-.80+r(.10, 3), .15*sin(a)+r(.14, 4), .15*sin(a+1)); L[:, 15] = eul(.45+np.abs(r(.3, 5)), 0*t, 0*t)
    L[:, 8] = eul(.03+r(.04, 6), 0*t, .16+r(.05, 7)); L[:, 9] = eul(.18+.10*sin(a+.6)+r(.05, 8), 0*t, 0*t); L[:, 10] = eul(.8+r(.1, 9), 0*t, .2+0*t); L[:, 11] = eul(r(.05, 10), 0*t, -.22+r(.05, 11)); L[:, 12] = eul(.30+.12*sin(a+3.4), 0*t, 0*t); L[:, 13] = eul(.85+r(.1, 12), 0*t, -.3+0*t)
    P = Pose(C, W, np.tile([0, 0, .2], (n, 1))*C.H); P.deLocal(L); P.p[:, 1] = -(.035*sin(2*a+.5))*C.H; P.dur = 1.25; P.dist = dist*C.H; tumba(P, m, 1.); X = P.pos()
    for q, sg, f in (('L', 1, f0[0]), ('R', -1, f0[1])):
        u = (t+f) % 1; en = u < duty; y = np.where(en, -.98+largo*u/duty, 0); w = np.clip((u-duty)/(1-duty), 0, 1); y = np.where(en, y, -.98+largo*(1-ease(w))); z = np.where(en, .035, .035+.16*sin(pi*w)); x = sg*(.27+np.where(en, 0, .10*sin(pi*w))); y0 = X[:, 2, 1].mean()/C.H+.40; an = abs(C.J[4, 0])/.20
        brazo(P, q, np.stack([x*C.H*(.6+.4*an), (y+y0)*C.H, z*C.H], 1), (sg*1., .1, .3))
    lo = np.minimum(0, P.pos()[:, [5, 7], 2].min(1)-.03); P.p[:, 2] -= lo; return P
def repta_muerde(C, m):
    def f(t):
        b = dict(root=(1.38, 0, 0), pos=(0, -.1, -.80), spine=(-.22, 0, 0), chest=(-.32, 0, 0), head=(-.8, 0, 0), thL=(.05, 0, .14), shL=(.12, 0, 0), thR=(0, 0, -.2), shR=(.3, 0, 0), ftL=(.7, 0, .2), ftR=(.8, 0, -.3), uaL=(-2.0, 0, .4), faL=(-.5, 0, 0), uaR=(-1.7, 0, -.5), faR=(-.7, 0, 0), jaw=(.4, 0, 0)); up = dict(b, spine=(-.45, 0, .15), chest=(-.48, 0, .1), head=(-1.05, 0, 0), uaL=(-2.95, 0, .3), faL=(-.25, 0, 0), jaw=(1.0, 0, 0)); dn = dict(b, spine=(-.10, 0, -.12), chest=(-.12, 0, -.1), head=(-.55, .25, 0), uaL=(-2.0, 0, .05), faL=(-.9, 0, 0), jaw=(.1, 0, 0)); return claves([(0, b), (.28, up), (.48, dn), (.66, dict(dn, head=(-.8, -.2, .2))), (1, b)], t)
    return dicta(C, f, 22, .95, False, 'libre', malla_=m)

def rumbo(W):
    """Hacia dónde apunta el cuerpo tumbado visto desde arriba (de la cadera a la cabeza)."""
    a = W[0]@np.array([0, 0, 1.]); return np.arctan2(a[1], a[0])
def alza(C, m, k, F, dur, estilo=None, dt=.05):
    """Se levanta del suelo (captura real) desde la postura en que acabó la caída F.
    Devuelve también el salto (dx, dy, giro) que ha de dar el personaje al cambiar de clip para que el cuerpo no se mueva del sitio."""
    X, R, X0, R0 = lee_toma(k); P, _ = pasa(C, X, R, X0, R0); P.p[:, :2] -= P.p[-1, :2]; P.dur = dur; P.dist = 0; u = np.linspace(0, 1, P.T)
    g = rumbo(F.W[-1])-rumbo(P.W[0]); g = (g+pi) % (2*pi)-pi; U = rz(np.array([g]))[0]; s = F.p[-1]-U@P.p[0]
    if estilo: L = P.local(); L0 = L.copy(); estilo(P, L); e = ease(np.clip((u-.35)/.5, 0, 1)); L = np.stack([slerp(L0[:, i], L[:, i], e) for i in range(16)], 1); P.deLocal(L)
    e = 1-ease(np.clip(u/.30, 0, 1)); F0 = U.T@F.W[-1]; P.W = np.stack([slerp(P.W[:, i], np.broadcast_to(F0[i], (P.T, 3, 3)), e) for i in range(16)], 1); P.g = P.pos()[:, 2]+ap(P.W[:, 2], C.J[14]-C.J[2])
    tumba(P, m, 1.); return remuestra(P, dt, False), [round(float(s[0]), 3), round(float(-s[1]), 3), round(float(g), 3)]

GENIO = {   # andares, vagabundeos, carreras y esperas de cada tipo: (toma, zancada, encorva, cabeza, brazo izq, brazo der, peso izq, peso der, extra)
    'z_man': dict(enc=.35,
        walk=[('cabizbajo', 1.18, .22, .10, (-1.45, -.35, -.35), (-.3, .05, -.3), .8, .45), ('cojo', 1.28, .10, .0, (-1.0, .2, -.8), (-1.55, -.05, -.3), .65, .75), ('ebrio', 1.0, .30, .1, (-1.35, .0, -.3), (-1.2, .05, -.45), .6, .6), ('ladeado', 1.45, .18, 0, (-1.6, .1, -.25), None, .8, 0), ('brazos', 1.22, .22, 0, None, None, 0, 0), ('acecho', 1.3, -.12, -.25, (-1.55, .1, -.3), (-1.2, .1, -.6), .65, .6)],
        roam=[('rendido', 1.0, .22, .2, (-.4, .05, -.3), (-.2, .05, -.3), .5, .4), ('renco', 1.0, .2, .2, (-.3, .05, -.3), (-.8, .1, -1.0), .4, .65)], run=[('fiera', 1.05, 0, -.3, (-1.3, .15, -.5), (-1.0, .1, -.7), .5, .5), ('desboca', 1.12, .15, -.15, (-1.5, .1, -.3), (-1.0, .1, -.8), .5, .4), ('alerta', 1.1, .3, -.1, (-1.5, .1, -.3), (-1.5, .1, -.4), .55, .5)]),
    'z_woman': dict(enc=.25,
        walk=[('ebrio', 1.12, .25, .1, (-1.45, 0, -.25), (-.9, .05, -.6), .65, .5), ('vaiven', 1.15, .22, .05, None, (-1.4, 0, -.35), 0, .6), ('cabizbajo', 1.35, .25, 0, (-.3, .05, -.3), (-1.5, .05, -.3), .4, .8), ('brazos', 1.42, .28, -.05, (-1.3, .1, -.4), None, .5, 0), ('cojo', 1.45, .08, 0, (-1.5, .1, -.35), (-.6, .3, -1.2), .7, .7), ('acecho', 1.45, -.1, -.3, (-1.4, .2, -.4), (-1.5, .1, -.3), .6, .6)],
        roam=[('renco', 1.05, .15, .25, (-.3, .05, -.3), (-.5, .15, -1.2), .4, .6), ('rendido', 1.05, .2, .25, None, (-.2, .05, -.3), 0, .4)], run=[('fiera', 1.1, .05, -.25, (-1.0, .1, -.7), (-1.4, .15, -.4), .5, .55), ('huye', 1.12, .3, -.1, (-1.4, .1, -.4), None, .5, 0), ('desboca', 1.15, .15, -.2, None, (-1.5, .1, -.3), 0, .5)]),
    'z_runner': dict(enc=.40,
        walk=[('acecho', 1.4, .0, -.35, (-1.2, .15, -.5), (-1.2, .1, -.6), .5, .5), ('ebrio', 1.15, .35, 0, (-1.2, .1, -.5), (-1.3, .1, -.4), .5, .5), ('vaiven', 1.2, .3, 0, (-1.0, .1, -.6), None, .5, 0)],
        roam=[('acecho', .9, .0, -.2, None, None, 0, 0), ('renco', 1.1, .25, .1, None, (-.6, .1, -1.1), 0, .5)], run=[('rapido', 1.12, .30, -.12, (-1.55, .15, -.35), (-1.3, .1, -.5), .55, .5), ('rapido2', 1.12, .25, -.12, None, (-1.6, .1, -.3), 0, .55), ('corre', 1.18, .38, -.2, (-1.2, .1, -.6), (-1.2, .1, -.6), .35, .35), ('corre2', 1.2, .42, -.2, (-1.7, .1, -.25), (-1.6, .1, -.3), .6, .6)]),
    'z_bloat': dict(enc=.10, abre=.05,
        walk=[('rendido', 1.3, .05, .1, (-.6, .45, -.5), (-.55, .45, -.5), .7, .7), ('ladeado', 1.35, .0, .1, (-.8, .4, -.5), (-.4, .4, -.4), .75, .6), ('cojo', 1.2, -.05, 0, (-.6, .5, -.6), (-1.1, .3, -.4), .7, .7)], roam=[('rendido', .95, .08, .2, (-.3, .4, -.4), (-.3, .4, -.4), .7, .7), ('renco', .95, .05, .2, (-.3, .4, -.4), (-.4, .4, -.5), .6, .6)], run=[('alerta', 1.0, .05, 0, (-.8, .4, -.7), (-.8, .4, -.7), .6, .6)]),
    'z_brute': dict(enc=.30, abre=.05,
        walk=[('acecho', 1.05, -.05, -.25, (-.55, .25, -.35), (-.5, .25, -.4), .6, .6), ('rendido', 1.3, .32, -.05, (-.4, .3, -.4), (-.6, .3, -.5), .55, .55), ('vaiven', 1.0, .30, -.05, (-.5, .3, -.5), (-.4, .3, -.4), .5, .5)], roam=[('rendido', .9, .35, .05, (-.25, .3, -.3), (-.3, .3, -.35), .55, .55)], run=[('fiera', 1.05, 0, -.25, (-.8, .25, -.7), (-.8, .25, -.7), .4, .4), ('alerta', 1.12, .3, -.15, (-.9, .25, -.6), (-.7, .25, -.7), .4, .4)]),
    'z_scream': dict(enc=.30,
        walk=[('vaiven', 1.0, .25, -.1, (-.9, .1, -1.0), (-.9, .1, -1.0), .5, .5), ('acecho', 1.25, -.05, -.35, (-.8, .15, -1.2), (-.9, .15, -1.1), .6, .6), ('ebrio', .95, .3, -.1, None, (-1.0, .1, -1.2), 0, .6)], roam=[('renco', 1.0, .2, .1, (-.4, .1, -1.0), None, .5, 0)], run=[('fiera', 1.0, .05, -.3, (-1.2, .1, -.8), (-1.2, .1, -.8), .5, .5), ('desboca', 1.08, .15, -.2, (-1.4, .1, -.5), None, .5, 0)])}

# lo mismo con las tomas de 100STYLE, que ya traen el gesto: solo se encorva un poco. Sin brazos indicados se quedan los de la persona captada.
_P = (-.3, .45, -.4); _B = (-.4, .3, -.4)
MAS = {
    'z_man': dict(idle=[('z_beodo', .1, 0), ('z_vencido', -.15, 0), ('z_torcido', .05, 0), ('z_muerto', .15, .05)],
        walk=[('beodo_r', 1.12, .10, 0), ('cojea_ir', 1.2, .15, 0), ('vencido_r', 1.1, -.10, -.15), ('muerto_r', 1.15, .15, 0), ('cojea_dr', 1.2, .12, -.05), ('arrastra_ir', 1.35, .15, 0)],
        roam=[('arrastra_i', 1.15, .15, 0), ('arrastra_d', 1.2, .12, .05), ('torcido_i', 1.05, .10, 0), ('hundido', 1.05, .05, 0), ('muerto', 1.2, .10, 0), ('beodo', 1., .10, 0), ('husmea', 1., -.10, -.1)], run=[('prisa', 1.12, 0, -.12), ('furia', 1.1, .02, -.12)]),
    'z_woman': dict(idle=[('z_viejo', 0, 0), ('z_torcido', .1, 0), ('z_tantea', .15, .05), ('z_furia', .1, 0)],
        walk=[('cojea_dr', 1.25, .10, 0), ('beodo_r', 1.15, .05, 0), ('husmea_r', 1.1, -.10, -.15), ('arrastra_ir', 1.4, .10, 0), ('muerto_r', 1.18, .10, 0)],
        roam=[('arrastra_d', 1.2, .10, 0), ('cojea_i', 1.15, .10, 0), ('torcido_d', 1.1, .05, 0), ('tantea', 1.2, .12, 0), ('beodo', 1.05, .05, 0), ('vencido', 1., -.10, -.1)], run=[('furia', 1.12, 0, -.12), ('aspas', 1.3, .05, -.1)]),
    'z_runner': dict(idle=[('z_rapaz', 0, -.05), ('z_furia', .25, -.1)], walk=[('husmea_r', 1.15, -.15, -.2), ('felino_r', 1.2, .25, -.1)], roam=[('felino', 1.1, .25, -.05), ('rapaz', 1.1, 0, -.1)], run=[('prisa', 1.2, .05, -.15), ('furia', 1.2, .05, -.15), ('flecha', 1.3, -.05, -.2)]),
    'z_bloat': dict(idle=[('z_pesado', .05, .05, _P, _P, .4, .4)], walk=[('abierto_r', 1.15, .05, 0, _P, _P, .6, .6), ('pesado_r', 1.05, 0, 0, _P, _P, .5, .5)], roam=[('anade', 1.3, .05, .1, _P, _P, .6, .6), ('abierto', 1.1, .05, .1, _P, _P, .6, .6), ('pesado', 1., 0, .1, _P, _P, .5, .5)], run=[]),
    'z_brute': dict(idle=[('z_pesado', .15, 0, _B, _B, .3, .3)], walk=[('pesado_r', 1.15, .15, -.1, _B, _B, .4, .4), ('zancon', 1.05, .20, -.05, _B, _B, .45, .45)], roam=[('pesado', 1.05, .15, 0, _B, _B, .4, .4), ('bracea', 1.0, .20, 0, _B, _B, .35, .35)], run=[('furia', 1.1, .02, -.15, (-.7, .25, -.6), (-.7, .25, -.6), .35, .35)]),
    'z_scream': dict(idle=[('z_tantea', .2, -.05), ('z_beodo', .15, 0)], walk=[('aspas', 1.05, .10, -.15), ('cojea_ir', 1.15, .15, -.1)], roam=[('rapaz', 1.05, 0, -.1), ('tantea', 1.15, .20, -.05)], run=[('aspas', 1.35, .10, -.15), ('flecha', 1.25, -.05, -.2)])}

_E, _G, _M, _H = ('embiste', (.06, .88)), ('gancho', (.12, .82)), ('manotazo', (.05, .43)), ('martillo', (.10, .80)); _D = ('directo2', (.10, .90))   # el bruto pega siempre de frente: nada de tomas con la cadera de perfil
ZARPAS = {   # con qué golpea cada uno: (toma, tramo, con la otra mano)
    'z_man': [(*_E, False), (*_G, True), (*_M, False), (*_H, True)], 'z_woman': [(*_M, True), (*_E, True), (*_D, False), (*_G, False)], 'z_runner': [(*_D, True), (*_G, False), (*_E, False), (*_M, True)],
    'z_bloat': [(*_G, False), (*_M, False), (*_E, True)], 'z_brute': [(*_H, False), ('hachazo', (.0, .72), False), ('gancho2', (.0, .86), True), (*_H, True)], 'z_scream': [(*_M, False), (*_G, True), (*_D, True)]}

ONDA = [(.4, (15, 35, 75), (-20, 15, 70), (-3.2, 1, .5)), (.7, (-35, 20, 75), (20, 10, 75), (-2, -3.4, 2)), (.5, (25, -30, 70), (0, -10, 75), (3.6, 1, -2)), (.2, (-20, 40, 60), (30, 20, 80), (-2.6, 2.5, 3))]
def vuela(muere, i, P0, f0, g1, g2, giro, **kw): return muere('die_d', i, P0, f0, 1.7, 1.45, golpe=[(0, 'chest', g1, .1), (0, 'root', g2, 0)], giro=giro, tono=(.22, .3, .35), sem=8+i, **kw)
def infectado(nombre, C, m):
    # el bruto espera con la cabeza alta (erg): se le tiene que ver la cara
    G = GENIO[nombre]; k = G['enc']; ab = G.get('abre', 0); O = []; bruto = nombre == 'z_brute'; erg = .4*bruto; sem0 = sum(map(ord, nombre)); Zs = {}; ref = {}
    def pon(n, i, P, dur, loop, dt=None, **ex):
        if dt: P = remuestra(P, dt, loop)
        O.append((n if i == 0 else f'{n}~{i+1}', P, dur, loop, dict(ex, **medidas_(P))))
    def est(q, i): e, c, a, b, wa, wb = (tuple(q[2:])+(None, None, 0, 0))[:6]; return zombi(e, c, 0, a, b, wa, wb, sem=sem0+i*5+len(q[0]))
    for i, (tk, e, c) in enumerate((('quieto', k+.05, .2), ('mira', k*.2, -.1), ('otea', k+.1, .05))[:2 if bruto else 3]): P = anda(C, tk, estilo=zombi(e*(1-erg*.6), c-erg, (.0, .1, -.12)[i], ((-.4, .05, -.35), (-.9, .1, -.6), (-.2, .05, -.25))[i], ((-.15, .05, -.3), (-.6, .1, -.9), (-1.1, .1, -.5))[i], .6, .6, sem=sem0+i), abre=ab); ref.setdefault('pie', P); pon('idle', i, P, P.dur, 1, .085)
    for j, q in enumerate(MAS[nombre]['idle']): P = anda(C, q[0], estilo=est((q[0], 1)+q[1:], 40+j), abre=ab); pon('idle', i+1+j, P, P.dur, 1, .085)
    for n, dt in (('walk', .045), ('roam', .055), ('run', .034)):
        for i, q in enumerate(G[n]+MAS[nombre][n]): P = anda(C, q[0], zancada=q[1], estilo=est(q, i+len(n)), abre=ab, frente=bruto, calma=bruto, arrastra=(-.45*bruto,)*2); ref.setdefault(n, P); ref[n+str(i)] = P; pon(n, i, P, P.dur, 1, dt)
    paso = {'L': lambda t: (0, -.20*ease(np.clip((t-.12)/.22, 0, 1))*(1-ease(np.clip((t-.70)/.28, 0, 1))), .07*sin(pi*np.clip((t-.12)/.22, 0, 1))+.05*sin(pi*np.clip((t-.70)/.28, 0, 1)))}; pd = {'R': paso['L']}
    dA = 1.2 if bruto else 1.; suelta_ = (-1.0, .1, -.7) if not bruto else (-.7, .2, -.7)
    for i, (tk, tr, otra) in enumerate(ZARPAS[nombre]):   # golpes captados: la mano libre queda tendida, no en guardia
        libre = tk not in ('manotazo', 'martillo', 'hachazo'); P = golpea(C, tk, dA*(.86 if nombre == 'z_runner' else 1), tr, otra, zombi((-.45 if bruto else -.1) if tk == 'martillo' else k*.6, -.05, 0, suelta_ if libre and otra else None, suelta_ if libre and not otra else None, .75, .75, boca=.75, sem=sem0+60+i)); pon('attack', i, P, P.dur, 0)
    for i, s in enumerate((1, -1)): pon('hit', i, dicta(C, tambalea(k, s), 18, .62, False, 'planta', brio=1.25, paso={'R' if s > 0 else 'L': lambda t: (0, .22*ease(np.clip((t-.08)/.3, 0, 1))*(1-ease(np.clip((t-.6)/.4, 0, 1))), .06*sin(pi*np.clip((t-.08)/.3, 0, 1))+.04*sin(pi*np.clip((t-.6)/.4, 0, 1)))}, abre=ab), .62, 0)
    for i, s in enumerate((1, -1)): pon('bite', i, dicta(C, muerde(k, s), 30, 1.2, False, 'planta', paso=paso if s > 0 else pd, abre=ab), 1.2, 0)
    if nombre == 'z_scream': pon('scream', 0, dicta(C, aulla(k), 34, 1.5, False, 'planta', brio=1.6), 1.5, 0)
    if bruto: P = golpea(C, 'alzamanos', 1.5, (.60, 1.), estilo=zombi(k*.5, 0, 0, boca=.8, sem=sem0+70)); pon('throw', 0, P, 1.5, 0)
    # muertes y derribos simulados
    P1, P2, Q, R = ref['walk0'], ref['walk'+str(len(G['walk'])-1)], ref['pie'], ref['run0']; Vc = 1.5
    def muere(n, i, P0, f0, dur, corta, **kw): P = tumba(cae(C, P0, int(f0*P0.T), dur, **kw), m, 0.); P = asienta(P, m) if bruto else P; pon(n, i, P, corta, 0, .045, fin=[round(float(P.p[-1, 0]), 3), round(float(-P.p[-1, 1]), 3)]); return P
    muere('die_a', 0, P1, .25, 1.6, 1.4, golpe=[(0, 'chest', (5, 100, 10), .15)], tono=(.10, .3, .45)); muere('die_a', 1, P1, .6, 1.7, 1.5, golpe=[(0, 'uaL', (-8, 78, 5), 0), (.02, 'chest', (0, 45, 0), .1)], tono=(.13, .3, .4), sem=2); muere('die_a', 2, P2, .4, 1.7, 1.5, golpe=[(0, 'uaR', (8, 78, 5), 0), (.02, 'chest', (0, 45, 0), .1)], tono=(.13, .3, .4), sem=3); muere('die_a', 3, Q, .3, 1.6, 1.4, golpe=[(0, 'head', (4, 24, 4), .1), (0, 'chest', (0, 45, 0), .2)], tono=(.16, .25, .3), sem=4)
    muere('die_b', 0, P1, .4, 1.6, 1.4, golpe=[(0, 'chest', (0, -25, 0), .1)], tono=(.10, .35, .6)); muere('die_b', 1, R, .3, 1.8, 1.55, golpe=[(0, 'chest', (0, 20, 0), .1)], tono=(.09, .3, .5), sem=5); muere('die_b', 2, R, .75, 1.8, 1.55, golpe=[(0, 'uaR', (0, 35, 0), 0)], tono=(.10, .3, .5), sem=6)
    muere('die_c', 0, P1, .8, 1.8, 1.6, tono=(.06, .55, .3), fuerza=.8); muere('die_c', 1, Q, .2, 1.6, 1.45, golpe=[(0, 'head', (3, 14, 2), .12)], tono=(.02, .05, .05)); muere('die_c', 2, P2, .1, 1.8, 1.6, tono=(.05, .4, .4), golpe=[(0, 'chest', (18, 0, 0), .1)], sem=7)
    for i, (f, g1, g2, gr) in enumerate(ONDA): vuela(muere, i, (Q, Q, P1)[i % 3], f, g1, g2, gr)
    if not bruto:
        zs = zombi(k*.8, .1, 0, (-.6, .05, -.4), (-.4, .05, -.4), .5, .5, sem=sem0+90)
        F0 = muere('fall', 0, P1, .4, 1.5, 1.1, golpe=[(0, 'chest', (0, -70, 25), .1)], tono=(.12, .5, .8), busca=dict(uaL=(-1.6, 0, .2), faL=(-.9, 0, 0), uaR=(-1.6, 0, -.2), faR=(-.9, 0, 0))); F1 = muere('fall', 1, P2, .3, 1.5, 1.1, golpe=[(0, 'chest', (5, 95, 35), .1), (0, 'root', (0, 25, 40), 0)], tono=(.15, .5, .7), sem=11); F2 = muere('fall', 2, R, .5, 1.6, 1.15, golpe=[(0, 'chest', (10, -20, 20), .1)], tono=(.10, .45, .7), sem=12)
        for i, (tk, F, d) in enumerate((('alza', F0, 1.9), ('sienta', F1, 2.5), ('alza3', F2, 2.2))):
            pr = F.W[-1, 2]@np.array([0, -1., 0]); tk = ({'alza': 'alza', 'sienta': 'alza2', 'alza3': 'alza3'} if pr[2] < 0 else {'alza': 'sienta2', 'sienta': 'sienta', 'alza3': 'sienta'})[tk]; P, salto = alza(C, m, tk, F, d, zs); pon('getup', i, P, d, 0, salto=salto)
    for i, s in enumerate((1, -1)): P = dicta(C, brota(k, s), 60, 2.6, False, 'nada', brio=1.15); tumba_final(P, m); pon('rise', i, P, 2.6, 0)
    for i, s in enumerate((1, -1)): P = repta(C, m, s, sem0+i); pon('crawl', i, P, P.dur, 1)
    pon('crawl_bite', 0, repta_muerde(C, m), .95, 0); return O
def tumba_final(P, m):
    """Al salir de la tierra los pies acaban a ras de suelo."""
    s = sueno_pie(P); z = np.minimum(s['L'][:, :, 2].min(1), s['R'][:, :, 2].min(1)); u = np.linspace(0, 1, P.T); w = ease(np.clip((u-.62)/.12, 0, 1)); P.p[:, 2] -= z*w; P.g = None; P.g = P.pos()[:, 2]+ap(P.W[:, 2], P.C.J[14]-P.C.J[2]); return P
