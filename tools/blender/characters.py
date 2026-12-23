"""Personajes: malla remallada en Blender + esqueleto propio + animaciones horneadas por vértice."""
from lib import *
import numpy as np
from mathutils import Quaternion, Euler, kdtree
sin, cos, pi = math.sin, math.cos, math.pi

# ---------- esqueleto en reposo (mira hacia -Y) ----------
BONES = ['root', 'spine', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'gun', 'jaw']
def skeleton(H=1.0, arm=1.0, wide=1.0, leg=1.0):
    J = {'root': (0, 0, .96*leg), 'spine': (0, 0, 1.04*leg), 'chest': (0, 0, 1.04*leg+.22), 'head': (0, -.01, 1.04*leg+.49)}
    sh = 1.04*leg+.40
    for s, k in ((1, 'L'), (-1, 'R')):
        J['ua'+k] = (s*.20*wide, 0, sh); J['fa'+k] = (s*(.20*wide+.10*arm), .0, sh-.27*arm); J['ha'+k] = (s*(.20*wide+.17*arm), -.02, sh-.52*arm)
        J['th'+k] = (s*.10*wide, 0, .94*leg); J['sh'+k] = (s*.115*wide, -.01, .50*leg); J['ft'+k] = (s*.12*wide, .015, .09)
    J['gun'] = (0, 0, sh); J['jaw'] = (0, 0, J['head'][2]+.08)
    return {k: Vector(v)*H for k, v in J.items()}
PAR = {'root': None, 'spine': 'root', 'chest': 'spine', 'head': 'chest', 'uaL': 'chest', 'faL': 'uaL', 'uaR': 'chest', 'faR': 'uaR', 'thL': 'root', 'shL': 'thL', 'ftL': 'shL', 'thR': 'root', 'shR': 'thR', 'ftR': 'shR', 'gun': 'chest', 'jaw': 'head'}

def fk(J, pose):
    M = {}
    for b in BONES:
        p = pose.get(b, (0, 0, 0)); R = p.to_matrix().to_4x4() if isinstance(p, Quaternion) else Euler(p, 'XYZ').to_matrix().to_4x4()
        h = J[b]; L = Matrix.Translation(h) @ R @ Matrix.Translation(-h)
        if b == 'root': L = Matrix.Translation(pose.get('pos', (0, 0, 0))) @ L
        if b == 'gun': L = Matrix.Translation(pose.get('gunpos', (0, 0, 0))) @ L
        M[b] = (M[PAR[b]] @ L) if PAR[b] else L
        if b == 'gun':
            for k in ('L', 'R'):
                if 'hand'+k in pose: ik(J, M, k, M['gun'] @ (J['gun']+Vector(pose['hand'+k])), pose.get('pole'+k, Vector((1 if k == 'L' else -1, .3, -1))))
    return M

def ik(J, M, k, T, pole):
    """Brazo de dos huesos: lleva la mano hasta T."""
    C = M['chest']; S = C @ J['ua'+k]; e0, h0 = J['fa'+k], J['ha'+k]; l1, l2 = (e0-J['ua'+k]).length, (h0-e0).length
    d = T-S; L = min(d.length, (l1+l2)*.999); d.normalize(); a = (l1*l1-l2*l2+L*L)/(2*L); h = math.sqrt(max(0, l1*l1-a*a))
    p = C.to_3x3() @ Vector(pole); p = (p-d*p.dot(d)).normalized(); E = S+d*a+p*h; H = S+d*L
    q1 = (e0-J['ua'+k]).rotation_difference(E-S); M['ua'+k] = Matrix.Translation(S) @ q1.to_matrix().to_4x4() @ Matrix.Translation(-J['ua'+k])
    q2 = (h0-e0).rotation_difference(H-E); M['fa'+k] = Matrix.Translation(E) @ q2.to_matrix().to_4x4() @ Matrix.Translation(-e0)

def feet_plant(J, M, pose):
    """Ajusta la altura para que el pie más bajo toque el suelo."""
    z = min((M['ft'+k] @ (J['ft'+k]+Vector((0, dy, -.085))))[2] for k in ('L', 'R') for dy in (-.12, .05)); T = Matrix.Translation((0, 0, -z))
    return {b: T @ m for b, m in M.items()}

# ---------- modelado ----------
class Body:
    def __init__(self, J, seed=1): self.J = J; self.org = []; self.hard = []; self.r = random.Random(seed); self.b = Build('b', seed); self.m = bpy.data.materials.new('v')
    def _reg(self, o, bone, col, hard, cloth): o['bone'] = bone; o['col'] = rgba(col)[:3]; o['cloth'] = cloth; (self.hard if hard else self.org).append(o); return o
    def cap(self, bone, a, c, ra, rb, col, flat_=1, cloth=0, hard=False, seg=12):
        """Cápsula cónica entre dos puntos."""
        a, c = Vector(a), Vector(c); d = c-a; q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=8, radius=1); L = d.length
        for v in bm.verts: k = v.co.z > 0; r = rb if k else ra; v.co = Vector((v.co.x*r, v.co.y*r, v.co.z*r+(L if k else 0)))
        bm.transform(Matrix.Translation(a) @ q); 
        if flat_ != 1: cy = (a.y+c.y)/2; [setattr(v.co, 'y', cy+(v.co.y-cy)*flat_) for v in bm.verts]
        return self._reg(self.b._new(bm, self.m, None, True), bone, col, hard, cloth)
    def sph(self, bone, c, r, col, s=(1, 1, 1), cloth=0, hard=False, sub=2, rough=0): return self._reg(self.b.sph(c, r, self.m, s, sub, rough=rough, freq=6), bone, col, hard, cloth)
    def box(self, bone, c, s, col, rot=(0, 0, 0), bevel=.015, cloth=0, hard=True): return self._reg(self.b.box(c, s, self.m, rot, bevel), bone, col, hard, cloth)
    def cyl(self, bone, c, r, h, col, rot=(0, 0, 0), seg=8, r2=None): return self._reg(self.b.cyl(c, r, h, self.m, rot, seg, r2), bone, col, True, 0)

    def rod(self, bone, a, c, ra, rb, col, seg=5, cloth=0):
        """Cono recto entre dos puntos: dedos, costillas, cañones, correas."""
        a, c = Vector(a), Vector(c); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=ra, radius2=max(rb, 1e-4), depth=(c-a).length); bm.transform(Matrix.Translation((a+c)/2) @ (c-a).to_track_quat('Z', 'Y').to_matrix().to_4x4()); return self._reg(self.b._new(bm, self.m, None, True), bone, col, True, cloth)
    def flap(self, bone, pts, col, cloth=1):
        """Jirón de tela de dos caras."""
        n = len(pts); return self._reg(self.b.poly(list(pts)*2, [tuple(range(n)), tuple(range(n, 2*n))[::-1]], self.m), bone, col, True, cloth)
    def fingers(self, col, k=1.0, curl=.5, n=4, claw=None):
        J = self.J; H = J['head'].z/1.53
        for s, sg in (('L', 1), ('R', -1)):
            d = (J['ha'+s]-J['fa'+s]).normalized(); h = J['ha'+s]+d*.075*H; f = Vector((0, -1, 0)); w = Vector((sg, 0, 0))
            for i in range(n): b0 = h+f*(.026-.018*i)*H*k; b1 = b0+(d*.045+w*-.012+f*.006*(1.5-i))*H*k; b2 = b1+(d*(1-curl)-w*curl)*.040*H*k; self.rod('fa'+s, b0, b1, .0115*H*k, .010*H*k, col, 4); self.rod('fa'+s, b1, b2, .010*H*k, .005*H*k, claw or col, 4)
            b0 = J['ha'+s]+d*.03*H+f*.03*H; self.rod('fa'+s, b0, b0+(d*.04+f*.035)*H*k, .013*H*k, .007*H*k, col, 4)

    def limbs(self, skin, shirt, pants, boots, k=1.0, sleeve=1.0, armk=1.0, shorts=False):
        J = self.J; P = lambda b, o=(0, 0, 0): J[b]+Vector(o); H = J['head'].z/1.53
        for s in ('L', 'R'):
            self.cap('ua'+s, J['ua'+s], J['fa'+s], .062*k*armk*H, .05*k*armk*H, shirt, cloth=1); e = J['fa'+s]; h = J['ha'+s]; m = e.lerp(h, sleeve)
            self.cap('fa'+s, e, h, .046*k*armk*H, .032*k*armk*H, skin)
            if sleeve > .1: self.cap('fa'+s, e, m, .053*k*armk*H, .045*k*armk*H, shirt, cloth=1)
            self.cap('fa'+s, h, h+(h-e).normalized()*.09*H, .042*k*armk*H, .028*k*armk*H, skin)
            self.cap('th'+s, J['th'+s], J['sh'+s], .092*k*H, .064*k*H, pants, cloth=2); a = J['sh'+s]; f = J['ft'+s]
            self.cap('sh'+s, a, f, .06*k*H, .04*k*H, skin if shorts else pants, cloth=0 if shorts else 2)
            self.cap('ft'+s, f+Vector((0, .03, -.035)), f+Vector((0, -.15*H, -.045)), .05*H, .038*H, boots)

def finish_mesh(B, name, target, voxel=.026):
    """Une piezas orgánicas con remallado, simplifica y transfiere hueso, peso y color por proximidad."""
    r = B.r; src = []; col = []; cl = []; bone = []
    for o in B.org:
        for v in o.data.vertices: src.append(v.co.copy()); col.append(o['col'][:]); cl.append(o['cloth']); bone.append(BONES.index(o['bone']))
        for p in o.data.polygons: src.append(p.center.copy()); col.append(o['col'][:]); cl.append(o['cloth']); bone.append(BONES.index(o['bone']))
    kd = kdtree.KDTree(len(src)); [kd.insert(p, i) for i, p in enumerate(src)]; kd.balance()
    body = join(B.org, 'body'); m = body.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True; apply(body)
    m = body.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2; apply(body)
    hard_t = sum(len(o.data.vertices) for o in B.hard); want = max(target*.72, target-hard_t)
    m = body.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, want/len(body.data.vertices)); apply(body)
    V, Nn, F, C, W = [], [], [], [], []
    nb = len(BONES)
    for v in body.data.vertices:
        w = np.zeros(nb); near = kd.find_n(v.co, 14); d0 = near[0][2]
        for _, i, d in near: w[bone[i]] += 1/(d-d0+.012)**2
        w[w < w.max()*.12] = 0; w /= w.sum(); i = near[0][1]
        n = v.normal; k = (.72+.28*max(0, n.z*.5+.5))*(1-.22*max(0, noise.noise(v.co*9+Vector((3, 1, 5)))))*(.62+.38*min(1, v.co.z/.5))
        V.append(v.co[:]); Nn.append(n[:]); C.append([x*k for x in col[i]]+[cl[i]]); W.append(w)
    for p in body.data.polygons:
        q = p.vertices; [F.append((q[0], q[a], q[a+1])) for a in range(1, len(q)-1)]
    finish_mesh.soft = len(F)
    for o in B.hard:
        w = np.zeros(nb); w[BONES.index(o['bone'])] = 1; me = o.data; lim = cos(math.radians(38)); fn = [p.normal.copy() for p in me.polygons]; ar = [p.area for p in me.polygons]; around = {}; cache = {}
        for i, p in enumerate(me.polygons): [around.setdefault(v, []).append(i) for v in p.vertices]
        def vid(v, f):
            n = Vector((0, 0, 0)); [n.__iadd__(fn[g]*ar[g]) for g in around[v] if fn[g].dot(fn[f]) > lim]; n.normalize(); key = (v, round(n.x, 2), round(n.y, 2), round(n.z, 2))
            if key not in cache: k = .74+.26*max(0, n.z); cache[key] = len(V); V.append(me.vertices[v].co[:]); Nn.append(n[:]); C.append([x*k for x in o['col'][:]]+[o['cloth']]); W.append(w)
            return cache[key]
        for i, p in enumerate(me.polygons): q = [vid(v, i) for v in p.vertices]; [F.append((q[0], q[a], q[a+1])) for a in range(1, len(q)-1)]
    return np.array(V), np.array(Nn), np.array(F), np.array(C), np.array(W)

# ---------- animaciones ----------
def ease(t): return t*t*(3-2*t)
def lerp(a, b, t): return a+(b-a)*t
def mixpose(a, b, t):
    o = {}
    for k in set(a) | set(b):
        x, y = a.get(k, (0, 0, 0)), b.get(k, (0, 0, 0)); o[k] = Vector(x).lerp(Vector(y), t)
    return o
def keys(ks, t):
    """Interpola una lista [(tiempo, pose)]."""
    for (t0, a), (t1, b) in zip(ks, ks[1:]):
        if t <= t1: return mixpose(a, b, ease(max(0, (t-t0)/(t1-t0))))
    return ks[-1][1]

def z_base(hunch=.35, twist=.12, armL=(-.7, 0, .1), armR=(-.35, 0, -.05)): return dict(spine=(hunch*.5, 0, twist), chest=(hunch*.6, 0, -twist*.4), head=(-hunch*.5, .22, .1), uaL=armL, faL=(-.7, 0, 0), uaR=armR, faR=(-.4, 0, 0), jaw=(.3, 0, 0))
def leg(o, k, p, st, knee, duty=.6, lean=0, back=.85, out=0, bend=.10):
    """Pierna con apoyo a velocidad constante (el pie no patina) y vuelo con flexión de rodilla."""
    p %= 1
    if p < duty: u = p/duty; th = -st+st*(1+back)*u; sh = bend+.16*sin(pi*u); ft = -(th+sh+lean)*.92+.75*max(0, (u-.72)/.28)**2
    else: u = (p-duty)/(1-duty); th = lerp(st*back, -st, ease(u))-.10*sin(pi*u)*knee; sh = bend+knee*sin(pi*min(1, u*1.12))**1.15; ft = lerp(.55, -.12, ease(u))
    s_ = 1 if k == 'L' else -1; o['th'+k] = (th, 0, s_*out); o['sh'+k] = (sh, 0, 0); o['ft'+k] = (ft, 0, s_*out*1.5)
