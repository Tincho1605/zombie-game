"""Prepara los barrios reales de Montevideo a partir de los datos abiertos de la Intendencia: plantas y alturas de cada edificio, calles, árboles, farolas y foto aérea.
Uso: python barrio.py CARPETA SALIDA [número de barrio ...]     (antes: capas.py, zonas.py y alturas.py)
Cada barrio queda en SALIDA/<n>.json (geometría) y SALIDA/<n>.avif (foto aérea de 2021 de azoteas, patios y plazas)."""
import sys, os, json, math, gzip, base64, io, glob, zlib, time, urllib.request, numpy as np, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zonas import capa, D
from shapely.geometry import shape, box, Polygon, Point, LineString; from shapely import STRtree, affinity, make_valid
from shapely.ops import unary_union
from scipy import ndimage as nd
from PIL import Image, ImageDraw
M = 600; C = .5; N = int(2*M/C)          # medio lado en metros y celda de trabajo
VIEJOS = {1, 2, 3, 4, 5, 41, 42, 43, 44, 45, 48, 49, 50, 38, 40, 39, 54}; CENTRO = {1, 2, 4, 41, 50, 8, 7}; HUMILDES = {30, 36, 37, 31, 32, 20, 21, 57, 61, 62, 56, 35, 28}
G = {}
def carga():
    for k, n in dict(ed='cb_v_sig_siluetas_mvd', mz='cb_v_sig_manzanas_materializadas', ep='cb_v_sig_espacios_publicos', vi='cb_v_sig_vias', no='cb_v_sig_construcciones_notables', ar='ssmm_v_sig_arboles', pa='ssmm_palmeras_mvd_Publico', lu='ssmm_v_utap_luminaria', bu='vyt_v_uptu_ubic_paradas_con_horarios', ki='ugc_quioscos_fijos', ro='cb_RocasRambla', fe='vyt_viasferreas_ajustado').items():
        F = capa(n); g = [shape(f['geometry']) for f in F]; G[k] = (F, g, STRtree(g))
def cerca(k, b): F, g, T = G[k]; return [(F[i]['properties'], g[i]) for i in T.query(b) if g[i].intersects(b)]
def polis(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > .5]
def pinta(im, p, cx, cy, v, c=C, n=None):
    n = n or im.size[0]; q = lambda r: [((x-cx+M)/c, (cy+M-y)/c) for x, y, *_ in r.coords]
    if p.interiors:
        x0, y0, x1, y1 = p.bounds; a, b = int((x0-cx+M)/c)-1, int((cy+M-y1)/c)-1; w, h = int((x1-x0)/c)+4, int((y1-y0)/c)+4; m = Image.new('1', (w, h)); d = ImageDraw.Draw(m); d.polygon([(x-a, y-b) for x, y in q(p.exterior)], fill=1); [d.polygon([(x-a, y-b) for x, y in q(r)], fill=0) for r in p.interiors]; im.paste(v, (a, b, a+w, b+h), m)
    else: ImageDraw.Draw(im).polygon(q(p.exterior), fill=v)
def mds(cx, cy):
    A = np.full((N, N), np.nan, 'f4'); X0, Y1 = round((cx-M)/C), round((cy+M)/C)
    for f in glob.glob(D+'/mds/*.npz'):
        z = np.load(f); i0, j0 = z['o']; a, b = int(i0-X0), int(Y1-j0)
        if a >= N or b >= N or a+2100 < 0 or b+1950 < 0: continue
        v = z['v']; h, l = v.shape; x0, x1, y0, y1 = max(0, a), min(N, a+l), max(0, b), min(N, b+h)
        if x1 > x0 and y1 > y0: q = v[y0-b:y1-b, x0-a:x1-a]; m = A[y0:y1, x0:x1]; k = q > -30000; m[k] = q[k]/10
    return A
def foto(cx, cy, capa_='fotos_2021', px=4800, tr=3):
    im = Image.new('RGB', (px, px)); L = 2*M/tr; k = px//tr
    for i in range(tr):
        for j in range(tr):
            x, y = cx-M+i*L, cy+M-(j+1)*L; u = f'https://montevideo.gub.uy/app/geoserver/im-fotos/wms?service=WMS&version=1.1.1&request=GetMap&layers=im-fotos:{capa_}&styles=&srs=EPSG:32721&bbox={x},{y},{x+L},{y+L}&width={k}&height={k}&format=image/jpeg'
            for q in range(5):
                try: im.paste(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'mapa-juego/1.0'}), timeout=90).read())), (i*k, j*k)); break
                except Exception as e:
                    if q == 4: raise
                    time.sleep(3*(q+1))
    return im
