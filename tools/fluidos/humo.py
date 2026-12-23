"""Simulador de humo y fuego para las explosiones del juego.

Resuelve un fluido incompresible con flotación, combustión y polvo arrastrado, y lo dibuja con la cámara y el sol
del juego. No guarda colores: guarda por separado la luz del sol (G), la del cielo (R), el calor (B) y la opacidad (A),
para que el motor lo tiña según el bioma y la hora. Un segundo atlas lleva la velocidad de lo que se ve (R, G) y la
proporción de tierra (B): con la velocidad el motor funde un fotograma con el siguiente sin que se vean dobles.

  python humo.py <efecto> sim [semilla]     simula y guarda el estado de cada fotograma
  python humo.py <efecto> draw [paso] [n]   dibuja (1 de cada <paso>)
  python humo.py pack                       monta los atlas en assets/ y la tabla src/engine/fx_table.js
"""
import json, math, os, sys, time
import numpy as np, scipy.fft as sf
from numba import njit, prange, set_num_threads
from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter, zoom
F = np.float32; TH = int(os.environ.get('HILOS', 4)); set_num_threads(TH); TMP = os.environ.get('FXTMP', '/tmp/humo'); os.makedirs(TMP, exist_ok=True)
CAM = np.array([1, -1, math.sqrt(2)*math.tan(math.radians(42))]); CAM /= np.linalg.norm(CAM); SUN = np.array([-1.35, -.65, 1.15]); SUN /= np.linalg.norm(SUN)
RT = np.array([1, 1, 0])/math.sqrt(2); UP = np.cross(CAM, RT); UP = UP if UP[2] > 0 else -UP

# ---------------------------------------------------------------- transporte
@njit(fastmath=True, inline='always')
def tri(a, x, y, z):
    nx, ny, nz = a.shape; x = min(max(x, 0.), nx-1.001); y = min(max(y, 0.), ny-1.001); z = min(max(z, 0.), nz-1.001); i = int(x); j = int(y); k = int(z); fx = x-i; fy = y-j; fz = z-k
    return ((a[i, j, k]*(1-fz)+a[i, j, k+1]*fz)*(1-fy)+(a[i, j+1, k]*(1-fz)+a[i, j+1, k+1]*fz)*fy)*(1-fx)+((a[i+1, j, k]*(1-fz)+a[i+1, j, k+1]*fz)*(1-fy)+(a[i+1, j+1, k]*(1-fz)+a[i+1, j+1, k+1]*fz)*fy)*fx
@njit(parallel=True, fastmath=True, cache=True)
def adv(a, u, v, w, c):
    o = np.empty_like(a); nx, ny, nz = a.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                mx = i-.5*c*u[i, j, k]; my = j-.5*c*v[i, j, k]; mz = k-.5*c*w[i, j, k]; o[i, j, k] = tri(a, i-c*tri(u, mx, my, mz), j-c*tri(v, mx, my, mz), k-c*tri(w, mx, my, mz))
    return o
@njit(parallel=True, fastmath=True, cache=True)
def fix(a, f, b, u, v, w, c):
    o = np.empty_like(a); nx, ny, nz = a.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x = min(max(i-c*u[i, j, k], 0.), nx-1.001); y = min(max(j-c*v[i, j, k], 0.), ny-1.001); z = min(max(k-c*w[i, j, k], 0.), nz-1.001); I = int(x); J = int(y); K = int(z); lo = 1e9; hi = -1e9
                for p in range(2):
                    for q in range(2):
                        for r in range(2): e = a[I+p, J+q, K+r]; lo = min(lo, e); hi = max(hi, e)
                o[i, j, k] = min(max(f[i, j, k]+.5*(a[i, j, k]-b[i, j, k]), lo), hi)
    return o
