"""Edificios: bloques de pisos, casas, muros, búnker, hospital, depósito, antena, cuartel y sus ruinas."""
from lib import *

# ---------- materiales ----------
def plaster(name, base, dark, patch):
    def f(n):
        z = n.sep(n.pos)[2]
        c = n.mix(n.ramp(n.noise(.35, 6, .65), [(.35, (0,0,0)), (.65, (1,1,1))]), base, dark)
        # desconchones
        k = n.ramp(n.noise(.55, 9, .72, n.scale(n.pos, 1, (9, 2, 4))), [(.56, (0,0,0)), (.585, (1,1,1))])
        c = n.mix(k, c, patch)
        # chorretones verticales
        st = n.noise(1, 5, .7, n.scale(n.pos, (2.2, 2.2, .12)))
        c = n.mix(n.ramp(st, [(.5, (0,0,0)), (.75, (.75,.75,.75))]), c, (.10, .075, .055))
        # suciedad en la base
        b = n.math('SUBTRACT', 1.0, n.math('DIVIDE', z, 2.2), True)
        c = n.mix(n.math('MULTIPLY', b, n.noise(1.4, 6)), c, (.28, .18, .10))
        c = n.mix(n.math('MULTIPLY', n.noise(7, 8, .8), .35), c, dark)
        return n.finish(c, ao=2.2, dust=.25)
    return mat(name, f)

def concrete(name='concrete', a='#8f8a82', b='#5f5a54'):
    def f(n):
        c = n.mix(n.noise(.6, 9, .7), a, b)
        c = n.mix(n.ramp(n.noise(.25, 6, .7, n.scale(n.pos, 1, (5, 5, 5))), [(.5, (0,0,0)), (.7, (.7,.7,.7))]), c, '#3f3a35')
        return n.finish(c, ao=2.0, dust=.3)
    return mat(name, f)

def roofing():
    def f(n):
        c = n.mix(n.noise(.5, 9, .7), '#a39c90', '#6e675d')
        c = n.mix(n.ramp(n.noise(.3, 7, .7, n.scale(n.pos, 1, (3, 8, 1))), [(.48, (0,0,0)), (.6, (.8,.8,.8))]), c, '#4b453e')
        c = n.mix(n.math('MULTIPLY', n.ramp(n.voronoi(.35, feature='DISTANCE_TO_EDGE'), [(0, (1,1,1)), (.02, (0,0,0))]), .6), c, '#2f2a26')
        return n.finish(c, ao=2.0, dust=.7)
    return mat('roof', f)

