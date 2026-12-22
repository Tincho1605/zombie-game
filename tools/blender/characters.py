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
    hard_t = sum(len(o.data.vertices) for o in B.hard); want = max(200, target-hard_t)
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
    for o in B.hard:
        base = len(V); w = np.zeros(nb); w[BONES.index(o['bone'])] = 1
        for v in o.data.vertices: k = .78+.22*max(0, v.normal.z); V.append(v.co[:]); Nn.append(v.normal[:]); C.append([x*k for x in o['col'][:]]+[o['cloth']]); W.append(w)
        for p in o.data.polygons: q = p.vertices; [F.append((base+q[0], base+q[a], base+q[a+1])) for a in range(1, len(q)-1)]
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
def z_idle(t, k):
    a = t*2*pi; p = z_base(k); p.update(spine=(k*.5+.05*sin(a), .06*sin(a), .12+.06*sin(a)), head=(-k*.4+.08*sin(a*2), .25+.15*sin(a), .15*sin(a)), thL=(-.12, 0, 0), shL=(.2, 0, 0), thR=(.08, 0, 0), shR=(.18, 0, 0), uaL=(-.35+.06*sin(a), 0, .1), uaR=(-.2-.06*sin(a), 0, -.1)); return p
def gait(t, stride, knee, lift=.0, limp=0):
    a = t*2*pi; o = {}
    for k, ph in (('L', 0), ('R', pi)):
        s = sin(a+ph); c = cos(a+ph); st = stride*(1-limp*(k == 'R')*.6)
        o['th'+k] = (-s*st-.08-lift, 0, 0); o['sh'+k] = (.12+knee*max(0, c)**1.3*(1-limp*(k == 'R')*.7), 0, 0); o['ft'+k] = (s*st*.5-.10*max(0, c), 0, 0)
    return o
def z_walk(t, k):
    a = t*2*pi; p = z_base(k); p.update(gait(t, .42, .75, limp=.8)); p.update(root=(0, .07*sin(a), .12*sin(a)), spine=(k*.55+.05*sin(2*a), .09*sin(a), -.16*sin(a)+.1), uaL=(-1.05+.12*sin(a), 0, .1), faL=(-.45+.15*sin(a+1), 0, 0), uaR=(-.75-.16*sin(a), 0, -.12), faR=(-.6, 0, 0), head=(-k*.45+.07*sin(2*a), .2+.1*sin(a), .1)); return p
def z_run(t, k):
    a = t*2*pi; p = z_base(k); p.update(gait(t, .95, 1.45, .12)); p.update(root=(.22, .05*sin(a), .2*sin(a)), spine=(k*.6+.12, 0, -.3*sin(a)), chest=(.15, 0, -.2*sin(a)), uaL=(-.5+1.0*sin(a), 0, .25), faL=(-1.1, 0, 0), uaR=(-.5-1.0*sin(a), 0, -.25), faR=(-1.1, 0, 0), head=(-.55, .1*sin(a), 0)); return p
def z_attack(t, k):
    p0 = z_base(k); p0.update(thL=(-.45, 0, 0), shL=(.5, 0, 0), thR=(.3, 0, 0), shR=(.35, 0, 0), ftL=(-.05, 0, 0), ftR=(-.35, 0, 0))
    up = dict(p0, spine=(-.12, 0, .3), chest=(-.1, 0, .2), uaL=(-2.5, 0, .3), faL=(-.7, 0, 0), uaR=(-2.2, 0, -.3), faR=(-.8, 0, 0), head=(-.35, 0, 0)); dn = dict(p0, spine=(k*.6+.35, 0, -.3), chest=(.35, 0, -.2), uaL=(-.8, 0, -.2), faL=(-.3, 0, 0), uaR=(-.7, 0, .2), faR=(-.3, 0, 0), head=(.1, 0, 0), jaw=(.6, 0, 0))
    return keys([(0, up), (.34, dn), (.55, dn), (1, up)], t)
