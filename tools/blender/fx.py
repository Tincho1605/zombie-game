"""Efectos renderizados en Cycles con la cámara y el sol del juego: secuencias en atlas y cráteres."""
from lib import *
import numpy as np
from PIL import Image
SUN = Vector((-1.35, -.65, 1.15)).normalized()
CAM = Vector((1, -1, math.sqrt(2)*math.tan(math.radians(42)))).normalized()
rnd = random.Random(7); TMP = os.environ.get('FXTMP', '/tmp')

def scene(w, h, ortho, target, samples=20):
    s = reset(); s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.film_transparent = True; s.cycles.max_bounces = 5; s.cycles.transparent_max_bounces = 10
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4.6; l.color = (1, .86, .68); l.angle = .02; o = bpy.data.objects.new('s', l); o.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler(); s.collection.objects.link(o)
    s.world.use_nodes = True; bg = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.40, .44, .56, 1); bg.inputs[1].default_value = .75
    out = s.world.node_tree.nodes.get('World Output') or s.world.node_tree.nodes.new('ShaderNodeOutputWorld'); s.world.node_tree.links.new(bg.outputs[0], out.inputs[0])
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = ortho; cd.clip_end = 3000; c = bpy.data.objects.new('c', cd); s.collection.objects.link(c); c.location = Vector(target)+CAM*600; c.rotation_euler = CAM.to_track_quat('Z', 'Y').to_euler(); s.camera = c
    return s

def billow_set(n=10, sub=4):
    """Esferas con relieve de coliflor: varias octavas de ruido invertido."""
    out = []
    for k in range(n):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); off = Vector((k*13.1, k*7.7, 3)); R = []
        for v in V:
            p = Vector(v); d = 0; a = .34; f = 1.5
            for o in range(4): d += a*(.55-abs(noise.noise(p*f+off))*1.75); a *= .5; f *= 2.05
            R.append(1+d)
        out.append((V*np.array(R)[:, None], F))
    return out

def smoke_mat(edge=.42):
    """Humo denso: difuso, con bordes suaves y brasas según el atributo de color (alfa = calor)."""
    m = bpy.data.materials.new('sm'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); A = t.nodes.new('ShaderNodeVertexColor'); A.layer_name = 'Col'; L = t.links.new
    d = t.nodes.new('ShaderNodeBsdfDiffuse'); L(A.outputs[0], d.inputs[0]); tr = t.nodes.new('ShaderNodeBsdfTranslucent'); L(A.outputs[0], tr.inputs[0]); m1 = t.nodes.new('ShaderNodeMixShader'); m1.inputs[0].default_value = .22; L(d.outputs[0], m1.inputs[1]); L(tr.outputs[0], m1.inputs[2])
    e = t.nodes.new('ShaderNodeEmission'); r = t.nodes.new('ShaderNodeValToRGB'); c = r.color_ramp.elements; c[0].color = (0, 0, 0, 1); c[0].position = .08; c[1].color = (1, .92, .62, 1); c[1].position = 1; x = r.color_ramp.elements.new(.35); x.color = (.55, .07, .008, 1); x = r.color_ramp.elements.new(.65); x.color = (1, .38, .05, 1); L(A.outputs[1], r.inputs[0]); L(r.outputs[0], e.inputs[0]); e.inputs[1].default_value = 2.6
    ad = t.nodes.new('ShaderNodeAddShader'); L(m1.outputs[0], ad.inputs[0]); L(e.outputs[0], ad.inputs[1]); lw = t.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; rr = t.nodes.new('ShaderNodeMapRange'); rr.inputs[1].default_value = 1-edge; rr.inputs[2].default_value = 1.0; L(lw.outputs[1], rr.inputs[0])
    tp = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); fv = t.nodes.new('ShaderNodeValue'); fv.name = 'fade'; fv.outputs[0].default_value = 0; mm = t.nodes.new('ShaderNodeMath'); mm.operation = 'MAXIMUM'; L(rr.outputs[0], mm.inputs[0]); L(fv.outputs[0], mm.inputs[1]); L(mm.outputs[0], mx.inputs[0]); L(ad.outputs[0], mx.inputs[1]); L(tp.outputs[0], mx.inputs[2]); o = t.nodes.new('ShaderNodeOutputMaterial'); L(mx.outputs[0], o.inputs[0]); return m

