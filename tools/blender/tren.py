"""El tren: locomotora, vagones, diez blindajes, vía y estación. Morro hacia -Y. Se hornea en cuatro atlas: tren, vagones, blindajes y linea."""
from lib import *
from buildings import *
from usarmy import carc, extr, slab, lamp_, lens, antenna, jerry, pack, ammo, ocp, ruck, TAN, GRN, NATO
from buildings import bags as _bags

L, W, S, T = 11.0, 1.45, 1.22, 3.50      # largo, media anchura, suelo y techo
H = math.pi/2
VERDE = lambda: carc('carc_tren', '#4f5a45', chip='#8d917c', dust=.35, grime='#1f1b14')
ROJO = lambda: carc('rojo_tren', '#7c3427', chip='#b58a72', dust=.35, grime='#1f1512')
AZUL = lambda: carc('azul_tren', '#3f5566', chip='#8f9aa0', dust=.35, grime='#171b1f')
OCRE = lambda: carc('amar_tren', '#a3803c', chip='#cdb888', dust=.35, grime='#2a1f12')
BLANCO = lambda: carc('blanco_tren', '#c9c6b8', chip='#8d8a7c', dust=.4, grime='#4a4132')
GRISM = lambda: carc('gris_tren', '#5b6063', chip='#9ea3a4', dust=.35, grime='#1b1d1e')
def acero(): return flat('hierrot', '#4a4643', .3, 5, .35, '#2a1c14')
def carril(): return flat('acerov', '#8c8a86', .2, 6, .1, '#5a4436')
def luzT(c='#ffd890'): return flat('luzT', c, .05, 3, 0, ao=.05)
def verdura(c='#5f8a35'): return flat('verdura', c, .45, 6, 0, '#2c471a')
def rejilla(b, c, s, m=None, n=6, eje='y'):
    """Persiana de lamas sobre una cara lateral."""
    b.box(c, s, dark())
    for i in range(n): z = c[2]-s[2]/2+(i+.5)*s[2]/n; b.box((c[0], c[1], z), (s[0]+.05, s[1]*.94, s[2]/n*.42), m or GRISM(), (0, 0, 0))

def bogie(b, y, n=2):
    ac, dk = acero(), dark(); p = 1.75 if n == 2 else 1.5
    for s in (-1, 1): b.box((s*.93, y, .58), (.16, p*(n-1)+1.1, .26), ac, bevel=.03); b.box((s*.96, y, .80), (.2, .9, .2), ac, bevel=.03); [b.cyl((s*.98, y+k*.22, .70), .09, .3, dk, seg=8) for k in (-1, 0, 1)]
    for i in range(n):
        Y = y+(i-(n-1)/2)*p; b.cyl((0, Y, .46), .07, 1.9, ac, (0, H, 0), 8)
        for s in (-1, 1): b.cyl((s*.74, Y, .46), .46, .13, ac, (0, H, 0), 20); b.cyl((s*.815, Y, .46), .36, .02, carril(), (0, H, 0), 20); b.cyl((s*.67, Y, .46), .50, .04, carril(), (0, H, 0), 20); b.box((s*1.0, Y, .46), (.2, .3, .3), dk, bevel=.03)

def bajos(b, l=L, m=None):
    """Bastidor, topes, enganche, depósitos de aire y estribos."""
    ac, dk, m = acero(), dark(), m or GRISM()
    b.box((0, 0, 1.04), (2.5, l-.2, .26), ac, bevel=.02)
    for s in (-1, 1):
        b.box((s*1.36, 0, 1.06), (.12, l-.1, .32), m, bevel=.02); b.box((0, s*(l/2-.06), 1.02), (2.8, .14, .44), m, bevel=.03)
        for x in (-.85, .85): b.cyl((x, s*(l/2+.16), 1.0), .07, .34, ac, (H, 0, 0), 8); b.cyl((x, s*(l/2+.33), 1.0), .20, .05, ac, (H, 0, 0), 14)
        b.box((0, s*(l/2+.24), .92), (.20, .56, .24), ac, bevel=.03); b.tube([(.3, s*(l/2), .9), (.34, s*(l/2+.26), .62), (.3, s*(l/2+.5), .86)], .035, dk, 6)
        for y in (-l/2+.32, l/2-.32): [b.box((s*1.42, y, z), (.1, .42, .04), ac) for z in (.42, .72)]; [b.box((s*1.42, y+k*.2, .72), (.05, .04, .66), ac) for k in (-1, 1)]
    b.cyl((-.55, 0, .74), .22, 1.6, dk, (H, 0, 0), 12); b.cyl((.5, .3, .76), .17, 1.1, m, (H, 0, 0), 12); b.box((.55, -.9, .74), (.6, .8, .4), m, bevel=.03); b.tube([(s, 0, .9) if 0 else (0, s*4, .86) for s in (-1, 1)], .03, dk, 5)

def suelo(b, l=L, m=None):
    r = b.r; [b.box((0, -l/2+.12+(i+.5)*(l-.24)/30, S-.02), (2.72, (l-.24)/30-.02, .07), m or wood(), (0, r.uniform(-.004, .004), r.uniform(-.004, .004))) for i in range(30)]

def barandilla(b, x0, y0, x1, y1, z, h=.95, n=4, m=None):
    m = m or acero(); [b.tube([(x0+(x1-x0)*i/n, y0+(y1-y0)*i/n, z), (x0+(x1-x0)*i/n, y0+(y1-y0)*i/n, z+h)], .022, m, 5) for i in range(n+1)]; [b.tube([(x0, y0, z+h*k), (x1, y1, z+h*k)], .022, m, 5) for k in (.5, 1)]

def caja(b, m, y0=-L/2+.45, y1=L/2-.45, z1=T, puertas=(0,), ventanas=(), azotea=True, w=W, nerv=True):
    """Caja cerrada de vagón con nervios, puertas correderas, ventanas y azotea por la que se camina."""
    dk, gl, ac = dark(), glass(), acero(); b.box((0, (y0+y1)/2, (S+z1)/2), (w*2-.06, y1-y0, z1-S), m, bevel=.05)
    if nerv:
        n = int((y1-y0)/.95)
        for i in range(n+1):
            y = y0+.08+(y1-y0-.16)*i/n
            if any(abs(y-p) < .98 for p in puertas) or any(abs(y-v) < .62 for v in ventanas): continue
            for s in (-1, 1): b.box((s*(w-.01), y, (S+z1)/2), (.09, .10, z1-S-.12), m, bevel=.015)
    for s in (-1, 1):
        b.box((s*(w-.01), (y0+y1)/2, S+.10), (.11, y1-y0, .16), m, bevel=.02); b.box((s*(w-.01), (y0+y1)/2, z1-.08), (.13, y1-y0+.06, .16), m, bevel=.02)
        for p in puertas: b.box((s*(w+.03), p, (S+z1)/2-.02), (.09, 1.7, z1-S-.34), m, bevel=.02); [b.box((s*(w+.085), p+k, (S+z1)/2-.02), (.03, .07, z1-S-.5), m) for k in (-.55, 0, .55)]; b.box((s*(w+.10), p-.72, S+1.0), (.05, .08, .34), dk); b.box((s*(w+.06), p, z1-.17), (.10, 3.1, .07), ac); b.box((s*(w+.06), p, S+.10), (.10, 1.9, .06), ac)
        for v in ventanas: b.box((s*(w-.0), v, S+1.42), (.08, .96, .74), dk, bevel=.02); b.box((s*(w+.025), v, S+1.42), (.05, .80, .58), gl); b.box((s*(w+.055), v, S+1.42), (.03, .04, .60), m); b.box((s*(w+.05), v, S+1.02), (.12, 1.0, .05), m)
    for s, y in ((-1, y0), (1, y1)):
        b.box((0, y+s*.02, S+.98), (.86, .07, 1.92), m, bevel=.02); b.box((0, y+s*.055, S+1.45), (.42, .04, .4), gl); b.box((.33, y+s*.07, S+.95), (.05, .05, .2), dk); [b.box((-1.05, y+s*.05, S+.2+i*.3), (.4, .04, .04), ac) for i in range(8)]
    if azotea: techo(b, y0, y1, z1, m)

def techo(b, y0, y1, z1, m):
    """Azotea con pasarela y un borde bajo de protección."""
    r = b.r; b.box((0, (y0+y1)/2, z1+.04), (W*2+.04, y1-y0+.1, .10), m, bevel=.03)
    for s in (-1, 1): [b.box((s*.42, y0+.3+i*(y1-y0-.6)/8, z1+.10), (.62, (y1-y0-.6)/8-.05, .04), wood(), (0, 0, r.uniform(-.01, .01))) for i in range(9)]
    for s in (-1, 1): [b.box((s*(W-.04), y0+(i+.5)*(y1-y0)/6, z1+.30), (.06, (y1-y0)/6-.08, .44), m, (0, s*.06, 0), .015) for i in range(6)]

