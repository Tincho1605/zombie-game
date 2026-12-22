"""Vehículos (con piezas móviles separadas), avión y objetos sueltos."""
from lib import *
from buildings import *

GREEN = lambda: camo('camog', '#8f8763', '#6b6a48', '#a89c78', .9, .45)
def tyre(): return flat('tyre', '#231f1b', .2, 6, .6)
def wheel(b, x, y, r=.55, w=.4):
    b.cyl((x, y, r), r, w, tyre(), (0, math.pi/2, 0), 18); b.cyl((x+(.02 if x > 0 else -.02), y, r), r*.55, w+.04, metal('#6a664f'), (0, math.pi/2, 0), 12); b.cyl((x+(.03 if x > 0 else -.03), y, r), r*.2, w+.1, dark(), (0, math.pi/2, 0), 8)

def cab(b, y, w, l, z0, h, m, flatnose=True):
    """Cabina de camión; morro hacia -Y."""
    gl, dk = glass(), dark()
    b.box((0, y, z0+h*.27), (w, l, h*.55), m, bevel=.08); b.box((0, y+.08, z0+h*.77), (w*.96, l*.86, h*.5), m, bevel=.12, taper=(.9, .86))
    b.box((0, y-l*.43, z0+h*.76), (w*.8, .16, h*.32), gl, (-.16, 0, 0))
    for s in (-1, 1):
        b.box((s*w*.465, y, z0+h*.76), (.06, l*.5, h*.3), gl); b.box((s*(w*.5+.16), y-l*.4, z0+h*.72), (.2, .08, .42), dk)
        b.box((s*w*.36, y-l*.505, z0+h*.24), (.34, .08, .22), flat('lamp', '#e8ddb8', .1)); b.box((s*w*.5, y, z0+h*.3), (.05, .5, .06), dk)
    b.box((0, y-l*.51, z0+h*.3), (w*.45, .06, h*.2), dk); b.box((0, y-l*.54, z0), (w*1.02, .22, .34), dk, bevel=.04)
    b.box((0, y+.1, z0+h+.1), (w*.5, l*.4, .18), m)

def technical():
    b = Build('technical', 2); m = flat('paintw', '#c2b494', .35, 1.5, .5, '#6b4a2c'); dk, gl = dark(), glass()
    b.box((0, 0, .75), (1.8, 4.9, .5), m, bevel=.08); b.box((0, -1.75, 1.08), (1.74, 1.35, .35), m, bevel=.1); b.box((0, -.35, 1.45), (1.66, 1.75, .85), m, bevel=.12, taper=(.86, .72))
    b.box((0, -1.17, 1.5), (1.4, .08, .5), gl, (-.45, 0, 0)); b.box((0, .42, 1.5), (1.35, .06, .42), gl, (.3, 0, 0))
    for s in (-1, 1): b.box((s*.8, -.35, 1.5), (.05, 1.3, .42), gl); b.box((s*.87, 1.5, 1.15), (.08, 1.9, .45), m); b.box((s*.62, -2.44, .95), (.34, .06, .2), flat('lamp', '#e8ddb8', .1))
    b.box((0, 2.42, 1.15), (1.8, .08, .45), m); b.box((0, 1.5, .98), (1.7, 1.9, .06), rust()); b.box((0, -2.5, .62), (1.85, .16, .28), dk); b.box((0, -2.46, .95), (.8, .05, .18), dk)
    for x in (-.8, .8):
        for y in (-1.6, 1.5): wheel(b, x, y, .42, .3)
    b.tube([(-.8, -2.7, .5), (-.8, -2.75, 1.1), (.8, -2.75, 1.1), (.8, -2.7, .5)], .05, rust()); b.box((.4, 2.1, 1.2), (.7, .5, .35), wood()); b.cyl((-.5, .9, 1.25), .18, .5, rust())
    hull = b.join()
    t = Build('technical_turret', 3); t.cyl((0, 0, .25), .06, .6, metal(), seg=8); t.box((0, -.1, .62), (.2, .8, .22), dark(), bevel=.03); t.cyl((0, -1.0, .65), .035, 1.2, metal('#3a3936'), (math.pi/2, 0, 0), 8)
    t.box((0, -.28, .78), (.95, .05, .62), rust(), (.12, 0, 0)); t.box((.2, -.05, .6), (.22, .3, .25), flat('olive', '#5a5a3a', .25, 4, .35))
    # tirador
    sk = flat('skin', '#a57a56', .1); cl = flat('uni', '#6f6845', .3, 5); t.box((0, .52, .35), (.4, .26, .62), cl, bevel=.06); t.sph((0, .5, .82), .14, sk); t.sph((0, .52, .88), .17, cl, (1, 1.1, .8)); [t.tube([(s*.22, .5, .55), (s*.1, .15, .6)], .06, cl) for s in (-1, 1)]; t.box((0, .55, -.1), (.34, .26, .5), flat('pants', '#4e4a35', .3))
    return hull, t.join()

