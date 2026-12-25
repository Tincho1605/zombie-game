"""Capas que convierten una captura en un personaje: zancada, peso, brazos con inercia, arma a dos manos y claves con muelle."""
import os
from captura import *
_N = {}
def datos(k):
    """La toma está en la captura de Carnegie Mellon o en la de 100STYLE; cada una trae su propia postura de reposo."""
    for f in ('cmu', 'estilos'):
        if f not in _N: _N[f] = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), f+'.npz'))
        if k+'_x' in _N[f]: return _N[f]
    raise KeyError(k)
def lee_toma(k):
    N = datos(k); e, dt = N[k+'_e']; x = N[k+'_x']/e; q = N[k+'_q']/32767; T = len(x); X = np.zeros((T, 31, 3)); R = ident(T*31).reshape(T, 31, 3, 3)
    for i, p in enumerate(('root', 'lfemur', 'rfemur', 'ltibia', 'lfoot')): X[:, I[p]] = x[:, i]
    for i, b in enumerate(BONES[:14]): R[:, I[MAPA[b][0]]] = Rot.from_quat(q[:, i]).as_matrix()
    return X, R, N['X0'], N['R0']

def ruido(T, a=1., sem=0, k=4, eje=1):
    """Vaivén irregular que casa al dar la vuelta."""
    r = np.random.RandomState(sem); t = np.arange(T)/T*2*np.pi; o = np.zeros((T, eje))
    for i in range(1, k+1): o += np.sin(t[:, None]*i+r.rand(eje)*6.28)*r.randn(eje)/i**.6
    o *= a/1.3; return o[:, 0] if eje == 1 else o
def tic(T, en, ancho, a):
    """Sacudida corta: sube de golpe y se apaga. `en` y `ancho` en fracción del clip."""
    u = (np.arange(T)/T-en) % 1/ancho; return a*np.where(u < 1, np.exp(-3.2*u)*np.sin(u*9.4), 0)

def gira(P, L, b, x=0, y=0, z=0, w=1.):
    """Añade un giro en el sistema del hueso padre."""
    L[:, B[b]] = eul(*(np.broadcast_to(np.asarray(q, float)*w, (P.T,)) for q in (x, y, z)))@L[:, B[b]]
def lleva(P, L, b, x, y=0, z=0, w=1.):
    """Acerca un hueso a una postura (respecto a su padre) conservando parte del movimiento real."""
    G = eul(*(np.broadcast_to(np.asarray(q, float), (P.T,)) for q in (x, y, z))); L[:, B[b]] = slerp(L[:, B[b]], G, np.broadcast_to(np.asarray(w, float), (P.T,)))

DE_LADO = {'acecho': 1., 'fiera': 0.}   # tomas en las que la persona avanzaba de costado o con la cabeza vuelta, y cuánto más ha de levantar los pies
def al_frente(P, F=(), pol=(), tronco=True, pie=.24):
    """La cadera, el pecho y la cabeza miran, de media, hacia donde se camina, y el tronco no va vencido a un lado. Cada paso conserva su balanceo. Los pies (F) se recolocan bajo la cadera sin tocar la zancada."""
    med = lambda b: Rot.from_matrix(P.W[:, B[b]]).mean().as_matrix(); rum = lambda M: (lambda v: np.arctan2(v[0], -v[1]))(M@np.array([0, -1., 0])); G = rz(-rum(med('root'))); c = P.p.mean(0)*[1, 1, 0]; P.W = G@P.W
    for q in F: m = F[q].mean(0)-c; F[q] = F[q]+G@m-m; pol[q] = ap(G, pol[q])
    if F: d = (F['L'].mean(0)-F['R'].mean(0))[1]/2; F['L'][:, 1] -= d; F['R'][:, 1] += d   # ninguna pierna va siempre por delante
    if tronco:
        def recto(b, hijos):   # de la postura media queda solo lo que se inclina hacia delante o hacia atrás
            M = med(b); y = M@np.array([0, 0, 1.]); Z = rz(-rum(M)); i = np.arctan2(-(Z@y)[1], (Z@y)[2]); Q = Rot.from_euler('x', i).as_matrix()@M.T
            for h in hijos: P.W[:, B[h]] = Q@P.W[:, B[h]]
        recto('root', ['root']); recto('spine', ['spine']); recto('chest', ['chest', 'uaL', 'faL', 'uaR', 'faR', 'gun']); recto('head', ['head', 'jaw'])
        for q, sg in (('ftL', 1), ('ftR', -1)): a = rum(med(q)); P.W[:, B[q]] = rz(np.clip(a*sg, .02, pie)*sg-a)@P.W[:, B[q]]
    return P
