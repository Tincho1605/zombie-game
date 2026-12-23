"""Fortificación de campaña: trinchera por módulos de 2 m, alambrada, sacos, gavión, erizo, foso con estacas, nido de ametralladora y trampa de bengala.
El suelo queda a z=0; lo excavado baja hasta -HONDO. Uso: python zanjas.py [p salida.png]"""
from lib import *
from buildings import rust, wood, metal, dark, bags as _bags, sand
from usarmy import carc, GRN, ammo

HONDO = 1.55
def bags(b, pts, h=3, m=None): _bags(b, [(p[0], p[1], p[2] if len(p) > 2 else 0) for p in pts], h, m)
TIERRA = lambda: flat('tierra_z', '#7a5836', .42, 2.6, .10, '#3f2a19', ao=1.0)
HUMEDA = lambda: flat('tierra_h', '#4b3522', .4, 3, 0, '#2a1c11', ao=.8)
TABLA = lambda: flat('tabla_z', '#80664a', .35, 5, .15, '#4a3826', ao=1.1)
nz = lambda x, y, s: noise.noise(Vector((x, y, s)))

def piso():
    b = Build('zanja_piso', 3); r = b.r; t = TABLA()
    b.sheet(lambda u, v: ((u-.5)*2.02, (v-.5)*2.02, -HONDO+.06*nz(u*4, v*4, 1)*(4*u*(1-u))), 6, 6, HUMEDA())
    for y in (-.36, .36): b.box((0, y, -HONDO+.09), (2.0, .08, .09), t)
    for i in range(6): b.box((-.83+i*.333, 0, -HONDO+.16), (.23, 1.06, .045), t, (0, r.uniform(-.02, .02), r.uniform(-.05, .05)), .01)
    return b.join()

def pared(name, seed, sacos):
    """Cara que da a -y: talud revestido de tablas con pies derechos, labio y parapeto por fuera."""
    b = Build(name, seed); r = b.r; t = TABLA(); so = TIERRA()
    b.sheet(lambda u, v: ((u-.5)*2.02, -.90-.10*v+.03*nz(u*5, v*5, seed), -HONDO+v*(HONDO+.05)), 8, 6, HUMEDA())
    z = -HONDO+.06
    while z < -.12:
        h = r.uniform(.17, .24); b.box((r.uniform(-.02, .02), -.83-.10*(z+HONDO)/HONDO, z+h/2), (2.0, .05, h-.025), t, (.05, r.uniform(-.012, .012), 0), .008); z += h
    for x in (-.62, .62): b.cyl((x+r.uniform(-.06, .06), -.76, -HONDO/2+.04), .055, HONDO+.12, wood(), (.06, 0, 0), 7)
    # labio y parapeto: más alto hacia el enemigo, con la tierra suelta que cae por fuera
    def par(u, v):
        x = (u-.5)*2.04; y = -.90-v*1.75; q = max(0, math.sin(min(1, v*1.12)*3.1416))**.75
        return (x, y, .04+.52*q+.12*q*nz(x*1.7+seed*3, y*1.7, seed)+.05*q*nz(x*5, y*5, seed)-(.09 if v > .97 else 0))
    b.sheet(par, 12, 12, so)
    for i in range(9): b.sph((r.uniform(-1, 1), -2.3-r.uniform(0, .55), .02), r.uniform(.05, .13), so, sub=1, rough=.4, freq=3, smooth=False)
    if sacos: bags(b, [(-.98, -1.22, .40), (.98, -1.22, .40)], 2)
    else:
        for x in (-.5, .55): b.sph((x, -1.3, .60), .2, so, (1.5, 1, .5), 1, rough=.5, freq=3, smooth=False)
    return b.join()

