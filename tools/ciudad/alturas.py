"""Baja el modelo de alturas de 2024 de la Intendencia de Montevideo, hoja a hoja, y lo deja a medio metro por celda.
Uso: python alturas.py CARPETA [procesos]   (las hojas originales ocupan 500 MB cada una y se borran al terminar cada una)"""
import json, sys, os, shutil, tempfile, urllib.request, numpy as np, concurrent.futures as cf
from shapely.geometry import shape, box
D = sys.argv[1]; C = .5
def hoja(x):
    n, url = x; out = f'{D}/mds/{n}.npz'
    if os.path.exists(out): return n+' ya'
    import py7zr, tifffile
    t = tempfile.mkdtemp(dir='/dev/shm')
    try:
        for i in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'mapa-juego/1.0'}), timeout=120) as r, open(t+'/a.7z', 'wb') as f: shutil.copyfileobj(r, f, 1 << 20)
                break
            except Exception as e:
                if i == 3: return f'{n} FALLO {e}'
        with py7zr.SevenZipFile(t+'/a.7z') as z: z.extractall(t+'/x')
        os.remove(t+'/a.7z')
        F = [os.path.join(a, f) for a, _, L in os.walk(t+'/x') for f in L]
        if not any(f.lower().endswith(('.tif', '.tiff')) for f in F): return f'{n} FALLO sin tif: {[os.path.basename(f) for f in F][:6]}'
        w = [float(v) for v in open(next(f for f in F if f.lower().endswith(('.tfw', '.tifw', '.wld')))).read().split()]
        im = next(f for f in F if f.lower().endswith(('.tif', '.tiff')))
        try: a = tifffile.memmap(im, mode='r')
        except ValueError: a = tifffile.imread(im)      # alguna hoja viene comprimida
        k = round(C/w[0]); X0, Y0 = w[4]-w[0]/2, w[5]-w[3]/2     # esquina de arriba a la izquierda
        i0 = int(np.ceil(X0/C)); j0 = int(np.floor(Y0/C)); dx = round((i0*C-X0)/w[0]); dy = round((Y0-j0*C)/w[0]); a = a[dy:, dx:]; h, l = a.shape[0]//k, a.shape[1]//k
        v = np.empty((h, l), 'i2')
        for y in range(0, h, 100):    # a tiras, para no llenar la memoria
            m = min(100, h-y); b = np.asarray(a[y*k:(y+m)*k, :l*k]).reshape(m, k, l, k)[:, 1:4, :, 1:4].transpose(0, 2, 1, 3).reshape(m, l, 9); b = np.partition(b, 4, 2)[..., 4]; v[y:y+m] = np.where(b < -1000, -32768, np.clip(np.round(b*10), -32000, 32000)).astype('i2')
        np.savez_compressed(out, v=v, o=np.array([i0, j0])); return f'{n} {v.shape}'
    except Exception as e: return f'{n} FALLO {e!r}'
    finally: shutil.rmtree(t, ignore_errors=True)
if __name__ == '__main__':
    os.makedirs(D+'/mds', exist_ok=True); Z = [box(z['x']-625, z['y']-625, z['x']+625, z['y']+625) for z in json.load(open(D+'/zonas.json'))]
    from zonas import capa
    H = {}; [H.setdefault(f['properties']['HOJA'], []).append(f) for f in capa('sig_mds2024')]
    J = [(f['properties']['HOJA'], f['properties']['enlace_mds']) for f in capa('sig_mds2024') if any(shape(f['geometry']).intersects(z) for z in Z)]; J.sort(key=lambda j: not any(shape(f['geometry']).intersects(z) for z in Z[:8] for f in H[j[0]])); print(len(J), 'hojas', flush=True)
    with cf.ProcessPoolExecutor(int(sys.argv[2]) if len(sys.argv) > 2 else 3) as P:
        for r in P.map(hoja, J): print(r, flush=True)