def die_back(t, k, up=0):
    s = z_base(k); m = dict(root=(-.75, 0, .1), pos=(0, .35, -.28), spine=(-.35, 0, .2), chest=(-.25, 0, 0), head=(.4, 0, .2), uaL=(-1.5, 0, .7), faL=(-.4, 0, 0), uaR=(-1.2, 0, -.7), faR=(-.6, 0, 0), thL=(-.7, 0, .1), shL=(1.0, 0, 0), thR=(-.3, 0, -.1), shR=(.9, 0, 0))
    e = dict(root=(-1.52, .05, .15), pos=(0, .75, -.80), spine=(.06, 0, .1), chest=(.04, 0, 0), head=(.05, .1, .5), uaL=(-.5, 0, 1.25), faL=(-.4, 0, .4), uaR=(.1, 0, -1.0), faR=(-1.0, 0, 0), thL=(-.25, 0, .22), shL=(.55, 0, 0), thR=(.05, 0, -.2), shR=(.12, 0, 0), ftL=(.6, 0, 0), ftR=(.6, 0, 0))
    return keys([(0, s), (.35, m), (.72, e), (.82, dict(e, spine=(-.06, 0, .1), pos=(0, .75, -.77))), (1, e)], t)
def die_front(t, k):
    s = z_base(k); m = dict(root=(.45, .1, 0), pos=(0, -.12, -.42), spine=(.4, 0, 0), chest=(.3, 0, 0), head=(.4, 0, 0), uaL=(-.5, 0, .3), faL=(-.8, 0, 0), uaR=(-.3, 0, -.3), faR=(-.6, 0, 0), thL=(-.5, 0, .1), shL=(1.75, 0, 0), thR=(-.3, 0, -.1), shR=(1.6, 0, 0), ftL=(.6, 0, 0), ftR=(.6, 0, 0))
    e = dict(root=(1.5, 0, .1), pos=(0, -.62, -.83), spine=(.04, 0, -.1), chest=(-.08, 0, 0), head=(-.2, 0, .8), uaL=(-2.6, 0, .4), faL=(-.6, 0, 0), uaR=(.1, 0, -.4), faR=(-.5, 0, 0), thL=(.05, 0, .25), shL=(.5, 0, 0), thR=(0, 0, -.12), shR=(.1, 0, 0), ftL=(.6, 0, 0), ftR=(.7, 0, 0))
    return keys([(0, s), (.4, m), (.8, e), (1, e)], t)
def z_scream(t, k):
    a = t*2*pi; p = z_base(k); p.update(spine=(-.35+.04*sin(a*6), 0, 0), chest=(-.3, 0, 0), head=(-.6+.05*sin(a*7), 0, 0), uaL=(.4, 0, .9), faL=(-.6, 0, 0), uaR=(.4, 0, -.9), faR=(-.6, 0, 0), jaw=(1.1, 0, 0), thL=(-.2, 0, .15), shL=(.3, 0, 0), thR=(.1, 0, -.15), shR=(.2, 0, 0)); return p

# soldado: el arma manda, las manos van por IK a la empuñadura
GRIP = dict(handR=(-.02, .0, -.05), handL=(.0, -.36, .01))
def s_hold(gunpos, gun, **k): return dict(GRIP, gunpos=gunpos, gun=gun, **k)
def s_idle(t, _):
    a = t*2*pi; return s_hold((-.08, -.26, -.24+.006*sin(a)), (.45, 0, .55), spine=(.03+.015*sin(a), 0, -.08), head=(.02, 0, .18*sin(a)), thL=(-.1, 0, .06), shL=(.12, 0, 0), thR=(.08, 0, -.08), shR=(.1, 0, 0))
def s_run(t, _):
    a = t*2*pi; p = s_hold((-.05, -.27, -.22+.02*sin(2*a)), (.35, 0, .75), root=(.14, .03*sin(a), .12*sin(a)), spine=(.16, 0, -.2*sin(a)), chest=(.05, 0, -.08*sin(a)), head=(-.22, 0, .12*sin(a))); p.update(gait(t, .78, 1.3, .1)); return p
def rec(t): return max(0, 1-t*3.2)
def s_fire(t, _): r = rec(t); return s_hold((-.09, -.22+.035*r, -.01+.008*r), (-.02*r, 0, 0), root=(0, 0, .35), spine=(.12-.02*r, 0, -.1), chest=(.06, 0, -.25), head=(.06, .16, .02), thL=(-.38, 0, 0), shL=(.42, 0, 0), thR=(.28, 0, -.1), shR=(.22, 0, 0), ftR=(-.3, 0, -.4))
def s_kneel(t, _): r = rec(t); return s_hold((-.09, -.24+.03*r, -.01), (-.015*r, 0, 0), root=(0, 0, .3), pos=(0, .05, -.42), spine=(.1, 0, -.1), chest=(.05, 0, -.2), head=(.05, .16, 0), thL=(-1.45, 0, .05), shL=(1.5, 0, 0), thR=(-.12, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))
def s_prone(t, _): r = rec(t); return dict(GRIP, gunpos=(-.05, -.02+.03*r, .20), gun=(-1.38, 0, 0), root=(1.42, 0, 0), pos=(0, -.1, -.78), spine=(-.12, 0, 0), chest=(-.12, 0, 0), head=(-1.05, 0, 0), thL=(.05, 0, .25), shL=(.05, 0, 0), thR=(.02, 0, -.3), shR=(.1, 0, 0), ftL=(.9, 0, .4), ftR=(.9, 0, -.4), poleL=Vector((1, -.2, .4)), poleR=Vector((-1, -.2, .4)))
def s_die(t, _):
    p = die_back(t, .1); p.update(gunpos=(-.1-.4*ease(t), -.2-.1*t, -.2-.2*t), gun=(.4, 0, .6+1.2*t)); return p