def build_mesh(puffs, B, mat_):
    """puffs: (pos, escala, variante, giro, color, calor)"""
    for o in [o for o in bpy.data.objects if o.name.startswith('smoke')]: bpy.data.meshes.remove(o.data)
    puffs = puffs+[((0, 0, -90), .1, 0, 0, (0, 0, 0), 0)]
    VV, FF, CC, off = [], [], [], 0
    for p, s, k, a, col, heat in puffs:
        if min(s if hasattr(s, "__len__") else (s,)) <= .02: continue
        V, F = B[k % len(B)]; ca, sa = math.cos(a), math.sin(a); R = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]); W = V @ R.T; rad = np.linalg.norm(V, axis=1); s3 = np.array(s) if hasattr(s, '__len__') else np.array([s]*3)
        VV.append(W*s3+np.array(p)); FF.append(F+off); off += len(V); h = np.clip(heat*(1.55-rad)*1.5, 0, 1) if heat > 0 else np.zeros(len(V)); c = np.array(col)[None, :]*np.clip(.55+.5*(rad-.8)*2.2, .35, 1.15)[:, None]; CC.append(np.c_[c, h])
    V = np.concatenate(VV); F = np.concatenate(FF); me = bpy.data.meshes.new('smoke'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i')); me.update()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate(CC).astype('f').ravel()); me.shade_smooth(); me.materials.append(mat_); o = bpy.data.objects.new('smoke', me); bpy.context.collection.objects.link(o); return o

def fade(m, v): m.node_tree.nodes['fade'].outputs[0].default_value = v
def shoot(name, i):
    p = f'{TMP}/{name}_{i:03d}.png'; bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); return p
