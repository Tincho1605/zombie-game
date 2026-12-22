"""Industria: laboratorio de armamento, fundición, refugio, taladro, volquete y la torre Aurora."""
from lib import *
from buildings import *
from vehicles import wheel, cab, tyre
from frontier import scrap, canvas

HAZ = lambda: mat('franjas', lambda n: n.finish(n.mix(n.ramp(n.math('FRACT', n.math('MULTIPLY', n.math('ADD', n.sep(n.pos)[0], n.sep(n.pos)[2]), 1.6)), [(.49, (0, 0, 0)), (.51, (1, 1, 1))]), '#d9a520', '#1c1a17'), ao=.6, dust=.2))
CYAN = lambda: flat('neon', '#5fe0e8', .05, 1, 0, ao=.2, ao2=0)
YEL = lambda: flat('amarm', '#d8a02a', .3, 2.4, .25, '#5a3a14')
WHITE = lambda: flat('blancol', '#cdd2d2', .22, 1.4, .25, '#7f8482')

def lab():
    """Laboratorio de armamento: nave blanca, cúpula, bobina y campo de pruebas."""
    b = Build('lab', 101); w = WHITE(); dk = dark(); gl = glass(); cy = CYAN(); g = flat('grisl', '#5a6468', .25, 2, .25)
    b.box((0, 0, .15), (15, 11, .3), concrete()); b.box((-2, .8, 2.0), (9.6, 7.4, 3.6), w, bevel=.18); b.box((-2, .8, 3.95), (9.0, 6.8, .35), g, bevel=.08); b.box((-2, -2.95, 2.4), (7.6, .12, 1.0), gl); b.box((-2, -2.98, 1.6), (9.0, .08, .14), cy); b.box((-2, -3.0, 3.3), (9.0, .08, .14), cy)
    b.box((1.2, -3.0, 1.2), (1.5, .14, 2.1), dk); b.box((1.2, -3.6, 2.5), (2.1, 1.2, .12), g)
    b.cyl((-4.2, 1.2, 4.5), 2.0, 1.0, g, seg=26); b.sph((-4.2, 1.2, 4.9), 1.85, gl, (1, 1, .85), 3); [b.tube([(-4.2+math.cos(a)*1.9, 1.2+math.sin(a)*1.9, 4.9), (-4.2+math.cos(a)*1.3, 1.2+math.sin(a)*1.3, 6.1), (-4.2, 1.2, 6.55)], .05, w, 5) for a in [i*1.047 for i in range(6)]]
    # bobina
    b.cyl((1.2, 1.8, 5.2), .3, 2.6, dk, seg=10); [b.cyl((1.2, 1.8, 4.5+i*.36), .52, .14, flat('cobrem', '#c0713a', .2, 4), seg=16) for i in range(6)]; b.sph((1.2, 1.8, 6.9), .55, w, (1, 1, .6)); 
    # banco de pruebas con un cañón
    b.box((5.4, -1.5, .75), (3.0, 1.5, .9), g, bevel=.08); b.cyl((5.4, -1.9, 1.55), .17, 3.6, dk, (1.571, 0, 0), 10); b.box((5.4, -.8, 1.5), (.6, 1.4, .6), w, bevel=.06); [b.cyl((5.4, -2.0-i*.5, 1.55), .28, .12, cy, (1.571, 0, 0), 14) for i in range(3)]
    [b.cyl((5.0+i*1.1, 3.2, 1.6), .5, 2.8, w, seg=14) for i in range(2)]; [b.cyl((5.0+i*1.1, 3.2, 1.2), .52, .3, cy, seg=14) for i in range(2)]; b.tube([(5.0, 3.2, 3.0), (5.0, 3.2, 3.5), (2.6, 3.2, 3.5)], .1, g, 7); b.box((5.6, 1.2, .9), (1.6, 1.0, 1.4), scrap('#5b5a52'))
    [b.box((x, -4.9, .6), (.9, .6, .7), wood(), (0, 0, x)) for x in (-6, -4.9)]; b.box((-6.8, -3.0, .9), (.1, 4.2, 1.1), HAZ()); b.tube([(3.6, 4.6, .3), (3.6, 4.6, 7.4)], .06, dk, 5); b.box((3.6, 4.9, 6.9), (.05, .9, .5), cy); return b.join()

