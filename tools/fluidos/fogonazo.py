"""Fogonazos: gas de pólvora ardiendo que sale por la boca del cañón, simulado con el mismo fluido que las explosiones.

En un disparo real se ven tres llamas: la primaria, blanca y pegada a la boca; la intermedia, un disco justo delante, donde el
gas choca y se recalienta; y la secundaria, la grande y anaranjada, cuando los gases sin quemar prenden al mezclarse con el aire.
El apagallamas reparte el gas en varias lenguas cortas y deja casi sin combustible a la secundaria; el freno de boca lo echa a los
lados; una boca libre o un cañón grande dan la bola entera. Cada tipo de aquí cambia por dónde sale el gas y cuánto queda por quemar.

  python fogonazo.py sim <tipo> <variante>     simula y guarda los fotogramas
  python fogonazo.py pack                      monta assets/fx_boca.webp y la tabla src/engine/boca_table.js

R: calor que se ve (raíz), G: gas ya frío y hollín, B: cuánto manda el borde rojizo. El eje del cañón va de izquierda a derecha.
El destello dura menos que un fotograma: lo que ve una cámara es la luz sumada de todo el recorrido del gas, y por eso salen lenguas y estrías."""
import os, sys, json, math
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
import humo as H
F = np.float32; OUT = os.environ.get('FXTMP', '/tmp/humo') + '/boca'; os.makedirs(OUT, exist_ok=True); RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
# chorros: (ángulo con el eje, giro alrededor, fuerza, grosor); quema: combustible que queda para la llama secundaria
TIPOS = {
    'jaula': dict(vars=6, fr=[.42, .80], quema=.35, L=1.0, chorros=lambda r: [(0, 0, .62, .8)] + [(math.radians(r.uniform(34, 58)), a + r.uniform(-.25, .25), r.uniform(.45, 1.), .62) for a in np.arange(5) * 2 * math.pi / 5 + r.uniform(0, 1.2) if r.random() < .86]),
    'libre': dict(vars=6, fr=[.42, .85], quema=1.0, L=1.2, chorros=lambda r: [(0, 0, 1., 1.)] + [(math.radians(r.uniform(16, 34)), r.uniform(0, 6.28), r.uniform(.3, .7), .6) for _ in range(3)]),
    'pesada': dict(vars=6, fr=[.46, .95], quema=1.5, L=1.7, chorros=lambda r: [(0, 0, 1.25, 1.15)] + [(math.radians(r.uniform(12, 30)), r.uniform(0, 6.28), r.uniform(.5, .9), .7) for _ in range(4)]),
    'freno': dict(vars=6, fr=[.42, .85], quema=.9, L=1.0, chorros=lambda r: [(0, 0, .75, .9)] + [(math.radians(r.uniform(84, 104)), a, r.uniform(.85, 1.15), .85) for a in (0, math.pi)] + [(math.radians(r.uniform(58, 72)), a, r.uniform(.4, .7), .6) for a in (0, math.pi)]),
    'canon': dict(vars=2, fr=[.24, .46, .7, 1., 1.35, 1.8], quema=2.6, L=2.2, chorros=lambda r: [(0, 0, 1.35, 1.5)] + [(math.radians(r.uniform(14, 40)), r.uniform(0, 6.28), r.uniform(.5, 1.), .9) for _ in range(6)]),
}
def sim(k, v):
    T = TIPOS[k]; r = np.random.default_rng(100 * sorted(TIPOS).index(k) + v + 7); big = k == 'canon'; n = 88 if big else 80; W, HH = (2.6, 3.4) if big else (2.0, 2.3); s = H.Sim(W, HH, n, seed=v * 13 + 5); z0 = .74 if k == 'freno' else .34; R = .052; J = T['chorros'](r); s.eddy(.08, .2, 40.); s.eddy(.2, .6, 26.)
    fuel = np.zeros(s.N, F); V0 = 17. * (1.15 if k in ('pesada', 'canon') else 1); dur = .1 if not big else .17; fr = list(T['fr']); dt = .006; nf = 0; A = np.zeros((3, n, s.nz), F)
    while fr:
        t = s.t; u, v_, w = s.u, s.v, s.w; c = dt / s.dx; fuel = H.mac(fuel, u, v_, w, c)
        def src(s, dt):
            S = np.zeros(s.N, F); k0 = max(0., 1 - t / dur) ** .8
            if k0 > 0:
                for a, b, f, g in J:
                    d = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)]); p = d * .07; X, Y, Z = s.X - p[0], s.Y - p[1], s.Z - z0 - p[2]; q = X * d[0] + Y * d[1] + Z * d[2]; e = np.sqrt(np.maximum(X * X + Y * Y + Z * Z - q * q, 0)); m = np.clip(1.5 - e / (R * g), 0, 1) * (np.abs(q) < .09) * k0; vel = V0 * f * (.45 + r.random())
                    for V, comp in ((s.u, d[0]), (s.v, d[1]), (s.w, d[2])): V += (vel * comp - V) * m * .9
                    s.T[...] = np.maximum(s.T, m * 2.8 * min(1, f + .3)); fuel[...] = np.maximum(fuel, m * T['quema'] * f)
            # el gas sin quemar prende donde ya se ha mezclado con aire: ahí nace la llama grande
            mix = np.clip(fuel, 0, 2) * np.exp(-((fuel / max(.05, T['quema']) - .36) / .28) ** 2) * (s.T > .08); b = np.minimum(mix * dt * 40, fuel); fuel[...] -= b; s.T[...] += b * 2.2; s.sm[...] += b * .5; S += b / dt * .30; return S * dt / s.dx * .9
        s.step(dt, src, buoy=1.2, weight=0, cool=5.5, burn=3.2, swirl=.40, thin=0, settle=0, stir=min(1., t * 14)); s.T[...] = np.clip(s.T, 0, 4)
        A[0] += (np.clip(s.T - .10, 0, 9) ** 2.1).sum(1); A[1] = (s.sm + fuel * .25).sum(1) * 8; A[2] += np.clip(s.T - .05, 0, .4).sum(1)
        if s.t * 3.1 >= fr[0]:
            fr.pop(0); np.savez_compressed(f'{OUT}/{k}_{v}_{nf}.npz', E=A[0] * s.dx, G=A[1] * s.dx, B=A[2] * s.dx, z0=z0, W=W, H=HH); nf += 1; A[:] = 0
    print(k, v, nf, flush=True)
