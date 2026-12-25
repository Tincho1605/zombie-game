"""Cabezas humanas a partir de la malla base y las pieles de MakeHuman (dominio público, CC0).
Hace falta descomprimir en una carpeta (variable MAKEHUMAN): `mpfb/` con el complemento MPFB y `sis/` con «makehuman_system_assets_cc0.zip».
  https://extensions.blender.org/add-ons/mpfb/   https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html
Aquí solo se lee y se deforma; el reparto de caras y su montaje están en caras.py."""
import os, gzip, json, glob
import numpy as np
from PIL import Image
R = os.environ.get('MAKEHUMAN', '/tmp/makehuman'); T = R+'/mpfb/data/targets/'; K = R+'/sis/'

def obj(ruta):
    V, U, F, g = [], [], [], ''
    for l in open(ruta):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': U.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f': F.append((g, [tuple(int(x)-1 for x in q.split('/')[:2]) for q in p[1:]]))
    return np.array(V), np.array(U), F
BV, BU, BF = obj(R+'/mpfb/data/3dobjs/base.obj'); memo = {}
def objetivo(n):
    """Deformación con nombre: índices y desplazamientos."""
    if n not in memo:
        A = np.array([[float(x) for x in l.split()] for l in gzip.open(T+n+'.target.gz', 'rt') if l.strip() and l[0] != '#']).reshape(-1, 4); memo[n] = (A[:, 0].astype(int), A[:, 1:4])
    return memo[n]
def forma(raza, sexo, edad=0., musculo=.5, peso=.5, mods=None):
    """Malla completa. `raza` reparte entre caucasian, african y asian; `edad` va de joven (0) a viejo (1)."""
    V = BV.copy(); suma = lambda n, k: k and np.add.at(V, objetivo(n)[0], objetivo(n)[1]*k)
    for e, a in (('young', 1-edad), ('old', edad)):
        for r, k in raza.items(): suma(f'macrodetails/{r}-{sexo}-{e}', k*a)
        tri = lambda q, lo, me, hi: ((lo, max(0, 1-2*q)), (me, 1-abs(2*q-1)), (hi, max(0, 2*q-1)))
        for m, km in tri(musculo, 'minmuscle', 'averagemuscle', 'maxmuscle'):
            for w, kw in tri(peso, 'minweight', 'averageweight', 'maxweight'): suma(f'macrodetails/universal-{sexo}-{e}-{m}-{w}', km*kw*a)
    for n, k in (mods or {}).items():
        if '*' in n: [suma(n.replace('*', s), k) for s in 'lr']   # las dos mitades de la cara
        else: suma(n, k)
    return V
def prenda(V, carpeta):
    """Ojos, dientes, cejas o pelo ajustados a la malla `V`. Devuelve vértices, uv y caras."""
    d = K+carpeta; c = glob.glob(d+'/*.mhclo')[0]; S = {}; L = []; on = False
    for l in open(c):
        p = l.split()
        if not p or l[0] == '#': continue
        if p[0] == 'obj_file': o = p[1]
        elif p[0] in ('x_scale', 'y_scale', 'z_scale'): S[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'verts': on = True
        elif on and (p[0][0].isdigit()): L.append([float(x) for x in p])
        elif on and p[0] in ('weights', 'delete_verts'): on = False
    e = np.array([abs(V[S[a][0], i]-V[S[a][1], i])/S[a][2] if a in S else 1 for i, a in enumerate('xyz')]); _, U, F = obj(d+'/'+o)
    P = np.array([V[int(q[0])] if len(q) < 9 else V[int(q[0])]*q[3]+V[int(q[1])]*q[4]+V[int(q[2])]*q[5]+np.array(q[6:9])*e for q in L]); return P, U, [f for _, f in F]
def imagen(p, modo='RGBA'): return np.asarray(Image.open(glob.glob(K+p)[0]).convert(modo)).astype(np.float32)/255
def pesos():
    """Cuánto sigue cada vértice a la mandíbula y al cuello (lo demás va con el cráneo)."""
    r = json.load(open(R+'/mpfb/data/rigs/standard/rig.default.json')); W = json.load(open(R+'/mpfb/data/rigs/standard/weights.default.json'))['weights']
    def linaje(k):
        o = []
        while k: o.append(k); k = r[k].get('parent')
        return o
    j, h = np.zeros(len(BV)), np.zeros(len(BV))
    for k, w in W.items():
        if k not in r: continue
        a = linaje(k); q = np.array(w).reshape(-1, 2); i = q[:, 0].astype(int)
        if 'jaw' in a: j[i] += q[:, 1]
        elif 'head' in a: h[i] += q[:, 1]
    return j, h
