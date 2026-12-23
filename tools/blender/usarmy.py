"""Material del ejército de EE. UU.: Humvee M1151, Stryker Dragoon, HIMARS, HEMTT con misil, M1083 y B-52. Morro hacia -Y."""
from lib import *
from buildings import *

# ---------- materiales ----------
def carc(name, base, second=None, third=None, scale=.55, dust=.35, chip='#8f8a7c', grime='#2a2118'):
    """Pintura militar mate: camuflaje opcional, churretes, polvo en lo alto y cantos gastados."""
    def f(n):
        c = n.mix(n.math('MULTIPLY', n.noise(1.4, 6, .7), .35), base, tuple(x*.62 for x in rgba(base)[:3]))
        for i, k in enumerate([q for q in (second, third) if q]):
            c = n.mix(n.ramp(n.noise(scale*(1+.35*i), 2.5, .45, n.scale(n.pos, 1, (3+9*i, 7*i, 2))), [(.52+.04*i, (0, 0, 0)), (.535+.04*i, (1, 1, 1))]), c, k)
        st = n.ramp(n.noise(7, 4, .6, n.scale(n.pos, (1, 1, .12))), [(.52, (0, 0, 0)), (.78, (1, 1, 1))]); c = n.mix(n.math('MULTIPLY', n.sep(st)[0], .42), c, grime)
        low = n.math('SUBTRACT', 1.0, n.math('MULTIPLY', n.sep(n.pos)[2], .75), True); c = n.mix(n.math('MULTIPLY', low, n.math('MULTIPLY', n.noise(3, 6, .7), .9), True), c, '#a98a5e')
        bv = n.n('ShaderNodeBevel', {'Radius': .035}, samples=6).outputs[0]; dt = n.n('ShaderNodeVectorMath', {0: bv, 1: n.geo.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']
        e = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, dt), n.math('MULTIPLY', n.noise(11, 6, .75), 4.2), True); c = n.mix(n.math('MULTIPLY', e, .85), c, chip)
        return n.finish(c, dust=dust, ao=.9, ao2=.16, ao_col=(.24, .19, .15))
    return mat(name, f)
TAN = lambda: carc('carc_tan', '#b59d74', chip='#e0d2b0')
GRN = lambda: carc('carc_383', '#5d6344', chip='#9a9a78')
NATO = lambda: carc('carc_nato', '#5f6a45', '#6b4f34', '#23221c', .5, .3, '#a5a07e')
def tyre(): return flat('tyre2', '#26221d', .25, 9, .75, '#4a3d2c', ao=.5)
def ocp(): return camo('ocp', '#8d8160', '#6c6a4a', '#a39873', 5.5, .1)
def lamp_(): return flat('lampU', '#f1e6c0', .06, 4, 0, ao=.2)
def lens(): return flat('lensU', '#a8321e', .1, 4, 0, ao=.2)
def ruck(): return flat('ruck', '#7a6e4c', .35, 6, .25, '#3c3422')

# ---------- piezas ----------
def extr(b, prof, x0, x1, m, bevel=.03, tx=1.0):
    """Prisma: perfil (y, z) extruido de x0 a x1; tx estrecha la parte alta."""
    bm = bmesh.new(); zs = [p[1] for p in prof]; lo, hi = min(zs), max(zs); mid = (x0+x1)/2; k = lambda x, z: mid+(x-mid)*(1+(tx-1)*(z-lo)/(hi-lo))
    A = [bm.verts.new((k(x0, z), y, z)) for y, z in prof]; B_ = [bm.verts.new((k(x1, z), y, z)) for y, z in prof]; n = len(prof)
    bm.faces.new(A[::-1]); bm.faces.new(B_); [bm.faces.new((A[i], A[(i+1) % n], B_[(i+1) % n], B_[i])) for i in range(n)]
    if bevel: bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
    return b._new(bm, m)
