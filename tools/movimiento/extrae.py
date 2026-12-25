"""Elige los tramos útiles de la captura de Carnegie Mellon y los guarda en cmu.npz (solo giros y cadera: medio mega en vez de 476).
Uso: python extrae.py cmu_2020_dfe3e9e0.h5 humanoid_CMU_V2020.xml   (necesita h5py y mujoco)
El h5 está en https://storage.googleapis.com/dm_control/cmu_2020_dfe3e9e0.h5 y el xml dentro del paquete dm_control.
La base de datos original (mocap.cs.cmu.edu) se puede copiar, modificar y redistribuir libremente."""
import os, sys, xml.etree.ElementTree as ET
import numpy as np
from captura import *

# nombre: (toma, salto de fotogramas, periodo del paso en segundos de la toma, ciclos, velocidad mínima, cuál)
BUCLES = dict(
    cabizbajo=('091_14', 2, 1.47, (3,), 0, 0), ladeado=('132_36', 1, 1.08, (3,), 0, 0), cojo=('091_25', 2, 1.35, (3,), 0, 0), ebrio=('091_12', 2, 1.17, (3,), 0, 0), rendido=('091_21', 2, 1.98, (2, 3), 0, 0), acecho=('139_14', 1, 1.38, (2,), 0, 0),
    renco=('091_24', 2, 1.68, (3,), 0, 0), brazos=('091_33', 2, 1.77, (2, 3), 0, 0), vaiven=('091_11', 2, 1.26, (3,), 0, 0), lento=('132_46', 1, 2.22, (2,), 0, 0),
    fiera=('139_10', 1, .78, (2,), 2, 0), alerta=('139_13', 1, .75, (3,), 2, 0), alerta2=('139_12', 1, .78, (2,), 2.2, 0), huye=('143_42', 1, .72, (2,), 2, 0), desboca=('104_55', 1, .72, (2,), 2, 0), rapido=('128_02', 1, .60, (2,), 0, 0), rapido2=('127_06', 1, .63, (2,), 0, 0),
    corre=('035_21', 1, .72, (1,), 0, 0), corre2=('009_11', 1, .75, (1,), 0, 0), trota=('016_35', 1, .75, (1,), 0, 0), trota2=('143_04', 1, .72, (3,), 2, 0),
    paseo=('035_08', 1, 1.11, (2,), 0, 0), firme=('016_22', 1, .93, (2,), 0, 0), decidido=('091_62', 2, 1.11, (2,), 0, 0), tranquilo=('139_28', 1, 1.23, (2,), 0, 0), normal=('016_31', 1, 1.08, (2,), 0, 0),
    quieto=('077_02', 2, 8., (1,), 0, 0), mira=('077_03', 2, 8., (1,), 0, 0), otea=('082_08', 1, 3.6, (1,), 0, 0))
TRAMOS = dict(alza=('139_16', 1, 1.25, 3.9), alza2=('139_17', 1, 1.1, 5.2), alza3=('140_01', 1, 1.5, 4.6), alza4=('140_02', 1, 1.6, 4.9), sienta=('140_08', 1, .9, 5.1), sienta2=('140_09', 1, .7, 4.6), rueda=('139_18', 1, .8, 4.6))
# golpes y lanzamientos: (toma, salto, desde, hasta, mano que pega y momento en que llega; con eso se sabe hacia dónde iba el golpe)
GOLPES = dict(directo=('015_05', 1, 171.85, 173.1, 'l', 172.42), directo2=('015_05', 1, 167.65, 168.95, 'l', 168.34), directo3=('015_05', 1, 169.75, 171.0, 'l', 170.36), embiste=('015_05', 1, 176.55, 178.3, 'l', 177.5), gancho=('015_04', 1, 167.4, 168.75, 'l', 168.12), gancho2=('015_04', 1, 169.45, 170.9, 'l', 169.98),
    manotazo=('056_08', 1, 4.3, 6.9, '', 0), hachazo=('015_12', 1, 26.9, 28.7, '', 0), hachazo2=('015_12', 1, 29.3, 31.3, '', 0), alzamanos=('124_04', 1, 1.0, 5.6, '', 0), martillo=('027_05', 1, 33.9, 35.7, '', 0), martillo2=('027_05', 1, 35.4, 37.4, '', 0))
