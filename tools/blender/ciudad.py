"""Ciudad por piezas: cada edificio es bajo + plantas repetidas + azotea, y al recibir daño pierde pisos de arriba abajo.
Uso: python ciudad.py torres1|torres2|torres3|urbano [p salida.png]"""
from lib import *
from buildings import plaster, concrete, brick, glass, dark, rust, metal, wood, char, burnt, rubble, rooftop
FH = 3.3   # altura de planta
def roofing():
    def f(n):
        c = n.mix(n.noise(.5, 9, .7), '#8b8880', '#5c5a55'); c = n.mix(n.ramp(n.noise(.3, 7, .7, n.scale(n.pos, 1, (3, 8, 1))), [(.48, (0, 0, 0)), (.6, (.8, .8, .8))]), c, '#403d39')
        c = n.mix(n.math('MULTIPLY', n.ramp(n.voronoi(.35, feature='DISTANCE_TO_EDGE'), [(0, (1, 1, 1)), (.02, (0, 0, 0))]), .6), c, '#2a2725'); return n.finish(c, ao=2.0, dust=.15, dust_col='#9a9284')
    return mat('roof_c', f)

class Paño:
    """Malla de caras sueltas con orientación explícita: solo lo que se ve, para que cientos de plantas sean baratas."""
    def __init__(self): self.v = []; self.f = []; self.m = []; self.ms = []
    def quad(self, M, p, m):
        if m not in self.ms: self.ms.append(m)
        k = len(self.v); self.v += [tuple(M @ Vector(q)) for q in p]; self.f.append((k, k+1, k+2, k+3)); self.m.append(self.ms.index(m))
    def rect(self, M, x0, x1, z0, z1, y, m):
        """Cara que mira hacia -y."""
        if x1-x0 > .001 and z1-z0 > .001: self.quad(M, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m)
    def top(self, M, x0, x1, y0, y1, z, m): self.quad(M, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
    def bot(self, M, x0, x1, y0, y1, z, m): self.quad(M, [(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)], m)
    def side(self, M, x, y0, y1, z0, z1, m, s): p = [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)]; self.quad(M, p if s > 0 else p[::-1], m)
    def bloque(self, M, x0, x1, y0, y1, z0, z1, m, sin=''):
        """Caja apoyada en la pared: frente, techo, suelo y costados."""
        self.rect(M, x0, x1, z0, z1, y0, m); self.top(M, x0, x1, y0, y1, z1, m)
        if 'b' not in sin: self.bot(M, x0, x1, y0, y1, z0, m)
        self.side(M, x1, y0, y1, z0, z1, m, 1); self.side(M, x0, y0, y1, z0, z1, m, -1)
    def hueco(self, M, x0, x1, z0, z1, a, b, c, d, m, fondo, hondo=.22, marco=None):
        """Paño x0..x1, z0..z1 con un hueco a..b, c..d hundido."""
        self.rect(M, x0, a, z0, z1, 0, m); self.rect(M, b, x1, z0, z1, 0, m); self.rect(M, a, b, z0, c, 0, m); self.rect(M, a, b, d, z1, 0, m)
        j = marco or m; self.side(M, a, 0, hondo, c, d, j, 1); self.side(M, b, 0, hondo, c, d, j, -1); self.top(M, a, b, 0, hondo, c, j); self.bot(M, a, b, 0, hondo, d, j)
        if fondo: self.rect(M, a, b, c, d, hondo, fondo)
    def obj(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f)
        for m in self.ms: me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def caras(W, D):
    """Las cuatro fachadas: matriz, longitud y si es la principal."""
    R = lambda a, d: Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -d, 0))
    return [(R(0, D/2), W, 0), (R(math.pi/2, W/2), D, 1), (R(math.pi, D/2), W, 2), (R(-math.pi/2, W/2), D, 3)]
