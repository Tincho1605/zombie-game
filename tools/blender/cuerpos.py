"""Cuerpos: las personas vestidas de la biblioteca Rocketbox (Microsoft, licencia MIT) llevadas a la postura de reposo del juego.
Ejes de este archivo: x a la izquierda, y arriba, z al frente, en metros, con los pies en y = 0 (los mismos que usa el juego).
ROCKETBOX = carpeta «Assets/Avatars» del repositorio original."""
import os, sys, math, glob
import numpy as np
HUESOS = ['root', 'spine', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'gun', 'jaw']; NH = len(HUESOS); IH = {b: i for i, b in enumerate(HUESOS)}
RB = os.environ.get('ROCKETBOX', ''); CACHE = os.environ.get('ROCKETBOX_NPZ', os.path.join(RB, '.npz'))
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
uni = lambda v: v/np.linalg.norm(v)

def lee(a):
    """Persona de la biblioteca: puntos, caras, uv por esquina, material de cada cara, pesos y huesos. La primera vez la saca del FBX con Blender."""
    f = os.path.join(CACHE, a+'.npz')
    if not os.path.exists(f):
        import bpy
        os.makedirs(CACHE, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=glob.glob(f'{RB}/*/{a}/Export/{a}.fbx')[0]); ej = lambda p: (p.x, p.z, -p.y)
        ar = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); o = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: ('hipoly' in o.name.lower(), len(o.data.vertices))); B = [b.name for b in ar.data.bones]; me = o.data; gn = [g.name for g in o.vertex_groups]; P = np.array([ej(o.matrix_world@v.co) for v in me.vertices]); W = np.zeros((len(P), len(B)), np.float32)
        for v in me.vertices:
            for g in v.groups:
                if gn[g.group] in B: W[v.index, B.index(gn[g.group])] += g.weight
        me.calc_loop_triangles(); uv = me.uv_layers.active.data; T = [(t.vertices[:], [tuple(uv[l].uv) for l in t.loops], t.material_index) for t in me.loop_triangles]
        np.savez_compressed(f, P=P, F=np.array([t[0] for t in T]), UV=np.array([t[1] for t in T], np.float32), M=np.array([t[2] for t in T]), W=W, B=np.array(B), J=np.array([ej(ar.matrix_world@b.head_local) for b in ar.data.bones]), mats=np.array([m.name for m in me.materials]))
    return np.load(f)
def textura(a, mat, cual='color'):
    """Ruta de una lámina original: `mat` es body, head, helmet, equipment…"""
    L = [x for x in glob.glob(f'{RB}/*/{a}/Textures/*') if f'_{mat}_' in os.path.basename(x).lower() and cual in os.path.basename(x).lower()]; return sorted(L, key=len)[0] if L else None

def gira(a, b):
    """Giro más corto que lleva la dirección `a` a la `b`."""
    a, b = uni(a), uni(b); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def eje(k, a): k = uni(k); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def marco(f, n):
    """Base ortonormal con los dedos en `f` y la palma en `n` (columnas: dedos, palma, el tercero)."""
    f = uni(f); n = uni(n-f*(n@f)); return np.stack([f, n, np.cross(f, n)], 1)
def esqueleto(J): return {k: np.array([v[0], v[2], -v[1]], float) for k, v in J.items()}   # de los ejes de Blender a los del juego

# manos: grados que se cierran las tres articulaciones de cada dedo; el pulgar se cruza, se dobla y se dobla la punta. desvia: hacia el meñique; dobla: hacia el dorso
MANOS = {'suelta': dict(d=[(12, 22, 14), (17, 27, 17), (22, 31, 19), (27, 34, 20)], p=(8, 10, 12), desvia=4, dobla=2), 'puno': dict(d=[(58, 78, 45), (62, 82, 48), (64, 84, 50), (66, 84, 50)], p=(38, 30, 34), desvia=6, dobla=4),
    'gatillo': dict(d=[(22, 26, 16), (58, 74, 40), (62, 78, 42), (66, 78, 42)], p=(42, 14, 22), desvia=20, dobla=13), 'guarda': dict(d=[(40, 48, 26), (42, 52, 28), (45, 54, 30), (50, 56, 30)], p=(52, 8, 14), desvia=22, dobla=6),
    'garra': dict(d=[(-6, 46, 38), (0, 52, 42), (6, 54, 42), (10, 50, 40)], p=(14, 6, 34), desvia=0, dobla=16), 'plana': dict(d=[(24, 24, 12), (24, 24, 12), (24, 24, 12), (26, 24, 12)], p=(48, 8, 10), desvia=0, dobla=8)}