def sereno(P, F, pol, giro=(9, 12, 14), lado=.09):
    """Un cuerpo pesado no culebrea: limita cuánto giran la cadera, el pecho y la cabeza en cada paso (grados) y cuánto se va a los lados (metros). El ritmo queda igual."""
    med = P.p[:, 0].mean(); k = min(1, lado/max(np.ptp(P.p[:, 0])/2, 1e-6)); P.p[:, 0] = med+(P.p[:, 0]-med)*k   # la misma escala en los pies: el que pisa sigue quieto
    for q in F: m = F[q][:, 0].mean(); F[q][:, 0] = m+(F[q][:, 0]-m)*k
    for hijos, g in ((['root'], giro[0]), (['chest', 'uaL', 'faL', 'uaR', 'faR', 'gun'], giro[1]), (['head', 'jaw'], giro[2]), (['spine'], sum(giro[:2])/2)):
        f = P.W[:, B[hijos[0]]]@np.array([0, -1., 0]); a = np.arctan2(f[:, 0], -f[:, 1]); G = rz(-a*(1-min(1, np.radians(g)/max(np.ptp(a)/2, 1e-6))))
        for h in hijos: P.W[:, B[h]] = G@P.W[:, B[h]]
        if hijos[0] == 'root':
            for q in pol: pol[q] = ap(G, pol[q])
    return P
def anda(C, k, zancada=1., baja=0., estilo=None, abre=0., rapido=1., arrastra=(0, 0), sosten=0., mira=0., frente=False, calma=False):
    """Ciclo de marcha listo para el juego: la pose con sus metros por ciclo, su duración y el rumbo del paso (de lado o hacia atrás). `mira` gira el cuerpo entero sin cambiar por dónde va."""
    X, R, X0, R0 = lee_toma(k); N = datos(k); rum = float(N[k+'_r'][0]) if k+'_r' in N else 0.; P, _ = pasa(C, X, R, X0, R0); l = P.T-1
    frente = (frente or k in DE_LADO) and not rum
    if frente: d = P.p[-1]-P.p[0]; G = rz(-np.arctan2(d[0], -d[1])); P.W = G@P.W; P.p = ap(G, P.p-P.p[:1]*[1, 1, 0])   # se avanza justo hacia el frente: lo que sobra lo quita al_frente
    if mira: G = rz(np.array([mira]))[0]; P.W = G@P.W; P.p = ap(G, P.p-P.p[:1]*[1, 1, 0]); rum = rum+mira
    n = np.array([np.sin(rum), -np.cos(rum), 0]) if rum else np.array([0, -1., 0]); v = float((P.p[-1]-P.p[0])@n)/l; quieto = v < .1*DT; v = 0 if quieto else v; P = cierra(P, v*n, l)
    avance = v*n*np.arange(l)[:, None]; Q = Pose(C, P.W, P.p+avance)
    A = {q: np.ones(l, bool) for q in 'LR'} if quieto else apoyos(Q, v, C.H, v); P = alinea_pies(P, A)
    F = {q: P.pos()[:, B['ft'+q]].copy() for q in 'LR'}; pol = {q: P.pos()[:, B['sh'+q]]-(P.pos()[:, B['th'+q]]+F[q])/2 for q in 'LR'}
    if frente:   # cuerpos con otras proporciones: la suela de cada pie parte del suelo; si no, se quedan agachados y arrastrando los pies
        s = sueno_pie(P); z = {q: np.percentile(s[q][:, :, 2].min(1), 8) for q in 'LR'}; P.p[:, 2] -= (z['L']+z['R'])/2
        for q in 'LR': F[q][:, 2] -= z[q]
    for q, sg, ar in (('L', 1, arrastra[0]), ('R', -1, arrastra[1])):
        F[q] += (zancada-1)*(F[q]@n)[:, None]*n; F[q][:, 0] += sg*abre*C.H; z0 = np.percentile(F[q][:, 2], 5); F[q][:, 2] = z0+(F[q][:, 2]-z0)*(1-ar+DE_LADO.get(k, 0))
    v *= zancada; P.p += (zancada-1)*.5*(P.p@n)[:, None]*n; P.p[:, 2] -= baja*C.H
    if sosten: P.p[:, 2] = P.p[:, 2]*(1-sosten)+P.p[:, 2].mean()*sosten
    if estilo: L = P.local(); estilo(P, L); P.deLocal(L)
    if frente: al_frente(P, F, pol)
    if calma: sereno(P, F, pol)
    for q in 'LR': dos_huesos(P, q, F[q], pol[q])
    P = clava(P, v*n, A)
    if not quieto:   # el ciclo empieza siempre al apoyar el pie izquierdo: así se puede pasar de andar a correr sin cruzar las piernas
        a = A['L']; e = [i for i in range(l) if a[i] and not a[i-1]]
        if e: P = P.gira(e[0]); P.cic = len(e) if k+'_r' not in N else int(N[k+'_r'][1])
    P.dur = l*DT/rapido; P.dist = v*l; P.rum = rum; return P

