"""Convierte los modelos del juego a archivos que Unreal importa: FBX con huesos y movimientos, FBX de escenario, láminas JPG/PNG y sonidos WAV.
   python tools/unreal/exporta.py [gente] [escenario] [efectos] [sonidos]      (necesita bpy, numpy, Pillow y ffmpeg)
En Blender se trabaja en centímetros con la escala de la escena en 0,01: así el FBX sale en centímetros y los huesos llegan a Unreal sin escala 100."""
import bpy, json, math, os, struct, subprocess, sys
import numpy as np
from mathutils import Matrix, Vector, Quaternion
from PIL import Image
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A = os.path.join(RAIZ, 'assets'); SAL = os.environ.get('SALIDA', os.path.join(RAIZ, 'unreal', 'Arte'))
PADRE = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2, 3]; HUESO = ['pelvis', 'spine_01', 'spine_02', 'head', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r', 'weapon', 'jaw']
FPS = 30; CM = 100.
def dire(*p): d = os.path.join(SAL, *p); os.makedirs(d, exist_ok=True); return d
def a_bl(P): P = np.asarray(P, float).reshape(-1, 3); return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)   # juego (Y arriba, mira a +Z) -> Blender (Z arriba, mira a -Y)
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))

class Lector:
    def __init__(s, f): s.b = open(os.path.join(A, f), 'rb').read(); n = struct.unpack('<I', s.b[:4])[0]; s.h = json.loads(s.b[4:4+n]); s.o = s.ini = 4+n
    def de(s, t, n): a = np.frombuffer(s.b, t, n, s.o); s.o += a.nbytes; return a
    def par(s): s.o += (s.o-s.ini) % 2

def movimientos(nombre):
    """Rotación global de cada hueso y posición de las articulaciones, fotograma a fotograma (lo mismo que hace `huesos` en src/engine/assets.js)."""
    L = Lector(nombre+'.bin'); F = L.h['frames']; Z = L.de(np.uint8, F*140).astype(np.uint16); Y = F*70; z = (Z[:Y] << 8 | Z[Y:]).astype(np.int64); d = (z >> 1) ^ -(z & 1); D = np.cumsum(d.reshape(70, F), 1).T.astype(np.int16).astype(float)
    J = np.array(L.h['J']); q = D[:, :64].reshape(F, 16, 4); q = q/np.linalg.norm(q, axis=2, keepdims=True); x, y, z, w = np.moveaxis(q, 2, 0)
    R = np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], 2).reshape(F, 16, 3, 3); X = np.zeros((F, 16, 3))
    for b in range(16):
        X[:, b] = D[:, 64:67]/512 if b == 0 else D[:, 67:70]/512 if b == 14 else X[:, PADRE[b]]+np.einsum('fij,j->fi', R[:, PADRE[b]], J[b]-J[PADRE[b]])
    return L.h, J, R, X

def malla_cerca(nombre):
    L = Lector(f'ropa/{nombre}.bin'); h, V = L.h, L.h['verts']; p = L.de(np.int16, V*3).reshape(-1, 3)/8192; uv = L.de(np.uint16, V*2).reshape(-1, 2)/65535; F = L.de(np.uint16, h['tris']*3).reshape(-1, 3); n = L.de(np.int8, V*3).reshape(-1, 3)/127; # cuatro huesos por punto: el último peso es lo que falta hasta uno (en su hueco viaja lo suelta que va la tela, que aquí no hace falta)
    b = L.de(np.uint8, V*4).reshape(-1, 4); w = L.de(np.uint8, V*4).reshape(-1, 4)/255; w[:, 3] = np.maximum(0, 1-w[:, :3].sum(1))
    return h, dict(p=p, uv=uv, F=F, n=n, b=b, w=w)

