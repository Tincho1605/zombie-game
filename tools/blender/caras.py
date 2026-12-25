"""Rostros del juego: reparto de personas, malla de cerca con sus deformaciones, pieles, pelo y cabeza sencilla para el cuerpo.
Uso: MAKEHUMAN=carpeta python tools/blender/caras.py [todo | malla | pieles | mira salida.png]   (de dónde sale la carpeta, en mh.py)
Escribe assets/caras.bin (malla, formas, pelo), assets/caras/*.webp (pieles) y deja la cabeza sencilla lista para characters.py."""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh
from PIL import Image, ImageFilter
from scipy import ndimage as nd
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); E = .11   # decímetros de MakeHuman a metros del juego
C, F_, AS = dict(caucasian=1), 'female', dict(asian=1); AF = dict(african=1)
LADO = 768

# ---------- reparto ----------
def P(piel, raza, sexo, edad=.1, m=.6, w=.45, pelo=None, tono=1, ojos='brown', ceja='009', barba=0., **k): return dict(piel=piel, raza=raza, sexo=sexo, edad=edad, m=m, w=w, pelo=pelo, tono=tono, ojos=ojos, ceja=ceja, barba=barba, mods=k.get('mods', {}), z=k.get('z'), canas=k.get('canas', 0), clase=k.get('clase', 'h'))
def mz(k=1., boca=.5, **e):
    """Consumido: pómulos marcados, cuencas hundidas y la boca descolgada."""
    d = {'cheek/*-cheek-volume-decr': .9*k, 'cheek/*-cheek-inner-decr': .9*k, 'cheek/*-cheek-bones-incr': .8*k, 'eyes/*-eye-bag-incr': .9*k, 'head/head-fat-decr': .9*k, 'eyebrows/eyebrows-trans-backward': .5*k, 'expression/units/caucasian/mouth-open': boca*.55, 'expression/units/caucasian/mouth-upward-retraction': .7, 'expression/units/caucasian/mouth-elevation': .5, 'expression/units/caucasian/eyebrows-left-down': .5, 'expression/units/caucasian/eyebrows-right-down': .5, 'expression/units/caucasian/nose-compression': .3}; d.update({a.replace('__', '/').replace('_', '-'): b for a, b in e.items()}); return d
GENTE = {
    # hombres
    'h0': P('young_caucasian_male', C, 'male', .15, .75, .42, 'short02', ojos='green', barba=.35, mods={'nose/nose-hump-incr': .4, 'chin/chin-width-incr': .4}),
    'h1': P('middleage_caucasian_male', dict(caucasian=.85, african=.15), 'male', .42, .8, .5, 'short04', .96, 'brown', barba=.75, mods={'head/head-square': .6, 'nose/nose-width2-incr': .5, 'chin/chin-prominent-incr': .4}),
    'h2': P('young_african_male', AF, 'male', .15, .8, .42, None, 1.15, 'brown', barba=.3, mods={'chin/chin-width-incr': .3}),
    'h3': P('young_asian_male', AS, 'male', .2, .7, .42, 'short04', .95, 'brown', '012', .1, mods={'cheek/*-cheek-bones-incr': .5}),
    'h4': P('young_caucasian_male2', dict(caucasian=.6, asian=.4), 'male', .25, .75, .36, 'short01', .86, 'brown', '001', .55, mods={'nose/nose-hump-incr': .8, 'head/head-rectangular': .5}),
    'h5': P('middleage_african_male', dict(african=.8, caucasian=.2), 'male', .5, .8, .55, None, 1.25, 'brown', barba=.5, canas=.3, mods={'head/head-round': .4}),
    'h6': P('old_caucasian_male', C, 'male', .72, .65, .45, 'short04', .98, 'grey', barba=.6, canas=.75, mods={'nose/nose-scale-depth-incr': .4}),
    'h7': P('middleage_asian_male', dict(asian=.7, caucasian=.3), 'male', .45, .75, .5, 'short01', .84, 'brown', '012', .45, mods={'chin/chin-width-incr': .5}),
    'h8': P('young_caucasian_male', dict(caucasian=.7, african=.3), 'male', .3, .8, .4, None, .72, 'brown', barba=.95, mods={'head/head-oval': .5, 'nose/nose-width2-incr': .4}),
    'h9': P('middleage_caucasian_male', C, 'male', .35, .85, .38, 'short02', 1.02, 'blue', '003', .9, mods={'chin/chin-cleft-incr': .5, 'head/head-triangular': .4, 'nose/nose-curve-convex': .5}),
    # mujeres
    'm0': P('young_caucasian_female', C, F_, .12, .5, .4, 'ponytail01', .96, 'green', '010', clase='m'),
    'm1': P('young_african_female', AF, F_, .15, .5, .42, 'afro01', 1.2, 'brown', '010', clase='m'),
    'm2': P('young_asian_female', AS, F_, .18, .5, .4, 'short03', .96, 'brown', '012', clase='m'),
    'm3': P('middleage_caucasian_female', C, F_, .45, .5, .45, 'ponytail01', .97, 'blue', '010', canas=.3, clase='m', mods={'nose/nose-hump-incr': .3}),
    'm4': P('young_caucasian_female2', dict(caucasian=.6, african=.2, asian=.2), F_, .22, .55, .42, 'braid01', .78, 'brown', '001', clase='m'),
    # infectados
    'z0': P('middleage_caucasian_male', C, 'male', .5, .5, .3, 'short02', z=dict(s=1, carne=.6, boca=.8), mods=mz(1, .55), clase='zh'),
    'z1': P('old_caucasian_male', dict(caucasian=.7, asian=.3), 'male', .75, .45, .25, 'short04', z=dict(s=2, carne=1., boca=1.), mods=mz(1.1, .8, nose__nose_scale_depth_decr=.6), clase='zh'),
    'z2': P('middleage_african_male', AF, 'male', .45, .55, .3, None, z=dict(s=3, carne=.7, boca=.7), mods=mz(1, .5), clase='zh'),
    'z3': P('young_caucasian_male2', dict(caucasian=.5, asian=.5), 'male', .3, .5, .2, 'short01', z=dict(s=4, carne=.9, boca=1.), mods=mz(1.2, .95), clase='zh'),
    'z4': P('middleage_asian_male', AS, 'male', .55, .5, .5, 'short04', z=dict(s=5, carne=.4, boca=.6), mods=mz(.7, .35), clase='zh'),
    'y0': P('young_caucasian_female', C, F_, .3, .4, .2, 'long01', z=dict(s=6, carne=.7, boca=.9), mods=mz(1, .7), clase='zm'),
    'y1': P('middleage_african_female', AF, F_, .45, .4, .3, 'afro01', z=dict(s=7, carne=.6, boca=.7), mods=mz(.9, .5), clase='zm'),
    'y2': P('old_asian_female', AS, F_, .7, .4, .25, 'short03', z=dict(s=8, carne=.9, boca=1.), mods=mz(1.1, .85), clase='zm'),
    'y3': P('middleage_caucasian_female', C, F_, .5, .4, .2, 'bob02', z=dict(s=9, carne=1., boca=1.), mods=mz(1.2, .6), clase='zm'),
    'r0': P('young_caucasian_male', C, 'male', .35, .7, .0, None, z=dict(s=10, carne=.8, boca=1., tono=(1.10, .98, .82)), mods=mz(1.5, 1., eyes__l_eye_scale_incr=.4, eyes__r_eye_scale_incr=.4), clase='zr'),
    'r1': P('middleage_african_male', dict(african=.7, asian=.3), 'male', .4, .7, .0, None, z=dict(s=11, carne=.8, boca=1., tono=(1.10, .98, .82)), mods=mz(1.5, .9), clase='zr'),
    'g0': P('middleage_caucasian_male', C, 'male', .4, .6, 1., None, z=dict(s=12, carne=.5, boca=.6, bulto=1, tono=(1.04, 1.04, .66)), mods=mz(-.7, .4), clase='zg'),
    'e0': P('old_caucasian_female', C, F_, .8, .3, .0, 'long01', z=dict(s=14, carne=.6, boca=1., tono=(1.12, 1.06, .98)), mods=mz(1.7, 1.2, mouth__mouth_scale_horiz_incr=.6), clase='ze'),   # el bruto (b0) ya no tiene rostro humano: es una criatura de monstruos.py
}
NOM = list(GENTE); SEM = lambda k: (NOM.index(k)+(k == 'e0'))*3.1   # semilla del ruido de cada cual; e0 conserva la suya aunque ya no esté b0

