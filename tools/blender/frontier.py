"""Mundo exterior: convoy, bandidos, campamentos, cuartel militar y relieve del desierto."""
from lib import *
from buildings import *
from vehicles import wheel, cab, tyre, GREEN
from usarmy import truck

OLIVE = lambda: flat('oliva', '#5f6140', .3, 3, .4)
def scrap(c='#7a5236'): return flat('chapa'+c, c, .45, 2.2, .3, '#2b1a10')
def canvas(c='#8b8357'): return flat('lona'+c, c, .3, 1.6, .45, '#4d4830')

# ---------- vehículos ----------
def raider():
    """Camioneta de bandidos: planchas soldadas, pinchos y parachoques."""
    b = Build('raider', 32); m = flat('rojob', '#6e2a1f', .45, 1.6, .35, '#2a120c'); pl = scrap(); dk = dark(); gl = glass(); bone = flat('hueso', '#d8cba6', .25, 5, .1)
    b.box((0, 0, .85), (1.85, 5.0, .5), m, bevel=.08); b.box((0, -1.75, 1.2), (1.76, 1.4, .36), m, bevel=.08); b.box((0, -.35, 1.6), (1.7, 1.75, .9), m, bevel=.1, taper=(.88, .76))
    b.box((0, -1.2, 1.62), (1.5, .07, .55), pl, (-.42, 0, 0)); b.box((0, -1.26, 1.66), (1.1, .07, .12), gl, (-.42, 0, 0))
    for s in (-1, 1):
        b.box((s*.92, -.3, 1.55), (.07, 1.6, .5), pl, (0, s*.08, 0)); b.box((s*.96, 1.5, 1.35), (.08, 2.1, .72), pl, (0, 0, s*.02)); b.box((s*.98, 1.1, 1.75), (.06, .8, .5), scrap('#5b5a52'), (0, 0, 0))
        for i in range(4): b.cyl((s*1.02, .7+i*.5, 1.75+.05*(i % 2)), .05, .45, dk, (0, s*.9, 0), 5, .005)
        for y in (-1.6, 1.55): wheel(b, s*.86, y, .5, .36)
        b.tube([(s*.7, .55, 1.3), (s*.7, .5, 2.35), (s*.7, -.9, 2.3)], .045, dk, 6)
    b.tube([(-.7, .5, 2.35), (.7, .5, 2.35)], .045, dk, 6); b.box((0, 2.5, 1.35), (1.85, .08, .6), pl); b.box((0, 1.5, 1.05), (1.75, 1.95, .06), rust())
    b.poly([(-1.1, -2.55, .35), (1.1, -2.55, .35), (0, -3.25, .4), (-1.1, -2.5, 1.0), (1.1, -2.5, 1.0), (0, -3.0, .85)], [(0, 2, 5, 3), (2, 1, 4, 5), (3, 5, 4)], pl)
    for x in (-.8, -.4, 0, .4, .8): b.cyl((x, -2.95+abs(x)*.45, .95), .05, .55, dk, (1.2, 0, 0), 5, .005)
    b.sph((0, -2.3, 1.5), .17, bone, (1, 1.1, 1.05)); [b.sph((s*.06, -2.47, 1.52), .045, dk, sub=1) for s in (-1, 1)]; b.box((.45, 2.1, 1.4), (.7, .5, .5), wood()); b.cyl((-.5, 2.1, 1.45), .2, .6, rust())
    b.tube([(-.8, 2.4, 1.3), (-.85, 2.6, 3.6)], .03, dk, 5); b.poly([(-.84, 2.58, 3.5), (-.84, 2.6, 2.7), (-.8, 3.75, 2.95), (-.8, 3.6, 3.35)], [(0, 1, 2, 3), (3, 2, 1, 0)], flat('trapo', '#8e1f17', .3, 2, .1)); hull = b.join()
    t = Build('raider_turret', 33); t.cyl((0, 0, .25), .06, .6, metal(), seg=8); t.box((0, -.1, .62), (.22, .8, .24), dk, bevel=.03); t.cyl((0, -1.0, .65), .045, 1.2, metal('#3a3936'), (math.pi/2, 0, 0), 8); t.box((0, -.3, .82), (1.05, .06, .72), pl, (.12, 0, 0))
    sk = flat('skin', '#a57a56', .1); cl = flat('cuero', '#2f2620', .3, 5); t.box((0, .52, .35), (.44, .28, .62), cl, bevel=.06); t.sph((0, .5, .82), .15, sk); t.sph((0, .47, .77), .155, flat('trapo', '#8e1f17', .3, 2, .1), (1, 1.05, .7)); t.box((0, .55, -.1), (.36, .28, .5), flat('pants2', '#3c3a34', .3)); [t.tube([(s*.24, .5, .55), (s*.1, .15, .6)], .065, sk) for s in (-1, 1)]
    return hull, t.join()