def brick(name='brick', a='#b07c49', b='#8a5a33', mortar='#6b4a2e', sc=1.0):
    def f(n):
        # proyección según la orientación de la cara
        g = n.sep(n.geo.outputs['Normal']); p = n.sep(n.pos)
        ax = n.math('GREATER_THAN', n.math('ABSOLUTE', g[0]), .7)
        u = n.n('ShaderNodeMix', {0: ax, 2: p[0], 3: p[1]}).outputs[0]
        v = n.n('ShaderNodeCombineXYZ', {0: u, 1: p[2], 2: 0.0}).outputs[0]
        wob = n.n('ShaderNodeVectorMath', {0: v, 1: n.n('ShaderNodeVectorMath', {0: n.n('ShaderNodeTexNoise', {'Vector': n.pos, 'Scale': 2.5}).outputs[1], 1: (.09, .09, .09)}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
        br = n.n('ShaderNodeTexBrick', {'Vector': n.scale(wob, 1), 'Color1': rgba(a), 'Color2': rgba(b), 'Mortar': rgba(mortar),
             'Scale': 1.0 * sc, 'Mortar Size': .018, 'Brick Width': .46, 'Row Height': .2, 'Mortar Smooth': .3}).outputs[0]
        k = n.ramp(n.noise(.5, 8, .7), [(.52, (0,0,0)), (.60, (1,1,1))])
        c = n.mix(k, br, n.mix(n.noise(3, 6), '#c39a68', '#a67a4a'))
        c = n.mix(n.math('MULTIPLY', n.noise(1.2, 8, .75), .6), c, '#5e3f26')
        return n.finish(c, ao=1.6, dust=.6)
    return mat(name, f)

def glass(): return flat('glass', '#1a222a', .3, 1.2, .15, (.01, .012, .015), ao=.6)
def dark(): return flat('dark', '#17120e', .1, 2, 0, ao=.5)
def rust(): return flat('rust', '#7a4526', .4, 3, .3, '#2e1b12')
def metal(c='#6d6f70'): return flat('metal', c, .25, 5, .35)
def wood(): return flat('wood', '#8a6742', .35, 6, .3, '#3f2c1a')
def sand(): return flat('sandm', '#c39a62', .3, 2, .2, '#8f6b40')
def bag(): return flat('bag', '#a98d60', .35, 5, .35, '#5f4b30')
def char(): return flat('char', '#241c17', .4, 3, .25, '#080605')

def burnt(m, key):
    """Copia de un material con hollín."""
    k = key + '_burnt'
    if k in bpy.data.materials: return bpy.data.materials[k]
    c = m.copy(); c.name = k; t = c.node_tree
    em = next(x for x in t.nodes if x.type == 'EMISSION'); src = em.inputs[0].links[0].from_socket
    no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .35; no.inputs['Detail'].default_value = 7
    co = t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'], no.inputs['Vector'])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .4; r.color_ramp.elements[1].position = .6
    r.color_ramp.elements[0].color = (.13, .10, .08, 1); t.links.new(no.outputs[0], r.inputs[0])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    t.links.new(src, mx.inputs[6]); t.links.new(r.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], em.inputs[0])
    return c

# ---------- detalle de azotea ----------
def rooftop(b, w, d, h, n=6):
    r = b.r
    for _ in range(n):
        x, y = r.uniform(-w/2+1.2, w/2-1.2), r.uniform(-d/2+1.2, d/2-1.2); k = r.random()
        if k < .35:   # depósito de agua
            col = r.choice(['#2f5f9a', '#1b1b1d', '#d5d0c4']); m = flat('tank', col, .15)
            b.box((x, y, h+.25), (1.1, 1.1, .5), rust()); b.cyl((x, y, h+1.15), .55, 1.3, m, seg=14); b.cyl((x, y, h+1.85), .5, .18, m, r2=.15, seg=14)
        elif k < .6:  # aire acondicionado
            b.box((x, y, h+.4), (1.1, .5, .75), metal('#b8b4aa'), (0, 0, r.choice([0, 1.57]))); b.cyl((x, y-.27, h+.42), .26, .04, dark(), (1.57, 0, 0), 12)
        elif k < .8:  # parabólica
            b.cyl((x, y, h+.5), .04, 1, metal(), seg=5); b.sph((x, y, h+1.05), .55, metal('#c9c4ba'), (1, 1, .28), 2, (.9, 0, r.uniform(0, 6)))
        else:
            b.box((x, y, h+.18), (r.uniform(.6, 1.6), r.uniform(.6, 1.4), .35), r.choice([wood(), rust(), concrete()]), (0, 0, r.uniform(0, 3)))

def apartment(name, floors=5, bays=8, depth=11, wall=None, seed=1, balcony=.55, panel=False):
    """Bloque residencial con huecos reales de ventana, balcones, cornisas y caseta de escalera."""
    b = Build(name, seed); r = b.r
    bw, fh = 3.1, 3.0; W, H = bays * bw, floors * fh + .5
    con, gl, dk = concrete(), glass(), dark()
    trim = concrete('trim', '#a59b8b', '#776e62')
    core = b.box((0, 0, H/2), (W-.6, depth-.6, H), dk)
    def facade(length, nb, M, side):
        """Pared como rejilla de paños alrededor de cada hueco."""
        for f in range(floors):
            z0 = .5 + f * fh
            for i in range(nb):
                x0 = -length/2 + i * length/nb; cw = length/nb
                door = f == 0 and side == 0 and i % 4 == 1
                hole = r.random() > (.03 if side < 2 else .4)
                ww, wh, wz = (1.5, 2.3, 0) if door else (1.35, 1.45, .85)
                def q(a, c, e, g, m=wall, y=0, t=.3): b.box(M @ Vector((x0 + (a+c)/2, -y - t/2 + .3, z0 + (e+g)/2)), (c-a, t, g-e), m, (0, 0, M.to_euler().z))
                if not hole: q(0, cw, 0, fh); continue
                a = (cw-ww)/2
                q(0, a, 0, fh); q(a+ww, cw, 0, fh); q(a, a+ww, wz+wh, fh)
                if wz: q(a, a+ww, 0, wz)
                broken = r.random() < .3
                q(a, a+ww, wz, wz+wh, dk if broken else gl, -.18, .05)
                if not door:
                    q(a-.1, a+ww+.1, wz-.12, wz, trim, .12, .3)
                    if not broken: q(a+ww/2-.04, a+ww/2+.04, wz, wz+wh, trim, -.12, .06)
                    k = r.random()
                    if k < .18: q(a, a+ww*.5, wz, wz+wh, wood(), .06, .06)
                    elif k < .3: q(a+.2, a+1, wz-.75, wz-.2, metal('#b8b4aa'), .35, .4)
                if side < 2 and f > 0 and r.random() < balcony and not door:
                    q(.25, cw-.25, .0, .16, trim, 1.15, 1.2)
                    rail = r.random()
                    if rail < .55:
                        q(.25, cw-.25, .16, 1.0, wall, 1.2, .1); q(.25, .35, .16, 1.0, wall, 1.1, 1.1); q(cw-.35, cw-.25, .16, 1.0, wall, 1.1, 1.1)
                    else:
                        q(.25, cw-.25, .95, 1.02, rust(), 1.2, .05)
                        for t in range(9): xx = .28 + t*(cw-.56)/8; q(xx, xx+.04, .16, .95, rust(), 1.2, .04)
                    if r.random() < .35: q(.4, cw-.6, .3, 1.15, flat('cloth', r.choice(['#a8443a', '#4a6a8f', '#cfc6b2', '#6f7f4a']), .2), 1.27, .04)
            if panel: # juntas de panel prefabricado
                for i in range(nb+1): x = -length/2 + i*length/nb; b.box(M @ Vector((x, .0-.02, z0+fh/2)), (.07, .08, fh), dk, (0, 0, M.to_euler().z))
        for f in range(floors+1):
            b.box(M @ Vector((0, -.04, .5 + f*fh - .06)), (length+.12, .3, .16), trim, (0, 0, M.to_euler().z))
    R = lambda a, d: Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -d, 0))
    facade(W, bays, R(0, depth/2), 0); facade(W, bays, R(math.pi, depth/2), 1)
    ns = max(2, round(depth/3.4)); facade(depth, ns, R(math.pi/2, W/2), 2); facade(depth, ns, R(-math.pi/2, W/2), 3)
    b.box((0, 0, .25), (W+.5, depth+.5, .5), con)
    b.box((0, 0, H), (W, depth, .3), roofing())
    for sx, sy, px, py in ((W+.3, .3, 0, depth/2), (W+.3, .3, 0, -depth/2), (.3, depth+.3, W/2, 0), (.3, depth+.3, -W/2, 0)):
        b.box((px, py, H+.4), (sx, sy, .9), wall); b.box((px, py, H+.88), (sx+.12, sy+.12, .1), trim)
    b.box((-W*.22, 0, H+1.35), (3.4, 4.2, 2.5), wall); b.box((-W*.22, 0, H+2.65), (3.9, 4.7, .2), trim); b.box((-W*.22, -2.12, H+1.1), (1, .1, 1.9), dk)
    for _ in range(int(W*depth/26)): b.box((r.uniform(-W/2+1, W/2-1), r.uniform(-depth/2+1, depth/2-1), H+.4), (.45, .45, .5), trim)
    rooftop(b, W, depth, H+.15, 9)
    return b.join(), H