def cuerpo(name, seed, l=L, bm=None): b = Build(name, seed); bajos(b, l, bm); [bogie(b, y) for y in (-l/2+2.0, l/2-2.0)]; return b

# ---------- locomotora ----------
def loco():
    b = Build('tr_loco', 1); m, dk, gl, ac = VERDE(), dark(), glass(), acero(); l = 14.4; bajos(b, l, m); [bogie(b, y, 3) for y in (-4.4, 4.4)]
    b.box((0, 0, .72), (2.3, 3.4, .66), m, bevel=.08); [b.box((s*1.16, 0, .72), (.06, 2.9, .4), dk) for s in (-1, 1)]                                   # depósito
    suelo(b, l, flat('chapat', '#4f5350', .25, 5, .3))
    b.box((0, -5.0, 1.98), (1.9, 3.1, 1.5), m, bevel=.10); b.box((0, -6.58, 1.92), (1.5, .16, 1.2), m, bevel=.06); rejilla(b, (0, -6.68, 1.72), (1.1, .06, .6), m, 5)   # morro corto
    caja(b, m, -3.5, -.9, 3.95, puertas=(), ventanas=(-2.75, -1.65), azotea=False, w=1.47, nerv=False)                                                     # cabina
    b.box((0, -2.2, 4.0), (3.1, 3.0, .12), m, bevel=.05); [b.box((s*.68, -3.53, 3.18), (1.0, .06, .66), gl) for s in (-1, 1)]; [b.box((s*.68, -3.56, 3.18), (.05, .05, .7), m) for s in (-1, 1)]; b.box((0, -3.62, 3.62), (2.8, .3, .06), m, (.25, 0, 0))
    b.box((0, 3.0, 2.22), (1.95, 7.6, 1.98), m, bevel=.12); b.box((0, 3.0, 3.26), (1.5, 7.2, .2), m, bevel=.05)                                            # capó del motor
    for s in (-1, 1):
        for i, y in enumerate((-.1, 1.1, 2.3, 3.5)): b.box((s*.99, y+.2, 2.2), (.05, 1.0, 1.4), m, bevel=.015); b.box((s*1.02, y+.55, 2.2), (.04, .05, .2), dk)
        rejilla(b, (s*.985, 5.4, 2.35), (.05, 1.9, 1.3), m, 9); barandilla(b, s*1.38, -.7, s*1.38, 6.9, S, .95, 8); barandilla(b, s*1.38, -6.9, s*1.38, -3.7, S, .95, 4)
        b.cyl((s*.44, -6.72, 2.42), .19, .1, dk, (H, 0, 0), 16); b.cyl((s*.44, -6.76, 2.42), .155, .06, lamp_(), (H, 0, 0), 16); b.cyl((s*1.18, -7.2, 1.4), .11, .1, dk, (H, 0, 0), 12); b.cyl((s*1.18, -7.24, 1.4), .085, .05, lamp_(), (H, 0, 0), 12); b.box((s*1.18, 7.22, 1.4), (.18, .06, .14), lens())
        b.cyl((s*.62, -2.2, 4.2), .10, .7, ac, (H, 0, 0), 10, .16)                                                                                         # bocinas
    [b.cyl((0, y, 3.42), .52, .16, dk, seg=22) for y in (4.7, 6.0)]; [b.box((0, y, 3.51), (.98, .05, .03), ac, (0, 0, a)) for y in (4.7, 6.0) for a in (0, .8, 1.6, 2.4)]
    for y in (1.2, 2.3): b.box((0, y, 3.5), (.62, .42, .4), dk, bevel=.04); b.box((0, y, 3.72), (.42, .24, .1), char())
    b.box((0, -2.2, 4.16), (.7, .5, .22), dk, bevel=.04); b.cyl((0, -3.0, 4.2), .16, .24, lamp_(), seg=12); antenna(b, .9, -1.2, 4.05, 1.8); antenna(b, -.9, -1.4, 4.05, 1.2)
    franja = flat('franjas', '#c9a02c', .15, 5, .3); [b.box((x, -7.24, 1.03), (.16, .04, .42), franja, (0, .6, 0)) for x in (-1.05, -.7, -.35, .35, .7, 1.05)]
    # rastrillo
    for s in (-1, 1): slab(b, [(0, -8.1, .22), (s*1.45, -7.3, .22), (s*1.45, -7.25, .95), (0, -7.75, 1.05)], [(0, 1, 2, 3)], ac, .08); [b.tube([(s*(.15+i*.3), -8.02+i*.165, .24), (s*(.15+i*.3), -7.72+i*.1, 1.0)], .03, dk, 5) for i in range(5)]
    return b.join()

# ---------- vagones ----------
def tropa():
    b = cuerpo('tr_tropa', 2, bm=VERDE()); m = VERDE(); suelo(b); r = b.r
    for s in (-1, 1):
        for i in range(7): y = -4.6+i*1.533; b.box((s*1.40, y, S+.52), (.08, 1.46, 1.0), m, bevel=.015); b.box((s*1.36, y+.76, S+.6), (.1, .1, 1.2), acero()); (i % 2 == 0) and b.box((s*1.45, y, S+.72), (.04, .5, .12), dark())
        b.box((0, s*5.30, S+.45), (2.7, .08, .86), m, bevel=.015); _bags(b, [(s*1.08, -5.0, S), (s*1.08, 5.0, S)], 2)
    [b.box((x, y, S+.28), (.7, .9, .5), wood(), (0, 0, r.uniform(-.1, .1)), .02) for x, y in ((0, -1.2), (.1, 2.6))]; ammo(b, .2, -.3, S); ammo(b, -.2, -.35, S, .4); ammo(b, 0, 1.6, S, 1.2); pack(b, -.3, 3.4, S); pack(b, .3, -3.2, S); pack(b, .1, 3.8, S)
    [b.tube([(s*1.36, y, S+1.1), (s*1.36, y, S+2.35)], .03, acero(), 5) for s in (-1, 1) for y in (3.0, 5.2)]; b.sheet(lambda u, v: ((u-.5)*2.9, 2.9+v*2.4, S+2.35+.10*math.sin(v*7)*math.sin(math.pi*u)+.16*(1-abs(u-.5)*2)), 10, 8, ocp(), .03); return b.join()

def litera():
    b = cuerpo('tr_litera', 3, bm=GRISM()); m = NATO(); caja(b, m, puertas=(), ventanas=(-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9)); b.cyl((.9, 3.6, T+.45), .09, .9, dark(), seg=8); b.cyl((.9, 3.6, T+.95), .15, .12, rust(), seg=8)
    pack(b, -.7, 4.2, T+.1); pack(b, -.35, 4.3, T+.1); b.tube([(-1.2, -4.8, T+.1), (-1.2, -4.8, T+1.2)], .025, acero(), 5); b.tube([(-1.2, -1.6, T+.1), (-1.2, -1.6, T+1.2)], .025, acero(), 5); b.tube([(-1.2, -4.8, T+1.15), (-1.2, -3.2, T+1.05), (-1.2, -1.6, T+1.15)], .012, dark(), 4)
    for i, c in enumerate(('#8a4638', '#52647a', '#b3a88a', '#5c6b46')): b.sheet(lambda u, v, i=i: (-1.2+.03*math.sin(u*9+i), -4.5+i*.75+u*.55, T+1.08-v*.6), 5, 5, flat('ropat', c, .3, 6, .15), .02)
    return b.join()

def cocina():
    b = cuerpo('tr_cocina', 4, bm=GRISM()); m = OCRE(); caja(b, m, puertas=(-3.2,), ventanas=(.2, 1.5, 2.8, 4.1)); dk = dark()
    b.cyl((.6, 1.4, T+.7), .16, 1.3, rust(), seg=10); b.cyl((.6, 1.4, T+1.42), .27, .14, dk, seg=10, r2=.12); b.box((-.5, 2.6, T+.35), (.9, 1.3, .5), metal('#8a8d8c'), bevel=.05); b.cyl((-.5, 2.6, T+.64), .35, .08, dk, seg=14)
    b.sheet(lambda u, v: (1.46+u*1.2, .0+v*3.0, 3.15-u*.35-.05*math.sin(v*14)), 5, 12, canvas_('#a24b34'), .03); [b.tube([(2.62, y, 2.82), (1.5, y, 2.2)], .02, acero(), 5) for y in (.1, 2.9)]
    b.box((1.7, 1.5, 2.16), (.45, 2.7, .06), wood()); [b.cyl((1.68, .5+i*.45, 2.28), .11, .16, metal('#9a9c9a'), seg=10) for i in range(5)]; [b.cyl((x, 4.0+x*.2, T+.42), .28, .7, flat('azul_b', '#3b617c', .2, 5, .3), seg=12) for x in (-.6, .1)]; return b.join()

