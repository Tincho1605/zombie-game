"""Biomas: árboles y relieve de nieve, selva y valle, vetas de mineral y avanzadas de cada región."""
from lib import *
from buildings import *
from vehicles import wheel, tyre
from frontier import scrap, canvas, container

SNOW = '#eef4fb'
def snowy(name, c, k=1.6, var=.3, sc=3): return mat(name, lambda n: n.finish(n.mix(n.math('MULTIPLY', n.noise(sc, 8, .7), var*2), c, tuple(x*.45 for x in rgba(c)[:3])), ao=1.4, ao_col=(.34, .40, .55), dust=k, dust_col=SNOW, ao2=.3))
def leafm(name, a, b, sc=1.4, top=None): return mat(name, lambda n: n.finish(n.mix(n.ramp(n.noise(sc, 6, .7), [(.35, (0, 0, 0)), (.65, (1, 1, 1))]), a, b), ao=1.3, ao_col=(.16, .22, .12), dust=.5 if top else 0, dust_col=top or '#ffffff', ao2=.35))
def bark(c='#5b4632'): return flat('corteza'+c, c, .4, 5, .1, '#2a1e14')

def clump(b, c, r, m, n=120, size=.5, flat_=.75, droop=.3):
    """Copa de hojas: muchas láminas orientadas hacia fuera de una esfera achatada."""
    R = b.r; V, F = [], []
    for _ in range(n):
        z = R.uniform(-.45, 1); a = R.uniform(0, 6.283); q = math.sqrt(max(0, 1-z*z)); d = Vector((math.cos(a)*q, math.sin(a)*q, z)); p = Vector((d.x*r, d.y*r, d.z*r*flat_))*R.uniform(.8, 1.05)+Vector(c)
        t = d.cross(Vector((0, 0, 1))); t = (t if t.length > .05 else Vector((1, 0, 0))).normalized(); t.rotate(Matrix.Rotation(R.uniform(-.8, .8), 3, d)); u = d.cross(t); s = size*R.uniform(.7, 1.3); o = d*(-droop*s)
        i = len(V); V += [p-t*s*.55+o, p-u*s, p+t*s*.55+o, p+u*s+o*1.4]; F += [(i, i+1, i+2, i+3)]
    b.poly([v[:] for v in V], F, m)

# ---------- nieve ----------
def pine(name, seed, H=8.5, R=2.3, dead=False):
    b = Build(name, seed); r = b.r; m = snowy('pino', '#2f4a35', .72, .35, 4); bk = snowy('troncon', '#4b3a2c', .7)
    b.cyl((0, 0, H*.45), .2, H*.9, bk, seg=7, r2=.04)
    if dead:
        for i in range(16): a = i*2.4; z = 1.5+i*.36; L = (1-z/H)*1.9+.2; b.tube([(0, 0, z), (math.cos(a)*L, math.sin(a)*L, z+.45*L-.2)], .05, bk, 4, .015)
        return b.join()
    lv = 7
    for i in range(lv):
        t = i/(lv-1); z = 1.0+t*(H-2.0); rad = R*(1-t)**.85+.35; h = 1.9*(1-t*.45); k = 13; V = [(0, 0, z+h)]; F = []
        for j in range(k*2):
            a = math.pi*j/k+i*.5; q = rad*(1.0 if j % 2 == 0 else .62)*r.uniform(.85, 1.1); V.append((math.cos(a)*q, math.sin(a)*q, z-(.35 if j % 2 == 0 else -.12)*r.uniform(.7, 1.2)))
        V.append((0, 0, z+.35)); n = k*2
        for j in range(n): F += [(0, 1+j, 1+(j+1) % n), (n+1, 1+(j+1) % n, 1+j)]
        b.poly(V, F, m)
    return b.join()
def snowrock():
    b = Build('snowrock', 53); m = snowy('rocan', '#6b7078', 1.7, .4, 2)
    for x, y, s in ((0, 0, 1.0), (1.2, .4, .6), (-.8, .9, .5), (.3, -1.0, .42)): b.sph((x, y, s*.3), s, m, (1.1, .9, .75), 3, rough=.55, freq=1.2, smooth=False)
    return b.join()
