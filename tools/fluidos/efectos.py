"""Recetas: qué se quema, cuánto dura y cómo se reparte cada secuencia en su atlas. Uso: ver humo.py."""
from humo import *
from PIL import Image
AQ = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(AQ, '../../assets')
tiempos = lambda n, T, p: [T*(i/(n-1))**p for i in range(n)]

def misil(seed):
    """Impacto del misil: bola de fuego que sube como un hongo, falda de polvo y chorros de tierra."""
    s = Sim(64, 96, int(os.environ.get('N', 116)), seed); s.eddy(6, 11, 8); s.eddy(3, 5.5, 12); s.eddy(1.7, 3, 9); n1, n2, n3 = s.noise(6), s.noise(2.6), s.noise(1.3)[:, :, 2]; s.rough = s.noise(1.3); r = s.rng
    for i in range(70): a = r.uniform(0, 6.283); el = r.uniform(.12, 1.0)+.35*r.random()**3; v = r.uniform(13, 38); s.jet(math.cos(a)*r.uniform(1, 5), math.sin(a)*r.uniform(1, 5), .7, math.cos(a)*math.cos(el)*v, math.sin(a)*math.cos(el)*v, math.sin(el)*v, r.uniform(.36, .72), r.uniform(.8, 1.7), 1.4)
    def src(s, dt):
        t = s.t; S = None
        if t < .30: R = 3.6+21*t; e = s.dist(0, 0, .9, 1, .9)+.8*n1+.5*n2; m = np.clip((R-e)/1.5, 0, 1); S = (m*(24*(1-t/.3)+3)*s.dx*(1+.35*n2)).astype(F); s.T = np.maximum(s.T, m*(2.8+.3*n2)); s.sm = np.maximum(s.sm, m*(1.1+.2*n1))
        elif t < 4.4: e = s.dist(0, 0, 0, 1, .6)+1.3*np.roll(n1, int(t*9), 2)+.8*n2; m = np.clip((6.6-1.0*t-e)/1.6, 0, 1)*(1-t/5)**.4; s.T = np.maximum(s.T, m*1.35); s.sm = np.maximum(s.sm, m*1.1); S = (m*3.4*s.dx).astype(F)
        elif t < 12: e = s.dist(0, 0, 0, 1, .5)+1.*np.roll(n1, int(t*9), 2)+.6*n2; m = np.clip((3.4-e)/1.4, 0, 1)*(1-(t-4.4)/7.6)**.6; s.T = np.maximum(s.T, m*.5); s.sm = np.maximum(s.sm, m*.9)
        s.lift(dt, .55 if t < 3 else .05, 3.0, 1.0, n3); return S
    return s, src, dict(buoy=29, cool=.46, burn=.10, stir=lambda t: 1.5 if t < 2.2 else max(.22, 1.5-.32*(t-2.2)), thin=.004, settle=.06, swirl=.24)
def obus(seed):
    """Proyectil en tierra: fogonazo corto y abanico de tierra oscura con dedos."""
    s = Sim(24, 21, int(os.environ.get('N', 112)), seed); s.eddy(2.4, 5, 6); s.eddy(1, 2.2, 10); n1, n2, n3 = s.noise(2.4), s.noise(1.1), s.noise(.7)[:, :, 1]; s.rough = s.noise(.5); r = s.rng; ax = (r.uniform(-.2, .2), r.uniform(-.2, .2))
    for i in range(95): a = r.uniform(0, 6.283); el = 1.57-abs(r.normal(0, .55)); v = r.uniform(7, 19)*(.35+.65*max(0, math.sin(el))**1.5); s.jet(math.cos(a)*r.uniform(.2, 1), math.sin(a)*r.uniform(.2, 1), .25, (math.cos(a)*math.cos(el)+ax[0])*v, (math.sin(a)*math.cos(el)+ax[1])*v, math.sin(el)*v, r.uniform(.14, .32), r.uniform(.55, 1.25), 1.5, 0, 0, 13)
    def src(s, dt):
        t = s.t; S = None
        if t < .07: e = s.dist(0, 0, .3)+.35*n1+.25*n2; m = np.clip((.9+13*t-e)/.5, 0, 1); S = (m*(26*(1-t/.07)+3)*s.dx).astype(F); s.T = np.maximum(s.T, m*3); s.sm = np.maximum(s.sm, m*.45); s.du = np.maximum(s.du, m*.6)
        elif t < 1: e = s.dist(0, 0, 0, 1, .6)+.4*n2; m = np.clip((1.1-e)/.6, 0, 1)*(1-t); s.sm = np.maximum(s.sm, m*.6); s.T = np.maximum(s.T, m*.5)
        s.lift(dt, .8 if t < .8 else .05, 1.6, .4, n3); return S
    return s, src, dict(buoy=13, cool=3.2, burn=.6, thin=.2, settle=.5, swirl=.3)
