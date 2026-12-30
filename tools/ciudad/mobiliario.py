"""Mobiliario urbano: reduce modelos libres descargados, hornea su color en una lámina común y los deja en assets/mobiliario.{json,webp}.
Uso: python mobiliario.py CARPETA (con N/scene.gltf dentro) RECETA.json SALIDA_assets
Receta: [{"k": nombre, "d": carpeta, "alto": metros | "largo": metros, "tris": n, "solo": texto en el nombre (opcional), "gira": grados}]"""
import bpy, sys, json, os, math, gzip, base64, numpy as np
from mathutils import Matrix, Vector
D, REC, SAL = sys.argv[-3:]; R = json.load(open(REC)); N = 512; C = 4; F = math.ceil(len(R)/C); LAM = np.zeros((F*N, C*N, 3), 'u1'); J = {}; B = []
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = False; sc.render.bake.margin = 6; sc.render.bake.use_selected_to_active = True
for z, r in enumerate(R):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=f"{D}/{r['d']}/scene.gltf"); bpy.context.view_layer.update()
    ms = [o for o in bpy.data.objects if o.type == 'MESH' and (not r.get('solo') or any(s in (o.name+' '+(o.parent.name if o.parent else '')) for s in r['solo'].split('|'))) and not any(s in o.name for s in r.get('sin', '#').split('|'))]
    if r.get('lista'): [print(o.name, o.parent and o.parent.name, len(o.data.polygons), [round(v, 2) for v in o.matrix_world.translation], [round(v, 2) for v in o.dimensions]) for o in ms]; continue
    for o in ms: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    a = bpy.context.view_layer.objects.active; me = a.data
    V = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    if r.get('caja'): # solo lo que cae en una parte del modelo (packs): x0,x1,y0,y1 en fracción
        lo, hi = V.min(0), V.max(0); x0, x1, y0, y1 = r['caja']; import bmesh; bm = bmesh.new(); bm.from_mesh(me); q = [v for v in bm.verts if not (x0 <= (v.co.x-lo[0])/(hi[0]-lo[0]) <= x1 and y0 <= (v.co.y-lo[1])/(hi[1]-lo[1]) <= y1)]; bmesh.ops.delete(bm, geom=q, context='VERTS'); bm.to_mesh(me); bm.free(); V = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    lo, hi = V.min(0), V.max(0); W = V[V[:, 2] < lo[2]+(hi[2]-lo[2])*.04] if r.get('pie') else V; ce = (W.min(0)+W.max(0))/2; e = r['alto']/(hi[2]-lo[2]) if 'alto' in r else r['largo']/max(hi[0]-lo[0], hi[1]-lo[1]); me.transform(Matrix.Rotation(math.radians(r.get('gira', 0)), 4, 'Z') @ Matrix.Scale(e, 4) @ Matrix.Translation(-Vector((ce[0], ce[1], lo[2]))))
    b = a.copy(); b.data = me.copy(); sc.collection.objects.link(b); b.data.materials.clear(); bpy.ops.object.select_all(action='DESELECT'); b.select_set(True); bpy.context.view_layer.objects.active = b
    n = sum(len(p.vertices)-2 for p in b.data.polygons); w = b.modifiers.new('w', 'WELD'); w.merge_threshold = 0.002; bpy.ops.object.modifier_apply(modifier='w')
    if n > r['tris']: d = b.modifiers.new('d', 'DECIMATE'); d.ratio = r['tris']/n; bpy.ops.object.modifier_apply(modifier='d')
    t = b.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); [b.data.uv_layers.remove(u) for u in list(b.data.uv_layers)]; b.data.uv_layers.new(name='h'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.012); bpy.ops.object.mode_set(mode='OBJECT')
    im = bpy.data.images.new('h', N, N); m = bpy.data.materials.new('h'); m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; m.node_tree.nodes.active = nd; b.data.materials.append(m); [setattr(p, 'material_index', 0) for p in b.data.polygons]
    # el metal no tiene color difuso: se hornea la emisión con el color base
    for mt in {s.material for s in a.material_slots if s.material}:
        if not mt.use_nodes: continue
        nt = mt.node_tree; bs = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None); out = next((x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'), None)
        if not (bs and out): continue
        em = nt.nodes.new('ShaderNodeEmission'); s = bs.inputs['Base Color']
        if s.is_linked: nt.links.new(s.links[0].from_socket, em.inputs['Color'])
        else: em.inputs['Color'].default_value = s.default_value
        nt.links.new(em.outputs[0], out.inputs['Surface'])
    a.select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = b; sc.render.bake.cage_extrusion = .03; sc.render.bake.max_ray_distance = .12; bpy.ops.object.bake(type='EMIT')
    P = np.array(im.pixels[:], 'f4').reshape(N, N, 4)[..., :3]; P = np.clip(P, 0, 1); P = np.where(P < .0031308, P*12.92, 1.055*np.maximum(P, 1e-6)**(1/2.4)-.055) if not im.is_float and im.colorspace_settings.name == 'Non-Color' else P
    x, y = z % C, z//C; LAM[y*N:(y+1)*N, x*N:(x+1)*N] = np.round(P*255)
    mm = b.data; mm.calc_loop_triangles(); uv = mm.uv_layers[0].data; D0 = {}; ve = []; I = []
    for lt in mm.loop_triangles:
        for l, no in zip(lt.loops, lt.split_normals):
            v = mm.vertices[mm.loops[l].vertex_index].co; q = tuple(round(c, 3) for c in no); u = uv[l].uv; key = (mm.loops[l].vertex_index, round(u.x, 4), round(u.y, 4), q)
            if key not in D0: D0[key] = len(ve); ve.append((v.x, v.z, -v.y, no[0], no[2], -no[1], (x+u.x)/C, (y+u.y)/F))
            I.append(D0[key])
    ve = np.array(ve); k = len(ve); J[r['k']] = [k, len(I)]; B += [np.round(ve[:, :3]*1024).astype('<i2').tobytes(), np.round(np.hstack([ve[:, 3:6], np.zeros((k, 1))])*127).astype('i1').tobytes(), np.round(np.clip(ve[:, 6:], 0, 1)*65535).astype('<u2').tobytes(), np.array(I, '<u2').tobytes()]; print('LISTO', r['k'], n, '->', len(I)//3, k, np.round(ve[:, :3].max(0)-ve[:, :3].min(0), 2))
if J:
    from PIL import Image; from scipy import ndimage as nd
    # se rellenan los huecos con el color más cercano para que de lejos no asome el negro
    v = LAM.max(2) == 0; ix = nd.distance_transform_edt(v, return_distances=False, return_indices=True); LAM = LAM[tuple(ix)]
    Image.fromarray(LAM).save(SAL+'/mobiliario.webp', quality=86, method=6); json.dump({'h': J, 'd': base64.b64encode(gzip.compress(b''.join(B), 9, mtime=0)).decode()}, open(SAL+'/mobiliario.json', 'w'), separators=(',', ':'))
