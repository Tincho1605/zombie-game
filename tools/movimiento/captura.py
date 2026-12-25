"""Captura de movimiento real (Carnegie Mellon, mocap.cs.cmu.edu) → esqueleto del juego, en bucles sin saltos y con los pies clavados."""
import numpy as np
from scipy.ndimage import gaussian_filter1d as suave
from huesos import *

DT = .03; SB = ['root', 'lhipjoint', 'lfemur', 'ltibia', 'lfoot', 'ltoes', 'rhipjoint', 'rfemur', 'rtibia', 'rfoot', 'rtoes', 'lowerback', 'upperback', 'thorax', 'lowerneck', 'upperneck', 'head', 'lclavicle', 'lhumerus', 'lradius', 'lwrist', 'lhand', 'lfingers', 'lthumb', 'rclavicle', 'rhumerus', 'rradius', 'rwrist', 'rhand', 'rfingers', 'rthumb']
I = {b: i for i, b in enumerate(SB)}
# hueso del juego: (hueso que da el giro, puntos que marcan su dirección en reposo)
MAPA = {'root': ('root', 0), 'spine': ('upperback', 0), 'chest': ('thorax', 0), 'head': ('head', 0), 'uaL': ('lhumerus', 'lradius'), 'faL': ('lradius', 'lwrist'), 'uaR': ('rhumerus', 'rradius'), 'faR': ('rradius', 'rwrist'), 'thL': ('lfemur', 'ltibia'), 'shL': ('ltibia', 'lfoot'), 'ftL': ('lfoot', 0), 'thR': ('rfemur', 'rtibia'), 'shR': ('rtibia', 'rfoot'), 'ftR': ('rfoot', 0)}
YZ = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)   # reposo de la captura (y arriba, mira a +Z) → z arriba, mira a -Y

def rasante(X):
    """Rumbo por fotograma: hacia dónde mira la cadera, en radianes desde -Y."""
    r = X[:, I['lfemur']]-X[:, I['rfemur']]; return np.unwrap(np.arctan2(r[:, 1], r[:, 0]))
def rz(a): a = np.asarray(a, float); c, s = np.cos(a), np.sin(a); M = np.zeros(a.shape+(3, 3)); M[..., 0, 0] = c; M[..., 0, 1] = -s; M[..., 1, 0] = s; M[..., 1, 1] = c; M[..., 2, 2] = 1; return M

def endereza(X, R, sig, rumbo=0.):
    """Quita las curvas del recorrido: el personaje camina recto y conserva el balanceo de cada paso. `rumbo` es hacia dónde se desplaza respecto a -Y: de lado ±90°, hacia atrás 180°."""
    a = rasante(X); am = suave(a, sig, mode='nearest'); U = rz(-am); p = X[:, 0]; v = np.gradient(suave(p[:, :2], .8, axis=0, mode='nearest'), axis=0); v = np.concatenate([v, 0*v[:, :1]], 1); v = ap(U, v)
    # el sentido de la marcha manda: si anda de lado respecto a la cadera se corrige el desvío medio
    d = np.arctan2(v[:, 0].mean(), -v[:, 1].mean())-rumbo if np.hypot(*v[:, :2].mean(0)) > .008 else 0; d = (d+np.pi) % (2*np.pi)-np.pi; G = rz(-np.clip(d, -.6, .6) if not rumbo else -d); U = G@U; v = ap(G, v)
    q = np.cumsum(v, 0); q -= q[0]; q[:, 2] = p[:, 2]; Y = ap(U[:, None], X-p[:, None])+q[:, None]; return Y, U[:, None]@R

