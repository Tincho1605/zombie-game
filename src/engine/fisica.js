// Física de lo que se ve. Quien muere deja de seguir un movimiento grabado y cae como lo que es: un cuerpo de catorce piezas con su peso, unidas por articulaciones que
// doblan lo que dobla una persona. Choca con paredes, coches, vehículos y otros caídos, y se queda en la postura en que lo deja la caída; ninguna muerte es igual a otra.
// El motor es Jolt Physics (MIT), que se baja aparte cuando el menú ya está en pantalla. Si no llega, o el equipo no da para más, siguen las caídas de siempre.
// Nada de esto toca la partida: la simulación no sabe que existe, y en cooperativo cada ordenador ve su propia caída.
import { A } from './assets.js'; import { MOV } from './mueve.js'; import { FILAS, MUNECOS, POSE, arma, cuelga, escribe, postura, retraso } from './esqueleto.js';
export const FIS = { J: null, lista: false, mal: false, on: true, ms: 0, tope: 0, vivos: 0 };
const G = 14, GRA = Math.PI / 180, N = 15, PADRE = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2], HIJO = { 4: 5, 6: 7, 8: 9, 9: 10, 11: 12, 12: 13 };
const MASA = [11, 8, 20, 5, 2.2, 1.8, 2.2, 1.8, 9, 4, 1.2, 9, 4, 1.2, 4];
/** Lo que da de sí cada articulación, en grados: flexión hacia atrás y hacia delante (sobre el eje de lado a lado), desvío hacia fuera y cuánto a cada lado, y torsión. */
const LIM = [null, [-12, 35, 0, 20, 25], [-12, 35, 0, 18, 30], [-45, 45, 0, 32, 60], [-150, 50, 40, 65, 60], [-145, 3, 0, 14, 70], [-150, 50, 40, 65, 60], [-145, 3, 0, 14, 70], [-115, 14, 10, 32, 30], [-3, 140, 0, 7, 12], [-30, 50, 0, 16, 20], [-115, 14, 10, 32, 30], [-3, 140, 0, 7, 12], [-30, 50, 0, 16, 20]];
/** Fuerza con la que cada articulación intenta seguir el movimiento grabado mientras le queda algo de vida, y la resistencia que opone después. */
const FUERZA = [0, 190, 190, 30, 55, 28, 55, 28, 190, 120, 24, 190, 120, 24], ROCE = [0, 7, 7, 2.4, 3, 1.6, 3, 1.6, 6, 3.5, 0.5, 6, 3.5, 0.5];
const SUELTAS = [[0, 2], [4, 6], [3, 4], [3, 6], [1, 4], [1, 6], [8, 11], [1, 8], [1, 11], [2, 14], [7, 14], [5, 14], [6, 14], [4, 14]];
const { Q, X } = POSE; let W = null, dueno = null;