def drift():
    b = Build('drift', 54); m = mat('nievem', lambda n: n.finish(n.mix(n.noise(1.5, 5), '#dfe8f3', '#f6faff'), ao=1.5, ao_col=(.5, .6, .8), dust=0, ao2=0)); b.sph((0, 0, -.25), 1.6, m, (1.7, .9, .42), 3, rough=.35, freq=.7); b.sph((1.7, .5, -.2), .9, m, (1.4, .9, .45), 2, rough=.3, freq=.8); return b.join()

# ---------- selva ----------
def giant(name, seed, H=11, R=4.2):
    """Árbol de selva con contrafuertes, lianas y copa ancha."""
    b = Build(name, seed); r = b.r; bk = bark('#6a5a45'); a1 = leafm('hojas_s', '#2f5a24', '#1d3f1c', 1.1, '#6f9a3a'); a2 = leafm('hojas_s2', '#3f6d28', '#244a1d', 1.3, '#86ad45')
    b.cyl((0, 0, H*.42), .5, H*.84, bk, seg=9, r2=.28)
    for i in range(5): a = i*1.257+.3; b.poly([(math.cos(a)*.35, math.sin(a)*.35, 2.6), (math.cos(a)*1.7, math.sin(a)*1.7, 0), (math.cos(a)*.2, math.sin(a)*.2, 0)], [(0, 1, 2), (2, 1, 0)], bk)
    tops = [(0, 0, H*.93, 1.0)]+[(math.cos(i*1.26+seed)*R*.62, math.sin(i*1.26+seed)*R*.62, H*r.uniform(.74, .88), r.uniform(.55, .75)) for i in range(5)]
    for i, (x, y, z, s) in enumerate(tops):
        b.tube([(0, 0, H*.6), (x*.5, y*.5, z-.9*s), (x, y, z)], .14, bk, 5); b.sph((x, y, z), R*.5*s, a1, (1.15, 1.15, .55), 2, rough=.4, freq=.8, smooth=True); clump(b, (x, y, z), R*.62*s, a2 if i % 2 else a1, int(85*s)+25, .75, .6)
    for i in range(6): a = r.uniform(0, 6.28); q = R*r.uniform(.4, .8); z = H*.78; b.tube([(math.cos(a)*q, math.sin(a)*q, z), (math.cos(a)*q*1.02, math.sin(a)*q*1.02, z-r.uniform(2, 4.5))], .035, leafm('liana', '#48662a', '#2f4a1c'), 4)
    return b.join()
def fern():
    b = Build('fern', 63); r = b.r; m = leafm('helecho', '#4f8230', '#2d5a22', 2.0, '#8fb850')
    for i in range(11):
        a = i*.571+r.uniform(-.2, .2); L = r.uniform(1.1, 1.8); V = []; F = []; c, s = math.cos(a), math.sin(a)
        for j in range(6): t = j/5; w = .26*math.sin(math.pi*(t*.86+.12)); d = L*t; z = .15+1.05*math.sin(t*2.2)*L*.55; V += [(c*d-s*w, s*d+c*w, z-.05), (c*d, s*d, z+.04), (c*d+s*w, s*d-c*w, z-.05)]
        for j in range(5): k = j*3; F += [(k, k+1, k+4, k+3), (k+1, k+2, k+5, k+4)]
        b.poly(V, F, m)
    return b.join()
def broad():
    """Mata de hojas anchas con flores."""
    b = Build('broad', 64); r = b.r; m = leafm('hojaancha', '#3c7a3a', '#1f4f2c', 1.6, '#7cb45a'); fl = flat('flor', '#c8412f', .2)
    for i in range(12):
        a = i*2.4; L = r.uniform(.8, 1.5); c, s = math.cos(a), math.sin(a); h = r.uniform(.8, 1.7); w = .36
        b.poly([(0, 0, .1), (c*L*.5-s*w, s*L*.5+c*w, h*.85), (c*L*.55, s*L*.55, h), (c*L*.5+s*w, s*L*.5-c*w, h*.85), (c*L, s*L, h*.6)], [(0, 3, 2), (0, 2, 1), (1, 2, 4), (2, 3, 4)], m)
        if i % 4 == 0: b.sph((c*.4, s*.4, 1.3), .16, fl, (1, 1, 1.4), 1)
    return b.join()