def pasa(C, X, R, X0, R0):
    """Traslada giros y raíz al cuerpo C."""
    T = len(X); W = ident(T*16).reshape(T, 16, 3, 3); k = C.pierna/(np.linalg.norm(X0[I['ltibia']]-X0[I['lfemur']])+np.linalg.norm(X0[I['lfoot']]-X0[I['ltibia']]))
    for b, (s, h) in MAPA.items():
        A = np.eye(3)
        if h:
            j = B[b]; fin = {'ua': 'fa', 'th': 'sh', 'sh': 'ft'}.get(b[:2]); v = (C.J[B[fin+b[2]]] if fin else C.mano[b[2]])-C.J[j]; A = minrot(v[None], ap(YZ, X0[I[h]]-X0[I[s]])[None])[0]
        W[:, B[b]] = R[:, I[s]]@R0[I[s]].T@YZ.T@A
    W[:, 14] = W[:, 2]; W[:, 15] = W[:, 3]
    # la columna de la captura cuelga algo por encima de la cadera: la raíz del juego está .02 sobre las caderas
    hip = (X[:, I['lfemur']]+X[:, I['rfemur']])/2*[1, 1, 1]; p = hip*k+ap(W[:, 0], (C.J[0]-(C.J[8]+C.J[11])/2)); return Pose(C, W, p), k

def sueno_pie(P):
    """Altura mínima de cada suela por fotograma y punto de la bola del pie."""
    X = P.pos(); o = {}
    for k in 'LR': f = B['ft'+k]; pts = X[:, f, None]+np.einsum('tij,nj->tni', P.W[:, f], P.C.suela); o[k] = pts
    return o

def alinea_pies(P, ap_):
    """La planta queda paralela al suelo mientras apoya: corrige la inclinación propia de cada captura."""
    for k in 'LR':
        f = B['ft'+k]; m = ap_[k]
        if m.sum() < 3: continue
        up = P.W[m, f]@np.array([0, 0, 1.]); u = np.median(up, 0); u /= np.linalg.norm(u); fw = np.median(P.W[m, f]@np.array([0, -1., 0]), 0)
        # solo cabeceo y alabeo medios en el sistema del pie
        L = np.swapaxes(P.W[m, f], 1, 2)@np.array([0, 0, 1.]); l = np.median(L, 0); l /= np.linalg.norm(l); P.W[:, f] = P.W[:, f]@minrot(np.array([[0, 0, 1.]]), l[None])[0]
    return P

def apoyos(P, v, H, vr):
    """Fotogramas en que cada pie carga peso: bajo y casi quieto respecto al suelo. `v` es la velocidad de avance por fotograma (hacia -Y)."""
    o = {}; q = sueno_pie(P)
    for k in 'LR':
        b = q[k].mean(1); w = np.gradient(b[:, :2], axis=0); w = np.linalg.norm(w, axis=1); z = q[k][:, :, 2].min(1); base = np.percentile(z, 8)
        m = (w < max(.45*vr, .012*H)) & (z < base+.06*H); m = np.convolve(np.r_[m[-1:], m, m[:1]], [1, 1, 1], 'valid') >= 2; o[k] = m
    return o

def tramos(m, bucle):
    """Tramos seguidos de True; en un bucle el que cruza el final se une al principio."""
    n = len(m)
    if m.all(): return [np.arange(n)]
    s = int(np.argmin(m)) if bucle else 0; r = np.roll(m, -s); L = []; i = 0
    while i < n:
        if r[i]:
            j = i
            while j < n and r[j]: j += 1
            L.append((np.arange(i, j)+s) % n); i = j
        else: i += 1
    return L

