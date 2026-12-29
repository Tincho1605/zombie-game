"""Versión 4.5: caza, paracaídas, asiento, escotilla, prismáticos y excavadora blindada. Morro hacia -Y; las piezas que giran tienen el origen en su eje.
Uso: python tools/blender/aereo.py [ver prefijo]"""
import sys
from lib import *
from buildings import *
from usarmy import carc, extr, slab, loft, lamp_, lens, antenna, jerry, pack, ocp, ruck, tracks, onface, GRN, P_
H = math.pi/2

def caza():
    """Reactor de una plaza, ala en flecha con extensiones y una sola deriva. Diseño propio."""
    b = Build('caza', 401); m = flat('grisZ', '#7a838a', .14, .6, .05, '#565d62', ao=.8); m2_ = flat('grisZ2', '#5d666d', .14, .6, .05, '#454b50', ao=.8); dk = dark(); gl = glass(); q = flat('quemado', '#4a4038', .3, 3, .1, '#2a221c', ao=.5)
    b.cyl((0, -5.6, .05), .52, 3.4, m, (H, 0, 0), 20, .06); b.cyl((0, -8.0, .03), .035, 1.5, dk, P_, 6); b.cyl((0, -2.3, .05), .56, 3.4, m, P_, 20); b.cyl((0, 2.4, .05), .80, 6.2, m, P_, 22); b.cyl((0, 6.0, .05), .80, 1.3, m, (-H, 0, 0), 22, .60); b.cyl((0, 7.0, .05), .58, .9, q, (-H, 0, 0), 22, .48); b.cyl((0, 7.42, .05), .44, .06, dk, P_, 20)
    b.sph((0, -3.5, .56), .44, gl, (1, 2.6, 1.02), 3); b.box((0, -1.2, .62), (.62, 3.0, .50), m, bevel=.18); b.box((0, 1.9, .66), (.42, 4.0, .42), m, bevel=.15)
    b.box((0, -1.5, -.62), (1.10, 2.6, .62), m, bevel=.16); b.box((0, -2.82, -.62), (.90, .05, .44), dk); b.box((0, 1.2, -.66), (.96, 3.4, .5), m, bevel=.2)
    for s in (-1, 1):
        slab(b, [(s*.5, -3.6, .08), (s*1.15, -1.2, .06), (s*.6, .5, .05)], [(0, 1, 2)], m, thick=.10)
        slab(b, [(s*.6, -1.4, .04), (s*4.7, 1.75, .02), (s*4.7, 2.75, .02), (s*.6, 3.5, .04)], [(0, 1, 2, 3)], m, thick=.15); b.cyl((s*4.75, 1.9, .02), .085, 2.9, dk, P_, 8); [slab(b, [(s*4.75, y, .02), (s*5.05, y+.3, .02), (s*4.75, y+.35, .02)], [(0, 1, 2)], dk, thick=.03) for y in (.75, 2.9)]
        slab(b, [(s*.7, 4.9, -.04), (s*2.7, 6.5, -.10), (s*2.7, 7.3, -.10), (s*.7, 7.0, -.04)], [(0, 1, 2, 3)], m, thick=.12); slab(b, [(s*.35, 4.6, -.7), (s*.62, 5.3, -1.35), (s*.62, 6.1, -1.35), (s*.35, 6.2, -.7)], [(0, 1, 2, 3)], m2_, thick=.06)
        b.cyl((s*2.4, 1.3, -.42), .20, 2.9, m2_, P_, 12); b.sph((s*2.4, -.2, -.42), .20, m2_, (1, 2.2, 1), 2); b.box((s*2.4, 1.4, -.16), (.09, 1.5, .36), m2_); b.cyl((s*3.5, 1.9, -.28), .085, 2.6, flat('blancoZ', '#c9cbc4', .1), P_, 8); b.box((s*3.5, 1.9, -.12), (.06, 1.0, .2), m2_)
    slab(b, [(0, 3.2, .7), (0, 5.9, 3.25), (0, 6.8, 3.25), (0, 6.4, .7)], [(0, 1, 2, 3)], m, thick=.14); b.box((0, 6.45, 3.0), (.17, .75, .22), m2_); b.box((0, 6.55, .85), (.24, 1.1, .28), dk, bevel=.04)
    return b.join()