def gait(t, stride, knee, lift=.0, limp=0, duty=.6, lean=0, bend=.10, out=.05):
    o = {}; leg(o, 'L', t, stride, knee, duty, lean, bend=bend+lift, out=out); leg(o, 'R', t+.5-.06*limp, stride*(1-limp*.45), knee*(1-limp*.75), min(.8, duty+limp*.12), lean, bend=bend+lift*(1-limp), out=out+.35*limp); return o
def z_idle(t, k):
    a = t*2*pi; p = z_base(k); p.update(spine=(k*.5+.05*sin(a), .07*sin(a), .12+.08*sin(a)), chest=(k*.6, .05*sin(a+.6), -.05), head=(-k*.35+.10*sin(a*2), .30+.18*sin(a), .20*sin(a+.5)), thL=(-.12, 0, .04), shL=(.2, 0, 0), thR=(.08, 0, -.08), shR=(.18, 0, 0), ftR=(-.1, 0, -.3), uaL=(-.35+.06*sin(a), 0, .1), uaR=(-.15-.08*sin(a), 0, -.1), root=(0, .03*sin(a), 0)); return p
def z_walk(t, k):
    """Arrastre clásico: un brazo tendido, el otro colgando, la cadera cae sobre el pie de apoyo."""
    a = t*2*pi; p = z_base(k); p.update(gait(t, .52, .62, limp=.25, lean=.05)); p.update(root=(.05, .09*sin(a-.4), .13*sin(a)), pos=(.035*sin(a-.4), 0, 0), spine=(k*.55+.06*sin(2*a), .10*sin(a+.5), -.18*sin(a)+.1), chest=(k*.5+.04*sin(2*a+.8), .06*sin(a+.9), .10*sin(a)), uaL=(-1.10+.14*sin(a+.3), 0, .12), faL=(-.45+.18*sin(a+1), 0, 0), uaR=(-.25-.30*sin(a), 0, -.10), faR=(-.35-.12*sin(a+.8), 0, 0), head=(-k*.45+.09*sin(2*a+.9), .26+.14*sin(a+1.0), .12+.08*sin(a)), jaw=(.3+.15*sin(a), 0, 0)); return p
def z_limp(t, k):
    """Pierna rota: la arrastra rígida con el pie girado y el tronco se vence hacia el lado sano."""
    a = t*2*pi; p = z_base(k); o = {}; leg(o, 'L', t, .52, .8, .52, .08, bend=.22); leg(o, 'R', t+.42, .24, .04, .72, .08, bend=.02, out=.55); p.update(o)
    dip = max(0, sin(a+.4)); p.update(root=(.08, -.10-.12*dip, .20*sin(a)), pos=(.05*dip, 0, 0), spine=(k*.7+.10*dip, .22+.10*sin(a), .05), chest=(k*.4, .12, .16*sin(a+.5)), uaL=(-.95+.25*sin(a), 0, .28), faL=(-1.25, 0, 0), uaR=(.10+.10*sin(a+1), 0, -.06), faR=(-.12, 0, 0), head=(-k*.3+.12*dip, .48+.08*sin(a+.7), -.12), jaw=(.45, 0, 0)); return p
def z_reach(t, k):
    """Tambaleo con los dos brazos por delante y las rodillas dobladas."""
    a = t*2*pi; p = z_base(k); p.update(gait(t, .47, .5, limp=.1, lean=.12, bend=.30, out=.14)); p.update(root=(.10, .13*sin(a-.3), .10*sin(a)), pos=(.06*sin(a-.3), 0, 0), spine=(k*.7+.05*sin(2*a), -.10*sin(a+.2), .12*sin(a+1)), chest=(k*.5, .10*sin(a+.9), 0), uaL=(-1.45+.12*sin(a), 0, -.05+.10*sin(a+.4)), faL=(-.25+.20*sin(a+1.6), 0, 0), uaR=(-1.32-.14*sin(a+.5), 0, .05), faR=(-.40+.15*sin(a), 0, 0), head=(-k*.6-.05+.08*sin(2*a), -.24+.16*sin(a+.8), 0), jaw=(.5+.2*sin(a), 0, 0)); return p
def z_run(t, k):
    a = t*2*pi; p = z_base(k); p.update(gait(t, .88, 1.55, .10, duty=.36, lean=.24)); p.update(root=(.24, .06*sin(a), .2*sin(a)), pos=(0, 0, .035*abs(sin(a))), spine=(k*.6+.12, 0, -.3*sin(a)), chest=(.15, .05*sin(a), -.2*sin(a)), uaL=(-.55+1.0*sin(a), 0, .25), faL=(-1.1-.25*sin(a), 0, 0), uaR=(-.55-1.0*sin(a), 0, -.25), faR=(-1.1+.25*sin(a), 0, 0), head=(-.55+.06*sin(2*a), .1*sin(a), 0), jaw=(.6, 0, 0)); return p
def z_sprint(t, k):
    """Carrera desbocada: tronco volcado y brazos lanzados hacia la presa."""
    a = t*2*pi; p = z_base(k); p.update(gait(t, .98, 1.3, .16, limp=.12, duty=.36, lean=.36)); p.update(root=(.36, .10*sin(a), .16*sin(a)), spine=(k*.7+.18, .10*sin(a+.5), -.18*sin(a)), chest=(.12, 0, -.12*sin(a)), uaL=(-1.75+.35*sin(a), 0, .10), faL=(-.35+.3*sin(a+1), 0, 0), uaR=(-1.55-.45*sin(a), 0, -.12), faR=(-.5-.3*sin(a), 0, 0), head=(-.75+.08*sin(2*a), .22*sin(a+.6), 0), jaw=(.9, 0, 0)); return p
STAND = dict(thL=(-.45, 0, 0), shL=(.5, 0, 0), thR=(.3, 0, 0), shR=(.35, 0, 0), ftL=(-.05, 0, 0), ftR=(-.35, 0, 0))
def z_attack(t, k):
    p0 = dict(z_base(k), **STAND)
    up = dict(p0, spine=(-.12, 0, .3), chest=(-.1, 0, .2), uaL=(-2.5, 0, .3), faL=(-.7, 0, 0), uaR=(-2.2, 0, -.3), faR=(-.8, 0, 0), head=(-.35, 0, 0)); dn = dict(p0, root=(.12, 0, 0), spine=(k*.6+.35, 0, -.3), chest=(.35, 0, -.2), uaL=(-.8, 0, -.2), faL=(-.3, 0, 0), uaR=(-.7, 0, .2), faR=(-.3, 0, 0), head=(.1, 0, 0), jaw=(.6, 0, 0))
    return keys([(0, up), (.34, dn), (.55, dn), (1, up)], t)
def z_bite(t, k):
    """Agarra con las dos manos y tira de la presa hacia la boca."""
    p0 = dict(z_base(k), **STAND); a = t*2*pi; grab = dict(p0, root=(.18, 0, 0), spine=(k*.5+.22, 0, .1), chest=(.18, 0, 0), uaL=(-1.45, 0, -.18), faL=(-.35, 0, 0), uaR=(-1.40, 0, .18), faR=(-.35, 0, 0), head=(-.25, .1, 0), jaw=(1.0, 0, 0))
    pull = dict(grab, root=(.10, 0, 0), spine=(k*.4+.30, .10, -.15), uaL=(-1.0, 0, -.25), faL=(-1.25, 0, 0), uaR=(-.95, 0, .25), faR=(-1.3, 0, 0), head=(.30, .35, .25), jaw=(.15, 0, 0)); tear = dict(pull, spine=(k*.2, -.12, .25), head=(-.45, -.25, -.35), jaw=(.5, 0, 0)); return keys([(0, p0), (.22, grab), (.42, pull), (.55, dict(pull, head=(.38, .25, .15))), (.75, tear), (1, p0)], t)
def flinch(s):
    def f(t, k):
        p0 = dict(z_base(k), **STAND); h = dict(p0, root=(-.16, s*.12, s*.25), spine=(-.22, s*.18, s*.45), chest=(-.12, 0, s*.35), head=(.30, -s*.35, -s*.4), uaL=(-.5-.5*(s < 0), 0, .55), faL=(-.9, 0, 0), uaR=(-.5-.5*(s > 0), 0, -.55), faR=(-.9, 0, 0), thR=(.45, 0, -.1), shR=(.55, 0, 0)); return keys([(0, p0), (.28, h), (.45, dict(h, root=(-.10, s*.06, s*.15)))] + [(1, p0)], t)
    return f
def die_back(t, k, up=0):
    s = z_base(k); m = dict(root=(-.75, 0, .1), pos=(0, .35, -.28), spine=(-.35, 0, .2), chest=(-.25, 0, 0), head=(.4, 0, .2), uaL=(-1.5, 0, .7), faL=(-.4, 0, 0), uaR=(-1.2, 0, -.7), faR=(-.6, 0, 0), thL=(-.7, 0, .1), shL=(1.0, 0, 0), thR=(-.3, 0, -.1), shR=(.9, 0, 0))
    e = dict(root=(-1.52, .05, .15), pos=(0, .75, -.80), spine=(.06, 0, .1), chest=(.04, 0, 0), head=(.05, .1, .5), uaL=(-.5, 0, 1.25), faL=(-.4, 0, .4), uaR=(.1, 0, -1.0), faR=(-1.0, 0, 0), thL=(-.25, 0, .22), shL=(.55, 0, 0), thR=(.05, 0, -.2), shR=(.12, 0, 0), ftL=(.6, 0, 0), ftR=(.6, 0, 0))
    return keys([(0, s), (.35, m), (.72, e), (.82, dict(e, spine=(-.06, 0, .1), pos=(0, .75, -.77))), (1, e)], t)
FLOOR = dict(root=(1.5, 0, .1), pos=(0, -.62, -.83), spine=(.04, 0, -.1), chest=(-.08, 0, 0), head=(-.2, 0, .8), uaL=(-2.6, 0, .4), faL=(-.6, 0, 0), uaR=(.1, 0, -.4), faR=(-.5, 0, 0), thL=(.05, 0, .25), shL=(.5, 0, 0), thR=(0, 0, -.12), shR=(.1, 0, 0), ftL=(.6, 0, 0), ftR=(.7, 0, 0))
KNEEL = dict(root=(.45, .1, 0), pos=(0, -.12, -.42), spine=(.4, 0, 0), chest=(.3, 0, 0), head=(.4, 0, 0), uaL=(-.5, 0, .3), faL=(-.8, 0, 0), uaR=(-.3, 0, -.3), faR=(-.6, 0, 0), thL=(-.5, 0, .1), shL=(1.75, 0, 0), thR=(-.3, 0, -.1), shR=(1.6, 0, 0), ftL=(.6, 0, 0), ftR=(.6, 0, 0))
def die_front(t, k): return keys([(0, z_base(k)), (.4, KNEEL), (.8, FLOOR), (1, FLOOR)], t)
def die_knees(t, k):
    """Se le doblan las piernas, aguanta un instante de rodillas y cae de lado."""
    kn = dict(KNEEL, root=(-.05, 0, .1), pos=(0, .02, -.44), spine=(.25, 0, .1), chest=(.2, 0, 0), head=(.55, .2, 0), uaL=(-.1, 0, .12), faL=(-.2, 0, 0), uaR=(-.05, 0, -.12), faR=(-.2, 0, 0), thL=(-.15, 0, .1), thR=(-.05, 0, -.1)); e = dict(kn, root=(.25, 1.45, .3), pos=(.42, -.1, -.78), spine=(.35, 0, .1), chest=(.2, 0, .1), head=(.3, .3, .2), uaL=(-.9, 0, .1), faL=(-.6, 0, 0), uaR=(-.4, 0, -.5), faR=(-.7, 0, 0), thL=(-.75, 0, .05), shL=(1.2, 0, 0), thR=(-.35, 0, 0), shR=(.9, 0, 0)); return keys([(0, z_base(k)), (.30, kn), (.52, dict(kn, spine=(.35, .1, .1), head=(.7, .3, 0))), (.86, e), (1, e)], t)
def die_blast(t, k):
    """Sale despedido, gira en el aire y rueda al caer."""
    a = dict(root=(-.9, .3, .6), pos=(0, .4, .25), spine=(-.5, 0, .3), chest=(-.4, 0, .2), head=(.5, .3, .3), uaL=(-2.4, 0, .9), faL=(-.3, 0, 0), uaR=(-1.9, 0, -1.1), faR=(-.5, 0, 0), thL=(-1.0, 0, .4), shL=(.7, 0, 0), thR=(.4, 0, -.4), shR=(1.1, 0, 0)); e = dict(FLOOR, root=(1.5, .1, 2.4), pos=(.2, .55, -.83), uaL=(-1.4, 0, 1.2), faL=(-.9, 0, 0), uaR=(-2.2, 0, -.6), thL=(-.3, 0, .5), shL=(1.1, 0, 0), head=(-.1, .2, -.9)); return keys([(0, z_base(k)), (.22, a), (.55, dict(a, root=(-2.2, .4, 1.6), pos=(.1, .6, -.2))), (.8, e), (1, e)], t)
def z_getup(t, k):
    """Desde el suelo boca abajo: apoya las manos, encoge una pierna y se incorpora."""
    push = dict(root=(1.05, 0, 0), pos=(0, -.30, -.52), spine=(-.35, 0, 0), chest=(-.2, 0, 0), head=(-.7, .15, 0), uaL=(-1.15, 0, .3), faL=(-.35, 0, 0), uaR=(-1.15, 0, -.3), faR=(-.35, 0, 0), thL=(-.7, 0, .1), shL=(1.5, 0, 0), thR=(-.2, 0, -.1), shR=(1.1, 0, 0), ftL=(.5, 0, 0), ftR=(.6, 0, 0), jaw=(.4, 0, 0)); half = dict(KNEEL, root=(.55, 0, 0), pos=(0, -.10, -.36), thL=(-1.65, 0, .1), shL=(1.45, 0, 0), ftL=(-.2, 0, 0), thR=(-.5, 0, -.1), shR=(1.5, 0, 0), head=(-.4, .2, 0), uaL=(-.9, 0, .1), faL=(-.3, 0, 0), jaw=(.3, 0, 0)); return keys([(0, FLOOR), (.16, dict(FLOOR, head=(-.7, 0, .2))), (.45, push), (.72, half), (1, z_base(k))], t)