# ---------- campamento de bandidos ----------
def watchtower():
    b = Build('watchtower', 34); w = wood(); pl = scrap(); r = b.r; H = 6.4
    for x in (-1, 1):
        for y in (-1, 1): b.tube([(x*1.7, y*1.7, 0), (x*1.25, y*1.25, H)], .13, w, 7); b.tube([(x*1.25, y*1.25, H), (x*1.25, y*1.25, H+2.4)], .08, w, 6)
    for z in (1.6, 3.9):
        k = 1.7-.45*z/H
        for a, c in (((-k, -k), (k, k*-1)), ((k, -k), (k, k)), ((k, k), (-k, k)), ((-k, k), (-k, -k))): b.tube([(*a, z), (*c, z+1.6)], .06, w, 5); b.tube([(*a, z), (*c, z)], .06, w, 5)
    for i in range(9): b.box((-1.5+i*.38, 0, H), (.34, 3.4, .1), w, (0, 0, r.uniform(-.02, .02)))
    for i, (x, y, ry) in enumerate(((0, -1.6, 0), (1.6, 0, 1.571), (0, 1.6, 0), (-1.6, 0, 1.571))): b.box((x, y, H+.55), (3.2, .07, 1.0), pl if i % 2 else scrap('#5b5a52'), (0, 0, ry)); b.box((x*.98+.3*(ry == 0), y*.98, H+.8), (1.1, .1, .8), scrap('#8a6a4a'), (0, .06, ry))
    b.box((0, 0, H+2.45), (3.7, 3.7, .08), pl, (.08, .05, 0)); b.box((.3, .2, H+2.55), (2.2, 2.4, .06), scrap('#6a6b66'), (.08, .05, .3))
    for i in range(12): b.box((0, 1.95-.02*i, .4+i*.52), (.7, .07, .08), w)
    for s in (-1, 1): b.tube([(s*.38, 2.0, 0), (s*.38, 1.7, H+.2)], .05, w, 5)
    b.tube([(1.2, 1.2, H+2.4), (1.2, 1.2, H+4.6)], .04, dark(), 5); b.poly([(1.2, 1.2, H+4.5), (1.2, 1.2, H+3.5), (2.7, 1.5, H+3.75), (2.6, 1.45, H+4.3)], [(0, 1, 2, 3), (3, 2, 1, 0)], flat('trapo', '#8e1f17', .3, 2, .1))
    bags(b, [(-2.4, -2.6, 0), (2.4, -2.6, 0)], 3); return b.join()

