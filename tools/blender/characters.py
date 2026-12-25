"""Personajes: malla remallada en Blender + esqueleto propio. La cabeza sale de caras.py y los movimientos se añaden después con tools/movimiento/anima.py.
Uso: MAKEHUMAN=carpeta python tools/blender/characters.py w z_man,s_rifle && python tools/movimiento/anima.py z_man s_rifle"""
from lib import *
import numpy as np, caras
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
    J['gun'] = (0, 0, sh); J['jaw'] = (0, -.004, J['head'][2]+.133*J['head'][2]/1.53)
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
            a = J['sh'+s]; f = J['ft'+s]; piel = shorts or boots == skin; self.cap('th'+s, J['th'+s], a, .092*k*H, (.064 if shorts else .071)*k*H, pants, cloth=2)
            self.cap('sh'+s, a, f+Vector((0, 0, 0 if shorts else .07*H)), (.06 if shorts else .068)*k*H, (.04 if shorts else .058)*k*H, skin if shorts else pants, cloth=0 if shorts else 2)
            self.sph('sh'+s, a, (.049 if shorts else .066)*k*H, skin if shorts else pants, cloth=0 if shorts else 2, hard=True); self.sph('fa'+s, e, (.046 if sleeve <= .1 else .050)*k*armk*H, skin if sleeve <= .1 else shirt, cloth=0 if sleeve <= .1 else 1, hard=True)
            self.cap('ft'+s, f+Vector((0, .03, -.032)), f+Vector((0, -.15*H, -.045)), .053*H, .041*H, boots)
            if not piel: self.cap('sh'+s, f+Vector((0, .008, .13*H)), f+Vector((0, .008, .0)), .057*H*max(1, k*.96), .053*H, boots); self.box('ft'+s, f+Vector((0, -.052*H, -.076)), (.076*H, .225*H, .022), '#17130f', bevel=.008)

def dobla(w, p, J):
    """Reparte el peso entre los dos huesos de una articulación según la distancia a ella, para que al doblarse no se rompa la ropa."""
    H = J['head'].z/1.53
    for s in ('L', 'R'):
        for a, b, fin, r in (('th'+s, 'sh'+s, 'ft'+s, .085), ('ua'+s, 'fa'+s, 'ha'+s, .065), ('sh'+s, 'ft'+s, None, .035)):
            i, j = BONES.index(a), BONES.index(b); t = w[i]+w[j]
            if t < .75: continue
            d = (J[b]-J[a]).normalized()+(((J[fin]-J[b]).normalized()) if fin else Vector((0, 0, 0))); d.normalize(); q = min(1, max(0, (p-J[b]).dot(d)/(2*r*H)+.5)); q = q*q*(3-2*q)
            if b[:2] == 'ft': continue
            w[i] = t*(1-q); w[j] = t*q
def finish_mesh(B, name, target, voxel=.026):
    """Une piezas orgánicas con remallado, simplifica y transfiere hueso, peso y color por proximidad."""
    r = B.r; src = []; col = []; cl = []; bone = []
    if getattr(B, 'cabeza', None):   # piel desnuda del color de la cara, con su propia marca para que el juego la tiña según quién sea
        li = lambda x: x/12.92 if x < .04045 else ((x+.055)/1.055)**2.4; t = [li(x)*.92 for x in caras.tono(caras.TIPOS[name][0])]
        for o in B.org+B.hard:
            if (not o['cloth'] or name[0] == 'z') and max(abs(a-b) for a, b in zip(o['col'], B.piel)) < .002: o['col'] = t; o['cloth'] = .08
    for o in B.org:
        for v in o.data.vertices: src.append(v.co.copy()); col.append(o['col'][:]); cl.append(o['cloth']); bone.append(BONES.index(o['bone']))
        for p in o.data.polygons: src.append(p.center.copy()); col.append(o['col'][:]); cl.append(o['cloth']); bone.append(BONES.index(o['bone']))
    kd = kdtree.KDTree(len(src)); [kd.insert(p, i) for i, p in enumerate(src)]; kd.balance()
    body = join(B.org, 'body'); m = body.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True; apply(body)
    kv = kdtree.KDTree(len(body.data.vertices)); [kv.insert(v.co, v.index) for v in body.data.vertices]; kv.balance(); vis = []
    for q in src: c, j, d = kv.find(q); vis.append((q-c).dot(body.data.vertices[j].normal) > -.010)
    kc = kdtree.KDTree(len(src)); [kc.insert(q, i) for i, q in enumerate(src) if vis[i]]; kc.balance()
    m = body.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2; apply(body)
    hard_t = sum(len(o.data.vertices) for o in B.hard); want = max(target*.72, target-hard_t)
    m = body.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, want/len(body.data.vertices)); apply(body)
    V, Nn, F, C, W = [], [], [], [], []
    nb = len(BONES)
    for v in body.data.vertices:
        w = np.zeros(nb); near = kd.find_n(v.co, 14); d0 = near[0][2]
        for _, i, d in near: w[bone[i]] += 1/(d-d0+.012)**2
        w[w < w.max()*.12] = 0; w /= w.sum(); i = kc.find(v.co)[1]; dobla(w, v.co, B.J)
        n = v.normal; k = (.72+.28*max(0, n.z*.5+.5))*(1-.22*max(0, noise.noise(v.co*9+Vector((3, 1, 5)))))*(.62+.38*min(1, v.co.z/.5))
        V.append(v.co[:]); Nn.append(n[:]); C.append([x*k for x in col[i]]+[cl[i]]); W.append(w)
    for p in body.data.polygons:
        q = p.vertices; [F.append((q[0], q[a], q[a+1])) for a in range(1, len(q)-1)]
    W = [np.asarray(w) for w in W]
    if getattr(B, 'cabeza', None):
        k = caras.TIPOS[name][0]; v, vn, f, vc, vj, vp, vk = caras.baja(k, 230 if name[0] == 'z' else 300, not any(name == t or name[0] == t for t in caras.SIN_PELO), B.cabeza['tapa']); h = B.J['head']; H = h.z/1.53; o = np.argsort(np.where(vk[f[:, 0]] > .17, 0, 1), kind='stable'); f = f[o]; b0 = len(V); li = lambda x: np.where(x < .04045, x/12.92, ((x+.055)/1.055)**2.4)
        for a, nn, cc, wj, wp, kk in zip(v, vn, li(vc), vj, vp, vk):
            w = np.zeros(nb); w[BONES.index('jaw')] = wj; w[BONES.index('chest')] = wp; w[BONES.index('head')] = max(0, 1-wj-wp); V.append((h.x+a[0]*H, h.y-a[2]*H, h.z+a[1]*H)); Nn.append((nn[0], -nn[2], nn[1])); C.append([*cc, kk]); W.append(w)
        F += [(b0+a, b0+b, b0+c) for a, b, c in f]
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
    """Cuello por dentro y encargo de la cabeza: el rostro es el primero de los que caras.py reparte a este personaje. Lo que lleve el color `skin` se tiñe como esa cara."""
    h = B.J['head']; H = h.z/1.53; B.cap('chest', h+Vector((0, .014, -.10))*H, h+Vector((0, .016, .012))*H, .046*H, .034*H, skin); B.piel = rgba(skin)[:3]; B.cabeza = dict(tapa=None)