def combustible(seed):
    """Depósito que revienta: bola naranja que rueda hacia arriba y acaba en humo negro."""
    s = Sim(24, 34, int(os.environ.get('N', 96)), seed); s.eddy(2.6, 6, 8); s.eddy(1.2, 2.6, 8); n1, n2 = s.noise(2.6), s.noise(1.2); r = s.rng
    for i in range(11): a = r.uniform(0, 6.283); el = r.uniform(.3, 1.3); v = r.uniform(9, 18); s.jet(math.cos(a)*.8, math.sin(a)*.8, .8, math.cos(a)*math.cos(el)*v, math.sin(a)*math.cos(el)*v, math.sin(el)*v, r.uniform(.35, .7), r.uniform(.6, 1), 0, 1, 2.4, 12)
    def src(s, dt):
        t = s.t; S = None
        if t < .22: e = s.dist(0, 0, .9)+.6*n1+.35*n2; m = np.clip((1.4+10*t-e)/.7, 0, 1); S = (m*(17*(1-t/.22)+3)*s.dx).astype(F); s.T = np.maximum(s.T, m*(2.7+.3*n2)); s.sm = np.maximum(s.sm, m)
        elif t < 4: e = s.dist(0, 0, 0, 1, .7)+.5*n2; m = np.clip((2.3-.25*t-e)/.7, 0, 1)*(1-t/4.2)**.5; s.T = np.maximum(s.T, m*(1.9+.4*np.roll(n2, int(t*20), 2))); s.sm = np.maximum(s.sm, m)
        return S
    return s, src, dict(buoy=20, cool=.62, burn=.16, thin=.02, stir=lambda t: 1.4 if t < 1.2 else max(.25, 1.4-.5*(t-1.2)), swirl=.24)
def nube(seed):
    """Bocanada suelta de humo que se deshace: la pieza de estelas, polvo y vapor."""
    s = Sim(9, 9, 72, seed); s.eddy(1.6, 3.4, 4.5); s.eddy(.7, 1.5, 4); n1, n2 = s.noise(1.6), s.noise(.7); r = s.rng; P = [(r.uniform(-.8, .8), r.uniform(-.8, .8), 3.2+r.uniform(-.6, .8), r.uniform(.75, 1.15)) for _ in range(5)]
    def src(s, dt):
        if s.t > .12: return None
        m = 0
        for x, y, z, k in P: m = np.maximum(m, np.clip((k-s.dist(x, y, z)-.25*n1-.18*n2)/.35, 0, 1))
        s.sm = np.maximum(s.sm, m); return (m*7*s.dx).astype(F)
    return s, src, dict(buoy=0, cool=1, burn=0, thin=.30, settle=0, stir=1.6, swirl=.34)
def llama(seed):
    """Hoguera estable para incendios; el motor la repite en bucle."""
    s = Sim(5, 8.4, 64, seed); s.eddy(.8, 2, 11); s.eddy(.4, .9, 9); n1 = s.noise(.8); n2 = s.noise(.4)
    def src(s, dt):
        e = s.dist(0, 0, 0, 1, .7)+.3*np.roll(n1, int(s.t*26), 2)+.16*np.roll(n2, -int(s.t*37), 0); m = np.clip((1.05-e)/.4, 0, 1); s.T = np.maximum(s.T, m*2.5); s.sm = np.maximum(s.sm, m*.35); return (m*1.6*s.dx).astype(F)
    return s, src, dict(buoy=17, cool=1.05, burn=.34, thin=.5)