/** Baja el motor y prepara el mundo. Se llama con el menú ya en pantalla: compilarlo cuesta un par de décimas. */
export async function pideFisica() {
  if (FIS.J || FIS.mal || FIS.pide) return; FIS.pide = true;
  try { const init = (await import(new URL('assets/jolt.js', document.baseURI).href)).default; FIS.J = await init(); mundo(); FIS.lista = true; } catch (e) { FIS.mal = true; console.info('Sin motor de física: ' + e.message); }
}
function mundo() {
  const J = FIS.J, st = new J.JoltSettings(), of = new J.ObjectLayerPairFilterTable(2), bp = new J.BroadPhaseLayerInterfaceTable(2, 2); of.EnableCollision(0, 1); of.EnableCollision(1, 1);
  for (let i = 0; i < 2; i++) { const l = new J.BroadPhaseLayer(i); bp.MapObjectToBroadPhaseLayer(i, l); J.destroy(l); }
  st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, of, 2); st.mMaxBodies = 12000; st.mMaxBodyPairs = 16384; st.mMaxContactConstraints = 8192;
  const jolt = new J.JoltInterface(st), ps = jolt.GetPhysicsSystem(), g = new J.Vec3(0, -G, 0); J.destroy(st); ps.SetGravity(g); J.destroy(g); const aj = ps.GetPhysicsSettings(); aj.mTimeBeforeSleep = 0.35; aj.mPointVelocitySleepThreshold = 0.07; ps.SetPhysicsSettings(aj);
  const filtro = new J.GroupFilterTable(N); filtro.AddRef?.(); for (let b = 1; b < N; b++) filtro.DisableCollision(b, PADRE[b]); for (const [a, b] of SUELTAS) filtro.DisableCollision(a, b);
  W = { J, jolt, ps, bi: ps.GetBodyInterface(), filtro, grupo: 1, v: new J.Vec3(0, 0, 0), w: new J.Vec3(0, 0, 0), r: new J.RVec3(0, 0, 0), q: new J.Quat(0, 0, 0, 1), formas: new Map() };
  const n = new J.Vec3(0, 1, 0), p = new J.Plane(n, 0), s = new J.PlaneShape(p, null, 3000); cuerpo(s, 0, 0, 0, null, 0).SetFriction(0.95); J.destroy(p); J.destroy(n);
}
const v3 = (o, a, b, c) => { o.Set(a, b, c); return o; }, q4 = (a, b, c, d) => { W.q.Set(a, b, c, d); return W.q; };
/** Crea un cuerpo y lo mete en el mundo. tipo: 0 fijo, 1 suelto, 2 movido a mano. */
function cuerpo(forma, x, y, z, q, tipo, masa, o) {
  const J = W.J, c = new J.BodyCreationSettings(forma, v3(W.r, x, y, z), q ? q4(q[0], q[1], q[2], q[3]) : q4(0, 0, 0, 1), tipo === 1 ? J.EMotionType_Dynamic : tipo ? J.EMotionType_Kinematic : J.EMotionType_Static, tipo ? 1 : 0); c.mFriction = 0.85; c.mRestitution = 0;
  if (masa) { c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = masa; c.mLinearDamping = 0.06; c.mAngularDamping = 0.35; c.mMaxLinearVelocity = 45; c.mMaxAngularVelocity = 28; } o?.(c, J); const b = W.bi.CreateBody(c); J.destroy(c); W.bi.AddBody(b.GetID(), tipo === 1 ? J.EActivation_Activate : J.EActivation_DontActivate); return b;
}
const quita = (b) => { const id = b.GetID(); W.bi.RemoveBody(id); W.bi.DestroyBody(id); };
const activo = (b) => b.IsActive();

// ---------- formas ----------
const giraA = (u) => { const w = Math.sqrt((1 + u[1]) * 2); return w < 1e-3 ? [1, 0, 0, 0] : [u[2] / w, 0, -u[0] / w, w / 2]; };
/**
 * Medidas del cuerpo de cada personaje, sacadas de su propia malla: una cápsula por cada tramo de brazo o pierna, tan gruesa como la carne y la ropa que lleva encima,
 * y cajas de cantos redondos para cadera, cintura, pecho, pies y arma. Así el grandullón es grande y nadie se hunde en el suelo ni flota.
 */
