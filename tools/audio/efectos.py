"""Detalles sueltos del ambiente y efectos, con grabaciones reales libres (autores en docs/CREDITOS.md).
Uso:  python tools/audio/efectos.py carpeta_de_grabaciones sueltos|efectos|bucles|horda carpeta_de_salida [nombre…]
La carpeta de grabaciones es la misma que usa ambiente.py; además lee bsb2/ (más de BigSoundBank)."""
import sys
import numpy as np
SAL = sys.argv[3].rstrip('/') + '/'; que, solo = sys.argv[2], sys.argv[4:]; sys.argv = [sys.argv[0], sys.argv[1], SAL]
import ambiente as A
SR = A.SR
def trozo(src, a, b, hp=50, lp=0, vel=1, eqs=(), sube=.004, baja=.12, db=0):
    """Un corte en mono, a volumen 0 = lo más fuerte del corte a -14 dB, con entrada y salida suaves."""
    x = A.filtra(A.lee(src, a, b - a)[:1], hp, lp, eqs)[0]
    if vel != 1: x = np.interp(np.arange(int(len(x) / vel)) * vel, np.arange(len(x)), x)
    k, j = max(1, min(int(sube * SR), len(x) // 3)), max(1, min(int(baja * SR), len(x) // 2)); x = x.copy(); x[:k] *= np.linspace(0, 1, k); x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 1.5
    h = SR // 40; e = (x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1) if len(x) > h else np.array([(x ** 2).mean()]); return x * 10 ** ((db - 14 - 10 * np.log10(e.max() + 1e-12)) / 20)
def suma(*capas):
    """Capas (segundo de entrada, sonido)."""
    y = np.zeros(max(int(t * SR) + len(x) for t, x in capas))
    for t, x in capas: i = int(t * SR); y[i:i + len(x)] += x
    return y
def arranca(x, u=-34):  # quita el silencio de delante para que el golpe sea inmediato
    i = np.argmax(np.abs(x) > np.abs(x).max() * 10 ** (u / 20)); return x[max(0, i - 60):]
def fuera(n, x, pico=.89, q='V5', aire=False):
    x = x if aire else arranca(x); m = np.abs(x).max(); x = x * pico / m; A.graba(n, x[None], q); print(f'{n:10s} {len(x)/SR:.2f} s', flush=True)
SUELTOS = {
    # desierto
    'coyotes1': [('353273', 24, 41)], 'coyotes2': [('nps/yell-Coyotes', 15, 30)], 'coyotes3': [('nps/yell-YELLCoyotes150315', 17, 31)], 'chotacabras': [('nps/nri-CommonPoorwill', 0, 7)], 'molino': [('328353', 0, 8)], 'puertavieja': [('203037', 0, 12)], 'sapos': [('nps/nri-Couchs', 2, 14)],
    # nieve
    'lobos1': [('nps/yell-YELLWolves20160111T20', 20, 34)], 'lobos2': [('nps/yell-YELLWolves20160111T20', 62, 76)], 'lobos3': [('nps/yell-YELLWolvesDec', 14, 26)], 'silbido': [('400992', 0, 9.5)], 'alud': [('nps/nri-AvalancheDENA', 0, 9)], 'hielo': [('nps/yell-DragonsMouth', 34, 44)],
    # selva
    'aulladores': [('332724', 0, 4.8)], 'gibon': [('474495', 0, 8.8)], 'ranas': [('nps/yell-ChorusFrogs', 4, 15)],
    # valle
    'buho1': [('206009', 4, 13)], 'buho2': [('151241', 98, 112)], 'buho3': [('620233', 0, 5.4)], 'buho4': [('nps/nri-SpottedOwl', 0, 5)], 'zorro': [('546948', 20, 31)], 'cuervos1': [('406818', 28, 39)], 'cuervos2': [('nps/nri-CommonRaven', 0, 6)], 'cuervos3': [('345298', 32, 44)], 'cuervos4': [('bsb/0754', 7, 18)], 'cigarras': [('bsb/1911', 20, 32)], 'veleta': [('193689', 28, 40)],
    # ciudad
    'perros1': [('548339', 26, 40)], 'perros2': [('575263', 9, 21)], 'chapa1': [('411557', 32, 43)], 'chapa2': [('416561', 41, 52)], 'verja': [('352868', 29, 39)], 'chirrido': [('207993', 40, 47)], 'contraventana': [('450381', 0, 8)], 'sirena1': [('45932', 0, 6.8)], 'sirena2': [('54084', 4, 22)], 'caja': [('157280', 34, 48)], 'cascotes1': [('162668', 0, 5.4)], 'cascotes2': [('381645', 20, 24)], 'cascotes3': [('nps/nri-Rockslide', 0, 9)], 'bolsa': [('450827', 0, 8.6)], 'cable': [('593221', 0, 2)],
    # bajo tierra
    'hueco': [('113174', 4, 18)], 'puertahierro': [('bsb2/0616', 26, 31)], 'gotas': [('612620', 10, 22)],
    # tormenta y guerra lejana
    'trueno1': [('bsb2/3114', .7, 11)], 'trueno2': [('bsb2/3115', .8, 14)], 'trueno3': [('bsb2/3116', .8, 16)], 'trueno4': [('bsb2/3182', 0, 20)], 'trueno5': [('581122', 0, 27)], 'trueno6': [('486557', 1, 17)],
    'lejos1': [('160794', 0, 8)], 'lejos2': [('160795', 0, 5)], 'lejos3': [('160796', 0, 6)], 'lejos4': [('486024', 2, 13)], 'lejos5': [('475780', 0, 11)], 'lejos6': [('bsb2/1023', 0, 4)],
}
AJUSTE = {'lejos': dict(lp=1300, hp=30), 'sirena': dict(lp=1700, hp=150), 'cascotes': dict(lp=5000), 'trueno': dict(hp=28, sube=.02, baja=2.5), 'cuervos': dict(hp=350), 'buho': dict(hp=130), 'gibon': dict(hp=200), 'coyotes': dict(hp=250), 'lobos': dict(hp=150), 'perros': dict(hp=200), 'zorro': dict(hp=300)}
def sueltos(n):
    k = next((v for q, v in AJUSTE.items() if n.startswith(q)), {}); s, a, b = SUELTOS[n][0]; A.suelto(n, s, a, b, **{'sube': .35, 'baja': 1.4, **k})
T = trozo
EFECTOS = {
    # explosiones: el estampido de una mina a cielo abierto y dinamita de verdad, con cascotes que caen
    'boom': lambda: suma((0, T('475780', 0, 2.8, 35, baja=1.6)), (0, T('522098', 0, .6, db=-5)), (.35, T('554148', 0, 2.2, 300, db=-19, baja=1.2))),
    'boom2': lambda: suma((0, T('161342', 0, 1.2, 35, baja=.7)), (0, T('475780', .02, 2.6, 30, 900, vel=.9, baja=1.8, db=-2)), (.4, T('569734', 0, 1.9, 300, db=-20, baja=1))),
    'boom3': lambda: suma((0, T('160794', 0, 2.8, 35, eqs=((90, 5, .7),), baja=1.8)), (0, T('161970', 0, .5, 40, db=-3)), (.3, T('162668', 0, 2.2, 300, db=-20, baja=1.2))),
    'boom_huge': lambda: suma((0, T('475780', 0, 8.5, 26, eqs=((55, 5, .7),), baja=4)), (0, T('161342', 0, 1.2, 30, 2500, vel=.6, db=-3)), (.9, T('202098', .8, 4.6, 40, vel=.75, db=-12, baja=2)), (2.2, T('554148', 4, 7, 200, db=-20, baja=1.5))),
    'quake': lambda: suma((0, T('475780', 1.2, 11, 24, 520, sube=.15, baja=5)), (.5, T('202098', .8, 4.8, 28, 700, vel=.5, sube=.4, baja=4, db=-5)), (2.5, T('162668', 0, 5, 200, 3500, vel=.8, db=-18, baja=3))),
    'collapse': lambda: suma((0, T('202098', .8, 4.7, 35, baja=1.4)), (.05, T('590096', 0, 1.05, 35, db=-3)), (.5, T('452557', 17.8, 20.9, 120, db=-10, baja=1.2)), (1.7, T('554148', 4, 7, 150, db=-13, baja=1.5)), (.6, T('613879', .2, 2, 600, db=-17))),
    'crumble': lambda: suma((0, T('554148', 0, 1.5, 90, baja=.8)), (0, T('522098', 0, .5, db=-6))), 'crumble2': lambda: suma((0, T('554148', 8, 9.6, 90, baja=.8)), (0, T('522098', 0, .5, vel=1.15, db=-7))), 'crumble3': lambda: suma((0, T('452557', 7.4, 8.6, 120, baja=.6)), (0, T('522098', 0, .5, vel=.9, db=-7))),
    'rumble': lambda: suma((0, T('202098', .9, 3.4, 26, 420, vel=.9, sube=.5, baja=1.2)), (.1, T('162668', 0, 2.4, 200, 2600, sube=.4, baja=1, db=-16))),
    'burst': lambda: suma((0, T('590096', 0, 1, 35, baja=.4)), (.03, T('346045', 24.5, 25.6, 120, baja=.7, db=-6)), (.05, T('162668', 0, 1.1, 200, db=-9, baja=.8))),
    'dig': lambda: T('346045', 4.0, 4.6, 120), 'dig2': lambda: T('346045', 12.1, 12.8, 120), 'dig3': lambda: T('346045', 26, 26.7, 120),
    'nest_die': lambda: suma((0, T('414296', 0, 2.2, 45, baja=.8)), (.05, T('245429', .4, 4.2, 60, vel=.8, db=-6, baja=2)), (.3, T('590096', 0, 1, 35, vel=.8, db=-3))),
    # golpes
    'thud': lambda: T('88650', 6.65, 6.95, 45, 2600), 'thud2': lambda: T('88650', 7.35, 7.65, 45, 2600), 'thud3': lambda: T('88650', 24.15, 24.5, 45, 2600), 'slam': lambda: suma((0, T('522098', 0, .8, 40)), (0, T('88650', 29.25, 29.7, 45, db=-3))),
    'golpe': lambda: T('544388', 0, .22, 60, 3400), 'chop': lambda: T('220951', 53.65, 54, 60), 'chop2': lambda: T('220951', 51.25, 51.55, 60), 'toc': lambda: T('537385', .08, .34, 60, 1800), 'martillo': lambda: T('337814', 1.25, 1.5, 120), 'martillo2': lambda: T('337814', 2.05, 2.3, 120), 'martillo3': lambda: T('337814', 2.85, 3.2, 120),
    'cristal': lambda: T('523063', 0, 1.15, 200), 'cristal2': lambda: T('613879', .25, 1.9, 200), 'cristal3': lambda: T('521342', 0, .9, 200),
    'puerta': lambda: T('bsb2/0616', 12.2, 12.9, 90), 'puerta2': lambda: T('bsb2/0616', 5.3, 6.3, 90), 'hurga': lambda: T('450827', 1.6, 2.9, 250, sube=.05), 'hurga2': lambda: T('450827', 3.6, 5, 250, sube=.05), 'latido': lambda: T('369017', 0, .92, 28, 400, eqs=((60, 6, .7),)),
    'imp_tierra': lambda: T('346045', 7.15, 7.45, 150), 'imp_tierra2': lambda: T('346045', 9.45, 9.75, 150), 'imp_tierra3': lambda: T('569734', .1, .4, 150), 'imp_muro': lambda: T('bsb2/1022', 1.68, 2.0, 200), 'imp_muro2': lambda: T('bsb2/1022', 11.7, 12.05, 200), 'imp_muro3': lambda: T('bsb2/1022', 13.2, 13.5, 200), 'imp_metal': lambda: T('95271', 0, .5, 250), 'imp_metal2': lambda: T('614062', 0, .45, 250), 'imp_metal3': lambda: T('95271', 0, .5, 250, vel=1.25),
    # máquinas
    'jet': lambda: T('425049', 34, 42.5, 40, sube=1.6, baja=2.5), 'rocket': lambda: T('162380', .4, 2.4, 60, vel=1.2, baja=.9), 'launch': lambda: T('162380', 0, 9.5, 28, baja=4), 'ignite': lambda: suma((0, T('162380', .8, 7, 28, 1600, vel=.8, baja=4)), (0, T('161342', 0, 1, 30, vel=.8, db=-4))), 'eject': lambda: suma((0, T('161970', 0, 1.6, 35, vel=.85, baja=.8)), (.05, T('162380', 6.5, 8.6, 700, sube=.03, baja=1.6, db=-12))), 'mortar': lambda: T('161970', 0, 1.9, 40, baja=.9), 'gren': lambda: T('161970', 0, .5, 120, vel=1.7, baja=.3), 'horn': lambda: T('45932', 0, 6.2, 120, sube=.2, baja=2.2),
    # infectados
    **{f'growl{i or ""}'.replace('growl0', 'growl'): (lambda c=c: T(*c[:3], c[3] if len(c) > 3 else 70, sube=.05, baja=.3)) for i, c in zip([0, 2, 3, 4, 5, 6, 7, 8], [('oga/undead-moans/00_', .1, 2.2), ('oga/undead-moans/01_', .1, 1.85), ('oga/undead-moans/02_', .3, 2), ('426229', .3, 2.6), ('426229', 5.8, 8), ('oga/darsycho', 3.7, 6.2), ('341516', 1.1, 2.7), ('bsb2/2106', 1, 3.8)])},
    'z_die': lambda: T('oga/Voice_Effects_Zombie/08_', 0, .6), 'z_die2': lambda: T('oga/Voice_Effects_Zombie/10_', 0, .75), 'z_die3': lambda: T('oga/Voice_Effects_Zombie/11_', 0, .7), 'z_die4': lambda: T('555423', 0, 1), 'z_die5': lambda: T('115884', 0, 1.05), 'z_die6': lambda: T('bsb2/2111', 0, 1),
    'scream': lambda: T('oga/hungry-ghoul', 15.1, 17.4, 150, sube=.03, baja=.4), 'scream2': lambda: T('oga/hungry-ghoul', 11.9, 14.2, 150, sube=.03, baja=.4), 'scream3': lambda: T('341516', 23.7, 25.4, 150, sube=.03, baja=.4),
    'brute_die': lambda: suma((0, T('354182', 0, 2.7, 32, vel=.85, baja=1.2)), (2.0, T('522098', 0, .8, 35, vel=.7, db=-4))),
    'bite': lambda: T('236331', .1, .75, 90), 'bite2': lambda: T('236331', 1.2, 1.8, 90), 'bite3': lambda: T('236331', 2.4, 3.1, 90), 'squelch': lambda: T('217336', .1, .7, 60), 'squelch2': lambda: T('528263', 0, .45, 60), 'squelch3': lambda: T('414296', 0, .8, 60), 'crush': lambda: suma((0, T('bsb2/1408', .05, .6, 60)), (0, T('528263', 0, .4, 50, db=-3))), 'crush2': lambda: suma((0, T('bsb2/1409', .05, .6, 60)), (0, T('217336', .1, .6, 50, vel=.85, db=-3))),
    'man_down': lambda: T('oga/Voice_Effects_Zombie/00_', 0, .6), 'man_down2': lambda: T('oga/Voice_Effects_Zombie/01_', 0, .7),
}
BUCLES = {'rotor': ('bsb2/2738', 140, 12, 40), 'prop': ('437815', 9, 12, 40), 'drone': ('bsb2/3551', 9.5, 11, 120), 'engine': ('565597', 2, 11, 40), 'engine_t': ('572294', 14, 13, 35), 'flame': ('386560', 24, 10, 70)}
def bucle(n):
    s, a, d, hp = BUCLES[n]; X = int(1.2 * SR); x = A.filtra(A.lee(s, a, d + 1.2)[:1], hp); x = A.nivela(x, .8)[0]; D = len(x) - X; y = x[:D].copy(); r = np.linspace(0, np.pi / 2, X); y[:X] = x[:X] * np.sin(r) + x[D:] * np.cos(r); m = int(A.MAR * SR)
    y *= 10 ** ((-20 - A.pesa(y[None])) / 20); p = np.abs(y).max(); y = np.tanh(y / .9) * .9 if p > .85 else y; A.graba(n, np.concatenate([y[-m:], y, y[:m]])[None], 'V5'); print(f'{n:10s} bucle {D/SR:.1f} s  pico {p:.2f}', flush=True)
def horda(n='horda', dur=44):
    """Cientos de gargantas: gemidos reales repartidos por el espacio, unos cerca y casi todos lejos."""
    az = np.random.default_rng(5); N = int(dur * SR); y = np.zeros((2, N)); V = [T(*c, sube=.08, baja=.35) for c in [('oga/undead-moans/00_', .1, 2.2), ('oga/undead-moans/01_', .1, 1.85), ('oga/undead-moans/02_', .3, 2), ('oga/undead-moans/03_', .1, 1.5), ('426229', .3, 2.6), ('426229', 3.1, 5.5), ('426229', 5.8, 8), ('oga/darsycho', 3.7, 6.2), ('oga/darsycho', 9.3, 11.2), ('341516', 1.1, 2.7), ('341516', 5.2, 6.4), ('bsb2/2106', 1, 3.8), ('bsb2/2106', 4.8, 8), ('bsb2/2107', 2, 5), ('bsb2/2108', 5.3, 7.1), ('oga/zombiemoans_-_wav/01_', .1, 2), ('oga/zombiemoans_-_wav/02_', .1, 1.9)]]
    for i in range(300):
        v = V[az.integers(len(V))]; f = az.uniform(.72, 1.16); q = np.interp(np.arange(int(len(v) / f)) * f, np.arange(len(v)), v); lejos = az.beta(2.2, 1.1); q = A.filtra(q, 80, 5200 * (1 - lejos) + 700) * 10 ** (-24 * lejos / 20); p = az.uniform(-1, 1); t = az.integers(N); k = (t + np.arange(len(q))) % N; y[0, k] += q * np.cos((p + 1) * np.pi / 4); y[1, k] += q * np.sin((p + 1) * np.pi / 4)
        for r in range(3): e = (k + int(SR * az.uniform(.05, .3))) % N; g = .25 * .6 ** r * (.4 + lejos); y[r % 2, e] += q * g
    y = A.nivela(y, .5); y *= 10 ** ((-23 - A.pesa(y)) / 20); m = int(A.MAR * SR); y = np.tanh(y / .9) * .9; A.graba(n, np.concatenate([y[:, -m:], y, y[:, :m]], 1), 'V5'); print('horda', dur, 's')
if que == 'horda': horda()
else:
    for n in solo or {'sueltos': SUELTOS, 'efectos': EFECTOS, 'bucles': BUCLES}[que]: {'sueltos': sueltos, 'efectos': lambda n: fuera(n, EFECTOS[n]()), 'bucles': bucle}[que](n)