def atlas(name, files, cols, q=82):
    ims = [Image.open(f) for f in files]; w, h = ims[0].size; rows = math.ceil(len(ims)/cols); A = Image.new('RGBA', (w*cols, h*rows))
    for i, m in enumerate(ims): A.paste(m, ((i % cols)*w, (i//cols)*h))
    A.save(os.path.join(OUT, name+'.webp'), quality=q, method=6, exact=False); print('[fx]', name, A.size, os.path.getsize(os.path.join(OUT, name+'.webp'))//1024, 'KB', flush=True)
mixc = lambda a, b, t: tuple(x+(y-x)*max(0, min(1, t)) for x, y in zip(a, b))
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(max(0, min(1, (x-a)/(b-a))))

def big(part=None, n=48):
    """Impacto pesado: bola de fuego, corona de polvo y columna en hongo. Encuadre 52x70 m."""
    s = scene(336, 448, 70, (0, 0, 27), 14); B = billow_set(10, 4); m = smoke_mat(); r = random.Random(3); P = []
    for i in range(62): P.append(('cap', r.random()*6.283, r.random()*6.283, r.random(), r.uniform(.75, 1.25), r.randrange(10)))
    for i in range(70): P.append(('stem', r.random()*6.283, r.random(), r.random(), r.uniform(.8, 1.25), r.randrange(10)))
    for i in range(46): P.append(('base', r.random()*6.283, r.random(), r.random(), r.uniform(.7, 1.3), r.randrange(10)))
    for i in range(16): P.append(('jet', r.random()*6.283, r.random(), r.random(), r.uniform(.6, 1.0), r.randrange(10)))
    files = []
    for f in range(n):
        if part is not None and f % 2 != part: files.append(None); continue
        t = 10*(f/(n-1))**1.55; zc = 40*(1-math.exp(-t*.42))+t*.9; R = 5.0+4.6*(1-math.exp(-t*.55))+t*.16; L = []
        for kind, a, b, c, k, v in P:
            tw = a+t*.05*(1 if v % 2 else -1)
            if kind == 'cap':
                ph = b-t*1.5/(1+t*.25); rr = R*(.62+.45*math.cos(ph)*(.6+.4*c)); z = zc+R*.55*math.sin(ph)*(.7+.5*c); sz = (2.6+1.9*(1-math.exp(-t*.8))+t*.10)*k; heat = max(0, 1.5-t*.62)*(.5+.5*c); lit = ss(-.4, .9, math.sin(ph)); col = mixc((.13, .095, .072), (.62, .53, .42), .22+.7*lit)
                L.append(((math.cos(a)*rr, math.sin(a)*rr, max(1.2, z)), sz*ss(0, .22, t), v, tw, mixc(col, (.66, .60, .52), t*.03), heat))
            elif kind == 'stem':
                h = b*zc*.97; w = 4.4+1.0*math.sin(b*3.1)+2.2*(1-b)**3; d = w*math.sqrt(c)*(.45+.5*min(1, t/2)); sz = (2.3+1.2*min(1, t*.6)+t*.07)*k; heat = max(0, 1.35-t*.5-b*.2)*(1-c*.4); col = mixc((.085, .058, .042), (.40, .31, .22), c*.75+.1*b)
                L.append(((math.cos(tw)*d, math.sin(tw)*d, 1+h), sz*ss(.05+b*.3, .5+b*.8, t), v, tw, mixc(col, (.52, .45, .37), t*.028), heat))
            elif kind == 'base':
                d = (5+13*(1-math.exp(-t*1.1))*(.5+.6*b)); sz = (1.3+1.9*(1-math.exp(-t*.9)))*k*(1-ss(5, 10, t)*(.45+.5*c)); col = mixc((.42, .28, .14), (.66, .50, .28), c); L.append(((math.cos(a)*d, math.sin(a)*d, .4+sz*.45+t*.12*c), sz*ss(0, .18, t), v, tw, mixc(col, (.70, .62, .5), t*.05), max(0, .9-t*2.2)))
            else:
                T = min(t, 3.0); d = 4+T*(5+7*b); z = T*(15*k)-4.4*T*T; fd = 1-ss(1.6, 3.8, t); [L.append(((math.cos(a)*(4+q*(5+7*b)), math.sin(a)*(4+q*(5+7*b)), max(.3, q*15*k-4.4*q*q)), (.75+.16*e_)*k*fd*ss(0, .1, t)*(1-e_*.03), v+e_, tw+e_, mixc((.12, .085, .06), (.45, .35, .25), e_/9), max(0, .9-t-e_*.05))) for e_ in range(11) for q in [max(0, T-e_*.11)]]
        if t < 1.1: q = 1-math.exp(-t*9); [L.append(((math.cos(i*2.4)*3.5*q, math.sin(i*2.4)*3.5*q, 2+4*q*((i*.37) % 1)), 5.2*q*(1-ss(.5, 1.1, t)), i, 0, (.3, .2, .1), 1.6)) for i in range(9)]
        fade(m, .75*ss(7.6, 10.0, t)); build_mesh(L, B, m); files.append(shoot('big', f))
    return files

def mid(n=25):
    """Impacto medio: surtidor de tierra pulverizada con fogonazo. Encuadre 17x17 m."""
    s = scene(224, 224, 17, (0, 0, 5.4), 24); B = billow_set(8, 3); m = smoke_mat(.85); r = random.Random(5); files = []
    P = [(r.random()*6.283, r.random(), r.random(), r.uniform(.55, 1.35), r.randrange(8), i % 9) for i in range(210)]; J = [(r.random()*6.283, r.uniform(.15, .75), r.uniform(.7, 1.25)) for _ in range(9)]
    for f in range(n):
        t = 2.8*(f/(n-1))**1.5; L = []; fade(m, .10+.88*ss(.7, 2.8, t))
        for i, (a, b, c, k, v, j) in enumerate(P):
            e = 1-math.exp(-t*4.2)
            if i < 120:    # chorros de tierra
                ja, sp, hh = J[j]; q = b**.8; z = e*hh*(1+9.5*q)-1.5*t*t*(.3+.7*q); d = sp*4.2*q*e+.25*t; x = math.cos(ja)*d+(c-.5)*(.7+1.5*q)*(e+t*.5); y = math.sin(ja)*d+math.sin(a)*.5*(.7+1.5*q)*(e+t*.5); sz = (.34+.75*(1-q*.55)*e+.42*t)*k; col = mixc((.10, .065, .04), (.46, .32, .18), .15+c*.6+t*.25); heat = max(0, 1.3-t*5-q*.4)
            elif i < 150: x = (c-.5)*2*(e+.4*t); y = math.sin(a)*(e+.4*t); z = .6+3.4*b*e+.9*t; sz = (.6+.8*e+.5*t)*k; col = mixc((.13, .09, .065), (.40, .30, .2), c*.6+t*.25); heat = max(0, 1.7-t*3.6)
            else: d = 1+5.0*e*(.5+.6*b)+.5*t; x, y = math.cos(a)*d, math.sin(a)*d; z = .2+.5*e*c; sz = (.35+.6*e+.35*t)*k; col = mixc((.44, .30, .16), (.62, .46, .27), c); heat = 0
            L.append(((x, y, max(.2, z)), sz*ss(-.02, .05, t), v, a+t, mixc(col, (.60, .48, .33), t*.18), heat))
        if t < .3: q = 1-math.exp(-t*25); [L.append(((math.cos(i*2.4)*1.0*q, math.sin(i*2.4)*1.0*q, 1+1.8*q*((i*.37) % 1)), 1.8*q*(1-ss(.12, .3, t)), i, 0, (.3, .2, .1), 1.7)) for i in range(7)]
        build_mesh(L, B, m); files.append(shoot('mid', f))
    atlas('fx_mid', files, 5)

def puff(n=16):
    """Voluta de humo neutra (se tiñe en el juego)."""
    s = scene(160, 160, 4.4, (0, 0, 0), 28); B = billow_set(8, 4); m = smoke_mat(.95); r = random.Random(9); files = []; P = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .8))).normalized()*r.uniform(.1, .95), r.uniform(.35, .8), r.randrange(8)) for _ in range(30)]
    for f in range(n):
        t = f/(n-1); e = .42+.72*t**.6; fade(m, .12+.8*ss(.35, 1.05, t)); build_mesh([(p*e*1.15, k*e*(1+.25*t), v, t*1.2+i, (.72, .72, .72), 0) for i, (p, k, v) in enumerate(P)], B, m); files.append(shoot('puff', f))
    atlas('fx_puff', files, 4, 85)

