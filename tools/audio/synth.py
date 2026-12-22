"""Síntesis de todos los sonidos y la música del juego (numpy/scipy -> MP3). Uso: python synth.py [nombre...]"""
import numpy as np, os, sys, lameenc
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'sfx'); R = np.random.default_rng(3)
T = lambda d: np.arange(int(d*SR))/SR
noise = lambda d: R.standard_normal(int(d*SR))
def bp(x, lo, hi, o=2):
    n = SR/2; s = butter(o, [max(lo, 5)/n, min(hi, n*.97)/n], 'band', output='sos') if lo and hi else butter(o, (hi or lo)/n, 'low' if hi else 'high', output='sos'); return sosfilt(s, x)
def env(d, a=.002, k=8): t = T(d); return np.minimum(t/a, 1)*np.exp(-k*t)
def sweep(d, f0, f1, k=1.): t = T(d); f = f0*(f1/f0)**((t/d)**k); return np.sin(2*np.pi*np.cumsum(f)/SR)
def mix(*a):
    n = max(len(x)+int(o*SR) for x, o in a); y = np.zeros(n)
    for x, o in a: i = int(o*SR); y[i:i+len(x)] += x
    return y
sat = lambda x, g=2.: np.tanh(x*g)
def verb(x, d=1.2, w=.3, lo=200, hi=5000): ir = bp(noise(d), lo, hi)*np.exp(-5*T(d)/d); ir /= np.sqrt((ir**2).sum()); y = np.concatenate([x, np.zeros(len(ir))]); return y+w*fftconvolve(x, ir)[:len(y)]*.9 if len(x)+len(ir)-1 >= len(y) else y+w*np.pad(fftconvolve(x, ir), (0, len(y)-len(x)-len(ir)+1))
def voice(d, f, fm, rough=.3, br=.3):
    """Garganta: diente de sierra con aspereza y formantes."""
    t = T(d); f = np.interp(t, np.linspace(0, d, len(f)), f); j = np.cumsum(R.standard_normal(len(t)))/SR**.5; j -= bp(j, None, 3); ph = np.cumsum(f*(1+rough*.35*bp(noise(d), 18, 60)*2.2))/SR; s = 2*(ph % 1)-1+br*noise(d); y = sum(bp(s, a*.82, a*1.2)*g for a, g in fm); return sat(y*(1+rough*np.sin(2*np.pi*31*t)), 1.6)
def shot(d, body, crack, k, lo=70): return sat(mix((bp(noise(d), 700, 9000)*env(d, .0006, k*2.2)*crack, 0), (bp(noise(d), 120, 1500)*env(d, .001, k)*body, 0), (sweep(d*.6, lo*3, lo*.7)*env(d*.6, .001, k*1.1)*body*.9, 0)), 1.7)
def boom(d, deep, k, crackle=1.):
    rum = bp(noise(d), 22, 210)*env(d, .006, k)*3.2; low = sweep(min(d, 1.6), deep*2.4, deep*.55)*env(min(d, 1.6), .003, k*1.2)*1.5; cr = bp(noise(.5), 500, 7000)*env(.5, .001, 11)*.9
    deb = np.zeros(int(d*SR))
    for _ in range(int(60*crackle*d)): i = int((.15+R.random()**1.5*(d-.3))*SR); m = bp(noise(.05), 700, 4500)*env(.05, .001, 90)*R.random()*.30*(1-i/SR/d); deb[i:i+len(m)] += m[:len(deb)-i]
    return sat(mix((rum, 0), (low, 0), (cr, 0), (deb, 0)), 1.4)
