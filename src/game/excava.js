// Excavadora blindada de ingenieros: cava trincheras, fosos y nidos muchísimo más deprisa que a pala y rellena los socavones que dejan las bombas, que frenan a los vehículos.
import { rnd } from './azar.js'; import { mesh } from '../engine/assets.js'; import * as THREE from 'three';
const hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), dif = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, turn = (a, b, k) => a + cl(dif(b, a), -k, k);
// ciclo de una palada: [instante, pluma, brazo, cubo, giro de la torre]
const PALA = [[0, 0.05, 0.85, -1.45, 0], [0.34, 0.10, 1.72, -0.30, 0], [0.50, -0.42, 1.90, -0.20, 0], [0.68, -0.42, 1.60, -0.20, 1], [0.80, -0.32, 1.25, -1.75, 1], [0.94, -0.30, 1.10, -1.60, 0], [1, 0.05, 0.85, -1.45, 0]], REPOSO = [-0.55, 2.05, -0.5, 0], CICLO = 2.8, CERCA = 6.4, LEJOS = 60;
const TIERRA = /zanja|foso|nido|gavion/;
export const Excava = {
  /** Un socavón de verdad: queda apuntado para frenar a los vehículos y para poder taparlo. */
  socavon(x, z, r) { const L = this.socavones ||= [], o = L.find((q) => hyp(q.x - x, q.z - z) < Math.max(q.r, r) * 0.7); if (o) { o.r = Math.min(7, Math.max(o.r, r) + 0.3); o.p = 0; return; } L.push({ x, z, r: Math.min(7, r), p: 0 }); if (L.length > 80) L.shift(); },
  /** Cuánto se atasca un vehículo por los socavones que pisa. */
  bache(s) { let k = 1; for (const o of this.socavones || []) if (Math.abs(o.x - s.x) < o.r && hyp(o.x - s.x, o.z - s.z) < o.r * 0.85) k = Math.min(k, s.d.crush > 3 ? 0.8 : 0.55); return k; },
  tareaExcava(s) {
    if (s.tarea && !(s.tarea.p < 1 && this.obras.includes(s.tarea))) s.tarea = null; if (s.tarea) return s.tarea; const D = (o) => hyp(o.x - s.x, o.z - s.z); let q = null, d = LEJOS;
    for (const o of this.obras) if (o.campo && TIERRA.test(o.id) && !this.count(o.x, o.z, 12)) { const w = D(o); if (w < d) { d = w; q = o; } } if (q) return q; d = 45; for (const o of this.socavones || []) if (!o.ig && !this.count(o.x, o.z, 12)) { const w = D(o); if (w < d) { d = w; q = o; } } return q;
  },
  montaBrazo(s) { const g = new THREE.Group(), p = mesh('excava_pluma'), b = mesh('excava_brazo'), c = new THREE.Group(), m = mesh('excava_cubo'); m.rotation.y = Math.PI; c.add(m); p.position.set(0.63, 0.72, 0.78); b.position.set(0, 0, 3.6); c.position.set(0, 0, 2.3); b.add(c); p.add(b); g.add(p); s.turret.add(g); return s.pala = { p, b, c, A: [...REPOSO], f: 0, on: false }; },
  stepExcava(s, dt) {
    const P = s.pala || this.montaBrazo(s), quieto = !s.path.length && !(Math.abs(s.v) > 0.3) && !s.man; s.pj = (s.pj || 0) - dt; if (s.state === 'move' && s.path.length && !s.vaT) s.manT = this.t + 5;
    if (quieto && s.pj <= 0) { s.pj = 0.6; s.vaT = false; const q = this.t < (s.manT || 0) && !s.tarea ? null : this.tareaExcava(s); if (q !== s.tajo) { s.tajo = q; s.vaN = 0; }
      if (q) { const d = hyp(q.x - s.x, q.z - s.z); if (d > CERCA || d < 3.6) { if (++s.vaN > 4) { if (q === s.tarea) s.tarea = null; if (q.r) q.ig = true; s.tajo = null; s.manT = this.t + 6; } else { let b = null, w = 1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + s.vaN, x = q.x + Math.sin(a) * 5.1, z = q.z + Math.cos(a) * 5.1; if (q.L?.some((u) => hyp(u.x - x, u.z - z) < 4.2) || this.nav.isBlocked(x, z) || this.nav.campo[this.nav.i(x, z)] || this.nav.near[this.nav.i(x, z)]) continue; const v = hyp(x - s.x, z - s.z); if (v < w) { w = v; b = [x, z]; } } if (b) { this.move(s, ...b); s.vaT = true; } } } } }
    const q = quieto ? s.tajo : null, cava = P.on = !!q && hyp(q.x - s.x, q.z - s.z) <= CERCA + 1.2 && (q.r ? q.p < 1 : q.p < 1 && this.obras.includes(q)); s.duty = cava ? (q.r ? 'Rellena un socavón' : q.def.acto || 'Cava') : s.vaT && s.path.length ? 'Va al tajo' : null;
    let A = REPOSO, gi = 0; if (cava) { const a = Math.atan2(q.x - s.x, q.z - s.z); P.a = a; const f0 = P.f; P.f = (P.f + dt / CICLO) % 1; let i = 1; while (PALA[i][0] < P.f) i++; const u = PALA[i - 1], v = PALA[i]; let k = (P.f - u[0]) / (v[0] - u[0]); k = k * k * (3 - 2 * k); A = [1, 2, 3].map((j) => u[j] + (v[j] - u[j]) * k); gi = u[4] + (v[4] - u[4]) * k; if (Math.abs(dif(s.tyaw, a + gi * 1.35)) > 0.7) P.f = f0;
      else { if (q.r) { q.p += dt / (3 + q.r * 1.6); if (q.p >= 1) this.allana(q); } else { q.mano += dt * 10; q.n++; }
        const S = Math.sin(s.tyaw), C = Math.cos(s.tyaw), cruza = (t) => f0 < t && P.f >= t; if (cruza(0.12)) { this.sfx('crush', q.x, q.z, { v: 0.3, r: 0.7 }); this.fx.dust(q.x, q.z, 3, 1.1); } if (cruza(0.74)) { const x = s.x + S * 5.4, z = s.z + C * 5.4; this.fx.dust(x, z, 4, 1.4); this.fx.debris?.(x, z, 5, 0.5); this.sfx('thud', x, z, { v: 0.4 }); } if (cruza(0.02) || cruza(0.5)) this.sfx('engine_t', s.x, s.z, { v: 0.5, r: 0.8 + rnd() * 0.15 }); this.noise(s.x, s.z, 16); } }
    else if (s.speed < 0.3) { P.f = 0; } const k = 1 - Math.exp(-dt * (cava ? 14 : 2.2)); for (let j = 0; j < 3; j++) P.A[j] += (A[j] - P.A[j]) * k; s.tyaw = turn(s.tyaw, cava ? P.a + gi * 1.35 : s.yaw, dt * (cava ? 2.6 : 1)); P.p.rotation.x = P.A[0]; P.b.rotation.x = P.A[1]; P.c.rotation.x = P.A[2]; const y = s.d.veh[2]; s.turret.rotation.y = s.tyaw - s.yaw; s.turret.position.set(y[0], y[1], y[2]);
  },
  allana(o) { this.socavones = this.socavones.filter((q) => q !== o); this.ground.rellena(o.x, o.z, o.r); this.fx.dust(o.x, o.z, 8, 1.6); this.sfx('thud', o.x, o.z); this.addXp(1); this.emit('tapado', o); },
};