def loft(b, secs, m, bevel=.03):
    """Casco facetado: secciones (y, z bajo, z medio, z alto, semianchos bajo, medio, alto)."""
    bm = bmesh.new(); R = []
    for y, zb, zm, zt, wb, wm, wt in secs: R.append([bm.verts.new((x, y, z)) for x, z in ((-wb, zb), (wb, zb), (wm, zm), (wt, zt), (-wt, zt), (-wm, zm))])
    bm.faces.new(R[0]); bm.faces.new(R[-1][::-1])
    for p, q in zip(R, R[1:]): [bm.faces.new((p[i], p[(i+1) % 6], q[(i+1) % 6], q[i])) for i in range(6)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
    return b._new(bm, m)
def slab(b, verts, faces, m, thick=.1):
    """Plancha con grosor repartido a los dos lados de su plano (alas, derivas, cristales)."""
    for f in faces:
        P = [Vector(verts[i]) for i in f]; n = sum(((P[i]-P[0]).cross(P[(i+1) % len(P)]-P[0]) for i in range(1, len(P)-1)), Vector()).normalized()*thick/2; bm = bmesh.new(); A = [bm.verts.new(p+n) for p in P]; B = [bm.verts.new(p-n) for p in P]; k = len(P)
        bm.faces.new(A); bm.faces.new(B[::-1]); [bm.faces.new((A[(i+1) % k], A[i], B[i], B[(i+1) % k])) for i in range(k)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b._new(bm, m)
def onface(b, p0, p1, t, x, w, h, m, out=.02, d=.05):
    """Panel pegado a una cara inclinada del perfil, entre p0 (abajo) y p1 (arriba)."""
    dy, dz = p1[0]-p0[0], p1[1]-p0[1]; L = math.hypot(dy, dz); a = math.atan2(-dy, dz); ny, nz = -dz/L, dy/L
    return b.box((x, p0[0]+dy*t+ny*out, p0[1]+dz*t+nz*out), (w, d, h), m, (a, 0, 0), .012)
def wheel(b, x, y, r=.55, w=.4, m=None):
    s = 1 if x > 0 else -1; R = (0, math.pi/2, 0); m = m or TAN()
    b.cyl((x, y, r), r, w*.72, tyre(), R, 22); b.cyl((x, y, r), r*.93, w, tyre(), R, 22)
    for i in range(18): a = i*math.tau/18; b.box((x+(.12 if i % 2 else -.12)*w, y+math.cos(a)*r*.985, r+math.sin(a)*r*.985), (w*.5, r*.16, r*.09), tyre(), (a-math.pi/2, 0, 0))
    b.cyl((x+s*w*.44, y, r), r*.60, w*.16, m, R, 16); b.cyl((x+s*w*.50, y, r), r*.44, w*.1, dark(), R, 14); b.cyl((x+s*w*.55, y, r), r*.24, w*.2, m, R, 10)
    for i in range(6): a = i*math.tau/6; b.cyl((x+s*w*.55, y+math.cos(a)*r*.36, r+math.sin(a)*r*.36), r*.045, w*.08, m, R, 5)
def antenna(b, x, y, z, h=2.6, lean=.18): b.cyl((x, y, z+.08), .05, .16, dark(), seg=8); b.tube([(x, y, z+.1), (x, y+lean*.4, z+h*.55), (x, y+lean, z+h)], .016, dark(), 4)
def jerry(b, x, y, z, m=None): b.box((x, y, z+.23), (.17, .34, .46), m or GRN(), (0, 0, 0), .03); b.box((x, y-.06, z+.49), (.04, .16, .05), dark())
def pack(b, x, y, z, k=1.0): r = b.r; b.box((x, y, z+.2*k), (.46*k, .34*k, .42*k), ruck(), (r.uniform(-.1, .1), 0, r.uniform(-.2, .2)), .07*k); b.cyl((x, y, z+.45*k), .09*k, .44*k, ocp(), (0, math.pi/2, r.uniform(-.2, .2)), 8)
def ammo(b, x, y, z, rot=0): b.box((x, y, z+.12), (.18, .36, .24), GRN(), (0, 0, rot), .015); b.box((x, y, z+.25), (.19, .37, .03), dark(), (0, 0, rot))
def chevron(b, x, y, z, s, side):
    """Marca de reconocimiento de la coalición en el costado."""
    for k in (-1, 1): b.box((x, y+k*s*.24, z), (.014, s*.16, s*.74), flat('negroM', '#15140f', .1, 3, .05), (k*.62, 0, 0))
def gunner(b, y=.42, z=0):
    """Tirador con casco, gafas y chaleco, asomado a la torreta."""
    u, sk, gl, bk = ocp(), flat('skinU', '#a97f5c', .12, 6, 0, ao=.3), flat('guante', '#5d4f36', .2, 6, 0), dark()
    b.box((0, y, z+.02), (.36, .26, .5), u, bevel=.08); b.box((0, y, z+.40), (.40, .24, .46), u, bevel=.09); b.box((0, y-.01, z+.40), (.36, .33, .40), ruck(), bevel=.05); [b.box((x, y-.19, z+.30), (.09, .07, .15), ruck(), bevel=.015) for x in (-.11, 0, .11)]
    b.cyl((0, y-.01, z+.66), .06, .1, sk, seg=8); b.sph((0, y-.02, z+.78), .115, sk, (.86, 1, 1.1)); b.sph((0, y, z+.83), .15, u, (.95, 1.1, .85)); b.box((0, y-.145, z+.82), (.2, .06, .075), bk, bevel=.02); b.box((0, y-.16, z+.93), (.07, .06, .06), bk)
    for s in (-1, 1): b.sph((s*.125, y, z+.77), .05, bk, (.6, 1, 1.1)); b.tube([(s*.23, y, z+.56), (s*.29, y-.12, z+.34), (s*.09, y-.42, z+.42)], .058, u, 7); b.sph((s*.08, y-.44, z+.42), .055, gl)
def m2(b, y, z, m=None):
    """Ametralladora M2 de calibre .50."""
    bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); P = (math.pi/2, 0, 0)
    b.box((0, y, z), (.13, .62, .17), bk, bevel=.015); b.cyl((0, y-.62, z+.01), .055, .66, bk, P, 10); [b.cyl((0, y-.42-i*.1, z+.01), .064, .03, dark(), P, 10) for i in range(6)]; b.cyl((0, y-1.22, z+.01), .028, .72, bk, P, 8); b.cyl((0, y-1.6, z+.01), .042, .12, bk, P, 8)
    b.box((0, y+.36, z), (.18, .05, .1), bk); [b.cyl((s*.07, y+.42, z), .018, .14, dark(), P, 6) for s in (-1, 1)]; b.box((.2, y-.05, z-.03), (.24, .32, .24), GRN(), bevel=.015); [b.cyl((.12, y-.13+i*.035, z+.08), .012, .11, flat('laton', '#c9a24a', .1, 6, 0), (0, math.pi/2, 0), 5) for i in range(5)]
    b.box((-.05, y+.05, z+.15), (.07, .2, .1), dark(), bevel=.01)

# ---------- vehículos ----------
def technical():
    """Humvee blindado M1151 con protección de torreta."""
    b = Build('technical', 2); m = TAN(); dk, gl = dark(), glass(); W = 1.06
    b.box((0, .05, .66), (1.5, 4.5, .3), dk); extr(b, [(-2.32, .62), (-2.36, 1.02), (-1.0, 1.30), (-1.0, .62)], -W, W, m, .05, .96)                       # morro
    extr(b, [(-1.0, .55), (-1.02, 1.28), (-.72, 1.90), (.98, 1.90), (1.12, 1.35), (1.12, .55)], -W, W, m, .05, .90)                                      # cabina
    extr(b, [(1.1, .70), (1.1, 1.50), (2.38, 1.22), (2.42, .70)], -W, W, m, .05, .96)                                                                     # maletero
    for s in (-1, 1):
        onface(b, (-1.02, 1.28), (-.72, 1.90), .47, s*.47, .80, .44, dk, .012); onface(b, (-1.02, 1.28), (-.72, 1.90), .47, s*.47, .70, .34, gl, .03); wheel(b, s*.98, -1.62, .47, .34, m); wheel(b, s*.98, 1.58, .47, .34, m)
        for y in (-.48, .48): b.box((s*1.075, y, .98), (.07, .88, .74), m, (0, 0, 0), .025); b.box((s*1.045, y+.02, 1.55), (.07, .66, .42), m, (0, -s*.14, 0), .02); b.box((s*1.075, y+.02, 1.55), (.05, .42, .24), gl, (0, -s*.14, 0)); b.box((s*1.12, y+.28, 1.12), (.03, .16, .04), dk); [b.cyl((s*1.115, y-.41, z), .025, .1, dk, seg=6) for z in (.78, 1.2)]
        b.cyl((s*.66, -2.37, .92), .13, .08, dk, (math.pi/2, 0, 0), 14); b.cyl((s*.66, -2.4, .92), .10, .06, lamp_(), (math.pi/2, 0, 0), 14); b.box((s*.92, -2.33, .98), (.12, .06, .1), lens()); b.box((s*.88, 2.43, 1.0), (.14, .05, .1), lens())
        b.box((s*1.20, -.86, 1.42), (.05, .06, .3), dk); b.box((s*1.26, -.9, 1.5), (.2, .05, .28), dk, bevel=.015); b.box((s*.55, -2.62, .56), (.1, .16, .16), dk)
        b.sheet(lambda u, v, s=s: (s*(W+.0+.14*v), -1.62+math.cos(math.pi*u)*.58, .52+math.sin(math.pi*u)*.56), 8, 1, m, .03); b.sheet(lambda u, v, s=s: (s*(W+.14*v), 1.58+math.cos(math.pi*u)*.58, .52+math.sin(math.pi*u)*.56), 8, 1, m, .03)
        chevron(b, s*1.12, .48, .92, .36, s)
    for i in range(7): b.box((-.36+i*.12, -2.37, .92), (.05, .05, .3), dk)
    b.box((0, -2.52, .60), (2.0, .16, .24), m, bevel=.03); b.cyl((0, -2.62, .62), .08, .5, dk, (0, math.pi/2, 0), 10); [b.box((x, -1.7, 1.20), (.5, .5, .03), dk, (.2, 0, 0)) for x in (-.4, .4)]
    b.cyl((0, .1, 1.92), .62, .07, dk, seg=22); b.cyl((0, .1, 1.94), .54, .06, m, seg=22); b.box((.72, .75, 1.98), (.32, .3, .2), dk, bevel=.02); antenna(b, -.88, 1.3, 1.45); antenna(b, .88, 1.3, 1.45, 2.2)
    jerry(b, -.7, 2.52, .72); jerry(b, -.48, 2.52, .72); b.cyl((.45, 2.62, .95), .40, .26, tyre(), (math.pi/2, 0, 0), 18); b.cyl((.45, 2.70, .95), .2, .14, m, (math.pi/2, 0, 0), 12); pack(b, -.5, 1.55, 1.38); pack(b, .1, 1.7, 1.35, .95); b.cyl((.45, 1.5, 1.52), .13, .9, ocp(), (0, math.pi/2, .1), 9)
    b.tube([(.98, -.95, .95), (1.02, -1.1, 1.3), (.98, -1.02, 2.15)], .06, dk, 7); hull = b.join()
    t = Build('technical_turret', 3); g = TAN(); t.cyl((0, 0, .03), .60, .08, dk, seg=20)
    for a, w, h in ((-.62, .5, .62), (.62, .5, .62)): t.box((math.sin(a)*.62, -math.cos(a)*.62, .36), (w, .06, h), g, (0, 0, a), .015); t.box((math.sin(a)*.65, -math.cos(a)*.65, .5), (w*.55, .05, .2), gl, (0, 0, a))
    for s in (-1, 1): t.box((s*.68, .12, .30), (.06, .8, .5), g, (0, 0, s*.06), .015); t.box((s*.71, .0, .42), (.05, .32, .18), gl); t.box((s*.18, -.72, .22), (.12, .06, .36), g)
    t.box((0, .72, .22), (.8, .06, .36), g, bevel=.015); t.cyl((0, -.4, .22), .05, .4, dk, seg=8); m2(t, -.42, .5); gunner(t, .28, -.02); ammo(t, .45, .35, .06)
    k = Build('m2_nest', 13); [k.tube([(0, 0, .62), (x, y, .02)], .035, dk, 6) for x, y in ((-.5, .55), (.5, .55), (0, -.7))]; k.cyl((0, 0, .68), .06, .16, dk, seg=8); m2(k, 0, .82); gunner(k, .72, .30); [k.tube([(s*.1, .74, .12), (s*.16, .5, .08), (s*.16, .86, .04)], .08, ocp(), 7) for s in (-1, 1)]; ammo(k, .55, .2, 0, .3); ammo(k, .78, .3, 0, -.2); ammo(k, .62, .25, .26, .1)
    return hull, t.join(), k.join()

def apc():
    """Stryker Dragoon: 8x8 con cañón automático de 30 mm."""
    b = Build('apc', 4); m = GRN(); dk = dark(); gl = glass()
    loft(b, [(-3.55, .95, 1.18, 1.32, .75, 1.12, .92), (-2.75, .62, 1.22, 1.68, .85, 1.34, 1.05), (-1.75, .60, 1.26, 2.08, .85, 1.36, 1.02), (2.95, .60, 1.26, 2.10, .85, 1.36, 1.05), (3.42, .75, 1.26, 2.02, .85, 1.32, 1.02)], m, .04)
    for s in (-1, 1):
        for y in (-2.45, -1.15, .75, 2.05): b.box((s*1.02, y, .78), (.5, 1.08, .75), dk); wheel(b, s*1.14, y, .55, .40, m)
        b.box((s*1.30, -.15, 1.30), (.12, 6.0, .10), m, bevel=.02)
        for i in range(8):  # placas añadidas sobre el costado inclinado
            y = -1.95+i*.68; b.box((s*1.235, y, 1.66), (.09, .62, .62), m, (0, -s*.375, 0), .022); [b.cyl((s*(1.235+.05-.09*k), y+q*.24, 1.66+k*.22), .022, .03, dk, (0, math.pi/2-s*.375, 0), 5) for q in (-1, 1) for k in (-1, 1)]
        b.box((s*1.24, 2.45, 1.98), (.34, 1.3, .06), dk); [pack(b, s*1.30, 1.95+i*.42, 1.98, .85) for i in range(3)]; b.box((s*1.46, 2.42, 2.12), (.03, 1.4, .05), dk); [b.box((s*1.46, 1.75+i*.45, 2.0), (.03, .03, .28), dk) for i in range(4)]
        jerry(b, s*1.42, 1.35, 1.36); b.box((s*1.36, -2.72, 1.36), (.1, .3, .2), dk); b.box((s*.88, -3.36, 1.38), (.28, .12, .2), dk, bevel=.02); b.cyl((s*.88, -3.44, 1.38), .075, .06, lamp_(), (math.pi/2, 0, 0), 10); [b.box((s*.88+q*.12, -3.5, 1.4), (.015, .02, .26), dk) for q in (-1, 0, 1)]
        b.box((s*1.0, 3.45, 1.0), (.16, .06, .12), lens()); b.box((s*.62, -3.62, .98), (.12, .2, .18), dk); chevron(b, s*1.355, -.9, 1.62, .42, s); antenna(b, s*.92, 3.05, 2.08, 2.6)
    b.box((0, 3.44, 1.36), (1.55, .10, 1.24), m, bevel=.03); b.box((0, 3.50, 1.5), (.62, .05, .8), m, bevel=.02); b.box((.22, 3.54, 1.5), (.05, .04, .2), dk); b.tube([(-.95, 3.5, 1.7), (-.95, 3.55, .8), (.95, 3.55, .8)], .03, dk, 5)
    onface(b, (-2.75, 1.68), (-1.75, 2.08), .5, .45, .75, .7, dk, .02); [onface(b, (-2.75, 1.68), (-1.75, 2.08), .15+i*.14, .45, .7, .05, m, .05) for i in range(6)]
    b.cyl((-.5, -1.75, 2.10), .34, .10, m, seg=16); [b.box((-.5+math.sin(a)*.36, -1.75-math.cos(a)*.36, 2.14), (.17, .09, .12), gl, (0, 0, a)) for a in (-.7, 0, .7)]
    [b.box((s*.46, 2.3, 2.13), (.78, 1.0, .07), m, bevel=.02) for s in (-1, 1)]; [b.box((s*.2, 2.3, 2.19), (.05, .22, .04), dk) for s in (-1, 1)]; b.box((0, -3.42, 1.16), (.5, .2, .2), dk); b.tube([(-1.0, -2.2, 1.98), (-1.05, -1, 2.12), (-.96, .4, 2.14), (-1.02, 1.4, 2.14)], .028, dk, 5); b.cyl((.98, -1.3, 2.18), .10, .9, dk, (math.pi/2, 0, 0), 8); hull = b.join()
    t = Build('apc_turret', 5); t.cyl((0, 0, .06), .92, .14, dk, seg=24)
    loft(t, [(-1.0, .14, .30, .52, .42, .58, .40), (-.55, .12, .34, .74, .74, .86, .56), (.75, .12, .36, .80, .78, .88, .62), (1.12, .16, .36, .66, .66, .76, .56)], m, .03)
    P = (math.pi/2, 0, 0); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); t.box((0, -1.08, .42), (.36, .34, .34), m, bevel=.04); t.cyl((0, -1.5, .42), .085, .6, bk, P, 12); t.cyl((0, -2.45, .42), .052, 1.7, bk, P, 10); t.cyl((0, -3.32, .42), .085, .26, bk, P, 10); [t.cyl((0, -3.24-.07*i, .42), .092, .02, dk, P, 10) for i in range(3)]; t.cyl((.28, -1.25, .40), .03, .5, bk, P, 6)
    t.box((-.42, -.35, .90), (.32, .36, .30), m, bevel=.04); t.box((-.42, -.54, .92), (.22, .04, .18), gl); t.cyl((.42, .35, .92), .15, .28, m, seg=12); t.box((.42, .20, .96), (.18, .06, .14), gl)
    for s in (-1, 1):
        for i in range(4): t.cyl((s*(.80+.03*(i % 2)), -.55+i*.13, .56), .045, .22, bk, (.9, 0, s*.5), 7)
        t.box((s*.87, .45, .40), (.10, .8, .38), m, bevel=.02)
    t.box((0, 1.14, .42), (1.0, .26, .34), ruck(), bevel=.05); antenna(t, -.55, .95, .74, 1.6); return hull, t.join()

