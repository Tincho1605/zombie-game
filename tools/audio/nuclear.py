"""Sonidos de la bomba nuclear: sirena antiaérea, estallido con su trueno larguísimo y contador Geiger.
El estallido se monta con las grabaciones que ya tiene el juego, bajadas de tono y repartidas en el tiempo; la sirena y el contador se calculan.
Uso: python nuclear.py carpeta_de_sonidos"""
import sys, subprocess, numpy as np
R = 44100; D = sys.argv[1]; rng = np.random.default_rng(7)
def lee(n): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout, np.float32).astype(float)
def tono(x, k): return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
def lp(x, f):
    X = np.fft.rfft(x); w = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(X / (1 + (w / f) ** 4) ** .5, len(x))
def hp(x, f):
    X = np.fft.rfft(x); w = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(X * (w / f) ** 2 / (1 + (w / f) ** 4) ** .5, len(x))
def guarda(n, x, pico=.89, q='5'):
    x = x / np.abs(x).max() * pico; k = int(.012 * R); x[-k:] *= np.linspace(1, 0, k)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', q, f'{D}/{n}.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(n, round(len(x) / R, 2), 's')
# --- sirena: dos platos perforados que cortan el aire a la vez; sube, aguanta y empieza a caer
T = 6.4; t = np.arange(int(T * R)) / R
f = 455 * (1 - np.exp(-t / .85)) * np.where(t > 4.2, np.exp(-(t - 4.2) / 3.4), 1) + 40
def plato(k, d): ph = 2 * np.pi * np.cumsum(f * k * (1 + .002 * np.sin(2 * np.pi * d * t))) / R; s = np.sin(ph); return np.tanh(2.6 * s) * .6 + .22 * np.sin(2 * ph + .4) + .12 * np.sin(3 * ph)
s = plato(1, 3.1) + .8 * plato(1.2, 2.3) + .05 * hp(rng.normal(size=len(t)), 900); s = lp(hp(s, 160), 2300) * np.minimum(1, t / .5) * np.minimum(1, (T - t) / 1.5)
e = s.copy()
for r, a in ((.19, .34), (.37, .26), (.61, .2), (.93, .13), (1.4, .08)): k = int(r * R); e[k:] += lp(s, 1100)[:-k] * a
guarda('sirena', e, .8)
# --- estallido: golpe seco, un hueco, el trueno que rueda y se aleja, y el aire que vuelve
L = int(15 * R); y = np.zeros(L)
def pon(x, a, g):
    i = int(a * R); m = min(len(x), L - i); y[i:i + m] += x[:m] / np.abs(x).max() * g
bh, q, ru, bo, co = lee('boom_huge'), lee('quake'), lee('rumble'), lee('boom'), lee('collapse')
pon(bh, 0, .9); pon(tono(bh, .5), .02, 1.); pon(tono(bo, .42), 0, .7); pon(tono(q, .55), .25, .8); pon(tono(bh, .34), .9, .75); pon(tono(ru, .5), 1.2, .6); pon(tono(co, .6), 2.2, .42); pon(tono(q, .4), 3.2, .5); pon(tono(ru, .4), 5., .4)
u = np.arange(L) / R; g = lp(rng.normal(size=L), 62); g /= np.abs(g).max(); y += g * 1.25 * np.minimum(1, u / .12) * np.exp(-u / 4.4) * (1 + .5 * np.sin(2 * np.pi * .43 * u + 1) * np.minimum(1, u / 2))
w = hp(lp(rng.normal(size=L), 700), 110); w /= np.abs(w).max(); y += w * .5 * np.exp(-((u - 2.1) / 1.0) ** 2); y += w * .34 * np.exp(-((u - 5.6) / 1.7) ** 2)
y = np.tanh(y * 1.35) * np.minimum(1, (15 - u) / 4.5); guarda('nuclear', y, .95, '4')
# --- contador Geiger: chasquidos sueltos, cada vez más juntos según la zona
for n, tasa in (('geiger', 26), ('geiger2', 34), ('geiger3', 20)):
    N = int(1.5 * R); x = np.zeros(N); a = 0.
    while True:
        a += rng.exponential(1 / tasa)
        if a > 1.44: break
        i = int(a * R); m = min(260, N - i); v = np.arange(m) / R; x[i:i + m] += (np.sin(2 * np.pi * 2600 * v) + .7 * np.sin(2 * np.pi * 4100 * v) + .6 * rng.normal(size=m)) * np.exp(-v * 1500) * rng.uniform(.6, 1)
    guarda(n, x, .7, '6')