def mac(a, u, v, w, c): f = adv(a, u, v, w, c); return fix(a, f, adv(f, u, v, w, -c), u, v, w, c)
@njit(parallel=True, fastmath=True, cache=True)
def confine(u, v, w, e):
    """Devuelve los remolinos que la malla se come."""
    nx, ny, nz = u.shape; X = np.zeros_like(u); Y = np.zeros_like(u); Z = np.zeros_like(u); M = np.zeros_like(u)
    for i in prange(1, nx-1):
        for j in range(1, ny-1):
            for k in range(1, nz-1):
                a = .5*(w[i, j+1, k]-w[i, j-1, k]-v[i, j, k+1]+v[i, j, k-1]); b = .5*(u[i, j, k+1]-u[i, j, k-1]-w[i+1, j, k]+w[i-1, j, k]); c = .5*(v[i+1, j, k]-v[i-1, j, k]-u[i, j+1, k]+u[i, j-1, k]); X[i, j, k] = a; Y[i, j, k] = b; Z[i, j, k] = c; M[i, j, k] = math.sqrt(a*a+b*b+c*c)
    for i in prange(2, nx-2):
        for j in range(2, ny-2):
            for k in range(2, nz-2):
                a = .5*(M[i+1, j, k]-M[i-1, j, k]); b = .5*(M[i, j+1, k]-M[i, j-1, k]); c = .5*(M[i, j, k+1]-M[i, j, k-1]); l = e/(math.sqrt(a*a+b*b+c*c)+1e-3); a *= l; b *= l; c *= l
                u[i, j, k] += b*Z[i, j, k]-c*Y[i, j, k]; v[i, j, k] += c*X[i, j, k]-a*Z[i, j, k]; w[i, j, k] += a*Y[i, j, k]-b*X[i, j, k]