def fmtv(b, y, m):
    """Cabina blindada de la familia FMTV, sobre el eje delantero."""
    dk, gl = dark(), glass(); P0, P1 = (y-1.02, 1.55), (y-.62, 2.72); extr(b, [(y-.98, .95), P0, P1, (y+.86, 2.80), (y+.92, .95)], -1.2, 1.2, m, .05, .94)
    for s in (-1, 1):
        onface(b, P0, P1, .60, s*.55, .94, .62, dk, .012); onface(b, P0, P1, .60, s*.55, .82, .50, gl, .035); b.box((s*1.19, y+.12, 1.62), (.06, 1.2, 1.12), m, (0, -s*.03, 0), .03); b.box((s*1.20, y+.10, 2.16), (.06, .72, .46), dk, (0, -s*.05, 0), .02); b.box((s*1.225, y+.10, 2.16), (.04, .58, .34), gl, (0, -s*.05, 0)); b.box((s*1.24, y+.55, 1.6), (.03, .06, .22), dk)
        b.box((s*.92, y-1.02, 1.18), (.38, .10, .28), dk, bevel=.02); b.cyl((s*.86, y-1.08, 1.18), .10, .05, lamp_(), (math.pi/2, 0, 0), 12); b.box((s*1.05, y-1.07, 1.18), (.1, .04, .1), lens()); b.box((s*1.36, y-.78, 2.0), (.18, .06, .52), dk, bevel=.02); b.tube([(s*1.16, y-.75, 2.35), (s*1.36, y-.78, 2.3)], .02, dk, 4); b.box((s*1.1, y+.0, .78), (.3, .7, .1), dk); chevron(b, s*1.235, y+.05, 1.42, .40, s)
    b.box((0, y-1.03, 1.22), (1.2, .07, .36), dk); [b.box((0, y-1.07, 1.08+i*.09), (1.16, .04, .03), m) for i in range(4)]; b.box((0, y-1.14, .82), (2.36, .22, .32), m, bevel=.04); [b.box((s*.6, y-1.28, .8), (.1, .14, .16), dk) for s in (-1, 1)]; [b.box((x, y-.55, 2.80), (.12, .06, .05), flat('ambar', '#e08a2a', .1, 4, 0, ao=.2)) for x in (-.3, 0, .3)]
    b.cyl((0, y+.18, 2.83), .42, .07, dk, seg=18); b.cyl((0, y+.18, 2.86), .34, .06, m, seg=18); antenna(b, -.95, y+.7, 2.8, 2.0)

def chassis(b, y0, y1, m):
    dk = dark(); [b.box((s*.42, (y0+y1)/2, .92), (.16, y1-y0, .26), dk) for s in (-1, 1)]; [b.box((0, y0+.5+i*(y1-y0-1)/5, .92), (.8, .12, .2), dk) for i in range(6)]
def bed(b, y0, y1, m, z=1.18): b.box((0, (y0+y1)/2, z), (2.4, y1-y0, .12), m, bevel=.02); [b.box((s*1.18, (y0+y1)/2, z), (.08, y1-y0, .2), m) for s in (-1, 1)]

def mlrs():
    """HIMARS M142: camión 6x6 con contenedor de seis cohetes."""
    b = Build('mlrs', 6); m = NATO(); dk = dark(); fmtv(b, -3.05, m); chassis(b, -3.9, 3.9, m); bed(b, -1.75, 3.75, m)
    for s in (-1, 1):
        for y in (-3.05, 1.65, 3.0): wheel(b, s*1.02, y, .58, .42, m)
        b.box((s*1.0, 2.32, 1.22), (.44, 2.6, .06), m); b.box((s*1.02, -.55, .86), (.42, 1.3, .52), m, bevel=.04); [b.box((s*1.24, -.95+i*.4, .86), (.02, .04, .42), dk) for i in range(3)]; b.box((s*1.0, 3.8, 1.05), (.24, .06, .14), lens()); b.box((s*.95, 3.86, .7), (.36, .04, .36), dk)
    b.cyl((-1.0, -1.15, .82), .3, .9, dk, (math.pi/2, 0, 0), 12); b.box((0, -1.55, 1.75), (2.2, .62, 1.05), m, bevel=.05); [b.box((-.7+i*.35, -1.22, 1.8), (.22, .04, .7), dk) for i in range(5)]; b.cyl((1.0, -1.5, 2.45), .07, .9, dk, seg=8); b.cyl((0, 1.6, 1.36), .82, .28, dk, seg=22); jerry(b, .75, -1.0, 1.24); pack(b, -.75, -.95, 1.24); hull = b.join()
    t = Build('mlrs_turret', 7); P = (math.pi/2, 0, 0); t.box((0, .1, .20), (1.35, 2.0, .3), m, bevel=.04); pod = flat('pod', '#76795a', .25, 2.5, .3, '#3e3a28')
    for s in (-1, 1): t.box((s*.92, .55, .72), (.16, 2.9, .82), m, bevel=.04); t.box((s*1.01, .2, .72), (.05, 1.9, .4), dk); t.box((s*.92, -1.35, .72), (.12, 1.0, .5), m, bevel=.03)
    for y in (-2.0, -.9, .3, 1.5, 2.1): t.box((0, y, .84), (1.66, .10, 1.06), pod, bevel=.02)
    for i in range(3):
        for j in range(2): x, z = -.50+i*.50, .60+j*.48; t.cyl((x, .05, z), .215, 4.1, pod, P, 14); t.cyl((x, -2.02, z), .19, .04, flat('tapa', '#9d8f63', .2, 5, .1), P, 14); t.cyl((x, 2.12, z), .17, .04, dk, P, 12)
    t.box((0, .55, 1.40), (1.7, 2.9, .06), m, bevel=.02); [t.box((x, .5, 1.44), (.08, 2.6, .05), dk) for x in (-.5, .5)]; return hull, t.join()