def smelter():
    """Fundición: horno, chimeneas, tolvas y cinta."""
    b = Build('smelter', 102); br = brick('ladrh', '#8a4f34', '#643824', '#3a261a', 1.4); dk = dark(); m = metal('#5d5f60'); hot = flat('fundido', '#ff8a2a', .25, 3, 0, '#ffd060', ao=.2, ao2=0)
    b.box((0, 0, .15), (13, 10, .3), concrete()); b.box((-2.6, 1.0, 2.2), (5.0, 5.0, 4.2), br, bevel=.06); b.box((-2.6, 1.0, 4.5), (5.4, 5.4, .4), m); b.cyl((-3.8, 2.0, 7.0), .8, 5.4, br, seg=16, r2=.6); b.cyl((-1.4, 2.0, 6.4), .62, 4.2, br, seg=16, r2=.48); [b.cyl((x, 2.0, z), r, .22, m, seg=16) for x, z, r in ((-3.8, 9.6, .72), (-1.4, 8.4, .6))]
    b.box((-2.6, -1.52, 1.5), (2.0, .12, 1.7), dk); b.box((-2.6, -1.6, 1.3), (1.5, .1, 1.1), hot); b.box((-2.6, -2.6, .5), (1.0, 2.0, .3), dk); b.box((-2.6, -2.6, .67), (.6, 2.0, .06), hot)
    b.cyl((2.6, 2.0, 2.6), 1.5, 2.4, m, seg=18); b.cyl((2.6, 2.0, 1.0), .4, 1.0, m, seg=18, r2=1.5); [b.tube([(2.6+x, 2.0+y, 0), (2.6+x, 2.0+y, 2.4)], .1, YEL(), 5) for x in (-1.3, 1.3) for y in (-.9, .9)]
    b.box((3.4, -1.6, 2.0), (6.0, .8, .16), dk, (0, -.38, 0)); [b.box((3.4, -1.6+s*.45, 2.05), (6.0, .08, .3), YEL(), (0, -.38, 0)) for s in (-1, 1)]; [b.tube([(x, -1.6, 0), (x, -1.6, z)], .09, YEL(), 5) for x, z in ((2.0, 1.4), (4.8, 2.4))]
    for i in range(7): b.sph((5.0+b.r.uniform(-.9, .9), 1.6+b.r.uniform(-1.6, 1.6), .5), b.r.uniform(.4, .8), flat('carbonp', '#242326', .3), (1, 1, .8), 1, rough=.5, smooth=False)
    for i in range(3): [b.box((-5.3+j*.0, -3.6+j*.42, .45+i*.24), (1.6, .34, .2), metal('#a7abab')) for j in range(3-i)]
    b.box((0, -4.85, .5), (12, .1, .5), HAZ()); return b.join()

