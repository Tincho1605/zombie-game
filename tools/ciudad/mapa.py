"""Plano de Montevideo para la campaña: contorno y vecinos de cada barrio y la foto aérea de fondo.
Uso: python mapa.py CARPETA SALIDA   → SALIDA/mapa.json y SALIDA/fondo.avif"""
import io, json, sys, urllib.request, numpy as np, shapely
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
from shapely.geometry import shape
from zonas import capa, D
S = sys.argv[2]; U = 10   # una unidad del plano son 10 m
F = sorted(capa('zon_v_sig_barrios'), key=lambda f: f['properties']['nrobarrio']); Z = {z['n']: z for z in json.load(open(D+'/zonas.json'))}
G = [shape(f['geometry']).buffer(0) for f in F]; C = shapely.coverage_simplify(np.array(G), 45)
x0, y0, x1, y1 = shapely.union_all(G).bounds; m = 900; x0 -= m; x1 += m; y0 -= 2600; y1 += m; W, H = (x1-x0)/U, (y1-y0)/U
def anillos(g):
    P = [g] if g.geom_type == 'Polygon' else [p for p in g.geoms if p.area > 40000]
    return [[round(v) for x, y in list(p.exterior.coords)[:-1] for v in ((x-x0)/U, (y1-y)/U)] for p in P]
N = {n: s for n, s in enumerate(('|Ciudad Vieja|Centro|Barrio Sur|Cordón|Palermo|Parque Rodó|Punta Carretas|Pocitos|Buceo|Parque Batlle, Villa Dolores|Malvín|Malvín Norte|Punta Gorda|Carrasco|Carrasco Norte|Bañados de Carrasco|Maroñas, Parque Guaraní|Flor de Maroñas|Las Canteras|Punta Rieles, Bella Italia|Jardines del Hipódromo|Ituzaingó|Unión|Villa Española|Mercado Modelo, Bolívar|Castro, Castellanos|Cerrito|Las Acacias|Aires Puros|Casavalle|Piedras Blancas|Manga, Toledo Chico|Paso de las Duranas|Peñarol, Lavalleja|Cerro|Casabó, Pajas Blancas|La Paloma, Tomkinson|La Teja|Prado, Nueva Savona|Capurro, Bella Vista|Aguada|Reducto|Atahualpa|Jacinto Vera|La Figurita|Larrañaga|La Blanqueada|Villa Muñoz, Retiro|La Comercial|Tres Cruces|Brazo Oriental|Sayago|Conciliación|Belvedere|Nuevo París|Tres Ombúes, Pueblo Victoria|Paso de la Arena|Colón Sureste, Abayubá|Colón Centro y Noroeste|Lezica, Melilla|Villa García, Manga Rural|Manga').split('|'))}
out = []
for i, f in enumerate(F):
    n = f['properties']['nrobarrio']; g = G[i]; p = max([g] if g.geom_type == 'Polygon' else g.geoms, key=lambda q: q.area); c = shapely.maximum_inscribed_circle(p, 30).coords
    v = [F[j]['properties']['nrobarrio'] for j in range(len(F)) if j != i and G[i].buffer(25).intersection(G[j].boundary).length > 150]
    out.append(dict(n=n, b=N[n], p=anillos(C[i]), c=[round((c[0][0]-x0)/U), round((y1-c[0][1])/U), round(shapely.length(shapely.maximum_inscribed_circle(p, 30))/U)], v=v, k=round(g.area/1e6, 2), e=Z[n]['edif']))
for a in out:
    for n in a['v']:
        b = next(o for o in out if o['n'] == n)
        if a['n'] not in b['v']: b['v'].append(a['n'])
json.dump(dict(w=round(W), h=round(H), b=out), open(S+'/mapa.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# foto: se pide a trozos y se junta; el río, donde no hay foto, queda liso
PX = 3000; PY = round(PX*H/W); K = 6; RIO = (24, 27, 28); im = Image.new('RGB', (PX, PY), RIO)
def trozo(q):
    i, j = q; a, b = PX*i//K, PX*(i+1)//K; c, d = PY*j//K, PY*(j+1)//K; X = lambda p: x0+(x1-x0)*p/PX; Y = lambda p: y1-(y1-y0)*p/PY
    u = f'https://montevideo.gub.uy/app/geoserver/im-fotos/wms?service=WMS&version=1.1.1&request=GetMap&layers=im-fotos:fotos_2021&styles=&srs=EPSG:32721&bbox={X(a)},{Y(d)},{X(b)},{Y(c)}&width={(b-a)*3}&height={(d-c)*3}&format=image/png&transparent=true'
    for _ in range(4):
        try: return (a, c), Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'mapa-juego/1.0'}), timeout=110).read())).convert('RGBA').resize((b-a, d-c), Image.LANCZOS)
        except Exception as e: err = e
    print('sin foto', q, err); return None
if '--sin-foto' not in sys.argv:
    with ThreadPoolExecutor(3) as T:
        for r in T.map(trozo, [(i, j) for i in range(K) for j in range(K)]):
            if r: im.paste(r[1], r[0], r[1])
    # fuera del departamento la foto se funde con el fondo; el conjunto, algo más oscuro para que se lean los colores de encima
    M = Image.new('L', (PX, PY), 0); d = ImageDraw.Draw(M)
    for g in G:
        for p in ([g] if g.geom_type == 'Polygon' else g.geoms): d.polygon([((x-x0)/(x1-x0)*PX, (y1-y)/(y1-y0)*PY) for x, y in p.exterior.coords], fill=255)
    from scipy.ndimage import distance_transform_edt as dt
    f = np.clip(1.15-dt(np.array(M) == 0)/26, 0, 1)[..., None]; A = np.array(im).astype('f4'); g = A.mean(2, keepdims=True); A = (g+(A-g)*1.25)*.78
    im = Image.fromarray(np.clip(A*f+np.array(RIO)*(1-f), 0, 255).astype('u1')); im.save(S+'/fondo.png'); im.save(S+'/fondo.avif', quality=50)
print(len(out), W, H, [(o['n'], o['b'], o['v']) for o in out][:3], min(len(o['v']) for o in out))