def rejilla(B, bone, P, col, cloth=0, cierra=False):
    """Tela o chapa a partir de una rejilla de puntos (filas × columnas) en ejes de la cara: x a la izquierda, y arriba, z al frente."""
    h = B.J['head']; H = h.z/1.53; P = np.asarray(P); n, m = P.shape[:2]; V = [h+Vector((a, -c, b))*H for a, b, c in P.reshape(-1, 3)]; F = [(i*m+j, (i+1)*m+j, (i+1)*m+(j+1) % m, i*m+(j+1) % m) for i in range(n-1) for j in range(m if cierra else m-1)]
    return B._reg(B.b.poly(V, F, B.m), bone, col, True, cloth)
giro = lambda a, r, y: (math.sin(a)*r, y, math.cos(a)*r-.005)
def manta(B, env, abre, alto, grueso, col, cloth=0, filas=5, cols=17, suave=True, bone='head', vuelta=False):
    """Pieza que se ciñe a la cabeza por encima de cualquiera de sus caras: `abre` grados a cada lado y `alto(t)` da el borde de arriba y el de abajo (t de 0 en el frente a 1 en el extremo)."""
    A = np.linspace(-1, 1, cols+vuelta)[:cols]; Y = np.array([[alto(abs(t))[0]*(1-f)+alto(abs(t))[1]*f for t in A] for f in np.linspace(0, 1, filas)]); R = np.array([[env(math.radians(t*abre), y) for t, y in zip(A, fila)] for fila in Y])
    if suave: G = caras.nd.gaussian_filter(R, (1.1, 1.0), mode='nearest'); R = np.maximum(R, G); R = np.maximum(R, caras.nd.gaussian_filter(R, .7, mode='nearest'))
    P = [[giro(math.radians(t*abre), r+grueso, y) for t, r, y in zip(A, rr, yy)] for rr, yy in zip(R, Y)]; borde = [[giro(math.radians(t*abre), r-.004, y) for t, r, y in zip(A, R[k], Y[k])] for k in (0, -1)]
    return rejilla(B, bone, [borde[0]]+P+[borde[1]], col, cloth, vuelta)
def curva(*p): return lambda a: float(np.interp(abs((a+pi) % (2*pi)-pi), [math.radians(x) for x, _ in p], [y for _, y in p]))
FILO = curva((0, .219), (38, .214), (62, .165), (80, .140), (112, .136), (140, .120), (180, .116))
def casco(B, col, filo=FILO, r=(.113, .131, .133, .130), y0=.184, cloth=0, filas=7, cols=22, ala=.006):
    """Casco o gorro: media elipse que acaba donde manda `filo(ángulo)`, con canto hacia dentro. r: ancho, frente, nuca y alto."""
    A = [i*2*pi/cols for i in range(cols)]; pun = lambda a, f, k=1.: (math.sin(a)*math.sin(f)*r[0]*k, y0+math.cos(f)*r[3]*k, math.cos(a)*math.sin(f)*(r[1] if math.cos(a) > 0 else r[2])*k-.005); P = []; fin = [math.acos(max(-1, min(1, (filo(a)-y0)/r[3]))) for a in A]
    for i in range(1, filas+1): P.append([pun(a, f*i/filas, 1+(ala/r[0] if i == filas else 0)) for a, f in zip(A, fin)])
    P.append([pun(a, f, .93) for a, f in zip(A, fin)]); P.insert(0, [pun(a, .02) for a in A]); B.cabeza['tapa'] = (lambda V: (V[:, 1] > np.array([filo(math.atan2(x, z+.005)) for x, _, z in V])+.012) & ((V[:, 0]/r[0])**2+((V[:, 1]-y0)/r[3])**2+((V[:, 2]+.005)/((r[1]+r[2])/2))**2 < 1.0)); return rejilla(B, 'head', P, col, cloth, True)
_env = {}
def env(ks, con_pelo=False):
    k = (tuple(ks), con_pelo)
    if k not in _env: _env[k] = caras.envoltura(ks, con_pelo)
    return _env[k]
