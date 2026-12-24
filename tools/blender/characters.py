"""Personajes: malla remallada en Blender + esqueleto propio. Los movimientos se añaden después con tools/movimiento/anima.py.
Uso: python tools/blender/characters.py w z_man,s_rifle && python tools/movimiento/anima.py z_man s_rifle"""
from lib import *
import numpy as np
from mathutils import kdtree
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

MODELS = {**{f'{b}_{k}': ((lambda b=b, k=k: vivo(b, k)), 1700) for b in ('v', 'w') for k in ('mano', 'palo', 'pist', 'fusil')}, **{'c_'+k: ((lambda k=k: civil(k)), 1300) for k in ('miner', 'sci', 'civ', 'civ2')}, **{'b_'+k: ((lambda k=k: bandit(k)), 1500) for k in ('gun', 'rpg')}, **{'b_'+k: ((lambda k=k: guer(k)), 1600) for k in ('mg', 'snip', 'sap')},
          'z_man': (z_man, 1150), 'z_woman': (z_woman, 1100), 'z_runner': (z_runner, 1100), 'z_bloat': (z_bloat, 1300), 'z_brute': (z_brute, 1500), 'z_scream': (z_scr, 1250), **{'s_'+k: ((lambda k=k: soldier(k)), 2300) for k in ('rifle', 'mg', 'sniper', 'flame', 'medic', 'gren', 'at', 'op', 'sap')}}

def build(name):
    """Malla en reposo con dos huesos por vértice."""
    fn, target = MODELS[name]; J, B, _ = fn(); V, Nn, F, C, W = finish_mesh(B, name, target, .036 if name == 'z_brute' else .024)
    top = np.argsort(-W, axis=1)[:, :2]; w2 = np.take_along_axis(W, top, 1); w2 /= w2.sum(1, keepdims=True); return V, Nn, F, C, top, w2, [J[b] for b in BONES]

def write(name):
    """Guarda la malla sin movimiento. Los movimientos los pone después tools/movimiento/anima.py."""
    V, Nn, F, C, bi, bw, J = build(name); swz = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); srgb = lambda c: np.where(c < .0031308, c*12.92, 1.055*np.maximum(c, 1e-6)**(1/2.4)-.055); col = np.c_[np.clip(srgb(C[:, :3])*255, 0, 255), C[:, 3]*100].astype('u1')
    h = json.dumps(dict(v=4, verts=len(V), tris=len(F), frames=0, soft=finish_mesh.soft, clips=[], height=round(float(V[:, 2].max()), 3), J=[[round(float(x), 4) for x in (j[0], j[2], -j[1])] for j in J])).encode(); h += b' '*((4-(len(h)+4) % 4) % 4)
    with open(os.path.join(OUT, name+'.bin'), 'wb') as f: f.write(len(h).to_bytes(4, 'little')+h+np.clip(np.round(swz(V)*8192), -32768, 32767).astype('<i2').tobytes()+F.astype('<u2').tobytes()+np.clip(np.round(swz(Nn)*127), -127, 127).astype('i1').tobytes()+col.tobytes()+bi.astype('u1').tobytes()+np.round(bw[:, 0]*255).astype('u1').tobytes())
    print(f'[char] {name}: {len(V)} vértices, {len(F)} tris', flush=True); return F, C, V

def sheet(names, path):
    """Lámina de control: cada personaje en reposo."""
    s = bpy.context.scene
    m = bpy.data.materials.new('vc'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
    res = [(n, write(n)) for n in names]
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for i, (n, (F, C, P)) in enumerate(res):
        me = bpy.data.meshes.new('f'); me.from_pydata(P.tolist(), [], F.tolist()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[C[:, :3], np.ones(len(C))].astype('f').ravel()); me.shade_smooth(); me.materials.append(m)
        o = bpy.data.objects.new('f', me); o.location = (i % 8*1.9, i//8*2.9, 0); s.collection.objects.link(o)
    y = (len(res)+7)//8*2.9
    w = max(o.location.x for o in s.collection.objects)
    bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.context.object; g.data.materials.append(bpy.data.materials.new('g')); g.data.materials[0].use_nodes = True; g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .33, .17, 1)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .02; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .5, 0); s.collection.objects.link(lo); s.world.use_nodes = True
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = w+3; c = bpy.data.objects.new('c', cd); s.collection.objects.link(c); d = Vector((.35, -1, .75)).normalized(); c.location = Vector((w/2, y/2-1.4, .6))+d*60; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.camera = c
    s.render.resolution_x = 1900; s.render.resolution_y = int(1900*(y*.62+2.4)/(w+3)); s.cycles.samples = 14; s.cycles.use_denoising = True; s.render.filepath = path; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    if sys.argv[1] == 'w':
        for n in sys.argv[2].split(','): reset(); write(n)
    else: reset(); sheet(sys.argv[2].split(','), sys.argv[1])