PTS = ['root', 'lfemur', 'rfemur', 'ltibia', 'lfoot']; GIR = [MAPA[b][0] for b in BONES[:14]]

def modelo(xml):
    import mujoco
    r = ET.parse(xml).getroot()
    for t in ('asset', 'visual', 'actuator', 'sensor', 'contact', 'tendon', 'statistic', 'include'):
        for e in r.findall(t): r.remove(e)
    for e in r.iter(): e.attrib.pop('material', None)
    def limpia(b):
        for g in list(b):
            if g.tag in ('camera', 'light'): b.remove(g)
            else: limpia(g)
    w = r.find('worldbody'); limpia(w); b = w.findall('body')[0]
    if b.find('freejoint') is None: b.insert(0, ET.Element('freejoint', name='fj'))
    for g in w.findall('geom'): w.remove(g)
    m = mujoco.MjModel.from_xml_string(ET.tostring(r, encoding='unicode')); return mujoco, m, mujoco.MjData(m)

def main(h5, xml):
    import h5py
    F = h5py.File(h5); mj, M, D = modelo(xml); D.qpos[:] = 0; D.qpos[3] = 1; mj.mj_kinematics(M, D); X0, R0 = D.xpos[1:].copy(), D.xmat[1:].reshape(-1, 3, 3).copy(); sal = {'X0': X0, 'R0': R0}
    def fk(n):
        g = F['CMU_'+n]['walkers/walker_0']; p, q, j = g['position'][:], g['quaternion'][:], g['joints'][:]; T = p.shape[1]; X = np.zeros((T, 31, 3)); R = np.zeros((T, 31, 3, 3))
        for t in range(T): D.qpos[:3] = p[:, t]; D.qpos[3:7] = q[:, t]; D.qpos[7:] = j[:, t]; mj.mj_kinematics(M, D); X[t] = D.xpos[1:]; R[t] = D.xmat[1:].reshape(-1, 3, 3)
        return X, R
    def guarda(k, Y, Q, dt): sal[k+'_x'] = np.round(Y[:, [I[p] for p in PTS]]*8000).astype('i2') if abs(Y).max() < 4 else np.round(Y[:, [I[p] for p in PTS]]*2000).astype('i2'); sal[k+'_e'] = np.array([8000. if abs(Y).max() < 4 else 2000., dt]); sal[k+'_q'] = np.round(Rot.from_matrix(Q[:, [I[p] for p in GIR]].reshape(-1, 3, 3)).as_quat().reshape(len(Y), -1, 4)*32767).astype('i2')
    for k, (n, x2, per, cic, vm, cual) in BUCLES.items():
        X, R = fk(n); X, R = X[::x2], R[::x2]; pf = per/x2/DT; b = busca(X, R, pf, cic, vm or None, n=cual+1)[cual]; _, t, l, c = b; m = 8; a, z = max(0, t-m), min(len(X), t+l+m); Y, Q = endereza(X[a:z], R[a:z], pf/2 if per < 3 else 40); i = t-a
        guarda(k, Y[i:i+l+1], Q[i:i+l+1], DT); print(k, n, 'e', round(float(b[0]), 3), 'desde', t, 'fotogramas', l, 'v', round(float(np.hypot(*(Y[i+l, 0]-Y[i, 0])[:2])/l/DT), 2), flush=True)
    for k, (n, x2, a, z) in TRAMOS.items():
        X, R = fk(n); a, z = int(a/DT), min(len(X), int(z/DT)); X, R = X[a:z:x2], R[a:z:x2]; U = rz(-rasante(X)[-1]); Y = ap(U, X-X[-1, :1]*[1, 1, 0]); guarda(k, Y, U@R, DT); print(k, n, len(Y))
    for k, (n, x2, a, z, mano, tp) in GOLPES.items():
        X, R = fk(n); i, j = int(a/DT), min(len(X), int(z/DT)); q = np.unwrap(rasante(X[i:j])).mean()
        if mano: d = X[int(tp/DT), I[mano+'wrist']]-X[int(tp/DT), 0]; q = np.arctan2(d[0], -d[1])
        X, R = X[i:j:x2], R[i:j:x2]; U = rz(np.array([-q]))[0]; guarda(k, ap(U, X-X[:, :1].mean(0)*[1, 1, 0]), U@R, DT); print(k, n, len(X))
    np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cmu.npz'), **sal)
if __name__ == '__main__': main(*sys.argv[1:3])
