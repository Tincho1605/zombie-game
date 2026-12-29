"""Utilidades comunes: modelado por código, materiales procedurales, horneado en Cycles y exportación."""
import bpy, bmesh, math, random, os, sys, json
from mathutils import Vector, Matrix, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets')
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = False
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w
    return s

# ---------- nodos ----------
class N:
    """Constructor compacto de materiales por nodos. Todo acaba en un color emitido (para hornear)."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.coord = self.t.nodes.new('ShaderNodeTexCoord')
        self.geo = self.t.nodes.new('ShaderNodeNewGeometry')
    def n(self, kind, inputs=None, **props):
        nd = self.t.nodes.new(kind)
        for k, v in props.items(): setattr(nd, k, v)
        for k, v in (inputs or {}).items():
            s = nd.inputs[k]
            if hasattr(v, 'links') or isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = v
        return nd
    @property
    def pos(self): return self.coord.outputs['Object']
    def scale(self, v, s, off=(0, 0, 0)):
        return self.n('ShaderNodeMapping', {'Vector': v, 'Scale': s if hasattr(s, '__len__') else (s, s, s), 'Location': off}).outputs[0]
    def noise(self, scale=3, detail=6, rough=.6, vec=None, dist=0):
        return self.n('ShaderNodeTexNoise', {'Vector': vec or self.pos, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs[0]
    def voronoi(self, scale=5, vec=None, feature='F1'):
        return self.n('ShaderNodeTexVoronoi', {'Vector': vec or self.pos, 'Scale': scale}, feature=feature).outputs['Distance']
    def ramp(self, f, stops):
        r = self.n('ShaderNodeValToRGB', {'Fac': f})
        e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, c) in enumerate(stops):
            e[i].position = p; e[i].color = rgba(c)
        return r.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        nd = self.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, nd.inputs[i])
            else: nd.inputs[i].default_value = v if i == 0 else rgba(v)
        return nd.outputs[2]
    def math(self, op, a, b=0.0, clamp=False):
        nd = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in ((0, a), (1, b)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, nd.inputs[i])
            else: nd.inputs[i].default_value = v
        return nd.outputs[0]
    def sep(self, v): return self.n('ShaderNodeSeparateXYZ', {'Vector': v}).outputs
    def ao(self, dist=1.0, samples=4):
        return self.n('ShaderNodeAmbientOcclusion', {'Distance': dist}, samples=samples).outputs['AO']
    def finish(self, color, ao=1.6, ao_col=(.30, .22, .17), ao_pow=1.1, dust=.35, dust_col='#c9a36c', ao2=.35):
        """Oclusión amplia + de contacto, polvo en caras superiores y bordes claros por desgaste."""
        c = color; COLOR[self.m.name] = color
        if dust:
            up = self.sep(self.geo.outputs['Normal'])[2]
            k = self.math('MULTIPLY', self.math('SMOOTH_MIN' if False else 'MAXIMUM', up, 0.0), self.noise(1.3, 5, .7))
            c = self.mix(self.math('MULTIPLY', k, dust * 1.6, True), c, dust_col)
        a = self.math('POWER', self.ao(ao), ao_pow)
        c = self.mix(1.0, c, self.mix(a, ao_col, (1, 1, 1)), 'MULTIPLY')
        if ao2:
            b = self.ao(ao2)
            c = self.mix(1.0, c, self.mix(b, (.45, .38, .33), (1, 1, 1)), 'MULTIPLY')
        em = self.n('ShaderNodeEmission', {'Color': c, 'Strength': 1.0})
        out = self.n('ShaderNodeOutputMaterial')
        self.t.links.new(em.outputs[0], out.inputs[0])
        return self.m

def rgba(c):
    if isinstance(c, str):
        c = c.lstrip('#'); v = [int(c[i:i+2], 16) / 255 for i in (0, 2, 4)]
        return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in v) + (1,)
    return tuple(c) + (1,) if len(c) == 3 else tuple(c)

_cache = {}
COLOR = {}   # color de cada material antes del polvo y las sombras: pbr.py saca de ahí el relieve
PBR = None   # lo pone pbr.py: en vez del color hornea los mapas físicos
def mat(key, fn):
    if key not in _cache or _cache[key].name not in bpy.data.materials: _cache[key] = fn(N(key))
    return _cache[key]

def flat(name, col, var=.18, scale=4, dust=.3, stain=None, ao=1.2, **k):
    """Superficie sencilla con variación de tono y manchas."""
    def f(n):
        c = n.mix(n.math('MULTIPLY', n.noise(scale, 8, .7), var * 2), col, stain or tuple(x * .45 for x in rgba(col)[:3]))
        return n.finish(c, dust=dust, ao=ao, **k)
    return mat(name + str(col), f)

def camo(name, a, b, c, scale=1.1, dust=.3):
    def f(n):
        k1 = n.ramp(n.noise(scale, 2, .4), [(.49, (0, 0, 0)), (.51, (1, 1, 1))])
        k2 = n.ramp(n.noise(scale * 1.3, 2, .4, n.scale(n.pos, 1, (7, 3, 1))), [(.54, (0, 0, 0)), (.56, (1, 1, 1))])
        col = n.mix(k2, n.mix(k1, a, b), c)
        col = n.mix(n.math('MULTIPLY', n.noise(9, 8, .75), .35), col, (.08, .06, .04))
        return n.finish(col, dust=dust, ao=.8, ao2=.15)
    return mat(name, f)

# ---------- geometría ----------
class Build:
    """Acumula piezas en un solo objeto con varios materiales."""
    def __init__(self, name, seed=1):
        self.name = name; self.parts = []; self.r = random.Random(seed)
    def add(self, ob, m):
        ob.data.materials.clear(); ob.data.materials.append(m); self.parts.append(ob); return ob
    def _new(self, bm, m, M=None, smooth=False):
        me = bpy.data.meshes.new('p')
        if M is not None: bm.transform(M)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces: f.smooth = smooth
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob)
        return self.add(ob, m)
    def box(self, c, s, m, rot=(0, 0, 0), bevel=0, taper=None, jitter=0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
            v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
            if jitter: v.co += Vector([self.r.uniform(-jitter, jitter) for _ in range(3)])
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
        return self._new(bm, m, xf(c, rot))
    def cyl(self, c, r, h, m, rot=(0, 0, 0), seg=16, r2=None, smooth=True, cap=True):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        o = self._new(bm, m, xf(c, rot), smooth)
        if smooth: autosmooth(o)
        return o
    def sph(self, c, r, m, s=(1, 1, 1), sub=2, rot=(0, 0, 0), rough=0, freq=1, smooth=True):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        off = Vector([self.r.uniform(-50, 50) for _ in range(3)])
        for v in bm.verts:
            if rough: v.co *= 1 + rough * noise.noise(v.co * freq + off)
            v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        return self._new(bm, m, xf(c, rot), smooth)
    def poly(self, verts, faces, m, M=None, smooth=False, thick=0):
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in verts]
        for f in faces:
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
        if thick:
            g = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
            bmesh.ops.translate(bm, vec=(0, 0, -thick), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
        return self._new(bm, m, M, smooth)
    def tube(self, pts, r, m, seg=6, r2=None):
        for i in range(len(pts) - 1):
            a, b = Vector(pts[i]), Vector(pts[i + 1]); d = b - a
            if d.length < 1e-4: continue
            q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r2 if r2 is not None and i == len(pts) - 2 else r, depth=d.length)
            self._new(bm, m, Matrix.Translation((a + b) / 2) @ q, True)
    def sheet(self, f, nx, ny, m, thick=0, smooth=True):
        """Superficie paramétrica f(u,v)->xyz, u,v en 0..1"""
        vs = [f(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
        fs = [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]
        o = self.poly(vs, fs, m, smooth=smooth)
        if thick:
            md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; apply(o)
        return o
    def join(self, name=None):
        ob = join(self.parts, name or self.name); self.parts = []; return ob

def xf(c, rot=(0, 0, 0)):
    from mathutils import Euler
    return Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4()

def autosmooth(o, ang=.7):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > ang: e.smooth = False
    bm.to_mesh(o.data); bm.free()

def apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me

def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o

def cut(o, cutters):
    for c in cutters:
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
        apply(o)
    for c in cutters: bpy.data.objects.remove(c)

def drop_bottom(o, z=.02):
    bm = bmesh.new(); bm.from_mesh(o.data)
    d = [f for f in bm.faces if f.normal.z < -.9 and max(v.co.z for v in f.verts) < z]
    bmesh.ops.delete(bm, geom=d, context='FACES'); bm.to_mesh(o.data); bm.free()

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

# ---------- horneado ----------
def bake(obs, name, size=1024, samples=6, ground=True, margin=6, spread=None):
    """Hornea el color final de un grupo de objetos en un único atlas y exporta GLB + WEBP."""
    s = bpy.context.scene; s.cycles.samples = samples
    obs = [o for o in obs]
    for o in obs: drop_bottom(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=2.0 / size, rotate=True, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    if PBR: return PBR(obs, name, size, spread)
    g = None
    # los objetos se separan para que no se oscurezcan entre sí
    keep = [o.location.copy() for o in obs]
    if spread:
        for i, o in enumerate(obs): o.location.x += i * spread
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=4000); g = bpy.context.object
    img = bpy.data.images.new(name, size, size, alpha=False)
    mats = {m for o in obs for m in o.data.materials}
    for m in mats:
        nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; nd.name = '_bake'; m.node_tree.nodes.active = nd
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    s.render.bake.margin = margin
    bpy.ops.object.bake(type='EMIT')
    if g: bpy.data.objects.remove(g)
    for o, l in zip(obs, keep): o.location = l
    for m in mats: m.node_tree.nodes.remove(m.node_tree.nodes['_bake'])
    save_webp(img, os.path.join(OUT, name + '.webp'))
    export(obs, name)
    print(f'[bake] {name}: {[ (o.name, tris(o)) for o in obs]}', flush=True)
    return img

def save_webp(img, path, q=86):
    import numpy as np
    from PIL import Image
    w, h = img.size; a = np.empty(w * h * 4, 'f'); img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1]
    # la imagen de horneado (byte sRGB) ya entrega valores codificados
    Image.fromarray((np.clip(a[..., :3], 0, 1) * 255 + .5).astype('uint8')).save(path, quality=q, method=6)

def export(obs, name):
    """GLB solo geometría (posición, normal, uv); la textura va aparte."""
    dummy = bpy.data.materials.new('x')
    store = [[m for m in o.data.materials] for o in obs]
    idx = []
    for o in obs:
        idx.append([p.material_index for p in o.data.polygons])
        o.data.materials.clear(); o.data.materials.append(dummy)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), use_selection=True, export_materials='NONE',
                              export_animations=False, export_yup=True, export_apply=True)
    for o, st, ix in zip(obs, store, idx):
        o.data.materials.clear()
        for m in st: o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', ix)

# ---------- vista previa ----------
def preview(path, size=(1100, 800), width=30, target=(0, 0, 3), samples=24, sun=True):
    """Render isométrico con la misma cámara y sol que el juego, usando los materiales de emisión."""
    s = bpy.context.scene
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = width; cd.clip_end = 2000
    c = bpy.data.objects.new('c', cd); s.collection.objects.link(c)
    d = Vector((1, -1, math.sqrt(2) * math.tan(math.radians(42)))).normalized()
    c.location = Vector(target) + d * 400; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.camera = c
    s.render.resolution_x, s.render.resolution_y = size
    s.cycles.samples = samples; s.render.filepath = path
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .42, .28, 1) if 'Background' in s.world.node_tree.nodes else (0,0,0,1)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(c)