function armazon(c) {
  if (c.fis) return c.fis; const { J, pos, skin, V } = c, P = Array.from({ length: N }, () => []); for (let i = 0; i < V; i++) { const b = skin[i * 3]; if (b < N && skin[i * 3 + 2] > 0.55 && skin[i * 3 + 1] < 20) P[b].push(i); }
  const orden = (L, f) => Float32Array.from(L, f).sort(), en = (L, k) => L[Math.min(L.length - 1, Math.max(0, L.length * k | 0))], R = [];
  for (let b = 0; b < N; b++) {
    const L = P[b], j = J[b]; if (L.length < 10) { R[b] = null; continue; }
    if (b < 4 || b === 10 || b === 13 || b === 14) {
      const k = [0, 1, 2].map((e) => orden(L, (i) => pos[i * 3 + e] - j[e])), a = b === 14 ? 0.02 : b > 3 ? 0.05 : 0.1, lo = k.map((q) => en(q, a)), hi = k.map((q) => en(q, 1 - a)), m = lo.map((v, i) => (hi[i] - v) / 2), cen = lo.map((v, i) => (hi[i] + v) / 2);
      if (b < 3) { m[2] = Math.min(m[2], m[0] * 0.8); m[1] = Math.max(m[1], 0.05); } R[b] = b === 3 ? { bola: Math.max(0.07, (m[0] + m[2] + m[1] * 0.6) / 2.6), cen } : { caja: m.map((v) => Math.max(0.018, v)), canto: b < 3 ? 0.05 : 0.012, cen };
    } else {
      const f = HIJO[b] !== undefined ? J[HIJO[b]] : c.palmas?.[b === 5 ? 'L' : 'R']?.[0] || [0, 1, 2].map((e) => { let s = 0; for (const i of L) s += pos[i * 3 + e]; return s / L.length; }), d = [f[0] - j[0], f[1] - j[1], f[2] - j[2]], l = Math.hypot(...d) || 1, u = d.map((v) => v / l), T = [], D = [];
      for (const i of L) { const x = pos[i * 3] - j[0], y = pos[i * 3 + 1] - j[1], z = pos[i * 3 + 2] - j[2], t = x * u[0] + y * u[1] + z * u[2]; T.push(t); D.push(Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t))); }
      const r = Math.max(0.025, en(orden(D, (v) => v), 0.6)), t0 = r * 0.5, t1 = HIJO[b] !== undefined ? l + r * 0.35 : Math.max(l, en(orden(T, (v) => v), 0.95)); R[b] = { r, h: Math.max(0.01, (t1 - t0) / 2 - r), cen: u.map((v) => v * (t0 + t1) / 2), u, g: giraA(u) };
    }
  }
  // marcos de cada articulación en reposo: el del hueso y el de su padre, girado hasta el centro de lo que da de sí
  const M = []; for (let b = 1; b < 14; b++) {
    const [a0, a1, fu, la, to] = LIM[b], u = b < 4 ? [0, 1, 0] : R[b]?.u || (HIJO[b] ? dir(J[b], J[HIJO[b]]) : [0, -1, 0]), k = u[0], p = [1 - k * k, -k * u[1], -k * u[2]], l = Math.hypot(...p), pl = p.map((v) => v / l), m = (a0 + a1) / 2 * GRA, z = fu * GRA * (b === 4 || b === 8 ? 1 : b === 6 || b === 11 ? -1 : 0), g = (v) => { const x = v[0] * Math.cos(z) - v[1] * Math.sin(z), y = v[0] * Math.sin(z) + v[1] * Math.cos(z); return [x, y * Math.cos(m) - v[2] * Math.sin(m), y * Math.sin(m) + v[2] * Math.cos(m)]; };
    M[b] = { t2: u, p2: pl, t1: g(u), p1: g(pl), fl: (a1 - a0) / 2 * GRA, la: la * GRA, to: to * GRA };
  }
  return (c.fis = { R, M, H: J[3][1] / 1.53 });
}
const dir = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
/** Forma de una pieza a la escala pedida; se guarda, que se repite en cada caído del mismo tipo. */
function forma(c, b, s) {
  const k = Math.round(s * 25) / 25, id = `${c.nom ||= Math.random()}|${b}|${k}`; let f = W.formas.get(id); if (f) return f; const J = W.J, R = c.fis.R[b]; let z, g = null; if (R.bola) z = new J.SphereShapeSettings(R.bola * k); else if (R.caja) { const m = R.caja.map((v) => v * k), v = v3(W.w, ...m); z = new J.BoxShapeSettings(v, Math.min(R.canto * k, Math.min(...m) * 0.8)); } else { z = new J.CapsuleShapeSettings(R.h * k, R.r * k); g = R.g; }
  const t = new J.RotatedTranslatedShapeSettings(v3(W.v, R.cen[0] * k, R.cen[1] * k, R.cen[2] * k), g ? q4(...g) : q4(0, 0, 0, 1), z), r = t.Create(); f = r.Get(); f.AddRef(); J.destroy(t); W.formas.set(id, f); return f;
}
/** Lo mismo con cajas y cilindros sueltos del escenario. */
function solido(k, haz) { let f = W.formas.get(k); if (!f) { f = haz(W.J); f.AddRef(); W.formas.set(k, f); } return f; }

// ---------- giros ----------
const qA = new Float64Array(4), por = (a, b, o) => { const [x, y, z, w] = a, [X, Y, Z, V] = b; o[0] = w * X + x * V + y * Z - z * Y; o[1] = w * Y - x * Z + y * V + z * X; o[2] = w * Z + x * Y - y * X + z * V; o[3] = w * V - x * X - y * Y - z * Z; return o; };
const gira = (q, v, o = [0, 0, 0]) => { const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]), x = v[0] + q[3] * tx + q[1] * tz - q[2] * ty, y = v[1] + q[3] * ty + q[2] * tx - q[0] * tz; o[2] = v[2] + q[3] * tz + q[0] * ty - q[1] * tx; o[0] = x; o[1] = y; return o; };
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), hueso = (b) => [Q[b * 4], Q[b * 4 + 1], Q[b * 4 + 2], Q[b * 4 + 3]];