def scrapwall():
    b = Build('scrapwall', 35); r = b.r; x = -2
    while x < 2: w = r.uniform(.5, 1.0); w = min(w, 2-x); h = r.uniform(2.0, 2.9); b.box((x+w/2, r.uniform(-.08, .08), h/2), (w, .09, h), scrap(r.choice(['#7a5236', '#5b5a52', '#8a6a4a', '#6e2a1f'])), (r.uniform(-.05, .05), r.uniform(-.03, .03), 0)); x += w
    for i in (-1.6, 0, 1.6): b.tube([(i, .5, 0), (i, .1, 1.9)], .08, wood(), 5)
    b.cyl((-1.1, .28, .28), .42, .26, tyre(), (0, 0, 0), 14); b.cyl((-1.05, .3, .56), .4, .26, tyre(), (0, 0, 0), 14); b.tube([(-2, 0, 2.7), (-.7, .1, 2.95), (.6, -.1, 2.85), (2, 0, 2.75)], .03, dark(), 4); return b.join()

def shack():
    b = Build('shack', 36); r = b.r; w = wood(); W, D = 7.4, 5.4
    for s in (-1, 1):
        for i in range(8): b.box((-W/2+.46+i*.925, s*D/2, 1.35), (.9, .1, 2.7+r.uniform(-.1, .1)), scrap(r.choice(['#7a5236', '#5b5a52', '#8a6a4a'])), (0, 0, 0)) if not (s < 0 and i in (3, 4)) else None
        for i in range(6): b.box((s*W/2, -D/2+.45+i*.9, 1.35), (.1, .88, 2.7+r.uniform(-.1, .1)), scrap(r.choice(['#7a5236', '#5b5a52', '#8a6a4a'])))
    b.box((0, -D/2+.35, 1.1), (1.8, .08, 2.2), dark())
    for i in range(6): b.box((-W/2+.65+i*1.24, 0, 2.85+.04*(i % 2)), (1.3, D+.7, .07), scrap(r.choice(['#7a5236', '#6a6b66', '#8a6a4a', '#5b3526'])), (.07, 0, r.uniform(-.02, .02)))
    for _ in range(4): b.cyl((r.uniform(-3, 3), r.uniform(-2, 2), 3.05), .4, .24, tyre(), (0, 0, 0), 14)
    b.cyl((2.4, 1.2, 3.6), .14, 1.5, rust(), seg=8); b.box((-W/2-.8, .8, .5), (1.1, 1.6, 1.0), w); [b.cyl((W/2+.7, -1.2+i*.75, .45), .3, .9, flat('redb', '#a33a22', .35, 3, .2), seg=12) for i in range(3)]
    b.sheet(lambda u, v: (-2.2+u*4.4, -D/2-.1-v*2.2, 2.6-.5*v-.18*math.sin(math.pi*u)), 8, 5, canvas('#7d3b2c'), .03); [b.tube([(x, -D/2-2.2, 0), (x, -D/2-2.2, 2.1)], .05, w, 5) for x in (-2.1, 2.1)]; return b.join()

def campfire():
    b = Build('campfire', 37); r = b.r
    for i in range(9): a = i*.698; b.sph((math.cos(a)*.75, math.sin(a)*.75, .1), .22, sand(), (1, 1, .8), 1, rough=.5, freq=2, smooth=False)
    for i in range(5): a = i*1.257; b.tube([(math.cos(a)*.6, math.sin(a)*.6, .05), (0, 0, .6)], .08, char(), 6)
    for a in (.5, 2.4, 4.3): b.box((math.cos(a)*2.1, math.sin(a)*2.1, .25), (1.3, .4, .4), wood(), (0, 0, a+1.571))
    return b.join()

# ---------- cuartel militar ----------
def hesco():
    b = Build('hesco', 38); c = flat('saco', '#a9925f', .35, 3, .4, '#5f4f30')
    for i in range(3): b.box((-1.34+i*1.34, 0, .75), (1.32, 1.3, 1.5), c, bevel=.12, jitter=.03); b.sph((-1.34+i*1.34, 0, 1.42), .62, sand(), (1, 1, .35), 2, rough=.3, freq=2)
    for i in range(2): b.box((-.67+i*1.34, 0, 2.05), (1.28, 1.1, 1.05), c, bevel=.12, jitter=.03)
    return b.join()

