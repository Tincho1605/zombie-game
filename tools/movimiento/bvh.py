"""Lee las tomas de 100STYLE (Xsens, 60 fotogramas por segundo) y las deja en el mismo formato que la captura de Carnegie Mellon que usa «captura.py».
100STYLE: Ian Mason, Sebastian Starke y Taku Komura, licencia CC BY 4.0 · https://zenodo.org/record/8127870"""
from captura import *
# hueso de 100STYLE que hace el papel de cada uno de los que mira «captura.py»
IGUAL = dict(root='Hips', lowerback='Chest', upperback='Chest2', thorax='Chest4', lowerneck='Neck', head='Head', lclavicle='LeftCollar', lhumerus='LeftShoulder', lradius='LeftElbow', lwrist='LeftWrist', lhand='LeftWrist', rclavicle='RightCollar', rhumerus='RightShoulder', rradius='RightElbow', rwrist='RightWrist', rhand='RightWrist',
             lfemur='LeftHip', ltibia='LeftKnee', lfoot='LeftAnkle', ltoes='LeftToe', rfemur='RightHip', rtibia='RightKnee', rfoot='RightAnkle', rtoes='RightToe')
def cabecera(f):
    N, P, O, pila = [], [], [], []; fin = False
    for l in f:
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): N.append(w[1]); P.append(pila[-1] if pila else -1); pila.append(len(N)-1); fin = False
        elif w[0] == 'End': fin = True; pila.append(-9)
        elif w[0] == 'OFFSET' and not fin: O.append([float(x) for x in w[1:4]])
        elif w[0] == '}': pila.pop(); fin = False
        elif w[0] == 'Frames:': n = int(w[1])
        elif w[0] == 'Frame': return N, P, np.array(O), n, float(w[2])
def toma(ruta, a=0, b=None):
    """Posición y giro de cada hueso (metros, z arriba) cada DT segundos, entre los fotogramas a y b del original; y la postura de reposo."""
    with open(ruta) as f: N, P, O, n, dt = cabecera(f); D = np.loadtxt(f, dtype=np.float32, max_rows=(b or n)-a, skiprows=a)
    T = len(D); m = len(N); assert D.shape[1] == 3+3*m, D.shape; G = Rot.from_euler('YXZ', D[:, 3:].reshape(-1, 3), degrees=True).as_matrix().reshape(T, m, 3, 3); W = G.copy(); X = np.zeros((T, m, 3)); X[:, 0] = D[:, :3]; X0 = np.zeros((m, 3))
    for i in range(1, m): W[:, i] = W[:, P[i]]@G[:, i]; X[:, i] = X[:, P[i]]+ap(W[:, P[i]], O[i]); X0[i] = X0[P[i]]+O[i]
    u = np.arange(0, (T-1)*dt, DT)/dt; i = np.floor(u).astype(int); i = np.minimum(i, T-2); f = u-i; X = X[i]*(1-f[:, None, None])+X[i+1]*f[:, None, None]; W = np.stack([slerp(W[i, k], W[i+1, k], f) for k in range(m)], 1); t = len(u)
    Y = np.zeros((t, 31, 3)); R = ident(t*31).reshape(t, 31, 3, 3); Y0 = np.zeros((31, 3))
    for k, q in IGUAL.items(): j = N.index(q); Y[:, I[k]] = X[:, j]@YZ.T/100; R[:, I[k]] = YZ@W[:, j]; Y0[I[k]] = X0[j]/100
    return Y, R, Y0
