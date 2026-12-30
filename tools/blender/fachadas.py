"""Casillas de fachada: cada una es un vano (3,2 x 3,2 m) modelado de verdad y visto de frente, del que se guardan color, relieve, rugosidad y qué parte se pinta del color del edificio.
El juego las repite y combina para levantar cada edificio real de la ciudad.
Uso: python fachadas.py CARPETA [casilla ...]   -> CARPETA/<casilla>.npz ; con «junta», assets/fachadas.webp, assets/pbr/fachadas.webp y src/game/fachadas.json"""
import sys, os, math, random, json
S = 3.2; PX = 256
# ---------- materiales: color, variación, rugosidad, clase, pintable ----------
MAT = {
  'pared':  dict(c='#e4e0d8', v=.10, r=.86, p=1, g=34, b=.35, st=.35), 'liso':   dict(c='#eae7e0', v=.05, r=.8, p=1, g=50, b=.15, st=.18),
  'viejo':  dict(c='#d8d2c6', v=.22, r=.9, p=1, g=16, b=.7, st=.8, pel=1), 'moldura': dict(c='#f0ece3', v=.06, r=.8, p=.75, g=40, b=.12, st=.3),
  'ladri':  dict(c='#96533b', v=.25, r=.88, p=0, brick=1, b=1), 'ladriv': dict(c='#e6dfd4', v=.12, r=.85, p=1, brick=1, b=.8), 'horm': dict(c='#a5a199', v=.18, r=.85, p=0, g=14, b=.4, st=.6),
  'bloque': dict(c='#8d8a84', v=.16, r=.92, p=0, brick=2, b=.9), 'piedra': dict(c='#8f8a83', v=.14, r=.55, p=0, g=60, b=.08, st=.2), 'marmol': dict(c='#5a5754', v=.2, r=.25, p=0, g=8, b=0),
  'madera': dict(c='#5b3a22', v=.3, r=.55, p=0, wood=1, b=.3), 'verde': dict(c='#2f4a3a', v=.18, r=.55, p=0, wood=1, b=.25), 'blanca': dict(c='#e8e6df', v=.08, r=.5, p=0, wood=1, b=.15),
  'cort':   dict(c='#c9b48c', v=.12, r=.6, p=0, g=20, b=.1), 'cortb': dict(c='#dedbd2', v=.07, r=.55, p=0, g=20, b=.1), 'cortm': dict(c='#7b5230', v=.15, r=.6, p=0, g=20, b=.1),
  'hierro': dict(c='#22211f', v=.2, r=.5, p=0, m=.6), 'alum': dict(c='#a9abab', v=.08, r=.35, p=0, m=.8), 'negro': dict(c='#26282a', v=.08, r=.4, p=0, m=.5), 'chapa': dict(c='#8f959a', v=.22, r=.45, p=0, m=.6, st=.7),
  'chapac': dict(c='#dfe1de', v=.16, r=.5, p=1, m=.2, st=.7), 'persiana': dict(c='#9aa0a3', v=.18, r=.45, p=0, m=.6, st=.6, graf=1), 'persianac': dict(c='#e2e2de', v=.16, r=.5, p=1, m=.2, st=.6, graf=1),
  'vid':    dict(c='#141c26', v=.3, r=.06, p=0, vid=1), 'vidc': dict(c='#1b2531', v=.25, r=.06, p=0, vid=1, cur=1), 'vidt': dict(c='#1b3036', v=.18, r=.05, p=0, vid=1), 'vidr': dict(c='#30262a', v=.3, r=.12, p=0, vid=1, roto=1), 'escap': dict(c='#1a1d20', v=.35, r=.07, p=0, vid=1, esc=1),
  'oscuro': dict(c='#0d0c0b', v=.3, r=.95, p=0), 'cartel': dict(c='#e9e9e4', v=.06, r=.4, p=1, g=30, b=0), 'rojo': dict(c='#9c2f27', v=.12, r=.5, p=0), 'azul': dict(c='#2d5a86', v=.12, r=.5, p=0), 'amar': dict(c='#d9a93a', v=.1, r=.5, p=0),
  'tabla':  dict(c='#8d7352', v=.35, r=.85, p=0, wood=1, b=.6), 'color1': dict(c='#7a1f1f', v=.3, r=.12, p=0, vit=1),
}
def crea(D, cuales):
    import bpy, numpy as np, OpenEXR
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 14; sc.cycles.use_denoising = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    sc.render.resolution_x = sc.render.resolution_y = PX; sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    vl = bpy.context.view_layer
    for n in ('col', 'nor', 'dat'): a = vl.aovs.add(); a.name = n; a.type = 'COLOR'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = S; cam.location = (S/2, -6, S/2); cam.rotation_euler = (math.pi/2, 0, 0); sc.camera = cam
    lin = lambda h: tuple((lambda v: v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4)(int(h[i:i+2], 16)/255) for i in (1, 3, 5))+(1,)
    cache = {}
    def material(k):
        if k in cache: return cache[k]
        q = MAT[k]; m = bpy.data.materials.new(k); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
        out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0]); geo = N('ShaderNodeNewGeometry'); P = geo.outputs['Position']
        ob = N('ShaderNodeObjectInfo')
        def mul(v, s):
            x = N('ShaderNodeMapping'); x.inputs['Scale'].default_value = s; L(v, x.inputs[0]); return x.outputs[0]
        def ruido(s, d=6, vec=P, r=.6):
            x = N('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = d; x.inputs['Roughness'].default_value = r; L(vec, x.inputs['Vector']); return x.outputs[0]
        def mt(op, a, b, c=False):
            x = N('ShaderNodeMath'); x.operation = op; x.use_clamp = c
            for i, v in enumerate((a, b)):
                if isinstance(v, (int, float)): x.inputs[i].default_value = v
                else: L(v, x.inputs[i])
            return x.outputs[0]
        def rampa(f, a, b): x = N('ShaderNodeMapRange'); x.inputs[1].default_value = a; x.inputs[2].default_value = b; L(f, x.inputs[0]); return x.outputs[0]
        def mix(f, a, b, mode='MIX'):
            x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; x.clamp_factor = True
            for i, v in ((0, f), (6, a), (7, b)):
                if isinstance(v, (int, float)): x.inputs[i].default_value = v
                elif isinstance(v, (tuple, str)): x.inputs[i].default_value = lin(v) if isinstance(v, str) else v
                else: L(v, x.inputs[i])
            return x.outputs[2]
        sp = N('ShaderNodeSeparateXYZ'); L(P, sp.inputs[0]); base = lin(q['c']); alt = None; pintable = float(q['p']); col = mix(ruido(q.get('g', 24)*.35, 7), tuple(v*(1-q['v']*1.3) for v in base[:3])+(1,), tuple(min(1, v*(1+q['v']*.5)) for v in base[:3])+(1,)); rug = q['r']
        if q.get('brick'):
            x = N('ShaderNodeTexBrick'); g = q['brick']; L(mul(P, (1, 1, 1)), x.inputs['Vector']); x.inputs['Scale'].default_value = 1
            xy = N('ShaderNodeCombineXYZ'); L(sp.outputs[0], xy.inputs[0]); L(sp.outputs[2], xy.inputs[1]); L(xy.outputs[0], x.inputs['Vector']); x.inputs['Brick Width'].default_value = .2286 if g == 1 else .4; x.inputs['Row Height'].default_value = .08 if g == 1 else .2; x.inputs['Mortar Size'].default_value = .009; x.inputs['Mortar Smooth'].default_value = .3
            x.inputs['Color1'].default_value = tuple(v*.72 for v in base[:3])+(1,); x.inputs['Color2'].default_value = tuple(min(1, v*1.25) for v in base[:3])+(1,); x.inputs['Mortar'].default_value = lin('#a89a88') if g == 1 and not q['p'] else tuple(v*.75 for v in base[:3])+(1,)
            col = mix(.35, x.outputs[0], col); alt = mt('SUBTRACT', 1, x.outputs[1])
        if q.get('wood'): col = mix(rampa(ruido(3, 8, mul(P, (9, 9, 1.2))), .35, .7), col, tuple(v*.55 for v in base[:3])+(1,))
        if q.get('st'):   # chorretones de lluvia y mugre abajo
            f = rampa(ruido(1, 7, mul(P, (5.5, 1, .55)), .65), .50, .78); col = mix(mt('MULTIPLY', f, q['st']*.55), col, tuple(v*.45 for v in base[:3])+(1,))
        if q.get('pel'):  # revoque caído: ladrillo a la vista
            f = rampa(ruido(1.15, 9, P, .62), .60, .62); xy = N('ShaderNodeCombineXYZ'); L(sp.outputs[0], xy.inputs[0]); L(sp.outputs[2], xy.inputs[1]); x = N('ShaderNodeTexBrick'); L(xy.outputs[0], x.inputs['Vector']); x.inputs['Scale'].default_value = 1; x.inputs['Brick Width'].default_value = .2286; x.inputs['Row Height'].default_value = .08; x.inputs['Mortar Size'].default_value = .01; x.inputs['Color1'].default_value = lin('#7d4330'); x.inputs['Color2'].default_value = lin('#a55f45'); x.inputs['Mortar'].default_value = lin('#9b8c7a')
            col = mix(f, col, x.outputs[0]); pintable = mt('SUBTRACT', 1, f); alt = mt('SUBTRACT', 1, mt('MULTIPLY', f, 1.6))
        if q.get('cur'):  # cortinas detrás del cristal
            w = N('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 3.2; w.inputs['Distortion'].default_value = 1.5; L(mul(P, (1, 0, .05)), w.inputs['Vector']); r2 = ruido(1.3, 1, mul(P, (1, 0, .04))); col = mix(mt('MULTIPLY', rampa(r2, .49, .51), .8), col, mix(w.outputs[1], '#6d6a62', '#a8a49a'))
        if q.get('esc'):  # estanterías con género al fondo de la tienda
            xy = N('ShaderNodeCombineXYZ'); L(sp.outputs[0], xy.inputs[0]); L(sp.outputs[2], xy.inputs[1]); x = N('ShaderNodeTexBrick'); L(xy.outputs[0], x.inputs['Vector']); x.inputs['Scale'].default_value = 1; x.inputs['Brick Width'].default_value = .16; x.inputs['Row Height'].default_value = .36; x.inputs['Mortar Size'].default_value = .035; x.inputs['Mortar'].default_value = lin('#0c0c0d'); x.inputs['Color1'].default_value = lin('#6d5a43'); x.inputs['Color2'].default_value = lin('#47606b'); x.inputs['Bias'].default_value = -.1
            col = mix(mt('MULTIPLY', rampa(ruido(6, 2), .40, .62), .75), col, x.outputs[0]); col = mix(rampa(sp.outputs[2], 1.2, 2.0), col, base)
        if q.get('roto'): x = N('ShaderNodeTexVoronoi'); x.feature = 'DISTANCE_TO_EDGE'; x.inputs['Scale'].default_value = 3.5; L(P, x.inputs['Vector']); col = mix(rampa(x.outputs[0], .0, .02), '#8c98a0', col)
        if q.get('vit'): x = N('ShaderNodeTexVoronoi'); x.inputs['Scale'].default_value = 5; L(P, x.inputs['Vector']); col = mix(.75, col, x.outputs['Color'], 'MIX'); col = mix(.6, col, '#101018')
        if q.get('graf'):
            f1 = rampa(ruido(1.6, 2, P), .60, .63); f2 = rampa(sp.outputs[2], 1.9, 1.5); gr = N('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 2.2; L(P, gr.inputs['Vector']); hs = N('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 2.4; hs.inputs['Value'].default_value = .7; L(gr.outputs[1], hs.inputs['Color']); col = mix(mt('MULTIPLY', mt('MULTIPLY', f1, f2), .6), col, hs.outputs[0])
        # sombra de contacto: el fondo de los huecos y lo que queda bajo cornisas y balcones
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 10; ao.inputs['Distance'].default_value = .7; a2 = N('ShaderNodeAmbientOcclusion'); a2.samples = 8; a2.inputs['Distance'].default_value = .09
        som = mt('MULTIPLY', mt('POWER', ao.outputs[1], 1.15), mt('ADD', mt('MULTIPLY', a2.outputs[1], .5), .5)); col = mix(1.0, col, som, 'MULTIPLY')
        h = ruido(q.get('g', 24)*2, 5); h = mt('MULTIPLY', h, .35 if alt else 1); h = mt('ADD', h, alt) if alt else h
        bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = min(1, q.get('b', .1)); bu.inputs['Distance'].default_value = .012 if alt else .006; L(h, bu.inputs['Height'])
        nn = N('ShaderNodeVectorMath'); nn.operation = 'MULTIPLY_ADD'; nn.inputs[1].default_value = (.5, .5, .5); nn.inputs[2].default_value = (.5, .5, .5); L(bu.outputs[0], nn.inputs[0])
        def aov(n, v, a=None):
            x = N('ShaderNodeOutputAOV'); x.aov_name = n
            if isinstance(v, tuple): x.inputs[0].default_value = v
            else: L(v, x.inputs[0])
        aov('col', col); aov('nor', nn.outputs[0]); cm = N('ShaderNodeCombineXYZ'); 
        for i, v in enumerate((pintable, rug, .5+.5*q.get('m', 0) if not q.get('vid') else 0.)):
            if isinstance(v, float): cm.inputs[i].default_value = v
            else: L(v, cm.inputs[i])
        aov('dat', cm.outputs[0]); cache[k] = m; return m
    class C:
        """Una casilla: cajas y piezas sueltas por material. y negativa = hacia la calle."""
        def __init__(s, sem): s.g = {}; s.r = random.Random(sem)
        def malla(s, m): return s.g.setdefault(m, ([], []))
        def caja(s, x0, x1, z0, z1, y0, y1, m):
            v, f = s.malla(m); k = len(v); v += [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; f += [tuple(k+i for i in q) for q in ((0, 4, 5, 1), (0, 1, 3, 2), (4, 6, 7, 5), (1, 5, 7, 3), (0, 2, 6, 4))]
        def cara(s, x0, x1, z0, z1, y, m): v, f = s.malla(m); k = len(v); v += [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]; f.append((k, k+1, k+2, k+3))
        def poli(s, P, y0, y1, m):
            """Contorno (x, z) en sentido antihorario visto de frente, extruido de y0 (delante) a y1."""
            v, f = s.malla(m); k = len(v); n = len(P); v += [(x, y0, z) for x, z in P]+[(x, y1, z) for x, z in P]; f.append(tuple(range(k, k+n))); f += [(k+i, k+n+i, k+n+(i+1) % n, k+(i+1) % n) for i in range(n)]
        def tubo(s, x, z0, z1, y, r, m, n=8, r2=None):
            v, f = s.malla(m); k = len(v); r2 = r if r2 is None else r2; v += [(x+R*math.cos(a), y+R*math.sin(a), z) for z, R in ((z0, r), (z1, r2)) for a in [i*2*math.pi/n for i in range(n)]]; f += [(k+i, k+(i+1) % n, k+n+(i+1) % n, k+n+i) for i in range(n)]
        def muro(s, H, m, y=0, arco=()):
            """Pared con huecos rectangulares H=[(x0,x1,z0,z1)] y arcos=[(x0,x1,z0,z arranque)]."""
            X = sorted({-.4, S+.4, *[a for h in H for a in h[:2]], *[a for h in arco for a in h[:2]]}); Z = sorted({-.4, S+.4, *[a for h in H for a in h[2:]], *[a for h in arco for a in (h[2], h[3], min(S+.4, h[3]+(h[1]-h[0])/2))]})
            for i in range(len(X)-1):
                for j in range(len(Z)-1):
                    cx, cz = (X[i]+X[i+1])/2, (Z[j]+Z[j+1])/2
                    if any(h[0] < cx < h[1] and h[2] < cz < h[3] for h in H) or any(h[0] < cx < h[1] and h[2] < cz < h[3]+(h[1]-h[0])/2 for h in arco): continue
                    s.cara(X[i], X[i+1], Z[j], Z[j+1], y, m)
            for x0, x1, z0, z1 in H:
                v, f = s.malla(m); k = len(v); v += [(x, yy, z) for yy in (y, y+.5) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]; f += [(k+i, k+4+i, k+4+(i+1) % 4, k+(i+1) % 4) for i in range(4)]
            for x0, x1, z0, z1 in arco:
                r = (x1-x0)/2; c = (x0+x1)/2; A = [(c+r*math.cos(a), z1+r*math.sin(a)) for a in [math.pi*i/14 for i in range(15)]]; v, f = s.malla(m)
                for i in range(14):
                    (a, b), (e, g) = A[i], A[i+1]; k = len(v); v += [(a, y, b), (a, y, z1+r), (e, y, z1+r), (e, y, g)]; f.append((k, k+1, k+2, k+3)); k = len(v); v += [(a, y, b), (e, y, g), (e, y+.5, g), (a, y+.5, b)]; f.append((k, k+1, k+2, k+3))
                k = len(v); v += [(x0, y, z0), (x0, y+.5, z0), (x0, y+.5, z1), (x0, y, z1), (x1, y, z0), (x1, y+.5, z0), (x1, y+.5, z1), (x1, y, z1)]; f += [(k, k+1, k+2, k+3), (k+7, k+6, k+5, k+4)]
        # ----- piezas -----
        def ventana(s, x0, x1, z0, z1, y=.16, marco='blanca', vid='vidc', n=2, t=0, g=.05):
            s.cara(x0, x1, z0, z1, y+.03, vid)
            for a in [x0+(x1-x0)*i/n for i in range(n+1)]: s.caja(max(x0, a-g*.6), min(x1, a+g*.6), z0, z1, y, y+.03, marco)
            for b in (z0, z1): s.caja(x0, x1, max(z0, b-g), min(z1, b+g), y-.005, y+.03, marco)
            for q in range(t): b = z0+(z1-z0)*(q+1)/(t+1); s.caja(x0, x1, b-g*.3, b+g*.3, y+.005, y+.03, marco)
        def enrollar(s, x0, x1, z0, z1, m='cort', y=.09, paso=.055):
            z = z1
            while z > z0+.01: s.caja(x0, x1, max(z0, z-paso*.82), z, y, y+.03, m); z -= paso
            s.cara(x0, x1, z0, z1, y+.02, 'oscuro')
        def celosia(s, x0, x1, z0, z1, m='verde', y=-.05, marco=.055):
            for a, b, c, d in ((x0, x0+marco, z0, z1), (x1-marco, x1, z0, z1), (x0, x1, z0, z0+marco), (x0, x1, z1-marco, z1), (x0, x1, (z0+z1)/2-marco/2, (z0+z1)/2+marco/2)): s.caja(a, b, c, d, y, y+.045, m)
            z = z0+marco
            while z < z1-marco: v, f = s.malla(m); k = len(v); v += [(x0+marco, y+.005, z), (x1-marco, y+.005, z), (x1-marco, y+.04, z+.05), (x0+marco, y+.04, z+.05)]; f.append((k, k+1, k+2, k+3)); z += .046
        def reja(s, x0, x1, z0, z1, y=-.08, paso=.115, m='hierro', adorno=0):
            n = max(2, round((x1-x0)/paso))
            for i in range(n+1): a = x0+(x1-x0)*i/n; s.caja(a-.009, a+.009, z0, z1, y, y+.018, m)
            for b in (z0+.03, z1-.03, *([z0+(z1-z0)*.72] if adorno else [])): s.caja(x0, x1, b-.012, b+.012, y-.004, y+.022, m)
            if adorno:
                for i in range(n):
                    c = x0+(x1-x0)*(i+.5)/n; b = z0+(z1-z0)*.86; R = (x1-x0)/n*.42; v, f = s.malla(m); k = len(v)
                    for j in range(10): a = j*math.pi/5; v += [(c+R*math.cos(a), y, b+R*math.sin(a)), (c+R*.7*math.cos(a), y, b+R*.7*math.sin(a))]
                    f += [(k+2*j, k+2*((j+1) % 10), k+2*((j+1) % 10)+1, k+2*j+1) for j in range(10)]
        def baranda(s, x0, x1, z0, z1, y=-.12, m='moldura', paso=.19):
            s.caja(x0, x1, z0, z0+.09, y-.02, y+.14, m); s.caja(x0, x1, z1-.09, z1, y-.03, y+.15, m); n = max(1, round((x1-x0)/paso)); s.cara(x0, x1, z0, z1, y+.16, 'oscuro')
            for i in range(n): c = x0+(x1-x0)*(i+.5)/n; h = z1-z0-.18; s.tubo(c, z0+.09, z0+.09+h*.45, y+.06, .032, m, 8, .062); s.tubo(c, z0+.09+h*.45, z1-.09, y+.06, .062, m, 8, .03)
        def marco(s, x0, x1, z0, z1, w=.14, m='moldura', y=-.05, alf=1):
            s.caja(x0-w, x0, z0, z1+w, y, .02, m); s.caja(x1, x1+w, z0, z1+w, y, .02, m); s.caja(x0-w, x1+w, z1, z1+w, y-.01, .02, m)
            if alf: s.caja(x0-w*1.4, x1+w*1.4, z1+w, z1+w+.07, y-.09, .02, m); s.caja(x0-w*1.2, x1+w*1.2, z1+w-.05, z1+w, y-.05, .02, m)
        def fronton(s, x0, x1, z, h=.34, m='moldura'): s.poli([(x0, z), (x1, z), ((x0+x1)/2, z+h)], -.10, .02, m); s.poli([(x0+.14, z+.05), (x1-.14, z+.05), ((x0+x1)/2, z+h-.07)], -.101, -.10, m)
        def puerta(s, x0, x1, z1, m='madera', y=.14, mont=0, n=2, luz=0):
            zt = z1-mont; s.cara(x0, x1, 0, z1, y+.05, 'oscuro')
            if mont: s.ventana(x0, x1, zt, z1, y, m, 'vid', n=max(2, n), g=.045)
            for i in range(n):
                a, b = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n; s.caja(a+.008, b-.008, 0, zt, y, y+.05, m)
                for c, d in ((.12, zt*.36), (zt*.42, zt-.12)):
                    if luz and c > .5: s.cara(a+.1, b-.1, c, d, y-.002, 'vid'); s.reja(a+.1, b-.1, c, d, y-.02, .09)
                    else: s.caja(a+.1, b-.1, c, d, y-.02, y, m); s.caja(a+.17, b-.17, c+.08, d-.08, y-.035, y, m)
        def corredera(s, x0, x1, z0, z1, m='persiana', y=.08, paso=.09):
            z = z0
            while z < z1-.01: s.poli([(x0, z), (x1, z), (x1, min(z1, z+paso*.86)), (x0, min(z1, z+paso*.86))], y, y+.03, m); z += paso
            s.cara(x0, x1, z0, z1, y+.02, m); s.caja(x0, x1, z0, z0+.08, y-.02, y+.03, m)
        def sillares(s, z0, z1, h=.4, m='pared', y=-.03):
            z = z0
            while z < z1-.05: s.caja(-.4, S+.4, z+.02, min(z1, z+h)-.015, y, .01, m); z += h
        def franja(s, z0, z1, y=-.08, m='moldura'): s.caja(-.4, S+.4, z0, z1, y, .02, m)
        def toldo(s, x0, x1, z, m): v, f = s.malla(m); k = len(v); v += [(x0, 0, z+.5), (x1, 0, z+.5), (x1, -.8, z+.08), (x0, -.8, z+.08), (x1, -.8, z-.12), (x0, -.8, z-.12)]; f += [(k+3, k+2, k+1, k), (k+5, k+4, k+2, k+3)]
        def tablas(s, x0, x1, z0, z1, y=-.02):
            z = z0
            while z < z1: d = s.r.uniform(-.05, .05); s.poli([(x0-.08, z+d), (x1+.08, z-d), (x1+.08, z-d+.17), (x0-.08, z+d+.17)], y-s.r.random()*.02, y+.03, 'tabla'); z += s.r.uniform(.2, .34)
        def aire(s, x, z): s.caja(x, x+.8, z, z+.55, -.32, 0, 'blanca'); s.tubo(x+.3, z+.27, z+.271, -.33, .2, 'negro'); s.poli([(x+.3+.21*math.cos(a), z+.275+.21*math.sin(a)) for a in [i*math.pi/8 for i in range(16)]], -.335, -.32, 'negro')
    W = {}
    def cas(f): W[f.__name__] = f; return f
    # ===== casas antiguas (una o dos plantas altas) =====
    def alta(c, vid='vidc', pared='pared'): c.muro([(1.0, 2.2, .12, 2.55)], pared); c.marco(1.0, 2.2, .12, 2.55); c.ventana(1.0, 2.2, .12, 2.55, .2, 'blanca', vid, 2, 2)
    @cas
    def a_celosia(c): c.muro([(1.0, 2.2, .1, 2.55)], 'pared'); c.marco(1.0, 2.2, .1, 2.55); c.ventana(1.0, 2.2, .1, 2.55, .2, 'blanca', 'vidc', 2, 2); c.celosia(.42, 1.0, .1, 2.55, 'verde'); c.celosia(2.2, 2.78, .1, 2.55, 'verde'); c.reja(.95, 2.25, .1, 1.0, -.16, .11, 'hierro', 1)
    @cas
    def a_cerrada(c): c.muro([(1.0, 2.2, .1, 2.55)], 'pared'); c.marco(1.0, 2.2, .1, 2.55); c.celosia(1.0, 1.6, .1, 2.55, 'verde', .08); c.celosia(1.6, 2.2, .1, 2.55, 'verde', .08); c.reja(.95, 2.25, .1, 1.0, -.16, .11, 'hierro', 1)
    @cas
    def a_madera(c): alta(c); c.celosia(1.0, 1.32, .12, 2.55, 'madera', -.02); c.celosia(1.88, 2.2, .12, 2.55, 'madera', -.02); c.baranda(.8, 2.4, .02, .92, -.18)
    @cas
    def a_fronton(c): alta(c); c.fronton(.72, 2.48, 2.76); c.baranda(.75, 2.45, .02, .92, -.16)
    @cas
    def a_puerta(c): c.muro([(.95, 2.25, 0, 2.85)], 'pared'); c.marco(.95, 2.25, 0, 2.85); c.puerta(.95, 2.25, 2.85, 'madera', .2, .6); c.caja(.8, 2.4, 0, .1, -.12, .3, 'piedra')
    @cas
    def a_puertav(c): c.muro([(.95, 2.25, 0, 2.85)], 'pared'); c.marco(.95, 2.25, 0, 2.85); c.puerta(.95, 2.25, 2.85, 'verde', .2, .6, 2, 1); c.caja(.8, 2.4, 0, .1, -.12, .3, 'piedra')
    @cas
    def a_sillar(c): c.muro([(1.0, 2.2, .75, 2.5)], 'pared'); [c.caja(-.4 if e == 0 else 2.36, .84 if e == 0 else S+.4, z+.02, z+.385, -.035, .01, 'pared') for z in [i*.4 for i in range(8)] for e in (0, 1)]; c.marco(1.0, 2.2, .75, 2.5, .16); c.ventana(1.0, 2.2, .75, 2.5, .2, 'madera', 'vidc', 2, 1); c.reja(1.0, 2.2, .75, 2.5, .04, .12, 'hierro', 1)
    @cas
    def a_ruina(c): c.muro([(1.0, 2.2, .1, 2.55)], 'viejo'); c.marco(1.0, 2.2, .1, 2.55, .14, 'viejo'); c.ventana(1.0, 2.2, .1, 2.55, .22, 'madera', 'vidr', 2, 2); c.tablas(1.0, 2.2, .3, 2.0)
    @cas
    def a_tapiada(c): c.muro([(1.0, 2.2, .1, 2.55)], 'viejo'); c.marco(1.0, 2.2, .1, 2.55, .14, 'viejo'); c.cara(1.0, 2.2, .1, 2.55, .08, 'bloque')
    @cas
    def a_arco(c): c.muro([], 'pared', arco=[(.95, 2.25, .1, 2.0)]); c.ventana(.95, 2.25, .1, 2.65, .2, 'blanca', 'vidc', 2, 2); c.caja(.72, .95, .1, 2.0, -.06, .02, 'moldura'); c.caja(2.25, 2.48, .1, 2.0, -.06, .02, 'moldura'); c.caja(1.5, 1.7, 2.6, 2.95, -.11, .02, 'moldura'); c.baranda(.75, 2.45, .02, .9, -.16)
    # ===== casas y pisos de 1930-1960 =====
    def media(c, cuanto, cort='cort', pared='liso', x0=.75, x1=2.45, z0=.95, z1=2.45, marco='blanca', n=3, vid='vidc'):
        c.muro([(x0, x1, z0, z1)], pared); c.ventana(x0, x1, z0, z1, .17, marco, vid, n); c.caja(x0-.1, x1+.1, z0-.08, z0, -.09, .1, 'moldura')
        if cuanto > 0: c.enrollar(x0, x1, z1-(z1-z0)*cuanto, z1, cort)
    @cas
    def b_abierta(c): media(c, .12)
    @cas
    def b_media(c): media(c, .55)
    @cas
    def b_cerrada(c): media(c, 1)
    @cas
    def b_blanca(c): media(c, .35, 'cortb', 'pared')
    @cas
    def b_blancac(c): media(c, 1, 'cortb', 'pared')
    @cas
    def b_reja(c): media(c, .2, 'cortm', 'pared', 1.0, 2.2, .9, 2.35, 'madera', 2); c.reja(.95, 2.25, .85, 2.4, -.1, .13)
    @cas
    def b_puerta(c): c.muro([(.7, 1.65, 0, 2.3), (1.9, 2.5, 1.1, 2.3)], 'liso'); c.puerta(.7, 1.65, 2.3, 'madera', .16, 0, 1); c.ventana(1.9, 2.5, 1.1, 2.3, .16, 'madera', 'vidc', 1); c.reja(1.88, 2.52, 1.08, 2.32, -.06, .11); c.caja(.4, 2.8, 2.5, 2.62, -.55, 0, 'liso'); c.caja(.6, 1.75, 0, .12, -.25, .2, 'piedra')
    @cas
    def b_garaje(c): c.muro([(.3, 2.9, 0, 2.3)], 'liso'); c.corredera(.3, 2.9, 0, 2.3, 'chapac', .15, .28)
    @cas
    def b_garajem(c): c.muro([(.3, 2.9, 0, 2.3)], 'pared'); [c.caja(.3+i*.1625, .3+i*.1625+.15, 0, 2.3, .13, .17, 'madera') for i in range(16)]
    @cas
    def b_redonda(c): media(c, .3, 'cortb', 'liso', 1.0, 2.2, .3, 2.45, 'hierro', 2); c.franja(2.75, 2.85, -.05); c.franja(2.95, 3.05, -.05); c.reja(.85, 2.35, .3, 1.15, -.14, .2)
    # ===== edificios de pisos de 1960-1990 =====
    @cas
    def c_abierta(c): c.muro([(.2, 3.0, .85, 2.75)], 'liso'); c.ventana(.2, 3.0, .85, 2.75, .13, 'alum', 'vidc', 3); c.enrollar(.2, 3.0, 2.55, 2.75, 'cort', .06)
    @cas
    def c_media(c): c_abierta(c); c.enrollar(.2, 1.6, 1.7, 2.75, 'cort', .02)
    @cas
    def c_cerrada(c): c_abierta(c); c.enrollar(.2, 3.0, .85, 2.75, 'cort', .02)
    @cas
    def c_blanca(c): c.muro([(.2, 3.0, .85, 2.75)], 'liso'); c.ventana(.2, 3.0, .85, 2.75, .13, 'blanca', 'vidc', 2); c.enrollar(.2, 3.0, 2.0, 2.75, 'cortb', .06); c.aire(.3, .12)
    @cas
    def c_balcon(c): c.muro([(.1, 3.1, .05, 2.65)], 'liso'); c.ventana(.1, 3.1, .05, 2.65, .42, 'alum', 'vidc', 3); c.enrollar(.1, 1.1, 1.4, 2.65, 'cort', .34)
    @cas
    def c_balconc(c): c.muro([(.1, 3.1, .05, 2.65)], 'liso'); c.ventana(.1, 3.1, .05, 2.65, .42, 'blanca', 'vidc', 4); c.enrollar(.1, 3.1, 1.0, 2.65, 'cortm', .34)
    @cas
    def c_ladrillo(c): c.muro([(.7, 2.5, .9, 2.4)], 'ladri'); c.ventana(.7, 2.5, .9, 2.4, .13, 'blanca', 'vidc', 2); c.enrollar(.7, 2.5, 2.0, 2.4, 'cortb', .06); c.franja(2.95, 3.2, -.03, 'horm')
    @cas
    def c_ladrilloc(c): c_ladrillo(c); c.enrollar(.7, 2.5, .9, 2.4, 'cortb', .02)
    @cas
    def c_chica(c): c.muro([(1.2, 2.0, 1.35, 2.3)], 'liso'); c.ventana(1.2, 2.0, 1.35, 2.3, .13, 'alum', 'vid', 2); c.caja(1.15, 2.05, 1.29, 1.35, -.05, .1, 'liso')
    @cas
    def c_panel(c): c.muro([(.5, 2.7, 1.0, 2.5)], 'horm'); c.ventana(.5, 2.7, 1.0, 2.5, .13, 'blanca', 'vidc', 3); [c.caja(-.4, S+.4, z, z+.03, .0, .03, 'oscuro') for z in (0, 3.18)]; [c.caja(x, x+.02, -.4, S+.4, -.002, .03, 'oscuro') for x in (0, 3.18)]; c.enrollar(.5, 1.6, 1.8, 2.5, 'cortb', .06)
    # ===== oficinas y torres =====
    @cas
    def d_muro(c): [c.ventana(x, x+1.0667, 0, 2.55, .05, 'negro', 'vidt', 1, 0, .03) for x in (0, 1.0667, 2.1333)]; [c.ventana(x, x+1.0667, 2.55, 3.2, .05, 'negro', 'vid', 1, 0, .03) for x in (0, 1.0667, 2.1333)]; [c.caja(x-.03, x+.03, -.4, S+.4, -.09, .06, 'alum') for x in (0, 1.0667, 2.1333, 3.2)]
    @cas
    def d_banda(c): c.muro([(-.4, S+.4, .95, 2.6)], 'liso'); c.ventana(-.4, S+.4, .95, 2.6, .12, 'negro', 'vidt', 5, 0, .035)
    @cas
    def d_grilla(c): c.muro([(.22, 1.5, .3, 2.9), (1.7, 2.98, .3, 2.9)], 'horm', -.2); [c.ventana(x, x+1.28, .3, 2.9, .28, 'negro', 'vidc', 1, 1) for x in (.22, 1.7)]
    @cas
    def d_lamas(c): c.cara(-.4, S+.4, -.4, S+.4, .2, 'vid'); c.franja(-.05, .25, -.1, 'horm'); c.franja(3.0, 3.25, -.1, 'horm'); [c.caja(.1+i*.267, .15+i*.267, .2, 3.05, -.28, .1, 'alum') for i in range(12)]
    @cas
    def d_piedra(c): c.muro([(.5, 1.45, .7, 2.7), (1.75, 2.7, .7, 2.7)], 'piedra'); [c.ventana(x, x+.95, .7, 2.7, .2, 'hierro', 'vidc', 2, 1) for x in (.5, 1.75)]; [c.caja(-.4, S+.4, z, z+.012, -.001, .02, 'oscuro') for z in (.0, .7, 2.7)]
    @cas
    def d_clasica(c): c.muro([(1.0, 2.2, .3, 2.6)], 'moldura'); c.ventana(1.0, 2.2, .3, 2.6, .24, 'madera', 'vidc', 2, 2); [c.caja(x, x+.34, -.4, S+.4, -.12, .02, 'moldura') for x in (.1, 2.76)]; c.marco(1.0, 2.2, .3, 2.6, .12); c.baranda(.95, 2.25, .3, .95, -.02)
    @cas
    def d_arco(c): c.muro([], 'moldura', arco=[(.7, 2.5, .1, 1.9)]); c.ventana(.7, 2.5, .1, 2.8, .3, 'madera', 'vidc', 4, 3); [c.caja(x, x+.3, -.4, S+.4, -.12, .02, 'moldura') for x in (.1, 2.8)]; c.baranda(.5, 2.7, .02, .8, -.1)
    @cas
    def d_vitral(c): c.muro([], 'piedra', arco=[(1.0, 2.2, .1, 2.2)]); c.cara(.9, 2.3, 0, 2.9, .3, 'color1'); c.caja(1.57, 1.63, 0, 2.9, .24, .3, 'piedra')
    # ===== plantas bajas comerciales =====
    def local(c, m='liso', x0=.12, x1=3.08, z1=2.45): c.muro([(x0, x1, 0, z1)], m)
    @cas
    def e_escaparate(c): local(c); c.cara(.12, 3.08, 0, .35, .1, 'marmol'); c.ventana(.12, 2.1, .35, 2.45, .15, 'alum', 'escap', 2, 0); c.ventana(2.1, 3.08, 0, 2.45, .35, 'alum', 'vid', 1, 0); c.caja(.05, 3.15, 2.5, 3.05, -.14, 0, 'cartel')
    @cas
    def e_persiana(c): local(c); c.corredera(.12, 3.08, 0, 2.45, 'persiana'); c.caja(.05, 3.15, 2.5, 3.0, -.12, 0, 'cartel')
    @cas
    def e_persianab(c): local(c, 'pared'); c.corredera(.12, 3.08, 0, 2.45, 'persianac'); c.caja(0, 3.2, 2.45, 2.65, -.2, 0, 'chapa')
    @cas
    def e_medio(c): local(c); c.ventana(.12, 3.08, 0, 2.45, .3, 'negro', 'escap', 3); c.corredera(.12, 3.08, 1.5, 2.45, 'persiana'); c.caja(.05, 3.15, 2.5, 3.05, -.12, 0, 'cartel')
    @cas
    def e_hall(c): local(c, 'marmol', .35, 2.85, 2.6); c.ventana(.35, 2.85, 0, 2.6, .5, 'alum', 'vid', 3, 0); c.caja(1.1, 1.15, .9, 1.3, .42, .46, 'alum'); c.caja(.1, 3.1, 2.7, 2.82, -.6, 0, 'horm')
    @cas
    def e_bar(c): local(c, 'madera'); c.ventana(.12, 3.08, .55, 2.45, .12, 'madera', 'escap', 4, 1); c.cara(.12, 3.08, 0, .55, .08, 'madera'); c.caja(.05, 3.15, 2.52, 3.0, -.1, 0, 'cartel')
    @cas
    def e_garaje(c): local(c, 'liso', .1, 3.1, 2.5); c.cara(.1, 3.1, 0, 2.5, .48, 'oscuro'); c.reja(.1, 3.1, 0, 2.5, .12, .14, 'negro')
    @cas
    def e_saqueado(c): local(c, 'pared'); c.cara(.12, 3.08, 0, 2.45, .45, 'oscuro'); c.ventana(.12, 1.2, .35, 2.45, .15, 'alum', 'vidr', 1); c.tablas(1.2, 3.0, .4, 2.1, .02); c.caja(.05, 3.15, 2.5, 3.0, -.12, 0, 'cartel')
    @cas
    def e_banco(c): c.muro([(.4, 2.8, .1, 2.9)], 'piedra'); c.ventana(.4, 2.8, .1, 2.9, .3, 'hierro', 'vidt', 3, 2); c.caja(-.4, S+.4, 2.98, 3.2, -.1, .02, 'piedra')
    @cas
    def e_porche(c): c.cara(-.4, S+.4, -.4, S+.4, .5, 'oscuro'); c.ventana(-.2, S+.2, 0, 2.7, .49, 'alum', 'escap', 4); c.caja(.0, .5, -.4, S+.4, -.02, .4, 'marmol'); c.franja(2.75, 3.6, -.02, 'liso')
    # ===== naves =====
    @cas
    def g_chapa(c): [c.poli([(i*.16-.16, -.4), (i*.16-.08, -.4), (i*.16-.08, S+.4), (i*.16-.16, S+.4)], -.03, .01, 'chapac') for i in range(23)]; c.cara(-.4, S+.4, -.4, S+.4, 0, 'chapac')
    @cas
    def g_ventanal(c): c.muro([(.3, 2.9, 1.0, 2.7)], 'ladri'); c.ventana(.3, 2.9, 1.0, 2.7, .1, 'hierro', 'vidr', 6, 3, .035); c.franja(2.7, 2.95, -.03, 'horm')
    @cas
    def g_porton(c): c.muro([(.15, 3.05, 0, 2.95)], 'pared'); c.corredera(.15, 3.05, 0, 2.95, 'chapa', .1, .12)
    # ===== paredes ciegas =====
    @cas
    def h_lisa(c): c.muro([], 'pared')
    @cas
    def h_vieja(c): c.muro([], 'viejo')
    @cas
    def h_ladrillo(c): c.muro([], 'ladri')
    @cas
    def h_bloque(c): c.muro([], 'bloque')
    @cas
    def h_hormigon(c): c.muro([], 'horm'); [c.caja(-.4, S+.4, z, z+.02, 0, .02, 'oscuro') for z in (0, 1.6)]
    @cas
    def h_sillar(c): c.muro([], 'pared', .02); c.sillares(0, 3.2)
    @cas
    def h_fina(c): c.muro([], 'liso')
    @cas
    def h_piedra(c): c.muro([], 'piedra'); [c.caja(-.4, S+.4, z, z+.012, -.001, .02, 'oscuro') for z in (0, .8, 1.6, 2.4)]; [c.caja(x, x+.012, z, z+.8, -.001, .02, 'oscuro') for z in (0, .8, 1.6, 2.4) for x in ((.0, 1.6) if int(z/.8) % 2 else (.8, 2.4))]
    # ===== traseras y patios =====
    @cas
    def i_trasera(c): c.muro([(1.0, 2.1, 1.0, 2.3)], 'viejo'); c.ventana(1.0, 2.1, 1.0, 2.3, .12, 'alum', 'vidc', 2); c.tubo(2.75, -.4, S+.4, -.07, .055, 'horm')
    @cas
    def i_banos(c): c.muro([(.7, 1.3, 1.5, 2.2), (2.1, 2.7, 1.5, 2.2)], 'pared'); [c.ventana(x, x+.6, 1.5, 2.2, .1, 'alum', 'vid', 1) for x in (.7, 2.1)]; c.tubo(1.7, -.4, S+.4, -.07, .06, 'horm'); c.aire(.1, .4)
    @cas
    def i_ladrillo(c): c.muro([(.9, 2.3, .95, 2.3)], 'ladri'); c.ventana(.9, 2.3, .95, 2.3, .12, 'blanca', 'vidc', 2); c.aire(2.35, .5)
    # ===== piezas sueltas: barandas (con huecos), cornisa, chapa, teja =====
    @cas
    def z_reja(c): c.reja(-.1, S+.1, .0, 3.2, 0, .16); c.caja(-.4, S+.4, 3.0, 3.2, -.02, .05, 'hierro')
    @cas
    def z_vidrio(c): c.cara(-.4, S+.4, .1, 3.05, 0, 'vidt'); c.caja(-.4, S+.4, 3.0, 3.2, -.03, .04, 'alum'); [c.caja(x, x+.05, 0, 3.2, -.03, .02, 'alum') for x in (.02, 1.6)]
    @cas
    def z_balaustre(c): c.caja(-.4, S+.4, 0, .35, -.05, .1, 'moldura'); c.caja(-.4, S+.4, 2.75, 3.2, -.08, .12, 'moldura'); [(c.tubo(x+.27, .35, 1.4, 0, .1, 'moldura', 10, .22), c.tubo(x+.27, 1.4, 2.75, 0, .22, 'moldura', 10, .09)) for x in [i*.5333 for i in range(6)]]
    @cas
    def z_cornisa(c): c.franja(-.4, 3.6, 0, 'moldura'); [c.caja(x, x+.2, .5, 1.6, -.15, 0, 'moldura') for x in [i*.4+.1 for i in range(8)]]; c.franja(1.6, 1.9, -.25); c.franja(2.4, 3.6, -.2)
    @cas
    def z_teja(c):
        for j in range(-1, 13):
            for i in range(-1, 14): x = i*.2462; z = j*.2667; v, f = c.malla('teja'); k = len(v); v += [(x+.115*math.cos(a)+.123, -.05*math.sin(a)-.03+.03*u, z+u*.29) for u in (0, 1) for a in [math.pi*q/6 for q in range(7)]]; f += [(k+q+1, k+q, k+7+q, k+8+q) for q in range(6)]
        c.cara(-.4, S+.4, -.4, S+.4, .03, 'teja')
    @cas
    def z_chapa(c): c.cara(-.4, S+.4, -.4, S+.4, .02, 'chapa'); [c.poli([(i*.2, -.4), (i*.2+.1, -.4), (i*.2+.1, S+.4), (i*.2, S+.4)], -.02, .02, 'chapa') for i in range(-1, 17)]
    @cas
    def z_toldo(c): [c.cara(i*.4, i*.4+.4, -.4, S+.4, 0, 'cartel' if i % 2 else 'blanca') for i in range(-1, 9)]
    @cas
    def z_cartel(c): c.cara(-.4, S+.4, -.4, S+.4, 0, 'cartel')
    MAT['teja'] = dict(c='#a5532f', v=.4, r=.8, p=0, g=9, b=.2, st=.4)
    lista = [k for k in W if not cuales or k in cuales]; print(len(W), 'casillas'); os.makedirs(D, exist_ok=True); json.dump(list(W), open(D+'/lista.json', 'w'))
    for n in lista:
        for o in [o for o in sc.objects if o.type == 'MESH']: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
        c = C(sum(map(ord, n))); W[n](c)
        for k, (v, f) in c.g.items(): me = bpy.data.meshes.new(k); me.from_pydata(v, [], f); me.materials.append(material(k)); sc.collection.objects.link(bpy.data.objects.new(k, me))
        sc.render.filepath = f'{D}/{n}.exr'; sys.stdout.flush(); fd = os.dup(1); os.dup2(os.open(os.devnull, os.O_WRONLY), 1); bpy.ops.render.render(write_still=True); os.dup2(fd, 1)
        ch = OpenEXR.File(f'{D}/{n}.exr', separate_channels=True); ch = {k: v for p in ch.parts for k, v in p.channels.items()}; q = lambda a: np.stack([ch[next(k for k in ch if k.endswith(f'{a}.{x}'))].pixels for x in ('R', 'G', 'B') if any(k.endswith(f'{a}.{x}') for k in ch)] or [ch[next(k for k in ch if k.endswith(f'{a}.{x}'))].pixels for x in 'XYZ'], -1)
        al = ch[next(k for k in ch if 'Combined' in k and k.endswith('.A'))].pixels if any('Combined' in k and k.endswith('.A') for k in ch) else np.ones((PX, PX)); np.savez_compressed(f'{D}/{n}.npz', col=q('col').astype('f4'), nor=q('nor').astype('f4'), dat=q('dat').astype('f4'), a=al.astype('f4')); os.remove(f'{D}/{n}.exr'); print(n, flush=True)
def junta(D):
    import numpy as np; from PIL import Image
    L = json.load(open(D+'/lista.json')); nc = 8; nf = math.ceil(len(L)/nc); A = np.zeros((nf*PX, nc*PX, 4), 'u1'); B = np.zeros((nf*PX, nc*PX, 4), 'u1'); med = {}
    for i, n in enumerate(L):
        z = np.load(f'{D}/{n}.npz'); c, nn, d, a = (z[k] for k in ('col', 'nor', 'dat', 'a')); s = np.where(c <= .0031308, c*12.92, 1.055*np.clip(c, 0, 1)**(1/2.4)-.055); y, x = i//nc*PX, i % nc*PX
        # relieve en ejes de la casilla: x a la derecha, y hacia arriba (la cámara mira hacia +y)
        A[y:y+PX, x:x+PX] = np.round(np.clip(np.dstack([s, d[..., 0]]), 0, 1)*255); hueco = a < .5; R = np.clip(d[..., 1], .06, 1); R = np.where(hueco, 0, R)
        B[y:y+PX, x:x+PX] = np.round(np.clip(np.dstack([nn[..., 0], nn[..., 2], R, np.where(hueco, .5, d[..., 2])]), 0, 1)*255); med[n] = [i]
    import subprocess; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); # sin canal alfa, que el navegador estropea al descodificar: arriba el color y debajo lo pintable; en la física, los cuatro canales en gris uno debajo de otro
    Image.fromarray(np.vstack([A[..., :3], np.repeat(A[..., 3:], 3, 2)])).save(R+'assets/fachadas.webp', quality=88, method=6); Image.fromarray(np.vstack([B[..., k] for k in range(4)])).convert('RGB').save(R+'assets/pbr/fachadas.webp', quality=84, method=6)
    json.dump({'px': PX, 'nc': nc, 'n': {n: i for i, n in enumerate(L)}}, open(R+'src/game/fachadas.json', 'w'), separators=(',', ':')); print(len(L), A.shape, os.path.getsize(R+'assets/fachadas.webp')//1024, os.path.getsize(R+'assets/pbr/fachadas.webp')//1024, 'KB')
    Image.fromarray(A[..., :3]).save(D+'/hoja.png'); Image.fromarray(B[..., :3]).save(D+'/hoja_n.png')
if __name__ == '__main__': junta(sys.argv[1]) if sys.argv[2:3] == ['junta'] else crea(sys.argv[1], sys.argv[2:])