def esquina():
    """Relleno del parapeto en una esquina exterior (cuadrante -x, -y)."""
    b = Build('zanja_esquina', 9); so = TIERRA(); r = b.r
    def f(u, v):
        a = v*math.pi/2; d = u*1.75; q = max(0, math.sin(min(1, u*1.12)*3.1416))**.75; x = -.90-d*math.sin(a); y = -.90-d*math.cos(a)
        return (x, y, .04+.50*q+.12*q*nz(x*1.7, y*1.7, 4)-(.09 if u > .97 else 0))
    b.sheet(f, 11, 9, so); [b.sph((-.9-1.5*math.sin(a), -.9-1.5*math.cos(a), .02), r.uniform(.06, .13), so, sub=1, rough=.4, freq=3, smooth=False) for a in (.3, .8, 1.3)]; return b.join()

def poste(seed=5):
    """Esquinero interior: cierra el revestimiento entre dos paredes."""
    b = Build('zanja_poste', seed); b.cyl((-.80, -.80, -HONDO/2+.05), .075, HONDO+.16, wood(), (0, 0, 0), 8); return b.join()

def codo():
    """Remate donde la zanja dobla hacia dentro."""
    b = Build('zanja_codo', 6); t = TABLA(); b.box((-.99, -.99, -HONDO/2+.03), (.27, .27, HONDO+.06), t, bevel=.01); b.sph((-1.1, -1.1, .12), .34, TIERRA(), (1.2, 1.2, .6), 2, rough=.4, freq=3); return b.join()

def alambre(name, seed, roto=False):
    """Alambrada de concertina triple de 4 m: dos rollos abajo, uno encima y piquetes."""
    b = Build(name, seed); r = b.r; m = flat('acero_w', '#9ba0a0', .15, 6, .12, '#6d5138', ao=0); pk = flat('piquete', '#4e5344', .2, 4, .3, ao=.4)
    def coil(y, z, R, n, ph, squash=1, l=4.1):
        P = []; N = 11
        for i in range(n*N+1): t = i/(n*N); a = t*n*6.2832+ph; k = R*(1+.10*math.sin(t*23+ph)); P.append(((t-.5)*l+math.sin(a*2+ph)*.05, y+math.cos(a)*k, max(.03, z+math.sin(a)*k*squash)))
        b.tube(P, .021, m, 3)
        for i in range(0, len(P), 3): p = P[i]; a = r.uniform(0, 3.14); b.tube([(p[0]-math.cos(a)*.075, p[1], p[2]-math.sin(a)*.075), (p[0]+math.cos(a)*.075, p[1], p[2]+math.sin(a)*.075)], .014, m, 3)
    if roto: coil(-.4, .16, .55, 8, 0, .22); coil(.5, .12, .5, 7, 2, .2, 3.6); [b.tube([(x, y, 0), (x+.5, y+.3, .35)], .035, pk, 4) for x, y in ((-1.4, -.3), (1.1, .4))]; return b.join()
    coil(-.52, .54, .52, 10, 0); coil(.52, .54, .52, 10, 1.7); coil(0, 1.28, .47, 10, .8)
    for x in (-1.9, 0): [b.tube([(x+r.uniform(-.05, .05), y, 0), (x+r.uniform(-.06, .06), y, h)], .035, pk, 5) for y, h in ((-.52, 1.15), (.52, 1.15), (0, 1.85))]
    for z in (.95, 1.62): b.tube([(-2.05, 0, z), (-1, .02, z-.05), (0, 0, z), (1, -.02, z-.05), (2.05, 0, z)], .012, m, 3)
    return b.join()

def sacos(name, seed, bajo=False):
    """Muro de sacos terreros de 2 m a la altura del pecho, trabado a soga y tizón."""
    b = Build(name, seed); r = b.r
    if bajo:
        bags(b, [(-1, 0), (1, 0)], 2); [b.sph((r.uniform(-1.3, 1.3), r.uniform(-1, 1), .1), .32, flat('bag', '#a98d60', .35, 5, .35, '#5f4b30'), (1, .62, .3), 1, (0, 0, r.uniform(0, 3))) for _ in range(6)]; return b.join()
    for y, h in ((-.26, 7), (.26, 6)): bags(b, [(-.98, y), (1.0, y)], h)
    b.box((0, 0, .5), (1.96, .7, .95), sand()); return b.join()