def huerto():
    b = cuerpo('tr_huerto', 5, bm=GRISM()); m = BLANCO(); suelo(b); gl = flat('cristalh', '#9cc0b4', .18, 1.6, .15, '#5c8276', ao=.4); r = b.r; tierra = flat('tierrah', '#4a3626', .4, 7, 0)
    for s in (-1, 1): b.box((s*1.36, 0, S+.42), (.12, 10.1, .84), m, bevel=.03)
    for i in range(9): y = -5+i*1.25; [b.tube([(s*1.36, y, S+.8), (s*1.28, y, S+1.75), (s*.75, y, S+2.35), (0, y, S+2.52)], .04, m, 5) for s in (-1, 1)]
    for s in (-1, 1): b.box((0, s*5.0, S+.9), (2.6, .08, 1.8), m, bevel=.02); b.box((0, s*5.05, S+1.0), (.8, .06, 1.7), gl); [b.tube([(x, -5, z), (x, 5, z)], .03, m, 5) for x, z in ((s*1.28, S+1.75), (s*.75, S+2.35))]
    for i in range(8):
        y = -4.4+i*1.25; k = i % 3
        if i != 3: b.poly([(1.33, y-.58, S+.88), (1.33, y+.58, S+.88), (1.27, y+.58, S+1.72), (1.27, y-.58, S+1.72)], [(0, 1, 2, 3)], gl)
        b.poly([(-1.33, y-.58, S+.88), (-1.33, y+.58, S+.88), (-1.27, y+.58, S+1.72), (-1.27, y-.58, S+1.72)], [(3, 2, 1, 0)], gl)
        for s in (-1, 1):
            b.box((s*.82, y, S+.55), (.8, 1.1, .34), wood(), bevel=.02); b.box((s*.82, y, S+.73), (.7, 1.0, .06), tierra)
            for q in range(7):
                X, Y = s*.82+r.uniform(-.28, .28), y+r.uniform(-.42, .42); h = r.uniform(.25, .75) if k else r.uniform(.12, .22)
                if k == 0: b.sph((X, Y, S+.80), .15, verdura('#7fa345'), (1, 1, .7), 1, rough=.5, freq=4)
                else:
                    b.tube([(X, Y, S+.74), (X+r.uniform(-.06, .06), Y, S+.74+h)], .015, verdura(), 3); [b.poly([(X, Y, S+.74+h*t), (X+math.cos(a)*.2, Y+math.sin(a)*.2, S+.8+h*t), (X+math.cos(a+.5)*.17, Y+math.sin(a+.5)*.17, S+.72+h*t)], [(0, 1, 2)], verdura(), thick=.004) for t, a in [(r.uniform(.3, 1), r.uniform(0, 6)) for _ in range(6)]]
                    if k == 2 and q % 2: b.sph((X+.06, Y, S+.74+h*.7), .055, flat('rojot', '#b23a22', .2, 4, 0), sub=1)
    b.tube([(0, -4.9, S+2.3), (0, 4.9, S+2.3)], .04, luzT('#ffd6f0'), 6); b.cyl((-.85, 5.2, S+.45), .22, .8, flat('azul_b', '#3b617c', .2, 5, .3), seg=12); return b.join()

def armas():
    b = cuerpo('tr_armas', 6, bm=GRISM()); m = AZUL(); caja(b, m, puertas=(3.1,), ventanas=(-3.6, -2.3)); dk = dark(); ne = flat('neona', '#7fe0ff', .1, 3, 0, ao=.1); fr = flat('franjas', '#c9a02c', .15, 5, .3)
    for i in range(3): y = -.6+i*.95; b.cyl((.3, y, T+.55), .34, .9, metal('#8a8f94'), seg=16); b.cyl((.3, y, T+.62), .355, .34, ne, seg=16); b.cyl((.3, y, T+1.04), .24, .1, dk, seg=12)
    b.tube([(.3, -.6, T+1.1), (.3, .35, T+1.35), (.3, 1.3, T+1.1)], .06, dk, 7); b.box((-.7, .4, T+.35), (.8, 2.3, .5), m, bevel=.05); rejilla(b, (-1.11, .4, T+.35), (.04, 2.0, .36), m, 4); b.cyl((-.6, -3.6, T+.42), .55, .6, m, seg=18); b.sph((-.6, -3.6, T+.72), .52, m, (1, 1, .6), 2); b.box((-.6, -4.1, T+.9), (.2, .8, .2), dk, (.3, 0, 0), .03)
    [b.box((s*(W+.02), -5.02+.2+i*.32, S+.36), (.03, .16, .34), fr, (.6, 0, 0)) for s in (-1, 1) for i in range(12) if i < 9]; antenna(b, .9, 4.2, T+.1, 2.2); antenna(b, 1.1, 3.6, T+.1, 1.4); [b.box((s*(W+.04), .5, S+1.4), (.05, 1.3, .7), dk, bevel=.02) for s in (-1, 1)]; [b.box((s*(W+.07), .5, S+1.4), (.03, 1.1, .5), ne) for s in (-1, 1)]; return b.join()

def taller():
    b = cuerpo('tr_taller', 7, bm=GRISM()); m = ROJO(); suelo(b); dk, ac = dark(), acero(); r = b.r; caja(b, m, -5.05, -1.9, T, puertas=(), ventanas=(-3.5,))
    [b.box((s*1.34, y, (S+T)/2), (.12, .12, T-S), m) for s in (-1, 1) for y in (1.6, 5.0)]; b.box((0, 1.6, T+.05), (2.95, 7.0, .1), m, bevel=.03); [b.box((0, -1.4+i*1.1, T+.12), (2.9, .08, .05), m) for i in range(6)]
    b.box((-1.05, .8, S+.45), (.6, 3.6, .08), wood()); [b.box((-1.05, y, S+.22), (.5, .1, .4), ac) for y in (-.7, 2.3)]; b.box((-1.05, -.4, S+.6), (.3, .3, .24), m, bevel=.03); b.cyl((-1.05, .6, S+.62), .12, .26, metal(), (0, H, 0), 10); [b.cyl((-1.05, 1.2+i*.22, S+.56), .06, .16, metal('#a08a4a'), seg=8) for i in range(5)]
    b.box((-1.38, .9, S+1.3), (.05, 3.4, 1.2), wood()); [b.box((-1.33, -.6+i*.32, S+1.3+r.uniform(-.2, .2)), (.04, .07, r.uniform(.3, .6)), metal('#7d8083'), (r.uniform(-.2, .2), 0, 0)) for i in range(10)]
    b.cyl((.6, 3.9, S+.5), .46, .14, ac, (H, 0, 0), 18); b.cyl((.6, 3.7, S+.5), .46, .14, ac, (H, 0, 0), 18); b.cyl((.6, 3.8, S+.5), .07, 1.1, ac, (H, 0, 0), 8); [b.cyl((.3+i*.42, 1.2, S+.55), .19, 1.1, flat('gas'+str(i), c, .2, 5, .3), seg=12) for i, c in enumerate(('#8a3a2a', '#3f6a8a'))]
    b.box((0, 1.6, T-.18), (.16, 6.6, .22), OCRE()); b.box((0, 2.6, T-.38), (.4, .5, .3), OCRE(), bevel=.03); b.tube([(0, 2.6, T-.5), (0, 2.6, S+1.1)], .02, dk, 5); b.box((0, 2.6, S+.95), (.5, .7, .5), dk, bevel=.05); [b.cyl((s*.12, 2.6+k*.2, S+1.24), .05, .16, metal(), seg=8) for s in (-1, 1) for k in (-1, 0, 1)]; b.cyl((-.7, -3.6, T+.5), .1, .9, rust(), seg=8); b.box((.5, -3.4, T+.3), (.8, 1.2, .4), dk, bevel=.04); return b.join()