def tone(f, d, k=5, h=(1, .4, .2, .1), a=.004): t = T(d); return sum(g*np.sin(2*np.pi*f*(i+1)*t) for i, g in enumerate(h))*env(d, a, k)
def brass(f, d, a=.12): t = T(d); e = np.minimum(t/a, 1)*np.minimum((d-t)/.35, 1).clip(0); s = sum(np.sin(2*np.pi*f*n*t*(1+.0015*np.sin(2*np.pi*5*t))+n)/n for n in range(1, 14)); return bp(s, None, 380+0*f+1700)*e
S = {}
def snd(f): S[f.__name__] = f; return f
@snd
def rifle(): return shot(.28, 1, .9, 24)
@snd
def mg(): return shot(.24, 1.2, .8, 26, 60)
@snd
def hmg(): return shot(.34, 1.6, .9, 18, 46)
@snd
def sniper(): return verb(shot(.5, 1.5, 1.3, 13, 50), 1.1, .5)
@snd
def cannon(): return verb(shot(.5, 2, .8, 12, 40), .6, .25)
@snd
def flame(): d = .5; return bp(noise(d), 160, 1900)*np.sin(np.pi*T(d)/d)**.6*(1+.5*bp(noise(d), 5, 25)*3)
@snd
def rocket(): d = 1.3; t = T(d); return sat(mix((bp(noise(d), 300, 5200)*np.minimum(t/.03, 1)*np.exp(-2.8*t), 0), (sweep(.3, 190, 55)*env(.3, .002, 9), 0)), 1.8)
@snd
def launch(): d = 5; t = T(d); return sat(mix((bp(noise(d), 35, 420)*np.minimum(t/.25, 1)*np.exp(-.55*t)*3, 0), (bp(noise(d), 500, 5000)*np.minimum(t/.12, 1)*np.exp(-.85*t)*.8, 0), (boom(1.2, 48, 4), 0)), 1.5)
@snd
def boom_(): return verb(boom(1.9, 52, 3.6), 1.2, .3, 80, 2500)
@snd
def boom_huge(): return verb(mix((boom(6.5, 34, .85, 1.6)*1.3, 0), (boom(2.4, 60, 3), 0), (bp(noise(6), 18, 90)*np.sin(np.pi*T(6)/6)*2.4, .4)), 2.6, .4, 60, 1800)
@snd
def pop(): return boom(.6, 80, 9, .3)
@snd
def whistle(): d = .85; t = T(d); return (sweep(d, 2300, 850, .9)*.6+bp(noise(d), 900, 2600)*.35)*np.minimum(t/.3, 1)*.6
@snd
def incoming(): d = 1.05; t = T(d); return (bp(noise(d), 200, 3000)*1.4+sweep(d, 1500, 300)*.5)*(t/d)**2.2
@snd
def jet(): d = 5.5; t = T(d); e = np.exp(-((t-2.9)/.95)**2); return sat(bp(noise(d), 60, 900)*e*2.4+bp(noise(d), 1200, 6500)*np.exp(-((t-2.6)/.7)**2)*.8+sweep(d, 900, 330)*e*.15, 1.3)
@snd
def mortar(): return verb(mix(*[(shot(.4, 1.6, .25, 15, 42)*.8, i*.22) for i in range(4)]), .8, .3)
@snd
def gas(): d = 1.5; return bp(noise(d), 1800, 7500)*env(d, .02, 2.6)
@snd
def z_die(): return voice(.8, [190, 230, 120, 80], [(480, 1), (1150, .5), (2300, .2)], .8, .4)*env(.8, .02, 3)
@snd
def growl(): return voice(1.2, [75, 105, 92, 66], [(420, 1), (980, .55), (2100, .2)], .9, .35)*np.sin(np.pi*T(1.2)/1.2)**.7
@snd
def scream(): d = 1.9; return verb(voice(d, [380, 900, 1150, 980, 420], [(1000, 1), (1900, .9), (3300, .6)], .6, .5)*np.sin(np.pi*(T(d)/d)**.6)**.5, 1.6, .55)
@snd
def brute_die(): return verb(voice(1.7, [95, 120, 75, 45], [(280, 1), (700, .6), (1500, .2)], .9, .3)*env(1.7, .03, 1.4), .8, .3)
@snd
def bite(): return mix((bp(noise(.09), 900, 4000)*env(.09, .002, 45), 0), (bp(noise(.16), 250, 1700)*env(.16, .004, 26), .05))
@snd
def slam(): return boom(.8, 58, 7, .5)
@snd
def thud(): return bp(noise(.22), 60, 520)*env(.22, .002, 20)*2
@snd
def crumble(): return boom(1.1, 60, 5, 3)*.8
@snd
def collapse(): d = 4.5; return verb(mix((boom(d, 38, 1., 5), .1), (bp(noise(d), 200, 2400)*np.sin(np.pi*(T(d)/d)**.4)*.7, 0)), 1.5, .3)
@snd
def nest_die(): return verb(mix((voice(3, [130, 210, 160, 90, 38], [(300, 1), (800, .8), (1900, .4)], 1, .4)*env(3, .05, .8), 0), (boom(4, 36, 1.2, 2), .5)), 2, .5)
@snd
def man_down(): return voice(.45, [210, 250, 150], [(620, 1), (1250, .7), (2600, .25)], .25, .25)*env(.45, .01, 6)*.8
@snd
def engine(): d = .75; t = T(d); return sat(sum(np.sin(2*np.pi*f*t+f)*g for f, g in ((44, 1), (66, .7), (88, .6), (133, .4)))+bp(noise(d), 60, 480)*.8, 1.4)*np.sin(np.pi*t/d)**.6
@snd
def crush(): return mix((bp(noise(.16), 200, 2300)*env(.16, .001, 26), 0), (sweep(.2, 150, 50)*env(.2, .002, 15), 0))
@snd
def alarm(): return verb(mix(*[(sat(np.sin(2*np.pi*np.cumsum(620+260*np.sin(2*np.pi*1.1*T(.9)-1.5))/SR), 2)*np.minimum(1, T(.9)/.05)*.5, i*.9) for i in range(3)]), 1, .4)
@snd
def servo(): d = 1.1; t = T(d); return bp(sat(np.sin(2*np.pi*(180+90*t)*t), 3), 150, 1500)*np.sin(np.pi*t/d)**.4*.5
@snd
def horn(): return verb(mix((brass(73.4, 2.6), 0), (brass(110, 2.6), .02), (brass(77.8, 2.3), 1.3), (bp(noise(3), 30, 120)*np.sin(np.pi*T(3)/3)*1.4, 0)), 2, .5)
@snd
def warn(): return mix(*[(tone(f, .22, 9, (1, .5, .35)), i*.13) for i, f in enumerate((740, 587, 740, 587))])
@snd
def ready(): return mix((bp(noise(.07), 900, 3200)*.4, 0), (tone(523, .16, 14), .06), (tone(784, .26, 10), .15), (bp(noise(.05), 900, 3200)*.3, .36))
@snd
def rank(): return mix(*[(tone(f, .5, 6), i*.08) for i, f in enumerate((587, 740, 880, 1175))])
@snd
def capture(): return verb(mix((brass(146.8, .5, .03), 0), (brass(220, .5, .03), .22), (brass(293.7, 1.4, .04), .44), (brass(370, 1.4, .04), .44), (boom(1, 55, 5, 0)*.6, .44)), 1.4, .4)
@snd
def card(): return verb(mix((bp(noise(.2), 1500, 8000)*env(.2, .01, 16)*.5, 0), (tone(440, .8, 5), .05), (tone(660, .8, 5), .12), (tone(988, 1, 4), .19)), 1, .35)
@snd
def level(): return verb(mix(*[(tone(f, 1, 3.4, (1, .5, .3, .2)), i*.075) for i, f in enumerate((294, 440, 587, 740, 880))]), 1.6, .5)
@snd
def click(): return mix((bp(noise(.03), 1200, 6000)*env(.03, .0005, 130), 0), (tone(320, .06, 50), 0))
@snd
def select(): return mix((bp(noise(.05), 1000, 3400)*env(.05, .002, 50)*.8, 0), (tone(620, .07, 40)*.5, .02))
@snd
def order(): return mix((bp(noise(.06), 1000, 3400)*env(.06, .002, 40), 0), (tone(480, .07, 38)*.5, .02), (tone(720, .1, 30)*.5, .08))
@snd
def deny(): return mix((tone(196, .13, 14, (1, .7, .5, .4)), 0), (tone(155, .2, 12, (1, .7, .5, .4)), .1))
@snd
def tick(): return mix((tone(880, .2, 14), 0), (tone(1319, .4, 9), .08))
@snd
def crate(): return mix((bp(noise(.14), 150, 1400)*env(.14, .001, 26)*1.4, 0), (tone(659, .3, 9)*.6, .07), (tone(988, .4, 8)*.6, .14))
@snd
def build(): return mix(*[(bp(noise(.12), 300, 3600)*env(.12, .001, 36)+tone(210+40*i, .12, 40)*.6, i*.14) for i in range(4)])
@snd
def garrison(): return mix((boom(.3, 90, 16, 0)*.7, 0), *[(bp(noise(.08), 200, 1500)*env(.08, .002, 40)*.8, .12+i*.12) for i in range(4)])
@snd
def win(): return verb(mix(*[(brass(f, 2.6, .05), o) for f, o in ((146.8, 0), (220, 0), (293.7, .5), (370, .5), (440, 1), (587.3, 1.5), (293.7, 1.5), (146.8, 1.5))]), 2, .5)
@snd
def lose(): return verb(mix(*[(brass(f, 3, .2), o) for f, o in ((146.8, 0), (174.6, 0), (138.6, 1.1), (164.8, 1.1), (110, 2.2), (73.4, 2.2))]), 2.4, .6)
# ---------- música y ambiente en bucle ----------
def loop(y, n): y = np.pad(y, (0, max(0, 2*n-len(y))))[:2*n]; return y[:n]+y[n:]
def pad(f, d): t = T(d); return bp(sum(np.sin(2*np.pi*f*m*(1+dt)*t+m*3)/m**1.25 for m in range(1, 9) for dt in (-.0028, 0, .0031)), None, 850)*np.minimum(t/1.6, 1)*np.minimum((d-t)/1.6, 1).clip(0)
def drum(f=52, d=.9, k=7): return sat(sweep(d, f*2.3, f)*env(d, .002, k)*1.5+bp(noise(d), 90, 700)*env(d, .001, k*3)*.7, 1.6)
@snd
def m_calm():
    B = 60/72; n = int(32*B*SR); P = [(73.4, 110, 174.6), (73.4, 116.5, 146.8), (65.4, 98, 155.6), (55, 110, 138.6)]; Q = [(pad(f, 8*B+1.8)*.32, i*8*B) for i, c in enumerate(P) for f in c]
    mel = [(293.7, 2), (349.2, 5), (329.6, 6.5), (293.7, 10), (233.1, 13), (311.1, 18), (261.6, 21), (220, 25), (277.2, 28)]; Q += [(verb(tone(f, 2.4, 1.7, (1, .25, .3, .05), .02), 2, .7)*.22, b*B) for f, b in mel]; Q += [(drum(46, 1.4, 4)*.45, b*B) for b in (0, 8, 14.5, 16, 24, 30.5)]; return loop(mix(*Q), n)*.8