def suya(B, con_pelo=False): return env([caras.NOM[i] if isinstance(i, int) else i for i in caras.TIPOS[Body.tipo]], con_pelo)
def torso(B, shirt, pants, k=1.0, belly=0, recto=True):
    J = B.J; H = J['head'].z/1.53; c = J['chest']; s = J['spine']; w = J['uaL'].x
    B.cap('root', J['thL']+Vector((0, 0, .03)), J['thR']+Vector((0, 0, .03)), .105*k*H, .105*k*H, pants, cloth=2); B.cap('spine', s+Vector((0, 0, (0 if belly else .085)*H)), c, (.125+belly)*k*H, .135*k*H, shirt, .8, cloth=1)
    B.cap('chest', (w*.55, 0, J['uaL'].z-.09*H), (-w*.55, 0, J['uaL'].z-.09*H), .135*k*H, .135*k*H, shirt, .8, cloth=1); B.cap('chest', J['uaL']+Vector((0, 0, -.012*H)), J['uaR']+Vector((0, 0, -.012*H)), .063*k*H, .063*k*H, shirt, cloth=1); [B.cap('chest', J['head']+Vector((q*.02, .012, -.055))*1, J[b]+Vector((-q*.03, .005, .004)), .052*k*H, .050*k*H, shirt, cloth=1) for q, b in ((1, 'uaL'), (-1, 'uaR'))]
    if recto: B.cap('spine', s+Vector((0, 0, .20*H)), s+Vector((0, 0, .105*H)), .138*k*H, .146*k*H, shirt, .82, cloth=1)
def gore(B, n=9):
    for _ in range(n):
        b = B.r.choice(['chest', 'spine', 'uaL', 'faR', 'thL', 'shR', 'chest']); o = B.r.choice([x for x in B.org if x['bone'] == b] or B.org); v = B.r.choice(o.data.vertices).co.copy(); f = {'ua': 'fa', 'fa': 'ha', 'th': 'sh', 'sh': 'ft'}.get(b[:2])
        if f: a = B.J[b]; e = B.J[f+b[2]]-a; v = v.lerp(a+e*min(.9, max(.1, (v-a).dot(e)/e.dot(e))), .45)
        if b == 'chest' and v.z > B.J['head'].z-.09 and abs(v.x) < .14: continue   # el cuello y la cara ya traen sus heridas
        B.sph(b, v, B.r.uniform(.026, .044 if b[:2] in ('sh', 'fa') else .058), BL, sub=1)

BONE = '#cbbd98'; FL = '#6d1a14'
def face(B, skin, r=.105, eyes='#d9d2a8', lip=True): pass   # la cara del infectado viene entera de caras.py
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
    J = skeleton(1.5, 1.35, 1.75, .85); [J.__setitem__(k, J[k]+Vector((0, -.12, .11))) for k in ('head', 'jaw')]; B = Body(J, 5); sk = '#8b6f62'; torso(B, sk, '#3a3530', 1.9, .05); B.limbs(sk, sk, '#3a3530', '#241e1a', 1.55, 0, 2.0); head(B, sk, r=.1); face(B, sk, eyes='#e8b040'); B.fingers(sk, 2.0, .45, claw='#c9b98a'); u = J['uaL']; r = B.r
    for s in (-1, 1): B.sph('chest', (s*u.x*.8, .06, u.z+.03), .30, '#7a5a50', rough=.4); B.cap('fa'+('L' if s > 0 else 'R'), J['faL' if s > 0 else 'faR'], J['haL' if s > 0 else 'haR'], .16, .2, '#6e4b44'); B.sph('chest', (s*.17, -.24, u.z-.14), .19, '#8f7264', (1, .7, .9)); [B.rod('fa'+('L' if s > 0 else 'R'), J['faL' if s > 0 else 'faR'].lerp(J['haL' if s > 0 else 'haR'], q)+Vector((s*.10, 0, 0)), J['faL' if s > 0 else 'faR'].lerp(J['haL' if s > 0 else 'haR'], q)+Vector((s*.30, r.uniform(-.06, .06), .10)), .035, .004, BONE, 5) for q in (.25, .5, .75)]
    B.sph('chest', (0, .22, u.z), .34, '#7a5a50', rough=.4)
    for o in B.org:   # hueco para la barbilla: con ese cuello, al agachar la cabeza se le metía el pecho en la boca
        if o['bone'] == 'chest':
            for v in o.data.vertices:
                f = min(1, max(0, (.04-v.co.y)/.10))*min(1, max(0, (.34-abs(v.co.x))/.14)); t = J['head'].z-.17; v.co.z -= max(0, v.co.z-t)*f
    for i in range(11): a = r.uniform(-1.2, 1.2); B.rod('chest', (sin(a)*.38, .28, u.z+.10+r.uniform(-.15, .1)), (sin(a)*.66, .56, u.z+.38+r.uniform(-.2, .1)), .05, .006, BONE, 6)
    B.cyl('chest', (0, 0, u.z-.42), .335, .06, '#4d4a46', seg=16); [B.box('chest', (cos(a)*.34, sin(a)*.34, u.z-.42), (.07, .07, .09), '#6a6660', (0, 0, a)) for a in [i*.785 for i in range(8)]]; ribs(B, -1, -.02, 4, -.20); gore(B, 16); return J, B, .5
