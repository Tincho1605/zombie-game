"""Guerrilla y túneles: boca camuflada, entibado, literas, taller de explosivos, generador, dron, mortero improvisado."""
import sys, math, random, bpy
from mathutils import Vector
from lib import *
def wood(k=0): return flat('mad%d' % k, ['#6d4f31', '#5a4028', '#7d6242'][k], .4, 5, .35, '#2a1d12', ao=.7)
def iron(): return flat('hierro', '#4a4640', .35, 6, .4, '#6b3a1f', ao=.6)
def dark(): return flat('osc', '#23211e', .25, 6, .3, ao=.5)
def soil(): return flat('tierra', '#5d4630', .4, 3, .5, '#3a2a1a', ao=.8)
def cloth(c, n): return flat(n, c, .3, 6, .45, ao=.7)
def red(): return flat('rojo', '#a5432e', .3, 5, .3, '#4a1a10', ao=.5)
def glow(): return flat('luzT', '#ffd98a', .05, 3, 0, ao=.1)
def oliva(): return flat('oliva', '#565a3a', .3, 5, .4, ao=.6)
def monton(b, r0, r1, n, h, sd):
    r = random.Random(sd)
    for i in range(n):
        a = i/n*6.283+r.uniform(-.15, .15); d = r.uniform(r0, r1); s = r.uniform(.45, .9)*h; b.sph((math.cos(a)*d, math.sin(a)*d, s*.2), s, soil(), (1.25, 1.1, .62), 1, rough=.22, freq=2.2)
def boca():
    b = Build('boca', 11); monton(b, 1.55, 1.95, 11, .95, 3); b.box((0, 0, .03), (2.3, 2.3, .05), flat('negro', '#070605', .05, 3, 0, ao=.1))
    for x, y, w, d in ((0, 1.05, 2.4, .22), (0, -1.05, 2.4, .22), (1.05, 0, .22, 2.4), (-1.05, 0, .22, 2.4)): b.box((x, y, .16), (w, d, .28), wood(1), bevel=.02)
    for s in (-1, 1): b.cyl((s*.32, .72, .35), .045, 1.5, wood(2), (.25, 0, 0), 6)
    for i in range(4): b.cyl((0, .60+.08*i, -.1+.30*i), .035, .66, wood(2), (0, math.pi/2, 0), 6)
    for i in range(6): b.box((-1.0+.40*i, -1.42-.02*(i % 2), .72), (.37, .07, 1.7), wood(i % 3), (-.62, 0, 0), .012)   # trampilla abierta
    b.box((0, -1.55, .55), (2.2, .08, .16), wood(1), (-.62, 0, 0)); b.box((0, -1.25, 1.15), (2.2, .08, .16), wood(1), (-.62, 0, 0)); r = b.r
    for i in range(16): a = r.uniform(0, 6.28); d = r.uniform(1.6, 2.2); b.tube([(math.cos(a)*d, math.sin(a)*d, .5), (math.cos(a+.2)*(d+.5), math.sin(a+.2)*(d+.5), r.uniform(.5, 1.1))], .03, wood(1), 4)
    return b.join()
def escalera():
    b = Build('escalera', 12); [b.cyl((s*.38, 0, 2.3), .06, 4.7, wood(2), (.10, 0, 0), 7) for s in (-1, 1)]; [b.cyl((0, .22-.045*i, .35+.45*i), .04, .8, wood(1), (0, math.pi/2, 0), 6) for i in range(10)]; monton(b, .9, 1.3, 7, .5, 5); b.box((0, 0, .03), (1.8, 1.5, .06), wood(0)); return b.join()
def puntal():
    b = Build('puntal', 13)
    for s in (-1, 1): b.cyl((s*2.75, 0, 1.6), .15, 3.3, wood(1), (0, s*.03, 0), 8); b.box((s*2.75, 0, .06), (.6, .5, .14), wood(0)); b.tube([(s*2.7, 0, 2.6), (s*2.0, 0, 3.2)], .09, wood(2), 6)
    b.cyl((0, 0, 3.32), .17, 6.1, wood(1), (0, math.pi/2, 0), 8); b.tube([(-2.6, -.18, 3.05), (-1.2, -.2, 2.92), (0, -.2, 3.02), (1.3, -.2, 2.90), (2.6, -.18, 3.05)], .022, dark(), 4); b.sph((0, -.2, 2.90), .10, glow()); return b.join()