# n: fotogramas · T: segundos · p: reparto (más denso al principio) · cel: ancho y alto · col: columnas · hz: pasos por segundo
FX = {
 'big':  dict(f=misil, n=48, T=15, p=1.75, cel=(512, 682), col=8, seeds=[int(os.environ.get('SEED', 8))], amp=3.1, size=4.6, fade=(.05, .55), shadow=(-22, 98, 72, 236, 128), sig=2.0, step=.30, near=1., ss=2),
 'mid':  dict(f=obus, n=32, T=3.0, p=1.6, cel=(256, 256), col=8, seeds=[5, 11], amp=.8, size=1.9, near=.32, step=.10, sig=4.6, cut=.13, edge=.24, fade=(.05, .5), ss=2),
 'fuel': dict(f=combustible, n=36, T=6, p=1.5, cel=(341, 454), col=6, seeds=[4], amp=1.15, size=2.0, near=.4, step=.12, sig=4.2, fade=(.05, .5), ss=2),
 'puff': dict(f=nube, n=16, T=2.6, p=1.15, cel=(256, 256), col=8, seeds=[1, 2, 3, 4], amp=.42, size=1.15, near=.17, step=.05, sig=3.0, cut=.05, edge=.55, ss=2, rect=[0, None, 7.6]),
 'fire': dict(f=llama, n=32, T=1.6, p=1, cel=(192, 288), col=8, seeds=[2], amp=.28, size=.8, near=.12, step=.04, sig=1.2, cold=.55, warm=1.8, rect=[0, None, 6.6], glow=2.6),
}
def pasos(t): return 1/60 if t < .35 else 1/48 if t < 1.2 else 1/36 if t < 3.5 else 1/24
def sim(k, seed):
    o = FX[k]; s, src, a = o['f'](seed); w = o.get('warm', 0); ts = [w+t for t in tiempos(o['n'], o['T'], o['p'])]; ts[0] = max(ts[0], w+.02); t0 = time.time(); f = 8*60/o.get('hz', 480)*(1 if k == 'big' else .5)
    for i, t in enumerate(ts):
        if i > int(os.environ.get('HASTA', 99)): break
        while s.t < t-1e-6: a2 = {**a, 'stir': a['stir'](s.t)} if callable(a.get('stir')) else a; s.step(min(pasos(s.t)*(1 if k == 'big' else .7), t-s.t), src, **a2)
        s.save(f'{TMP}/{k}_{seed}_{i:02d}.npz')
        if i % 6 == 0 or i == len(ts)-1: print(f'{k}/{seed}: {i+1}/{len(ts)} · t={s.t:.2f} · {time.time()-t0:.0f} s · v={float(np.abs(s.w).max()):.0f}', flush=True)
def dibuja(k, seed, idx, esc=1, ss=1):
    o = FX[k]; w, h = [int(round(c*esc)) for c in o['cel']]; R = []
    for i in idx:
        st = np.load(f'{TMP}/{k}_{seed}_{i:02d}.npz'); t0 = time.time(); r = o.get('rect'); r = [r[0], (float(UP[2])*(3.3 if k == 'puff' else 2.75)), r[2]] if r else None
        im, mv, rect, gs = draw(st, w, h, o, r, ss); R.append((im, mv, rect, gs)); np.savez(f'{TMP}/{k}_{seed}_{i:02d}_d{"" if esc == 1 else "p"}.npz', im=im.astype(np.float16), mv=mv.astype(np.float16), rect=rect, gs=gs if gs is not None else 0)
        print(f'{k}/{seed} {i}: {time.time()-t0:.1f} s · {rect[2]:.0f} m', flush=True)
    return R
def sangra(c, a, n=6):
    """Extiende el color fuera de lo opaco para que el filtrado no meta borde negro."""
    w = np.clip(a, 1e-4, 1)[..., None]; o = c*w; s = w.copy()
    for q in (1.5, 4, 10, 24)[:n]: o += gaussian_filter(c*w, (q, q, 0))*.02; s += gaussian_filter(w, (q, q, 0))*.02
    return o/s
