# Unreal ejecuta este archivo al abrir el proyecto. Si faltan los modelos, los importa él solo.
import unreal

import horda_importa

_marca = None


def _cuando_este_listo(_dt):
    """Espera a que el editor termine de arrancar y trabaja una sola vez."""
    if unreal.AssetRegistryHelpers.get_asset_registry().is_loading_assets():
        return
    unreal.unregister_slate_post_tick_callback(_marca)
    horda_importa.todo()


if horda_importa.hace_falta():
    _marca = unreal.register_slate_post_tick_callback(_cuando_este_listo)