class Caras:
    def __init__(s):
        L = Lector('caras.bin'); h = s.h = L.h; V, T = h['nv'], h['nt']; s.uv = L.de(np.uint16, V*2).reshape(-1, 2)/65535; s.F = L.de(np.uint16, T*3).reshape(-1, 3); s.igual = L.de(np.uint16, V); s.jaw = L.de(np.uint8, V)/255; s.pecho = L.de(np.uint8, V)/255; s.zona = L.de(np.uint8, V); L.par()
        s.formas = [L.de(np.int16, V*3).reshape(-1, 3)*1e-5 for _ in h['gente']]; [L.de(np.int16, V*3) for _ in range(2)]; s.pelo = []
        for q in h['pelo']: r = dict(n=q['n'], p=L.de(np.int16, q['v']*3).reshape(-1, 3)*1e-5, uv=L.de(np.uint16, q['v']*2).reshape(-1, 2)/65535, nor=L.de(np.int8, q['v']*3).reshape(-1, 3)/127); L.par(); r['F'] = L.de(np.uint16, q['t']*3).reshape(-1, 3); s.pelo.append(r)
    def cara(s, k, J):
        H = J[3][1]/1.53; p = s.formas[k]; n = np.zeros((len(p), 3)); t = p[s.F]; c = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0])
        for i in range(3): np.add.at(n, s.igual[s.F[:, i]], c)
        n = n[s.igual]; n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9
        return dict(p=p*H+J[3], uv=s.uv, F=s.F, n=n, b=np.stack([np.full(len(p), 3), np.where(s.jaw > 0, 15, 2)], 1), w=1-np.maximum(s.jaw, s.pecho))
    def peinado(s, k, J):
        i = s.h['gente'][k]['p']; H = J[3][1]/1.53
        if i < 0: return None
        q = s.pelo[i]; p = q['p'].copy(); b = np.tile([3, 2], (len(p), 1)); w = np.ones(len(p))
        # la melena se ciñe al cráneo y no baja de los hombros
        bajo = p[:, 1] < .03; s_ = 1-np.exp(-(.03-p[bajo, 1])/.17); p[bajo, 1] = .03-s_*.2; p[bajo, 0] *= 1-.22*s_; p[bajo, 2] += .045*s_; w[bajo] = 1-.6*s_
        return dict(p=p*H+J[3], uv=q['uv'], F=q['F'], n=q['nor'], b=b, w=w)

def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True); e = bpy.context.scene; e.unit_settings.system = 'METRIC'; e.unit_settings.scale_length = .01; e.render.fps = FPS; return e

def esqueleto(J):
    ar = bpy.data.armatures.new('esqueleto'); o = bpy.data.objects.new('Armature', ar); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); P = a_bl(J)*CM
    r = ar.edit_bones.new('root'); r.head = (0, 0, 0); r.tail = (0, 10, 0)
    for i, n in enumerate(HUESO): b = ar.edit_bones.new(n); b.head = P[i]; b.tail = Vector(P[i])+Vector((0, 8, 0)); b.parent = ar.edit_bones['root' if PADRE[i] < 0 else HUESO[PADRE[i]]]
    bpy.ops.object.mode_set(mode='OBJECT'); return o