def z_rise(t, k):
    """Sale de la tierra: primero las manos, luego la cabeza y los codos, y por último las piernas."""
    a = t*2*pi; up = dict(z_base(k), spine=(0, 0, 0), chest=(-.1, 0, 0), head=(-.35, 0, 0), uaL=(-3.0, 0, .12), faL=(-.1, 0, 0), uaR=(-2.85, 0, -.12), faR=(-.25, 0, 0), thL=(.05, 0, 0), thR=(.05, 0, 0), shL=(.1, 0, 0), shR=(.1, 0, 0), ftL=(.7, 0, 0), ftR=(.7, 0, 0)); q = lambda z, **o: dict(up, pos=(0, 0, z), **o)
    claw = .16*sin(a*5); el = dict(uaL=(-1.75, 0, .55), faL=(-.75, 0, 0), uaR=(-1.65, 0, -.55), faR=(-.85, 0, 0))
    return keys([(0, q(-2.12)), (.10, q(-1.72, uaL=(-2.9+claw, 0, .15), faL=(-.5, 0, 0))), (.24, q(-1.58, uaL=(-2.4+claw, 0, .2), faL=(-.9, 0, 0), uaR=(-2.95, 0, -.1), faR=(-.4+claw, 0, 0))), (.40, q(-1.12, head=(-.7, .2, .1), chest=(.1, 0, 0), jaw=(.9, 0, 0), **el)), (.50, q(-1.08, head=(-.6, -.2, -.1), chest=(.15, .1, 0), jaw=(.5, 0, 0), **el)),
                 (.68, dict(z_base(k), pos=(0, -.05, -.62), root=(.35, 0, 0), spine=(.45, 0, .15), chest=(.2, 0, 0), head=(-.5, .2, 0), uaL=(-1.0, 0, .35), faL=(-.2, 0, 0), uaR=(-.9, 0, -.35), faR=(-.25, 0, 0), thL=(-1.35, 0, .1), shL=(1.5, 0, 0), thR=(.1, 0, 0), shR=(.3, 0, 0), jaw=(.6, 0, 0))), (.84, dict(z_base(k), pos=(0, -.05, -.24), root=(.25, 0, 0), spine=(.45, 0, 0), thL=(-1.0, 0, .05), shL=(1.0, 0, 0), thR=(.15, 0, 0), shR=(.4, 0, 0))), (1, dict(z_base(k), **STAND))], t)
def z_crawl(t, k):
    """Sin piernas útiles: avanza a tirones con los brazos."""
    a = t*2*pi; o = dict(root=(1.40, .05*sin(a), .16*sin(a)), pos=(0, -.1, -.80), spine=(-.22, 0, .14*sin(a)), chest=(-.30, 0, .10*sin(a)), head=(-.95+.06*sin(2*a), .15*sin(a), .1*sin(a)), thL=(.05, 0, .14), shL=(.12, 0, 0), thR=(.0, 0, -.2), shR=(.3, 0, 0), ftL=(.7, 0, .2), ftR=(.8, 0, -.3), jaw=(.5+.2*sin(a), 0, 0))
    for K, ph, s in (('L', 0, 1), ('R', .5, -1)):
        u = (t+ph) % 1; r = lerp(-2.75, -1.05, u/.6) if u < .6 else lerp(-1.05, -2.75, ease((u-.6)/.4)); o['ua'+K] = (r, 0, s*(.35+.25*(u > .6)*sin(pi*(u-.6)/.4))); o['fa'+K] = (-.25-(.75*sin(pi*u/.6) if u < .6 else .2), 0, 0)
    return o
def z_crawlbite(t, k):
    p = z_crawl(.1, k); up = dict(p, spine=(-.45, 0, .1), chest=(-.45, 0, 0), head=(-1.1, 0, 0), uaL=(-2.9, 0, .3), faL=(-.2, 0, 0), uaR=(-2.2, 0, -.5), faR=(-.6, 0, 0), jaw=(1.0, 0, 0)); dn = dict(p, spine=(-.15, 0, -.1), chest=(-.1, 0, 0), head=(-.6, .2, 0), uaL=(-2.0, 0, .1), faL=(-.5, 0, 0), jaw=(.1, 0, 0)); return keys([(0, up), (.35, dn), (.6, dn), (1, up)], t)
def z_scream(t, k):
    a = t*2*pi; p = z_base(k); p.update(spine=(-.35+.04*sin(a*6), 0, 0), chest=(-.3, 0, 0), head=(-.6+.05*sin(a*7), 0, 0), uaL=(.4, 0, .9), faL=(-.6, 0, 0), uaR=(.4, 0, -.9), faR=(-.6, 0, 0), jaw=(1.1, 0, 0), thL=(-.2, 0, .15), shL=(.3, 0, 0), thR=(.1, 0, -.15), shR=(.2, 0, 0)); return p
def z_throw(t, k):
    """El bruto arranca un cascote del suelo y lo lanza por encima de la cabeza."""
    p0 = dict(z_base(k), **STAND); dn = dict(p0, root=(.35, 0, 0), spine=(.55, 0, 0), chest=(.4, 0, 0), uaL=(-1.0, 0, -.1), faL=(-.2, 0, 0), uaR=(-1.0, 0, .1), faR=(-.2, 0, 0), thL=(-.9, 0, .1), shL=(1.2, 0, 0), thR=(-.6, 0, -.1), shR=(1.1, 0, 0)); up = dict(p0, spine=(-.35, 0, 0), chest=(-.3, 0, 0), uaL=(-2.9, 0, -.05), faL=(-.5, 0, 0), uaR=(-2.9, 0, .05), faR=(-.5, 0, 0), head=(-.3, 0, 0)); go = dict(p0, root=(.15, 0, 0), spine=(.5, 0, 0), chest=(.3, 0, 0), uaL=(-1.2, 0, 0), faL=(-.1, 0, 0), uaR=(-1.2, 0, 0), faR=(-.1, 0, 0)); return keys([(0, p0), (.28, dn), (.36, dn), (.62, up), (.74, go), (1, p0)], t)

# soldado: el arma manda, las manos van por IK a la empuñadura
GRIP = dict(handR=(-.02, .0, -.05), handL=(.0, -.36, .01))
def s_hold(gunpos, gun, **k): return dict(GRIP, gunpos=gunpos, gun=gun, **k)
def s_idle(t, _):
    a = t*2*pi; return s_hold((-.08, -.26, -.24+.006*sin(a)), (.45, 0, .55), spine=(.03+.015*sin(a), 0, -.08), head=(.02, 0, .18*sin(a)), thL=(-.1, 0, .06), shL=(.12, 0, 0), thR=(.08, 0, -.08), shR=(.1, 0, 0))
def s_run(t, _):
    a = t*2*pi; p = s_hold((-.05, -.27, -.22+.02*sin(2*a)), (.35, 0, .75), root=(.14, .03*sin(a), .12*sin(a)), spine=(.16, 0, -.2*sin(a)), chest=(.05, 0, -.08*sin(a)), head=(-.22, 0, .12*sin(a))); p.update(gait(t, .74, 1.35, .08, duty=.40, lean=.14)); return p
def rec(t): return max(0, 1-t*3.2)
def s_fire(t, _): r = rec(t); return s_hold((-.09, -.22+.035*r, -.01+.008*r), (-.02*r, 0, 0), root=(0, 0, .35), spine=(.12-.02*r, 0, -.1), chest=(.06, 0, -.25), head=(.06, .16, .02), thL=(-.38, 0, 0), shL=(.42, 0, 0), thR=(.28, 0, -.1), shR=(.22, 0, 0), ftR=(-.3, 0, -.4))
def s_kneel(t, _): r = rec(t); return s_hold((-.09, -.24+.03*r, -.01), (-.015*r, 0, 0), root=(0, 0, .3), pos=(0, .05, -.42), spine=(.1, 0, -.1), chest=(.05, 0, -.2), head=(.05, .16, 0), thL=(-1.45, 0, .05), shL=(1.5, 0, 0), thR=(-.12, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))
def s_prone(t, _): r = rec(t); return dict(GRIP, gunpos=(-.05, -.02+.03*r, .20), gun=(-1.38, 0, 0), root=(1.42, 0, 0), pos=(0, -.1, -.78), spine=(-.12, 0, 0), chest=(-.12, 0, 0), head=(-1.05, 0, 0), thL=(.05, 0, .25), shL=(.05, 0, 0), thR=(.02, 0, -.3), shR=(.1, 0, 0), ftL=(.9, 0, .4), ftR=(.9, 0, -.4), poleL=Vector((1, -.2, .4)), poleR=Vector((-1, -.2, .4)))
def s_die(t, _):
    p = die_back(t, .1); p.update(gunpos=(-.1-.4*ease(t), -.2-.1*t, -.2-.2*t), gun=(.4, 0, .6+1.2*t)); return p
def s_heal(t, _): a = t*2*pi; return s_hold((-.0, -.32, -.38+.03*sin(a*2)), (1.0, 0, .2*sin(a)), pos=(0, .05, -.44), spine=(.3, 0, 0), chest=(.15, 0, 0), head=(.2, 0, .1*sin(a)), thL=(-1.4, 0, .1), shL=(1.5, 0, 0), thR=(-.1, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))

# posturas de combate: agacharse tras la cobertura, avanzar encarado, cuerpo a tierra, arrastrar a un herido, granada y recarga
def s_low(t, _):
    a = t*2*pi; return s_hold((-.04, -.20, -.30+.008*sin(a)), (1.05, 0, .35), root=(0, 0, .25), pos=(0, .06, -.50), spine=(.42+.02*sin(a), 0, -.05), chest=(.28, 0, -.1), head=(-.30, .05, .25*sin(a)), thL=(-1.62, 0, .12), shL=(1.72, 0, 0), thR=(-.30, 0, -.22), shR=(2.0, 0, 0), ftR=(.55, 0, 0))
def s_glide(t, _):
    a = t*2*pi; p = s_hold((-.09, -.24+.006*sin(2*a), -.03+.008*sin(2*a)), (.03, 0, 0), root=(.05, 0, .28), pos=(0, 0, -.14), spine=(.24, 0, -.12-.05*sin(a)), chest=(.10, 0, -.2), head=(-.05, .14, 0)); g = gait(t, .52, 1.05, .05, duty=.55, lean=.05, bend=.42); p.update(g); return p
def s_crawl(t, _):
    a = t*2*pi; s = sin(a); return dict(GRIP, gunpos=(-.05, -.10+.05*s, .13), gun=(-1.20, 0, .25), root=(1.42, .10*s, .10*s), pos=(0, -.05, -.80), spine=(-.18, .06*s, .10*s), chest=(-.15, 0, -.12*s), head=(-.95, 0, .1*s), thL=(-.55-.45*s, 0, .62), shL=(1.05+.5*s, 0, 0), thR=(-.55+.45*s, 0, -.62), shR=(1.05-.5*s, 0, 0), ftL=(.7, 0, .4), ftR=(.7, 0, -.4), poleL=Vector((1, -.2, .4)), poleR=Vector((-1, -.2, .4)))
def s_drag(t, _):
    a = t*2*pi; p = dict(gunpos=(.10, .12, -.22), gun=(1.2, 0, 1.2), root=(.10, 0, .05*sin(a)), pos=(0, 0, -.26), spine=(.55+.05*sin(2*a), 0, 0), chest=(.30, 0, 0), head=(-.45, 0, .25*sin(a)), uaL=(-.75, 0, -.08), faL=(-.18, 0, 0), uaR=(-.75, 0, .08), faR=(-.18, 0, 0)); g = gait(1-t, .36, .9, .05, duty=.6, lean=-.1, bend=.55); p.update(g); return p
def s_hurt(t, _):
    a = t*2*pi; s = sin(a); return dict(root=(-1.45+.03*s, .05*s, 0), pos=(0, .15, -.85), gunpos=(-.30, -.05, -.35), gun=(.3, 0, 1.5), spine=(.14+.05*s, 0, .06), chest=(.12+.04*s, 0, 0), head=(.30+.10*s, 0, .25*s), uaL=(-.55-.06*s, 0, -.28), faL=(-1.55, 0, 0), uaR=(-.45+.05*s, 0, .30), faR=(-1.65, 0, 0), thL=(-.75-.12*s, 0, .16), shL=(1.35+.1*s, 0, 0), thR=(-.10, 0, -.16), shR=(.25-.08*s, 0, 0))
def s_throw(t, _):
    st = dict(thL=(-.35, 0, .05), shL=(.35, 0, 0), thR=(.30, 0, -.1), shR=(.25, 0, 0)); G = dict(gunpos=(.02, -.18, -.26), gun=(.6, 0, .9)); a = dict(G, root=(0, 0, .2), spine=(.05, 0, 0), chest=(0, 0, 0), head=(0, .0, 0), uaL=(-.5, 0, -.2), faL=(-1.0, 0, 0), uaR=(-.6, 0, .1), faR=(-1.5, 0, 0), **st); b = dict(a, root=(0, 0, -.45), spine=(-.18, 0, -.25), chest=(-.12, 0, -.35), uaR=(.55, 0, -.9), faR=(-1.35, 0, 0), uaL=(-1.45, 0, -.1), faL=(-.25, 0, 0)); c = dict(a, root=(0, 0, .55), spine=(.35, 0, .2), chest=(.25, 0, .3), uaR=(-2.2, 0, .1), faR=(-.25, 0, 0), uaL=(-.2, 0, -.3)); return keys([(0, a), (.38, b), (.56, c), (.72, dict(c, uaR=(-1.0, 0, .2))), (1, a)], t)
def s_reload(t, _):
    k = sin(min(1, max(0, (t-.12)/.5))*pi); j = sin(min(1, max(0, (t-.62)/.25))*pi); p = s_kneel(.9, 0); p.update(gunpos=(-.05, -.22, -.14), gun=(.25-.12*k, .35, .30), handL=(.02+.04*k, -.13+.10*k+.12*j, -.15-.24*k+.18*j), head=(.32-.1*j, .1, -.1), spine=(.16, 0, -.05)); return p
