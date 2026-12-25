"""Infectados especiales: criaturas de Sketchfab (licencia CC BY; autores en docs/CREDITOS.md) llevadas al esqueleto y a los movimientos del juego.
Cada una se simplifica, se le abre una lámina nueva donde se cuece el color y el relieve del original, se le pone hueso y se lleva a la postura de reposo.
MONSTRUOS = carpeta con un subdirectorio por criatura (glTF).
Uso: MONSTRUOS=… python tools/blender/monstruos.py cuece gigante [mole…]   (una vez por criatura; se guarda al lado)
     MONSTRUOS=… python tools/blender/ropa.py zbruto && python tools/movimiento/anima.py z_brute
En el juego sale el gigante (el bruto). Las otras seis esperan terminadas en reserva/monstruos (familias reserva1 y reserva2).
Ejes: x a la izquierda de la criatura, y arriba, z al frente; el original se lleva a un metro de alto con los pies en 0."""
import os, sys, glob, json, math
import numpy as np, cv2
from scipy import spatial, ndimage
D = os.environ.get('MONSTRUOS', ''); pi = math.pi
HUESOS = ['root', 'spine', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'gun', 'jaw']; IH = {b: i for i, b in enumerate(HUESOS)}
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1)); uni = lambda v: v/(np.linalg.norm(v)+1e-12); lin = lambda c: np.where(np.asarray(c) <= .04045, np.asarray(c)/12.92, ((np.asarray(c)+.055)/1.055)**2.4)

# Dónde caen las articulaciones en el original. Dos números: (x, y), y la profundidad se mide en la malla. tris: detalle de cerca; px: lado de su lámina; luz: aclara u oscurece; endereza y mira: grados que se levantan el pecho y la cabeza en reposo, porque los movimientos ya encorvan
MON = {
    'gigante': dict(tris=13000, px=1536, luz=.80, endereza=16, mira=22, J=dict(root=(0, .47, -.10), spine=(0, .52, -.08), chest=(0, .63, -.05), head=(.01, .83, .11), jaw=(.01, .845, .145), uaL=(.215, .755, -.01), faL=(.335, .585, -.02), haL=(.43, .43, .03), uaR=(-.215, .755, -.01), faR=(-.335, .585, -.01), haR=(-.425, .44, .03),
        thL=(.105, .44, -.12), shL=(.20, .26, -.08), ftL=(.205, .10, -.17), thR=(-.105, .44, -.11), shR=(-.20, .26, .0), ftR=(-.215, .10, -.01)), boca=(.815, .17)),
    'mole': dict(tris=9990, px=1024, luz=.62, endereza=10, mira=20, J=dict(root=(0, .47, -.10), spine=(0, .53, -.10), chest=(0, .66, -.09), head=(0, .89, .055), jaw=(0, .875, .10), uaL=(.21, .82, -.03), faL=(.355, .625, -.05), haL=(.455, .43, .07), uaR=(-.21, .82, -.03), faR=(-.355, .625, -.05), haR=(-.455, .43, .07),
        thL=(.095, .45, -.09), shL=(.20, .28, .02), ftL=(.24, .09, -.12), thR=(-.095, .45, -.09), shR=(-.20, .28, .02), ftR=(-.24, .09, -.12)), boca=(.86, .12)),
    'insecto': dict(forma='AABB', tris=11000, px=1024, luz=1.15, bloque=1, endereza=22, mira=26, patas=1, J=dict(root=(0, .34, -.02), spine=(0, .42, -.02), chest=(0, .60, -.02), head=(0, .76, .12), jaw=(0, .75, .19), uaL=(.29, .73, -.04), faL=(.42, .50, .02), haL=(.50, .36, .14), uaR=(-.29, .73, -.04), faR=(-.42, .50, .02), haR=(-.50, .36, .14),
        thL=(.24, .31, 0), shL=(.29, .18, 0), ftL=(.33, .06, 0), thR=(-.24, .31, 0), shR=(-.29, .18, 0), ftR=(-.33, .06, 0)), boca=(.735, .20)),
    'furia': dict(tris=10000, px=1024, luz=1.45, endereza=14, mira=18, J=dict(root=(.01, .56, -.09), spine=(.01, .61, -.07), chest=(.01, .70, -.03), head=(.015, .87, .035), jaw=(.02, .875, .085), uaL=(.135, .81, -.01), faL=(.195, .645), haL=(.255, .475), uaR=(-.125, .82, -.01), faR=(-.205, .65), haR=(-.265, .50),
        thL=(.085, .52, -.07), shL=(.150, .345), ftL=(.185, .165), thR=(-.075, .52, -.07), shR=(-.165, .33), ftR=(-.150, .165)), boca=(.875, .10)),
    'manos': dict(tris=10000, px=1024, luz=.85, endereza=12, mira=14, espejo='L', J=dict(root=(-.01, .48, -.09), spine=(-.01, .54, -.08), chest=(-.015, .63, -.07), head=(-.03, .76, -.04), jaw=(-.03, .78, .02), uaL=(.115, .705, -.05), faL=(.185, .545), haL=(.245, .675), uaR=(-.135, .705, -.05), faR=(-.17, .56, -.03), haR=(-.235, .66, .08),
        thL=(.07, .45, -.08), shL=(.140, .305), ftL=(.200, .10), thR=(-.09, .45, -.08), shR=(-.175, .315), ftR=(-.105, .11)), boca=None),
    'clavos': dict(tris=10000, px=1024, luz=.62, endereza=14, mira=20, J=dict(root=(.01, .55, -.01), spine=(.01, .60, 0), chest=(.01, .68, 0), head=(.01, .835, .065), jaw=(.01, .86, .10), uaL=(.105, .785, .0), faL=(.137, .64), haL=(.165, .505), uaR=(-.105, .785, .0), faR=(-.137, .64), haR=(-.165, .505),
        thL=(.045, .52, .015), shL=(.045, .29, .03), ftL=(.030, .07, .0), thR=(-.040, .52, .015), shR=(-.045, .30, .03), ftR=(-.040, .07, .0)), boca=(.845, .115)),
    'pinchos': dict(tris=11000, px=1024, luz=.70, endereza=20, mira=26, trapo=1, rig=1, boca=(.795, .15)),
}

