"""Vehículos (con piezas móviles separadas), avión y objetos sueltos."""
from lib import *
from buildings import *
from usarmy import technical, apc, mlrs, tel, plane, tank, bradley, paladin, apache, blackhawk, rotor, helipad, jets, cram, claymore, mound, slab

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
    """Turismo: carrocería por secciones, cabina acristalada con montantes, pasos de rueda y óptica."""
    b = Build(name, seed); m = char() if wreck else flat('car'+col, col, .3, 1.5, .5, '#5e4a36'); dk, gl = dark(), char() if wreck else glass(); z = -.13 if wreck else 0; r = b.r; chrome = flat('cromo', '#a9aaa6', .2, 6, .15)
    J = (lambda k=.05: r.uniform(-k, k)) if wreck else (lambda k=0: 0)
    # secciones: y, semiancho, bajo, cintura
    S = [(-2.20, .66, .44, .60), (-2.14, .78, .32, .68), (-1.85, .84, .28, .77), (-1.0, .87, .27, .86), (-.55, .88, .27, .91), (.6, .89, .27, .93), (1.35, .88, .28, .95), (1.85, .85, .32, .93), (2.14, .79, .38, .86), (2.20, .68, .46, .74)]; V, F = [], []
    for y, w, lo, hi in S: V += [(sx*x+J(), y+J(), h+z+J()) for sx, x, h in ((-1, w*.86, lo), (-1, w, lo+.16), (-1, w, hi-.13), (-1, w*.95, hi-.03), (-1, w*.6, hi+.025), (1, w*.6, hi+.025), (1, w*.95, hi-.03), (1, w, hi-.13), (1, w, lo+.16), (1, w*.86, lo))]
    n = 10; F = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(len(S)-1) for j in range(n)]+[tuple(range(n))[::-1], tuple((len(S)-1)*n+j for j in range(n))]; b.poly(V, F, m)
    # cabina: cristal, techo y montantes
    B = [(-.72, -.80), (.72, -.80), (.74, 1.38), (-.74, 1.38)]; T = [(-.56, -.12), (.56, -.12), (.57, .92), (-.57, .92)]; zb, zt = .90+z, 1.36+z-(.12 if wreck else 0); C = [(x, y, zb) for x, y in B]+[(x+J(.08), y, zt+J(.06)) for x, y in T]
    if not wreck: slab(b, C, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], gl, .03)
    else: b.box((0, .3, .8), (1.3, 1.7, .1), dk)
    slab(b, [(x*1.03, y*1.0+(-.03 if y < 0 else .03), q+.02) for x, y, q in C[4:]], [(0, 1, 2, 3)], m, .07); [b.tube([C[i], C[i+4]], .035, m, 6) for i in range(4)]
    for s in (-1, 1): b.tube([(s*.735, .28, zb), (s*.572, .32, zt)], .035, m, 6); b.tube([(s*.735, .95, zb), (s*.572, .80, zt)], .04, m, 6)
    for s in (-1, 1):
        for y in (-1.38, 1.38):
            b.cyl((s*.80, y, .36+z), .43, .20, dk, (0, 1.571, 0), 18)
            if wreck: b.cyl((s*.80, y, .24), .24, .24, rust(), (0, 1.571, 0), 12)
            else: wheel(b, s*.80, y, .335, .22)
        for y in (-.62, .32, 1.02): b.box((s*.885, y, .62+z), (.012, .018, .5), dk)
        for y in (.18, .90): b.box((s*.895, y, .80+z), (.02, .16, .03), chrome)
        b.box((s*.60, -2.165, .62+z), (.34, .07, .13), dk if wreck else flat('lamp', '#efe6c6', .1)); b.box((s*.64, 2.17, .74+z), (.28, .06, .14), rust() if wreck else flat('piloto', '#9c1f18', .1)); 
        if not wreck: b.box((s*.93, -.52, .96), (.16, .09, .11), m, bevel=.03)
    b.box((0, -2.20, .43+z), (1.45, .12, .14), dk, bevel=.03); b.box((0, 2.20, .47+z), (1.45, .12, .15), dk, bevel=.03); b.box((0, -2.18, .60+z), (.74, .06, .11), dk); b.box((0, 2.235, .62), (.42, .02, .11), flat('matr', '#d8d3c2', .1))
    if wreck: b.box((.1, -1.05, 1.18), (1.45, 1.05, .05), rust(), (.85, .06, .05)); b.box((0, -1.45, .74), (.8, .6, .3), dk); [b.box((r.uniform(-1.4, 1.4), r.uniform(-2.4, 2.4), .05), (r.uniform(.1, .5), r.uniform(.1, .3), .04), char(), (0, 0, r.uniform(0, 3))) for _ in range(9)]
    else:
        for s in (-1, 1): b.tube([(s*.5, -.86, .915), (s*.05, -.78, .95)], .012, dk, 4)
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
      'light': (lambda: [*technical(), *apc()], 2048, 7), 'heavy': (lambda: [*mlrs(), *tel()], 2048, 9), 'air': (lambda: [*plane(), *jets()], 1024, 34),
      'armor': (lambda: [*tank(), *bradley(), *paladin()], 2048, 9), 'helo': (lambda: [apache(), blackhawk(), rotor('rotor', 7.2, 4, .52), rotor('rotor_tail', 1.55, 4, .24, .14)], 2048, 17), 'defs': (lambda: [*cram(), claymore(), mound(), helipad()], 1024, 12),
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