CB = [('low', s_low, 8, 2.6, 1), ('walk', s_glide, 14, .82, 1), ('crawl', s_crawl, 14, 1.25, 1), ('drag', s_drag, 12, .95, 1), ('hurt', s_hurt, 10, 2.2, 1), ('throw', s_throw, 13, 1.0, 0), ('reload', s_reload, 12, 1.9, 0)]

# trabajadores: pico al hombro o al suelo, y manos ocupadas en el banco
def s_walk(t, _):
    a = t*2*pi; p = s_hold((-.07, -.26, -.23+.01*sin(2*a)), (.4, 0, .6), spine=(.06, 0, -.1*sin(a)), head=(-.05, 0, .08*sin(a))); p.update(gait(t, .42, .75)); return p
def s_mine(t, _):
    k = (1-cos(min(1, t/.55)*pi))/2 if t < .55 else 1-ease((t-.55)/.45); k = 1-k   # 1 arriba, 0 golpe
    return dict(gunpos=(-.05, -.30-.05*k, -.34+.52*k), gun=(.85-1.75*k, 0, .15), handR=(-.02, .12, -.03), handL=(0, -.22, 0), spine=(.55-.62*k, 0, .1), chest=(.25-.3*k, 0, 0), head=(-.25+.2*k, 0, 0), thL=(-.5, 0, .08), shL=(.55, 0, 0), thR=(.22, 0, -.1), shR=(.3, 0, 0), ftR=(-.3, 0, 0))
def s_work(t, _):
    a = t*2*pi; return s_hold((-.0+.03*sin(a), -.36, -.20+.02*sin(a*2)), (.25, 0, 1.3+.12*sin(a)), spine=(.12, 0, .05*sin(a)), head=(.3, 0, .15*sin(a)), thL=(-.08, 0, .06), shL=(.1, 0, 0), thR=(.06, 0, -.07), shR=(.08, 0, 0))
WC = [('idle', s_idle, 12, 3, 1), ('walk', s_walk, 16, 1.0, 1), ('run', s_run, 16, .66, 1), ('mine', s_mine, 16, 1.25, 1), ('work', s_work, 12, 2.6, 1), ('die_a', s_die, 14, .95, 0)]

ZC = [('idle', z_idle, 12, 2.6, 1), ('walk', z_walk, 18, 1.2, 1), ('walk_b', z_limp, 18, 1.35, 1), ('walk_c', z_reach, 18, 1.15, 1), ('run', z_run, 14, .62, 1), ('run_b', z_sprint, 14, .6, 1), ('attack', z_attack, 12, .9, 1), ('bite', z_bite, 14, 1.15, 1), ('hit_a', flinch(1), 7, .34, 0), ('hit_b', flinch(-1), 7, .34, 0),
      ('die_a', die_back, 13, .95, 0), ('die_b', die_front, 13, 1.05, 0), ('die_c', die_knees, 15, 1.35, 0), ('die_d', die_blast, 13, .9, 0), ('getup', z_getup, 18, 1.7, 0), ('rise', z_rise, 30, 2.5, 0), ('crawl', z_crawl, 16, 1.25, 1), ('crawl_bite', z_crawlbite, 10, .8, 1)]
SC = [('idle', s_idle, 10, 3, 1), ('run', s_run, 16, .66, 1), ('fire', s_fire, 5, .2, 1), ('kneel', s_kneel, 5, .2, 1), ('prone', s_prone, 5, .2, 1), ('die_a', s_die, 14, .95, 0)]
FREE = ('die_a', 'die_b', 'die_c', 'die_d', 'prone', 'getup', 'rise', 'crawl', 'crawl_bite', 'hurt', 'sleep')   # clips que no plantan los pies

# ---------- modelos ----------
SK = ['#8f9474', '#8a8468', '#7a8268', '#9a9080']; BL = '#4e0f0c'
def head(B, skin, hair=None, jaw=True, r=.105, blood=True):
    h = B.J['head']; H = h.z/1.53; B.cap('chest', h+Vector((0, .01, -.08))*H, h+Vector((0, 0, .06))*H, .055*H, .05*H, skin); B.sph('head', h+Vector((0, .005, .17))*H, r*H, skin, (.86, 1, 1.12)); B.sph('jaw' if jaw else 'head', h+Vector((0, -.04, .085))*H, .062*H, BL if blood else skin, (1, 1, .8))
    for s in (-1, 1): B.sph('head', h+Vector((s*.038, -.088, .18))*H, .022*H, '#1a0f0c', hard=True, sub=1)
    if hair: B.sph('head', h+Vector((0, .025, .20))*H, r*1.1*H, hair, (.9, 1, 1.02))
def torso(B, shirt, pants, k=1.0, belly=0):
    J = B.J; H = J['head'].z/1.53; c = J['chest']; s = J['spine']; w = J['uaL'].x
    B.cap('root', J['thL']+Vector((0, 0, .03)), J['thR']+Vector((0, 0, .03)), .105*k*H, .105*k*H, pants, cloth=2); B.cap('spine', s, c, (.125+belly)*k*H, .135*k*H, shirt, .8, cloth=1)
    B.cap('chest', (w*.55, 0, J['uaL'].z-.09*H), (-w*.55, 0, J['uaL'].z-.09*H), .135*k*H, .135*k*H, shirt, .8, cloth=1); B.cap('chest', J['uaL'], J['uaR'], .07*k*H, .07*k*H, shirt, cloth=1)
def gore(B, n=9):
    for _ in range(n):
        b = B.r.choice(['chest', 'spine', 'uaL', 'faR', 'thL', 'shR', 'head']); o = B.r.choice([x for x in B.org if x['bone'] == b] or B.org); v = B.r.choice(o.data.vertices).co; B.sph(b, v, B.r.uniform(.03, .065), BL, sub=1)

BONE = '#cbbd98'; FL = '#6d1a14'
def face(B, skin, r=.105, eyes='#d9d2a8', lip=True):
    """Cuencas hundidas, ojos velados, nariz comida y dientes a la vista."""
    h = B.J['head']; H = h.z/1.53; P = lambda x, y, z: h+Vector((x, y, z))*H
    for s in (-1, 1): B.sph('head', P(s*.038, -.080, .178), .018*H, eyes, hard=True, sub=1); B.sph('head', P(s*.038, -.095, .178), .007*H, '#3a0f0a', hard=True, sub=1); B.sph('head', P(s*.092, .0, .165), .026*H, skin, (.45, 1, 1.3))
    B.sph('head', P(0, -.092, .145), .017*H, '#2a100c', (.8, .8, 1.2), hard=True, sub=1)
    if lip:
        for i in range(5): B.box('head', P(-.028+.014*i, -.090+abs(i-2)*.004, .112), (.010*H, .010*H, .020*H), '#d8caa0', bevel=0); B.box('jaw', P(-.026+.013*i, -.088+abs(i-2)*.004, .078), (.009*H, .010*H, .016*H), '#c9b98a', bevel=0)
def ribs(B, side=1, z=0, n=5, y=-.105):
    """Herida abierta en el costado con las costillas a la vista."""
    c = B.J['chest']; H = B.J['head'].z/1.53; B.sph('chest', c+Vector((side*.085, y+.022, .05+z))*H, .085*H, FL, (1, .55, 1.25))
    for i in range(n): q = -.055+i*.034; B.rod('chest', c+Vector((side*.025, y-.034, .05+z+q))*H, c+Vector((side*.105, y-.012, .066+z+q))*H, .009*H, .009*H, BONE, 4); B.rod('chest', c+Vector((side*.105, y-.012, .066+z+q))*H, c+Vector((side*.142, y+.055, .072+z+q))*H, .009*H, .007*H, BONE, 4)
def rags(B, bone, c, rad, col, n=8, l=.12, z=0, sq=.8):
    c = Vector(c); r = B.r
    for i in range(n): a = i*math.tau/n+r.uniform(-.1, .1); w = math.tau/n*.62; q = lambda t, k, dz: c+Vector((cos(t)*rad*k, sin(t)*rad*k*sq, z+dz)); L = l*r.uniform(.45, 1.25); B.flap(bone, [q(a-w/2, 1, .02), q(a+w/2, 1, .02), q(a+w*.25, 1.10, -L*.7), q(a-w*.05, 1.13, -L)], col)
def stump(B, k='R'):
    e, h = B.J['fa'+k], B.J['ha'+k]; B.rod('fa'+k, e.lerp(h, .45), e.lerp(h, .95), .018, .013, BONE, 5); B.sph('fa'+k, e.lerp(h, .45), .05, FL)
def z_man():
    """Oficinista: camisa rota, corbata y un costado abierto."""
    J = skeleton(); B = Body(J, 1); sk = '#8b9072'; sh = '#a39a86'; pa = '#3f4450'; torso(B, sh, pa, 1.0); B.limbs(sk, sh, pa, '#241d18', 1, .42); head(B, sk, '#2f261c'); face(B, sk); B.fingers(sk, 1, .55); ribs(B, 1); c = J['chest']
    B.flap('chest', [c+Vector((-.012, -.118, .15)), c+Vector((.022, -.118, .15)), c+Vector((.045, -.140, -.02)), c+Vector((.012, -.145, -.09)), c+Vector((-.022, -.138, -.02))], '#6b2320', 0); rags(B, 'spine', J['spine'], .150, sh, 9, .12, -.02); rags(B, 'faL', J['faL'].lerp(J['haL'], .42), .052, sh, 5, .07, sq=1); rags(B, 'faR', J['faR'].lerp(J['haR'], .42), .052, sh, 5, .07, sq=1); B.cyl('root', (0, 0, J['thL'].z+.10), .137, .035, '#2a1c12', seg=12); gore(B, 11); return J, B, .38
def z_woman():
    J = skeleton(.95, 1, .88); B = Body(J, 2); sk = '#98937e'; dr = '#8f4f4c'; torso(B, dr, dr, .9); B.limbs(sk, dr, sk, '#3a2a22', .86, 0, shorts=True); head(B, sk, '#3a2418'); face(B, sk, eyes='#c8c8b8'); B.fingers(sk, .9, .4); h = J['head']
    B.cap('head', h+Vector((0, .07, .2)), h+Vector((0, .1, -.14)), .085, .055, '#3a2418'); r = B.r; [B.rod('head', h+Vector((s*r.uniform(.05, .1), r.uniform(-.05, .08), .2)), h+Vector((s*r.uniform(.07, .13), r.uniform(-.08, .1), -.08+r.uniform(-.06, .05))), .02, .003, '#3a2418', 4) for s in (-1, 1) for _ in range(4)]
    B.cap('root', (0, 0, .9), (0, .0, .64), .14, .185, dr, .8, cloth=1); rags(B, 'root', (0, 0, .60), .185, dr, 11, .16); B.sph('thL', J['thL'].lerp(J['shL'], .55)+Vector((.02, -.05, 0)), .05, FL); gore(B, 12); return J, B, .3
def z_runner():
    """Corredor: torso desnudo, piel tensa y costillas marcadas."""
    J = skeleton(1.0, 1.1, .92); B = Body(J, 3); sk = '#a48f78'; torso(B, sk, '#39424e', .8); B.limbs(sk, sk, '#39424e', sk, .78, 0); head(B, sk, None, r=.1); face(B, sk, eyes='#e8d060'); B.fingers(sk, 1.05, .35, claw='#3a2a20'); c = J['chest']
    for i in range(5): [B.cap('chest', c+Vector((s*.022, -.098, -.05+i*.045)), c+Vector((s*.105, -.055, -.03+i*.045)), .013, .012, '#7d6550') for s in (-1, 1)]
    B.cap('chest', J['uaL']+Vector((-.02, -.05, .01)), J['uaR']+Vector((.02, -.05, .01)), .016, .016, '#8a725c'); rags(B, 'shL', J['shL'].lerp(J['ftL'], .25), .068, '#39424e', 6, .12, sq=1); rags(B, 'shR', J['shR'], .072, '#39424e', 6, .12, sq=1); B.sph('chest', c+Vector((-.09, .07, .12)), .06, FL); gore(B, 16); return J, B, .5
def z_bloat():
    J = skeleton(1.12, 1.0, 1.35); B = Body(J, 4); sk = '#85845c'; torso(B, sk, '#4c4632', 1.5, .1); B.limbs(sk, sk, '#4c4632', '#2c241e', 1.45, 0, 1.2); head(B, sk, r=.115); face(B, sk, .115); B.fingers(sk, 1.25, .5); c = J['spine']
    B.sph('spine', c+Vector((0, -.10, .10)), .34, '#93905f', (1.05, 1, 1.05), rough=.25); r = B.r
    for _ in range(26): a, u = r.uniform(0, 6.28), r.uniform(-.7, .9); B.sph(r.choice(['spine', 'chest']) if u > .3 else 'spine', c+Vector((cos(a)*.31*math.sqrt(1-u*u*.7), -.08+sin(a)*.31*math.sqrt(1-u*u*.7), .14+u*.33)), r.uniform(.03, .08), r.choice(['#bfa945', '#a9b04a', '#8a5a3a']), sub=2)
    for i in range(7): a = -1.9+i*.55; B.rod('spine', c+Vector((cos(a-1.57)*.1, -.40+abs(i-3)*.03, .30-.02*i)), c+Vector((cos(a-1.57)*.30, -.24, -.08)), .008, .004, '#5b3a4a', 4)
    rags(B, 'chest', J['chest']+Vector((0, 0, .02)), .30, '#6a6450', 9, .20); B.sph('spine', c+Vector((.16, -.33, -.02)), .09, FL); gore(B, 8); return J, B, .2