def unir(p, b, name):
    o = p.obj(name); parts = [o] + b.parts; b.parts = []; r = join(parts, name) if len(parts) > 1 else o; r.name = name; r.data.name = name; return r

# ---------- estilos ----------
EST = {
  # nombre: ancho, fondo, vano, pared, zócalo, tipo de hueco
  'res': (18, 12, 3.0, lambda: brick('lad_r', '#8d4a34', '#6f3525', '#a08d7a', 1.0), 'ventana'),
  'esq': (13, 13, 3.25, lambda: plaster('yeso_c', '#cbb994', '#a08c69', '#8d6b48'), 'clasica'),
  'pan': (28, 12, 3.5, lambda: plaster('panel_g', '#a7a49b', '#7f7b72', '#c9c3b4'), 'panel'),
  'ofi': (22, 14, 2.75, lambda: concrete('horm_o', '#a8a296', '#7a746a'), 'corrida'),
  'vid': (18, 18, 2.25, lambda: flat('muro_c', '#3a4650', .2, 2, .1, '#20272d'), 'cristal'),
}
def tela(r): return flat('tela', r.choice(['#a8443a', '#4a6a8f', '#cfc6b2', '#6f7f4a']), .2)

def planta(name, est, seed, v=0):
    W, D, vano, wm, tipo = EST[est]; p = Paño(); b = Build(name, seed); r = b.r; m = wm(); gl, dk = glass(), dark(); tr = concrete('trim2', '#b3a999', '#857b6c')
    for M, L, c in caras(W, D):
        n = max(2, round(L/vano)); w = L/n
        for i in range(n):
            x0, x1 = -L/2+i*w, -L/2+(i+1)*w; cx = (x0+x1)/2; rota = r.random() < .22; f = dk if rota else gl
            if tipo == 'cristal':
                p.rect(M, x0, x1, 0, .35, 0, m); p.rect(M, x0, x1, FH-.25, FH, 0, m)
                if rota: p.hueco(M, x0, x1, .35, FH-.25, x0+.08, x1-.08, .35, FH-.25, m, dk, .5)
                else: p.rect(M, x0, x1, .35, FH-.25, .03, gl)
                p.bloque(M, x0-.05, x0+.05, -.12, 0, 0, FH, tr, 'b'); p.bloque(M, x0, x1, -.05, 0, 1.75, 1.83, tr, 'b')
                if r.random() < .2: p.rect(M, x0+.1, x1-.1, 2.0, FH-.3, .02, flat('estor', '#c9c0ab', .15))
            elif tipo == 'corrida':
                p.hueco(M, x0, x1, 0, FH, x0+.12, x1-.12, 1.0, 2.75, m, f, .3); p.bloque(M, x0-.14, x0+.14, -.22, 0, 0, FH, tr, 'b')
                p.rect(M, cx-.03, cx+.03, 1.0, 2.75, .27, tr)
                if r.random() < .3: p.rect(M, x0+.14, x1-.14, r.uniform(1.5, 2.2), 2.75, .26, flat('estor', '#c9c0ab', .15))
                if r.random() < .16: p.bloque(M, cx-.45, cx+.45, -.45, 0, .25, .85, metal('#b8b4aa'))
            else:
                ww, z0, z1 = {'ventana': (1.3, .85, 2.45), 'clasica': (1.15, .55, 2.65), 'panel': (1.7, .9, 2.35)}[tipo]
                ciego = c % 2 and r.random() < .35
                if ciego: p.rect(M, x0, x1, 0, FH, 0, m); continue
                p.hueco(M, x0, x1, 0, FH, cx-ww/2, cx+ww/2, z0, z1, m, f, .24, tr)
                p.bloque(M, cx-ww/2-.1, cx+ww/2+.1, -.12, 0, z0-.12, z0, tr)
                if not rota: p.rect(M, cx-.03, cx+.03, z0, z1, .2, tr)
                if tipo == 'clasica': p.bloque(M, cx-ww/2-.15, cx+ww/2+.15, -.16, 0, z1+.08, z1+.28, tr)
                k = r.random()
                if k < .14: p.rect(M, cx-ww/2, cx, z0, z1, -.03, wood())
                elif k < .24: p.bloque(M, cx-.4, cx+.4, -.42, 0, z0-.72, z0-.2, metal('#b8b4aa'))
                elif k < .36 and tipo != 'clasica': p.rect(M, cx-ww/2, cx+ww/2, z0+.5, z1, .19, tela(r))
                balc = {'ventana': .5, 'clasica': .3, 'panel': .42}[tipo]
                if c in (0, 2) and (i+v) % 2 == 0 and r.random() < balc+.25:
                    a, z = x0+.3, x1-.3; p.bloque(M, a, z, -1.15, 0, -.02, .14, tr); u = m if tipo == 'panel' else rust()
                    if tipo == 'panel' or r.random() < .4: p.rect(M, a, z, .14, 1.0, -1.15, u); p.side(M, z, -1.15, 0, .14, 1.0, u, 1); p.side(M, a, -1.15, 0, .14, 1.0, u, -1); p.rect(M @ Matrix.Translation((0, -1.08, 0)) @ Matrix.Rotation(math.pi, 4, 'Z'), -z, -a, .14, 1.0, 0, u)
                    else:
                        p.bloque(M, a, z, -1.15, -1.09, .95, 1.02, u)
                        for t in range(6): x = a+t*(z-a-.04)/5; p.rect(M, x, x+.05, .14, .95, -1.15, u); p.rect(M @ Matrix.Translation((0, -1.14, 0)) @ Matrix.Rotation(math.pi, 4, 'Z'), -x-.05, -x, .14, .95, 0, u)
                    if r.random() < .3: p.rect(M, a+.2, a+1.1, .25, 1.05, -1.18, tela(r))
        if tipo != 'cristal': p.bloque(M, -L/2-.08, L/2+.08, -.12, 0, FH-.16, FH, tr)
        if tipo == 'panel':
            for i in range(n+1): x = -L/2+i*w; p.rect(M, max(-L/2, x-.04), min(L/2, x+.04), 0, FH-.16, -.012, dk)
    return unir(p, b, name)