class Sim:
    """Caja de W×W×H metros con suelo; los lados son periódicos y el techo, cerrado."""
    def __init__(s, W, H, n, seed=3):
        s.W, s.H, s.n = W, H, n; s.dx = dx = W/n; s.nz = nz = int(round(H/dx)); N = s.N = (n, n, nz); s.rng = np.random.default_rng(seed); s.t = 0.
        s.kx = (2*np.pi*sf.fftfreq(n))[:, None, None].astype(F); s.ky = (2*np.pi*sf.rfftfreq(n))[None, :, None].astype(F); s.kz = (np.pi*np.arange(nz)/nz)[None, None, :].astype(F); s.K2 = s.kx**2+s.ky**2+s.kz**2; s.K2[0, 0, 0] = 1; s.damp = np.exp(-(s.K2/np.pi**2)**4*.5).astype(F)
        c = (np.arange(n)+.5)*dx-W/2; s.X, s.Y, s.Z = [a.astype(F) for a in np.meshgrid(c, c, (np.arange(nz)+.5)*dx, indexing='ij')]
        s.u, s.v, s.w, s.sm, s.du, s.T = [np.zeros(N, F) for _ in range(6)]; s.mc = [[s.X.copy(), s.Y.copy(), s.Z.copy()] for _ in range(2)]; s.age = [0., .5]; s.per = 1.2; s.jets = []; s.eddies = []; s.rough = None
    def fw(s, a, odd=0): return sf.rfftn((sf.dst if odd else sf.dct)(a, 2, axis=2, workers=TH), axes=(0, 1), workers=TH)
    def bk(s, A, odd=0): return (sf.idst if odd else sf.idct)(sf.irfftn(A, s=(s.n, s.n), axes=(0, 1), workers=TH), 2, axis=2, workers=TH).astype(F)
    def project(s, S=None):
        U, V, Wt = s.fw(s.u), s.fw(s.v), s.fw(s.w, 1); Wc = np.zeros_like(Wt); Wc[:, :, 1:] = Wt[:, :, :-1]; D = 1j*s.kx*U+1j*s.ky*V+s.kz*Wc
        if S is not None: D = D-s.fw(S)
        P = -D/s.K2; P[0, 0, 0] = 0; U -= 1j*s.kx*P; V -= 1j*s.ky*P; Wc += s.kz*P; Wt[:, :, :-1] = Wc[:, :, 1:]; s.u, s.v, s.w = s.bk(U*s.damp), s.bk(V*s.damp), s.bk(Wt*s.damp, 1)
    def noise(s, sc):
        n = [max(2, int(math.ceil(s.W/sc))+2)]*2+[max(2, int(math.ceil(s.H/sc))+2)]; z = zoom(s.rng.standard_normal(n).astype(F), [N/(m-1) for N, m in zip(s.N, n)], order=1)[:s.n, :s.n, :s.nz]; return np.pad(z, [(0, N-m) for N, m in zip(s.N, z.shape)], mode='edge')
    def eddy(s, lo, hi, amp):
        """Campo de remolinos de tamaño entre lo y hi metros, sin divergencia."""
        k = np.sqrt(s.kx**2+s.ky**2+s.kz**2)/s.dx; B = np.exp(-((np.log(k+1e-6)-math.log(2*math.pi/math.sqrt(lo*hi)))/.55)**2); q = [s.bk(s.fw(s.rng.standard_normal(s.N).astype(F))*B) for _ in range(3)]; g = lambda a, ax: np.gradient(a, axis=ax)
        c = [g(q[2], 1)-g(q[1], 2), g(q[0], 2)-g(q[2], 0), g(q[1], 0)-g(q[0], 1)]; m = math.sqrt(sum(float((x**2).mean()) for x in c)); s.eddies.append((amp, [(x/m).astype(F) for x in c]))
    def dist(s, x=0, y=0, z=0, sx=1, sz=1): return np.sqrt(((s.X-x)/sx)**2+((s.Y-y)/sx)**2+((s.Z-z)/sz)**2)
    def jet(s, x, y, z, vx, vy, vz, r, life, dust=1.2, smoke=0, hot=0, g=11): s.jets.append([x, y, z, vx, vy, vz, r, life, 0., dust, smoke, hot, g])
    def step(s, dt, src, buoy=30, weight=1.6, cool=.55, burn=.12, swirl=.27, thin=.02, settle=.1, stir=1.):
        c = dt/s.dx; u0, v0, w0 = s.u, s.v, s.w; s.u, s.v, s.w, s.sm, s.du, s.T = [mac(a, u0, v0, w0, c) for a in (s.u, s.v, s.w, s.sm, s.du, s.T)]
        s.w += dt*(buoy*np.minimum(s.T, 2.2)+.9*np.minimum(s.sm, 1)-weight*np.minimum(s.du, 1.4)); s.T *= math.exp(-dt*cool); s.T -= dt*burn*s.T*s.T; s.sm *= 1-dt*thin; s.du *= 1-dt*settle
        if s.eddies and stir > 0:
            e = np.clip((s.sm+s.du)*1.4, 0, 1)
            for a, f in s.eddies:
                r = int(s.t*7)*2; b = a*dt*stir*e
                for q, h in zip((s.u, s.v, s.w), f): q += b*np.roll(h, r, 2)
        for i in range(2):
            s.mc[i] = [adv(a, u0, v0, w0, c) for a in s.mc[i]]; s.age[i] += dt/s.per
            if s.age[i] >= 1: s.age[i] -= 1; s.mc[i] = [s.X.copy(), s.Y.copy(), s.Z.copy()]
        S = src(s, dt); dx = s.dx; W = s.W
        for q in s.jets:
            q[8] += dt; k = 1-q[8]/q[7]
            if k > 0 and q[2] > -.2:
                r = max(2, int(q[6]*1.7/dx))+1; i, j, l = int((q[0]+W/2)/dx), int((q[1]+W/2)/dx), int(q[2]/dx); sl = (slice(max(0, i-r), i+r+1), slice(max(0, j-r), j+r+1), slice(max(0, l-r), l+r+1)); d = np.sqrt((s.X[sl]-q[0])**2+(s.Y[sl]-q[1])**2+(s.Z[sl]-q[2])**2)
                if d.size:
                    g = np.clip(1.5-d/q[6], 0, 1)*k**.6*(1 if s.rough is None else np.clip(.75+.6*s.rough[sl], .1, 1.5))
                    if q[9]: s.du[sl] = np.maximum(s.du[sl], g*q[9])
                    if q[10]: s.sm[sl] = np.maximum(s.sm[sl], g*q[10])
                    if q[11]: s.T[sl] = np.maximum(s.T[sl], g*q[11]*k)
                    for a, o in ((s.u, 3), (s.v, 4), (s.w, 5)): a[sl] += (q[o]-a[sl])*g*.5
            q[5] -= q[12]*dt; q[0] += q[3]*dt; q[1] += q[4]*dt; q[2] += q[5]*dt; q[3] *= 1-.5*dt; q[4] *= 1-.5*dt
        s.jets = [q for q in s.jets if q[8] < q[7]]; np.minimum(s.du, 1.8, out=s.du); confine(s.u, s.v, s.w, swirl/dx*dt); s.project(S); s.t += dt
    def lift(s, dt, k=.42, v0=3.5, top=.9, tex=None):
        """Polvo que levanta el viento de la onda a ras de suelo."""
        g = np.sqrt(s.u[:, :, 1]**2+s.v[:, :, 1]**2)
        for q in range(max(1, int(top/s.dx))): s.du[:, :, q] += dt*np.clip(g-v0, 0, 16)*k*(1 if tex is None else np.clip(.6+.7*tex, 0, 1.6))
    def save(s, path):
        h = lambda a: zoom(a, .5, order=1).astype(np.float16); f = lambda a: a.astype(np.float16)
        np.savez_compressed(path, sm=f(s.sm), du=f(s.du), T=f(s.T), u=h(s.u), v=h(s.v), w=h(s.w), mc=np.array([[h(a-b) for a, b in zip(m, (s.X, s.Y, s.Z))] for m in s.mc]), age=s.age, t=s.t, W=s.W, H=s.H)

