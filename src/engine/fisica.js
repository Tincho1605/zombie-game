// Física de lo que se ve. Quien muere deja de seguir un movimiento grabado y cae como lo que es: un cuerpo de catorce piezas con su peso, unidas por articulaciones que
// doblan lo que dobla una persona. Choca con paredes, coches, vehículos y otros caídos, y se queda en la postura en que lo deja la caída; ninguna muerte es igual a otra.
// El motor es Jolt Physics (MIT), que se baja aparte cuando el menú ya está en pantalla. Si no llega, o el equipo no da para más, siguen las caídas de siempre.
// Nada de esto toca la partida: la simulación no sabe que existe, y en cooperativo cada ordenador ve su propia caída.
import * as THREE from 'three'; import { A, entero } from './assets.js'; import { MOV } from './mueve.js'; import { ropaDe } from './crowd.js'; import { FILAS, MUNECOS, POSE, arma, cuelga, escribe, postura, retraso } from './esqueleto.js';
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
  const jolt = new J.JoltInterface(st), ps = jolt.GetPhysicsSystem(), g = new J.Vec3(0, -G, 0); J.destroy(st); ps.SetGravity(g); J.destroy(g); const aj = ps.GetPhysicsSettings(); aj.mTimeBeforeSleep = 0.35; aj.mPointVelocitySleepThreshold = 0.07; aj.mNumPositionSteps = 4; ps.SetPhysicsSettings(aj);
  const filtro = new J.GroupFilterTable(N); filtro.AddRef?.(); for (let b = 1; b < N; b++) filtro.DisableCollision(b, PADRE[b]); for (const [a, b] of SUELTAS) filtro.DisableCollision(a, b);
  W = { J, jolt, ps, bi: ps.GetBodyInterface(), filtro, grupo: 1, v: new J.Vec3(0, 0, 0), w: new J.Vec3(0, 0, 0), r: new J.RVec3(0, 0, 0), q: new J.Quat(0, 0, 0, 1), formas: new Map() };
  const n = new J.Vec3(0, 1, 0), p = new J.Plane(n, 0), s = new J.PlaneShape(p, null, 3000); cuerpo(s, 0, 0, 0, null, 0).SetFriction(0.95); J.destroy(p); J.destroy(n);
}
const v3 = (o, a, b, c) => { o.Set(a, b, c); return o; }, q4 = (a, b, c, d) => { W.q.Set(a, b, c, d); return W.q; };
/** Crea un cuerpo y lo mete en el mundo. tipo: 0 fijo, 1 suelto, 2 movido a mano. */
function cuerpo(forma, x, y, z, q, tipo, masa, o) {
  const J = W.J, c = new J.BodyCreationSettings(forma, v3(W.r, x, y, z), q ? q4(q[0], q[1], q[2], q[3]) : q4(0, 0, 0, 1), tipo === 1 ? J.EMotionType_Dynamic : tipo ? J.EMotionType_Kinematic : J.EMotionType_Static, tipo ? 1 : 0); c.mFriction = 0.85; c.mRestitution = 0;
  if (masa) { c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = masa; c.mLinearDamping = 0.06; c.mAngularDamping = 0.35; c.mMaxLinearVelocity = 45; c.mMaxAngularVelocity = 28; c.mMotionQuality = J.EMotionQuality_LinearCast; } o?.(c, J); const b = W.bi.CreateBody(c); J.destroy(c); W.bi.AddBody(b.GetID(), tipo === 1 ? J.EActivation_Activate : J.EActivation_DontActivate); return b;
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
  constructor(g) { dueno?.limpia(); dueno = this; this.g = g; this.L = []; this.S = []; this.zonas = new Map(); this.nuevos = 0; FIS.vivos = 0; this.obs = new Map(); this.libres = Array.from({ length: MUNECOS }, (_, i) => FILAS + MUNECOS - 1 - i); this.t = 0; this.rev = 0; this.media = 0; }
  limpia() { for (const m of this.L) this.borra(m); this.L.length = 0; for (const o of this.S) this.tira(o); this.S.length = 0; for (const o of this.obs.values()) if (o.b) quita(o.b); this.obs.clear(); if (dueno === this) dueno = null; }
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
    const c = m.k, J = W.J, s = q.s, F = armazon(c), dt = MOV.dt, fila = this.libres.pop(), yaw = m.yaw + m.tw, mu = { q, c, m, fila, x: m.x, y: q.y, y0: q.y, z: m.z, yaw, s, t: 0, n: MOV.n, va: true, B: [], K: [], baja: 0, vx: 0, vz: 0, peso: 1, L: m.Ln >= MOV.n - 1 ? m.L : null, LV: m.LV, Ln: MOV.n - 1, Ly: yaw, Lx: 0, Lz: 0, quieto: 0, px: m.x, pz: m.z, grupo: W.grupo++ }; if (mu.L) { mu.L = mu.L.slice(); mu.LV = mu.LV.slice(); }
    // dónde estaba cada pieza en el fotograma anterior y dónde está en este: de ahí sale la velocidad con la que empieza a caer
    const antes = this.mundo(c, m, m.x, m.yaw0y ?? q.y, m.z, yaw, s); m.ve(q.an, q.x, q.z, q.yaw, s); const ahora = this.mundo(c, m, m.x, q.y, m.z, m.yaw + m.tw, s), cut = q.mask | 0, H = c.fis.H * s / 1.42;
    const bv = q.vx || q.vz || q.vy ? [(q.vx || 0) * 0.76, (q.vy || 0) * 0.76, (q.vz || 0) * 0.76] : null, vu = bv ? 1 : 0, kx = bv ? 0 : q.kx || m.ux * 0.35 || 0, kz = bv ? 0 : q.kz || m.uz * 0.35 || 0, km = Math.hypot(kx, kz), kf = km > 0.01 ? Math.min(1.3, 0.25 + km * 0.16) / km / (q.d.heavy ? 3 : 1) : 0, tuerce = bv ? 0 : (Math.random() - 0.5) * Math.min(5, km * 1.1), rx = (Math.random() - 0.5) * 7 * vu, ry = (Math.random() - 0.5) * 9 * vu, rz = (Math.random() - 0.5) * 7 * vu;
    // la inercia del cuerpo entero: hasta 3,5 m/s; si es mucho más, no corría, es que la partida lo ha cambiado de sitio de golpe
    let ex = 0, ez = 0, en = 0; for (let b = 0; b < N; b++) if (F.R[b]) { ex += ahora[b].p[0] - antes[b].p[0]; ez += ahora[b].p[2] - antes[b].p[2]; en++; } ex /= en * dt; ez /= en * dt; const em = Math.hypot(ex, ez), eq = em > 9 ? 0 : Math.min(1, 3.5 / (em || 1));
    this.cerca(q.x, q.z);
    for (let b = 0; b < N; b++) {
      if (!F.R[b] || cut >> b & 1) { mu.B[b] = null; continue; } const a = ahora[b], z = antes[b], vm = (i) => cl((a.p[i] - z.p[i]) / dt, -7, 7), d = por(a.q, [-z.q[0], -z.q[1], -z.q[2], z.q[3]], []), sg = (d[3] < 0 ? -2 : 2) / dt, wv = [cl(d[0] * sg, -14, 14), cl(d[1] * sg, -14, 14), cl(d[2] * sg, -14, 14)];
      const B = mu.B[b] = this.pieza(mu, c, b, a, H);
      const alto = b === 2 || b === 3 ? 1 : b === 4 || b === 6 || b === 1 ? 0.7 : b === 0 ? 0.35 : 0.2, n = 0.85 + Math.random() * 0.3; let V; if (bv) V = [bv[0] * n, bv[1] * n, bv[2] * n]; else { V = [cl((a.p[0] - z.p[0]) / dt - ex, -4, 4) + ex * eq + kx * kf * alto, Math.min(1.2, vm(1)), cl((a.p[2] - z.p[2]) / dt - ez, -4, 4) + ez * eq + kz * kf * alto]; if (b > 0 && b < 8) wv[1] += tuerce * alto; }
      const o = gira(a.q, F.R[b].cen.map((v) => v * s)), w = bv ? [rx + (Math.random() - 0.5) * 5, ry, rz + (Math.random() - 0.5) * 5] : wv; W.bi.SetLinearAndAngularVelocity(B.GetID(), v3(W.v, V[0] + w[1] * o[2] - w[2] * o[1], V[1] + w[2] * o[0] - w[0] * o[2], V[2] + w[0] * o[1] - w[1] * o[0]), v3(W.w, ...w));
    }
    this.junta(mu, ahora, H, true);
    mu.gas = bv ? 0.55 : 0.5 + Math.random() * 0.45; mu.fz = -1; this.aliento(mu); this.L.push(mu); FIS.vivos++; this.lee(mu, 0); return mu;
  }
  /** Une las piezas con sus articulaciones; con `vida`, además, con músculos que todavía tiran. */
  junta(mu, ahora, H, vida) {
    const J = W.J, F = mu.c.fis; for (let b = 1; b < 14; b++) if (mu.B[b] && mu.B[PADRE[b]]) {
      const S = new J.SwingTwistConstraintSettings(), a = ahora[b], M = F.M[b], qp = ahora[PADRE[b]].q; S.mSpace = J.EConstraintSpace_WorldSpace; const P = v3(W.r, ...a.p); S.mPosition1 = P; S.mPosition2 = P; S.mTwistAxis1 = v3(W.v, ...gira(qp, M.t1)); S.mPlaneAxis1 = v3(W.v, ...gira(qp, M.p1)); S.mTwistAxis2 = v3(W.v, ...gira(a.q, M.t2)); S.mPlaneAxis2 = v3(W.v, ...gira(a.q, M.p2));
      S.mSwingType = J.ESwingType_Pyramid; S.mNormalHalfConeAngle = M.fl; S.mPlaneHalfConeAngle = M.la; S.mTwistMinAngle = -M.to; S.mTwistMaxAngle = M.to; const H3 = H ** 4; S.mMaxFrictionTorque = ROCE[b] * H3; for (const k of [S.mSwingMotorSettings, S.mTwistMotorSettings]) { k.mSpringSettings.mFrequency = 6; k.mSpringSettings.mDamping = 1; }
      const K = J.castObject(S.Create(mu.B[PADRE[b]], mu.B[b]), J.SwingTwistConstraint); J.destroy(S); W.ps.AddConstraint(K); if (vida) { K.SetSwingMotorState(J.EMotorState_Position); K.SetTwistMotorState(J.EMotorState_Position); } mu.K.push({ k: K, b, f: FUERZA[b] * H3, a: K.GetSwingMotorSettings(), c: K.GetTwistMotorSettings() });
    }
  }
  /** Un miembro arrancado: las mismas piezas y articulaciones, sueltas. El antebrazo sigue doblando por el codo mientras rueda. */
  trozo(g, visto) {
    const an = g.an; if (an.mun !== undefined) { if (an.mun) { an.mun.n = MOV.n; an.mun.baja = g.rest && g.t > g.rest ? -(g.t - g.rest) * 0.12 : 0; } return; } if (g.t > 0.4 || !visto || g.rest || (this.g.stage.per ? 0 : this.g.stage.zoom > 95) || this.L.length > 260 || !this.libres.length || FIS.vivos > this.tope * 1.4 || this.zanja(g.x, g.z)) { an.mun = null; return; }
    if (this.nuevos > 7) return; const T = this.g.crowd[g.ch], k = T.otros ? ropaDe(g.seed, T.otros.length, g.ch) : 0, c = (k ? T.otros[k - 1] : T).c, F = armazon(c), r = g.b - 1, s = g.s, S = Math.sin(g.yaw), C = Math.cos(g.yaw), j = c.J, en = (b) => { const a = j[b][0] * s, d = j[b][2] * s; return [a * C + d * S, j[b][1] * s, d * C - a * S]; }, o = en(r), qy = [0, Math.sin(g.yaw / 2), 0, Math.cos(g.yaw / 2)], ahora = Array.from({ length: N }, (_, b) => { const p = en(b); return { p: [p[0] - o[0] + g.x, p[1] - o[1] + g.y, p[2] - o[2] + g.z], q: qy }; }), H = F.H * s / 1.42; if (!F.R[r]) { an.mun = null; return; }
    this.nuevos += 0.5; this.cerca(g.x, g.z); const mu = { q: { an, mask: 0, d: { heavy: g.heavy } }, c, m: null, fila: this.libres.pop(), raiz: r, x: g.x, y: g.y, z: g.z, y0: 0, yaw: g.yaw, s, t: 0, n: MOV.n, va: true, B: [], K: [], baja: 0, Ln: 0, Ly: g.yaw, Lx: 0, Lz: 0, quieto: 0, px: g.x, py: g.y, pz: g.z, grupo: W.grupo++, fz: 0, vx: 0, vz: 0 }, w = [g.w * (Math.random() - 0.5), g.w * 0.5 * (Math.random() - 0.5), g.w * (Math.random() - 0.5)], V = [g.vx * 0.8, g.vy * 0.78, g.vz * 0.8];
    for (let b = 0; b < N; b++) { if (!(g.m >> b & 1) || !F.R[b]) { mu.B[b] = null; continue; } const a = ahora[b]; mu.B[b] = this.pieza(mu, c, b, a, H); const d = [a.p[0] - g.x, a.p[1] - g.y, a.p[2] - g.z]; W.bi.SetLinearAndAngularVelocity(mu.B[b].GetID(), v3(W.v, V[0] + w[1] * d[2] - w[2] * d[1], V[1] + w[2] * d[0] - w[0] * d[2], V[2] + w[0] * d[1] - w[1] * d[0]), v3(W.w, ...w)); }
    this.junta(mu, ahora, H, false); mu.peso = mu.B.filter(Boolean).length / 14; FIS.vivos += mu.peso; this.L.push(mu); this.lee(mu, 0); an.mun = mu;
  }
  pieza(mu, c, b, a, H) { return cuerpo(forma(c, b, mu.s), a.p[0], Math.max(a.p[1], 0.02), a.p[2], a.q, 1, MASA[b] * H ** 3, (k) => { k.mCollisionGroup.SetGroupFilter(W.filtro); k.mCollisionGroup.SetGroupID(mu.grupo); k.mCollisionGroup.SetSubGroupID(b); if (b > 3 && b < 14) k.mInertiaMultiplier = 1.8; }); }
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
    this.nuevos = 0; if (!this.L.length && !this.S.length) return; const t0 = performance.now(); this.t += dt;
    let suelto = 0; for (const o of this.S) if (o.va) suelto++; if (suelto + FIS.vivos < 0.01) { suelto = 0; FIS.vivos = 0; } if ((suelto || FIS.vivos) && dt > 1e-4) {
      for (const m of this.L) if (m.va && m.fz) { m.m.ve(m.q.an, m.m.x, m.m.z, m.m.yaw, m.s); this.aliento(m); } this.vehiculos(dt); const d = Math.min(dt, 0.05); W.jolt.Step(d, d > 0.021 ? 2 : 1); this.sigue(dt);
      for (const m of this.L) if (m.va) { m.t += dt; this.lee(m, dt); if (m.t > 7 || (m.t > 0.7 && (m.quieto = this.reposa(m) ? m.quieto + dt : 0) > 0.25)) this.para(m); }
    }
    for (const m of this.L) if (!m.va && m.pose > 0) { m.pose -= dt; this.lee(m, dt); } // la tela acaba de asentarse
    if (this.t > this.rev) { this.rev = this.t + 0.5; for (let i = this.L.length - 1; i >= 0; i--) if (this.L[i].n < MOV.n - 3) { this.borra(this.L[i]); this.L[i].q.an.mun = null; this.L.splice(i, 1); } for (const [k, o] of this.obs) if (k.alive === false || this.t - o.t > 40) { if (o.b) quita(o.b); this.obs.delete(k); } }
    if (this.S.length) this.caduca(dt); FIS.ms = performance.now() - t0; if (FIS.vivos || suelto) this.media += (FIS.ms - this.media) * 0.04; FIS.tope = this.tope;
  }
  reposa(m) { for (const b of m.B) if (b && activo(b)) { const v = b.GetLinearVelocity(), w = b.GetAngularVelocity(); if (v.LengthSq() > 0.03 || w.LengthSq() > 0.5) return false; } return true; }
  /** Ya no se mueve: pasa a ser un bulto fijo sobre el que caen los demás, y deja de costar. */
  para(m) { if (!m.va) return; m.va = false; FIS.vivos -= m.peso; m.pose = 0.9; const J = W.J; for (const b of m.B) if (b) { const id = b.GetID(); W.bi.SetMotionType(id, J.EMotionType_Static, J.EActivation_DontActivate); W.bi.SetObjectLayer(id, 0); } }
  /** Una explosión vuelve a levantar a los que ya estaban tendidos. */
  revive(m) { if (m.va || !m.B.some(Boolean)) return; const J = W.J; for (const b of m.B) if (b) { const id = b.GetID(); W.bi.SetObjectLayer(id, 1); W.bi.SetMotionType(id, J.EMotionType_Dynamic, J.EActivation_Activate); } m.va = true; m.t = 0.6; m.quieto = 0; FIS.vivos += m.peso; }
  /** Onda expansiva: empuja lo que ya está cayendo y levanta a los tendidos que pille cerca. */
  golpe(x, z, r) {
    for (const o of this.S) if (o.b) { const a = o.p.x - x, c = o.p.z - z, l = Math.hypot(a, c) || 1; if (l > r * 1.2 || (o.va && o.t < 0.1)) continue; if (!o.va && this.media < 7) { const id = o.b.GetID(); W.bi.SetObjectLayer(id, 1); W.bi.SetMotionType(id, W.J.EMotionType_Dynamic, W.J.EActivation_Activate); o.va = true; o.t = Math.min(o.t, 4); } if (o.va) { const k = (1 - l / (r * 1.2)) * 7 / (1 + o.masa / 900); W.bi.AddLinearAndAngularVelocity(o.b.GetID(), v3(W.v, a / l * k, k, c / l * k), v3(W.w, (Math.random() - 0.5) * k, 0, (Math.random() - 0.5) * k)); } }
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
    for (let b = 1; b < 14; b++) if (B[b] && B[PADRE[b]]) cuelga(b, J); // en un golpe fuerte la articulación cede unos centímetros: al dibujar, el hueso sigue midiendo lo que mide
    if (m.raiz !== undefined) { const r = m.raiz, q = hueso(r), v = [0, 0, 0]; for (let b = 0; b < 16; b++) if (!B[b]) { for (let k = 0; k < 4; k++) Q[b * 4 + k] = q[k]; gira(q, [J[b][0] - J[r][0], J[b][1] - J[r][1], J[b][2] - J[r][2]], v); for (let k = 0; k < 3; k++) X[b * 3 + k] = X[r * 3 + k] + v[k]; } m.px = m.x + (X[r * 3] * C + X[r * 3 + 2] * S) * s; m.pz = m.z + (X[r * 3 + 2] * C - X[r * 3] * S) * s; m.py = m.y + X[r * 3 + 1] * s; arma(J); escribe(m.fila, retraso(m, dt, m.yaw, s)); return; }
    if (!B[0]) { for (let k = 0; k < 4; k++) Q[k] = Q[4 + k]; const v = gira(hueso(1), [J[0][0] - J[1][0], J[0][1] - J[1][1], J[0][2] - J[1][2]]); for (let k = 0; k < 3; k++) X[k] = X[3 + k] + v[k]; } // partido en dos: la cadera va donde la dejó la cintura
    for (let b = 1; b < N; b++) if (!B[b]) { const p = PADRE[b] * 4; for (let k = 0; k < 4; k++) Q[b * 4 + k] = Q[p + k]; cuelga(b, J); } for (let k = 0; k < 4; k++) Q[60 + k] = Q[12 + k]; cuelga(15, J);
    const o = B[0] && !(cut & 1) ? 0 : 3; m.px = m.x + (X[o] * C + X[o + 2] * S) * s; m.pz = m.z + (X[o + 2] * C - X[o] * S) * s; m.py = m.y + X[o + 1] * s; arma(J); escribe(m.fila, retraso(m, dt, m.yaw, s));
  }
  borra(m) { if (m.va) FIS.vivos -= m.peso; m.va = false; for (const o of m.K) W.ps.RemoveConstraint(o.k); for (const b of m.B) if (b) quita(b); m.K = []; m.B = []; this.libres.push(m.fila); }

  // ---------- lo que tienen alrededor ----------
  pon(k, haz) { const o = this.obs.get(k); if (o) { o.t = this.t; return; } this.obs.set(k, { t: this.t, b: haz() }); }
  caja(hx, hy, hz) { const m = [hx, hy, hz].map((v) => Math.max(0.05, Math.round(v * 50) / 50)); return solido('c' + m, (J) => new J.BoxShape(v3(W.v, ...m), 0.04)); }
  /** Todo lo sólido a menos de nueve metros: edificios, muros, coches, barriles, sacos y troncos. */
  cerca(x, z) {
    const zo = Math.round(x / 5) + ',' + Math.round(z / 5), zt = this.zonas.get(zo); if (zt !== undefined && this.t - zt < 4) return; if (this.zonas.size > 300) this.zonas.clear(); this.zonas.set(zo, this.t);
    const g = this.g, M = g.map, R = 11, y = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
    for (const L of [M.buildings, g.sites || []]) for (const b of L) if (b.alive !== false && Math.abs(b.x - x) < R + b.w / 2 && Math.abs(b.z - z) < R + b.d / 2 && !b.seg && !b.campo) this.pon(b, () => { const h = Math.max(1.4, (b.h || 3) + 0.4) / 2; return cuerpo(this.caja((b.lw || b.w) / 2 - 0.15, h, (b.ld || b.d) / 2 - 0.15), b.x, h, b.z, b.gir ? y(b.ry) : null, 0); });
    for (const w of M.walls) if (w.alive && Math.abs(w.x - x) < R && Math.abs(w.z - z) < R) this.pon(w, () => this.mueble(w.k, w.x, w.z, w.ry || 0, 1));
    M.propsNear(x, z, R, (p) => this.pon(p, () => (p.kind === 'palm' ? cuerpo(solido('t' + Math.round(p.s * 5), (J) => new J.CylinderShape(3, 0.22 * p.s, 0.04)), p.x, 3, p.z, null, 0) : this.mueble(p.k, p.x, p.z, p.ry, p.s || 1))));
    for (const n of g.nests) if (n.alive && Math.abs(n.x - x) < R + 6 && Math.abs(n.z - z) < R + 6) this.pon(n, () => cuerpo(solido('n' + Math.round(n.big * 5), (J) => new J.CylinderShape(1.2 * n.big, 2.6 * n.big, 0.05)), n.x, 1.2 * n.big, n.z, y(0), 0));
  }
  /** Un objeto del decorado, con las medidas de su propia malla. */
  mueble(k, x, z, ry, s) {
    const G = A.geo[k]; if (!G || /^(zanja|foso|alambre|escombro|cascote|placa)/.test(k)) return null; G.boundingBox || G.computeBoundingBox(); const b = G.boundingBox, hx = (b.max.x - b.min.x) / 2 * s, hz = (b.max.z - b.min.z) / 2 * s, top = b.max.y * s, cx = (b.max.x + b.min.x) / 2 * s, q = [0, Math.sin(ry / 2), 0, Math.cos(ry / 2)]; if (/^(car|bus|stall|hut|crate|barrel)/.test(k)) { const f = this.malla(k, G, s); if (f) return cuerpo(f, x, 0, z, q, 0); }
    const cz = (b.max.z + b.min.z) / 2 * s, C = Math.cos(ry), S = Math.sin(ry), h = top / 2;
    return cuerpo(this.caja(hx * 0.97, h, hz * 0.97), x + cx * C + cz * S, h, z - cx * S + cz * C, q, 0);
  }
  /** La malla tal cual, triángulo a triángulo, para lo que tiene recovecos: un capó, un toldo, un autobús. */
  malla(k, G, s) {
    const I = entero(G), n = I.count / 3; if (n > 9000) return null; const f = solido('m' + k, (J) => { const L = new J.TriangleList(), P = G.attributes.position, a = new J.Vec3(0, 0, 0), b = new J.Vec3(0, 0, 0), c = new J.Vec3(0, 0, 0); for (let i = 0; i < n; i++) { const [u, v, w] = [I.getX(i * 3), I.getX(i * 3 + 1), I.getX(i * 3 + 2)]; a.Set(P.getX(u), P.getY(u), P.getZ(u)); b.Set(P.getX(v), P.getY(v), P.getZ(v)); c.Set(P.getX(w), P.getY(w), P.getZ(w)); const t = new J.Triangle(a, b, c); L.push_back(t); J.destroy(t); } const S = new J.MeshShapeSettings(L), r = S.Create(), o = r.Get(); o.AddRef(); for (const q of [a, b, c, L, S]) J.destroy(q); return o; });
    return Math.abs(s - 1) < 0.01 ? f : solido('m' + k + s.toFixed(2), (J) => new J.ScaledShape(f, v3(W.v, s, s, s)));
  }

  // ---------- cosas sueltas ----------
  /** ¿Se ve y queda sitio para otra cosa suelta? */
  cabe(x, z, n = 1) { const st = this.g.stage, q = st.q; return FIS.on && (st.per ? 1 : st.zoom < 95) && st.onScreen(x, z) && this.S.length < (q === 'high' ? 110 : q === 'mid' ? 60 : 14) * n && this.media < 7 && !this.g.hondo(x, z); }
  /** Lanza un sólido. m: medio tamaño; c: centro respecto al origen; pinta(p, q) lo dibuja; al acabar `vida`, fin(). */
  suelta(o) {
    this.cerca(o.x, o.z); const c = o.c || [0, 0, 0], f = solido('s' + [...o.m, ...c].map((v) => v.toFixed(2)), (J) => { const b = new J.BoxShapeSettings(v3(W.v, ...o.m.map((v) => Math.max(0.03, v))), Math.min(0.03, Math.min(...o.m) * 0.5)), t = new J.RotatedTranslatedShapeSettings(v3(W.w, ...c), q4(0, 0, 0, 1), b), r = t.Create(), s = r.Get(); s.AddRef(); J.destroy(t); return s; });
    o.b = cuerpo(f, o.x, o.y, o.z, o.q, 1, o.masa, (k) => { k.mFriction = 0.7; k.mRestitution = o.bota ?? 0.15; k.mAngularDamping = 0.25; }); W.bi.SetLinearAndAngularVelocity(o.b.GetID(), v3(W.v, ...o.v), v3(W.w, ...o.w)); o.t = 0; o.va = true; o.p = new THREE.Vector3(o.x, o.y, o.z); o.r = new THREE.Quaternion(...(o.q || [0, 0, 0, 1])); this.S.push(o); return o;
  }
  sigue(dt) {
    for (let i = this.S.length - 1; i >= 0; i--) { const o = this.S[i]; o.t += dt; if (o.va) { W.bi.GetPositionAndRotation(o.b.GetID(), W.r, W.q); o.p.set(W.r.GetX(), W.r.GetY(), W.r.GetZ()); o.r.set(W.q.GetX(), W.q.GetY(), W.q.GetZ(), W.q.GetW()); o.pinta?.(o.p, o.r); if (!activo(o.b) || o.t > 12) { o.va = false; W.bi.SetMotionType(o.b.GetID(), W.J.EMotionType_Static, W.J.EActivation_DontActivate); W.bi.SetObjectLayer(o.b.GetID(), 0); } } }
  }
  tira(o) { if (o.b) quita(o.b); o.b = null; o.va = false; }
  /** Lo que ya ha cumplido su tiempo se hunde y desaparece. */
  caduca(dt) { for (let i = this.S.length - 1; i >= 0; i--) { const o = this.S[i]; if (!o.va) o.t += dt; if (o.t < o.vida) continue; if (o.b) this.tira(o); o.p.y -= dt * 0.5; if (o.hunde && o.t < o.vida + 3) { o.pinta?.(o.p, o.r); continue; } o.fin?.(); this.S.splice(i, 1); } }
  /** Un objeto del decorado que sale volando: barril, caja, puesto, cubo… */
  vuela(p, x, z, r) {
    const v = this.obs.get(p); if (v) { if (v.b) quita(v.b); this.obs.delete(p); } if (!this.cabe(p.x, p.z)) return false; const G = A.geo[p.k]; if (!G) return false; G.boundingBox || G.computeBoundingBox(); const B = G.boundingBox, s = p.s || 1, m = [(B.max.x - B.min.x) / 2 * s, (B.max.y - B.min.y) / 2 * s, (B.max.z - B.min.z) / 2 * s], vol = m[0] * m[1] * m[2] * 8; if (vol > 14 || Math.max(...m) > 3) return false;
    const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1, k = Math.min(1.5, r / 6) * (1.2 - Math.min(1, l / (r * 1.3)) * 0.7) / (1 + vol * 0.16), R = () => Math.random() - 0.5, o = new THREE.Mesh(G, G.userData.mat); o.castShadow = o.receiveShadow = true; o.scale.setScalar(s); this.g.scene.add(o);
    this.suelta({ x: p.x, y: 0.05, z: p.z, q: [0, Math.sin(p.ry / 2), 0, Math.cos(p.ry / 2)], m, c: [(B.max.x + B.min.x) / 2 * s, (B.max.y + B.min.y) / 2 * s, (B.max.z + B.min.z) / 2 * s], masa: 40 + vol * 220, v: [dx / l * 7 * k + R(), (6 + Math.random() * 4) * k, dz / l * 7 * k + R()], w: [R() * 12 * k, R() * 8 * k, R() * 12 * k], vida: 30, hunde: true, pinta: (a, b) => { o.position.copy(a); o.quaternion.copy(b); }, fin: () => this.g.scene.remove(o) }); return true;
  }
  /** El coche salta con la explosión y cae donde caiga; `i` es el sitio que ocupa el coche quemado en su montón. */
  coche(p, P, i, x, z, r) {
    const v = this.obs.get(p); if (v) { if (v.b) quita(v.b); this.obs.delete(p); } if (i < 0 || !this.cabe(p.x, p.z)) return; const B = A.geo.car_wreck.boundingBox || (A.geo.car_wreck.computeBoundingBox(), A.geo.car_wreck.boundingBox), s = p.s || 1, m = [(B.max.x - B.min.x) / 2 * s * 0.94, 0.62 * s, (B.max.z - B.min.z) / 2 * s * 0.96], dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1, k = Math.min(1.35, 0.5 + r / 12), R = () => Math.random() - 0.5, e = new THREE.Vector3(s, s, s), M = new THREE.Matrix4();
    this.suelta({ x: p.x, y: 0.06, z: p.z, q: [0, Math.sin(p.ry / 2), 0, Math.cos(p.ry / 2)], m, c: [0, 0.66 * s, 0], masa: 1100, bota: 0.08, v: [dx / l * 2 * k, 4.6 * k, dz / l * 2 * k], w: [R() * 3.4 * k, R() * 1.4, R() * 4.4 * k], vida: 1e9, pinta: (a, b) => P.matriz(i, M.compose(a, b, e)) });
  }
  /** La torreta de un blindado que revienta sale por los aires y cae al lado. */
  torreta(t, vida) {
    t.updateWorldMatrix(true, true); const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); t.matrixWorld.decompose(p, q, e); if (!this.cabe(p.x, p.z, 1.3)) return false; const B = new THREE.Box3(), M = new THREE.Matrix4().copy(t.matrixWorld).invert(), u = new THREE.Matrix4(); t.traverse((o) => { if (o.isMesh) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); B.union(o.geometry.boundingBox.clone().applyMatrix4(u.multiplyMatrices(M, o.matrixWorld))); } }); const c = B.getCenter(new THREE.Vector3()), m = B.getSize(new THREE.Vector3()).multiplyScalar(0.46), R = () => Math.random() - 0.5; m.z = Math.min(m.z, m.x * 1.9); c.z = Math.max(-m.x, Math.min(m.x, c.z));
    t.removeFromParent(); this.g.scene.add(t); t.scale.copy(e); this.suelta({ x: p.x, y: p.y + 0.4, z: p.z, q: [q.x, q.y, q.z, q.w], m: [m.x, m.y, m.z], c: [c.x, c.y, c.z], masa: 3000, bota: 0.05, v: [R() * 5, 8.5 + Math.random() * 3, R() * 5], w: [R() * 5, R() * 4, R() * 5], vida, hunde: true, pinta: (a, b) => { t.position.copy(a); t.quaternion.copy(b); }, fin: () => this.g.scene.remove(t) }); return true;
  }
  /** Un cascote de los que ya lanzan las explosiones y los derrumbes. */
  casca(c, i, P) {
    if (this.S.length > (this.g.stage.q === 'high' ? 90 : 45) || c.s < 0.16 || !this.cabe(c.x, c.z)) return null; const B = P.m.geometry.boundingBox || (P.m.geometry.computeBoundingBox(), P.m.geometry.boundingBox), s = Math.round(c.s * 12) / 12, m = [(B.max.x - B.min.x) * s * 0.42, (B.max.y - B.min.y) * s * 0.42, (B.max.z - B.min.z) * s * 0.42], R = () => Math.random() - 0.5, e = new THREE.Vector3(c.s, c.s, c.s), M = new THREE.Matrix4();
    return this.suelta({ x: c.x, y: c.y + m[1], z: c.z, q: [0, Math.sin(c.ry / 2), 0, Math.cos(c.ry / 2)], m, c: [(B.max.x + B.min.x) / 2 * s, (B.max.y + B.min.y) / 2 * s, (B.max.z + B.min.z) / 2 * s], masa: 1 + s ** 3 * 900, bota: 0.25, v: [c.vx * 0.76, c.vy * 0.76, c.vz * 0.76], w: [R() * 16, R() * 10, R() * 16], vida: 24, hunde: true, pinta: (a, b) => { c.x = a.x; c.y = a.y; c.z = a.z; P.matriz(i, M.compose(a, b, e)); }, fin: () => { c.k = null; c.on = false; P.hide(i); } });
  }
  /** Los vehículos empujan: van donde los lleva la partida y apartan lo que pillan. */
  vehiculos(dt) {
    const J = W.J; for (const s of this.g.squads) {
      const c = s.veh && this.g.casco?.(s.type); if (!c || s.alt > 1.2) continue; let near = false; for (const m of this.L) if (m.va && Math.abs(m.px - s.x) < 14 && Math.abs(m.pz - s.z) < 14) { near = true; break; } if (!near) continue; const [w, b, f] = c, hz = (b + f) / 2, k = (f - b) / 2, x = s.x + Math.sin(s.yaw) * k, z = s.z + Math.cos(s.yaw) * k, q = [0, Math.sin(s.yaw / 2), 0, Math.cos(s.yaw / 2)], o = this.obs.get(s);
      if (!o) { this.pon(s, () => cuerpo(this.caja(w * 0.92, 1, hz * 0.95), x, 1.25, z, q, 2)); continue; } o.t = this.t; if (o.b) W.bi.MoveKinematic(o.b.GetID(), v3(W.r, x, 1.25, z), q4(...q), Math.min(dt, 0.05)); void J;
    }
  }
}
