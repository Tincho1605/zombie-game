"""Convierte la carpeta Arte (FBX, JPG, PNG y WAV) en recursos de Unreal dentro de /Game/Horda y crea los materiales.

Se ejecuta solo la primera vez que se abre el proyecto. Para repetirlo a mano, en la consola Python del editor:
    import horda_importa; horda_importa.todo(forzar=True)
"""
import json
import os
import traceback

import unreal

VERSION = '1'  # al cambiarla se vuelve a importar todo
RAIZ = '/Game/Horda'
PROYECTO = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
ARTE = os.path.join(PROYECTO, 'Arte')
SELLO = os.path.join(PROYECTO, 'Content', 'Horda', 'importado.txt')
INFORME = os.path.join(PROYECTO, 'Saved', 'Horda_importacion.txt')

LIB = unreal.EditorAssetLibrary
MAT = unreal.MaterialEditingLibrary
fallos = []


def hace_falta():
    try:
        with open(SELLO) as f:
            return f.read().strip() != VERSION
    except OSError:
        return True


def dice(texto):
    unreal.log('[Horda] ' + texto)


def falla(texto):
    fallos.append(texto)
    unreal.log_warning('[Horda] ' + texto)


def pon(cosa, **valores):
    """Cambia propiedades. Si una versión de Unreal no tiene alguna, lo anota y sigue."""
    for nombre, valor in valores.items():
        try:
            cosa.set_editor_property(nombre, valor)
        except Exception as e:  # noqa: BLE001
            falla(f'{type(cosa).__name__}.{nombre}: {e}')
    return cosa


def carga(carpeta, nombre):
    ruta = f'{RAIZ}/{carpeta}/{nombre}'
    return unreal.load_asset(ruta) if LIB.does_asset_exist(ruta) else None


def archivos(carpeta, *fin):
    d = os.path.join(ARTE, carpeta)
    return sorted(f for f in os.listdir(d) if f.lower().endswith(fin)) if os.path.isdir(d) else []


def tarea(archivo, carpeta, opciones=None):
    t = unreal.AssetImportTask()
    nombre = os.path.splitext(os.path.basename(archivo))[0]
    pon(t, filename=archivo, destination_path=f'{RAIZ}/{carpeta}', destination_name=nombre, automated=True, replace_existing=True, save=False)
    if opciones:
        pon(t, options=opciones)
    return t


def importa(tareas, paso, texto):
    """Importa de una en una para que un archivo malo no se lleve por delante a los demás."""
    for t in tareas:
        nombre = t.get_editor_property('destination_name')
        paso.enter_progress_frame(1, f'{texto}: {nombre}')
        try:
            unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([t])
        except Exception as e:  # noqa: BLE001
            falla(f'{nombre}: {e}')
        if not LIB.does_asset_exist(f'{t.get_editor_property("destination_path")}/{nombre}'):
            falla(f'no se ha importado {nombre}')


# ---------------------------------------------------------------- FBX

def fbx(tipo, esqueleto=None):
    o = unreal.FbxImportUI()
    anima, piel = tipo == 'anima', tipo != 'pieza'
    clase = {'anima': unreal.FBXImportType.FBXIT_ANIMATION, 'piel': unreal.FBXImportType.FBXIT_SKELETAL_MESH, 'pieza': unreal.FBXImportType.FBXIT_STATIC_MESH}[tipo]
    pon(o, automated_import_should_detect_type=False, original_import_type=clase, mesh_type_to_import=clase, import_as_skeletal=piel, import_mesh=not anima, import_animations=anima, import_materials=False, import_textures=False, create_physics_asset=False, override_full_name=True)
    if esqueleto:
        pon(o, skeleton=esqueleto)
    if tipo == 'anima':
        pon(o.get_editor_property('anim_sequence_import_data'), animation_length=unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME, import_bone_tracks=True, import_custom_attribute=False)
    elif tipo == 'piel':
        pon(o.get_editor_property('skeletal_mesh_import_data'), import_morph_targets=False, update_skeleton_reference_pose=False)
    else:
        pon(o.get_editor_property('static_mesh_import_data'), combine_meshes=True, auto_generate_collision=False, generate_lightmap_u_vs=False)
    return o