def estrias(shape, x, y, seed):
    """Estrías finas a lo largo del camino del gas, que nace en la boca."""
    r = np.random.default_rng(seed); n = zoom(r.standard_normal((10, 90)), (512 / 10, 1024 / 90), order=3); m = zoom(r.standard_normal((26, 26)), 512 / 26, order=3); a = (np.arctan2(y, x + .03) / math.pi * .5 + .5) * (n.shape[1] - 1); d = np.clip(np.hypot(x, y) / 1.4, 0, 1) * (n.shape[0] - 1); from scipy.ndimage import map_coordinates as mc
    return np.clip(1 + .42 * mc(n, [d, a], order=1) + .22 * mc(m, [(y * 180) % 511, (x * 180) % 511], order=1), .2, 2.1)
def pack():
    from PIL import Image
    CW, CH = 256, 160; cells = []; tab = {}
    for k, T in TIPOS.items():
        nf = len(T['fr']); tab[k] = dict(i=len(cells), v=T['vars'], n=nf)
        A = [[np.load(f'{OUT}/{k}_{v}_{f}.npz') for f in range(nf)] for v in range(T['vars'])]; top = np.percentile(np.concatenate([q[0]['E'].ravel()[q[0]['E'].ravel() > .001] for q in A]), 99.3); topB = np.percentile(np.concatenate([a['B'].ravel()[a['B'].ravel() > .002] for q in A for a in q]), 99)
        # recuadro común del tipo, para que el tamaño en metros sea el mismo en todas sus variantes
        lo, hi, wd = 9, -9, 0
        for q in A:
            for a in q:
                h, w = a['E'].shape; m = np.sqrt(a['E'] / top) > .045; X, Z = np.where(m); dx = float(a['W']) / h
                if len(X): lo = min(lo, Z.min() * dx - float(a['z0'])); hi = max(hi, Z.max() * dx - float(a['z0'])); wd = max(wd, np.abs(X - h / 2).max() * dx)
        lo -= .06; hi += .06; wd += .05; asp = CW / CH; ln = hi - lo
        if ln / (2 * wd) > asp: wd = ln / asp / 2
        else: e = 2 * wd * asp - ln; lo -= e * .25; hi += e * .75; ln = hi - lo
        tab[k].update(x0=round(lo / ln, 4), rel=round(T['L'], 2), ref=round(1 / ln, 4))
        for q in A:
            for a in q:
                h, w = a['E'].shape; dx = float(a['W']) / h; zs = (np.linspace(lo, hi, CW) + float(a['z0'])) / dx; xs = h / 2 + np.linspace(wd, -wd, CH) / dx
                from scipy.ndimage import map_coordinates as mc
                g = np.stack(np.meshgrid(xs, zs, indexing='ij')); S = lambda b, o=1: mc(b, g, order=o, mode='constant'); gx, gy = np.meshgrid(np.linspace(lo, hi, CW), np.linspace(wd, -wd, CH)); e = np.sqrt(np.clip(S(a['E'], 3) * estrias((CH, CW), gx, gy, len(cells) // nf + 40) / top, 0, 1.6)) / 1.265; sm = np.clip(S(a['G']) * 2.2, 0, 1); b = np.clip(S(a['B'], 3) * estrias((CH, CW), gx, gy, len(cells) // nf + 40) ** .5 / topB, 0, 1) ** .8
                fx = np.clip(np.minimum(np.arange(CW), np.arange(CW)[::-1]) / 7, 0, 1)[None] * np.clip(np.minimum(np.arange(CH), np.arange(CH)[::-1]) / 7, 0, 1)[:, None]; cells.append(np.stack([e * fx, sm * fx, b * fx], -1))
    cols = 8; rows = math.ceil(len(cells) / cols); im = np.zeros((rows * CH, cols * CW, 3))
    for i, c in enumerate(cells): y, x = divmod(i, cols); im[y * CH:(y + 1) * CH, x * CW:(x + 1) * CW] = c
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{RAIZ}/assets/fx_boca.webp', quality=88, method=6)
    open(f'{RAIZ}/src/engine/boca_table.js', 'w').write('// Generado por tools/fluidos/fogonazo.py: dónde está cada fogonazo en la lámina.\nexport const BOCA = ' + json.dumps(dict(cols=cols, rows=rows, asp=CW / CH, t=tab)) + ';\n'); print(len(cells), 'celdas', tab, os.path.getsize(f'{RAIZ}/assets/fx_boca.webp') // 1024, 'KB')
if __name__ == '__main__': sim(sys.argv[2], int(sys.argv[3])) if sys.argv[1] == 'sim' else pack()