def cuerpo(nombre, partes, o):
    """Une ropa, cara y pelo en una malla con un material por parte, pesada a los huesos."""
    P, N, U, B, W, F, M = [], [], [], [], [], [], []; v = 0
    for i, (mat, q) in enumerate(partes):
        b, w = (q['b'], q['w']) if q['w'].ndim == 2 else (np.hstack([q['b'], 0*q['b']]), np.stack([q['w'], 1-q['w'], 0*q['w'], 0*q['w']], 1))
        P.append(q['p']); N.append(q['n']); U.append(q['uv']); B.append(b); W.append(w); F.append(q['F'].astype(int)+v); M += [i]*len(q['F']); v += len(q['p'])
    P, N, U, B, W, F = a_bl(np.concatenate(P))*CM, a_bl(np.concatenate(N)), np.concatenate(U), np.concatenate(B).astype(int), np.concatenate(W), np.concatenate(F); M = np.array(M)
    bien = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F, M = F[bien], M[bien]
    me = bpy.data.meshes.new(nombre); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3)); me.polygons.foreach_set('material_index', M)
    uv = me.uv_layers.new(name='UVMap'); q = U[F.ravel()].copy(); q[:, 1] = 1-q[:, 1]; uv.data.foreach_set('uv', q.ravel()); [me.materials.append(bpy.data.materials.new(m)) for m, _ in partes]; me.update(calc_edges=True)
    n = N/(np.linalg.norm(N, axis=1, keepdims=True)+1e-9); me.normals_split_custom_set(n[F.ravel()]); me.validate(clean_customdata=False); m = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(m); m.parent = o
    for i, h in enumerate(HUESO):
        g = m.vertex_groups.new(name=h)
        for col in range(4):
            for j in np.where((B[:, col] == i) & (W[:, col] > .004))[0]: g.add([int(j)], float(W[j, col]), 'ADD')
    m.modifiers.new('esqueleto', 'ARMATURE').object = o; return m

def anima(o, clip, J, R, X):
    """Una acción con la postura de cada fotograma, a 30 por segundo."""
    a, n, dur = clip['start'], clip['n'], clip['dur']; K = max(2, round(dur*FPS)+1); JB = a_bl(J)*CM; ac = bpy.data.actions.new(clip['name']); o.animation_data_create().action = ac; e = bpy.context.scene; e.frame_start, e.frame_end = 0, K-1
    ult = n if clip.get('loop') else n-1; C3 = np.array(C); RB = np.einsum('ij,fbjk,lk->fbil', C3, R[a:a+n], C3); XB = a_bl(X[a:a+n]).reshape(n, 16, 3)*CM; antes = {}
    for k in range(K):
        u = k/(K-1)*ult; i = int(u); t = u-i; i0, i1 = i % n, (i+1) % n if clip.get('loop') else min(n-1, i+1); G = {}
        for b in range(16):
            q0, q1 = Matrix(RB[i0, b]).to_quaternion(), Matrix(RB[i1, b]).to_quaternion(); G[b] = Matrix.Translation(Vector(XB[i0, b]*(1-t)+XB[i1, b]*t)) @ q0.slerp(q1, t).to_matrix().to_4x4()
        for b, h in enumerate(HUESO):
            # los huesos descansan sin girar (cola hacia +Y): la postura es la matriz global respecto al reposo, vista desde el padre
            pb = o.pose.bones[h]; rep = Matrix.Translation(Vector(JB[b])); p = PADRE[b]; loc = rep.inverted() @ (rp @ G[p].inverted() if p >= 0 and (rp := Matrix.Translation(Vector(JB[p]))) else Matrix()) @ G[b]
            q = loc.to_quaternion(); q = -q if b in antes and antes[b].dot(q) < 0 else q; antes[b] = q; pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=k)
            if b in (0, 14): pb.location = loc.to_translation(); pb.keyframe_insert('location', frame=k)
    return K

def fbx(f, objs, anim=False, malla=True):
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in objs]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.fbx(filepath=f, use_selection=True, object_types={'ARMATURE', 'MESH'} if malla else {'ARMATURE'}, apply_unit_scale=True, global_scale=1., apply_scale_options='FBX_SCALE_NONE', axis_forward='-Z', axis_up='Y', mesh_smooth_type='FACE', use_tspace=False, add_leaf_bones=False, primary_bone_axis='Y', secondary_bone_axis='X', bake_anim=anim, bake_anim_use_all_bones=True, bake_anim_use_nla_strips=False, bake_anim_use_all_actions=False, bake_anim_force_startend_keying=True, bake_anim_simplify_factor=0., path_mode='STRIP', embed_textures=False)