def ruin():
    """Restos de un templo cubierto de musgo."""
    b = Build('ruin', 65); r = b.r; st = mat('piedram', lambda n: n.finish(n.mix(n.ramp(n.noise(1.2, 7, .7), [(.42, (0, 0, 0)), (.6, (1, 1, 1))]), '#8a8672', '#4d6236'), ao=1.6, dust=.9, dust_col='#5f7a38', ao_col=(.2, .24, .15)))
    for i in range(3): b.box((0, 0, .35+i*.7), (6.4-i*1.5, 6.4-i*1.5, .72), st, (0, 0, .02*i), .07, jitter=.04)
    b.box((0, 0, 3.0), (2.1, 1.7, 2.0), st, bevel=.12); b.box((0, -.9, 3.2), (.5, .25, .9), st, bevel=.05); [b.box((s*.5, -.9, 3.5), (.34, .14, .2), dark()) for s in (-1, 1)]; b.box((0, -.88, 2.5), (1.1, .1, .22), dark())
    for x, y, h in ((-3.9, -3.6, 3.2), (3.9, -3.6, 1.7), (4.0, 3.4, 2.6)): b.cyl((x, y, h/2), .42, h, st, seg=10); b.box((x, y, .15), (1.2, 1.2, .3), st, bevel=.05)
    b.cyl((-1.4, -4.4, .4), .4, 2.8, st, (0, 1.571, .5), 10); return b.join()

# ---------- valle ----------
def oak(name, seed, H=7, R=3.0, c=('#6d8f35', '#476a28', '#a6bd55')):
    b = Build(name, seed); r = b.r; bk = bark('#6b543a'); m = leafm('roble'+c[0], c[0], c[1], 1.2, c[2]); b.cyl((0, 0, H*.27), .3, H*.56, bk, seg=8, r2=.2)
    for i in range(6):
        a = i*1.05+seed; q = 0 if i == 0 else R*.55; z = H*(.82 if i == 0 else r.uniform(.56, .72)); s = 1 if i == 0 else r.uniform(.6, .8); x, y = math.cos(a)*q, math.sin(a)*q
        b.tube([(0, 0, H*.42), (x, y, z)], .1, bk, 5); b.sph((x, y, z), R*.55*s, m, (1, 1, .82), 2, rough=.35, freq=1); clump(b, (x, y, z), R*.62*s, m, int(80*s), .55, .85)
    return b.join()
def poplar():
    b = Build('poplar', 73); m = leafm('chopo', '#8a9c3c', '#5a7830', 1.2, '#bccb64'); b.cyl((0, 0, 2), .17, 4, bark('#8a7d68'), seg=7, r2=.1)
    for i in range(5): z = 2.6+i*1.35; b.sph((0, 0, z), 1.05-.13*abs(i-1.4), m, (1, 1, 1.15), 2, rough=.35, freq=1.2); clump(b, (0, 0, z), 1.12-.13*abs(i-1.4), m, 46, .5, 1.2)
    return b.join()
def tuft():
    b = Build('tuft', 74); r = b.r; m = leafm('hierba', '#93a24a', '#66802f', 3, '#c4c56c'); V, F = [], []
    for _ in range(46): a = r.uniform(0, 6.28); d = r.uniform(0, .8); x, y = math.cos(a)*d, math.sin(a)*d; h = r.uniform(.45, .95); t = r.uniform(0, 6.28); i = len(V); V += [(x-math.cos(t)*.06, y-math.sin(t)*.06, 0), (x+math.cos(t)*.06, y+math.sin(t)*.06, 0), (x+r.uniform(-.25, .25), y+r.uniform(-.25, .25), h)]; F += [(i, i+1, i+2)]
    b.poly(V, F, m)
    for i in range(9): a = r.uniform(0, 6.28); d = r.uniform(0, .8); b.sph((math.cos(a)*d, math.sin(a)*d, r.uniform(.4, .8)), .085, flat('petalo', '#e9d15a' if i % 2 else '#e8e4f0', .1), sub=1)
    return b.join()
def bale():
    b = Build('bale', 75); m = flat('paja', '#c9a44c', .4, 7, .2, '#8a6a28'); b.cyl((0, 0, .85), .85, 1.5, m, (0, 1.571, 0), 20); [b.cyl((x, 0, .85), .865, .05, dark(), (0, 1.571, 0), 20) for x in (-.4, .4)]; return b.join()