def shelter():
    """Refugio de supervivientes: módulos, toldos, huerto y tendedero."""
    b = Build('shelter', 103); r = b.r; dk = dark(); c1 = flat('modulo1', '#4d7180', .3, 1.6, .3, '#26343a'); c2 = flat('modulo2', '#a86a38', .3, 1.6, .3, '#4a2c16'); w = wood()
    for x, y, z, m, a in ((-3.4, 1.6, 1.4, c1, 0), (3.2, 2.0, 1.4, c2, 0), (-3.2, 1.7, 4.0, c2, .05)): b.box((x, y, z), (5.8, 2.6, 2.5), m, (0, 0, a), .05); b.box((x-1.3, y-1.32, z), (1.0, .08, 1.9), dk, (0, 0, a)); b.box((x+1.1, y-1.32, z+.25), (1.5, .08, .8), glass(), (0, 0, a)); [b.box((x-2.6+i*.65, y+1.31, z), (.1, .06, 2.3), m) for i in range(9)]
    b.sheet(lambda u, v: (-6.0+u*5.6, .2-v*2.9, 2.75-.6*v-.2*math.sin(math.pi*u)), 10, 6, canvas('#b8903f'), .03); b.sheet(lambda u, v: (.4+u*5.6, .6-v*2.8, 2.75-.6*v-.2*math.sin(math.pi*u)), 10, 6, canvas('#6f8a5a'), .03); [b.tube([(x, y, 0), (x, y, 2.2)], .05, w, 5) for x, y in ((-5.9, -2.7), (-.5, -2.7), (.5, -2.2), (5.9, -2.2))]
    b.box((-3.2, -1.4, .45), (1.8, .8, .1), w); [b.box((-3.2, -1.4+s, .25), (1.8, .3, .08), w) for s in (-.75, .75)]
    for i in range(3): b.box((3.0+i*1.2, -4.2, .2), (.9, 2.4, .4), w); [b.sph((3.0+i*1.2+r.uniform(-.2, .2), -5.1+j*.45, .5), .22, flat('verdura', '#5f8a34', .3, 6, 0, '#2f4a1c'), sub=1, rough=.5) for j in range(5)]
    b.tube([(-6.4, -4.4, 0), (-6.4, -4.4, 2.2), (-2.2, -4.6, 2.2), (-2.2, -4.6, 0)], .05, w, 5); [b.poly([(-5.8+i*.9, -4.45, 2.15), (-5.2+i*.9, -4.45, 2.15), (-5.25+i*.9, -4.4, 1.2), (-5.75+i*.9, -4.4, 1.2)], [(0, 1, 2, 3), (3, 2, 1, 0)], flat('ropa%d' % i, ('#c8523a', '#d9d2c0', '#4a6f94', '#c9a24a')[i], .2)) for i in range(4)]
    b.cyl((.0, 3.6, 2.6), 1.3, 2.4, flat('aguat', '#7f8f94', .25, 1.5), seg=18); [b.tube([(x, 3.6+y, 0), (x, 3.6+y, 1.5)], .09, w, 5) for x in (-.9, .9) for y in (-.8, .8)]; b.cyl((-3.4, 1.6, 5.6), .1, 2.2, dk, seg=6); return b.join()

def drill():
    """Torre de perforación; la broca es una pieza aparte que gira."""
    b = Build('drill', 104); y = YEL(); dk = dark(); m = metal()
    b.box((0, 0, .3), (5.6, 5.6, .35), dk); b.box((0, 0, .5), (5.0, 5.0, .12), HAZ()); b.cyl((0, 0, .5), 1.2, .3, dk, seg=20)
    for x in (-1, 1):
        for z in (-1, 1): b.tube([(x*2.1, z*2.1, .4), (x*.75, z*.75, 7.4)], .16, y, 7); b.cyl((x*2.4, z*2.4, .5), .5, .5, m, seg=10)
    for z in (2.2, 4.0, 5.7):
        k = 2.1-1.35*(z-.4)/7
        for p, q in (((-k, -k), (k, -k)), ((k, -k), (k, k)), ((k, k), (-k, k)), ((-k, k), (-k, -k))): b.tube([(*p, z), (*q, z)], .08, y, 5); b.tube([(*p, z), (q[0]*.8, q[1]*.8, z+1.6)], .05, y, 4)
    b.box((0, 0, 7.6), (1.9, 1.9, .5), dk); b.cyl((0, 0, 8.1), .5, .6, m, (0, 1.571, 0), 14); b.box((2.9, 0, 1.3), (1.5, 2.6, 1.7), y, bevel=.1); b.cyl((3.2, .7, 2.5), .16, 1.1, dk, seg=8); b.box((2.9, -1.35, 1.4), (1.1, .1, .9), dk)
    b.box((-3.9, 0, 1.6), (3.6, .8, .14), dk, (0, .42, 0)); [b.box((-3.9, s*.44, 1.66), (3.6, .07, .28), y, (0, .42, 0)) for s in (-1, 1)]; b.tube([(-5.2, 0, 0), (-5.2, 0, 2.2)], .1, y, 5); b.box((-5.9, 0, .6), (1.6, 2.0, 1.1), scrap(), bevel=.03); return b.join()
