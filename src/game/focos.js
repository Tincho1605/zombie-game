// Liberar un barrio: la horda ya no llega de ninguna parte. Sale de nidos plantados en calles reales, y cada nido que cae cierra su camino.
// Se pone encima de las reglas de «Tu ciudad»: se gana al destruirlos todos o al aguantar las diez hordas.
import { rnd } from './azar.js'; import { Game } from './game.js'; import { tuCiudad, TuCiudad } from './tuciudad.js'; import { Rapida, HORDAS } from './rapida.js'; import { HQ } from './map.js';
const hyp = Math.hypot, TAU = Math.PI * 2, ANILLO = [[112, 175], [112, 185], [190, 300], [190, 320], [300, 440], [300, 460]], VER = 60;
export const Focos = {
  /** o: lo de «Tu ciudad» y además { fuerza, focos, defensa, aplica(g), tropa }. */
  monta(o) {
    this.con = o; this.focos = []; TuCiudad.monta.call(this, o); const R = this.rap; if (!o.sv) R.k = o.fuerza; R.H = o.defensa ? 5 : HORDAS; R.tope = 24; if (o.defensa) return this.hereda(o); R.t = o.sv ? Math.max(R.t, 25) : 34; if (o.sv?.focos) o.sv.focos.forEach((h, i) => { const n = this.nests[i]; if (!n) return; if (h > 0) n.hp = Math.min(n.maxHp, h); else { n.woke = this.t; this.fallNest(n); this.cierraFoco(n); } }); this.hereda(o);
  },
  /** Lo comprado en la campaña y la tropa que viene de otro barrio. */
  hereda(o) {
    if (!o.sv) { o.aplica?.(this); (o.tropa || []).forEach(([t, rank, kills], i) => { if (this.lleno(t)) return; const a = i * 2.4, s = this.squad(t, HQ.x - 14 + Math.sin(a) * (8 + i), HQ.z - 14 + Math.cos(a) * (8 + i)); while (s.rank < rank) this.promote(s, true); s.kills = kills; s.vet = true; if (s.d.air) { s.d = { ...s.d, ammo: 0 }; s.x = s.pad.x; s.z = s.pad.z; } }); this.repon(); this.rap.key = ''; this.forma(true); }
    for (const n of this.nests) if (n.alive) this.vigila(n);
  },
  /** De cada nido sale un camino hasta la base; la horda aparece en él a unos ciento cincuenta metros. */
  sitios() {
    if (this.con.defensa) return TuCiudad.sitios.call(this); const out = [], C = []; for (const v of this.map.calles) for (const [x, z] of v.P) { const d = hyp(x - HQ.x, z - HQ.z); if (d < 112 || d > 460) continue; const [a, b, c, e] = this.map.lim; if (x < a + 30 || z < b + 30 || x > c - 30 || z > e - 30) continue; let k = 0; for (const r of [3, 6]) for (let i = 0; i < 8; i++) if (!this.nav.isBlocked(x + Math.cos(i * TAU / 8) * r, z + Math.sin(i * TAU / 8) * r)) k++; if (k < 13) continue; for (let i = 0; i < 8; i++) if (!this.nav.isBlocked(x + Math.cos(i * TAU / 8) * 11, z + Math.sin(i * TAU / 8) * 11)) k += 1.5; /* hacia la cámara, despejado: que se vea */ for (const r of [5, 9, 13, 17, 22]) if (!this.nav.isBlocked(x + r * 0.707, z + r * 0.707)) k += 3; C.push({ x, z, d, a: Math.atan2(x - HQ.x, z - HQ.z), k: k + rnd() * 4 }); }
    if (this.con.sv?.nidos) { this.con.sv.nidos.forEach(([x, z], i) => { const d = hyp(x - HQ.x, z - HQ.z), c = this.camino(...this.nav.free(x + (HQ.x - x) / d * 6, z + (HQ.z - z) / d * 6, 6)), f = this.planta({ x, z, a: Math.atan2(x - HQ.x, z - HQ.z) }, i); if (c) out.push(this.ruta(c, f)); }); return out; }
    const sep = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const pon = (i, d0, d1, lejos, vuelta, N) => {
      const L = C.filter((q) => q.d >= d0 && q.d <= d1 && out.every((s) => hyp(s.f.x - q.x, s.f.z - q.z) > lejos)).map((q) => [q.k + Math.min(1.6, ...out.map((s) => sep(s.f.a0, q.a)), 1.6) * 14, q]).sort((a, b) => b[0] - a[0]), malo = [];
      for (const [, q] of L) { if (malo.some((m) => hyp(m.x - q.x, m.z - q.z) < 14)) continue; const c = this.camino(...this.nav.free(q.x + (HQ.x - q.x) / q.d * 6, q.z + (HQ.z - q.z) / q.d * 6, 6)); if (!c || c.length * 4 > q.d * vuelta + 60) { malo.push(q); if (malo.length > N) return false; continue; } out.push(this.ruta(c, this.planta(q, i))); return true; } return false;
    };
    for (let i = 0; i < this.con.focos; i++) pon(i, ...ANILLO[i], 90, 2.4, 9) || pon(i, 112, 460, 70, 3.6, 24);
    if (!out.length) { this.con.defensa = true; return TuCiudad.sitios.call(this); } return out;
  },
  ruta(C, f) { const e = C[Math.min(C.length - 1, 37)], p = C[Math.min(C.length - 1, 10)]; return { x: e[0], z: e[1], a: Math.atan2(p[0] - HQ.x, p[1] - HQ.z), C, f }; },
  planta(q, i) { const n = this.makeNest({ x: q.x, z: q.z, name: 'Nido' }, 60 + i); this.nav.clear(n.id); this.nav.rect(q.x, q.z, 6, 6, 1, true, n.id); n.a0 = q.a; n.far = false; n.big = 0.62; n.mesh.scale.setScalar(0.62); n.maxHp = n.hp = Math.round((1500 + i * 420) * (0.35 + 0.75 * this.con.fuerza)); this.nests.push(n); return n; },
  /** Quien duerme alrededor de un nido: no va a la base si nadie lo molesta. */
  vigila(n) { const N = Math.round((9 + n.i % 60 * 2.5) * (0.35 + 0.75 * this.con.fuerza)); for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = 7 + Math.sqrt(rnd()) * 12, p = this.nav.free(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r, 5), q = this.zed(rnd() < 0.5 ? 'man' : 'woman', p[0], p[1], false); if (q) { q.guarda = true; q.nido = n; } } if (n.i % 60 > 1 && this.con.fuerza > 1) { const q = this.zed('brute', ...this.nav.free(n.x + 9, n.z + 4, 6), false); if (q) q.guarda = true; } },
  wakeNest(n) { if (n.woke && this.t - n.woke < 20) return; n.woke = this.t; const S = new Set(this.zeds); Game.prototype.spawnPack.call(this, n.x, n.z, Math.round(Math.min(34, 9 + this.wave * 2) * (0.35 + 0.75 * this.con.fuerza)), 6, { rise: 0.6 }); for (const q of this.zeds) if (!S.has(q)) q.guarda = true; this.sfx('scream', n.x, n.z); },
  stepNests(dt) { for (const n of this.nests) if (n.alive) { n.pulse += dt; if (this.t - (n.hitT || -99) > 12) n.hp = Math.min(n.maxHp, n.hp + 16 * dt); n.fl = Math.max(0, (n.fl || 0) - dt * 4); const k = Math.sin(n.pulse * 1.7) * 0.012 + n.fl * 0.02; n.mesh.scale.set(1 + k, 1 + k * 2, 1 + k).multiplyScalar(n.big); } },
  hurtNest(n, d) { const vivo = n.alive; Game.prototype.hurtNest.call(this, n, d); if (!vivo || n.alive) return; this.cierraFoco(n); const q = this.nests.filter((f) => f.alive).length; this.emit('foco', n, q); if (!q && !this.over) { this.rap.libre = true; this.rap.sale = 0; for (const z of [...this.zeds]) if (!z.dead) this.after(0.4 + rnd() * 2.4, () => this.killZed(z)); this.after(3.6, () => this.finish(true)); } },
  /** Sin nido no hay camino: si la próxima horda contaba con él, busca otro. */
  cierraFoco(n) { const R = this.rap; if (!R) return; R.sitios = R.sitios.filter((s) => s.f !== n); if (R.sitios.length && R.est === 'espera' && R.lados.some((s) => s.f === n)) { this.elige(); this.forma(true); } },
  stepMission(dt) { if (this.rap?.libre) return; TuCiudad.stepMission.call(this, dt); },
  oleada() { if (this.rap.libre) return; TuCiudad.oleada ? TuCiudad.oleada.call(this) : Rapida.oleada.call(this); },
  gana() { if (this.rap.libre) return; TuCiudad.gana.call(this); if (!this.over && this.nests.length) this.rap.t = 40; },
  /** Lejos de la base, una orden vale hasta la siguiente: no se vuelven solos en mitad de un asalto. */
  order(L, x, z, o) { const f = hyp(x - HQ.x, z - HQ.z) > VER; for (const s of L) s.fuera = f; return Game.prototype.order.call(this, L, x, z, o); },
  /** La partida empieza a la hora que marca el parte: de día, al caer la tarde o ya de noche. */
  get reloj() { return (this.con?.hora || 0) + this.t * 0.52; },
  puesto(x, z) { return this.nests.some((n) => !n.alive && hyp(n.x - x, n.z - z) < 38); },
  canPlace(x, z) { return this.puesto(x, z) ? !this.nav.isBlocked(x, z) && !this.enZona(x, z, 1) && !this.squads.some((s) => hyp(s.x - x, s.z - z) < (s.veh ? s.d.radius + 2 : 2.4)) : Rapida.canPlace.call(this, x, z); },
  /** En un nido tomado también se curan y reponen bajas. */
  acogida(s) { return this.puesto(s.x, s.z) || Rapida.acogida.call(this, s); },
  /** La tropa que seguirá contigo: primero, la más curtida. */
  licencia() { return this.squads.filter((s) => s.alive && s !== this.rap.tel && !s.d.npc && !s.d.civil && s.type !== 'turret').sort((a, b) => b.rank - a.rank || b.kills - a.kills).map((s) => [s.type, s.rank, s.kills]); },
  guardaRapida() { const s = Rapida.guardaRapida.call(this); s.con = { n: this.con.n, defensa: this.con.defensa ? 1 : 0, fuerza: this.con.fuerza, focos: this.con.focos, hora: this.con.hora || 0, cielo: this.con.cielo || '' }; s.focos = this.nests.map((n) => (n.alive ? Math.round(n.hp) : 0)); s.nidos = this.nests.map((n) => [n.x, n.z]); return s; },
};
export const conFocos = (g) => Object.defineProperties(tuCiudad(g), Object.getOwnPropertyDescriptors(Focos));