def z_brute():
    J = skeleton(1.5, 1.35, 1.75, .85); B = Body(J, 5); sk = '#8b6f62'; torso(B, sk, '#3a3530', 1.9, .05); B.limbs(sk, sk, '#3a3530', '#241e1a', 1.55, 0, 2.0); head(B, sk, r=.1); face(B, sk, eyes='#e8b040'); B.fingers(sk, 2.0, .45, claw='#c9b98a'); u = J['uaL']; r = B.r
    for s in (-1, 1): B.sph('chest', (s*u.x*.8, .06, u.z+.03), .30, '#7a5a50', rough=.4); B.cap('fa'+('L' if s > 0 else 'R'), J['faL' if s > 0 else 'faR'], J['haL' if s > 0 else 'haR'], .16, .2, '#6e4b44'); B.sph('chest', (s*.17, -.24, u.z-.14), .19, '#8f7264', (1, .7, .9)); [B.rod('fa'+('L' if s > 0 else 'R'), J['faL' if s > 0 else 'faR'].lerp(J['haL' if s > 0 else 'haR'], q)+Vector((s*.10, 0, 0)), J['faL' if s > 0 else 'faR'].lerp(J['haL' if s > 0 else 'haR'], q)+Vector((s*.30, r.uniform(-.06, .06), .10)), .035, .004, BONE, 5) for q in (.25, .5, .75)]
    B.sph('chest', (0, .22, u.z), .34, '#7a5a50', rough=.4)
    for i in range(11): a = r.uniform(-1.2, 1.2); B.rod('chest', (sin(a)*.38, .28, u.z+.10+r.uniform(-.15, .1)), (sin(a)*.66, .56, u.z+.38+r.uniform(-.2, .1)), .05, .006, BONE, 6)
    B.cyl('chest', (0, 0, u.z-.42), .335, .06, '#4d4a46', seg=16); [B.box('chest', (cos(a)*.34, sin(a)*.34, u.z-.42), (.07, .07, .09), '#6a6660', (0, 0, a)) for a in [i*.785 for i in range(8)]]; ribs(B, -1, -.02, 4, -.20); gore(B, 16); return J, B, .5
def z_scr():
    J = skeleton(1.22, 1.35, .85, 1.08); B = Body(J, 6); sk = '#c4b8a8'; torso(B, sk, '#5a2f2c', .78); B.limbs(sk, sk, '#5a2f2c', sk, .74, 0, .9); head(B, sk, '#7c1f1c', r=.1); face(B, sk, eyes='#f4f0e0'); h = J['head']; r = B.r
    B.cap('jaw', h+Vector((0, -.05, .08)), h+Vector((0, -.09, -.06)), .055, .03, BL); [B.rod('head', h+Vector((s*r.uniform(.03, .11), r.uniform(-.04, .1), .24)), h+Vector((s*r.uniform(.08, .19), r.uniform(-.02, .2), -.12+r.uniform(-.22, .05))), .022, .003, '#6a1a18', 4) for s in (-1, 1) for _ in range(8)]
    for k in ('L', 'R'):
        e, d = J['fa'+k], (J['ha'+k]-J['fa'+k]).normalized()
        for i in (-1.5, -.5, .5, 1.5): p0 = J['ha'+k]+d*.08+Vector((0, i*.026, 0)); p1 = p0+d*.13+Vector((0, i*.022, 0)); B.rod('fa'+k, p0, p1, .013, .011, sk, 5); B.rod('fa'+k, p1, p1+d*.17+Vector((0, i*.01-.03, 0)), .011, .002, '#3a1a16', 5)
    rags(B, 'root', J['spine']+Vector((0, 0, -.12)), .16, '#5a2f2c', 10, .34); c = J['chest']; [B.cap('chest', c+Vector((s*.02, -.10, -.05+i*.05)), c+Vector((s*.10, -.06, -.02+i*.05)), .011, .010, '#8f7f70') for i in range(5) for s in (-1, 1)]; gore(B, 10); return J, B, .25

CAMO = 2.5   # el dibujo del camuflaje lo pone el sombreador sobre esta tela
UN, UD, VE, HE, CT = '#948a66', '#8b815e', '#6f694a', '#857b5a', '#8a6f4c'
def kit(B, helmet=True, plates=True, pads=True, light=True, white=False):
    """Equipo del soldado: casco con soporte de visor, chaleco portaplacas, portacargadores, radio y rodilleras."""
    J = B.J; h = J['head']; u = J['uaL'].z; bk = '#24231f'; P = lambda x, y, z: h+Vector((x, y, z))
    if helmet:
        B.sph('head', P(0, .012, .205), .128, HE, (.96, 1.12, .92), cloth=CAMO); B.cap('head', P(0, .055, .17), P(0, .075, .12), .108, .085, HE, cloth=CAMO)
        for s in (-1, 1): B.box('head', P(s*.121, .015, .20), (.012, .13, .026), bk, bevel=0); B.sph('head', P(s*.108, .01, .145), .040, '#4a4836', (.55, 1, 1.15), hard=True, sub=1); B.rod('head', P(s*.095, -.03, .12), P(s*.035, -.085, .045), .007, .007, '#5a5238', 4)
        B.box('head', P(0, -.131, .225), (.045, .018, .05), bk, bevel=0); B.box('head', P(0, -.150, .255), (.035, .05, .030), bk, bevel=0); B.box('head', P(0, .150, .215), (.07, .03, .05), VE, bevel=0); B.box('head', P(0, -.096, .176), (.150, .034, .042), '#1a1c1c', bevel=.008); B.box('head', P(0, -.114, .178), (.128, .006, .028), '#4a4326', bevel=0)
        if light: B.box('head', P(.124, -.055, .205), (.022, .05, .022), '#3a3a34', bevel=0)
        if white: B.box('head', P(0, -.118, .262), (.075, .012, .055), '#e6e4d8', (-.5, 0, 0), 0); B.box('head', P(0, -.126, .262), (.05, .010, .016), '#1f8a55', (-.5, 0, 0), 0); B.box('head', P(0, -.126, .262), (.016, .010, .044), '#1f8a55', (-.5, 0, 0), 0)
    if plates:
        B.cap('chest', (0, 0, u-.08), (0, 0, u-.30), .160, .152, VE, .90, cloth=CAMO); B.box('chest', (0, -.150, u-.16), (.255, .035, .29), VE, bevel=.012); B.box('chest', (0, .150, u-.15), (.265, .035, .31), VE, bevel=.012); [B.box('chest', (s*.105, 0, u+.045), (.06, .24, .025), VE, bevel=0) for s in (-1, 1)]
        for i in range(3): B.box('chest', (-.082+.082*i, -.188, u-.235), (.070, .045, .125), CT, bevel=.008); B.box('chest', (-.082+.082*i, -.186, u-.155), (.030, .030, .05), bk, bevel=0)
        B.box('chest', (0, -.176, u-.085), (.12, .02, .06), CT, bevel=0); B.box('chest', (.045, -.180, u-.045), (.06, .006, .035), '#4d5a3a', bevel=0); B.box('chest', (.165, -.05, u-.20), (.05, .09, .15), '#3b3b32', bevel=0); B.rod('chest', (.17, -.03, u-.13), (.175, .02, u+.24), .006, .003, bk, 4); B.box('spine', (-.165, .06, u-.33), (.06, .11, .12), CT, bevel=.008); B.cyl('spine', (0, 0, u-.40), .152, .045, '#5f5638', seg=14); B.box('thR', J['thR']+Vector((-.092, -.01, -.13)), (.05, .10, .16), bk, bevel=.008)
        for z in (-.13, -.18, -.23): B.box('chest', (0, .171, u+z), (.23, .006, .016), CT, bevel=0)
    if pads:
        for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.062, -.02)), (.095, .04, .125), CT, bevel=.014); B.box('th'+s, J['th'+s]+Vector((.085 if s == 'L' else -.085, 0, -.24)), (.04, .13, .14), UD, bevel=.01, cloth=CAMO)
        B.box('uaL', J['uaL']+Vector((.052, 0, -.10)), (.012, .075, .055), '#5a6a88', bevel=0); B.box('uaR', J['uaR']+Vector((-.052, 0, -.10)), (.012, .07, .07), '#4d4a34', bevel=0)
def weapon(B, kind):
    """Armas: M4A1, M240B, M2010, lanzagranadas M32, Javelin, lanzallamas."""
    g = B.J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#1f1e1b'; tn = '#8b7750'; gy = '#3a3933'; P = (pi/2, 0, 0); X = lambda c, s, col=bk, rot=(0, 0, 0): B.box('gun', G(*c), s, col, rot, 0); C = lambda c, r, h, col=bk, seg=7, r2=None: B.cyl('gun', G(*c), r, h, col, P, seg, r2)
    if kind in ('rifle', 'medic'):
        X((0, -.06, .0), (.036, .26, .070)); X((0, -.31, .008), (.044, .26, .050), tn); X((0, -.31, .037), (.022, .26, .012)); C((0, -.51, .010), .011, .20); C((0, -.625, .010), .016, .055); X((0, .17, .0), (.018, .22, .022)); X((0, .245, -.014), (.032, .09, .095), tn); X((0, .02, -.085), (.028, .045, .105), tn, (-.35, 0, 0)); X((0, -.13, -.110), (.026, .062, .150), tn, (.22, 0, 0)); X((0, -.07, .072), (.036, .095, .055)); X((0, -.122, .074), (.028, .008, .036), '#7a3a5a'); X((0, -.30, .058), (.040, .065, .026), tn); X((0, -.36, -.050), (.024, .030, .075)); X((.03, -.40, .012), (.022, .085, .022))
    elif kind == 'mg':
        X((0, -.06, .0), (.055, .40, .100)); X((0, .24, -.012), (.038, .22, .095), gy); X((0, .05, -.090), (.030, .050, .115), gy, (-.3, 0, 0)); C((0, -.50, .018), .017, .56); C((0, -.80, .018), .024, .08); C((0, -.42, -.025), .012, .34, gy); X((0, -.34, .050), (.045, .20, .016), gy); X((0, -.33, .095), (.012, .12, .022)); X((.10, -.10, -.060), (.13, .17, .150), '#5c5a3e'); X((0, .0, .072), (.045, .13, .050)); [B.rod('gun', G(0, -.66, 0), G(s*.12, -.72, -.21), .010, .008, bk, 5) for s in (-1, 1)]
        for i in range(9): a = i/8; B.rod('gun', G(.10-.075*a, -.06-.012*i, .02+.045*sin(a*pi)), G(.10-.075*a, -.14-.012*i, .02+.045*sin(a*pi)), .010, .004, '#c9a24a', 4)
    elif kind == 'sniper':
        X((0, -.05, .0), (.045, .46, .070), tn); X((0, .28, -.010), (.036, .20, .105), tn); X((0, .30, .055), (.034, .12, .025), tn); X((0, .06, -.085), (.030, .05, .110), tn, (-.3, 0, 0)); X((0, -.33, .008), (.044, .22, .055), tn); C((0, -.62, .014), .014, .42); C((0, -.94, .014), .025, .24, gy, 9); C((0, -.05, .092), .021, .30, bk, 9); C((0, -.225, .092), .034, .07, bk, 9); C((0, .105, .092), .028, .05, bk, 9); X((0, -.05, .058), (.026, .14, .030)); X((0, -.10, -.075), (.028, .08, .070)); [B.rod('gun', G(0, -.42, -.01), G(s*.11, -.46, -.22), .009, .007, bk, 5) for s in (-1, 1)]
    elif kind == 'gren':
        C((0, -.12, -.012), .072, .17, gy, 9); [C((cos(i*1.047)*.044, -.207, -.012+sin(i*1.047)*.044), .019, .006, '#b98a34', 6) for i in range(6)]; C((0, -.36, .022), .030, .32, bk, 9); C((0, -.525, .022), .036, .04, gy, 9); X((0, .02, .0), (.045, .13, .085)); X((0, .20, .0), (.030, .24, .035), gy); X((0, .31, -.015), (.036, .06, .115), gy); X((0, .04, -.095), (.030, .05, .120), gy, (-.3, 0, 0)); X((0, -.34, -.060), (.028, .035, .095), gy); X((0, -.04, .078), (.036, .10, .055)); X((0, -.093, .080), (.028, .008, .036), '#7a3a5a')
    elif kind == 'at':
        C((0, -.02, .115), .072, 1.10, '#5c6046', 12); C((0, -.60, .115), .108, .14, '#3b3c30', 12); C((0, .56, .115), .100, .12, '#3b3c30', 12); X((.0, -.22, -.045), (.20, .20, .185), '#4c4f3b'); X((-.045, -.325, -.030), (.075, .012, .075), '#1a2a34'); X((.055, -.325, -.045), (.045, .012, .045), '#1a2a34'); X((0, -.10, -.045), (.07, .05, .06)); [X((s*.12, -.18, -.06), (.03, .05, .13)) for s in (-1, 1)]; X((0, .20, .195), (.03, .32, .03))
    elif kind == 'op':
        X((0, -.06, .0), (.036, .26, .070)); X((0, -.29, .008), (.044, .22, .050)); C((0, -.52, .010), .024, .26, '#2c2b27', 9); X((0, .17, .0), (.018, .20, .022)); X((0, .235, -.014), (.032, .08, .090)); X((0, .02, -.085), (.028, .045, .105), bk, (-.35, 0, 0)); X((0, -.13, -.105), (.026, .058, .145), gy, (.22, 0, 0)); X((0, -.05, .070), (.038, .07, .055)); X((0, -.09, .072), (.030, .008, .036), '#3a7a6a'); X((0, .03, .072), (.032, .05, .05), gy); X((0, -.30, .050), (.040, .075, .028)); X((0, -.33, -.045), (.026, .034, .075))
    elif kind == 'sap':
        X((0, -.06, .0), (.036, .24, .070)); X((0, -.28, .008), (.044, .20, .050), tn); C((0, -.45, .010), .012, .20); X((0, .16, .0), (.030, .16, .06), tn); X((0, .02, -.085), (.028, .045, .105), tn, (-.35, 0, 0)); X((0, -.13, -.110), (.026, .062, .150), tn, (.22, 0, 0)); X((0, -.07, .070), (.034, .08, .05)); C((0, -.26, -.055), .024, .22, gy, 9); X((0, -.16, -.055), (.03, .05, .07), gy)
    elif kind == 'flame':
        C((0, -.22, 0), .030, .62, gy, 9); C((0, -.60, 0), .050, .18, bk, 9); C((0, -.70, 0), .036, .03, '#c26a2a', 9); X((0, .04, -.07), (.036, .05, .13)); X((0, -.34, -.06), (.03, .04, .10)); X((0, -.10, .03), (.05, .16, .05), '#8a3a24'); B.rod('gun', G(0, .10, -.01), G(.10, .34, -.10), .020, .020, bk, 6)