def apc():
    b = Build('apc', 4); m = GREEN(); dk = dark()
    prof = [(-3.6, 1.15), (-3.3, .75), (3.2, .65), (3.5, 1.1), (3.35, 2.15), (-1.6, 2.25), (-3.0, 1.7)]
    vs = [(s*1.0 if z < 1 or z > 2 else s*1.42, y, z) for s in (-1, 1) for y, z in prof]; n = len(prof)
    fs = [tuple(range(n))[::-1], tuple(range(n, 2*n))] + [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    b.poly(vs, fs, m)
    for s in (-1, 1):
        b.box((s*1.3, .1, 1.35), (.3, 6.2, .5), m, bevel=.05)
        for y in (-2.35, -.85, .75, 2.25): wheel(b, s*1.2, y, .58, .42)
        for i in range(4): b.box((s*1.36, 1.0+i*.5, 1.85), (.1, .32, .16), dk)
        b.box((s*1.4, -.4, 1.75), (.18, 1.4, .42), m, bevel=.03); b.box((s*.7, -3.2, 1.5), (.3, .16, .18), flat('lamp', '#e8ddb8', .1)); b.box((s*.5, -2.55, 2.0), (.5, .3, .1), glass(), (.4, 0, 0))
        b.box((s*.62, 2.4, 2.22), (.8, 1.2, .08), m); b.cyl((s*.9, 3.3, 1.6), .13, 1, rust(), seg=8)
    for i in range(5): b.box((-.8+i*.4, 2.9-(i % 2)*.3, 2.38), (.4, .6, .3), b.r.choice([bag(), wood(), flat('olive', '#5a5a3a', .25, 4, .35)]), (0, 0, b.r.uniform(-.2, .2)))
    b.cyl((.8, 1.2, 3.4), .02, 2.4, dk, seg=4); hull = b.join()
    t = Build('apc_turret', 5); t.cyl((0, 0, .1), .95, .2, m, seg=18); t.box((0, .05, .42), (1.5, 1.9, .55), m, bevel=.12, taper=(.72, .7)); t.cyl((0, -1.7, .48), .065, 2.3, metal('#4a483f'), (math.pi/2, 0, 0), 10); t.cyl((0, -2.8, .48), .095, .22, dk, (math.pi/2, 0, 0), 10); t.box((0, -.85, .46), (.4, .5, .36), m, bevel=.05)
    t.box((.95, 0, .55), (.34, 1.3, .34), m, bevel=.03); t.cyl((-.35, .3, .75), .3, .1, m, seg=12); t.box((.35, -.2, .8), (.28, .28, .22), glass())
    return hull, t.join()

def mlrs():
    b = Build('mlrs', 6); m = GREEN(); dk = dark(); cab(b, -3.3, 2.5, 1.9, 1.0, 1.9, m)
    b.box((0, .3, .95), (1.1, 7.6, .3), dk); b.box((0, 1.0, 1.25), (2.4, 5.6, .16), m); 
    for s in (-1, 1):
        for y in (-3.2, .6, 1.95, 3.2): wheel(b, s*1.05, y, .58, .42)
        b.box((s*1.05, -1.2, 1.05), (.5, 1.3, .55), m, bevel=.05); b.box((s*1.0, 3.95, 1.0), (.2, .16, .9), dk)
    b.box((0, -1.7, 1.7), (2.2, .8, .9), m, bevel=.05); b.cyl((0, 1.6, 1.45), .8, .3, dk, seg=18); hull = b.join()
    t = Build('mlrs_turret', 7); t.box((0, .2, .3), (1.5, 1.8, .5), m, bevel=.05)
    for i in range(8):
        for j in range(4): t.cyl((-.98+i*.28, -.4, .95+j*.27), .115, 3.4, m, (math.pi/2, 0, 0), 10); t.cyl((-.98+i*.28, -2.11, .95+j*.27), .09, .03, dk, (math.pi/2, 0, 0), 8)
    for y in (-1.8, -.4, 1.1): t.box((0, y, 1.35), (2.42, .12, 1.25), m)
    return hull, t.join()

def tel():
    """Lanzador pesado de 8x8: chasis, brazo elevador y misil por separado."""
    b = Build('tel', 8); m = camo('camot', '#a89b76', '#837a58', '#bfb390', .7, .5); dk = dark(); cab(b, -5.6, 2.9, 2.1, 1.15, 2.0, m)
    b.box((0, .5, 1.05), (1.3, 11.4, .4), dk); b.box((0, -3.6, 1.95), (2.8, 1.7, 1.5), m, bevel=.08)
    for s in (-1, 1):
        for y in (-5.1, -3.3, 1.7, 3.4, 5.1): wheel(b, s*1.2, y, .66, .5)
        b.box((s*1.25, 1.2, 1.75), (.35, 7.6, .55), m, bevel=.05); b.box((s*1.2, -.7, 1.1), (.55, 2.2, .7), m, bevel=.05)
        for i in range(6): b.box((s*1.44, -1.8+i*1.25, 1.75), (.05, .08, .5), dk)
        b.cyl((s*1.35, 6.0, .75), .14, 1.3, metal(), seg=8); b.cyl((s*1.35, 6.0, .1), .4, .16, dk, seg=12)
    for i in range(4): b.box((-.9+i*.6, -3.6, 2.74), (.4, 1.2, .08), dk)
    b.box((0, 6.0, 1.2), (2.6, .4, .5), m); hull = b.join()
    a = Build('tel_arm', 9)   # origen en la bisagra trasera; tumbado hacia -Y
    for s in (-1, 1): a.box((s*.62, -4.0, .1), (.22, 8.6, .34), m); a.box((s*.75, -.2, .1), (.3, .8, .7), m)
    for y in (-7.6, -5, -2.4): a.box((0, y, .0), (1.5, .3, .25), m); [a.box((s*.72, y, .45), (.12, .24, .9), m) for s in (-1, 1)]
    a.box((0, -.1, -.1), (1.7, .3, 1.2), dk); arm = a.join()
    k = Build('tel_missile', 10); mm = flat('miss', '#8d8a6c', .25, 1.2, .1, '#5a573e')   # vertical: base en z=0
    k.cyl((0, 0, 3.0), .52, 6.0, mm, seg=22); k.cyl((0, 0, 7.1), .52, 2.2, mm, r2=.27, seg=22); k.cyl((0, 0, 8.6), .27, .9, dk, r2=.03, seg=22)
    for z in (.1, 2.4, 5.9): k.cyl((0, 0, z), .54, .12, dk, seg=22)
    k.box((0, .5, 3.4), (.16, .1, 4.4), mm)
    for i in range(4): x = i*math.pi/2; k.box((math.cos(x)*.72, math.sin(x)*.72, .5), (.5, .06, .9), dk, (0, 0, x))
    return hull, arm, k.join()

def plane():
    b = Build('plane', 11); m = flat('grey', '#6e7274', .2, .6, .1); dk = dark()
    b.cyl((0, 0, 0), 1.7, 22, m, (math.pi/2, 0, 0), 18); b.sph((0, -11, 0), 1.7, m, (1, 1.7, 1), 3); b.cyl((0, 14, .4), 1.7, 6, m, (-math.pi/2+.13, 0, 0), 18, .4)
    for s in (-1, 1):
        b.poly([(s*1, -4.5, .6), (s*18, 3.5, 1.4), (s*18, 5.2, 1.4), (s*1, 2.5, .6)], [(0, 1, 2, 3)], m, thick=.35); b.poly([(s*.4, 13, 1), (s*6.5, 16, 1.2), (s*6.5, 17.2, 1.2), (s*.4, 16.4, 1)], [(0, 1, 2, 3)], m, thick=.2)
        for x in (6, 11): b.cyl((s*x, x*.42-3.2, -.2), .75, 3.4, dk, (math.pi/2, 0, 0), 12)
    b.poly([(0, 12, 1.5), (0, 16, 6.5), (0, 17.6, 6.5), (0, 16.6, 1.5)], [(0, 1, 2, 3)], m); o = b.join()
    k = Build('bomb', 12); g = flat('bombm', '#4c5038', .2, 3, .1); k.cyl((0, 0, 0), .32, 1.8, g, (math.pi/2, 0, 0), 14); k.sph((0, -.9, 0), .32, g, (1, 1.8, 1)); k.cyl((0, 1.2, 0), .3, .8, g, (-math.pi/2, 0, 0), 12, .12); k.box((0, 1.5, 0), (.9, .5, .04), dk); k.box((0, 1.5, 0), (.04, .5, .9), dk)
    return o, k.join()

# ---------- objetos ----------
def palm(name, seed, h=8, fallen=False):
    b = Build(name, seed); r = b.r; tr = flat('trunk', '#8a6a45', .45, 3, .15, '#4a3420')
    lf = mat('leaf', lambda n: n.finish(n.mix(n.noise(1.2, 6, .7), '#7f9a34', '#3f5a1c'), ao=1.4, ao_col=(.16, .2, .07), dust=.12, dust_col='#b7a35a'))
    dl = flat('dead', '#a5834a', .4, 3, .1, '#5e4322'); lx, ly = r.uniform(-.9, .9), r.uniform(-.9, .9); P = [(lx*(i/7)**2, ly*(i/7)**2, h*i/7) for i in range(8)]
    for i in range(7): b.tube([P[i], P[i+1]], .26-.014*i, tr, 8, .24-.014*i)
    for i in range(18): t = (i+.5)/18; b.cyl((lx*t*t, ly*t*t, h*t), .30-.1*t, .1, tr, seg=8, r2=.24-.1*t)
    T = Vector(P[-1])
    def frond(a, up, L, m, wd=1.0):
        d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); q = lambda t: T + d*L*t*(1-.16*t) + Vector((0, 0, L*(up*t-(.55+up*.55)*t*t)))
        for i in range(5): b.tube([q(i/5), q((i+1)/5)], .035*(1-i*.15), m, 3)
        N_ = 17
        for i in range(1, N_):
            t = i/N_; p = q(t); l = wd*(.95*math.sin(math.pi*min(1, t*.86+.12))+.08)
            for k in (-1, 1):
                tip = p + s*k*l + d*l*.55 + Vector((0, 0, -.28*l-r.uniform(0, .16))); w = d*.075
                b.poly([p-w, p+w, tip], [(0, 1, 2)], m)
    n = 15
    for i in range(n): frond(i*2.399+r.uniform(-.1, .1), r.uniform(.05, .95), r.uniform(2.7, 3.6), lf)
    for i in range(6): frond(i*1.05+r.uniform(-.2, .2), -.75, r.uniform(1.6, 2.3), dl, .7)
    for i in range(3): a = r.uniform(0, 6); b.sph((T.x+math.cos(a)*.4, T.y+math.sin(a)*.4, T.z-.45), .28, flat('date', '#8a4a1e', .3), (1, 1, 1.4), 1)
    return b.join()