def bajo(name, est, seed):
    """Planta baja con escaparates, persianas, toldos y portal. Mide 4 m."""
    W, D, vano, wm, tipo = EST[est]; H = 4.0; p = Paño(); b = Build(name, seed); r = b.r; m = wm(); gl, dk = glass(), dark(); tr = concrete('trim2', '#b3a999', '#857b6c'); per = flat('persiana', '#7d7a72', .3, 3, .3, '#5a3520')
    for M, L, c in caras(W, D):
        n = max(2, round(L/(vano*1.35))); w = L/n
        for i in range(n):
            x0, x1 = -L/2+i*w, -L/2+(i+1)*w; cx = (x0+x1)/2; portal = c in (0, 2) and i == n//2; k = r.random()
            if portal: p.hueco(M, x0, x1, 0, H, cx-.95, cx+.95, 0, 2.7, m, dk, .8, tr); p.bloque(M, cx-1.4, cx+1.4, -1.0, 0, 2.85, 3.02, tr); continue
            if c % 2 and k < .4: p.rect(M, x0, x1, 0, H, 0, m); continue
            a, z = x0+.3, x1-.3; p.hueco(M, x0, x1, 0, H, a, z, .35, 3.0, m, per if k < .55 else dk if k < .78 else gl, .22 if k < .55 else .4, tr)
            if k >= .78: [p.rect(M, x-.03, x+.03, .35, 3.0, .36, tr) for x in (a+(z-a)/3, a+2*(z-a)/3)]
            if c in (0, 2) and r.random() < .5:
                t = flat('toldo', r.choice(['#8d3a30', '#3c5a78', '#66713f', '#b08c4a']), .3, 3, .2); p.quad(M, [(a-.1, -1.25, 2.55), (z+.1, -1.25, 2.55), (z+.1, 0, 3.15), (a-.1, 0, 3.15)], t); p.rect(M, a-.1, z+.1, 2.3, 2.55, -1.25, t)
            elif c in (0, 2) and r.random() < .7: p.bloque(M, a, z, -.14, 0, 3.12, 3.7, flat('rotulo', r.choice(['#5a2f2a', '#24414f', '#3b3b3b', '#7a6231', '#2f4a35']), .25, 3, .1))
        p.bloque(M, -L/2-.12, L/2+.12, -.2, 0, H-.2, H, tr); p.bloque(M, -L/2-.06, L/2+.06, -.08, 0, 0, .3, concrete())
    return unir(p, b, name)