def soldier(kind):
    global HE, VE, CT
    J = skeleton(); B = Body(J, 7); med = kind == 'medic'; un, ud = (UN, UD) if kind != 'op' else ('#3f4238', '#33362e'); sk = '#a87c58' if kind not in ('mg', 'gren') else '#7d5a40'; h = J['head']; u = J['uaL'].z; r = B.r
    torso(B, un, ud, 1.02); B.limbs(un, un, ud, CT, 1.10, .92); [o.__setitem__('cloth', 1) for o in B.org if o['bone'][:2] == 'fa']; head(B, sk, jaw=False, blood=False); B.fingers('#5d5238', 1, .75)
    for o in B.org:
        if o['cloth']: o['cloth'] = CAMO
    for s in ('L', 'R'): B.sph('fa'+s, J['ha'+s]+(J['ha'+s]-J['fa'+s]).normalized()*.035, .047, '#5d5238')
    if kind == 'op':
        old = HE, VE, CT; HE, VE, CT = '#2e3029', '#34352c', '#2b2c26'
    kit(B, white=med); weapon(B, kind)
    if kind == 'op': HE, VE, CT = old
    if kind == 'medic':
        B.box('chest', (0, .245, u-.13), (.31, .17, .40), CT, bevel=.03); B.box('chest', (0, .335, u-.10), (.19, .012, .19), '#e6e4d8', bevel=0); B.box('chest', (0, .343, u-.10), (.15, .008, .05), '#1f8a55', bevel=0); B.box('chest', (0, .343, u-.10), (.05, .008, .15), '#1f8a55', bevel=0); [B.box('chest', (s*.17, .24, u-.20), (.05, .12, .18), CT, bevel=.01) for s in (-1, 1)]; B.box('uaL', J['uaL']+Vector((.056, 0, -.17)), (.012, .10, .10), '#e6e4d8', bevel=0); B.box('uaL', J['uaL']+Vector((.062, 0, -.17)), (.008, .08, .025), '#1f8a55', bevel=0); B.box('uaL', J['uaL']+Vector((.062, 0, -.17)), (.008, .025, .08), '#1f8a55', bevel=0)
    elif kind == 'flame':
        for s in (-1, 1): B.cyl('chest', (s*.095, .245, u-.13), .085, .44, '#7a3a26', seg=12); B.sph('chest', (s*.095, .245, u+.09), .085, '#7a3a26', hard=True, sub=2); B.cyl('chest', (s*.095, .245, u-.02), .088, .03, '#2a2a26', seg=12)
        B.cyl('chest', (0, .33, u-.13), .045, .34, '#5c6046', seg=10); B.box('chest', (0, .19, u-.13), (.30, .04, .42), '#3b3b32', bevel=0); B.sph('head', h+Vector((0, -.085, .125)), .072, '#2a2a26', (1, .8, 1), hard=True); [B.cyl('head', h+Vector((s*.055, -.135, .10)), .026, .05, '#4a4a42', (pi/2, 0, s*.5), 8) for s in (-1, 1)]
    elif kind == 'op':   # visor nocturno de cuatro tubos bajado, máscara, auriculares y mochila de asalto
        [B.cyl('head', h+Vector((x, -.185, .185+.008*(1-abs(x)*12))), .021, .085, '#1c1d1a', (pi/2, 0, -x*2.2), 9) for x in (-.066, -.024, .024, .066)]; [B.cyl('head', h+Vector((x*1.08, -.229, .185)), .017, .006, '#56e08a', (pi/2, 0, -x*2.2), 9) for x in (-.066, -.024, .024, .066)]; B.box('head', h+Vector((0, -.145, .235)), (.05, .04, .06), '#1c1d1a', bevel=0); B.cap('head', h+Vector((0, -.055, .10)), h+Vector((0, -.05, .04)), .082, .062, '#23241f'); B.box('chest', (0, .215, u-.14), (.25, .10, .30), '#2b2c26', bevel=.025); B.box('chest', (0, .275, u-.12), (.16, .03, .20), '#34352c', bevel=.01); [B.cyl('chest', (s*.135, -.17, u-.10), .022, .09, '#4a4d42', seg=8) for s in (-1, 1)]; B.box('uaL', J['uaL']+Vector((.058, 0, -.10)), (.008, .07, .045), '#7a7d70', bevel=0)
    elif kind == 'sap':  # zapador: pala, detector plegado, rollo de mecha y carga en la mochila
        B.box('chest', (0, .225, u-.13), (.29, .13, .37), CT, bevel=.03); B.cyl('chest', (.10, .315, u-.06), .017, .62, '#7d5a34', (.05, .18, 0), 7); B.box('chest', (.155, .325, u+.27), (.15, .022, .19), '#3b3d3c', (.05, .18, 0), .02); B.cyl('chest', (-.10, .31, u-.08), .014, .58, '#3a3a34', (.05, -.10, 0), 7); B.cyl('chest', (-.075, .32, u-.38), .105, .028, '#3f4a34', (pi/2-.1, 0, 0), 14); [B.box('chest', (-.05+.05*i, .30, u-.24), (.042, .05, .13), '#a5432e', bevel=.006) for i in range(3)]; B.cyl('spine', (.165, -.03, u-.36), .055, .06, '#c9b23a', (0, pi/2, 0), 12); B.box('head', h+Vector((0, -.135, .15)), (.17, .012, .13), '#5a6a70', bevel=0); [B.box('th'+q, J['th'+q]+Vector((0, -.095, -.18)), (.13, .03, .20), CT, bevel=.012) for q in ('L', 'R')]
    elif kind == 'at': [B.cyl('chest', (.0, .25, u-.10+q), .075, .5, '#5c6046', (0, pi/2, 0), 12) for q in (0,)]; [B.cyl('chest', (s*.26, .25, u-.10), .10, .07, '#3b3c30', (0, pi/2, 0), 12) for s in (-1, 1)]; B.box('chest', (0, .19, u-.24), (.28, .10, .18), CT, bevel=.02)
    elif kind == 'gren':
        B.box('chest', (0, .225, u-.14), (.29, .13, .34), CT, bevel=.03); [B.rod('chest', (.15-.036*i, -.200+.012*abs(i-4), u-.02-.036*i), (.15-.036*i, -.215+.012*abs(i-4), u-.075-.036*i), .019, .017, '#b98a34' if i % 2 else '#5c6a3a', 6) for i in range(9)]
    elif kind == 'sniper':
        for _ in range(70):
            v = r.choice([o for o in B.org if o['bone'] in ('chest', 'head', 'uaL', 'uaR', 'spine', 'faL', 'faR', 'thL', 'thR')]); q = r.choice(v.data.vertices).co
            if v['bone'] == 'head' and q.y < h.y-.03: continue
            d = Vector((r.uniform(-.05, .05), r.uniform(-.01, .06), -r.uniform(.09, .20))); w = Vector((r.uniform(-.03, .03), r.uniform(-.02, .02), 0)); B.flap(v['bone'], [q-w, q+w, q+w*.6+d*.7, q+d], r.choice(['#8a8152', '#a89865', '#6b6a42', '#5a5a38', '#93885c']), 0)
    else:
        B.box('chest', (0, .225, u-.13), (.28, .13, .36), CT, bevel=.03); B.cyl('chest', (0, .22, u+.09), .062, .34, '#6e6744', (0, pi/2, 0), 9); B.box('chest', (0, .30, u-.17), (.20, .05, .20), VE, bevel=.015); B.rod('chest', (.12, .19, u-.05), (.10, -.10, u+.02), .009, .009, '#4a4836', 4)
        if kind == 'mg': [B.rod('chest', (-.16+.030*i, -.195+.010*abs(i-5), u-.01-.030*i), (-.13+.030*i, -.205+.010*abs(i-5), u-.045-.030*i), .012, .007, '#c9a24a', 4) for i in range(11)]
    return J, B, 0

def bandit(kind):
    """Saqueador: cuero, pañuelo rojo, capucha y armas remendadas."""
    J = skeleton(1.02, 1, 1.04); B = Body(J, 21 if kind == 'gun' else 22); sk = '#a57a56'; ch = '#2f2620' if kind == 'gun' else '#4a3524'; pa = '#3f3d36'
    torso(B, ch, pa, 1.05); B.limbs(sk, ch, pa, '#241c16', 1.04, .35 if kind == 'gun' else .9); head(B, sk, '#8e1f17' if kind == 'gun' else '#1f1a16', jaw=False, blood=False); h = J['head']; u = J['uaL'].z
    B.cap('head', h+Vector((0, -.045, .10)), h+Vector((0, -.05, .03)), .088, .06, '#8e1f17'); B.cap('chest', (0, 0, u+.03), (0, -.02, u-.05), .12, .16, '#8e1f17', .9, cloth=1)
    for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.065, -.02)), (.12, .05, .15), '#6b5a4a')
    B.sph('uaL', J['uaL']+Vector((.04, 0, .02)), .12, '#77706a', (1, 1, .8), hard=True); [B.cyl('uaL', J['uaL']+Vector((.07, y, .11)), .02, .12, '#c9c0aa', (0, .5, 0), 5, .002) for y in (-.05, .05)]
    B.cap('chest', (.16, -.12, u), (-.14, -.13, u-.36), .028, .028, '#7d5a34'); [B.cyl('chest', (.13-.05*i, -.15, u-.05-.055*i), .011, .06, '#c9a24a', seg=5) for i in range(6)]
    g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#6d4527'
    if kind == 'gun':
        B.box('gun', G(0, -.08, 0), (.05, .36, .085), bk); B.box('gun', G(0, .2, -.02), (.045, .26, .1), wd); B.box('gun', G(0, 0, -.09), (.035, .05, .12), wd); B.box('gun', G(0, -.34, .0), (.055, .22, .06), wd); B.cyl('gun', G(0, -.55, .012), .014, .3, bk, (pi/2, 0, 0), 6); B.box('gun', G(0, -.15, -.12), (.035, .09, .2), bk, (.35, 0, 0)); B.box('chest', (0, .18, u-.16), (.28, .13, .32), '#5a4630')
    else:
        B.cyl('gun', G(0, -.05, .05), .045, 1.0, '#4d5038', (pi/2, 0, 0), 10); B.cyl('gun', G(0, .5, .05), .06, .16, '#4d5038', (pi/2, 0, 0), 10, .09); B.cyl('gun', G(0, -.68, .05), .075, .28, '#8a3a24', (pi/2, 0, 0), 10, .02); B.box('gun', G(0, 0, -.05), (.035, .05, .14), wd); B.box('gun', G(0, -.2, -.04), (.035, .05, .12), wd)
        for x in (-.08, .06): B.cyl('chest', (x, .22, u-.05), .05, .5, '#4d5038', (.1, 0, 0), 8); B.cyl('chest', (x, .21, u+.27), .06, .2, '#8a3a24', (.1, 0, 0), 8, .015)
    return J, B, 0

def guer(kind):
    """Guerrilla de los túneles: ametrallador, tirador emboscado y artificiero."""
    i = ('mg', 'snip', 'sap').index(kind); J = skeleton(1.0, 1, 1.02); B = Body(J, 41+i); ch, pa, sk, sc = [('#4a4632', '#3a3a30', '#8a5f42', '#6a2a1f'), ('#5b5238', '#4a4430', '#a57a56', '#7a6a42'), ('#3a3f46', '#33302b', '#a87c58', '#b0482a')][i]
    torso(B, ch, pa, 1.05); B.limbs(sk, ch, pa, '#241c16', 1.04, .9); head(B, sk, '#241d17', jaw=False, blood=False); h = J['head']; u = J['uaL'].z; r = B.r; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#6d4527'; P = (pi/2, 0, 0)
    B.cap('head', h+Vector((0, -.045, .10)), h+Vector((0, -.05, .03)), .088, .06, sc); B.cap('chest', (0, 0, u+.03), (0, -.02, u-.05), .12, .16, sc, .9, cloth=1); [B.box('sh'+s, J['sh'+s]+Vector((0, -.065, -.02)), (.12, .05, .15), '#5a4a3a') for s in ('L', 'R')]
    if kind == 'mg':
        B.box('gun', G(0, -.06, 0), (.055, .42, .10), bk); B.box('gun', G(0, .24, -.02), (.045, .22, .11), wd); B.cyl('gun', G(0, -.50, .015), .018, .55, bk, P, 7); B.cyl('gun', G(0, -.80, .015), .03, .08, bk, P, 7); B.box('gun', G(.09, -.10, -.07), (.12, .16, .15), '#4d5038'); [B.rod('gun', G(0, -.66, 0), G(s*.12, -.72, -.21), .010, .008, bk, 5) for s in (-1, 1)]; B.box('gun', G(0, .04, -.09), (.03, .05, .12), wd)
        for q in (0, 1): [B.cyl('chest', (.15-.05*k-(.3-.1*k)*q*0+(-.02*q), -.155, u-.03-.055*k-.02*q), .012, .06, '#c9a24a', seg=5) for k in range(7)]
        B.sph('head', h+Vector((0, .012, .205)), .125, '#5a5a48', (.98, 1.12, .85)); B.box('chest', (0, .2, u-.16), (.32, .16, .36), '#5a4630')
    elif kind == 'snip':
        B.box('gun', G(0, -.05, 0), (.04, .5, .07), wd); B.box('gun', G(0, .27, -.02), (.04, .2, .11), wd); B.cyl('gun', G(0, -.62, .014), .014, .55, bk, P, 7); B.cyl('gun', G(0, -.05, .085), .02, .3, bk, P, 8); B.cyl('gun', G(0, -.22, .085), .03, .06, bk, P, 8); B.box('gun', G(0, .06, -.08), (.03, .05, .1), wd)
        for _ in range(60):
            v = r.choice([o for o in B.org if o['bone'] in ('chest', 'head', 'uaL', 'uaR', 'spine', 'faL', 'faR')]); q = r.choice(v.data.vertices).co
            if v['bone'] == 'head' and q.y < h.y-.03: continue
            d = Vector((r.uniform(-.05, .05), r.uniform(-.01, .06), -r.uniform(.09, .22))); w = Vector((r.uniform(-.035, .035), r.uniform(-.02, .02), 0)); B.flap(v['bone'], [q-w, q+w, q+w*.6+d*.7, q+d], r.choice(['#7a6a42', '#6b6a42', '#8a7a52', '#4f4a30']), 0)
        B.cap('head', h+Vector((0, .03, .22)), h+Vector((0, .08, .05)), .125, .10, '#7a6a42')
    else:
        B.box('gun', G(0, -.06, 0), (.045, .26, .075), bk); B.box('gun', G(0, .14, -.03), (.03, .16, .05), bk); B.cyl('gun', G(0, -.30, .01), .016, .24, bk, P, 6); B.box('gun', G(0, -.10, -.13), (.03, .06, .2), bk, (.1, 0, 0)); [B.cyl('chest', (-.11+.055*k, -.165, u-.20), .024, .20, '#a5432e' if k % 2 else '#8d7a4a', seg=8) for k in range(5)]; B.box('chest', (0, -.175, u-.16), (.30, .02, .035), '#2a2a26', bevel=0); B.rod('chest', (-.11, -.19, u-.09), (.02, -.205, u-.06), .006, .006, '#d8c23a', 4); B.rod('chest', (.02, -.205, u-.06), (.11, -.19, u-.09), .006, .006, '#c43a2a', 4); B.box('chest', (.05, -.19, u-.30), (.07, .03, .05), '#3b3b32', bevel=0); B.box('chest', (0, .2, u-.16), (.30, .17, .36), '#5a4630'); B.cyl('chest', (0, .21, u+.10), .07, .30, '#7a7668', (0, pi/2, 0), 9); [B.cyl('head', h+Vector((s*.045, -.115, .185)), .034, .03, '#2a2a26', P, 9) for s in (-1, 1)]
    return J, B, 0

