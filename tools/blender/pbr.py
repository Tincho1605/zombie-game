"""Mapas físicos de cada modelo: relieve (con los cantos redondeados y gastados), rugosidad, metal y qué partes dan luz.

Vuelve a montar el modelo con el mismo guion que lo creó, lo desdobla igual y hornea sobre el mismo atlas, así que la malla y los colores del juego no cambian.
Escribe assets/pbr/<atlas>.webp: cuatro láminas en gris, una debajo de otra: relieve x, relieve y, rugosidad y materia (128 pintura, tela o piedra; hacia 255, metal; hacia 0, da luz).
Uso: python tools/blender/pbr.py                 (todos, cuatro a la vez)
     python tools/blender/pbr.py vehicles.py light   (uno)"""
import os, re, sys, struct, json, subprocess
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
TODOS = {'biomes.py': 'fsnow fjungle fvalley cliffs ores posts', 'buildings.py': 'apt_a apt_b house_a house_b walls bunker hospital depot radio nest', 'ciudad.py': 'torres1 torres2 torres3 urbano', 'frontier.py': 'convoy camp army mesas field',
         'industry.py': 'industry mining aurora', 'rampart.py': '-', 'tunel.py': '-', 'ruinas.py': '-', 'obras.py': '-', 'zanjas.py': '-', 'tren.py': 'tren vagones blindajes linea', 'aereo.py': 'aereo', 'vehicles.py': 'light heavy air armor helo defs flora market cars props'}

# Qué es cada material por su nombre: rugosidad, metal, cuánto varía la rugosidad, relieve en metros, de dónde sale el relieve (c: del dibujo del color; r: de un grano fino), desgaste de cantos y luz.
MATERIA = [(re.compile('^(' + p + ')'), v) for p, v in [
    ('glass', (.05, 0, .04, .004, 'o', 0, 0)), ('agua', (.04, 0, .02, .01, 'o', 0, 0)), ('cristal', (.14, 0, .10, .01, 'c', 0, 0)),
    ('neon|fundido|focoL|luzT|baliza|verdeL', (.25, 0, 0, 0, 'r', 0, 1)), ('lamp', (.12, 0, .02, 0, 'r', 0, .8)), ('lensU|piloto|luz#|ambar', (.15, 0, .02, 0, 'r', 0, .45)),
    ('cromo', (.16, 1, .10, .001, 'r', 0, 0)), ('laton|cobrem|punta', (.30, 1, .20, .002, 'r', 0, 0)), ('acero|hierro|eslabon|buscador|bidon#', (.40, .9, .25, .002, 'r', .3, 0)), ('metal|piquete|malla|tubo|lata|helice', (.44, .85, .28, .003, 'c', .3, 0)),
    ('rust', (.86, .25, .12, .006, 'c', 0, 0)), ('cobre#', (.55, .6, .2, .003, 'c', .2, 0)), ('chapa|cont#|corr|silo|deposito|tank|tejadov|polarb|modulo|persiana|cubierta|solera', (.52, .30, .28, .010, 'c', .9, 0)),
    ('car#|fuselaje|rojop|bus_', (.26, 0, .22, .002, 'r', .6, 0)), ('carc|helo|gris|blanco|amar|naval|pod|miss|bombm|verde|azul|rojo|yl|olive|oliva|caja|claym|tapa|pala|avis|pintura|franjas|cargam|gas|garrafa|bat|blue|cross|whitep|red|matr|raya|banda|tip|cable|faldon', (.58, 0, .22, .003, 'r', .9, 0)),
    ('char|quem', (.93, .1, .06, .008, 'c', 0, 0)), ('tyre|negro|dark|osc|cuero|guante', (.70, 0, .15, .004, 'r', .2, 0)),
    ('tela|cloth|lona|bag|saco|canvas|toldo|awn|estor|manta|colchon|almohada|trapo|ropa|ocp|ruck|pants|geotex|net|vejiga|redcam|mapa|muro_t', (.94, 0, .05, .012, 'c', 0, 0)),
    ('wood|mad|tabla|estaca|granero|corteza|tronco|trunk', (.80, 0, .16, .012, 'c', .1, 0)), ('skin|hueso|bone', (.55, 0, .15, .003, 'r', 0, 0)), ('flesh', (.34, 0, .22, .05, 'c', 0, 0)), ('pus|blood', (.16, 0, .10, .02, 'c', 0, 0)),
    ('nievem', (.62, 0, .15, .03, 'c', 0, 0)), ('hoja|leaf|pino|roble|chopo|helecho|liana|hierba|petalo|flor|dry|dead|date|paja|verdura|fr#', (.62, 0, .15, 0, 'r', 0, 0)), ('estratos|piedra|roca|ganga', (.90, 0, .10, .16, 'c', 0, 0)),
]]
NADA = (.88, 0, .12, .018, 'c', .15, 0)  # paredes, tejados, tierra y ladrillo