def rubble(b, w, d, h, mats, n=260, chunk=1.0):
    """Montículo de escombros con placas, vigas y ferralla."""
    r = b.r
    def hh(x, y):
        k = max(0, 1 - (abs(x)/(w*.62))**2.4) * max(0, 1 - (abs(y)/(d*.68))**2.4)
        return h * k * (.65 + .6 * noise.noise(Vector((x*.23, y*.23, r_off))))
    r_off = r.uniform(0, 99)
    b.sheet(lambda u, v: ((u-.5)*w*1.35, (v-.5)*d*1.45, hh((u-.5)*w*1.35, (v-.5)*d*1.45) + .25*noise.noise(Vector((u*30, v*20, 3))) + .22 - .55*((2*u-1)**2+(2*v-1)**2)), 34, 24, mats[0], smooth=False)
    for i in range(n):
        x, y = r.gauss(0, w*.30), r.gauss(0, d*.32); z = hh(x, y); k = r.random(); m = r.choice(mats)
        s = chunk * r.uniform(.25, 1.1)
        if k < .25: b.box((x, y, z+.15), (r.uniform(1.4, 3.6)*chunk, r.uniform(1, 2.4)*chunk, .22), m, (r.uniform(-.7, .7), r.uniform(-.7, .7), r.uniform(0, 6)), jitter=.12)
        else: b.box((x, y, z+s*.2), (s, s*r.uniform(.5, 1), s*r.uniform(.4, .9)), m, tuple(r.uniform(0, 6) for _ in range(3)), jitter=s*.13)
    for i in range(n//9):
        x, y = r.gauss(0, w*.3), r.gauss(0, d*.3); z = hh(x, y); a = r.uniform(0, 6)
        b.tube([(x, y, z-.2), (x+math.cos(a)*.6, y+math.sin(a)*.6, z+r.uniform(.6, 1.6)), (x+math.cos(a)*1.3, y+math.sin(a)*1.3, z+r.uniform(.3, 1.9))], .035, rust(), 4)
    return hh

def apt_ruin(name, floors, bays, depth, wall, seed):
    b = Build(name, seed); r = b.r; W = bays*3.1; w = burnt(wall, wall.name); c = burnt(concrete(), 'con')
    rubble(b, W, depth, 3.6, [c, w, concrete(), w], 330, 1.15)
    # esquina superviviente con forjados colgando
    for f in range(3):
        z = f*3.0; k = 1 - f*.3
        L = W*.34*k
        b.box((-W/2+L/2, depth/2-.15, z+1.6), (L, .3, 3.0), w, jitter=.12); b.box((-W/2+.15, depth/2-depth*.32*k, z+1.6), (.3, depth*.64*k, 3.0), w, jitter=.12)
        for i in range(int(L/3.1)): b.box((-W/2+1.6+i*3.1, depth/2-.05, z+1.9), (1.3, .5, 1.4), dark())
        b.box((-W/2+L*.42, depth/2-depth*.26*k, z+3.0), (L*.84, depth*.52*k, .25), c, (r.uniform(-.06, .16), r.uniform(-.02, .12), 0), jitter=.25)
        for i in range(6): x = -W/2+L*.84; y = depth/2-i*depth*.08; b.tube([(x-.4, y, z+3), (x+.5, y, z+2.9), (x+.9, y, z+2.3+r.random()*.6)], .03, rust(), 4)
    return b.join()

def house(name, wall, seed=3, w=11, d=9, floors=2):
    """Casa de azotea con volumen superior retranqueado, porche y ventanas enrejadas."""
    b = Build(name, seed); r = b.r; fh = 3.1; gl, dk = glass(), dark(); trim = concrete('trim', '#a59b8b', '#776e62')
    def block(cx, cy, ww, dd, z, h):
        o = b.box((cx, cy, z+h/2), (ww, dd, h), wall, bevel=.05)
        b.box((cx, cy, z+h+.02), (ww-.5, dd-.5, .1), roofing())
        for sx, sy, px, py in ((ww+.1, .28, 0, dd/2-.1), (ww+.1, .28, 0, -dd/2+.1), (.28, dd+.1, ww/2-.1, 0), (.28, dd+.1, -ww/2+.1, 0)): b.box((cx+px, cy+py, z+h+.35), (sx, sy, .75), wall)
        for a in range(4):
            L = ww if a % 2 == 0 else dd; D = dd if a % 2 == 0 else ww
            M = Matrix.Translation((cx, cy, z)) @ Matrix.Rotation(a*math.pi/2, 4, 'Z') @ Matrix.Translation((0, -D/2, 0)); rz = (0, 0, a*math.pi/2)
            nb = max(1, int(L/3))
            for i in range(nb):
                x = (i+.5-nb/2)*L/nb
                if r.random() < .15: continue
                if z == 0 and a == 0 and i == nb//2:
                    b.box(M@Vector((x, -.02, 1.15)), (1.5, .16, 2.3), dk, rz); b.box(M@Vector((x, -.5, 2.6)), (2.3, 1.1, .15), trim, rz); continue
                b.box(M@Vector((x, -.01, 1.65)), (1.25, .1, 1.3), gl if r.random() < .6 else dk, rz)
                b.box(M@Vector((x, -.08, .95)), (1.5, .26, .12), trim, rz); b.box(M@Vector((x, -.06, 2.36)), (1.5, .2, .12), trim, rz)
                for s in (-1, 1): b.box(M@Vector((x+s*.68, -.05, 1.65)), (.1, .16, 1.35), trim, rz)
                if r.random() < .5:
                    for t in range(5): b.box(M@Vector((x-.5+t*.25, -.1, 1.65)), (.035, .035, 1.3), rust(), rz)
    block(0, 0, w, d, 0, fh)
    if floors > 1: block(-w*.17, d*.1, w*.62, d*.72, fh, fh); rooftop(b, w*.5, d*.5, fh*2+.05, 3)
    b.box((w*.34, -d*.1, fh+.15), (.8, .8, .4), rust()); b.cyl((w*.34, -d*.1, fh+1), .5, 1.2, flat('tank', '#2f5f9a', .15), seg=14)
    b.box((w*.3, d*.3, fh+.3), (1.2, .5, .7), metal('#b8b4aa')); rooftop(b, w*.4, d*.6, fh+.05, 1)
    b.box((0, 0, .1), (w+.5, d+.5, .2), concrete())
    return b.join()

def house_ruin(name, wall, seed, w=11, d=9):
    b = Build(name, seed); m = burnt(wall, wall.name); r = b.r
    rubble(b, w, d, 1.7, [m, burnt(concrete(), 'con'), wall], 150, .75)
    prof = lambda t: 1.3 + 1.6*abs(noise.noise(Vector((t*.7, seed, 0)))) + r.uniform(-.2, .2)
    for a in range(4):
        L, D = (w, d) if a % 2 == 0 else (d, w); M = Matrix.Rotation(a*math.pi/2, 4, 'Z') @ Matrix.Translation((0, -D/2+.15, 0)); n = int(L/.7)
        for i in range(n):
            if r.random() < .18: continue
            h = prof(i+a*20) * (1.25 if a in (1, 2) else .7); b.box(M@Vector(((i+.5-n/2)*L/n, 0, h/2)), (L/n+.02, .32, h), m, (0, 0, a*math.pi/2), jitter=.05)
    return b.join()

def hut(name, seed):
    b = Build(name, seed); m = brick()
    b.box((0, 0, 1.35), (5, 4, 2.7), m, bevel=.05, jitter=.04); b.box((0, -2.02, 1.05), (1.1, .1, 2.0), dark())
    for i in range(9): b.box((-2.2+i*.55, 0, 2.8), (.14, 4.7, .14), wood(), (0, 0, b.r.uniform(-.05, .05)))
    b.sheet(lambda u, v: ((u-.5)*5.2, (v-.5)*4.3, 2.95+.1*noise.noise(Vector((u*6, v*6, seed)))), 10, 8, sand(), .1)
    b.sph((1.6, -2.6, .45), .45, flat('pot', '#8f4f2f', .2)); b.sph((2.2, -2.5, .35), .35, flat('pot', '#8f4f2f', .2))
    return b.join()

def wall_seg(name, L=4, h=2.1, seed=1, broken=False):
    """Tramo de muro de adobe con remate irregular."""
    b = Build(name, seed); m = brick(); n = int(L/.5); r = b.r
    for i in range(n):
        t = (i+.5)/n; hh = h + .07*noise.noise(Vector((i*.9, seed*7, 0))) * 2
        if broken: hh = max(.12, h*(.95*abs(2*t-1)**1.4) + r.uniform(-.15, .25))
        b.box((-L/2+(i+.5)*L/n, 0, hh/2), (L/n+.01, .42, hh), m, jitter=.025)
        if not broken: b.box((-L/2+(i+.5)*L/n, 0, hh+.05), (L/n+.02, .54, .12), m, jitter=.03)
    if broken:
        for i in range(26):
            s = r.uniform(.12, .42); b.box((r.gauss(0, L*.22), r.gauss(0, .7), s*.35), (s, s*.7, s*.6), m, tuple(r.uniform(0, 6) for _ in range(3)), jitter=.04)
    return b.join()

def bags(b, pts, h=3, m=None):
    """Hilera de sacos terreros siguiendo un trazado."""
    m = m or bag(); P = [Vector(p) for p in pts]; r = b.r
    for lay in range(h):
        acc = 0 if lay % 2 == 0 else .32
        for i in range(len(P)-1):
            a, c = P[i], P[i+1]; L = (c-a).length; d = (c-a)/L; ang = math.atan2(d.y, d.x); t = acc
            while t < L:
                p = a+d*t; b.sph((p.x+r.uniform(-.04, .04), p.y+r.uniform(-.04, .04), p.z+.12+lay*.2), .34, m, (1, .62, .36), 1, (r.uniform(-.1, .1), r.uniform(-.1, .1), ang+r.uniform(-.12, .12))); t += .62

def net():
    def f(n):
        k = n.ramp(n.noise(1.0, 5, .7), [(.42, '#6f6236'), (.5, '#8a7a48'), (.6, '#4a4a26')])
        c = n.mix(n.ramp(n.voronoi(5.5), [(.12, (1,1,1)), (.4, (0,0,0))]), k, '#a8925c')
        c = n.mix(n.ramp(n.voronoi(3.2, feature='DISTANCE_TO_EDGE'), [(0, (1,1,1)), (.06, (0,0,0))]), c, '#2c2714')
        return n.finish(c, ao=1.0, dust=.3)
    return mat('net', f)

def drape(b, w, d, h, peaks, m, res=26, edge=.0, holes=.12):
    """Red de camuflaje tensada sobre postes, con rasgaduras y flecos."""
    r = b.r; nx, ny = res, int(res*d/w); s = r.uniform(0, 90)
    def f(u, v):
        x, y = (u-.5)*w, (v-.5)*d; e = min(u, 1-u, v, 1-v)*2; z = 0
        for px, py, ph in peaks: z = max(z, ph*math.exp(-((x-px)**2+(y-py)**2)/(w*d*.10)))
        z = max(z, h*min(1, e*3.2)); k = noise.noise(Vector((x*.8, y*.8, s)))
        return (x+.25*k, y+.25*noise.noise(Vector((y*.8, x*.8, s))), z+.22*k*(e > .03)+edge)
    vs = [f(i/nx, j/ny) for j in range(ny+1) for i in range(nx+1)]; fs = []
    for j in range(ny):
        for i in range(nx):
            if noise.noise(Vector((i*.55, j*.55, s))) > 1-holes*4: continue
            fs.append((j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i))
    b.poly(vs, fs, m, smooth=True)
    for _ in range(int(w*d*.9)):
        u, v = r.random(), r.random(); x, y, z = f(u, v); a = r.uniform(0, 6); q = r.uniform(.18, .4)
        b.poly([(x, y, z+.06), (x+math.cos(a)*q, y+math.sin(a)*q, z+.16), (x+math.cos(a+1)*q, y+math.sin(a+1)*q, z-.02)], [(0, 1, 2)], m)

def bunker(name, seed=5):
    """Puesto de mando: búnker semienterrado, red de camuflaje, sacos, antenas y material."""
    b = Build(name, seed); r = b.r; ol = flat('olive', '#5a5a3a', .25, 4, .35)
    b.sheet(lambda u, v: ((u-.5)*20, (v-.5)*17, max(-.05, 2.9*(max(0, 1-(abs(u-.5)*2)**4)*max(0, 1-(abs(v-.5)*2)**4))**.8+.3*noise.noise(Vector((u*9, v*8, 1)))-.15)), 40, 34, sand())
    b.box((0, -5.9, 1.5), (5.4, 2.4, 3.0), concrete()); b.box((0, -7.12, 1.25), (2.0, .1, 2.2), dark()); b.box((0, -6.0, 3.05), (6, 3, .3), concrete())
    for s in (-1, 1):
        b.box((s*2.0, -7.15, 1.9), (.9, .1, .35), dark()); bags(b, [(s*1.5, -8.0, 0), (s*3.8, -8.1, 0), (s*4.6, -6.6, 0)], 5)
    bags(b, [(-9.5, -4, 0), (-10, 0, 0), (-9.2, 5, 0)], 4); bags(b, [(9.3, -4, 0), (9.8, 1, 0), (9, 5, 0)], 4)
    bags(b, [(-3, -4.6, 3.2), (3, -4.6, 3.2)], 3); b.box((0, 1, 3.0), (7, 6, .8), concrete())
    M = Build('net', 9); drape(M, 15, 12, 3.6, [(-3, 1, 5.4), (4, 2, 4.9), (0, -2, 4.6)], net(), 34, holes=.05)
    for p in M.parts: p.location += Vector((0, 1.2, .3))
    b.parts += M.parts
    for x, y, h in ((-3, 2.2, 5.6), (4, 3.2, 5.1), (0, -1, 4.8)): b.cyl((x, y, h/2), .07, h, wood(), seg=6)
    b.cyl((6.5, 5, 5.5), .07, 11, metal(), seg=6)
    for z in (6, 8, 10): b.box((6.5, 5, z), (1.6-.1*z, .05, .05), metal()); b.box((6.5, 5, z), (.05, 1.6-.1*z, .05), metal())
    b.box((-7.5, -7.2, .5), (1.3, .8, 1), ol); b.box((-7.2, -7.1, 1.3), (1, .7, .6), ol); b.box((-6, -7.6, .4), (1, .7, .8), wood())
    for i in range(5): b.cyl((6.2+i*.75-(i > 2)*1.8, -7.6-(i > 2)*.75, .45), .3, .9, r.choice([rust(), ol]), seg=12)
    return b.join()

def hospital(name, seed=6):
    """Hospital de campaña: carpa abovedada, red, chimenea, camillas y botiquines."""
    b = Build(name, seed); r = b.r; cv = flat('canvas', '#8b7a52', .35, 1.1, .45, '#4e4026'); L, R = 13, 3.4
    prof = lambda u: (math.cos(math.pi*u)*R, math.sin(math.pi*u)**.8*3.6)
    b.sheet(lambda u, v: (prof(u)[0], (v-.5)*L, prof(u)[1]+.08*math.sin(v*L*3.1)*math.sin(math.pi*u)), 18, 40, cv)
    for s in (-1, 1):
        b.poly([(prof(i/14)[0], s*L/2, prof(i/14)[1]) for i in range(15)], [tuple(range(15))], cv)
    b.box((0, -L/2-1.1, 1.25), (3.4, 2.4, 2.5), cv, taper=(.8, 1)); b.box((0, -L/2-2.33, 1.0), (1.8, .1, 1.9), dark())
    wh = flat('white', '#e6e0d2', .12, 3, .2, '#a89c86'); gr = flat('cross', '#1f8a55', .1, 3, .1)
    for y0, z0, sc in ((2.0, 0, 1),):
        b.sheet(lambda u, v: (prof(.33+.34*u)[0]*1.02, y0+(v-.5)*3.6, prof(.33+.34*u)[1]*1.02+.1), 10, 4, wh)
        for (ua, ub, va, vb) in ((.455, .545, .12, .88), (.39, .61, .38, .62)):
            b.sheet(lambda u, v: (prof(ua+(ub-ua)*u)[0]*1.03, y0+(va+(vb-va)*v-.5)*3.6, prof(ua+(ub-ua)*u)[1]*1.03+.16), 6, 3, gr)
    b.box((0, -L/2-1.1, 2.54), (2.2, 1.8, .06), wh); b.box((0, -L/2-1.1, 2.6), (.42, 1.4, .06), gr); b.box((0, -L/2-1.1, 2.605), (1.4, .42, .06), gr)
    M = Build('n', 3); drape(M, 8.6, 11, 3.5, [(0, 0, 4.2)], net(), 24, holes=.16)
    for p in M.parts: p.location += Vector((0, 2.4, .12))
    # la red cubre solo la mitad trasera para dejar ver la cruz
    b.parts += [p for p in M.parts[1:] if p.data.vertices[0].co.y > 1.6]; [bpy.data.objects.remove(p) for p in M.parts if p not in b.parts]
    b.cyl((-1.8, 5, 4.6), .16, 2.6, rust(), seg=10); b.cyl((-1.8, 5, 6), .28, .2, dark(), seg=10)
    red = flat('blood', '#8e2a22', .3, 6, .1)
    for i, (x, y) in enumerate(((-3.4, -7.6), (-4.6, -7.4), (-5.8, -7.8), (3.6, -7.2))):
        a = r.uniform(-.25, .25); b.box((x, y, .4), (.75, 2.0, .08), wh, (0, 0, a)); b.box((x+.05, y-.2, .46), (.4, .7, .05), red, (0, 0, a))
        for s in (-1, 1): b.box((x+s*.36, y, .36), (.06, 2.4, .06), wood(), (0, 0, a))
    for i in range(4): b.box((4.4+(i%2)*.95, 3+(i//2)*.9, .4), (.85, .8, .8), wh if i % 2 else flat('olive', '#5a5a3a', .25, 4, .35))
    bags(b, [(4.6, -5, 0), (5, 0, 0)], 3); bags(b, [(-4.8, -4, 0), (-5, 3, 0)], 3)
    b.box((4.6, 5.4, .8), (1.6, 1.1, 1.5), flat('olive', '#5a5a3a', .25, 4, .35)); b.cyl((4.6, 5.4, 1.8), .08, .8, metal(), seg=6)
    return b.join()

def fuel(name, seed=7):
    b = Build(name, seed); wt = flat('tankw', '#b9ad95', .3, .8, .3, '#7a4a2a')
    for x, y, r_, h in ((-4.5, 2, 3.4, 6), (4, 3, 3.0, 5), (3.6, -4.6, 2.3, 4)):
        b.cyl((x, y, h/2), r_, h, wt, seg=30); b.cyl((x, y, h+.35), r_, .7, wt, r2=.3, seg=30)
        for z in (.12, h*.5, h-.1): b.cyl((x, y, z), r_+.06, .1, rust(), seg=30)
        for i in range(int(h/.45)): b.box((x, y-r_-.2, .3+i*.45), (.5, .05, .05), rust())
        for s in (-1, 1): b.box((x+s*.27, y-r_-.2, h/2), (.05, .05, h), rust())
    b.tube([(-1, 2, .6), (1, 2.6, .6)], .16, rust(), 8); b.tube([(-4.5, -1.5, .6), (-4.5, -4.5, .6), (1.4, -4.6, .6)], .16, rust(), 8)
    b.box((-3.6, -5.6, 1.4), (3, 2.2, 2.8), concrete()); b.box((-3.6, -6.72, 1.1), (.9, .06, 2), dark())
    for i in range(9): b.cyl((-7+i%3*.8, -4.5+i//3*.8, .5), .32, 1, b.r.choice([rust(), flat('blue', '#33527a', .3)]), seg=12)
    b.box((0, 0, .08), (16, 13.5, .16), concrete())
    return b.join()

def radio(name, seed=8):
    b = Build(name, seed); m = flat('red', '#a8412f', .3, 2, .2); w = flat('whitep', '#cfc7b6', .25, 2, .2); H = 26
    P = lambda s, z: Vector((s[0]*(1.7-1.45*z/H), s[1]*(1.7-1.45*z/H), z)); C = ((-1, -1), (1, -1), (1, 1), (-1, 1)); n = 12
    for i in range(n):
        z0, z1 = H*i/n, H*(i+1)/n; mm = m if i % 2 else w
        for k in range(4): b.tube([P(C[k], z0), P(C[k], z1)], .08, mm, 5); b.tube([P(C[k], z0), P(C[(k+1)%4], z1)], .04, mm, 4); b.tube([P(C[k], z1), P(C[(k+1)%4], z1)], .04, mm, 4)
    b.cyl((0, 0, H+1.6), .05, 3.4, w, seg=6)
    for z, a, s in ((20, .6, 1.1), (17, 2.4, .9), (22.5, 4.4, .8)): b.sph((math.cos(a)*1.1, math.sin(a)*1.1, z), s, w, (1, 1, .3), 2, (0, 1.4, a))
    b.box((5, 0, 1.4), (4.2, 3.2, 2.8), concrete()); b.box((5, -1.62, 1.1), (.9, .06, 2), dark()); b.box((5, 0, 2.85), (4.6, 3.6, .15), roofing()); b.box((5.8, .5, 3.3), (1, .6, .8), metal('#b8b4aa'))
    b.box((-3.6, 1, .6), (1.8, 1, 1.2), flat('olive', '#5a5a3a', .25, 4, .35)); b.box((1, 0, .1), (13, 8, .2), concrete()); bags(b, [(-5.4, -3.6, .1), (0, -4, .1)], 3)
    return b.join()

def barracks(name, seed=9):
    b = Build(name, seed); mt = flat('corr', '#7c7f76', .35, 1.2, .35, '#5a3a24'); L, R = 15, 4
    b.sheet(lambda u, v: (math.cos(math.pi*u)*(R+.07*(int(v*60) % 2)), (v-.5)*L, math.sin(math.pi*u)*(R*.95+.07*(int(v*60) % 2))), 20, 60, mt, smooth=False)
    for s in (-1, 1): b.poly([(math.cos(math.pi*i/16)*R, s*L/2, math.sin(math.pi*i/16)*R*.95) for i in range(17)], [tuple(range(17))], mt)
    b.box((0, -L/2-.05, 1.4), (2.6, .15, 2.8), dark()); 
    for s in (-1, 1): b.box((s*2.5, -L/2-.05, 1.7), (.9, .12, .8), glass()); bags(b, [(s*2, -L/2-1.6, 0), (s*4.4, -L/2-1.4, 0)], 4)
    b.box((-5.6, 2, .5), (1.4, 2.4, 1), wood()); b.box((-5.5, 2.2, 1.3), (1.2, 1.6, .6), wood()); b.box((5.8, -3, .6), (1.6, 1, 1.2), flat('olive', '#5a5a3a', .25, 4, .35))
    return b.join()

def nest(name, seed=11, dead=False):
    """Nido infectado: masa orgánica con raíces, bulbos y chimeneas."""
    b = Build(name, seed); r = b.r
    def fl(n):
        c = n.ramp(n.noise(.9, 8, .7), [(.3, '#2a0f10'), (.48, '#5f2220'), (.62, '#8a3a30'), (.8, '#b5695a')])
        c = n.mix(n.ramp(n.voronoi(1.6, feature='DISTANCE_TO_EDGE'), [(0, (1,1,1)), (.09, (0,0,0))]), c, '#1c0808')
        if dead: c = n.mix(.8, c, '#1b1512')
        return n.finish(c, ao=1.2, ao_col=(.16, .05, .05), dust=.12)
    m = mat('flesh' + str(dead), fl)
    pus = mat('pus', lambda n: n.finish(n.mix(n.noise(3, 5), '#c8b53a', '#8a6a1e'), ao=.5, dust=0)); bone = flat('bone', '#c9b78f', .3, 4, .1, '#6a4a30')
    k = .45 if dead else 1
    b.sph((0, 0, .2), 4.6, m, (1, .95, .62*k), 5, rough=.55, freq=.55)
    for i in range(7):
        a = i*.9+r.random()*.4; d = r.uniform(2, 4); b.sph((math.cos(a)*d, math.sin(a)*d, .5*k), r.uniform(1.1, 2.2), m, (1, 1, r.uniform(.8, 1.3)*k), 4, rough=.5, freq=.9)
    for i in range(16):
        a = i*math.pi/8+r.uniform(-.15, .15); p = []; x, y = math.cos(a)*3.5, math.sin(a)*3.5
        for s in range(9): p.append((x, y, max(.05, .9-s*.13))); a += r.uniform(-.35, .35); x += math.cos(a)*.85; y += math.sin(a)*.85
        for q in range(8): b.tube(p[q:q+2], .5-.055*q, m, 8, r2=.5-.055*(q+1))
    if not dead:
        for i in range(4):
            a = i*1.7+.5; x, y = math.cos(a)*2, math.sin(a)*2; b.cyl((x, y, 3.2), .95, 2.6, m, (r.uniform(-.25, .25), r.uniform(-.25, .25), 0), 14, .55); b.cyl((x, y, 4.45), .42, .3, dark(), seg=12)
        for i in range(26): a, d = r.uniform(0, 6.28), r.uniform(1.5, 4.8); b.sph((math.cos(a)*d, math.sin(a)*d, max(.4, 2.7-d*.42)), r.uniform(.25, .6), pus, sub=2)
    for i in range(14): a, d = r.uniform(0, 6.28), r.uniform(3.8, 6); b.tube([(math.cos(a)*d, math.sin(a)*d, 0), (math.cos(a)*(d+.3), math.sin(a)*(d+.3), .9), (math.cos(a)*(d-.4), math.sin(a)*(d-.4), 1.7*k)], .11, bone, 5, .02)
    return b.join()

def trench(name, seed=12):
    """Tramo de trinchera de 6 m: parapeto de tierra, tablones y sacos."""
    b = Build(name, seed); r = b.r; so = flat('soil', '#8f6a40', .4, 2.5, .2, '#4a321c')
    b.sheet(lambda u, v: ((u-.5)*6.2, (v-.5)*4.4, max(-.03, .75*math.exp(-((abs(v-.5)*4.4-1.15)/.42)**2)+.10*noise.noise(Vector((u*8, v*9, seed)))*(abs(v-.5) < .42)+(.03 if abs(v-.5) < .15 else 0))), 26, 22, so)
    b.box((0, 0, .06), (6.1, .95, .06), flat('pit', '#3a2716', .3, 3, 0, ao=.6))
    for i in range(12): b.box((-2.8+i*.5, 0, .1), (.38, .8, .05), wood(), (0, 0, r.uniform(-.1, .1)))
    bags(b, [(-2.9, 1.2, .55), (2.9, 1.2, .55)], 2)
    return b.join()

if __name__ == '__main__':
    which = sys.argv[1]; prev = len(sys.argv) > 2 and sys.argv[2] == 'p'; reset()
    ochre = plaster('ochre', '#c89a55', '#a5763a', '#d9c6a0'); grey = plaster('grey', '#a39b90', '#7d756b', '#c4bbab')
    white = plaster('white', '#cfc4b0', '#a5967e', '#8d6b48'); tan = plaster('tan', '#bf9a6c', '#94703f', '#d8c39d')
    G = {
      'apt_a': (lambda: [apartment('apt_a', 5, 8, 11, ochre, 1, .6)[0], apt_ruin('apt_a_ruin', 5, 8, 11, ochre, 21)], 2048, 44),
      'apt_b': (lambda: [apartment('apt_b', 6, 7, 10.5, grey, 2, .22, True)[0], apt_ruin('apt_b_ruin', 6, 7, 10.5, grey, 22)], 2048, 44),
      'house_a': (lambda: [house('house_a', white, 3), house_ruin('house_a_ruin', white, 23)], 1536, 24),
      'house_b': (lambda: [house('house_b', tan, 14, 9, 8, 1), house_ruin('house_b_ruin', tan, 24, 9, 8), hut('hut', 4)], 1536, 22),
      'walls': (lambda: [wall_seg('wall_1', seed=1), wall_seg('wall_2', seed=2), wall_seg('wall_broken', seed=3, broken=True), trench('trench')], 1024, 10),
      'bunker': (lambda: [bunker('bunker')], 2048, 28),
      'hospital': (lambda: [hospital('hospital')], 1536, 22),
      'depot': (lambda: [fuel('fuel'), barracks('barracks')], 1536, 26),
      'radio': (lambda: [radio('radio')], 1024, 30),
      'nest': (lambda: [nest('nest'), nest('nest_dead', 12, True)], 1536, 20),
    }
    fn, size, sp = G[which]; obs = fn()
    for o in obs: print(o.name, tris(o))
    if prev:
        bpy.ops.mesh.primitive_plane_add(size=900); bpy.context.object.data.materials.append(sand())
        for i, o in enumerate(obs): o.location = (i*sp, i*sp*.25, 0)
        preview(sys.argv[3], (1200, 760), sp*(1.1 if len(obs) == 1 else 1.7), (sp*(len(obs)-1)/2, sp*(len(obs)-1)/8, 5), 12)
    else: bake(obs, which, size, 6, spread=sp*1.5)