def z_scr():
    J = skeleton(1.22, 1.35, .85, 1.08); B = Body(J, 6); sk = '#c4b8a8'; torso(B, sk, '#5a2f2c', .78); B.limbs(sk, sk, '#5a2f2c', sk, .74, 0, .9); head(B, sk, '#7c1f1c', r=.1); face(B, sk, eyes='#f4f0e0'); h = J['head']; r = B.r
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
        casco(B, HE, cloth=CAMO); e = suya(B); q = lambda a, f, k: (math.sin(a)*math.sin(f)*.113*k, .184+math.cos(f)*.130*k, math.cos(a)*math.sin(f)*.131*k-.005)
        rejilla(B, 'head', [[q(math.radians(a), f, k) for a in np.linspace(-46, 46, 9)] for f, k in ((.86, 1.0), (.90, 1.10), (1.22, 1.13), (1.27, 1.0))], '#15181a'); rejilla(B, 'head', [[q(math.radians(a), f, 1.018) for a in np.linspace(46, 314, 15)] for f in (1.02, 1.14)], bk)   # gafas subidas al casco, con su cinta
        manta(B, e, 82, lambda t: (.066+.056*t**1.4, .052+.056*t**1.4), .0035, '#4b442f', filas=2, cols=13, suave=False)
        for s in (-1, 1): B.box('head', P(s*.114, .012, .198), (.010, .075, .020), bk, bevel=0); B.sph('head', P(s*.103, .008, .142), .038, '#4a4836', (.55, 1, 1.15), hard=True, sub=1)
        B.box('head', P(0, -.134, .262), (.040, .016, .044), bk, bevel=0); B.box('head', P(0, .134, .205), (.07, .022, .05), VE, bevel=0)
        if light: B.box('head', P(.122, -.050, .205), (.020, .05, .022), '#3a3a34', bevel=0)
        if white: B.box('head', P(0, .0, .313), (.052, .052, .010), '#e6e4d8', bevel=0); B.box('head', P(0, .0, .315), (.040, .014, .010), '#1f8a55', bevel=0); B.box('head', P(0, .0, .315), (.014, .040, .010), '#1f8a55', bevel=0)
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
    torso(B, un, ud, 1.02); B.limbs(un, un, ud, CT if kind != 'op' else '#24211c', 1.10, .92); [o.__setitem__('cloth', 1) for o in B.org if o['bone'][:2] == 'fa']; head(B, sk, jaw=False, blood=False); B.fingers('#5d5238', 1, .75)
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
        B.cyl('chest', (0, .33, u-.13), .045, .34, '#5c6046', seg=10); B.box('chest', (0, .19, u-.13), (.30, .04, .42), '#3b3b32', bevel=0); manta(B, suya(B), 78, lambda t: (.150-.012*t, .040+.040*t), .012, '#2a2a26', filas=6, cols=13); B.cyl('head', h+Vector((0, -.150, .105)), .026, .03, '#4a4a42', (pi/2, 0, 0), 9); [B.cyl('head', h+Vector((s*.062, -.120, .085)), .025, .045, '#4a4a42', (pi/2, 0, s*.7), 8) for s in (-1, 1)]
    elif kind == 'op':   # visor nocturno de cuatro tubos bajado, máscara, auriculares y mochila de asalto
        [B.cyl('head', h+Vector((x, -.185, .185+.008*(1-abs(x)*12))), .021, .085, '#1c1d1a', (pi/2, 0, -x*2.2), 9) for x in (-.066, -.024, .024, .066)]; [B.cyl('head', h+Vector((x*1.08, -.229, .185)), .017, .006, '#56e08a', (pi/2, 0, -x*2.2), 9) for x in (-.066, -.024, .024, .066)]; B.box('head', h+Vector((0, -.145, .235)), (.05, .04, .06), '#1c1d1a', bevel=0); manta(B, suya(B), 128, lambda t: (.150-.02*t, .022), .005, '#23241f', filas=7, cols=19); B.box('chest', (0, .215, u-.14), (.25, .10, .30), '#2b2c26', bevel=.025); B.box('chest', (0, .275, u-.12), (.16, .03, .20), '#34352c', bevel=.01); [B.cyl('chest', (s*.135, -.17, u-.10), .022, .09, '#4a4d42', seg=8) for s in (-1, 1)]; B.box('uaL', J['uaL']+Vector((.058, 0, -.10)), (.008, .07, .045), '#7a7d70', bevel=0)
    elif kind == 'sap':  # zapador: pala, detector plegado, rollo de mecha y carga en la mochila
        B.box('chest', (0, .225, u-.13), (.29, .13, .37), CT, bevel=.03); B.cyl('chest', (.10, .315, u-.06), .017, .62, '#7d5a34', (.05, .18, 0), 7); B.box('chest', (.155, .325, u+.27), (.15, .022, .19), '#3b3d3c', (.05, .18, 0), .02); B.cyl('chest', (-.10, .31, u-.08), .014, .58, '#3a3a34', (.05, -.10, 0), 7); B.cyl('chest', (-.075, .32, u-.38), .105, .028, '#3f4a34', (pi/2-.1, 0, 0), 14); [B.box('chest', (-.05+.05*i, .30, u-.24), (.042, .05, .13), '#a5432e', bevel=.006) for i in range(3)]; B.cyl('spine', (.165, -.03, u-.36), .055, .06, '#c9b23a', (0, pi/2, 0), 12); rejilla(B, 'head', [[giro(math.radians(a), r, y) for a in np.linspace(-62, 62, 9)] for r, y in ((.137, .250), (.158, .282), (.166, .322))], '#5a6a70'); [B.box('th'+q, J['th'+q]+Vector((0, -.095, -.18)), (.13, .03, .20), CT, bevel=.012) for q in ('L', 'R')]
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