class Persona:
    """Alguien de la biblioteca en la postura de reposo del juego. J: articulaciones del juego (ya en estos ejes, con «haL» y «haR»).
    brazo, pierna: grosor; tronco: (ancho, fondo); mano: tamaño; manos: (izquierda, derecha); ojos: dónde caen los ojos de la cabeza nueva respecto a su articulación."""
    def __init__(s, a, J, brazo=1., pierna=1., tronco=(1., 1.), mano=1., manos=('suelta', 'suelta'), pie=1., ojos=(.171, .092), panza=None):
        z = lee(a); s.a = a; s.F, s.UV, s.M, s.W, s.B = z['F'], z['UV'], z['M'], z['W'], [str(b).replace('Bip01 ', '') for b in z['B']]; s.mats = [str(m).split('_', 1)[1].replace('combat_', '') for m in z['mats']]; P = s.P0 = z['P'].astype(float); Q = {b: z['J'][i].astype(float) for i, b in enumerate(s.B)}; s.J = J; H = s.H = J['head'][1]/1.53; T = {}; s.palma = {}
        s.mirada = (Q['REye']+Q['LEye'])/2; des = J['head']+np.array([0, ojos[0], ojos[1]])*H; esc = H*1.0; T['Head'] = (np.eye(3)*esc, des-s.mirada*esc)
        yh, ys, yc = Q['L Thigh'][1], Q['L UpperArm'][1], Q['Head'][1]; cab = lambda y: y*esc+T['Head'][1][1]; zc = T['Head'][1][2]
        Y0 = [yh-.4, yh, ys, yc, yc+1]; Y1 = [J['thL'][1]-.4*H, J['thL'][1], J['uaL'][1], cab(yc), cab(yc+1)]; ah = J['thL'][0]/Q['L Thigh'][0]; ax = J['uaL'][0]/Q['L UpperArm'][0]; zs = -Q['L UpperArm'][2]*H; tx, tz = tronco
        s.tron = lambda p: np.stack([p[:, 0]*np.interp(p[:, 1], [yh, (yh+ys)/2, ys-.02, yc-.03], [(ah+tx)/2, tx*(1+ax)/2, ax, esc]), np.interp(p[:, 1], Y0, Y1), p[:, 2]*np.interp(p[:, 1], [yh, ys-.02, yc-.03], [tz*H, tz*H, esc])+np.interp(p[:, 1], [yh, ys, yc], [0, zs, zc])], 1)
        for q, k, sg in (('L ', 'L', 1), ('R ', 'R', -1)):
            for a_, b_, c, d, g in (('UpperArm', 'Forearm', 'ua', 'fa', brazo), ('Forearm', 'Hand', 'fa', 'ha', brazo), ('Thigh', 'Calf', 'th', 'sh', pierna), ('Calf', 'Foot', 'sh', 'ft', pierna)):
                u, v = Q[q+a_], Q[q+b_]; x, y = J[c+k], J[d+k]; R = gira(v-u, y-x); e = uni(y-x); l = np.linalg.norm(y-x)/np.linalg.norm(v-u); M = (g*H*(np.eye(3)-np.outer(e, e))+l*np.outer(e, e))@R; T[q+a_] = (M, x-M@u)
            # la mano: palma hacia el cuerpo y pulgar al frente; el antebrazo reparte el giro a lo largo para que la muñeca no se retuerza
            m = MANOS[manos[0 if k == 'L' else 1]]; w = Q[q+'Hand']; f0 = Q[q+'Finger2']-w; t0 = Q[q+'Finger1']-Q[q+'Finger4']; n0 = np.cross(f0, t0)*sg; O = marco(f0, n0); e = uni(J['ha'+k]-J['fa'+k]); D = marco(e, np.array([-sg, 0, 0.])); men = D[:, 2]*(1 if sg > 0 else -1)   # D: dedos, palma, y `men`, hacia el meñique
            if men[2] > 0: men = -men
            R = eje(np.cross(D[:, 0], men), math.radians(m['desvia']))@eje(np.cross(D[:, 0], -D[:, 1]), math.radians(m['dobla']))@D@O.T; A = mano*H*R; T[q+'Hand'] = (A, J['ha'+k]-A@w); f, n = R@uni(f0), uni(R@(n0-uni(f0)*(n0@uni(f0))))
            c0 = sum(Q[q+'Finger'+i] for i in '1234')/4; s.palma[k] = A@(w+(c0-w)*.80)+T[q+'Hand'][1]+n*.017*mano*H; s.ejes = getattr(s, 'ejes', {}); s.ejes[k] = (f, n)
            Ra = T[q+'Forearm'][0]/(brazo*H); r = D@O.T@Ra.T if False else None; va = Ra@uni(t0-uni(Q[q+'Hand']-Q[q+'Forearm'])*(t0@uni(Q[q+'Hand']-Q[q+'Forearm']))); vd = -men; va = uni(va-e*(va@e)); vd = uni(vd-e*(vd@e)); s.giro = getattr(s, 'giro', {}); s.giro[k] = (math.atan2(np.cross(va, vd)@e, va@vd), e)
            c_ = np.cross(uni(f0), uni(n0-uni(f0)*(n0@uni(f0))))   # girar en positivo alrededor de este eje cierra los dedos hacia la palma
            for i, g in enumerate(m['d'], 1):
                B0, b0 = T[q+'Hand']
                for j, nom in enumerate((f'Finger{i}', f'Finger{i}1', f'Finger{i}2')): o = Q[q+nom]; C = B0@eje(c_, math.radians(g[j])); b0 = B0@o+b0-C@o; B0 = C; T[q+nom] = (B0, b0)
            B0, b0 = T[q+'Hand']; f1 = uni(f0); n1 = uni(n0-f1*(n0@f1)); t1 = uni(t0-f1*(t0@f1)); dp = uni(Q[q+'Finger02']-Q[q+'Finger0']); cru = np.cross(dp, uni(n1-dp*(n1@dp))); fle = np.cross(dp, uni(f1-t1*.4-dp*((f1-t1*.4)@dp)))
            for nom, giro in (('Finger0', eje(cru, math.radians(m['p'][0]))), ('Finger01', eje(fle, math.radians(m['p'][1]))), ('Finger02', eje(fle, math.radians(m['p'][2])))): o = Q[q+nom]; C = B0@giro; b0 = B0@o+b0-C@o; B0 = C; T[q+nom] = (B0, b0)
            u = Q[q+'Foot']; F = pie*H*gira((Q[q+'Toe0']-u)*[1, 0, 1], np.array([.12*sg, 0, 1.])); T[q+'Foot'] = T[q+'Toe0'] = (F, np.array([J['ft'+k][0], 0, J['ft'+k][2]])-F@(u*[1, 0, 1]))
        s.T = T; s.Q = Q; s.p = s.lleva(P, s.W); s.w = s.pesos(s.p)
        if panza: s.p = panza(s, s.p)
    def lleva(s, p, W):
        r = np.zeros_like(p); t = np.zeros(len(p))
        for i, b in enumerate(s.B):
            w = W[:, i]; m = w > 0
            if not m.any(): continue
            if b not in s.T and b not in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'L Clavicle', 'R Clavicle'): b = 'Head'   # huesos de la cara
            if b in s.T:
                M, d = s.T[b]; q = p[m]@M.T+d
                if 'Forearm' in b:   # giro repartido del codo a la muñeca
                    k = b[0]; a, e = s.giro[k]; x, y = s.J['fa'+k], s.J['ha'+k]; t_ = np.clip((q-x)@e/np.linalg.norm(y-x), 0, 1)**.8*a; v = q-x; c, sn = np.cos(t_)[:, None], np.sin(t_)[:, None]; q = x+v*c+np.cross(e, v)*sn+e*(v@e)[:, None]*(1-c)
                r[m] += w[m, None]*q
            else: t += w
        m = t > 0; r[m] += t[m, None]*s.tron(p[m]); return r/np.maximum(W.sum(1, keepdims=True), 1e-6)
    def pesos(s, p):
        """De los ochenta huesos de la biblioteca a los dieciséis del juego."""
        G = np.zeros((len(p), NH)); alto = ss(-.06, .06, (p[:, 1]-s.J['chest'][1])/s.H); G_ = lambda b, w: np.add.at(G, (slice(None), IH[b]), w)
        for i, b in enumerate(s.B):
            w = s.W[:, i].astype(float)
            if not w.any(): continue
            k = b[0]
            if b == 'Pelvis': G_('root', w)
            elif b == 'Spine': G_('spine', w)
            elif b == 'Spine1': G_('spine', w*(1-alto)); G_('chest', w*alto)
            elif b in ('Spine2', 'Neck') or 'Clavicle' in b: G_('chest', w)
            elif b[1] == ' ' and k in 'LR': G_({'U': 'ua', 'F': 'fa', 'H': 'fa', 'T': 'th', 'C': 'sh'}[b[2]]+k if b[2:] not in ('Foot', 'Toe0') else 'ft'+k, w)
            else: G_('head', w)
        return G/np.maximum(G.sum(1, keepdims=True), 1e-6)
    def caras_de(s, *mats): return np.isin(s.M, [i for i, m in enumerate(s.mats) if m in mats])
def dos(W):
    """Los dos huesos que más mandan en cada vértice y cuánto pesa el primero."""
    a = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, a, 1); return a, w[:, 0]/np.maximum(w.sum(1), 1e-6)
