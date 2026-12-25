"""Esqueleto del juego, giros y cinemática. Todo con z hacia arriba y el personaje mirando a -Y, como en Blender; sin depender de Blender."""
import json, os
import numpy as np
from scipy.spatial.transform import Rotation as Rot

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BONES = ['root', 'spine', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'gun', 'jaw']
B = {b: i for i, b in enumerate(BONES)}
PAR = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2, 3]
S = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)   # de z arriba (taller) a y arriba (juego)

def eul(x, y=0, z=0):
    """Giro XYZ de Blender: primero X, luego Y, luego Z."""
    return Rot.from_euler('xyz', np.stack(np.broadcast_arrays(x, y, z), -1)).as_matrix()
def ident(T): return np.broadcast_to(np.eye(3), (T, 3, 3)).copy()
def minrot(a, b):
    """Giro más corto que lleva la dirección a (N,3) a la b (N,3)."""
    a = a/np.linalg.norm(a, axis=-1, keepdims=True); b = b/np.linalg.norm(b, axis=-1, keepdims=True); a, b = np.broadcast_arrays(a, b)
    c = np.cross(a, b); d = (a*b).sum(-1)[..., None, None]; K = np.zeros(a.shape[:-1]+(3, 3)); K[..., 0, 1] = -c[..., 2]; K[..., 0, 2] = c[..., 1]; K[..., 1, 0] = c[..., 2]; K[..., 1, 2] = -c[..., 0]; K[..., 2, 0] = -c[..., 1]; K[..., 2, 1] = c[..., 0]
    return np.eye(3)+K+K@K/np.maximum(1+d, 1e-6)
def slerp(A, C, t):
    """Mezcla de giros; t escala o un valor por fotograma."""
    v = Rot.from_matrix(np.swapaxes(A, -1, -2)@C).as_rotvec(); return A@Rot.from_rotvec(v*np.reshape(t, (-1, 1))).as_matrix()
def ap(M, v): return np.einsum('...ij,...j->...i', M, v)

class Cuerpo:
    """Medidas de un personaje: articulaciones en reposo y puntas de manos y pies."""
    def __init__(s, J):
        s.J = np.array(J, float); j = s.J; s.H = (j[3, 2]+.0)/1.53; s.off = np.array([j[i]-j[PAR[i]] if PAR[i] >= 0 else j[0] for i in range(16)])
        s.mano = {}; s.pulgar = {}; s.eje = {}
        for q, sg in (('L', 1), ('R', -1)): ua, fa = j[B['ua'+q]], j[B['fa'+q]]; arm = (ua[2]-fa[2])/.27; s.mano[q] = np.array([fa[0]+sg*.07*arm, -.02*s.H, fa[2]-.25*arm])
        s.suela = np.array([[0, -.13*s.H, -j[10, 2]], [0, .05*s.H, -j[10, 2]]])   # punta y talón respecto al tobillo
        s.pierna = np.linalg.norm(j[9]-j[8])+np.linalg.norm(j[10]-j[9])

    def agarra(s, h):
        """Manos de verdad: el punto que va al arma es el centro de lo que rodean los dedos, y el pulgar se alinea con el eje de lo agarrado (h: cabecera del personaje)."""
        g = h.get('agarre') or {}
        for k, (p, f, n) in (h.get('palmas') or {}).items():
            r = g[k][3] if k in g else .015; f, n = np.array(f)@S, np.array(n)@S; l = np.cross(f, n); l *= -np.sign(l[1]); s.mano[k] = np.array(p)@S+n*r; s.pulgar[k] = l-f*(l@f)
            if k in g: s.eje[k] = np.array([0, -1., 0]) if g[k][4] else np.array([0, -.30, .954])
        return {k: tuple(np.array(v[:3])@S/s.H) for k, v in g.items()}

