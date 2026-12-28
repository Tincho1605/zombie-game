"""Vestuario: monta a cada personaje del juego con la ropa, el equipo y el arma que le tocan.
Saca tres cosas: las láminas de tela de cada familia (assets/ropa/<familia>.webp y _n.webp), el cuerpo detallado de cerca (assets/ropa/<tipo>[~n].bin) y el de siempre, ligero, para verlo desde arriba (assets/<tipo>[~n].bin).
Uso: MAKEHUMAN=… ROCKETBOX=… ARMAS=… python tools/blender/ropa.py tropa [s_rifle,s_mg…] && python tools/movimiento/anima.py s_rifle s_mg…"""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from characters import *
import cuerpos, telas, armas, monstruos, cv2
from cuerpos import Persona, esqueleto, IH, NH, dos, eje, uni
from telas import Paño, Lamina, lin, srgb, hexa, fbm, ss, infecta
from scipy import spatial
from mathutils.bvhtree import BVHTree
SALE = os.path.join(caras.RAIZ, 'assets'); ROPA = os.path.join(SALE, 'ropa'); NH_ = cuerpos.HUESOS; KH = 1.40   # claridad de la ropa de cerca; la malla ligera se pinta para que dé lo mismo

class Pieza:
    """Triángulos con todo por esquina: posición y pesos por vértice, uv en la lámina, y qué es (ropa, equipo, arma, cuello)."""
    def __init__(s, P, F, UV, W, que='ropa', ang=60, cam=0): s.P, s.F, s.UV, s.W, s.que, s.ang, s.cam = np.asarray(P, float), np.asarray(F, int), np.asarray(UV, float), W, que, ang, cam
    def deja(s, m): s.F, s.UV = s.F[m], s.UV[m]; return s
def solo(b, n): W = np.zeros((n, NH)); W[:, IH[b]] = 1; return W
def esquinas(P, F, ang):
    """Normal de cada esquina: suma las caras vecinas que no hacen arista viva."""
    _, ig = np.unique(np.round(P, 5), axis=0, return_inverse=True); G = ig.ravel()[F]; t = P[F]; n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); u = n/(np.linalg.norm(n, axis=1, keepdims=True)+1e-14); c = G.ravel(); f = np.repeat(np.arange(len(F)), 3); o = np.argsort(c, kind='stable'); c2, f2 = c[o], f[o]; ini = np.searchsorted(c2, np.arange(c2.max()+2)); num = np.diff(ini); k = num[c]; A = np.repeat(np.arange(len(c)), k); B_ = f2[np.concatenate([np.arange(ini[v], ini[v+1]) for v in c])]; q = (u[f[A]]*u[B_]).sum(1) > math.cos(math.radians(ang)); N = np.zeros((len(c), 3)); np.add.at(N, A[q], n[B_[q]]); return (N/(np.linalg.norm(N, axis=1, keepdims=True)+1e-14)).reshape(-1, 3, 3)
def reduce(P, F, UV, n, W=None, borde=False):
    """Simplifica hasta `n` triángulos sin mover las uv."""
    if len(F) <= n: return P, F, UV
    _, a, ig = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); G = ig.ravel()[F]; q = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2]); G, UV = G[q], UV[q]; me = bpy.data.meshes.new('r'); me.from_pydata(P[a].tolist(), [], G.tolist()); l = me.uv_layers.new(); quita = len(me.polygons) != len(G); l.data.foreach_set('uv', UV.reshape(-1).astype('f')); o = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n/len(G); m.use_collapse_triangulate = True; me2 = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me2.calc_loop_triangles()
    P2 = np.array([v.co[:] for v in me2.vertices]); T = [(t.vertices[:], t.loops[:]) for t in me2.loop_triangles]; u = np.zeros(len(me2.loops)*2, 'f'); me2.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); F2 = np.array([t[0] for t in T]); U2 = u[np.array([t[1] for t in T])]; bpy.data.objects.remove(o); return P2, F2, U2
def arbol(P, F): return BVHTree.FromPolygons([tuple(p) for p in P], [tuple(int(a) for a in t) for t in F], all_triangles=True)
_d = np.array([(math.cos(i*2.399963)*math.sqrt(1-((i+.5)/24)**2), math.sin(i*2.399963)*math.sqrt(1-((i+.5)/24)**2), (i+.5)/24) for i in range(24)])
VEC = {b: {b, PAR[b]} | {k for k in BONES if PAR[k] == b} for b in BONES}
def limpia(L, lejos=.10):
    """Quita las caras que tapan otras prendas del mismo sitio del cuerpo. Lo que tapa un brazo sobre el pecho no cuenta: el brazo se mueve."""
    P = np.concatenate([p.P for p in L]); o = np.cumsum([0]+[len(p.P) for p in L]); F = np.concatenate([p.F+o[i] for i, p in enumerate(L)]); H = np.concatenate([p.W.argmax(1)[p.F[:, 0]] for p in L]); r = np.zeros(len(F), bool)
    for b in np.unique(H): v = [IH[x] for x in VEC[NH_[b]] if x in IH]; m = H == b; r[m] = tapadas(P, F[m], arbol(P, F[np.isin(H, v)]), lejos)
    k = 0
    for p in L: n = len(p.F); p.deja(~r[k:k+n]); k += n
    return r.sum()
def tapadas(P, F, B, lejos=.35, sale=.0015):
    """Caras que no se ven desde ningún lado porque otra cosa las cubre."""
    t = P[F]; n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-14; c = t.mean(1); r = np.zeros(len(F), bool)
    for i in range(len(F)):
        N = Vector(n[i]); q = N.to_track_quat('Z', 'Y'); ok = False
        for p in (c[i], (c[i]+t[i][0]*2)/3, (c[i]+t[i][1]*2)/3, (c[i]+t[i][2]*2)/3):
            o = Vector(p)+N*sale
            for d in _d:
                if B.ray_cast(o, q@Vector(d), lejos)[0] is None: ok = True; break
            if ok: break
        r[i] = not ok
    return r