def mascara(B, col):
    """Pañuelo que tapa la nariz y la boca, atado detrás, con el pico colgando."""
    h = B.J['head']; P = lambda x, y, z: h+Vector((x, y, z)); e = suya(B); manta(B, e, 172, lambda t: (.152-.030*t, .026+.050*t), .005, col, filas=8, cols=25); B.flap('head', [P(.070, -.085, .055), P(-.070, -.085, .055), P(0, -.118, -.040)], col, 0); B.sph('head', P(0, .112, .110), .020, col, hard=True, sub=1); [B.flap('head', [P(0, .115, .12), P(s*.012, .115, .10), P(s*.045, .135, .02), P(s*.02, .138, .01)], col, 0) for s in (-1, 1)]
def panuelo(B, col):
    """Pañuelo anudado al cuello con su pico delante."""
    h = B.J['head']; u = B.J['uaL'].z; B.cap('chest', (0, .004, h.z-.030), (0, -.006, h.z-.078), .074, .108, col, .95, hard=True, seg=10); B.flap('chest', [(.090, -.115, u+.020), (-.090, -.115, u+.020), (-.01, -.172, u-.120)], col, 0)
def chaleco(B, col):
    """Chaleco con bolsillos y cinturón con funda."""
    J = B.J; u = J['uaL'].z; [B.box('chest', (s*.085, -.140, u-.215), (.10, .045, .15), col, bevel=.012) for s in (-1, 1)]; B.box('chest', (0, .128, u-.19), (.26, .035, .24), col, bevel=.012); [B.box('chest', (s*.085, -.166, u-.245), (.08, .03, .075), col, bevel=.008) for s in (-1, 1)]; [B.box('chest', (s*.095, -.01, u+.052), (.055, .22, .018), col, bevel=0) for s in (-1, 1)]
    B.cyl('root', (0, 0, J['root'].z+.075), .158, .045, '#231b14', seg=14); B.box('root', (0, -.155, J['root'].z+.075), (.05, .018, .045), '#8d8468', bevel=0); B.box('thR', J['thR']+Vector((-.098, -.01, -.11)), (.045, .10, .17), '#1f1b17', bevel=.008)
def bolsillo(B, s, col): B.box('th'+s, B.J['th'+s]+Vector((.088 if s == 'L' else -.088, .01, -.27)), (.035, .13, .13), col, bevel=.01, cloth=2)
def bandit(kind):
    """Saqueador: cuero, pañuelo rojo, capucha y armas remendadas."""
    J = skeleton(1.02, 1, 1.04); B = Body(J, 21 if kind == 'gun' else 22); sk = '#a57a56'; ch = '#2f2620' if kind == 'gun' else '#4a3524'; pa = '#3f3d36'
    ch, pa = ('#54402f', '#454a50') if kind == 'gun' else ('#5b5a40', '#3d3a33'); rj = '#8e1f17' if kind == 'gun' else '#a5762c'; torso(B, ch, pa, 1.05); B.limbs(sk, ch, pa, '#2b2118', 1.04, .55 if kind == 'gun' else .9); B.fingers(sk, 1, .75); head(B, sk, '#2a2622' if kind == 'gun' else '#3a352a', jaw=False, blood=False); h = J['head']; u = J['uaL'].z
    mascara(B, rj); panuelo(B, rj); chaleco(B, '#3b3a2c' if kind == 'gun' else '#4b3b2a')
    for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.072, -.02)), (.12, .045, .15), '#6b5a4a'); bolsillo(B, s, pa)
    [B.box('uaL', J['uaL']+Vector((.052-.004*i, 0, .035-.055*i)), (.075-.006*i, .15-.012*i, .062), '#4a4540', (0, .42-.16*i, 0), .016) for i in range(3)]; [B.sph('uaL', J['uaL']+Vector((.086, y, .045)), .011, '#b8ab8c', hard=True, sub=1) for y in (-.05, 0, .05)]
    B.rod('chest', (.15, -.128, u+.01), (-.14, -.150, u-.34), .024, .024, '#7d5a34', 6); [B.cyl('chest', (.115-.045*i, -.172, u-.045-.054*i), .010, .055, '#c9a24a', seg=5) for i in range(6)]
    g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#6d4527'
    if kind == 'gun':
        B.box('gun', G(0, -.08, 0), (.05, .36, .085), bk); B.box('gun', G(0, .2, -.02), (.045, .26, .1), wd); B.box('gun', G(0, 0, -.09), (.035, .05, .12), wd); B.box('gun', G(0, -.34, .0), (.055, .22, .06), wd); B.cyl('gun', G(0, -.55, .012), .014, .3, bk, (pi/2, 0, 0), 6); B.box('gun', G(0, -.15, -.12), (.035, .09, .2), bk, (.35, 0, 0)); B.box('chest', (0, .18, u-.16), (.28, .13, .32), '#5a4630')
    else:
        B.cyl('gun', G(0, -.05, .05), .045, 1.0, '#4d5038', (pi/2, 0, 0), 10); B.cyl('gun', G(0, .5, .05), .06, .16, '#4d5038', (pi/2, 0, 0), 10, .09); B.cyl('gun', G(0, -.68, .05), .075, .28, '#8a3a24', (pi/2, 0, 0), 10, .02); B.box('gun', G(0, 0, -.05), (.035, .05, .14), wd); B.box('gun', G(0, -.2, -.04), (.035, .05, .12), wd)
        for x in (-.08, .06): B.cyl('chest', (x, .22, u-.05), .05, .5, '#4d5038', (.1, 0, 0), 8); B.cyl('chest', (x, .21, u+.27), .06, .2, '#8a3a24', (.1, 0, 0), 8, .015)
    return J, B, 0

