"""Desembarco y construcción de la base: aerodeslizador, puesto de mando de campaña, taller, polvorín, combustible, torre, andamio y acopio.
Uso: python obras.py [p salida.png]"""
from lib import *
from buildings import plaster, concrete, brick, rust, burnt, wood, metal, dark, bags, glass
from frontier import scrap, canvas
from usarmy import carc, tyre, lamp_, lens, ruck, ammo, jerry, pack, antenna, GRN

_bags = bags
def bags(b, pts, h=3, m=None): _bags(b, [(p[0], p[1], p[2] if len(p) > 2 else 0) for p in pts], h, m)

GRIS = lambda: carc('naval', '#6d767c', chip='#b0b6b8', dust=.2, grime='#2b2f31')
def lona(c='#8b8357'): return canvas(c)

def lcac():
    """Aerodeslizador de desembarco: faldón hinchado, cubierta abierta, dos castilletes y hélices carenadas a popa. Proa hacia -y (sur del modelo)."""
    b = Build('lcac', 4); r = b.r; g = GRIS(); dk = dark(); sk = flat('faldon', '#2a2b2c', .3, 3, .5, '#5a4c3a'); dec = flat('cubierta', '#4c5358', .3, 3, .45, '#6b5a42'); L, W = 17.5, 9.4
    def rim(u, v):
        a = u*6.2832; c, s = math.cos(a), math.sin(a); k = 4.2; q = (abs(c)**k+abs(s)**k)**(-1/k); z = v*1.5; o = .55*max(0, math.sin(v*3.1416))**.8+.10*math.sin(u*6.28318*24)*math.sin(v*3.14); return (c*q*(W/2-.35+o), s*q*(L/2-.35+o), z)
    b.sheet(rim, 96, 6, sk); b.box((0, 0, 1.5), (W-.5, L-.5, .22), g, bevel=.06); b.box((0, -.6, 1.63), (4.6, L-1.6, .06), dec)
    for i in range(9): b.box((0, -7+i*1.6, 1.68), (4.5, .07, .04), dk)
    for s in (-1, 1):
        b.box((s*3.45, .5, 2.35), (1.7, 12.6, 1.55), g, bevel=.12); b.box((s*3.45, 1.2, 3.25), (1.35, 7.4, .5), g, bevel=.1)
        for i in range(5): b.box((s*4.32, -4+i*2.1, 2.4), (.05, 1.2, .8), dk); b.box((s*3.45, -1.6+i*1.25, 3.52), (1.0, .8, .06), dk)
        # hélice con carenado
        b.cyl((s*2.45, 7.4, 4.0), 1.72, 1.1, g, (math.pi/2, 0, 0), 28, cap=False); b.cyl((s*2.45, 7.4, 4.0), 1.60, 1.12, dk, (math.pi/2, 0, 0), 28, cap=False); b.cyl((s*2.45, 7.1, 4.0), .34, 1.5, g, (math.pi/2, 0, 0), 12); [b.box((s*2.45, 7.75, 4.0), (.10, .12, 3.3), g, (0, a, 0)) for a in (.78, -.78)]
        b.box((s*2.45, 7.0, 2.2), (1.0, 1.4, 1.2), g, bevel=.08); [b.box((s*2.45+x, 8.25, 4.0), (.07, .9, 2.7), g, (0, 0, s*.05)) for x in (-.8, 0, .8)]
    b.box((3.45, -5.0, 3.55), (1.7, 2.1, 1.5), g, bevel=.14); b.box((3.45, -6.07, 3.75), (1.4, .06, .6), glass()); [b.box((3.45+s*.87, -5.1, 3.75), (.05, 1.4, .55), glass()) for s in (-1, 1)]; b.cyl((3.45, -4.8, 4.5), .55, .22, g, seg=16); antenna(b, 3.9, -4.4, 4.3, 2.4); antenna(b, -3.6, -3.2, 3.2, 2.2)
    b.box((-3.45, -4.6, 3.35), (1.3, 1.1, 1.0), g, bevel=.1); b.cyl((-3.45, -5.6, 3.6), .10, 1.5, dk, (math.pi/2, 0, 0), 8)
    # rampa de proa abatida y matrícula
    b.box((0, -L/2-1.35, .95), (4.7, 3.0, .16), g, (.30, 0, 0), .03); [b.box((x, -L/2-1.35, 1.05), (.10, 2.8, .05), dk, (.30, 0, 0)) for x in (-1.6, -.8, 0, .8, 1.6)]; b.box((-4.33, 1.5, 2.55), (.03, 1.8, .5), flat('matricula', '#d8dcd8', .1, 4, .2))
    for x, y in ((-1.2, 4.4), (.7, 4.9), (-.2, 3.0)): b.box((x, y, 2.05), (1.3, 1.1, .75), lona(), (0, 0, r.uniform(-.2, .2)), .06); b.box((x, y, 2.5), (.9, .7, .28), GRN(), (0, 0, r.uniform(-.3, .3)), .03)
    return b.join()