/** Los caídos de una partida y lo que tienen alrededor. */
export class Fisica {
  constructor(g) { dueno?.limpia(); dueno = this; this.g = g; this.L = []; this.obs = new Map(); this.libres = Array.from({ length: MUNECOS }, (_, i) => FILAS + MUNECOS - 1 - i); this.t = 0; this.rev = 0; this.media = 0; }
  limpia() { for (const m of this.L) this.borra(m); this.L.length = 0; for (const o of this.obs.values()) if (o.b) quita(o.b); this.obs.clear(); if (dueno === this) dueno = null; }
  /** Cuántos pueden estar cayendo a la vez: lo que manda la calidad y, si el equipo va justo, menos. */
  get tope() { const q = this.g.stage.q, m = q === 'high' ? 22 : q === 'mid' ? 14 : 5; return this.media > 5 ? Math.max(3, m * 5 / this.media | 0) : m; }

  // ---------- quién cae ----------
  /** Para cada muerto que se ve, una sola vez: ¿cae con física? Los disparos dejan un instante el gesto grabado (el respingo, la rodilla que cede) antes de soltarlo; una explosión, no. */
  mira(q, visto) {
    const an = q.an; if (an.mun !== undefined) { if (an.mun) { an.mun.n = MOV.n; an.mun.baja = q.t > 150 ? q.y - an.mun.y0 : 0; } return; }
    const m = an.vis, st = this.g.stage; if (!m || !visto || q.t > 0.6 || (st.per ? 0 : st.zoom > 95) || q.suelo || !m.a || MOV.n - m.n > 2) { if (q.t > 0.6 || !visto) an.mun = null; return; }
    if (q.esp === undefined) q.esp = q.vy > 0.5 || q.vx || q.vz ? 0 : 0.06 + Math.random() * 0.16; if (q.t < q.esp || MOV.dt < 1e-4) return;
    if (this.zanja(q.x, q.z)) { an.mun = null; return; } if (this.nuevos > 4) return; // pocos por fotograma: que una bomba en medio de la horda no dé un tirón
    if (FIS.vivos >= this.tope || !this.libres.length) { this.cansa(); if (FIS.vivos >= this.tope || !this.libres.length) { an.mun = null; return; } }
    this.nuevos++; an.mun = this.crea(q, m);
  }
  zanja(x, z) { for (let a = -2; a < 3; a += 2) for (let b = -2; b < 3; b += 2) if (this.g.hondo(x + a, z + b)) return true; return false; }
  /** Hace sitio: el que más tiempo lleva cayendo se queda como está. */
  cansa() { let o = null; for (const m of this.L) if (m.va && (!o || m.t > o.t)) o = m; if (o && o.t > 2.2) this.para(o); }