# ---------- relieve ----------
def cliff(name, seed, R, H, kind, sx=1.0):
    """Peñasco: la misma talla del desierto con la piedra de cada región."""
    b = Build(name, seed); r = b.r; o = Vector((seed*7.3, seed*3.1, 0)); pal = {'n': (['#5d646e', '#7d858f', '#6a717b', '#8f98a3', '#525963'], '#464c56', SNOW, 1.9, (.34, .40, .55)), 's': (['#5a5946', '#77745c', '#64634c', '#7f7a60', '#4c4c3a'], '#3f4a2c', '#4f7a30', .85, (.18, .22, .14)), 'v': (['#8b8371', '#a59c87', '#948b76', '#b3a992', '#7c7462'], '#6a6350', '#7f9a42', .8, (.28, .26, .2))}[kind]
    def f(n):
        z = n.sep(n.pos)[2]; k = n.math('FRACT', n.math('ADD', n.math('MULTIPLY', z, .42), n.math('MULTIPLY', n.noise(.25, 5), 1.8))); c = n.ramp(k, list(zip((0, .25, .5, .72, .95), pal[0]))); c = n.mix(n.math('MULTIPLY', n.noise(2.2, 9, .75), .5), c, pal[1]); return n.finish(c, ao=3, dust=pal[3], dust_col=pal[2], ao_col=pal[4])
    m = mat('piedra_'+kind, f); nu, nv = 56, 11
    def pt(i, j):
        a = 2*math.pi*i/nu; t = j/nv; d = Vector((math.cos(a), math.sin(a), 0)); q = R*(1+.36*noise.noise(d*1.4+o)+.15*noise.noise(d*4+o+Vector((0, 0, t*2))))*(1.14-.55*t-.1*math.floor(t*3)/3); z = H*(t**1.2)*(1+.35*noise.noise(d*1.6+o*2+Vector((0, 0, t)))) if t > .1 else H*t*.35; return (d.x*q*sx, d.y*q, z)
    V = [pt(i, j) for j in range(nv+1) for i in range(nu)]; F = [(j*nu+i, j*nu+(i+1) % nu, (j+1)*nu+(i+1) % nu, (j+1)*nu+i) for j in range(nv) for i in range(nu)]; top = nv*nu; cz = sum(V[top+i][2] for i in range(nu))/nu
    V += [(V[top+i][0]*.5, V[top+i][1]*.5, cz+.5+.6*noise.noise(Vector((i*.3, seed, 1)))) for i in range(nu)]+[(0, 0, cz+.9)]; F += [(top+i, top+(i+1) % nu, top+nu+(i+1) % nu, top+nu+i) for i in range(nu)]+[(top+nu+i, top+nu+(i+1) % nu, len(V)-1) for i in range(nu)]; b.poly(V, F, m)
    for _ in range(16): a = r.uniform(0, 6.28); d = R*r.uniform(1.0, 1.3); b.sph((math.cos(a)*d*sx, math.sin(a)*d, .1), r.uniform(.3, 1.1), m, (1, .85, .7), 1, rough=.6, freq=1.6, smooth=False)
    return b.join()

# ---------- vetas ----------
ORES = {'hierro': ('#7a4a38', '#b5745a'), 'cobre': ('#3f8a72', '#d07a3c'), 'carbon': ('#1d1c1e', '#3c3b40'), 'titanio': ('#7f93ad', '#dfe9f5'), 'resina': ('#8a4a12', '#f0a02a'), 'uranio': ('#2f5a22', '#8fe03a'), 'litio': ('#8a6f9c', '#ecc9ee')}
def ore(name, i):
    a, c = ORES[name]; b = Build('ore_'+name, 80+i); r = b.r; rk = flat('ganga'+a, a, .45, 2.4, .12, '#2a2420'); cr = mat('cristal'+c, lambda n: n.finish(n.mix(n.noise(3, 4), c, a), ao=.5, dust=0, ao2=.15, ao_pow=.7))
    for k in range(15):
        g = k*2.4; d = 1.0+math.sqrt(k)*1.25; x, y = math.cos(g)*d, math.sin(g)*d; s = r.uniform(.7, 1.35)*(1.15-k*.03); b.sph((x, y, s*.22), s, rk, (1.1, .95, .8), 2, rough=.55, freq=1.3, smooth=False)
        for _ in range(6): h = r.uniform(.6, 1.35)*s; u = r.uniform(0, 6.28); b.cyl((x+math.cos(u)*.45*s, y+math.sin(u)*.45*s, s*.62+h*.2), .27*s, h, cr, (r.uniform(-.7, .7), r.uniform(-.7, .7), u), 5, .05*s, False)
    return b.join()