def medico():
    b = cuerpo('tr_medico', 8, bm=GRISM()); m = BLANCO(); caja(b, m, puertas=(0,), ventanas=(-3.9, -2.6, 2.6, 3.9)); v = flat('verdem', '#3d7a4e', .15, 5, .25)
    for s in (-1, 1): b.box((s*(W+.09), 0, S+1.25), (.03, .92, .3), v); b.box((s*(W+.09), 0, S+1.25), (.032, .3, .92), v); b.box((s*(W+.02), 0, S+.42), (.03, 10.0, .12), v)
    b.box((0, -2.6, T+.115), (1.5, .5, .02), v); b.box((0, -2.6, T+.116), (.5, 1.5, .02), v); b.box((.5, 2.6, T+.32), (1.1, 1.5, .44), metal('#9da1a0'), bevel=.05); b.cyl((.5, 2.6, T+.56), .42, .06, dark(), seg=16); [b.cyl((-.7, 3.4+i*.35, T+.45), .13, .75, flat('gas'+str(i+3), c, .15, 5, .25), seg=10) for i, c in enumerate(('#cfd2cf', '#cfd2cf', '#4f86a5'))]; return b.join()

def torre():
    """Base blindada para las torretas del juego; con sitio para tropa a los dos lados."""
    b = cuerpo('tr_torre', 9, bm=GRISM()); m = GRISM(); suelo(b, m=flat('chapat', '#4f5350', .25, 5, .3)); dk = dark(); b.box((0, 0, S+.62), (2.5, 4.4, 1.2), m, bevel=.16); b.cyl((0, 0, S+1.3), 1.16, .24, m, seg=26); b.cyl((0, 0, S+1.44), 1.02, .08, dk, seg=26)
    for s in (-1, 1): b.box((s*1.27, 0, S+.8), (.05, 1.0, .12), dk); [b.box((s*1.2, y, S+.62), (.16, .1, 1.1), m) for y in (-1.6, 1.6)]; [b.box((s*1.38, y, S+.45), (.08, 2.7, .84), m, bevel=.015) for y in (-3.8, 3.8)]; b.box((0, s*5.25, S+.45), (2.7, .08, .84), m, bevel=.015); _bags(b, [(-1.0, s*4.9, S), (1.0, s*4.9, S)], 2)
    [ammo(b, x, y, S, x) for x, y in ((-.8, -2.7), (-.5, -2.75), (.7, 2.8), (.4, 2.9), (.8, -3.0))]; [b.box((x, y, S+.24), (.7, .8, .44), GRN(), (0, 0, x), .03) for x, y in ((.0, 3.6), (-.1, -3.7))]; return b.join()

def carga():
    b = cuerpo('tr_carga', 10, bm=ROJO()); m = ROJO(); suelo(b); r = b.r
    for s in (-1, 1): b.box((s*1.38, 0, S+.62), (.08, 10.4, 1.2), m); [b.box((s*1.42, -5+i*1.11, S+.62), (.1, .1, 1.24), m) for i in range(10)]; b.box((s*1.40, 0, S+1.24), (.16, 10.5, .1), m, bevel=.02); b.box((0, s*5.22, S+.62), (2.76, .08, 1.2), m)
    ma = [wood(), GRN(), rust(), metal('#7c8486'), OCRE()]
    [b.box((r.uniform(-.75, .75), -4.4+i*.42, S+.35+r.uniform(0, .5)), (r.uniform(.6, 1.1), r.uniform(.6, 1.0), r.uniform(.5, .8)), ma[i % 5], (r.uniform(-.1, .1), r.uniform(-.1, .1), r.uniform(-.6, .6)), .03) for i in range(15)]
    [b.tube([(r.uniform(-1, 1), 2+r.uniform(0, 1), S+.4+i*.07), (r.uniform(-1, 1), 5+r.uniform(-.3, .1), S+.7+i*.07)], .06, rust(), 6) for i in range(9)]; [b.cyl((x, 2.3+x*.3, S+.55), .3, .9, flat('bidon', c, .2, 5, .4), seg=12) for x, c in ((-.9, '#7a3a22'), (-.2, '#3d5a63'), (.6, '#7a3a22'))]
    b.sheet(lambda u, v: ((u-.5)*2.6, -4.9+v*3.4, S+1.25+.35*math.sin(math.pi*u)*(1+.3*math.sin(v*11))+.04*math.sin(u*20)), 12, 14, canvas_('#6d7050'), .04); return b.join()

def cisterna(nombre='tr_cisterna', col=GRISM, sello='#c9a02c', seed=11):
    b = cuerpo(nombre, seed, bm=GRISM()); m = col(); ac = acero(); b.cyl((0, 0, S+1.18), 1.18, 9.2, m, (H, 0, 0), 28); [b.sph((0, s*4.6, S+1.18), 1.17, m, (1, .3, 1), 3) for s in (-1, 1)]; [b.cyl((0, y, S+1.18), 1.205, .10, m, (H, 0, 0), 28) for y in (-4.4, -2.2, 0, 2.2, 4.4)]
    [b.box((0, y, S+.2), (2.0, .3, .5), ac, bevel=.04) for y in (-3.6, 0, 3.6)]; b.cyl((0, 0, S+2.5), .36, .4, m, seg=16); b.cyl((0, 0, S+2.72), .42, .07, ac, seg=16); b.box((0, 0, S+2.36), (.9, 8.6, .05), ac); [barandilla(b, s*.46, -4.2, s*.46, 4.2, S+2.38, .7, 6) for s in (-1, 1)]
    fr = flat('franjas'+sello, sello, .15, 5, .3); [b.cyl((0, y, S+1.18), 1.195, .34, fr, (H, 0, 0), 28) for y in (-3.3, 3.3)]; [b.box((1.2, 1.0+k*.24, S+1.3), (.03, .04, 2.0), ac, (0, 0, 0)) for k in (0, 1)]; [b.box((1.22, 1.12, S+.4+i*.28), (.04, .26, .03), ac) for i in range(8)]; b.cyl((.7, -4.9, S+.3), .1, .5, ac, (H, 0, 0), 10); return b.join()

def mando():
    b = cuerpo('tr_mando', 12, bm=GRISM()); m = NATO(); caja(b, m, puertas=(3.4,), ventanas=(-3.4, -2.0)); dk = dark(); ac = acero(); [b.tube([(x, 1.0+y, T+.1), (x*.3, 1.0+y*.3, T+2.6)], .035, ac, 5) for x in (-.6, .6) for y in (-.6, .6)]; [b.box((0, 1.0, T+.7+i*.7), (1.0-i*.25, 1.0-i*.25, .04), ac) for i in range(3)]
    [antenna(b, x, y, T+.1, h) for x, y, h in ((1.1, -4.4, 2.8), (-1.1, -4.4, 2.2), (1.1, -1.2, 1.6), (-1.0, 4.4, 2.6))]; b.box((-.6, -3.0, T+.35), (.9, 1.4, .5), m, bevel=.05); rejilla(b, (-1.07, -3.0, T+.35), (.04, 1.1, .34), m, 4); b.box((.5, -3.2, T+.3), (.7, .9, .4), dk, bevel=.04); [b.box((s*(W+.05), .6, S+1.4), (.05, 1.8, .8), dk, bevel=.02) for s in (-1, 1)]; [b.box((s*(W+.08), .6, S+1.4), (.03, 1.6, .6), flat('neonb', '#8fd6a0', .1, 3, 0, ao=.1)) for s in (-1, 1)]; return b.join()
def disco():
    b = Build('tr_disco', 13); m, ac = BLANCO(), acero(); b.cyl((0, 0, .15), .16, .3, ac, seg=12); n = 12
    b.sheet(lambda u, v: ((u-.5)*2.4, -.35+.55*((u-.5)*2)**2+.25*((v-.5)*2)**2, .35+v*1.15), n, 6, m, .04); b.tube([(0, 0, .3), (0, -1.0, .75)], .03, ac, 5); b.box((0, -1.0, .8), (.2, .16, .2), dark(), bevel=.02); b.box((0, .05, .85), (.3, .3, .5), ac, bevel=.03); return b.join()