def receta(nombre): return next((v for p, v in MATERIA if p.match(nombre)), NADA)

def nodos(m, color, canto):
    """Cambia la salida del material: devuelve la función que pone `datos` (rugosidad y materia) o `relieve`."""
    from lib import N
    n = N.__new__(N); n.m = m; n.t = m.node_tree; n.coord = n.t.nodes.new('ShaderNodeTexCoord'); n.geo = n.t.nodes.new('ShaderNodeNewGeometry')
    ru, me, va, al, de, ga, luz = receta(m.name); w = m.name.endswith('_burnt'); fina = n.noise(26, 6, .7); ancha = n.noise(2.1, 6, .65)
    bis = n.n('ShaderNodeBevel', samples=8, inputs={'Radius': canto}).outputs[0]; pico = n.n('ShaderNodeVectorMath', {0: bis, 1: n.geo.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']
    borde = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, pico), 7.0, True); borde = n.math('MULTIPLY', borde, n.ramp(n.noise(7, 6, .75), [(.42, (0, 0, 0)), (.58, (1, 1, 1))]), True)
    r = n.math('ADD', ru, n.math('MULTIPLY', n.math('SUBTRACT', n.math('ADD', n.math('MULTIPLY', ancha, .65), n.math('MULTIPLY', fina, .35)), .5), va * 2.6))
    x = .5 + me * .5 - luz * .5
    if w: r = .93
    elif ga:  # donde el canto se queda sin pintura asoma el metal, más liso
        chapa = ru < .7; g = n.math('MULTIPLY', borde, ga); r = n.math('ADD', n.math('MULTIPLY', r, n.math('SUBTRACT', 1.0, g)), n.math('MULTIPLY', .42 if chapa else .75, g))
        if chapa: x = n.math('ADD', x, n.math('MULTIPLY', g, max(0, .92 - x)))
    dat = n.n('ShaderNodeEmission', {'Color': n.n('ShaderNodeCombineColor', {0: n.math('MAXIMUM', r, .04), 1: x, 2: 0.0}).outputs[0], 'Strength': 1.0})
    if de == 'c' and color is not None: h = n.math('ADD', n.math('POWER', n.n('ShaderNodeRGBToBW', {'Color': color}).outputs[0], .45), n.math('MULTIPLY', fina, .16))
    elif de == 'o': h = n.noise(.9, 2, .5)  # el vidrio nunca es del todo plano: el reflejo se ondula
    else: h = n.math('ADD', n.math('MULTIPLY', fina, .5), n.math('MULTIPLY', ancha, .5))
    nor = n.n('ShaderNodeBump', {'Height': h, 'Distance': al * (6 if de == 'o' else 2.2), 'Strength': 1.0, 'Normal': bis}).outputs[0] if al else bis
    dif = n.n('ShaderNodeBsdfDiffuse', {'Normal': nor}); sal = next(q for q in n.t.nodes if q.type == 'OUTPUT_MATERIAL')
    return lambda q: n.t.links.new((dat if q == 'datos' else dif).outputs[0], sal.inputs[0])

def igual(a, b):
    """¿Es la misma malla y el mismo desdoblado que la del juego?"""
    def lee(p):
        d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+n]); d = d[28+n:]; o = {}
        for q in j['nodes']:
            if 'mesh' not in q: continue
            at = j['meshes'][q['mesh']]['primitives'][0]['attributes']
            for k, c in (('POSITION', 3), ('TEXCOORD_0', 2)):
                A = j['accessors'][at[k]]; V = j['bufferViews'][A['bufferView']]; o[q['name'], k] = np.frombuffer(d, 'f4', A['count']*c, V.get('byteOffset', 0)+A.get('byteOffset', 0))
        return o
    A, B = lee(a), lee(b); return A.keys() == B.keys() and all(A[k].shape == B[k].shape and np.abs(A[k]-B[k]).max() < 1e-4 for k in A)