def azotea(name, est, seed):
    """Remate: forjado, peto y trastos. Se apoya sobre la última planta."""
    W, D, vano, wm, tipo = EST[est]; b = Build(name, seed); m = wm(); tr = concrete('trim2', '#b3a999', '#857b6c'); r = b.r
    b.box((0, 0, .06), (W, D, .14), roofing())
    for sx, sy, px, py in ((W+.24, .26, 0, D/2), (W+.24, .26, 0, -D/2), (.26, D+.24, W/2, 0), (.26, D+.24, -W/2, 0)):
        b.box((px, py, .5), (sx, sy, 1.0), m); b.box((px, py, 1.03), (sx+.12, sy+.12, .1), tr)
    if est == 'esq': b.box((0, 0, 1.6), (5, 5, 3.0), m); b.box((0, 0, 3.2), (5.6, 5.6, .25), tr); b.cyl((0, 0, 4.0), 2.6, 1.5, flat('cobre', '#5f8a78', .3, 2, .2), seg=12, r2=.3, smooth=False)
    else: b.box((-W*.2, 0, 1.3), (3.6, 4.0, 2.4), m); b.box((-W*.2, 0, 2.55), (4.0, 4.4, .18), tr); b.box((-W*.2, -2.02, 1.1), (1, .08, 1.9), dark())
    if est in ('ofi', 'vid'):
        for i in range(3): b.box((W*.2, -D*.25+i*D*.24, .75), (3.2, 1.8, 1.3), metal('#a9a69c'), bevel=.06); b.cyl((W*.2, -D*.25+i*D*.24, 1.45), .6, .12, dark(), seg=12)
    if est == 'vid': b.tube([(-W*.35, D*.3, 0), (-W*.35, D*.3, 7)], .07, rust(), 5, .03); [b.box((-W*.35, D*.3, z), (.9, .05, .05), rust()) for z in (3.5, 4.6, 5.6)]
    rooftop(b, W*.9, D*.9, .12, 4)
    return b.join()

def rota(name, est, seed):
    """Lo que queda arriba cuando caen pisos: muros dentados, forjado partido y ferralla. Sustituye a la azotea."""
    W, D, vano, wm, tipo = EST[est]; b = Build(name, seed); m = burnt(wm(), wm().name); c = burnt(concrete(), 'con'); r = b.r; so = r.uniform(0, 50)
    b.box((0, 0, .02), (W-.1, D-.1, .16), c)
    for M, L, k in caras(W, D):
        n = int(L/1.1)
        for i in range(n):
            h = max(0, 2.1*noise.noise(Vector((i*.42+so, k*7.3, 0)))+.75+r.uniform(-.25, .25))
            if h > .15: b.box(M @ Vector((-L/2+(i+.5)*L/n, .15, h/2)), (L/n+.02, .3, h), m, (0, 0, M.to_euler().z), jitter=.07)
    rubble_n = int(W*D/6)
    for i in range(rubble_n):
        x, y = r.uniform(-W/2+.8, W/2-.8), r.uniform(-D/2+.8, D/2-.8); s = r.uniform(.3, 1.2); b.box((x, y, .1+s*.2), (s, s*r.uniform(.5, 1), s*.5), r.choice([c, m, concrete()]), (r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(0, 6)), jitter=s*.12)
    for i in range(3): x, y = r.uniform(-W*.3, W*.3), r.uniform(-D*.3, D*.3); b.box((x, y, .9), (r.uniform(2.5, 4.5), r.uniform(2, 3.5), .2), c, (r.uniform(-.5, .5), r.uniform(.2, .6), r.uniform(0, 3)), jitter=.12)
    for i in range(12): x, y = r.uniform(-W/2, W/2), r.choice([-1, 1])*D*.47; b.tube([(x, y, .3), (x+r.uniform(-.3, .3), y, 1.1), (x+r.uniform(-.8, .8), y+r.uniform(-.6, .6), r.uniform(1.1, 2.1))], .035, rust(), 4)
    return b.join()