def viste_piel(malla):
    """Da a cada parte de un personaje el material que se llama como ella."""
    partes = []
    for p in malla.get_editor_property('materials'):
        m = carga('Materiales', str(p.get_editor_property('material_slot_name')))
        if m:
            p.set_editor_property('material_interface', m)
        partes.append(p)
    pon(malla, materials=partes)


def aligera(malla):
    """Versiones más sencillas para cuando el personaje se ve de lejos."""
    try:
        unreal.get_editor_subsystem(unreal.SkeletalMeshEditorSubsystem).regenerate_lod(malla, 4, True, False)
    except Exception as e:  # noqa: BLE001
        falla(f'niveles de detalle de {malla.get_name()}: {e}')


# ---------------------------------------------------------------- materiales

class Lienzo:
    """Un material nuevo y atajos para añadirle nodos."""

    def __init__(self, nombre, **valores):
        ruta = f'{RAIZ}/Materiales/{nombre}'
        if LIB.does_asset_exist(ruta):
            LIB.delete_asset(ruta)
        self.m = unreal.AssetToolsHelpers.get_asset_tools().create_asset(nombre, f'{RAIZ}/Materiales', unreal.Material, unreal.MaterialFactoryNew())
        self.n = 0
        pon(self.m, **valores)

    def nodo(self, clase, **valores):
        self.n += 1
        return pon(MAT.create_material_expression(self.m, clase, -300 * (1 + self.n % 5), 160 * (self.n // 5)), **valores)

    def une(self, de, salida, a, entrada):
        if not MAT.connect_material_expressions(de, salida, a, entrada):
            falla(f'{self.m.get_name()}: no se unen los nodos ({salida} → {entrada})')
        return a

    def sale(self, de, salida, a):
        if not MAT.connect_material_property(de, salida, a):
            falla(f'{self.m.get_name()}: no se une la salida {a}')

    def foto(self, textura, uv=None, parametro=None, tipo=None):
        clase = unreal.MaterialExpressionTextureSampleParameter2D if parametro else unreal.MaterialExpressionTextureSample
        t = self.nodo(clase, texture=textura)
        if parametro:
            pon(t, parameter_name=parametro)
        if tipo:
            pon(t, sampler_type=tipo)
        if uv:
            self.une(uv, '', t, 'UVs')
        return t

    def repite(self, u, v):
        return self.nodo(unreal.MaterialExpressionTextureCoordinate, u_tiling=float(u), v_tiling=float(v))

    def numero(self, v):
        return self.nodo(unreal.MaterialExpressionConstant, r=float(v))

    def ajuste(self, nombre, v):
        return self.nodo(unreal.MaterialExpressionScalarParameter, parameter_name=nombre, default_value=float(v))

    def color(self, r, g, b):
        return self.nodo(unreal.MaterialExpressionConstant3Vector, constant=unreal.LinearColor(r, g, b, 1.0))

    def por(self, a, sa, b, sb):
        n = self.nodo(unreal.MaterialExpressionMultiply)
        self.une(a, sa, n, 'A')
        return self.une(b, sb, n, 'B')

    def mas(self, a, sa, b, sb):
        n = self.nodo(unreal.MaterialExpressionAdd)
        self.une(a, sa, n, 'A')
        return self.une(b, sb, n, 'B')

    def mezcla(self, a, sa, b, sb, k, sk):
        n = self.nodo(unreal.MaterialExpressionLinearInterpolate)
        self.une(a, sa, n, 'A')
        self.une(b, sb, n, 'B')
        return self.une(k, sk, n, 'Alpha')

    def fin(self):
        MAT.recompile_material(self.m)
        return self.m


P = unreal.MaterialProperty
UNLIT, OPACO = unreal.MaterialShadingModel.MSM_UNLIT, unreal.BlendMode.BLEND_OPAQUE
VELO, SUMA, RECORTE = unreal.BlendMode.BLEND_TRANSLUCENT, unreal.BlendMode.BLEND_ADDITIVE, unreal.BlendMode.BLEND_MASKED
NORMAL, MASCARA = unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL, unreal.MaterialSamplerType.SAMPLERTYPE_MASKS


def hijo(nombre, padre, **texturas):
    """Un material que solo cambia las imágenes de su padre."""
    ruta = f'{RAIZ}/Materiales/{nombre}'
    if LIB.does_asset_exist(ruta):
        LIB.delete_asset(ruta)
    m = unreal.AssetToolsHelpers.get_asset_tools().create_asset(nombre, f'{RAIZ}/Materiales', unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MAT.set_material_instance_parent(m, padre)
    for parametro, t in texturas.items():
        MAT.set_material_instance_texture_parameter_value(m, parametro, t)
    MAT.update_material_instance(m)
    return m


def materiales():
    fx, pe, es = (lambda n: carga('Efectos', n)), (lambda n: carga('Personajes', n)), (lambda n: carga('Escenario', n))
    piel = dict(used_with_skeletal_mesh=True)
    fijo = dict(used_with_nanite=True, used_with_instanced_static_meshes=True)

    # edificios, vehículos y caras: una sola imagen
    a = Lienzo('B_Modelo', **piel, **fijo)
    a.sale(a.foto(es('T_props'), parametro='Color'), 'RGB', P.MP_BASE_COLOR)
    a.sale(a.numero(.86), '', P.MP_ROUGHNESS)
    a.sale(a.numero(.3), '', P.MP_SPECULAR)
    modelo = a.fin()

    # uniformes y ropa: color, relieve y rugosidad
    a = Lienzo('B_Ropa', two_sided=True, **piel)
    tinte = a.nodo(unreal.MaterialExpressionVectorParameter, parameter_name='Tinte', default_value=unreal.LinearColor(1, 1, 1, 1))
    a.sale(a.por(a.foto(pe('T_tropa'), parametro='Color'), 'RGB', tinte, ''), '', P.MP_BASE_COLOR)
    a.sale(a.foto(pe('T_tropa_N'), parametro='Relieve', tipo=NORMAL), 'RGB', P.MP_NORMAL)
    a.sale(a.foto(pe('T_tropa_R'), parametro='Rugoso', tipo=MASCARA), 'R', P.MP_ROUGHNESS)
    a.sale(a.numero(.35), '', P.MP_SPECULAR)
    ropa = a.fin()

    # pelo: tiras recortadas
    a = Lienzo('B_Pelo', two_sided=True, blend_mode=RECORTE, opacity_mask_clip_value=.36, **piel)
    t = a.foto(pe('T_pelo_z0'), parametro='Color')
    a.sale(t, 'RGB', P.MP_BASE_COLOR)
    a.sale(t, 'A', P.MP_OPACITY_MASK)
    a.sale(a.numero(.62), '', P.MP_ROUGHNESS)
    pelo = a.fin()

    for f in archivos('Escenario', '.jpg'):
        n = f[2:-4]
        hijo('M_' + n, modelo, Color=es('T_' + n))
    for f in archivos('Personajes', '.jpg', '.png'):
        n = os.path.splitext(f)[0][2:]
        if n.startswith('cara_'):
            hijo('M_' + n, modelo, Color=pe('T_' + n))
        elif n.startswith('pelo_'):
            hijo('M_' + n, pelo, Color=pe('T_' + n))
        elif not n.endswith(('_N', '_R')):
            hijo('M_' + n, ropa, Color=pe('T_' + n), Relieve=pe(f'T_{n}_N'), Rugoso=pe(f'T_{n}_R'))

    # arena: la misma imagen repetida cada 9 m, con manchas grandes para que no se note
    a = Lienzo('M_Suelo')
    manchas = a.foto(fx('T_manchas'), a.repite(11, 11))
    tono = a.mezcla(a.color(.66, .64, .62), '', a.color(1.08, 1.05, 1.0), '', manchas, 'R')
    a.sale(a.por(a.foto(fx('T_suelo'), a.repite(110, 110)), 'RGB', tono, ''), '', P.MP_BASE_COLOR)
    a.sale(a.numero(.95), '', P.MP_ROUGHNESS)
    a.sale(a.numero(.15), '', P.MP_SPECULAR)
    a.fin()
    for nombre, textura, u, v in (('M_Calle', 'T_calle', 1, 6), ('M_CalleX', 'T_calleX', 6, 1)):
        a = Lienzo(nombre)
        a.sale(a.foto(fx(textura), a.repite(u, v)), 'RGB', P.MP_BASE_COLOR)
        a.sale(a.numero(.9), '', P.MP_ROUGHNESS)
        a.fin()

    # marcas en el suelo
    a = Lienzo('M_Aro', shading_model=UNLIT, blend_mode=VELO)
    a.sale(a.color(.35, 1.6, .45), '', P.MP_EMISSIVE_COLOR)
    a.sale(a.por(a.foto(fx('T_aro')), 'A', a.ajuste('Alfa', 1), ''), '', P.MP_OPACITY)
    a.fin()
    a = Lienzo('M_Crater', shading_model=UNLIT, blend_mode=VELO)
    t = a.foto(fx('T_crater'))
    a.sale(a.por(t, 'RGB', a.numero(1.5), ''), '', P.MP_EMISSIVE_COLOR)
    a.sale(a.por(t, 'A', a.ajuste('Alfa', 1), ''), '', P.MP_OPACITY)
    a.fin()

    # disparos
    a = Lienzo('M_Fogonazo', shading_model=UNLIT, blend_mode=SUMA, two_sided=True)
    t = a.foto(fx('T_fogonazo'))
    a.sale(a.por(a.por(t, 'RGB', t, 'A'), '', a.por(a.ajuste('Alfa', 1), '', a.numero(14), ''), ''), '', P.MP_EMISSIVE_COLOR)
    a.fin()
    a = Lienzo('M_Traza', shading_model=UNLIT, blend_mode=OPACO)
    a.sale(a.color(14, 7, 2.2), '', P.MP_EMISSIVE_COLOR)
    a.fin()

    # explosión: 8 x 8 dibujos; se mezclan dos seguidos para que el movimiento sea continuo
    a = Lienzo('M_Explosion', shading_model=UNLIT, blend_mode=VELO, two_sided=True)
    base, octavo, mezcla = a.repite(1, 1), a.numero(.125), a.ajuste('Mezcla', 0)
    par = []
    for letra in 'AB':
        celda = a.nodo(unreal.MaterialExpressionVectorParameter, parameter_name='Celda' + letra, default_value=unreal.LinearColor(0, 0, 0, 0))
        dos = a.une(celda, '', a.nodo(unreal.MaterialExpressionComponentMask, r=True, g=True, b=False, a=False), '')
        uv = a.por(a.mas(base, '', dos, ''), '', octavo, '')
        par.append((a.foto(fx('T_explosion'), uv), a.foto(fx('T_explosion_fuego'), uv)))
    (humo_a, fuego_a), (humo_b, fuego_b) = par
    humo = a.por(a.mezcla(humo_a, 'RGB', humo_b, 'RGB', mezcla, ''), '', a.numero(2), '')
    fuego = a.por(a.mezcla(fuego_a, 'RGB', fuego_b, 'RGB', mezcla, ''), '', a.numero(22), '')
    a.sale(a.mas(humo, '', fuego, ''), '', P.MP_EMISSIVE_COLOR)
    a.sale(a.por(a.mezcla(humo_a, 'A', humo_b, 'A', mezcla, ''), '', a.ajuste('Alfa', 1), ''), '', P.MP_OPACITY)
    a.fin()


# ---------------------------------------------------------------- todo

def parte(nombre, trabajo):
    """Cada bloque por separado: si uno falla, los demás siguen."""
    try:
        trabajo()
    except Exception:  # noqa: BLE001
        falla(f'{nombre}: {traceback.format_exc()}')


def todo(forzar=False):
    if not forzar and not hace_falta():
        return
    fallos.clear()
    unreal.SystemLibrary.execute_console_command(None, 'Interchange.FeatureFlags.Import.FBX 0')
    with open(os.path.join(ARTE, 'personajes.json'), encoding='utf-8') as f:
        gente = json.load(f)
    with open(os.path.join(ARTE, 'escenario.json'), encoding='utf-8') as f:
        piezas = json.load(f)
    imagenes = [(c, f) for c in ('Escenario', 'Personajes', 'Efectos') for f in archivos(c, '.jpg', '.png')]
    formas, gestos, sonidos = archivos('Escenario', '.fbx'), archivos('Movimientos', '.fbx'), archivos('Sonidos', '.wav')
    total = len(imagenes) + len(formas) + len(gente) + len(gestos) + len(sonidos) + 2

    with unreal.ScopedSlowTask(total, 'Horda Cero: preparando los modelos (solo la primera vez)') as paso:
        paso.make_dialog(False)

        def bloque_imagenes():
            importa([tarea(os.path.join(ARTE, c, f), c) for c, f in imagenes], paso, 'Imagen')
            for c, f in imagenes:
                n = os.path.splitext(f)[0]
                t = carga(c, n)
                if t and n.endswith('_N'):
                    pon(t, srgb=False, compression_settings=unreal.TextureCompressionSettings.TC_NORMALMAP)
                elif t and n.endswith('_R'):
                    pon(t, srgb=False, compression_settings=unreal.TextureCompressionSettings.TC_MASKS)

        def bloque_materiales():
            paso.enter_progress_frame(1, 'Materiales')
            materiales()

        def bloque_escenario():
            importa([tarea(os.path.join(ARTE, 'Escenario', f), 'Escenario', fbx('pieza')) for f in formas], paso, 'Escenario')
            for n, d in piezas.items():
                malla, m = carga('Escenario', 'SM_' + n), carga('Materiales', d['material'])
                if not malla:
                    continue
                if m:
                    malla.set_material(0, m)
                if d['triangulos'] > 1000:
                    pon(malla, nanite_settings=pon(malla.get_editor_property('nanite_settings'), enabled=True))

        def bloque_gente():
            huesos = {}
            for n, d in gente.items():
                familia = d['movimientos']
                importa([tarea(os.path.join(ARTE, 'Personajes', f'SK_{n}.fbx'), 'Personajes', fbx('piel', huesos.get(familia)))], paso, 'Personaje')
                malla = carga('Personajes', 'SK_' + n)
                if not malla:
                    continue
                huesos.setdefault(familia, malla.get_editor_property('skeleton'))
                viste_piel(malla)
                aligera(malla)
            for familia, h in huesos.items():
                mios = [f for f in gestos if f.startswith(f'A_{familia}_')]
                importa([tarea(os.path.join(ARTE, 'Movimientos', f), 'Movimientos', fbx('anima', h)) for f in mios], paso, 'Movimiento')

        def bloque_sonidos():
            importa([tarea(os.path.join(ARTE, 'Sonidos', f), 'Sonidos') for f in sonidos], paso, 'Sonido')
            viento = carga('Sonidos', 'S_viento_1')
            if viento:
                pon(viento, looping=True)

        parte('imágenes', bloque_imagenes)
        parte('materiales', bloque_materiales)
        parte('escenario', bloque_escenario)
        parte('personajes', bloque_gente)
        parte('sonidos', bloque_sonidos)
        paso.enter_progress_frame(1, 'Guardando')
        LIB.save_directory(RAIZ, only_if_is_dirty=False, recursive=True)

    faltan = [n for c, n in [('Personajes', 'SK_' + n) for n in gente] + [('Escenario', os.path.splitext(f)[0]) for f in formas] + [('Movimientos', os.path.splitext(f)[0]) for f in gestos] + [('Sonidos', os.path.splitext(f)[0]) for f in sonidos] if not carga(c, n)]
    os.makedirs(os.path.dirname(INFORME), exist_ok=True)
    with open(INFORME, 'w', encoding='utf-8') as f:
        f.write(f'Unreal {unreal.SystemLibrary.get_engine_version()}\nFaltan {len(faltan)}: {", ".join(faltan)}\n\nAvisos ({len(fallos)}):\n' + '\n'.join(fallos) + '\n')
    if not faltan:
        os.makedirs(os.path.dirname(SELLO), exist_ok=True)
        with open(SELLO, 'w') as f:
            f.write(VERSION)
        dice('Todo importado. Pulsa Reproducir (Alt+P) para jugar.')
        mensaje = 'Los modelos ya están listos. Pulsa el botón verde Reproducir (Alt+P) para jugar.'
    else:
        mensaje = f'Faltan {len(faltan)} archivos por importar. El detalle está en Saved/Horda_importacion.txt'
    unreal.EditorDialog.show_message('Horda Cero', mensaje, unreal.AppMsgType.OK)