def zombi(encorva=.25, cabeza=.1, ladea=0., izq=None, der=None, wi=.7, wd=.7, boca=.35, sem=1, tics=1., torsion=0., hombro=0.):
    """Postura de infectado: tronco vencido, cabeza que cuelga, brazos tendidos o muertos y espasmos."""
    def f(P, L):
        T = P.T; n = lambda a, s, k=3: ruido(T, a, sem*13+s, k)
        gira(P, L, 'spine', encorva*.5+n(.03, 1), ladea*.5+n(.04, 2), torsion*.5+n(.04, 3)); gira(P, L, 'chest', encorva*.6+n(.03, 4), ladea*.5, torsion*.5+n(.03, 5)); r = np.random.RandomState(sem)
        gira(P, L, 'head', -encorva*.75+cabeza+n(.10, 6)+tic(T, r.rand(), .16, .22*tics), ladea*-.6+n(.13, 7)+tic(T, r.rand(), .14, .3*tics), n(.14, 8)+tic(T, r.rand(), .12, .25*tics))
        for b, p, w, sg, s in (('L', izq, wi, 1, 20), ('R', der, wd, -1, 30)):
            if p is None: continue
            x, z, codo = p; lleva(P, L, 'ua'+b, x+n(.10, s)+tic(T, r.rand(), .15, .25*tics), n(.05, s+1), sg*z+n(.08, s+2), w); lleva(P, L, 'fa'+b, codo+n(.14, s+3)+tic(T, r.rand(), .12, .3*tics), n(.1, s+4), n(.08, s+5), w)
        if hombro: gira(P, L, 'chest', 0, hombro, 0)
        lleva(P, L, 'jaw', boca+np.abs(n(.2, 9, 5)), 0, 0, 1.); lleva(P, L, 'gun', 0, 0, 0, 1.)
    return f

def espejo(P):
    """La misma toma con la otra mano."""
    M = np.diag([-1., 1, 1]); o = [i if b[-1] not in 'LR' else B[b[:-1]+('R' if b[-1] == 'L' else 'L')] for i, b in enumerate(BONES)]; P.W = M@P.W[:, o]@M; P.p = P.p*[-1, 1, 1]; return P