def gavion(name, seed, roto=False):
    """Dos celdas de malla y geotextil llenas de tierra: 4 x 2 m y 2,3 m de alto."""
    b = Build(name, seed); r = b.r; c = flat('geotex', '#a39372', .3, 3, .35, '#5c4d33', ao=1.2); m = flat('malla', '#7f8480', .15, 6, .2, ao=0); so = TIERRA()
    for s in (-1, 1):
        H = r.uniform(.7, 1.3) if roto else 2.25
        def lado(u, v, s=s, H=H):
            a = u*6.2832; k = 7; cs, sn = math.cos(a), math.sin(a); q = (abs(cs)**k+abs(sn)**k)**(-1/k); o = 1+.05*math.sin(v*3.14)+.02*nz(u*9, v*5, seed+s); return (s*1.0+cs*q*.97*o, sn*q*.92*o, v*H*(1+(.35*nz(u*6, 0, seed) if roto else 0)))
        b.sheet(lado, 32, 6, c); b.sheet(lambda u, v, s=s, H=H: (s*1.0+(u-.5)*1.9, (v-.5)*1.8, H-.10+.26*math.sin(u*3.14)*math.sin(v*3.14)+.1*nz(u*5, v*5, seed)-(.35 if roto else 0)), 9, 9, so)
        if not roto:
            for z in (.02, .56, 1.12, 1.68, 2.24): b.tube([(s*1.0+x*1.0, y*.955, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], .022, m, 3)
            for y in (-1, 1): [b.tube([(s*1.0-.97+i*.485, y*.965, 0), (s*1.0-.97+i*.485, y*.965, H)], .016, m, 3) for i in range(5)]
            for x in (-1, 1): [b.tube([(s*1.0+x*1.01, -.92+i*.46, 0), (s*1.0+x*1.01, -.92+i*.46, H)], .016, m, 3) for i in range(5)]
    if roto: [b.sph((r.uniform(-2, 2), r.uniform(-1.8, 1.8), .05), r.uniform(.15, .4), so, (1.2, 1, .5), 1, rough=.5, freq=3, smooth=False) for _ in range(16)]
    return b.join()

def erizo():
    """Erizo contracarro: tres vigas soldadas en cruz."""
    b = Build('erizo', 6); m = rust(); e = [Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))]; q = Vector((1, 1, 1)).normalized().rotation_difference(Vector((0, 0, 1))); L = 2.15; ofs = [Vector((0, .12, .12)), Vector((.12, 0, -.12)), Vector((-.12, -.12, 0))]
    for v, o in zip(e, ofs):
        d = q @ v; p = q @ o; R = d.to_track_quat('Z', 'Y').to_euler(); up = L/2*abs((q @ e[0]).z)+.05
        for a, w in (((.11, 0, 0), (.035, .26, L)), ((-.11, 0, 0), (.035, .26, L)), ((0, 0, 0), (.22, .035, L))): c = Vector(a); c.rotate(R); b.box((p.x+c.x, p.y+c.y, up+p.z+c.z), w, m, tuple(R))
    b.cyl((0, 0, L/2*abs((q @ e[0]).z)+.05), .30, .05, m, seg=6); return b.join()

def foso():
    b = Build('foso', 8); r = b.r; h = HUMEDA(); D = 1.7; w = flat('estaca', '#9b7f55', .3, 5, .1, '#4b2a1c', ao=.8)
    b.sheet(lambda u, v: ((u-.5)*2.02, (v-.5)*2.02, -D+.08*nz(u*4, v*4, 2)), 6, 6, h)
    for k in range(4):
        a = k*math.pi/2; c, s = math.cos(a), math.sin(a)
        def f(u, v, c=c, s=s): x = (u-.5)*2.02; y = -1.0+.05*nz(u*5, v*5, k); return (x*c-y*s, x*s+y*c, -D+v*(D+.03))
        b.sheet(f, 7, 6, h)
        def g(u, v, c=c, s=s): x = (u-.5)*(2.02+v*1.0); y = -1.0-v*.5; return (x*c-y*s, x*s+y*c, .03+.10*math.sin(min(1, v*1.15)*3.14)+.03*nz(u*6, v*3, k))
        b.sheet(g, 8, 4, TIERRA())
    for i in range(4):
        for j in range(4): x, y = -.68+i*.45+r.uniform(-.09, .09), -.68+j*.45+r.uniform(-.09, .09); H = r.uniform(.75, 1.1); b.cyl((x, y, -D+H/2), .05, H, w, (r.uniform(-.14, .14), r.uniform(-.14, .14), 0), 6, .004)
    return b.join()