def tel():
    """Camión HEMTT 8x8 y remolque con dos contenedores Dark Eagle: chasis, bastidor elevador, tapa, misil, cofia y calzo."""
    b = Build('tel', 8); m = GRN(); dk = dark(); gl = glass(); y = -5.55; P0, P1 = (y-1.02, 1.62), (y-.86, 2.86); extr(b, [(y-.95, 1.0), P0, P1, (y+.72, 2.92), (y+.78, 1.0)], -1.38, 1.38, m, .05, .95)
    for s in (-1, 1):
        onface(b, P0, P1, .56, s*.63, 1.10, .76, dk, .012); onface(b, P0, P1, .56, s*.63, .98, .62, gl, .035); b.box((s*1.36, y+.0, 1.75), (.06, 1.1, 1.2), m, bevel=.03); b.box((s*1.365, y-.05, 2.3), (.06, .74, .54), dk, bevel=.02); b.box((s*1.39, y-.05, 2.3), (.04, .6, .42), gl)
        b.cyl((s*1.05, y-1.0, 1.28), .13, .08, lamp_(), (math.pi/2, 0, 0), 12); b.box((s*1.22, y-1.02, 1.0), (.2, .05, .12), lens()); b.box((s*1.56, y-.72, 2.25), (.2, .06, .55), dk, bevel=.02); chevron(b, s*1.40, y, 1.55, .44, s)
        for q in (-5.35, -3.85, 1.6, 3.05, 4.5): wheel(b, s*1.18, q, .64, .48, m)
        b.box((s*1.22, -1.1, 1.02), (.5, 2.6, .62), m, bevel=.05); [b.box((s*1.48, -2.1+i*.5, 1.02), (.02, .05, .52), dk) for i in range(5)]; b.box((s*1.24, 2.0, 1.72), (.34, 7.4, .5), m, bevel=.05); [b.box((s*1.42, -1.2+i*.82, 1.72), (.03, .06, .44), dk) for i in range(9)]; b.box((s*1.2, 3.05, 1.42), (.6, 4.4, .06), m)
        b.cyl((s*1.35, 5.75, .72), .13, 1.25, metal(), seg=10); b.cyl((s*1.35, 5.75, .08), .42, .14, dk, seg=14); b.cyl((s*1.45, -2.75, .72), .12, 1.2, metal(), seg=10); b.cyl((s*1.45, -2.75, .08), .38, .12, dk, seg=14); b.box((s*1.1, 6.18, 1.35), (.26, .06, .16), lens())
    b.box((0, y-1.02, 1.28), (1.5, .08, .5), dk); [b.box((0, y-1.07, 1.1+i*.1), (1.46, .04, .035), m) for i in range(5)]; b.box((0, y-1.12, .88), (2.7, .26, .34), m, bevel=.04); [b.box((s*.7, y-1.3, .86), (.12, .16, .2), dk) for s in (-1, 1)]
    b.box((0, -3.95, 1.75), (2.5, 1.7, 1.2), m, bevel=.06); [b.box((-.9+i*.36, -3.95, 2.37), (.2, 1.3, .06), dk) for i in range(6)]; b.cyl((1.05, -3.35, 2.65), .10, 1.5, dk, seg=10); b.cyl((-1.0, -3.4, 2.5), .19, .7, m, seg=12); chassis(b, -6.0, 6.1, m); b.box((0, 5.95, 1.35), (2.6, .42, .55), m, bevel=.04); antenna(b, -1.1, y+.6, 2.9, 2.2); pack(b, -.6, -2.7, 1.9); pack(b, .1, -2.72, 1.9); hull = b.join()
    a = Build('tel_arm', 9); st = metal('#a7a69c'); bk = flat('negroM', '#15140f', .1, 3, .05); wh = flat('blancoU', '#d8d4c4', .12, 6, .2); X = (math.pi/2, 0, 0); hz = flat('avisoU', '#c9a227', .15, 5, .15)   # origen en la bisagra trasera; tumbado hacia -Y
    for s in (-1, 1):
        x = s*.71; a.cyl((x, -4.15, .86), .58, 10.3, m, X, 28); [a.cyl((x, 1.0-i*1.28, .86), .625, .13, m, X, 28) for i in range(9)]; a.cyl((x, -9.32, .86), .66, .16, m, X, 28); a.cyl((x, -9.405, .86), .54, .02, bk, X, 28); a.cyl((x, 1.12, .86), .50, .22, dk, X, 22)
        a.box((x+s*.42, -4.2, 1.34), (.12, 8.8, .10), dk, bevel=.02); a.box((x, -6.9, 1.452), (.62, .9, .015), wh); a.box((x, -6.9, 1.462), (.50, .12, .012), bk); a.box((x, -2.7, 1.452), (.12, 2.1, .015), wh); [a.box((x+s*.5, q, 1.10), (.16, .34, .3), m, bevel=.03) for q in (-8.2, -5.6, -3.0, -.4)]; [a.box((x+(i-1.5)*.13, -9.0, 1.44), (.07, .3, .015), hz, (0, 0, .5)) for i in range(4)]
        a.box((s*.62, -4.0, .10), (.2, 9.6, .34), m, bevel=.03); a.box((s*1.36, -.2, .3), (.14, .9, 1.0), m, bevel=.04); a.cyl((s*.30, -2.6, -.14), .11, 3.8, st, X, 10); a.cyl((s*.30, -.9, -.14), .15, 1.2, m, X, 10); a.cyl((s*1.36, 0, .0), .18, .22, st, (0, math.pi/2, 0), 14); [a.box((s*.62, -.9-i*.85, .10), (.23, .05, .28), dk) for i in range(10)]
    for q in (-8.3, -5.7, -3.1, -.5): a.box((0, q, .22), (2.5, .26, .22), m, bevel=.02); a.box((0, q, .86), (.22, .24, 1.2), m, bevel=.02)
    a.box((0, .3, -.05), (2.2, .35, 1.0), dk, bevel=.03); a.box((0, -9.0, 1.0), (.28, .1, .5), lens()); arm = a.join()
    l = Build('tel_lid', 12); lm = flat('tapaT', '#2c2c25', .25, 4, .1, '#4a4636'); l.cyl((0, 0, 0), .60, .16, lm, seg=26); l.cyl((0, 0, .15), .56, .14, lm, r2=.40, seg=26); l.cyl((0, 0, .26), .40, .08, lm, r2=.16, seg=20); [l.box((math.cos(i*1.047)*.5, math.sin(i*1.047)*.5, .1), (.12, .12, .1), st) for i in range(6)]; lid = l.join()
    # misil: propulsor de dos etapas, ojiva planeadora, cofia partida y calzo de expulsión
    k = Build('tel_missile', 10); mm = flat('missU', '#bdbba9', .2, 1.2, .05, '#6d6a52', ao=.4); gr = flat('missG', '#5e6245', .2, 2, .05)
    k.cyl((0, 0, 2.1), .46, 4.0, gr, seg=26); k.cyl((0, 0, 5.1), .46, 2.0, mm, seg=26); k.cyl((0, 0, 6.35), .46, .5, bk, r2=.40, seg=26); k.cyl((0, 0, 7.6), .40, 2.0, mm, r2=.17, seg=26); k.cyl((0, 0, 8.95), .17, .7, bk, r2=.02, seg=20); k.cyl((0, 0, -.05), .33, .34, dk, r2=.42, seg=18)
    for z in (.2, 2.4, 4.08, 6.05): k.cyl((0, 0, z), .475, .09, bk, seg=26)
    k.box((0, .45, 3.3), (.13, .08, 5.2), gr); [k.box((math.cos(i*1.571)*.468, math.sin(i*1.571)*.468, 5.1), (.03, .24, .9), bk, (0, 0, i*1.571)) for i in (0, 2)]
    for i in range(4): x = i*math.pi/2+.785; c, s = math.cos(x), math.sin(x); k.poly([(c*.44, s*.44, .1), (c*.86, s*.86, .02), (c*.86, s*.86, .42), (c*.44, s*.44, .95)], [(0, 1, 2, 3), (3, 2, 1, 0)], bk); k.poly([(c*.30, s*.30, 6.7), (c*.56, s*.56, 6.65), (c*.50, s*.50, 6.95), (c*.27, s*.27, 7.5)], [(0, 1, 2, 3), (3, 2, 1, 0)], mm)
    mis = k.join(); h = Build('tel_shell', 13); R = lambda t: .53*(1-t**2.4)+.05
    for q, o in ((1, 0), (-1, .035)): h.sheet(lambda u, v, o=o: ((R(v)-o)*math.cos(math.pi*u), (R(v)-o)*math.sin(math.pi*u), v*3.0), 14, 9, lm if q > 0 else bk, thick=.02)
    shell = h.join(); g = Build('tel_sabot', 14); g.cyl((0, 0, .2), .52, .4, lm, seg=24); g.cyl((0, 0, .5), .52, .22, bk, r2=.36, seg=24); g.cyl((0, 0, -.06), .40, .14, st, seg=20)
    return hull, arm, lid, mis, shell, g.join()

def truck():
    """M1083 de cinco toneladas con toldo y carga a la vista por detrás."""
    b = Build('truck', 31); m = TAN(); dk = dark(); lona = flat('lonaU', '#6f7050', .3, 1.4, .4, '#3a3826'); fmtv(b, -3.0, m); chassis(b, -3.9, 3.7, m); bed(b, -1.6, 3.65, m, 1.22)
    for s in (-1, 1):
        for y in (-3.0, 1.35, 2.72): wheel(b, s*1.02, y, .58, .42, m)
        b.box((s*1.19, 1.02, 1.55), (.07, 5.2, .56), m, bevel=.015); [b.box((s*1.24, -1.4+i*.98, 1.55), (.06, .08, .58), m) for i in range(6)]; b.box((s*1.0, -.7, .86), (.42, 1.1, .5), m, bevel=.04); b.box((s*1.0, 3.72, 1.0), (.24, .06, .14), lens()); b.box((s*.95, 3.76, .68), (.36, .04, .34), dk)
        [b.tube([(s*1.2, -1.45+i*1.02, 1.8), (s*1.24, -1.45+i*1.02, 1.55)], .02, dk, 4) for i in range(6)]
    sec = lambda u: ((-1.2, 1.8), (-1.21, 2.75), (-.98, 3.02), (0, 3.12), (.98, 3.02), (1.21, 2.75), (1.2, 1.8))[u]
    def f(u, v):
        x = u*6; i = min(5, int(x)); t = x-i; p, q = sec(i), sec(i+1); s = .055*math.sin(math.pi*((v*5) % 1))**2; X, Z = p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t; return (X*(1-s*.8), -1.6+v*5.1, Z-s*(.8 if abs(X) < 1.1 else 0))
    b.sheet(f, 18, 30, lona, .03); b.poly([(p[0]*.985, -1.58, p[1]) for p in map(sec, range(7))], [tuple(range(7))], lona)
    for i in range(3): b.box((-.72+i*.72, 3.05, 1.68), (.64, .85, .78), b.r.choice([wood(), GRN()]), (0, 0, b.r.uniform(-.06, .06)), .03)
    b.box((-.35, 3.0, 2.3), (.9, .7, .42), GRN(), (0, 0, .05), .03); b.box((0, 3.70, 1.5), (2.36, .07, .46), m, bevel=.015); b.box((0, -1.72, 1.7), (1.9, .2, .9), dk); b.cyl((-1.02, -1.75, 2.3), .08, 1.1, dk, seg=8); return b.join()