def rectmax(m):
    """Mayor rectángulo de unos en una rejilla: (área, x0, x1, y0, y1)."""
    H = [0]*(m.shape[1]+1); best = (0, 0, 0, 0, 0)
    for y, f in enumerate(m.tolist()):
        P = []
        for x in range(len(H)):
            h = H[x] = (H[x]+1 if x < len(f) and f[x] else 0); s = x
            while P and P[-1][1] >= h:
                s, hh = P.pop()
                if hh*(x-s) > best[0]: best = (hh*(x-s), s, x, y+1-hh, y+1)
            P.append((s, h))
    return best
def cuerpos(p, H, cx, cy):
    """Parte un edificio en cuerpos según el mapa de alturas: [(polígono, altura)]."""
    r = p.minimum_rotated_rectangle; c = list(r.exterior.coords) if r.geom_type == 'Polygon' else None
    if not c: return []
    (ax, ay), (bx, by), (dx, dy) = c[0][:2], c[1][:2], c[2][:2]; a = math.atan2(by-ay, bx-ax) if math.hypot(bx-ax, by-ay) > math.hypot(dx-bx, dy-by) else math.atan2(dy-by, dx-bx); o = p.centroid; ca, sa = math.cos(a), math.sin(a)
    q = affinity.rotate(p, -a, origin=o, use_radians=True); x0, y0, x1, y1 = q.bounds; s = 1. if (x1-x0)*(y1-y0) < 4000 else 2.; nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); sx, sy = (x1-x0)/nx, (y1-y0)/ny
    X, Y = np.meshgrid(x0+(np.arange(nx)+.5)*sx, y0+(np.arange(ny)+.5)*sy); U, V = o.x+(X-o.x)*ca-(Y-o.y)*sa, o.y+(X-o.x)*sa+(Y-o.y)*ca
    I, J = np.clip(((U-cx+M)/C).astype(int), 0, N-1), np.clip(((cy+M-V)/C).astype(int), 0, N-1); h = H[J, I]
    from shapely import contains_xy
    en = contains_xy(q, X, Y)
    if en.sum() < 4: return [(p, 3.6)]
    h = np.where(np.isnan(h), 3.5, h); f = np.round((h-.35)/3.05).astype(int); f[~en] = -9; val = f[en]; n = len(val); u, k = np.unique(np.clip(val, 0, 99), return_counts=True)
    ac = np.cumsum(k)/n; f0 = max(1, int(u[np.argmax(ac >= .33)])); alt = lambda m, d: float(np.median(h[m])) if m.sum() else d
    base = q; out = []; bajo = en & (f < f0)
    for _ in range(3):   # patios y cuerpos más bajos
        A, a0, a1, b0, b1 = rectmax(bajo)
        if A*sx*sy < 10: break
        t = np.zeros_like(bajo); t[b0:b1, a0:a1] = 1; bajo &= ~t; hh = alt(t & en, 0); R = [x0+a0*sx, y0+b0*sy, x0+a1*sx, y0+b1*sy]; R = box(R[0]-(2 if a0 == 0 else 0), R[1]-(2 if b0 == 0 else 0), R[2]+(2 if a1 == nx else 0), R[3]+(2 if b1 == ny else 0)); g = base.difference(R)
        if g.is_empty or g.area < base.area*.3: continue
        if hh > 2.2: out += [(w, hh) for w in polis(base.intersection(R)) if w.area > 5]
        base = g
    out += [(w, max(2.6, alt(en & (f == f0), f0*3.05+.35))) for w in polis(base) if w.area > 5]; hb = out[-1][1] if out else 3.5
    sube = en & (f > f0)
    for _ in range(7):   # torres, áticos y cajas de escalera
        if sube.sum()*sx*sy < 7: break
        vs, ks = np.unique(f[sube], return_counts=True); best = max(((rectmax(sube & (np.abs(f-v) <= (0 if v < 6 else 1))), v) for v in vs[np.argsort(-ks)][:3]), key=lambda z: z[0][0]); (A, a0, a1, b0, b1), v = best
        if A*sx*sy < 7: break
        t = np.zeros_like(sube); t[b0:b1, a0:a1] = 1; hh = alt(t & sube, 0); sube &= ~t; e = 1.6; R = box(x0+a0*sx-(3 if a0*sx < e else 0), y0+b0*sy-(3 if b0*sy < e else 0), x0+a1*sx+(3 if (nx-a1)*sx < e else 0), y0+b1*sy+(3 if (ny-b1)*sy < e else 0))
        out += [(w, hh) for w in polis(q.intersection(R)) if w.area > 5 and hh > hb+1.2]
    return [(affinity.rotate(w, a, origin=o, use_radians=True), h) for w, h in out]
