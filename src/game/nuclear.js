// Bomba nuclear y zonas contaminadas. La bomba avisa, cae y suelta una onda que tarda en llegar a cada sitio: todo lo que alcanza, cae cuando le toca.
// Donde estalla no se puede volver a vivir: la zona queda en el mapa hasta el final de la partida. Las zonas tóxicas ya están ahí al empezar y crecen con las hordas.
import { rnd } from './azar.js'; import * as THREE from 'three'; import { mesh } from '../engine/assets.js'; import { plume } from '../engine/fx.js'; import { HQ } from './map.js'; import { PUEBLOS } from './ciudad.js'; import { CELL, N, isDeep } from './nav.js';
const TAU = Math.PI * 2, hyp = Math.hypot, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), UP = new THREE.Vector3(0, -1, 0);
/** mata: radio en el que no queda nada · onda: hasta dónde llega el golpe · zona: lo que queda contaminado · min: lo más cerca de la base que se puede pedir · T: lo que tarda la onda en llegar al final. */
export const NUKE = { mata: 40, onda: 122, zona: 36, min: 62, cuenta: 6, T: 2.6 };
/** Lo que hace cada contaminación. dano: vida por segundo a cada soldado; veh: parte de la vida del blindado por segundo; vida: lo que gana quien la atraviesa estando infectado. */
export const ZONA = {
  rad: { n: 'Zona radiactiva', dano: 15, veh: 0.012, vida: 1.45, tinte: [0.72, 1.22, 0.62] },
  tox: { n: 'Zona tóxica', dano: 8, veh: 0.004, vida: 1.25, tinte: [1.08, 1.12, 0.5] },
};
/** Por dónde va la onda (en metros) a los t segundos: sale muy deprisa y se va frenando. */
export const frente = (t) => (t >= NUKE.T ? NUKE.onda : NUKE.onda * (0.08 + 0.92 * (1 - (1 - t / NUKE.T) ** 1.5)));
export const Nuclear = {
  initNuclear() { this.zonas = []; this.nuke = null; this.zonaT = 0; this.zonaV = 0; if (this.modo !== 'horda' || this.bat || this.mission) return;
    // en el mapa grande hay residuos en cruces de la ciudad, pueblos y campo abierto, siempre lejos de donde empieza todo
    const L = []; for (const m of this.map.manzanas) for (const [a, b] of [[35, 35], [-35, 35]]) L.push([m.x + a, m.z + b]); for (const [x, z] of PUEBLOS) L.push([x + 22, z - 18]); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 95 + rnd() * 420; L.push([HQ.x + Math.sin(a) * r, HQ.z + Math.cos(a) * r]); }
    const C = []; for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = 92 + rnd() * 80; C.push([HQ.x + Math.sin(a) * r, HQ.z + Math.cos(a) * r]); } const vale = ([x, z]) => this.nav.inside(x, z) && !this.nav.isBlocked(x, z) && !isDeep(z) && hyp(x - HQ.x, z - HQ.z) > 90 && this.sectors.every((s) => hyp(s.x - x, s.z - z) > 34);
    this.siembraTox(C.filter(vale), 3, 10, 15, 60); this.siembraTox(L.filter(vale), 14, 11, 19, 90);
  },
  // ---------- zonas ----------
  /** ¿Está contaminado ese punto? Devuelve la zona. */
  enZona(x, z, m = 0) { if (this.zonas) for (const q of this.zonas) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + m) ** 2) return q; return null; },
  contamina(k, x, z, r, o = {}) { const q = { k, x, z, r, s: o.s ?? rnd(), t: o.t ?? 0, calor: o.calor ? 1 : 0 }; this.zonas.push(q); this.marcaZonas(); return q; },
  /** La tropa rodea lo contaminado: atravesarlo cuesta mucho más que dar la vuelta. */
  marcaZonas() { const V = this.nav, Z = V.zona ||= new Uint8Array(N * N); for (const i of this.zonaC || []) Z[i] = 0; const C = this.zonaC = []; for (const q of this.zonas) { const R = q.r + 5; for (let x = q.x - R; x <= q.x + R; x += CELL) for (let z = q.z - R; z <= q.z + R; z += CELL) if ((x - q.x) ** 2 + (z - q.z) ** 2 < R * R) { const i = V.i(x, z); if (!Z[i]) { Z[i] = q.k === 'rad' ? 90 : 45; C.push(i); } } } this.zonaV++; },
  /** Charcos y nubes de residuos repartidos por el mapa. L: sitios posibles; n: cuántos; sep: lo que se dejan entre sí. */
  siembraTox(L, n, r0, r1, sep = 40) { const P = [...L]; while (n > 0 && P.length) { const [x, z] = P.splice(rnd() * P.length | 0, 1)[0], r = r0 + rnd() * (r1 - r0); if (hyp(x - HQ.x, z - HQ.z) < r + 34 || this.zonas.some((q) => hyp(q.x - x, q.z - z) < q.r + r + sep)) continue; this.contamina('tox', x, z, r); n--; } },
  /** Cada horda la mancha avanza un poco, sin llegar nunca a la base. */
  creceTox(k = 1) { let v = false; for (const q of this.zonas) if (q.k === 'tox' && q.r < 26 && hyp(q.x - HQ.x, q.z - HQ.z) - q.r > 32) { q.r += k; v = true; } if (v) this.marcaZonas(); },
  stepZonas(dt) {
    for (const q of this.zonas) { q.t += dt; if (q.calor > 0) q.calor = Math.max(0, q.calor - dt / 34); } if (!this.zonas.length || (this.zonaT -= dt) > 0) return; this.zonaT = 0.5; const R = this.zonas.find((q) => q.k === 'rad' && q.t > 9 && this.stage.zoom < 60 && this.ve(q.x, q.z, 0.9)); if (R) this.sfx('geiger', R.x, R.z, { v: 0.6 });
    for (const q of this.zonas) {
      const D = ZONA[q.k], R2 = q.r * q.r; this.near(q.x, q.z, q.r, (o) => { if (o[q.k] || o.d.bandit || o.d.veh) return; o[q.k] = 1; o.max *= D.vida; o.hp *= D.vida; o.sp *= 1.08; o.r *= D.tinte[0]; o.g *= D.tinte[1]; o.b *= D.tinte[2]; });
      for (const s of [...this.squads]) {
        if (!s.alive || s.alt > 3 || s === this.rap?.tel || s.aboard) continue; const d = hyp(s.x - q.x, s.z - q.z); if (d > q.r + 6) continue;
        if (s.veh) { if (d < q.r) { this.hurtSquad(s, null, s.maxHp * D.veh * 0.5 / (s.d.armor || 1)); if (s.alive) this.salDeAhi(s, q); } continue; }
        let den = 0; for (const m of [...s.members]) if ((m.x - q.x) ** 2 + (m.z - q.z) ** 2 < R2) { den++; this.hurtSquad(s, m, D.dano * 0.5); } if (den && s.alive) this.salDeAhi(s, q);
      }
    }
  },
  /** Quien esté parado dentro sale por su cuenta; quien cumple una orden, la cumple y avisa. */
  salDeAhi(s, q) {
    if (!s.d.npc && this.t - (s.avZ ?? -99) > 14) { s.avZ = this.t; if (this.t - (this.avZ ?? -99) > 6) { this.avZ = this.t; this.emit('zona', s, q); } } if (s.d.fixed || s.garrison && !s.members) return; if (s.state === 'move' && s.path.length) return; if (s.garrison) this.leave(s);
    const a0 = Math.atan2(s.x - q.x, s.z - q.z) || 0; for (const da of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.6, -2.6]) { const x = q.x + Math.sin(a0 + da) * (q.r + 7), z = q.z + Math.cos(a0 + da) * (q.r + 7), p = this.nav.free(x, z, 6, s.veh); if (this.nav.isBlocked(...p) || this.enZona(p[0], p[1], 2)) continue; s.attack = null; this.move(s, p[0], p[1]); return; }
  },
  // ---------- la bomba ----------
  /** ¿Se puede pedir ahí? Devuelve el motivo si no. */
  noNuke(x, z) { return this.nuke ? 'Ya hay una en camino' : isDeep(z) ? 'Ahí no' : hyp(x - HQ.x, z - HQ.z) < NUKE.min ? 'Demasiado cerca de tu base' : ''; },
  lanzaNuke(x, z) {
    this.nuke = { x, z, t: 0, F: 0, est: 'cuenta', cola: [] }; this.mark(x, z, NUKE.mata, NUKE.cuenta, 'nuke'); this.sfx('sirena', undefined, undefined, { v: 0.8 }); this.emit('nuke', x, z, NUKE.cuenta); this.fx.nukeLista?.();
    // quien esté parado dentro del radio echa a correr: seis segundos dan para salvar a los de fuera, no a los del centro
    for (const s of this.squads) { const d = hyp(s.x - x, s.z - z); if (!s.alive || s.d.fixed || s.garrison || s.d.air || s === this.rap?.tel || d > NUKE.mata + 14 || (s.state === 'move' && s.path.length)) continue; const a = Math.atan2(s.x - x, s.z - z), p = this.nav.free(x + Math.sin(a) * (NUKE.mata + 24), z + Math.cos(a) * (NUKE.mata + 24), 10, s.veh); if (!this.nav.isBlocked(...p)) this.move(s, p[0], p[1]); } return true;
  },
  stepNuclear(dt) {
    this.stepZonas(dt); const B = this.nuke; if (!B) return; B.t += dt;
    if (B.est === 'cuenta') {
      const q = NUKE.cuenta - B.t; if (q < 1.7 && !B.m) { const m = B.m = mesh('tel_missile'); m.scale.setScalar(0.85); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP); const f = plume(); f.position.y = 9.2; f.scale.set(1.8, 30, 1.8); m.add(f); this.scene.add(m); B.rib = this.fx.trail(true); this.sfx('incoming', B.x, B.z, { far: true, now: true }); }
      if (B.m) { B.m.position.set(B.x, 13 + 190 * Math.max(0, q), B.z); B.rib?.put(B.x, B.m.position.y + 9, B.z, 0.9); } if (q > 0) return; if (B.m) { this.scene.remove(B.m); B.m = null; if (B.rib) { B.rib.p.length = 0; B.rib.busy = false; } } return this.estalla(B);
    }
    if (B.est === 'onda') { const F0 = B.F, F = B.F = frente(B.t); this.barre(B, F0, F); if (B.t >= NUKE.T) B.est = 'cola'; }
    // los edificios caen de pocos en pocos: así se ve la onda pasar y no se atasca el ordenador
    for (let i = 0; i < 2 && B.cola.length; i++) { const [b, k] = B.cola.shift(); if (!b.alive) continue; if (k > 1) this.arrasa(b); else this.damageBuilding(b, b.maxHp ? b.maxHp * k : 900 * k, { x: B.x, z: B.z, y: 6, r: 16 }); }
    if (B.est === 'cola' && !B.cola.length && B.t > 8) this.nuke = null;
  },
  estalla(B) {
    const { x, z } = B; B.est = 'onda'; B.t = 0; B.F = 0; B.n = 0; this.stats.nukes = (this.stats.nukes || 0) + 1; this.contamina('rad', x, z, NUKE.zona, { calor: true }); this.fx.nuclear?.(x, z); const g = this.ground; g.crater(x, z, 15); g.scorch(x, z, NUKE.mata * 1.15, 1); g.scorch(x + 6, z - 4, NUKE.mata * 0.8, 1); g.scorch(x - 7, z + 5, NUKE.mata * 0.8, 1); g.ejecta(x, z, NUKE.mata * 1.2); this.socavon?.(x, z, 13);
    this.sfx('nuclear', x, z, { far: true, now: true }); this.stage.shake = Math.max(this.stage.shake, 2.2); this.slow = 0.7; this.noise(x, z, 260); this.emit('estalla', x, z);
    // los vecinos infectados que paseaban por ahí ni se enteran
    if (this.gentio) for (const b of this.gentio) { if (!b.v || hyp(b.x - x, b.z - z) > b.r + NUKE.mata) continue; for (let i = b.i0; i < b.i0 + b.n; i++) { if (this.vecE[i]) continue; const P = this.vecinoEn(this.vecL[i], this.t); if ((P.x - x) ** 2 + (P.z - z) ** 2 < NUKE.mata ** 2) { this.vecE[i] = 1; b.v--; B.n++; this.stats.kills++; } } }
  },
  /** Todo lo que hay entre dos radios recibe el golpe a la vez. */
  barre(B, r0, r1) {
    const { x, z } = B, M = NUKE.mata, fz = (d) => cl(1 - (d - M) / (NUKE.onda - M)), a2 = r0 * r0; this.blast = true; this.empuje = { x, z, r: r1, k: 12, t: this.t };
    const L = []; this.near(x, z, r1, (q, d2) => { if (d2 >= a2 || r0 < 12) L.push([q, Math.sqrt(d2)]); });
    for (const [q, d] of L) { if (q.dead || q.nuked === B) continue; q.nuked = B; const a = Math.atan2(q.z - z, q.x - x), k = d < M ? 1 : fz(d); q.hunt = true; q.fl = 0.8; q.deep = k; if (d < M || (q.hp -= 260 * k * k) <= 0) { const v = 12 + 20 * k * rnd(); q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = 5 + 12 * k * rnd(); q.hp = 0; if (d < M * 1.3) q.char = 1; this.killZed(q); B.n++; } else if (!q.d.heavy) { q.kx += Math.cos(a) * 13 * k; q.kz += Math.sin(a) * 13 * k; if (k > 0.1 && !q.rising) this.topple(q, 1.4 + k * 2); } } this.blast = false;
    for (const s of [...this.squads]) { if (!s.alive || s.nuked === B || s === this.rap?.tel) continue; const d = hyp(s.x - x, s.z - z); if (d > r1) continue; s.nuked = B; const k = d < M ? 1 : fz(d); if (s.veh) { if (d < M) this.hurtSquad(s, null, 1e5); else this.hurtSquad(s, null, s.maxHp * 0.3 * k * k / (s.d.armor || 1)); continue; } if (d < M && s.garrison) this.leave(s); for (const m of [...s.members]) this.hurtSquad(s, m, d < M ? 1e4 : m.maxHp * 0.42 * k * k, [Math.cos(Math.atan2(m.z - z, m.x - x)), Math.sin(Math.atan2(m.z - z, m.x - x))]); }
    for (const n of this.nests) if (n.alive) { const d = hyp(n.x - x, n.z - z); if (d < r1 && d >= r0) this.hurtNest(n, d < M ? 1e5 : 700 * fz(d) ** 2); }
    if (this.hq.alive) { const d = hyp(HQ.x - x, HQ.z - z); if (d < r1 && d >= r0) this.hurtHQ(this.hq.maxHp * 0.16 * fz(d) ** 1.5, { x, z }); }
    for (const b of this.map.buildings) { if (!b.alive || b === this.hq || b.ind) continue; const d = this.rectDist(b, x, z); if (d < r1 && (d >= r0 || (d <= 0 && r0 < 12)) && b.nuked !== B) { b.nuked = B; const k = d < M * 0.85 ? 2 : fz(d) ** 2 * 0.95; if (k > 0.12) B.cola.push([b, k]); } }
    for (const w of this.map.walls) if (w.alive) { const d = hyp(w.x - x, w.z - z); if (d < r1 && d >= r0) { if (w.firm || w.campo) G_hitWall(this, w, d < M ? 1e5 : 260 * fz(d)); else this.map.breakWall(w); } }
    let n = 0; const P = []; this.map.propsNear(x, z, r1, (p) => { if (hyp(p.x - x, p.z - z) >= r0) P.push(p); }); for (const p of P) { const d = hyp(p.x - x, p.z - z); if (d < M ? n++ < 26 || rnd() < 0.4 : rnd() < fz(d) * 0.55) { if (d < M || p.kind !== 'car') { if (p.kind === 'palm' && d > M) this.tumba(p, (p.x - x) / d, (p.z - z) / d, 6); else this.breakProp(p, x, z, d < M ? 14 : 8); } } }
    if (this.campoN && r1 < M) this.golpeaCampo(x, z, r1, 900);
  },
  guardaZonas() { const r = (v) => Math.round(v * 10) / 10; return this.zonas.map((q) => [q.k === 'rad' ? 1 : 0, r(q.x), r(q.z), r(q.r), Math.round(q.s * 1000) / 1000]); },
  cargaZonas(L) { if (!L) return; this.zonas = []; for (const [k, x, z, r, s] of L) this.contamina(k ? 'rad' : 'tox', x, z, r, { s, t: 60 }); if (!L.length) this.marcaZonas(); },
};
const G_hitWall = (g, w, k) => { const l = g.limpio; g.limpio = false; g.hitWall(w, k); g.limpio = l; };
