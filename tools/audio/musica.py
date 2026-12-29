# Música del juego: partitura propia (re menor, 92 pulsos, 24 compases) tocada con las muestras de orquesta VSCO 2 Community Edition (CC0).
# Todas las capas duran lo mismo y encajan entre sí; el juego sube y baja cada una según el peligro. La sala y las colas dan la vuelta al bucle: no hay corte.
# Uso: VSCO=<carpeta de la biblioteca> python -I tools/audio/musica.py <salida> [capa ...]
import os, re, sys, glob, random, subprocess, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
V = os.environ['VSCO']; SR = 44100; BPM = 92; T = 60 / BPM; COMP = 24; L = int(round(COMP * 4 * T * SR)); COLA = int(SR * .12)
NOTA = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}; azar = random.Random(7)
def midi(n): m = re.match(r'([A-G])([#b]?)(-?\d)', n); return NOTA[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def lee(p):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: x = resample_poly(x, SR // 100, r // 100, axis=0)
    e = np.abs(x).max(1); k = np.argmax(e > e.max() * .02); return x[max(0, k - 120):].astype(np.float32)
def tono(x):
    """Altura real de una toma: los nombres de cada carpeta cuentan las octavas a su manera."""
    a = x[int(.25 * SR):int(.25 * SR) + 16384].mean(1) if len(x) > SR * .7 else x[:16384].mean(1); a = a - a.mean(); n = len(a); F = np.fft.rfft(a * np.hanning(n), 2 * n); c = np.fft.irfft(np.abs(F) ** 2)[:n]; c = c / (c[0] + 1e-9) / (1 - np.arange(n) / n * .9)
    lo, hi = SR // 1400, min(n - 1, SR // 28); d = c[lo:hi]; u = .86 * d.max(); k = next((i for i in range(1, len(d) - 1) if d[i] > u and d[i] >= d[i - 1] and d[i] >= d[i + 1]), None); k = k + lo if k else np.nan; return 69 + 12 * np.log2(SR / k / 440)
class Voz:
    """Un instrumento con notas: para cada altura, la toma más cercana, por capa de fuerza."""
    def __init__(s, patron, fuerza):
        s.t = {}; F = [(p, re.search(r'_([A-G]#?\d)_', p)) for p in sorted(glob.glob(os.path.join(V, patron)))]; F = [(p, m[1]) for p, m in F if m and re.search(fuerza, p)]; dif = []
        for p, n in F: x = lee(p); s.t.setdefault(midi(n), []).append(x); dif.append(tono(x) - midi(n))
        for (p, n), q in zip(F, dif):  # tomas mal rotuladas o desafinadas
            e = (q - np.nanmedian(dif) + 6) % 12 - 6
            if abs(e) > .6 and len(s.t[midi(n)]) > 1: print('  fuera', os.path.basename(p), round(float(e), 2)); s.t[midi(n)].pop(sum(g == n for _, g in F[:F.index((p, n))]))
        o = 12 * round(float(np.nanmedian(dif)) / 12); s.t = {k + o: v for k, v in s.t.items()}; print(os.path.dirname(patron), len(F), 'tomas, octava', o // 12, '· afina', round(float(np.nanmedian(np.abs((np.array(dif) - o + 6) % 12 - 6))), 2))
    def da(s, m, dur, vol=1, ata=.01, sue=.25):
        k = min(s.t, key=lambda q: (abs(q - m), q)); x = azar.choice(s.t[k]); r = 2 ** ((m - k) / 12) * 2 ** (azar.uniform(-3, 3) / 1200); n = min(int((dur + sue) * SR), int((len(x) - 2) / r)); i = np.arange(n) * r; j = i.astype(int); f = (i - j)[:, None]; y = x[j] * (1 - f) + x[j + 1] * f
        e = np.ones(n); a = max(1, min(n, int(ata * SR))); e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2; q = min(n, int(sue * SR)); e[-q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2; return y * e[:, None] * vol
def golpes(*p): L = [lee(q) for a in p for q in sorted(glob.glob(os.path.join(V, a)))]; assert L, p; return L
class Pista:
    def __init__(s): s.b = np.zeros((L, 2), np.float32)
    def pon(s, x, beat, pan=0, hum=.008):
        i = int((beat * T + azar.uniform(-hum, hum)) * SR) % L; g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.41; x = x * g; k = 0
        while k < len(x): n = min(L - i, len(x) - k); s.b[i:i + n] += x[k:k + n]; k += n; i = 0
_ir = None
def sala(b, mojado=.3, seg=2.6, graves=140):
    """Convolución circular con una sala larga: la cola del final suena sobre el principio."""
    global _ir
    if _ir is None: g = np.random.default_rng(3); n = int(seg * SR); t = np.arange(n) / SR; r = g.standard_normal((n, 2)) * np.exp(-t * 6.9 / seg)[:, None]; r[:int(.018 * SR)] *= .1; r = sosfilt(butter(2, 5200, 'low', fs=SR, output='sos'), r, axis=0); r = sosfilt(butter(2, graves, 'high', fs=SR, output='sos'), r, axis=0); _ir = r / np.sqrt((r ** 2).sum(0))
    h = np.zeros((L, 2)); h[:len(_ir)] = _ir; return b + mojado * np.fft.irfft(np.fft.rfft(b, axis=0) * np.fft.rfft(h, axis=0), L, axis=0)
# ---------- la partitura ----------
AC = {'Dm': (2, 5, 9), 'Bb': (10, 2, 5), 'Gm': (7, 10, 2), 'A4': (9, 2, 4), 'A': (9, 1, 4), 'C': (0, 4, 7), 'F': (5, 9, 0), 'Eb': (3, 7, 10)}
PROG = 'Dm Dm Bb Bb Gm Gm A4 A  Dm C Bb F Gm Dm Eb A  Dm F C Gm Bb Dm A4 A'.split()
TEMA = [('D4', 3), ('E4', 1), ('F4', 2), ('E4', 1), ('D4', 1), ('Bb3', 3), ('C4', 1), ('D4', 4), ('G4', 3), ('F4', 1), ('D4', 2), ('Bb3', 2), ('A3', 2), ('D4', 2), ('C#4', 4),
        ('D4', 1.5), ('E4', .5), ('F4', 2), ('G4', 3), ('E4', 1), ('F4', 2), ('D4', 2), ('A4', 4), ('Bb4', 2), ('A4', 1), ('G4', 1), ('A4', 3), ('F4', 1), ('G4', 2), ('Eb4', 2), ('E4', 4),
        ('A4', 3), ('G4', 1), ('F4', 2), ('C5', 2), ('G4', 3), ('E4', 1), ('Bb4', 4), ('D5', 2), ('C5', 1), ('Bb4', 1), ('A4', 4), ('G4', 2), ('E4', 2), ('C#4', 4)]
def nota(pc, cerca): return min((pc + 12 * o for o in range(2, 9)), key=lambda q: abs(q - cerca))
def tramos():
    i = 0
    while i < COMP:
        j = i
        while j < COMP and PROG[j] == PROG[i] and j - i < 2: j += 1
        yield i * 4, (j - i) * 4, AC[PROG[i]]; i = j
def base():
    P = Pista(); cb = Voz('Strings/Solo Contrabass/SusVib/*.wav', '_v1_'); vc = Voz('Strings/Cello Section/susvib/*.wav', '_v1_'); va = Voz('Strings/Viola Section/susvib/*.wav', '_v1_'); vn = Voz('Strings/Violin Section/susVib/*.wav', '_v1'); pn = piano(1)
    for b, d, (r, t, q) in tramos():
        s = d * T; P.pon(cb.da(nota(r, 34), s, .55, .5, .9), b, .15); P.pon(vc.da(nota(r, 45), s, .5, .6, .9), b, .3); P.pon(vc.da(nota(q, 50), s, .4, .7, .9), b, .4); P.pon(va.da(nota(t, 57), s, .42, .8, 1), b, -.2)
        if b >= 32: P.pon(vn.da(nota(q, 69), s, .2, 1, 1.1), b, -.5)
        if 32 <= b < 64: P.pon(vn.da(nota(r, 74), s, .15, 1.2, 1.1), b, -.4)
    for c in range(COMP):  # el piano solo deja caer notas sueltas
        r, t, q = AC[PROG[c]]; F = [[(0, nota(r, 62), .5), (1.5, nota(q, 69), .34), (3, nota(t, 77), .28)], [(1, nota(t, 65), .32), (2.5, nota(q, 69), .26)], [(0, nota(r, 50), .45), (2, nota(t, 77), .3), (2.5, nota(q, 81), .24)], [(1.5, nota(q, 69), .26)]][c % 4]
        for o, m, v in F: P.pon(pn.da(m, 3.2, v * .8, .002, 1.2), c * 4 + o, .1, .02)
    for k, b in enumerate((0, 30, 62)): P.pon(golpes('Percussion/bassdrum_rub%d_v1.wav' % (k + 1))[0] * .35, b, -.3)
    P.pon(golpes('Percussion/gongHit_p.wav')[0] * .28, 0, .2); return sala(P.b, .42)
def piano(d):
    """El piano viene numerado de tono en tono; se mide dónde cae cada número."""
    s = Voz.__new__(Voz); s.t = {}
    for p in sorted(glob.glob(os.path.join(V, 'Keys/Upright Piano/Player_dyn%d_*.wav' % d))): s.t[int(p[-7:-4])] = [lee(p)]
    m, o = min(((np.nanstd(D), m, int(round(np.nanmedian(D)))) for m in (1, 2) for D in [[tono(v[0]) - m * k for k, v in s.t.items() if 10 < k < 32]]))[1:]; s.t = {m * k + o: v for k, v in s.t.items()}; print('piano', len(s.t), 'tomas de', min(s.t), 'a', max(s.t)); return s
def melodia(P, voz, vol, oct_=0, pan=-.3, leg=.12, ata=.05, desde=0, hasta=96):
    b = 0
    for n, d in TEMA:
        if desde <= b < hasta: P.pon(voz.da(midi(n) + 12 * oct_, d * T * .98 + leg, vol, ata, .3), b, pan)
        b += d
def tema():
    P = Pista(); hn = Voz('Brass/F Horn/sus/*.wav', '_v2_'); melodia(P, hn, .5); hp = Voz('Strings/Harp/*.wav', '_m[fp]'); vn = Voz('Strings/Violin Section/susVib/*.wav', '_v1')
    for c in range(COMP):
        r, t, q = AC[PROG[c]]; A = [nota(r, 50), nota(q, 57), nota(r, 62), nota(t, 65), nota(q, 69), nota(t, 65), nota(r, 62), nota(q, 57)]
        for k, m in enumerate(A): P.pon(hp.da(m, 1.6, .36 if k == 0 else .24, .001, .7), c * 4 + k / 2, .45, .012)
    melodia(P, vn, .2, 1, -.5, .3, .25, 64); return sala(P.b, .5)
def pulso():
    P = Pista(); vc = Voz('Strings/Cello Section/spic/*.wav', '_v1_'); cb = Voz('Strings/Solo Contrabass/Spic/*.wav', '_v1_'); va = Voz('Strings/Viola Section/spic/*.wav', '_v1_'); bd = golpes('Percussion/BDrumNewhit_v2_*.wav'); mano = golpes('VSCO 1 Percussion/drums/other/ethnic/giant/hand/*_hit_p*_*.wav'); tick = golpes('Percussion/Snare2-taps_v1_*.wav')
    for c in range(COMP):
        r, t, q = AC[PROG[c]]; R = nota(r, 40)
        for k in range(8):
            ac = k in (0, 3, 6); m = R + (12 if k in (5,) else 0) if not (k == 7 and c % 4 == 3) else nota(q, 45); P.pon(vc.da(m, .2, .75 if ac else .42, .002, .12), c * 4 + k / 2, .3)
            if ac: P.pon(cb.da(nota(r, 34), .25, .6, .002, .15), c * 4 + k / 2, .15)
            if c >= 8: P.pon(va.da(nota((r, q, t, q)[k % 4], 60), .16, .2, .002, .1), c * 4 + k / 2 + .25, -.25)
        for o, v in ((0, .8), (.62, .5)): P.pon(azar.choice(bd) * v, c * 4 + o, 0, .004)  # late un corazón
        if c % 2: P.pon(azar.choice(mano) * .5, c * 4 + 2.5, -.4)
        if c >= 16:
            for k in range(16): P.pon(azar.choice(tick) * (.14 if k % 4 else .24), c * 4 + k / 4, .5, .004)
    return sala(P.b, .26)
def asalto():
    P = Pista(); vn = Voz('Strings/Violin Section/Spic/*.wav', '_v2_'); va = Voz('Strings/Viola Section/spic/*.wav', '_v2_'); vc = Voz('Strings/Cello Section/spic/*.wav', '_v2_'); G = golpes('VSCO 1 Percussion/drums/other/ethnic/giant/mallet/*_f*_*.wav', 'VSCO 1 Percussion/drums/other/ethnic/giant/sticks/*_f*_*.wav'); g = golpes('VSCO 1 Percussion/drums/other/ethnic/giant/sticks/*_m[fp]_*.wav'); bd = golpes('Percussion/BDrumNewhit_v6_*.wav'); sn = golpes('Percussion/Snare2-HitSN_v5_*.wav'); sf_ = golpes('Percussion/Snare2-HitSN_v9_*.wav'); fan = golpes('Percussion/Snare2-HitSN_v1_*.wav'); cy = golpes('Percussion/susCymb1-hit_f*_*.wav'); cr = golpes('Percussion/susCymb1-cresc-Median_v1.wav')
    for c in range(COMP):
        r, t, q = AC[PROG[c]]; f = c % 8 == 7; B = c * 4
        for k in range(16):
            h = (r, r, q, r, t, r, q, r, r, q, t, q, r, t, q, t)[k]; v = .6 if k % 4 == 0 else .36 if k % 2 == 0 else .27; P.pon(vn.da(nota(h, 67 if c < 16 else 74), .12, v, .001, .08), B + k / 4, -.5, .005); P.pon(va.da(nota(h, 57), .12, v * .9, .001, .08), B + k / 4, -.15, .005)
            if k % 2 == 0: P.pon(vc.da(nota(r, 40), .16, .8 if k in (0, 6, 12) else .5, .001, .1), B + k / 4, .3)
        for o in ((0, 1.5, 3) if c % 2 == 0 else (0, .75, 1.5, 2.5, 3.5)): P.pon(azar.choice(G) * 1.0, B + o, 0, .004)
        for o in (.5, 1, 2, 2.25, 2.75, 3.25): P.pon(azar.choice(g) * .5, B + o, azar.choice((-.5, .5)), .006)
        P.pon(azar.choice(bd), B, 0, .003); P.pon(azar.choice(bd) * .7, B + 2.5, 0, .003)
        for o in (1, 3): P.pon(azar.choice(sn) * .5, B + o, .2, .004)
        if c % 4 == 3:
            for k in range(8): P.pon(azar.choice(fan if k < 5 else sn) * (.2 + k * .05), B + 2 + k / 4, .2, .004)
        if f: P.pon(cr[0] * .5, B + 4 - min(3.6, len(cr[0]) / SR * .8 / T), .4); P.pon(azar.choice(sf_) * .5, B + 3.5, .2)
        if c % 8 == 0: P.pon(cy[-1] * .5, B, .4)
    return sala(P.b, .22)
def gloria():
    P = Pista(); hn = Voz('Brass/F Horn/sus/*.wav', '_v[34]_'); tb = Voz('Brass/Tenor Trombone/sus/*.wav', '_v3_'); tu = Voz('Brass/Tuba/sus/*.wav', '_v2_'); vn = Voz('Strings/Violin Section/Trem/*.wav', '_v2'); vc = Voz('Strings/Cello Section/trem/*.wav', '_v[23]'); ti = golpes('Percussion/Timpani/Timpani[23]_Hit_v4_*.wav'); gg = golpes('Percussion/gongHit_f.wav')
    melodia(P, hn, .55, 0, -.35); melodia(P, hn, .4, 0, -.15, .1, .06)
    for b, d, (r, t, q) in tramos():
        s = d * T; P.pon(tu.da(nota(r, 38), min(s, 4 * T), .6, .04, .4), b, .1); P.pon(tb.da(nota(r, 50), min(s, 4 * T) * .9, .42, .03, .3), b, .35); P.pon(tb.da(nota(q, 57), min(s, 4 * T) * .9, .36, .03, .3), b, .45); P.pon(tb.da(nota(t, 53), min(s, 4 * T) * .9, .3, .03, .3), b, .25); P.pon(vn.da(nota(q, 76), s, .26, .15, .4), b, -.5); P.pon(vn.da(nota(t, 72), s, .22, .15, .4), b, -.55); P.pon(vc.da(nota(r, 50), s, .3, .1, .4), b, .3)
        if d == 8: P.pon(tu.da(nota(r, 38), 4 * T, .5, .04, .4), b + 4, .1); P.pon(tb.da(nota(r, 50), 3.4 * T, .36, .03, .3), b + 4, .35); P.pon(tb.da(nota(q, 57), 3.4 * T, .3, .03, .3), b + 4, .45)
        P.pon(azar.choice(ti) * .5, b, .1)
    P.pon(gg[0] * .45, 0, .2); P.pon(gg[0] * .3, 64, .2); return sala(P.b, .34)
def remate(k):
    """Cierres sueltos: golpe de entrada en combate, victoria y derrota."""
    global L; Lg = L; L = int((4.6 if k == 'm_golpe' else 9) * SR); P = Pista(); hn = Voz('Brass/F Horn/sus/*.wav', '_v3_'); tb = Voz('Brass/Tenor Trombone/sus/*.wav', '_v3_'); tu = Voz('Brass/Tuba/sus/*.wav', '_v2_'); G = golpes('VSCO 1 Percussion/drums/other/ethnic/giant/mallet/*_ff_*.wav'); bd = golpes('Percussion/BDrumNewhit_v7_*.wav')
    if k == 'm_golpe':
        for o in (0, .5, 1): P.pon(G[0] * 1.0, o, 0, 0); P.pon(bd[0], o, 0, 0)
        P.pon(golpes('Percussion/susCymb1-hit_fff_rr1.wav')[0] * .5, 1, .3, 0); P.pon(tu.da(38, 1.6, .7, .02, .8), 1, .1, 0); P.pon(tb.da(50, 1.4, .5, .02, .8), 1, .3, 0); P.pon(tb.da(51, 1.4, .34, .02, .8), 1, .4, 0)
    else:
        vn = Voz('Strings/Violin Section/susVib/*.wav', '_v2'); va = Voz('Strings/Viola Section/susvib/*.wav', '_v2_'); vc = Voz('Strings/Cello Section/susvib/*.wav', '_v3_' if k == 'win' else '_v1_'); ro = golpes('Percussion/Timpani/Rolls/Timpani3_Roll_v3_*.wav')
        F = [(0, 2, 'Bb'), (2, 2, 'C'), (4, 6, 'D')] if k == 'win' else [(0, 3, 'Gm'), (3, 3, 'Eb'), (6, 4.5, 'Dm')]; A2 = {**AC, 'D': (2, 6, 9)}; f = 1 if k == 'win' else .5
        for b, d, a in F:
            r, t, q = A2[a]; s = d * T; at = .08 if k == 'win' else .5
            for v, m, w, p in ((vc, nota(r, 45), .6, .3), (va, nota(t, 60), .5, -.2), (vn, nota(q, 69), .4, -.5), (vn, nota(r, 74), .4, -.4)): P.pon(v.da(m, s, w * f * 1.2, at, .8), b, p)
            P.pon(tu.da(nota(r, 38), s, .5 * f, .05, .8), b, .1)
            if k == 'win': P.pon(tb.da(nota(r, 50), s, .4, .04, .7), b, .35); P.pon(tb.da(nota(q, 57), s, .36, .04, .7), b, .4)
        for n, b, d in ([('D4', 0, 1), ('F4', 1, 1), ('G4', 2, 1.5), ('A4', 3.5, .5), ('D5', 4, 6)] if k == 'win' else [('D4', 0, 2), ('Bb3', 2, 1), ('G3', 3, 3), ('D3', 6, 4.5)]): P.pon(hn.da(midi(n), d * T, .6 if k == 'win' else .4, .05, .6), b, -.3)
        if k == 'win': P.pon(ro[0] * .5, 2, .1); P.pon(golpes('Percussion/susCymb1-hit_f_rr1.wav')[0] * .5, 4, .3, 0); P.pon(bd[0], 4, 0, 0)
        else: P.pon(golpes('Percussion/gongHit_p.wav')[0] * .5, 6, .2)
    b = P.b; n = int(2.6 * SR); b[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5; y = sala(b, .4); y[-n:] *= np.linspace(1, 0, n)[:, None]; L = Lg; return y
NIVEL = {'m_base': -23, 'm_tema': -23, 'm_pulso': -22, 'm_asalto': -20, 'm_gloria': -19, 'm_golpe': -15, 'win': -16, 'lose': -19}
def saca(n, y, d):
    r = 20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9); y = y * 10 ** ((NIVEL[n] - r) / 20); p = np.abs(y).max()
    if p > .9: y = np.where(np.abs(y) > .6, np.sign(y) * (.6 + .32 * np.tanh((np.abs(y) - .6) / .32)), y)
    if n.startswith('m_') and n != 'm_golpe': y = np.concatenate([y[-COLA:], y, y[:COLA * 2]])
    sf.write(f'{d}/{n}.wav', y, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/{n}.wav', '-b:a', '112k', f'{d}/{n}.mp3'], check=True); print(n, 'nivel', round(r, 1), 'pico', round(float(p), 2), 's', round(len(y) / SR, 3))
if __name__ == '__main__':
    d = sys.argv[1]; C = {'m_base': base, 'm_tema': tema, 'm_pulso': pulso, 'm_asalto': asalto, 'm_gloria': gloria, **{k: (lambda k=k: remate(k)) for k in ('m_golpe', 'win', 'lose')}}
    for n in sys.argv[2:] or C: saca(n, C[n](), d)