def escombro(name, w, d, seed, mk):
    b = Build(name, seed); m = mk(); rubble(b, w, d, 3.0, [burnt(concrete(), 'con'), burnt(m, m.name), concrete(), m], 210, 1.05); r = b.r
    for sx in (-1, 1):
        for i in range(3): x = sx*(w/2-1.2-i*1.1); h = 3.4-i*1.0+r.uniform(-.3, .3); b.box((x, -d/2+.3, h/2), (1.1, .3, h), burnt(m, m.name), jitter=.1)
    return b.join()

# ---------- calle ----------
def autobus():
    b = Build('bus', 60); a = flat('bus_c', '#b8452f', .3, 1.2, .4, '#4a2a1c'); w = flat('bus_b', '#cfc7b6', .3, 1.5, .4); gl, dk = glass(), dark()
    b.box((0, 0, .95), (2.5, 11, .9), a, bevel=.08); b.box((0, 0, 2.05), (2.46, 10.9, 1.3), gl); b.box((0, 0, 2.95), (2.5, 11, .55), w, bevel=.1)
    for y in (-5.3, -3.2, -1.1, 1.0, 3.1, 5.3): b.box((0, y, 2.05), (2.5, .16, 1.32), w)
    for x in (-1.1, 1.1):
        for y in (-3.6, 3.3): b.cyl((x, y, .5), .5, .3, dk, (0, 1.571, 0), 14); b.cyl((x*1.12, y, .5), .22, .1, metal(), (0, 1.571, 0), 8)
    b.box((1.27, -4.3, 1.55), (.05, 1.1, 2.1), dk); b.box((0, -5.52, 1.0), (2.2, .06, .35), metal()); b.box((.3, 2, 3.3), (1.4, 2.2, .25), metal('#a9a69c')); return b.join()
def jersey(n=2):
    b = Build('jersey', 61); c = concrete()
    b.poly([(x, y, z) for x in (-1.95, 1.95) for y, z in ((-.32, 0), (-.32, .12), (-.12, .4), (-.09, .95), (.09, .95), (.12, .4), (.32, .12), (.32, 0))], [(i, (i+1) % 8, 8+(i+1) % 8, 8+i) for i in range(8)]+[tuple(range(8))[::-1], tuple(range(8, 16))], c)
    for i in range(4): b.box((-1.3+i*.87, -.125, .72), (.4, .03, .16), flat('raya', '#c9a03a' if i % 2 else '#a83c2c', .2), (0, 0, 0))
    return b.join()
def semaforo():
    b = Build('semaforo', 62); m = metal('#4b4d4c'); b.cyl((0, 0, .1), .22, .2, concrete(), seg=8); b.tube([(0, 0, 0), (0, 0, 5.2), (0, -3.4, 5.5)], .08, m, 6)
    for y, z in ((-3.2, 4.95), (-.02, 3.1)): b.box((0 if y < -1 else .2, y, z), (.32, .3, .95), dark(), bevel=.03); [b.cyl((0 if y < -1 else .2, y-.17, z+k*.3), .1, .04, flat('luz', q, .1, 3, 0), (1.571, 0, 0), 8) for k, q in ((1, '#7a2a22'), (0, '#7a6228'), (-1, '#2f6a3c'))]
    return b.join()
