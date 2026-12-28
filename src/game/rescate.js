// Rescates y estado físico de cada soldado. Un herido grave no vuelve a la línea con una venda: se le estabiliza y dos compañeros lo llevan en camilla al sanitario o a la base,
// mientras los demás tiran a lo que se acerque. Correr cansa, el miedo hace fallar y quien está malherido cojea. Todo pasa solo: no hay nada que gestionar.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { HQ } from './map.js';
const hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ALCANCE = 170, ALTO = 0.98;
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * Math.min(1, k); };
let geo = null, mat = null;
/** Camilla plegable: dos varas, la lona y las patas. */
function camilla() {
  if (!geo) { const P = []; const caja = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); const n = g.attributes.position.count, C = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(C, i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); P.push(g); };
    for (const s of [-1, 1]) { caja(0.06, 0.06, 3.5, s * 0.42, 0, 0, '#2b2a26'); for (const z of [-1, 1]) { caja(0.09, 0.09, 0.3, s * 0.42, 0, z * 1.68, '#15140f'); caja(0.05, 0.2, 0.05, s * 0.42, -0.12, z * 1.1, '#2b2a26'); } } caja(0.8, 0.035, 2.75, 0, 0.0, 0, '#59603f'); caja(0.84, 0.05, 0.07, 0, 0.03, 0.5, '#23241b'); caja(0.84, 0.05, 0.07, 0, 0.03, -0.5, '#23241b');
    const n = P.reduce((a, g) => a + g.attributes.position.count, 0), G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const F = new Float32Array(n * 3); let o = 0; for (const g of P) { F.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(F, 3)); } geo = G; mat = new THREE.MeshLambertMaterial({ vertexColors: true }); }
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
export const Rescate = {
  initRescate() { this.socorro = []; this.stats.evacuados = 0; },
  // ---------- cansancio, miedo y heridas ----------
  /** Cuánto corre ahora: cansado va más despacio y malherido cojea. */
  brio(m) { return (1 - 0.3 * Math.max(0, m.can - 0.5) * 2 * 0.8) * (m.hp < m.maxHp * 0.4 ? 0.74 : 1) * (m.fiebre ? 0.9 : 1); },
  /** Cuánto le tiembla el pulso: 1 fresco y tranquilo. */
  pulso(m) { return (1 - 0.18 * m.can) * (1 - 0.24 * m.miedo) * (m.hp < m.maxHp * 0.4 ? 0.88 : 1); },
  fisico(s, m, dt) { const v = hyp(m.vx, m.vz); m.can = cl(m.can + dt * (v > 4.2 ? 0.02 : v > 1.2 ? -0.012 : -0.05)); if (m.miedo > 0) m.miedo = cl(m.miedo - dt * (s.calm > 3 ? 0.07 : 0.014) * (0.7 + m.pe.temple * 0.6)); },
  /** Algo terrible cerca: cae un compañero o se levanta otro. Los de más temple lo llevan mejor. */
  asusta(x, z, k, r = 16) { for (const s of this.squads) if (!s.veh && !s.d.civil && hyp(s.x - x, s.z - z) < r + 8) for (const m of s.members) if (m.pe && hyp(m.x - x, m.z - z) < r) m.miedo = cl((m.miedo || 0) + k * (1.15 - m.pe.temple * 0.7)); },
  // ---------- camillas ----------
  /** Adónde se lleva a un herido: sanitario, hospital, puesto médico o la base, lo que quede más cerca. */
  enfermeria(x, z, s) {
    const L = this.hq.alive && !this.bat ? [{ x: HQ.x - 8, z: HQ.z + 13 }] : [], h = this.sectors.find((q) => q.id === 'hospital' && q.own); if (h) L.push(h); for (const o of this.hechas || []) if (o.id === 'medico' && !o.b.broken) L.push({ x: o.x, z: o.z + 8 }); for (const o of this.squads) if (o !== s && o.type === 'medic' && o.members.some((m) => m.st === 'ok')) L.push({ x: o.x, z: o.z, s: o });
    let b = null, D = ALCANCE; for (const p of L) { const d = hyp(p.x - x, p.z - z); if (d < D) { D = d; b = p; } } return b;
  },
  /** ¿Hay a quien llevar y quien lo lleve? */
  pideCamilla(s, L, F) {
    if (s.camilla || s.garrison || s.cqb || (F && (F.k === 'gun' || this.count(s.x, s.z, 14) > 2))) return; const libres = L.filter((m) => !m.aid && !m.thr && !m.job && !m.presa && !m.inside); if (libres.length < 2) return; let w = null, D = 26; for (const o of this.squads) if (!o.veh && hyp(o.x - s.x, o.z - s.z) < 40) for (const q of o.members) if (q.estable && !q.cam && q.st === 'down') { const d = hyp(q.x - s.x, q.z - s.z) - (o === s ? 20 : 0); if (d < D) { D = d; w = q; } }
    if (!w || this.count(w.x, w.z, 9) > 0) return; const p = this.enfermeria(w.x, w.z, s); if (!p) return; const [a, b] = libres.sort((p, q) => hyp(p.x - w.x, p.z - w.z) - hyp(q.x - w.x, q.z - w.z)); w.cam = a.cam = b.cam = s.camilla = { w, a, b, p, f: 'va', t: 0, x: w.x, z: w.z, yaw: Math.atan2(p.x - w.x, p.z - w.z), obj: null }; a.post = b.post = null; this.emit('camilla', s, w);
  },
  sueltaCamilla(s, sano) { const c = s.camilla; if (!c) return; s.camilla = null; for (const m of [c.a, c.b, c.w]) if (m) { m.cam = null; m.vx = m.vz = 0; m.way = null; } c.w.y = 0; if (c.obj) this.scene.remove(c.obj); if (sano) { const w = c.w; w.st = 'ok'; w.estable = w.grave = false; w.hp = w.maxHp * 0.8; w.fiebre = 0; w.sup = 0; w.can = 0.2; w.miedo = 0; w.post = null; w.an.play('idle'); this.stats.evacuados++; this.stats.saved = (this.stats.saved || 0) + 1; this.addXp(3); this.emit('evacuado', s, w); } },
  stepCamilla(s, dt) {
    const c = s.camilla; if (!c) return; const { w, a, b } = c; c.t += dt; this.socorro.push(c); if (w.dead || w.st !== 'down' || a.dead || b.dead || a.st !== 'ok' || b.st !== 'ok' || a.presa || b.presa || this.count(c.x, c.z, 5.5) > 0 || c.t > 150) return this.sueltaCamilla(s);
    if (c.f === 'va') { let ya = 0; for (const [m, k] of [[a, 1], [b, -1]]) { const X = w.x + Math.sin(c.yaw) * 1.7 * k, Z = w.z + Math.cos(c.yaw) * 1.7 * k, D = hyp(X - m.x, Z - m.z); if (D > 0.7) { const p = this.walkTo(m, X, Z, s.d.speed * 0.9, dt); m.yaw = turn(m.yaw, p ?? m.yaw, dt * 9); m.an.play('jog'); m.an.step(dt); m.act = 'Va a por la camilla'; if (m.stuck > 1.5) ya++; } else { ya++; m.yaw = turn(m.yaw, Math.atan2(w.x - m.x, w.z - m.z), dt * 8); m.an.play('heal'); m.an.step(dt); m.act = 'Prepara la camilla'; } } c.k = ya === 2 ? (c.k || 0) + dt : 0; if (c.k > 1.4) { c.f = 'lleva'; c.x = w.x; c.z = w.z; c.y = 0.2; c.R = null; if (this.ve(c.x, c.z, 1.3) || !this.red) { c.obj = camilla(); this.scene.add(c.obj); } } return; }
    // en marcha: el de delante tira de espaldas y el de detrás empuja; si la escuadra tiene orden de moverse, la camilla la sigue
    const sigue = s.state === 'move' && s.path.length, P = c.p.s && c.p.s.alive ? c.p.s : c.p, X = sigue ? s.x : P.x, Z = sigue ? s.z : P.z; if ((c.rt = (c.rt || 0) - dt) <= 0) { c.rt = 2.5; c.R = this.nav.path(c.x, c.z, X, Z); if (!sigue && !c.p.s?.alive && c.p.s) c.p = this.enfermeria(c.x, c.z, s) || c.p; } const R = c.R || []; while (R.length && hyp(R[0].x - c.x, R[0].z - c.z) < 1.4) R.shift();
    const n = R[0] || { x: X, z: Z }, dx = n.x - c.x, dz = n.z - c.z, D = hyp(dx, dz), fin = hyp(X - c.x, Z - c.z); if (!sigue && fin < 6) return this.sueltaCamilla(s, true); const v = D > 0.3 && !(sigue && fin < 5) ? 3.1 * (1 - 0.25 * (a.can + b.can) / 2) : 0; if (D > 0.3) c.yaw = turn(c.yaw, Math.atan2(dx, dz), dt * 2.2); c.x += Math.sin(c.yaw) * v * dt; c.z += Math.cos(c.yaw) * v * dt; if (this.nav.isBlocked(c.x, c.z)) { const p = this.nav.free(c.x, c.z, 4); c.x += (p[0] - c.x) * 0.2; c.z += (p[1] - c.z) * 0.2; } c.y += (ALTO - c.y) * Math.min(1, dt * 3);
    const S = Math.sin(c.yaw), C = Math.cos(c.yaw), hy = c.y + Math.sin(c.t * 7) * 0.02 * (v > 0 ? 1 : 0); a.x = c.x + S * 2.1; a.z = c.z + C * 2.1; b.x = c.x - S * 2.1; b.z = c.z - C * 2.1; a.vx = b.vx = S * v; a.vz = b.vz = C * v; a.yaw = b.yaw = turn(b.yaw, c.yaw, dt * 9); a.yaw = c.yaw + Math.PI; for (const [m, atras] of [[a, 1], [b, 0]]) { m.an.play('drag'); const q = m.an.cur, k = v > 0 ? dt * m.an.pace(v, 1.42) : 0; if (atras) m.an.step(k); else { m.an.rv = ((m.an.rv || 0) + k) % q.dur; m.an.t = q.dur - 0.001 - m.an.rv; m.an.step(0); } m.act = 'Lleva la camilla'; m.still = 0; m.mt = this.t; m.post = null; }
    w.x = c.x; w.z = c.z; w.y = hy + 0.05; w.yaw = c.yaw; w.bleed = Math.max(w.bleed, 20); if (c.obj) { c.obj.position.set(c.x, hy, c.z); c.obj.rotation.y = c.yaw; }
  },
  /** Fuego de cobertura: lo que se acerca a un rescate pasa a ser el primer blanco de toda la tropa cercana. */
  cubre(m, q) { for (const c of this.socorro) if (hyp(q.x - c.x, q.z - c.z) < 15 && hyp(m.x - c.x, m.z - c.z) < 32) return 13; return 0; },
};