def miltent():
    b = Build('miltent', 39); c = canvas('#7f7a50'); W, L, H = 3, 9, 3.1
    b.sheet(lambda u, v: ((u*2-1)*W, (v-.5)*L, max(0, H*(1-abs(u*2-1)**1.5*.55)-(H*.45 if abs(u*2-1) > .97 else 0)*1)-.08*math.sin(v*math.pi*4)**2), 20, 16, c, .04)
    for s in (-1, 1):
        b.poly([((u/10-1)*W, s*L/2, H*(1-abs(u/10-1)**1.5*.55)) for u in range(21)]+[(W, s*L/2, 0), (-W, s*L/2, 0)], [tuple(range(23))], c)
        b.box((s*W, 0, .7), (.06, L, 1.4), c); b.box((0, s*(L/2+.03), 1.0), (1.5, .06, 2.0), dark())
        for i in range(4): b.tube([(s*W, -L/2+i*3, 1.35), (s*(W+1.4), -L/2+i*3, 0)], .025, dark(), 4)
    b.box((0, -L/2-.06, 2.45), (.8, .03, .26), flat('cruzr', '#a8312a', .1)); b.box((0, -L/2-.06, 2.45), (.26, .04, .8), flat('cruzr', '#a8312a', .1)); return b.join()

def container(name, col, seed):
    b = Build(name, seed); m = flat('cont'+col, col, .35, 1.4, .35, '#3a2416'); L, W, H = 6, 2.4, 2.5
    b.box((0, 0, H/2+.1), (W-.1, L-.1, H-.1), m)
    for i in range(20):
        for s in (-1, 1): b.box((s*W/2, -L/2+.25+i*.29, H/2+.1), (.07, .14, H-.3), m)
    for x in (-1, 1):
        for y in (-1, 1): b.box((x*W/2, y*L/2, H/2+.1), (.16, .16, H), m)
    for s in (-1, 1): b.box((s*.55, -L/2-.02, H/2+.1), (1.0, .05, H-.3), m); [b.cyl((s*.55+k, -L/2-.07, H/2+.1), .025, H-.4, metal(), seg=5) for k in (-.2, .2)]
    return b.join()

