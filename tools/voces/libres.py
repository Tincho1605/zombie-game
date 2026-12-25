"""Voces libres para la radio: genera con Piper las frases que no tengan ya una grabación en assets/radio/.
Uso:  node tools/voces/lista.mjs > frases.json
      python tools/voces/libres.py frases.json carpeta_modelos [salida] [códigos]
Necesita piper-tts, numpy y ffmpeg con rubberband. Modelos (huggingface.co/rhasspy/piper-voices): davefx (CC0), carlfm (dominio público),
ald (Unlicense) y sharvard (CC BY 3.0). Para poner otra voz a una frase basta con dejar su archivo, con el mismo nombre, en assets/radio/."""
import json, os, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
try: from piper_tts import PiperVoice, SynthesisConfig
except ImportError: from piper import PiperVoice, SynthesisConfig
SR = 22050
# código: (modelo, hablante, tamaño de la voz, tono aparte, ritmo). Tamaño >1: cuerpo más pequeño y voz más aguda.
REPARTO = {
    'm': ('sharvard', 1, .97, 0, .98), 'h': ('sharvard', 1, 1.07, 0, .97), 's': ('sharvard', 1, 1.03, 1.0, 1.02), 'V': ('sharvard', 1, .92, -.6, 1.06),
    'a': ('davefx', None, 1.02, 0, 1.0), 'u': ('davefx', None, .90, -1.0, 1.12), 'R': ('davefx', None, .95, .6, 1.04),
    'b': ('carlfm', None, .90, -.6, 1.02), 'p': ('carlfm', None, 1.0, 1.0, 1.10), 'I': ('carlfm', None, .93, 0, 1.0),
    't': ('ald', None, 1.04, .4, 1.02), 'c': ('ald', None, .97, 0, 1.05), 'd': ('carlfm', None, .95, -1.6, .96), 'D': ('sharvard', 0, .94, -.4, .97),
}
FICHA = {'davefx': 'es_ES-davefx-medium', 'carlfm': 'es_ES-carlfm-medium', 'ald': 'es_MX-ald-medium', 'sharvard': 'es_ES-sharvard-medium'}
def recorta(x):
    e = np.convolve(np.abs(x), np.ones(220)/220, 'same'); on = np.where(e > max(.004, e.max()*.015))[0]
    return x[max(0, on[0]-1300):on[-1]+2200] if len(on) else x
def dice(v, q, t):
    """Los gritos van más deprisa y con más variación; los puntos suspensivos, al revés."""
    _, h, tam, _, ritmo = REPARTO[q]; grito = '¡' in t; susurro = '…' in t; r = ritmo*tam*(.93 if grito else 1.06 if susurro else 1)
    c = SynthesisConfig(speaker_id=h, length_scale=r, noise_scale=.62 if grito else .50, noise_w_scale=.40 if grito else .333); return np.concatenate([np.concatenate([a.audio_float_array, np.zeros(int(SR*.10))]) for a in v.synthesize(t, c)])
def acaba(x, q, t, f):
    _, _, tam, tono, _ = REPARTO[q]; grito = '¡' in t; x = recorta(x); k = 2**((tono+(1.1 if grito else 0))/12)
    F = f'asetrate={int(SR*tam)},aresample={SR},rubberband=pitch={k:.4f}:formant=preserved,highpass=f=90,acompressor=threshold=-24dB:ratio={5 if grito else 3}:attack=4:release=90:makeup=2'
    y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', F, '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32)
    a = np.abs(y); r = np.sqrt((y[a > a.max()*.08]**2).mean()); y = np.tanh(y*(.25 if grito else .22)/r)*.95
    n = 330; y = y.copy(); y[:n] *= np.linspace(0, 1, n); y[-n*2:] *= np.linspace(1, 0, n*2)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '16000', '-b:a', '32k', '-map_metadata', '-1', f], input=y.astype(np.float32).tobytes(), check=True); return len(y)/SR
if __name__ == '__main__':
    fr = json.load(open(sys.argv[1])); M = sys.argv[2]; O = sys.argv[3] if len(sys.argv) > 3 else 'assets/radio'; solo = sys.argv[4] if len(sys.argv) > 4 else ''.join(REPARTO); os.makedirs(O, exist_ok=True); V = {}; tot = 0; P = []
    with ThreadPoolExecutor(3) as E:
        for i, (q, t) in fr.items():
            f = os.path.join(O, i+'.mp3')
            if q not in solo or os.path.exists(f): continue
            m = REPARTO[q][0]; V[m] = V.get(m) or PiperVoice.load(os.path.join(M, FICHA[m]+'.onnx')); np.random.seed(zlib.crc32(i.encode())); P.append(E.submit(acaba, dice(V[m], q, t), q, t, f))
        for p in P: tot += p.result()
    print(f'{len(P)} frases, {tot:.0f} s')