def monta(k):
    """Atlas de color (R cielo, G sol, B calor, A opacidad), atlas de movimiento (R, G velocidad; B tierra) y tabla."""
    o = FX[k]; w, h = o['cel']; n = o['n']; V = len(o['seeds']); C = o['col']; rows = math.ceil(n*V/C); q = 4 if k == 'big' else 2; mw, mh = w//q, h//q; at = np.zeros((rows*h, C*w, 4), np.uint8); mt = np.zeros((rows*mh, C*mw, 3), np.uint8); mt[..., :2] = 128; R = []; vm = []; sh = None
    for j, s in enumerate(o['seeds']):
        for i in range(n):
            d = np.load(f'{TMP}/{k}_{s}_{i:02d}_d.npz'); im, mv, rect = d['im'].astype(F), d['mv'].astype(F), d['rect']; a = np.clip(im[..., 3], 0, 1); c = im[..., :3]/np.maximum(a, 1e-3)[..., None]; c[..., 2] /= 3; c = np.sqrt(np.clip(sangra(c, a), 0, 1)); f = j*n+i; y, x = f//C, f % C
            e = np.minimum(1, np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None])/(h*.012)); a = a*e; cell = np.dstack([c, a]); at[y*h:(y+1)*h, x*w:(x+1)*w] = (np.clip(cell, 0, 1)*255+.5).astype(np.uint8)
            mv = sangra(mv, (np.abs(mv).sum(-1) > 1e-5)*np.maximum(a, .02)); mv = mv[:mh*q, :mw*q].reshape(mh, q, mw, q, 3).mean((1, 3)); m = max(.05, float(np.percentile(np.abs(mv[..., :2]), 99.7))); mt[y*mh:(y+1)*mh, x*mw:(x+1)*mw] = (np.clip(np.dstack([.5+.5*np.clip(mv[..., :2]/m, -1, 1), mv[..., 2]]), 0, 1)*255+.5).astype(np.uint8); R.append([round(float(v), 3) for v in rect]); vm.append(round(m, 3))
            if 'shadow' in o:
                if sh is None: nl, nw = d['gs'].shape; sh = np.zeros((rows*nl, C*nw), np.uint8)
                sh[y*nl:(y+1)*nl, x*nw:(x+1)*nw] = (gaussian_filter(d['gs'].astype(F), 1.2)*255).astype(np.uint8)
    Image.fromarray(at).save(f'{ASSETS}/fx_{k}.webp', quality=o.get('q', 84), alpha_quality=90, method=6, exact=True); Image.fromarray(mt).save(f'{ASSETS}/fx_{k}_m.webp', lossless=True, quality=60, method=6)
    if sh is not None: Image.fromarray(sh).convert('RGB').save(f'{ASSETS}/fx_{k}_s.webp', quality=80, method=6)
    T = tiempos(n, o['T'], o['p']); r = dict(cols=C, rows=rows, n=n, vars=V, T=[round(t, 4) for t in T], v=vm, asp=round(w/h, 4)); L = o.get('shadow')
    r['R'] = [[0, 0, o['rect'][2]]] if 'rect' in o else R
    if L: r['shadow'] = L[:3]
    print(k, at.shape, mt.shape, [os.path.getsize(f'{ASSETS}/fx_{k}{x}.webp')//1024 for x in ('', '_m')], 'KB', flush=True); return r
def salpicadura():
    """Tierra quemada lanzada en radios alrededor del cráter: cuatro variantes con alfa."""
    n = 512; r = np.random.default_rng(6); out = np.zeros((n*2, n*2, 4), np.uint8); c = (np.arange(n)+.5)/n*2-1; X, Y = np.meshgrid(c, c); D = np.hypot(X, Y); A = np.arctan2(Y, X)
    for q in range(4):
        ang = np.linspace(-np.pi, np.pi, 2049)[:-1]; ray = np.zeros(2048)
        for f, a in ((5, .10), (13, .16), (31, .20), (77, .16), (170, .10)): z = r.standard_normal(f); ray += a*np.interp((ang+np.pi)/(2*np.pi)*f, np.arange(f+1), np.append(z, z[0]))
        reach = .50+ray*.62; L = np.interp(A, ang, reach); no = sum(a*zoom(r.standard_normal((m+1, m+1)), n/(m+1), order=1)[:n, :n] for m, a in ((9, .10), (28, .12), (80, .13), (190, .13))); no = np.pad(no, [(0, n-no.shape[0]), (0, n-no.shape[1])], mode='edge'); a = np.clip((L-D)/.26+no*1.5, 0, 1)*np.clip((.98-D)/.08, 0, 1); a *= .92-.45*np.clip(D-.25, 0, 1); a = np.maximum(a, (r.random((n, n)) > .9985)*(D < .95)*.8); a = gaussian_filter(a, .7)
        g = np.clip(.5+no, 0, 1)[..., None]; col = np.array([.070, .058, .050])*(1-g)+np.array([.21, .17, .135])*g; y, x = q//2, q % 2; out[y*n:(y+1)*n, x*n:(x+1)*n] = (np.clip(np.dstack([col**(1/1.6), a]), 0, 1)*255).astype(np.uint8)
    Image.fromarray(out).save(f'{ASSETS}/fx_ejecta.webp', quality=84, method=6, exact=True)
if __name__ == '__main__':
    k, m = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
    if m == 'sim': [sim(k, s) for s in ([int(sys.argv[3])] if len(sys.argv) > 3 else FX[k]['seeds'])]
    elif m == 'mira':      # hoja de contacto: python efectos.py big mira 3,9,18 0.6 salida.png
        idx = [int(x) for x in sys.argv[3].split(',')]; R = [r for s in FX[k]['seeds'] for r in dibuja(k, s, idx, float(sys.argv[4]))]; Image.fromarray(np.concatenate([look(a, b) for a, b, _, _ in R], 1)).save(sys.argv[5])
    elif m == 'draw': q, n = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1); [dibuja(k, s, range(q, FX[k]['n'], n), 1, FX[k].get('ss', 1)) for s in FX[k]['seeds']]
    elif m == 'pack' or k == 'pack':      # python efectos.py big pack · python efectos.py pack
        L = list(FX) if k == 'pack' else [k]; P = os.path.join(AQ, '../../src/engine/fx_table.js'); cur = json.loads(open(P).read().split('export const FXT = ')[1].rstrip(';\n')) if os.path.exists(P) else {}
        for q in L: cur[q] = monta(q)
        open(P, 'w').write('// Generado por tools/fluidos/efectos.py: tiempos, encuadre en metros y velocidad máxima de cada fotograma.\nexport const FXT = '+json.dumps(cur, separators=(',', ':'))+';\n'); salpicadura()