def civil(kind):
    """Gente del refugio: minero con casco y pico, científica con bata y tableta, supervivientes."""
    J = skeleton(.98 if kind != 'sci' else .97, 1, .98); B = Body(J, 31+['miner', 'sci', 'civ', 'civ2'].index(kind)); h = J['head']; u = J['uaL'].z; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#7d5530'
    sk, sh, pa, bo, hair = {'miner': ('#a87c58', '#d9772a', '#3c4a5a', '#3a2c1e', '#2a2018'), 'sci': ('#c49a74', '#e4e6e2', '#4a5058', '#26282a', '#4a2c1a'), 'civ': ('#8a5f42', '#7a3f3a', '#4d5a6a', '#33261c', '#1d1712'), 'civ2': ('#c79c78', '#4f7a5a', '#6a5a44', '#33261c', '#8a5a2a')}[kind]
    torso(B, sh, pa, 1.0); B.limbs(sk, sh, pa, bo, 1.0, .55 if kind != 'sci' else .95); head(B, sk, None if kind == 'miner' else hair, jaw=False, blood=False)
    if kind == 'miner':
        B.sph('head', h+Vector((0, .01, .205)), .125, '#f0c030', (.98, 1.1, .85)); B.cyl('head', h+Vector((0, .0, .2)), .155, .018, '#f0c030', seg=14); B.box('head', h+Vector((0, -.13, .24)), (.06, .05, .05), '#fff6c8'); B.cap('chest', (0, 0, u-.08), (0, 0, u-.27), .158, .15, '#d9772a', .92)
        for z in (-.1, -.24): B.box('chest', (0, -.135, u+z), (.27, .012, .035), '#e9f0a0', bevel=0); B.box('chest', (0, .135, u+z), (.27, .012, .035), '#e9f0a0', bevel=0)
        B.cyl('gun', G(0, -.1, 0), .018, .95, wd, (pi/2, 0, 0), 6); B.box('gun', G(0, -.55, -.0), (.04, .06, .12), '#6a6d70'); B.cyl('gun', G(0, -.54, -.19), .012, .3, '#8a8d90', (-.18, 0, 0), 6, .032); B.cyl('gun', G(0, -.54, .19), .032, .3, '#8a8d90', (.18, 0, 0), 6, .012)
    elif kind == 'sci':
        B.cap('spine', (0, .0, J['spine'].z+.06), (0, .0, J['th'+'L'].z-.32), .15, .205, '#e4e6e2', .85, cloth=1); B.cap('head', h+Vector((0, .07, .19)), h+Vector((0, .11, .02)), .075, .05, hair); B.box('head', h+Vector((0, -.1, .185)), (.17, .02, .045), '#2a5a66'); B.box('gun', G(0, -.2, .0), (.24, .32, .025), bk); B.box('gun', G(0, -.2, .015), (.2, .27, .01), '#7fe6ee', bevel=0); B.box('chest', (.07, -.14, u-.18), (.06, .012, .08), '#3f8fd0', bevel=0)
    else:
        B.box('chest', (0, .2, u-.15), (.30, .19, .40), '#6a5a3a' if kind == 'civ' else '#7a4a5a'); B.cyl('chest', (0, .2, u+.1), .075, .36, '#8f8a70', (0, pi/2, 0), 8); B.cap('chest', (0, 0, u+.03), (0, -.01, u-.03), .1, .13, '#c9a24a' if kind == 'civ' else '#b0483a', .95, cloth=1)
        if kind == 'civ2': B.cap('head', h+Vector((0, .08, .17)), h+Vector((0, .12, -.1)), .06, .035, hair)
        B.cyl('gun', G(0, -.12, 0), .02, .8, wd, (pi/2, 0, 0), 6); B.box('gun', G(0, -.5, 0), (.05, .14, .1), '#6a6d70')
    return J, B, 0

# ---------- superviviente del modo Supervivencia: una sola persona, con lo que lleve en la mano ----------
def arms(a, k, bend=-.5, base=0): return dict(uaL=(base-k*sin(a), 0, -.06), faL=(bend-k*.35*(1-sin(a)), 0, 0), uaR=(base+k*sin(a), 0, .06), faR=(bend-k*.35*(1+sin(a)), 0, 0))
ALTO = dict(thL=(-.1, 0, .06), shL=(.12, 0, 0), thR=(.08, 0, -.08), shR=(.1, 0, 0)); ABAJO = dict(gunpos=(-.24, -.06, -.46), gun=(1.25, 0, 0))
PASO = dict(thL=(-.42, 0, .05), shL=(.45, 0, 0), thR=(.30, 0, -.1), shR=(.26, 0, 0), ftR=(-.3, 0, -.3))
def lleva(kind):
    """Cómo se sostiene cada cosa al andar: largo con las dos manos, corto en la derecha, nada."""
    if kind == 'mano': return {}
    if kind == 'pist': return dict(handR=(-.02, .0, -.05), gunpos=(-.20, -.22, -.40), gun=(.95, 0, .1))
    if kind == 'palo': return dict(handR=(0, .20, 0), gunpos=(-.25, -.14, -.38), gun=(-.95, 0, .25))
    return None
def v_idle(kind):
    def f(t, _):
        a = t*2*pi; L = lleva(kind)
        if L is None: return s_idle(t, 0)
        return dict(arms(0, 0, -.22), **L, spine=(.03+.015*sin(a), 0, -.03), head=(.02, 0, .20*sin(a)), **ALTO)
    return f
def v_move(kind, stride, knee, lift, duty, lean, sw):
    def f(t, _):
        a = t*2*pi; L = lleva(kind); run = sw > .5
        if L is None: return s_run(t, 0) if run else s_walk(t, 0)
        p = dict(arms(a, sw, -1.15 if run else -.25), root=(lean, .02*sin(a), .10*sin(a)*(1.3 if run else .6)), spine=(lean, 0, -.16*sin(a)), chest=(.04, 0, -.05*sin(a)), head=(-lean*1.3, 0, .1*sin(a)))
        if L: L = dict(L); g = L['gunpos']; L['gunpos'] = (g[0], g[1]-.09*sw*sin(a)-(.05 if run else 0), g[2]+(.10 if run else 0)); p.update(L)
        p.update(gait(t, stride, knee, lift, duty=duty, lean=lean)); return p
    return f
def v_sneak(kind, quieto=False):
    """Agachado: rodillas dobladas y tronco bajo; quieto respira, andando desliza el pie."""
    def f(t, _):
        a = t*2*pi; L = lleva(kind); L = dict(GRIP, gunpos=(-.05, -.24, -.24), gun=(.55, 0, .5)) if L is None else L; m = 0 if quieto else 1
        p = dict(arms(a, .22*m, -1.0, -.35), root=(.10, 0, .12*sin(a)*m), pos=(0, 0, -.26), spine=(.38+.02*sin(a), 0, -.08*sin(a)*m), chest=(.20, 0, 0), head=(-.42, 0, (.1 if m else .3)*sin(a))); p.update(L)
        if 'gunpos' in L and kind != 'fusil': p['gunpos'] = (L['gunpos'][0], -.26, -.30)
        p.update(gait(t, .40, .85, .04, duty=.62, lean=.1, bend=.78) if m else dict(thL=(-1.05, 0, .10), shL=(1.35, 0, 0), thR=(-.35, 0, -.14), shR=(1.35, 0, 0), ftR=(-.5, 0, 0))); return p
    return f
def v_golpe(t, _):
    """Golpe a dos manos: carga atrás sobre el hombro, barre en diagonal y se recoge."""
    H2 = dict(handR=(0, .20, 0), handL=(0, .06, 0)); a = dict(H2, gunpos=(-.16, -.26, -.10), gun=(-.9, 0, .2), root=(0, 0, .1), spine=(.05, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), **PASO)
    b = dict(a, gunpos=(-.24, -.06, .10), gun=(-1.75, .25, .5), root=(0, 0, -.35), spine=(-.10, 0, -.30), chest=(-.08, 0, -.40), head=(.05, 0, .7)); c = dict(a, gunpos=(.02, -.44, -.12), gun=(.10, .2, -.35), root=(.05, 0, .35), spine=(.30, 0, .22), chest=(.18, 0, .35), head=(-.15, 0, -.3)); d = dict(a, gunpos=(.16, -.34, -.34), gun=(.75, .2, -1.1), root=(.08, 0, .5), spine=(.36, 0, .30), chest=(.2, 0, .45), head=(-.2, 0, -.5))
    return keys([(0, a), (.34, b), (.52, c), (.66, d), (1, a)], t)
def v_tajo(t, _):
    """Cuchillada corta de arriba abajo, con la otra mano por delante."""
    a = dict(handR=(-.02, .0, -.05), gunpos=(-.22, -.24, -.18), gun=(.2, 0, .1), uaL=(-.9, 0, -.1), faL=(-1.1, 0, 0), root=(0, 0, .15), spine=(.10, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), **PASO)
    b = dict(a, gunpos=(-.24, -.10, .16), gun=(-.6, 0, .2), chest=(-.05, 0, -.35), spine=(0, 0, -.2)); c = dict(a, gunpos=(-.04, -.46, -.10), gun=(.55, 0, -.2), chest=(.2, 0, .3), spine=(.32, 0, .15), root=(.05, 0, .3)); return keys([(0, a), (.32, b), (.52, c), (.64, c), (1, a)], t)
def v_empuja(t, _):
    a = dict(uaL=(-.7, 0, -.1), faL=(-1.6, 0, 0), uaR=(-.7, 0, .1), faR=(-1.6, 0, 0), spine=(-.05, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), **PASO); b = dict(a, uaL=(-1.45, 0, .05), faL=(-.12, 0, 0), uaR=(-1.45, 0, -.05), faR=(-.12, 0, 0), spine=(.30, 0, 0), chest=(.12, 0, 0), head=(-.3, 0, 0)); return keys([(0, a), (.3, b), (.55, b), (1, a)], t)
PIS = dict(handR=(-.02, .0, -.05), handL=(.03, .01, -.075))
def v_fire(kind):
    if kind != 'pist': return s_fire
    def f(t, _): r = rec(t); return dict(PIS, gunpos=(-.05, -.44+.03*r, .02+.02*r), gun=(-.16*r, 0, 0), root=(0, 0, .15), spine=(.12-.02*r, 0, -.05), chest=(.05, 0, -.08), head=(.04, .06, 0), **PASO)
    return f
def v_aimwalk(kind):
    if kind != 'pist': return s_glide
    def f(t, _):
        a = t*2*pi; p = dict(PIS, gunpos=(-.05, -.44, .01+.006*sin(2*a)), gun=(0, 0, 0), root=(.05, 0, .12), pos=(0, 0, -.12), spine=(.20, 0, -.05*sin(a)), chest=(.08, 0, -.08), head=(-.05, .06, 0)); p.update(gait(t, .48, 1.0, .05, duty=.56, lean=.05, bend=.38)); return p
    return f
def v_recarga(kind):
    if kind != 'pist': return s_reload
    def f(t, _): k = sin(min(1, max(0, (t-.1)/.6))*pi); return dict(handR=(-.02, .0, -.05), handL=(.02+.05*k, .02, -.09-.22*k), gunpos=(-.05, -.32, -.10), gun=(-.35, .3, .1), spine=(.12, 0, 0), head=(.3, 0, 0), **PASO)
    return f
def v_busca(t, _):
    """Rebuscar agachado: las dos manos delante, moviéndose cada una a su aire."""
    a = t*2*pi; return dict(pos=(0, .05, -.44), spine=(.42, 0, .08*sin(a)), chest=(.2, 0, 0), head=(.12, 0, .22*sin(a)), uaL=(-.95+.2*sin(a*2), 0, -.05), faL=(-.75+.2*sin(a*2+1), 0, 0), uaR=(-.95+.2*sin(a*2+2.4), 0, .05), faR=(-.75+.2*sin(a*2+3), 0, 0), thL=(-1.4, 0, .1), shL=(1.5, 0, 0), thR=(-.1, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))
def v_duerme(t, _):
    a = t*2*pi; s = sin(a); return dict(root=(-1.50, 0, 0), pos=(0, .15, -.86), spine=(.04+.02*s, 0, 0), chest=(.03+.02*s, 0, 0), head=(.10, 0, .25), uaL=(-.25, 0, -.35), faL=(-1.3, 0, 0), uaR=(-.05, 0, .22), faR=(-.2, 0, 0), thL=(-.25, 0, .1), shL=(.5, 0, 0), thR=(-.05, 0, -.1), shR=(.1, 0, 0), gunpos=(-.55, .1, -.3), gun=(0, 0, 0))
