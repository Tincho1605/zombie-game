"""Cráteres renderizados en Cycles con el sol del juego. Las explosiones y el humo salen de tools/fluidos."""
from lib import *
import numpy as np
from PIL import Image
SUN = Vector((-1.35, -.65, 1.15)).normalized(); TMP = os.environ.get('FXTMP', '/tmp')

def shoot(name, i): p = f'{TMP}/{name}_{i:03d}.png'; bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); return p
def atlas(name, files, cols, q=82):
    ims = [Image.open(f) for f in files]; w, h = ims[0].size; rows = math.ceil(len(ims)/cols); A = Image.new('RGBA', (w*cols, h*rows))
    for i, m in enumerate(ims): A.paste(m, ((i % cols)*w, (i//cols)*h))
    A.save(os.path.join(OUT, name+'.webp'), quality=q, method=6, exact=False); print('[fx]', name, A.size, os.path.getsize(os.path.join(OUT, name+'.webp'))//1024, 'KB', flush=True)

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

if __name__ == '__main__': craters()
