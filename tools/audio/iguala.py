# Deja cada efecto al volumen que le toca: el de antes de cambiar las grabaciones, igual en todas sus tomas. Lo que no cabe en el archivo se da como ganancia para audio.js.
# Uso: python tools/audio/iguala.py medidas.json carpeta-de-fx destino   (medidas: { nombre: [dB de antes, dB de ahora] }, ventana más fuerte de 120 ms)
import sys, json, re, subprocess, numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
M, FX, SAL = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]; SR = 44100
# sitios donde se quiere otra cosa que lo de antes: motores más presentes al pasar cerca, golpes con el peso de una grabación
QUIERO = {'boom': -4.5, 'crumble': -9, 'collapse': -6.5, 'slam': -9, 'golpe': -10, 'gren': -7.5, 'engine': -11, 'engine_t': -10, 'cristal': -11, 'puerta': -12, 'crush': -12.5, 'imp_tierra': -16.5, 'imp_metal': -10.5, 'imp_muro': -19.5, 'thud': -15, 'dig': -12.5, 'growl': -11, 'z_die': -11, 'scream': -10, 'hurga': -14, 'martillo': -18, 'man_down': -13, 'eject': -11, 'launch': -6, 'latido': -17, 'drone': -13, 'prop': -11, 'bite': -15, 'squelch': -14.5, 'chop': -15.8}
base = lambda n: re.sub(r'(?<=[a-z_])\d$', '', n); G = {}
for n in M: G.setdefault(base(n), []).append(n)
fuera = {}
for b, L in G.items():
    meta = QUIERO.get(b, M[b][0] if b in M and M[b][0] is not None else M[L[0]][1]); X = {}
    for n in L:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{FX}/{n}.mp3', '-f', 'f32le', '-ar', str(SR), '-'], capture_output=True).stdout; ch = int(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels', '-of', 'csv=p=0', f'{FX}/{n}.mp3'], capture_output=True).stdout.split()[0]); x = np.frombuffer(r, np.float32).reshape(-1, ch).astype(float); p = 20 * np.log10(np.abs(x).max()); X[n] = (x, p, meta - M[n][1])
    falta = max(0, max(q + p - 4.5 for _, p, q in X.values()))  # hasta 4,5 dB de limitador; el resto, en el juego
    for n, (x, p, q) in X.items():
        x = x * 10 ** ((q - falta) / 20); k = np.abs(x).max(1); w = int(SR * .004); g = np.minimum(1, .93 / np.maximum(k, 1e-6)); g = uniform_filter1d(minimum_filter1d(g, 2 * w + 1), w); g = np.minimum(g, uniform_filter1d(g, int(SR * .03))) if g.min() < 1 else g; x = x * g[:, None]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', '-map_metadata', '-1', f'{SAL}/{n}.mp3'], input=np.clip(x, -1, 1).astype('<f4').tobytes(), check=True)
    if falta > .4: fuera[b] = round(10 ** (falta / 20), 2)
print(json.dumps(fuera))
