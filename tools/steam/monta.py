"""Monta el tráiler de la tienda: escenas grabadas, rótulos, narrador y la música del juego por capas. H.264 + AAC, como pide Steam.
Uso: python tools/steam/monta.py escenas voces salida.mp4 [es|en]      escenas: llegan.mp4…; voces: wav del narrador (pro09, pro17, pro18). RAPIDEZ=ultrafast ANCHO=640 para una prueba rápida."""
import os, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); E, V, sal = sys.argv[1:4]; en = len(sys.argv) > 4 and sys.argv[4] == 'en'; W = int(os.environ.get('ANCHO', 1920)); H, F, Z = W * 9 // 16, 30, W / 1920
# escena, segundo de entrada, segundos, rótulo
GUION = [
  ('llegan', 0.3, 4.4, None), ('linea', 1.2, 3.4, ('AGUANTAD', 'HOLD THE LINE')), ('base', 0.5, 4.4, ('LEVANTAD UNA BASE', 'BUILD A BASE')), ('rapida', 0.4, 3.2, ('O UNA PARTIDA DE DIEZ MINUTOS', 'OR PLAY A TEN-MINUTE MATCH')),
  ('misil', 0.3, 2.6, None), ('misil', 6.2, 4.1, ('UN BOTÓN LO CAMBIA TODO', 'ONE BUTTON CHANGES EVERYTHING')), ('tren', 0.4, 4.2, ('ARMAD UN TREN', 'ARM A TRAIN')), ('ciudad', 0.3, 3.8, ('DEFENDED VUESTRA CIUDAD', 'DEFEND YOUR CITY')), ('caza', 1.5, 3.8, ('PEDID APOYO AÉREO', 'CALL IN AIR SUPPORT')), ('noche', 0.3, 3.6, None), ('grito', 0.2, 2.8, None)]
FINAL = 4.6; T = []; t = 0
for g in GUION: T.append(t); t += g[2]
total = t + FINAL; fuente = os.path.join(os.path.dirname(os.path.abspath(sal)), 'barlow.ttf')
if not os.path.exists(fuente):
    from fontTools.ttLib import TTFont
    f = TTFont(f'{R}/assets/fonts/barlow-condensed-latin-700-normal.woff2'); f.flavor = None; f.save(fuente)
ent, fil, vs, au = [], [], [], []
for i, (n, a, d, r) in enumerate(GUION):
    ent += ['-ss', str(a), '-t', str(d), '-i', f'{E}/{n}.mp4']; q = f'[{i}:v]fps={F},scale={W}:{H},setsar=1,settb=AVTB,setpts=PTS-STARTPTS'
    if r:
        s = r[1 if en else 0]; ap = f"if(lt(t\\,0.35)\\,0\\,if(lt(t\\,0.6)\\,(t-0.35)/0.25\\,if(gt(t\\,{d - 0.3})\\,max(0\\,({d}-t)/0.3)\\,1)))"
        q += f",drawtext=fontfile={fuente}:text='{s}':fontsize={104 * Z:.0f}:fontcolor=0xf7efdd:shadowcolor=black@0.75:shadowx=0:shadowy=5:borderw=3:bordercolor=black@0.35:x=(w-text_w)/2:y=h*0.70:alpha='{ap}'"
    fil.append(q + f'[v{i}]'); vs.append(f'[v{i}]'); fil.append(f'[{i}:a]aresample=48000,volume=0.9,afade=t=in:d=0.04,afade=t=out:st={d - 0.12}:d=0.12,adelay={int(T[i] * 1000)}:all=1[a{i}]'); au.append(f'[a{i}]')
k = len(GUION); lema = 'En solitario o hasta ocho en cooperativo  ·  Añádelo a tu lista de deseados' if not en else 'Solo or co-op for up to eight  ·  Wishlist it now'
ent += ['-f', 'lavfi', '-t', str(FINAL), '-i', f'color=0x120c08:s={W}x{H}:r={F}', '-loop', '1', '-t', str(FINAL), '-i', f'{R}/docs/steam/imagenes/biblioteca_logo.png']
fil.append(f"[{k + 1}:v]format=rgba,scale=iw*{Z}:-1,fade=t=in:st=0.15:d=0.35:alpha=1[lg];[{k}:v][lg]overlay=(W-w)/2:H*0.33:shortest=1,drawtext=fontfile={fuente}:text='{lema}':fontsize={62 * Z:.0f}:fontcolor=0xb9ae99:x=(w-text_w)/2:y=h*0.66:alpha='min(1\\,max(0\\,(t-1.1)/0.4))',fade=t=out:st={FINAL - 0.6}:d=0.6,setsar=1,settb=AVTB[vf]"); vs.append('[vf]'); fil.append(''.join(vs) + f'concat=n={len(vs)}:v=1:a=0,format=yuv420p[v]')
# música: las mismas capas del juego, sumadas con la tensión
j = k + 2; CAPAS = [('m_base', 0, 0.75), ('m_tema', 0, 0.55), ('m_pulso', T[1], 0.8), ('m_asalto', T[5] + 1.0, 0.85)]; corte = T[-1] + GUION[-1][2]
for n, a, g in CAPAS: ent += ['-i', f'{R}/assets/sfx/{n}.mp3']; fil.append(f"[{j}:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:st={a}:d={1.2 if a else 0.05},afade=t=out:st={corte - 0.1}:d=0.15,volume={g * 0.8}[a{j}]"); au.append(f'[a{j}]'); j += 1
ent += ['-i', f'{R}/assets/sfx/m_golpe.mp3']; fil.append(f'[{j}:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.1,adelay={int(corte * 1000)}:all=1[a{j}]'); au.append(f'[a{j}]'); j += 1
if not en:
    for n, a in [('pro09', 0.3), ('pro17', T[9] + 0.2), ('pro18', corte + 1.0)]: ent += ['-i', f'{V}/{n}.wav']; fil.append(f'[{j}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=70,volume=2.2,adelay={int(a * 1000)}:all=1[a{j}]'); au.append(f'[a{j}]'); j += 1
fil.append(''.join(au) + f'amix=inputs={len(au)}:normalize=0,alimiter=limit=0.89,loudnorm=I=-15:TP=-1.2:LRA=11,aresample=48000,apad,atrim=0:{total}[a]')
subprocess.run(['ffmpeg', '-v', 'error', '-stats', '-y', *ent, '-filter_complex', ';'.join(fil), '-map', '[v]', '-map', '[a]', '-t', str(total), '-c:v', 'libx264', '-preset', os.environ.get('RAPIDEZ', 'slow'), '-crf', '16', '-maxrate', '18M', '-bufsize', '30M', '-pix_fmt', 'yuv420p', '-r', str(F), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', sal], check=True); print(round(total, 1), 's')