def bush(name, seed):
    b = Build(name, seed); r = b.r; m = flat('dry', '#8f7a45', .4, 3, .1, '#4f4022')
    for i in range(46): a = r.uniform(0, 6.28); l = r.uniform(.4, 1.1); u = r.uniform(.3, 1.2); x, y = math.cos(a), math.sin(a); s = Vector((-y, x, 0))*.035; p = Vector((x*.05, y*.05, 0)); q = Vector((x*l*.5, y*l*.5, u*.65)); b.poly([p-s, p+s, q+s*.7, q-s*.7, Vector((x*l, y*l, u*.75))], [(0, 1, 2, 3), (3, 2, 4)], m)
    return b.join()

def stall(name, col, seed):
    b = Build(name, seed); r = b.r
    def cl(n):
        x = n.sep(n.pos)[0]; k = n.math('GREATER_THAN', n.math('FRACT', n.math('MULTIPLY', x, 1.7)), .5)
        return n.finish(n.mix(n.math('MULTIPLY', n.noise(2, 6), .5), n.mix(k, col, '#e3dac6' if seed % 2 else col), '#6b5138'), ao=.5, dust=.25)
    c = mat('awn' + name, cl); w = wood()
    for x in (-1.5, 1.5):
        for y in (-1, 1): b.cyl((x, y, 1.1+(.12 if y > 0 else 0)), .045, 2.3, w, seg=6)
    b.sheet(lambda u, v: ((u-.5)*3.6, (v-.5)*2.7, 2.2+.25*v-.16*math.sin(math.pi*u)*math.sin(math.pi*v)-(.18*(v < .02))), 10, 7, c, .03)
    b.box((0, -.2, .85), (2.8, 1.2, .08), w); b.box((0, -.2, .45), (2.6, 1, .7), flat('cloth2', '#6b4a35', .3)); 
    for i in range(3):
        fc = r.choice(['#b8432e', '#d58a2e', '#5f8a35', '#a83a4a', '#c9b24a']); b.box((-.9+i*.9, -.25, .95), (.75, .95, .14), wood())
        for k in range(12): b.sph((-.9+i*.9+r.uniform(-.28, .28), -.25+r.uniform(-.38, .38), 1.06), .1, flat('fr'+fc, fc, .2), sub=1)
    return b.join()