def drill_head():
    b = Build('drill_head', 105); m = metal('#8d9092'); b.cyl((0, 0, 4), .17, 6.6, m, seg=8)
    for i in range(26): a = i*.62; z = .5+i*.13; b.box((math.cos(a)*.42, math.sin(a)*.42, z), (.62, .3, .07), m, (.25, 0, a))
    b.cyl((0, 0, .3), .5, .7, metal('#4d4f50'), seg=8, r2=.1); b.box((0, 0, 5.2), (1.1, .5, .6), YEL(), bevel=.06); return b.join()

def dumper():
    """Volquete de mineral (el mineral lo pone el juego)."""
    b = Build('dumper', 106); m = YEL(); dk = dark(); cab(b, -2.4, 2.2, 1.6, .95, 1.6, m); b.box((0, -3.45, 1.25), (1.9, .7, .7), m, bevel=.1); b.box((0, -3.85, .8), (2.2, .16, .3), HAZ()); b.box((0, .2, .85), (.95, 6.4, .28), dk)
    for s in (-1, 1): b.box((s*.8, -3.8, 1.35), (.26, .08, .22), flat('lamp', '#e8ddb8', .1)); [wheel(b, s*.98, y, .6, .46) for y in (-3.1, 1.0, 2.3)]
    P = [(-1.25, -1.2, 1.25), (1.25, -1.2, 1.25), (1.25, 3.2, 1.25), (-1.25, 3.2, 1.25), (-1.5, -1.4, 2.35), (1.5, -1.4, 2.35), (1.5, 3.4, 2.15), (-1.5, 3.4, 2.15)]; b.poly(P, [(0, 1, 2, 3), (3, 2, 1, 0), (0, 4, 5, 1), (1, 5, 4, 0), (1, 5, 6, 2), (2, 6, 5, 1), (2, 6, 7, 3), (3, 7, 6, 2), (3, 7, 4, 0), (0, 4, 7, 3)], m)
    for s in (-1, 1): [b.box((s*1.44, -1.0+i*1.05, 1.8), (.1, .12, 1.0), dk, (0, -s*.23, 0)) for i in range(5)]
    b.box((0, -1.7, 2.6), (2.7, .8, .1), m); return b.join()
def load():
    b = Build('oreload', 107); m = flat('cargam', '#8a8a8a', .35, 3, 0, '#4a4a4a'); r = b.r
    for i in range(20): b.sph((r.uniform(-1.0, 1.0), r.uniform(-1.0, 3.0), 2.0+r.uniform(-.1, .35)), r.uniform(.3, .55), m, (1, 1, .8), 1, rough=.5, smooth=False)
    return b.join()

# ---------- Aurora ----------
def pad():
    """Plataforma de lanzamiento con torre de servicio."""
    b = Build('pad', 110); c = concrete('hormp', '#8c8a86', '#55524d'); dk = dark(); y = flat('rojop', '#b5452a', .3, 2, .2, '#4a1a10'); b.cyl((0, 0, .3), 8.5, .6, c, seg=8, smooth=False); b.cyl((0, 0, .75), 3.6, .5, dk, seg=20); b.cyl((0, 0, .62), 8.0, .06, HAZ(), seg=8, smooth=False); b.cyl((0, 0, .66), 7.3, .06, c, seg=8, smooth=False)
    H = 21; X, Y = 4.7, 2.2
    for x in (-.9, .9):
        for z in (-.9, .9): b.tube([(X+x, Y+z, .5), (X+x, Y+z, H)], .13, y, 6)
    for i in range(10): h = .8+i*2.1; k = .9; [b.tube([(X+p[0]*k, Y+p[1]*k, h), (X+q[0]*k, Y+q[1]*k, h)], .07, y, 4) for p, q in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1)))]; [b.tube([(X+p[0]*k, Y+p[1]*k, h), (X+q[0]*k, Y+q[1]*k, h+2.0)], .05, y, 4) for p, q in (((-1, -1), (1, -1)), ((1, 1), (-1, 1)))]
    for h in (6.5, 12.5, 18): b.box((X-1.9, Y-.9, h), (2.6, .7, .25), y, (0, 0, .45)); b.tube([(X-.9, Y, h+.6), (X-2.4, Y-1.2, h-.3)], .06, dk, 5)
    b.cyl((X, Y, H+.8), .07, 1.8, dk, seg=5); b.sph((X, Y, H+1.7), .22, flat('baliza', '#ff4a2a', .05, 1, 0, ao=.1, ao2=0), sub=1)
    for x, z in ((-6, 4.5), (-4.4, 5.9)): b.cyl((x, z, 2.0), 1.0, 3.2, WHITE(), seg=16); b.sph((x, z, 3.6), 1.0, WHITE(), (1, 1, .5))
    b.tube([(-5.2, 5.0, 1.0), (-2.5, 2.4, 1.0)], .16, dk, 6); b.box((-5.6, -4.6, 1.2), (2.6, 1.8, 1.5), WHITE(), (0, 0, .6), .1); b.box((-5.0, -5.4, 1.4), (1.6, .1, .5), CYAN(), (0, 0, .6)); return b.join()
