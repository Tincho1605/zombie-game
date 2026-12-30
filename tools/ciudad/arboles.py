"""Árboles por especie: compone ramas con hojas fotografiadas (ambientCG, CC0) y levanta troncos y copas ligeros.
Uso: python -I arboles.py CARPETA_CON_LOS_ZIP REPO   → assets/arboles.webp (color arriba, recorte debajo) y assets/arboles.json"""
import sys, io, json, zipfile, base64, gzip, glob, numpy as np
from PIL import Image, ImageFilter
Z, REPO = sys.argv[1], sys.argv[2]; rn = np.random.default_rng(5); CEL = 512; NC, NF = 8, 4
def lee(f, k): z = zipfile.ZipFile(f); return Image.open(io.BytesIO(z.read(next(q for q in z.namelist() if k in q))))
def hojas(n):
    from scipy import ndimage as nd
    f = f'{Z}/L{n:03d}.zip'; c = np.asarray(lee(f, '_Color').convert('RGB')); a = np.asarray(lee(f, '_Opacity').convert('L').resize((c.shape[1], c.shape[0]))); l, m = nd.label(nd.binary_dilation(a > 100, iterations=3)); L = []
    for s in nd.find_objects(l):
        if (s[0].stop-s[0].start)*(s[1].stop-s[1].start) < 6000: continue
        q = Image.fromarray(np.dstack([c[s], a[s]])); L.append(q.rotate(90, expand=True) if q.width > q.height*1.25 else q)
    return L
def tinta(im, t, k=.6):
    a = np.asarray(im).astype('f4'); lu = a[..., :3].mean(2, keepdims=True); m = (lu*(a[..., 3:] > 128)).sum()/max(1, (a[..., 3:] > 128).sum())+1; a[..., :3] = a[..., :3]*(1-k)+np.array(t)*255*(lu/m)*k; return Image.fromarray(np.clip(a, 0, 255).astype('u1'))
def linea(im, p, q, w, c):
    from PIL import ImageDraw
    ImageDraw.Draw(im).line([tuple(p), tuple(q)], fill=c+(255,), width=max(1, round(w)))