def golpea(C, k, dur, tramo=(0, 1), otra=False, estilo=None, guardia=None, entra=.16, sale=.24, n=None, gira_=0.):
    """Un golpe captado de una persona: los pies se quedan donde los puso y el tronco sale y vuelve a la postura de `guardia` (giros locales de cintura para arriba)."""
    X, R, X0, R0 = lee_toma(k); P, _ = pasa(C, X, R, X0, R0); i, j = int(tramo[0]*(P.T-1)), int(np.ceil(tramo[1]*(P.T-1)))+1; P = Pose(C, P.W[i:j], P.p[i:j])
    if gira_: G = rz(np.array([gira_]))[0]; P.W = G@P.W; P.p = ap(G, P.p)
    if otra: P = espejo(P)
    T = n or max(12, int(round(dur/.04))); t = np.linspace(0, P.T-1, T); a = np.minimum(t.astype(int), P.T-2); f = (t-a)[:, None]; W = np.stack([slerp(P.W[a, b], P.W[a+1, b], f[:, 0]) for b in range(16)], 1); P = Pose(C, W, P.p[a]*(1-f)+P.p[a+1]*f)
    P.p[:, :2] -= P.p[[0, -1], :2].mean(0)
    if estilo: L = P.local(); estilo(P, L); P.deLocal(L)
    if guardia is not None:
        u = np.linspace(0, 1, T); w = np.maximum(1-ease(np.clip(u/entra, 0, 1)), ease(np.clip((u-1+sale)/sale, 0, 1))); L = P.local()
        for b in (1, 2, 3, 4, 5, 6, 7, 15): L[:, b] = slerp(L[:, b], np.broadcast_to(guardia[b], (T, 3, 3)), w)
        P.deLocal(L)
    q = sueno_pie(P); z = np.minimum(q['L'][:, :, 2].min(1), q['R'][:, :, 2].min(1)); P.p[:, 2] -= suave(z, 1., mode='nearest'); P.g = P.pos()[:, 2]+ap(P.W[:, 2], C.J[14]-C.J[2]); P.dur = dur; P.dist = 0; return P

# ---------- arma larga ----------
GRIP = dict(R=(-.02, .0, -.05), L=(.0, -.36, .01))
def empuna(P, gunpos, gun, manos=GRIP, mundo=0., rumbo=0., cabeza=.5, retraso=1.2, polos=None, mira=0., bucle=True):
    """Coloca el arma en el pecho y lleva las manos a ella. mundo: cuánto apunta al frente aunque el pecho gire; retraso: inercia del arma."""
    C, T = P.C, P.T; J = C.J; X = P.pos(); Wc = P.W[:, 2]; modo = 'wrap' if bucle else 'nearest'; o = J[14]-J[2]+np.array(gunpos)*C.H if np.ndim(gunpos) == 1 else J[14]-J[2]+np.asarray(gunpos)*C.H
    rel = X[:, 2]+np.einsum('tij,tj->ti', Wc, np.broadcast_to(o, (T, 3)))-P.p; g = P.p+(suave(rel, retraso, axis=0, mode=modo) if retraso else rel)
    G = Wc@eul(*(np.broadcast_to(np.asarray(q, float), (T,)) for q in gun)); 
    if mundo: G = slerp(G, eul(*(np.broadcast_to(np.asarray(q, float), (T,)) for q in (gun[0], 0, rumbo))), mundo)
    if retraso: q = Rot.from_matrix(G).as_quat(); q *= np.sign((q*q[:1]).sum(1, keepdims=True)); G = Rot.from_quat(suave(q, retraso*.7, axis=0, mode=modo)).as_matrix()
    P.W[:, 14] = G; P.g = g
    if cabeza: P.W[:, 3] = slerp(P.W[:, 3], eul(np.zeros(T)+.04, 0, np.broadcast_to(mira, (T,))), cabeza); P.W[:, 15] = P.W[:, 3]
    for k in 'RL':
        if manos.get(k) is None: continue
        h = np.asarray(manos[k], float)*C.H; brazo(P, k, g+np.einsum('tij,tj->ti', G, np.broadcast_to(h, (T, 3))), (polos or {}).get(k, (1 if k == 'L' else -1, .3, -1)))
    return P
