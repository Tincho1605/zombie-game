// Vida del mundo grande: infectados que aparecen por manzanas al acercarte, edificios tomados, botín y luces de la ciudad.
import { rnd } from './azar.js'; import { BIOMES, CITY, biomeAt } from './biomes.js'; import { AUTOPISTAS, PUEBLOS, blockAt } from './ciudad.js'; import { SECTORS, NESTS } from './map.js'; import { SEE } from '../engine/relief.js'; import { HALF, SOUTH, isDeep } from './nav.js';
const TAU = Math.PI * 2, hyp = Math.hypot, NEAR = 118, AWAY = 215; let H = 7; const hr = () => { H = (H * 1103515245 + 12345) & 0x7fffffff; return H / 0x7fffffff; };

export const Poblar = {
  initPoblar() {
    H = 7; this.blocks = this.map.manzanas.map((m) => { const boss = ['plaza', 'renacer', 'cuarentena'].includes(m.kind), n = m.kind === 'casas' ? 9 : m.kind === 'bomba' ? 7 : 12; return { ...m, n: Math.round((n + hr() * 9 + (boss ? 10 : 0)) * this.diff.horde), max: 0, out: false, t: 0 }; }); for (const b of this.blocks) b.max = b.n;
    this.byBlock = new Map(this.blocks.map((b) => [`${b.i},${b.j}`, b])); this.cityT = 0; this.towns = PUEBLOS.map(([x, z, n, name]) => ({ x, z, name, n: Math.round((8 + n * 2) * this.diff.horde), max: 8 + n * 2, out: false, town: true, i: -1 }));
    // dentro de cada edificio de la ciudad puede haber infectados, guerrilla o gente escondida
    for (const b of this.map.towers2) { const r = hr(), k = b.floors + 1; b.inf = r < 0.52 ? 'zed' : 0; b.in = b.inf ? Array.from({ length: k }, () => 1 + (hr() * 3 | 0)) : []; b.loot = 14 + Math.round(hr() * 8) * 3 + b.floors * 6; b.folk = hr() < 0.07 ? 2 + (hr() * 3 | 0) : 0; b.known = false; }
    this.map.onFloor = (b, n) => this.floorFall(b, n);
  },
  /** Reparte infectados dormidos por una zona; los que vuelven a dormir lejos de todos se guardan otra vez. */
  fill(b) {
    b.out = true; const n = Math.min(b.n, 1000 - this.zeds.length); if (n <= 0) return; const c = ['man', 'woman', 'man', 'woman', 'man', 'runner'], city = !b.town, x = b.x, z = b.z; if (rnd() < 0.5) c.push('bloat'); if (this.wave > 3) c.push('runner', 'scream');
    for (let i = 0; i < n; i++) { let X, Z; if (city && rnd() < 0.62) { const e = rnd() * 4 | 0, u = (rnd() - 0.5) * 76, v = 35 + (rnd() - 0.5) * 9; [X, Z] = [[x + u, z + v], [x + u, z - v], [x + v, z + u], [x - v, z + u]][e]; } else { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (city ? 24 : 36); X = x + Math.cos(a) * d; Z = z + Math.sin(a) * d; } const p = this.nav.free(X, Z, 7), q = this.zed(c[rnd() * c.length | 0], p[0], p[1], false); if (q) { q.cell = b; if (rnd() < 0.12) this.corpsePose(q); } }
    if (city && b.max > 20 && rnd() < 0.5) { const p = this.nav.free(x + 9, z + 9, 8), q = this.zed('brute', p[0], p[1], false); if (q) q.cell = b; }
  },
  corpsePose(q) { q.dx = q.dz = 0; q.yaw = rnd() * TAU; },
  stepPoblar(dt) {
    if ((this.cityT -= dt) > 0) return; this.cityT = 0.5; const ours = this.squads.filter((s) => !s.d.fixed && !isDeep(s.z)), dist = (b) => { let d = 1e9; for (const s of ours) { const e = Math.max(Math.abs(s.x - b.x), Math.abs(s.z - b.z)); if (e < d) d = e; } return d; };
    let done = 0; for (const L of [this.blocks, this.towns, this.lairs]) for (const b of L) {
      if (L === this.lairs && (!b.done || b.nest)) continue; if (L !== this.lairs && !b.out && b.n < b.max * 0.7 && (b.t = (b.t || 0) + 0.5) > 26) { b.t = 0; b.n++; }
      const d = dist(b); if (L !== this.lairs && !b.out) { if (d < NEAR && b.n > 0 && done < 2) { this.fill(b); done++; } continue; }
      if (d > AWAY && this.lejos(b.x, b.z) > AWAY - 60) b.gone = 1;
    }
    const back = new Set(); for (const q of this.zeds) if (!q.hunt && !q.dead && q.cell?.gone) { q.dead = true; back.add(q.cell); q.cell.keep = (q.cell.keep || 0) + 1; }
    for (const b of [...this.blocks, ...this.towns, ...this.lairs]) if (b.gone) { b.gone = 0; b.n = b.keep || 0; b.keep = 0; b.out = false; if (b.done !== undefined) b.done = b.n < 2; }
  },
  /** El puñado de zonas al azar del mundo: las rutas y el campo nunca están vacíos del todo. */
  wildLairs(add) {
    const out = (x, z) => biomeAt(x, z) !== 'ciudad' && z < SOUTH - 60 && z > -HALF + 60 && Math.max(Math.abs(x), Math.abs(z)) > 300 && !this.nav.isBlocked(x, z); const W = HALF - 60;
    for (let i = 0; i < 150; i++) { const x = (rnd() * 2 - 1) * W, z = (rnd() * 2 - 1) * W; if (out(x, z)) add(x, z, 5 + rnd() * 9, 14); } for (const a of AUTOPISTAS) for (let i = 30; i < a.P.length - 20; i += 38 + (rnd() * 30 | 0)) { const [x, z] = a.P[i]; if (out(x, z)) add(x, z, 6 + rnd() * 8, 15); }
  },
  // ---------- edificios por plantas ----------
  floorFall(b, n) {
    const y = b.h + 3; for (let i = 0; i < 16 * n; i++) { const a = rnd() * TAU, u = (rnd() - 0.5) * b.w, v = (rnd() - 0.5) * b.d; this.fx.chunk(b.x + u, y, b.z + v, 0.2 + rnd() * 0.5, Math.cos(a) * 5, 2 + rnd() * 6, Math.sin(a) * 5); } for (let i = 0; i < 12; i++) this.fx.puff(b.x + (rnd() - 0.5) * b.w, y - rnd() * 2, b.z + (rnd() - 0.5) * b.d, { r: 0.62, g: 0.58, b: 0.52, al: 0.75, s0: 3, s1: 9, life: 2.6 + rnd(), vy: 1.2, vx: rnd() * 4 - 2, vz: rnd() * 4 - 2, drag: 1.4 });
    this.fx.dust(b.x, b.z + b.d / 2 + 1, 10, 3); this.sfx('collapse', b.x, b.z, { v: 0.7 }); if (this.ve(b.x, b.z, 1.2)) this.stage.shake += 0.35; if (b.in?.length) b.in.length = Math.min(b.in.length, b.floors + 1);
    for (const s of [...b.squads]) for (const m of [...s.members]) { m.y = b.h; if (rnd() < 0.35) this.hurtSquad(s, m, 45); } this.near(b.x, b.z, Math.max(b.w, b.d) * 0.7, (q) => { if (rnd() < 0.4) this.hitZed(q, 160, null); });
  },
  /** Descubre con el radar las rutas, los pueblos y lo importante de cada zona. */
  radar() { for (const a of AUTOPISTAS) for (let i = 0; i < a.P.length; i += 6) this.reveal(a.P[i][0], a.P[i][1], 34); for (const t of PUEBLOS) this.reveal(t[0], t[1], 55); for (const s of SECTORS) this.reveal(s.x, s.z, 50); for (const n of NESTS) this.reveal(n.x, n.z, 34); },
  /** Farolas encendidas cuando la central vuelve a dar luz. */
  cityLamps(L, on) { if (!this.has('central')) return; const W = [1, 0.8, 0.5]; const n = this.nk || 0, T = this.t; for (const [i, [x, z, ry = 0]] of this.map.farolas.entries()) if (on({ x, z })) { const k = i % 9 === 4 ? (Math.sin(T * 31 + i) * Math.sin(T * 7.3 + i * 3) > -0.35 ? 1 : 0.12) : 1, a = x + Math.cos(ry) * 1.5, b = z - Math.sin(ry) * 1.5; /* una de cada nueve parpadea */ L.add(a, b, 15, 0.85 * k, W); L.bombilla(a, 6.16, b, 2.4, n * k, W); } },
  /** Lo alto se dibuja en trama delante de las escuadras, y de lo que apunta el cursor si hay tropa seleccionada. */
  seeThrough(cur) {
    const P = SEE.pts.value, st = this.stage; let n = 0; const add = (x, z, r, y) => { if (n < 14) P[n++].set(x, z, r, y); }; if (cur && !isDeep(cur.z)) add(cur.x, cur.z, 5.5, 0); const O = this.phase === 'intro' ? this.spot : this.mission?.cur?.see && this.mission.cur.at; if (O && !isDeep(O.z) && st.onScreen(O.x, O.z)) add(O.x, O.z, 13, 0);
    const L = this.squads.filter((s) => !s.garrison && !s.tren && !s.carril && !(s.alt > 3) && st.onScreen(s.x, s.z, 1.1)).sort((a, b) => (b.sel ? 1 : 0) - (a.sel ? 1 : 0)); for (const s of L) add(s.x, s.z, s.veh ? 7 : 6.5, 0); for (const s of this.squads) if (s.garrison && !s.garrison.car && st.onScreen(s.x, s.z)) add(s.x, s.z, 6, s.garrison.h + 0.4); if (this.con) for (const f of this.nests) if (f.alive && st.onScreen(f.x, f.z, 1.1)) add(f.x, f.z, 12, 0); SEE.n.value = Math.min(14, n);
  },
};
export { blockAt, CITY, BIOMES };