# ---------- avanzadas ----------
def polar():
    """Estación polar: módulos naranjas sobre patas, cúpula y antena."""
    b = Build('polar', 90); m = snowy('polarn', '#c8501f', 1.0, .2, 1.2); w = snowy('polarb', '#c9ced4', 1.2, .15, 1.2); dk = dark(); gl = glass()
    for y in (-4, 4): b.cyl((0, y, 2.2), 1.75, 7.4, m, (0, 1.571, 0), 20); [b.cyl((x, y, 2.2), 1.82, .3, w, (0, 1.571, 0), 20) for x in (-3.6, -1.2, 1.2, 3.6)]; [b.box((x, y-1.72, 2.3), (.9, .12, .6), gl) for x in (-2.4, 0, 2.4)]; [b.cyl((x, y+s, .4), .12, .9, dk, seg=6) for x in (-3, 0, 3) for s in (-1.1, 1.1)]
    b.box((0, 0, 1.9), (2.0, 5, 2.0), w, bevel=.15); b.sph((5.6, 0, .4), 3.0, w, (1, 1, .95), 3, smooth=False); b.box((2.0, -5.9, 1.0), (1.2, .5, 2.0), dk); b.tube([(-3.4, 0, 0), (-3.4, 0, 7.5)], .09, dk, 6); b.sph((-3.4, 0, 6.4), .75, w, (1, .4, 1)); [b.tube([(-3.4, 0, 6.9), (-3.4+x, y, 0)], .02, dk, 3) for x, y in ((-2, 2), (2, 2), (0, -2.5))]; b.cyl((-1, 0, 3.3), .3, 1.2, dk, seg=8); return b.join()
def sawmill():
    """Aserradero de la selva: nave abierta, troncos y sierra."""
    b = Build('sawmill', 91); w = wood(); r = b.r; th = leafm('techos', '#6a6a3a', '#4a5228', 1.5, '#8a9a4a'); bk = bark('#6a4a30')
    for x in (-5, 0, 5):
        for y in (-3.4, 3.4): b.cyl((x, y, 1.9), .16, 3.8, w, seg=7)
    for s in (-1, 1): b.poly([(-6, 0, 5.6), (6, 0, 5.6), (6.2, s*4.6, 3.4), (-6.2, s*4.6, 3.4)], [(0, 1, 2, 3)], th, thick=.18); b.box((0, s*3.4, 3.75), (11, .2, .25), w)
    b.box((0, 0, .8), (5.6, 1.3, .35), metal()); b.cyl((.4, 0, 1.2), .95, .06, metal('#a9adb0'), (1.571, 0, 0), 24); b.cyl((-1.6, 0, 1.4), .4, 3.0, bk, (0, 1.571, 0), 10)
    for i in range(3):
        for j in range(4-i): b.cyl((7.6+.0*i, -2.4+j*.9+i*.45, .45+i*.75), .43, 4.6, bk, (0, 1.571, .02*j), 10)
    for i in range(6): b.box((-4.2, -1.8+.02*i, .15+i*.16), (3.0, 1.2, .1), w, (0, 0, r.uniform(-.05, .05)))
    b.box((-3.6, 2.0, 1.2), (2.4, 2.0, 2.2), scrap('#6a6b66')); return b.join()
