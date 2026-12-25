"""Monta los ambientes del juego con grabaciones reales libres (la lista de autores está en docs/CREDITOS.md).
Uso:  python tools/audio/ambiente.py carpeta_de_grabaciones assets/amb [nombre…]
La carpeta contiene bruto/ (Freesound CC0, <número>.flac), bsb/ (BigSoundBank CC0), nps/ (National Park Service) y oga/ (OpenGameArt CC0).
Cada lecho mezcla varias capas: si la grabación es mono, el lado derecho sale de otro tramo de la misma, y suena ancho sin artificios.
El bucle se cierra fundiendo la cola con el principio; el archivo lleva un margen de MAR segundos por cada lado para que la compresión no se note."""
import glob, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, tf2sos
SR, MAR, FUN = 48000, .1, 4.0
S, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
def busca(n):
    c = [f'{S}bruto/{n}.flac'] if n.isdigit() else sorted(glob.glob(S + n + '*')); c = [f for f in c if os.path.isfile(f)]
    if not c: sys.exit('falta ' + n)
    return next((f for f in c if f.endswith('.flac')), c[0])
def lee(n, a=0, d=None):
    f = busca(n); k = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.split(',')[0].strip() or 1); k = min(2, k)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-ss', str(a)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', str(k), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, k).T.astype(np.float64).copy()
def eq(x, f, g, q=.8):
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); return sosfilt(tf2sos([1 + al * A, -2 * np.cos(w), 1 - al * A], [1 + al / A, -2 * np.cos(w), 1 - al / A]), x)
def filtra(x, hp=0, lp=0, eqs=()):
    if hp: x = sosfilt(butter(2, hp, 'high', fs=SR, output='sos'), x)
    if lp: x = sosfilt(butter(2, lp, 'low', fs=SR, output='sos'), x)
    for q in eqs: x = eq(x, *q)
    return x
def pesa(x):  # sonoridad percibida, como en los medidores de radio
    y = sosfilt(butter(2, 60, 'high', fs=SR, output='sos'), eq(x, 3500, 4, .6)); return 10 * np.log10((y ** 2).sum(0).mean() + 1e-12) - .7
def une(L, x):  # alarga juntando trozos con fundido
    o = L[0]
    for q in L[1:]:
        k = min(x, o.shape[-1] // 3, q.shape[-1] // 3); r = np.linspace(0, np.pi / 2, k); o = np.concatenate([o[..., :-k], o[..., -k:] * np.cos(r) + q[..., :k] * np.sin(r), q[..., k:]], -1)
    return o
def largo(x, n, a, evita, azar):
    """n muestras seguidas desde el segundo a; si la grabación es corta, la repite cambiando el punto de entrada."""
    libre = [(0, x.shape[-1])]
    for p, q in evita: libre = [t for u, v in libre for t in ((u, min(v, int(p * SR))), (max(u, int(q * SR)), v)) if t[1] - t[0] > SR * 5]
    i = next((k for k, (u, v) in enumerate(libre) if v > a * SR), 0); T, s = [], 0
    while s < n + SR * 3:
        u, v = libre[i % len(libre)]; ini = max(u, int(a * SR)) if not T else u + int(azar.uniform(0, .25) * (v - u)); q = x[..., ini:v]
        if q.shape[-1] > SR * 2: T.append(q); s += q.shape[-1] - 2 * SR
        i += 1
    return une(T, 2 * SR)[..., :n]
def nivela(x, k):
    """Sujeta las rachas: acerca cada momento al nivel medio sin quitarle la vida. k = 0 nada, 1 plano."""
    h = SR // 10; e = np.sqrt((x ** 2).mean(0)[:x.shape[1] // h * h].reshape(-1, h).mean(1) + 1e-10); w = np.hanning(25); e = np.convolve(np.pad(e, 12, 'edge'), w / w.sum(), 'valid'); g = (np.median(e) / e) ** k
    return x * np.interp(np.arange(x.shape[1]), np.arange(len(g)) * h + h / 2, np.clip(g, .2, 4))
def capa(n, db, dur, a=0, b=None, hp=45, lp=0, eqs=(), ancho=1, calma=.5, evita=(), vel=1):
    azar = np.random.default_rng(len(n) + int(dur * 7) + int(a * 13)); N = int((dur + FUN) * SR * vel) + 9; x = lee(n)
    if len(x) == 1:
        b = a + x.shape[1] / SR * .5 if b is None else b; b = b % max(1, x.shape[1] / SR - 6); l, r = largo(x[0], N, a, evita, azar), largo(x[0], N, b, evita, azar); m = (l + r) / 2; x = np.stack([m + (l - m) * ancho, m + (r - m) * ancho])
    else: x = largo(x, N, a, evita, azar)
    if vel != 1: t = np.arange(int((dur + FUN) * SR)) * vel; x = np.stack([np.interp(t, np.arange(q.shape[0]), q) for q in x])
    x = nivela(filtra(x, hp, lp, eqs), calma); return x * 10 ** ((db - pesa(x)) / 20)
def lecho(n, dur, *capas, lufs=-24):
    x = sum(capa(c[0], c[1], dur, **(c[2] if len(c) > 2 else {})) for c in capas); D, X = int(dur * SR), int(FUN * SR); y = x[:, :D].copy(); r = np.linspace(0, np.pi / 2, X); y[:, :X] = x[:, :X] * np.sin(r) + x[:, D:D + X] * np.cos(r)
    y *= 10 ** ((lufs - pesa(y)) / 20); p = np.abs(y).max(); y = np.tanh(y / .95) * .95 if p > .9 else y; m = int(MAR * SR); graba(n, np.concatenate([y[:, -m:], y, y[:, :m]], 1), 'V5'); print(f'{n:12s} {dur:.0f} s  pico {20*np.log10(p):.1f} dB', flush=True)
def graba(n, x, q='V4'):
    os.makedirs(OUT, exist_ok=True); f = OUT + n + '.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', q[1:], '-map_metadata', '-1', f], input=np.clip(x, -1, 1).T.astype(np.float32).tobytes(), check=True)
