"""Rehace los movimientos de los personajes sin volver a modelarlos: lee assets/*.bin, cambia los fotogramas y los guarda.
Uso: python tools/movimiento/anima.py [nombre…]     (necesita numpy, scipy y mujoco; no hace falta Blender)"""
import glob, os, sys
from concurrent.futures import ProcessPoolExecutor
from tropa import *
AQUI = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(AQUI, '..', '..', 'assets')
BASE = dict(GRIP)
def uno(n):
    h, r = lee(n); C = medidas(h); GRIP.update(BASE); GRIP.update(C.agarra(h)); m = malla(h, r); O = movimientos(n, C, (m[0], m[3], m[4])); escribe(n, h, r, O, C); return n, len(O), sum(o[1].T for o in O), os.path.getsize(os.path.join(ASSETS, n+'.bin'))
if __name__ == '__main__':
    N = sys.argv[1:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(ASSETS, '?_*.bin')) if '~' not in f)   # las variantes de ropa (z_man~2…) usan los movimientos de la primera
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as E:
        for n, c, f, b in E.map(uno, N): print(f'{n}: {c} movimientos, {f} fotogramas, {b//1024} KB', flush=True)