# ---------- piezas sueltas ----------
class Extra(Body):
    """Las piezas de siempre (cajas, tubos, correas), pero con tela de verdad: el color puede ser una muestra (#rrggbb) o el nombre de una tela de la lámina."""
    def _reg(s, o, bone, col, hard, cloth): o['bone'] = bone; s.cols = getattr(s, 'cols', {}); s.cols[o.name] = col; s.blando = getattr(s, 'blando', set()); cloth and s.blando.add(o.name); s.hard.append(o); return o
    cabeza = {}
    def bulto(s, bone, c, t, tela, red=.30, n=4, rot=(0, 0, 0), arruga=.006, infla=.10):
        """Bolsa rellena: caja redondeada, algo hinchada y con arrugas."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True); t = Vector(t)/2; m = min(t); red = min(red, .98*sorted(t)[1]/m)
        for v in bm.verts:
            p = v.co.copy(); q = Vector((max(-1+red*m/t.x, min(1-red*m/t.x, p.x)), max(-1+red*m/t.y, min(1-red*m/t.y, p.y)), max(-1+red*m/t.z, min(1-red*m/t.z, p.z)))); a = Vector((q.x*t.x, q.y*t.y, q.z*t.z)); d = Vector(((p.x-q.x)*t.x, (p.y-q.y)*t.y, (p.z-q.z)*t.z)); a += d.normalized()*red*m if d.length > 1e-6 else Vector(); h = 1+infla*(1-abs(p.x))*(1-abs(p.z)) if abs(p.y) > .99 else 1; a.y *= h; k = Vector(c)+a; v.co = a+(d.normalized() if d.length > 1e-6 else Vector((0, 0, 1)))*noise.noise(k*14)*arruga*2
        bm.transform(Matrix.Translation(Vector(c)) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')); return s._reg(s.b._new(bm, s.m, None, True), bone, tela, True, 0)
    def correa(s, bone, pts, ancho, tela, grueso=.004, normal=None):
        """Cinta plana que pasa por varios puntos."""
        V, F = [], []; n = len(pts)
        for i, p in enumerate(pts): p = Vector(p); a = (Vector(pts[min(n-1, i+1)])-Vector(pts[max(0, i-1)])).normalized(); f = Vector(normal[i] if normal else (p.x*.4, p.y, 0)).normalized(); l = a.cross(f).normalized()*ancho/2; V += [p-l, p+l, p+l+f*grueso, p-l+f*grueso]
        for i in range(n-1): a = i*4; F += [(a+k, a+(k+1) % 4, a+4+(k+1) % 4, a+4+k) for k in range(4)]
        F += [(3, 2, 1, 0), (4*n-4, 4*n-3, 4*n-2, 4*n-1)]; return s._reg(s.b.poly(V, F, s.m), bone, tela, True, 0)
def suelta(o): me = o.data; me.calc_loop_triangles(); W = o.matrix_world; P = np.array([(W@v.co)[:] for v in me.vertices]); return np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1), np.array([t.vertices[:] for t in me.loop_triangles])
def de_extra(B, lam, brillo={}):
    """Convierte las piezas sueltas: lisas con una muestra, o con tela proyectada por el lado que miran."""
    r = []
    for o in B.hard:
        P, F = suelta(o); col = B.cols[o.name]; n = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); ok = np.linalg.norm(n, axis=1) > 1e-12; F, n = F[ok], n[ok]
        if col[0] == '#' or ':' in col: c, _, g = col.partition(':'); UV = np.broadcast_to(lam.muestra(hexa(c), float(g or .16)), (len(F), 3, 2)).copy()
        else:
            e = np.abs(n).argmax(1); mitad = (P.min(0)+P.max(0))/2; x = np.where(e[:, None] == 0, P[F][..., 2]-mitad[2], P[F][..., 0]-mitad[0]); y = np.where(e[:, None] == 1, P[F][..., 2]-mitad[2], P[F][..., 1]-mitad[1]); esc = lam.tela[col]; plie = lambda v: 1-np.abs((v/esc+.5) % 2-1); UV = lam.uv(col, np.stack([plie(x), plie(y)], -1)*.96+.02)
        r.append(Pieza(P, F, UV, solo(o['bone'], len(P)), 'equipo', 180 if o.name in B.blando else 45))
    return r
def de_persona(per, lam, clave, mat, que='ropa', filtro=None, infla=0, deco=None, cam=0):
    q = per.caras_de(mat); F, UV = per.F[q], per.UV[q].astype(float); UV = UV-np.floor(UV.mean(1, keepdims=True)); v, I = np.unique(F, return_inverse=True); F = I.reshape(F.shape); P = per.p[v].copy(); W = per.w[v]
    if filtro is not None: m = filtro(P, F, UV, W); F, UV = F[m], UV[m]
    if infla: N = np.zeros_like(P); t = P[F]; fn = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); [np.add.at(N, F[:, k], fn) for k in range(3)]; P += N/(np.linalg.norm(N, axis=1, keepdims=True)+1e-12)*infla
    if deco: P = deco(P)
    return Pieza(P, F, lam.uv(clave, UV), W, que, 75, cam)
def cuello(per, lam, baja=.20):
    """Cuello de piel bajo la cara: el de la propia persona, algo más fino que el del rostro para que este lo tape sin escalón."""
    q = per.caras_de('head'); F = per.F[q]; H = per.H; h = per.J['head']; y = per.P0[F][..., 1]; b = per.Q['Head'][1]; m = (y.max(1) < b+.045) & (y.min(1) > b-baja) & (per.p[F][..., 1].max(1) < h[1]+.018*H); F = F[m]   # por encima manda el rostro: aquí no puede quedar mandíbula
    if not len(F): return None
    v, I = np.unique(F, return_inverse=True); P = per.p[v].copy(); W = per.w[v].copy(); W[:, IH['chest']] += W[:, IH['head']]*ss(.02, -.05, (P[:, 1]-h[1])/H); W[:, IH['head']] *= 1-ss(.02, -.05, (P[:, 1]-h[1])/H); W /= W.sum(1, keepdims=True); c = np.array([h[0], 0, h[2]-.016*H]); f = 1-.13*ss(-.075, .0, (P[:, 1]-h[1])/H); P[:, 0] = c[0]+(P[:, 0]-c[0])*f; P[:, 2] = c[2]+(P[:, 2]-c[2])*f; F = I.reshape(-1, 3); UV = np.broadcast_to(lam.muestra(lin(np.array(lam.piel))*.93, .22, 1.), (len(F), 3, 2)); return Pieza(P, F, UV, W, 'cuello', 80)
def cose(c, b, lam, clave):
    """A pecho descubierto: el cuello se une al borde del cuerpo y toma el color de la piel que tiene debajo, sin escalón ni babero."""
    u, i = np.unique(b.F, return_index=True); uv = b.UV.reshape(-1, 2)[i]; t = spatial.cKDTree(b.P[u]); e = np.sort(np.concatenate([c.F[:, [0, 1]], c.F[:, [1, 2]], c.F[:, [2, 0]]]), 1); e, n = np.unique(e, axis=0, return_counts=True); y0, y1 = c.P[:, 1].min(), c.P[:, 1].max(); borde = np.unique(e[n == 1]); borde = borde[(c.P[borde, 1] < y0+.85*(y1-y0)) & (t.query(c.P[borde], 1)[0] < .07)]
    d, k = t.query(c.P[borde], 1); col = lam.color(uv[k]); cen = c.P[:, [0, 2]].mean(0); ang = lambda P: np.abs(np.arctan2(P[:, 0]-cen[0], P[:, 2]-cen[1]))/pi; A = ang(c.P[borde]); w, h = 96, 64; X = (np.arange(w)+.5)/w; K = np.exp(-((X[:, None]-A[None])/.045)**2)+1e-9; K /= K.sum(1, keepdims=True); fila = K@col; med = np.median(col, 0)
    v = np.linspace(1, 0, h)[:, None, None]; r = np.random.default_rng(5); z = sum(cv2.resize(r.random((4*2**o, 6*2**o)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)/2**o for o in range(4))/1.875; T = fila[None]*(1-v*.6)+med*v*.6; T = T*(.62+.76*z[..., None]); T[..., 3] = 1; T[..., 4] = med[4]
    lam.pon(('cuello', clave), T[..., :3].astype(np.float32), T[..., 3].astype(np.float32), None, T[..., 4].astype(np.float32)); lam.m[('cuello', clave)] = lam.P[-1][0]; c.UV = lam.uv(('cuello', clave), np.stack([ang(c.P)*.96+.02, np.clip((c.P[:, 1]-y0)/(y1-y0), 0, 1)*.9+.05], -1)[c.F])
    c.P[borde] = b.P[u][k]
lum1 = lambda c: c@np.array([.3, .59, .11])
def de_arma(a, lam, J, n=3000, clave=None):
    """Arma ya colocada en su hueso. Las caras interiores se quitan antes de simplificar."""
    f = f'{armas.D}/{clave}.{n}{'' if clave not in armas.FUERA else 'f'}.v2.npz'
    if clave and os.path.exists(f): z = np.load(f); P, F, UV, m = z['P'], z['F'], z['UV'], z['m']
    else:
        P, F = a['P'], a['F']; ok = ~tapadas(P, F, arbol(P, F), .5, .0008); F, UV, m = F[ok], a['uv'][ok], a['m'][ok]; u = UV.astype(float); lisa = np.array([a['tex'][k] is None for k in m]); u[lisa] = (m[lisa][:, None, None]+.5)*np.array([1, 0])+np.array([0, 50.]); P, F, UV = reduce(P, F, u, n); m = np.where(UV[..., 1].mean(1) > 25, np.floor(UV[..., 0].mean(1)).astype(int), -1); np.savez_compressed(f, P=P, F=F, UV=UV, m=m)
    out = np.zeros((len(F), 3, 2)); mt = {}; [mt.setdefault(int(k), c) for k, c in zip(a['m'], a['c'])]
    for k in np.unique(m):
        q = m == k
        if k < 0: out[q] = lam.uv(('arma', clave), UV[q]-np.floor(UV[q].mean(1, keepdims=True)))
        else: c = np.array(mt.get(int(k), [.05]*3)); marron = c[0] > c[2]*1.5; verde = c[1] > c[0]*1.3; c = c*.9+.006; c = lum1(c)*np.array([.86, 1.0, .58])*1.05 if verde else c; out[q] = lam.muestra(c, .22 if marron or verde else .55)
    return Pieza(P+J['gun'], F, out, solo('gun', len(P)), 'arma', 34)
def lamina_arma(a, lam, clave, lado=256, claro=1.):
    if ('arma', clave) not in lam.m: c = lin(telas.abre(next(t for t in a['tex'] if t), lado, lado))*claro; lam.pon(('arma', clave), c, None, None, np.full((lado, lado), .3, np.float32))

# ---------- salida ----------
def funde(L):
    """Une piezas en un solo juego de vértices: cada combinación distinta de punto, normal y uv es un vértice."""
    P, N, U, W, F, Q, C = [], [], [], [], [], [], []; o = 0
    for p in L:
        if not len(p.F): continue
        n = esquinas(p.P, p.F, p.ang); P.append(p.P[p.F].reshape(-1, 3)); N.append(n.reshape(-1, 3)); U.append(p.UV.reshape(-1, 2)); W.append(p.W[p.F].reshape(-1, NH)); F.append(np.arange(len(p.F)*3).reshape(-1, 3)+o); o += len(p.F)*3; Q += [p.que]*len(p.F); C += [p.cam]*len(p.F)
    P, N, U, W, F = map(np.concatenate, (P, N, U, W, F)); k = np.c_[np.round(P*8192), np.round(N*40), np.round(U*4096), np.round(W*50)]; _, a, ig = np.unique(k, axis=0, return_index=True, return_inverse=True); return P[a], N[a], U[a], W[a], ig.ravel()[F], np.array(Q), np.array(C)
def escribe_cerca(nombre, L, lam, extra):
    P, N, U, W, F, Q, _ = funde(L); b, w = dos(W); U = U*[1, 1/lam.H]; h = json.dumps(dict(v=1, verts=len(P), tris=len(F), lam=lam.nombre, piel=[round(float(x), 4) for x in lam.piel], **extra)).encode(); h += b' '*(-(len(h)+4) % 4)
    assert len(P) < 65536 and U.min() > -.001 and U.max() < 1.001, (nombre, len(P), U.min(), U.max())
    with open(f'{ROPA}/{nombre}.bin', 'wb') as f: f.write(len(h).to_bytes(4, 'little')+h+np.clip(np.round(P*8192), -32768, 32767).astype('<i2').tobytes()+np.round(np.clip(U, 0, 1)*65535).astype('<u2').tobytes()+F.astype('<u2').tobytes()+np.clip(np.round(N*127), -127, 127).astype('i1').tobytes()+b.astype('u1').tobytes()+np.round(w*255).astype('u1').tobytes())
    print(f'[cerca] {nombre}: {len(P)} vértices, {len(F)} triángulos', {k: int((Q == k).sum()) for k in np.unique(Q)}, flush=True)
def escribe_lejos(nombre, L, lam, J, tipo, meta, n=1750, n_arma=260, tapa=None, sin_cabeza=False, voxel=0, liso=False):
    """Malla ligera: el mismo cuerpo simplificado, con el color medio de la tela en cada vértice, más la cabeza sencilla de caras.py."""
    zo = tipo[0] == 'z'; T0 = np.array(caras.tono(caras.TIPOS[tipo][0])) if tipo in caras.TIPOS else np.ones(3); C = lam.C[..., :3]; Cl = lin(C).astype(np.float32); A = np.clip(lam.C[..., 3]*2-1, 0, 1); borr = np.dstack([cv2.blur(Cl, (13, 13)), cv2.blur(A, (13, 13))]); pie = lin(np.array(lam.piel)); cu = [p for p in L if p.que in ('ropa', 'equipo', 'cuello')]; ar = [p for p in L if p.que == 'arma']
    P, N, U, W, F, Q, K = funde(cu); q = np.ones(len(F), bool); P2, F2 = monstruos.simplifica(P, F, n, voxel) if voxel else reduce(P, F, U[F], n)[:2]; fin = 2
    # muestras densas de la malla detallada: vértices, centros y puntos medios de los triángulos grandes
    t = P[F]; ar_ = np.linalg.norm(np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]), axis=1)/2; B_ = [(1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.45, .45, .1), (.1, .45, .45), (.45, .1, .45)]; S = []; SU = []; SN = []; SW = []; SK = []
    for i, b in enumerate(B_):
        m = np.ones(len(F), bool) if i == 0 else ar_ > .00012; b = np.array(b); S.append(np.einsum('k,nkd->nd', b, t[m])); SU.append(np.einsum('k,nkd->nd', b, U[F][m])); SN.append(np.einsum('k,nkd->nd', b, N[F][m])); SW.append(np.einsum('k,nkd->nd', b, W[F][m])); SK.append(K[m])
    S, SU, SN, SW, SK = map(np.concatenate, (S, SU, SN, SW, SK)); px = np.clip((SU*[lam.W, 1]).astype(int), 0, [lam.W-1, lam.H-1]); sc = borr[px[:, 1], px[:, 0]]; KD = spatial.cKDTree(S); nn = esquinas(P2, F2, 180); N2 = np.zeros_like(P2); N2[F2.reshape(-1)] = nn.reshape(-1, 3); d, I = KD.query(P2, 12); bien = (SN[I]*N2[:, None]).sum(-1) > .1; w = (bien+.02)/(d+.004); w /= w.sum(1, keepdims=True); c = np.einsum('nk,nkd->nd', w, sc[I]); W2 = np.einsum('nk,nkd->nd', w, SW[I]); n2 = np.einsum('nk,nkd->nd', w, SN[I])*.6+N2*.4; n2 /= np.linalg.norm(n2, axis=1, keepdims=True)+1e-9; cam = np.einsum('nk,nk->n', w, SK[I].astype(float))*(P2[:, 1] > .17)   # las botas no llevan camuflaje
    # piel: del color de la cara que manda en este tipo; el resto, para que con el brillo del sombreador dé lo mismo que de cerca
    sk = c[:, 3] > .5; s_ = np.clip(c[:, :3]/pie, .15, 1.6); col = np.where(sk[:, None], lin(T0)*.92*s_, c[:, :3]*KH/1.7); cod = np.where(sk, 8, np.where(cam > .5, 250, 100))
    if liso: col = np.minimum(col*1.25, 1); cod[:] = 8   # las criaturas ya traen su sangre y su mugre
    V, NN, FF, CO, WW = [P2], [n2], [F2], [np.c_[col, cod/100]], [W2]; tot = len(P2)
    if not sin_cabeza:
        k = caras.TIPOS[tipo][0]; v, vn, f, vc, vj, vp, vk = caras.baja(k, 230 if zo else 300, not any(tipo == t or tipo[0] == t for t in caras.SIN_PELO), tapa); h = J['head']; H = h[1]/1.53; o = np.argsort(np.where(vk[f[:, 0]] > .17, 0, 1), kind='stable'); w = np.zeros((len(v), NH)); w[:, IH['jaw']] = vj; w[:, IH['chest']] = vp; w[:, IH['head']] = np.maximum(0, 1-vj-vp); V.append(h+v*H); NN.append(vn); CO.append(np.c_[lin(np.asarray(vc)), vk]); WW.append(w); FF.append(f[o]+tot); tot += len(v)
    suave = sum(map(len, FF))
    if ar:
        P, N, U, W, F, _, _ = funde(ar); P3, F3, U3 = reduce(P, F, U[F], n_arma); e = esquinas(P3, F3, 50); px = np.clip((U3.mean(1)*[lam.W, 1]).astype(int), 0, [lam.W-1, lam.H-1]); cc = lin(C[px[:, 1], px[:, 0]])*KH/1.7+.004; k = np.c_[np.round(P3[F3].reshape(-1, 3)*8192), np.round(e.reshape(-1, 3)*20), np.round(np.repeat(cc, 3, 0)*60)]; _, a, ig = np.unique(k, axis=0, return_index=True, return_inverse=True); V.append(P3[F3].reshape(-1, 3)[a]); NN.append(e.reshape(-1, 3)[a]); CO.append(np.c_[np.repeat(cc, 3, 0)[a], np.zeros(len(a))]); WW.append(solo('gun', len(a))); FF.append(ig.reshape(-1, 3)+tot)
    V, NN, CO, WW, FF = map(np.concatenate, (V, NN, CO, WW, FF)); b, w = dos(WW); col = np.c_[np.clip(srgb(CO[:, :3])*255, 0, 255), CO[:, 3]*100].astype('u1'); J_ = [[round(float(x), 4) for x in J[b_]] for b_ in cuerpos.HUESOS]; mov, cl, nf = b'', [], 0; fich = f'{SALE}/{nombre}.bin'
    if os.path.exists(fich):   # si el esqueleto y los agarres no cambian, conserva los movimientos que ya tenía
        a_ = open(fich, 'rb').read(); n_ = int.from_bytes(a_[:4], 'little'); h_ = json.loads(a_[4:4+n_])
        if h_['frames'] and h_['J'] == J_ and all(h_.get(k) == json.loads(json.dumps(meta.get(k))) for k in ('palmas', 'agarre')): nf, cl = h_['frames'], h_['clips']; mov = a_[4+n_:4+n_+nf*140]
    h = json.dumps(dict(v=4, verts=len(V), tris=len(FF), frames=nf, soft=int(suave), clips=cl, height=round(float(V[:, 1].max()), 3), J=J_, **meta)).encode(); h += b' '*(-(len(h)+4) % 4)
    with open(f'{SALE}/{nombre}.bin', 'wb') as f: f.write(len(h).to_bytes(4, 'little')+h+mov+np.clip(np.round(V*8192), -32768, 32767).astype('<i2').tobytes()+FF.astype('<u2').tobytes()+np.clip(np.round(NN*127), -127, 127).astype('i1').tobytes()+col.tobytes()+b.astype('u1').tobytes()+np.round(w*255).astype('u1').tobytes())
    print(f'[lejos] {nombre}: {len(V)} vértices, {len(FF)} triángulos', flush=True)

# ---------- vestuario ----------
MANO = dict(guarda=('guarda', 'gatillo'), melee=('puno', 'puno'), garra=('garra', 'garra'), suelta=('suelta', 'suelta'), plana=('plana', 'suelta'), pist=('guarda', 'gatillo'), util=('suelta', 'puno'))
AR = {}
def ar(n, tris=3000):   # arma de fuego de la mano
    if n not in AR: AR[n] = armas.arma(n)
    return AR[n], n, tris
def he(k, tris=1200): return armas.herramienta(k), 'h_'+k, tris
def fondo(P, y0, y1, x=.10, lado=-1, q=72):
    """Hasta dónde llega el cuerpo por detrás (o por delante) entre dos alturas; si la malla es rala, busca un poco más arriba y abajo."""
    for h in (0, .02, .05, .1):
        v = P[(P[:, 1] > y0-h) & (P[:, 1] < y1+h) & (np.abs(P[:, 0]) < x)][:, 2]*lado; v = v[v > .02]
        if len(v) > 3: return float(np.percentile(v, q))
    return .12
def viste(nombre, tipo, lam, avatar, claves, esq=(), arma=None, manos='guarda', extra=None, tris=6200, deco=None, cam=0, n=1750, na=260, mueve=None, filtro=None, conarma=True, **per):
    """Un personaje entero. claves: material de la persona → nombre de su paño en la lámina."""
    Jb = skeleton(**dict(zip(('H', 'arm', 'wide', 'leg'), esq))); mueve and mueve(Jb); J = esqueleto(Jb); p = Persona(avatar, J, manos=MANO[manos], **per); t = ss(.02, -.05, (p.p[:, 1]-J['head'][1])/p.H); p.w[:, IH['chest']] += p.w[:, IH['head']]*t; p.w[:, IH['head']] *= 1-t; L = [de_persona(p, lam, c, m, 'ropa', filtro if m == 'body' else None, deco=deco if m == 'body' else None, cam=cam) for m, c in claves.items()]
    c = cuello(p, lam, .40 if 'Sports' in avatar else .20)
    L += [c] if c else []; Body.tipo = tipo; B = Extra(Jb, 7); B.cabeza = {}; 'helmet' in claves and casco(B, '#000000'); B.hard.clear(); extra and extra(B, Jb, p); tapa = B.cabeza.get('tapa'); L += de_extra(B, lam); q = limpia(L); tot = sum(len(x.F) for x in L if x.que == 'ropa')
    if tot > tris:
        for x in L:
            if x.que == 'ropa' and len(x.F) > 60: P2, F2, U2 = reduce(x.P, x.F, x.UV, int(len(x.F)*tris/tot)); u = np.unique(x.F); x.W = x.W[u[spatial.cKDTree(x.P[u]).query(P2, 1)[1]]]; x.P, x.F, x.UV = P2, F2, U2
    if c and 'Sports' in avatar: cose(c, L[0], lam, nombre)
    meta = dict(palmas={k: [[round(float(x), 4) for x in v] for v in (p.palma[k], *p.ejes[k])] for k in 'LR'})
    if arma:
        a, clave, na_c = arma; g = de_arma(a, lam, J, na_c, clave); L.append(g); meta['boca'] = round(a.get('boca', 0), 3); v = lambda p, r, e: [round(float(x), 4) for x in (*p, r, e)]; meta['agarre'] = dict(R=v(a['der'], .016, 0), L=v(a['izq'], a['r'], int(clave not in ('mgl', 'jav', 'm9')))) if 'izq' in a else dict(R=v((0, 0, -.20 if clave == 'h_bate' else -.12), a['r'], 1), L=v((0, 0, .20), a['r'], 1))
    print(f'{nombre}: {q} caras tapadas fuera', flush=True); kp = [round(float(x), 4) for x in lin(np.array(caras.tono(caras.TIPOS[tipo][0])))/lin(np.array(lam.piel))]; return nombre, tipo, L, J, dict(meta, kp=kp), dict(n=n, n_arma=na, tapa=tapa)

OCP = [(0, '#0b0a08'), (.14, '#1f1b13'), (.27, '#40382672'[:7]), (.38, '#5b5136'), (.48, '#7b714c'), (.58, '#988b62'), (.70, '#b5a77d'), (.85, '#d0c5a0'), (1, '#efe8d2')]
RANGER = [(0, '#080908'), (.14, '#191c16'), (.27, '#2f352a'), (.38, '#42493a'), (.48, '#555d49'), (.58, '#687058'), (.70, '#838a70'), (.85, '#a5aa92'), (1, '#dfe0d0')]
def mochila(B, J, p, tam=(.31, .16, .40), y=None, tela='acu', rollo=True, bolsos=True, molle='molle'):
    """Mochila de asalto: cuerpo, bolsillo de fuera, dos laterales, tapa, correas y aislante enrollado."""
    e = fondo(p.p, J['chest'].z-.1, J['chest'].z+.14)+.005; u = J['uaL'].z if y is None else y; a, d, h = tam; c = e+d/2; z = u-.01-h/2
    B.bulto('chest', (0, c, z), (a, d, h), tela); B.bulto('chest', (0, c+d/2+.022, z-.05), (a*.74, .062, h*.52), tela, n=3); B.bulto('chest', (0, c+d/2+.012, z+h*.36), (a*.70, .045, h*.2), molle, n=2)
    if bolsos: [B.bulto('chest', (s*(a/2+.026), c+.005, z-.07), (.062, d*.8, h*.50), tela, n=3) for s in (-1, 1)]
    for s in (-1, 1):
        B.correa('chest', [(s*a*.27, c-d*.3, z+h*.5+.004), (s*a*.27, c+d*.2, z+h*.5+.008), (s*a*.27, c+d*.5+.008, z+h*.40), (s*a*.27, c+d*.5+.058, z+h*.10)], .024, molle, normal=[(0, 0, 1), (0, .3, 1), (0, 1, .5), (0, 1, .2)]); B.box('chest', (s*a*.27, c+d*.5+.060, z+h*.13), (.034, .010, .024), '#171613:.5', bevel=.003)
    if rollo: B.cyl('chest', (0, c+.01, z-h/2-.052), .055, a+.06, '#4d4e3a', (0, pi/2, 0), 12); [B.cyl('chest', (s*a*.27, c+.01, z-h/2-.052), .0575, .022, '#26241d', (0, pi/2, 0), 12) for s in (-1, 1)]
    return e, c, z
def trozos(B, bone, pts, col, l=.07, a=.022, cae=(0, 0, -1)):
    """Tiras de arpillera sueltas."""
    r = B.r
    for q in pts:
        q = Vector(q); f = Vector((r.uniform(-.5, .5), r.uniform(-.4, .4), 0))+Vector(cae); f = f.normalized()*l*r.uniform(.7, 1.4); w = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.2, .2))).normalized()*a*r.uniform(.6, 1.2); B._reg(B.b.poly([q-w/2, q+w/2, q+f*.6+w*.45, q+f+w*.05, q+f*.6-w*.5], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], B.m), bone, r.choice(col), True, 1)
def funda_tela(lam, k, s, zona, col, esc=.2, lado=192):
    """Trozo de tela de una prenda, teñido, para hacer con él bolsas, pañuelos y gorros."""
    c, p, n, g = s.trozo(*zona, lado=lado); l = telas.lum(c); b = hexa(col); lam.pon(k, (np.clip(l/np.median(l), .3, 2)**.8*b).astype(np.float32), p, n, g); lam.tela[k] = esc
def flecos(B, p, n, col, l=.10, zonas=('chest', 'spine', 'uaL', 'uaR', 'faL', 'faR', 'thL', 'thR'), espalda=False):
    """Tiras de arpillera cosidas por el cuerpo (en los ejes de Blender)."""
    H = p.w.argmax(1); mano = np.minimum(np.linalg.norm(p.p-p.J['haL'], axis=1), np.linalg.norm(p.p-p.J['haR'], axis=1)) < .15*p.H; H = np.where(mano, -1, H); q = np.isin(H, [IH[z] for z in zonas]) & np.isin(np.arange(len(p.p)), p.F[p.caras_de('body')]); I = np.flatnonzero(q); 
    for i in B.r.sample(list(I), n): x, y, z = p.p[i]*[1.03, 1, 1.03]; trozos(B, NH_[H[i]], [(x, -z, y)], col, l*1.15, .019, (0, 0, -1))
def frente(p, y0, y1, x=.10): return -fondo(p.p, y0, y1, x, 1, 92)   # cuánto sobresale por delante, en los ejes de Blender
def pechera(B, J, p, tela, correa_, n=4, lleno='#23211e:.45', balas=False):
    """Chaleco de cargadores hecho en casa: faja con fundas, tirantes cruzados por la espalda."""
    u = J['uaL'].z; z = u-.235; y = frente(p, z-.06, z+.06); e = fondo(p.p, z-.05, z+.05); R = .165
    B.bulto('chest', (0, y-.004, z), (.30, .028, .15), tela, n=3); w = .27/n
    for i in range(n): x = (i-(n-1)/2)*w; yy = y+.05*(abs(x)/.14)**2; B.bulto('chest', (x, yy-.030, z-.012), (w*.90, .046, .125), tela, n=2, rot=(0, 0, x*1.6)); B.box('chest', (x, yy-.030, z+.062), (w*.62, .026, .035), lleno, (0, 0, x*1.6), .004)
    B.correa('chest', [(math.sin(a)*(R+.006), (-math.cos(a)*(-y) if math.cos(a) > 0 else -math.cos(a)*e), z+.01) for a in np.linspace(-pi, pi, 15)], .045, correa_)
    for s in (-1, 1): ye = fondo(p.p, u-.12, u-.02, .12); B.correa('chest', [(s*.115, y-.010, z+.06), (s*.118, frente(p, u-.13, u-.05, .14)-.008, u-.085), (s*.112, -.055, u+.048), (s*.095, .035, u+.052), (s*.05, ye+.010, u-.06), (-s*.05, ye+.012, z+.02)], .034, correa_, normal=[(0, -1, 0), (0, -1, .4), (0, -.5, 1), (0, .5, 1), (0, 1, .3), (0, 1, 0)])
def bandolera(B, J, p, col='#b98a34:.7', n=22, r=.0095, l=.055, signo=1):
    """Cinta de munición cruzada al pecho."""
    u = J['uaL'].z
    for i in range(n): t = i/(n-1); x = signo*(-.13+.27*t); z = u-.015-.34*t; y = frente(p, z-.02, z+.02, .16)+.030*(abs(x)/.14)**2; d = Vector((.62*signo, 0, .78)); a = Vector((x, y-.012, z)); B.rod('chest', a-d*l/2, a+d*l*.18, r, r, col, 5); B.rod('chest', a+d*l*.18, a+d*l*.55, r*.8, r*.25, '#8a4b2a:.6', 5)
def cinto(B, J, p, tela='#231b14:.35', funda=True):
    z = J['root'].z+.085; y = frente(p, z-.03, z+.03); e = fondo(p.p, z-.03, z+.03); m = np.abs(p.p[:, 1]-z) < .03; x = float(np.abs(p.p[m & (np.abs(p.p[:, 0]) < .24)][:, 0]).max()); B.correa('root', [(math.sin(a)*(x+.004), (math.cos(a)*(y-.003) if math.cos(a) > 0 else -math.cos(a)*(e+.003)), z) for a in np.linspace(-pi, pi, 17)], .040, tela); B.box('root', (0, y-.010, z), (.055, .010, .042), '#8d8468:.7', bevel=.003)
    if funda: B.bulto('thR', J['thR']+Vector((-.105, -.005, -.09)), (.045, .10, .17), '#1f1b17:.3', n=2)
def mochilon(B, J, p, tela, tela2, manta_, correa_='#3a3326:.12', tam=(.30, .17, .38)):
    """Mochila de superviviente con manta enrollada, cantimplora y tirantes."""
    u = J['uaL'].z; e, c, z = mochila(B, J, p, tam, tela=tela, rollo=False, molle=tela2); a, d, h = tam; B.cyl('chest', (0, c, u+.055), .068, a+.08, manta_, (0, pi/2, 0), 14); [B.cyl('chest', (x, c, u+.055), .0705, .022, '#2c2720', (0, pi/2, 0), 14) for x in (-.1, .1)]; B.cyl('chest', (a/2+.030, c, z-.03), .034, .20, '#55707e:.5', seg=10); B.cyl('chest', (a/2+.030, c, z+.085), .018, .03, '#1f2224:.4', seg=8)
    for s in (-1, 1): y = frente(p, u-.14, u-.05, .14)-.006; B.correa('chest', [(s*.105, e+.01, u-.03), (s*.112, .035, u+.050), (s*.115, -.055, u+.046), (s*.122, y, u-.09), (s*.140, y*.80, u-.20), (s*.168, y*.12, u-.30), (s*.12, e, u-.34)], .042, correa_, grueso=.010, normal=[(0, 1, .5), (0, .4, 1), (0, -.5, 1), (0, -1, .2), (s*.6, -1, 0), (s, 0, 0), (s, 1, 0)])
def rodilleras(B, J, p, col):
    for s in 'LR': k = J['sh'+s]; y = frente_en(p, k.x, k.z); B.bulto('sh'+s, (k.x, y+.006, k.z-.015), (.125, .052, .165), col, n=4, red=1.6)
def frente_en(p, x, z, r=.05): m = (np.abs(p.p[:, 0]-x) < r) & (np.abs(p.p[:, 1]-z) < .05); return -float(p.p[m][:, 2].max())

def f_tropa(lam):
    lam.piel = (.80, .62, .51); P = {}
    for i, (a, z) in enumerate((('Military_Male_01', ()), ('Military_Male_03', ('brazo',)), ('Military_Male_04', ()))):
        J = esqueleto(skeleton()); p = Persona(a, J)
        s = Paño(p, 'body', 1024, 1024)
        if z: s.busca_piel(z, (.78, .52, .38)).tono(lam.piel)
        s.mapa(OCP); s.sol(.35, i).polvo(.55, sem=i).barro(.55, sem=i+3, hasta=.30).mugre(.35, sem=i+5).cierra(); lam.pon(a[-2:]+'b', s.c, s.piel, s.n, s.g); P[a] = s
        e = Paño(p, 'equipment', 1024, 512).mapa(OCP).polvo(.4, sem=i+9).mugre(.4, sem=i+2).cierra(); lam.pon(a[-2:]+'e', e.c, None, e.n, e.g); h = Paño(p, 'helmet', 512, 512).mapa(OCP).polvo(.4, sem=i+7).mugre(.35, sem=i+4).cierra(); lam.pon(a[-2:]+'h', h.c, None, h.n, h.g)
    s = P['Military_Male_01']; lam.pon('acu', *s.trozo(.02, .06, .25, .29)); lam.tela['acu'] = .235; lam.pon('molle', *s.trozo(.425, .14, .575, .29)); lam.tela['molle'] = .15; lamina_arma(ar('flam')[0], lam, 'flam', 512, .55)
    C = lambda k: {'body': k+'b', 'helmet': k+'h', 'equipment': k+'e'}; M = {k: 'Military_Male_'+k for k in ('01', '03', '04')}; T = lambda n, k, a, ex, **o: lambda: viste('s_'+n, 's_'+n, lam, M[k], C(k), arma=ar(a), extra=ex, cam=1, **o)
    def mg(B, J, p): mochila(B, J, p, (.31, .17, .42)); bandolera(B, J, p, n=24)
    def sniper(B, J, p):
        flecos(B, p, 230, ['#8a8152', '#a08e60', '#6b6a42', '#565835', '#7d734a']); h = J['head']; r = B.r
        for i in range(80): a = r.uniform(-pi, pi); f = r.uniform(.2, 1.35); q = h+Vector((math.sin(a)*math.sin(f)*.150, -math.cos(a)*math.sin(f)*.165+.01, .200+math.cos(f)*.155)); (math.cos(a) > .55 and f > .95) or trozos(B, 'head', [q], ['#8a8152', '#a08e60', '#6b6a42', '#565835'], .085, .019, (math.sin(a)*.5, -math.cos(a)*.5, -.8))
    def flame(B, J, p):
        u = J['uaL'].z; e = fondo(p.p, J['chest'].z-.1, J['chest'].z+.14); y = e+.115; h = J['head']; B.box('chest', (0, e+.020, u-.15), (.31, .035, .44), '#3b3b32', bevel=.008)
        for s in (-1, 1): B.cyl('chest', (s*.092, y, u-.15), .084, .40, '#6b3323:.45', seg=16); [B.sph('chest', (s*.092, y, u-.15+q*.20), .084, '#6b3323:.45', (1, 1, .55), hard=True, sub=2) for q in (-1, 1)]; [B.cyl('chest', (s*.092, y, u-.15+q), .087, .025, '#2a2a26', seg=16) for q in (-.10, .10)]; B.cyl('chest', (s*.092, y, u+.10), .018, .05, '#8a7a4a:.6', seg=8)
        B.cyl('chest', (0, y+.075, u-.14), .046, .32, '#5c6046:.4', seg=12); B.rod('chest', (-.092, y, u+.12), (.092, y, u+.12), .010, .010, '#8a7a4a:.6', 6); T_ = [(-.12, y-.02, u-.36), (-.22, y-.06, u-.40), (-.24, .02, u-.38), (-.20, -.10, u-.30)]; [B.rod('chest', T_[i], T_[i+1], .013, .013, '#191815:.3', 7) for i in range(3)]
        manta(B, suya(B), 84, lambda t: (.150-.012*t, .036+.040*t), .012, '#24241f:.3', filas=6, cols=17, cloth=1); B.cyl('head', h+Vector((0, -.152, .100)), .027, .03, '#4a4a42:.4', (pi/2, 0, 0), 12); [B.cyl('head', h+Vector((s*.064, -.122, .082)), .026, .045, '#4a4a42:.4', (pi/2, 0, s*.7), 12) for s in (-1, 1)]; gafas_prot(B)
    def medic(B, J, p):
        e, c, z = mochila(B, J, p, (.32, .16, .40), rollo=False); y = c+.080+.056; cruz(B, 'chest', (0, y, z-.045), .15, 'y'); m = J['uaL']; cruz(B, 'uaL', (m.x+.080, m.y, m.z-.10), .075, 'x')
    def gren(B, J, p):
        mochila(B, J, p, (.29, .14, .34), rollo=False); u = J['uaL'].z
        for i in range(11): t = i/10; x = -.13+.27*t; z = u-.03-.30*t; y = frente(p, z-.02, z+.02, .16)+.030*(abs(x)/.14)**2; d = Vector((.6, 0, .8)); a = Vector((x, y-.022, z)); B.rod('chest', a-d*.030, a+d*.014, .0195, .0195, '#6d7050:.3', 8); B.rod('chest', a+d*.014, a+d*.038, .0195, .010, ('#b9953a:.6', '#8f9296:.6')[i % 2], 8)
    def at(B, J, p):
        u = J['uaL'].z; e = fondo(p.p, J['chest'].z-.1, J['chest'].z+.14); y = e+.098; z = u-.10; B.box('chest', (0, e+.016, u-.14), (.24, .03, .30), '#3b3b32', bevel=.008); q = (0, pi/2-.5, 0); d = Vector((math.cos(.5), 0, math.sin(.5))); B.cyl('chest', (0, y, z), .068, .82, '#4f5638:.3', q, 16); [B.cyl('chest', Vector((0, y, z))+d*s*.41, .088, .09, '#23231e:.25', q, 12) for s in (-1, 1)]; [B.cyl('chest', Vector((0, y, z))+d*s*.2, .071, .03, '#262620', q, 16) for s in (-1, 1)]; B.cyl('chest', Vector((0, y, z))-d*.30, .0695, .025, '#c9a93a:.3', q, 16)
    def sap(B, J, p):
        e, c, z = mochila(B, J, p, (.30, .15, .38), rollo=False); y = c+.14; h = J['head']; B.cyl('chest', (.09, y, z+.10), .015, .62, '#7d5a34:.2', (.05, .16, 0), 8); B.box('chest', (.138, y+.012, z+.44), (.15, .016, .19), '#3b3d3c:.6', (.05, .16, 0), .02); B.cyl('chest', (-.10, y, z+.10), .012, .58, '#2c2c28:.4', (.05, -.10, 0), 8); B.cyl('chest', (-.075, y+.01, z-.22), .105, .026, '#3f4a34:.3', (pi/2-.1, 0, 0), 18)
        [B.box('chest', (-.05+.05*i, y, z-.02), (.042, .05, .13), '#a5432e:.25', bevel=.006) for i in range(3)]; B.cyl('spine', (.180, -.03, J['uaL'].z-.36), .055, .06, '#c9b23a:.3', (0, pi/2, 0), 14)
    yield T('rifle', '01', 'm4', lambda B, J, p: mochila(B, J, p, (.29, .13, .34), rollo=False)); yield T('mg', '04', 'm240', mg); yield T('sniper', '03', 'm24', sniper); yield T('flame', '04', 'flam', flame); yield T('medic', '01', 'm4', medic); yield T('gren', '03', 'mgl', gren); yield T('at', '01', 'jav', at); yield T('sap', '04', 'm4', sap)
def cruz(B, b, c, t, e):
    """Cruz roja sobre fondo blanco."""
    q = (lambda a, h, d: (a, d, h)) if e == 'y' else (lambda a, h, d: (d, a, h)); c = Vector(c); B.box(b, c, q(t*1.25, t*1.25, .008), '#dcd8cb:.12', bevel=0); [B.box(b, c+Vector(q(0, 0, .005)), q(*w, .006), '#a3201c:.15', bevel=0) for w in ((t, t*.32), (t*.32, t))]
def gafas_prot(B, aro='#1c1b18:.3', cristal='#2b3236:.95'): manta(B, suya(B), 62, lambda t: (.196-.004*t, .146+.008*t), .012, aro, filas=4, cols=15, cloth=1); manta(B, suya(B), 50, lambda t: (.190-.003*t, .153+.006*t), .016, cristal, filas=3, cols=13, cloth=1)

def f_refugio(lam):
    """El operador, los mineros, la científica y la gente del refugio."""
    lam.piel = (.80, .62, .51); E = dict(op=(), miner=(.98, 1, .98), sci=(.97, 1, .98), civ=(.98, 1, .98)); p = Persona('Military_Male_04', esqueleto(skeleton())); K = {}
    for m, w, h in (('body', 1024, 1024), ('equipment', 1024, 512), ('helmet', 512, 512)): s = Paño(p, m, w, h).mapa(RANGER, color=.5).polvo(.25).mugre(.3).cierra(); lam.pon('op_'+m, s.c, s.piel, s.n, s.g); K[m] = s
    s = K['body']; lam.pon('acu', *s.trozo(.02, .06, .25, .29, 192)); lam.tela['acu'] = .235; lam.pon('molle', *s.trozo(.425, .14, .575, .29, 128)); lam.tela['molle'] = .15
    def paño(k, av, esq, piel, w=1024, mats=(), **o):
        p = Persona(av, esqueleto(skeleton(*esq))); s = Paño(p, 'body', w, w); s.busca_piel(piel).tono(lam.piel); o.get('f', lambda s: 0)(s); s.sol(o.get('sol', .6), len(k)).polvo(o.get('polvo', .6), sem=len(k)).barro(o.get('barro', .6), sem=len(k)+4).mugre(o.get('mugre', .5), sem=len(k)+8).cierra(); lam.pon(k, s.c, s.piel, s.n, s.g)
        for m, l, g in mats: q = Paño(p, m, l, l); g and g(q); q.polvo(.5).mugre(.6).cierra(); lam.pon(k+'_'+m, q.c, None, q.n, q.g)
        return s
    paño('miner', 'Construction_Male_04', E['miner'], ('mano', 'antebrazo', 'cuello'), mats=(('helmet', 256, lambda q: q.tine(np.ones((q.h, q.w)), '#d9a520')), ('tools', 512, None)), mugre=1.1, polvo=1., f=lambda s: s.mezcla(fbm(s.Q, 7., 3)*.35, hexa('#16130f')))
    paño('sci', 'Medical_Female_02', E['sci'], ('mano', 'cuello'), mats=(('stetoskop', 128, None),), polvo=.25, barro=.25, mugre=.35, sol=.2)
    civ = paño('civ', 'Male_Adult_02', E['civ'], ('mano', 'cuello'), f=lambda s: s.tine((0, 1), '#74372f').rotos([('faL', .07), ('shR', .08)], 3) is None); funda_tela(lam, 'lona', civ, (.30, .12, .70, .45), '#6a5a3a'); funda_tela(lam, 'lona2', civ, (.32, .12, .68, .45), '#4f5a44', .2, 128)
    paño('civ2', 'Female_Adult_14', E['civ'], ('mano', 'cuello'), f=lambda s: s.tine((0, 1), '#5d7a62').rotos([('shL', .07), ('faR', .06)], 5) is None)
    for h in ('hacha', 'pala', 'pico'): lamina_arma(he(h)[0], lam, 'h_'+h, 256)
    def op(B, J, p):
        h = J['head']; P = lambda x, y, z: h+Vector((x, y, z)); mochila(B, J, p, (.26, .11, .32), rollo=False, bolsos=False); manta(B, suya(B), 128, lambda t: (.150-.02*t, .022), .005, '#23241f:.1', filas=7, cols=23, cloth=1); a = -.215
        [B.cyl('head', P(x, a, .186+.008*(1-abs(x)*12)), .0205, .080, '#1c1d1a:.35', (pi/2, 0, -x*2.2), 12) for x in (-.066, -.024, .024, .066)]; [B.cyl('head', P(x*1.10, a-.042, .186), .0165, .006, '#56e08a:.9', (pi/2, 0, -x*2.2), 12) for x in (-.066, -.024, .024, .066)]; B.box('head', P(0, a+.035, .228), (.05, .035, .05), '#1c1d1a:.35', bevel=.004); B.box('head', P(0, -.165, .262), (.035, .05, .035), '#1c1d1a:.35', bevel=.004); [B.cyl('chest', (s*.135, frente(p, J['uaL'].z-.14, J['uaL'].z-.06, .15)-.012, J['uaL'].z-.10), .022, .09, '#4a4d42:.4', seg=10) for s in (-1, 1)]
    def miner(B, J, p): h = J['head']; B.box('head', h+Vector((0, -.150, .262)), (.052, .035, .045), '#2a2a26:.4', bevel=.006); B.cyl('head', h+Vector((0, -.170, .262)), .019, .012, '#fff6c8:.9', (pi/2, 0, 0), 12); u = J['uaL'].z; B.box('root', (.02, fondo(p.p, .95, 1.06)+.035, J['root'].z+.06), (.13, .05, .11), '#33352f:.4', bevel=.01); T_ = [(.06, .16, u-.40), (.09, .165, u-.10), (.07, .13, u+.10), (.03, .125, u+.21)]; [B.rod('chest', T_[i], T_[i+1], .006, .006, '#191815:.3', 5) for i in range(3)]
    def sci(B, J, p): gafas(B, '#22262a:.6'); g = J['gun']; B.box('gun', g+Vector((0, -.2, .0)), (.19, .26, .012), '#17191b:.5', bevel=.003); B.box('gun', g+Vector((0, -.2, .0066)), (.17, .235, .002), '#7fe6ee:.9', bevel=0)
    def civ_(col, m): return lambda B, J, p: mochilon(B, J, p, 'lona', 'lona2', m)
    yield lambda: viste('s_op', 's_op', lam, 'Military_Male_04', {m: 'op_'+m for m in K}, arma=ar('hk416'), extra=op)
    yield lambda: viste('c_miner', 'c_miner', lam, 'Construction_Male_04', {'body': 'miner', 'helmet': 'miner_helmet', 'tools': 'miner_tools'}, E['miner'], he('pico'), 'melee', miner)
    yield lambda: viste('c_sci', 'c_sci', lam, 'Medical_Female_02', {'body': 'sci', 'stetoskop': 'sci_stetoskop'}, E['sci'], None, 'plana', sci)
    yield lambda: viste('c_civ', 'c_civ', lam, 'Male_Adult_02', {'body': 'civ'}, E['civ'], he('hacha'), 'melee', civ_('#8a6d34:.08', '#6d3a32:.08'))
    yield lambda: viste('c_civ2', 'c_civ2', lam, 'Female_Adult_14', {'body': 'civ2'}, E['civ'], he('pala'), 'melee', civ_('#8a3a30:.08', '#8f8a70:.08'))

def f_vivos(lam):
    """El superviviente y la superviviente que maneja cada jugador, con lo que lleven en la mano."""
    lam.piel = (.80, .62, .51); K = {}
    for k, av, esq, piel, f in (('v', 'Wood_Male_01', (), ('mano', 'antebrazo', 'cuello'), lambda s: (s.tine((0, 1), '#a49b86', 1, .9), s.rotos([('shL', .09), ('faR', .06)], 2))), ('w', 'Female_Adult_13', (.965, 1, .92), ('brazo', 'cuello'), lambda s: (s.tine((0,), '#aaa08a', .85, .9), s.rotos([('shR', .09), ((.07, .78, .08), .06)], 7)))):
        p = Persona(av, esqueleto(skeleton(*esq))); s = Paño(p, 'body', 1024, 1024).busca_piel(piel).tono(lam.piel); f(s); s.sol(.7, 3).polvo(.7, sem=4).barro(.7, sem=6).mugre(.55, sem=8).cierra(); lam.pon(k, s.c, s.piel, s.n, s.g); K[k] = s
    z = (.40, .20, .60, .40); funda_tela(lam, 'lona', K['v'], z, '#5c5136'); funda_tela(lam, 'lona2', K['v'], z, '#6d6142', .2, 128); funda_tela(lam, 'gorro', K['v'], z, '#3b3e37', .1, 128); lamina_arma(he('bate')[0], lam, 'h_bate', 256)
    def extra(w):
        def f(B, J, p):
            mochilon(B, J, p, 'lona', 'lona2', '#7c3f34:.08', tam=(.28, .16, .36)); cinto(B, J, p); rodilleras(B, J, p, 'lona2')
            if w: manta(B, suya(B, True), 180, lambda t: (.246-.050*t, .216-.060*t), .003, '#8e2f26:.08', filas=3, cols=24, vuelta=True, cloth=1)
            else: f = curva((0, .205), (50, .192), (85, .150), (120, .140), (180, .122)); casco(B, 'gorro', f, (.101, .118, .124, .122), .180, cloth=1); A = [i*2*pi/26 for i in range(26)]; g_ = lambda a, k, d: (math.sin(a)*.101*k, f(a)+d, math.cos(a)*(.118 if math.cos(a) > 0 else .124)*k-.005); rejilla(B, 'head', [[g_(a, k, d) for a in A] for k, d in ((1.0, .040), (1.085, .036), (1.10, .004), (1.0, -.003))], 'gorro', 1, True)
        return f
    for b, av, esq in (('v', 'Wood_Male_01', ()), ('w', 'Female_Adult_13', (.965, 1, .92))):
        for k, a, m in (('mano', None, 'suelta'), ('palo', 'bate', 'util'), ('pist', 'm9', 'pist'), ('fusil', 'rem', 'guarda')): yield lambda b=b, av=av, esq=esq, k=k, a=a, m=m: viste(f'{b}_{k}', f'{b}_{k}', lam, av, {'body': b}, esq, he('bate') if a == 'bate' else ar(a) if a else None, m, extra(b == 'w'))

def f_bandidos(lam):
    """Saqueadores y guerrilla: ropa de calle, cuero y lona, chalecos hechos en casa y armas del Este."""
    lam.piel = (.80, .62, .51); K = {}; G = (1., 1, 1.02)
    for i, (k, av, piel, f) in enumerate((('cuero', 'Construction_Male_02', ('mano', 'cuello'), lambda s: (s.tine((0, 1), '#4b3626', 1, 1.1), s.tine((2,), '#44423a'))), ('lena', 'Male_Adult_11', ('mano', 'antebrazo', 'cuello'), lambda s: (s.tine((0, 1), '#5e5b42', 1, .8), s.tine((2,), '#3f3c36'))), ('mono', 'Gardener_Male_01', (), lambda s: s.tine((0, 1, 2), '#544d38', 1, .9)), ('azul', 'Male_Adult_06', ('mano', 'cuello'), lambda s: (s.tine((0, 1), '#3f4850', 1, .9), s.tine((2,), '#4a4334'))))):
        p = Persona(av, esqueleto(skeleton(1.0, 1, 1.02))); s = Paño(p, 'body', 1024, 1024)
        if piel: s.busca_piel(piel).tono(lam.piel)
        f(s); s.rotos([('shL', .10), ('faR', .08), ((.07, .75, .08), .07)][i % 2:], i+11); s.sol(.8, i).polvo(.9, sem=i).barro(.8, sem=i+4).mugre(.9, sem=i+8).cierra(); lam.pon(k, s.c, s.piel, s.n, s.g); K[k] = s
    z = (.40, .20, .60, .40); q = K['azul']; funda_tela(lam, 'lona', q, z, '#55503a'); funda_tela(lam, 'lona2', q, z, '#5f4f38', .2, 128); funda_tela(lam, 'negra', q, z, '#2f2d29', .2, 128); funda_tela(lam, 'rojo', q, z, '#86201a', .16, 128); funda_tela(lam, 'ocre', q, z, '#946a2a', .16, 128); funda_tela(lam, 'verde', q, z, '#4f4c30', .16, 128); lamina_arma(ar('caza')[0], lam, 'caza', 512)
    def comun(tela, pan, corr='#2b241b:.2', **o):
        def f(B, J, p): mascara(B, pan); pechera(B, J, p, tela, corr, **o); cinto(B, J, p); rodilleras(B, J, p, 'lona2')
        return f
    def gun(B, J, p):
        comun('lona', 'rojo')(B, J, p); mochila(B, J, p, (.27, .13, .32), tela='lona2', molle='lona', rollo=False, bolsos=False); a = J['uaL']; [B.bulto('uaL', a+Vector((.060-.004*i, 0, .030-.055*i)), (.060, .16-.012*i, .070), '#4a4540:.5', n=2, rot=(0, .42-.16*i, 0)) for i in range(3)]; [B.sph('uaL', a+Vector((.092, y, .045)), .010, '#b8ab8c:.6', hard=True, sub=1) for y in (-.05, 0, .05)]
    def rpg(B, J, p):
        comun('negra', 'ocre', n=3)(B, J, p); u = J['uaL'].z; e = fondo(p.p, 1.1, 1.4); B.bulto('chest', (0, e+.05, u-.24), (.26, .10, .28), 'lona2')
        for x in (-.075, .075): B.cyl('chest', (x, e+.055, u-.06), .040, .46, '#4d5038:.3', (.06, 0, 0), 12); B.cyl('chest', (x, e+.040, u+.24), .044, .15, '#5a5f3a:.35', (.06, 0, 0), 12, .030); B.cyl('chest', (x, e+.030, u+.38), .030, .14, '#5a5f3a:.35', (.06, 0, 0), 12, .006)
    def mg(B, J, p): comun('lona', 'rojo', n=3)(B, J, p); bandolera(B, J, p); bandolera(B, J, p, signo=-1); casco(B, '#4c4d3c:.3', curva((0, .222), (45, .212), (75, .165), (110, .150), (180, .140)), (.112, .130, .134, .126), cols=28); mochila(B, J, p, (.31, .17, .38), tela='lona2', molle='negra')
    def snip(B, J, p):
        mascara(B, 'verde'); cinto(B, J, p); h = J['head']; flecos(B, p, 200, ['#7a6a42', '#6b6a42', '#85774f', '#4f4a30'], .11); f = curva((0, .200), (50, .190), (85, .140), (120, .070), (180, .040)); casco(B, 'verde', f, (.112, .122, .140, .134), .176, cloth=1, cols=26, filas=8); r = B.r
        for i in range(70): a = r.uniform(.5, 5.78); w = r.uniform(.25, 1.5); trozos(B, 'head', [h+Vector((math.sin(a)*math.sin(w)*.120, -math.cos(a)*math.sin(w)*.140+.008, .176+math.cos(w)*.138))], ['#7a6a42', '#6b6a42', '#85774f', '#4f4a30'], .095, .019, (math.sin(a)*.4, -math.cos(a)*.4, -.9))
    def sap(B, J, p):
        comun('negra', '#a04528:.1', n=3)(B, J, p); u = J['uaL'].z; y = frente(p, u-.16, u-.06, .10); [B.cyl('chest', (-.10+.05*k, y-.030+.02*abs(k-2), u-.10), .021, .15, ('#a5432e:.25', '#8d7a4a:.2')[k % 2], seg=10) for k in range(5)]; W_ = [(-.10, y-.055, u-.02), (-.02, y-.075, u+.01), (.05, y-.060, u-.02), (.10, y-.050, u-.03)]; [B.rod('chest', W_[i], W_[i+1], .0035, .0035, ('#d8c23a', '#c43a2a', '#2a5fa0')[i]+':.3', 5) for i in range(3)]; B.box('chest', (.03, y-.055, u-.10), (.06, .018, .05), '#2b2b26:.4', bevel=.004)
        mochila(B, J, p, (.30, .16, .36), tela='lona2', molle='lona', rollo=False); f = curva((0, .212), (60, .195), (100, .165), (180, .140)); casco(B, 'negra', f, (.104, .120, .126, .124), .180, cloth=1, cols=26); gafas_prot(B)
    Y = lambda n, k, av, a, ex, e=G: lambda: viste('b_'+n, 'b_'+n, lam, av, {'body': k}, e, ar(a), 'guarda', ex)
    yield Y('gun', 'cuero', 'Construction_Male_02', 'akm', gun, (1.02, 1, 1.04)); yield Y('rpg', 'lena', 'Male_Adult_11', 'rpg', rpg, (1.02, 1, 1.04)); yield Y('mg', 'mono', 'Gardener_Male_01', 'pkm', mg); yield Y('snip', 'lena', 'Male_Adult_11', 'caza', snip); yield Y('sap', 'azul', 'Male_Adult_06', 'aks', sap)

# ---------- infectados ----------
H1 = [((.10, 1.16, .11), .085), ((-.16, 1.40, .04), .06), ((-.10, .72, .07), .07)]; H2 = [((-.09, 1.24, .11), .10), ((.20, 1.18, .02), .05), ((.11, .60, .05), .07)]; H3 = [((.0, 1.08, .13), .11), ((.13, 1.42, .06), .06), ((-.12, .45, .05), .06)]; H4 = [((.06, 1.33, .11), .075), ((-.22, 1.2, .0), .055), ((.10, .84, .09), .08)]
def zombi(lam, k, av, esq, piel, tipo, sem, her, w=1024, cual=None, antes=None, mats=(), ropa=1., babero=1., mueve=None, **per):
    Jb = skeleton(**dict(zip(('H', 'arm', 'wide', 'leg'), esq))); mueve and mueve(Jb); p = Persona(av, esqueleto(Jb), manos=MANO['garra'], **per); s = Paño(p, 'body', w, w)
    if piel: s.busca_piel(piel, cual)
    s.tono(lam.piel); antes and antes(s); infecta(s, lam.piel, sem, her, ropa=ropa, babero=babero).cierra(); lam.pon(k, s.c, s.piel, s.n, s.g)
    for m, a, b in mats: q = Paño(p, m, a, b); infecta(q, lam.piel, sem+3, her, ropa=ropa).cierra(); lam.pon(k+'_'+m, q.c, None, q.n, q.g)
    return s
def jirones(p, n, col, zonas=('spine', 'chest', 'faL', 'faR', 'shL', 'shR'), l=.09): return lambda B, J, p: flecos(B, p, n, col, l, zonas)
def tripas(B, J, c, n=9, r=.013):
    """Lo que cuelga de un vientre abierto."""
    q = B.r; a = Vector(c); P = [a+Vector((math.sin(i*1.9)*.045, -.012-.010*(i % 3), -.026*i+.03*(i % 2))) for i in range(n)]; [B.rod('spine', P[i], P[i+1], r*q.uniform(.8, 1.2), r*q.uniform(.8, 1.2), '#6e2f2c:.75', 7) for i in range(n-1)]
VARON = [('Business_Male_04', ('mano', 'cuello'), H1, None), ('Business_Male_07', ('mano', 'cuello'), H2, None), ('Male_Adult_09', ('brazo', 'cuello'), H3, None), ('Police_Male_04', ('brazo', 'cuello'), H4, None)]; VARON2 = [('Medical_Male_04', ('brazo', 'cuello'), H1, None), ('Construction_Male_07', ('mano', 'cuello'), H3, None)]
def varones(lam, L, i0):
    lam.piel = (.60, .57, .46); C_ = ['#5d5a52', '#77756c', '#25252a', '#1c1d1f', '#2c5a4a', '#3a4a5c']
    for i, (av, z, her, cual) in enumerate(L, i0): zombi(lam, f'm{i}', av, (), z, 'z_man', i*7+1, her, cual=cual)
    for i, (av, z, her, _) in enumerate(L, i0): yield lambda i=i, av=av: viste('z_man'+(f'~{i}' if i else ''), 'z_man', lam, av, {'body': f'm{i}'}, (), None, 'garra', lambda B, J, p: (flecos(B, p, 10, [C_[i], '#3a1a16'], .08, ('spine', 'root', 'shL', 'shR')), i in (2, 5) and tripas(B, J, (0, frente(p, 1.03, 1.12), 1.08))), n=1500, brazo=.94, tronco=(.96, .94))
def f_zhombre(lam): yield from varones(lam, VARON, 0)
def f_zhombre2(lam):
    yield from varones(lam, VARON2, 4); per = dict(brazo=.80, pierna=.86, tronco=(.88, .82), mano=1.05); e = (1.0, 1.1, .92)
    zombi(lam, 'r0', 'Sports_Male_04', e, ('todo',), 'z_runner', 31, H2, **per); zombi(lam, 'r1', 'Sports_Male_01', e, ('todo',), 'z_runner', 37, H3, **per)
    for i, av in enumerate(('Sports_Male_04', 'Sports_Male_01')): yield lambda i=i, av=av: viste('z_runner'+('~1' if i else ''), 'z_runner', lam, av, {'body': f'r{i}'}, e, None, 'garra', lambda B, J, p: flecos(B, p, 10, ['#39424e', '#3a1a16'], .08, ('thL', 'thR', 'root')), n=1500, **per)
def f_ztropa(lam):
    """Los nuestros, caídos y vueltos a levantar: el mismo uniforme y el mismo chaleco, rotos y ensangrentados, sin casco ni arma."""
    lam.piel = (.60, .57, .46); L = [('Military_Male_01', ('mano', 'cuello'), H1), ('Military_Male_03', ('brazo', 'cuello'), H3)]
    for i, (av, z, her) in enumerate(L, 6):
        p = zombi(lam, f't{i}', av, (), z, 'z_man', i*7+1, her, cual=(.78, .52, .38) if i == 7 else None, antes=lambda s: s.mapa(OCP)).per; e = Paño(p, 'equipment', 1024, 512).mapa(OCP); infecta(e, lam.piel, i*5, her, ropa=1.).cierra(); lam.pon(f't{i}e', e.c, None, e.n, e.g)
    for i, (av, z, her) in enumerate(L, 6): yield lambda i=i, av=av: viste(f'z_man~{i}', 'z_man', lam, av, {'body': f't{i}', 'equipment': f't{i}e'}, (), None, 'garra', lambda B, J, p: (flecos(B, p, 14, ['#6b6448', '#4a4630', '#3a1a16'], .09, ('spine', 'root', 'faL', 'faR', 'thL', 'thR')), i == 6 and tripas(B, J, (0, frente(p, 1.0, 1.08), 1.03))), n=1700, brazo=.94, tronco=(.96, .94))
def f_zmujer(lam):
    lam.piel = (.64, .60, .50); e = (.95, 1, .88); per = dict(brazo=.92, tronco=(.96, .94), pierna=.94); L = [('Female_Adult_01', ('mano', 'antebrazo', 'cuello'), H1), ('Female_Adult_08', ('brazo', 'cuello', 'pierna'), H2), ('Business_Female_03', ('mano', 'cuello', 'pantorrilla'), H3), ('Medical_Female_01', ('brazo', 'cuello', 'pantorrilla'), H4)]; C_ = ['#8f6a6a', '#5a5a58', '#4a3a30', '#b5b2a4']
    for i, (av, z, her) in enumerate(L): zombi(lam, f'f{i}', av, e, z, 'z_woman', i*7+3, her, **per)
    for i, (av, z, her) in enumerate(L): yield lambda i=i, av=av: viste('z_woman'+(f'~{i}' if i else ''), 'z_woman', lam, av, {'body': f'f{i}'}, e, None, 'garra', lambda B, J, p: flecos(B, p, 8, [C_[i], '#3a1a16'], .07, ('spine', 'root')), n=1450, **per)
def f_zraros(lam):
    """El hinchado y el que grita. El bruto es una criatura (f_zbruto)."""
    lam.piel = (.60, .56, .44); r = np.random.default_rng(4); eb = (1.12, 1.0, 1.35); es = (1.22, 1.35, .85, 1.08)
    def panza(s, p):
        """Vientre inflado a punto de reventar."""
        c = s.J['spine']+np.array([0, .12, .05]); w = s.w[:, [IH['root'], IH['spine'], IH['chest']]].sum(1); d = (p-c)/[.27, .34, .25]; l = np.linalg.norm(d, axis=1, keepdims=True); f = ss(1.7, .5, l[:, 0])*w; q = c+d/np.maximum(l, 1e-6)*[.33, .36, .36]*np.clip(l, .92, 1.6); return p*(1-f[:, None])+q*f[:, None]
    pb = dict(brazo=1.32, pierna=1.30, tronco=(1.30, 1.45), mano=1.12, panza=panza); ps = dict(brazo=.66, pierna=.72, tronco=(.74, .74), mano=1.18)
    zombi(lam, 'bloat', 'Business_Male_07', eb, ('mano', 'cuello'), 'z_bloat', 51, [((.12, 1.02, .34), .13), ((-.2, .9, .28), .09), ((.02, 1.3, .24), .08)], antes=lambda s: s.tine((0, 1), '#8a8468', .8), ropa=1.2, **pb); zombi(lam, 'scream', 'Medical_Female_01', es, ('brazo', 'cuello', 'pantorrilla'), 'z_scream', 61, H3, babero=1.4, **ps)
    def bloat(B, J, p):
        c = p.J['spine']+np.array([0, .12, .05]); q = B.r
        for _ in range(34): a, u = q.uniform(-2.2, 2.2), q.uniform(-.75, .95); k = math.sqrt(1-u*u*.8); R = q.uniform(.022, .062); B.sph('spine', (math.sin(a)*.335*k, -(c[2]+math.cos(a)*.355*k)*.98, c[1]+u*.34), R, q.choice(['#a8923c:.8', '#94984a:.8', '#7d4a34:.7', '#8f8a52:.6']), sub=2, cloth=1, hard=True)
        flecos(B, p, 18, ['#6a6450', '#3a1a16'], .08, ('chest', 'spine'))
    def scream(B, J, p):
        flecos(B, p, 26, ['#8f8878', '#5a2f2c', '#3a1a16'], .07, ('spine', 'root', 'chest'))
        for k in 'LR':   # uñas como cuchillas en la punta de cada dedo
            for i in '1234': o = p.T[k+f' Finger{i}2']; a = p.Q[k+f' Finger{i}2']; b = p.Q[k+f' Finger{i}1']; t = o[0]@(a+(a-b)*1.0)+o[1]; d = uni(o[0]@(a-b)); d = uni(d+np.array([0, -.35, .15])); q = lambda v: Vector((v[0], -v[2], v[1])); B.rod('fa'+k, q(t), q(t+d*.09), .0085, .0065, '#3a1a16:.6', 6); B.rod('fa'+k, q(t+d*.09), q(t+d*.21+np.array([0, -.02, 0])), .0065, .001, '#2a1210:.7', 6)
    yield lambda: viste('z_bloat', 'z_bloat', lam, 'Business_Male_07', {'body': 'bloat'}, eb, None, 'garra', bloat, n=1650, **pb); yield lambda: viste('z_scream', 'z_scream', lam, 'Medical_Female_01', {'body': 'scream'}, es, None, 'garra', scream, n=1550, **ps)
def trapo(z, G, s, lam):
    """Jirones de tela atados a la cintura."""
    P, W = z['P'], z['W']; b = W[:, [IH[q] for q in ('uaL', 'faL', 'uaR', 'faR')]].sum(1) < .2; Q = P[b]; na, nf = 44, 9; r = np.random.default_rng(3); y0 = G['root'][1]+.07*s; c = Q[np.abs(Q[:, 1]-y0) < .03*s][:, 2]; zc = (np.percentile(c, 2)+np.percentile(c, 98))/2; A = np.arange(na)/na*2*math.pi; d = [.05+.24*abs(math.cos(a))**1.5+r.uniform(-.045, .045) for a in A]; an = np.arctan2(Q[:, 0], Q[:, 2]-zc); ra = np.hypot(Q[:, 0], Q[:, 2]-zc); R = np.zeros((nf, na)); Y = np.zeros((nf, na))
    for i in range(nf):
        for j, a in enumerate(A): Y[i, j] = y0-d[j]*s*(i/(nf-1)); m = (np.abs(Q[:, 1]-Y[i, j]) < .022*s) & (np.abs((an-a+math.pi) % (2*math.pi)-math.pi) < .13); R[i, j] = np.percentile(ra[m], 96) if m.sum() > 2 else 0
    for j in range(na):   # donde no hay cuerpo detrás, cae recto
        if not R[0, j]: R[0, j] = R[0][R[0] > 0].mean()
    R = np.maximum.accumulate(R, 0); R = np.minimum(R, .30*s); R = (np.roll(R, 1, 1)+2*R+np.roll(R, -1, 1))/4+(.012+.010*np.arange(nf)[:, None]/nf+.006*np.sin(A*9)*np.arange(nf)[:, None]/nf)*s; V = np.stack([np.sin(A)*R, Y, zc+np.cos(A)*R], -1).reshape(-1, 3); F, U = [], []
    for i in range(nf-1):
        for j in range(na):
            if i > 3 and r.random() < .10: continue
            k = (j+1) % na; q = [i*na+j, (i+1)*na+j, (i+1)*na+k, i*na+k]; u = [(j/na*3 % 1, 1-i/(nf-1)), (j/na*3 % 1, 1-(i+1)/(nf-1)), (j/na*3 % 1+3/na, 1-(i+1)/(nf-1)), (j/na*3 % 1+3/na, 1-i/(nf-1))]; F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; U += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
    t = np.repeat(np.arange(nf)/(nf-1), na); la = np.tile(np.sin(A), nf); w = np.zeros((len(V), NH)); f = .62*t*ss(.05, .5, np.abs(la)); w[:, IH['root']] = 1-f; w[np.arange(len(V)), np.where(la > 0, IH['thL'], IH['thR'])] += f
    if 'trapo' not in lam.m: g = np.stack(np.meshgrid(np.arange(192)/192*2, np.arange(192)/192*1.2), -1); q = np.dstack([g, np.zeros((192, 192))]); m = fbm(q, 3, 2); n = fbm(q*[1, .12, 1], 40, 5, 2)*.5+fbm(q*[.12, 1, 1], 40, 9, 2)*.5; c = hexa('#4a3a2c')*(.45+.9*m[..., None])*(.55+.9*n[..., None]); c = c*(1-ss(.52, .66, fbm(q, 2, 7))[..., None]*[.45, .82, .84]); lam.pon('trapo', c.astype(np.float32), None, None, np.full((192, 192), .10, np.float32))
    return Pieza(V, F, lam.uv('trapo', np.clip(np.array(U)*.96+.02, 0, 1)), w, 'ropa', 80)
def monstruo(lam, nombre, k, alto, base=None, n=2100, voxel=0):
    """Una criatura de monstruos.py como un personaje más. Las variantes (~1) se llevan al esqueleto de la primera para compartir movimientos."""
    G, s = monstruos.esqueleto(k, alto)
    if base: G = monstruos.esqueleto(*base)[0]
    z = monstruos.posa(k, G, s); m = monstruos.MON[k]; P, W = z['P'], z['W']; lam.pon(k, z['c']*m['luz']/KH*1.4, None, z['n'], z['g']); L = [Pieza(P, z['F'], lam.uv(k, z['UV']), W, 'ropa', 180)]
    if m.get('trapo'): L.append(trapo(z, G, s, lam))
    e = lambda q: (lambda f: (f, uni((lambda a: a-f*(a@f))(np.array([-1. if q == 'L' else 1., 0, 0])))))(uni(G['ha'+q]-G['fa'+q])); red = lambda v: [round(float(x), 4) for x in v]; meta = dict(palmas={q: [red(z['G']['pa'+q]), *map(red, e(q))] for q in 'LR'}, kp=[1, 1, 1], bicho=1, **({'patas': 1} if m.get('patas') else {})); print(nombre, k, 'alto', P[:, 1].max().round(2), 'ancho', np.ptp(P[:, 0]).round(2), flush=True); return nombre, nombre.split('~')[0], L, G, meta, dict(n=n, sin_cabeza=True, voxel=voxel, liso=True)
def f_zbruto(lam): lam.piel = (.6, .56, .44); yield lambda: monstruo(lam, 'z_brute', 'gigante', 2.95, n=2600, voxel=.028)
# en reserva: criaturas terminadas que de momento no salen en el juego (reserva/monstruos/LEEME.md)
def f_reserva1(lam): lam.piel = (.6, .56, .44); yield lambda: monstruo(lam, 'z_brute~1', 'mole', 2.95, ('gigante', 2.95), n=2400, voxel=.030); yield lambda: monstruo(lam, 'z_bloat', 'insecto', 1.9, n=2600)
def f_reserva2(lam):
    lam.piel = (.6, .56, .44); yield lambda: monstruo(lam, 'z_runner', 'pinchos', 1.92, n=2100); yield lambda: monstruo(lam, 'z_runner~1', 'manos', 1.98, ('pinchos', 1.92), n=2200, voxel=.016); yield lambda: monstruo(lam, 'z_scream', 'furia', 2.35, n=2500); yield lambda: monstruo(lam, 'z_scream~1', 'clavos', 2.3, ('furia', 2.35), n=2500)
FAMILIAS = dict(tropa=f_tropa, refugio=f_refugio, vivos=f_vivos, bandidos=f_bandidos, zhombre=f_zhombre, zhombre2=f_zhombre2, ztropa=f_ztropa, zmujer=f_zmujer, zraros=f_zraros, zbruto=f_zbruto, reserva1=f_reserva1, reserva2=f_reserva2)
if __name__ == '__main__':
    fam = sys.argv[1]; SALE = os.path.join(caras.RAIZ, 'reserva', 'monstruos', 'assets') if fam.startswith('reserva') else SALE; ROPA = os.path.join(SALE, 'ropa'); os.makedirs(ROPA, exist_ok=True); solo_ = sys.argv[2].split(',') if len(sys.argv) > 2 else None; reset(); lam = Lamina(1536 if fam == 'zbruto' else 2048); lam.nombre = fam; R = []
    for t in FAMILIAS[fam](lam):
        r = t()
        if solo_ is None or r[0] in solo_: R.append(r)
    lam.cierra(); lam.guarda(f'{ROPA}/{fam}')
    for nombre, tipo, L, J, meta, o in R: escribe_cerca(nombre, L, lam, meta); escribe_lejos(nombre, L, lam, J, tipo, meta, **o)
