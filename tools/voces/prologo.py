"""Monta la narración del prólogo: coloca cada frase en su momento (los de PROLOGO en src/game/misiones.js) y avisa si alguna pisa a la siguiente.
Uso: python tools/voces/prologo.py carpeta-con-pro00.wav… salida.mp3"""
import os, re, subprocess, sys, numpy as np
from acaba import lee, nivel
from scipy.signal import butter, sosfiltfilt, resample_poly
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/game/misiones.js'); t = open(R, encoding='utf8').read(); t = t[t.index('export const PROLOGO ='):]; fin = float(re.search(r'PROLOGO_END = ([\d.]+)', t).group(1)); T = [float(x) for x in re.findall(r"\[([\d.]+), '", t[:t.index('PROLOGO_END')])]
Q = 44100; o = np.zeros(int((fin - 0.5) * Q)); mal = 0
for i, a in enumerate(T):
    s, x = lee(f'{sys.argv[1]}/pro{i:02d}.wav'); x = sosfiltfilt(butter(2, 65, 'high', fs=s, output='sos'), x); e = nivel(x, s, 0.01); on = np.flatnonzero(e > np.percentile(e, 95) - 38); h = int(s * 0.01); x = x[max(0, on[0] * h - int(s * 0.03)):(on[-1] + 1) * h + int(s * 0.12)]
    g = np.gcd(s, Q); x = resample_poly(x, Q // g, s // g); x *= 10 ** ((-15.5 - np.percentile(nivel(x, Q), 90)) / 20); n = int(0.06 * Q); x[-n:] *= np.linspace(1, 0, n); sig = T[i + 1] if i + 1 < len(T) else fin - 0.5; d = len(x) / Q
    if a + d > sig - 0.12: mal += 1; print(f'pro{i:02d}: dura {d:.2f} s y solo hay {sig - a:.2f}')
    k = int((a + 0.1) * Q); x = x[:len(o) - k]; o[k:k + len(x)] += x
o = np.where(np.abs(o) > 0.6, np.sign(o) * (0.6 + 0.34 * np.tanh((np.abs(o) - 0.6) / 0.34)), o)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(Q), '-ac', '1', '-i', '-', '-b:a', '112k', sys.argv[2]], input=(np.clip(o, -1, 1) * 32767).astype('<i2').tobytes(), check=True); print(len(T), 'frases,', mal, 'se pisan')