def s_heal(t, _): a = t*2*pi; return s_hold((-.0, -.32, -.38+.03*sin(a*2)), (1.0, 0, .2*sin(a)), pos=(0, .05, -.44), spine=(.3, 0, 0), chest=(.15, 0, 0), head=(.2, 0, .1*sin(a)), thL=(-1.4, 0, .1), shL=(1.5, 0, 0), thR=(-.1, 0, -.15), shR=(1.75, 0, 0), ftR=(.5, 0, 0))

# trabajadores: pico al hombro o al suelo, y manos ocupadas en el banco
def s_walk(t, _):
    a = t*2*pi; p = s_hold((-.07, -.26, -.23+.01*sin(2*a)), (.4, 0, .6), spine=(.06, 0, -.1*sin(a)), head=(-.05, 0, .08*sin(a))); p.update(gait(t, .45, .7)); return p
def s_mine(t, _):
    k = (1-cos(min(1, t/.55)*pi))/2 if t < .55 else 1-ease((t-.55)/.45); k = 1-k   # 1 arriba, 0 golpe
    return dict(gunpos=(-.05, -.30-.05*k, -.34+.52*k), gun=(.85-1.75*k, 0, .15), handR=(-.02, .12, -.03), handL=(0, -.22, 0), spine=(.55-.62*k, 0, .1), chest=(.25-.3*k, 0, 0), head=(-.25+.2*k, 0, 0), thL=(-.5, 0, .08), shL=(.55, 0, 0), thR=(.22, 0, -.1), shR=(.3, 0, 0), ftR=(-.3, 0, 0))
def s_work(t, _):
    a = t*2*pi; return s_hold((-.0+.03*sin(a), -.36, -.20+.02*sin(a*2)), (.25, 0, 1.3+.12*sin(a)), spine=(.12, 0, .05*sin(a)), head=(.3, 0, .15*sin(a)), thL=(-.08, 0, .06), shL=(.1, 0, 0), thR=(.06, 0, -.07), shR=(.08, 0, 0))
WC = [('idle', s_idle, 12, 3, 1), ('walk', s_walk, 16, 1.0, 1), ('run', s_run, 16, .66, 1), ('mine', s_mine, 16, 1.25, 1), ('work', s_work, 12, 2.6, 1), ('die_a', s_die, 14, .95, 0)]

ZC = [('idle', z_idle, 16, 2.4, 1), ('walk', z_walk, 20, 1.5, 1), ('run', z_run, 14, .62, 1), ('attack', z_attack, 14, .9, 1), ('die_a', die_back, 14, .95, 0), ('die_b', die_front, 14, 1.05, 0)]
SC = [('idle', s_idle, 12, 3, 1), ('run', s_run, 16, .66, 1), ('fire', s_fire, 6, .2, 1), ('kneel', s_kneel, 6, .2, 1), ('prone', s_prone, 6, .2, 1), ('die_a', s_die, 14, .95, 0)]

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

def z_man(): J = skeleton(); B = Body(J, 1); torso(B, '#8a7f70', '#4a4438', 1.0); B.limbs('#8f9474', '#8a7f70', '#4a4438', '#2c241e', 1, .45); head(B, '#8f9474', '#2f261c'); gore(B); return J, B, .38
def z_woman():
    J = skeleton(.95, 1, .88); B = Body(J, 2); torso(B, '#9a6a5e', '#8a5a50', .9); B.limbs('#9a9080', '#9a6a5e', '#9a9080', '#3a2a22', .86, 0, shorts=True); head(B, '#9a9080', '#3a2418'); h = J['head']
    B.cap('head', h+Vector((0, .07, .2)), h+Vector((0, .1, -.14)), .085, .06, '#3a2418'); B.cap('root', (0, 0, .9), (0, .0, .56), .14, .20, '#8a5a50', .8, cloth=1); gore(B); return J, B, .3