def tapa():
    """Cubierta del foso: ramas, hojas y tierra encima."""
    b = Build('foso_tapa', 9); r = b.r; w = wood(); so = TIERRA(); hj = [flat('hoja1', '#6f6a3a', .4, 4, .3, ao=.5), flat('hoja2', '#8a7646', .4, 4, .35, ao=.5)]
    b.sheet(lambda u, v: ((u-.5)*2.3, (v-.5)*2.3, .05+.05*nz(u*4, v*4, 5)+.04*math.sin(u*3.14)*math.sin(v*3.14)), 10, 10, so)
    for i in range(9): a = r.choice((0, 1.57))+r.uniform(-.2, .2); x, y = r.uniform(-.8, .8), r.uniform(-.8, .8); b.tube([(x-math.cos(a)*.75, y-math.sin(a)*.75, .10), (x+math.cos(a)*.75, y+math.sin(a)*.75, .13)], .025, w, 4)
    for i in range(26): x, y, a, q = r.uniform(-1.05, 1.05), r.uniform(-1.05, 1.05), r.uniform(0, 6.28), r.uniform(.12, .24); b.poly([(x, y, .12), (x+math.cos(a-.5)*q, y+math.sin(a-.5)*q, .16), (x+math.cos(a)*q*1.8, y+math.sin(a)*q*1.8, .12), (x+math.cos(a+.5)*q, y+math.sin(a+.5)*q, .16)], [(0, 1, 2, 3)], r.choice(hj))
    return b.join()

def nido():
    """Asentamiento de ametralladora: hoyo de 4 x 4 m, anillo de sacos con tronera, máquina en trípode y munición."""
    b = Build('nido', 10); r = b.r; D = .95; h = HUMEDA(); t = TABLA(); dk = dark(); so = TIERRA()
    b.sheet(lambda u, v: ((u-.5)*4.03, (v-.5)*4.03, -D+.05*nz(u*7, v*7, 3)), 10, 10, h)
    for k in range(4):
        a = k*math.pi/2; c, s = math.cos(a), math.sin(a)
        def f(u, v, c=c, s=s): x = (u-.5)*4.03; y = -1.98+.06*nz(u*8, v*4, k); return (x*c-y*s, x*s+y*c, -D+v*(D+.05))
        b.sheet(f, 12, 4, h)
        for i in range(4): x, y, z = 0, -1.90, -D+.13+i*.22; b.box((x*c-y*s, x*s+y*c, z), (3.9, .05, .19), t, (0, 0, a), .008)
        def g(u, v, c=c, s=s): x = (u-.5)*(4.03+v*2.72); y = -2.0-v*1.35; return (x*c-y*s, x*s+y*c, .03+.34*math.sin(min(1, v*1.12)*3.14)+.05*nz(u*9, v*4, k))
        b.sheet(g, 16, 7, so)
    R = lambda a, d: (math.sin(a)*d, -math.cos(a)*d*.98)
    P = [(*R(.24+i*(6.2832-.48)/20, 2.42), .18) for i in range(21)]; bags(b, P, 4); bags(b, [(-.62, -2.42, .18), (.62, -2.42, .18)], 2)
    # máquina en trípode apuntando a -y
    z = .62; [b.tube([(0, -1.35, z), (x, y, -.02 if y < -1.6 else -.35)], .035, dk, 5) for x, y in ((-.42, -1.75), (.42, -1.75), (0, -.55))]; b.box((0, -1.35, z+.08), (.16, .75, .2), dk, bevel=.02); b.cyl((0, -2.2, z+.12), .035, 1.1, dk, (math.pi/2, 0, 0), 8); b.cyl((0, -2.72, z+.12), .055, .16, dk, (math.pi/2, 0, 0), 8); b.box((0, -.92, z+.05), (.09, .22, .24), dk); b.box((.24, -1.4, z-.02), (.22, .32, .22), GRN(), bevel=.02)
    for x, y, a in ((1.3, .8, .2), (1.35, 1.25, -.1), (-1.4, 1.1, .5)): b.box((x, y, -D+.22), (.5, .28, .36), GRN(), (0, 0, a), .02)
    b.tube([(.24, -1.3, z), (.42, -1.1, z-.3), (.7, -.7, z-.75)], .03, metal('#a98b45'), 5); return b.join()

