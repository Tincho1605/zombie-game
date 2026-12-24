"""Disparos del juego a partir de grabaciones reales de armas de fuego.
Origen: The Free Firearm Sound Library (CC0), grabada por Ben Jaszczak, Brian Nelson, Kevin Heras y Matthew Nanney.
        https://opengameart.org/content/the-free-firearm-sound-library
Uso: python -I armas.py "<carpeta>/Prepared SFX Library" assets/sfx [arma …]
Cada arma sale con varias tomas de cerca (rifle, rifle2…) y de lejos (rifle_l, rifle_l2…). La de cerca es el estampido seco con el eco real de la toma a media
distancia por debajo; la de lejos arranca en la detonación, con toda su cola. De lo que no hay grabación (ametralladora pesada, cañones, rotativos) se hace por capas:
disparos reales más graves y lentos, golpe de presión y, en los rotativos, una detonación por cada bala."""
import sys, subprocess, functools, numpy as np
from scipy.signal import butter, sosfilt, resample_poly
R = 48000
@functools.lru_cache(None)
def leer(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{ORI}/{p}.wav', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float).reshape(-1, 2)
def pasa(x, lo=0, hi=0, o=2):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=R, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'low', fs=R, output='sos'), x)
    return x
def env(x, w=.006): n = max(1, int(R * w)); return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))
@functools.lru_cache(None)
def golpes(p, sep=1.3):
    """Comienzo de cada disparo suelto de una toma, en muestras."""
    x = np.abs(leer(p)).max(1); u = x.max() * .3; r = []; i = 0
    while i < len(x):
        k = np.argmax(x[i:] > u)
        if x[i + k] <= u: break
        i += k; r.append(i); i += int(sep * R)
    return r
def coge(p, i, ch, dur, v=1., crac=True):
    """Disparo i del canal ch a velocidad v. Con crac=False se salta el chasquido supersónico y empieza en la detonación."""
    x = leer(p)[:, ch]; g = golpes(p); a = g[i % len(g)]
    if not crac:
        s = np.abs(x[a + int(.045 * R):a + int(.24 * R)]); a += int(.045 * R) + int(np.argmax(s > s.max() * .5))
    a = max(0, a - int(.0012 * R)); y = x[a:a + int(dur * v * R) + 400].copy(); y[:24] *= np.linspace(0, 1, 24)
    if v != 1: t = np.arange(0, len(y) - 1, v); y = np.interp(t, np.arange(len(y)), y)
    n = int(dur * R); y = y[:n] if len(y) >= n else np.r_[y, np.zeros(n - len(y))]; return pasa(y, 32)
def une(*L):
    n = max(len(x) for x, _ in L); y = np.zeros(n)
    for x, g in L: y[:len(x)] += x * g / (np.abs(x).max() or 1)
    return y
def grave(f0, f1, d, dur):
    t = np.arange(int(dur * R)) / R; ph = np.cumsum(f1 + (f0 - f1) * np.exp(-t * 14 / max(.3, d * 4))) * 2 * np.pi / R; return np.sin(ph) * np.exp(-t / d) * np.minimum(1, t / .002)
def aprieta(x, c=.3, w=.02):
    """Sube lo flojo (el cuerpo y la cola) sin tocar el golpe: así suena grande también a volumen normal."""
    e = env(x, w); e = np.maximum(e, e.max() * 10 ** (-46 / 20)); return x * (e / e.max()) ** -c
def acaba(x, k, fz, fin=.35):
    x = x / np.abs(x).max(); g = 1.; p = lambda y: env(y, .05).max()
    while g < 14 and p(np.tanh(x * g)) < fz: g *= 1.05
    x = np.tanh(x * g); x *= min(fz / p(x), .97 / np.abs(x).max()); n = int(len(x) * fin); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k' if '_l' in k else '112k', f'{SAL}/{k}.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(f'{k} {len(x) / R:.2f} s  fuerza {p(x):.2f}  apretado x{g:.1f}')
