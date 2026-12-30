"""Monta el vídeo de todas las funciones y modos: escenas de funciones.cjs y del tráiler, un rótulo por función, narración y la música del juego, que baja cuando se habla.
Uso: python tools/video/monta_funciones.py escenas voces salida.mp4      RAPIDEZ=ultrafast ANCHO=640 para una prueba rápida."""
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); E, V, sal = sys.argv[1:4]; W = int(os.environ.get('ANCHO', 1920)); H, F, Z = W * 9 // 16, 30, W / 1920
# funciones.json: e escena, de segundo de entrada, s segundos, c capítulo, r rótulo, v frases [nombre, segundo], m capas de música desde aquí, arriba rótulo arriba, lista tarjeta de texto, banda hasta qué segundo lleva fondo oscuro el rótulo (menús)
GUION = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'funciones.json')))
def largo(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout)
FINAL = 5.0; fuente = os.path.join(os.path.dirname(os.path.abspath(sal)), 'barlow.ttf')
if not os.path.exists(fuente):
    from fontTools.ttLib import TTFont
    f = TTFont(f'{R}/assets/fonts/barlow-condensed-latin-700-normal.woff2'); f.flavor = None; f.save(fuente)
ent, fil, vs, au, voz, T, t, cap, sub, n0 = [], [], [], [], [], [], 0, None, [], 0
txt = lambda s: s.replace('\\', '').replace(':', '\\:').replace("'", '’').replace(',', '\\,')
for i, g in enumerate(GUION):
    n, a, d, r, vo = g['e'], g['de'], g['s'], g.get('r'), g.get('v', []); T.append(t); f = f'{E}/{n}.mp4'; L = largo(f); assert a + d <= L + 0.05, f'{n}: pide hasta {a + d:.2f} s y dura {L:.2f} s'
    ent += ['-ss', str(a), '-t', str(d), '-i', f]; q = f'[0:v]fps={F},scale={W}:{H}:flags=lanczos,setsar=1,settb=AVTB,setpts=PTS-STARTPTS'
    ap = lambda x, y: f"if(lt(t\\,{x})\\,0\\,if(lt(t\\,{x + .22})\\,(t-{x})/0.22\\,if(gt(t\\,{y})\\,max(0\\,({y + .22}-t)/0.22)\\,1)))"
    caja = lambda s, tam, x, y, col, alfa: f",drawtext=fontfile={fuente}:text='{txt(s)}':fontsize={tam * Z:.0f}:fontcolor={col}:shadowcolor=black@0.7:shadowx=0:shadowy={max(1, 4 * Z):.0f}:borderw={max(1, 3 * Z):.0f}:bordercolor=black@0.45:x={x}:y={y}:alpha='{alfa}'"
    if g.get('lista'): q += f',boxblur={max(1, 12 * Z):.0f}:2,eq=brightness=-0.22:saturation=0.7'
    if g.get('banda'): q += f",drawbox=x=0:y={850 * Z:.0f}:w=iw:h=ih:color=0x120c08@0.88:t=fill:enable='lt(t,{g['banda']})'"
    y = 60 if g.get('arriba') else 880; q += caja(g['c'], 40, f'{92 * Z:.0f}', f'{y * Z:.0f}', '0xff9a2e', ap(0.12, d - 0.25)) if g.get('c') else ''
    if r: q += caja(r, 74, f'{90 * Z:.0f}', f'{(y + 46) * Z:.0f}', '0xf7efdd', ap(0.12, d - 0.25))
    for k, s in enumerate(g.get('lista', [])): q += caja(s, 56, f'{(110 + k % 3 * 600) * Z:.0f}', f'{(330 + k // 3 * 105) * Z:.0f}', '0xf7efdd', ap(0.3 + k * 0.12, d - 0.25))
    if i == 0: q += f',fade=t=in:d=0.5'
    vs.append((['-ss', str(a), '-t', str(d), '-i', f], q + '[v]', d)); fil.append(f'[{i}:a]aresample=48000,volume={g.get("vol", 0.75)},afade=t=in:d=0.08,afade=t=out:st={d - 0.12}:d=0.12,adelay={int(T[i] * 1000)}:all=1[a{i}]'); au.append(f'[a{i}]')
    for k, at in vo: voz.append((k, t + at)); sub.append((t + at, largo(f'{V}/{k}.wav')))
    t += d