# ---------- malla común ----------
j_, h_ = mh.pesos(); y0, x0, z0_ = mh.BV[:, 1], mh.BV[:, 0], mh.BV[:, 2]; r0 = np.hypot(x0, z0_-.35)
ok = (y0 > 6.25) & (r0 < 1.9) | (y0 > 5.62) & (r0 < .74) | (y0 > 5.95) & (r0 < 1.15) & (np.abs(x0) < .62); CUERPO = [f for g, f in mh.BF if g == 'body' and all(ok[v] for v, _ in f)]
def islas(F):
    par = {}
    def b(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    for f in F: [par.__setitem__(b(t), b(f[0][1])) for _, t in f[1:]]
    o = {}; [o.setdefault(b(f[0][1]), []).append(f) for f in F]; return sorted(o.values(), key=len, reverse=True)
def estira(t, tr):
    """Reparto a trozos: (hasta, densidad). Devuelve la posición 0..1 con más sitio donde la densidad es mayor."""
    q = np.linspace(tr[0][0], tr[-1][0], 4001); d = np.interp(q, [a for a, _ in tr], [b for _, b in tr]); s = np.r_[0, np.cumsum((d[1:]+d[:-1])/2*np.diff(q))]; return np.interp(t, q, s/s[-1])
def reparte_uv():
    """Sitio de cada trozo en la lámina: la cara ocupa casi todo; ojo, boca, cuello y dientes van en la tira de abajo."""
    I = islas(CUERPO); U = mh.BU.copy(); N = np.full_like(U, -1.); zona = {}; fuera = []
    for F in I:
        t = sorted({q for f in F for _, q in f}); u = U[t]; y = np.mean([y0[v] for f in F for v, _ in f]); a, b = u.min(0), u.max(0)
        if len(F) > 2000: s = .5+.5*np.sign(u[:, 1]-.4835)*estira(np.abs(u[:, 1]-.4835), [(0, 2.5), (.09, 2.3), (.17, 1.4), (.335, .8)]); N[t] = np.stack([s*.992+.004, estira(u[:, 0], [(.64, .8), (.74, 1.1), (.79, 2.2), (.94, 2.4), (.995, 1.4)])*.835+.003], 1); z = 0
        elif a[0] > .7 and b[1] < .2: q = (u-a)/(b-a); N[t] = np.stack([.17+q[:, 0]*.15, .845+q[:, 1]*.15], 1); z = 3   # boca por dentro
        elif b[0] < .2: z = -1   # cuenca detrás del ojo: no se ve
        else: q = (u-a)/(b-a); N[t] = np.stack([.33+q[:, 0]*.40, .845+(1-q[:, 1])*.15], 1); z = 1
        for f in F: (fuera if z < 0 else zona.setdefault(z, [])).append(f)
    return N, zona
NU, ZONA = reparte_uv()
GRU = {}; [GRU.setdefault(g, []).append(f) for g, f in mh.BF]
OJO, OU, OF = (lambda q: q)(mh.prenda(mh.BV, 'eyes/low-poly')); OF = [[(a, b) for a, b in f] for f in OF]
def monta():
    """Junta cara, boca, cuello, ojos y dientes en una sola lista de vértices partidos por las costuras. Origen de cada uno: vértice de la base u ojo."""
    vid, src, uv, zona, T = {}, [], [], [], []
    def v(tipo, i, u, z):
        k = (tipo, i, round(float(u[0]), 5), round(float(u[1]), 5))
        if k not in vid: vid[k] = len(src); src.append((tipo, i)); uv.append(u); zona.append(z)
        return vid[k]
    def cara(q): [T.append((q[0], q[a], q[a+1])) for a in range(1, len(q)-1)]
    for z, F in ZONA.items(): [cara([v(0, a, NU[t], z) for a, t in f]) for f in F]
    for f in OF: cara([v(1, a, (.002+np.clip((OU[t][0]-(.7075 if OU[t][0]+OU[t][1] > 1 else .290))/.58+.5, 0, 1)*.146, .848+np.clip(.5-(OU[t][1]-(.705 if OU[t][0]+OU[t][1] > 1 else .290))/.58, 0, 1)*.146), 4) for a, t in f])   # los dos ojos comparten dibujo
    for g in ('helper-upper-teeth', 'helper-lower-teeth'):   # dos arcos: el ángulo da la columna y la altura la fila
        I = sorted({a for f in GRU[g] for a, _ in f}); q = mh.BV[I]; ar = dict(zip(I, np.arctan2(q[:, 0], q[:, 2]-.75))); lo, hi = q[:, 1].min(), q[:, 1].max(); b = .5 if g[7] == 'l' else 0
        for f in GRU[g]: cara([v(0, a, (.755+(ar[a]/2.6+.5)*.24, .848+(b+(1-(mh.BV[a, 1]-lo)/(hi-lo))*.48)*.146), 5) for a, _ in f])
    return src, np.array(uv), np.array(zona), np.array(T)
SRC, UV, ZN, TRI = monta(); TS = np.array([s[0] for s in SRC]); IS = np.array([s[1] for s in SRC]); NV = len(SRC)
def toma(V, O): r = np.empty((NV, 3)); r[TS == 0] = V[IS[TS == 0]]; r[TS == 1] = O[IS[TS == 1]]; return r
REF = toma(mh.BV, OJO)   # sitio de cada vértice en la base: sirve de mapa común para pintar
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
_, IGUAL = np.unique(np.round(REF, 4), axis=0, return_inverse=True); IGUAL = IGUAL.ravel()
def media(n): I = sorted({a for f in GRU[n] for a, _ in f}); return I
ANC = media('joint-mouth'); DIE = media('helper-upper-teeth')+media('helper-lower-teeth')
def al_juego(V, W): a = V[ANC].mean(0); return (W-a)*E+np.array([0, .133, .004])   # x a la izquierda, y arriba, z al frente; origen en la articulación de la cabeza
CAN = {s: mh.forma(C, s, .2, .6, .45) for s in ('male', 'female')}; CRA = al_juego(CAN['male'], CAN['male'])
def en_base(q): return ss(7.62, 8.0, q[:, 1]+.42*np.clip(1.0-q[:, 2], 0, 1.2))*ss(6.75, 7.1, q[:, 1])*(1-ss(.72, .80, np.abs(q[:, 0]))*ss(-.1, .15, q[:, 2])*ss(7.75, 7.5, q[:, 1]))   # cráneo: igual en todos, para que sirva el mismo casco y el mismo pelo
def persona(k):
    """Malla de una persona en metros, con cráneo y arranque del cuello comunes."""
    g = GENTE[k]; V = mh.forma(g['raza'], g['sexo'], g['edad'], g['m'], g['w'], g['mods']); O = mh.prenda(V, 'eyes/low-poly')[0]; J = al_juego(V, V); JO = al_juego(V, O); J[DIE] = J[DIE]*[.86, 1, 1]-[0, 0, .004]
    w = (en_base(mh.BV)*(.35 if g['clase'] == 'zb' else 1))[:, None]; J = J*(1-w)+CRA*w; w = ss(6.35, 5.9, y0)[:, None]; J = J*(1-w)+al_juego(CAN[g['sexo']], CAN[g['sexo']])*w; d = J[:, [0, 2]]+[0, .014]; r = np.hypot(*d.T); li = .056+.9*np.clip(J[:, 1]-.012, 0, 1); k_ = np.where(J[:, 1] < .06, np.minimum(1, li/np.maximum(r, 1e-6)), 1); J[:, [0, 2]] = d*k_[:, None]-[0, .014]; return J, JO   # el cuello acaba en un cilindro que cabe en cualquier ropa

# ---------- lámina ----------
def rasteriza(uv, T, n):
    """Triángulo y pesos de cada punto de la lámina, con el borde extendido."""
    id_ = np.full((n, n), -1, np.int32); ba = np.zeros((n, n, 3), np.float32); X = uv*n-.5
    for i, t in enumerate(T):
        a, b, c = X[t]; x0_, y0_ = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1_, y1_ = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-9: continue
        yy, xx = np.mgrid[max(0, y0_):min(n-1, y1_)+1, max(0, x0_):min(n-1, x1_)+1]; w1 = ((xx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(yy-a[1]))/d; w2 = ((b[0]-a[0])*(yy-a[1])-(xx-a[0])*(b[1]-a[1]))/d; m = (w1 >= -.02) & (w2 >= -.02) & (w1+w2 <= 1.02); id_[yy[m], xx[m]] = i; ba[yy[m], xx[m]] = np.stack([1-w1-w2, w1, w2], -1)[m]
    I = nd.distance_transform_edt(id_ < 0, return_distances=False, return_indices=True); return id_[I[0], I[1]], ba[I[0], I[1]], id_ >= 0
_cache = {}
def lamina():
    if 'L' not in _cache:
        ID, BA, DE = rasteriza(UV, TRI, LADO); _cache['L'] = (ID, BA, DE); T = TRI[ID]; me = lambda A: (A[T]*BA[..., None]).sum(2); _cache['Q'] = me(REF); _cache['Z'] = ZN[T[..., 0]]
        ou = np.zeros((NV, 2)); [ou.__setitem__(i, mh.BU[t]) for i, t in UO.items()]; _cache['U'] = me(ou)
    return _cache
UO = {}; _v = {(s[0], s[1], round(float(u[0]), 5), round(float(u[1]), 5)): i for i, (s, u) in enumerate(zip(SRC, UV))}
for F in ZONA.values():
    for f in F:
        for a, t in f: UO[_v[(0, a, round(float(NU[t][0]), 5), round(float(NU[t][1]), 5))]] = t
def muestra(im, u, v): h, w = im.shape[:2]; c = [np.clip(v*h-.5, 0, h-1), np.clip(u*w-.5, 0, w-1)]; return np.stack([nd.map_coordinates(im[..., k], c, order=1) for k in range(im.shape[2])], -1)
RN = np.random.default_rng(5).random((48, 48, 48)).astype(np.float32)
def n3(q, f, s=0): c = [(q[..., k]*f+s*(3.7+k*1.9)) % 48 for k in range(3)]; return nd.map_coordinates(RN, c, order=1, mode='grid-wrap')
def fbm(q, f, s=0, o=4): return sum(n3(q, f*2**i, s+i*7)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def cresta(q, f, s): return np.minimum(np.abs(fbm(q, f, s, 3)-.5), np.abs(fbm(q, f*1.7, s+3, 3)-.5)*1.3)
def arbol(P, T): return BVHTree.FromPolygons([tuple(p) for p in P], [tuple(int(a) for a in t) for t in T], all_triangles=True)
def fan(F): return [(f[0][0], f[a][0], f[a+1][0]) for f in F for a in range(1, len(f)-1)], [(f[0][1], f[a][1], f[a+1][1]) for f in F for a in range(1, len(f)-1)]
def normales(P, T, ig=None):
    n = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]); N = np.zeros((len(P) if ig is None else ig.max()+1, 3)); g = T if ig is None else ig[T]; [np.add.at(N, g[:, k], n) for k in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True)+1e-12; return N if ig is None else N[ig]
def calca(prenda, tex, M, aire=.12):
    """Pasa a la lámina el dibujo de una prenda pegada a la piel (cejas) o su sombra (pelo): rayo desde fuera hacia cada punto."""
    L = lamina(); P_, U_, F_ = mh.prenda(mh.BV, prenda); t, tu = fan(F_); B = arbol(P_, t); im = tex; out = np.zeros((LADO, LADO, 4), np.float32); N = normales(REF, TRI, IGUAL); ID, BA, DE = L['L']; Q = L['Q']; Nq = (N[TRI[ID]]*BA[..., None]).sum(2)
    for y, x in zip(*np.where(M & DE)):
        n = Vector(Nq[y, x]); h = B.ray_cast(Vector(Q[y, x])+n*aire, -n, aire*1.6)
        if h[0] is None: continue
        a, b, c = [Vector(P_[i]) for i in t[h[2]]]; ab, ac, ap = b-a, c-a, h[0]-a; d00, d01, d11, d20, d21 = ab.dot(ab), ab.dot(ac), ac.dot(ac), ap.dot(ab), ap.dot(ac); d = d00*d11-d01*d01 or 1e-9; w1 = (d11*d20-d01*d21)/d; w2 = (d00*d21-d01*d20)/d; u = U_[tu[h[2]][0]]*(1-w1-w2)+U_[tu[h[2]][1]]*w1+U_[tu[h[2]][2]]*w2; H, W = im.shape[:2]; out[y, x] = im[int(np.clip((1-u[1])*H, 0, H-1)), int(np.clip(u[0]*W, 0, W-1))]
    return out
def lum(c): return (c*np.array([.3, .59, .11])).sum(-1, keepdims=True)
PELO = {None: (.10, .075, .055), 'canas': (.52, .50, .47)}
ZPELO = {'e0': (.17, .08, .055), 'h0': (.20, .13, .08), 'h9': (.16, .10, .06), 'h1': (.09, .065, .05), 'm0': (.26, .15, .08), 'm3': (.30, .22, .14), 'y0': (.17, .12, .08), 'y3': (.26, .21, .15), 'z0': (.12, .09, .065)}
def color_pelo(k): a = np.array(ZPELO.get(k, PELO[None])); c = GENTE[k]['canas']; return a*(1-c)+np.array(PELO['canas'])*c
def dientes():
    """Dibujo de los dientes sobre los dos arcos."""
    n = LADO; o = np.zeros((n, n, 4), np.float32); P_, U_, F_ = mh.prenda(mh.BV, 'teeth/teeth_shape02'); t, tu = fan(F_); B = arbol(P_, t); im = mh.imagen('teeth/teeth_shape02/*.png') if __import__('glob').glob(mh.K+'teeth/teeth_shape02/*.png') else mh.imagen('teeth/teeth_base/*.png')
    for g, b in (('helper-upper-teeth', 0), ('helper-lower-teeth', .5)):
        q = mh.BV[media(g)]; lo, hi = q[:, 1].min(), q[:, 1].max()
        for y in range(int(.846*n), min(n, int(.996*n))):
            f = ((y+.5)/n-.848)/.146
            if not b-.01 <= f < b+.49: continue
            h = hi-(f-b)/.48*(hi-lo)
            for x in range(int(.755*n), int(.996*n)):
                a = (((x+.5)/n-.755)/.24-.5)*2.6; d = Vector((math.sin(a), 0, math.cos(a))); r = B.ray_cast(Vector((0, h, .75))+d*1.4, -d, 1.4)
                if r[0] is None: o[y, x] = (.10, .02, .02, 1); continue
                A, Bb, Cc = [Vector(P_[i]) for i in t[r[2]]]; ab, ac, ap = Bb-A, Cc-A, r[0]-A; d00, d01, d11, d20, d21 = ab.dot(ab), ab.dot(ac), ac.dot(ac), ap.dot(ab), ap.dot(ac); dd = d00*d11-d01*d01 or 1e-9; w1 = (d11*d20-d01*d21)/dd; w2 = (d00*d21-d01*d20)/dd; u = U_[tu[r[2]][0]]*(1-w1-w2)+U_[tu[r[2]][1]]*w1+U_[tu[r[2]][2]]*w2; c = im[int(np.clip((1-u[1])*im.shape[0], 0, im.shape[0]-1)), int(np.clip(u[0]*im.shape[1], 0, im.shape[1]-1))]; k = .45+.55*ss(.95, 1.45, np.array(r[0].z)); o[y, x] = (*(c[:3]*k), 1)
    return o

# ---------- pieles ----------
mez = lambda a, b, k: a*(1-k)+np.asarray(b)*k
def heridas(k):
    """Sitios de carne abierta de cada infectado: (x, y, z, radio) en la base, elegidos con su semilla."""
    z = GENTE[k]['z']; r = np.random.default_rng(100+z['s']); S_ = [(.50, 6.85, 1.02, .20), (.52, 7.05, 1.05, .15), (.30, 7.85, 1.25, .22), (.62, 7.55, .72, .20), (.33, 6.50, 1.12, .17), (.18, 7.08, 1.52, .10), (.45, 6.35, .60, .2), (.25, 8.2, .85, .24)]; o = []
    for i in r.permutation(len(S_))[:1+round(3*z['carne'])]: x, y, zz, a = S_[i]; o.append((x*r.choice([-1, 1]), y+r.uniform(-.05, .05), zz, a*r.uniform(.75, 1.25)))
    return o
def campo_h(Q, H, s):
    """Cercanía a la herida más próxima, con el borde roto por ruido: 1 dentro, 0 fuera."""
    d = np.full(Q.shape[:-1], 9.); ru = fbm(Q, 5., s, 3)-.5
    for x, y, z, a in H: d = np.minimum(d, np.sqrt((Q[..., 0]-x)**2+((Q[..., 1]-y)*.8)**2+((Q[..., 2]-z)*.6)**2)/a+ru*1.5)
    return d
def oclusion(P_, N):
    """Sombra de contacto por vértice: cuencas, nariz, orejas, labios y papada."""
    B = arbol(P_, TRI); r = np.random.default_rng(1); D = r.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); o = np.zeros(NV)
    for i in range(NV):
        n = Vector(N[i]); p = Vector(P_[i])+n*.0012; c = t = 0
        for d in D: d = Vector(d); k = d.dot(n); d = d if k > 0 else -d; k = abs(k); t += k; h = B.ray_cast(p, d, .06); c += k*(1-h[3]/.06) if h[0] is not None else 0
        o[i] = 1-c/t
    s = np.zeros(IGUAL.max()+1); m = np.zeros_like(s); np.add.at(s, IGUAL, o); np.add.at(m, IGUAL, 1); return np.clip(np.nan_to_num((s/m)[IGUAL], nan=1.), 0, 1)