def car(name, col, seed, wreck=False):
    b = Build(name, seed); m = char() if wreck else flat('car'+col, col, .3, 1.5, .5, '#5e4a36'); dk, gl = dark(), dark() if wreck else glass(); z = -.14 if wreck else 0
    b.box((0, 0, .62+z), (1.72, 4.3, .5), m, bevel=.12); b.box((0, .15, 1.08+z), (1.5, 2.2, .55), m, bevel=.12, taper=(.84, .72))
    b.box((0, -.86, 1.1+z), (1.22, .08, .42), gl, (-.62, 0, 0)); b.box((0, 1.16, 1.1+z), (1.22, .08, .42), gl, (.62, 0, 0))
    for s in (-1, 1):
        for y in (-.32, .55): b.box((s*.7, y, 1.1+z), (.06, .75, .34), gl, (0, -s*.2, 0))
        for y in (-1.35, 1.35):
            if wreck: b.cyl((s*.76, y, .24), .26, .2, rust(), (0, 1.57, 0), 12)
            else: wheel(b, s*.76, y, .33, .22)
        b.box((s*.6, -2.14, .7+z), (.3, .06, .14), dk if wreck else flat('lamp', '#e8ddb8', .1)); b.box((s*.6, 2.14, .7+z), (.3, .06, .14), rust())
    b.box((0, -2.16, .5+z), (1.6, .1, .16), dk); b.box((0, 2.16, .5+z), (1.6, .1, .16), dk)
    if wreck: b.box((.2, -1.5, .95), (1.4, 1.1, .05), rust(), (.5, .1, .1)); b.sph((0, .2, .7), .7, char(), (1, 1.6, .5), 2, rough=.6, freq=2)
    return b.join()