def barn():
    """Granero rojo del valle con silo."""
    b = Build('barn', 92); m = flat('granero', '#8e3527', .35, 2.4, .1, '#4a1a12'); w = flat('blancov', '#d9d2c0', .2, 3); rf = flat('tejadov', '#5f5a52', .3, 1.5, .25); W, D, H = 9, 12, 4.2
    b.box((0, 0, H/2), (W, D, H), m); P = [(-W/2-.3, H-.2), (-W*.3, H+2.2), (0, H+3.1), (W*.3, H+2.2), (W/2+.3, H-.2)]
    for (x0, z0), (x1, z1) in zip(P, P[1:]): b.poly([(x0, -D/2-.4, z0), (x1, -D/2-.4, z1), (x1, D/2+.4, z1), (x0, D/2+.4, z0)], [(0, 1, 2, 3)], rf, thick=.15)
    for s in (-1, 1): b.poly([(x, s*D/2, z) for x, z in P], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], m)
    for i in range(12): [b.box((s*W/2, -D/2+.5+i, H/2), (.06, .1, H), w if i in (0, 11) else m) for s in (-1, 1)]
    b.box((0, -D/2-.05, 1.6), (3.4, .1, 3.2), w); b.box((0, -D/2-.08, 1.6), (3.0, .1, 2.8), m); [b.box((0, -D/2-.14, 1.6), (.2, .06, 4.1), w, (0, s*.82, 0)) for s in (-1, 1)]; b.box((0, -D/2-.05, 5.4), (1.3, .1, 1.2), dark())
    s = flat('silo', '#aeb0ac', .3, 1.2, .2, '#6a5a48'); b.cyl((7.4, 1.5, 3.8), 1.9, 7.6, s, seg=22); b.sph((7.4, 1.5, 7.6), 1.9, s, (1, 1, .6), 3); [b.cyl((7.4, 1.5, z), 1.94, .1, rust(), seg=22) for z in (1, 2.8, 4.6, 6.4)]; return b.join()
def refinery():
    """Refinería del desierto: torres de destilación, tuberías y antorcha."""
    b = Build('refinery', 93); m = flat('deposito', '#b7ab93', .3, .8, .3, '#5a3520'); dk = dark(); y = flat('amar', '#c08a2c', .4, 2, .3, '#4a2c14'); b.box((0, 0, .2), (13, 9, .4), concrete())
    for x, h, r in ((-4.4, 10, .95), (-1.6, 7.6, 1.15), (1.2, 8.8, .8)): b.cyl((x, 1.6, h/2), r, h, m, seg=18); b.sph((x, 1.6, h), r, m, (1, 1, .5)); [b.cyl((x, 1.6, z), r+.35, .1, dk, seg=18) for z in (h*.35, h*.65, h*.92)]; b.tube([(x+r+.2, 1.6, .5), (x+r+.2, 1.6, h*.92)], .04, y, 4)
    b.cyl((4.6, 1.4, 1.9), 1.7, 3.6, m, seg=22); [b.tube([(-5.5, y0, z), (5.5, y0, z)], .16, rust(), 8) for y0, z in ((-2.2, 1.2), (-2.7, 1.2), (-2.2, 2.0))]; [b.box((x, -2.4, 1.1), (.16, 1.2, 2.2), y) for x in (-5, -1.6, 1.6, 5)]; [b.tube([(x, 1.6, 2.4), (x, -2.2, 2.0)], .13, rust(), 7) for x in (-4.4, -1.6, 1.2)]
    b.tube([(5.6, -3.4, 0), (5.6, -3.4, 11)], .13, dk, 7); b.cyl((5.6, -3.4, 11.2), .3, .6, rust(), seg=8, r2=.42); b.box((-4.5, -3.6, 1.1), (2.6, 1.4, 2.0), scrap('#5b5a52')); return b.join()

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    G = {'fsnow': (lambda: [pine('pine_1', 51), pine('pine_2', 52, 6.2, 1.8), pine('pine_3', 55, 7, 2, True), snowrock(), drift()], 1024, 7),
         'fjungle': (lambda: [giant('giant_1', 61), giant('giant_2', 62, 8.5, 3.4), fern(), broad(), ruin()], 1536, 11), 'fvalley': (lambda: [oak('oak_1', 71), oak('oak_2', 72, 5.6, 2.5, ('#b5772c', '#8a4f20', '#d8a548')), poplar(), tuft(), bale()], 1024, 8),
         'cliffs': (lambda: [cliff(f'cliff_{k}{i}', 100+j*3+i, *((8.5, 9.5, k) if i == 1 else (5.5, 6, k, 1.4))) for j, k in enumerate('nsv') for i in (1, 2)], 2048, 26), 'ores': (lambda: [ore(k, i) for i, k in enumerate(ORES)], 1024, 14),
         'posts': (lambda: [polar(), sawmill(), barn(), refinery()], 2048, 22)}
    fn, size, sp = G[which]; obs = list(fn())
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*sp*.7, i*sp*.7, 0)
        preview(sys.argv[3], (1500, 620), sp*(len(obs)+.6), (sp*.35*(len(obs)-1), sp*.35*(len(obs)-1), 2), 12)
    else: bake(obs, which, size, 6, spread=sp*2)