def hornea(obs, name, size, spread):
    import bpy, lib
    from PIL import Image
    s = bpy.context.scene; lado = max(512, size // 2); tmp = os.environ.get('TMP_PBR', '/tmp'); fin = lib.OUT; lib.OUT = tmp; lib.export(obs, name); lib.OUT = fin
    if not igual(os.path.join(fin, name+'.glb'), os.path.join(tmp, name+'.glb')): sys.exit(f'[pbr] {name}: la malla ya no es la del juego; vuelve a hornearla con su guion')
    if spread:
        for i, o in enumerate(obs): o.location.x += i * spread
    bpy.context.view_layer.update(); mats = {m for o in obs for m in o.data.materials}
    # metros por punto de la lámina: con eso el canto mide siempre un par de puntos y nunca más de lo creíble
    a3 = sum(p.area for o in obs for p in o.data.polygons); a2 = 0
    for o in obs:
        uv = np.empty(len(o.data.loops)*2, 'f'); o.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        for p in o.data.polygons: q = uv[p.loop_start:p.loop_start+p.loop_total]; a2 += abs(float((q[:, 0]*np.roll(q[:, 1], -1)-np.roll(q[:, 0], -1)*q[:, 1]).sum()))/2
    paso = (a3/max(a2, 1e-6))**.5/lado; canto = min(.09, max(.008, paso*1.5)); pon = {m: nodos(m, lib.COLOR.get(m.name), canto) for m in mats}; R = {}
    for que in ('datos', 'relieve'):
        img = bpy.data.images.new(name+que, lado, lado, alpha=False, float_buffer=True, is_data=True)
        for m in mats: pon[m](que); nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; nd.name = '_bake'; m.node_tree.nodes.active = nd
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]; s.render.bake.margin = 4; s.cycles.samples = 12 if que == 'datos' else 24
        if que == 'datos': bpy.ops.object.bake(type='EMIT')
        else: bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
        for m in mats: m.node_tree.nodes.remove(m.node_tree.nodes['_bake'])
        a = np.empty(lado*lado*4, 'f'); img.pixels.foreach_get(a); R[que] = a.reshape(lado, lado, 4)[::-1]
    n, d = R['relieve'], R['datos']; x, y, ru, ma = n[..., 0], n[..., 1], d[..., 0], d[..., 1]
    # los huecos de la lámina copian la pieza más cercana: vistos de lejos se mezclan con ella y darían brillos falsos
    from scipy.ndimage import distance_transform_edt; ce = distance_transform_edt(ru < .03, return_distances=False, return_indices=True); x, y, ru, ma = (q[ce[0], ce[1]] for q in (x, y, ru, ma))
    lejos = np.hypot(ce[0]-np.arange(ma.shape[0])[:, None], ce[1]-np.arange(ma.shape[1])[None]) > 1.5; ma = np.where(lejos & (ma < .47), .5, ma)  # el relleno de los huecos no da luz
    os.makedirs(os.path.join(fin, 'pbr'), exist_ok=True); Image.fromarray((np.clip(np.concatenate([x, y, ru, ma]), 0, 1)*255+.5).astype('uint8')).convert('RGB').save(os.path.join(fin, 'pbr', name+'.webp'), quality=82, method=6)
    print(f'[pbr] {name}: {lado} px, {paso*100:.1f} cm por punto, canto {canto*100:.1f} cm', flush=True)

if __name__ == '__main__':
    if len(sys.argv) < 3:
        from concurrent.futures import ThreadPoolExecutor
        L = [(f, w) for f, q in TODOS.items() for w in q.split()]; corre = lambda a: subprocess.run([sys.executable, __file__, *a], capture_output=True, text=True)
        with ThreadPoolExecutor(4) as E:
            for a, r in zip(L, E.map(corre, L)): print('\n'.join(l for l in (r.stdout+r.stderr).splitlines() if '[pbr]' in l or 'Error' in l) or f'{a}: sin resultado', flush=True)
    else:
        import runpy, lib; f, w = sys.argv[1:3]; lib.PBR = hornea; sys.argv = [f] + ([] if w == '-' else [w]); runpy.run_path(os.path.join(AQUI, f), run_name='__main__')