# ---------- paisaje ----------
def butte(b, seed, R, H, m, sx=1., rubble=20, crown=.12):
    """Peñasco erosionado: cárcavas verticales, estratos en voladizo, cima irregular y talud de derrubios."""
    r = b.r; o = Vector((seed*7.3, seed*3.1, 0)); nu, nv, nt = 104, 26, 15; led = sorted(r.uniform(.2, .94) for _ in range(5))
    def ridge(p): return 1-abs(noise.noise(p))*2
    def pt(i, j):
        a = 2*math.pi*i/nu; t = j/nv; d = Vector((math.cos(a), math.sin(a), 0)); base = R*(1+.30*noise.noise(d*1.3+o)+.12*noise.noise(d*3.1+o))
        gul = .085*ridge(d*3.4+o*2+Vector((0, 0, t*.5)))+.05*ridge(d*8.5+o+Vector((0, 0, t*1.4))); cut = sum(.055 for z in led if t > z)+sum(.05*math.exp(-((t-z+.018)/.016)**2) for z in led)
        q = base*((1.17-.45*(t/.2)**.6 if t < .2 else .72-.13*(t-.2))-cut*(.4+.6*t)+gul*(1.2 if t > .16 else .35)+.03*noise.noise(d*14+o+Vector((0, 0, t*6)))); h = H*(1+.16*noise.noise(d*1.7+o*2)); return (d.x*q*sx, d.y*q, h*t**1.06+.10*noise.noise(d*9+Vector((0, 0, t*9))+o))
    V = [pt(i, j) for j in range(nv+1) for i in range(nu)]; F = [(j*nu+i, j*nu+(i+1) % nu, (j+1)*nu+(i+1) % nu, (j+1)*nu+i) for j in range(nv) for i in range(nu)]; T = V[nv*nu:]; cz = sum(v[2] for v in T)/nu; mr = [sum(math.hypot(T[(i+q) % nu][0], T[(i+q) % nu][1]) for q in range(-9, 10))/19 for i in range(nu)]
    # la cima: una meseta gastada, no un cono. Las cárcavas del borde se pierden a los pocos pasos y mandan lomas y escalones sin centro
    zs = [sum(T[(i+q) % nu][2] for q in range(-12, 13))/25 for i in range(nu)]
    for k in range(1, nt):
        f = 1-k/nt; u = 1-f; g = f**9; dentro = min(1, u*3.2)
        for i in range(nu):
            an = math.atan2(T[i][1], T[i][0]); w = f*(1+.16*noise.noise(Vector((math.cos(an)*1.6+seed, math.sin(an)*1.6, u*2.4)))*dentro)
            x, y = (T[i][0]*g+math.cos(an)*mr[i]*(1-g))*w, (T[i][1]*g+math.sin(an)*mr[i]*(1-g))*w
            loma = noise.noise(Vector((x*.42, y*.42, seed)))+.5*noise.noise(Vector((x*.95, y*.95, seed+3))); esc = max(0, min(1, (noise.noise(Vector((x*.3+9, y*.3, seed+7)))+.06)*7))
            V.append((x, y, cz+(T[i][2]-zs[i])*f**10+(zs[i]-cz)*f**3+(1-f**2.6)*H*crown*.8+dentro*(.085*H*loma+.075*H*esc+.05*noise.noise(Vector((x*3, y*3, seed))))))
        j = nv+k; F += [((j-1)*nu+i, (j-1)*nu+(i+1) % nu, j*nu+(i+1) % nu, j*nu+i) for i in range(nu)]
    V.append((0, 0, sum(v[2] for v in V[-nu:])/nu)); F += [((nv+nt-1)*nu+i, (nv+nt-1)*nu+(i+1) % nu, len(V)-1) for i in range(nu)]; b.poly(V, F, m, smooth=True) if 'smooth' in b.poly.__code__.co_varnames else b.poly(V, F, m)
    for k in range(rubble): a = r.uniform(0, 6.28); d = R*(r.uniform(1.06, 1.4) if k % 5 else r.uniform(.93, 1.06)); s = r.uniform(.16, .42) if k % 5 else r.uniform(.9, 1.5); b.sph((math.cos(a)*d*sx, math.sin(a)*d, s*.12), s, m, (1, .85, .72), 2, rough=.55, freq=1.5, smooth=False)
def mesa(name, seed, R, H, sx=1.0):
    """Peñasco del desierto con estratos y pie de escombros."""
    b = Build(name, seed); r = b.r; o = Vector((seed*7.3, seed*3.1, 0))
    def f(n):
        z = n.sep(n.pos)[2]; s = n.math('ADD', n.math('MULTIPLY', z, .55), n.math('MULTIPLY', n.noise(.25, 5), 1.6)); k = n.math('FRACT', s)
        c = n.ramp(k, [(0, '#8c5a35'), (.25, '#b98250'), (.5, '#a06a3e'), (.72, '#c89a63'), (.95, '#7e4e2d')]); c = n.mix(n.math('MULTIPLY', n.noise(2.2, 9, .75), .5), c, '#6b4427'); return n.finish(c, ao=3, dust=.7, dust_col='#cfa468', ao_col=(.34, .22, .15))
    butte(b, seed, R, H, mat('estratos', f), sx, 26)
    return b.join()

