"""Cascotes sueltos: montones pequeños y placas con ferralla que van quedando donde cae cada trozo de edificio.
Uso: python ruinas.py [p salida.png]"""
from lib import *
from buildings import plaster, concrete, brick, rust, burnt, wood

def monton(name, seed, mats, w=4.6, d=3.8, h=1.15, n=46, placas=.3, hierros=5):
    """Montículo bajo: manto irregular de polvo y cascotes con trozos de muro encima."""
    b = Build(name, seed); r = b.r; o = r.uniform(0, 90)
    def hh(x, y): k = max(0, 1-(x/(w*.56))**2-(y/(d*.56))**2); return h*(k**.8)*(.7+.7*noise.noise(Vector((x*.7, y*.7, o))))
    b.sheet(lambda u, v: ((u-.5)*w*1.2, (v-.5)*d*1.2, hh((u-.5)*w*1.2, (v-.5)*d*1.2)+.12*noise.noise(Vector((u*9, v*8, o)))-.02-.42*max(0, ((2*u-1)**2+(2*v-1)**2)-.72)), 11, 9, mats[0], smooth=False)
    for i in range(n):
        a = r.uniform(0, 6.283); q = abs(r.gauss(0, .5)); x, y = math.cos(a)*q*w*.5, math.sin(a)*q*d*.5; z = hh(x, y); m = r.choice(mats); s = r.uniform(.16, .62)
        if r.random() < placas: b.box((x, y, z+.08), (r.uniform(.7, 1.7), r.uniform(.5, 1.2), .16), m, (r.uniform(-.6, .6), r.uniform(-.6, .6), r.uniform(0, 6)), jitter=.07)
        else: b.box((x, y, z+s*.18), (s, s*r.uniform(.5, 1), s*r.uniform(.4, .9)), m, tuple(r.uniform(0, 6) for _ in range(3)), jitter=s*.14)
    for i in range(hierros):
        a = r.uniform(0, 6.283); x, y = r.gauss(0, w*.2), r.gauss(0, d*.2); z = hh(x, y); b.tube([(x, y, z-.1), (x+math.cos(a)*.35, y+math.sin(a)*.35, z+r.uniform(.4, .9)), (x+math.cos(a)*.9, y+math.sin(a)*.9, z+r.uniform(.2, 1.0))], .025, rust(), 4)
    return b.join()

def placa(name, seed, m, w=3.4, d=2.6):
    """Trozo de forjado roto, tumbado, con las varillas al aire."""
    b = Build(name, seed); r = b.r; N = 9; P = [(math.cos(i/N*6.283)*w*.5*r.uniform(.72, 1.12), math.sin(i/N*6.283)*d*.5*r.uniform(.72, 1.12)) for i in range(N)]
    b.poly([(x, y, .24) for x, y in P]+[(x*1.02, y*1.02, 0) for x, y in P], [tuple(range(N)), tuple(range(2*N-1, N-1, -1))]+[(i, i+N, (i+1) % N+N, (i+1) % N) for i in range(N)], m)
    for i in range(N):
        x, y = P[i]; k = 1/math.hypot(x, y); [b.tube([(x*.92+j*.16, y*.92, .12), (x+x*k*.35+j*.16, y+y*k*.35, .14+r.uniform(0, .2)), (x+x*k*r.uniform(.6, 1.0)+j*.16, y+y*k*.8, r.uniform(0, .7))], .022, rust(), 4) for j in (0, 1)]
    for i in range(12): s = r.uniform(.12, .4); b.box((r.uniform(-w*.6, w*.6), r.uniform(-d*.6, d*.6), .2), (s, s*.7, s*.5), m, tuple(r.uniform(0, 6) for _ in range(3)), jitter=s*.1)
    return b.join()

if __name__ == '__main__':
    reset(); hor, lad, yes = concrete('horm_o', '#b0aa9d', '#857e73'), brick('lad_r', '#8d4a34', '#6f3525', '#a08d7a', 1.0), plaster('yeso_c', '#cbb994', '#a08c69', '#8d6b48'); q = burnt(concrete(), 'con'); pol = concrete('polvo_c', '#aaa294', '#80786b')
    obs = [monton('cascote_1', 3, [pol, hor, yes, hor, q]), monton('cascote_2', 8, [pol, lad, yes, lad, hor, q]), monton('cascote_3', 21, [pol, hor, q, lad, yes, hor], 5.6, 4.6, .55, 40, .5, 7), placa('placa', 5, hor), monton('adobe', 12, [brick()], 4.2, 3.4, .8, 40, .12, 0)]
    for o in obs: print(o.name, tris(o))
    if len(sys.argv) > 1:
        from buildings import sand
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*5.4-10, i*5.4-10, 0)
        preview(sys.argv[2], (1300, 560), 34, (0, 0, .5), 12)
    else: bake(obs, 'ruinas', 1024, 6, spread=16)
