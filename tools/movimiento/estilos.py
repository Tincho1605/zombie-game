"""Elige los tramos útiles de 100STYLE y los guarda en estilos.npz: andares de infectado, pasos de lado y hacia atrás, y esperas.
Uso: python estilos.py carpeta_con_los_bvh   (los .bvh de https://zenodo.org/record/8127870; necesita numpy y scipy)"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
from bvh import *
RUMBO = dict(F=0., R=-np.pi/2, L=np.pi/2, B=np.pi)   # hacia dónde se desplaza respecto a donde mira
PTS = ['root', 'lfemur', 'rfemur', 'ltibia', 'lfoot']; GIR = [MAPA[b][0] for b in BONES[:14]]
# nombre: (toma, rumbo, pasos dobles por bucle, velocidad mínima y máxima, cuál de los mejores)
BUCLES = dict(
    # infectados: vagabundeo, paso, carrera
    arrastra_i=('DragLeftLeg_FW', 'F', (2, 3), .3, 1, 0), arrastra_d=('DragRightLeg_FW', 'F', (2, 3), .3, 1, 0), cojea_i=('LimpLeft_FW', 'F', (2, 3), .35, 1, 0), cojea_d=('LimpRight_FW', 'F', (2, 3), .35, 1, 0),
    beodo=('Drunk_FW', 'F', (2, 3), .5, 1.6, 0), muerto=('Zombie_FW', 'F', (2, 3), .35, 1, 0), husmea=('OnToesBentForward_FW', 'F', (2, 3), .4, 1.2, 0), rapaz=('Dinosaur_FW', 'F', (2,), .4, 1.2, 0), torcido_i=('LeanLeft_FW', 'F', (2, 3), .5, 1.2, 0), torcido_d=('LeanRight_FW', 'F', (2, 3), .4, 1.2, 0),
    tieso=('Stiff_FW', 'F', (2, 3), .4, 1.2, 0), hundido=('Depressed_FW', 'F', (2,), .4, 1.2, 0), tantea=('InTheDark_FW', 'F', (2, 3), .3, 1, 0), vencido=('BentForward_FW', 'F', (2, 3), .5, 1.3, 0), pesado=('Heavyset_FW', 'F', (2, 3), .5, 1.4, 0), bracea=('SwingShoulders_FW', 'F', (2,), .5, 1.2, 0), abierto=('WideLegs_FW', 'F', (2, 3), .4, 1.4, 0), anade=('Penguin_FW', 'F', (2, 3), .3, 1.4, 0), felino=('Cat_FW', 'F', (2, 3), .3, 1.4, 0), zancon=('BigSteps_FW', 'F', (2,), .5, 1.8, 0),
    arrastra_ir=('DragLeftLeg_FR', 'F', (3, 4), .6, 1.6, 0), cojea_ir=('LimpLeft_FR', 'F', (3, 4), .8, 1.8, 0), cojea_dr=('LimpRight_FR', 'F', (3, 4), .8, 1.8, 0), beodo_r=('Drunk_FR', 'F', (3, 4), 1., 2.2, 0), muerto_r=('Zombie_FR', 'F', (3, 4), .8, 2, 0), vencido_r=('BentForward_FR', 'F', (3, 4), .9, 2, 0), husmea_r=('OnToesBentForward_FR', 'F', (3, 4), .9, 2, 0),
    furia=('Angry_FR', 'F', (3, 4), 1.6, 2.9, 0), prisa=('Rushed_FR', 'F', (2, 3), 1.6, 2.9, 0), aspas=('WildArms_FR', 'F', (3, 4), 1.2, 2.6, 0), pesado_r=('Heavyset_FR', 'F', (2, 3), 1.2, 2.6, 0), felino_r=('Cat_FR', 'F', (2, 3), .8, 2.6, 0), flecha=('Roadrunner_FR', 'F', (2, 3), 1.2, 2.8, 0), abierto_r=('WideLegs_FR', 'F', (2, 3), .9, 2.4, 0),
    # gente armada: avanzar, retroceder y desplazarse de lado sin dejar de apuntar, y lo mismo agachado
    asalta=('Swat_FR', 'F', (2, 3), 1.2, 2.2, 0), asalta2=('Swat_FW', 'F', (2,), .8, 1.6, 0), asalta_a=('Swat_BR', 'B', (2, 3), .8, 1.8, 0), asalta_i=('Swat_SR', 'L', (2, 3), .8, 1.9, 0), asalta_d=('Swat_SR', 'R', (2, 3), .8, 1.9, 0),
    agacha=('Crouched_FR', 'F', (2, 3), .9, 1.8, 0), agacha_a=('Crouched_BR', 'B', (2, 3), .6, 1.5, 0), agacha_i=('Crouched_SR', 'L', (2, 3), .7, 1.7, 0), agacha_d=('Crouched_SR', 'R', (2, 3), .7, 1.7, 0),
    # gente de a pie
    vuelve=('Followed_FR', 'F', (3, 4), 1.1, 2.6, 0), receloso=('Followed_FW', 'F', (2, 3), .4, 1.6, 0), cubre=('ShieldedLeft_FR', 'F', (3, 4), 1., 2.6, 0), apura=('Rushed_FW', 'F', (2, 3), .9, 2.2, 0), anciano=('Old_FR', 'F', (2, 3), .3, 1.6, 0), bolsillos=('HandsInPockets_FW', 'F', (2, 3), .5, 1.6, 0),
    descansa=('Neutral_ID', 0, (5.5, 9.), 0, .12, 0), vigila=('Swat_ID', 0, (4., 8.), 0, .14, 0), acecha=('Crouched_ID', 0, (4., 8.), 0, .14, 0), brazos_c=('ArmsFolded_ID', 0, (4., 9.), 0, .14, 0), bolsas=('HandsInPockets_ID', 0, (4., 9.), 0, .14, 0), abatido=('Depressed_ID', 0, (4., 9.), 0, .14, 0), jarras=('Akimbo_ID', 0, (4., 9.), 0, .14, 0), inquieto=('Followed_ID', 0, (4., 9.), 0, .2, 0),
    z_beodo=('Drunk_ID', 0, (4., 9.), 0, .25, 0), z_tantea=('InTheDark_ID', 0, (4., 9.), 0, .2, 0), z_viejo=('Old_ID', 0, (4., 9.), 0, .2, 0), z_vencido=('BentForward_ID', 0, (4., 8.), 0, .2, 0), z_muerto=('Zombie_ID', 0, (4., 9.), 0, .2, 0), z_furia=('Angry_ID', 0, (4., 9.), 0, .2, 0), z_rapaz=('Dinosaur_ID', 0, (4., 9.), 0, .2, 0), z_torcido=('LeanRight_ID', 0, (4., 9.), 0, .2, 0), z_pesado=('Heavyset_ID', 0, (4., 9.), 0, .2, 0))
G_ = [I[x] for x in ('lfemur', 'ltibia', 'lfoot', 'rtibia', 'rfoot', 'thorax', 'head', 'lradius', 'lhand', 'rradius', 'rhand')]
def corre_(a, n): c = np.concatenate([[0], np.cumsum(a)]); return (c[n:]-c[:-n])/n   # media móvil de n valores
def tramo(X, R, per, rumbo, ciclos, v0, v1, sep=25, n=3):
    """Tramos que empiezan y acaban en la misma postura, a buen paso, sin curva y en el rumbo pedido."""
    T = len(X); a = rasante(X); am = suave(a, 6, mode='nearest'); U = rz(-suave(a, 3, mode='nearest')); Y = ap(U[:, None], X-X[:, :1]*[1, 1, 0]); V = np.gradient(Y, axis=0); Y = Y[:, G_]; V = V[:, G_]; w = np.gradient(suave(X[:, 0, :2], per/2 if per else 6, axis=0), axis=0)/DT; w = np.c_[w, 0*w[:, :1]]; w = ap(rz(-suave(a, per/2 if per else 6, mode='nearest')), w); s = np.linalg.norm(w, axis=1); L = []; quieto = not isinstance(rumbo, str); alto = X[:, I['lwrist'], 2]+X[:, I['rwrist'], 2]-2*X[:, I['thorax'], 2]
    fuera = np.zeros(T, bool); abre = np.linalg.norm(X[:, I['lwrist'], :2]-X[:, I['rwrist'], :2], axis=1); fuera |= (abre > 1.25) & (abs(alto) < .35)   # postura en cruz del principio y del final
    m = 12; fuera = np.convolve(fuera, np.ones(2*m+1), 'same') > 0
    for l in (range(int(ciclos[0]/DT), min(T-40, int(ciclos[1]/DT)), 4) if quieto else [l for c in ciclos for l in range(int(per*c*.9), int(per*c*1.1)+1)]):
        t = np.arange(T-l-1); e = np.sqrt(((Y[t]-Y[t+l])**2).sum(-1)).mean(-1)+2.5*np.sqrt(((V[t]-V[t+l])**2).sum(-1)).mean(-1); vm = corre_(s, l)[t]; ok = (vm >= v0) & (vm <= v1) & (corre_(fuera.astype(float), l)[t] == 0); giro = abs(am[t+l]-am[t])
        if quieto: e = e+.08*giro+.3*vm
        else:
            wx, wy = corre_(w[:, 0], l)[t], corre_(w[:, 1], l)[t]; r = np.arctan2(wx, -wy)-RUMBO[rumbo]; r = (r+np.pi) % (2*np.pi)-np.pi; ds = np.sqrt(np.maximum(0, corre_(s*s, l)[t]-vm*vm)); ok &= abs(r) < (.9 if rumbo in 'LR' else .8); c = l/per; e = e+.10*giro/c+.16*ds/np.maximum(vm, .1)+.05*abs(r)-.05*vm/v1
        for i in np.where(ok)[0][np.argsort(e[ok])[:6]]: L.append((e[i], i, l, vm[i]))
    L.sort(); o = []
    for q in L:
        if all(abs(q[1]-r[1]) > sep for r in o): o.append(q)
        if len(o) >= n: break
    return o
def periodo(X, m):
    z = (X[:, I['lfoot'], 2]-X[:, I['rfoot'], 2])[m]; z = z-z.mean(); c = np.correlate(z, z, 'full')[len(z)-1:]; c = c/(np.arange(len(z), 0, -1)); i = [k for k in range(15, 90) if c[k] > c[k-1] and c[k] >= c[k+1]]; b = max(c[k] for k in i); return next(k for k in i if c[k] > .72*b)
def uno(q):
    k, (f, r, cic, v0, v1, cual), D = q; X, R, X0 = toma(os.path.join(D, f+'.bvh')); quieto = not isinstance(r, str); w = np.linalg.norm(np.gradient(suave(X[:, 0, :2], 6, axis=0), axis=0), axis=1)/DT; per = 0 if quieto else periodo(X, w > v0); L = tramo(X, R, per, r, cic, v0, v1)
    if not L: return k, None, f'{k}: nada (periodo {per*DT:.2f})'
    e, t, l, v = L[min(cual, len(L)-1)]; m = 10; a, z = max(0, t-m), min(len(X), t+l+m); Y, Q = endereza(X[a:z], R[a:z], 40 if quieto else per/2, RUMBO.get(r, 0.)); i = t-a; Y, Q = Y[i:i+l+1], Q[i:i+l+1]
    if quieto: Y = Y-Y[:1, :1]*[1, 1, 0]
    s = 8000. if abs(Y).max() < 4 else 2000.; d = {k+'_x': np.round(Y[:, [I[p] for p in PTS]]*s).astype('i2'), k+'_e': np.array([s, DT]), k+'_q': np.round(Rot.from_matrix(Q[:, [I[p] for p in GIR]].reshape(-1, 3, 3)).as_quat().reshape(len(Y), -1, 4)*32767).astype('i2')}
    if not quieto: d[k+'_r'] = np.array([RUMBO[r], round(l/per)])
    return k, (d, X0), f'{k:14s} {f:22s} error {e:.3f}  desde {t:5d}  {l*DT:.2f} s  periodo {per*DT:.2f}  v {v:.2f}'
def main(D, solo=None):
    sal = {}
    with ProcessPoolExecutor(4) as E:
        for k, d, t in E.map(uno, [(k, v, D) for k, v in BUCLES.items() if not solo or k in solo]):
            print(t, flush=True)
            if d: sal.update(d[0]); sal['X0'] = d[1]
    sal['R0'] = ident(31)
    if not solo: np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'estilos.npz'), **sal)
if __name__ == '__main__': main(sys.argv[1], sys.argv[2:])