def soldado(tronco=.0, cabeza=0., gira_=0., pecho=0., firme=.35):
    """Tronco cargado: el chaleco frena el balanceo y el cuerpo se perfila hacia el lado del arma."""
    def f(P, L):
        for b in ('spine', 'chest'): m = Rot.from_matrix(L[:, B[b]]).mean().as_matrix(); L[:, B[b]] = slerp(L[:, B[b]], np.broadcast_to(m, L[:, 0].shape), firme)
        gira(P, L, 'spine', tronco*.6, 0, gira_*.5); gira(P, L, 'chest', tronco*.4, 0, gira_*.5+pecho); gira(P, L, 'head', -tronco*.8+cabeza, 0, -gira_-pecho); lleva(P, L, 'jaw', 0); lleva(P, L, 'gun', 0)
    return f

# ---------- claves con muelle ----------
def ease(t): return t*t*(3-2*t)
def mezcla(a, b, t): return {k: tuple(np.array(a.get(k, (0, 0, 0)), float)*(1-t)+np.array(b.get(k, (0, 0, 0)), float)*t) for k in set(a) | set(b)}
def claves(ks, t):
    for (t0, a), (t1, b) in zip(ks, ks[1:]):
        if t <= t1: return mezcla(a, b, ease(max(0, (t-t0)/(t1-t0))))
    return dict(ks[-1][1])
FREC = dict(root=(4.6, .85), pos=(4.6, .9), spine=(4.6, .72), chest=(5., .68), head=(4., .55), jaw=(8, .6), gun=(5.5, .75), gunpos=(5.5, .8), ua=(4.6, .62), fa=(3.8, .55), th=(6.5, .85), sh=(6.5, .85), ft=(7, .85))
def dicta(C, f, n, dur, bucle, pies='planta', brio=1., paso=None, polos=None, malla_=None, apoya=1., abre=0.):
    """Convierte una función t→postura en un clip: cada articulación sigue la clave con su propia masa y muelle, así que arranca, se pasa y se asienta."""
    hz = 120; N = max(8, int(round(dur*hz))); pre = N*2 if bucle else 0; ks = {}; dt = 1/hz; lag = .035
    for i in range(N+pre+1):
        t = i/N; p = f((t+lag/dur) % 1 if bucle else min(1., t+lag/dur) if i else 0.)
        for k, v in p.items():
            if isinstance(v, np.ndarray) or len(v) != 3 or k.startswith(('hand', 'pole')): v = np.asarray(v, float)
            ks.setdefault(k, np.zeros((N+pre+1, 3)))[i] = v
    for k, V in ks.items():
        if k.startswith('pole'): continue
        fr, z = FREC.get(k, FREC.get(k[:2], (6, .8))); w = 6.283*fr*brio; y = V[0].copy(); d = np.zeros(3); o = np.zeros_like(V)
        for i in range(len(V)): d += ((V[i]-y)*w*w-2*z*w*d)*dt; y = y+d*dt; o[i] = y
        ks[k] = o
    q = pre+np.arange(n)*N/n if bucle else np.arange(n)*N/(n-1); g = lambda k: np.stack([np.interp(q, np.arange(N+pre+1), ks[k][:, j]) for j in range(3)], 1) if k in ks else np.zeros((n, 3))
    W = ident(n*16).reshape(n, 16, 3, 3); P = Pose(C, W, C.J[0]+g('pos')*C.H); L = np.stack([eul(*g(b).T) for b in BONES], 1); P.deLocal(L); X = P.pos(); P.g = X[:, 2]+ap(P.W[:, 2], C.J[14]-C.J[2]+g('gunpos')*C.H)
    for k in 'RL':
        if 'hand'+k in ks: pl = g('pole'+k)[0] if 'pole'+k in ks else (1 if k == 'L' else -1, .3, -1); brazo(P, k, P.g+np.einsum('tij,tj->ti', P.W[:, 14], g('hand'+k)*C.H), pl)
    if pies == 'planta': planta(P, paso, bucle, abre)
    elif pies == 'libre' and malla_ is not None: tumba(P, malla_, apoya)
    P.dur = dur; P.dist = 0; return P