  crea(q, m) {
    const c = m.k, J = W.J, s = q.s, F = armazon(c), dt = MOV.dt, fila = this.libres.pop(), yaw = m.yaw + m.tw, mu = { q, c, m, fila, x: m.x, y: q.y, y0: q.y, z: m.z, yaw, s, t: 0, n: MOV.n, va: true, B: [], K: [], baja: 0, vx: 0, vz: 0, L: m.Ln >= MOV.n - 1 ? m.L : null, LV: m.LV, Ln: MOV.n - 1, Ly: yaw, Lx: 0, Lz: 0, quieto: 0, px: m.x, pz: m.z, grupo: W.grupo++ }; if (mu.L) { mu.L = mu.L.slice(); mu.LV = mu.LV.slice(); }
    // dónde estaba cada pieza en el fotograma anterior y dónde está en este: de ahí sale la velocidad con la que empieza a caer
    const antes = this.mundo(c, m, m.x, m.yaw0y ?? q.y, m.z, yaw, s); m.ve(q.an, q.x, q.z, q.yaw, s); const ahora = this.mundo(c, m, m.x, q.y, m.z, m.yaw + m.tw, s), cut = q.mask | 0, H = c.fis.H * s / 1.42;
    const bv = q.vx || q.vz || q.vy ? [(q.vx || 0) * 0.76, (q.vy || 0) * 0.76, (q.vz || 0) * 0.76] : null, vu = bv ? 1 : 0, kx = bv ? 0 : q.kx || m.ux * 0.35 || 0, kz = bv ? 0 : q.kz || m.uz * 0.35 || 0, km = Math.hypot(kx, kz), kf = km > 0.01 ? Math.min(1.3, 0.25 + km * 0.16) / km / (q.d.heavy ? 3 : 1) : 0, tuerce = bv ? 0 : (Math.random() - 0.5) * Math.min(5, km * 1.1), rx = (Math.random() - 0.5) * 7 * vu, ry = (Math.random() - 0.5) * 9 * vu, rz = (Math.random() - 0.5) * 7 * vu;
    this.cerca(q.x, q.z);
    for (let b = 0; b < N; b++) {
      if (!F.R[b] || cut >> b & 1) { mu.B[b] = null; continue; } const a = ahora[b], z = antes[b], vm = (i) => cl((a.p[i] - z.p[i]) / dt, -7, 7), d = por(a.q, [-z.q[0], -z.q[1], -z.q[2], z.q[3]], []), sg = (d[3] < 0 ? -2 : 2) / dt, wv = [cl(d[0] * sg, -14, 14), cl(d[1] * sg, -14, 14), cl(d[2] * sg, -14, 14)];
      const B = cuerpo(forma(c, b, s), a.p[0], Math.max(a.p[1], 0.02), a.p[2], a.q, 1, MASA[b] * H ** 3, (k) => { k.mCollisionGroup.SetGroupFilter(W.filtro); k.mCollisionGroup.SetGroupID(mu.grupo); k.mCollisionGroup.SetSubGroupID(b); if (b > 3 && b < 14) k.mInertiaMultiplier = 1.8; }); mu.B[b] = B;
      const alto = b === 2 || b === 3 ? 1 : b === 4 || b === 6 || b === 1 ? 0.7 : b === 0 ? 0.35 : 0.2, n = 0.85 + Math.random() * 0.3; let V; if (bv) V = [bv[0] * n, bv[1] * n, bv[2] * n]; else { V = [vm(0) + kx * kf * alto, Math.min(1.2, vm(1)), vm(2) + kz * kf * alto]; if (b > 0 && b < 8) wv[1] += tuerce * alto; }
      const o = gira(a.q, F.R[b].cen.map((v) => v * s)), w = bv ? [rx + (Math.random() - 0.5) * 5, ry, rz + (Math.random() - 0.5) * 5] : wv; W.bi.SetLinearAndAngularVelocity(B.GetID(), v3(W.v, V[0] + w[1] * o[2] - w[2] * o[1], V[1] + w[2] * o[0] - w[0] * o[2], V[2] + w[0] * o[1] - w[1] * o[0]), v3(W.w, ...w));
    }
    for (let b = 1; b < 14; b++) if (mu.B[b] && mu.B[PADRE[b]]) {
      const S = new J.SwingTwistConstraintSettings(), a = ahora[b], M = F.M[b], qp = ahora[PADRE[b]].q; S.mSpace = J.EConstraintSpace_WorldSpace; const P = v3(W.r, ...a.p); S.mPosition1 = P; S.mPosition2 = P; S.mTwistAxis1 = v3(W.v, ...gira(qp, M.t1)); S.mPlaneAxis1 = v3(W.v, ...gira(qp, M.p1)); S.mTwistAxis2 = v3(W.v, ...gira(a.q, M.t2)); S.mPlaneAxis2 = v3(W.v, ...gira(a.q, M.p2));
      S.mSwingType = J.ESwingType_Pyramid; S.mNormalHalfConeAngle = M.fl; S.mPlaneHalfConeAngle = M.la; S.mTwistMinAngle = -M.to; S.mTwistMaxAngle = M.to; const H3 = H ** 4; S.mMaxFrictionTorque = ROCE[b] * H3; for (const k of [S.mSwingMotorSettings, S.mTwistMotorSettings]) { k.mSpringSettings.mFrequency = 6; k.mSpringSettings.mDamping = 1; }
      const K = J.castObject(S.Create(mu.B[PADRE[b]], mu.B[b]), J.SwingTwistConstraint); J.destroy(S); W.ps.AddConstraint(K); K.SetSwingMotorState(J.EMotorState_Position); K.SetTwistMotorState(J.EMotorState_Position); mu.K.push({ k: K, b, f: FUERZA[b] * H3, a: K.GetSwingMotorSettings(), c: K.GetTwistMotorSettings() });
    }
    mu.gas = bv ? 0.55 : 0.5 + Math.random() * 0.45; mu.fz = -1; this.aliento(mu); this.L.push(mu); FIS.vivos++; this.lee(mu, 0); return mu;
  }
  /** Postura del cuerpo `m` puesta en el mundo: articulación y giro de cada pieza. */
  mundo(c, m, x, y, z, yaw, s) {
    postura(c, m); const S = Math.sin(yaw), C = Math.cos(yaw), qy = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], o = []; for (let b = 0; b < N; b++) { const a = X[b * 3] * s, h = X[b * 3 + 1] * s, d = X[b * 3 + 2] * s; o[b] = { p: [x + a * C + d * S, y + h, z - a * S + d * C], q: por(qy, hueso(b), []) }; } return o;
  }
  /** Lo que le queda de vida: los músculos siguen el gesto grabado cada vez con menos fuerza, hasta que solo quedan peso y articulaciones. */
  aliento(mu) {
    const J = W.J, k = Math.max(0, 1 - mu.t / mu.gas), f = k > 0.66 ? 1 : k > 0.33 ? 0.45 : k > 0 ? 0.16 : 0; if (f !== mu.fz) { mu.fz = f; for (const o of mu.K) { if (!f) { o.k.SetSwingMotorState(J.EMotorState_Off); o.k.SetTwistMotorState(J.EMotorState_Off); continue; } const t = o.f * f; for (const a of [o.a, o.c]) { a.mMaxTorqueLimit = t; a.mMinTorqueLimit = -t; } } }
    if (!f) return; postura(mu.c, mu.m); const q = []; for (const o of mu.K) { const p = hueso(PADRE[o.b]); p[0] = -p[0]; p[1] = -p[1]; p[2] = -p[2]; por(p, hueso(o.b), q); o.k.SetTargetOrientationBS(q4(q[0], q[1], q[2], q[3])); }
  }

  // ---------- cada fotograma ----------
  paso(dt) {
    this.nuevos = 0; if (!this.L.length) return; const t0 = performance.now(); this.t += dt;
    if (FIS.vivos && dt > 1e-4) {
      for (const m of this.L) if (m.va && m.fz) { m.m.ve(m.q.an, m.m.x, m.m.z, m.m.yaw, m.s); this.aliento(m); } this.vehiculos(dt); const d = Math.min(dt, 0.05); W.jolt.Step(d, d > 0.021 ? 2 : 1);
      for (const m of this.L) if (m.va) { m.t += dt; this.lee(m, dt); if (m.t > 7 || (m.t > 0.7 && (m.quieto = this.reposa(m) ? m.quieto + dt : 0) > 0.25)) this.para(m); }
    }
    for (const m of this.L) if (!m.va && m.pose > 0) { m.pose -= dt; this.lee(m, dt); } // la tela acaba de asentarse
    if (this.t > this.rev) { this.rev = this.t + 0.5; for (let i = this.L.length - 1; i >= 0; i--) if (this.L[i].n < MOV.n - 3) { this.borra(this.L[i]); this.L[i].q.an.mun = null; this.L.splice(i, 1); } for (const [k, o] of this.obs) if (k.alive === false || this.t - o.t > 40) { if (o.b) quita(o.b); this.obs.delete(k); } }
    FIS.ms = performance.now() - t0; if (FIS.vivos) this.media += (FIS.ms - this.media) * 0.04; FIS.tope = this.tope;
  }
  reposa(m) { for (const b of m.B) if (b && activo(b)) { const v = b.GetLinearVelocity(), w = b.GetAngularVelocity(); if (v.LengthSq() > 0.03 || w.LengthSq() > 0.5) return false; } return true; }
  /** Ya no se mueve: pasa a ser un bulto fijo sobre el que caen los demás, y deja de costar. */
  para(m) { if (!m.va) return; m.va = false; FIS.vivos--; m.pose = 0.9; const J = W.J; for (const b of m.B) if (b) { const id = b.GetID(); W.bi.SetMotionType(id, J.EMotionType_Static, J.EActivation_DontActivate); W.bi.SetObjectLayer(id, 0); } }
  /** Una explosión vuelve a levantar a los que ya estaban tendidos. */
  revive(m) { if (m.va || !m.B.some(Boolean)) return; const J = W.J; for (const b of m.B) if (b) { const id = b.GetID(); W.bi.SetObjectLayer(id, 1); W.bi.SetMotionType(id, J.EMotionType_Dynamic, J.EActivation_Activate); } m.va = true; m.t = 0.6; m.quieto = 0; FIS.vivos++; }
  /** Onda expansiva: empuja lo que ya está cayendo y levanta a los tendidos que pille cerca. */
  golpe(x, z, r) {
    const R = r * 1.3; let n = 0; for (const m of this.L) {
      const d = Math.hypot(m.px - x, m.pz - z); if (d > R || (m.va && m.t < 0.05)) continue; if (!m.va) { if (FIS.vivos >= this.tope + 6 || n > 10) continue; this.revive(m); } n++;
      const k = (1 - d / R) * (r > 12 ? 13 : 8) / (m.q.d.heavy ? 2.5 : 1); for (const b of m.B) if (b) { const p = b.GetPosition(), a = p.GetX() - x, c = p.GetZ() - z, l = Math.hypot(a, c) || 1, f = k * (0.7 + Math.random() * 0.6), w = k * 0.9; W.bi.AddLinearAndAngularVelocity(b.GetID(), v3(W.v, a / l * f * 0.8, f * 0.9, c / l * f * 0.8), v3(W.w, (Math.random() - 0.5) * w, (Math.random() - 0.5) * w, (Math.random() - 0.5) * w)); }
    }
  }
  /** Pasa la postura de los cuerpos a la fila que lee la tarjeta gráfica, en los ejes del personaje. */
  lee(m, dt) {
    const { B, s, c } = m, J = c.J, S = Math.sin(m.yaw), C = Math.cos(m.yaw), qi = [0, -Math.sin(m.yaw / 2), 0, Math.cos(m.yaw / 2)], T = [0, 0, 0, 1], cut = m.q.mask | 0;
    for (let b = 0; b < N; b++) if (B[b]) {
      W.bi.GetPositionAndRotation(B[b].GetID(), W.r, W.q); const x = W.r.GetX() - m.x, y = W.r.GetY() - m.y, z = W.r.GetZ() - m.z, i = b * 3; X[i] = (x * C - z * S) / s; X[i + 1] = y / s; X[i + 2] = (x * S + z * C) / s; T[0] = W.q.GetX(); T[1] = W.q.GetY(); T[2] = W.q.GetZ(); T[3] = W.q.GetW(); por(qi, T, qA); const o = b * 4; Q[o] = qA[0]; Q[o + 1] = qA[1]; Q[o + 2] = qA[2]; Q[o + 3] = qA[3];
    }
    if (!B[0]) { for (let k = 0; k < 4; k++) Q[k] = Q[4 + k]; const v = gira(hueso(1), [J[0][0] - J[1][0], J[0][1] - J[1][1], J[0][2] - J[1][2]]); for (let k = 0; k < 3; k++) X[k] = X[3 + k] + v[k]; } // partido en dos: la cadera va donde la dejó la cintura
    for (let b = 1; b < N; b++) if (!B[b]) { const p = PADRE[b] * 4; for (let k = 0; k < 4; k++) Q[b * 4 + k] = Q[p + k]; cuelga(b, J); } for (let k = 0; k < 4; k++) Q[60 + k] = Q[12 + k]; cuelga(15, J);
    const o = B[0] && !(cut & 1) ? 0 : 3; m.px = m.x + (X[o] * C + X[o + 2] * S) * s; m.pz = m.z + (X[o + 2] * C - X[o] * S) * s; m.py = m.y + X[o + 1] * s; arma(J); escribe(m.fila, retraso(m, dt, m.yaw, s));
  }
  borra(m) { if (m.va) FIS.vivos--; m.va = false; for (const o of m.K) W.ps.RemoveConstraint(o.k); for (const b of m.B) if (b) quita(b); m.K = []; m.B = []; this.libres.push(m.fila); }

  // ---------- lo que tienen alrededor ----------
  pon(k, haz) { const o = this.obs.get(k); if (o) { o.t = this.t; return; } this.obs.set(k, { t: this.t, b: haz() }); }
  caja(hx, hy, hz) { const m = [hx, hy, hz].map((v) => Math.max(0.05, Math.round(v * 50) / 50)); return solido('c' + m, (J) => new J.BoxShape(v3(W.v, ...m), 0.04)); }
  /** Todo lo sólido a menos de nueve metros: edificios, muros, coches, barriles, sacos y troncos. */
  cerca(x, z) {
    const g = this.g, M = g.map, R = 9, y = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
    for (const L of [M.buildings, g.sites || []]) for (const b of L) if (b.alive !== false && Math.abs(b.x - x) < R + b.w / 2 && Math.abs(b.z - z) < R + b.d / 2 && !b.seg && !b.campo) this.pon(b, () => { const h = Math.max(1.4, (b.h || 3) + 0.4) / 2; return cuerpo(this.caja(b.w / 2 - 0.15, h, b.d / 2 - 0.15), b.x, h, b.z, null, 0); });
    for (const w of M.walls) if (w.alive && Math.abs(w.x - x) < R && Math.abs(w.z - z) < R) this.pon(w, () => this.mueble(w.k, w.x, w.z, w.ry || 0, 1));
    M.propsNear(x, z, R, (p) => this.pon(p, () => (p.kind === 'palm' ? cuerpo(solido('t' + Math.round(p.s * 5), (J) => new J.CylinderShape(3, 0.22 * p.s, 0.04)), p.x, 3, p.z, null, 0) : this.mueble(p.k, p.x, p.z, p.ry, p.s || 1))));
    for (const n of g.nests) if (n.alive && Math.abs(n.x - x) < R + 6 && Math.abs(n.z - z) < R + 6) this.pon(n, () => cuerpo(solido('n' + Math.round(n.big * 5), (J) => new J.CylinderShape(1.2 * n.big, 2.6 * n.big, 0.05)), n.x, 1.2 * n.big, n.z, y(0), 0));
  }
  /** Un objeto del decorado, con las medidas de su propia malla. */
  mueble(k, x, z, ry, s) {
    const G = A.geo[k]; if (!G || /^(zanja|foso|alambre|escombro|cascote|placa)/.test(k)) return null; G.boundingBox || G.computeBoundingBox(); const b = G.boundingBox, hx = (b.max.x - b.min.x) / 2 * s, hz = (b.max.z - b.min.z) / 2 * s, top = b.max.y * s, cx = (b.max.x + b.min.x) / 2 * s, cz = (b.max.z + b.min.z) / 2 * s, C = Math.cos(ry), S = Math.sin(ry), coche = /^car/.test(k), h = (coche ? top * 0.66 : /^stall/.test(k) ? 0.95 : top) / 2;
    return cuerpo(this.caja(hx * (coche ? 0.94 : 0.97), h, hz * 0.97), x + cx * C + cz * S, h, z - cx * S + cz * C, [0, Math.sin(ry / 2), 0, Math.cos(ry / 2)], 0);
  }
  /** Los vehículos empujan: van donde los lleva la partida y apartan lo que pillan. */
  vehiculos(dt) {
    const J = W.J; for (const s of this.g.squads) {
      const c = s.veh && this.g.casco?.(s.type); if (!c || s.alt > 1.2) continue; let near = false; for (const m of this.L) if (m.va && Math.abs(m.px - s.x) < 14 && Math.abs(m.pz - s.z) < 14) { near = true; break; } if (!near) continue; const [w, b, f] = c, hz = (b + f) / 2, k = (f - b) / 2, x = s.x + Math.sin(s.yaw) * k, z = s.z + Math.cos(s.yaw) * k, q = [0, Math.sin(s.yaw / 2), 0, Math.cos(s.yaw / 2)], o = this.obs.get(s);
      if (!o) { this.pon(s, () => cuerpo(this.caja(w * 0.92, 1, hz * 0.95), x, 1.25, z, q, 2)); continue; } o.t = this.t; if (o.b) W.bi.MoveKinematic(o.b.GetID(), v3(W.r, x, 1.25, z), q4(...q), Math.min(dt, 0.05)); void J;
    }
  }
}