lin = lambda c: np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4); srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.clip(c, 0, 1)**(1/2.4)-.055)
def guarda(a, f, q=90): Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(f, quality=q, subsampling=0) if f.endswith('.jpg') else Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(f, optimize=True)
def abre(f): return np.asarray(Image.open(os.path.join(A, f)), float)/255
def potencia2(im, tope=2048): w, h = (min(tope, 2**round(math.log2(x))) for x in im.size); return im.resize((w, h), Image.LANCZOS)
def lamina(lam, kp, d):
    """Color con la piel ya matizada, relieve en el convenio de Unreal (verde hacia abajo) y rugosidad."""
    t = abre(f'ropa/{lam}.webp'); pi = np.clip((t[..., 3:]-.62)/.26, 0, 1); pi = pi*pi*(3-2*pi); c = lin(t[..., :3])*((1-pi)*1.30+pi*1.18*np.array(kp)); im = Image.fromarray((np.clip(srgb(c), 0, 1)*255+.5).astype(np.uint8)); potencia2(im).save(os.path.join(d, f'T_{lam}.jpg'), quality=90)
    r = abre(f'ropa/{lam}_n.webp'); e = (r[..., :2]*2-1)*1.25; z = np.sqrt(np.maximum(.05, 1-(e**2).sum(-1))); n = np.stack([e[..., 0], -e[..., 1], z], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); im = Image.fromarray(((n*.5+.5)*255+.5).astype(np.uint8)); potencia2(im, 1024).save(os.path.join(d, f'T_{lam}_N.jpg'), quality=92)
    potencia2(Image.fromarray((np.clip(.92-r[..., 2]*.55, 0, 1)*255).astype(np.uint8)), 1024).save(os.path.join(d, f'T_{lam}_R.jpg'), quality=88)