def planta(P, paso=None, bucle=True, abre=0.):
    """Pies fijos en el suelo mientras el cuerpo se mueve encima; `paso` = {pie: función t → (dx, dy, dz)} para dar un paso."""
    C, n = P.C, P.T; X = P.pos(); s = sueno_pie(P); z = np.minimum(s['L'][:, :, 2].min(1), s['R'][:, :, 2].min(1)); P.p[:, 2] -= z; X = P.pos(); u = np.arange(n)/n if bucle else np.arange(n)/(n-1); ref = X.mean(0) if bucle else X[0]
    for k, sg in (('L', 1), ('R', -1)):
        i = B['ft'+k]; T_ = np.broadcast_to(ref[i], (n, 3)).copy(); T_[:, 0] += sg*abre*C.H; W0 = Rot.from_matrix(P.W[:, i]).mean().as_matrix() if bucle else P.W[0, i]; fw = W0@np.array([0, -1., 0]); fw[2] = 0; W = np.broadcast_to(rz(np.arctan2(fw[0], -fw[1])), (n, 3, 3)).copy(); T_[:, 2] = C.J[i, 2]
        if paso and k in paso: T_ = T_+np.array([paso[k](t) for t in u])*C.H
        # el talón se levanta si la pierna no llega
        H = X[:, B['th'+k]]; d = T_-H; h = np.hypot(d[:, 0], d[:, 1]); falta = np.maximum(0, np.linalg.norm(d, axis=1)-C.pierna*.985); a = np.arcsin(np.clip(falta*1.15/(.16*C.H), 0, .8)); T_[:, 2] += np.sin(a)*.13*C.H; T_ = T_-np.outer(1-np.cos(a), fw*0); W = np.einsum('tij,tjk->tik', W, eul(a, 0*a, 0*a)); P.W[:, i] = W; dos_huesos(P, k, T_)
    return P
def asienta(P, m, parte=5, deja=.04):
    """Quien lleva pinchos y placas no descansa sobre las puntas: al caer se clavan y lo que toca el suelo es el cuerpo, con las piernas apoyadas (también si ha perdido la cabeza o los brazos). Baja poco a poco, según va cayendo el pecho."""
    V, bi, bw = m; f = [P.T-1]; X = P.pos()[f]; W = P.W[f]; J = P.C.J; H = lambda b: np.einsum('nij,nj->ni', W[0][b], V-J[b])+X[0][b]; z = (H(bi[:, 0])*bw[:, None]+H(bi[:, 1])*(1-bw[:, None]))[:, 2]
    d = max(0, np.percentile(z, parte)-deja); de = np.where(bw >= .5, bi[:, 0], bi[:, 1]); z = z-d; pierna = min(np.percentile(z[np.isin(de, g)], 3) for g in ((8, 11), (9, 12), (10, 13)))
    d += max(0, min(pierna-.02, np.percentile(z[de < 3], 20)+.06)); c = P.pos()[:, B['chest'], 2]; P.p[:, 2] -= d*suave(np.clip((c[0]-c)/max(c[0]-c[-1], 1e-6), 0, 1)**2, 1., mode='nearest'); return P
def _bajo(P, V, bi, bw, k):
    V4 = np.c_[V, np.ones(len(V))]; M = P.matrices(); z = np.einsum('tvj,vj->tv', M[:, bi[:, 0], 2], V4)*bw+np.einsum('tvj,vj->tv', M[:, bi[:, 1], 2], V4)*(1-bw); return np.sort(z, 1)[:, min(k, z.shape[1]-1)]
def tumba(P, m, apoya=1.):
    """Apoya la malla en el suelo: el punto más bajo queda a ras. `apoya` puede variar por fotograma; el arma se apoya por su cuenta."""
    V, bi, bw = m; ar = bi[:, 0] == 14; lo = _bajo(P, V[~ar], bi[~ar], bw[~ar], 3); k = np.broadcast_to(apoya, (P.T,)); d = suave(np.where(lo < 0, lo, lo*k), .8, mode='nearest'); P.p[:, 2] -= d
    if P.g is not None: P.g[:, 2] -= d
    if ar.any() and P.g is not None: P.g[:, 2] -= suave(np.minimum(0, _bajo(P, V[ar], bi[ar], bw[ar], 1)), .8, mode='nearest')
    return P
