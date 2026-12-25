"""Voces de la tropa, los pilotos, los conductores, los bandidos y los supervivientes, con un modelo de voz libre (VoxCPM2, Apache 2.0).
Primero se inventa cada voz a partir de su descripción (reparto.json, "voces") y después dice todas sus frases con el estilo que pide cada una.
Uso:  python tools/voces/tropa.py voces carpeta            una muestra por voz: carpeta/<letra>.wav
      python tools/voces/tropa.py frases carpeta salida    las frases que falten en la carpeta de salida
      python tools/voces/acaba.py radio assets/radio salida   recorta, iguala el volumen y guarda en mp3
Necesita voxcpm, torch y soundfile. Sin tarjeta gráfica tarda unos 12 s por frase. SEM=8 cambia la toma de las que se repitan."""
import json, os, sys, time
import soundfile as sf, torch
from voxcpm import VoxCPM
R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reparto.json'))); que, voces = sys.argv[1], sys.argv[2]; torch.set_num_threads(int(os.environ.get('H', '3')))
MUESTRA = 'Atención, base. Aquí la patrulla cinco, a doce kilómetros de la ciudad. Necesitamos gasolina, munición y un médico. Hacemos el trayecto despacio, por si acaso.'
m = VoxCPM.from_pretrained(os.environ.get('MODELO', 'openbmb/VoxCPM2'), load_denoiser=False, optimize=False)
def dice(sal, semilla, texto, **k):
    torch.manual_seed(semilla); t = time.time(); w = m.generate(text=texto, cfg_value=2.0, inference_timesteps=int(os.environ.get('PASOS', '8')), **k); sr = m.tts_model.sample_rate; sf.write(sal, w, sr); print(os.path.basename(sal), f'{len(w) / sr:.1f} s en {time.time() - t:.1f}', flush=True)
if que == 'voces':
    os.makedirs(voces, exist_ok=True)
    for k, d in R['voces'].items(): dice(f'{voces}/{k}.wav', 100, f'({d}){MUESTRA}')
else:
    sal = sys.argv[3]; os.makedirs(sal, exist_ok=True)
    for id, v, t, estilo in R['frases']:
        f = f'{sal}/{id}.wav'
        if not os.path.exists(f): dice(f, int(os.environ.get('SEM', '7')), (f'({estilo})' if estilo else '') + t, **({'reference_wav_path': f'{voces}/{v}.wav'} if v else {}))