# ---------------------------------------------------------------- dibujo
_r = np.random.default_rng(1); PERM = np.concatenate([_r.permutation(256)]*3).astype(np.int32); GR = _r.standard_normal((256, 3)).astype(F); GR /= np.linalg.norm(GR, axis=1)[:, None]
@njit(fastmath=True, inline='always')
def pn(x, y, z, P, G):
    i = math.floor(x); j = math.floor(y); k = math.floor(z); x -= i; y -= j; z -= k; i = int(i) & 255; j = int(j) & 255; k = int(k) & 255; a = x*x*x*(x*(x*6-15)+10); b = y*y*y*(y*(y*6-15)+10); c = z*z*z*(z*(z*6-15)+10); o = 0.
    for p in range(2):
        for q in range(2):
            for r in range(2): g = P[P[P[i+p]+j+q]+k+r]; o += (G[g, 0]*(x-p)+G[g, 1]*(y-q)+G[g, 2]*(z-r))*(a if p else 1-a)*(b if q else 1-b)*(c if r else 1-c)
    return o
@njit(fastmath=True, inline='always')
def billow(x, y, z, P, G):
    """Coliflor: bultos redondos separados por pliegues, en cinco tamaños."""
    a = abs(pn(x, y, z, P, G)); b = abs(pn(x*2.07+5, y*2.07, z*2.07, P, G)); c = abs(pn(x*4.3, y*4.3+9, z*4.3, P, G)); d = abs(pn(x*8.9, y*8.9, z*8.9+4, P, G)); return .50*a+.30*b+.17*c+.09*d
@njit(fastmath=True, inline='always')
def fetch(a, x, y, z, o, m):
    nx, ny, nz, _ = a.shape; x = min(max(x, 0.), nx-1.001); y = min(max(y, 0.), ny-1.001); z = min(max(z, 0.), nz-1.001); i = int(x); j = int(y); k = int(z); fx = x-i; fy = y-j; fz = z-k; A = (1-fx)*(1-fy); B = (1-fx)*fy; C = fx*(1-fy); D = fx*fy
    for q in range(m): o[q] = (A*a[i, j, k, q]+B*a[i, j+1, k, q]+C*a[i+1, j, k, q]+D*a[i+1, j+1, k, q])*(1-fz)+(A*a[i, j, k+1, q]+B*a[i, j+1, k+1, q]+C*a[i+1, j, k+1, q]+D*a[i+1, j+1, k+1, q])*fz