def suelto(n, src, a, b, hp=60, lp=0, eqs=(), db=-20, sube=.15, baja=.8, vel=1):
    """Un detalle suelto: aparece y se va con fundido, en mono porque el juego lo coloca donde toque."""
    x = lee(src, a, (b - a))[:1] if b else lee(src, a)[:1]; x = filtra(x, hp, lp, eqs)[0]
    if vel != 1: x = np.interp(np.arange(int(len(x) / vel)) * vel, np.arange(len(x)), x)
    k, j = min(int(sube * SR), len(x) // 3), min(int(baja * SR), len(x) // 2); x[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2; x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    h = SR // 5; e = (x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1) if len(x) > h else np.array([(x ** 2).mean()]); x *= 10 ** ((db - 10 * np.log10(np.sort(e)[-max(1, len(e) // 4):].mean() + 1e-12)) / 20); p = np.abs(x).max(); x = np.tanh(x / .9) * .9 if p > .85 else x; graba(n, x[None], 'V5')
voz = [(0, 9.5), (39, 60)]  # charla de excursionistas en la grabación del mirador
LECHOS = {
    'desierto': lambda n: lecho(n, 44, ('172592', -24, dict(a=12, b=62, evita=voz, hp=70)), ('402710', -30, dict(a=6, hp=90, calma=.8)), ('565596', -36, dict(hp=220, calma=.7))),
    'desierto_n': lambda n: lecho(n, 40, ('166176', -27, dict(hp=300)), ('172592', -29, dict(a=62, b=12, evita=voz, hp=60, lp=1400)), ('376811', -38, dict(a=70, hp=1500, calma=.8)), lufs=-26),
    'nieve': lambda n: lecho(n, 48, ('473816', -24, dict(a=58, b=8, hp=60)), ('bsb/1714', -31, dict(a=30, hp=120, calma=.7)), ('261226', -33, dict(hp=90))),
    'nieve_n': lambda n: lecho(n, 48, ('160469', -25, dict(a=70, b=20, hp=70)), ('473816', -28, dict(a=16, b=70, hp=60, lp=2600)), ('400992', -40, dict(hp=300, calma=.9)), lufs=-25),
    'selva': lambda n: lecho(n, 50, ('148871', -25, dict(hp=180)), ('148870', -28, dict(a=6, b=36, hp=180, calma=.8)), ('177667', -30, dict(a=10, b=52, hp=200))),
    'selva_n': lambda n: lecho(n, 52, ('177677', -26, dict(a=30, b=95, hp=140)), ('615001', -27, dict(a=4, b=52, hp=140)), ('619553', -33, dict(a=10, b=66, hp=300))),
    'valle': lambda n: lecho(n, 52, ('bsb/0912', -25, dict(a=106, hp=120)), ('bsb/0097', -31, dict(a=0, hp=120, evita=[(56, 80)])), ('261226', -36, dict(a=40, hp=80))),
    'valle_n': lambda n: lecho(n, 46, ('bsb/1880', -26, dict(a=20, hp=250)), ('81723', -28, dict(a=50, b=95, hp=200)), ('383479', -36, dict(hp=120)), lufs=-26),
    'ciudad': lambda n: lecho(n, 46, ('591664', -25, dict(hp=50)), ('172592', -30, dict(a=62, b=12, evita=voz, hp=80, lp=2200)), ('392241', -31, dict(hp=70, calma=.6)), ('411557', -35, dict(a=14, b=64, hp=120, calma=.8))),
    'ciudad_n': lambda n: lecho(n, 46, ('113174', -26, dict(hp=45)), ('157280', -29, dict(a=8, b=52, hp=70, calma=.8)), ('591664', -32, dict(hp=60, lp=3000)), ('383479', -39, dict(a=20, hp=900)), lufs=-25),
    'bajo': lambda n: lecho(n, 50, ('530161', -27, dict(a=20, b=90, hp=32)), ('476317', -26, dict(a=30, b=100, hp=110, calma=.2)), ('bsb/2135', -36, dict(a=5, hp=250)), lufs=-29),
    'lluvia': lambda n: lecho(n, 40, ('bsb/1019', -24, dict(a=2, hp=90)), ('nps/yell-Thunderandbirds', -31, dict(a=62, b=100, hp=200, calma=.9)), lufs=-25),
    'lluvia_d': lambda n: lecho(n, 34, ('bsb/1289', -25, dict(a=4, hp=70)), ('bsb/1019', -31, dict(a=40, hp=60, lp=900)), lufs=-28),
    'ventisca': lambda n: lecho(n, 40, ('bsb/1716', -24, dict(a=40, hp=55)), ('160469', -27, dict(a=30, b=100, hp=120)), ('bsb/0153', -30, dict(a=60, hp=90)), lufs=-20),
    'fuego': lambda n: lecho(n, 30, ('nps/yell-YELLMapleFire20160814T08', -26, dict(a=6, hp=60)), ('513280', -27, dict(a=5, b=40, hp=250, calma=.4)), ('558967', -30, dict(hp=120)), lufs=-26),
}
if __name__ == '__main__':
    for n in sys.argv[3:] or LECHOS: LECHOS[n](n)