AR, AK, SK = ('AR-15/D_32P', 'AR-15/D_24P'), ('AK-47/C_28P', 'AK-47/C_31P'), ('SKS/U_14P', 'SKS/U_19P')
MO, TI, SP = ('Mosin Nagant/M_21P', 'Mosin Nagant/M_26P'), ('Tikka/W_29P', 'Tikka/W_24P'), ('1917/B_24P', '1917/B_16P')
AS, WA, SW = ('Arisaka/E_25P', 'Arisaka/E_18P'), ('Walther PPQ/X_39P', 'Walther PPQ/X_31P'), ('Smith & Wesson 642/V_27P', 'Smith & Wesson 642/V_22P')
NO, MS, WI = ('Nova/O_21P', 'Nova/O_17P'), ('Mossberg/N_30P', 'Mossberg/N_26P'), ('Model 12/K_22P', 'Model 12/K_17P')
MA, LE, SA = ('Marlin 336/I_22P', 'Marlin 336/I_17P'), ('Model 1894/L_23P', 'Model 1894/L_17P'), ('Savage 10 .300 Blackout/T_27P', 'Savage 10 .300 Blackout/T_17P')
CO = ('1911/A_42P', '1911/A_34P')
# arma: tomas de cerca (fuente, disparo, canal, velocidad), duración, eco debajo, golpe grave, fuerza · tomas de lejos (fuente, disparo, canal, velocidad, con chasquido), duración, fuerza
T = {
  'rifle': ([(AR, 0, 0, 1), (AR, 1, 1, 1.02), (AR, 0, 1, .97), (AR, 1, 0, .99)], .4, .24, .16, .29, [(AR, 0, 0, 1, 0), (AR, 1, 0, .98, 0), (AR, 1, 1, 1.03, 0)], 1.6, .3),
  'mg': ([(SA, 0, 0, 1.03), (AS, 0, 1, 1), (SA, 1, 1, 1), (AS, 1, 1, .97)], .34, .24, .24, .30, [(AS, 0, 0, 1, 0), (AS, 1, 1, .97, 0)], 1.5, .3),
  'sniper': ([(TI, 0, 1, 1), (SP, 0, 0, .98), (TI, 1, 1, .97)], 1.1, .6, .3, .46, [(TI, 0, 0, 1, 1), (SP, 1, 0, 1, 1)], 2.4, .36),
  'ak': ([(AK, 0, 0, 1), (AK, 1, 1, .98), (AK, 2, 0, 1.01), (AK, 3, 1, .97)], .4, .24, .2, .30, [(AK, 0, 1, 1, 0), (AK, 1, 1, .98, 0), (SK, 1, 0, 1, 0)], 1.7, .3),
  'pkm': ([(MO, 0, 0, 1), (SK, 1, 0, .95), (MO, 2, 1, .98), (SK, 3, 1, .97)], .34, .24, .24, .30, [(MO, 1, 0, 1, 0), (SK, 0, 1, .95, 0)], 1.6, .3),
  'svd': ([(MO, 1, 0, 1), (MO, 3, 1, .98), (MO, 0, 1, .96)], 1., .6, .28, .45, [(MO, 0, 1, 1, 1), (MO, 2, 0, .98, 1)], 2.3, .35),
  'pistola': ([(WA, 0, 0, 1), (WA, 1, 1, 1), (WA, 2, 0, .98), (CO, 0, 1, 1.03)], .42, .36, .12, .38, [(WA, 0, 0, 1, 1), (CO, 1, 1, 1, 0)], 1.3, .26),
  'revolver': ([(SW, 0, 0, .97), (SW, 1, 1, .95), (CO, 1, 0, .93)], .55, .45, .2, .42, [(SW, 0, 0, .96, 0), (SW, 1, 1, .95, 0)], 1.5, .3),
  'escopeta': ([(NO, 0, 0, 1), (MS, 1, 1, .97), (NO, 1, 1, .96)], .75, .55, .4, .48, [(NO, 0, 0, 1, 1), (MS, 0, 1, .97, 1)], 1.8, .34),
  'caza': ([(MA, 0, 0, 1), (LE, 0, 1, .97), (MA, 1, 1, .98), (LE, 1, 0, .95)], .9, .6, .3, .45, [(MA, 0, 0, 1, 0), (LE, 1, 1, .97, 0)], 2.0, .34)}
def sueltas(k):
    N, d, cola, sub, fz, L, dl, fl = T[k]
    for i, (f, s, c, v) in enumerate(N):
        a = coge(f[0], s, c, d, v); e = pasa(coge(f[1], s + i, 1 - c, d, v, False), 90); x = une((aprieta(une((a, 1), (pasa(e, 0, 7500), cola)), .1 if d < .42 else .18), 1), (grave(150, 52, .035, d), sub)); acaba(x, f'{k}{i + 1 if i else ""}', fz)
    for i, (f, s, c, v, cr) in enumerate(L):
        x = coge(f[1], s, c, dl, v, bool(cr)); x = une((pasa(x, 45, 6500, 1), 1), (pasa(x, 0, 320), .5)); acaba(aprieta(x, .3), f'{k}_l{i + 1 if i else ""}', fl, .5)
def gordo(cerca, lejos, v, d, sub):
    """Capas para calibres sin grabación: el estampido real a cámara lenta, otro sin frenar que pone el filo y la presión por debajo."""
    f, s, c = cerca; a = coge(f[0], s, c, d, v); b = coge(TI[0], s, 1, min(d, .5), .92); e = coge(lejos[1], s, 1 - c, d, v * .95, False); return une((aprieta(une((a, 1), (pasa(b, 1400), .4), (pasa(e, 40, 5200), .45)), .16), 1), (grave(*sub, d), .5))
def rota(cad, dur, k, v, suelto=.04):
    """Cañón rotativo: una detonación real por bala."""
    n = int((dur + .5) * R); y = np.zeros(n); g = np.random.default_rng(len(k) * 7 + int(cad)); b = [coge(f[0], s, c, .14, v) for f, s, c in ((AR, 0, 0), (TI, 0, 1), (AR, 1, 1), (AS, 0, 1), (NO, 0, 1))]; b = [x / np.abs(x).max() * np.exp(-np.arange(len(x)) / R / suelto) for x in b]
    for i in range(int(dur * cad)):
        a = int((i / cad + g.normal() * .0006) * R); a = max(0, a); x = b[g.integers(len(b))]; y[a:a + len(x)] += x * (.85 + g.random() * .3)
    return y