@njit(fastmath=True)
def dens(x, y, z, D, M, hi, lo, wt, P, G, amp, fq, cut, edge, o, m):
    """Densidad con detalle por debajo de la malla. Devuelve densidad; o = (humo, polvo, calor, pliegue)."""
    if z < -.5: return 0.
    top = tri(hi, x, y, z)
    if top < cut: o[2] = 0.; return 0.
    fetch(M, x*.5-.25, y*.5-.25, z*.5-.25, m, 9); n = 0.
    for p in range(2):
        if wt[p] > .01: n += wt[p]*billow(m[p*3]*fq, m[p*3+1]*fq, m[p*3+2]*fq, P, G)
    l = amp*(n-.16); x += m[6]*l; y += m[7]*l; z = max(0., z+m[8]*l); fetch(D, x, y, z, o, 3); t = o[0]+o[1]; o[3] = n; e = (t-cut)/edge
    if e <= 0: return 0.
    e = min(1., e); return e*e*(3-2*e)*min(2.2, .7+t)
@njit(parallel=True, fastmath=True, cache=True)
def shade(d, D, n, h):
    nx, ny, nz = d.shape; o = np.zeros_like(d)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                s = 0.; x = float(i); y = float(j); z = float(k)
                for q in range(n):
                    x += D[0]*h; y += D[1]*h; z += D[2]*h
                    if x < 0 or y < 0 or z < 0 or x > nx-1 or y > ny-1 or z > nz-1 or s > 14: break
                    s += tri(d, x, y, z)*h
                o[i, j, k] = s
    return o
NEAR = np.array([.35, .8, 1.5, 2.6, 4.2])
@njit(parallel=True, fastmath=True)
def march(D, M, V, hi, lo, sh, am, wt, P, G, iw, ih, sc, cx, cy, cam, sun, rt, up, dx, W, amp, fq, cut, edge, sig, near, z1, step):
    im = np.zeros((ih, iw, 4), np.float32); mv = np.zeros((ih, iw, 3), np.float32); nx, ny, nz, _ = D.shape; far = near[-1]; S = 130.*W/60
    for py in prange(ih):
        o = np.zeros(4); m = np.zeros(9); o2 = np.zeros(4); vv = np.zeros(3)
        for px in range(iw):
            a = cx+(px+.5-iw/2)*sc; b = cy+(ih/2-py-.5)*sc; ox = rt[0]*a+up[0]*b; oy = rt[1]*a+up[1]*b; oz = rt[2]*a+up[2]*b; tr = 1.; Ls = La = Lh = 0.; vx = vy = vq = vw = 0.; st = step; g = .06711056*px+.00583715*py; g = 52.9829189*(g-math.floor(g)); s = S-(g-math.floor(g))*st
            while s > -S:
                wz = oz+cam[2]*s; x = (ox+cam[0]*s+W/2)/dx-.5; y = (oy+cam[1]*s+W/2)/dx-.5; z = wz/dx-.5
                if wz < 0: break
                if x < 0 or y < 0 or x > nx-1 or y > ny-1 or z > nz-1: s -= st*3; continue
                if tri(hi, x, y, z) < cut: s -= max(st, dx*.8); continue
                s -= st; d = dens(x, y, z, D, M, hi, lo, wt, P, G, amp, fq, cut, edge, o, m); h = o[2]
                if d <= 0 and h < .05: continue
                al = 1-math.exp(-d*sig*st); q = o[1]/(o[0]+o[1]+1e-3); n = o[3]
                if tr*al > .004:
                    t = 0.; p = 0.
                    for i in range(near.shape[0]):
                        g = (p+near[i])*.5; w = near[i]-p; p = near[i]; t += dens(x+sun[0]*g/dx, y+sun[1]*g/dx, z+sun[2]*g/dx, D, M, hi, lo, wt, P, G, amp, fq, cut, edge, o2, m)*sig*w
                        if t > 9: break
                    t += tri(sh, (x+sun[0]*far/dx)*.5, (y+sun[1]*far/dx)*.5, (z+sun[2]*far/dx)*.5)*sig*dx*2; A = tri(am, x*.5, y*.5, max(z, 0.)*.5)*sig*dx*2; pw = 1-.35*math.exp(-t*1.4-d*.6)
                    Ls += tr*al*pw*(.70*math.exp(-t*.9)+.22*math.exp(-t*.25)+.08*math.exp(-t*.06)); La += tr*al*(.62*math.exp(-A*.38)+.38*math.exp(-A*.09))*(.42+.58*min(1., n*3.1))
                    fetch(V, x*.5, y*.5, max(z, 0.)*.5, vv, 3); k = tr*al; vx += k*(vv[0]*rt[0]+vv[1]*rt[1]+vv[2]*rt[2]); vy += k*(vv[0]*up[0]+vv[1]*up[1]+vv[2]*up[2]); vq += k*q; vw += k
                if h > .05: e = max(al, 1-math.exp(-h*st*z1)); Lh += tr*e*h; al = e
                tr *= 1-al
                if tr < .008: break
            r = 1-tr; im[py, px, 0] = La; im[py, px, 1] = Ls; im[py, px, 2] = Lh; im[py, px, 3] = r
            if vw > 1e-4: mv[py, px, 0] = vx/vw; mv[py, px, 1] = vy/vw; mv[py, px, 2] = vq/vw
    return im, mv