def litera():
    b = Build('litera', 14); [b.box((x, y, .95), (.09, .09, 1.9), wood(1)) for x in (-1.05, 1.05) for y in (-.45, .45)]
    for z, c in ((.45, '#5a5a48'), (1.35, '#6a4a3a')): b.box((0, 0, z), (2.15, .95, .07), wood(0)); b.box((0, 0, z+.12), (2.0, .86, .16), cloth('#8a7f66', 'colchon'), bevel=.05); b.box((.25, .02, z+.21), (1.4, .9, .08), cloth(c, 'manta'+c[1:4]), (0, 0, .05), .03); b.box((-.8, 0, z+.24), (.36, .6, .13), cloth('#b5a98c', 'almohada'), bevel=.05)
    b.box((.6, -.75, .15), (.6, .35, .3), oliva(), (0, 0, .2), .02); return b.join()
def taller():
    b = Build('taller', 15); b.box((0, 0, .92), (3.0, 1.1, .09), wood(0), bevel=.01); [b.box((x, y, .45), (.10, .10, .9), wood(1)) for x in (-1.35, 1.35) for y in (-.42, .42)]; b.box((0, .0, .28), (2.7, .9, .05), wood(2)); b.box((0, .56, 1.65), (3.0, .06, 1.4), wood(2))
    for i in range(6): b.cyl((-1.25+.17*i, -.15, 1.03), .055, .62, iron() if i % 3 else red(), (math.pi/2, 0, 0), 8)
    b.cyl((.05, .15, 1.14), .15, .34, red(), seg=10); b.cyl((.42, .2, 1.10), .12, .26, flat('bidon', '#c9b23a', .3, 4, .3), seg=10); b.box((.95, -.1, 1.05), (.5, .4, .16), dark(), bevel=.02); b.box((.95, -.1, 1.18), (.42, .32, .1), iron()); b.tube([(.9, -.2, 1.2), (.6, -.35, 1.0), (.1, -.35, 1.0), (-.4, -.35, 1.05)], .014, red(), 4); b.tube([(1.0, -.2, 1.2), (.7, -.42, 1.0), (.0, -.42, .99)], .014, flat('cableA', '#d8c23a', .1), 4)
    for i in range(5): b.box((-1.1+.5*i, .50, 1.75+.2*(i % 2)), (.10, .05, .40), iron(), (0, .3*(i % 3-1), 0))
    b.cyl((-1.0, .05, .52), .19, .44, oliva(), seg=10); b.cyl((-.5, .05, .52), .19, .44, red(), seg=10); b.box((.5, 0, .46), (.8, .5, .32), oliva(), bevel=.02); b.cyl((1.9, .1, .45), .30, .9, flat('bidonA', '#3f5a6a', .3, 4, .4, '#6b3a1f'), seg=12); b.sph((0, .1, 2.35), .10, glow()); return b.join()
def generador():
    b = Build('generador', 16); [b.tube([(s*.5, -.8, .1), (s*.5, -.8, 1.0), (s*.5, .8, 1.0), (s*.5, .8, .1)], .04, red(), 6) for s in (-1, 1)]; b.box((0, 0, .85), (.85, 1.1, .32), red(), bevel=.05); b.box((0, .25, .42), (.7, .7, .52), iron(), bevel=.03); b.cyl((0, -.45, .42), .27, .55, dark(), (math.pi/2, 0, 0), 12); b.cyl((.45, .55, .6), .06, .6, iron(), seg=7); b.cyl((.9, -.3, .3), .20, .6, flat('gasoil', '#a5432e', .3, 4, .4), seg=10); return b.join()
def arsenal():
    b = Build('arsenal', 17); r = b.r
    for x, y, z, a in ((0, 0, .22, .05), (.1, .02, .64, -.06), (1.5, .1, .22, .2)): b.box((x, y, z), (1.35, .62, .40), oliva(), (0, 0, a), .02); [b.box((x+s*.5, y, z), (.06, .66, .42), wood(1), (0, 0, a)) for s in (-1, 1)]
    b.box((1.5, .55, .5), (1.35, .05, .55), oliva(), (-.3, 0, .2)); [b.box((1.1+.22*i, .1, .46), (.06, .5, .08), dark(), (0, 0, .2)) for i in range(4)]
    for i in range(3): b.cyl((-1.05, -.25+.25*i, .55), .055, 1.05, oliva(), (0, .22, 0), 8); b.cyl((-.93, -.25+.25*i, 1.13), .10, .34, red(), (0, .22, 0), 8, r2=.02)
    return b.join()