ESP = {'Platanus': 0, 'Melia': 1, 'Fraxinus': 2, 'Tipuana': 3, 'Jacaranda': 4, 'Eucalyptus': 5, 'Populus': 6, 'Salix': 7, 'Phoenix': 8, 'Washingtonia': 9, 'Syagrus': 9, 'Butia': 8, 'Trachycarpus': 9, 'Chorisia': 10, 'Erythrina': 10, 'Nerium': 11, 'Hibiscus': 11, 'Ligustrum': 11, 'Taxodium': 12, 'Casuarina': 12, 'Pinus': 12, 'Cupressus': 12, 'Araucaria': 12, 'Seco': 13, 'Ulmus': 2, 'Acer': 2, 'Tilia': 0, 'Schinus': 7, 'Ficus': 5}
def hace(z, sal):
    t0 = time.time(); n, cx, cy = z['n'], z['x'], z['y']; B = box(cx-M, cy-M, cx+M, cy+M); rel = lambda x, y: (round((x-cx)*10), round((cy-y)*10))
    A = mds(cx, cy); mar0 = np.isnan(A); mz = [g for _, g in cerca('mz', B)]; ed = [(p, w) for p, g in cerca('ed', B) for w in polis(make_valid(g).simplify(.3)) if w.area > 12 and B.contains(w.centroid)]
    im = Image.new('I', (N, N)); [pinta(im, w, cx, cy, i+1) for i, (_, w) in enumerate(ed)]; E = np.array(im); im = Image.new('L', (N, N)); [pinta(im, w, cx, cy, 1) for g in mz for w in polis(g)]; Mz = np.array(im) > 0
    ep = cerca('ep', B); im = Image.new('L', (N, N)); [pinta(im, w, cx, cy, 1) for p, g in ep if p['desc_tipo_sig'] != 'ORD.TRANSITO' or g.area > 900 for w in polis(g)]; Ep = np.array(im) > 0
    # nivel del suelo: lo más bajo de cada trozo sin edificios, alisado
    k = 16; S = np.where((E > 0) | mar0, np.nan, A).reshape(N//k, k, N//k, k).transpose(0, 2, 1, 3).reshape(N//k, N//k, k*k)
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore'); q = np.nanpercentile(S, 12, axis=2); q[np.isfinite(S).sum(2) < 25] = np.nan
    w = np.isfinite(q).astype('f4'); v = np.where(w > 0, q, 0); g = nd.gaussian_filter(v, 2.2)/np.maximum(nd.gaussian_filter(w, 2.2), 1e-3); g[nd.gaussian_filter(w, 2.2) < .02] = 0; low = np.where(w > 0, np.minimum(q, g+1.5), g); w2 = nd.gaussian_filter(w, 1.); g = np.where(w2 > .15, nd.gaussian_filter(low*w, 1.)/np.maximum(w2, 1e-3), g)
    Gr = np.array(Image.fromarray(g.astype('f4')).resize((N, N), Image.BICUBIC)); H = nd.median_filter(np.where(mar0, 0, A)-Gr, 3); H[mar0] = np.nan
    # mar: agua lisa y baja, unida a zonas sin manzanas
    bajo = (mar0 | (A < .45)) & ~Mz & (E == 0) & ~nd.binary_dilation(Ep, iterations=2); bajo = nd.binary_opening(bajo, iterations=8); lb, m = nd.label(bajo); tam = np.bincount(lb.ravel()); tam[0] = 0; Mar = np.isin(lb, np.nonzero(tam > 24000)[0]); Mar = nd.binary_dilation(Mar, iterations=5) & ~Mz & (E == 0)
    im21 = foto(cx, cy); F = np.asarray(im21.resize((N, N), Image.BOX)).astype('f4')/255
    # cuerpos de cada edificio y alturas modeladas
    Bs = []; MH = np.zeros((N, N), 'f4')
    for i, (p, w) in enumerate(ed):
        P = [(a.simplify(.35), h) for a, h in cuerpos(w, H, cx, cy)]; P = [(a, h) for a, h in P if a.geom_type == 'Polygon' and a.area > 4]
        if P: Bs.append((p, w, P))
    orden = sorted(((h, a) for _, _, P in Bs for a, h in P), key=lambda t: t[0]); im = Image.fromarray(MH, 'F'); [pinta(im, a, cx, cy, h) for h, a in orden]; MH = np.array(im); im = Image.new('I', (N, N)); [pinta(im, w, cx, cy, i+1) for i, (_, w, _) in enumerate(Bs)]; Id = np.array(im)
    fuera = ~Mz | Ep; mira = lambda T, x, y, d=0: T[min(N-1, max(0, int((cy+M-y)/C))), min(N-1, max(0, int((x-cx+M)/C)))]
    nota = [(p['nombre'], g) for p, g in cerca('no', B) if p['nombre']]; pub = [(p['nombre'], g.buffer(-1)) for p, g in cerca('no', B)]
    vi = [(p, l) for p, g in cerca('vi', B) for l in (g.geoms if hasattr(g, 'geoms') else [g])]; vt = STRtree([l for _, l in vi]) if vi else None
    out = []; cnt = {}
    for i, (p, w, P) in enumerate(Bs):
        bb = w.exterior; ar = w.area; alto = max(h for _, h in P); r = zlib.crc32(f"{p['gid']}".encode()); R = lambda a: ((r >> a) & 255)/255; frente = 0; partes = []; retiro = 99
        for a, h in P:
            rs = []
            for ir, ring in enumerate([a.exterior, *a.interiors]):
                c = list(ring.coords)[:-1]
                if len(c) < 3: continue
                s = sum(c[k][0]*c[(k+1) % len(c)][1]-c[(k+1) % len(c)][0]*c[k][1] for k in range(len(c)))
                if (s < 0) == (ir == 0): c = c[::-1]      # el exterior, antihorario (norte arriba); los patios, al revés
                pts = []
                for k in range(len(c)):
                    (x, y), (x2, y2) = c[k][:2], c[(k+1) % len(c)][:2]; L = math.hypot(x2-x, y2-y)
                    if L < .05: continue
                    nx_, ny_ = (y2-y)/L, -(x2-x)/L; m = max(2, int(L/.8)); q = [mira(MH, x+(x2-x)*(j+.5)/m+nx_*.8, y+(y2-y)*(j+.5)/m+ny_*.8) for j in range(m)]; hv = float(np.percentile(q, 12)); mx, my = (x+x2)/2, (y+y2)/2; cl = 2; propio = bb.distance(Point(mx, my)) > .8 or ir > 0; vec = mira(Id, mx+nx_*1.2, my+ny_*1.2)
                    if hv > h-.5: cl = 3
                    else:
                        for d in range(1, 28 if propio else 14):
                            u, v_ = mx+nx_*d, my+ny_*d; o = mira(Id, u, v_)
                            if o not in (0, i+1): break
                            if o == 0 and mira(fuera, u, v_): cl = 1; retiro = min(retiro, d) if not propio else retiro; frente += L if not propio else 0; break
                        if not propio and vec not in (0, i+1): cl = 0
                    pts += [*rel(x, y), cl*4096+min(4095, round(max(0, min(hv, h))*10))]
                if len(pts) >= 9: rs.append(pts)
            if rs: partes.append((round(h*10), rs))
        if not partes: continue
        # estilo: por época del barrio, altura, tamaño y retranqueo
        cen = w.centroid; nom = next((nm for nm, g in nota if g.contains(cen)), None); fl = round((alto-.4)/3.05); vj = n in VIEJOS; via = vi[vt.nearest(Point(cen))][0] if vi else {}; av = (via.get('tipo') or '') in ('AVENIDA', 'BULEVAR', 'BOULEVARD', 'AV', 'BV', 'RAMBLA', 'CAMINO') or (via.get('nom_calle') or '')[:3] in ('AV ', 'BV ', '18 ', '8 D')
        if nom and ar > 250: e = 8
        elif ar > 650 and fl <= 3 and not vj or ar > 1300 and fl <= 3: e = 9
        elif n in HUMILDES and ar < 90 and fl <= 1: e = 10
        elif fl >= 14 or (fl >= 8 and n in CENTRO and R(0) < .3): e = 6 if R(8) < .5 else 7
        elif fl >= 4: e = 1 if vj and fl <= 6 and R(0) < .35 else 4 if R(0) < .28 else 5 if R(0) < .4 else 3
        elif retiro >= 2: e = 2 if R(0) < .75 else 1
        else: e = 0 if R(0) < (.72 if vj else .22) else 1 if R(0) < .9 else 2
        co = [F[y, x] for y, x in ((min(N-1, max(0, int((cy+M-v)/C))), min(N-1, max(0, int((u-cx+M)/C)))) for u, v in [(cen.x+a*k, cen.y+b*k) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1)) for k in (2, 3.5)]) if Id[y, x] == i+1]; co = np.median(np.array(co), 0) if len(co) > 4 else np.zeros(3); teja = co[0] > .36 and co[0] > co[1]*1.32 and co[1] >= co[2]*.95 and fl <= 3
        com = 255*min(1, (.75 if av else .3 if n in CENTRO else .1)*(0 if retiro > 2 else 1)); cnt[e] = cnt.get(e, 0)+1
        out.append([e+(16 if teja else 0), r & 32767, round(com), 1 if nom else 0, round(ar), len(partes)]+[q for h, rs in partes for q in ([h, len(rs)]+[u for pts in rs for u in [len(pts)//3, *pts]])])
    # calles: distancia con signo a la línea de edificación y al bordillo
    Calle = ~Mz & ~Ep & ~Mar; d = np.where(Calle, nd.distance_transform_edt(Calle)*C-C/2, -(nd.distance_transform_edt(~Calle)*C-C/2)).astype('f4'); im = Image.new('I', (N, N)); dr = ImageDraw.Draw(im); vias = []; noms = []
    for j, (p, l) in enumerate(vi):
        g = l.intersection(B)
        for s in (g.geoms if hasattr(g, 'geoms') else [g]):
            if s.geom_type != 'LineString' or s.length < 4: continue
            q = [max(0, float(mira(d, *s.interpolate(t, True).coords[0][:2]))) for t in np.linspace(.15, .85, 9)]; hw = float(np.median(q)); ty = (p['tipo'] or ''); pe = 'PEATONAL' in ty or 'PASAJE' in ty and hw < 3 or 'ESCALINATA' in ty; nm = p['nom_calle'] or ''
            if nm not in noms: noms.append(nm)
            s = s.simplify(.6); c = [rel(x, y) for x, y, *_ in s.coords]; vias.append([noms.index(nm), 2 if pe else 1 if ty in ('AVENIDA', 'BULEVAR', 'BOULEVARD', 'RAMBLA') or nm[:3] in ('AV ', 'BV ', '18 ', '8 D') or 'RAMBLA' in nm else 0, round(hw*10), len(c)]+[u for q in c for u in q]); dr.line([((x-cx+M)/C, (cy+M-y)/C) for x, y, *_ in s.coords], fill=len(vias), width=2)
    J = np.array(im); hw = np.array([0]+[v[2]/10 for v in vias]); pe = np.array([0]+[v[1] == 2 for v in vias]); ix = nd.distance_transform_edt(J == 0, return_distances=False, return_indices=True); K = J[ix[0], ix[1]]; W = nd.uniform_filter(hw[K].astype('f4'), 31); ac = np.clip(W*.42, 1.2, 4.6); s = np.where(pe[K] > 0, -3, d-ac); s = nd.gaussian_filter(s, 1.2)
    enc = lambda a: np.clip(np.round(128+np.asarray(Image.fromarray(a.astype('f4')).resize((N//2, N//2), Image.BOX))*12), 0, 255).astype('u1'); sdf = np.dstack([enc(s), enc(nd.gaussian_filter(d, .8)), np.asarray(Image.fromarray((Mar*255).astype('u1')).resize((N//2, N//2), Image.BOX))]); bio = io.BytesIO(); Image.fromarray(sdf).save(bio, 'WEBP', lossless=True, quality=100, method=6)
    # árboles censados, palmeras y los de plazas y jardines que se ven en el mapa de alturas y en la foto
    arb = []; ocu = np.zeros((N, N), bool)
    for q in ('ar', 'pa'):
        for p, g in cerca(q, B):
            x, y = g.centroid.coords[0]; nm = (p.get('nom_cientifico') or p.get('Especie_d') or '').split(' ')[0]
            if mira(E, x, y): continue
            try: h = float(p.get('altura') or p.get('Altura') or 7)
            except Exception: h = 7
            jj, ii = int((cy+M-y)/C), int((x-cx+M)/C); u = H[max(0, jj-4):jj+5, max(0, ii-4):ii+5]; u = u[np.isfinite(u)] if u.size else u; m2 = float(np.max(u)) if u.size else 0; h = m2 if 3 < m2 < 28 else min(max(h, 3), 22); arb.append([*rel(x, y), ESP.get(nm, 2), round(h*10)]); ocu[max(0, jj-7):jj+8, max(0, ii-7):ii+8] = 1
    ver = (F[..., 1] > F[..., 0]*1.02) & (F[..., 1] > F[..., 2]*1.12); Hh = np.where((E == 0) & np.isfinite(H) & ver & (H > 2.6) & (H < 32), H, 0); Hh = nd.gaussian_filter(Hh, 1.5); pic = (Hh == nd.maximum_filter(Hh, 13)) & (Hh > 2.4) & ~ocu; pal = n in (1, 2, 7, 8)
    for jj, ii in zip(*np.nonzero(pic)): h = float(H[jj, ii]) if np.isfinite(H[jj, ii]) else Hh[jj, ii]; arb.append([round((ii+.5)*C*10-M*10), round((jj+.5)*C*10-M*10), 5 if h > 17 else (0 if (ii*7+jj*13) % 3 else 3) if h > 8 else 2 if h > 5 else 11, round(h*10)])
    pts = lambda k: [rel(*g.centroid.coords[0]) for _, g in cerca(k, B)]
    ferro = [[len(c)]+[u for x, y, *_ in c for u in rel(x, y)] for _, g in cerca('fe', B) for l in (g.intersection(B).geoms if hasattr(g.intersection(B), 'geoms') else [g.intersection(B)]) if l.geom_type == 'LineString' for c in [list(l.simplify(.6).coords)]]
    plazas = [[(p['nombre_espacio'] or p['nom_parque'] or '').strip().title(), *rel(*g.representative_point().coords[0]), round(g.area)] for p, g in ep if g.area > 900 and p['desc_tipo_sig'] != 'ORD.TRANSITO' and B.contains(g.representative_point())]
    notas = {}
    for nm, g in nota:
        if B.contains(g.centroid) and (nm not in notas or notas[nm][3] < g.area): c = g.centroid; notas[nm] = [nm, *rel(c.x, c.y), round(g.area)]
    tira = lambda L: base64.b64encode(gzip.compress(np.array([u for q in L for u in q], '<i2').tobytes(), 9, mtime=0)).decode()
    J = dict(v=2, n=n, barrio=z['barrio'], o=[z['x'], z['y']], m=M, ne=len(out), e=tira(out), nc=len(vias), c=tira(vias), cn=noms, a=tira(arb), f=tira(pts('lu')), p=tira(pts('bu')), k=pts('ki'), via=ferro, pl=plazas, no=list(notas.values()), s=base64.b64encode(bio.getvalue()).decode(), mar=round(float(Mar.mean()), 3))
    os.makedirs(sal, exist_ok=True); txt = json.dumps(J, ensure_ascii=False, separators=(',', ':')); open(f'{sal}/{n}.json', 'w').write(txt)
    # foto: se atenúan las sombras largas y se deja en gris liso lo que tapan calles y mar, que el juego dibuja aparte
    # las copas que tapan el suelo se cambian por el césped o el pavimento de alrededor: encima irán árboles de verdad
    copa = (E == 0) & np.isfinite(H) & (H > 1.6) & (F[..., 1] > F[..., 0]*.98) & (F.mean(2) < .55); copa = nd.binary_dilation(nd.binary_opening(copa, iterations=1), iterations=4) & (E == 0); sano = ~copa & (E == 0) & ~Calle & ~Mar & (F.mean(2) > .22); rell = np.zeros_like(F); peso = np.zeros((N, N), 'f4')
    for sg, k in ((5, 1.), (18, .05), (60, .002)):
        w0 = nd.gaussian_filter(sano.astype('f4'), sg); peso += w0*k; rell += np.dstack([nd.gaussian_filter(F[..., q]*sano, sg) for q in range(3)])*k
    peso += 2e-5; rell += np.array([.43, .44, .27])*2e-5; rell /= peso[..., None]; vz = nd.gaussian_filter(np.random.default_rng(n).normal(size=(N, N)), 2.); rell *= (1+vz[..., None]*.35); sv = Image.fromarray((np.clip(nd.gaussian_filter(copa.astype('f4'), 1.2), 0, 1)*255).astype('u1')).resize((4096, 4096), Image.BILINEAR)
    # fuera las sombras de los edificios en calles, patios y plazas: el juego pone las suyas
    lu = nd.gaussian_filter(F.mean(2), 1.2); su = (E == 0) & ~Mar; cl = (su & (lu > .30) & ~copa).astype('f4'); re = (nd.gaussian_filter(lu*cl, 45)+.40*.02)/(nd.gaussian_filter(cl, 45)+.02); k = np.clip((.31-lu)/.13, 0, 1); k = nd.gaussian_filter(k*k*(3-2*k)*su, 1.); gn = 1+k*(np.clip(re*.80/np.maximum(lu, .05), 1, 3.6)-1)
    te = E > 0; ct = (te & (lu > .30)).astype('f4'); rt = (nd.gaussian_filter(lu*ct, 40)+.40*.02)/(nd.gaussian_filter(ct, 40)+.02); kt = np.clip((.24-lu)/.10, 0, 1)*np.clip((F[..., 2]-F[..., 0]+.05)/.06, 0, 1); kt = nd.gaussian_filter(kt*te, .8)*te; gn += kt*(np.clip(rt*.72/np.maximum(lu, .05), 1, 3.)-1); k = np.maximum(k, kt)
    im21 = Image.fromarray(np.clip(np.asarray(im21).astype('f4')*np.dstack([np.asarray(Image.fromarray((gn*(1+k*c)).astype('f4')).resize(im21.size, Image.BILINEAR)) for c in (.07, 0., -.12)]), 0, 255).astype('u1'))
    ft = im21.resize((4096, 4096), Image.LANCZOS); ft = Image.composite(Image.fromarray((np.clip(rell, 0, 1)*255).astype('u1')).resize((4096, 4096), Image.BICUBIC), ft, sv); usa = nd.binary_dilation(~(Calle | Mar), iterations=5) | nd.binary_dilation(E > 0, iterations=3); mk = Image.fromarray((usa*255).astype('u1')).resize((4096, 4096), Image.BILINEAR); fo = Image.composite(ft, Image.new('RGB', (4096, 4096), (120, 116, 108)), mk); fo.save(f'{sal}/{n}.avif', quality=46, speed=5, max_threads=2)
    return f"{n} {z['barrio']}: {len(out)} edificios {dict(sorted(cnt.items()))}, {len(arb)} árboles, {len(vias)} vías, mar {J['mar']}, json {len(txt)//1024} KB (e {len(J['e'])//1024}, s {len(J['s'])//1024}, a {len(J['a'])//1024}), foto {os.path.getsize(f'{sal}/{n}.avif')//1024} KB, sin altura {float(mar0.mean()):.2f}, {time.time()-t0:.0f} s"
if __name__ == '__main__':
    Z = {z['n']: z for z in json.load(open(D+'/zonas.json'))}; q = [int(a) for a in sys.argv[3:]] or list(Z); carga(); print('capas', flush=True)
    import multiprocessing as mp
    if len(q) == 1: print(hace(Z[q[0]], sys.argv[2]))
    else:
        with cf.ProcessPoolExecutor(3, mp.get_context('fork')) as P:
            for t in [P.submit(hace, Z[i], sys.argv[2]) for i in q]:
                try: print(t.result(), flush=True)
                except Exception as e: import traceback; traceback.print_exc()