@njit(parallel=True, fastmath=True, cache=True)
def ground(D, sun, dr, sd, nl, nw, L0, L1, WW, dx, W, sig):
    """Sombra en el suelo: a lo largo (dr) y a lo ancho (sd) de la dirección contraria al sol."""
    o = np.zeros((nl, nw), np.float32); nx, ny, nz = D.shape
    for i in prange(nl):
        for j in range(nw):
            a = L0+(L1-L0)*(i+.5)/nl; b = WW*((j+.5)/nw-.5); x = dr[0]*a+sd[0]*b; y = dr[1]*a+sd[1]*b; q = 0.; s = 0.
            while q < 170. and s < 9.:
                q += dx*1.5; X = (x+sun[0]*q+W/2)/dx-.5; Y = (y+sun[1]*q+W/2)/dx-.5; Z = sun[2]*q/dx-.5
                if Z > nz-1: break
                if X < 0 or Y < 0 or X > nx-1 or Y > ny-1 or Z < 0: continue
                s += tri(D, X, Y, Z)*sig*dx*1.5
            o[i, j] = 1-math.exp(-s)
    return o
def box(sm, du, T, dx, W, cut, pad, asp):
    """Rectángulo de pantalla (centro y alto en metros) que encierra lo que se ve, con la proporción de la celda."""
    i, j, k = np.nonzero((sm+du > cut) | (T > .9)); x, y, z = (i+.5)*dx-W/2, (j+.5)*dx-W/2, (k+.5)*dx
    if not len(i): return [0., 1., 4.]
    a = x*RT[0]+y*RT[1]; b = x*UP[0]+y*UP[1]+z*UP[2]; a0, a1, b0, b1 = a.min()-pad, a.max()+pad, b.min()-pad, b.max()+pad; h = max(b1-b0, (a1-a0)/asp); return [float((a0+a1)/2), float((b0+b1)/2), float(h)]