def bengala():
    b = Build('bengala', 11); g = GRN(); m = metal(); b.tube([(0, 0, 0), (0, 0, .55)], .03, dark(), 5); b.cyl((.05, 0, .5), .07, .28, g, seg=8); b.cyl((.05, 0, .66), .05, .05, flat('rojo_b', '#a33322', .1, 4, .1, ao=0), seg=8); b.tube([(1.9, 0, 0), (1.9, 0, .35)], .025, wood(), 4); b.tube([(.05, 0, .42), (1.0, 0, .36), (1.9, 0, .32)], .012, m, 3); return b.join()

if __name__ == '__main__':
    reset(); obs = [piso(), pared('zanja_pared', 4, False), pared('zanja_sacos', 5, True), esquina(), poste(), codo(), alambre('alambre', 11), alambre('alambre_roto', 12, True), sacos('sacos', 21), sacos('sacos_roto', 22, True), gavion('gavion', 31), gavion('gavion_roto', 32, True), erizo(), foso(), tapa(), nido(), bengala()]
    for o in obs: print(o.name, tris(o))
    if len(sys.argv) > 1:
        # el suelo de la muestra se abre donde hay zanja
        bm = bmesh.new(); O = {o.name: o for o in obs}; cells = {(i, 0) for i in range(-4, 3)} | {(2, 1), (2, 2), (3, 2), (4, 2), (5, 2)}; hoyo = {(2*i, 2*j) for i, j in cells} | {(-14, 8), (10, -8), (10, -6), (12, -8), (12, -6)}
        for i in range(-20, 21):
            for j in range(-14, 15):
                if (2*i, 2*j) in hoyo: continue
                bm.faces.new([bm.verts.new((2*i+x, 2*j+y, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        me = bpy.data.meshes.new('s'); bm.to_mesh(me); gr = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(gr); me.materials.append(sand())
        def put(n, x, y, rz=0): o = O[n].copy(); o.location = (x, y, 0); o.rotation_euler = (0, 0, rz); bpy.context.scene.collection.objects.link(o)
        S4 = [(0, -1), (1, 0), (0, 1), (-1, 0)]
        for (i, j) in cells:
            put('zanja_piso', 2*i, 2*j, 0 if (i+1, j) in cells or (i-1, j) in cells else math.pi/2); fr = [(i+a, j+c) not in cells for a, c in S4]
            for k in range(4):
                if fr[k]: put('zanja_sacos' if k == 0 else 'zanja_pared', 2*i, 2*j, k*math.pi/2)
                if fr[k] and fr[k-1]: put('zanja_esquina', 2*i, 2*j, k*math.pi/2); put('zanja_poste', 2*i, 2*j, k*math.pi/2)
        for k in range(4): put('alambre', -8+k*4, -7)
        put('alambre_roto', 8.3, -11.5); put('sacos', -6, 6); put('sacos', -4, 6); put('sacos', -2, 6); put('sacos_roto', 0, 6.2); put('gavion', -13, -2, math.pi/2); put('gavion', -13, 2, math.pi/2); put('gavion_roto', -13, -6.4, math.pi/2); put('erizo', 6, 8); put('erizo', 9, 9, .7); put('foso', -14, 8); put('foso_tapa', -10, 9); put('nido', 11, -7); put('bengala', 2, 9)
        for o in obs: o.location = (0, 0, -90)
        preview(sys.argv[1], (1700, 1000), 40, (0, 0, 0), 10)
    else: bake(obs, 'zanjas', 2048, 6, ground=False, spread=30)