def contenedor():
    b = Build('basura', 63); m = flat('verde', '#3e5a42', .3, 2, .3, '#4a2a1c'); b.box((0, 0, .75), (1.9, 1.1, 1.1), m, bevel=.05, taper=(1.08, 1.12)); b.box((0, .05, 1.38), (2.1, 1.3, .12), dark(), (.08, 0, 0))
    [b.cyl((x, y, .12), .12, .1, dark(), (0, 1.571, 0), 8) for x in (-.8, .8) for y in (-.4, .4)]; r = b.r
    for i in range(4): b.sph((r.uniform(-1.6, 1.6), -.95+r.uniform(-.2, .2), .28), .35, dark(), (1, .9, .8), 1, rough=.3)
    return b.join()
def gasolinera():
    b = Build('gasolinera', 64); w = flat('bus_b', '#cfc7b6', .3, 1.5, .4); a = flat('rojo', '#a83c2c', .25, 1.5, .3); gl = glass()
    for x in (-5, 5):
        for y in (-5.5, -1.5): b.box((x*.75, y, 2.4), (.4, .4, 4.8), w)
    b.box((0, -3.5, 5.0), (12, 7, .5), w, bevel=.05); [b.box((0, y, 5.05), (12.1, .1, .36), a) for y in (-7.03, .03)]; b.box((0, -3.5, 5.28), (11.6, 6.6, .1), roofing())
    for x in (-2.6, 2.6): b.box((x, -3.5, .12), (1.2, 4.6, .24), concrete()); [b.box((x, y, 1.05), (.7, .5, 1.7), a if i else w, bevel=.05) for i, y in enumerate((-4.8, -2.4))]
    b.box((0, 3.6, 1.8), (11, 5.0, 3.6), w); b.box((0, 1.08, 1.55), (8.6, .06, 2.1), gl); b.box((0, 1.0, 3.2), (11.1, .3, .7), a); b.box((0, 3.6, 3.7), (11.3, 5.3, .2), roofing()); rooftop(b, 8, 3.5, 3.8, 3); return b.join()
def señal():
    b = Build('panel', 65); m = metal('#6d6f70'); [b.tube([(x, 0, 0), (x, 0, 6.4)], .11, m, 6) for x in (-2.6, 2.6)]; b.box((0, -.12, 5.1), (6.4, .1, 2.5), flat('azul', '#23466b', .2, 1, .15, '#152a40')); w = flat('blanco', '#d8d2c4', .15, 2, .1)
    for z, l in ((5.8, 3.6), (5.1, 4.4), (4.45, 2.8)): b.box((-3.0+l/2+.3, -.19, z), (l, .03, .3), w)
    [b.box((0, -.19, z), (6.2, .02, .06), w) for z in (3.95, 6.25)]; [b.box((x, -.19, 5.1), (.06, .02, 2.3), w) for x in (-3.08, 3.08)]; b.poly([(2.2, -.2, 4.8), (2.8, -.2, 4.8), (2.5, -.2, 5.5)], [(0, 1, 2)], w); return b.join()
def valla():
    """Puesto sanitario de la cuarentena: carpa blanca con camillas."""
    b = Build('cuarentena', 66); w = flat('lona', '#d2cdbf', .25, 1.2, .3, '#8b7a5c'); r = b.r; b.sheet(lambda u, v: ((u-.5)*8, (v-.5)*11, 3.6-2.2*abs(2*u-1)**1.6), 10, 6, w); [b.box((x, 0, .75), (.08, 11, 1.5), w) for x in (-3.98, 3.98)]
    b.box((0, -5.5, 2.0), (3.0, .05, .6), flat('rojo', '#a83c2c', .25, 1.5, .3)); [b.tube([(x, y, 0), (x, y, 1.5)], .05, metal(), 5) for x in (-4, 4) for y in (-5.5, 0, 5.5)]
    for i in range(3): b.box((-5.6, -3+i*2.6, .5), (.9, 2.0, .12), w); [b.tube([(-5.6+x, -3+i*2.6+y, 0), (-5.6+x, -3+i*2.6+y, .5)], .03, metal(), 4) for x in (-.4, .4) for y in (-.9, .9)]
    return b.join()