def genera():
    b = cuerpo('tr_genera', 14, bm=GRISM()); m = OCRE(); suelo(b, m=flat('chapat', '#4f5350', .25, 5, .3)); dk, ac = dark(), acero()
    for y in (-2.9, .9): b.box((0, y, S+.95), (2.2, 3.1, 1.8), m, bevel=.08); [rejilla(b, (s*1.11, y+.5, S+1.0), (.05, 1.5, 1.2), m, 8) for s in (-1, 1)]; b.cyl((.5, y-1.0, S+2.2), .1, .8, rust(), seg=8); b.cyl((-.3, y+.4, S+1.92), .55, .12, dk, seg=18); [b.box((-.3, y+.4, S+1.99), (1.0, .05, .03), ac, (0, 0, a)) for a in (0, .8, 1.6, 2.4)]; b.box((1.13, y-1.1, S+1.2), (.05, .5, .7), dk); b.box((1.16, y-1.1, S+1.35), (.03, .3, .16), luzT('#9fe08a'))
    [b.tube([(x, 3.9+y, S), (x*.5, 3.9+y*.5, S+3.4)], .045, ac, 5) for x in (-.8, .8) for y in (-.8, .8)]; b.box((0, 3.9, S+3.45), (1.4, 1.4, .08), ac); [b.box((x, 3.9+y, S+3.8), (.5 if y else .16, .16 if y else .5, .4), dk, (0, 0, 0), .03) for x, y in ((0, -.7), (0, .7), (-.7, 0), (.7, 0))]; [b.box((x, 3.9+y, S+3.8), (.42 if y else .06, .06 if y else .42, .32), lamp_()) for x, y in ((0, -.8), (0, .8), (-.8, 0), (.8, 0))]
    [b.tube([(s*1.25, -4.9, S+.1), (s*1.3, -1, S+.06), (s*1.2, 4.6, S+.1)], .04, dk, 5) for s in (-1, 1)]; return b.join()

def plana():
    b = cuerpo('tr_plana', 15, bm=VERDE()); suelo(b); m = VERDE(); ac = acero(); [b.box((s*1.38, -4.6+i*1.84, S+.12), (.1, .5, .28), m) for s in (-1, 1) for i in range(6)]; [b.box((s*.85, 0, S+.03), (.5, 10.0, .04), flat('chapat', '#4f5350', .25, 5, .3)) for s in (-1, 1)]; b.box((0, 5.1, S+.7), (2.5, .1, 1.4), m, (-.12, 0, 0), .02); [b.box((s*.8, 5.03, S+.72), (.5, .06, 1.2), dark(), (-.12, 0, 0)) for s in (-1, 1)]; [b.tube([(s*1.3, y, S+.1), (s*.9, y+.9, S+.9)], .02, ac, 4) for s in (-1, 1) for y in (-3.0, 2.0)]; return b.join()

