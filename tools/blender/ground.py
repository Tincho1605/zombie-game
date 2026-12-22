"""Texturas de suelo en mosaico: arena con ondas y huellas, variación amplia, sangre y quemaduras."""
import numpy as np, os
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets'); rng = np.random.default_rng(4)
def spec(n, beta, lo=1, hi=1e9, aniso=None):
    """Ruido tileable por espectro 1/f^beta; aniso=(ángulo, estiramiento)."""
    f = np.fft.fftfreq(n)*n; X, Y = np.meshgrid(f, f)
    if aniso: a, k = aniso; X, Y = (X*np.cos(a)+Y*np.sin(a)), (-X*np.sin(a)+Y*np.cos(a))*k
    R = np.hypot(X, Y); R[0, 0] = 1; A = R**-beta*((R >= lo) & (R <= hi)); A[0, 0] = 0; z = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n)))*A).real; return z/z.std()
def light(h, k, d=(-.72, -.70)):
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/2; gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))/2; return np.clip(1+k*(gx*d[0]+gy*d[1])*-1, .55, 1.4)
def rgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)
def sand(n=1024):
    h = spec(n, 1.7, 3)*1.0; rip = spec(n, 1.2, 26, 70, (1.05, 3.2)); mask = 1/(1+np.exp(-3*(spec(n, 2.2, 1, 9)-.1))); grain = spec(n, .15, 120)
    H = h*3.2+rip*mask*1.5+grain*.35
    # huellas y piedrecitas
    yy, xx = np.mgrid[0:n, 0:n]
    def stamp(x, y, rx, ry, a, z):
        r = int(max(rx, ry)*2+2); ys, xs = np.mgrid[-r:r+1, -r:r+1]; u = xs*np.cos(a)+ys*np.sin(a); v = -xs*np.sin(a)+ys*np.cos(a); q = np.exp(-((u/rx)**2+(v/ry)**2)**2); np.add.at(H, ((ys+int(y)) % n, (xs+int(x)) % n), z*q)
    for _ in range(26):
        x, y, a = rng.uniform(0, n, 2).tolist()+[rng.uniform(0, 6.28)]
        for i in range(rng.integers(8, 22)): s = 1 if i % 2 else -1; stamp(x-np.sin(a)*s*9, y+np.cos(a)*s*9, 10, 4.5, a, -2.6); x += np.cos(a)*30; y += np.sin(a)*30; a += rng.normal(0, .08)
    st = np.zeros((n, n))
    for _ in range(700): x, y, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(1, 3.4)*(1 if rng.random() < .93 else 2); stamp(x, y, r, r*.8, 0, r*1.3)
    L = light(H, .30); t = np.clip(.5+h*.17+grain*.05, 0, 1)[..., None]; c = rgb('#b98a55')*(1-t)+rgb('#d9b27a')*t; c = c*L[..., None]; c *= (1+.05*spec(n, 1.0, 40)[..., None]); Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f'{OUT}/g_sand.webp', quality=88, method=6)
def macro(n=512):
    a = spec(n, 2.0, 1); b = spec(n, 1.8, 2); s = spec(n, 1.9, 2, 60, (.5, 3.0)); f = lambda z: np.clip(128+z*42, 0, 255); Image.fromarray(np.stack([f(a), f(b), f(s)], -1).astype('u1')).save(f'{OUT}/g_macro.webp', quality=90, method=6)
def splats(n=256):
    A = np.zeros((n*2, n*4, 4)); yy, xx = np.mgrid[-1:1:n*1j, -1:1:n*1j]; d = np.hypot(xx, yy); an = np.arctan2(yy, xx)
    for i in range(4):
        z = spec(n, 1.5, 2); k = np.clip((.58-d+z*.13)*7, 0, 1)
        for _ in range(60): r = rng.uniform(.3, .92); a = rng.uniform(0, 6.28); w = rng.uniform(.008, .035)*(1.3-r); k = np.maximum(k, np.clip((w-np.hypot(xx-np.cos(a)*r, yy-np.sin(a)*r))*90, 0, 1))
        g = np.clip(.75+.25*spec(n, 1.2, 3), .3, 1.3); A[:n, i*n:(i+1)*n, :3] = rgb('#5e1510')*g[..., None]; A[:n, i*n:(i+1)*n, 3] = k*215*np.clip(1.2-d, 0, 1)
        ray = np.interp(an, np.linspace(-np.pi, np.pi, 49), np.r_[(r_ := rng.uniform(.5, 1, 48)), r_[0]]); k = np.clip(1.15*(1-d/ray)+z*.12, 0, 1)**1.2; A[n:, i*n:(i+1)*n, :3] = rgb('#17110d'); A[n:, i*n:(i+1)*n, 3] = np.clip(k*300, 0, 225)*(d < .97)
    Image.fromarray(np.clip(A, 0, 255).astype('u1'), 'RGBA').save(f'{OUT}/g_splats.webp', quality=85, method=6)
def snow(n=1024):
    """Nieve con crestas de viento, huellas hundidas y brillo azulado en las sombras."""
    h = spec(n, 1.9, 2); rip = spec(n, 1.4, 14, 46, (.5, 2.6)); mask = 1/(1+np.exp(-3*(spec(n, 2.2, 1, 7)))); g = spec(n, .1, 160); L = light(h*4+rip*mask*2.4+g*.25, .22); t = np.clip(.5+h*.16, 0, 1)[..., None]
    c = rgb('#c3d2e6')*(1-t)+rgb('#eef4fb')*t; c = c*(L[..., None]*.75+.25); shade = np.clip(1-L, 0, 1)[..., None]; c = c*(1-shade*.35)+rgb('#8ea8cc')*shade*.35; Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f'{OUT}/g_snow.webp', quality=88, method=6)
def grass(name, cols, blades, seed_mud, n=1024):
    """Pradera o suelo de selva: briznas cortas sobre tierra, con claros."""
    h = spec(n, 1.8, 2); fine = spec(n, .35, 60, 420, (1.2, 2.2)); fine2 = spec(n, .35, 60, 420, (2.6, 2.2)); mix = 1/(1+np.exp(-4*spec(n, 1.6, 4, 30))); b = fine*mix+fine2*(1-mix); clump = spec(n, 1.3, 10, 90); L = light(h*2.4+clump*1.3+b*blades, .26); t = np.clip(.5+h*.13+clump*.16+b*.10, 0, 1)[..., None]
    c = rgb(cols[0])*(1-t)+rgb(cols[1])*t; mud = 1/(1+np.exp(-7*(spec(n, 1.7, 2, 40)-seed_mud)))[..., None]; c = c*(1-mud)+(rgb(cols[2])*(1-t*.5)+rgb(cols[3])*t*.5)*mud; c = c*L[..., None]; Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=86, method=6)
import sys
if len(sys.argv) < 2: sand(); macro(); splats()
snow(); grass('g_jungle', ('#2f4a22', '#5c7d35', '#4a3a26', '#6e5a3c'), .5, .9); grass('g_valley', ('#5f7a32', '#a3ad55', '#8a7348', '#b39a66'), .5, 1.25)
