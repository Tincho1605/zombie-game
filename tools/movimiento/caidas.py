"""Muertes y derribos: un cuerpo articulado con músculos que se apagan, empujado por el disparo o la onda expansiva y simulado con MuJoCo."""
import mujoco
from estilo import *

MASA = dict(root=11, spine=9, chest=19, head=5.2, ua=2.3, fa=1.9, th=8.6, sh=3.7, ft=1.2)
KP = dict(spine=320, chest=300, head=26, ua=55, fa=30, th=330, sh=240, ft=70); AMORT = dict(spine=6, chest=6, head=1.1, ua=1.5, fa=.8, th=4.5, sh=3, ft=1.5)
CAE = [b for b in BONES if b not in ('gun', 'jaw')]
_M = {}
def modelo(C, arma=None):
    k = (C.J.round(3).tobytes(), arma)
    if k in _M: return _M[k]
    J, H = C.J, C.H; hijos = {}; [hijos.setdefault(PAR[B[b]], []).append(b) for b in CAE]; an = abs(J[4, 0])
    def f(*a): return ' '.join(f'{x:.4f}' for x in a)
    def geo(b):
        o = J[B[b]]; t = b[:2]; m = f'mass="{MASA.get(b, MASA.get(t, 2))*H**2.6:.3f}"'; cap = lambda a, c, r: f'<geom type="capsule" fromto="{f(*(a-o), *(c-o))}" size="{r*H:.4f}" {m}/>'
        V = lambda *v: np.array(v)*H
        if b == 'root': return cap(o+V(-.075, .01, -.02), o+V(.075, .01, -.02), .105)
        if b == 'spine': return cap(o+V(-.05, .0, .09), o+V(.05, .0, .09), .105)
        if b == 'chest': w = an*.62; return cap(o+np.array([-w, .0, .09*H]), o+np.array([w, .0, .09*H]), .118)
        if b == 'head': return cap(o+V(0, -.01, .10), o+V(0, -.02, .15), .098)
        fin = {'ua': 'fa', 'th': 'sh', 'sh': 'ft'}.get(t); c = J[B[fin+b[2]]] if fin else C.mano[b[2]] if t == 'fa' else o+V(0, -.12, -.05); a = o if t != 'ft' else o+V(0, .04, -.05); return cap(a, c, dict(ua=.046, fa=.038, th=.072, sh=.050, ft=.036)[t])
    def nodo(b, p):
        o = J[B[b]]; d = o-(J[B[p]] if p else 0); s = f'<body name="{b}" pos="{f(*d)}">'; t = b[:2] if b not in ('root', 'spine', 'chest', 'head') else b
        if p is None: s += '<freejoint name="root"/>'
        elif t in ('fa', 'sh'): s += f'<joint name="{b}" type="hinge" axis="1 0 0" range="{"-2.5 .02" if t == "fa" else "-.02 2.45"}" limited="true" damping="{AMORT[t]}"/>'
        else: s += f'<joint name="{b}" type="ball" range="0 {dict(spine=.62, chest=.55, head=.85, ua=2.7, th=1.75, ft=.75)[t]}" limited="true" damping="{AMORT[t]}"/>'
        return s+geo(b)+''.join(nodo(h, b) for h in hijos.get(B[b], []))+'</body>'
    x = f'<mujoco><compiler angle="radian"/><option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/><default><geom friction="1.0 .02 .002" solref=".012 1" condim="4"/><joint armature=".02" solreflimit=".02 1"/></default><worldbody><geom type="plane" size="20 20 1" conaffinity="3"/>{nodo("root", None)}'
    if arma: x += f'<body name="gun" pos="{f(*J[14])}"><freejoint name="gun"/><geom type="capsule" fromto="0 {-.62*H:.3f} 0 0 {.22*H:.3f} -.02" size=".03" mass="4" contype="2" conaffinity="0"/><geom type="capsule" fromto="0 0 -.02 0 .02 -.13" size=".02" mass=".6" contype="2" conaffinity="0"/></body>'
    m = mujoco.MjModel.from_xml_string(x+'</worldbody></mujoco>')
    _M[k] = m; return m