def plane():
    """Bombardero B-52H y bomba guiada."""
    b = Build('plane', 11); m = flat('gris', '#5c6164', .16, .5, .06, '#3f4345', ao=.8); dk = dark(); P = (math.pi/2, 0, 0)
    b.cyl((0, 0, 0), 1.35, 20, m, P, 16); b.sph((0, -10, -.05), 1.35, m, (1, 2.1, 1), 3); b.cyl((0, 13, .25), 1.35, 6.2, m, (-math.pi/2+.08, 0, 0), 16, .5); b.box((0, 1, -.75), (2.2, 18, 1.2), m, bevel=.2); b.box((0, -11.3, .75), (1.3, .9, .4), glass(), (.35, 0, 0)); b.box((0, -12.4, -.7), (.7, .7, .5), dk, bevel=.15)
    for s in (-1, 1):
        W = [(s*1.1, -5.2, 1.0), (s*19, 6.2, 1.7), (s*19, 7.7, 1.7), (s*1.1, 1.2, 1.0)]; slab(b, W, [(0, 1, 2, 3)], m, thick=.34); slab(b, [(s*.5, 12.6, .7), (s*6.4, 15.8, .9), (s*6.4, 17.0, .9), (s*.5, 15.7, .7)], [(0, 1, 2, 3)], m, thick=.18)
        for x in (6.4, 11.6):
            y = -5.2+(x-1.1)*.637-1.7; b.box((s*x, y+1.5, .55), (.22, 2.6, .9), m); [(b.cyl((s*(x+q), y, -.05), .50, 2.9, m, P, 12), b.cyl((s*(x+q), y-1.47, -.05), .40, .05, dk, P, 12), b.cyl((s*(x+q), y+1.7, -.05), .42, .6, dk, (-math.pi/2, 0, 0), 10, .24)) for q in (-.52, .52)]
        b.cyl((s*15.6, 5.6, 1.0), .34, 3.6, m, P, 10, .2)
    slab(b, [(0, 11.4, 1.2), (0, 15.2, 7.0), (0, 17.0, 7.0), (0, 16.2, .9)], [(0, 1, 2, 3)], m, .22); o = b.join()
    k = Build('bomb', 12); g = flat('bombm', '#585c44', .2, 3, .1); k.cyl((0, 0, 0), .30, 1.7, g, P, 14); k.sph((0, -.85, 0), .30, g, (1, 2.2, 1)); k.cyl((0, -.6, 0), .305, .07, flat('yl', '#d9b23a', .1), P, 14); k.cyl((0, 1.15, 0), .29, .9, g, (-math.pi/2, 0, 0), 12, .16); [k.box((math.cos(i*1.571+.785)*.3, 1.45, math.sin(i*1.571+.785)*.3), (.5, .42, .03), dk, (0, -i*1.571-.785, 0)) for i in range(4)]
    return o, k.join()

# ---------- cadenas ----------
def tracks(b, x, y0, y1, h, w, n, r=.34, m=None):
    """Tren de rodaje: banda con eslabones, ruedas dobles, tensora y rueda motriz."""
    dk = tyre(); m = m or TAN(); st = flat('eslabon', '#3a352e', .3, 8, .5, '#5a4a36'); R = (0, math.pi/2, 0); P = [(y0, h*.62), (y0+.32, h), (y1-.32, h), (y1, h*.62), (y1-.75, .03), (y0+.75, .03)]; L = [math.dist(P[i], P[(i+1) % 6]) for i in range(6)]; T = sum(L)
    def at(d):
        d %= T
        for i in range(6):
            if d <= L[i]: k = d/L[i]; p, q = P[i], P[(i+1) % 6]; return p[0]+(q[0]-p[0])*k, p[1]+(q[1]-p[1])*k, math.atan2(q[1]-p[1], q[0]-p[0])
            d -= L[i]
    for s in (-1, 1):
        N = int(T/.19)
        for i in range(N): y, z, a = at(i*T/N); b.box((s*x, y, z), (w, .165, .07), st, (a, 0, 0)); b.box((s*x, y-math.sin(a)*.05, z+math.cos(a)*.05*(1 if z > h*.5 else -1)*0), (w*.3, .10, .11), dk, (a, 0, 0))
        for i in range(n): y = y0+.80+i*(y1-y0-1.6)/(n-1); b.cyl((s*x, y, r+.05), r, w*.8, dk, R, 18); b.cyl((s*(x+w*.38), y, r+.05), r*.72, w*.12, m, R, 14); b.cyl((s*(x+w*.44), y, r+.05), r*.25, w*.12, dk, R, 8)
        for y in (y0+.36, y1-.36): b.cyl((s*x, y, h*.62), r*.86, w*.8, dk, R, 14); b.cyl((s*(x+w*.4), y, h*.62), r*.55, w*.1, m, R, 10)

