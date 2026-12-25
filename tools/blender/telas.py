"""Telas: las láminas de color, relieve y brillo de cada prenda, y todo lo que les ha pasado encima (polvo, barro, sol, rotos, sangre).
Cada texel sabe en qué punto del cuerpo cae, así que la suciedad va donde toca: barro en las perneras, polvo en rodillas y codos, sangre bajo la boca."""
import os, math
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import cuerpos
from cuerpos import ss, IH
lin = lambda x: np.where(x < .04045, x/12.92, ((np.maximum(x, 0)+.055)/1.055)**2.4); srgb = lambda x: np.where(x < .0031308, x*12.92, 1.055*np.maximum(x, 1e-7)**(1/2.4)-.055)
lum = lambda c: (c*np.array([.3, .59, .11], np.float32)).sum(-1, keepdims=True)
_r = np.random.default_rng(3).random((48, 48, 48)).astype(np.float32)
def n3(q, f, s=0): return nd.map_coordinates(_r, [(q[..., k]*f+s*(3.7+k*1.9)) % 48 for k in range(3)], order=1, mode='grid-wrap')
def fbm(q, f, s=0, o=4): return sum(n3(q, f*2**i, s+i*7)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def cresta(q, f, s=0): return np.minimum(np.abs(fbm(q, f, s, 3)-.5), np.abs(fbm(q, f*1.7, s+3, 3)-.5)*1.3)
def hexa(h): return lin(np.array([int(h[i:i+2], 16) for i in (1, 3, 5)])/255.)
def abre(f, w, h):
    im = Image.open(f).convert('RGB'); return np.asarray(im.resize((w, h), Image.LANCZOS) if im.size != (w, h) else im, np.float32)/255

def zonas(per, F, UV):
    """Qué prenda es cada cara, por trozos de patrón: 0 torso, 1 manga, 2 pernera, 3 zapato, 4 mano."""
    _, ig = np.unique(np.round(UV.reshape(-1, 2), 5), axis=0, return_inverse=True); G = ig.ravel().reshape(-1, 3); n = G.max()+1; A = coo_matrix((np.ones(len(G)*2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (n, n)); c = connected_components(A, False)[1][G[:, 0]]; P = per.P0[F].mean(1); Q = per.Q; r = np.zeros(len(F), int)
    for i in np.unique(c): m = c == i; x, y = np.abs(P[m, 0]).mean(), P[m, 1].mean(); r[m] = 4 if x > Q['L Hand'][0]-.02 else 1 if x > Q['L UpperArm'][0]+.08 and y > Q['L Thigh'][1] else 3 if y < Q['L Foot'][1]+.06 else 2 if y < Q['L Thigh'][1]-.10 else 0
    return r
class Paño:
    """Una lámina ya colocada sobre el cuerpo: c color lineal, piel, n relieve, g brillo; Q posición, N normal y H hueso de cada texel."""
    def __init__(s, per, mat, w, h):
        s.per, s.mat, s.w, s.h = per, mat, w, h; T = lambda k: cuerpos.textura(per.a, mat, k); s.c = lin(abre(T('color'), w, h)).astype(np.float32); t = T('normal'); s.n = abre(t, w, h)*2-1 if t else np.dstack([np.zeros((h, w, 2)), np.ones((h, w))]).astype(np.float32); t = T('specular'); s.g = lum(abre(t, w, h))[..., 0] if t else np.full((h, w), .15, np.float32)
        q = per.caras_de(mat); F, UV = per.F[q], per.UV[q].astype(float); UV = UV-np.floor(UV.mean(1, keepdims=True)); s.F, s.UV = F, UV; s.Z = zonas(per, F, UV); p = np.stack([UV[..., 0]*w, (1-UV[..., 1])*h], -1); ID = np.full((h, w), -1, np.int32)
        for i, t in enumerate(np.round(p*16).astype(np.int32)): cv2.fillConvexPoly(ID, t, i, shift=4)
        d, I = nd.distance_transform_edt(ID < 0, return_indices=True); ID = np.where(d < 9, ID[tuple(I)], 0); s.fuera = d >= 9; y, x = np.mgrid[:h, :w]; x = x+.5; y = y+.5; a, b, c = (p[ID][..., i, :] for i in range(3)); D = (b[..., 0]-a[..., 0])*(c[..., 1]-a[..., 1])-(c[..., 0]-a[..., 0])*(b[..., 1]-a[..., 1]); D = np.where(np.abs(D) < 1e-9, 1e-9, D)
        v = np.clip(((x-a[..., 0])*(c[..., 1]-a[..., 1])-(c[..., 0]-a[..., 0])*(y-a[..., 1]))/D, -.2, 1.2); u = np.clip(((b[..., 0]-a[..., 0])*(y-a[..., 1])-(x-a[..., 0])*(b[..., 1]-a[..., 1]))/D, -.2, 1.2); B = np.stack([1-u-v, v, u], -1)
        P = per.p; Np = np.zeros_like(P); t = P[F]; fn = np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]); [np.add.at(Np, F[:, k], fn) for k in range(3)]; Np /= np.linalg.norm(Np, axis=1, keepdims=True)+1e-12
        s.Q = np.einsum('hwk,hwkd->hwd', B, P[F[ID]]).astype(np.float32); s.N = np.einsum('hwk,hwkd->hwd', B, Np[F[ID]]).astype(np.float32); s.H = per.w.argmax(1)[F[ID][..., 0]]; s.R = np.einsum('hwk,hwkd->hwd', B, per.P0[F[ID]]).astype(np.float32); s.piel = np.zeros((h, w), np.float32); s.k = per.H; s.Z = s.Z[ID]
    def en(s, *b): return np.isin(s.H, [IH[x] for x in b])
    def busca_piel(s, zonas=('mano',), cual=None, dureza=1.):
        """Dónde hay piel: por color, y solo en las partes del cuerpo que lleva al aire."""
        R = s.R; y = R[..., 1]; x = np.abs(R[..., 0]); per = s.per; Q = per.Q; m = np.zeros((s.h, s.w), bool); br = s.en('faL', 'faR')
        for z in zonas: m |= {'mano': x > Q['L Hand'][0]-.03, 'antebrazo': br | (x > Q['L Forearm'][0]-.02), 'brazo': s.en('faL', 'faR', 'uaL', 'uaR'), 'cuello': (y > Q['L UpperArm'][1]-.20) & (x < .16) & ~s.en('uaL', 'uaR'), 'pantorrilla': (y < Q['L Calf'][1]+.02) & (y > .02), 'pierna': s.en('thL', 'thR', 'shL', 'shR'), 'todo': np.ones_like(m)}[z]
        c = srgb(s.c); mano = (x > Q['L Hand'][0]+.02) & ~s.fuera; ref = np.median(c[mano], 0) if cual is None else np.array(cual); cr = lambda c: np.stack([c[..., 0]-c[..., 1], c[..., 1]-c[..., 2]], -1)/np.maximum(c.max(-1, keepdims=True), .08); d = np.linalg.norm(cr(c)-cr(ref[None, None]), axis=-1); s.ref = ref; k = ss(.17*dureza, .09*dureza, d)*ss(.16, .28, c.max(-1)); k = nd.median_filter(k, 7)*m; k = nd.gaussian_filter(nd.grey_closing(k, 9), 1.2); s.piel = np.clip(k, 0, 1).astype(np.float32); return s
    def tono(s, t, fuerza=1.):
        """Piel del color `t` (sRGB) conservando sombras y venas."""
        m = s.piel > .8
        if m.sum() < 50: return s
        b = np.median(s.c[m], 0); k = s.piel[..., None]; n = s.c/b*lin(np.asarray(t, float)); s.c = s.c*(1-k)+n*k; return s
    def tine(s, m, col, k=1., contraste=1.):
        """Cambia el color de una prenda y deja sus pliegues."""
        m = np.isin(s.Z, m).astype(np.float32) if isinstance(m, tuple) else np.asarray(m, np.float32); m = np.clip(m, 0, 1)*(1-s.piel); q = m > .5
        if q.sum() < 50: return s
        l = lum(s.c); b = np.median(l[q]); n = np.clip(l/b, 0, 3)**contraste*hexa(col); s.c = s.c*(1-(m*k)[..., None])+n*(m*k)[..., None]; return s
    def mapa(s, tramos, k=1., m=None, color=.16):
        """Cambia los colores de una tela por su claridad (tramos: claridad → color) y respeta los parches de color vivo."""
        c = srgb(s.c); l = lum(c)[..., 0]; x = [a for a, _ in tramos]; C = np.array([hexa(h) for _, h in tramos]); n = np.stack([np.interp(l, x, C[:, i]) for i in range(3)], -1); viva = nd.gaussian_filter(ss(color, color*1.6, (c.max(-1)-c.min(-1))/np.maximum(c.max(-1), .25))*(l > .1), 1.); q = (k*(1-s.piel)*(1-np.clip(viva, 0, 1))*(1 if m is None else m))[..., None]; s.c = (s.c*(1-q)+n*q).astype(np.float32); return s
    def trozo(s, x0, y0, x1, y1, lado=256): q = np.s_[int(y0*s.h):int(y1*s.h), int(x0*s.w):int(x1*s.w)]; f = lambda a: cv2.resize(a[q].astype(np.float32), (lado, lado), interpolation=cv2.INTER_AREA); return f(s.c), np.zeros((lado, lado), np.float32), f(s.n), f(s.g)
    # zonas de ropa, por altura sobre el cuerpo original
    def torso(s, corte=None): y = s.R[..., 1]; c = corte or s.per.Q['L Thigh'][1]+.05; return ((y > c) | s.en('uaL', 'uaR', 'faL', 'faR'))
    def pantalon(s, corte=None): return ~s.torso(corte) & ~s.bota()
    def bota(s, alto=.10): return s.R[..., 1] < alto
    def mezcla(s, k, col): k = np.clip(k, 0, 1)[..., None]; s.c = s.c*(1-k)+np.asarray(col, np.float32)*k; return s
    def polvo(s, k=1., col='#8a7355', sem=0):
        """Tierra seca: perneras, rodillas, codos, hombros y un velo general."""
        Q, J = s.Q/s.k, s.per.J; y = Q[..., 1]; a = fbm(Q, 5., sem); b = fbm(Q, 21., sem+4); rod = sum(np.exp(-((np.linalg.norm(s.Q-J[q]-[0, 0, .05*s.k], axis=-1)/(.10*s.k))**2)) for q in ('shL', 'shR')); cod = sum(np.exp(-((np.linalg.norm(s.Q-J[q]+[0, 0, .04*s.k], axis=-1)/(.09*s.k))**2)) for q in ('faL', 'faR'))
        m = ss(.70, .02, y)*.62+.10+rod*.5+cod*.45+ss(.4, .9, s.N[..., 1])*.18; m = np.clip(m*(.35+1.3*a)*(.6+.8*b), 0, .85)*k; l = lum(s.c); s.g *= 1-m*.7; return s.mezcla(m*.8, hexa(col)*(.55+.9*np.clip(l/np.median(l), 0, 1.6)*.5))
    def barro(s, k=1., col='#3b2c1d', sem=5, hasta=.45): Q = s.Q/s.k; a = fbm(Q, 7., sem); b = fbm(Q, 28., sem+2); m = ss(.50, .60, a*.55+b*.33+ss(hasta, .0, Q[..., 1])*.40)*ss(hasta*1.5, hasta*.4, Q[..., 1]+a*.2-.1); return s.mezcla(m*.8*k, hexa(col)*(.7+.6*b[..., None]))
    def sol(s, k=1., sem=9):
        """Tela lavada mil veces: aclara lo que sobresale y come color a manchas."""
        Q = s.Q/s.k; m = (.25+.9*ss(.35, .7, fbm(Q, 6., sem)))*k*(1-s.piel); l = lum(s.c); s.c = s.c*(1-(m*.35)[..., None])+(l*.62+.38*np.median(l))*np.array([1.03, 1., .93])*(m*.35)[..., None]*1.12; return s
    def mugre(s, k=1., col='#1f1912', sem=13): Q = s.Q/s.k; m = ss(.46, .72, fbm(Q, 9., sem)*.6+fbm(Q, 34., sem+3)*.4)*k; return s.mezcla(m*.6, hexa(col))
    def rotos(s, zonas, sem=0, fondo=None, sangre=0., tam=1.):
        """Rotos en la tela: hueco oscuro o piel, y hebras claras en el borde. zonas: (hueso o punto, radio)."""
        Q = s.Q; m = np.zeros((s.h, s.w), np.float32)
        for z, r in zonas:
            c = s.per.J[z] if isinstance(z, str) else np.array(z, float); d = np.linalg.norm((Q-c)*[1, .8, 1], axis=-1)/(r*s.k); m = np.maximum(m, ss(1., .25, d)*(1 if isinstance(z, str) else (s.N@(np.array([c[0], 0, c[2]])/(np.hypot(c[0], c[2])+1e-6)) > -.2)))
        a = fbm(Q*[1, 1.7, 1]/s.k, 16./tam, sem, 4); t = (m*.85+(a-.5)*1.5)*(1-s.piel); h = ss(.50, .56, t); hebra = ss(.36, .50, t)*(1-h); fil = fbm(Q*[40, 5, 40], 3., sem, 2); s.mezcla(hebra*.55*(.4+.9*fil), np.array([.42, .38, .31])*(1-sangre)+np.array([.16, .03, .02])*sangre); s.mezcla(ss(.48, .53, t)*(1-ss(.56, .66, t))*.7, np.array([.02, .014, .01])); f = hexa('#17110c') if fondo is None else fondo; s.mezcla(h*ss(.52, .62, t), f); s.hueco = np.maximum(getattr(s, 'hueco', 0), h); s.n[..., 1] += hebra*.5-h*0; return h
    def sangre(s, k, m, sem=0, fresca=.6):
        """Sangre: `m` es la máscara; lo mojado brilla y el borde queda seco."""
        b = fbm(s.Q/s.k, 26., sem+31); f = fbm(s.Q/s.k, 46., sem+33, 3); m = np.clip(m, 0, 1); m = (m*.28*(m > .06)+.72*ss(.40, .56, m+(b-.5)*.75+(f-.5)*.55*(m > .04)))*k; col = np.array([.110, .009, .007])*fresca+np.array([.055, .017, .011])*(1-fresca); s.mezcla(m*.93, col*(.55+.9*b[..., None])); s.g = np.maximum(s.g*(1-m*.4), m*.62*b); return s
    def cierra(s): n = s.n/np.maximum(np.linalg.norm(s.n, axis=-1, keepdims=True), 1e-5); s.n = n; s.c = np.clip(s.c, 0, 1); s.g = np.clip(s.g, 0, 1); return s

def infecta(s, tono, sem=1, heridas=(), carne=.8, ropa=1., babero=1.):
    """Lo que semanas de infección le hacen a una persona y a su ropa."""
    Q, k = s.Q, s.k; q = Q/k; J = s.per.J; r = np.random.default_rng(sem); l0 = lum(s.c)
    # ropa: sin color, sucia y con cercos
    t = (1-s.piel)[..., None]; s.c = s.c*(1-t*.42)+l0*np.array([1.0, .96, .86])*t*.42; s.c *= 1-t*.26; s.sol(.5*ropa, sem).polvo(.75*ropa, '#6d5a41', sem+1).barro(.9*ropa, sem=sem+2, hasta=.6).mugre(.9*ropa, sem=sem+3)
    # rotos: rodillas, codos, hombros y alguno al azar; debajo, piel muerta y carne
    z = [('shL', r.uniform(.05, .12)), ('shR', r.uniform(.03, .12)), ('faL', r.uniform(.03, .09)), ('faR', r.uniform(.03, .09))]+[((r.uniform(-.14, .14)*k, r.uniform(1.0, 1.4)*k*J['head'][1]/1.53/k, (.13 if r.random() < .6 else -.12)*k), r.uniform(.05, .11)) for _ in range(3)]+[((sg*(.10+r.uniform(-.04, .05))*k, r.uniform(.55, .85)*k, .08*k), r.uniform(.04, .10)) for sg in (-1, 1)]
    piel0 = s.piel.copy(); base = lin(np.asarray(tono, float)); h = s.rotos(z, sem, base*.55*(.6+.8*fbm(q, 24., sem)[..., None]), .5); s.piel = np.maximum(s.piel, h*.85)
    # piel: manchas lívidas, venas y tierra
    p = s.piel[..., None]; a = fbm(q, 8., sem+5); b = fbm(q, 30., sem+6); v = cresta(q*[1, .6, 1], 13., sem+7); s.c = s.c*(1-p)+p*s.c*(.62+.62*a[..., None])*(1-.32*ss(.55, .75, b)[..., None]*np.array([.4, .8, 1.])); s.mezcla(ss(.022, .004, v)*p[..., 0]*.42, np.array([.10, .055, .085])); s.mezcla(p[..., 0]*ss(.5, .75, fbm(q, 17., sem+8))*.45, hexa('#2a2018'))
    # heridas: carne al aire, borde seco y chorretones hacia abajo
    for i, (c, rad) in enumerate(heridas):
        c = np.array(c, float)*k; d = np.linalg.norm(Q-c, axis=-1)/(rad*k)+(fbm(q, 19., sem+40+i)-.5)*1.1; car = ss(.62, .40, d); fib = fbm(q*[60, 8, 60], 2., sem+i, 3); s.sangre(1., ss(1.55, .7, d)*.9, sem+i, .5); dx = np.linalg.norm((Q-c)[..., [0, 2]], axis=-1)/(rad*k); s.sangre(1., ss(1.1, .4, dx+(fbm(q*[34, 3, 34], 1., sem+i+9)-.5)*1.5)*ss(.0, .1, c[1]-Q[..., 1])*ss(6*rad*k, .5*rad*k, c[1]-Q[..., 1])*.85, sem+i+3, .45)
        s.mezcla(car*carne, np.array([.125, .017, .013])*(.45+1.1*fib[..., None])+np.array([.10, .07, .045])*ss(.62, .8, fib)[..., None]); s.g = np.maximum(s.g, car*.55); s.piel *= 1-np.clip(ss(1.3, .8, d), 0, 1); s.n[..., 0] += (fib-.5)*car*1.2; s.n[..., 1] += np.gradient(nd.gaussian_filter(car, 1.5), axis=0)*6
    # babero de sangre, manos y salpicaduras
    y = q[..., 1]*1.53/(J['head'][1]/k); fr = ss(-.02, .06, q[..., 2]); hilo = fbm(q*[30, 3.2, 30], 1., sem+20); bab = fr*ss(.17, .02, np.abs(q[..., 0])+(hilo-.5)*.20)*ss(1.02, 1.36, y+(hilo-.5)*.42)*~s.en('uaL', 'uaR', 'faL', 'faR'); s.sangre(babero, bab*.95, sem+21, .55)
    for sg, m_ in ((1, 'L'), (-1, 'R')): d = J['ha'+m_]-J['fa'+m_]; u = ((Q-J['fa'+m_])@d)/(d@d); s.sangre(1., ss(.35, 1.15, u+(fbm(q, 14., sem+22+sg)-.5)*1.3)*s.en('fa'+m_)*.85, sem+23, .5)
    s.sangre(1., ss(.66, .72, fbm(q*[1, .7, 1], 20., sem+25))*.8, sem+26, .35)
    s.piel = s.piel*ss(.78, .55, 1-s.c[..., 1]/np.maximum(s.c[..., 0], 1e-3)); return s   # lo ensangrentado no toma el tono de la piel de cada cual

class Lamina:
    """Lámina común de una familia: coloca paños, telas sueltas y muestras de color, y dice qué uv le toca a cada cosa."""
    def __init__(s, ancho=2048): s.W = ancho; s.P = []; s.L = [(0, 0, ancho, 1 << 20)]; s.alto = 0; s.m = {}; s.tela = {}
    def pon(s, k, c, piel=None, n=None, g=None):
        """Busca el hueco más alto y más a la izquierda donde cabe y lo parte en dos."""
        h, w = c.shape[:2]; i = min((r[1], r[0], i) for i, r in enumerate(s.L) if r[2] >= w and r[3] >= h)[2]; x, y, W, H = s.L.pop(i); s.L += [(x+w, y, W-w, h), (x, y+h, W, H-h)]; r = (x, y, w, h); s.alto = max(s.alto, y+h); s.P.append((r, c, piel, n, g)); s.m[k] = r; return r
    def uv(s, k, UV): x, y, w, h = s.m[k]; return np.stack([(x+UV[..., 0]*w)/s.W, y+(1-UV[..., 1])*h], -1)   # la v se divide al cerrar, cuando ya se sabe el alto
    def muestra(s, col, g=.2, piel=0.):
        """Cuadradito de color liso para piezas sin lámina propia."""
        k = ('m', tuple(np.round(col, 4)), round(g, 2), piel)
        if k not in s.m:
            if not hasattr(s, 'tira') or s.nt >= 512:
                c = np.zeros((64, 256, 3), np.float32); s.tira = (c, np.zeros((64, 256), np.float32), np.zeros((64, 256), np.float32)); s.pon(('tira', len(s.P)), c, s.tira[1], None, s.tira[2]); s.rt = s.P[-1][0]; s.nt = 0
            i, j = s.nt % 32, s.nt//32; s.nt += 1; q = np.s_[j*8:j*8+8, i*8:i*8+8]; s.tira[0][q] = np.clip(col, 0, 1); s.tira[1][q] = piel; s.tira[2][q] = g; s.m[k] = (s.rt[0]+i*8+4, s.rt[1]+j*8+4)
        x, y = s.m[k]; return np.array([x/s.W, y])
    def color(s, UV):
        """Color, piel y brillo que ya hay pintados en unos puntos de la lámina."""
        out = np.zeros((len(UV), 5), np.float32)
        for (x, y, w, h), c, p, n, g in s.P:
            i, j = UV[:, 0]*s.W-x, UV[:, 1]-y; q = (i >= 0) & (i < w) & (j >= 0) & (j < h); I, J = i[q].astype(int), j[q].astype(int); out[q, :3] = c[J, I]; out[q, 3] = 0 if p is None else p[J, I]; out[q, 4] = .2 if g is None else g[J, I]
        return out
    def cierra(s):
        s.H = int(math.ceil(s.alto/256)*256); C = np.zeros((s.H, s.W, 4), np.float32); N = np.zeros((s.H, s.W, 3), np.float32); N[..., :2] = .5; N[..., 2] = .12; C[..., 3] = .5
        for (x, y, w, h), c, p, n, g in s.P:
            q = np.s_[y:y+h, x:x+w]; C[q][..., :3] = srgb(np.clip(c, 0, 1)); C[q][..., 3] = .5+.5*np.clip(0 if p is None else p, 0, 1)
            if n is not None: N[q][..., :2] = n[..., :2]*.5+.5
            if g is not None: N[q][..., 2] = g
        s.C, s.N = C, N; return s
    def guarda(s, base):
        a = np.round(np.clip(s.C, 0, 1)*255).astype('u1'); Image.fromarray(a, 'RGBA').save(base+'.webp', quality=86, method=6, alpha_quality=80, exact=True); n = Image.fromarray(np.round(np.clip(s.N, 0, 1)*255).astype('u1')); n.resize((s.W//2, s.H//2), Image.LANCZOS).save(base+'_n.webp', quality=84, method=6); print(f'[lámina] {os.path.basename(base)} {s.W}×{s.H}', [os.path.getsize(base+e)//1024 for e in ('.webp', '_n.webp')], 'KB', flush=True)