def cae(C, P0, f0, dur, golpe=(), vel=(0, 0, 0), giro=(0, 0, 0), tono=(.12, .35, .5), busca=None, arma=False, suelta=.18, dt=.035, sem=0, fuerza=1., asienta=.35):
    """P0: clip de partida y fotograma f0. golpe: [(instante, hueso, impulso xyz en N·s, altura)]. tono: segundos que aguantan piernas, tronco y brazos.
    busca: postura (diccionario de ángulos) a la que tiran los músculos mientras quede tono."""
    m = modelo(C, arma); d = mujoco.MjData(m); L = P0.local(); T = P0.T; paso = max(P0.dur/T, .02); r = np.random.RandomState(sem)
    def q_de(i):
        q = np.zeros(m.nq); i %= T
        for b in CAE:
            j = m.joint(b); a = j.qposadr[0]; R = P0.W[i, 0] if b == 'root' else L[i, B[b]]
            if b == 'root': q[a:a+3] = P0.p[i]; q[a+3:a+7] = np.roll(Rot.from_matrix(R).as_quat(), 1)
            elif b[:2] in ('fa', 'sh'): v = Rot.from_matrix(R).as_rotvec(); q[a] = np.clip(v[0] if abs(v[0]) > .3 else np.sign(-1 if b[:2] == 'fa' else 1)*np.linalg.norm(v), -2.5 if b[:2] == 'fa' else 0, 0 if b[:2] == 'fa' else 2.45)
            else: q[a:a+4] = np.roll(Rot.from_matrix(R).as_quat(), 1)
        if arma: a = m.joint('gun').qposadr[0]; q[a:a+3] = P0.pos()[i, 14]; q[a+3:a+7] = np.roll(Rot.from_matrix(P0.W[i, 14]).as_quat(), 1)
        return q
    q0, q1 = q_de(f0), q_de(f0+1); d.qpos[:] = q0; w = np.zeros(m.nv); mujoco.mj_differentiatePos(m, w, paso, q0, q1); w = np.clip(w, -9, 9); w[1] -= P0.dist/P0.dur if P0.dist else 0; w[:3] += vel; w[3:6] += giro; d.qvel[:] = w
    # el codo y la rodilla de bisagra pierden algo del giro real: se conserva como desvío fijo que se desvanece
    mujoco.mj_forward(m, d); desv = {}; bid = {b: m.body(b).id for b in CAE+(['gun'] if arma else [])}
    for b in bid: desv[b] = d.xmat[bid[b]].reshape(3, 3).T@P0.W[f0 % T, B[b]]
    zmin = min(d.geom_xpos[g][2]-m.geom_size[g][0] for g in range(1, m.ngeom-2*bool(arma))); d.qpos[2] += max(0, .004-zmin); n = int(dur/dt)+1; W = ident(n*16).reshape(n, 16, 3, 3); p = np.zeros((n, 3)); g = np.zeros((n, 3)); obj = {}
    for b in CAE[1:]:
        base = L[f0 % T, B[b]]; obj[b] = base if not busca or b not in busca else eul(*[np.array(float(x)) for x in busca[b]])
    esc = H = C.H**3.2*fuerza; sub = int(round(dt/.002)); k = 0; ap_ = {b: (m.joint(b).dofadr[0], m.joint(b).qposadr[0]) for b in CAE[1:]}
    if arma: rel = P0.W[f0 % T, 7].T@(P0.pos()[f0 % T, 14]-P0.pos()[f0 % T, 7]); relR = P0.W[f0 % T, 7].T@P0.W[f0 % T, 14]
    for i in range(n):
        for b in bid: W[i, B[b]] = d.xmat[bid[b]].reshape(3, 3)@slerp(desv[b][None], np.eye(3)[None], min(1, i*dt/.25))[0]
        p[i] = d.xpos[bid['root']]; 
        if arma: g[i] = d.xpos[bid['gun']]
        for s in range(sub):
            t = i*dt+s*.002; d.qfrc_applied[:] = 0; d.xfrc_applied[:] = 0
            for b in CAE[1:]:
                a, q = ap_[b]; tb = b[:2] if b[2:] in ('L', 'R') else b; z = tono[0] if tb in ('th', 'sh', 'ft') else tono[2] if tb in ('ua', 'fa') else tono[1]; u = np.exp(-(t/z)**2) if z > 0 else 0
                if u < .004: continue
                kp = KP[tb]*esc*u
                if tb in ('fa', 'sh'): e = Rot.from_matrix(obj[b]).as_rotvec()[0]-d.qpos[q]; d.qfrc_applied[a] += np.clip(kp*e, -kp, kp)-kp*.07*d.qvel[a]
                else: c = d.qpos[q:q+4]; Rc = np.zeros(9); mujoco.mju_quat2Mat(Rc, c); e = Rot.from_matrix(Rc.reshape(3, 3).T@obj[b]).as_rotvec(); d.qfrc_applied[a:a+3] += np.clip(kp*e, -kp, kp)-kp*.07*d.qvel[a:a+3]
            for (tg, b, imp, alto) in golpe:
                if tg <= t < tg+.03: mujoco.mj_applyFT(m, d, np.array(imp, float)*C.H**2.6/.03, np.zeros(3), d.xpos[bid[b]]+np.array([0, 0, alto*C.H]), bid[b], d.qfrc_applied)
            if arma and t < suelta:   # todavía agarrada
                a = m.joint('gun').dofadr[0]; Rf = d.xmat[bid['faR']].reshape(3, 3); pt = d.xpos[bid['faR']]+Rf@rel; q = m.joint('gun').qposadr[0]; d.qpos[q:q+3] = pt; d.qpos[q+3:q+7] = np.roll(Rot.from_matrix(Rf@relR).as_quat(), 1); v6 = np.zeros(6); mujoco.mj_objectVelocity(m, d, mujoco.mjtObj.mjOBJ_BODY, bid['faR'], v6, 0); d.qvel[a:a+3] = v6[3:]*.8; d.qvel[a+3:a+6] = 0
            mujoco.mj_step(m, d)
    W[:, 15] = W[:, 3]; 
    if not arma: W[:, 14] = W[:, 2]
    P = Pose(C, W, p, g if arma else None); P.dur = dur; P.dist = 0
    if not arma: P.g = P.pos()[:, 2]+ap(W[:, 2], C.J[14]-C.J[2])
    # se queda quieto al final: el último tramo frena hasta la postura en que reposa
    a = int((1-asienta)*n); u = np.clip((np.arange(n)-a)/(n-1-a), 0, 1); idx = np.where(np.arange(n) < a, np.arange(n), a+(n-1-a)*(1-(1-u)**2)*1.0); i0 = np.floor(idx).astype(int); i1 = np.minimum(n-1, i0+1); fr = idx-i0
    for b in range(16): P.W[:, b] = slerp(P.W[i0, b], P.W[i1, b], fr)
    P.p = P.p[i0]*(1-fr[:, None])+P.p[i1]*fr[:, None]; P.g = P.g[i0]*(1-fr[:, None])+P.g[i1]*fr[:, None]; P.fin = float(np.abs(d.qvel).max()); return P
