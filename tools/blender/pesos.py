"""Pesos de la piel de los cuerpos de cerca: de dos huesos por punto a cuatro, con el paso de un hueso a otro repartido a lo largo de la tela.
La malla que sale de ropa.py cambia de hueso de golpe en axilas, ingles y faldas, y ahí la tela se estira. Aquí cada peso se promedia con sus vecinos
andando por la superficie (no en línea recta: un muslo no arrastra al otro), con un radio propio de cada articulación. Lo que va atornillado a un hueso
(arma, casco, bolsas, mochila) no se toca. Uso: python tools/blender/pesos.py [nombre…]"""
import json, struct, sys, os, heapq, numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from PIL import Image
LAM = {}
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ropa/')
# radio (m, en un cuerpo de 1,75) con que se reparte el peso cerca de cada articulación
RADIO = {1: .060, 2: .065, 3: .030, 4: .056, 5: .032, 6: .056, 7: .032, 8: .070, 9: .042, 10: .026, 11: .070, 12: .042, 13: .026}
PADRE = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2, 3]
def lee(n):
    b = open(D+n+'.bin', 'rb').read(); k = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4+k]); V, T = h['verts'], h['tris']; o = 4+k
    def de(t, c):
        nonlocal o; a = np.frombuffer(b, dtype=t, count=c, offset=o).copy(); o += a.nbytes; return a
    m = dict(h=h, p=de('<i2', V*3), uv=de('<u2', V*2), ix=de('<u2', T*3), nor=de('i1', V*3))
    if h['v'] == 1: b2, w = de('u1', V*2).reshape(-1, 2), de('u1', V)/255.; m['b'] = np.hstack([b2, np.zeros((V, 2), 'u1')]); m['w'] = np.stack([w, 1-w, 0*w, 0*w], 1); m['s'] = 0*w
    else: m['b'] = de('u1', V*4).reshape(-1, 4); w = de('u1', V*4).reshape(-1, 4)/255.; m['s'] = w[:, 3].copy(); w[:, 3] = np.maximum(0, 1-w[:, :3].sum(1)); m['w'] = w
    return m
def escribe(n, m):
    h = dict(m['h'], v=2); j = json.dumps(h, separators=(',', ':'), ensure_ascii=False).encode(); j += b' '*(-len(j) % 4)
    # el cuarto peso es lo que falta hasta uno: su hueco lleva lo suelta que va la tela
    w = np.round(m['w']*255).astype(int); w[:, 0] += 255-w.sum(1); w[:, 3] = np.round(np.clip(m['s'], 0, 1)*255)
    open(D+n+'.bin', 'wb').write(struct.pack('<I', len(j))+j+b''.join(a.tobytes() for a in (m['p'], m['uv'], m['ix'], m['nor'], m['b'].astype('u1'), w.astype('u1'))))
def junta(p, ix):
    """Puntos repetidos en las costuras de la lámina: para repartir pesos son uno solo."""
    q = np.round(p*4000).astype(int); _, prim, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); return prim, inv.ravel()