def pega(im, h, x, y, ang, tam, luz):
    """La hoja nace en (x, y) y apunta hacia arriba girada `ang` grados."""
    e = tam/h.height; q = h.resize((max(2, round(h.width*e)), max(2, round(tam))), Image.LANCZOS); L = 2*max(q.height, q.width)+4; g = Image.new('RGBA', (L, L)); g.paste(q, ((L-q.width)//2, L//2-q.height)); g = g.rotate(ang, resample=Image.BICUBIC); bb = g.getbbox()
    if not bb: return
    x0, y0 = int(x-L/2), int(y-L/2)
    if x0+bb[0] < 2 or y0+bb[1] < 2 or x0+bb[2] > CEL-2 or y0+bb[3] > CEL-2: return
    a = np.asarray(g.crop(bb)).astype('f4'); a[..., :3] *= luz; im.alpha_composite(Image.fromarray(np.clip(a, 0, 255).astype('u1')), (x0+bb[0], y0+bb[1]))
def rama(H, tam, tono, k=.55, n=7, flor=None, nf=0, tf=30, compuesta=0, cuelga=0, tallo=(74, 60, 44), denso=1.):
    """Ramo visto de frente: nace abajo en el centro y se abre. `compuesta`: foliolos por hoja."""
    im = Image.new('RGBA', (CEL, CEL)); P = []
    for i in range(n):
        a = (i/(n-1)-.5)*2.1+rn.normal()*.10; l = CEL*(.80-.27*abs(a))*(.85+rn.random()*.15); x, y = CEL/2, CEL-14; p = [(x, y)]
        for s in range(9): b = a*(1+s*.03)+rn.normal()*.10; x += np.sin(b)*l/9; y -= np.cos(b)*l/9; p.append((x, y))
        for s in range(9): linea(im, p[s], p[s+1], 7*(1-s/11), tallo)
        P.append((a, p))
    L = []
    for a, p in P:
        for s in range(2, 10):
            for _ in range(int(3*denso)+(rn.random() < (3*denso) % 1)): L.append((p[s-1][0]+(p[s][0]-p[s-1][0])*rn.random(), p[s-1][1]+(p[s][1]-p[s-1][1])*rn.random(), a+rn.normal()*.9, s))
    rn.shuffle(L)
    for j, (x, y, a, s) in enumerate(L):
        luz = .48+.62*j/len(L); h = tinta(H[rn.integers(len(H))], np.array(tono)*(.85+rn.random()*.3), k); t = tam*(.75+rn.random()*.5)
        if compuesta:
            m = compuesta; lx, ly = np.sin(a), -np.cos(a); linea(im, (x, y), (x+lx*t*2.6, y+ly*t*2.6), 2, tuple(int(v*luz*140) for v in tono))
            for q in range(m):
                for sd in (-1, 1): u = (q+1)/m*2.6*t; pega(im, h, x+lx*u, y+ly*u, -np.degrees(a+sd*1.05), t*(.95 if q < m-1 else .7), luz)
        else: pega(im, h, x, y, -np.degrees(a), t, luz)
    if flor is not None:
        for j in range(nf): x, y, a, s = L[rn.integers(len(L))]; h = tinta(H[rn.integers(len(H))], np.array(flor)*(.8+rn.random()*.4), .92); [pega(im, h, x+rn.normal()*tf*.6, y+rn.normal()*tf*.6, rn.random()*360, tf*(.7+rn.random()*.6), .85+rn.random()*.4) for _ in range(6)]
    return im
def palma(H, tono, n=46, abre=1.):
    """Hoja de palmera pinnada, de abajo arriba: foliolos finos."""; H = [h.resize((max(4, h.width*2//5), h.height)) for h in H]
    im = Image.new('RGBA', (CEL, CEL)); linea(im, (CEL/2, CEL-4), (CEL/2, 16), 7, (120, 118, 70))
    for i in range(n*2):
        t = (i//2+rn.random()*.4)/n; y = CEL-20-t*(CEL-50); l = CEL*.40*np.sin(np.pi*(.12+.80*t))**.7*abre; sd = 1 if i % 2 else -1; pega(im, tinta(H[rn.integers(len(H))], np.array(tono)*(.8+rn.random()*.4), .75), CEL/2, y, -np.degrees(sd*(1.15-.75*t)+rn.normal()*.06), l, .7+rn.random()*.4)
    return im
def abanico(H, tono):
    H = [h.resize((max(4, h.width*3//5), h.height)) for h in H]
    im = Image.new('RGBA', (CEL, CEL)); linea(im, (CEL/2, CEL-4), (CEL/2, CEL*.46), 9, (118, 120, 70))
    for i in range(54): a = (i/53-.5)*4.4; pega(im, tinta(H[rn.integers(len(H))], np.array(tono)*(.8+rn.random()*.35), .75), CEL/2, CEL*.50, -np.degrees(a), CEL*.44*(.9+rn.random()*.15), .7+rn.random()*.35)
    return im
E_ = {n: hojas(n) for n in (2, 4, 10, 13, 14, 19, 20, 22, 23, 24, 16)}; print({k: len(v) for k, v in E_.items()})
def conifera(tono):
    im = Image.new('RGBA', (CEL, CEL)); H = E_[19]; linea(im, (CEL/2, CEL-6), (CEL/2, CEL*.4), 7, (80, 62, 46))
    for i in range(46): a = (rn.random()-.5)*1.9; t = rn.random(); pega(im, tinta(H[rn.integers(len(H))], np.array(tono)*(.8+rn.random()*.4), .5), CEL/2+np.sin(a)*CEL*.22*t, CEL*.94-np.cos(a)*CEL*.40*t, -np.degrees(a), CEL*(.26+.12*rn.random()), .55+.55*i/46)
    return im
C = [  # dos ramos por especie
 lambda: rama(E_[10], 62, (.29, .39, .14), .7, denso=1.7), lambda: rama(E_[10], 56, (.32, .41, .16), .7, denso=1.7),
 lambda: rama(E_[14], 34, (.27, .42, .13), .6, compuesta=4, denso=.75), lambda: rama(E_[14], 32, (.33, .46, .15), .6, compuesta=4, denso=.8, flor=(.72, .64, .78), nf=6, tf=16),
 lambda: rama(E_[24], 48, (.24, .35, .12), .6, denso=1.6), lambda: rama(E_[24], 44, (.28, .38, .13), .6, denso=1.6),
 lambda: rama(E_[23], 27, (.33, .44, .16), .55, compuesta=6, denso=.7), lambda: rama(E_[23], 27, (.32, .43, .16), .55, compuesta=6, denso=.6, flor=(.95, .72, .10), nf=34, tf=17),
 lambda: rama(E_[14], 14, (.33, .47, .17), .6, compuesta=8, denso=.8, flor=(.50, .38, .78), nf=40, tf=24), lambda: rama(E_[14], 14, (.33, .47, .17), .6, compuesta=8, denso=.5, flor=(.52, .40, .82), nf=95, tf=26),
 lambda: rama(E_[13], 74, (.30, .39, .25), .65, denso=2.4), lambda: rama(E_[13], 68, (.34, .42, .26), .65, denso=2.2),
 lambda: rama(E_[4], 48, (.25, .38, .13), .6, denso=1.7), lambda: rama(E_[4], 44, (.30, .42, .15), .6, denso=1.7),
 lambda: rama(E_[13], 74, (.40, .50, .20), .6, n=8, denso=2.6), lambda: rama(E_[13], 70, (.36, .47, .18), .6, n=8, denso=2.6),
 lambda: palma(E_[13], (.24, .36, .13)), lambda: palma(E_[13], (.42, .33, .17), abre=.75),
 lambda: abanico(E_[13], (.29, .41, .15)), lambda: abanico(E_[13], (.45, .36, .22)),
 lambda: rama(E_[22], 46, (.28, .40, .14), .6, denso=1.5, flor=(.88, .36, .56), nf=20, tf=26), lambda: rama(E_[22], 44, (.28, .39, .15), .6, denso=1.4, flor=(.80, .12, .10), nf=26, tf=24),
 lambda: rama(E_[2], 90, (.25, .38, .13), .5, denso=.9), lambda: rama(E_[2], 84, (.27, .39, .14), .5, denso=.9, flor=(.90, .45, .60), nf=18, tf=26),
 lambda: conifera((.16, .28, .12)), lambda: conifera((.20, .31, .14)),
 lambda: rama(E_[24], 20, (.42, .30, .16), .85, denso=.18, tallo=(86, 74, 60)), lambda: rama(E_[24], 20, (.42, .30, .16), .85, denso=.06, tallo=(96, 86, 74))]
AT = Image.new('RGBA', (NC*CEL, NF*CEL))
for i, f in enumerate(C): AT.paste(f(), (i % NC*CEL, i//NC*CEL))
for j, b in enumerate(('Bark001', 'Bark007', 'Bark012', 'Bark004')):
    try: q = lee(f'{Z}/B_{b}.zip', '_Color').convert('RGBA').resize((CEL, CEL))
    except Exception as e: print(b, e); q = AT.crop((0, 0, 1, 1)).resize((CEL, CEL))
    q.putalpha(255); AT.paste(q, ((28+j) % NC*CEL, (28+j)//NC*CEL))
# el color se extiende fuera del recorte para que no salgan bordes negros de lejos
A = np.asarray(AT).astype('f4'); a = A[..., 3:]/255; rgb = A[..., :3]*a; w = a.copy(); out = np.where(a > .6, A[..., :3], 0); m = (a > .6).astype('f4'); from scipy import ndimage as nd
fill = np.zeros_like(rgb); pw = np.zeros_like(a)
for sg, k in ((2, 1), (8, .02), (40, .0005)): g = np.dstack([nd.gaussian_filter(m[..., 0], sg)]); fill += np.dstack([nd.gaussian_filter(out[..., c], sg) for c in range(3)])*k; pw += g*k
fill /= np.maximum(pw, 1e-6); col = np.where(a > .6, A[..., :3], fill); S = np.vstack([col, np.repeat(A[..., 3:], 3, 2)]); Image.fromarray(np.clip(S, 0, 255).astype('u1')).save(REPO+'/assets/arboles.webp', quality=82, method=6)
Image.fromarray(np.clip(np.where(A[..., 3:] > 110, A[..., :3], (150, 160, 180)), 0, 255).astype('u1')).resize((2048, 1024)).save(Z+'/atlas.png')

# ---------- formas ----------
def uv(c, u, v): return ((c % NC+.012+u*.976)/NC, 1-(c//NC+1-(.012+v*.976))/NF)      # v hacia arriba dentro de la casilla
class M:
    def __init__(s): s.p, s.n, s.t, s.c, s.i = [], [], [], [], []
    def v(s, p, n, t, c): s.p.append(p); s.n.append(n); s.t.append(t); s.c.append(c); return len(s.p)-1
    def tubo(s, P, R, lados, cz, col=1.):
        P = np.array(P, float); prev = None; L = 0
        for k, (p, r) in enumerate(zip(P, R)):
            d = P[min(k+1, len(P)-1)]-P[max(0, k-1)]; d /= np.linalg.norm(d)+1e-9; x = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x); L += np.linalg.norm(p-P[k-1]) if k else 0; vv = L/2.2 % 2; vv = vv if vv <= 1 else 2-vv; ring = []
            for j in range(lados+1): a = j/lados*2*np.pi; n = x*np.cos(a)+y*np.sin(a); ring.append(s.v(p+n*r, n, uv(28+cz, j/lados, vv), col*(.55+.45*min(1, k/2+.3))))
            if prev: 
                for j in range(lados): s.i += [prev[j], prev[j+1], ring[j+1], prev[j], ring[j+1], ring[j]]
            prev = ring
    def carta(s, p, d, w, l, cz, cen, eje, luz, dobla=.0, seg=1, cae=0.):
        """Ramo: nace en p, crece hacia d; w ancho, l largo."""
        d = np.array(d, float); d /= np.linalg.norm(d)+1e-9; x = np.cross(d, eje); x /= np.linalg.norm(x)+1e-9; n = np.cross(x, d); prev = None; u0, u1 = (1, 0) if rn.random() < .5 else (0, 1); q = np.array(p, float); dd = d.copy()
        for k in range(seg+1):
            t = k/seg; fila = []
            for sd, uu in ((-1, u0), (1, u1)):
                P = q+x*sd*w/2-n*abs(dobla)*w; N = P-cen; N /= np.linalg.norm(N)+1e-9; N = N*.8+np.array([0, .35, 0]); N /= np.linalg.norm(N); fila.append(s.v(P, N, uv(cz, uu, t), luz*(.78+.30*t)))
            if prev: s.i += [prev[0], prev[1], fila[1], prev[0], fila[1], fila[0]]
            prev = fila; dd = dd+np.array([0, -cae/seg, 0]); q = q+dd/np.linalg.norm(dd)*l/seg
    def fin(s, H): return dict(p=np.array(s.p), n=np.array(s.n), t=np.array(s.t), c=np.clip(np.array(s.c), 0, 1.25), i=np.array(s.i), H=H, nt=getattr(s, 'nt', 0))
def frondoso(cz, H=9., tr=.30, rc=(3.2, 2.7), n=62, tam=2.5, bark=0, ramas=6, forma='ovalo', cae=.35, alt=None, r0=.24, curva=.4):
    """Tronco, ramas maestras y ramos en la corteza de la copa: dentro casi no se ve nada."""
    m = M(); ht = H*tr; cy = ht+(H-ht)*.50; Rx, Ry = rc[0], (H-ht)*.52; cen = np.array([0, cy-Ry*.35, 0]); b = rn.normal(size=2)*curva*.4; tr_ = [np.array([b[0]*(k/5)**2, ht*k/5*1.05-.15, b[1]*(k/5)**2]) for k in range(6)]; m.tubo(tr_, [r0*(1.35 if k == 0 else 1.-.07*k) for k in range(6)], 7, bark); top = tr_[-1]; pt = []
    for k in range(ramas): a = k/ramas*6.283+rn.random()*.6; e = np.array([np.cos(a)*Rx*.62, cy-ht+(rn.random()-.35)*Ry*.8, np.sin(a)*Rx*.62]); mid = top+e*np.array([.5, .42, .5]); m.tubo([top-np.array([0, .3, 0]), mid, top+e], [r0*.55, r0*.32, r0*.12], 4, bark, .8)
    m.nt = len(m.i); g = np.pi*(3-5**.5)
    for k in range(n):
        y = 1-(k+.5)/n*1.72; r = np.sqrt(max(0, 1-y*y)); a = k*g; u = np.array([np.cos(a)*r, y, np.sin(a)*r]); s = .72+.30*rn.random()+.12*np.sin(a*3+k*.2)
        if forma == 'copa': q = np.array([u[0]*Rx*(1.05 if y > 0 else .7), u[1]*Ry, u[2]*Rx*(1.05 if y > 0 else .7)])      # ancha arriba
        elif forma == 'llama': f = .35+.65*np.sqrt(max(0, 1-((y+.25)/1.25)**2)) if y > -.25 else .85; q = np.array([np.cos(a)*Rx*f, y*Ry, np.sin(a)*Rx*f])
        else: q = np.array([u[0]*Rx, u[1]*Ry, u[2]*Rx])
        P = np.array([0, cy, 0])+q*s*.80; d = u*np.array([1, .8, 1])+rn.normal(size=3)*.28+np.array([0, .25, 0]); luz = .50+.55*np.clip((P[1]-ht)/(H-ht), 0, 1)*(.65+.35*s); T = tam*(.8+rn.random()*.4)
        for z in range(2): e = rn.normal(size=3); e = e/np.linalg.norm(e)*.7+u*(.9 if z == 0 else .1)+np.array([0, .5, 0]); m.carta(P-d/np.linalg.norm(d)*T*.42, d+rn.normal(size=3)*.2, T, T, cz+(1 if (alt is None and k % 2) else 0) if alt is None else cz+alt, cen, e, luz, .10, 2, cae)
    return m.fin(H)
def palmera(cz, H, n, l, r0, bark, abanico_=False, falda=0, w=1.5):
    m = M(); ht = H-l*.42; b = rn.normal(size=2)*.5; m.tubo([np.array([b[0]*(k/6)**2, ht*k/6-.1, b[1]*(k/6)**2]) for k in range(7)], [r0*(1.4 if k == 0 else 1.) for k in range(7)], 8, bark); top = np.array([b[0], ht, b[1]]); cen = top-np.array([0, 1.2, 0])
    for k in range(n+falda):
        a = k*2.39996; t = k/n; seca = k >= n; el = (1.25-1.75*t if not seca else -1.1-.3*rn.random()); d = np.array([np.cos(a)*np.cos(el), np.sin(el), np.sin(a)*np.cos(el)]); luz = (.62+.45*(1-t)) if not seca else .6; L = l*(.85+rn.random()*.25)*(.8 if seca else 1); m.carta(top+d*.12, d, L*w/2.2 if abanico_ else w, L, cz+seca, cen, np.array([0, 1., 0])*(1 if abs(el) < 1.35 else 0)+np.array([np.sin(a), .2, -np.cos(a)])*(.0 if abs(el) < 1.35 else 1), luz, .12, 1 if seca else 4, .9 if not abanico_ else .5)
    return m.fin(H)
def conica(cz, H, R, pisos, bark):
    m = M(); m.tubo([np.array([0, H*k/4*.98-.1, 0]) for k in range(5)], [.22*(1-k/4.6) for k in range(5)], 6, bark)
    for k in range(pisos):
        t = k/(pisos-1); y = H*(.16+.80*t); r = R*(1-t)**.8+.25; q = max(4, round(8*(1-t)+3))
        for j in range(q): a = j/q*6.283+k*1.1+rn.random()*.3; d = np.array([np.cos(a), .10+.5*t-.15*rn.random(), np.sin(a)]); m.carta(np.array([0, y, 0]), d, r*1.05, r*1.15, cz+(j+k) % 2, np.array([0, y-1.2, 0]), np.array([0, 1., 0])+rn.normal(size=3)*.35, .55+.5*t, .14, 2, .35)
    return m.fin(H)
def pelado(H):
    m = M(); m.tubo([np.array([.1*k*rn.normal()*.4, H*.42*k/4-.1, .1*k*rn.normal()*.4]) for k in range(5)], [.24*(1-k*.12) for k in range(5)], 7, 3); top = np.array(m.p[-1])
    for k in range(9): a = k*2.4; e = np.array([np.cos(a)*(1.1+rn.random()), H*(.22+.3*rn.random()), np.sin(a)*(1.1+rn.random())]); b = np.array([0, H*.40, 0]); m.tubo([b, b+e*np.array([.55, .45, .55]), b+e], [.12, .07, .03], 4, 3); [m.carta(b+e*np.array([.8, .8, .8]), e+rn.normal(size=3)*.7, 1.9, 2.1, 26+z % 2, b, rn.normal(size=3), .9, .05, 1) for z in range(3)]
    return m.fin(H)
G = {'ar_0a': frondoso(0, 12, .28, (4., 0), 74, 3.0, 1, 7), 'ar_0b': frondoso(0, 10, .30, (3.4, 0), 60, 2.7, 1, 6), 'ar_1a': frondoso(2, 7, .34, (2.9, 0), 52, 2.4, 0, 5, 'copa'), 'ar_1b': frondoso(2, 6.4, .32, (2.6, 0), 46, 2.3, 0, 5), 'ar_2a': frondoso(4, 9, .27, (3., 0), 60, 2.5, 0, 6), 'ar_2b': frondoso(4, 8, .27, (2.6, 0), 52, 2.3, 2, 6), 'ar_3a': frondoso(6, 13, .34, (5.4, 0), 84, 3.3, 2, 8, 'copa', .5), 'ar_3b': frondoso(6, 12, .36, (4.9, 0), 76, 3.2, 2, 7, 'copa', .5),
     'ar_4a': frondoso(8, 9, .34, (3.6, 0), 58, 2.7, 0, 6, 'copa'), 'ar_4b': frondoso(8, 8, .34, (3.2, 0), 52, 2.6, 0, 6, 'copa', alt=1), 'ar_5a': frondoso(10, 18, .38, (3.9, 0), 78, 3.4, 3, 7, 'ovalo', .9, r0=.34), 'ar_5b': frondoso(10, 16, .36, (4.4, 0), 74, 3.3, 3, 7, 'ovalo', .8, r0=.36), 'ar_6a': frondoso(12, 15, .10, (1.5, 0), 66, 2.1, 1, 4, 'llama', .1), 'ar_7a': frondoso(14, 7.5, .32, (3.4, 0), 66, 2.9, 0, 6, 'copa', 1.9),
     'ar_8a': palmera(16, 11, 34, 4.2, .42, 2, w=1.7), 'ar_8b': palmera(16, 7, 28, 3.2, .30, 2, w=1.5), 'ar_9a': palmera(18, 15, 26, 2.3, .22, 1, True, 12, w=2.2), 'ar_9b': palmera(18, 10, 24, 2.2, .20, 1, True, 10, w=2.2), 'ar_10a': frondoso(20, 9, .30, (3.1, 0), 50, 2.5, 1, 6, 'copa', alt=0, r0=.42), 'ar_10b': frondoso(20, 6, .30, (2.4, 0), 42, 2.1, 0, 5, alt=1), 'ar_11a': frondoso(22, 2.2, .06, (1.2, 0), 26, 1.3, 0, 3, r0=.07), 'ar_11b': frondoso(22, 2., .06, (1.1, 0), 24, 1.2, 0, 3, r0=.07),
     'ar_12a': conica(24, 13, 3.0, 13, 2), 'ar_12b': conica(24, 9, 1.5, 12, 2), 'ar_13a': pelado(8.)}
J = {}; B = []; off = 0
for k, g in G.items():
    n = len(g['p']); P = np.round(g['p']*256).astype('<i2'); N = np.round(np.hstack([g['n'], np.zeros((n, 1))])*127).astype('i1'); T = np.round(np.clip(g['t'], 0, 1)*65535).astype('<u2'); K = np.round(np.clip(g['c']*200, 0, 255)).astype('u1'); I = g['i'].astype('<u2'); J[k] = [n, len(I), g['H'], g['nt']]; B += [P.tobytes(), N.tobytes(), T.tobytes(), K.tobytes(), I.tobytes()]
raw = b''.join(B); json.dump({'h': J, 'd': base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()}, open(REPO+'/assets/arboles.json', 'w'), separators=(',', ':')); print({k: v[1]//3 for k, v in J.items()}, len(raw))