# modelo del juego, familia de movimientos, persona
GENTE = [('s_rifle', 's_rifle', 0), ('s_mg', 's_mg', 1), ('s_sniper', 's_sniper', 4), ('z_man', 'z_man', 15), ('z_man~1', 'z_man', 16), ('z_man~3', 'z_man', 18), ('z_woman', 'z_woman', 20), ('z_woman~1', 'z_woman', 22), ('z_runner', 'z_runner', 24), ('z_brute', 'z_brute', None)]
CLIPS = {'s': ['idle', 'idle~2', 'jog', 'run', 'run~2', 'fire', 'fire~2', 'reload', 'die_a', 'die_a~2', 'die_b'], 'z': ['idle', 'walk', 'walk~2', 'walk~3', 'walk~5', 'run', 'run~2', 'attack', 'attack~2', 'hit', 'die_a', 'die_a~3', 'die_b', 'die_c', 'die_d', 'rise']}
def gente(solo=None):
    ca = Caras(); d = dire('Personajes'); ds = dire('Movimientos'); hechas, info = set(), {}
    for nombre, mov, k in GENTE:
        if solo and nombre not in solo: continue
        h, J, R, X = movimientos(mov); hn, m = malla_cerca(nombre); limpio = nombre.replace('~', '_v'); limpia(); o = esqueleto(J); partes = [('M_'+hn['lam'], m)]
        if hn['lam'] not in hechas: lamina(hn['lam'], hn['kp'], d); hechas.add(hn['lam'])
        if k is not None:
            g = ca.h['gente'][k]; partes.append(('M_cara_'+g['n'], ca.cara(k, J))); t = Image.open(os.path.join(A, 'caras', g['n']+'.webp')).convert('RGB'); a = srgb(lin(np.asarray(t, float)/255)*1.2); potencia2(Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)), 1024).save(os.path.join(d, f'T_cara_{g["n"]}.jpg'), quality=91)
            if mov not in ca.h['sinpelo'] and g['p'] >= 0:
                partes.append(('M_pelo_'+g['n'], ca.peinado(k, J))); q = abre(f'caras/pelo_{ca.pelo[g["p"]]["n"]}.webp'); c = lin(np.array(g['tinte'])**1.)*0+np.array(g['tinte'])**2.2; c = c*(q[..., :1]**2*5.2+.12)*1.5
                if mov[0] == 'z': c = c*.45+np.array([.060, .046, .030])*(.4+2.4*q[..., :1]**2)*.55
                Image.fromarray((np.clip(np.concatenate([srgb(c), np.clip(q[..., 3:]*1.25, 0, 1)], -1), 0, 1)*255+.5).astype(np.uint8), 'RGBA').save(os.path.join(d, f'T_pelo_{g["n"]}.png'), optimize=True)
        me = cuerpo('SK_'+limpio, partes, o); fbx(os.path.join(d, f'SK_{limpio}.fbx'), [o, me]); info[limpio] = dict(movimientos=mov, materiales=[p[0] for p in partes], alto=round(float(m['p'][:, 1].max()), 3), triangulos=len(me.data.polygons))
        if nombre == mov:
            clips = {c['name']: c for c in h['clips']}; info[limpio]['clips'] = {}
            for c in CLIPS[mov[0]]:
                if c not in clips: continue
                bpy.data.actions.remove(o.animation_data.action) if o.animation_data and o.animation_data.action else None; K = anima(o, clips[c], J, R, X); n = f'A_{mov}_{c.replace("~", "_v")}'; fbx(os.path.join(ds, n+'.fbx'), [o], anim=True, malla=False); info[limpio]['clips'][c.replace('~', '_v')] = dict(dur=round((K-1)/FPS, 3), metros=clips[c].get('dist', 0), gira=int(bool(clips[c].get('loop'))))
        print(nombre, info[limpio]['triangulos'], 'triángulos', len(info[limpio].get('clips', [])), 'movimientos', flush=True)
    f = os.path.join(SAL, 'personajes.json'); viejo = json.load(open(f)) if solo and os.path.exists(f) else {}; todo = {**viejo, **info}; json.dump(todo, open(f, 'w'), indent=1, ensure_ascii=False)
    # metros que avanza cada movimiento: con eso el juego ajusta el ritmo para que los pies no resbalen
    with open(os.path.join(RAIZ, 'unreal', 'Source', 'HordaUE', 'Movimientos.h'), 'w', encoding='utf-8') as g:
        g.write('// Lo escribe tools/unreal/exporta.py. Metros que avanza y segundos que dura cada movimiento en bucle.\n#pragma once\n\nstruct FMovimiento { const TCHAR* Nombre; float Metros, Segundos; };\nstatic const FMovimiento MOVIMIENTOS[] = {\n'); [g.write(f'\t{{ TEXT("{p["movimientos"]}_{c}"), {q["metros"]:.3f}f, {q["dur"]:.3f}f }},\n') for p in todo.values() for c, q in p.get('clips', {}).items() if q['metros']]; g.write('};\n')

ESCENA = {'apt_a': ['apt_a'], 'apt_b': ['apt_b'], 'house_a': ['house_a'], 'house_b': ['house_b'], 'hospital': ['hospital'], 'bunker': ['bunker'], 'army': ['cont_1', 'cont_2', 'hesco', 'miltent'], 'camp': ['watchtower', 'campfire'], 'cars': ['car_1', 'car_2', 'car_3', 'car_wreck'], 'market': ['stall_1', 'stall_2', 'stall_3'], 'urbano': ['bus', 'gasolinera', 'jersey', 'semaforo'], 'flora': ['palm_1', 'palm_2', 'palm_3', 'bush'], 'props': ['lamp', 'flag', 'crate', 'barrel', 'rocks', 'sandbags', 'pole'], 'mesas': ['mesa_1', 'mesa_2', 'mesa_3'],
          'torres1': ['res_bajo', 'res_p1', 'res_p2', 'res_techo'], 'torres2': ['pan_bajo', 'pan_p1', 'pan_p2', 'pan_techo'], 'torres3': ['ofi_bajo', 'ofi_p1', 'ofi_p2', 'ofi_techo'], 'armor': ['tank_hull', 'tank_turret'], 'zanjas': ['nido', 'sacos', 'erizo']}