def bestia(m, J):
    """El bruto viene de otra casa: los muslos le subían hasta el costado, el brazo le agarraba la cintura y una pierna estaba cosida a la otra.
    Se devuelve cada zona a su hueso, se corta lo que une las dos piernas y se cierra el corte."""
    p = m['p'].reshape(-1, 3)/8192.; ix = m['ix'].reshape(-1, 3); V = len(p); W = np.zeros((V, 32)); y, x = p[:, 1], np.abs(p[:, 0]); s = lambda a, b, v: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
    for c in range(4): np.add.at(W, (np.arange(V), np.minimum(m['b'][:, c], 31)), m['w'][:, c])
    # el tronco, por alturas
    c1, c2 = J[1][1], J[2][1]; k0 = 1-s(c1-.10, c1+.16, y); k2 = s(c2-.16, c2+.10, y); TR = np.zeros((V, 32)); TR[:, 0] = k0; TR[:, 2] = k2; TR[:, 1] = np.clip(1-k0-k2, 0, 1)
    f = 1-s(J[8][1]-.13, J[8][1]+.03, y); q = W[:, 8:14].sum(1)*(1-f); W[:, 8:14] *= f[:, None]; W += TR*q[:, None]
    lim = np.interp(y, [1.9, 2.2], [.545, .42]); f = s(lim-.045, lim+.045, x); q = W[:, 4:8].sum(1)*(1-f); W[:, 4:8] *= f[:, None]; W += TR*q[:, None]; W /= W.sum(1, keepdims=True)
    # lo cosido: fuera los triángulos que van de una pierna a la otra o del brazo a la cintura, y un tapón en cada hueco
    uv = m['uv'].reshape(-1, 2).astype(float); nor = m['nor'].reshape(-1, 3).astype(float); total = [0, 0]
    for A, B, alto in ((slice(8, 11), slice(11, 14), 9), (slice(4, 6), slice(0, 4), J[4][1]-.20), (slice(6, 8), slice(0, 4), J[4][1]-.20)):
        V = len(p); wa, wb = W[:, A].sum(1), W[:, B].sum(1); ia, ib = (wa > wb) & (wa > .25), (wb > wa) & (wb > .25); une = ia[ix].any(1) & ib[ix].any(1) & (p[ix][:, :, 1].mean(1) < alto)
        prim, inv = junta(p, ix); lin = lambda t: inv[np.stack([t, np.roll(t, -1, 1)], 2)].reshape(-1, 2); va = {tuple(e) for e in lin(ix)}; ix2 = ix[~une]; hay = {tuple(e) for e in lin(ix2)}; sig = {}
        for t in ix2:
            for k in range(3):
                a, b, o = t[k], t[(k+1) % 3], t[(k+2) % 3]; e = (inv[a], inv[b])
                if (e[1], e[0]) not in hay and (e[1], e[0]) in va: sig.setdefault(e[0], []).append((e[1], a, b, o))
        P2, U2, N2, W2, T2 = [], [], [], [], []; n = V
        while sig:
            cad = []; e = next(iter(sig))
            while e in sig: z, a, b, o = sig[e].pop(); sig[e] or sig.pop(e); cad.append((a, b, o)); e = z
            # el hueco baja por un lado y vuelve por el otro: cada mitad se tapa con su propio centro, o el tapón los cosería otra vez
            c = np.array(cad); lado = wa[c[:, 0]] > wb[c[:, 0]]
            for la in (True, False):
                z = c[lado == la]
                if len(z) < 2: continue
                cen = p[z[:, 0]].mean(0); w = W[z[:, 0]].mean(0)
                for a, b, o in z:
                    if (wa[b] > wb[b]) != la: continue
                    # la tela del tapón es la del borde, vista en un espejo
                    um = (uv[a]+uv[b])/2; pm = (p[a]+p[b])/2; k = min(1, np.linalg.norm(cen-pm)/max(1e-6, np.linalg.norm(p[o]-pm))); P2.append(cen); U2.append(um+(uv[o]-um)*k); N2.append(-np.cross(p[b]-p[a], cen-p[a])); W2.append(w); T2.append((b, a, n)); n += 1
        if P2: q = np.array(N2); N2 = q/np.maximum(1e-9, np.linalg.norm(q, axis=1, keepdims=True))*127; p = np.vstack([p, P2]); uv = np.vstack([uv, U2]); nor = np.vstack([nor, N2]); W = np.vstack([W, W2]); ix = np.vstack([ix2, T2])
        else: ix = ix2
        total[0] += une.sum(); total[1] += len(P2)
    print('  bestia: cortados', total[0], 'tapones', total[1]); o = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, o, 1); m['b'] = o; m['w'] = w/w.sum(1, keepdims=True)
    m['p'] = np.round(p*8192).astype('<i2').ravel(); m['uv'] = np.clip(np.round(uv), 0, 65535).astype('<u2').ravel(); m['nor'] = np.round(nor).astype('i1').ravel(); m['ix'] = ix.astype('<u2').ravel(); m['h'] = dict(m['h'], verts=len(p), tris=len(ix)); return m