def piel(k, P_):
    g = GENTE[k]; L = lamina(); Q, Z, U, (ID, BA, DE) = L['Q'], L['Z'], L['U'], L['L']; x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; f = g['z']; s = SEM(k); T = TRI[ID]
    N = normales(P_, TRI, IGUAL); ao = (oclusion(P_, N)[T]*BA).sum(2)[..., None]; im = mh.imagen(f"skins/{g['piel']}/*.png", 'RGB'); c = muestra(im, U[..., 0], 1-U[..., 1]); boca = Z == 3; ojo = Z == 4; die = Z == 5; pie = Z < 2
    lx = np.abs(x); pl = color_pelo(k); labio = np.exp(-(((x/.27)**2+((y-6.725)/.075)**2))*1.1)*ss(1.1, 1.3, z)*pie
    # color de la piel: el de la foto, llevado al tono de cada cual; rojeces en nariz, mejillas y orejas; suciedad de campaña
    t = np.array(g['tono'] if np.ndim(g['tono']) else (g['tono'],)*3); c = c*t; l = lum(c); c = mez(c, l*np.array([1.12, .97, .86]), .30); ro = np.exp(-((lx-.42)**2/.03+(y-7.0)**2/.05))*.5+np.exp(-(x**2/.02+(y-6.98)**2/.02))*ss(1.4, 1.6, z)*.5+ss(.72, .8, lx)*.4; c = c*mez(np.ones(3), np.array([1.07, .90, .87]), (ro*pie)[..., None]*.8)
    if not f:
        c *= (.93+.14*fbm(Q, 9, s, 3))[..., None]
        bz = ss(1.38, 1.05, (y-6.62)/.42+np.clip(.95-z, -.4, 1)*-.10+ss(.25, .62, lx)*-.12)*ss(6.18, 6.42, y)*ss(.25, .55, z)*(1-np.clip(labio*2.2, 0, 1))*(1-ss(.50, .68, lx)*ss(6.95, 7.2, y)*.0)
        if g['barba'] and g['sexo'] == 'male': bi = np.exp(-(((lx-.10)/.16)**2+((y-6.87)/.055)**2))*ss(1.2, 1.4, z); b = np.clip(bz*ss(.07, -.07, y-6.80-.20*ss(.85, .35, z)+.05*ss(.9, 1.1, z)*(lx > .3))+bi, 0, 1)*pie; h = ss(.40, .72, n3(Q, 105, s)*.5+n3(Q, 170, s+2)*.5); c = mez(c, pl*.9, (b*g['barba']*(.40+.34*h))[..., None])
    if g['sexo'] == F_ and not f: c = mez(c, c*np.array([1.0, .72, .70]), (np.clip(labio*1.1, 0, .6)*ss(1.42, 1.9, c[..., 0]/(c[..., 1]+.02)))[..., None])
    ce = calca('eyebrows/eyebrow'+g['ceja'], mh.imagen(f"eyebrows/eyebrow{g['ceja']}/*.png"), pie & (y > 7.33) & (y < 7.75) & (z > 1.0) & (lx < .62)); c = mez(c, pl*.8, np.clip(ce[..., 3:]*(1.15 if not f else .55), 0, 1)*.9)
    if g['pelo']: c = mez(c, pl*.55, (raiz(g['pelo'])*pie)[..., None]*.92)
    # borde de los párpados oscuro (pestañas) y agujeros de la nariz
    dp = np.min([np.sqrt(((lx-.305)/.158)**2+((y-7.285)/.072)**2)], 0); par = np.exp(-((dp-1.0)/.20)**2)*ss(1.05, 1.2, z)*pie; c *= 1-par[..., None]*(.55 if g['sexo'] == F_ and not f else .38)
    if f:
        l = lum(c); r1, r2, r3 = fbm(Q, 2.2, s), fbm(Q, 6., s+5), fbm(Q, 21., s+9); to = np.array(f.get('tono', (1, 1, .84))); osc = l[pie].mean() < .3   # la piel oscura se vuelve cenicienta
        c = mez(c, (l*.62+(.27 if osc else .17))*np.array([.93, .92, .82])*to*(.92 if osc else 1), .82); c = mez(c, c*np.array([.66, .60, .74]), (ss(.50, .72, r1)*.75*pie)[..., None]); c = mez(c, c*np.array([1.04, .98, .72]), (ss(.55, .75, r2)*.5)[..., None]); c *= (.72+.55*r3)[..., None]
        v = nd.gaussian_filter(ss(.030, .0, cresta(Q, 2.3, s+2))*ss(.42, .66, fbm(Q, 1.6, s+8, 2)), 1.6); c = c*mez(np.ones(3), np.array([.52, .60, .66]), np.clip(v*.62*pie, 0, 1)[..., None])
        cu = np.exp(-(((lx-.31)/.24)**2+((y-7.27)/.17)**2))*ss(.95, 1.15, z); c = c*mez(np.ones(3), np.array([.34, .22, .23]), (cu*.88*pie)[..., None]); c = c*mez(np.ones(3), np.array([.42, .24, .22]), np.clip(labio*1.2, 0, .85)[..., None])
        # carne abierta: borde amoratado, grasa clara, músculo con vetas y fondo casi negro
        H = heridas(k); d = campo_h(Q, H, s)[..., None]; fi = n3(Q*np.array([1.6, .22, 1.6]), 26, s+4)[..., None]; c = mez(c, c*np.array([.55, .34, .36]), ss(1.75, 1.05, d)*.85*pie[..., None]); c = mez(c, np.array([.38, .24, .15])*(.6+.6*r3[..., None]), ss(1.10, .98, d)*pie[..., None]*.75); mu = np.array([.27, .050, .038])*(.35+1.1*fi)*(.5+.9*r3[..., None]); c = mez(c, mu, ss(.98, .86, d)*pie[..., None]); c = mez(c, np.array([.05, .012, .010]), ss(.62, .12, d)*pie[..., None]*.8)
        # sangre: boca y barbilla empapadas, regueros que bajan por el cuello
        re = ss(.50, .70, n3(Q*np.array([1., .10, 1.]), 19, s)*.65+n3(Q*np.array([1., .25, 1.]), 41, s+3)*.35); b = np.exp(-((x/(.24+.20*np.clip(6.75-y, 0, 1)))**2))*ss(6.98, 6.78, y+.10*(r2-.5))*ss(.7, 1.05, z+.5*np.clip(6.5-y, 0, .6)); b = np.clip(b*(.55+.9*re)*ss(5.7, 6.5, y+re*.7)+ss(.62, .80, r1*.55+re*.45)*.5*ss(6.3, 7.2, y), 0, 1)*f['boca']; sg = np.array([.20, .022, .014])*(.55+.9*r3[..., None]); c = mez(c, sg, (np.clip(b*1.15, 0, .94)*pie)[..., None])
    c = np.where(boca[..., None], np.array([.30, .085, .075])*(.55 if f else .8)*(.6+.8*fbm(Q, 8, s, 2)[..., None]), c); c = c*mez(1, ao**1.35, .72 if not f else .85)
    # ojos: iris de la foto con blanco apagado; en el infectado, velo lechoso y venas
    V_, X_ = np.mgrid[0:LADO, 0:LADO]; eu = np.clip(((X_+.5)/LADO-.002)/.146, 0, 1); ev = np.clip(((V_+.5)/LADO-.848)/.146, 0, 1); e = muestra(mh.imagen(f"eyes/materials/{g['ojos']}_eye.png", 'RGB'), .290+(eu-.5)*.58, .710+(ev-.5)*.58); rr = np.hypot(eu-CO[0], ev-CO[1])/CO[2]
    if f: a = np.arctan2(ev-CO[1], eu-CO[0]); ve = ss(.03, .0, np.abs(np.sin(a*5+3*n3(np.stack([eu*8, ev*8, eu*0], -1), 3, s))*.25*rr-.02))*ss(1.0, 1.8, rr); e = mez(np.array([.66, .60, .46])*(1-.35*ss(1.5, 3.2, rr)[..., None]), np.array([.55, .60, .60]), ss(1.10, .92, rr)[..., None]*.85); e = mez(e, np.array([.10, .10, .09]), ss(.40, .26, rr)[..., None]*.8); e = mez(e, np.array([.20, .16, .10]), (np.exp(-((rr-1.02)/.10)**2)*.6)[..., None]); e = mez(e, np.array([.45, .06, .04]), (ve*.8)[..., None])
    else: e = mez(e*.80, lum(e)*np.array([.80, .75, .70]), ss(1.0, 1.25, rr)[..., None]*.8); e = mez(e, lum(e)*np.array([1.06, 1., .92]), .35)
    c = np.where((ojo | ((X_ < .155*LADO) & (V_ > .842*LADO)))[..., None], e, c); d = _cache.setdefault('D', dientes()); dd = d[..., :3]*(np.array([.86, .78, .62]) if not f else np.array([.70, .56, .34])*(.45+.9*fbm(np.stack([X_/LADO, V_/LADO, X_*0.], -1)*9, 9, s, 2)[..., None]))
    if f: dd = mez(dd, np.array([.22, .03, .02]), ss(.5, .68, fbm(np.stack([X_/LADO, V_/LADO, X_*0.], -1), 60, s, 2))[..., None]*.8)
    c = np.where((die | ((X_ > .745*LADO) & (V_ > .842*LADO)))[..., None], dd, c); return np.clip(c, 0, 1)