def tank():
    """M1A2 Abrams con cañón de 120 mm."""
    b = Build('tank_hull', 51); m = TAN(); dk, gl = dark(), glass(); tracks(b, 1.42, -3.72, 3.75, .98, .62, 7, .33, m)
    extr(b, [(-3.35, .50), (-3.88, .92), (-3.72, 1.16), (-1.75, 1.47), (3.60, 1.47), (3.92, 1.36), (3.86, .60), (3.4, .45)], -1.08, 1.08, m, .04); extr(b, [(-3.72, 1.02), (-3.66, 1.17), (-1.75, 1.50), (3.70, 1.50), (3.80, 1.02)], -1.80, 1.80, m, .035)
    for s in (-1, 1):
        for i in range(7): b.box((s*1.80, -3.12+i*1.03, .90), (.07, .99, .56), m, (0, s*.03, 0), .02); [b.cyl((s*1.845, -3.12+i*1.03+q, 1.08), .03, .03, dk, (0, math.pi/2, 0), 6) for q in (-.36, .36)]
        b.box((s*1.45, -3.73, 1.10), (.34, .14, .16), dk, bevel=.02); b.cyl((s*1.38, -3.82, 1.10), .06, .05, lamp_(), (math.pi/2, 0, 0), 10); b.cyl((s*1.54, -3.82, 1.10), .05, .05, lamp_(), (math.pi/2, 0, 0), 10); b.box((s*.62, -3.84, .88), (.14, .20, .18), dk); b.box((s*1.5, 3.86, 1.22), (.26, .06, .14), lens())
    b.cyl((0, -2.55, 1.40), .36, .08, m, seg=14); [b.box((x, -2.86, 1.37), (.16, .08, .10), gl, (.16, 0, 0)) for x in (-.24, 0, .24)]
    for i in range(9): b.box((0, 2.0+i*.17, 1.53), (2.3, .07, .05), dk)
    b.box((0, 3.90, 1.05), (1.9, .06, .56), dk); [b.box((-.8+i*.2, 3.94, 1.05), (.06, .04, .52), m) for i in range(9)]; b.tube([(-1.3, 3.2, 1.55), (1.3, 3.2, 1.55)], .03, dk, 5); hull = b.join()
    t = Build('tank_turret', 52); P = (math.pi/2, 0, 0); t.cyl((0, 0, .02), 1.12, .12, dk, seg=26)
    loft(t, [(-1.72, .12, .36, .56, .62, .92, .50), (-.80, .06, .38, .76, 1.30, 1.62, 1.05), (.95, .06, .42, .82, 1.38, 1.66, 1.28), (2.55, .16, .44, .78, 1.25, 1.50, 1.22)], m, .035)
    t.box((0, -1.78, .38), (.62, .50, .46), m, bevel=.06); t.cyl((0, -2.25, .38), .155, .55, m, P, 14); t.cyl((0, -3.75, .38), .090, 3.2, m, P, 14); t.cyl((0, -3.55, .38), .130, .85, m, P, 14); t.cyl((0, -5.36, .38), .108, .16, m, P, 14); t.cyl((0, -5.46, .38), .066, .05, dk, P, 12); t.box((0, -5.30, .50), (.06, .10, .08), dk)
    t.cyl((-.62, -.42, .92), .20, .34, m, seg=14); t.box((-.62, -.60, .98), (.18, .08, .14), gl); t.box((.42, -.72, .84), (.40, .50, .24), m, bevel=.03); t.box((.42, -.98, .84), (.26, .04, .14), gl)
    t.cyl((.52, .38, .86), .40, .14, m, seg=16); [t.box((.52+math.sin(a)*.42, .38-math.cos(a)*.42, .92), (.15, .08, .10), gl, (0, 0, a)) for a in [i*.9-1.35 for i in range(4)]]; t.cyl((-.52, .34, .84), .34, .10, m, seg=16)
    for v in ([(-.95, .34), (-.52, -.12), (-.10, .34)],): [t.box(((p[0]+q[0])/2, (p[1]+q[1])/2, 1.10), (.62, .05, .46), m, (0, 0, math.atan2(q[1]-p[1], q[0]-p[0])), .015) for p, q in zip(v, v[1:])]
    m2(t, -.05, 1.26); [t.parts[-i].__setattr__('location', t.parts[-i].location+Vector((.52, .05, 0))) for i in range(1, 19)]; t.cyl((-.52, -.35, 1.10), .022, .75, dk, P, 6)
    for s in (-1, 1):
        for i in range(6): t.cyl((s*(1.52+.05*(i//3)), -.28+(i % 3)*.15, .50+.13*(i//3)), .05, .24, dk, (.85, 0, s*.6), 7)
        t.box((s*1.52, 1.35, .56), (.22, 1.9, .30), m, bevel=.03); antenna(t, s*.95, 2.1, .80, 2.4); chevron(t, s*1.665, 1.3, .50, .44, s)
    t.box((0, 2.86, .42), (2.3, .06, .05), dk); [t.box((-1.1+i*.22, 2.86, .30), (.03, .04, .28), dk) for i in range(11)]; [pack(t, -.95+i*.42, 2.72, .22, .95) for i in range(5)]; t.box((.75, 1.9, .90), (.5, .7, .14), GRN(), bevel=.02); ammo(t, -.75, 1.6, .80); ammo(t, -.52, 1.6, .80); return hull, t.join()

def bradley():
    """M2A3 Bradley: cañón de 25 mm y misiles TOW."""
    b = Build('bradley', 53); m = TAN(); dk, gl = dark(), glass(); tracks(b, 1.28, -3.05, 3.05, .88, .52, 6, .30, m)
    extr(b, [(-2.85, .48), (-3.22, 1.00), (-1.55, 1.64), (3.12, 1.77), (3.18, .55), (2.9, .44)], -1.0, 1.0, m, .04); extr(b, [(-3.05, .95), (-1.55, 1.68), (3.12, 1.80), (3.16, .95)], -1.60, 1.60, m, .04)
    for s in (-1, 1):
        for i in range(6): b.box((s*1.62, -2.25+i*1.0, 1.25), (.12, .95, .60), m, (0, 0, 0), .025); b.box((s*1.62, -2.35+i*1.0, .80), (.05, .95, .34), m, bevel=.01); [b.cyl((s*1.69, -2.25+i*1.0+q, 1.25+k), .025, .03, dk, (0, math.pi/2, 0), 6) for q in (-.36, .36) for k in (-.2, .2)]
        b.cyl((s*1.32, -2.98, 1.20), .08, .08, lamp_(), P_, 10); b.box((s*1.32, -2.94, 1.20), (.26, .1, .22), dk, bevel=.02); b.box((s*1.4, 3.2, 1.3), (.2, .05, .12), lens()); antenna(b, s*1.35, 2.7, 1.80, 2.5); chevron(b, s*1.70, .7, 1.30, .42, s)
    b.box((0, 3.20, 1.20), (2.1, .10, 1.10), m, bevel=.03); b.box((-.4, 3.26, 1.25), (.7, .05, .85), m, bevel=.02); b.cyl((-.62, -1.35, 1.76), .32, .10, m, seg=14); [b.box((-.62+math.sin(a)*.34, -1.35-math.cos(a)*.34, 1.80), (.16, .08, .11), gl, (0, 0, a)) for a in (-.7, 0, .7)]
    [b.box((.55, -2.3+i*.17, 1.50+i*.07), (.95, .06, .06), dk) for i in range(5)]; [pack(b, s*1.35, 1.5+i*.45, 1.80, .85) for s in (-1, 1) for i in range(3)]; b.box((0, 2.2, 1.85), (1.5, 1.0, .07), m, bevel=.02); hull = b.join()
    t = Build('bradley_turret', 54); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); t.cyl((0, 0, .03), .98, .12, dk, seg=24)
    loft(t, [(-1.02, .10, .32, .50, .50, .66, .42), (-.55, .08, .36, .74, .86, .98, .66), (.72, .08, .38, .78, .90, 1.00, .72), (1.10, .14, .38, .64, .72, .84, .62)], m, .03); t.box((0, -1.10, .40), (.40, .34, .30), m, bevel=.04); t.cyl((0, -1.55, .40), .07, .7, bk, P_, 10); t.cyl((0, -2.45, .40), .042, 1.5, bk, P_, 10); t.cyl((0, -3.18, .40), .065, .22, bk, P_, 8); t.cyl((.24, -1.3, .38), .026, .45, bk, P_, 6)
    t.box((1.16, -.02, .66), (.34, 1.55, .56), m, bevel=.04); [t.box((1.16, -.80, .53+i*.26), (.24, .03, .20), dk) for i in range(2)]; t.box((-.45, -.42, .92), (.36, .34, .28), m, bevel=.03); t.box((-.45, -.60, .94), (.24, .04, .16), gl); t.cyl((.38, .38, .84), .32, .10, m, seg=14); t.cyl((-.40, .40, .82), .30, .09, m, seg=14); t.cyl((-.40, -.02, 1.10), .16, .36, m, seg=12); t.box((-.40, -.16, 1.14), (.18, .06, .14), gl)
    for s in (-1, 1): [t.cyl((s*.78, -.66+i*.13, .60), .045, .22, dk, (.9, 0, s*.45), 7) for i in range(4)]
    [pack(t, -.45+i*.45, 1.26, .16, .85) for i in range(3)]; return hull, t.join()
P_ = (math.pi/2, 0, 0)

def paladin():
    """Obús autopropulsado M109A7 de 155 mm."""
    b = Build('paladin', 55); m = NATO(); dk, gl = dark(), glass(); tracks(b, 1.28, -3.15, 3.0, .86, .50, 7, .28, m)
    extr(b, [(-2.95, .46), (-3.30, .92), (-1.60, 1.38), (3.10, 1.42), (3.14, .52), (2.9, .44)], -1.0, 1.0, m, .04); extr(b, [(-3.10, .92), (-1.60, 1.42), (3.10, 1.46), (3.12, .92)], -1.55, 1.55, m, .04)
    for s in (-1, 1): b.box((s*1.56, -.1, 1.10), (.06, 5.6, .34), m, bevel=.015); b.cyl((s*1.25, -3.05, 1.12), .08, .1, lamp_(), P_, 10); b.box((s*1.25, -3.0, 1.12), (.26, .1, .22), dk, bevel=.02); b.box((s*1.35, 3.14, 1.15), (.2, .05, .12), lens()); b.box((s*.8, 3.35, .62), (.5, .5, .3), dk, (.4, 0, 0))
    b.tube([(-.5, -2.7, 1.1), (-.12, -2.95, 2.05)], .045, dk, 6); b.tube([(.5, -2.7, 1.1), (.12, -2.95, 2.05)], .045, dk, 6); b.cyl((0, -2.95, 2.12), .17, .1, dk, P_, 12); b.cyl((-.7, -1.5, 1.46), .3, .1, m, seg=14); [b.box((.55, -2.25+i*.17, 1.27+i*.05), (.9, .06, .06), dk) for i in range(5)]; hull = b.join()
    t = Build('paladin_turret', 56); t.cyl((0, 0, .03), 1.2, .12, dk, seg=26); loft(t, [(-1.45, .10, .60, 1.02, 1.05, 1.28, .85), (-.95, .06, .62, 1.30, 1.38, 1.52, 1.12), (2.05, .06, .66, 1.34, 1.42, 1.54, 1.20), (2.35, .12, .66, 1.24, 1.34, 1.46, 1.14)], m, .04)
    bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); t.box((0, -1.55, .72), (.80, .42, .66), m, bevel=.07); t.cyl((0, -2.05, .72), .22, .8, m, P_, 14); t.cyl((0, -3.9, .72), .125, 3.6, m, P_, 14); t.cyl((0, -3.35, .72), .17, .55, m, P_, 14); t.cyl((0, -5.85, .72), .20, .55, m, P_, 14); [t.box((0, -5.72-i*.2, .72), (.46, .08, .26), dk) for i in range(2)]; t.cyl((0, -6.14, .72), .095, .04, dk, P_, 12)
    t.cyl((.58, .1, 1.40), .36, .14, m, seg=16); m2(t, -.25, 1.72); [t.parts[-i].__setattr__('location', t.parts[-i].location+Vector((.58, .05, 0))) for i in range(1, 19)]; t.cyl((-.58, .3, 1.38), .32, .1, m, seg=14); t.cyl((-.62, -.55, 1.42), .16, .26, m, seg=12); t.box((0, 2.42, .66), (1.1, .08, .85), m, bevel=.03)
    for s in (-1, 1): t.box((s*1.60, .9, .72), (.24, 1.5, .55), m, bevel=.04); [pack(t, s*1.62, .4+i*.45, 1.00, .8) for i in range(3)]; antenna(t, s*.95, 1.8, 1.34, 2.4); chevron(t, s*1.735, .9, .72, .40, s); t.box((s*.95, 2.52, .62), (.5, .3, .7), ruck(), bevel=.05)
    return hull, t.join()

# ---------- aeronaves ----------
def OD(): return carc('helo', '#4a4f3c', chip='#7d8068', dust=.12)
def rotor(name, L, n, c, hub=.32, tip='#c9b23a'):
    b = Build(name, 57); bl = flat('pala', '#26272a', .15, 1.5, .1, ao=.4); b.cyl((0, 0, 0), hub, .22, dark(), seg=14); b.cyl((0, 0, .14), hub*.5, .2, dark(), seg=10)
    for i in range(n): a = i*math.tau/n+.4; ca, sa = math.cos(a), math.sin(a); b.box((ca*(L*.5+.2), sa*(L*.5+.2), .02), (L-.2, c, .05), bl, (.05, .012, a)); b.box((ca*(L-.05), sa*(L-.05), .02), (.24, c*1.01, .055), flat('punta', tip, .1), (.05, .012, a)); b.box((ca*.6, sa*.6, 0), (.8, c*.45, .12), dark(), (0, 0, a))
    return b.join()
def helogear(b, x, y, r, z0): dk = dark(); b.cyl((x, y, r), r, .18, tyre(), (0, math.pi/2, 0), 14); b.cyl((x, y, r), r*.5, .2, OD(), (0, math.pi/2, 0), 10); b.tube([(x*.92, y, r), (x*.55, y+.3, z0)], .06, dk, 7); b.tube([(x*.92, y, r), (x*.62, y-.5, z0-.1)], .04, dk, 6)
def apache():
    """AH-64D Apache Longbow. El rotor principal va aparte, con origen en el buje (0, .1, 3.62)."""
    b = Build('apache', 58); m = OD(); dk, gl = dark(), glass(); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4)
    loft(b, [(-4.75, .92, 1.08, 1.22, .20, .30, .20), (-4.1, .74, 1.10, 1.42, .38, .50, .36), (-3.0, .66, 1.18, 1.62, .46, .58, .44), (-1.7, .64, 1.28, 2.05, .52, .64, .46), (-.6, .64, 1.36, 2.62, .58, .72, .50), (1.1, .70, 1.45, 2.66, .58, .74, .50), (2.3, 1.0, 1.65, 2.35, .42, .52, .34), (5.6, 1.56, 1.86, 2.12, .20, .25, .18), (8.2, 1.86, 2.05, 2.22, .11, .14, .10)], m, .035)
    loft(b, [(-3.92, 1.36, 1.48, 1.56, .34, .37, .28), (-3.2, 1.50, 1.80, 2.08, .42, .44, .28), (-2.35, 1.60, 1.95, 2.18, .44, .46, .30), (-2.2, 1.70, 2.10, 2.50, .44, .47, .30), (-1.2, 1.95, 2.35, 2.74, .46, .48, .32), (-.62, 2.2, 2.45, 2.66, .44, .46, .34)], gl, .015)
    for y, z, zt in ((-3.2, 1.55, 2.12), (-2.28, 1.62, 2.36), (-1.2, 1.95, 2.78)): b.tube([(-.46, y, z), (-.45, y, (z+zt)/2), (-.29, y, zt), (.29, y, zt), (.45, y, (z+zt)/2), (.46, y, z)], .03, m, 5)
    [b.tube([(s*.29, -3.2, 2.10), (s*.30, -2.3, 2.22), (s*.31, -2.2, 2.50), (s*.33, -1.2, 2.77)], .025, m, 5) for s in (-1, 1)]
    b.cyl((0, -4.72, 1.18), .22, .34, dk, seg=14); b.box((.12, -4.92, 1.20), (.14, .06, .16), gl); b.cyl((0, -4.55, 1.52), .13, .24, dk, seg=12)                           # visor
    b.box((0, -2.95, .52), (.26, .46, .26), dk, bevel=.03); b.cyl((0, -3.75, .45), .038, 1.5, bk, P_, 8); b.cyl((0, -4.42, .45), .055, .22, bk, P_, 8); b.box((0, -2.75, .40), (.12, .8, .14), bk)  # cañón M230
    b.box((0, .1, 2.80), (.72, 2.3, .42), m, bevel=.10); b.cyl((0, .1, 3.25), .13, .8, dk, seg=12); b.cyl((0, .1, 3.98), .10, .30, dk, seg=10); b.cyl((0, .1, 4.20), .52, .30, m, seg=22); b.sph((0, .1, 4.34), .50, m, (1, 1, .28))
    for s in (-1, 1):
        b.cyl((s*.86, .45, 2.18), .36, 2.2, m, P_, 14); b.cyl((s*.86, -.70, 2.18), .28, .14, dk, P_, 14); b.box((s*.94, 1.72, 2.26), (.36, .7, .50), dk, (0, 0, s*.18), .05); b.box((s*.62, -1.6, .98), (.24, 3.2, .48), m, bevel=.08)
        slab(b, [(s*.6, -.42, 1.42), (s*2.55, -.18, 1.36), (s*2.55, .62, 1.36), (s*.6, .86, 1.42)], [(0, 1, 2, 3)], m, thick=.14); b.cyl((s*2.62, .2, 1.38), .07, 1.0, dk, P_, 8)
        b.box((s*2.05, .2, 1.18), (.12, .7, .26), m); b.cyl((s*2.05, .15, .92), .23, 1.45, m, P_, 14); [b.cyl((s*2.05+math.cos(a)*.13, -.59, .92+math.sin(a)*.13), .042, .03, dk, P_, 7) for a in [i*1.047 for i in range(6)]]; b.cyl((s*2.05, -.59, .92), .042, .03, dk, P_, 7)
        b.box((s*1.30, .2, 1.18), (.12, .7, .26), m); [b.cyl((s*1.30+q*.13, .05, .92+k*.14), .085, 1.55, bk, P_, 10) for q in (-1, 1) for k in (-1, 1)]; [b.sph((s*1.30+q*.13, -.74, .92+k*.14), .083, flat('buscador', '#8a7a3a', .1), sub=1) for q in (-1, 1) for k in (-1, 1)]
        helogear(b, s*1.02, -2.0, .36, .95); slab(b, [(s*.1, 7.7, 1.95), (s*1.55, 7.95, 1.95), (s*1.55, 8.55, 1.95), (s*.1, 8.6, 1.95)], [(0, 1, 2, 3)], m, thick=.09); chevron(b, s*.60, 3.0, 1.80, .36, s)
    slab(b, [(0, 7.2, 2.1), (0, 8.6, 2.1), (0, 9.0, 3.75), (0, 8.35, 3.75)], [(0, 1, 2, 3)], m, thick=.16); b.cyl((0, 7.7, .22), .22, .14, tyre(), (0, math.pi/2, 0), 12); b.tube([(0, 7.7, .25), (0, 7.4, 1.8)], .05, dk, 6); b.tube([(0, 4.2, 2.1), (0, 4.3, 2.9)], .02, dk, 4); return b.join()

def blackhawk():
    """UH-60 Black Hawk con puertas abiertas y ametralladoras de puerta. Buje en (0, -.4, 3.55)."""
    b = Build('blackhawk', 59); m = OD(); dk, gl = dark(), glass()
    loft(b, [(-5.25, .85, 1.12, 1.36, .34, .52, .30), (-4.45, .60, 1.22, 1.62, .74, .96, .62), (-3.35, .54, 1.32, 2.30, .92, 1.12, .84), (-2.6, .54, 1.34, 2.44, .96, 1.16, .94), (1.7, .54, 1.34, 2.46, .96, 1.16, .94), (3.1, .92, 1.62, 2.42, .70, .86, .66), (5.6, 1.38, 1.80, 2.20, .32, .42, .30), (8.9, 1.80, 2.05, 2.32, .15, .20, .14)], m, .045)
    for s in (-1, 1):
        slab(b, [(s*.05, -4.52, 1.64), (s*.62, -4.44, 1.64), (s*.80, -3.42, 2.24), (s*.05, -3.46, 2.28)], [(0, 1, 2, 3)], gl, thick=.05); slab(b, [(s*.98, -4.25, 1.32), (s*1.13, -3.35, 1.38), (s*.90, -3.30, 2.18), (s*.72, -3.95, 1.80)], [(0, 1, 2, 3)], gl, thick=.05)
        b.box((s*1.06, .15, 1.46), (.24, 2.05, 1.42), dk, bevel=.02); b.box((s*1.17, 1.62, 1.52), (.05, .95, 1.35), m, bevel=.02); [b.box((s*1.20, 1.38+i*.46, 1.82), (.03, .34, .40), gl) for i in range(2)]; b.box((s*1.10, -2.05, 1.70), (.18, .78, .72), dk, bevel=.02)
        b.tube([(s*1.05, -2.05, 1.45), (s*1.35, -2.05, 1.50)], .04, dk, 6); [b.cyl((s*(1.62+.0), -2.05+math.cos(a)*.035, 1.52+math.sin(a)*.035), .013, .85, flat('acero', '#2b2a28', .2, 8, .12, ao=.4), (0, math.pi/2, 0), 5) for a in [i*1.047 for i in range(6)]]; b.cyl((s*1.35, -2.05, 1.52), .07, .3, dk, (0, math.pi/2, 0), 9)
        b.sph((s*.98, -1.95, 1.92), .15, ocp()); b.box((s*.96, -1.92, 1.60), (.30, .32, .40), ocp(), bevel=.07); [(b.sph((s*1.02, -.45+i*.62, 1.86), .15, ocp()), b.box((s*1.0, -.45+i*.62, 1.52), (.30, .34, .44), ruck(), bevel=.07), b.tube([(s*1.0, -.45+i*.62, 1.30), (s*1.30, -.45+i*.62, 1.22), (s*1.32, -.45+i*.62, .82)], .075, ocp(), 7)) for i in range(3)]
        b.cyl((s*.62, .55, 2.86), .34, 2.0, m, P_, 14); b.cyl((s*.62, -.50, 2.86), .27, .14, dk, P_, 12); b.box((s*.72, 1.68, 2.90), (.42, .6, .48), dk, (0, 0, s*.25), .05); helogear(b, s*1.42, -2.75, .34, .75); slab(b, [(s*.1, 8.0, 1.95), (s*2.15, 8.15, 1.95), (s*2.15, 8.85, 1.95), (s*.1, 9.0, 1.95)], [(0, 1, 2, 3)], m, thick=.10); b.box((s*.55, -5.0, .82), (.1, .1, .08), lamp_()); chevron(b, s*.58, 4.4, 1.86, .40, s)
    b.box((0, -.2, 2.78), (.95, 3.1, .60), m, bevel=.14); b.cyl((0, -.4, 3.25), .15, .6, dk, seg=12); slab(b, [(0, 7.4, 2.15), (0, 9.0, 2.15), (0, 9.75, 4.15), (0, 9.0, 4.15)], [(0, 1, 2, 3)], m, thick=.18); b.cyl((0, 7.3, .24), .24, .15, tyre(), (0, math.pi/2, 0), 12); b.tube([(0, 7.3, .3), (0, 7.0, 1.7)], .06, dk, 6); b.cyl((0, -5.3, .92), .10, .1, dk, seg=8); [b.box((x, -5.05, 1.30), (.05, .5, .04), dk, (-.35, 0, 0)) for x in (-.25, .25)]; return b.join()
def helipad():
    b = Build('helipad', 60); c = concrete('padc', '#77746c', '#5a5650'); w = flat('pintura', '#dcd6c4', .3, 4, .25, '#8f8a7a'); y = flat('pinturaA', '#d0a63a', .3, 4, .25, '#7a6428'); b.cyl((0, 0, .03), 9.0, .10, c, seg=40)
    for i in range(48): a = i*math.tau/48; b.box((math.cos(a)*7.7, math.sin(a)*7.7, .085), (.34, .92, .012), y, (0, 0, a))
    [b.box((s*1.5, 0, .085), (.7, 5.0, .012), w) for s in (-1, 1)]; b.box((0, 0, .086), (2.4, .7, .012), w)
    for i in range(8): a = i*math.tau/8+.39; b.cyl((math.cos(a)*8.65, math.sin(a)*8.65, .14), .12, .16, dark(), seg=8); b.sph((math.cos(a)*8.65, math.sin(a)*8.65, .24), .10, flat('verdeL', '#6fe08a', .05, 4, 0, ao=.1), sub=1)
    return b.join()

def jets():
    """A-10, AC-130 y MQ-9."""
    m = flat('grisA', '#7d8487', .16, .5, .06, '#5a5f62', ao=.8); dk = dark(); gl = glass(); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); out = []
    b = Build('a10', 61); b.cyl((0, 0, 0), .78, 8.0, m, P_, 14); b.sph((0, -4.0, 0), .78, m, (1, 2.3, .95), 3); b.cyl((0, 6.0, .1), .78, 4.2, m, (-math.pi/2, 0, 0), 14, .32); b.sph((0, -3.6, .55), .46, gl, (1, 2.1, 1)); b.cyl((-.12, -5.9, -.28), .12, 1.0, bk, P_, 10); [b.cyl((-.12+math.cos(a)*.06, -6.45, -.28+math.sin(a)*.06), .022, .3, bk, P_, 5) for a in [i*.9 for i in range(7)]]
    for s in (-1, 1):
        slab(b, [(s*.6, -1.3, -.35), (s*3.6, -1.2, -.35), (s*8.6, -.75, .12), (s*8.6, .55, .12), (s*3.6, 1.5, -.35), (s*.6, 1.6, -.35)], [(0, 1, 2, 5), (1, 2, 3, 4), (0, 1, 4, 5)][1:], m, thick=.26); b.cyl((s*1.35, 3.6, 1.05), .62, 2.9, m, P_, 16); b.cyl((s*1.35, 2.12, 1.05), .50, .06, dk, P_, 14); b.cyl((s*1.35, 5.12, 1.05), .42, .1, dk, P_, 14); b.box((s*.8, 3.7, .7), (.7, 1.4, .24), m)
        slab(b, [(s*.2, 6.9, .15), (s*2.7, 7.1, .15), (s*2.7, 8.2, .15), (s*.2, 8.3, .15)], [(0, 1, 2, 3)], m, thick=.16); slab(b, [(s*2.7, 6.8, -.4), (s*2.7, 8.4, -.4), (s*2.7, 8.5, 1.5), (s*2.7, 7.5, 1.5)], [(0, 1, 2, 3)], m, thick=.14); b.cyl((s*3.4, .2, -.6), .30, 2.6, m, P_, 12); [b.cyl((s*x, .1, -.68), .13, 2.2, flat('bombm', '#585c44', .2, 3, .1), P_, 10) for x in (2.2, 4.8, 5.8)]
        [b.poly([(s*.62, -4.6+i*.22, -.30), (s*.66, -4.42+i*.22, -.28), (s*.70, -4.52+i*.22, -.12)], [(0, 1, 2), (2, 1, 0)], flat('blancoM', '#e6e2d4', .1)) for i in range(6)]
    out.append(b.join())
    b = Build('ac130', 62); g = flat('gris', '#5c6164', .16, .5, .06, '#3f4345', ao=.8); b.cyl((0, -1, 0), 1.9, 17, g, P_, 20); b.sph((0, -9.5, -.1), 1.88, g, (1, 1.7, .95), 3); b.cyl((0, 10.6, .7), 1.9, 7.6, g, (-math.pi/2+.16, 0, 0), 18, .55); b.box((0, -11.2, .85), (1.9, 1.2, .5), gl, (.4, 0, 0)); b.sph((0, -12.7, -.4), .8, dk, (1, .8, 1)); b.box((0, -.6, 1.75), (3.4, 5.2, .7), g, bevel=.25)
    for s in (-1, 1):
        slab(b, [(0, -2.6, 1.95), (s*19.5, -1.6, 2.3), (s*19.5, .5, 2.3), (0, 1.8, 1.95)], [(0, 1, 2, 3)], g, thick=.38); slab(b, [(0, 11.8, 1.5), (s*7.6, 12.6, 1.6), (s*7.6, 14.4, 1.6), (0, 14.8, 1.5)], [(0, 1, 2, 3)], g, thick=.22); b.box((s*1.95, .4, -1.15), (.9, 6.4, 1.3), g, bevel=.35)
        for x in (5.0, 10.2): b.cyl((s*x, -3.2, 1.65), .62, 4.2, g, P_, 14); b.sph((s*x, -5.4, 1.65), .42, dk, (1, 1.3, 1)); [b.box((s*x+math.sin(a)*1.0, -5.35, 1.65+math.cos(a)*1.0), (.24, .07, 2.0), dk, (0, a, .25)) for a in [i*1.047 for i in range(6)]]
        b.cyl((s*14.5, -.8, 1.8), .42, 4.6, g, P_, 12)
    slab(b, [(0, 10.6, 1.6), (0, 14.9, 1.6), (0, 15.4, 7.2), (0, 13.2, 7.2)], [(0, 1, 2, 3)], g, thick=.28)
    for y, r, L in ((-6.4, .10, 1.2), (4.2, .13, 1.7), (6.6, .20, 2.6)): b.box((1.75, y, -.2), (.5, 1.3, 1.0), dk); b.cyl((2.2+L*.35, y, -.45), r, L, bk, (0, math.pi/2+.35, 0), 10)
    out.append(b.join())
    b = Build('reaper', 63); b.cyl((0, 0, 0), .42, 6.2, m, P_, 14); b.sph((0, -3.2, .12), .52, m, (1, 1.9, 1.05), 3); b.cyl((0, 3.6, 0), .42, 1.4, m, (-math.pi/2, 0, 0), 14, .2); b.sph((0, -3.1, -.48), .24, dk)
    for s in (-1, 1): slab(b, [(s*.3, -.5, .15), (s*9.8, .15, .40), (s*9.8, .55, .40), (s*.3, .75, .15)], [(0, 1, 2, 3)], m, thick=.12); slab(b, [(s*.2, 2.9, .1), (s*2.3, 3.5, 1.35), (s*2.3, 4.1, 1.35), (s*.2, 3.9, .1)], [(0, 1, 2, 3)], m, thick=.08); [b.cyl((s*x, 0, -.18), .085, 1.55, bk, P_, 8) for x in (1.8, 2.1, 2.9, 3.2)]
    b.box((0, 4.35, 0), (.10, .05, 2.5), dk, (0, .6, 0)); b.box((0, 4.35, 0), (.10, .05, 2.5), dk, (0, 2.7, 0)); out.append(b.join()); return out