def rocket(i):
    b = Build('aurora_%d' % i, 111+i); w = flat('fuselaje', '#e2e0d8', .12, 1.2, .1, '#8f8c84'); o = flat('banda', '#e0742a', .15, 2, .1); dk = dark(); m = metal('#6a6d70'); cy = CYAN(); R = 1.75
    if i == 1:
        b.cyl((0, 0, 3.6), R, 4.4, w, seg=28); b.cyl((0, 0, 1.5), .75, .9, m, seg=20, r2=.45); [b.cyl((math.cos(a)*1.0, math.sin(a)*1.0, 1.45), .5, .8, m, seg=14, r2=.3) for a in (.785, 2.356, 3.927, 5.498)]; b.cyl((0, 0, 1.95), R*.98, .3, dk, seg=28)
        for k in range(4): a = k*1.571; c, s = math.cos(a), math.sin(a); b.poly([(c*R*.95, s*R*.95, 4.8), (c*(R+1.7), s*(R+1.7), 1.9), (c*(R+1.7), s*(R+1.7), .9), (c*R*.95, s*R*.95, 2.0)], [(0, 1, 2, 3), (3, 2, 1, 0)], o)
        b.cyl((0, 0, 5.5), R+.02, .35, o, seg=28)
    if i == 2: b.cyl((0, 0, 8.4), R, 5.2, w, seg=28); b.cyl((0, 0, 8.6), R+.02, .7, dk, seg=28); b.box((0, -R, 9.8), (1.2, .1, 1.2), o); [b.box((s*R*.72, -R*.72, 8.4), (.12, .12, 5), m, (0, 0, s*.785)) for s in (-1, 1)]
    if i == 3: b.cyl((0, 0, 12.6), R, 3.2, w, seg=28); b.cyl((0, 0, 14.4), R, .6, o, seg=28, r2=1.45); [b.cyl((math.cos(a)*R, math.sin(a)*R, 12.8), .3, .12, cy, (0, 1.571, a), 12) for a in [k*.7854 for k in range(8)]]; b.cyl((0, 0, 11.1), R+.03, .2, m, seg=28)
    if i == 4: b.cyl((0, 0, 15.6), 1.45, 1.9, w, seg=28); b.cyl((0, 0, 15.6), 1.47, .8, cy, seg=28); b.cyl((0, 0, 17.7), 1.45, 2.4, o, seg=28, r2=.35); b.sph((0, 0, 18.9), .36, w); b.cyl((0, 0, 19.7), .05, 1.4, dk, seg=5)
    return b.join()

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    G = {'industry': (lambda: [lab(), smelter(), shelter()], 2048, 19), 'mining': (lambda: [drill(), drill_head(), dumper(), load()], 1024, 11), 'aurora': (lambda: [pad()]+[rocket(i) for i in (1, 2, 3, 4)], 1536, 20)}
    fn, size, sp = G[which]; obs = list(fn())
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): k = 0 if which == 'aurora' else i*sp*.7; o.location = (k, k, 0)
        n = 1 if which == 'aurora' else len(obs); preview(sys.argv[3], (1500, 620), sp*(n+(.6 if n > 1 else 2.2)), (sp*.35*(n-1), sp*.35*(n-1), 2 if n > 1 else 9), 12)
    else: bake(obs, which, size, 6, spread=sp*2)