CO = (.5, .5, .198)
def raiz(p):
    """Cuero cabelludo que queda debajo del pelo, para que entre los mechones no asome la piel."""
    if 'r'+p not in _cache:
        L = lamina(); Q = L['Q']; t = mh.imagen(f'hair/{p}/*diffuse.png'); t[..., :3] = 1; m = calca('hair/'+p, t, (L['Z'] == 0) & (Q[..., 1] > 6.7), .55); li = 7.0+.93*ss(.55, 1.15, Q[..., 2]); _cache['r'+p] = np.clip(nd.gaussian_filter(m[..., 3]*(Q[..., 1] > li), 4)*1.2-.10, 0, 1); r = _cache['r'+p]; _cache['r'+p] = np.clip(r+(n3(Q*np.array([1, .35, 1]), 34, 9)-.5)*7*r*(1-r), 0, 1)   # nacimiento irregular, no un corte limpio
    return _cache['r'+p]
def deforma_z(k, P_):
    """Hunde la carne en las heridas y desgasta la cara del infectado."""
    f = GENTE[k]['z']; s = SEM(k); N = normales(P_, TRI, IGUAL); d = campo_h(REF, heridas(k), s); m = (ZN < 2); q = P_-N*((ss(1.0, .55, d)*.0050-np.exp(-((d-1.15)/.14)**2)*.0012+(fbm(REF, 4., s, 3)-.5)*.004*ss(6.2, 6.6, REF[:, 1]))*m)[:, None]
    if f.get('bulto'): q += N*((np.clip(fbm(REF, 2.6, 4, 2)-.52, 0, 1)*.09)*m*ss(1.6, 1.0, np.abs(REF[:, 1]-7.2)*1.4+ss(1.3, 1.5, REF[:, 2])*.7))[:, None]
    a = np.zeros((IGUAL.max()+1, 3)); n = np.zeros(len(a)); np.add.at(a, IGUAL, q); np.add.at(n, IGUAL, 1); return (a/n[:, None])[IGUAL]
