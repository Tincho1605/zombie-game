"""Caja que cae, tropa que se despliega y martillazos de obra, mezclados con las grabaciones libres (CC0) que ya lleva el juego en assets/pasos y assets/sfx.
Uso: python tools/audio/golpes.py salida"""
import os, subprocess, sys, numpy as np
from scipy.signal import butter, sosfilt, resample_poly
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets'); SR = 44100
def lee(p, vel=1.0): x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/{p}.mp3', '-ac', '1', '-ar', str(int(SR / vel)), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); return x / (np.abs(x).max() + 1e-9)
def banda(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def seca(x, d): return x * np.exp(-np.arange(len(x)) / SR / d)
def mezcla(dura, L, pico=0.8):
    o = np.zeros(int(dura * SR))
    for t, g, x in L: i = int(t * SR); x = x[:len(o) - i]; o[i:i + len(x)] += x * g
    n = int(0.08 * SR); o[-n:] *= np.linspace(1, 0, n) ** 2; return o * pico / np.abs(o).max()
sal = sys.argv[1]; os.makedirs(sal, exist_ok=True)
SON = {
  'crate': mezcla(0.65, [(0, 1.5, lee('sfx/thud', 0.82)), (0.012, 0.5, banda(lee('sfx/puerta', 0.9), 120, 2400)), (0.05, 0.35, lee('pasos/p_arena3', 0.8)), (0.16, 0.28, lee('pasos/tela2'))]),
  'garrison': mezcla(0.95, [(0, 0.8, lee('pasos/p_pesado', 1.05)), (0.05, 0.4, lee('pasos/tela')), (0.17, 0.7, lee('pasos/p_tierra2')), (0.33, 0.65, lee('pasos/p_pesado2', 1.08)), (0.45, 0.35, lee('pasos/tela3')), (0.5, 0.55, lee('pasos/p_tierra4')), (0.62, 0.22, lee('pasos/cerrojo2'))]),
  'build': mezcla(0.86, [(t, g * (0.55 if 'metal' in n else 1), seca(banda(lee('sfx/' + n, v), 160, 3800), 0.045)) for t, g, n, v in [(0, 0.9, 'imp_metal2', 0.62), (0.008, 0.6, 'thud2', 1.2), (0.3, 1, 'imp_metal', 0.6), (0.308, 0.6, 'thud', 1.25), (0.58, 0.85, 'imp_metal2', 0.65), (0.588, 0.5, 'thud3', 1.2)]]),
}
for n, x in SON.items(): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', f'{sal}/{n}.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(n, round(len(x) / SR, 2), 's')