class Pose:
    """Clip en construcción: giro de cada hueso en el mundo, posición de la raíz y del arma."""
    def __init__(s, C, W, p, gun=None): s.C, s.W, s.p = C, W, p; s.g = gun
    @property
    def T(s): return len(s.p)
    def pos(s):
        """Posición de cada articulación en el mundo."""
        X = np.zeros((s.T, 16, 3)); X[:, 0] = s.p
        for i in range(1, 16): X[:, i] = X[:, PAR[i]]+ap(s.W[:, PAR[i]], s.C.off[i])
        if s.g is not None: X[:, 14] = s.g
        return X
    def local(s): return np.stack([s.W[:, i] if PAR[i] < 0 else np.swapaxes(s.W[:, PAR[i]], 1, 2)@s.W[:, i] for i in range(16)], 1)
    def deLocal(s, L):
        for i in range(16): s.W[:, i] = L[:, i] if PAR[i] < 0 else s.W[:, PAR[i]]@L[:, i]
        return s
    def gira(s, k):
        """Hace que el ciclo empiece en el fotograma k."""
        return Pose(s.C, np.roll(s.W, -k, 0), np.roll(s.p, -k, 0), None if s.g is None else np.roll(s.g, -k, 0))
    def copia(s): return Pose(s.C, s.W.copy(), s.p.copy(), None if s.g is None else s.g.copy())
    def matrices(s):
        """Matriz 3x4 de cada hueso que lleva la malla en reposo a la pose."""
        X = s.pos(); return np.concatenate([s.W, (X-ap(s.W, s.C.J[None]))[..., None]], -1)

def dos_huesos(P, k, pie, polo=None, estira=.999):
    """Cinemática inversa de la pierna k: lleva el tobillo a `pie` conservando hacia dónde mira la rodilla."""
    C = P.C; a, b, c = B['th'+k], B['sh'+k], B['ft'+k]; X = P.pos(); H = X[:, a]; K = X[:, b]; F = X[:, c]; l1 = np.linalg.norm(C.off[b]); l2 = np.linalg.norm(C.off[c])
    d = pie-H; L = np.linalg.norm(d, axis=1, keepdims=True); Lm = (l1+l2)*estira; L2 = np.minimum(L, Lm); d = d/np.maximum(L, 1e-6)
    pl = K-(H+F)/2 if polo is None else polo; fw = P.W[:, 0]@np.array([0, -1., 0]); pl = pl+fw*.03; pl = pl-d*(pl*d).sum(1, keepdims=True); pl /= np.maximum(np.linalg.norm(pl, axis=1, keepdims=True), 1e-6)
    m = (l1*l1-l2*l2+L2*L2)/(2*L2); h = np.sqrt(np.maximum(0, l1*l1-m*m)); K2 = H+d*m+pl*h; F2 = H+d*L2
    P.W[:, a] = minrot(K-H, K2-H)@P.W[:, a]; P.W[:, b] = minrot(F-K, F2-K2)@P.W[:, b]; return P

def brazo(P, k, mano, polo):
    """Lleva la mano k al punto `mano`; `polo` dice hacia dónde sale el codo, en el sistema del pecho."""
    C = P.C; a, b = B['ua'+k], B['fa'+k]; X = P.pos(); H = X[:, a]; l1v = C.off[b]; l2v = C.mano[k]-C.J[b]; l1, l2 = np.linalg.norm(l1v), np.linalg.norm(l2v)
    d = mano-H; L = np.linalg.norm(d, axis=1, keepdims=True); L2 = np.minimum(L, (l1+l2)*.998); d = d/np.maximum(L, 1e-6); pl = ap(P.W[:, 2], np.broadcast_to(np.asarray(polo, float), d.shape)); pl = pl-d*(pl*d).sum(1, keepdims=True); pl /= np.maximum(np.linalg.norm(pl, axis=1, keepdims=True), 1e-6)
    m = (l1*l1-l2*l2+L2*L2)/(2*L2); h = np.sqrt(np.maximum(0, l1*l1-m*m)); E = H+d*m+pl*h; F = H+d*L2; P.W[:, a] = minrot(np.broadcast_to(l1v, d.shape), E-H); P.W[:, b] = minrot(np.broadcast_to(l2v, d.shape), F-E)
    if k in C.eje: tuerce(P, k, a, b, E-H, F-E)
    return P