def borde():
    """Vértices del borde abierto del cuello."""
    c = {}; [c.__setitem__(e, c.get(e, 0)+1) for t in IGUAL[TRI[ZN[TRI[:, 0]] < 2]].tolist() for e in (tuple(sorted((t[a], t[a-1]))) for a in range(3))]; u = {v for e, n in c.items() if n == 1 for v in e}; return np.array([i for i in range(NV) if IGUAL[i] in u and ZN[i] < 2 and REF[i, 1] < 6.4])
BORDE = borde()
def cabeza(k):
    J, O = persona(k); q = toma(J, O); q = deforma_z(k, q) if GENTE[k]['z'] else q
    b = (q[:, 1] < -.012) & (ZN < 2); d = q[:, [0, 2]]+[0, .014]; r = np.hypot(*d.T); tope = np.interp(q[:, 1], [-.062, -.012], [.036, .066]); f = np.where(b, np.minimum(1, tope/np.maximum(r, 1e-6)), 1)[:, None]; q[:, [0, 2]] = d*f-[0, .014]   # el cuello se afina hacia abajo para meterse en el del cuerpo
    d = q[BORDE][:, [0, 2]]+[0, .014]; d *= np.minimum(1, .034/np.hypot(*d.T))[:, None]; q[BORDE] = np.c_[d[:, 0], np.full(len(d), -.062), d[:, 1]-.014]; return q   # el borde se hunde en la ropa, recto y sin picos