def crudo(k):
    """glTF → puntos, caras, uv y texturas. De perfil se giran para que miren al frente."""
    f = f'{D}/{k}.crudo.npz'
    if not os.path.exists(f):
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{D}/{k}/*.gltf')[0]); dg = bpy.context.evaluated_depsgraph_get(); P, F, UV, o, H = [], [], [], 0, {}; ej = lambda p: (p.x, p.z, -p.y)
        for ob in bpy.data.objects:
            if ob.type == 'ARMATURE': H = {b.name.rsplit('_', 1)[0]: ej(ob.matrix_world@b.head) for b in ob.pose.bones}
            if ob.type != 'MESH' or not ob.material_slots: continue
            me = ob.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); P += [ej(ob.matrix_world@v.co) for v in me.vertices]; uv = me.uv_layers.active.data; F += [[v+o for v in t.vertices] for t in me.loop_triangles]; UV += [[uv[l].uv[:] for l in t.loops] for t in me.loop_triangles]; o += len(me.vertices)
        P = np.array(P); B = np.array(list(H.values())).reshape(-1, 3)
        if k in ('insecto', 'furia'): P = np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1)
        h = np.ptp(P[:, 1]); c = (P.max(0)+P.min(0))/2; c[1] = P[:, 1].min(); np.savez_compressed(f, P=(P-c)/h, F=np.array(F), UV=np.array(UV), hn=np.array(list(H)), hp=(B-c)/h)
    z = np.load(f); return z['P'], z['F'], z['UV'], dict(zip([str(a) for a in z['hn']], z['hp']))
def textura(k, que, gris=False):
    from PIL import Image
    f = [f for f in glob.glob(f'{D}/{k}/textures/*') if que in f]; return np.asarray(Image.open(f[0]).convert('RGB')).astype(np.float32)/255 if f else None
def toma(T, uv):
    h, w = T.shape[:2]; u = uv-np.floor(uv); n = len(u); a = -(-n//4096); X = np.zeros((2, a*4096), np.float32); X[0, :n] = u[:, 0]*w-.5; X[1, :n] = (1-u[:, 1])*h-.5; return cv2.remap(T, X[0].reshape(a, 4096), X[1].reshape(a, 4096), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP).reshape(a*4096, -1)[:n]
def normales(P, F): t = P[F]; n = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); N = np.zeros_like(P); [np.add.at(N, F[:, i], n) for i in range(3)]; return N/(np.linalg.norm(N, axis=1, keepdims=True)+1e-14), n/(np.linalg.norm(n, axis=1, keepdims=True)+1e-14), np.linalg.norm(n, axis=1)/2
def suelda(P, F, UV=None):
    _, a, i = np.unique(np.round(P, 6), axis=0, return_index=True, return_inverse=True); F = i.ravel()[F]; q = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); return P[a], F[q], None if UV is None else UV[q]

def malla_bpy(P, F, n='m'): import bpy; me = bpy.data.meshes.new(n); me.from_pydata(P.tolist(), [], F.tolist()); me.update(); ob = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; [o.select_set(o == ob) for o in bpy.data.objects]; return ob
def saca(ob): import bpy; me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); return np.array([v.co[:] for v in me.vertices]), np.array([t.vertices[:] for t in me.loop_triangles])
def simplifica(P, F, n, voxel=0):
    import bpy
    ob = malla_bpy(P, F)
    if voxel: m = ob.modifiers.new('v', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; P2, F2 = saca(ob); bpy.data.objects.remove(ob); return simplifica(P2, F2, n)
    if len(F) > n: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = n/len(F); m.use_collapse_triangulate = True
    r = saca(ob); bpy.data.objects.remove(ob); return r
def abre(P, F, forma='CONCAVE'):
    """Lámina nueva para la malla simplificada."""
    import bpy
    ob = malla_bpy(P, F); ob.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0012, area_weight=0, correct_aspect=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0012, rotate=True, margin_method='FRACTION', shape_method=forma); bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data; u = np.zeros(len(me.loops)*2, 'f'); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2).astype(float); me.calc_loop_triangles(); F2 = np.array([t.vertices[:] for t in me.loop_triangles]); U = u[np.array([t.loops[:] for t in me.loop_triangles])]; bpy.data.objects.remove(ob); return F2, U
def cuece(k):
    """Color, relieve y brillo del original pasados a la lámina nueva."""
    m = MON[k]; P, F, UV, H = crudo(k); T = textura(k, 'baseColor'); TN = textura(k, '_normal'); TR = textura(k, 'metallicRoughness'); Ps, Fs, UVs = suelda(P, F, UV); Pb, Fb = simplifica(Ps, Fs, m['tris']); Pb, Fb, _ = suelda(Pb, Fb); Fb, U = abre(Pb, Fb, m.get('forma', 'CONCAVE')); print(k, 'malla', len(Pb), len(Fb), 'hueco usado', round(float(np.abs((U[:, 1, 0]-U[:, 0, 0])*(U[:, 2, 1]-U[:, 0, 1])-(U[:, 2, 0]-U[:, 0, 0])*(U[:, 1, 1]-U[:, 0, 1])).sum()/2), 2), flush=True)
    # muestras del original
    N, fn, ar = normales(Ps, Fs); r = np.random.default_rng(1); n = 5_000_000; i = r.choice(len(Fs), n, p=ar/ar.sum()); b = r.random((n, 2)); o = b.sum(1) > 1; b[o] = 1-b[o]; b = np.c_[1-b.sum(1), b]; S = np.einsum('nk,nkd->nd', b, Ps[Fs[i]]).astype(np.float32); suv = np.einsum('nk,nkd->nd', b, UVs[i]); C = lin(toma(T, suv)).astype(np.float32); SN = np.einsum('nk,nkd->nd', b, N[Fs[i]]); SN /= np.linalg.norm(SN, axis=1, keepdims=True)+1e-12
    if TN is not None:
        t, u = Ps[Fs], UVs; e1, e2, d1, d2 = t[:, 1]-t[:, 0], t[:, 2]-t[:, 0], u[:, 1]-u[:, 0], u[:, 2]-u[:, 0]; de = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; de = np.where(np.abs(de) < 1e-14, 1e-14, de)[:, None]; tx = (e1*d2[:, 1:]-e2*d1[:, 1:])/de; ty = (e2*d1[:, :1]-e1*d2[:, :1])/de; tx /= np.linalg.norm(tx, axis=1, keepdims=True)+1e-12; ty /= np.linalg.norm(ty, axis=1, keepdims=True)+1e-12; q = toma(TN, suv)*2-1; SN = tx[i]*q[:, :1]+ty[i]*q[:, 1:2]+SN*np.maximum(q[:, 2:], .1); SN /= np.linalg.norm(SN, axis=1, keepdims=True)+1e-12
    SN = SN.astype(np.float32); R = toma(TR, suv)[:, 1] if TR is not None else np.full(n, .62, np.float32); Kd = spatial.cKDTree(S)
    # cada punto de la lámina nueva: de qué triángulo es y dónde cae
    w = m['px']; A = np.full((w, w), -1, np.int32); X = U*[w, -w]+[0, w]-.5; Bar = np.zeros((w, w, 3), np.float32)
    for t in range(len(Fb)):
        a, b_, c = X[t]; x0, y0 = np.maximum(np.floor(X[t].min(0)-1).astype(int), 0); x1, y1 = np.minimum(np.ceil(X[t].max(0)+2).astype(int), w); de = (b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
        if abs(de) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); l0 = ((b_[1]-c[1])*(gx-c[0])+(c[0]-b_[0])*(gy-c[1]))/de; l1 = ((c[1]-a[1])*(gx-c[0])+(a[0]-c[0])*(gy-c[1]))/de; l2 = 1-l0-l1; q = np.minimum(np.minimum(l0, l1), l2) > -.35/max(1, math.sqrt(abs(de))); v = A[y0:y1, x0:x1]; q &= (v < 0) | (np.minimum(np.minimum(l0, l1), l2) >= 0); v[q] = t; Bar[y0:y1, x0:x1][q] = np.stack([l0, l1, l2], -1)[q]
    yy, xx = np.nonzero(A >= 0); t = A[yy, xx]; b = Bar[yy, xx]; NB, fb, _ = normales(Pb, Fb); p = np.einsum('nk,nkd->nd', b, Pb[Fb[t]]); nb = np.einsum('nk,nkd->nd', b, NB[Fb[t]]); nb /= np.linalg.norm(nb, axis=1, keepdims=True)+1e-12
    d, I = Kd.query(p, 8, workers=-1); bien = np.einsum('nkd,nd->nk', SN[I], nb) > .15; W = (bien+.01)/(d+.0004); W /= W.sum(1, keepdims=True); col = np.einsum('nk,nkd->nd', W, C[I]); ro = np.einsum('nk,nk->n', W, R[I]); no = np.einsum('nk,nkd->nd', W, SN[I]); no /= np.linalg.norm(no, axis=1, keepdims=True)+1e-12
    e1, e2, d1, d2 = Pb[Fb][:, 1]-Pb[Fb][:, 0], Pb[Fb][:, 2]-Pb[Fb][:, 0], U[:, 1]-U[:, 0], U[:, 2]-U[:, 0]; de = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; de = np.where(np.abs(de) < 1e-14, 1e-14, de)[:, None]; tx = ((e1*d2[:, 1:]-e2*d1[:, 1:])/de)[t]; ty = ((e2*d1[:, :1]-e1*d2[:, :1])/de)[t]; tx -= nb*(tx*nb).sum(1, keepdims=True); tx /= np.linalg.norm(tx, axis=1, keepdims=True)+1e-12; ty -= nb*(ty*nb).sum(1, keepdims=True); ty /= np.linalg.norm(ty, axis=1, keepdims=True)+1e-12
    c = np.zeros((w, w, 3), np.float32); nn = np.zeros((w, w, 2), np.float32); g = np.zeros((w, w), np.float32); c[yy, xx] = col; nn[yy, xx] = np.clip(np.c_[(no*tx).sum(1), (no*ty).sum(1)], -.92, .92); g[yy, xx] = np.clip(.72-.62*ro, .10, .55); j = ndimage.distance_transform_edt(A < 0, return_distances=False, return_indices=True); c, nn, g = c[j[0], j[1]], nn[j[0], j[1]], g[j[0], j[1]]
    J = huesos(k, Ps, H); Wt = pesos(k, Pb, Fb, J, Ps, Fs); np.savez_compressed(f'{D}/{k}.cocido.npz', P=Pb, F=Fb, UV=U, c=c.astype(np.float16), n=nn.astype(np.float16), g=g.astype(np.float16), W=Wt, jn=np.array(list(J)), jp=np.array(list(J.values()))); print(k, 'cocido', {a: tuple(np.round(b, 3)) for a, b in J.items()}, flush=True)

def huesos(k, P, H):
    m = MON[k]
    if m.get('rig'):
        q = lambda *a: np.mean([H[x] for x in a], 0); J = dict(root=q('Hips'), spine=q('Spine02'), chest=q('Spine01'), head=q('Head'), **{b+l: q(s+n) for l, s in (('L', 'Left'), ('R', 'Right')) for b, n in (('ua', 'Arm'), ('fa', 'ForeArm'), ('ha', 'Hand'), ('th', 'UpLeg'), ('sh', 'Leg'), ('ft', 'Foot'))}); J['jaw'] = J['head']+[0, .0, .045]
    else:
        J = {}
        for b, v in m['J'].items():
            if len(v) == 3: J[b] = np.array(v, float); continue
            q = P[(np.abs(P[:, 1]-v[1]) < .008) & (np.abs(P[:, 0]-v[0]) < .045)]; J[b] = np.array([(q[:, 0].min()+q[:, 0].max())/2*.5+v[0]*.5, v[1], (q[:, 2].min()+q[:, 2].max())/2])
    for l, sg in (('L', 1), ('R', -1)):   # punta de manos y pies: lo más lejano en la dirección del hueso
        d = uni(J['ha'+l]-J['fa'+l]); q = P[(np.linalg.norm(P-J['ha'+l], axis=1) < .22) & (P[:, 0]*sg > .05)]; J['ma'+l] = J['ha'+l]+d*max(.05, float(np.percentile((q-J['ha'+l])@d, 98) if len(q) else .1)); q = P[(P[:, 1] < .03) & (np.linalg.norm((P-J['ft'+l])[:, [0, 2]], axis=1) < .26) & ((P[:, 0]-(J['ftL'][0]+J['ftR'][0])/2)*sg > 0)]; f = q[q[:, 2] > np.percentile(q[:, 2], 92)].mean(0) if len(q) > 20 else J['ft'+l]+[0, -.05, .1]; J['pu'+l] = f
    return J
def csgraph_mata(G, n, i):
    """La rejilla con un solo hueso enchufado."""
    G = G.copy(); q = np.repeat(np.arange(G.shape[0]), np.diff(G.indptr)); G.data[(q >= n) & (q != n+i)] = np.inf; return G
def pesos(k, P, F, J, Ps, Fs):
    """Cuánto manda cada hueso en cada punto, según lo lejos que queda yendo por dentro del cuerpo (rejilla de 1 cm). Así un pincho o una cadena sigue a la carne de la que sale, y una mano junto a la cadera no se pega a ella."""
    from scipy.sparse import coo_matrix, csgraph
    m = MON[k]; h = .010; t = Ps[Fs]; ar = np.linalg.norm(np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]), axis=1)+1e-12; r = np.random.default_rng(2); i = r.choice(len(t), 900000, p=ar/ar.sum()); b = r.random((len(i), 2)); o = b.sum(1) > 1; b[o] = 1-b[o]; q = np.concatenate([t[i, 0]+b[:, :1]*(t[i, 1]-t[i, 0])+b[:, 1:]*(t[i, 2]-t[i, 0]), Ps]); o = q.min(0)-3*h; g = np.floor((q-o)/h).astype(int); V = np.zeros(g.max(0)+4, bool); V[tuple(g.T)] = 1; V = ndimage.binary_erosion(ndimage.binary_fill_holes(ndimage.binary_dilation(V)), border_value=1)|V
    v = np.argwhere(V); n = len(v); N = np.full(V.shape, -1); N[V] = np.arange(n); C = o+(v+.5)*h; A = [], [], []
    for d in [(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) > (0, 0, 0)]: w = N[tuple((v+d).T)]; q = w >= 0; A[0].append(np.flatnonzero(q)); A[1].append(w[q]); A[2].append(np.full(q.sum(), h*math.sqrt(sum(x*x for x in d))))
    Q = [np.concatenate(a) for a in A]; top = J['head']+np.array([0, .10, .12 if k == 'insecto' else .02])
    S = [('root', J['root'], J['spine']), ('spine', J['spine'], J['chest']), ('chest', J['chest'], J['head']), ('head', J['head'], top)]+[(a+l, J[a+l], J[b+l]) for l in 'LR' for a, b in (('ua', 'fa'), ('fa', 'ma'), ('th', 'sh'), ('sh', 'ft'), ('ft', 'pu'))]+[(b, J[c]*.4+J[a+l]*.6, J[a+l]) for l in 'LR' for b, c, a in (('chest', 'chest', 'ua'), ('root', 'root', 'th'))]
    kd = spatial.cKDTree(C); X = []
    for b, a, c in S: e = a+(c-a)*np.linspace(.04, .96, 40)[:, None]; d, u = kd.query(e); X.append((u, d+1e-5))
    ns = len(S); G = coo_matrix((np.concatenate([Q[2]]+[x[1] for x in X]), (np.concatenate([Q[0]]+[np.full(len(x[0]), n+i) for i, x in enumerate(X)]), np.concatenate([Q[1]]+[x[0] for x in X]))), shape=(n+ns, n+ns)).tocsr(); G.sum_duplicates()
    D_ = np.stack([csgraph.dijkstra(csgraph_mata(G, n, i), directed=False, indices=n+i)[:n] for i in range(ns)], 1); ok = np.isfinite(D_.min(1)); D_ = np.maximum(D_, .004); w = (D_.min(1, keepdims=True)/D_)**7; w[~ok] = 0; W = np.zeros((n, 16)); [np.add.at(W[:, IH[b]], np.arange(n), w[:, i]) for i, (b, _, _) in enumerate(S)]; W = W[ok]/W[ok].sum(1, keepdims=True); d, i = spatial.cKDTree(C[ok]).query(P, 8); w = 1/(d+.004)**2; w /= w.sum(1, keepdims=True); W = np.einsum('nk,nkd->nd', w, W[i]); print(k, 'pesos', n, round(float(ok.mean()), 3), flush=True)
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    for _ in range(3): Y = np.zeros_like(W); c = np.zeros(len(P)); np.add.at(Y, E[:, 0], W[E[:, 1]]); np.add.at(c, E[:, 0], 1); W = W*.5+.5*Y/np.maximum(c, 1)[:, None]; W /= W.sum(1, keepdims=True)
    if m.get('patas'):   # patas de insecto: cada una entera a un lado, en trípode (delantera y trasera de un costado con la de en medio del otro)
        y, x, z = P[:, 1], P[:, 0], P[:, 2]; q = (np.abs(x) > .225) & (y < .335) & (np.linalg.norm(P[:, None]-np.stack([J['maL'], J['maR'], J['haL'], J['haR']]), axis=2).min(1) > .10) & (W[:, IH['faL']]+W[:, IH['faR']] < .4); med = (z > -.05) & (z < .14); lado = np.where((x > 0) ^ med, IH['thL'], IH['thR']); patas = [IH[b] for b in ('thL', 'shL', 'ftL', 'thR', 'shR', 'ftR')]; W[:, IH['root']] += W[:, patas].sum(1); W[:, patas] = 0; f = ss(.34, .30, y)*q; W *= 1-f[:, None]; W[:, IH['root']] += f; f = ss(.32, .10, y)*q; W *= 1-f[:, None]; W[np.arange(len(P)), lado] += f
        f = ss(.13, .20, z)*ss(.60, .64, y)*ss(.26, .20, np.abs(x)); W *= 1-f[:, None]; W[:, IH['head']] += f
    if m.get('boca'):
        yb, zb = m['boca']; j = J['jaw']; cab = W[:, IH['head']]; f = ss(zb-.03, zb+.02, P[:, 2])*ss(yb+.006, yb-.010, P[:, 1])*ss(.5, .8, cab)*ss(yb-.20, yb-.16, P[:, 1]); W *= 1-f[:, None]; W[:, IH['jaw']] += f
    return W/W.sum(1, keepdims=True)

# ---------- postura de reposo ----------
def gira(a, b):
    a, b = uni(a), uni(b); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c+1e-9)
def rx(g): a = math.radians(g); return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
def ry(g): a = math.radians(g); return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
def sobra(k, c, W):
    """Triángulos que se quitan (centro y pesos medios de cada uno): el trofeo que colgaba de una mano, la peana entre los pies y los pinchos que unían los brazos a la cintura."""
    x, y, z = c.T
    if k == 'manos': return (x < np.interp(y, [.33, .395, .45, .52], [-.205, -.186, -.155, -.135])) & (y > .28) & (y < .53)
    if k == 'clavos': return (y < .112) & (x < .006) & ~((y > .085) & (x < -.038))
    if k == 'pinchos': a = W[:, [IH['faL'], IH['faR']]].sum(1); b = W[:, [IH[q] for q in ('root', 'spine', 'thL', 'thR')]].sum(1); return ((a > .10) & (b > .10)) | ((x > -.10) & (x < -.03) & (y > .30) & (y < .405) & (b > .3) & (W[:, IH['root']] > .12))
    return np.zeros(len(c), bool)
def lee(k):
    z = np.load(f'{D}/{k}.cocido.npz'); q = ~sobra(k, z['P'][z['F']].mean(1), z['W'][z['F']].mean(1)); z = dict(z, F=z['F'][q], UV=z['UV'][q])
    if k == 'clavos':   # el pie derecho venía fundido con la peana: se pone el reflejo del izquierdo
        P, F, W = z['P'], z['F'], z['W']; x, y, _ = P[F].mean(1).T; q = (y < .112) & (x > .006) & ((x < .042) | (y < .043)); e = np.concatenate([F[q][:, [0, 1]], F[q][:, [1, 2]], F[q][:, [2, 0]]]); u = np.concatenate([z['UV'][q][:, i] for i in range(3)]); k2 = {(b, a) for a, b in map(tuple, e)}; m = np.array([(a, b) not in k2 and P[a, 0] < .02 and P[b, 0] < .02 for a, b in map(tuple, e)]); e, u = e[m], u[m]   # y se tapa el corte
        P = np.concatenate([P, P[e].mean((0, 1))[None]]); W = np.concatenate([W, W[e].mean((0, 1))[None]]); F = np.concatenate([F, np.c_[e[:, ::-1], np.full(len(e), len(P)-1)]]); z['UV'] = np.concatenate([z['UV'], u[:, None]+np.array([[0, 0], [.0008, 0], [0, .0008]])]); q = np.r_[q, np.ones(len(e), bool)]
        W2 = W.copy(); a, b = [[IH[h+l] for h in ('th', 'sh', 'ft')] for l in 'LR']; W2[:, a], W2[:, b] = W[:, b], W[:, a]; z.update(P=np.concatenate([P, P*[-1, 1, 1]-[.010, 0, 0]]), W=np.concatenate([W, W2]), F=np.concatenate([F, F[q][:, ::-1]+len(P)]), UV=np.concatenate([z['UV'], z['UV'][q][:, ::-1]]))
    return dict(k=k, P=z['P'], F=z['F'], UV=z['UV'], c=z['c'].astype(np.float32), n=z['n'].astype(np.float32), g=z['g'].astype(np.float32), W=z['W'], J=dict(zip([str(a) for a in z['jn']], z['jp'])))
RUMBO = dict(ua=(.10, -.27, 0), fa=(.07, -.25, .02), th=(.015, -.44, .01), sh=(.005, -.41, -.025))
def esqueleto(k, alto, abre=0., junta=1.):
    """Medidas de la criatura en la postura del juego: el tronco es el suyo; brazos y piernas cuelgan rectos, con su propio largo. Simétrico."""
    J = lee(k)['J']; m = MON[k]; e = m['endereza']; par = lambda b: (np.linalg.norm(J[b[1]+'L']-J[b[0]+'L'])+np.linalg.norm(J[b[1]+'R']-J[b[0]+'R']))/2; med = lambda b: np.array([(J[b+'L'][0]-J[b+'R'][0])/2, *(J[b+'L'][1:]+J[b+'R'][1:])/2]); eje = lambda v: np.array([0, v[1], v[2]]); G = {}
    G['root'] = eje(J['root']); G['spine'] = eje(J['spine']); G['chest'] = G['spine']+rx(-e if m.get('bloque') else -e/2)@eje(J['chest']-J['spine']); G['head'] = G['chest']+rx(-e)@eje(J['head']-J['chest']); G['jaw'] = G['head']+rx(-m['mira'])@eje(J['jaw']-J['head']); G['uaL'] = G['chest']+rx(-e)@(med('ua')-eje(J['chest'])); t = med('th'); G['thL'] = np.array([t[0]*junta, t[1], t[2]])
    for a, b, c in (('ua', 'fa', 'fa'), ('fa', 'ha', 'ha'), ('th', 'sh', 'sh'), ('sh', 'ft', 'ft')): d = np.array(RUMBO[a]); d[0] += abre if a in ('ua', 'fa') else 0; G[b+'L'] = G[a+'L']+uni(d)*par((a, b))
    if m.get('patas'): G.update(thL=med('th'), shL=med('sh'), ftL=med('ft'))
    tob = (J['ftL'][1]+J['ftR'][1])/2; dy = tob-G['ftL'][1]; z0 = G['root'][2]; G = {b: v+[0, dy, -z0] for b, v in G.items()}; G['gun'] = np.array([0, G['uaL'][1], 0]); G.update({b[:-1]+'R': v*[-1, 1, 1] for b, v in list(G.items()) if b[-1] == 'L'})
    s = alto/(max(G['head'][1]+(1-J['head'][1]), .01)); return {b: v*s for b, v in G.items()}, s
def posa(k, G, s, yaw=8):
    """Lleva la criatura al esqueleto G con el grosor s."""
    z = lee(k); J = z['J']; m = MON[k]; e = m['endereza']; T = {}
    def tramo(a, b, u, v, g=s, R=None): R = gira(J[b]-J[a], v-u) if R is None else R; x = uni(v-u); l = np.linalg.norm(v-u)/np.linalg.norm(J[b]-J[a]); M = (g*(np.eye(3)-np.outer(x, x))+l*np.outer(x, x))@R; return M, u-M@J[a]
    y = np.array([0, 1., 0]); M = s*np.eye(3); T['root'] = (M, G['root']-M@J['root'])
    for a, b, g in (('spine', 'chest', e if m.get('bloque') else e/2), ('chest', 'head', e)): R = rx(-g); d = R@(J[b]-J[a]); l = (G[b]-G[a])[1]/max(d[1], 1e-3); M = np.diag([s, min(max(l, s*.75), s*1.3), s])@R; T[a] = (M, G[a]-M@J[a])
    M = s*rx(-m['mira']); T['head'] = (M, G['head']-M@J['head']); T['jaw'] = T['head']
    for q, sg in (('L', 1), ('R', -1)):
        for a, b in (('ua', 'fa'), ('fa', 'ha'), ('th', 'sh'), ('sh', 'ft')): T[a+q] = tramo(a+q, b+q, G[a+q], G[b+q])
        d = J['pu'+q]-J['ft'+q]; a = math.degrees(math.atan2(d[0], d[2])); M = np.diag([s, G['ft'+q][1]/J['ft'+q][1], s])@ry(sg*yaw-a); T['ft'+q] = (M, G['ft'+q]-M@J['ft'+q])
        if m.get('patas'): M = s*np.eye(3); [T.__setitem__(b+q, (M, G['th'+q]-M@J['th'+q])) for b in ('th', 'sh', 'ft')]
    P, F, UV, W = z['P'], z['F'], z['UV'], z['W']
    if m.get('espejo'):   # un brazo roto o cargado se cambia por el reflejo del otro
        a, b = ('L', 'R') if m['espejo'] == 'L' else ('R', 'L'); malo = W[:, [IH['ua'+b], IH['fa'+b]]].sum(1); F0 = F[(malo[F] < .5).all(1)]; U0 = UV[(malo[F] < .5).all(1)]; bueno = W[:, [IH['ua'+a], IH['fa'+a]]].sum(1); q = (bueno[F] >= .35).all(1); x = (J['ua'+a][0]+J['ua'+b][0])/2; P2 = P*[-1, 1, 1]+[2*x, 0, 0]; W2 = W.copy(); W2[:, [IH['ua'+a], IH['ua'+b], IH['fa'+a], IH['fa'+b]]] = W[:, [IH['ua'+b], IH['ua'+a], IH['fa'+b], IH['fa'+a]]]
        for h in ('ua', 'fa', 'ha'): J[h+b] = J[h+a]*[-1, 1, 1]+[2*x, 0, 0]
        for u, v in (('ua', 'fa'), ('fa', 'ha')): T[u+b] = tramo(u+b, v+b, G[u+b], G[v+b])
        F = np.concatenate([F0, F[q][:, ::-1]+len(P)]); UV = np.concatenate([U0, UV[q][:, ::-1]]); P = np.concatenate([P, P2]); W = np.concatenate([W, W2])
    out = np.zeros_like(P)
    for b, (M, t) in T.items(): out += W[:, [IH[b]]]*(P@M.T+t)
    G = dict(G)
    for q in 'LR': d = J['ma'+q]-J['ha'+q]; G['pa'+q] = G['ha'+q]+uni(G['ha'+q]-G['fa'+q])*np.linalg.norm(d)*.5*s
    u, i = np.unique(F, return_inverse=True); return dict(z, P=out[u], F=i.reshape(F.shape), UV=UV, W=W[u], G=G)
if __name__ == '__main__':
    if sys.argv[1] == 'cuece': [cuece(k) for k in sys.argv[2:]]