def z_runner(): J = skeleton(1.0, 1.1, .92); B = Body(J, 3); torso(B, '#a0937c', '#39424e', .8); B.limbs('#a0937c', '#a0937c', '#39424e', '#a0937c', .78, 0); head(B, '#a0937c', None, r=.1); [B.cap('chest', (s*.03, -.09, 1.2+i*.05), (s*.11, -.05, 1.22+i*.05), .012, .012, '#7a6a55') for i in range(4) for s in (-1, 1)]; gore(B, 14); return J, B, .5
def z_bloat():
    J = skeleton(1.12, 1.0, 1.35); B = Body(J, 4); sk = '#85845c'; torso(B, sk, '#4c4632', 1.5, .1); B.limbs(sk, sk, '#4c4632', '#2c241e', 1.45, 0, 1.2); head(B, sk, r=.115); c = J['spine']
    B.sph('spine', c+Vector((0, -.10, .10)), .34, '#93905f', (1.05, 1, 1.05), rough=.25); r = B.r
    for _ in range(18): a, u = r.uniform(0, 6.28), r.uniform(-.7, .9); B.sph(r.choice(['spine', 'chest']) if u > .3 else 'spine', c+Vector((cos(a)*.31*math.sqrt(1-u*u*.7), -.08+sin(a)*.31*math.sqrt(1-u*u*.7), .14+u*.33)), r.uniform(.035, .075), '#bfa945', sub=2)
    gore(B, 6); return J, B, .2
def z_brute():
    J = skeleton(1.5, 1.35, 1.75, .85); B = Body(J, 5); sk = '#8b6f62'; torso(B, sk, '#3a3530', 1.9, .05); B.limbs(sk, sk, '#3a3530', '#241e1a', 1.55, 0, 2.0); head(B, sk, r=.1); u = J['uaL']
    for s in (-1, 1): B.sph('chest', (s*u.x*.8, .06, u.z+.03), .30, '#7a5a50', rough=.4); B.cap('fa'+('L' if s > 0 else 'R'), J['faL' if s > 0 else 'faR'], J['haL' if s > 0 else 'haR'], .16, .2, '#6e4b44')
    B.sph('chest', (0, .22, u.z), .34, '#7a5a50', rough=.4); r = B.r
    for i in range(8): a = r.uniform(-1.2, 1.2); B.cap('chest', (sin(a)*.4, .3, u.z+.12), (sin(a)*.62, .52, u.z+.38), .05, .012, '#cdbb95')
    gore(B, 12); return J, B, .5
def z_scr():
    J = skeleton(1.22, 1.35, .85, 1.08); B = Body(J, 6); sk = '#c4b8a8'; torso(B, sk, '#5a2f2c', .78); B.limbs(sk, sk, '#5a2f2c', sk, .74, 0, .9); head(B, sk, '#7c1f1c', r=.1); h = J['head']
    B.cap('jaw', h+Vector((0, -.05, .08)), h+Vector((0, -.09, -.06)), .055, .03, BL)
    for k in ('L', 'R'):
        e, d = J['fa'+k], (J['ha'+k]-J['fa'+k]).normalized()
        for i in (-1, 0, 1): B.cap('fa'+k, J['ha'+k]+d*.08+Vector((0, i*.03, 0)), J['ha'+k]+d*.26+Vector((0, i*.06-.02, 0)), .018, .006, '#5a2f2c')
    gore(B, 8); return J, B, .25