def v_muere(t, _): p = die_back(t, .1); p.update(gunpos=(-.2-.4*ease(t), -.2-.1*t, -.3-.2*t), gun=(.4, 0, .6+1.2*t)); return p
def VC(kind): return [('idle', v_idle(kind), 12, 3, 1), ('walk', v_move(kind, .44, .75, 0, .6, .05, .42), 16, 1.0, 1), ('run', v_move(kind, .74, 1.35, .08, .40, .14, .9), 16, .62, 1), ('sneak', v_sneak(kind), 16, 1.25, 1), ('low', v_sneak(kind, True), 8, 2.8, 1), ('attack', {'mano': v_empuja, 'palo': v_golpe, 'pist': v_tajo, 'fusil': v_empuja}[kind], 16, .62, 0), ('push', v_empuja, 10, .5, 0), ('fire', v_fire(kind), 5, .2, 1), ('aimwalk', v_aimwalk(kind), 14, .9, 1), ('reload', v_recarga(kind), 12, 1.9, 0), ('work', v_busca, 14, 1.5, 1), ('sleep', v_duerme, 6, 4, 1), ('hurt', s_hurt, 10, 2.2, 1), ('die_a', v_muere, 14, .95, 0)]
def vivo(body, kind):
    """Ropa de calle gastada, capucha o coleta, mochila con manta; el color de la ropa lo pone el juego para distinguir a cada jugador."""
    w = body == 'w'; J = skeleton(.965 if w else 1.0, 1, .92 if w else 1.0); B = Body(J, 61+w); h = J['head']; u = J['uaL'].z; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#262421'; wd = '#8a6238'; me = '#7d8084'; P = (pi/2, 0, 0)
    sk, ch, pa, bo, ha = ('#c0906c', '#b9b4a6', '#47536a', '#3a2c20', '#4b2a18') if w else ('#a87c58', '#b4b0a4', '#4f5058', '#33271d', '#231a14')
    torso(B, ch, pa, .95 if w else 1.02); B.limbs(sk, ch, pa, bo, .94 if w else 1.03, .8); head(B, sk, ha, jaw=False, blood=False)
    if w: B.cap('head', h+Vector((0, .09, .20)), h+Vector((0, .15, .0)), .055, .03, ha); B.cap('head', h+Vector((0, -.02, .245)), h+Vector((0, .03, .245)), .098, .098, '#8e2f26', .95)
    else: B.sph('head', h+Vector((0, .012, .215)), .118, '#3d4038', (.94, 1.05, .82)); B.cyl('head', h+Vector((0, .008, .19)), .116, .035, '#33362f', seg=14)
    B.cap('chest', (0, .035, u+.05), (0, .01, u-.01), .105, .135, '#8b877a', .95, cloth=1); B.cap('chest', (0, -.05, u+.0), (0, -.09, u-.10), .045, .03, '#7a6a3c', 1)   # capucha caída y pañuelo
    B.box('chest', (0, .205, u-.17), (.29, .17, .38), '#5c5136', bevel=.04); B.box('chest', (0, .305, u-.22), (.20, .05, .20), '#6d6142', bevel=.02); B.cyl('chest', (0, .21, u+.06), .072, .36, '#7c3f34', (0, pi/2, 0), 10); [B.cyl('chest', (x, .21, u+.06), .076, .02, '#2c2720', (0, pi/2, 0), 10) for x in (-.1, .1)]; B.cyl('chest', (.165, .20, u-.22), .036, .17, '#5f86a0', seg=9); [B.cap('chest', (s*.115, -.125, u-.02), (s*.125, -.10, u-.30), .021, .021, '#4a4230') for s in (-1, 1)]
    for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.062, -.02)), (.11, .045, .13), '#5a5348', bevel=.02); B.cap('fa'+s, J['fa'+s].lerp(J['ha'+s], .25), J['fa'+s].lerp(J['ha'+s], .75), .052, .046, '#8f8a7c')
    B.box('root', (0, -.005, J['root'].z+.07), (.29, .22, .045), '#2d251c', bevel=.01); B.box('root', (.13, -.06, J['root'].z+.02), (.06, .10, .12), '#54492f', bevel=.015)
    if kind == 'palo': B.cyl('gun', G(0, -.22, 0), .020, .92, wd, P, 8, .034); B.cyl('gun', G(0, .19, 0), .023, .20, '#4b3a2a', P, 8); [B.rod('gun', G(0, -.58+.07*i, 0), G(.075*cos(i*2.1), -.58+.07*i, .075*sin(i*2.1)), .006, .003, '#b8b4aa', 4) for i in range(5)]
    elif kind == 'pist': B.box('gun', G(0, -.10, .012), (.030, .20, .045), '#33343a', bevel=.004); B.box('gun', G(0, -.02, -.045), (.030, .050, .110), bk, (-.18, 0, 0), .004); B.box('gun', G(0, -.075, -.022), (.012, .05, .025), bk, bevel=0); B.cyl('gun', G(0, -.21, .015), .008, .03, bk, P, 6)
    elif kind == 'fusil': B.box('gun', G(0, -.06, .0), (.045, .26, .075), me, bevel=.006); B.box('gun', G(0, .22, -.030), (.040, .30, .095), wd, (.10, 0, 0), .012); B.box('gun', G(0, .04, -.075), (.032, .05, .10), wd, (-.4, 0, 0)); B.cyl('gun', G(0, -.46, .020), .015, .56, bk, P, 8); B.cyl('gun', G(0, -.40, -.018), .013, .40, bk, P, 8); B.box('gun', G(0, -.36, -.018), (.050, .17, .050), wd, bevel=.012); [B.cyl('gun', G(.028, -.12+.035*i, .03), .010, .030, '#a5322a', P, 6) for i in range(4)]
    return J, B, 0

HL = [('heal', s_heal, 12, 1.6, 1)]
MODELS = {**{f'{b}_{k}': ((lambda b=b, k=k: vivo(b, k)), 1700, VC(k)) for b in ('v', 'w') for k in ('mano', 'palo', 'pist', 'fusil')}, **{'c_'+k: ((lambda k=k: civil(k)), 1300, WC) for k in ('miner', 'sci', 'civ', 'civ2')}, 'b_gun': (lambda: bandit('gun'), 1500, SC+HL+CB), 'b_rpg': (lambda: bandit('rpg'), 1500, SC+HL+CB), **{'b_'+k: ((lambda k=k: guer(k)), 1600, SC+HL+CB) for k in ('mg', 'snip', 'sap')},
          'z_man': (z_man, 1150, ZC), 'z_woman': (z_woman, 1100, ZC), 'z_runner': (z_runner, 1100, ZC), 'z_bloat': (z_bloat, 1300, ZC), 'z_brute': (z_brute, 1500, ZC+[('throw', z_throw, 16, 1.5, 0)]), 'z_scream': (z_scr, 1250, ZC+[('scream', z_scream, 12, 1.2, 1)]),
          **{'s_'+k: ((lambda k=k: soldier(k)), 2300, SC+HL+CB) for k in ('rifle', 'mg', 'sniper', 'flame', 'medic', 'gren', 'at', 'op', 'sap')}}

SWZ = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
def build(name):
    fn, target, clips = MODELS[name]; J, B, hunch = fn(); V, Nn, F, C, W = finish_mesh(B, name, target, .036 if name == 'z_brute' else .024)
    top = np.argsort(-W, axis=1)[:, :2]; w2 = np.take_along_axis(W, top, 1); w2 /= w2.sum(1, keepdims=True); W = np.zeros_like(W); np.put_along_axis(W, top, w2, 1)
    V4 = np.c_[V, np.ones(len(V))]; frames, nrm, meta, mats = [], [], [], []; off = 0; H = J['head'].z/1.53
    for cname, f, n, dur, loop in clips:
        feet = []
        for i in range(n):
            t = i/n if loop else i/(n-1); pose = f(t, hunch)
            if 'pos' in pose: pose = dict(pose, pos=Vector(pose['pos'])*H)
            M = fk(J, pose)
            if cname not in FREE: M = feet_plant(J, M, pose)
            A = np.array([np.array(M[b]) for b in BONES]); T = np.einsum('vb,bij->vij', W, A); P = np.einsum('vij,vj->vi', T, V4)[:, :3]
            if cname in FREE:
                lo = P[:, 2].min(); k = 1 if cname in ('prone', 'crawl', 'crawl_bite', 'getup', 'hurt', 'sleep') else 0 if cname == 'rise' and t < .6 else ease((t-.6)/.4) if cname == 'rise' else ease(min(1, t/.7)); sh = lo if (lo < 0 and cname != 'rise') or k == 1 else lo*k; A[:, 2, 3] -= sh; P[:, 2] -= sh
            T = np.einsum('vb,bij->vij', W, A); N_ = np.einsum('vij,vj->vi', T[:, :3, :3], Nn)
            feet.append([(A[BONES.index('ft'+s)] @ np.array([*(J['ft'+s]+Vector((0, -.03, -.085))), 1]))[:3] for s in 'LR']); mats.append(A); frames.append(P); nrm.append(N_/np.maximum(1e-6, np.linalg.norm(N_, axis=1, keepdims=True)))
        d = 0
        if loop and (cname[:3] in ('wal', 'run', 'sne') or cname == 'aimwalk'):   # metros por ciclo: lo que retrocede el pie apoyado
            fl = min(q[2] for f_ in feet for q in f_)
            for q in (0, 1): v = sorted(feet[(i+1) % n][q][1]-feet[i][q][1] for i in range(n) if feet[i][q][2] < fl+.05*H and feet[(i+1) % n][q][2] < fl+.05*H); d = max(d, v[int(len(v)*.6)]*n if v else 0)
        elif cname == 'crawl': d = .95*H
        meta.append(dict(name=cname, start=off, n=n, dur=dur, loop=loop, **({'dist': round(float(d), 3)} if d else {}))); off += n
    build.skin = (V, Nn, top, w2, np.array(mats), [J[b] for b in BONES]); return V, F, C, np.array(frames), np.array(nrm), meta

def write(name):
    """Malla en reposo con dos huesos por vértice y una matriz por hueso y fotograma."""
    V, F, C, P, Nn, meta = build(name); V0, N0, bi, bw, M, J = build.skin; swz = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); S = np.array(SWZ); i16 = lambda a, k: np.clip(np.round(a*k), -32768, 32767).astype('<i2')
    R = np.einsum('ij,fbjk,kl->fbil', S, M, S.T)[:, :, :3, :]; mt = R.copy(); mt[..., :3] *= 32767; mt[..., 3] *= 4096; mt = np.clip(np.round(mt), -32768, 32767).astype('<i2')
    srgb = lambda c: np.where(c < .0031308, c*12.92, 1.055*np.maximum(c, 1e-6)**(1/2.4)-.055); col = np.c_[np.clip(srgb(C[:, :3])*255, 0, 255), C[:, 3]*100].astype('u1'); idx = F.astype('<u2')
    head_ = json.dumps(dict(v=2, verts=len(V), tris=len(F), frames=len(M), soft=finish_mesh.soft, clips=meta, height=round(float(V0[:, 2].max()), 3), J=[[round(float(x), 4) for x in (j[0], j[2], -j[1])] for j in J])).encode(); head_ += b' '*((4-(len(head_)+4) % 4) % 4)
    with open(os.path.join(OUT, name+'.bin'), 'wb') as f: f.write(len(head_).to_bytes(4, 'little')+head_+mt.tobytes()+i16(swz(V0), 8192).tobytes()+idx.tobytes()+np.clip(np.round(swz(N0)*127), -127, 127).astype('i1').tobytes()+col.tobytes()+bi.astype('u1').tobytes()+np.round(bw[:, 0]*255).astype('u1').tobytes())
    print(f'[char] {name}: {len(V)} vértices, {len(F)} tris, {len(M)} fotogramas, {os.path.getsize(os.path.join(OUT, name+".bin"))//1024} KB', {m["name"]: m["dist"] for m in meta if 'dist' in m}, flush=True); return F, C, P, Nn, meta

def sheet(names, path):
    """Lámina de control: varios fotogramas de cada clip."""
    s = bpy.context.scene; objs = []; y = 0
    m = bpy.data.materials.new('vc'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
    res = [(n, write(n)) for n in names]
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for n, (F, C, P, Nn, meta) in res:
        x = 0
        for c in meta:
            if os.environ.get('CLIPS') and c['name'] not in os.environ['CLIPS'].split(','): continue
            for fr in ([0, .25, .5, .75] if c['name'][:3] in ('wal', 'run', 'sne', 'aim', 'pus', 'att', 'bit', 'cra', 'dra', 'thr', 'rel') else [.1, .24, .4, .55, .7, .85, .99] if c['name'] in ('rise', 'getup') else [0, .3, .5, .99] if c['name'].startswith('die') else [.3]):
                me = bpy.data.meshes.new('f'); me.from_pydata(P[c['start']+min(c['n']-1, int(fr*c['n']))].tolist(), [], F.tolist()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[C[:, :3], np.ones(len(C))].astype('f').ravel()); me.shade_smooth(); me.materials.append(m)
                o = bpy.data.objects.new('f', me); o.location = (x-y*.0, y, 0); s.collection.objects.link(o); x += 1.9
                if x > 17: x = 0; y += 2.5
        y += 2.9
    w = max(o.location.x for o in s.collection.objects)
    bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.context.object; g.data.materials.append(bpy.data.materials.new('g')); g.data.materials[0].use_nodes = True; g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .33, .17, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .02; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .5, 0); s.collection.objects.link(lo); s.world.use_nodes = True
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = w+3; c = bpy.data.objects.new('c', cd); s.collection.objects.link(c); d = Vector((.35, -1, .75)).normalized(); c.location = Vector((w/2, y/2-1.4, .6))+d*60; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.camera = c
    s.render.resolution_x = 1900; s.render.resolution_y = int(1900*(y*.62+2.4)/(w+3)); s.cycles.samples = 14; s.cycles.use_denoising = True; s.render.filepath = path; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    if sys.argv[1] == 'w':
        for n in sys.argv[2].split(','): reset(); write(n)
    else: reset(); sheet(sys.argv[2].split(','), sys.argv[1])