for (a, l), (b, _) in zip(sub, sub[1:]): assert b >= a + l - 0.02, f'dos frases a la vez en {b:.1f} s (faltan {a + l - b:.2f} s)'
total = t + FINAL; k = len(GUION); j = k + 2; ap = "min(1\\,max(0\\,(t-1.1)/0.4))"
ent += ['-f', 'lavfi', '-t', str(FINAL), '-i', f'color=0x120c08:s={W}x{H}:r={F}', '-loop', '1', '-t', str(FINAL), '-i', f'{R}/docs/steam/imagenes/biblioteca_logo.png']
vs.append((ent[-12:], f"[1:v]format=rgba,scale=iw*{Z}:-1,fade=t=in:st=0.15:d=0.35:alpha=1[lg];[0:v][lg]overlay=(W-w)/2:H*0.33:shortest=1,drawtext=fontfile={fuente}:text='En solitario o hasta ocho en cooperativo  ·  Windows, Mac y Linux':fontsize={58 * Z:.0f}:fontcolor=0xb9ae99:x=(w-text_w)/2:y=h*0.66:alpha='{ap}',fade=t=out:st={FINAL - 0.7}:d=0.7,setsar=1,settb=AVTB[v]", FINAL))
# música: las capas del juego dan vueltas; cada capítulo pide las suyas
CAPAS = {'m_base': 0.75, 'm_tema': 0.55, 'm_pulso': 0.7, 'm_asalto': 0.75}; mus = []; pide = [(T[i], g['m']) for i, g in enumerate(GUION) if g.get('m')] + [(t, '')]
for n, vol in CAPAS.items():
    e = '+'.join(f'between(t\\,{a:.2f}\\,{b:.2f})*min(1\\,min((t-{a:.2f})/0.8\\,({b:.2f}-t)/0.8+0.02))' for (a, m), (b, _) in zip(pide, pide[1:]) if n[2:] in m) or '0'
    ent += ['-stream_loop', '-1', '-t', str(total), '-i', f'{R}/assets/sfx/{n}.mp3']; fil.append(f"[{j}:a]aresample=48000,aformat=channel_layouts=stereo,volume='{vol * 0.75}*({e})':eval=frame[m{j}]"); mus.append(f'[m{j}]'); j += 1
vz = []
for n, a in voz: ent += ['-i', f'{V}/{n}.wav']; fil.append(f'[{j}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,loudnorm=I=-15:TP=-2:LRA=7,aresample=48000,asplit[y{j}][w{j}];[y{j}]adelay={int(a * 1000)}:all=1[z{j}];[w{j}]adelay={int(a * 1000) - 180}:all=1[k{j}]'); vz.append(f'[z{j}]'); j += 1
fil.append(''.join(vz) + f'amix=inputs={len(vz)}:normalize=0,apad,atrim=0:{total}[voz]')  # la llave que baja lo demás va 180 ms por delante, para que no se coma la primera sílaba
fil.append(''.join(vz).replace('[z', '[k') + f'amix=inputs={len(vz)}:normalize=0,apad,atrim=0:{total},asplit[ll1][ll2]')
fil.append(''.join(mus) + f'amix=inputs={len(mus)}:normalize=0,apad,atrim=0:{total}[mu0];[mu0][ll1]sidechaincompress=threshold=0.02:ratio=7:attack=20:release=450[mu]')
fil.append(''.join(au) + f'amix=inputs={len(au)}:normalize=0,apad,atrim=0:{total}[ju0];[ju0][ll2]sidechaincompress=threshold=0.015:ratio=9:attack=8:release=300[ju]')
ent += ['-i', f'{R}/assets/sfx/m_golpe.mp3']; fil.append(f'[{j}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(t * 1000)}:all=1[go]')
fil.append(f'[voz][mu][ju][go]amix=inputs=4:normalize=0,alimiter=limit=0.89,loudnorm=I=-15:TP=-1.2:LRA=11,aresample=48000,apad,atrim=0:{total}[a]')
# imagen: cada toma por su lado y luego se unen (todas abiertas a la vez en 1080p no caben en memoria)
D = sal + '.d'; shutil.rmtree(D, ignore_errors=True); os.makedirs(D); COD = ['-c:v', 'libx264', '-preset', os.environ.get('RAPIDEZ', 'medium'), '-crf', os.environ.get('CRF', '19'), '-pix_fmt', 'yuv420p', '-r', str(F)]
def toma(x): i, (e, q, d) = x; subprocess.run(['ffmpeg', '-v', 'error', '-y', *e, '-filter_complex', q, '-map', '[v]', '-an', '-frames:v', str(round(d * F)), *COD, '-threads', '2', '-video_track_timescale', '15360', f'{D}/{i:02}.mp4'], check=True)
with ThreadPoolExecutor(3) as P: list(P.map(toma, enumerate(vs)))
open(f'{D}/l.txt', 'w').write(''.join(f"file '{i:02}.mp4'\n" for i in range(len(vs))))
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ent, '-filter_complex_threads', '2', '-filter_complex', ';'.join(fil), '-map', '[a]', '-t', str(total), '-c:a', 'aac', '-b:a', '224k', '-ar', '48000', f'{D}/a.m4a'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{D}/l.txt', '-i', f'{D}/a.m4a', '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', sal], check=True); shutil.rmtree(D); print(round(total, 1), 's')
