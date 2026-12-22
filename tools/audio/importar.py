"""Convierte los originales de ElevenLabs en los sonidos del juego.
Uso: python importar.py <carpeta con originales> assets/sfx
Voces: m.mp3 y m2.mp3 (Mando), c.mp3 (conductor), d.mp3 (bandido), a.mp3 y b.mp3 (soldados), con las frases en el orden de VOCES y una pausa larga entre ellas.
Efectos: <nombre>.mp3, uno por sonido."""
import sys, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
VOCES = {
  'm': 'intro0 wave0 wave1 wave2 cap0 cap1 satk0 satk1 slost0 nest0 nestlast0 tide0 hqhit0 hqlow0 win0 lose0 loaded0 air0 mortar0'.split(),
  'a': 'sel0 sel1 sel2 sel3 go0 go1 go2 go3 gar0 gar1 attack0 fire0 fire1 swarm0 swarm1 swarm2 down0 down1 big0 big1 big2 brute0 scream0 ready0'.split()}
VOCES['b'] = VOCES['a']
VOCES['m2'] = 'convoy0 convoy1 ambush0 ambush1 deliver0 clost0 short0 raid0 raid1 found0 camp0 campall0'.split()
VOCES['c'] = 'start0 start1 hit0 hit1 truck0 truck1 arrive0 thanks0'.split()
VOCES['d'] = 'loot0 loot1 seen0 seen1 burn0 alarm0 hurt0'.split()
# volumen percibido (pico de RMS en 50 ms) con el que está equilibrada la mezcla del juego
FUERZA = {'rifle': .4, 'mg': .42, 'hmg': .52, 'sniper': .42, 'cannon': .47, 'rocket': .5, 'flame': .24, 'horn': .36, 'wind': .22, 'horde': .26, 'm_battle': .29, 'nest_die': .36, 'scream': .31, 'scream2': .31, 'brute_die': .28}
# tramo útil en segundos: los disparos se solapan mucho y no deben dejar cola larga
TRAMO = {'rifle': (0, .42), 'mg': (0, .34), 'hmg': (0, .46), 'cannon': (0, .7), 'flame': (.16, .72)}
def leer(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def guardar(x, p, kbps): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', f'{kbps}k', p], input=x.astype(np.float32).tobytes(), check=True)
def filtro(x, lo, hi, o=3): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def nivel(x, w=.02): n = int(SR * w); return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))
def recorta(x, db=-42, antes=.004, cola=.05):
    e = nivel(x, .005); i = np.flatnonzero(e > e.max() * 10 ** (db / 20))
    a, b = max(0, i[0] - int(antes * SR)), min(len(x), i[-1] + int(cola * SR)); x = x[a:b].copy(); n = min(len(x) // 3, int(cola * SR)); x[-n:] *= np.linspace(1, 0, n); return x
def tramos(x, n):
    """Separa n frases por los n-1 silencios más largos y devuelve también el margen con el silencio siguiente."""
    e = nivel(x, .04); on = e > np.percentile(e, 95) * .045; i = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0])); ini, fin = i[::2], i[1::2]
    hueco = ini[1:] - fin[:-1]; orden = np.argsort(-hueco); corte = np.sort(orden[:n - 1]); r = np.split(np.arange(len(ini)), corte + 1)
    return [(ini[k[0]], fin[k[-1]]) for k in r], hueco[orden[n - 2]] / SR, (hueco[orden[n - 1]] / SR if len(orden) > n - 1 else 0)
def voz(x, quien):
    x = recorta(x, -38, .02, .08)
    if quien in 'mc':  # radio: banda estrecha, saturación, soplido y chasquidos de apertura y cierre
        y = filtro(x, 380, 3300); y = np.tanh(y / np.abs(y).max() * 3.2); r = np.random.default_rng(len(x)); t = lambda d: filtro(r.normal(size=int(d * SR)), 900, 3000)
        y += t(len(y) / SR + .01)[:len(y)] * .035; c = t(.045); c *= np.linspace(1, 0, len(c)); d = t(.09); d *= np.linspace(1, 0, len(d)); x = np.r_[c * .9, np.zeros(900), y, np.zeros(500), d * .8]
    else: x = filtro(x, 130, 9000, 2); x = np.tanh(x / np.abs(x).max() * 1.9)
    e = nivel(x); x = x * (.17 / np.sqrt(np.mean(x[e > e.max() * .1] ** 2))); return np.clip(x / max(1, np.abs(x).max() / .97), -1, 1)
def main(src, out):
    for w, nombres in VOCES.items():
        p = f'{src}/{w}.mp3'
        if not os.path.exists(p): continue
        x = leer(p); t, menor, mayor = tramos(x, len(nombres)); print(f'{w}: {len(x)/SR:.1f} s, corte más corto {menor:.2f} s, pausa interna más larga {mayor:.2f} s')
        for k, (a, b) in zip(nombres, t): y = voz(x[max(0, a - 1500):b + 2500], w[0]); guardar(y, f'{out}/v_{w[0]}_{k}.mp3', 64); print(f'  {k} {a/SR:.2f}-{b/SR:.2f}')
    for f in sorted(os.listdir(src)):
        k = f[:-4]
        if not f.endswith('.mp3') or k in VOCES: continue
        x = leer(f'{src}/{f}')
        if k in ('m_calm', 'm_battle'):  # funde el final con el principio para que el bucle no salte
            x = recorta(x, -50); n = 3 * SR; w = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(w) + x[-n:] * np.sqrt(1 - w); x = y
        elif k not in ('wind', 'horde'): x = recorta(x)
        x /= np.abs(x).max()
        if k.startswith('boom') or k in ('launch', 'collapse'):  # las explosiones piden cuerpo: satura hasta un volumen parecido al del original
            g = 1.
            while g < 6 and np.sqrt(np.mean(np.tanh(x[:SR] * g) ** 2)) < .3: g += .25
            x = np.tanh(x * g)
        if k in TRAMO: a, b = (int(t * SR) for t in TRAMO[k]); x = x[a:b].copy(); n = int(.012 * SR) if a else 1; x[:n] *= np.linspace(0, 1, n); n = len(x) // 2; x[-n:] *= np.linspace(1, 0, n) ** 1.5
        x *= .95 / np.abs(x).max()
        if k in FUERZA:
            p = lambda y: nivel(y, .05).max(); g = 1.
            while g < 9 and p(np.tanh(x * g)) < FUERZA[k]: g *= 1.06
            x = np.tanh(x * g) if g > 1 else x * FUERZA[k] / p(x)
            if np.abs(x).max() > .97: x *= .97 / np.abs(x).max()
        guardar(x, f'{out}/{k}.mp3', 96); print(f'{k} {len(x)/SR:.2f} s')
if __name__ == '__main__': main(*sys.argv[1:3])