def escenario():
    # el importador de glTF ya pasa de metros a las unidades de la escena (centímetros)
    d = dire('Escenario'); info = {}
    for g, L in ESCENA.items():
        limpia(); bpy.ops.import_scene.gltf(filepath=os.path.join(A, g+'.glb')); potencia2(Image.open(os.path.join(A, g+'.webp')).convert('RGB')).save(os.path.join(d, f'T_{g}.jpg'), quality=88); mat = bpy.data.materials.new('M_'+g)
        for n in L:
            o = bpy.data.objects[n]; o.parent = None; o.matrix_world = Matrix.Translation(-o.matrix_world.to_translation()) @ o.matrix_world; bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); o.data.materials.clear(); o.data.materials.append(mat); o.name = o.data.name = 'SM_'+n
            fbx(os.path.join(d, f'SM_{n}.fbx'), [o]); c = np.array([v.co[:] for v in o.data.vertices]); info[n] = dict(material='M_'+g, medidas=[round(float(x), 1) for x in np.ptp(c, 0)], suelo=round(float(c[:, 2].min()), 1), triangulos=len(o.data.polygons))
        print(g, L, flush=True)
    # plano de un metro que mira hacia arriba, con la U a lo largo de X: suelo, calles, humo, aros y cráteres
    limpia(); m = bpy.data.meshes.new('SM_plano'); m.from_pydata([(-50, -50, 0), (50, -50, 0), (50, 50, 0), (-50, 50, 0)], [], [(0, 1, 2, 3)]); u = m.uv_layers.new(name='UV'); [setattr(u.data[i], 'uv', q) for i, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; o = bpy.data.objects.new('SM_plano', m); m.materials.append(bpy.data.materials.new('M_plano')); bpy.context.scene.collection.objects.link(o); fbx(os.path.join(d, 'SM_plano.fbx'), [o])
    assert 2400 < info['apt_a']['medidas'][0] < 2700, 'el escenario no está en centímetros'
    json.dump(info, open(os.path.join(SAL, 'escenario.json'), 'w'), indent=1)

def efectos():
    d = dire('Efectos'); s = lambda f, n, t=2048: potencia2(Image.open(os.path.join(A, f+'.webp')).convert('RGBA'), t).save(os.path.join(d, f'T_{n}.png'), optimize=True)
    # la lámina del juego guarda luz del cielo (R), del sol (G) y temperatura (B); aquí se cocina el humo ya iluminado y el fuego aparte
    q = abre('fx_mid.webp'); c = q[..., :3]**2; humo = np.array([.36, .31, .26])*(np.array([1.0, .93, .80])*c[..., 1:2]*1.45+np.array([.42, .50, .62])*(c[..., :1]*1.05+.03)); h = c[..., 2:]*3; fuego = np.array([1., .30, .05])*np.minimum(h, .5)*2+np.array([1., .50, .13])*np.maximum(0, h-.22)*1.5+np.array([1., .80, .50])*np.maximum(0, h-.75)*2; red = lambda a, m='RGB': potencia2(Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8), m))
    red(np.concatenate([srgb(np.clip(humo, 0, 1)), q[..., 3:]], -1), 'RGBA').save(os.path.join(d, 'T_explosion.png'), optimize=True); red(srgb(np.clip(fuego/4, 0, 1))*np.clip(q[..., 3:]*1.5, 0, 1)).save(os.path.join(d, 'T_explosion_fuego.jpg'), quality=90)
    # asfalto gastado con su raya; la calle X es la misma girada
    az = np.random.default_rng(5); n = 1024; g = lambda k: np.asarray(Image.fromarray(np.tile((az.random((k, k))*255).astype(np.uint8), (3, 3))).resize((3*n, 3*n), Image.BICUBIC), float)[n:2*n, n:2*n]/255; z = .60*g(512)+.25*g(64)+.15*g(8); x = np.linspace(0, 1, n)[None, :]; y = np.linspace(0, 1, n)[:, None]
    c = np.array([.215, .205, .195])*(.72+.55*z[..., None]); raya = (np.abs(x-.5) < .009)*((y*2) % 1 < .55)+(np.abs(np.abs(x-.5)-.44) < .006); c = c+(np.array([.62, .60, .52])-c)*(raya*np.clip(g(128)*1.9-.35, 0, .85))[..., None]; arena = np.clip((np.abs(x-.5)*2-.80)/.20+(g(16)-.5)*.9, 0, 1)*np.clip(np.abs(x-.5)*5-1.4, 0, 1); arena = np.maximum(arena, np.clip(g(8)-.62, 0, 1)*1.1); c = c+(np.array([.62, .50, .36])-c)*np.clip(arena, 0, 1)[..., None]
    guarda(c, os.path.join(d, 'T_calle.jpg')); guarda(np.rot90(c), os.path.join(d, 'T_calleX.jpg'))
    s('fx_crater', 'crater', 512); potencia2(Image.open(os.path.join(A, 'g_sand.webp')).convert('RGB')).save(os.path.join(d, 'T_suelo.jpg'), quality=90); potencia2(Image.open(os.path.join(A, 'g_macro.webp')).convert('RGB')).save(os.path.join(d, 'T_manchas.jpg'), quality=88)
    n = 256; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x-n/2+.5, y-n/2+.5)/(n/2); a = np.clip(1-abs(r-.88)/.07, 0, 1)**.7+np.clip(1-r, 0, 1)*.10*(r < .88); guarda(np.dstack([np.ones((n, n, 3)), np.clip(a, 0, 1)]), os.path.join(d, 'T_aro.png'))
    b = np.clip(1-r, 0, 1)**2.2; ang = np.arctan2(y-n/2+.5, x-n/2+.5); pua = (.55+.45*np.cos(ang*5+.6)**8)*np.clip(1-r*.95, 0, 1)**3.2; guarda(np.dstack([np.ones((n, n, 3)), np.clip(b*.6+pua, 0, 1)]), os.path.join(d, 'T_fogonazo.png'))

