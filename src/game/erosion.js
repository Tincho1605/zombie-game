// Erosión: el tiempo también destruye. La ciudad se agrieta, se cubre de hierba, suelta cornisas y, cuando un edificio ya no puede más, cruje y se cae.
import { VE } from '../engine/vejez.js'; import { biomeAt } from './biomes.js';
const rnd = Math.random, TAU = Math.PI * 2, hyp = Math.hypot, azar = (n) => { let h = Math.imul(n ^ 0x5bd1e995, 1540483477); h = Math.imul(h ^ (h >>> 15), 1540483477); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** La humedad pudre, el hielo abre las grietas y el aire seco conserva. */
const CLIMA = { selva: 1.35, nieve: 1.18, valle: 1.05, ciudad: 1, desierto: 0.82 };
/** Edades (en unidades de vejez) desde las que un edificio suelta piezas y desde las que puede caer. */
export const FASE = { suelta: 0.55, cae: 1 };
const AVISO = 9;

export const Erosion = {
  initErosion() { this.vejez = 0.18; this.ritmo = 1 / 2700; this.caducos = true; this.gastaT = 6; this.caeT = 60; this.crujen = []; this.hierbaN = 0; this.hierba = null; this.stats.vejez = 0; VE.uVe.value = this.vejez; this.siembra(); },
  /** Fija la edad del mundo (0 recién abandonado, 1 unos veinte años) y cuánto avanza por segundo. */
  envejecer(v, ritmo = this.ritmo, caducos = this.caducos) { this.vejez = v; this.ritmo = ritmo; this.caducos = caducos; VE.uVe.value = v; this.brota(); },
  /** Años que han pasado desde el abandono. */
  get anos() { return Math.round(this.vejez * 20); },
  /** Desgaste de un edificio concreto: la edad del mundo, su calidad, el clima y las heridas por donde entra el agua. */
  desgaste(b) { const q = b.eroQ ??= 1 / (0.72 + 2.3 * azar(b.id * 7 + 13) ** 0.75) * (CLIMA[biomeAt(b.x, b.z)] || 1), herido = b.R ? 1 - b.R.n / b.R.M.N : 0; return this.vejez * q * (1 + herido * 1.8) + (b.maxHp < 1e8 ? 0.35 * (1 - b.hp / b.maxHp) : 0); },
  /** Lo que el jugador usa o repara no envejece: la base, sus obras, los sectores tomados y donde haya zapadores apuntalando. */
  cuidado(b) { if (b === this.hq || b.propia || b.ind || b.obra || b.maxHp > 1e8 || b.casa) return true; if (this.sectors.some((s) => s.own && hyp(s.x - b.x, s.z - b.z) < 30)) return true; return this.squads.some((s) => s.d.sapper && !s.d.npc && hyp(s.x - b.x, s.z - b.z) < Math.max(b.w, b.d) * 0.5 + 9); },
  stepErosion(dt) {
    this.vejez += this.ritmo * dt; const u = VE.uVe; if (Math.abs(u.value - this.vejez) > 0.002) { u.value = this.vejez; if (this.vejez > (this.brotado || 0) + 0.02) this.brota(); }
    for (const q of [...this.crujen]) this.stepCruje(q, dt);
    if ((this.gastaT -= dt) > 0) return; this.gastaT = 1.1; if (!this.vivos || (this.vivosT -= 1) <= 0) { this.vivosT = 40; this.vivos = this.map.buildings.filter((b) => b.alive && (b.tower || b.w * b.d > 30) && !['shack', 'hut', 'miltent', 'tent'].includes(b.type)); } const L = this.vivos; if (!L.length) return;
    // de cuando en cuando una pieza; si hay algo viejo a la vista, tiene preferencia para que se note
    for (let i = 0; i < 14; i++) { const b = L[rnd() * L.length | 0]; if (!b.alive || this.cuidado(b)) continue; const e = this.desgaste(b); if (e < FASE.suelta) continue; const cerca = this.stage.onScreen(b.x, b.z, 1.2); if (e >= FASE.cae && this.caducos && (this.caeT -= 1.1) <= 0 && !b.cruje) { this.cruje(b); this.caeT = 26 + rnd() * 40 / Math.max(0.6, this.vejez); return; } if ((cerca || i > 10) && (b.R || this.rotos.length < 90) && rnd() < 0.12 + (e - FASE.suelta)) { this.descascara(b, cerca ? 1 + (rnd() * 2 | 0) : 3); return; } }
  },
  /** Se desprende un trozo de cornisa o de esquina: arriba y por fuera, que es donde trabaja el agua. */
  descascara(b, n = 1) {
    const R = this.ruina(b), a = rnd() * TAU, x = Math.cos(a) * R.M.W * 0.5, z = Math.sin(a) * R.M.D * 0.5, y = b.h * (0.55 + rnd() * 0.45); const k = this.muerde(R, x, y, z, Math.max(1, Math.round(n * (1.5 + rnd() * 2.5))), 0.6, true); if (!k) return; R.rev = Math.max(R.rev, 0.1); const [wx, wz] = this.aMundo(R, x, z); if (!this.stage.onScreen(wx, wz, 1.2)) return;
    this.sfx('crumble', wx, wz, { v: 0.6 }); for (const s of this.squads) if (!s.garrison && !s.veh && !(s.alt > 1) && hyp(s.x - wx, s.z - wz) < 2.6 && rnd() < 0.5) { const m = s.members[rnd() * s.members.length | 0]; if (m) this.hurtSquad(s, m, 22); } for (const q of this.zeds) if (!q.dead && Math.abs(q.x - wx) < 1.8 && Math.abs(q.z - wz) < 1.8) this.hitZed(q, 60, null); this.noise?.(wx, wz, 14);
  },
  /** Aviso antes del derrumbe: gemidos de hierro, polvo por las juntas y cascotes. Da tiempo a salir. */
  cruje(b) { if (b.cruje) return; b.cruje = true; const q = { b, t: AVISO + rnd() * 4, p: 0 }; this.crujen.push(q); this.emit('cruje', b, this.squads.some((s) => !s.d.npc && hyp(s.x - b.x, s.z - b.z) < Math.max(b.w, b.d) * 0.5 + 14)); },
  stepCruje(q, dt) {
    const b = q.b, fin = () => { b.cruje = false; this.crujen.splice(this.crujen.indexOf(q), 1); }; if (!b.alive) return fin(); q.t -= dt; if (this.cuidado(b)) { b.eroQ *= 0.6; this.emit('apuntalado', b); return fin(); }
    const ve = this.stage.onScreen(b.x, b.z, 1.3); if ((q.p -= dt) <= 0) { q.p = 0.35 + rnd() * 0.5; if (ve) { const a = rnd() * TAU, x = b.x + Math.cos(a) * b.w * 0.5, z = b.z + Math.sin(a) * b.d * 0.5; this.polvo(x, b.h * (0.3 + rnd() * 0.7), z, 2, 0.9 + rnd() * 0.5, this.ruina(b)); this.sfx(rnd() < 0.3 ? 'rumble' : 'crumble', b.x, b.z, { v: 0.5 }); if (rnd() < 0.4) this.descascara(b, 1); } }
    if (q.t <= 0) { fin(); if (ve || this.squads.some((s) => hyp(s.x - b.x, s.z - b.z) < 60)) { const R = this.ruina(b); if (rnd() < 0.6 && b.h > 7) { R.v = 1.2; this.muerde(R, (rnd() - 0.5) * R.M.W, 1, (rnd() < 0.5 ? -1 : 1) * R.M.D * 0.5, R.M.cap[1] * 0.7 | 0, 2, true); this.desploma(R); } else this.desploma(R); this.sfx('collapse', b.x, b.z, { far: true }); this.noise?.(b.x, b.z, 70); } else this.arrasa(b); this.emit('viejo', b); }
  },
  /** Hierba y arbustos que irán brotando: su sitio está decidido desde el principio y cada uno sale a su hora. */
  siembra() {
    const M = this.map, H = []; let s = 77; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, P = { ciudad: ['tuft', 'tuft', 'bush'], valle: ['tuft', 'tuft', 'bush'], selva: ['fern', 'fern', 'bush'], nieve: ['tuft'], desierto: ['bush'] }, pon = (x, z, k0, borde) => { const L = P[biomeAt(x, z)]; if (L && !this.nav.isBlocked(x, z)) H.push([0.25 + R() ** 0.7 * 1.5 + (borde ? 0 : 0.35), L[R() * L.length | 0], x, z, R() * TAU, (0.5 + R() * 0.8) * k0]); };
    for (const r of M.roads) { const p = r.pts; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], l = hyp(dx, dz); if (l < 1) continue; for (let d = 0; d < l; d += r.city ? 9 : 13) { if (R() < 0.45) continue; const b = R() < 0.72, w = (b ? r.w * 0.5 + 0.4 + R() * 1.6 : (R() - 0.5) * r.w * 0.7) * (b && R() < 0.5 ? -1 : 1), k = d / l; pon(p[i - 1][0] + dx * k - dz / l * w, p[i - 1][1] + dz * k + dx / l * w, b ? 1 : 0.7, b); } } }
    for (const b of M.buildings) if (b.w * b.d > 40) for (let i = 0; i < 4; i++) { const a = R() * TAU; pon(b.x + Math.cos(a) * (b.w / 2 + 1.1), b.z + Math.sin(a) * (b.d / 2 + 1.1), 1.1, true); }
    this.hierba = H.sort((a, b) => a[0] - b[0]);
  },
  brota() { const H = this.hierba, P = this.map.pool; this.brotado = this.vejez; while (this.hierbaN < H.length && H[this.hierbaN][0] < this.vejez) { const [, k, x, z, ry, s] = H[this.hierbaN++]; P[k]?.add(x, z, ry, s); } },
  /** Las calles rotas frenan a los vehículos: la ventaja del asfalto se pierde con los años. */
  firme() { return Math.max(0.94, 1.15 - 0.13 * this.vejez); },
  guardaErosion() { return [Math.round(this.vejez * 1e4) / 1e4, this.ritmo, this.caducos ? 1 : 0]; },
  cargaErosion(S) { if (S) this.envejecer(S[0], S[1], !!S[2]); },
};