def reparte(m, J, log=None):
    p = m['p'].reshape(-1, 3)/8192.; ix = m['ix'].reshape(-1, 3); V = len(p); prim, inv = junta(p, ix); N = len(prim); P = p[prim]; e = np.vstack([ix[:, [0, 1]], ix[:, [1, 2]], ix[:, [2, 0]]]); a, b = inv[e[:, 0]], inv[e[:, 1]]; k = a != b; a, b = a[k], b[k]
    L = np.linalg.norm(P[a]-P[b], axis=1)+1e-5; g = coo_matrix((np.ones(len(a)), (a, b)), shape=(N, N)).tocsr(); nc, comp = connected_components(g, False)
    # pesos completos: 32 columnas (los índices de más de 20 son mechones de pelo y no se tocan)
    W0 = np.zeros((N, 32)); cuenta = np.zeros(N)
    for c in range(4): np.add.at(W0, (inv, np.minimum(m['b'][:, c], 31)), m['w'][:, c])
    W0 /= W0.sum(1, keepdims=True); raro = W0[:, 14:].sum(1) > .01
    # pieza atornillada: toda ella de un solo hueso
    rig = np.zeros(N, bool)
    for c in range(nc):
        q = comp == c; w = W0[q].mean(0)
        if w.max() > .975 and q.sum() < 900: rig |= q
    kk = J[3][1]/1.53; E = np.array([J[b2] for b2 in range(16)]); R = np.full(N, .02)*kk; 
    d = np.linalg.norm(P[:, None]-E[None, 1:14], axis=2)/kk; r = np.array([RADIO[i] for i in range(1, 14)])
    # el radio de cada punto es el de la articulación más cercana; lejos de todas ellas apenas se mezcla
    cerca = np.argmin(d/r, axis=1); R = r[cerca]*kk*np.clip(1.75-.20*(d/r)[np.arange(N), cerca], .35, 1.)
    # y nunca menos que lo que mide la malla en ese sitio: un triángulo grande también tiene que ver a sus vecinos
    lado = np.bincount(np.concatenate([a, b]), np.concatenate([L, L]), N)/np.maximum(1, np.bincount(np.concatenate([a, b]), minlength=N)); R = np.maximum(R, .85*np.minimum(lado, .09*kk))
    fija = rig | raro; A = np.bincount(np.concatenate([a, b]), np.concatenate([L, L]), N)+1e-6   # peso de cada punto: lo que ocupa
    lib = np.where(~fija)[0]; W = W0.copy(); G = csr_matrix((np.concatenate([L, L]), (np.concatenate([a, b]), np.concatenate([b, a]))), shape=(N, N)); G.data = np.minimum(G.data, 1.)
    G = coo_matrix((L, (np.minimum(a, b), np.maximum(a, b))), shape=(N, N)).tocsr(); G.data[:] = 0; u = {}
    for x, y, l in zip(np.minimum(a, b), np.maximum(a, b), L): u[(x, y)] = l
    kx = np.array(list(u.keys())); G = csr_matrix((np.array(list(u.values())), (kx[:, 0], kx[:, 1])), shape=(N, N)); G = G+G.T
    for s in range(0, len(lib), 600):
        q = lib[s:s+600]; Dm = dijkstra(G, directed=False, indices=q, limit=float(R[q].max()*2.8)); K = np.exp(-.5*(Dm/R[q][:, None])**2); K[~np.isfinite(Dm)] = 0; K *= A[None]*(~raro)[None]; W[q] = K@W0/K.sum(1, keepdims=True)
    # cuatro huesos por punto
    W[:, :][W < .012] = 0; o = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); m['b'] = o[inv]; m['w'] = w[inv]
    # --- lo suelta que va la tela: 0 pegada (piel, botas, arma), 1 colgando. La lámina dice qué es piel; las prendas con el borde libre se mueven más
    im = LAM.setdefault(m['h']['lam'], np.asarray(Image.open(D+m['h']['lam']+'.webp').convert('RGBA'))[..., 3]/255.) if m['h']['lam'] not in LAM else LAM[m['h']['lam']]
    uv = m['uv'].reshape(-1, 2)/65535.; al = im[np.clip((uv[:, 1]*im.shape[0]).astype(int), 0, im.shape[0]-1), np.clip((uv[:, 0]*im.shape[1]).astype(int), 0, im.shape[1]-1)]; piel = np.zeros(N); np.maximum.at(piel, inv, (al > .72)*1.)
    m0 = o[:, 0]; bicho = m['h'].get('bicho'); s = np.select([np.isin(m0, [8, 9, 11, 12]), np.isin(m0, [4, 5, 6, 7]), np.isin(m0, [0, 1, 2])], [.24, .26, .22], 0.)
    tr = np.stack([inv[ix[:, [0, 1]]], inv[ix[:, [1, 2]]], inv[ix[:, [2, 0]]]], 1).reshape(-1, 2); tr = np.sort(tr, 1); tr = tr[tr[:, 0] != tr[:, 1]]; un, n = np.unique(tr, axis=0, return_counts=True); borde = np.unique(un[n == 1]); borde = borde[~fija[borde] & (piel[borde] < .5) & (P[borde, 1] < J[3][1]-.10*kk)]
    if bicho: s *= .35; borde = borde[:0]   # una bestia no lleva ropa: solo le tiembla la carne
    if len(borde): db = dijkstra(G, directed=False, indices=borde, min_only=True, limit=.30*kk); s += np.where(np.isfinite(db), .50*np.exp(-np.minimum(db, 9)/(.075*kk)), 0)*(s > 0)
    s *= np.clip((P[:, 1]-.10*kk)/(.12*kk), 0, 1)*np.clip((J[3][1]-.05*kk-P[:, 1])/(.10*kk), 0, 1); s[piel > .5] = 0; s[raro] = 0
    for q in range(3): s2 = np.bincount(np.concatenate([a, b]), np.concatenate([s[b], s[a]]), N)/np.maximum(1, np.bincount(np.concatenate([a, b]), minlength=N)); s = np.where(fija | (piel > .5), s, .5*s+.5*s2)
    # lo atornillado se mueve entero: la mochila y las bolsas dan su bote, el casco y el arma no
    for c in range(nc):
        q = comp == c
        if not rig[q].all() or raro[q].any(): continue
        z = P[q].mean(0)/kk; k = np.bincount(m0[q]).argmax(); s[q] = 0 if k not in (0, 1, 2) else .30 if z[2] < -.17 else .42 if z[1] < J[1][1]/kk+.03 else .16
    m['s'] = s[inv]; return m
if __name__ == '__main__':
    J = {}
    for f in sys.argv[1:] or sorted(x[:-4] for x in os.listdir(D) if x.endswith('.bin')):
        base = f.split('~')[0]; b = open(D+'../'+base+'.bin', 'rb').read(); k = struct.unpack('<I', b[:4])[0]; J = json.loads(b[4:4+k])['J']; m = lee(f)
        if m['h']['v'] != 1: print(f, 'ya estaba'); continue
        if m['h'].get('bicho'): bestia(m, J)
        reparte(m, J); escribe(f, m); print(f, len(m['b']), 'huesos por punto %.2f' % (m['w'] > .004).sum(1).mean(), flush=True)
