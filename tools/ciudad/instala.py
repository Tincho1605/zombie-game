"""Lleva los barrios generados a la carpeta del juego, con su nombre completo y su centro. Uso: python instala.py ZONAS.json SALIDA assets/mvd [n…]"""
import json, sys, shutil, os
Z = {z['n']: z for z in json.load(open(sys.argv[1]))}; sal, des = sys.argv[2:4]; P = {b['n']: b['b'] for b in json.load(open(des+'/mapa.json'))['b']}; t = 0
for n in [int(a) for a in sys.argv[4:]] or sorted(Z):
    J = json.load(open(f'{sal}/{n}.json')); J['barrio'] = P[n]; J['o'] = [Z[n]['x'], Z[n]['y']]; json.dump(J, open(f'{des}/{n}.json', 'w'), ensure_ascii=False, separators=(',', ':')); shutil.copyfile(f'{sal}/{n}.avif', f'{des}/{n}.avif'); t += os.path.getsize(f'{des}/{n}.json')+os.path.getsize(f'{des}/{n}.avif')
print(t >> 20, 'MB')