# ---------- defensas ----------
def cram():
    """C-RAM Centurion: Phalanx de 20 mm sobre remolque. Giro en (0, 0, 1.25)."""
    b = Build('cram', 64); m = TAN(); dk = dark(); b.box((0, .2, .78), (2.3, 4.6, .32), m, bevel=.04); b.box((0, 0, 1.02), (1.6, 1.8, .26), dk, bevel=.03); [wheel(b, s*1.12, y, .42, .32, m) for s in (-1, 1) for y in (.7, 1.7)]
    for s in (-1, 1):
        for y in (-1.9, 2.4): b.box((s*1.5, y, .62), (.9, .16, .14), m); b.cyl((s*1.9, y, .32), .06, .6, metal(), seg=8); b.cyl((s*1.9, y, .05), .26, .08, dk, seg=12)
    b.box((0, 2.35, 1.35), (1.7, .8, .85), GRN(), bevel=.05); b.tube([(0, -2.1, .75), (0, -3.1, .55)], .08, dk, 6); bags(b, [(-2.6, 1.6, 0), (-2.7, -.6, 0), (-1.8, -2.5, 0), (0, -3.3, 0), (1.8, -2.5, 0), (2.7, -.6, 0), (2.6, 1.6, 0)], 3); base = b.join()
    t = Build('cram_turret', 65); w = flat('blancoN', '#cfccc0', .15, 1.2, .2, '#8f8a78'); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); t.cyl((0, 0, .12), .72, .24, w, seg=22); [t.box((s*.62, 0, .82), (.18, .8, 1.25), w, bevel=.05) for s in (-1, 1)]; t.cyl((0, .05, 1.85), .52, 1.15, w, seg=22); t.sph((0, .05, 2.42), .52, w, (1, 1, .85), 3); t.cyl((0, .05, 1.45), .54, .06, dk, seg=22); t.box((0, -.42, 1.35), (.5, .3, .4), dk, bevel=.04)
    t.cyl((0, -.35, .78), .30, .9, bk, P_, 14); [t.cyl((math.cos(a)*.10, -1.35, .78+math.sin(a)*.10), .030, 1.5, bk, P_, 6) for a in [i*1.047 for i in range(6)]]; [t.cyl((0, y, .78), .155, .06, dk, P_, 12) for y in (-1.0, -1.6, -2.08)]; t.cyl((0, .35, .62), .34, .9, bk, (0, math.pi/2, 0), 14); t.tube([(.4, .3, .75), (.55, -.1, 1.0), (.25, -.35, .95)], .07, dk, 7); return base, t.join()
