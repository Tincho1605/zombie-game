"""Muralla del jugador: tramo de hormigón con pasarela, tramo con foco, tramo roto y alambrada."""
from lib import *
from buildings import *
from vehicles import wheel, cab, tyre
from frontier import scrap, canvas

def seg(name, seed, lamp=False, broken=False):
    b = Build(name, seed); r = b.r; c = concrete(); dk = dark(); m = metal('#6d7274'); bag = canvas('#a58c5c'); W = 2.0
    if broken:
        for x, h in ((-1.6, 1.5), (-.8, .8), (1.5, 1.2)): b.box((x, 0, h/2), (.8, 1.5, h), c, (r.uniform(-.1, .1), r.uniform(-.2, .2), 0), .06)
        for i in range(16): s = r.uniform(.2, .6); b.box((r.uniform(-2, 2), r.uniform(-1.6, 1.6), s*.3), (s, s*.8, s*.6), c, (r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(0, 3)), .03)
        for i in range(7): x = r.uniform(-1.8, 1.8); b.tube([(x, r.uniform(-.5, .5), .4), (x+r.uniform(-.4, .4), r.uniform(-.9, .9), r.uniform(1.2, 2.1))], .025, scrap(), 4)
        return b.join()
    # dos paños de bloques con relleno y pasarela de chapa
    for s in (-1, 1):
        for i in range(2): b.box((-1+i*2, s*.74, 1.05), (1.96, .34, 2.1), c, bevel=.05); b.box((-1+i*2, s*.86, .22), (1.96, .5, .44), c, bevel=.07)
        for i in range(5): b.sph((-1.6+i*.8, s*.80, 2.28), .42, bag, (1, .5, .42), 2, (0, 0, r.uniform(-.12, .12)), .06, 3)
        if seed % 2: [b.sph((-1.2+i*.8, s*.80, 2.54), .40, bag, (1, .5, .4), 2, (0, 0, r.uniform(-.12, .12)), .06, 3) for i in range(1 if s > 0 else 2)]
    b.box((0, 0, 1.0), (4.0, 1.2, 1.96), flat('relleno', '#8a7350', .3, 2, .4), bevel=.02); b.box((0, 0, 2.03), (4.0, 1.16, .08), m); [b.box((x, 0, 2.08), (.06, 1.1, .03), dk) for x in (-1.5, -.75, 0, .75, 1.5)]
    # concertina a los dos lados
    for s in (-1, 1):
        N = 66; b.tube([(-2+4*i/N, s*1.42+math.cos(i*1.05)*.27, .33+math.sin(i*1.05)*.29) for i in range(N+1)], .017, m, 3)
        [b.tube([(x, s*1.42, 0), (x, s*1.42, .85)], .03, scrap(), 4) for x in (-1.9, 0)]
    if lamp:
        b.tube([(0, 0, 2.0), (0, 0, 5.6)], .09, dk, 7); b.box((0, 0, 5.6), (1.5, .14, .12), dk); lit = flat('focoL', '#fff2c8', .03, 1, 0, ao=.1, ao2=0)
        for s in (-1, 1):
            for x in (-.45, .45): b.box((x, s*.22, 5.42), (.62, .22, .46), dk, (s*.5, 0, 0), .03); b.box((x, s*.35, 5.35), (.5, .03, .34), lit, (s*.5, 0, 0))
        b.box((.6, 0, 2.4), (.5, .5, .7), flat('caja', '#4d5a3a', .2, 2), bevel=.03)
    return b.join()

if __name__ == '__main__':
    prev = len(sys.argv) > 1 and sys.argv[1] == 'p'; reset(); obs = [seg('ramp_1', 1), seg('ramp_2', 2), seg('ramp_lamp', 4, True), seg('ramp_broken', 5, broken=True)]
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*4, 0, 0)
        preview(sys.argv[2], (1200, 560), 22, (6, 0, 1.6), 12)
    else: bake(obs, 'rampart', 1024, 6, spread=16)