UN, UD, VE, HE = '#93855c', '#6e6442', '#5c5638', '#7d7350'
def soldier(kind):
    J = skeleton(); B = Body(J, 7); med = kind == 'medic'; un = '#7f8468' if kind == 'sniper' else UN
    torso(B, un, UD, 1.02); B.limbs('#a87c58', un, UD, '#3f3224', 1.02, .9); head(B, '#a87c58', jaw=False, blood=False); h = J['head']; u = J['uaL'].z
    B.cap('chest', (0, 0, u-.05), (0, 0, u-.27), .165, .155, VE, .92); hc = '#d8d2c0' if med else HE
    B.sph('head', h+Vector((0, .01, .205)), .125, hc, (.98, 1.12, .88)); B.box('head', h+Vector((0, -.12, .20)), (.16, .07, .02), hc)
    for x in (-.09, 0, .09): B.box('spine', (x, -.165, u-.27), (.07, .06, .12), '#6f6844')
    for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.065, -.02)), (.1, .04, .13), VE)
    B.box('spine', (0, .16, u-.32), (.26, .08, .1), '#4d4730'); g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#1f1e1b'
    if kind == 'medic':
        B.box('chest', (0, .22, u-.12), (.34, .18, .42), '#d8d2c0'); B.box('chest', (0, .315, u-.1), (.2, .01, .06), '#1f8a55', bevel=0); B.box('chest', (0, .315, u-.1), (.06, .012, .2), '#1f8a55', bevel=0); B.box('head', h+Vector((0, .02, .315)), (.13, .04, .01), '#1f8a55', bevel=0); B.box('head', h+Vector((0, .02, .316)), (.04, .13, .01), '#1f8a55', bevel=0)
        B.box('gun', G(0, -.1, 0), (.045, .42, .08), bk); B.cyl('gun', G(0, -.38, .01), .013, .2, bk, (pi/2, 0, 0), 6)
    elif kind == 'flame':
        for s in (-1, 1): B.cyl('chest', (s*.095, .22, u-.13), .085, .46, '#8a3a24', seg=10); B.sph('chest', (s*.095, .22, u+.11), .085, '#8a3a24', hard=True, sub=1)
        B.box('chest', (0, .15, u-.13), (.3, .05, .4), VE); B.cyl('gun', G(0, -.22, 0), .035, .75, '#4a4a42', (pi/2, 0, 0), 8); B.cyl('gun', G(0, -.66, 0), .055, .16, bk, (pi/2, 0, 0), 8); B.box('gun', G(0, 0, -.07), (.04, .05, .13), bk); B.sph('head', h+Vector((0, -.09, .15)), .07, '#2a2a26', (1, .7, 1), hard=True)
    else:
        L = {'rifle': 1, 'mg': 1.18, 'sniper': 1.4}[kind]; fat = 1.5 if kind == 'mg' else 1
        B.box('chest', (0, .2, u-.13), (.30, .15, .38), '#6f6540'); B.cyl('chest', (0, .2, u+.1), .07, .34, '#5d5a3c', (0, pi/2, 0), 8)
        B.box('gun', G(0, -.08, 0), (.05*fat, .36, .085*fat), bk); B.box('gun', G(0, .2, -.02), (.04, .24, .09), '#3b3226'); B.box('gun', G(0, 0, -.09), (.035, .05, .12), bk); B.box('gun', G(0, -.36*L, .005), (.045, .24*L, .055), '#3b3a30'); B.cyl('gun', G(0, -.52*L, .012), .014*fat, .34*L, bk, (pi/2, 0, 0), 6)
        if kind == 'mg': B.box('gun', G(.04, -.12, -.12), (.13, .14, .16), '#4d4a30'); [B.cyl('gun', G(s*.08, -.66, -.1), .01, .24, bk, (0, s*.5, 0), 5) for s in (-1, 1)]
        elif kind == 'sniper':
            B.cyl('gun', G(0, -.08, .085), .025, .26, bk, (pi/2, 0, 0), 8); r = B.r
            for _ in range(26): v = r.choice([o for o in B.org if o['bone'] in ('chest', 'head', 'uaL', 'uaR', 'spine')]); p = r.choice(v.data.vertices).co; B.cap(v['bone'], p, p+Vector((r.uniform(-.06, .06), .05, -.16)), .035, .012, r.choice(['#8a8152', '#a89865', '#6b6a42']))
        else: B.box('gun', G(0, -.13, -.1), (.03, .08, .16), bk, (.25, 0, 0)); B.box('gun', G(0, -.08, .065), (.035, .1, .045), bk)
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

MODELS = {**{'c_'+k: ((lambda k=k: civil(k)), 820, WC) for k in ('miner', 'sci', 'civ', 'civ2')}, 'b_gun': (lambda: bandit('gun'), 1000, SC), 'b_rpg': (lambda: bandit('rpg'), 1000, SC),
          'z_man': (z_man, 620, ZC), 'z_woman': (z_woman, 600, ZC), 'z_runner': (z_runner, 600, ZC), 'z_bloat': (z_bloat, 760, ZC), 'z_brute': (z_brute, 850, ZC), 'z_scream': (z_scr, 640, ZC+[('scream', z_scream, 12, 1.2, 1)]),
          **{'s_'+k: ((lambda k=k: soldier(k)), 1050, SC+([('heal', s_heal, 12, 1.6, 1)] if k == 'medic' else [])) for k in ('rifle', 'mg', 'sniper', 'flame', 'medic')}}

