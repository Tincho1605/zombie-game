"""Armas de mano reales (Sketchfab, licencia CC BY; autores en docs/CREDITOS.md) llevadas al sistema del arma del juego: x a la izquierda, y arriba, z hacia la boca, en metros.
El origen es el del hueso «gun»: la empuñadura queda en (0, -.075, -.015) y el cañón, a la altura de la mirada. ARMAS = carpeta con un subdirectorio por arma (glTF)."""
import os, json, glob, math
import numpy as np
D = os.environ.get('ARMAS', '')
# archivo: hacia dónde mira y qué es arriba en el original, largo real, centro de la empuñadura (z, y) medido desde la culata y lo más bajo, mano izquierda (z, y) y radio de lo que agarra, piezas sueltas que sobran
DATOS = {'m4': ('-y', '-z', .84, (.235, .076), (.550, .160), .027, ()), 'hk416': ('-y', '-z', .86, (.268, .098), (.585, .208), .026, ()), 'm240': ('-y', 'x', 1.26, (.312, .335), (.700, .440), .034, ()), 'm24': ('-y', '-z', 1.09, (.250, .062), (.620, .105), .028, ()),
    'mgl': ('x', 'y', .78, (.222, .077), (.598, .052), .018, (5, 6, 7, 8)), 'jav': ('z', 'y', 1.3, (.86, .20), (1.02, .20), .022, ()), 'aks': ('-y', '-z', .73, (.272, .118), (.560, .196), .028, ()), 'akm': ('-y', '-z', .88, (.272, .125), (.598, .218), .026, ()), 'pkm': ('x', '-z', 1.19, (.350, .100), (.700, .165), .026, ()),
    'rpg': ('x', 'y', 1.32, (.760, .055), (.945, .158), .030, ()), 'rem': ('x', 'y', .72, (.040, .062), (.430, .118), .022, ()), 'caza': ('-z', 'y', 1.08, (.268, .118), (.620, .135), .026, ()), 'flam': ('z', 'y', .95, (.262, .130), (.565, .205), .026, ()), 'm9': ('x', 'y', .217, (.036, .055), (.036, .045), .020, ())}