def pumpjack():
    b = Build('pumpjack', 44); m = flat('amar', '#c08a2c', .4, 2, .3, '#4a2c14'); dk = dark(); b.box((0, 0, .2), (3.4, 9, .4), concrete())
    for s in (-1, 1): b.tube([(s*.9, -.6, .4), (0, 0, 4.4)], .14, m, 7); b.tube([(s*.9, 1.0, .4), (0, 0, 4.4)], .14, m, 7)
    b.box((0, -.2, 4.6), (.4, 6.6, .55), m, (.12, 0, 0)); b.poly([(s*.2, -3.4+.0, z) for s in (-1, 1) for z in (4.9, 3.4)]+[(s*.2, -4.1, z) for s in (-1, 1) for z in (4.6, 3.9)], [(0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5), (4, 5, 7, 6)], m)
    b.tube([(0, -4.0, 4.0), (0, -4.0, .4)], .05, dk, 6); b.cyl((0, -4.0, .7), .25, .8, metal(), seg=10); b.box((0, 3.0, 1.2), (1.4, 2.0, 1.4), m, bevel=.08); [b.cyl((s*.9, 2.7, 1.8), .9, .3, m, (0, 1.571, 0), 16) for s in (-1, 1)]; [b.tube([(s*.75, 2.7, 1.6), (s*.3, 2.7, 4.2)], .08, dk, 6) for s in (-1, 1)]; return b.join()

def tank():
    b = Build('tank', 45); m = flat('deposito', '#b7ab93', .3, .8, .3, '#5a3520'); b.cyl((0, 0, 2.4), 3.4, 4.8, m, seg=28); b.cyl((0, 0, 4.95), 3.4, .4, m, seg=28, r2=1.0); [b.cyl((0, 0, z), 3.46, .1, rust(), seg=28) for z in (.2, 1.7, 3.2, 4.7)]
    for i in range(16): a = i*.13; b.box((math.cos(a)*3.7, math.sin(a)*3.7, .3+i*.29), (.7, .5, .06), metal(), (0, 0, a))
    b.tube([(3.4, 0, .6), (5.2, 0, .6), (5.2, 0, 0)], .16, rust(), 8); return b.join()

def windmill():
    b = Build('windmill', 46); w = metal('#8a857a'); H = 9
    for x in (-1, 1):
        for y in (-1, 1): b.tube([(x*1.1, y*1.1, 0), (x*.15, y*.15, H)], .06, w, 5)
    for z in (2, 4.2, 6.2): k = 1.1-.95*z/H; [b.tube([(*p, z), (*q, z)], .035, w, 4) for p, q in (((-k, -k), (k, -k)), ((k, -k), (k, k)), ((k, k), (-k, k)), ((-k, k), (-k, -k)))]
    for i in range(14): a = i*.4488; b.box((math.cos(a)*1.25, -.6, H+math.sin(a)*1.25), (1.5, .03, .32), rust() if i % 4 == 0 else w, (.35, -a, 0))
    b.cyl((0, -.3, H), .16, .8, dark(), (math.pi/2, 0, 0), 8); b.box((0, 1.4, H), (.04, 1.4, .8), rust()); b.cyl((2.6, 0, .55), 1.3, 1.1, wood(), seg=16); b.cyl((2.6, 0, 1.0), 1.15, .06, flat('agua', '#2f5a62', .1), seg=16); return b.join()

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    G = {'convoy': (lambda: [truck(), *raider()], 1536, 7), 'camp': (lambda: [watchtower(), scrapwall(), shack(), campfire()], 1536, 10),
         'army': (lambda: [hesco(), miltent(), container('cont_1', '#4d6070', 41), container('cont_2', '#8a4a2a', 42)], 1024, 10),
         'mesas': (lambda: [mesa('mesa_1', 1, 9, 8.5), mesa('mesa_2', 2, 6.5, 6, 1.5), mesa('mesa_3', 5, 4.5, 4)], 1536, 26), 'field': (lambda: [pumpjack(), tank(), windmill()], 1024, 11)}
    fn, size, sp = G[which]; obs = list(fn())
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*sp*.7, i*sp*.7, 0)
        preview(sys.argv[3], (1500, 620), sp*(len(obs)+.6), (sp*.35*(len(obs)-1), sp*.35*(len(obs)-1), 2), 12)
    else: bake(obs, which, size, 6, spread=sp*2)