def guer(kind):
    """Guerrilla de los túneles: ametrallador, tirador emboscado y artificiero."""
    i = ('mg', 'snip', 'sap').index(kind); J = skeleton(1.0, 1, 1.02); B = Body(J, 41+i); ch, pa, sk, sc = [('#4a4632', '#3a3a30', '#8a5f42', '#6a2a1f'), ('#5b5238', '#4a4430', '#a57a56', '#6a6440'), ('#3a3f46', '#33302b', '#a87c58', '#b0482a')][i]
    torso(B, ch, pa, 1.05); B.limbs(sk, ch, pa, '#241c16', 1.04, .9); head(B, sk, '#241d17', jaw=False, blood=False); h = J['head']; u = J['uaL'].z; r = B.r; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#6d4527'; P = (pi/2, 0, 0)
    B.fingers(sk, 1, .75); mascara(B, sc); panuelo(B, sc); chaleco(B, ('#54503a', '#5f5638', '#2f2c28')[i]); [(B.box('sh'+s, J['sh'+s]+Vector((0, -.072, -.02)), (.12, .045, .15), '#5a4a3a'), bolsillo(B, s, pa)) for s in ('L', 'R')]
    if kind == 'mg':
        B.box('gun', G(0, -.06, 0), (.055, .42, .10), bk); B.box('gun', G(0, .24, -.02), (.045, .22, .11), wd); B.cyl('gun', G(0, -.50, .015), .018, .55, bk, P, 7); B.cyl('gun', G(0, -.80, .015), .03, .08, bk, P, 7); B.box('gun', G(.09, -.10, -.07), (.12, .16, .15), '#4d5038'); [B.rod('gun', G(0, -.66, 0), G(s*.12, -.72, -.21), .010, .008, bk, 5) for s in (-1, 1)]; B.box('gun', G(0, .04, -.09), (.03, .05, .12), wd)
        for q in (0, 1): [B.cyl('chest', (.15-.05*k-(.3-.1*k)*q*0+(-.02*q), -.155, u-.03-.055*k-.02*q), .012, .06, '#c9a24a', seg=5) for k in range(7)]
        casco(B, '#5a5a48', curva((0, .222), (45, .212), (75, .165), (110, .150), (180, .140)), (.112, .130, .134, .126)); B.box('chest', (0, .2, u-.16), (.32, .16, .36), '#5a4630')
    elif kind == 'snip':
        B.box('gun', G(0, -.05, 0), (.04, .5, .07), wd); B.box('gun', G(0, .27, -.02), (.04, .2, .11), wd); B.cyl('gun', G(0, -.57, .014), .014, .66, bk, P, 7); B.box('gun', G(0, -.34, -.004), (.046, .16, .055), wd); [B.box('gun', G(0, y, .055), (.02, .03, .05), bk, bevel=0) for y in (-.14, .04)]; B.cyl('gun', G(0, -.05, .085), .02, .3, bk, P, 8); B.cyl('gun', G(0, -.22, .085), .03, .06, bk, P, 8); B.box('gun', G(0, .06, -.08), (.03, .05, .1), wd)
        for _ in range(60):
            v = r.choice([o for o in B.org if o['bone'] in ('chest', 'head', 'uaL', 'uaR', 'spine', 'faL', 'faR')]); q = r.choice(v.data.vertices).co
            if v['bone'] == 'head' and q.y < h.y-.03: continue
            d = Vector((r.uniform(-.05, .05), r.uniform(-.01, .06), -r.uniform(.09, .22))); w = Vector((r.uniform(-.035, .035), r.uniform(-.02, .02), 0)); B.flap(v['bone'], [q-w, q+w, q+w*.6+d*.7, q+d], r.choice(['#7a6a42', '#6b6a42', '#8a7a52', '#4f4a30']), 0)
        B.cap('head', h+Vector((0, .048, .205)), h+Vector((0, .072, .06)), .122, .096, '#4f4c30', cloth=1); B.cap('chest', h+Vector((0, .05, .0)), h+Vector((0, .035, -.07)), .095, .135, '#4f4c30', .9, cloth=1)
    else:
        B.box('gun', G(0, -.06, 0), (.045, .26, .075), bk); B.box('gun', G(0, .14, -.03), (.03, .16, .05), bk); B.cyl('gun', G(0, -.30, .01), .016, .24, bk, P, 6); B.box('gun', G(0, -.10, -.13), (.03, .06, .2), bk, (.1, 0, 0)); [B.cyl('chest', (-.11+.055*k, -.165, u-.20), .024, .20, '#a5432e' if k % 2 else '#8d7a4a', seg=8) for k in range(5)]; B.box('chest', (0, -.175, u-.16), (.30, .02, .035), '#2a2a26', bevel=0); B.rod('chest', (-.11, -.19, u-.09), (.02, -.205, u-.06), .006, .006, '#d8c23a', 4); B.rod('chest', (.02, -.205, u-.06), (.11, -.19, u-.09), .006, .006, '#c43a2a', 4); B.box('chest', (.05, -.19, u-.30), (.07, .03, .05), '#3b3b32', bevel=0); B.box('chest', (0, .2, u-.16), (.30, .17, .36), '#5a4630'); B.cyl('chest', (0, .21, u+.10), .07, .30, '#7a7668', (0, pi/2, 0), 9); [B.cyl('head', h+Vector((s*.036, -.112, .232)), .027, .03, '#2a2a26', (pi/2-.35, 0, 0), 9) for s in (-1, 1)]; manta(B, suya(B, True), 180, lambda t: (.238-.03*t, .222-.03*t), .004, '#2a2420', filas=2, cols=20, vuelta=True)
    return J, B, 0