@snd
def m_battle():
    B = 60/108; n = int(32*B*SR); Q = []
    for b in range(32):
        for o, g in ((0, 1), (.75, .55), (1.5, .8) if b % 2 == 0 else (1.75, .4)):
            if b % 2 == 0 or o < 1: Q.append((drum(50 if o == 0 else 78, .7, 8)*g*.75, (b+o*.5)*B))
        for s in range(4): Q.append((bp(noise(.05), 5000, 12000)*env(.05, .001, 70)*(.22 if s % 2 else .34), (b+s/4)*B))
        r = (73.4, 73.4, 87.3, 65.4)[b//8]
        for s in range(4): Q.append((bp(sat(sum(np.sin(2*np.pi*r*m*T(.16))/m for m in range(1, 9)), 1.5), 60, 1400)*env(.16, .004, 15)*(.6 if s == 0 else .36), (b+s/4)*B))
    for i, c in enumerate(((146.8, 220), (155.6, 233.1), (174.6, 261.6), (138.6, 207.7))): Q += [(brass(f, 7.6*B, .5)*.30, i*8*B) for f in c]
    return loop(mix(*Q), n)*.75
@snd
def wind(): d = 24; t = T(d); y = bp(noise(d), 140, 700)*(.6+.4*np.sin(2*np.pi*t/8)*np.sin(2*np.pi*t/12+1))+bp(noise(d), 900, 2600)*.18*(.5+.5*np.sin(2*np.pi*t/6)); f = int(3*SR); w = np.linspace(0, 1, f); z = y[:-f].copy(); z[:f] = z[:f]*np.sqrt(w)+y[-f:]*np.sqrt(1-w); return z
def save(n, y):
    y = np.asarray(y, float); lp = n.startswith('m_') or n == 'wind'; y -= y.mean(); y = y/np.abs(y).max()*.89
    if not lp: k = min(len(y)//4, int(.02*SR)); y[-k:] *= np.linspace(1, 0, k)
    e = lameenc.Encoder(); e.set_bit_rate(96 if lp else 80); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(3); b = e.encode((y*32767).astype('<i2').tobytes())+e.flush(); open(f'{OUT}/{n.rstrip("_")}.mp3', 'wb').write(b); return len(y)/SR, len(b)
if __name__ == '__main__':
    A = [a for a in sys.argv[1:]] or list(S); tot = 0
    for n in A: d, b = save(n, S[n]()); tot += b
    print(len(A), 'sonidos', tot//1024, 'KB')