def tuerce(P, k, a, b, da, db, reparte=.35):
    """Gira el antebrazo sobre sí mismo hasta que el pulgar mira a lo largo de lo que agarra; el brazo acompaña una parte para no estrangular el codo."""
    C = P.C; u = db/np.linalg.norm(db, axis=1, keepdims=True); v = da/np.linalg.norm(da, axis=1, keepdims=True); q = lambda x: x-u*(x*u).sum(1, keepdims=True); t = q(ap(P.W[:, b], np.broadcast_to(C.pulgar[k], u.shape))); e = q(ap(P.W[:, 14], np.broadcast_to(C.eje[k], u.shape)))
    f = np.arctan2((np.cross(t, e)*u).sum(1), (t*e).sum(1)); m = np.arctan2(np.sin(f).mean(), np.cos(f).mean()); f = m+(f-m+np.pi)%(2*np.pi)-np.pi; C.giros = getattr(C, 'giros', []); C.giros.append((k, float(np.degrees(m)))); P.W[:, b] = Rot.from_rotvec(u*f[:, None]).as_matrix()@P.W[:, b]; P.W[:, a] = Rot.from_rotvec(v*(f*reparte)[:, None]).as_matrix()@P.W[:, a]

# ---------- archivo de personaje ----------
def lee(nombre):
    """Cabecera y malla de un personaje ya horneado (formato 2, con matrices, o 4)."""
    b = open(os.path.join(RAIZ, 'assets', nombre+'.bin'), 'rb').read(); n = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4+n]); o = 4+n; V = h['verts']
    o += h['frames']*16*12*2 if h['v'] == 2 else h['frames']*CAMPOS*2; return h, b[o:]
CAMPOS = 16*4+3+3
def malla(h, r):
    """Vértices, triángulos, color, huesos y pesos, con z hacia arriba."""
    V, F = h['verts'], h['tris']; f = lambda t, n, o: (np.frombuffer(r, t, n, o), o+n*np.dtype(t).itemsize); p, o = f('<i2', V*3, 0); i, o = f('<u2', F*3, o); n, o = f('i1', V*3, o); c, o = f('u1', V*4, o); bi, o = f('u1', V*2, o); bw, o = f('u1', V, o)
    return p.reshape(-1, 3)/8192@S, i.reshape(-1, 3), c.reshape(-1, 4), bi.reshape(-1, 2), bw/255
def empaca(Q, P):
    """Giros (F×16×4) y posiciones (F×6) a enteros de poca precisión sobrante, guardados canal a canal como diferencia con el fotograma anterior: así comprimen a la mitad."""
    Q = Q.copy()
    for t in range(1, len(Q)): Q[t] *= np.where((Q[t]*Q[t-1]).sum(-1, keepdims=True) < 0, -1, 1)
    A = np.concatenate([np.round(Q*4096).reshape(len(Q), -1), np.round(P*512)], 1).astype(np.int32); D = np.diff(A, axis=0, prepend=0).T; Z = ((D << 1) ^ (D >> 31)).astype('<u2'); return (Z >> 8).astype(np.uint8).tobytes()+(Z & 255).astype(np.uint8).tobytes()
def escribe(nombre, h, r, clips, C):
    """clips: [(nombre, Pose, dur, bucle, extra)]. Guarda giros (cuaterniones) y posiciones de raíz y arma; las matrices las calcula el juego al cargar."""
    meta, Q, G, off = [], [], [], 0
    for n, P, dur, loop, ex in clips:
        Q.append(Rot.from_matrix((S@P.W@S.T).reshape(-1, 3, 3)).as_quat().reshape(P.T, 16, 4)); G.append(np.concatenate([P.p@S.T, P.pos()[:, 14]@S.T], 1)); meta.append(dict(name=n, start=off, n=P.T, dur=round(float(dur), 3), loop=int(loop), **ex)); off += P.T
    guarda(nombre, h, r, meta, np.concatenate(Q), np.concatenate(G)); return off
def guarda(nombre, h, r, meta, Q, G):
    t = json.dumps(dict(h, v=4, frames=len(Q), clips=meta), separators=(',', ':')).encode(); t += b' '*((4-(len(t)+4) % 4) % 4)
    open(os.path.join(RAIZ, 'assets', nombre+'.bin'), 'wb').write(len(t).to_bytes(4, 'little')+t+empaca(Q, G)+r)
def medidas(h): return Cuerpo(np.array(h['J'])@S)