def fpv():
    b = Build('fpv', 18); dk = dark(); b.box((0, 0, 0), (.20, .34, .07), dk, bevel=.01); b.box((0, .02, .08), (.12, .20, .08), flat('bat', '#c9b23a', .2), bevel=.01); b.box((0, -.20, .05), (.07, .06, .07), iron())
    for s in (-1, 1):
        for t in (-1, 1): b.box((s*.17, t*.17, 0), (.05, .42, .035), dk, (0, 0, -s*t*.785)); b.cyl((s*.31, t*.31, .05), .035, .07, iron(), seg=7); b.cyl((s*.31, t*.31, .10), .20, .006, flat('helice', '#6a6a66', .1), seg=12)
    b.cyl((0, -.18, -.10), .065, .46, oliva(), (math.pi/2, 0, 0), 9); b.cyl((0, -.52, -.10), .10, .24, red(), (math.pi/2, 0, 0), 9, r2=.02); return b.join()
def ied():
    b = Build('ied', 19); monton(b, .35, .62, 8, .30, 8); b.cyl((0, .05, .14), .17, .34, flat('garrafa', '#b8a15a', .3, 5, .5), (0, 1.3, .4), 9); b.cyl((.05, -.22, .10), .09, .5, iron(), (0, 1.45, .1), 8); b.box((-.22, -.05, .16), (.16, .11, .07), dark()); b.tube([(-.2, -.05, .2), (-.05, -.3, .22), (.3, -.35, .06), (.8, -.5, .04)], .013, red(), 4); return b.join()
def mortero():
    b = Build('mortero', 20); b.cyl((0, .1, .06), .55, .10, iron(), seg=12); b.cyl((0, -.18, .85), .13, 1.75, flat('tubo', '#5d6560', .35, 5, .4, '#6b3a1f'), (.42, 0, 0), 12); [b.tube([(0, -.42, 1.25), (s*.5, -.95, .02)], .035, iron(), 6) for s in (-1, 1)]; r = b.r
    for i in range(5): b.cyl((.75+.05*(i % 2), -.3+.24*i, .13), .09, .55, red() if i % 2 else oliva(), (0, 1.5, .1*i), 8, r2=.05)
    b.box((-.85, .1, .2), (.55, .9, .4), wood(0), (0, 0, .2), .02); return b.join()
def carga():
    b = Build('carga', 21); [b.cyl((x, y, .38), .24, .76, m, seg=10) for x, y, m in ((-.45, -.4, red()), (.1, -.45, flat('gas', '#4a7a9a', .3, 4, .3)), (.55, -.3, red()), (-.4, .2, flat('gas', '#4a7a9a', .3)), (.15, .15, red()), (.6, .3, flat('gas', '#4a7a9a', .3)))]; b.tube([(-.45, -.4, .8), (.1, -.45, .95), (.55, -.3, .8), (.6, .3, .9), (.15, .15, .95), (-.4, .2, .8)], .025, flat('cableA', '#d8c23a', .1), 5); b.box((0, -.1, .84), (.3, .2, .12), dark()); return b.join()
if __name__ == '__main__':
    reset(); obs = [f() for f in (boca, escalera, puntal, litera, taller, generador, arsenal, fpv, ied, mortero, carga)]; print(sum(tris(o) for o in obs), 'tris')
    if len(sys.argv) > 1 and sys.argv[1] == 'p':
        bpy.ops.mesh.primitive_plane_add(size=90); bpy.context.object.data.materials.append(soil())
        for i, o in enumerate(obs): o.location = ((i % 4)*5.6+(i//4)*3, (i % 4)*2-(i//4)*5.5, .5 if o.name == 'fpv' else 0)
        preview(sys.argv[2], (1400, 900), 26, (11, -3, 1), 10)
    else: bake(obs, 'tunel', 1024, 6, spread=9)
