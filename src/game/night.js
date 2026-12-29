// Día y noche, luces, puestos en la muralla y campo de batalla que se queda sembrado.
import { HQ, BASE } from './map.js';
const hyp = Math.hypot, ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const DAY = 300, DUSK = 165, DAWN = 272, POST_H = 2.12;
const BOCA = [1, 0.74, 0.40], FLARE = [1.05, 0.86, 0.6], WARM = [1, 0.8, 0.52], COLD = [0.86, 0.94, 1.05], FIRE = [1, 0.5, 0.18], RED = [1, 0.16, 0.08], CYAN = [0.45, 0.95, 1];
export const Night = {
  /** Reloj del día. En el modo película la hora la pone el plató y apenas se mueve. */
  get reloj() { return this.peli ? this.horaPeli + (this.t % 200) * 0.02 : this.t; },
  get dayN() { return Math.floor(this.reloj / DAY) + 1; },
  get night() { const p = this.reloj % DAY; return ss(DUSK, DUSK + 22, p) * (1 - ss(DAWN, DAWN + 24, p)); },
  stepNight() { const p = this.reloj % DAY, dark = p >= DUSK && p < DAWN + 8; this.nk = this.night; if (this.dark === undefined) this.dark = dark; if (dark !== this.dark) { this.dark = dark; if (this.phase === 'war') this.emit(dark ? 'dusk' : 'dawn', this.dayN); } },
  /** ¿Hay luz donde está la escuadra? De noche, fuera de ella se ve menos. */
  isLit(s) {
    if (s.garrison || s.veh || hyp(s.x - HQ.x, s.z - HQ.z) < 46) return true; const near = (q, r) => hyp(q.x - s.x, q.z - s.z) < r;
    return this.sectors.some((q) => q.own && near(q, 26)) || this.sites.some((q) => !q.broken && near(q, 22)) || this.squads.some((q) => q.veh && near(q, 15)) || this.map.lampWalls.some((w) => w.alive && near(w, 17)) || this.fires.some(([x, z]) => hyp(x - s.x, z - s.z) < 13);
  },
  // ---------- muralla ----------
  postAt(x, z, taken) { let b = null, bd = 1e9; for (const w of this.map.walls) if (w.firm && w.alive && !w.post.squads.length && !taken?.has(w.post)) { const d = hyp(w.x - x, w.z - z); if (d < bd) { bd = d; b = w.post; } } return b && bd < (taken ? 45 : 2.6) ? b : null; },
  onWall(x, z) { return this.map.walls.find((w) => w.firm && w.alive && Math.abs(w.x - x) < w.post.w / 2 + 0.7 && Math.abs(w.z - z) < w.post.d / 2 + 0.7); },
  man(s, b) { const v = b.d > b.w, n = Math.max(1, s.members.length); s.members.forEach((m, i) => { const o = ((i + 0.5) / n - 0.5) * 3.7; m.x = b.x + (v ? 0 : o); m.z = b.z + (v ? o : 0); m.y = POST_H; }); s.x = b.x; s.z = b.z; },
  hitWall(w, k) { if (!w.alive) return; w.hp -= k; if (Math.random() < 0.25) this.fx.dust(w.x, w.z, 1, 0.8); if (w.hp <= 0) { this.fx.debris(w.x, w.z, w.firm ? 12 : 5, 0.7); this.sfx('crumble', w.x, w.z); this.dropWall(w); } },
  dropWall(w) { if (!w.alive) return; this.map.breakWall(w); if (!w.firm) return; this.fx.dust(w.x, w.z, 8, 2); if (this.t - (this.brT ?? -99) > 14) { this.brT = this.t; this.lastAlert = { x: w.x, z: w.z }; this.emit('breach', w); } for (const s of [...w.post.squads]) { this.leave(s); for (const m of [...s.members]) this.hurtSquad(s, m, 45); } w.post.squads = []; },
  // ---------- luces ----------
  drawLamps() { this.pintaLuces(); this.stage.lamps.sube(); },
  pintaLuces() {
    const L = this.stage.lamps, n = this.nk || 0; L.begin(); if (this.stage.target.z > 1354) { this.stage.nite = 1; return this.caveLamps(L); } this.stage.nite = n; if (n < 0.02) return; const T = this.t, st = this.stage, R = st.reach + 30, on = (q) => Math.abs(q.x - st.target.x) < R && Math.abs(q.z - st.target.z) < R, sweep = (x, z, i, len, k = 1.5) => L.add(x, z, len, k, COLD, 0.17, i * 2.1 + T * 0.22 * (i % 2 ? -1 : 1));
    if (this.hq.alive) { L.add(HQ.x, HQ.z, this.tiene('puesto') ? 40 : 24, 1, WARM); for (const o of this.obras) L.add(o.x, o.z, Math.max(o.w, o.d2) + 8, 1, WARM); if (this.tiene('puesto')) for (let i = 0; i < 3; i++) sweep(HQ.x, HQ.z, i, 88); }
    for (const b of this.sites) if (!b.broken && on(b)) { L.add(b.x, b.z, b.dep ? 19 : 22, b.type === 'lab' ? 1.1 : 1, b.type === 'lab' ? CYAN : b.type === 'smelter' ? FIRE : WARM); if (b.dep || b.type === 'pad') sweep(b.x, b.z, b.dep ? b.dep.i : 1, 46, 1.1); }
    if (!this.sites.includes(this.map.pad) && this.tiene('plataforma')) L.add(BASE.pad.x, BASE.pad.z, 24, 0.8, COLD);
    for (const [i, s] of this.sectors.entries()) if (s.own && on(s)) { L.add(s.x, s.z, 27, 0.9, WARM); sweep(s.x, s.z, i, 52, 1.1); }
    for (const w of this.map.lampWalls) if (w.alive && on(w)) { const v = w.post.d > w.post.w; for (const k of [-1, 1]) L.add(w.x, w.z, 25, 2.1, COLD, 0.72, v ? k * Math.PI / 2 : k > 0 ? 0 : Math.PI); L.bombilla(w.x, 5.45, w.z, 2.6, n, COLD); }
    for (const s of this.squads) { if (!on(s)) continue; if (s.veh) { if (s.d.fixed) L.add(s.x, s.z, 34, 1.5, COLD, 0.24, s.tyaw); else if (s.d.air) { const k = Math.min(1, s.alt / 8), q = s.targets[0], a = q ? Math.atan2(q.x - s.x, q.z - s.z) : s.yaw, D = q ? Math.min(30, hyp(q.x - s.x, q.z - s.z)) : 13; L.add(s.x, s.z, 9, 0.5, COLD); if (k > 0.2) L.add(s.x + Math.sin(a) * D, s.z + Math.cos(a) * D, 11, 2.6 * k, COLD); } else { const a = s.turret && s.targets.length ? s.tyaw : s.yaw; L.add(s.x, s.z, 7, 0.6, WARM); L.add(s.x, s.z, 36, 1.7, WARM, 0.3, a); const f = s.d.radius * 1.24, c = Math.cos(s.yaw), e = Math.sin(s.yaw); for (const k of [-0.33, 0.33]) L.bombilla(s.x + e * f + c * k * s.d.radius, 1.15, s.z + c * f - e * k * s.d.radius, 1.1, n, WARM); for (const k of [-0.4, 0.4]) L.bombilla(s.x - e * f + c * k * s.d.radius, 1.05, s.z - c * f - e * k * s.d.radius, 0.6, n * 0.5, RED); } } else { L.add(s.x, s.z, 8, 0.55, WARM); if (!s.d.civil) for (const m of s.members) if (m.i < 3) L.add(m.x, m.z, 19, 0.7, COLD, 0.26, m.yaw); } }
    for (const [i, [x, z]] of this.fires.entries()) if (on({ x, z })) L.add(x, z, 12 + Math.sin(T * 9 + i * 3), 1.3, FIRE);
    for (const c of this.camps) if (c.alive && on(c)) L.add(c.x, c.z, 24, 0.8, FIRE); for (const q of this.nests) if (q.alive && on(q)) L.add(q.x, q.z, 19 + Math.sin(q.pulse * 1.7) * 2, 1, RED);
    for (const f of this.luces) if (on(f)) L.add(f.x, f.z, 46, 2.6 * Math.min(1, f.t * 0.5) * (0.9 + 0.1 * Math.sin(T * 23)), FLARE); this.cityLamps(L, on); let k = 0; for (const f of this.fx.fires.items) { if (k++ > 90) break; L.add(f.x, f.z, 3 + f.s1 * 3.2, 1.1, FIRE); } k = 0; for (const f of this.fx.tiros.luces) { if (k++ > 70) break; L.add(f.x, f.z, f.r, f.k * 1.5 * f.t / f.T, BOCA); } if (this.tiene('helipuerto')) for (const p of [BASE.heli1, BASE.heli2]) if (on(p)) L.add(p.x, p.z, 15, 0.9, COLD); if (this.fly) L.add(BASE.pad.x, BASE.pad.z, 90, 3.5, FIRE);
  },
};