FUERA = {'rpg': (-.075, .055, 0), 'jav': (-.055, -.045, 0)}   # los tubos van sobre el hombro, no delante de la cara
def _eje(s): v = np.zeros(3); v['xyz'.index(s[-1])] = -1 if s[0] == '-' else 1; return v
def crudo(n):
    """glTF → puntos, caras, material de cada cara, uv, pieza y colores. Se guarda al lado para no volver a abrirlo."""
    f = os.path.join(D, n+'.npz')
    if not os.path.exists(f):
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{D}/{n}/*.gltf')[0]); P, F, M, UV, mats, G, o = [], [], [], [], [], [], 0
        for k, ob in enumerate(x for x in bpy.data.objects if x.type == 'MESH'):
            me = ob.data; me.calc_loop_triangles(); P += [(lambda p: (p.x, p.z, -p.y))(ob.matrix_world@v.co) for v in me.vertices]; uv = me.uv_layers.active.data if me.uv_layers else None
            for t in me.loop_triangles:
                F.append([v+o for v in t.vertices]); m = me.materials[t.material_index] if me.materials else None; nm = m.name if m else '-'
                if nm not in [x['n'] for x in mats]:
                    b = next((q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'), None) if m else None; i = b.inputs['Base Color'] if b else None; im = i.links[0].from_node if i and i.links else None
                    while im is not None and im.type != 'TEX_IMAGE': im = next((l.from_node for s in im.inputs for l in s.links), None)
                    mats.append(dict(n=nm, c=[round(x, 4) for x in i.default_value[:3]] if i else [.2]*3, t=os.path.relpath(bpy.path.abspath(im.image.filepath), D) if im else None))
                M.append([x['n'] for x in mats].index(nm)); UV.append([tuple(uv[l].uv) if uv else (0, 0) for l in t.loops]); G.append(k)
            o += len(me.vertices)
        np.savez_compressed(f, P=np.array(P), F=np.array(F), M=np.array(M), UV=np.array(UV, np.float32), G=np.array(G), mats=json.dumps(mats))
    z = np.load(f); return z['P'].astype(float), z['F'], z['M'], z['UV'], z['G'], json.loads(str(z['mats']))
def rx(P, a, c): c = np.array(c, float); q = P-c; s, k = math.sin(a), math.cos(a); return np.stack([q[:, 0], q[:, 1]*k+q[:, 2]*s, q[:, 2]*k-q[:, 1]*s], 1)+c
def arma(n):
    """Puntos en el sistema del juego, caras, color lineal por cara, uv, y dónde y cómo la coge la mano izquierda."""
    P, F, M, UV, G, mt = crudo(n); f, u, largo, e, iz, r, sobra = DATOS[n]; q = np.array([m['n'] != '-' for m in mt])[M] & ~np.isin(G, sobra); F, M, UV, G = F[q], M[q], UV[q], G[q]; f, u = _eje(f), _eje(u); P = P@np.stack([np.cross(u, f), u, f]).T; a = P[F].reshape(-1, 3); s = largo/np.ptp(a[:, 2]); P = (P-[np.median(a[:, 0]), a[:, 1].min(), a[:, 2].min()])*s
    if n == 'm24':   # la mira viene cruzada: se endereza y se sube al carril
        v = np.unique(F[G < 5]); x, y, z = P[v].T; P[v] = np.stack([(z-.4725), y-.098+.192, .43+(x-.066)], 1)
    if n == 'jav': v = np.unique(F[np.isin(G, (3, 4, 5, 8, 11, 12, 13))]); P[v] = rx(P[v], math.radians(-20.5), (0, .44, .95))
    col = np.array([m['c'] for m in mt])[M]; P -= [0, e[1], e[0]]; P += [0, -.075, -.015]; des = np.array(FUERA.get(n, (0, 0, 0))); P += des; k, I = np.unique(F, return_inverse=True)
    return dict(P=P[k], F=I.reshape(F.shape), c=col, uv=UV, tex=[os.path.join(D, m['t']) if m['t'] else None for m in mt], m=M, g=G, izq=np.array([0, iz[1]-e[1]-.075, iz[0]-e[0]-.015])+des, der=np.array([0, -.075, -.015])+des, r=r, boca=float(P[k][:, 2].max()))
def herramienta(k):
    """Bate con clavos, hacha, martillo, pico, piqueta o pala: el mango sigue el eje z del arma, con el pomo en z = -.30 y la cabeza delante."""
    P, F, M, UV, G, mt = crudo('bate' if k == 'bate' else 'tools')
    if k == 'bate': P = np.stack([-P[:, 0], P[:, 1], -P[:, 2]], 1); P[:, 2] -= P[:, 2].min(); P[:, :2] -= np.median(P[P[:, 2] < .3][:, :2], 0)
    else:
        x = P[F].mean(1)[:, 0]; R = {'hacha': (-1.2, -.75), 'martillo': (-.75, -.3), 'pico': (-.3, .25), 'piqueta': (.25, .8), 'pala': (.8, 1.3)}[k]; q = (x > R[0]) & (x < R[1]); F, UV, M = F[q], UV[q], M[q]; k_, I = np.unique(F, return_inverse=True); P, F = P[k_], I.reshape(F.shape); b = P[P[:, 1] < P[:, 1].min()+.45]; P = P-[np.median(b[:, 0]), P[:, 1].min(), np.median(b[:, 2])]; P = np.stack([P[:, 2], -P[:, 0], P[:, 1]], 1); g = .55+.45*np.clip((P[:, 2]-.62)/.12, 0, 1); P[:, 0] *= g; P[:, 1] = P[:, 1]*g; F, UV = F[:, ::-1], UV[:, ::-1]   # el cambio de ejes es un reflejo: se da la vuelta a las caras
    P *= dict(hacha=.70, martillo=.74, pico=.86, piqueta=.66, pala=.95, bate=.86)[k]/P[:, 2].max(); P[:, 2] -= .30; return dict(P=P, F=F, c=np.full((len(F), 3), .3), uv=UV, tex=[os.path.join(D, m['t']) if m['t'] else None for m in mt], m=M, g=M*0, r=.017, boca=float(P[:, 2].max()))
