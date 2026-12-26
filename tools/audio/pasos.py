"""Pisadas por terreno, caídas, recargas, aleteos y sonidos de radio, cortados de grabaciones reales libres (autores en docs/CREDITOS.md).
Uso:  python tools/audio/pasos.py carpeta_de_grabaciones assets/pasos [grupo…]
Son muchos y muy cortos: van en assets/pasos y build.mjs los junta en un solo archivo. La carpeta es la de ambiente.py; además lee bsb3/ (radios de BigSoundBank)."""
import sys
import numpy as np
ENT, SAL, solo = sys.argv[1], sys.argv[2].rstrip('/') + '/', sys.argv[3:]; sys.argv = ['ambiente.py', ENT, SAL]
import ambiente as A
SR = A.SR
def abre(src, a=0, d=None, hp=60, lp=0, eqs=()): return A.filtra(A.lee(src, a, d)[:1], hp, lp, eqs)[0]
def orilla(x, sube=.002, baja=.06):
    x = x.copy(); k, j = max(1, min(int(sube * SR), len(x) // 3)), max(1, min(int(baja * SR), len(x) // 2)); x[:k] *= np.linspace(0, 1, k); x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 1.5; return x
def fuerza(x, w=.05): h = int(w * SR); c = np.cumsum(np.pad(x ** 2, (h, 0))); return 10 * np.log10(((c[h:] - c[:-h]) / h).max() + 1e-12)
def guarda(n, x, db=-17, q='V6', techo=.95):
    x = x * 10 ** ((db - fuerza(x)) / 20); m = np.abs(x).max(); x = np.tanh(x / techo) * techo if m > techo else x; A.graba(n, x[None], q); return f'{n} {len(x) / SR:.2f}s'
def golpes(x, cerca=.16, umbral=.5):
    """Dónde empieza cada golpe y cuánto pega."""
    h = SR // 200; n = len(x) // h; e = 10 * np.log10((x[:n * h].reshape(n, h) ** 2).mean(1) + 1e-12); f, p = np.percentile(e, 20), np.percentile(e, 99.5); u, o, k = f + (p - f) * umbral, [], 0
    while k < n:
        if e[k] > u:
            i = k
            while i > 0 and e[i - 1] > f + (p - f) * .22 and k - i < 14: i -= 1
            j = min(n, k + int(cerca * 200)); o.append((i * h, e[k:j].max())); k = j
        else: k += 1
    return o
def limpia(q, pronto, cola):
    """El golpe llega enseguida y luego se apaga."""
    h = SR // 100; n = len(q) // h; e = 10 * np.log10((q[:n * h].reshape(n, h) ** 2).mean(1) + 1e-12); return e.argmax() * .01 < pronto and e[n * 2 // 3:].mean() < e.max() - cola - 6 and (cola < 12 or e[8:14].mean() < e.max() - 15)
def tomas(n, src, cuantas, dur=.32, a=0, d=None, db=-17, cerca=.3, umbral=.55, pronto=.12, cola=6, **f):
    """Las pisadas más típicas de una grabación larga: ni la más floja ni un tropezón, y con sitio libre detrás."""
    x = abre(src, a, d, **f); G = golpes(x, cerca, umbral); m = np.median([g[1] for g in G]); L = [(abs(g[1] - m), g[0]) for i, g in enumerate(G) if g[0] + dur * SR < len(x) and (i + 1 == len(G) or G[i + 1][0] - g[0] > dur * SR * .8) and limpia(x[g[0]:g[0] + int(dur * SR)], pronto, cola)]
    L = sorted(sorted(L)[:cuantas], key=lambda q: q[1]); print(' · '.join(guarda(f'{n}{i + 1 if i else ""}', orilla(x[p:p + int(dur * SR)], .001, dur * .45), db) for i, (_, p) in enumerate(L)), flush=True)
def trozo(n, src, a, b, db=-17, sube=.003, baja=.08, **f): print(guarda(n, orilla(abre(src, a, b - a, **f), sube, baja), db), flush=True)
def bucle(n, x, db=-24, fun=.8):
    X = int(fun * SR); D = (len(x) - X) // (SR // 2) * (SR // 2); y = x[:D].copy(); r = np.linspace(0, np.pi / 2, X); y[:X] = x[:X] * np.sin(r) + x[D:D + X] * np.cos(r); y *= 10 ** ((db - A.pesa(y[None])) / 20); y = np.tanh(y / .9) * .9; m = int(A.MAR * SR); A.graba(n, np.concatenate([y[-m:], y, y[:m]])[None], 'V6'); print(f'{n} bucle {D / SR:.1f}s', flush=True)
def radio(x): return np.tanh(2 * A.filtra(x[None], 380, 3000, ((1700, 5, .8),))[0] * 3) / 3
def murmullo(voces, dur, azar, lejos=1500):
    """Otras emisoras del puesto de mando, a lo lejos: se nota que alguien habla, pero no qué dice."""
    y = np.zeros(int(dur * SR)); t = 0
    while t < dur:
        v = radio(A.lee(voces[azar.integers(len(voces))])[0]); v = A.filtra(v[None], 300, lejos)[0]; v = v / (np.abs(v).max() + 1e-6) * 10 ** (azar.uniform(-14, 0) / 20); i = (int(t * SR) + np.arange(len(v))) % len(y); y[i] += v; t += len(v) / SR * azar.uniform(.45, 1.1) + azar.uniform(0, .8)
    return y
RUIDO = ((3230, -30, 12),)  # pitido fijo de aquel transmisor
def grupo_pasos():
    tomas('p_tierra', '452628', 5, .26, hp=70, pronto=.05); tomas('p_arena', '455062', 6, .3, hp=70, d=40); tomas('p_nieve', '175003', 6, .34, hp=60); tomas('p_hierba', '571939', 6, .4, hp=80, cerca=.4); tomas('p_barro', '611278', 5, .34, hp=70, pronto=.09); tomas('p_calle', '563968', 6, .2, hp=70, pronto=.05, cola=12)
def grupo_arrastra(): tomas('p_arrastra', '572646', 4, .42, hp=140, db=-19, cerca=.4)
def grupo_pesado():
    for i, (a, b) in enumerate([(6.65, 6.98), (7.35, 7.68), (24.15, 24.5)]): x = abre('88650', a, b - a, 32, 420); print(guarda(f'p_pesado{i + 1 if i else ""}', orilla(x, .002, .16), -14))
def grupo_cae():
    trozo('cae', '325270', .5, 1.5, -13, baja=.3, hp=45); trozo('cae2', '435504', 2.26, 2.95, -13, baja=.25, hp=45); trozo('cae3', '438311', 2.6, 3.25, -13, baja=.25, hp=45); trozo('cae4', '483248', 6.15, 6.85, -13, baja=.25, hp=45)
def grupo_ropa():
    trozo('tela', '493497', .06, .5, -22, baja=.15); trozo('tela2', '493435', .16, .78, -22, baja=.2); trozo('tela3', '447585', .2, .74, -22, baja=.2); trozo('tela4', '447585', 1.02, 1.6, -22, baja=.2)
def grupo_recarga():
    trozo('car_sale', '456195', .17, .5, -19, baja=.1, hp=120); trozo('car_sale2', '107800', .3, .55, -19, baja=.1, hp=120); trozo('car_entra', '427599', 1.98, 2.25, -15, baja=.1, hp=90); trozo('car_entra2', '456195', 2.32, 2.6, -16, baja=.1, hp=90); trozo('cerrojo', '427599', 3.36, 4.45, -13, baja=.12, hp=90); trozo('cerrojo2', '427599', 4.2, 4.5, -13, baja=.12, hp=90); trozo('cerrojo3', '107803', .6, 1.0, -14, baja=.14, hp=90)
def grupo_aves(): trozo('aleteo', '499570', .6, 4.6, -18, .04, 1.2, hp=250); trozo('aleteo2', '543114', .05, 2.2, -19, .03, .6, hp=250)
def grupo_radio():
    x = abre('bsb3/0591', hp=120, eqs=RUIDO); G = golpes(x, .1, .62); print([round(g[0] / SR, 2) for g in G])
    for i, a in enumerate([.225, 9.72, 14.97, 18.78]): print(guarda(f'r_abre{i + 1 if i else ""}', orilla(x[int(a * SR):int((a + .16) * SR)], .001, .09), -17))
    for i, a in enumerate([5.36, 8.76, 11.34, 17.9]): print(guarda(f'r_cierra{i + 1 if i else ""}', orilla(x[int(a * SR):int((a + .24) * SR)], .001, .06), -16))
    bucle('r_aire', abre('524204', .4, 4.7, 200), -25); m = abre('bsb3/0313', .05, 3.6, 150); n = abre('bsb3/0312', .4, 3.9, 150, 5200); bucle('r_malo', np.concatenate([m[:-SR // 5], m[-SR // 5:] * np.linspace(1, 0, SR // 5) + n[:SR // 5] * np.linspace(0, 1, SR // 5), n[SR // 5:]]), -24, .3)
    trozo('r_rafaga', 'bsb3/0313', .18, .46, -13, hp=150); trozo('r_rafaga2', 'bsb3/0313', .82, 1.32, -13, hp=150); trozo('r_rafaga3', 'bsb3/0312', 3.44, 4.2, -14, baja=.2, hp=150); trozo('r_sint', 'bsb3/2618', 5.2, 6.9, -19, .05, .3, hp=200, lp=5000); trozo('r_sint2', 'bsb3/2617', .3, 2.1, -19, .05, .3, hp=200, lp=5000); trozo('r_sint3', 'bsb3/2620', .6, 2.4, -19, .05, .3, hp=200, lp=5000)
def grupo_fondos():
    """Lo que se cuela por el micrófono de quien habla: el puesto de mando, el laboratorio, el viento de la patrulla."""
    import glob; V = [f[len(A.S):] for f in sorted(glob.glob(A.S + 'tropa/r_*.wav'))][::8][:60]; az = np.random.default_rng(3); g = A.capa('bsb2/0115' if glob.glob(A.S + 'bsb2/0115*') else '565597', -40, 14, hp=60, lp=900)[0][:int(14.8 * SR)]; y = murmullo(V, 14.8, az) * .10 + murmullo(V, 14.8, az, 900) * .10; bucle('f_puesto', y + g, -24)
    bucle('f_viento', A.capa('400992', -24, 10, hp=120, calma=.3)[0][:int(9.8 * SR)], -24)
if __name__ == '__main__':
    for q in solo or [k[6:] for k in list(globals()) if k.startswith('grupo_')]: globals()['grupo_' + q]()