def build(name):
    fn, target, clips = MODELS[name]; J, B, hunch = fn(); V, Nn, F, C, W = finish_mesh(B, name, target, .036 if name == 'z_brute' else .026)
    V4 = np.c_[V, np.ones(len(V))]; frames, nrm, meta = [], [], []; off = 0
    for cname, f, n, dur, loop in clips:
        for i in range(n):
            t = i/n if loop else i/(n-1); pose = f(t, hunch); M = fk(J, pose)
            if cname not in ('die_a', 'die_b', 'prone'): M = feet_plant(J, M, pose)
            A = np.array([np.array(M[b]) for b in BONES]); T = np.einsum('vb,bij->vij', W, A); P = np.einsum('vij,vj->vi', T, V4)[:, :3]; N_ = np.einsum('vij,vj->vi', T[:, :3, :3], Nn)
            if cname in ('die_a', 'die_b', 'prone'):
                k = 1 if cname == 'prone' else ease(min(1, t/.7)); lo = P[:, 2].min(); P[:, 2] -= lo if lo < 0 or k == 1 else lo*k
            frames.append(P); nrm.append(N_/np.maximum(1e-6, np.linalg.norm(N_, axis=1, keepdims=True)))
        meta.append(dict(name=cname, start=off, n=n, dur=dur, loop=loop)); off += n
    return V, F, C, np.array(frames), np.array(nrm), meta

def write(name):
    V, F, C, P, Nn, meta = build(name); swz = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)
    pos = np.clip(np.round(swz(P)*8192), -32768, 32767).astype('<i2'); nr = np.clip(np.round(swz(Nn)*127), -127, 127).astype('i1'); srgb = lambda c: np.where(c < .0031308, c*12.92, 1.055*np.maximum(c, 1e-6)**(1/2.4)-.055)
    col = np.c_[np.clip(srgb(C[:, :3])*255, 0, 255), C[:, 3]*100].astype('u1'); idx = F.astype('<u2')
    head_ = json.dumps(dict(verts=len(V), tris=len(F), frames=len(P), clips=meta)).encode(); head_ += b' '*((4-(len(head_)+4) % 4) % 4)
    with open(os.path.join(OUT, name+'.bin'), 'wb') as f: f.write(len(head_).to_bytes(4, 'little')+head_+pos.tobytes()+nr.tobytes()+col.tobytes()+idx.tobytes())
    print(f'[char] {name}: {len(V)} vértices, {len(F)} tris, {len(P)} fotogramas', flush=True); return F, C, P, Nn, meta

def sheet(names, path):
    """Lámina de control: varios fotogramas de cada clip."""
    s = bpy.context.scene; objs = []; y = 0
    m = bpy.data.materials.new('vc'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
    res = [(n, write(n)) for n in names]
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for n, (F, C, P, Nn, meta) in res:
        x = 0
        for c in meta:
            for fr in ([0, .28, .5, .75] if c['name'] in ('walk', 'run', 'attack') else [0, .45, .99] if c['name'].startswith('die') else [.3]):
                me = bpy.data.meshes.new('f'); me.from_pydata(P[c['start']+min(c['n']-1, int(fr*c['n']))].tolist(), [], F.tolist()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[C[:, :3], np.ones(len(C))].astype('f').ravel()); me.shade_smooth(); me.materials.append(m)
                o = bpy.data.objects.new('f', me); o.location = (x-y*.0, y, 0); s.collection.objects.link(o); x += 1.9
        y += 2.9
    w = max(o.location.x for o in s.collection.objects)
    bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.context.object; g.data.materials.append(bpy.data.materials.new('g')); g.data.materials[0].use_nodes = True; g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .33, .17, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .02; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .5, 0); s.collection.objects.link(lo); s.world.use_nodes = True
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = w+3; c = bpy.data.objects.new('c', cd); s.collection.objects.link(c); d = Vector((.35, -1, .75)).normalized(); c.location = Vector((w/2, y/2-1.4, .6))+d*60; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.camera = c
    s.render.resolution_x = 1900; s.render.resolution_y = int(1900*(y*.62+2.4)/(w+3)); s.cycles.samples = 14; s.cycles.use_denoising = True; s.render.filepath = path; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    reset(); sheet(sys.argv[2].split(','), sys.argv[1])