SONIDOS = {'rifle': ['rifle', 'rifle2', 'rifle3'], 'ametralladora': ['mg', 'mg2', 'mg3'], 'tirador': ['sniper', 'sniper2'], 'canon': ['cannon', 'cannon2'], 'explosion': ['boom', 'boom2', 'boom3'], 'explosion_grande': ['boom_huge'], 'grunido': ['growl', 'growl2', 'growl3', 'growl4'], 'muere': ['z_die', 'z_die2'], 'mordisco': ['bite'], 'silbido': ['incoming'], 'oleada': ['horn'], 'victoria': ['win'], 'derrota': ['lose'], 'viento': ['wind'], 'compra': ['v_a_ready0'], 'orden': ['v_a_go0', 'v_a_go1', 'v_a_go2', 'v_a_go3'], 'baja': ['v_a_down0', 'v_a_down1']}
def sonidos():
    d = dire('Sonidos')
    for n, L in SONIDOS.items():
        for i, f in enumerate(L): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(A, 'sfx', f+'.mp3'), '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', '-map_metadata', '-1', os.path.join(d, f'S_{n}_{i+1}.wav')], check=True)

if __name__ == '__main__':
    q = [a for a in sys.argv[1:] if '=' not in a]; solo = next((a[5:].split(',') for a in sys.argv if a.startswith('solo=')), None)
    if not q or 'gente' in q: gente(solo)
    if not q or 'escenario' in q: escenario()
    if not q or 'efectos' in q: efectos()
    if not q or 'sonidos' in q: sonidos()