# ---------- vista previa ----------
def mira(sal, ks, giro=.45, W=300, muestras=20):
    sys.path.insert(0, os.environ.get('MIRA', '')); import look; from math import ceil; n = min(6, len(ks)); fil = ceil(len(ks)/n); s = look.escena(W*n, int(W*1.15)*fil, muestras)
    for i, k in enumerate(ks):
        q = cabeza(k); c = piel(k, q); im = bpy.data.images.new(k, LADO, LADO); im.pixels.foreach_set(np.dstack([c[::-1], np.ones((LADO, LADO))]).astype(np.float32).ravel()); im.update(); dx = (i % n-(n-1)/2)*.30; a = giro*(1 if i % 2 else -1); R_ = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); q = q@R_.T+[dx, -(i//n)*.345, 0]; F = [[(v, v) for v in t] for t in TRI]; look.malla(k, q, np.c_[UV[:, 0], 1-UV[:, 1]], F, look.tex(im, rug=.5))
        p = GENTE[k]['pelo']
        if p: V = mh.forma(C, 'male', .2, .6, .45); P2, U2, F2 = mh.prenda(V, 'hair/'+p); look.malla('p', al_juego(V, P2)@R_.T+[dx, -(i//n)*.345, 0], U2, F2, look.tex(__import__('glob').glob(mh.K+f'hair/{p}/*diffuse.png')[0], True, .7))
    look.camara(s, 0, 0, .13-(fil-1)*.345/2, .30*n if n >= fil*1.15 else .30*n, 0, 8); s.camera.data.sensor_fit = 'HORIZONTAL'; look.saca(s, sal)

# ---------- salida ----------
H_ = ['h0', 'h1', 'h2', 'h4', 'h3', 'h9', 'h8', 'h5', 'h7', 'h6']; rota = lambda i: H_[i:]+H_[:i]
TIPOS = {**{'s_'+t: rota(i) for i, t in enumerate(('rifle', 'mg', 'sniper', 'flame', 'medic', 'gren', 'at', 'op', 'sap'))}, **{'b_'+t: rota(i) for i, t in zip((5, 3, 8, 4, 1), ('gun', 'rpg', 'mg', 'snip', 'sap'))},
    'c_miner': ['h1', 'h5', 'h7', 'h8'], 'c_sci': ['m0', 'm2', 'm3', 'm1'], 'c_civ': ['h5', 'h8', 'h6', 'h2', 'h4'], 'c_civ2': ['m4', 'm3', 'm1', 'm2'], **{'v_'+t: ['h0', 'h8', 'h2', 'h3', 'h9'] for t in ('mano', 'palo', 'pist', 'fusil')}, **{'w_'+t: ['m0', 'm4', 'm1', 'm2'] for t in ('mano', 'palo', 'pist', 'fusil')},
    'z_man': ['z0', 'z1', 'z2', 'z3', 'z4'], 'z_woman': ['y0', 'y1', 'y2', 'y3'], 'z_runner': ['r0', 'r1'], 'z_bloat': ['g0'], 'z_scream': ['e0']}
SIN_PELO = {'s', 'c_miner', 'v_mano', 'v_palo', 'v_pist', 'v_fusil', 'b_mg', 'b_snip'}   # llevan casco, gorro o capucha
PELOS = sorted({g['pelo'] for g in GENTE.values() if g['pelo']}); SAL = RAIZ+'/assets/caras/'
def huesos():
    """Peso de la mandíbula y del pecho en cada vértice; el resto, la cabeza."""
    j = np.where(TS == 0, mh.pesos()[0][IS], 0); y = CANR[:, 1]; p = np.where(j > .02, 0, ss(.085, -.045, y)); p[BORDE] = .9; return np.clip(j, 0, 1), p
CANR = toma(CRA, al_juego(CAN['male'], mh.prenda(CAN['male'], 'eyes/low-poly')[0])); CANR_ = CANR
def tono(k):
    """Color medio de la piel de la cara (sRGB): con él se tiñen manos y brazos."""
    a = np.asarray(Image.open(SAL+k+'.webp').convert('RGB')).astype(float)/255; n = len(a); Q = lamina()['Q']; m = (lamina()['Z'] == 0) & (np.abs(Q[..., 0]) < .62) & (Q[..., 1] > 6.45) & (Q[..., 1] < 8.0) & (Q[..., 2] > .8); p = a[m]; p = p if GENTE[k]['z'] is None else p[(p[:, 0] < p[:, 1]*1.6) & (p.sum(1) > np.percentile(p.sum(1), 40))]; return np.median(p, 0)   # sin contar sangre, ojeras ni pelo
def pelo(p):
    V = CAN['male']; P_, U_, F_ = mh.prenda(V, 'hair/'+p); t, tu = fan(F_); ids, o, uv, T = {}, [], [], []
    for a, b in zip(t, tu):
        for v, u in zip(a, b):
            if (v, u) not in ids: ids[v, u] = len(o); o.append(P_[v]); uv.append(U_[u])
        T.append([ids[v, u] for v, u in zip(a, b)])
    q = al_juego(V, np.array(o)); uv = np.array(uv); _, ig = np.unique(np.round(q, 5), axis=0, return_inverse=True); n = normales(q, np.array(T), ig.ravel()); d = q-[0, .17, -.005]; d /= np.linalg.norm(d, axis=1, keepdims=True); n = n*.45+d*.75; n /= np.linalg.norm(n, axis=1, keepdims=True); return q, np.c_[uv[:, 0], 1-uv[:, 1]], np.array(T), n
def tex_pelo(p, n=512):
    """Mechones en gris claro (el color lo pone cada persona) con su transparencia."""
    a = mh.imagen(f'hair/{p}/*diffuse.png'); l = lum(a[..., :3])[..., 0]; w = a[..., 3] > .5; l = l/np.percentile(l[w], 60)*.55; l = np.where(w, l, .5); I = nd.distance_transform_edt(~w, return_distances=False, return_indices=True); l = np.clip(l[I[0], I[1]], 0, 1); return Image.merge('LA', [Image.fromarray((x*255).astype('u1')) for x in (l, np.clip(a[..., 3], 0, 1))]).resize((n, n), Image.LANCZOS).convert('RGBA')
def escribe_malla():
    J, B = [], b''; q16 = lambda a: np.clip(np.round(a*1e5), -32768, 32767).astype('<i2').tobytes(); V0 = mh.forma(C, 'male', .2, .6, .45); O0 = mh.prenda(V0, 'eyes/low-poly')[0]
    def gesto(d): V = V0.copy(); [np.add.at(V, mh.objetivo('expression/units/caucasian/'+n)[0], mh.objetivo('expression/units/caucasian/'+n)[1]*k) for n, k in d.items()]; return toma(V-V0, O0*0)*E
    G = [gesto({'eye-left-closure': 1, 'eye-right-closure': 1}), gesto({'mouth-open': .35, 'mouth-part-later': .3})]; j, p = huesos(); u16 = lambda a: np.clip(np.round(a*65535), 0, 65535).astype('<u2').tobytes()
    B += u16(UV)+TRI.astype('<u2').tobytes()+IGUAL.astype('<u2').tobytes()+np.round(j*255).astype('u1').tobytes()+np.round(p*255).astype('u1').tobytes()+ZN.astype('u1').tobytes(); B += b'\0'*(len(B) % 2)
    for k in NOM: B += q16(cabeza(k)); print('[cara]', k, flush=True)
    for g in G: B += q16(g)
    for h in PELOS: q, uv, T, n = pelo(h); J.append(dict(n=h, v=len(q), t=len(T))); B += q16(q)+u16(np.mod(uv, 1.00001))+np.round(n*127).astype('i1').tobytes(); B += b'\0'*(len(B) % 2); B += T.astype('<u2').tobytes()
    cab = json.dumps(dict(v=1, nv=NV, nt=len(TRI), gente=[dict(n=k, p=PELOS.index(GENTE[k]['pelo']) if GENTE[k]['pelo'] else -1, tinte=[round(float(x), 3) for x in color_pelo(k)], tono=[round(float(x), 3) for x in tono(k)], z=int(bool(GENTE[k]['z']))) for k in NOM], tipos={t: [NOM.index(k) for k in g] for t, g in TIPOS.items()}, sinpelo=[t for t in TIPOS if t in SIN_PELO or t[0] in SIN_PELO], pelo=J), separators=(',', ':')).encode(); cab += b' '*((4-(len(cab)+4) % 4) % 4)
    open(RAIZ+'/assets/caras.bin', 'wb').write(len(cab).to_bytes(4, 'little')+cab+B); print('[caras] malla', len(B)//1024, 'KB', NV, 'vértices', len(TRI), 'triángulos')
def escribe_pieles(ks):
    os.makedirs(SAL, exist_ok=True)
    for k in ks: Image.fromarray((piel(k, cabeza(k))*255+.5).astype('u1')).save(SAL+k+'.webp', quality=84, method=6); print('[piel]', k, flush=True)

# ---------- cabeza sencilla para la malla del cuerpo ----------
def _tris(o):
    """Triángulos que quedan tras los modificadores puestos hasta ahora."""
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); return len(e.loop_triangles)
def baja(k, n=330, con_pelo=True, tapa=None):
    """Cabeza de pocos triángulos con el color pintado en los vértices: (vértices, normales, triángulos, color, mandíbula, pecho, código) con y arriba y z al frente. `tapa(p)` dice qué puntos no se ven bajo el casco."""
    q = cabeza(k); j, p = huesos(); tex = np.asarray(Image.open(SAL+k+'.webp').convert('RGB').filter(ImageFilter.GaussianBlur(2.2))).astype(float)/255; f = GENTE[k]['z']; n1 = IGUAL.max()+1; R0 = np.zeros((n1, 3)); R0[IGUAL] = q; m = np.isin(ZN[TRI[:, 0]], (0, 1)); T = IGUAL[TRI[m]]
    if tapa is not None: T = T[~tapa(R0)[T].all(1)]
    us = np.unique(T); nu = -np.ones(n1, int); nu[us] = np.arange(len(us)); me = bpy.data.meshes.new('c'); me.from_pydata([tuple(v) for v in R0[us]], [], [tuple(int(x) for x in t) for t in nu[T]]); o = bpy.data.objects.new('c', me); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n*2/len(T)); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); V = np.array([v.co[:] for v in e.vertices]); F = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o)
    Tm = TRI[m]; Bv = arbol(q, Tm); Cc, W1, W2 = [], [], []; N = normales(V, F)
    for v in V:
        h = Bv.find_nearest(Vector(v)); t = Tm[h[2]]; a, b_, c_ = q[t]; r = np.array(h[0]); M = np.linalg.lstsq(np.stack([a, b_, c_], 1), r, rcond=None)[0]; M = np.clip(M, 0, 1); M /= M.sum(); uv = M@UV[t]; Cc.append(tex[int(np.clip(uv[1]*LADO, 0, LADO-1)), int(np.clip(uv[0]*LADO, 0, LADO-1))]); W1.append(M@j[t]); W2.append(M@p[t])
    PV, PN, PF, PC, PJ, PP, PK = [V], [N], [F], [np.array(Cc)], [np.array(W1)], [np.array(W2)], [np.full(len(V), .15)]; tot = len(V)
    def anade(v, nn, t, c, jj=0., cod=.15): nonlocal tot; PV.append(v); PN.append(nn); PF.append(np.asarray(t)+tot); PC.append(c); PJ.append(np.full(len(v), jj)); PP.append(np.zeros(len(v))); PK.append(np.full(len(v), cod)); tot += len(v)
    iris = np.array([.42, .44, .42]) if f else np.array([.10, .065, .045]); bl = np.array([.62, .55, .42]) if f else np.array([.62, .58, .54]); ob = q[ZN == 4]
    for s in (-1, 1):   # ojos: pupila, iris y blanco en tres anillos
        w_ = ob[np.sign(ob[:, 0]) == s]; ce = (w_.min(0)+w_.max(0))/2; r = (w_[:, 1].max()-w_[:, 1].min())/2*1.0; ce[2] = w_[:, 2].max()-r; A = [(0, 0)]+[(a, i) for a in (.42, .56, 1.15) for i in range(6)]; v = np.array([ce+r*np.array([math.sin(a)*math.cos(i*math.pi/3), math.sin(a)*math.sin(i*math.pi/3), math.cos(a)]) for a, i in A]); c_ = np.array([iris*(.25 if not f else .5)]+[iris]*6+[bl]*6+[bl*.7]*6); t = [(0, 1+i, 1+(i+1) % 6) for i in range(6)]
        for b in (1, 7): t += [x for i in range(6) for x in ((b+i, b+6+i, b+6+(i+1) % 6), (b+i, b+6+(i+1) % 6, b+(i+1) % 6))]
        anade(v, (v-ce)/r, t, c_)
    bo = q[(ZN == 3) & (REF[:, 2] > 1.36)]; x_ = np.abs(bo[:, 0]).max()*.92; y1, y2 = bo[:, 1].min(), bo[:, 1].max(); z_ = bo[:, 2].max()-.006; anade(np.array([[a*x_, y, z_-.018-.010*abs(a)] for y in (y1, y2) for a in (-1, 0, 1)]), np.tile([0, 0, 1.], (6, 1)), [(0, 1, 4), (0, 4, 3), (1, 2, 5), (1, 5, 4)], np.tile([.13, .035, .030], (6, 1)), .5)   # fondo oscuro de la boca
    if f:   # hilera de dientes arriba y abajo
        for arr, jj in ((True, 0.), (False, 1.)):
            I = np.array(media('helper-upper-teeth' if arr else 'helper-lower-teeth')); z_ = {int(i): q[a] for a, i in enumerate(IS) if TS[a] == 0 and ZN[a] == 5 and i in set(I.tolist())}; w_ = np.array(list(z_.values())); y1, y2 = w_[:, 1].min(), w_[:, 1].max(); fr = w_[w_[:, 2] > np.percentile(w_[:, 2], 45)]; an = np.linspace(-1, 1, 7); X_ = np.abs(fr[:, 0]).max(); zf = w_[:, 2].max(); v = np.array([[a*X_, y, zf-.0135*a*a*1.4] for y in (y1, y2) for a in an]); c_ = np.array([np.array([.62, .50, .32])*(1 if (i < 7) == arr else .45)*(1 if i % 2 else .72) for i in range(14)]); nn = np.array([[a*.6, 0, .8] for _ in (0, 1) for a in an]); anade(v, nn, [x for i in range(6) for x in ((i, i+1, i+8), (i, i+8, i+7))], c_, jj)
    if con_pelo and GENTE[k]['pelo']:
        P_, uv, T, nn = pelo(GENTE[k]['pelo']); a = np.asarray(tex_pelo(GENTE[k]['pelo'], 256)).astype(float)/255; B_ = arbol(P_, T); ce = P_[T].mean(1); di = ce-np.c_[np.zeros(len(ce)), np.minimum(ce[:, 1], .17), np.full(len(ce), -.005)]; di /= np.linalg.norm(di, axis=1, keepdims=True); T = np.asarray(T)[[B_.ray_cast(Vector(c+d*.002), Vector(d), .1)[0] is None for c, d in zip(ce, di)]]   # solo la capa de fuera
        me = bpy.data.meshes.new('p'); me.from_pydata([tuple(v) for v in P_], [], [tuple(int(x) for x in t) for t in T]); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .004; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 300/len(T)); e = o.modifiers.new('e', 'DECIMATE'); e.ratio = min(1, 330/max(1, _tris(o))); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.array([v.co[:] for v in e.vertices]); F = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o)
        if tapa is not None: F = F[~tapa(V)[F].all(1)]
        us = np.unique(F); nu = np.zeros(len(V), int); nu[us] = np.arange(len(us)); V = V[us]; F = nu[F]; dd = V-[0, .17, -.005]; dd /= np.linalg.norm(dd, axis=1, keepdims=True); V = V+dd*.005; fl = (np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])*dd[F[:, 0]]).sum(1) < 0; F[fl] = F[fl][:, ::-1]; r = np.random.default_rng(3).random((len(V), 1)); anade(V, dd, F, color_pelo(k)*(.62+.6*r), 0., .20)
    return [np.concatenate(x) for x in (PV, PN, PF, PC, PJ, PP, PK)]