def draw(st, iw, ih, o, rect=None, ss=1):
    sm, du, T = [st[k].astype(F) for k in ('sm', 'du', 'T')]; W = float(st['W']); n = sm.shape[0]; dx = W/n; cut, edge = o.get('cut', .16), o.get('edge', .16); q = min(1., max(0., float(st['t'])/o['T']*1.25-.25)); fd = o.get('fade', (cut, edge)); cut += (fd[0]-cut)*q; edge += (fd[1]-edge)*q; amp = o['amp']/dx; T = np.clip((T-o.get('cold', .95))*1.25, 0, 3).astype(F)
    c = (np.arange(n)+.5)*dx-W/2; z = (np.arange(sm.shape[2])+.5)*dx; B = [zoom(a, .5, order=1) for a in np.meshgrid(c, c, z, indexing='ij')]; mc = st['mc'].astype(F); g = [zoom(a, .5, order=1) for a in np.gradient(gaussian_filter(np.minimum(sm+du, 1.2), o.get('soft', 1.3)))]; l = np.sqrt(sum(a*a for a in g))+1e-4
    D = np.stack([sm, du, T], -1); M = np.stack([*(B[i]+mc[0, i] for i in range(3)), *(B[i]+mc[1, i]+17 for i in range(3)), *(a/l for a in g)], -1).astype(F); V = np.stack([st[k] for k in 'uvw'], -1).astype(F); tot = sm+du; R = 2*int(math.ceil(amp*.55))+3; hi = maximum_filter(np.maximum(tot, T*.4), R).astype(F); lo = tot
    ag = st['age']; wt = np.array([math.sin(math.pi*a)**2 for a in ag]); wt /= wt.sum(); d = np.clip((tot-cut)/edge, 0, 1)*np.minimum(2.2, .7+tot); q = [a//2*2 for a in d.shape]; h = d[:q[0], :q[1], :q[2]].reshape(q[0]//2, 2, q[1]//2, 2, q[2]//2, 2).mean((1, 3, 5)).astype(F)
    sh = shade(h, SUN, 80, 1.1); am = (shade(h, np.array([0, 0, 1.]), 26, 1.5)+shade(h, np.array([.7, .1, .7]), 20, 1.5)+shade(h, np.array([-.3, -.65, .7]), 20, 1.5))/3; asp = iw/ih; rect = rect or box(sm, du, T, dx, W, cut, o['amp']*.35+.3, asp)
    sig = o.get('sig', 2.2); im, mv = march(D, M, V, hi, lo, sh, am, wt, PERM, GR, iw*ss, ih*ss, rect[2]/ih/ss, rect[0], rect[1], CAM, SUN, RT, UP, dx, W, amp, 1/o['size'], cut, edge, sig, NEAR*o.get('near', 1), o.get('glow', 1.1), o.get('step', .22))
    if ss > 1: im, mv = [a.reshape(ih, ss, iw, ss, -1).mean((1, 3)) for a in (im, mv)]
    gs = None
    if 'shadow' in o: L0, L1, WW, nl, nw = o['shadow']; dr = np.array([-SUN[0], -SUN[1]]); dr /= np.linalg.norm(dr); gs = ground(h, SUN, dr, np.array([-dr[1], dr[0]]), nl, nw, L0, L1, WW, dx*2, W, sig*.35)
    return im, mv, rect, gs
def look(im, mv, smoke=(.62, .58, .53), dust=(.34, .26, .19), bg=(.72, .70, .69), sun=2.1, sky=.62):
    """Aproximación del material del juego, para revisar los fotogramas."""
    a = np.clip(im[..., 3:], 0, 1); al = np.array(smoke)*(1-mv[..., 2:])+np.array(dust)*mv[..., 2:]; h = im[..., 2:3]; c = al*(im[..., 1:2]*sun*np.array([1.05, .93, .78])+im[..., :1]*sky*np.array([.80, .90, 1.1]))+np.array([1., .36, .07])*h*3+np.array([1., .62, .2])*np.maximum(0, h-.45)*5+np.array([1., .9, .75])*np.maximum(0, h-1.1)*6
    c = c+np.array(bg)**2.2*(1-a)*1.2; c *= .7; c = np.clip(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14), 0, 1)**(1/2.2); return (c*255).astype('uint8')