def gafas(B, col='#22262a'):
    """Gafas de montura fina apoyadas en la nariz y las orejas."""
    h = B.J['head']; H = h.z/1.53; P = lambda x, y, z: h+Vector((x, y, z))*H
    for s in (-1, 1):
        q = [P(s*(.034+a*.0215), -.106+abs(.034+a*.0215)*.22, .168+b*.014) for a, b in ((-1, .8), (1, .8), (1.05, 0), (.8, -1), (-.8, -1), (-1.05, 0))]; [B.rod('head', q[i], q[(i+1) % 6], .0016*H, .0016*H, col, 4) for i in range(6)]; B.rod('head', q[1], P(s*.092, .0, .172), .0016*H, .0016*H, col, 4)
    B.rod('head', P(-.0125, -.103, .174), P(.0125, -.103, .174), .0016*H, .0016*H, col, 4)
def civil(kind):
    """Gente del refugio: minero con casco y pico, científica con bata y tableta, supervivientes."""
    J = skeleton(.98 if kind != 'sci' else .97, 1, .98); B = Body(J, 31+['miner', 'sci', 'civ', 'civ2'].index(kind)); h = J['head']; u = J['uaL'].z; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#23211e'; wd = '#7d5530'
    sk, sh, pa, bo, hair = {'miner': ('#a87c58', '#d9772a', '#3c4a5a', '#3a2c1e', '#2a2018'), 'sci': ('#c49a74', '#e4e6e2', '#4a5058', '#26282a', '#4a2c1a'), 'civ': ('#8a5f42', '#7a3f3a', '#4d5a6a', '#33261c', '#1d1712'), 'civ2': ('#c79c78', '#4f7a5a', '#6a5a44', '#33261c', '#8a5a2a')}[kind]
    torso(B, sh, pa, 1.0); B.limbs(sk, sh, pa, bo, 1.0, .55 if kind != 'sci' else .95); B.fingers(sk, .95, .7); head(B, sk, None if kind == 'miner' else hair, jaw=False, blood=False); B.cyl('root', (0, 0, J['root'].z+.075), .150, .035, '#2a2018', seg=14)
    if kind == 'miner':
        casco(B, '#f0c030', curva((0, .226), (60, .216), (100, .196), (180, .186)), (.116, .134, .137, .118), .196); rejilla(B, 'head', [[(math.sin(a)*x, y0+.016*math.cos(a)-.004, math.cos(a)*z-.005) for a in [i*2*pi/20 for i in range(20)]] for x, z, y0 in ((.112, .128, .212), (.146, .168, .206), (.146, .168, .200), (.112, .128, .206))], '#f0c030', 0, True); B.box('head', h+Vector((0, -.135, .262)), (.05, .04, .045), '#fff6c8'); B.cap('chest', (0, 0, u-.08), (0, 0, u-.27), .158, .15, '#d9772a', .92)
        for z in (-.1, -.24): B.box('chest', (0, -.135, u+z), (.27, .012, .035), '#e9f0a0', bevel=0); B.box('chest', (0, .135, u+z), (.27, .012, .035), '#e9f0a0', bevel=0)
        B.cyl('gun', G(0, -.1, 0), .018, .95, wd, (pi/2, 0, 0), 6); B.box('gun', G(0, -.55, -.0), (.04, .06, .12), '#6a6d70'); B.cyl('gun', G(0, -.54, -.19), .012, .3, '#8a8d90', (-.18, 0, 0), 6, .032); B.cyl('gun', G(0, -.54, .19), .032, .3, '#8a8d90', (.18, 0, 0), 6, .012)
    elif kind == 'sci':
        B.cap('spine', (0, .0, J['spine'].z+.06), (0, .0, J['th'+'L'].z-.235), .212, .236, '#e4e6e2', .94, cloth=1); gafas(B); B.box('gun', G(0, -.2, .0), (.24, .32, .025), bk); B.box('gun', G(0, -.2, .015), (.2, .27, .01), '#7fe6ee', bevel=0); B.box('chest', (.07, -.14, u-.18), (.06, .012, .08), '#3f8fd0', bevel=0)
    else:
        B.box('chest', (0, .2, u-.15), (.30, .19, .40), '#6a5a3a' if kind == 'civ' else '#7a4a5a'); [B.rod('chest', (s*.100, -.112, u+.035), (s*.120, -.128, u-.24), .016, .013, '#3f3526', 6) for s in (-1, 1)]; B.cyl('chest', (0, .2, u+.1), .075, .36, '#8f8a70', (0, pi/2, 0), 8); panuelo(B, '#b9913c' if kind == 'civ' else '#a03f32')
        B.cyl('gun', G(0, -.12, 0), .02, .8, wd, (pi/2, 0, 0), 6); B.box('gun', G(0, -.5, 0), (.05, .14, .1), '#6a6d70')
    return J, B, 0