def silla():
    """Asiento eyectable, colgando bajo el paracaídas pequeño."""
    b = Build('silla', 402); dk = dark(); r = flat('cojin', '#4f5236', .3, 5, .15, ao=.6); b.box((0, .18, .62), (.46, .14, 1.15), dk, bevel=.03); b.box((0, -.10, .16), (.46, .52, .16), r, bevel=.04); b.box((0, .06, 1.08), (.34, .12, .28), r, bevel=.04); [b.cyl((s*.19, .27, .6), .05, 1.2, flat('acero', '#2b2a28', .2, 8, .12, ao=.4), seg=8) for s in (-1, 1)]; b.tube([(-.1, -.34, .2), (0, -.38, .32), (.1, -.34, .2)], .022, flat('amarC', '#d8b23a', .1, 4, 0), 5); return b.join()

def paracaidas():
    """Campana de gajos naranjas, blancos y verdes con sus cordones. Origen donde cuelga la persona."""
    b = Build('paracaidas', 403); C = [flat('gajo%d' % i, c, .12, 3, .05, ao=.5) for i, c in enumerate(('#c8622c', '#d9d3c0', '#5e6a44', '#c9a566'))]; n, k, R, h = 24, 6, 3.35, 5.1
    def p(i, j):
        t = j/k*1.42; a = i*math.tau/n; sc = 1 if i % 2 else .93; rr = R*math.sin(t)*(1-(1-sc)*(j/k)); return (math.cos(a)*rr, math.sin(a)*rr, h+R*.72*math.cos(t))
    for i in range(n):
        for j in range(k):
            P = [p(i, j), p(i+1, j), p(i+1, j+1), p(i, j+1)] if j else [p(i, 0), p(i+1, 1), p(i, 1)]; g = C[(i//2) % 4]; F = tuple(range(len(P))); b.poly(P, [F], g, smooth=True)
    c = flat('cordon', '#cfc8b2', .1, 4, 0, ao=.1)
    for i in range(0, n, 2): b.tube([p(i, k), (math.cos(i*math.tau/n)*.16, math.sin(i*math.tau/n)*.06, 1.75)], .012, c, 3)
    return b.join()

def lona():
    """El paracaídas ya en el suelo, arrugado."""
    b = Build('lona', 404); C = [flat('gajo%d' % i, c, .12, 3, .05, ao=.5) for i, c in enumerate(('#c8622c', '#d9d3c0', '#5e6a44', '#c9a566'))]; r = b.r; n, k = 24, 5; Z = [[r.uniform(.05, .42)*(1-abs(j/k-.45)) for j in range(k+1)] for i in range(n)]; W = [r.uniform(.8, 1.15) for i in range(n)]
    def p(i, j): i %= n; a = i*math.tau/n; d = 2.7*j/k*W[i]; return (math.cos(a)*d*1.25, math.sin(a)*d*.85, Z[i][j] if j < k else .02)
    for i in range(n):
        for j in range(k): P = [p(i, j), p(i+1, j), p(i+1, j+1), p(i, j+1)] if j else [(0, 0, .3), p(i, 1), p(i+1, 1)]; F = tuple(range(len(P))); b.poly(P, [F], C[(i//2) % 4], smooth=True)
    [b.tube([p(i, k), (3.0+r.uniform(0, .8), r.uniform(-.5, .5), .02), (4.4, 0, .03)], .012, flat('cordon', '#cfc8b2', .1, 4, 0, ao=.1), 3) for i in range(0, 8)]; return b.join()

def escotilla():
    """Tapa redonda abierta, con la bisagra en el origen y levantada hacia atrás."""
    b = Build('escotilla', 405); m = carc('carc_tan', '#b59d74', chip='#e0d2b0'); b.cyl((0, .10, .36), .35, .07, m, (H-.18, 0, 0), 20); b.cyl((0, .055, .36), .29, .05, flat('acolch', '#2c2a26', .2, 6, .1), (H-.18, 0, 0), 18); b.box((0, .06, .04), (.26, .12, .10), dark(), bevel=.02); b.tube([(-.1, -.0, .5), (0, -.05, .56), (.1, -.0, .5)], .018, dark(), 5); b.cyl((0, -.36, .015), .31, .03, flat('hoyoE', '#0e0d0b', .1, 3, 0, ao=0), seg=20); return b.join()

def prisma():
    b = Build('prismaticos', 406); d = flat('gomaP', '#22231f', .2, 7, .1, ao=.5); [(b.cyl((s*.037, -.05, 0), .034, .10, d, P_, 10), b.cyl((s*.032, .03, .006), .022, .08, d, P_, 9), b.cyl((s*.037, -.102, 0), .028, .006, glass(), P_, 10)) for s in (-1, 1)]; b.box((0, 0, .005), (.05, .07, .03), d, bevel=.008); return b.join()

# ---------- excavadora blindada ----------
def excava():
    m = GRN(); dk, gl = dark(), glass(); bk = flat('acero', '#2b2a28', .2, 8, .12, ao=.4); hz = flat('avisoZ', '#c99a2e', .25, 4, .3, '#5b4218'); hoja = flat('hojaD', '#6d675c', .35, 3, .5, '#3a2f22', ao=.8); out = []
    b = Build('excava', 411); tracks(b, 1.36, -3.35, 3.35, .94, .60, 7, .32, m)
    extr(b, [(-3.0, .50), (-3.45, .95), (-2.4, 1.42), (3.20, 1.46), (3.40, .62), (3.0, .45)], -1.05, 1.05, m, .04); extr(b, [(-3.25, 1.0), (-2.4, 1.44), (3.25, 1.48), (3.30, 1.0)], -1.68, 1.68, m, .035)
    for s in (-1, 1):
        for i in range(6): b.box((s*1.70, -2.4+i*1.0, .92), (.06, .95, .5), m, bevel=.02)
        b.cyl((s*1.34, -3.2, 1.22), .08, .08, lamp_(), P_, 10); b.box((s*1.34, -3.14, 1.22), (.26, .1, .22), dk, bevel=.02); b.box((s*1.4, 3.34, 1.2), (.22, .05, .12), lens()); b.tube([(s*1.0, -2.9, .62), (s*1.0, -4.1, .52)], .13, m, 8); b.cyl((s*.62, -3.65, .95), .07, 1.1, metal(), (H-.32, 0, 0), 8)
    # hoja empujadora con dientes y galones de aviso
    for z0, z1, y0, y1 in ((.10, .42, -4.28, -4.40), (.42, .85, -4.40, -4.36), (.85, 1.18, -4.36, -4.16)): b.poly([(-1.95, y0, z0), (1.95, y0, z0), (1.95, y1, z1), (-1.95, y1, z1)], [(0, 1, 2, 3)], hoja, thick=.09)
    [b.box((-1.75+i*.5, -4.34, .10), (.20, .30, .09), bk, (-.35, 0, 0), .015) for i in range(8)]; [b.box((s*1.9, -4.30, .64), (.10, .32, 1.06), hoja, bevel=.02) for s in (-1, 1)]; [b.box((-1.5+i*.6, -4.20, 1.16), (.3, .05, .12), hz if i % 2 else dk) for i in range(6)]
    b.box((.0, 2.55, 1.60), (2.2, 1.3, .28), dk, bevel=.04); [b.box((-.9+i*.2, 2.55, 1.76), (.06, 1.1, .05), m) for i in range(10)]; [pack(b, s*1.35, 1.4+i*.45, 1.50, .85) for s in (-1, 1) for i in range(2)]; jerry(b, 1.45, .6, 1.5); jerry(b, 1.45, .35, 1.5); b.tube([(-1.5, -1.4, 1.55), (-1.5, .9, 1.55)], .05, metal(), 6); b.box((-1.5, -.2, 1.55), (.2, .5, .1), wood()); out.append(b.join())
    # superestructura: cabina a la izquierda y pie de la pluma a la derecha
    t = Build('excava_torre', 412); t.cyl((0, 0, .06), 1.12, .16, dk, seg=26); extr(t, [(-1.05, .12), (-1.35, .55), (-.85, 1.42), (1.15, 1.42), (1.30, .12)], -1.22, .10, m, .05); t.box((.68, .62, .52), (1.10, 1.35, .84), m, bevel=.06); [t.box((.68, 1.31, .34+i*.13), (.85, .03, .05), dk) for i in range(5)]
    onface(t, (-1.35, .55), (-.85, 1.42), .52, -.56, 1.02, .62, dk, .012); onface(t, (-1.35, .55), (-.85, 1.42), .52, -.56, .90, .50, gl, .03); t.box((-1.23, -.10, 1.0), (.05, .9, .5), dk, bevel=.02); t.box((-1.255, -.10, 1.0), (.03, .78, .38), gl); t.cyl((-.56, .30, 1.45), .33, .08, m, seg=18)
    [t.box((x, -.72, .52), (.12, .75, .98), m, bevel=.03) for x in (.34, .92)]; t.cyl((.63, -.78, .72), .12, .8, bk, (0, H, 0), 12); [t.cyl((x, -1.02, 1.52), .07, .07, lamp_(), P_, 10) for x in (-1.0, -.12)]; antenna(t, -1.0, 1.0, 1.42, 2.2); antenna(t, 1.05, 1.1, .94, 1.6); [t.cyl((s*.12+.95, .1, 1.02), .045, .22, dk, (.8, 0, s*.4), 7) for s in (-1, 0, 1)]; out.append(t.join())
    # pluma: del eje sube y se dobla; mide 3,6 m en línea recta
    p = Build('excava_pluma', 413); extr(p, [(.18, -.16), (.05, .20), (-1.70, .95), (-3.62, .16), (-3.62, -.16), (-1.75, .42)], -.17, .17, m, .03); p.cyl((0, 0, 0), .15, .46, bk, (0, H, 0), 12); p.cyl((0, -3.6, 0), .12, .48, bk, (0, H, 0), 12); p.cyl((0, -.95, .88), .085, 1.7, dk, (H+.38, 0, 0), 10); p.cyl((0, -2.05, 1.10), .05, 1.2, metal(), (H-.32, 0, 0), 8); p.tube([(.19, -.2, .2), (.2, -1.7, .85), (.19, -3.4, .15)], .025, dk, 5); out.append(p.join())
    v = Build('excava_brazo', 414); extr(v, [(.62, .30), (.50, .05), (.0, -.14), (-2.32, -.08), (-2.32, .10), (.0, .22)], -.14, .14, m, .025); v.cyl((0, 0, 0), .13, .44, bk, (0, H, 0), 12); v.cyl((0, -2.3, 0), .09, .5, bk, (0, H, 0), 10); v.cyl((0, -.7, .30), .07, 1.1, dk, (H+.04, 0, 0), 10); v.cyl((0, -1.55, .30), .04, .8, metal(), (H-.05, 0, 0), 8); out.append(v.join())
    c = Build('excava_cubo', 415); prof = [(-.10, .05), (.10, -.10), (.12, -.55), (-.20, -.88), (-.62, -.92)]; w = .52
    for a, d in zip(prof, prof[1:]): c.poly([(-w, a[0], a[1]), (w, a[0], a[1]), (w, d[0], d[1]), (-w, d[0], d[1])], [(0, 1, 2, 3)], hoja, thick=.05)
    for s in (-1, 1): c.poly([(s*w, y, z) for y, z in prof]+[(s*w, -.40, -.35)], [(0, 1, 2, 3, 4, 5)], hoja, thick=.03)
    [c.box((-.42+i*.21, -.70, -.95), (.09, .26, .07), bk, (.12, 0, 0), .012) for i in range(5)]; c.cyl((0, 0, 0), .10, .44, bk, (0, H, 0), 10); out.append(c.join()); return out

if __name__ == '__main__':
    ver = 'ver' in sys.argv; reset(); obs = [caza(), silla(), paracaidas(), lona(), escotilla(), prisma()]+excava(); [print(o.name, tris(o)) for o in obs]
    if ver:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand()); X = {'caza': (0, 0, 3), 'silla': (7, 0, 0), 'paracaidas': (12, 0, 0), 'lona': (19, 0, 0), 'escotilla': (7, 4, 0), 'prismaticos': (8, 4, .3), 'excava': (6, 14, 0), 'excava_torre': (6, 14, 1.5), 'excava_pluma': (6.63, 13.22, 2.22), 'excava_brazo': (6.63, 9.6, 2.22), 'excava_cubo': (6.63, 7.3, 2.22)}
        for o in obs: o.location = X[o.name.split('.')[0]]
        preview(sys.argv[-1]+'aereo.png', (1700, 1100), 30, (9, 5, 2), 8)
    else: bake(obs, 'aereo', 2048, 6, spread=40)