def grua():
    b = cuerpo('tr_grua', 16, bm=OCRE()); suelo(b); m = OCRE(); dk, ac = dark(), acero(); r = b.r
    b.cyl((0, -3.2, S+.3), .8, .5, ac, seg=20); b.box((0, -3.4, S+1.25), (1.7, 2.2, 1.4), m, bevel=.08); b.box((.45, -4.45, S+1.5), (.8, .2, .8), glass()); b.box((0, -2.2, S+1.1), (1.5, .5, 1.0), dk, bevel=.05); [b.tube([(s*.35, -4.2, S+1.9), (s*.18, 3.9, S+3.7)], .07, m, 6) for s in (-1, 1)]; [b.tube([(s*.35, -4.2, S+1.3), (s*.18, 3.9, S+3.4)], .05, m, 6) for s in (-1, 1)]
    for i in range(9): y = -3.6+i*.86; z = S+2.0+i*.19; [b.tube([(s*.32, y, z-.02), (s*.3, y+.43, z-.42), (s*.3, y+.86, z+.17)], .025, m, 4) for s in (-1, 1)]
    b.tube([(0, 3.9, S+3.5), (0, 3.9, S+1.6)], .025, dk, 5); b.box((0, 3.9, S+1.5), (.3, .2, .3), ac, bevel=.03); [b.box((-.75+(i % 3)*.24, 1.6, S+.1+(i//3)*.16), (.1, 6.2, .14), carril()) for i in range(6)]; [b.box((.7, -.6+(i % 6)*.32, S+.12+(i//6)*.2), (1.1, .24, .17), wood(), (0, 0, r.uniform(-.03, .03))) for i in range(18)]; return b.join()

def fuego():
    b = cuerpo('tr_fuego', 17, bm=GRISM()); m = ROJO(); suelo(b, m=flat('chapat', '#4f5350', .25, 5, .3)); dk, ac = dark(), acero(); [b.cyl((x, y, S+1.05), .52, 2.9, flat('rojob', '#8f2f20', .2, 5, .3), (H, 0, 0), 18) for x in (-.6, .6) for y in (-2.6, 2.6)]; [b.sph((x, y+s*1.45, S+1.05), .51, flat('rojob', '#8f2f20', .2, 5, .3), (1, .5, 1), 2) for x in (-.6, .6) for y in (-2.6, 2.6) for s in (-1, 1)]
    b.box((0, 0, S+.8), (2.4, 1.6, 1.6), m, bevel=.1); b.cyl((0, 0, S+1.7), .8, .2, dk, seg=20)
    for s in (-1, 1): b.box((s*1.38, 0, S+.45), (.08, 10.3, .84), m, bevel=.015); b.box((0, s*5.2, S+.45), (2.7, .08, .84), m); [b.tube([(s*.8, y, S+.9), (s*1.3, y, S+1.1), (s*1.85, y, S+1.0)], .07, dk, 7) for y in (-4.0, 0, 4.0)]; [b.cyl((s*1.92, y, S+.99), .11, .26, char(), (0, H, 0), 10) for y in (-4.0, 0, 4.0)]
    return b.join()

def casa():
    b = cuerpo('tr_casa', 18, bm=AZUL()); m = carc('verde_casa', '#6b7f6a', chip='#c4c0a8', dust=.4); caja(b, m, puertas=(), ventanas=(-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2)); r = b.r; cr = flat('blanco_c', '#cfc8b2', .15, 5, .35); [b.box((s*(W+.01), 0, S+.55), (.04, 10.1, .5), cr) for s in (-1, 1)]
    [b.box((x, y, T+.28), (.6, 1.1, .34), wood(), bevel=.02) for x, y in ((-.8, -3.6), (-.8, -2.3), (.8, 3.7))]; [b.sph((x+r.uniform(-.2, .2), y+r.uniform(-.4, .4), T+.55), .16, verdura(), (1, 1, 1), 1, rough=.5, freq=4) for x, y in ((-.8, -3.6), (-.8, -2.3), (.8, 3.7)) for _ in range(6)]
    [b.tube([(s*1.2, y, T+.1), (s*1.2, y, T+1.7)], .03, wood(), 5) for s in (-1, 1) for y in (.2, 2.6)]; b.sheet(lambda u, v: ((u-.5)*2.9, .0+v*2.8, T+1.75-.2*math.sin(math.pi*u)*math.sin(math.pi*v)), 9, 9, canvas_('#b06a3a'), .03); b.box((0, 1.4, T+.45), (.9, 1.1, .06), wood()); [b.cyl((x, 1.4, T+.28), .14, .3, wood(), seg=8) for x in (-.7, .7)]; b.cyl((.9, -4.3, T+.5), .08, .8, dark(), seg=8); return b.join()

def drones():
    b = cuerpo('tr_drones', 19, bm=GRISM()); m = GRISM(); dk = dark(); suelo(b, m=flat('chapat', '#4f5350', .25, 5, .3)); caja(b, m, -5.05, -1.4, T, puertas=(), ventanas=(-3.2,)); fr = flat('franjas', '#c9a02c', .15, 5, .3)
    for y in (.4, 3.2): b.box((0, y, S+.22), (2.4, 2.4, .36), m, bevel=.04); b.cyl((0, y, S+.42), 1.0, .03, dk, seg=26); b.cyl((0, y, S+.43), .92, .03, m, seg=26); b.box((0, y, S+.45), (.12, .9, .02), fr); b.box((0, y, S+.45), (.9, .12, .02), fr)
    antenna(b, .8, -2, T+.1, 2); antenna(b, -.8, -2.4, T+.1, 1.5); b.box((0, -3.8, T+.35), (1.4, 1.5, .5), m, bevel=.05); [b.box((s*1.38, 1.9, S+.3), (.08, 6.4, .5), m) for s in (-1, 1)]; return b.join()
def dron():
    b = Build('tr_dron', 20); m, dk = GRISM(), dark(); b.box((0, 0, .22), (.42, .6, .18), m, bevel=.05); b.sph((0, -.3, .16), .1, glass(), sub=2)
    for x in (-1, 1):
        for y in (-1, 1): b.tube([(x*.15, y*.2, .25), (x*.55, y*.5, .3)], .03, dk, 6); b.cyl((x*.55, y*.5, .32), .05, .12, dk, seg=8); b.cyl((x*.55, y*.5, .39), .30, .012, flat('helicet', '#3a3a3a', .2, 5, 0), seg=18); b.tube([(x*.2, y*.2, .15), (x*.26, y*.24, .0)], .015, dk, 4)
    return b.join()

def polvorin():
    b = cuerpo('tr_polvorin', 21, bm=GRISM()); m = NATO(); caja(b, m, puertas=(-2.6, 2.6)); fr = flat('naranj', '#b5531f', .2, 5, .3)
    for s in (-1, 1): [b.box((s*(W+.09), y, S+1.5), (.03, .5, .5), fr, (.785, 0, 0)) for y in (-2.6, 2.6)]; b.box((s*(W+.02), 0, S+.38), (.04, 1.6, .4), fr)
    [b.box((-.6+(i % 3)*.6, .4+(i//3)*.5, T+.22), (.5, .42, .26), GRN(), (0, 0, b.r.uniform(-.1, .1)), .02) for i in range(9)]; [b.cyl((-.9+i*.24, -3.4, T+.2), .1, 1.0, flat('laton', '#a8843a', .2, 5, .2), (H, 0, 0), 10) for i in range(5)]; return b.join()

def jaula():
    """Vagón de trampas: verjas que se abren hacia fuera y cuchillas."""
    b = cuerpo('tr_pinchos', 22, bm=GRISM()); m = GRISM(); suelo(b, m=flat('chapat', '#4f5350', .25, 5, .3)); ac = acero(); b.box((0, 0, S+.75), (2.0, 9.6, 1.4), m, bevel=.1)
    for s in (-1, 1):
        for i in range(8): y = -4.4+i*1.26; b.cyl((s*1.55, y, S+.1), .58, .06, carril(), (0, 0, 0), 14); [b.poly([(s*1.55+math.cos(a)*.52, y+math.sin(a)*.52, S+.1), (s*1.55+math.cos(a+.22)*.80, y+math.sin(a+.22)*.80, S+.1), (s*1.55+math.cos(a+.38)*.52, y+math.sin(a+.38)*.52, S+.1)], [(0, 1, 2)], carril(), thick=.03) for a in [k*.785 for k in range(8)]]; b.cyl((s*1.55, y, S+.16), .1, .12, ac, seg=8); b.box((s*1.2, y, S+.1), (.7, .12, .08), ac)
    [b.box((0, -4+i*1.6, S+1.5), (1.5, .9, .1), ac, bevel=.02) for i in range(6)]; b.cyl((.5, 0, S+1.8), .1, .7, rust(), seg=8); return b.join()

def canvas_(c): return flat('lona_t', c, .35, 6, .25, '#3a3022')

# ---------- diez blindajes: faldón para los vagones y morro para la locomotora ----------
def faldon(b, f, l, w=1.50):
    """Recorre los dos lados; f(y, s) coloca un tramo."""
    n = int(l/1.0)
    for s in (-1, 1): [f(-l/2+(i+.5)*l/n, s, i, l/n, w) for i in range(n)]
def blinda(k, loc):
    b = Build(('tl_' if loc else 'ta_')+str(k), 100+k+loc*20); r = b.r; l = 13.6 if loc else 10.5; w = 1.54; dk, ac = dark(), acero(); z0, z1 = .34, 2.12; zc = (z0+z1)/2; hh = z1-z0
    def nariz(m, th=.12, y=-8.0, h=1.7, ap=.55):
        if loc: [slab(b, [(0, y, .3), (s*1.6, y+ap+.5, .3), (s*1.6, y+ap+.9, .3+h), (0, y+.45, .3+h)], [(0, 1, 2, 3)], m, th) for s in (-1, 1)]
    if k == 1:   # chapa vieja
        ms = [flat('chapa%d' % i, c, .35, 4, .35, '#3a2115') for i, c in enumerate(('#7a5a44', '#6d6f70', '#8a4f33', '#5c6a5c'))]
        faldon(b, lambda y, s, i, p, w: b.box((s*(w+r.uniform(0, .05)), y+r.uniform(-.08, .08), zc+r.uniform(-.12, .1)), (.04, p*1.12, hh*r.uniform(.82, 1.05)), r.choice(ms), (r.uniform(-.05, .05), r.uniform(-.03, .03), 0)), l); nariz(ms[1], .05)
    elif k == 2:  # troncos y sacos
        tr = flat('tronco', '#6b4d31', .4, 5, .2, '#33231a')
        for s in (-1, 1):
            for j in range(5): b.cyl((s*(w+.10), 0, .56+j*.29), .15, l, tr, (H, 0, 0), 9)
            [b.box((s*(w+.27), y, 1.1), (.08, .16, 1.7), tr) for y in (-l*.36, 0, l*.36)]; _bags(b, [(s*(w+.08), -l/2+.2, 2.0), (s*(w+.08), l/2-.2, 2.0)], 1)
        if loc: [b.cyl((s*.8, -7.7+.02*j, .5+j*.3), .15, 2.0, tr, (0, H, s*.45), 9) for s in (-1, 1) for j in range(5)]
    elif k == 3:  # puertas de coche
        ms = [flat('car%d' % i, c, .25, 4, .35, '#33231a') for i, c in enumerate(('#7d2f26', '#33506b', '#c2bda9', '#4e6b45', '#a37a2c', '#2f2f31'))]
        def f(y, s, i, p, w): m = r.choice(ms); t = r.uniform(-.06, .06); b.box((s*w, y, .98), (.09, p*.98, 1.05), m, (t, 0, 0), .04); b.box((s*w, y+.06, 1.78), (.06, p*.8, .56), m, (t, 0, 0), .03); b.box((s*(w+.02), y+.06, 1.78), (.05, p*.62, .38), dk, (t, 0, 0)); b.box((s*(w+.06), y+.25, 1.2), (.04, .16, .05), ac)
        faldon(b, f, l); nariz(ms[2], .08); loc and [b.cyl((x, -7.72, 1.0), .36, .22, flat('tyre2', '#26221d', .25, 9, .5), (H, 0, 0), 14) for x in (-.9, 0, .9)]
    elif k == 4:  # rejas
        for s in (-1, 1):
            for j in range(7): b.box((s*(w+.28), 0, .42+j*.29), (.05, l, .07), ac)
            for i in range(int(l/.85)+1): y = -l/2+i*l/int(l/.85); b.box((s*(w+.25), y, 1.28), (.06, .06, 1.9), ac); (i % 2 == 0) and b.tube([(s*(w-.1), y, 1.2), (s*(w+.25), y, 1.2)], .03, ac, 5)
        if loc: [b.box((0, -7.8, .5+j*.26), (2.9, .06, .07), ac) for j in range(7)]; [b.box((x, -7.77, 1.25), (.06, .06, 1.7), ac) for x in (-1.4, -.7, 0, .7, 1.4)]
    elif k == 5:  # acero remachado
        m = carc('gris_rem', '#565b5c', chip='#9a9c98', dust=.3)
        def f(y, s, i, p, w): b.box((s*w, y, zc), (.09, p-.03, hh), m, bevel=.02); [b.sph((s*(w+.05), y+q*(p/2-.1), z0+.1+j*(hh-.2)/5), .032, ac, sub=1) for q in (-1, 1) for j in range(6)]
        faldon(b, f, l); [b.box((s*(w+.02), 0, z), (.1, l, .14), m, bevel=.02) for s in (-1, 1) for z in (z0+.05, z1)]; nariz(m, .12)
    elif k == 6:  # hormigón
        m = concrete('hormt', '#8f8a82', '#6b665d')
        def f(y, s, i, p, w): b.box((s*(w+.10), y, .92), (.30, p-.06, 1.16), m, (0, 0, 0), .05, taper=(.6, 1)); b.box((s*(w+.05), y, 1.78), (.16, p-.06, .56), m, bevel=.03); b.tube([(s*(w+.26), y-.2, .7), (s*(w+.30), y, .82), (s*(w+.26), y+.2, .7)], .02, rust(), 4)
        faldon(b, f, l); loc and [b.box((x, -7.75, .95), (.95, .5, 1.25), m, (0, 0, 0), .06, taper=(1, .5)) for x in (-1, 0, 1)]
    elif k == 7:  # compuesto inclinado
        m = TAN()
        for s in (-1, 1):
            n = 5 if not loc else 6
            for i in range(n): p = l/n; y = -l/2+(i+.5)*p; slab(b, [(s*(w+.05), y-p/2+.04, .30), (s*(w+.05), y+p/2-.04, .30), (s*(w+.34), y+p/2-.04, 1.02), (s*(w+.34), y-p/2+.04, 1.02)], [(0, 1, 2, 3)], m, .09); slab(b, [(s*(w+.34), y-p/2+.04, 1.04), (s*(w+.34), y+p/2-.04, 1.04), (s*(w-.02), y+p/2-.10, 2.2), (s*(w-.02), y-p/2+.10, 2.2)], [(0, 1, 2, 3)], m, .09); b.box((s*(w+.36), y, 1.03), (.05, p*.7, .10), dk)
        nariz(m, .14, -8.2, 1.75, .8)
    elif k == 8:  # reactivo
        m = NATO(); e = GRN()
        def f(y, s, i, p, w): b.box((s*w, y, zc), (.05, p-.02, hh), m); [b.box((s*(w+.12), y+q*p*.25, .56+j*.44), (.18, p*.46, .38), e, (0, -s*.10, 0), .03) for q in (-1, 1) for j in range(4)]
        faldon(b, f, l); nariz(m, .08); loc and [b.box((s*(.35+q*.55), -7.72+q*.36, .6+j*.42), (.48, .2, .36), e, (0, 0, s*.62), .03) for s in (-1, 1) for q in range(3) for j in range(4)]
    elif k == 9:  # pinchos
        m = rust(); a2 = acero()
        def f(y, s, i, p, w): b.box((s*w, y, zc-.2), (.08, p-.02, hh-.3), a2, bevel=.02); [b.cyl((s*(w+.36), y+q*.25, .7+j*.42), .055, .66, carril(), (0, s*(H+.12*(j-1)), q*.12), 6, .004) for q in (-1, 1) for j in range(3)]
        faldon(b, f, l); [b.box((s*(w+.05), 0, z), (.08, l, .1), m) for s in (-1, 1) for z in (.7, 1.12, 1.54)]; nariz(a2, .1); loc and [b.cyl((s*(.2+q*.45), -8.15+q*.3, .6+j*.4), .07, 1.0, carril(), (H, 0, s*.35), 6, .004) for s in (-1, 1) for q in range(3) for j in range(3)]
    else:         # titanio
        m = carc('gris_tit', '#33373b', chip='#8f979c', dust=.12, grime='#0d0f11'); ne = flat('neonr', '#ff8a4a', .1, 3, 0, ao=.1)
        for s in (-1, 1):
            n = 7 if not loc else 9
            for i in range(n): p = l/n; y = -l/2+(i+.5)*p; slab(b, [(s*(w+.04), y-p/2+.03, .28), (s*(w+.04), y+p/2-.03, .28), (s*(w+.22), y+p/2-.12, 1.25), (s*(w+.22), y-p/2+.12, 1.25)], [(0, 1, 2, 3)], m, .10); slab(b, [(s*(w+.22), y-p/2+.12, 1.29), (s*(w+.22), y+p/2-.12, 1.29), (s*(w+.02), y+p/2-.03, 2.3), (s*(w+.02), y-p/2+.03, 2.3)], [(0, 1, 2, 3)], m, .10)
            b.box((s*(w+.20), 0, 1.27), (.04, l*.98, .035), ne)
        nariz(m, .16, -8.5, 1.9, 1.1); loc and [b.box((s*.8, -7.62, 1.35), (1.5, .05, .05), ne, (0, 0, s*.80)) for s in (-1, 1)]
    return b.join()

# ---------- vía y estación ----------
def balasto(): return flat('piedra_v', '#7d756a', .55, 9, .2, '#3f3a34')
def via(name='via', rota=False):
    b = Build(name, 31+rota); r = b.r; w = flat('madera_v', '#5b452f', .4, 6, .35, '#2b2018'); l = 4.0; m = balasto()
    b.sheet(lambda u, v: ((u-.5)*4.6*(1.0), (v-.5)*(l+.12), min(.17, (.5-abs(u-.5))*1.0)-.012+(.016*math.sin(u*37+v*6.283*2)*math.sin(u*61) if 0 < u < 1 else 0)), 16, 6, m, smooth=False)
    for i in range(6):
        if rota and i in (2, 3): continue
        b.box((r.uniform(-.03, .03), -l/2+(i+.5)*l/6, .20), (2.5, .26, .16), w, (0, 0, r.uniform(-.02, .02)), .015)
    for s in (-1, 1):
        for y0, y1, t in (((-l/2-.03, -.75, 0), (.8, l/2+.03, 0)) if rota else ((-l/2-.03, l/2+.03, 0),)): y = (y0+y1)/2; b.box((s*.7175, y, .30), (.15, y1-y0, .03), carril()); b.box((s*.7175, y, .355), (.035, y1-y0, .1), carril()); b.box((s*.7175, y, .42), (.075, y1-y0, .05), carril())
        if rota: b.tube([(s*.7175, -.75, .40), (s*1.0, -.2, .62), (s*1.5, .15, 1.05)], .045, rust(), 6); b.tube([(s*.7175, .8, .40), (s*.55, .45, .52)], .045, rust(), 6)
        else: [b.box((s*(.7175+q*.11), -l/2+(i+.5)*l/6, .30), (.08, .12, .05), rust()) for i in range(6) for q in (-1, 1)]
    if rota: [b.box((r.uniform(-1.4, 1.4), r.uniform(-.9, .9), .16), (1.1, .2, .14), w, (r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(0, 3))) for _ in range(4)]
    return b.join()

def anden():
    b = Build('anden', 33); m = concrete('andenc', '#9a948a', '#6e685f'); l = 8.0; b.box((0, 0, .46), (4.4, l, .92), m, bevel=.03); b.box((-2.12, 0, .95), (.34, l, .06), concrete('andenb', '#b8b2a4', '#8a8478')); b.box((-1.78, 0, .932), (.12, l, .02), flat('franjas', '#c9a02c', .25, 5, .4)); [b.box((-2.2, y, .3), (.06, .5, .5), dark()) for y in (-2.4, 2.4)]; return b.join()

def marques():
    """Marquesina de hierro para el andén."""
    b = Build('marquesina', 34); m = carc('verde_marq', '#3f5a4c', chip='#9a9a84', dust=.4); l = 8.0
    for y in (-2.6, 2.6): b.cyl((.6, y, 2.0), .10, 4.0, m, seg=10); b.cyl((.6, y, .15), .18, .3, m, seg=10); [b.tube([(.6, y, 3.2), (.6+s*.7, y, 3.75), (.6+s*1.8, y, 3.95+(.1 if s < 0 else 0))], .045, m, 6) for s in (-1, 1)]; b.tube([(.6, y, 3.4), (.6, y+(.8 if y < 0 else -.8), 3.9)], .04, m, 5)
    te = flat('chapa_mq', '#7a5344', .4, 3, .4, '#3a2519'); b.sheet(lambda u, v: (-1.6+u*4.4, (v-.5)*l, 4.12-.32*(1-abs(u-.5)*2)+.03*math.cos(v*l*14)), 4, 56, te, .03); [b.box((x, 0, 3.98+z), (.08, l, .12), m) for x, z in ((-1.5, .1), (.6, -.24), (2.7, .1))]
    [b.box((-1.5, -l/2+(i+.5)*l/16, 3.86), (.03, .34, .22), m, (.785 if 0 else 0, 0, 0)) for i in range(16)]; b.box((1.7, 0, .48), (.5, 2.0, .08), wood()); b.box((1.95, 0, .85), (.07, 2.0, .5), wood(), (0, .12, 0)); [b.box((1.7, y, .22), (.4, .08, .44), m) for y in (-.8, .8)]; b.tube([(.6, 0, 3.7), (.6, 0, 3.25)], .015, dark(), 4); b.cyl((.6, 0, 3.12), .26, .16, m, seg=14, r2=.10); b.sph((.6, 0, 3.02), .10, luzT(), sub=1); return b.join()

def edificio():
    """Estación de pueblo: cuerpo central de dos plantas y dos alas."""
    b = Build('estacion', 35); w1 = plaster('estucoe', '#c9a878', '#8f6f48', '#9b7f5c'); z = concrete('zocaloe', '#8a8378', '#5f5950'); te = brick('tejas_e', '#94523a', '#6e3726', '#3f2219', 1.5); dk, gl, ma = dark(), glass(), carc('verde_marq', '#3f5a4c', chip='#9a9a84', dust=.4); r = b.r
    b.box((0, 0, 3.6), (7.6, 9.0, 7.2), w1); [b.box((0, s*8.6, 2.2), (6.6, 8.4, 4.4), w1) for s in (-1, 1)]; b.box((0, 0, .5), (7.8, 25.8, 1.0), z, bevel=.04); [b.box((0, 0, q), (7.9, 9.3, .22), z, bevel=.03) for q in (4.5, 7.2)]; [b.box((0, s*8.6, 4.42), (6.9, 8.6, .2), z, bevel=.03) for s in (-1, 1)]
    def tejado(y, d, w, z0, h): b.poly([(-w/2-.4, y-d/2-.4, z0), (w/2+.4, y-d/2-.4, z0), (w/2+.4, y+d/2+.4, z0), (-w/2-.4, y+d/2+.4, z0), (0, y-d/2+1.2, z0+h), (0, y+d/2-1.2, z0+h)], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5), (3, 2, 1, 0)], te)
    tejado(0, 9.2, 7.8, 7.3, 2.2); [tejado(s*8.6, 8.4, 6.8, 4.5, 1.6) for s in (-1, 1)]
    def hueco(s, y, z, w, h, puerta=False):
        X = s*(3.8 if abs(y) < 4.5 else 3.3); b.box((X, y, z), (.14, w+.36, h+.36), flat('blanco_e', '#d8cfb8', .2, 5, .35), bevel=.02); b.box((X+s*.05, y, z), (.12, w, h), dk); (r.random() < .75 or puerta) and b.box((X+s*.09, y+(0 if puerta else r.uniform(-.05, .05)), z), (.06, w*.94, h*.94), ma if puerta else gl); [b.box((X+s*.12, y, z+k*h/6), (.04, w, .05), ma) for k in (-1, 1)]; b.box((X+s*.12, y, z), (.04, .06, h), ma)
        if not puerta and r.random() < .3: b.box((X+s*.16, y, z), (.05, w*1.2, .2), wood(), (r.uniform(-.3, .3), 0, 0)); b.box((X+s*.16, y, z+.4), (.05, w*1.15, .2), wood(), (r.uniform(-.3, .3), 0, 0))
    for s in (-1, 1):
        [hueco(s, y, 1.55, 1.3, 2.6, True) for y in (-2.6, 0, 2.6)]; [hueco(s, y, 5.8, 1.1, 1.7) for y in (-2.8, 0, 2.8)]; [hueco(s, q*(5.6+i*2.0), 2.4, 1.05, 1.9) for q in (-1, 1) for i in range(4)]
        b.cyl((s*3.95, 0, 7.55), .72, .14, flat('blanco_e', '#d8cfb8', .2, 5, .35), (0, H, 0), 22); b.cyl((s*4.03, 0, 7.55), .62, .06, flat('luzT2', '#efe6c8', .08, 4, .1), (0, H, 0), 22); b.box((s*4.08, .12, 7.7), (.03, .05, .42), dk, (.7, 0, 0)); b.box((s*4.08, -.08, 7.5), (.03, .06, .3), dk, (-1.0, 0, 0)); b.box((s*3.98, 0, 3.72), (.10, 5.4, .62), flat('azul_e', '#2f4a63', .15, 5, .3), bevel=.02); b.box((s*4.05, 0, 3.72), (.04, 4.4, .26), flat('blanco_e', '#d8cfb8', .2, 5, .35))
    [b.box((x, y, 9.2 if abs(y) < 4 else 6.0), (.7, .7, 1.6), brick()) for x, y in ((1.2, 2.2), (-1.0, -9.6), (1.2, 9.8))]; return b.join()

def deposito():
    b = Build('aguada', 36); m = flat('madera_ag', '#7a5c3d', .4, 6, .3, '#3a2a1a'); ac = acero(); [b.tube([(x, y, 0), (x*.8, y*.8, 5.0)], .13, ac, 6) for x in (-1.5, 1.5) for y in (-1.5, 1.5)]
    for z in (1.4, 3.2): [b.tube([(x0*1.4, y0*1.4, z), (x1*1.4, y1*1.4, z)], .05, ac, 5) for (x0, y0), (x1, y1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1)))]
    b.cyl((0, 0, 5.05), 2.1, .16, ac, seg=20); b.cyl((0, 0, 6.6), 1.95, 3.0, m, seg=22); [b.cyl((0, 0, z), 1.99, .10, rust(), seg=22) for z in (5.5, 6.4, 7.3)]; b.cyl((0, 0, 8.6), 2.2, 1.0, roofing(), seg=22, r2=.1); b.tube([(-1.7, 0, 5.2), (-3.0, 0, 5.0), (-3.6, 0, 4.0)], .16, ac, 8); [b.box((1.98, .0, .6+i*.4), (.04, .4, .04), ac) for i in range(19)]; [b.box((1.98, s*.2, 4.2), (.05, .05, 7.6), ac) for s in (-1, 1)]; return b.join()

def senal():
    b = Build('senal', 37); m, dk = acero(), dark(); b.cyl((0, 0, 2.4), .09, 4.8, m, seg=8); b.box((0, -.1, 4.4), (.5, .2, 1.1), dk, bevel=.05); [b.cyl((0, -.21, 4.72-i*.32), .11, .05, flat('luz#%d' % i, c, .05, 3, 0, ao=.05), (H, 0, 0), 12) for i, c in enumerate(('#ff5a3a', '#ffb52e', '#5fe07a'))]; [b.box((.3, 0, .5+i*.35), (.04, .3, .03), m) for i in range(11)]; [b.box((.3, s*.15, 2.4), (.04, .03, 4.0), m) for s in (-1, 1)]; b.box((0, 0, .15), (.6, .6, .3), concrete('andenc', '#9a948a', '#6e685f')); b.box((.0, .3, .9), (.5, .35, .8), GRISM(), bevel=.03); return b.join()

def cartel():
    b = Build('cartel_est', 38); m = acero(); [b.cyl((0, s*1.5, 1.4), .06, 2.8, m, seg=8) for s in (-1, 1)]; b.box((0, 0, 2.4), (.10, 3.6, .9), flat('azul_e', '#2f4a63', .15, 5, .3), bevel=.02); [b.box((s*.06, 0, 2.4), (.03, 3.3, .66), flat('blanco_e', '#d8cfb8', .2, 5, .35)) for s in (-1, 1)]; [b.box((s*.08, -.9+i*.36+(.1 if i > 2 else 0), 2.4), (.02, .22, .34), dark()) for s in (-1, 1) for i in range(6)]; return b.join()

def topera():
    b = Build('topera', 39); m, w = acero(), wood(); [b.tube([(s*.72, 1.6, .3), (s*.72, 0, 1.3), (s*.72, -.9, .3)], .09, m, 6) for s in (-1, 1)]; b.box((0, -.1, 1.25), (2.6, .3, .5), w, bevel=.03); [b.box((x, -.27, 1.25), (.3, .04, .5), flat('rojo_top', '#a5301f', .15, 5, .3)) for x in (-1, -.4, .2, .8)]; _bags(b, [(-1.6, 1.0, 0), (1.6, 1.0, 0)], 3); return b.join()

def bulto():
    """Pieza de repuesto en su caja, para los encargos."""
    b = Build('pieza', 40); w = wood(); m = acero(); b.box((0, 0, .14), (1.3, .9, .12), w); [b.box((x, 0, .05), (.12, .9, .1), w) for x in (-.5, 0, .5)]; b.cyl((0, 0, .50), .30, .8, m, (0, H, 0), 16); b.cyl((.44, 0, .50), .40, .12, carril(), (0, H, 0), 18); [b.cyl((.52, math.cos(a)*.26, .5+math.sin(a)*.26), .05, .08, dark(), (0, H, 0), 6) for a in (0, 1.05, 2.1, 3.14, 4.2, 5.2)]; b.box((-.3, 0, .84), (.4, .3, .2), OCRE(), bevel=.03); [b.tube([(x, -.45, .2), (x, -.3, .85), (x, .3, .85), (x, .45, .2)], .015, flat('banda_t', '#c9742c', .15, 5, .2), 4) for x in (-.15, .15)]; return b.join()

GRUPOS = {
    'tren': lambda: [loco(), tropa(), litera(), cocina(), huerto(), armas(), taller(), medico(), torre(), carga()],
    'vagones': lambda: [cisterna(), cisterna('tr_agua', AZUL, '#c9c6b8', 12), mando(), disco(), genera(), plana(), grua(), fuego(), casa(), drones(), dron(), polvorin(), jaula()],
    'blindajes': lambda: [blinda(k, t) for k in range(1, 11) for t in (0, 1)],
    'linea': lambda: [via(), via('via_rota', True), anden(), marques(), edificio(), deposito(), senal(), cartel(), topera(), bulto()],
}
if __name__ == '__main__':
    ver = '--ver' in sys.argv; pide = [a for a in sys.argv[1:] if a in GRUPOS] or list(GRUPOS)
    for g in pide:
        reset(); obs = GRUPOS[g](); [print(o.name, tris(o)) for o in obs]
        if ver:
            bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand()); n = 5
            for i, o in enumerate(obs): o.location = ((i % n)*7-14, (i//n)*16-10, 0)
            preview(sys.argv[-1]+g+'.png', (1700, 1100), 62, (0, 2, 1), 8)
        else: bake(obs, g, 2048 if g != 'linea' else 1536, 6, spread=40)