def fan():
    b = Build('lcac_fan', 2); dk = dark(); [b.box((0, 0, 0), (.34, .06, 3.1), dk, (.0, i*math.pi/2+.2, 0), .02) for i in range(2)]; b.sph((0, 0, 0), .28, GRIS(), sub=2); return b.join()

def puesto():
    """Puesto de mando provisional: red de camuflaje sobre postes, mesa de mapas, radio y cajas."""
    b = Build('puesto', 7); r = b.r; w = wood(); g = GRN(); net = flat('redcam', '#6f6b45', .6, 3.2, .35, '#33351f')
    P = [(-2.4, -1.9), (2.4, -1.9), (2.4, 1.9), (-2.4, 1.9)]
    for x, y in P: b.tube([(x, y, 0), (x*.94, y*.94, 2.7)], .05, w, 6); b.tube([(x*.94, y*.94, 2.7), (x*1.5, y*1.55, .02)], .012, w, 3)
    b.tube([(0, 0, 0), (0, 0, 3.35)], .055, w, 6)
    b.sheet(lambda u, v: ((u-.5)*6.4, (v-.5)*5.2, 2.75+.62*max(0, 1-math.hypot((u-.5)*2, (v-.5)*2))-1.0*max(0, max(abs(u-.5), abs(v-.5))*2-.72)**1.1*2.0+.10*noise.noise(Vector((u*9, v*9, 3)))), 18, 16, net, thick=.05)
    b.box((-.5, .1, .92), (2.1, 1.1, .07), w); [b.box((-.5+x, .1+y, .45), (.07, .07, .9), w) for x in (-.95, .95) for y in (-.45, .45)]; b.box((-.5, .1, .965), (1.5, .85, .012), flat('mapa', '#d6cfa8', .35, 6, .05, '#7f9a6a'))
    b.box((.25, .35, 1.12), (.5, .34, .32), g, bevel=.02); b.box((.25, .17, 1.12), (.42, .02, .22), dark()); b.tube([(1.5, -1.2, 0), (1.5, -1.2, 4.6)], .035, metal(), 5); [b.tube([(1.5, -1.2, 4.2+i*.16), (1.5+.5*math.cos(i*2.1), -1.2+.5*math.sin(i*2.1), 4.1+i*.16)], .012, metal(), 3) for i in range(3)]
    for x, y in ((1.5, .8), (1.7, 1.3), (-1.9, 1.2), (1.2, 1.3)): b.box((x, y, .25), (.8, .5, .48), r.choice([g, w]), (0, 0, r.uniform(-.3, .3)), .03)
    jerry(b, -1.7, -.9, 0); jerry(b, -1.45, -1.0, 0); pack(b, -2.0, .1, 0); bags(b, [(-2.9, -2.3), (0, -2.75), (2.9, -2.3)], 3); bags(b, [(-3.0, -2.1), (-3.2, .4)], 2); return b.join()