def misc():
    r = []
    b = Build('barrel', 1); b.cyl((0, 0, .45), .3, .9, flat('redb', '#a33a22', .35, 3, .2), seg=14); [b.cyl((0, 0, z), .32, .05, rust(), seg=14) for z in (.05, .3, .6, .88)]; r.append(b.join())
    b = Build('crate', 2); b.box((0, 0, .45), (1.3, .9, .9), flat('olive', '#5a5a3a', .25, 4, .35), bevel=.03); [b.box((x, 0, .45), (.08, .96, .96), wood()) for x in (-.45, .45)]; b.box((0, 0, .92), (.5, .3, .02), flat('yl', '#d9b23a', .1)); r.append(b.join())
    b = Build('sandbags', 3); bags(b, [(-1.9, .5, 0), (-1.2, -.35, 0), (1.2, -.35, 0), (1.9, .5, 0)], 4); r.append(b.join())
    b = Build('pole', 4); b.cyl((0, 0, 3.6), .1, 7.2, wood(), seg=7); b.box((0, 0, 6.7), (1.9, .1, .12), wood()); [b.cyl((x, 0, 6.85), .05, .2, glass(), seg=6) for x in (-.8, 0, .8)]; r.append(b.join())
    b = Build('lamp', 5); b.cyl((0, 0, 3), .07, 6, metal('#5b5750'), seg=7); b.tube([(0, 0, 6), (.6, 0, 6.3), (1.4, 0, 6.3)], .05, metal('#5b5750')); b.box((1.5, 0, 6.24), (.6, .22, .1), dark()); r.append(b.join())
    b = Build('rocks', 6); [b.sph((b.r.gauss(0, .7), b.r.gauss(0, .7), .1), b.r.uniform(.15, .5), sand(), (1, .8, .6), 1, rough=.6, freq=2, smooth=False) for _ in range(9)]; r.append(b.join())
    b = Build('mortar', 7); b.tube([(0, .3, .1), (0, -.35, 1.25)], .09, metal('#3f4034'), 10); b.cyl((0, .3, .05), .35, .08, metal('#3f4034'), seg=14); [b.tube([(0, -.15, .9), (s*.4, -.7, 0)], .03, dark()) for s in (-1, 1)]; r.append(b.join())
    b = Build('rocket', 8); b.cyl((0, 0, 0), .1, 1.9, metal('#6f6a50'), seg=10); b.cyl((0, 0, 1.15), .1, .45, flat('tip', '#a33a22', .1), r2=.01, seg=10); [b.box((math.cos(i*1.571)*.16, math.sin(i*1.571)*.16, -.8), (.22, .02, .3), dark(), (0, 0, i*1.571)) for i in range(4)]; r.append(b.join())
    b = Build('chunk', 9); b.box((0, 0, 0), (1, .8, .5), concrete(), (.3, .5, .2), jitter=.16); r.append(b.join())
    b = Build('flag', 10); b.cyl((0, 0, 3.5), .06, 7, metal('#8a857a'), seg=7); b.cyl((0, 0, .15), .5, .3, concrete(), seg=12); r.append(b.join())
    return r

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    G = {
      'light': (lambda: [*technical(), *apc()], 1536, 7), 'heavy': (lambda: [*mlrs(), *tel()], 2048, 9), 'air': (plane, 512, 30),
      'flora': (lambda: [palm('palm_1', 1, 8.5), palm('palm_2', 2, 6.8), palm('palm_3', 5, 9.6), bush('bush', 4)], 1024, 9),
      'market': (lambda: [stall('stall_1', '#b03a2e', 1), stall('stall_2', '#5a82b0', 2), stall('stall_3', '#c9a03a', 3)], 1024, 6),
      'cars': (lambda: [car('car_1', '#d6cdb9', 1), car('car_2', '#5f1f22', 2), car('car_3', '#6f8794', 3), car('car_wreck', 'x', 4, True)], 1024, 6),
      'props': (misc, 1024, 6),
    }
    fn, size, sp = G[which]; obs = list(fn())
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*sp*.7, i*sp*.7, 0 if o.name != 'plane' else 6)
        preview(sys.argv[3], (1500, 620), sp*(len(obs)+.6), (sp*.35*(len(obs)-1), sp*.35*(len(obs)-1), 2), 16)
    else: bake(obs, which, size, 6, spread=sp*2, ground=which not in ('air',))
