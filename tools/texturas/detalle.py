"""Prepara las texturas fotográficas de detalle. python tools/texturas/detalle.py carpeta_con_los_jpg
Cada capa sale en un webp gris de 1024 x 4096: relieve x, relieve y, claro/oscuro respecto a su media y aspereza. En gris no se pierde el relieve al comprimir."""
import sys, os
import numpy as np
from PIL import Image
CAPAS = ['concrete_wall_003', 'concrete_floor_worn_001', 'green_metal_rust', 'rusty_metal_02', 'rock_face_03', 'rough_linen', 'gravelly_sand', 'snow_02', 'forrest_ground_01', 'asphalt_02', 'bark_brown_02', 'wood_planks']
d = sys.argv[1]; T = 1024
for i, n in enumerate(CAPAS):
    lee = lambda q, m: np.asarray(Image.open(f'{d}/{n}_{q}.jpg').convert(m).resize((T, T), Image.LANCZOS), np.float32) / 255
    nor = lee('n', 'RGB'); c = lee('c', 'RGB') ** 2.2; L = c @ np.array([.3, .59, .11], np.float32); a = lee('a', 'L') if os.path.exists(f'{d}/{n}_a.jpg') else 1
    L = L * (0.35 + 0.65 * a); L = np.clip(L / L.mean() * .5, 0, 1); r = lee('r', 'L'); r = np.clip(r / max(.05, r.mean()) * .5, 0, 1)
    M = np.concatenate([x[::-1] for x in (nor[..., 0], nor[..., 1], L, r)]); o = f'assets/detalle/{i:02d}.webp'
    Image.fromarray((M * 255 + .5).astype(np.uint8), 'L').save(o, quality=62, method=6); print(i, n, os.path.getsize(o), 'contraste', round(float(L.std()), 3))
