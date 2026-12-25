# Acabado común de las voces: recorta silencios, limpia graves, iguala el volumen y guarda en mp3.
# Uso: python tools/voces/acaba.py radio|limpia destino carpeta-o-wav [más carpetas…]
import sys, os, glob, subprocess, numpy as np, scipy.io.wavfile as wavfile
from scipy.signal import butter, sosfiltfilt, resample_poly
from concurrent.futures import ThreadPoolExecutor
db = lambda a: 20 * np.log10(a + 1e-9)
def lee(f):
    s, x = wavfile.read(f); t = x.dtype; x = x.astype(np.float64); x = x / 32768 if t == np.int16 else x / 2147483648 if t == np.int32 else x
    return s, (x.mean(1) if x.ndim > 1 else x)
def nivel(x, s, d=0.05):
    h = int(s * d); return np.array([db(np.sqrt(np.mean(x[i:i + h] ** 2))) for i in range(0, max(1, len(x) - h), h)])
def acaba(f, destino, modo):
    s, x = lee(f); q = 24000 if modo == 'radio' else 44100
    x = sosfiltfilt(butter(2, 75, 'high', fs=s, output='sos'), x)
    # silencio de los extremos: se deja un respiro para no cortar ataques ni finales
    e = nivel(x, s, 0.01); top = np.percentile(e, 95); on = np.flatnonzero(e > top - 38); h = int(s * 0.01); a = max(0, on[0] * h - int(s * 0.03)); b = min(len(x), (on[-1] + 1) * h + int(s * 0.09)); x = x[a:b]
    n = int(s * 0.012); x[:n] *= np.linspace(0, 1, n); n = int(s * 0.05); x[-n:] *= np.linspace(1, 0, n) ** 2
    if s != q: g = np.gcd(s, q); x = resample_poly(x, q // g, s // g)
    # compresión suave por tramos de 20 ms y volumen común (percentil 90 de la energía)
    meta = -14 if modo == 'radio' else -15.5; x *= 10 ** ((meta - np.percentile(nivel(x, q), 90)) / 20); h = int(q * 0.02); e = np.repeat(nivel(x, q, 0.02), h); e = np.pad(e, (0, max(0, len(x) - len(e))), 'edge')[:len(x)]
    k = np.maximum(0, e - (meta - 3)) * (0.42 if modo == 'radio' else 0.3); k = sosfiltfilt(butter(1, 12, fs=q, output='sos'), k); x *= 10 ** (-k / 20); x *= 10 ** ((meta - np.percentile(nivel(x, q), 90)) / 20)
    x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.34 * np.tanh((np.abs(x) - 0.6) / 0.34)), x)
    sal = os.path.join(destino, os.path.splitext(os.path.basename(f))[0] + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(q), '-ac', '1', '-i', '-', *(['-b:a', '48k'] if modo == 'radio' else ['-b:a', '96k']), sal], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), check=True); return len(x) / q
if __name__ == '__main__':
    modo, destino, L = sys.argv[1], sys.argv[2], [f for a in sys.argv[3:] for f in (sorted(glob.glob(a + '/*.wav')) if os.path.isdir(a) else [a])]; os.makedirs(destino, exist_ok=True)
    with ThreadPoolExecutor(2) as P: d = list(P.map(lambda f: acaba(f, destino, modo), L))
    print(len(d), 'voces,', round(sum(d)), 's')