def envoltura(ks, con_pelo=False):
    """Radio de la cabeza en cada dirección (ángulo desde el frente y altura), el mayor entre varias personas: sobre él se cortan pañuelos, cintas y correas."""
    A = []
    for k in ks:
        q = cabeza(k); m = ZN[TRI[:, 0]] < 2; A.append(arbol(q, TRI[m]))
        if con_pelo and GENTE[k]['pelo']: P_, _, T, _ = pelo(GENTE[k]['pelo']); A.append(arbol(P_, T))
    def r(a, y):
        d = Vector((math.sin(a), 0, math.cos(a))); o = Vector((0, y, -.005)); h = [B.ray_cast(o+d*.3, -d, .3) for B in A]; return max([.3-x[3] for x in h if x[0] is not None] or [.055])
    return r

if __name__ == '__main__':
    q = sys.argv[1]
    if q == 'mira': mira(sys.argv[2], sys.argv[3].split(','))
    if q in ('pieles', 'todo'):
        import multiprocessing as mp; ks = sys.argv[2].split(',') if len(sys.argv) > 2 else NOM; lamina(); dientes(); [mp.set_start_method('fork')]
        with mp.Pool(4) as po: po.map(escribe_pieles, [[k] for k in ks], chunksize=1)
        for h in PELOS: tex_pelo(h).save(SAL+'pelo_'+h+'.webp', quality=80, method=6)
    if q in ('malla', 'todo'): escribe_malla()