def clava(P, v, A, bucle=True, fun=3, suelo=True):
    """Fija cada apoyo en el suelo: el pie retrocede justo a la velocidad de avance (v por fotograma, hacia -Y o en la dirección que diga) y nunca lo atraviesa."""
    T = P.T; H = P.C.H; n = np.arange(T); v = np.array([0, -v, 0]) if np.ndim(v) == 0 else v
    X = P.pos(); meta = {}
    for k in 'LR':
        f = B['ft'+k]; an = X[:, f].copy(); pts = an[:, None]+np.einsum('tij,nj->tni', P.W[:, f], P.C.suela); bola = pts[:, 0]*.75+pts[:, 1]*.25; D = np.zeros((T, 3)); w = np.zeros(T)
        for t in tramos(A[k], bucle):
            if len(t) < 3: continue
            u = np.where(t < t[0], T, 0) if bucle else 0*t; avance = v*(t+u)[:, None]; m = bola[t]+avance; c = np.median(m, 0); d = c-m; d[:, 2] = 0
            D[t] = d; w[t] = 1
            # entrada y salida suaves
            for i in range(1, fun+1):
                for e, q in ((t[0]-i, d[0]), (t[-1]+i, d[-1])):
                    e2 = e % T if bucle else e
                    if 0 <= e2 < T and w[e2] == 0: g = 1-i/(fun+1); g = g*g*(3-2*g); D[e2] = D[e2] if abs(D[e2]).sum() > abs(q*g).sum() else q*g
        if bucle: D = suave(D, .8, axis=0, mode='wrap')
        meta[k] = an+D
    # altura: la suela más baja de cada pie de apoyo toca el suelo; en vuelo no lo cruza
    if suelo:
        z = {k: (meta[k][:, None]+np.einsum('tij,nj->tni', P.W[:, B['ft'+k]], P.C.suela))[:, :, 2].min(1) for k in 'LR'}; modo = 'wrap' if bucle else 'nearest'
        for k in 'LR':
            a = suave(A[k].astype(float), 1.3, mode=modo); dz = -z[k]*np.clip(a*1.4, 0, 1); q = z[k]+dz; dz += np.maximum(0, .004*H-q); meta[k][:, 2] += suave(dz, .7, mode=modo)
        # si una pierna no llega, baja la cadera lo justo
        lim = P.C.pierna*.992; baja = np.zeros(T)
        for k in 'LR': d = meta[k]-X[:, B['th'+k]]; h = np.hypot(d[:, 0], d[:, 1]); mx = np.sqrt(np.maximum(.01, lim*lim-h*h)); baja = np.maximum(baja, np.where(A[k], -d[:, 2]-mx, 0))
        P.p[:, 2] -= suave(np.maximum(0, baja), 1.5, mode=modo)
    for k in 'LR': dos_huesos(P, k, meta[k])
    return P

def cierra(P, v, L):
    """Cierra el bucle: reparte entre todos los fotogramas la diferencia entre el último y el primero. P trae L+1 fotogramas."""
    Q = P.local(); n = P.T-1; u = np.arange(n+1)/n-.5; W = np.empty_like(Q)
    for i in range(16):
        e = Rot.from_matrix(Q[n, i].T@Q[0, i]).as_rotvec(); W[:, i] = Q[:, i]@Rot.from_rotvec(e[None]*u[:, None]).as_matrix()
    p = P.p.copy(); p -= (np.array([0, -v, 0]) if np.ndim(v) == 0 else v)*np.arange(n+1)[:, None]; e = p[0]-p[n]; p += e*u[:, None]; p[:, :2] -= p[:n, :2].mean(0); P.W = np.empty_like(P.W); P.deLocal(W); P.p = p; return Pose(P.C, P.W[:n], P.p[:n])

def busca(X, R, per, ciclos=(2, 3), vmin=None, desde=0, hasta=None, n=1, sep=20):
    """Mejores tramos que empiezan y acaban en la misma postura, con marcha recta y regular."""
    hasta = hasta or len(X); a = rasante(X); U = rz(-suave(a, 3, mode='nearest')); Y = ap(U[:, None], X-X[:, :1]*[1, 1, 0]); V = np.gradient(Y, axis=0); g = [I[x] for x in ('lfemur', 'ltibia', 'lfoot', 'rtibia', 'rfoot', 'thorax', 'head', 'lradius', 'lhand', 'rradius', 'rhand')]; Y = Y[:, g]; V = V[:, g]; sp = np.linalg.norm(np.gradient(suave(X[:, 0, :2], 4, axis=0), axis=0), axis=1); am = suave(a, 6, mode='nearest'); L = []
    for c in ciclos:
        for l in range(int(per*c*.88), int(per*c*1.13)+1):
            for t in range(desde, hasta-l-1, 1):
                e = np.sqrt(((Y[t]-Y[t+l])**2).sum(-1)).mean()+2.5*np.sqrt(((V[t]-V[t+l])**2).sum(-1)).mean(); s = sp[t:t+l]; giro = abs(am[t+l]-am[t])/l*per
                if vmin and s.mean() < vmin*DT: continue
                L.append((e+.10*giro+.5*s.std()/max(s.mean(), 1e-4)*.1, t, l, c))
    L.sort(); o = []
    for q in L:
        if all(abs(q[1]-r[1]) > sep for r in o): o.append(q)
        if len(o) >= n: break
    return o