def taller():
    """Taller de vehículos: nave de arcos con lona, boca abierta al sur, foso, grúa pórtico y bancos."""
    b = Build('taller', 5); r = b.r; L, W, H = 11.4, 9.0, 5.6; cl = lona('#8f8560'); st = metal('#747a78'); dk = dark(); fl = concrete('solera', '#9b958a', '#6c665c')
    b.box((0, 0, .06), (L, W+.4, .12), fl); arc = lambda t, k=1.0: (math.cos(math.pi*t)*L/2*k, H*k*max(0, math.sin(math.pi*t))**.72)
    b.sheet(lambda u, v: (arc(u)[0], -W/2+v*W, arc(u)[1]+.05*math.sin(v*math.pi*6)), 26, 14, cl, thick=.07)
    for i in range(7):
        y = -W/2+W*i/6; pts = [(arc(j/14, 1.012)[0], y, arc(j/14, 1.012)[1]) for j in range(15)]; b.tube(pts, .07, st, 5)
    b.poly([(arc(j/16)[0]*.99, W/2-.1, arc(j/16)[1]*.99) for j in range(17)], [tuple(range(17))], cl, thick=.0); b.box((0, W/2-.02, 1.2), (1.4, .08, 2.4), dk)
    for s in (-1, 1): b.box((s*4.3, .4, .55), (.9, 5.2, .9), GRN(), bevel=.04); b.box((s*4.3, .4, 1.04), (1.0, 5.4, .08), wood())
    for i in range(6): b.box((r.choice((-4.3, 4.3)), -1.8+i*.8, 1.2), (.4, .3, .25), r.choice([st, GRN(), rust()]), (0, 0, r.uniform(-.5, .5)), .02)
    b.box((0, -.2, .13), (1.5, 5.6, .04), dk); [b.box((x, -.2, .16), (.10, 5.8, .08), flat('amar', '#c9a227', .25, 5, .3)) for x in (-.85, .85)]
    [b.tube([(s*2.6, -3.6, 0), (s*2.6, -3.6, 4.2)], .09, st, 6) for s in (-1, 1)]; b.box((0, -3.6, 4.25), (5.6, .22, .26), flat('amar', '#c9a227', .25, 5, .3), bevel=.02); b.box((.5, -3.6, 3.95), (.45, .3, .4), dk); b.tube([(.5, -3.6, 3.8), (.5, -3.6, 2.6)], .02, dk, 4)
    for i in range(3): b.cyl((5.9, -2.6+i*.1, .28+i*.36), .62, .34, tyre(), seg=16)
    for i in range(4): b.cyl((-5.9+(i % 2)*.75, -3.2+(i//2)*.75, .48), .32, .95, r.choice([rust(), GRN()]), seg=12)
    return b.join()

def polvorin():
    """Polvorín cubierto de tierra con puertas blindadas al sur."""
    b = Build('polvorin', 9); r = b.r; ti = flat('tierrap', '#9c7d52', .45, 1.6, .5, '#5f4a30'); c = concrete(); st = metal('#5f6a52'); W, D, H = 7.6, 6.4, 3.1
    b.sheet(lambda u, v: ((u-.5)*W*1.0, (v-.5)*D+.35, max(0, H*(1-abs(2*u-1)**2.6)*(1-max(0, 2*v-1)**3.2)+.16*noise.noise(Vector((u*7, v*6, 1)))-.02)), 18, 14, ti, smooth=False)
    b.box((0, -D/2+.42, 1.45), (5.2, .5, 2.9), c, bevel=.06); [b.box((s*2.9, -D/2-.35, .95), (.4, 2.0, 1.9), c, (0, 0, s*.22), .05) for s in (-1, 1)]
    [b.box((s*.82, -D/2+.12, 1.2), (1.55, .14, 2.3), st, bevel=.03) for s in (-1, 1)]; [b.box((s*.82, -D/2+.03, z), (1.4, .06, .12), dark()) for s in (-1, 1) for z in (.6, 1.8)]; b.box((0, -D/2+.1, 2.65), (1.1, .06, .32), flat('aviso', '#c8571f', .1, 4, .15)); b.cyl((1.6, .6, 3.1), .16, .7, st, seg=8); b.cyl((-1.6, .6, 3.1), .16, .7, st, seg=8)
    for x, y in ((-2.1, -3.9), (-1.5, -4.1), (1.9, -4.0)): b.box((x, y, .22), (.75, .42, .42), GRN(), (0, 0, r.uniform(-.3, .3)), .02)
    bags(b, [(-3.6, -3.6), (-3.9, -1.4)], 3); return b.join()

def cisterna():
    """Depósito de campaña: dos vejigas de combustible dentro de una berma, bomba y mangueras."""
    b = Build('cisterna', 3); r = b.r; ti = flat('tierrap', '#9c7d52', .45, 1.6, .5, '#5f4a30'); g = flat('vejiga', '#5e5f3c', .25, 2.2, .35, '#33331f'); dk = dark()
    ring = [(-3.9, -2.9), (3.9, -2.9), (3.9, 2.9), (-3.9, 2.9)]
    for i in range(4):
        (x0, y0), (x1, y1) = ring[i], ring[(i+1) % 4]; dx, dy = x1-x0, y1-y0; Q = math.hypot(dx, dy); nx, ny = -dy/Q, dx/Q
        b.sheet(lambda u, v: (x0+dx*u+nx*(v-.5)*1.9, y0+dy*u+ny*(v-.5)*1.9, max(-.02, .85*max(0, math.cos((v-.5)*math.pi))**1.2+.12*noise.noise(Vector((u*8+i*9, v*4, 0))))), 14, 6, ti, smooth=False)
    b.box((0, 0, .04), (6.6, 4.8, .06), flat('lonanegra', '#1d1f1e', .3, 3, .4))
    for s in (-1, 1): b.sheet(lambda u, v: (s*1.62+(u-.5)*2.9, (v-.5)*4.1, .10+.85*(max(0, 1-abs(2*u-1)**5)*max(0, 1-abs(2*v-1)**5))**.45), 12, 14, g); b.cyl((s*1.62, 0, 1.0), .14, .16, metal(), seg=8)
    b.box((0, -3.9, .55), (1.3, .8, .8), GRN(), bevel=.05); b.cyl((.2, -4.35, .55), .24, .12, dk, (math.pi/2, 0, 0), 12); [b.tube([(s*1.6, -2.0, .3), (s*1.2, -2.9, 1.0), (s*.4, -3.7, .5)], .06, dk, 6) for s in (-1, 1)]; b.tube([(.6, -4.0, .5), (1.6, -4.5, .06), (2.9, -4.3, .06), (3.4, -4.7, .06)], .05, dk, 6)
    for i in range(5): jerry(b, -1.5-i*.24, -4.3, 0)
    b.box((2.6, -4.0, .9), (.8, .05, .5), flat('aviso2', '#b8321f', .1, 4, .15)); b.tube([(2.6, -4.0, 0), (2.6, -4.0, 1.1)], .03, metal(), 5); return b.join()

def torre():
    """Torre de vigilancia: base de gaviones, estructura de madera, garita con sacos y tejado."""
    b = Build('torre', 6); r = b.r; w = wood(); H = 5.4
    for x, y in ((-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)): b.box((x, y, .65), (1.5, 1.5, 1.3), lona('#a58f63'), bevel=.09, jitter=.03)
    for x, y in ((-1.45, -1.45), (1.45, -1.45), (1.45, 1.45), (-1.45, 1.45)): b.tube([(x, y, .3), (x*.92, y*.92, H+2.5)], .10, w, 6)
    for z0, z1 in ((1.4, 3.3), (3.3, H)):
        for a in range(4): c, s = math.cos(a*math.pi/2), math.sin(a*math.pi/2); p = lambda x, y, z: (x*c-y*s, x*s+y*c, z); b.tube([p(-1.4, 1.42, z0), p(1.4, 1.42, z1)], .05, w, 4); b.tube([p(1.4, 1.42, z0), p(-1.4, 1.42, z1)], .05, w, 4)
    b.box((0, 0, H), (3.7, 3.7, .16), w); [b.box((-1.75+i*.5, 0, H+.10), (.44, 3.7, .05), w, (0, 0, r.uniform(-.01, .01))) for i in range(8)]
    m = bags; P = [(-1.65, -1.65), (1.65, -1.65), (1.65, 1.65), (-1.65, 1.65), (-1.65, -1.65)]
    for i in range(4):
        (x0, y0), (x1, y1) = P[i], P[i+1]
        for k in range(3):
            for j in range(4): t = (j+.5+(k % 2)*.25)/4.3; b.sph((x0+(x1-x0)*t, y0+(y1-y0)*t, H+.28+k*.22), .42, flat('bag', '#a98d60', .35, 5, .35, '#5f4b30'), (1, .5, .34), 1, (0, 0, math.atan2(y1-y0, x1-x0)+r.uniform(-.1, .1)))
    b.sheet(lambda u, v: ((u-.5)*4.5, (v-.5)*4.5, H+2.62+(.5-abs(u-.5))*1.0+.03*math.sin(v*40)), 8, 8, metal('#7a6b52'), thick=.06)
    [b.tube([(s*.28+2.1, 2.2-.0, 0), (s*.28+1.75, 1.0, H)], .045, w, 4) for s in (-1, 1)]; [b.box((2.1-i*.028, 2.2-i*.092, .3+i*.40), (.6, .06, .06), w) for i in range(13)]
    b.box((-1.2, -1.75, H+1.7), (.4, .3, .34), dark(), (-.3, 0, 0), .04); b.box((-1.2, -1.92, H+1.68), (.32, .04, .26), lamp_(), (-.3, 0, 0)); return b.join()

def andamio():
    b = Build('andamio', 2); m = metal('#8a8f8c'); w = wood(); r = b.r
    for x in (-1, 1):
        for y in (-.45, .45): b.tube([(x, y, 0), (x, y, 2.6)], .035, m, 5)
        for z in (.9, 1.9): b.tube([(x, -.45, z), (x, .45, z)], .025, m, 4)
    for y in (-.45, .45): b.tube([(-1, y, .1), (1, y, 1.9)], .02, m, 4); b.tube([(-1, y, 2.5), (1, y, 2.5)], .025, m, 4)
    [b.box((r.uniform(-.08, .08), -.32+i*.22, 1.95), (2.3, .19, .05), w, (0, r.uniform(-.01, .01), r.uniform(-.02, .02))) for i in range(4)]; return b.join()

def acopio():
    b = Build('acopio', 8); r = b.r; w = wood(); m = metal('#7c8486')
    b.box((-.9, 0, .10), (1.5, 1.2, .16), w); [b.box((-.9, 0, .22+i*.13), (1.35, 1.05, .11), flat('sacocem', '#b4a98f', .3, 5, .3), (0, 0, r.uniform(-.06, .06)), .05) for i in range(4)]
    [b.box((1.0+r.uniform(-.05, .05), -.5+(i % 5)*.2, .12+(i//5)*.13), (2.6, .17, .11), w, (0, 0, r.uniform(-.03, .03))) for i in range(13)]; [b.tube([(-.4, 1.0+i*.09, .06), (2.4, 1.05+i*.09, .06)], .035, m, 5) for i in range(5)]
    b.box((-1.0, 1.35, .3), (.9, .6, .55), GRN(), (0, 0, .2), .03); b.cyl((.0, -1.2, .4), .3, .8, rust(), seg=12); return b.join()

if __name__ == '__main__':
    reset(); obs = [lcac(), fan(), puesto(), taller(), polvorin(), cisterna(), torre(), andamio(), acopio()]
    for o in obs: print(o.name, tris(o))
    if len(sys.argv) > 1:
        from buildings import sand
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for o, (x, y) in zip(obs, [(-13, 7), (-26, 12), (3, 9), (3, -4), (-9, -9), (13, -11), (15, 2), (19, 9), (10, 11)]): o.location = (x, y, 0 if o.name != 'lcac_fan' else 3)
        preview(sys.argv[2], (1500, 900), 44, (0, 0, 1), 10)
    else: bake(obs, 'obras', 2048, 6, spread=40)
