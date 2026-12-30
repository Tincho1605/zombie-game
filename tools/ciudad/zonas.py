"""Elige en cada barrio de Montevideo el cuadrado que se juega: el más edificado y con más sitios notables.
Uso: python zonas.py CARPETA   (lee CARPETA/wfs/*.json.gz de capas.py y escribe CARPETA/zonas.json)"""
import gzip, json, sys, numpy as np
from shapely.geometry import shape, Point
from shapely import contains_xy
D = sys.argv[1]; L = 1200   # lado en metros reales
def capa(n): return [f for t in gzip.open(f'{D}/wfs/{n}.json.gz').read().split(b'\n{"type":"FeatureCollection"') for f in json.loads(t if t.startswith(b'{') else b'{"type":"FeatureCollection"'+t)['features'] if f['geometry']]
# centro elegido a mano donde la zona con más carácter no es la más edificada (metros UTM 21S)
FIJO = {'CIUDAD VIEJA': (572700, 6137050), 'CENTRO': (574350, 6136700), 'AGUADA': (574100, 6138450), 'CERRO': (567950, 6138600), 'PQUE BATLLE VILLA DOLORES': (577620, 6138250)}
if __name__ == '__main__':
    P = 20; x0, y0 = 552000, 6134000; nx, ny = 1900, 1900; den = np.zeros((ny, nx), 'f4')
    def suma(x, y, v):
        i, j = int((x-x0)/P), int((y-y0)/P)
        if 0 <= i < nx and 0 <= j < ny: den[j, i] += v
    for f in capa('cb_v_sig_siluetas_mvd'):
        g = shape(f['geometry']); c = g.centroid; suma(c.x, c.y, min(g.area, 1500))
    for f in capa('cb_v_sig_construcciones_notables'):
        c = shape(f['geometry']).centroid; suma(c.x, c.y, 9000)
    S = den.cumsum(0).cumsum(1); k = L//P//2; out = []
    for f in sorted(capa('zon_v_sig_barrios'), key=lambda f: f['properties']['nrobarrio']):
        g = shape(f['geometry']); n = f['properties']['barrio']; X, Y = np.meshgrid(x0+(np.arange(nx)+.5)*P, y0+(np.arange(ny)+.5)*P)
        en = contains_xy(g, X, Y); dentro = (den*en).cumsum(0).cumsum(1); js, is_ = np.nonzero(en); ok = (js > k) & (is_ > k); js, is_ = js[ok][::3], is_[ok][::3]
        caja = lambda T: T[js+k, is_+k]-T[js-k, is_+k]-T[js+k, is_-k]+T[js-k, is_-k]
        v = caja(dentro)+.25*caja(S); m = int(np.argmax(v)); c = FIJO.get(n) or (x0+(is_[m]+.5)*P, y0+(js[m]+.5)*P)
        out.append(dict(n=f['properties']['nrobarrio'], barrio=n, x=float(c[0]), y=float(c[1]), km2=round(g.area/1e6, 2), edif=round(float(v[m])/1e4)))
    json.dump(out, open(f'{D}/zonas.json', 'w'), ensure_ascii=False); print(len(out)); print(' | '.join(f"{o['barrio']} {o['x']:.0f},{o['y']:.0f} {o['edif']}" for o in out))