def claymore():
    b = Build('claymore', 66); o = flat('claym', '#5d6440', .2, 3, .15, ao=.5); [b.box((math.sin(a)*.42, -math.cos(a)*.42+.42, .34), (.16, .09, .30), o, (0, 0, a), .015) for a in (-.55, -.28, 0, .28, .55)]; [b.tube([(s*.18, .02, .22), (s*.28, q, 0)], .018, dark(), 4) for s in (-1, 1) for q in (-.12, .16)]; b.box((0, -.05, .53), (.10, .05, .06), dark()); b.tube([(0, 0, .5), (.2, .4, .1), (.1, .9, .02)], .012, dark(), 4); return b.join()
def mound():
    """Tierra levantada por algo que sale de debajo."""
    b = Build('mound', 67); s1 = flat('tierra', '#5b4129', .45, 3, .15, '#2a1c10', ao=.9); s2 = flat('tierra2', '#3d2a1a', .4, 4, .05, ao=.6); r = b.r; b.cyl((0, 0, .02), .55, .05, flat('hoyo', '#120c08', .1, 3, 0, ao=0), seg=14)
    for i in range(26): a = i*math.tau/26+r.uniform(-.1, .1); d = r.uniform(.60, .95); b.sph((math.cos(a)*d, math.sin(a)*d, .06), r.uniform(.14, .30), r.choice([s1, s1, s2]), (1.1, .9, r.uniform(.5, .9)), 1, rough=.5, freq=3, smooth=False)
    for i in range(16): a = r.uniform(0, 6.28); d = r.uniform(1.0, 1.7); b.sph((math.cos(a)*d, math.sin(a)*d, .03), r.uniform(.05, .13), r.choice([s1, s2]), sub=1, rough=.4, freq=4, smooth=False)
    return b.join()