# ---------- superviviente del modo Supervivencia: una sola persona, con lo que lleve en la mano ----------
def vivo(body, kind):
    """Ropa de calle gastada, capucha o coleta, mochila con manta; el color de la ropa lo pone el juego para distinguir a cada jugador."""
    w = body == 'w'; J = skeleton(.965 if w else 1.0, 1, .92 if w else 1.0); B = Body(J, 61+w); h = J['head']; u = J['uaL'].z; g = J['gun']; G = lambda x, y, z: g+Vector((x, y, z)); bk = '#262421'; wd = '#8a6238'; me = '#7d8084'; P = (pi/2, 0, 0)
    sk, ch, pa, bo, ha = ('#c0906c', '#b9b4a6', '#47536a', '#3a2c20', '#4b2a18') if w else ('#a87c58', '#b4b0a4', '#4f5058', '#33271d', '#231a14')
    torso(B, ch, pa, .95 if w else 1.02); B.limbs(sk, ch, pa, bo, .94 if w else 1.03, .8); head(B, sk, ha, jaw=False, blood=False); B.fingers(sk, .95, .55)
    if w: manta(B, suya(B, True), 180, lambda t: (.246-.050*t, .216-.060*t), .003, '#8e2f26', filas=3, cols=24, vuelta=True)
    else:
        f = curva((0, .205), (50, .192), (85, .150), (120, .140), (180, .122)); casco(B, '#3d4038', f, (.101, .118, .124, .122), .180, cloth=1); A = [i*2*pi/22 for i in range(22)]; g_ = lambda a, k, d: (math.sin(a)*.101*k, f(a)+d, math.cos(a)*(.118 if math.cos(a) > 0 else .124)*k-.005); rejilla(B, 'head', [[g_(a, k, d) for a in A] for k, d in ((1.0, .040), (1.085, .036), (1.10, .004), (1.0, -.003))], '#33362f', 1, True)   # gorro de punto con vuelta
    B.cap('chest', (0, .035, u+.05), (0, .01, u-.01), .105, .135, '#8b877a', .95, cloth=1); panuelo(B, '#7a6a3c')   # capucha caída y pañuelo
    B.box('chest', (0, .205, u-.17), (.29, .17, .38), '#5c5136', bevel=.04); B.box('chest', (0, .305, u-.22), (.20, .05, .20), '#6d6142', bevel=.02); B.cyl('chest', (0, .21, u+.06), .072, .36, '#7c3f34', (0, pi/2, 0), 10); [B.cyl('chest', (x, .21, u+.06), .076, .02, '#2c2720', (0, pi/2, 0), 10) for x in (-.1, .1)]; B.cyl('chest', (.165, .20, u-.22), .036, .17, '#5f86a0', seg=9); [B.rod('chest', (s*.105, -.118, u+.035), (s*.118, -.142, u-.16), .017, .017, '#4a4230', 6) for s in (-1, 1)]; [B.rod('chest', (s*.118, -.142, u-.16), (s*.135, -.105, u-.33), .017, .013, '#4a4230', 6) for s in (-1, 1)]
    for s in ('L', 'R'): B.box('sh'+s, J['sh'+s]+Vector((0, -.062, -.02)), (.11, .045, .13), '#5a5348', bevel=.02); B.cap('fa'+s, J['fa'+s].lerp(J['ha'+s], .25), J['fa'+s].lerp(J['ha'+s], .75), .052, .046, '#8f8a7c')
    B.box('root', (0, -.005, J['root'].z+.07), (.29, .22, .045), '#2d251c', bevel=.01); B.box('root', (.13, -.06, J['root'].z+.02), (.06, .10, .12), '#54492f', bevel=.015)
    if kind == 'palo': B.cyl('gun', G(0, -.22, 0), .020, .92, wd, P, 8, .034); B.cyl('gun', G(0, .19, 0), .023, .20, '#4b3a2a', P, 8); [B.rod('gun', G(0, -.58+.07*i, 0), G(.075*cos(i*2.1), -.58+.07*i, .075*sin(i*2.1)), .006, .003, '#b8b4aa', 4) for i in range(5)]
    elif kind == 'pist': B.box('gun', G(0, -.10, .012), (.030, .20, .045), '#33343a', bevel=.004); B.box('gun', G(0, -.02, -.045), (.030, .050, .110), bk, (-.18, 0, 0), .004); B.box('gun', G(0, -.075, -.022), (.012, .05, .025), bk, bevel=0); B.cyl('gun', G(0, -.21, .015), .008, .03, bk, P, 6)
    elif kind == 'fusil': B.box('gun', G(0, -.06, .0), (.045, .26, .075), me, bevel=.006); B.box('gun', G(0, .22, -.030), (.040, .30, .095), wd, (.10, 0, 0), .012); B.box('gun', G(0, .04, -.075), (.032, .05, .10), wd, (-.4, 0, 0)); B.cyl('gun', G(0, -.46, .020), .015, .56, bk, P, 8); B.cyl('gun', G(0, -.40, -.018), .013, .40, bk, P, 8); B.box('gun', G(0, -.36, -.018), (.050, .17, .050), wd, bevel=.012); [B.cyl('gun', G(.028, -.12+.035*i, .03), .010, .030, '#a5322a', P, 6) for i in range(4)]
    return J, B, 0

MODELS = {**{f'{b}_{k}': ((lambda b=b, k=k: vivo(b, k)), 2600) for b in ('v', 'w') for k in ('mano', 'palo', 'pist', 'fusil')}, **{'c_'+k: ((lambda k=k: civil(k)), 2400) for k in ('miner', 'sci', 'civ', 'civ2')}, **{'b_'+k: ((lambda k=k: bandit(k)), 2700) for k in ('gun', 'rpg')}, **{'b_'+k: ((lambda k=k: guer(k)), 2700) for k in ('mg', 'snip', 'sap')},
          'z_man': (z_man, 1750), 'z_woman': (z_woman, 1650), 'z_runner': (z_runner, 1650), 'z_bloat': (z_bloat, 1900), 'z_brute': (z_brute, 2300), 'z_scream': (z_scr, 1850), **{'s_'+k: ((lambda k=k: soldier(k)), 3300) for k in ('rifle', 'mg', 'sniper', 'flame', 'medic', 'gren', 'at', 'op', 'sap')}}

def build(name):
    """Malla en reposo con dos huesos por vértice."""
    fn, target = MODELS[name]; Body.tipo = name; J, B, _ = fn(); V, Nn, F, C, W = finish_mesh(B, name, target, .036 if name == 'z_brute' else .021)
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