def fire(n=24):
    s = scene(112, 176, 5.2, (0, 0, 1.9), 14); B = billow_set(8, 3); m = smoke_mat(.7); files = []
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .1; P = [(rnd.random()*6.283, rnd.random(), rnd.random(), rnd.randrange(8)) for _ in range(30)]
    for f in range(n):
        T = f/n; L = []
        for a, b, c, v in P:
            u = (T+b) % 1; d = .75*math.sqrt(c)*(1-u*.75); L.append(((math.cos(a+u)*d, math.sin(a+u)*d, .1+u*3.4), (.62*(1-u)**.75+.08, .62*(1-u)**.75+.08, .8*(1-u)**.6+.1), v, a+u*3, (.05, .035, .03), 1.25-u*1.05))
        build_mesh(L, B, m); files.append(shoot('fire', f))
    atlas('fx_fire', files, 8)

def craters():
    """Cráteres vistos desde arriba, con sombreado propio; se normalizan para multiplicar el suelo."""
    s = reset(); s.cycles.samples = 40; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = 384
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; l.angle = .03; o = bpy.data.objects.new('s', l); o.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler(); s.collection.objects.link(o); s.world.use_nodes = True; bg = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.5, .55, .7, 1); bg.inputs[1].default_value = .45
    out = s.world.node_tree.nodes.get('World Output') or s.world.node_tree.nodes.new('ShaderNodeOutputWorld'); s.world.node_tree.links.new(bg.outputs[0], out.inputs[0])
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 2; c = bpy.data.objects.new('c', cd); c.location = (0, 0, 10); s.collection.objects.link(c); s.camera = c; files = []
    for k in range(4):
        for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
        b = Build('c', k+1); r = b.r; N_ = 190; R = .46; off = Vector((k*9.3, 4, 1))
        def hgt(x, y):
            d = math.hypot(x, y); a = math.atan2(y, x); q = R*(1+.16*noise.noise(Vector((math.cos(a)*1.6, math.sin(a)*1.6, k*5)))); u = d/q; n3 = noise.fractal(Vector((x*9, y*9, k))+off, .8, 2.1, 5)
            z = -.24*(1-u*u) if u < 1 else 0; rim = .085*math.exp(-((u-1.06)/.17)**2)*(1+.8*noise.noise(Vector((math.cos(a)*5, math.sin(a)*5, k*3)))); ray = max(0, noise.noise(Vector((math.cos(a)*7, math.sin(a)*7, k*7)))-.05)*.07*math.exp(-(u-1.0)*3) if u > 1 else 0
            return z+rim+ray+n3*.022*max(0, 1.5-abs(u-.8))
        me = b.sheet(lambda u, v: ((u-.5)*2, (v-.5)*2, hgt((u-.5)*2, (v-.5)*2)), N_, N_, bpy.data.materials.new('g'))
        for i in range(150): a = r.uniform(0, 6.283); d = R*r.uniform(.8, 1.75); x, y = math.cos(a)*d, math.sin(a)*d; z = r.uniform(.008, .03)*(1.6-d); b.sph((x, y, hgt(x, y)+z*.5), z, me.data.materials[0], (1, .8, .7), 1, rough=.7, freq=20, smooth=False)
        o = b.join(); m = bpy.data.materials.new('cr'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); L = t.links.new; nw = t.nodes.new
        g = nw('ShaderNodeNewGeometry'); ln = nw('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; sc = nw('ShaderNodeVectorMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = (1, 1, 0); L(g.outputs['Position'], sc.inputs[0]); L(sc.outputs[0], ln.inputs[0]); no = nw('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 7; no.inputs['Detail'].default_value = 8; L(g.outputs['Position'], no.inputs['Vector'])
        ad = nw('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .5; L(no.outputs[0], ad.inputs[0]); L(ln.outputs['Value'], ad.inputs[2]); ra = nw('ShaderNodeValToRGB'); e = ra.color_ramp.elements; e[0].position = .35; e[0].color = (.10, .06, .035, 1); e[1].position = .98; e[1].color = (.47, .30, .15, 1); x = ra.color_ramp.elements.new(.72); x.color = (.27, .165, .085, 1); L(ad.outputs[0], ra.inputs[0])
        al = nw('ShaderNodeValToRGB'); e = al.color_ramp.elements; e[0].position = .90; e[0].color = (1, 1, 1, 1); e[1].position = 1.16; e[1].color = (0, 0, 0, 1); L(ad.outputs[0], al.inputs[0]); df = nw('ShaderNodeBsdfDiffuse'); L(ra.outputs[0], df.inputs[0]); tp = nw('ShaderNodeBsdfTransparent'); mx = nw('ShaderNodeMixShader'); L(al.outputs[0], mx.inputs[0]); L(tp.outputs[0], mx.inputs[1]); L(df.outputs[0], mx.inputs[2]); ou = nw('ShaderNodeOutputMaterial'); L(mx.outputs[0], ou.inputs[0]); o.data.materials.clear(); o.data.materials.append(m); files.append(shoot('crater', k))
    atlas('fx_crater', files, 2, 88)

if __name__ == '__main__':
    k = sys.argv[1]
    if k == 'big': big(int(sys.argv[2]))
    elif k == 'bigjoin': atlas('fx_big', [f'{TMP}/big_{i:03d}.png' for i in range(48)], 8, 80)
    elif k == 'bigtest': os.environ; s = None; big(2)
    else: globals()[k]()