def lento(x, a): return np.interp(np.arange(0, len(x) - 1, a), np.arange(len(x)), x)
def especiales(k):
    if k == 'hmg':
        for i, c in enumerate([(SP, 0, 0), (TI, 1, 1), (SP, 1, 1)]): acaba(gordo(c, SP, .74, .5, (120, 46, .042)), f'hmg{i + 1 if i else ""}', .38)
        for i, s in enumerate((0, 1)): x = coge(SP[1], s, s, 2.1, .74, False); acaba(aprieta(une((pasa(x, 36, 4200, 1), 1), (pasa(x, 0, 220), .6)), .3), f'hmg_l{i + 1 if i else ""}', .34, .5)
    if k == 'dshk':
        for i, c in enumerate([(MO, 0, 0), (MO, 2, 1), (SP, 0, 1)]): acaba(gordo(c, MO, .7, .5, (112, 44, .045)), f'dshk{i + 1 if i else ""}', .37)
    if k == 'cannon':
        for i, c in enumerate([(WI, 0, 0), (NO, 1, 1), (WI, 1, 1)]): acaba(gordo(c, WI, .6, .85, (105, 40, .06)), f'cannon{i + 1 if i else ""}', .42)
        for i, s in enumerate((0, 1)): x = coge(WI[1], s, s, 2.4, .6, False); acaba(aprieta(une((pasa(x, 32, 3200, 1), 1), (pasa(x, 0, 180), .7)), .3), f'cannon_l{i + 1 if i else ""}', .36, .5)
    if k in ('tank', 'obus'):
        ob = k == 'obus'; v = .34 if ob else .4; d = 3. if ob else 2.4
        for i, c in enumerate([(WI, 0, 0), (MS, 1, 1)]):
            f, s, ch = c; a = coge(f[0], s, ch, 1.1, v); b = coge(SP[0], s, ch, .8, .62); e = coge(TI[1], s, ch, d, v * 1.15, False); g = np.random.default_rng(i); w = pasa(g.normal(size=int(d * R)), 30, 420); t = np.arange(len(w)) / R; w *= np.exp(-t * 2.6) * np.minimum(1, t / .015)
            acaba(une((aprieta(une((a, 1), (b, .7), (pasa(e, 30, 3000), .75), (w, .6)), .3), 1), (grave(95, 27 if ob else 31, .16 if ob else .12, d), .7)), f'{k}{i + 1 if i else ""}', .6, .5)
        if not ob:
            for i, s in enumerate((0, 1)): x = coge(TI[1], s, s, 3.6, .42, False); acaba(aprieta(une((pasa(x, 26, 1300, 1), 1), (pasa(x, 0, 130), .8)), .32), f'tank_l{i + 1 if i else ""}', .42, .6)
    if k == 'supp':  # con silenciador: sin filo, soplo corto y el cerrojo
        for i, (f, s, c) in enumerate([(SA, 0, 0), (SA, 1, 1), (AR, 0, 1)]):
            x = coge(f[0], s, c, .2, .95); x[:int(.0016 * R)] *= .12; x = pasa(x, 140, 2100); t = np.arange(len(x)) / R - .038; g = np.random.default_rng(i); q = pasa(g.normal(size=len(x)), 1700, 6200) * (np.where(t > 0, np.exp(-np.maximum(0, t) * 210), 0) + .6 * np.where(t > .021, np.exp(-np.maximum(0, t - .021) * 260), 0)); acaba(une((x * np.exp(-np.arange(len(x)) / R * 16), 1), (q, .2)), f'supp{i + 1 if i else ""}', .3, .4)
    if k == 'cram':
        for i in range(2): y = rota(75, .2, 'cr' + 'x' * i, 1.05, .02)[:int(.2 * R)]; y[:200] *= np.linspace(0, 1, 200); acaba(une((y, 1), (pasa(y, 0, 260), .5)), f'cram{i + 1 if i else ""}', .4, .3)
    if k == 'brrrt':
        y = rota(65, 1.15, 'br', .62, .045); y *= np.minimum(1, np.arange(len(y)) / R / .02); e = coge(TI[1], 0, 0, 2.9, .55, False); c = np.zeros(int(3.4 * R)); y = y / np.abs(y).max(); c[:len(y)] += y + pasa(y, 0, 240) * 1.2; a = int(1.05 * R); e = e / np.abs(e).max(); m = min(len(e), len(c) - a); c[a:a + m] += pasa(e, 30, 2600)[:m] * .9; acaba(aprieta(c, .2, .05), 'brrrt', .42, .45)
if __name__ == '__main__':
    ORI, SAL = sys.argv[1:3]
    for k in sys.argv[3:] or [*T, 'hmg', 'dshk', 'cannon', 'tank', 'obus', 'supp', 'cram', 'brrrt']: sueltas(k) if k in T else especiales(k)