def quiosco():
    b = Build('quiosco', 67); m = flat('verde', '#3e5a42', .3, 2, .3, '#4a2a1c'); b.cyl((0, 0, 1.3), 1.5, 2.6, m, seg=8, smooth=False); b.cyl((0, 0, 2.95), 2.0, .7, flat('cobre', '#5f8a78', .3, 2, .2), seg=8, r2=.25, smooth=False); b.box((0, -1.42, 1.5), (1.7, .12, 1.1), dark()); b.box((0, -1.65, .95), (1.9, .5, .08), wood()); return b.join()
def fuente():
    b = Build('fuente', 68); c = concrete('piedra', '#b0a794', '#7d7565'); b.cyl((0, 0, .3), 4.4, .6, c, seg=20); b.cyl((0, 0, .62), 4.0, .06, flat('agua_s', '#3c4a3a', .25, 1.2, 0), seg=20); b.cyl((0, 0, 1.4), .6, 1.8, c, seg=10); b.cyl((0, 0, 2.3), 1.7, .3, c, seg=14, r2=1.9); b.cyl((0, 0, 3.0), .35, 1.4, c, seg=8); b.sph((0, 0, 4.0), .5, c); return b.join()

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    kit = lambda e, s: [bajo(e+'_bajo', e, s), planta(e+'_p1', e, s+1, 0), planta(e+'_p2', e, s+2, 1), azotea(e+'_techo', e, s+3), rota(e+'_rota', e, s+4)]
    G = {'torres1': (lambda: kit('res', 100)+kit('esq', 110), 2048, 24), 'torres2': (lambda: kit('pan', 120)+[escombro('escombro_1', 17, 12, 150, EST['res'][3])], 2048, 34),
         'torres3': (lambda: kit('ofi', 130)+kit('vid', 140)+[escombro('escombro_2', 19, 14, 151, EST['ofi'][3])], 2048, 28),
         'urbano': (lambda: [autobus(), jersey(), semaforo(), contenedor(), gasolinera(), señal(), valla(), quiosco(), fuente()], 1536, 14)}
    fn, size, sp = G[which]; obs = list(fn())
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(concrete('acera', '#77736b', '#5c5851'))
        if which == 'urbano':
            for i, o in enumerate(obs): o.location = ((i % 3)*12+(i//3)*9, (i % 3)*12-(i//3)*9, 0)
            preview(sys.argv[3], (1400, 900), 52, (21, 3, 2), 10)
        else:
            D = {o.name: o for o in obs}; x = 0
            for e in dict.fromkeys(o.name.split('_')[0] for o in obs if o.name.split('_')[0] in EST):
                for j, (top, n) in enumerate((('techo', 4), ('rota', 2))):
                    z = 0; W, Dp = EST[e][:2]
                    for part in ['bajo']+['p1', 'p2', 'p1', 'p2'][:n]+[top]:
                        o = D[f'{e}_{part}']; c = bpy.data.objects.new('c', o.data); bpy.context.collection.objects.link(c); c.location = (x, x*.35-j*1, z); z += 4 if part == 'bajo' else FH
                    x += W+5
            for o in obs:
                if o.name.startswith('escombro'): o.location = (x, x*.35, 0); x += 20
                else: o.location = (0, 0, -500)
            preview(sys.argv[3], (1500, 900), x*.98, (x*.45, x*.16, 8), 10)
    else: bake(obs, which, size, 6, spread=sp*1.5)
