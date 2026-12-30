// Tu ciudad: las reglas de Partida rápida sobre un barrio real. Cambia de dónde viene la horda (los extremos de las calles),
// por dónde camina (esas mismas calles) y dónde se coloca la tropa (a lo largo de ellas, con la calle despejada delante).
import { rnd } from './azar.js'; import { Game } from './game.js'; import { Rapida } from './rapida.js'; import { HQ } from './map.js';
const hyp = Math.hypot, TAU = Math.PI * 2, PASO = 4;
export const TuCiudad = {
  monta(o) { this.D = o.D; Rapida.monta.call(this, o); this.rap.t = 24; this.rap.lim = [190, 260]; this.rap.k *= 0.9; this.vecinos = { total: 0, perdidos: 0 }; this.gentioCalles(this.map.calles, this.map.lim); if (o.sv) this.repuebla(o.sv.casas); else this.pobla(); },
  siembra() { const L = [], m = this.map.lim, F = m ? 1 : 0; for (const v of this.map.calles) for (let i = 3; i < v.P.length; i += 5) { const [x, z] = v.P[i], d = hyp(x - HQ.x, z - HQ.z); if (d > 52 && d < (F ? 520 : 165) && !this.nav.isBlocked(x, z)) L.push([x + rnd() * 10 - 5, z + rnd() * 10 - 5]); } this.siembraTox(L, F ? 11 : 4, 9, 15, F ? 60 : 26); },
  /** Las casas con gente de una partida guardada. */
  repuebla(L) { for (const [id, n, cae] of L) { const b = this.map.buildings.find((q) => q.id === id); if (!b) continue; const c = this.habita(b, n); if (cae || !b.alive) { c.est = 'caida'; this.vecinos.perdidos += n; } } },
  /** Reparte vecinos por casas cercanas a las calles por las que puede venir la horda. */
  pobla() {
    const L = this.map.buildings.filter((b) => b.alive && b.slots !== undefined && b !== this.hq).map((b) => [b, hyp(b.x - HQ.x, b.z - HQ.z)]).filter(([, d]) => d > 34 && d < 150), V = []; for (const [b] of L) { let D = 1e9; for (const s of this.rap.sitios) for (const c of s.C) D = Math.min(D, hyp(c[0] - b.x, c[1] - b.z)); if (D < 30) V.push([b, D + rnd() * 14]); }
    V.sort((a, b) => a[1] - b[1]); for (const [b] of V) { if (this.casas.length >= 12) break; if (this.casas.every((c) => hyp(c.x - b.x, c.z - b.z) > 27)) this.habita(b, 4 + (rnd() * 6 | 0)); }
  },
  /** Parte de cada grupo que llega se desvía hacia una casa con gente que le pille de paso. */
  spawnPack(x, z, n, r, o) { const S = new Set(this.zeds); Game.prototype.spawnPack.call(this, x, z, n, r, o); /* nadie nace en un patio sin salida: esos llegan por la calle */ for (const q of this.zeds) if (!S.has(q) && !(this.nav.flow[this.nav.i(q.x, q.z)] < 1e8)) this.alCamino(q, x, z); if (rnd() > 0.34) return; const s = this.rap.lados.reduce((a, b) => (!a || hyp(b.x - x, b.z - z) < hyp(a.x - x, a.z - z) ? b : a), null); if (s) this.tienta(this.zeds.filter((q) => !S.has(q)).slice(0, Math.ceil(n * 0.4)), s.C); },
  stepMission(dt) {
    Rapida.stepMission.call(this, dt); if (this.map.uAgua) this.map.uAgua.value = this.t; if ((this.enT = (this.enT || 0) - dt) > 0) return; this.enT = 1;
    // quien acabe donde no hay camino a la base (un patio, la orilla de enfrente) vuelve a la calle a los pocos segundos
    for (const q of this.zeds) { if (q.dead || q.guarda || q.rising || q.ruta || this.nav.flow[this.nav.i(q.x, q.z)] < 1e8) { q.encerrado = 0; continue; } if ((q.encerrado = (q.encerrado || 0) + 1) > 6 && !this.ve(q.x, q.z) || q.encerrado > 20) this.alCamino(q, q.x, q.z); }
  },
  /** Lleva a un infectado al tramo de calle más cercano a un punto desde el que se puede llegar a la base. */
  alCamino(q, x, z) { let B = null, D = 1e9; for (const s of this.rap.sitios) for (let i = 18; i < s.C.length; i++) { const c = s.C[i], d = hyp(c[0] - x, c[1] - z); if (d < D && this.nav.flow[this.nav.i(...c)] < 1e8) { D = d; B = c; } } if (!B) return; const p = this.nav.free(B[0] + rnd() * 5 - 2.5, B[1] + rnd() * 5 - 2.5, 5), ok = this.nav.flow[this.nav.i(...p)] < 1e8; [q.x, q.z] = ok ? p : B; q.encerrado = 0; },
  /** Los vecinos que siguen a salvo ayudan: algo de dinero por cada uno al acabar la horda. */
  gana() { const v = this.casas.reduce((a, c) => a + (c.est === 'bien' ? c.n : 0), 0); if (this.wave < this.hordas && v) { this.supply += v; this.emit('vecinos', v); } Rapida.gana.call(this); },
  /** Puntos de las calles de verdad a unos 130 m, uno por cada rumbo, con el camino que seguirá la horda hasta la base. */
  sitios() {
    const B = new Map(); for (const v of this.map.calles) for (const [x, z] of v.P) { const d = hyp(x - HQ.x, z - HQ.z); if (d < 95 || d > 175 || Math.max(Math.abs(x - HQ.x), Math.abs(z - HQ.z)) > 205 || this.nav.isBlocked(x, z)) continue; const b = Math.floor((Math.atan2(x - HQ.x, z - HQ.z) / TAU + 1) * 16) % 16, L = B.get(b) || []; L.push([Math.abs(d - 135) - v.w * 1.6, x, z]); B.set(b, L); }
    const out = []; for (const L of B.values()) { L.sort((p, q) => p[0] - q[0]); for (const [, x, z] of [L[0], L[L.length >> 1]]) { const C = this.camino(x, z); if (!C || C.length * PASO > 290) continue; const p = C[Math.min(C.length - 1, 10)]; out.push({ x, z, a: Math.atan2(p[0] - HQ.x, p[1] - HQ.z), C }); break; } }
    return out;
  },
  /** El trayecto desde un punto hasta la base, en pasos iguales y contado desde la base; nada si no se puede llegar. */
  camino(x, z) {
    const P = this.nav.path(x, z, HQ.x, HQ.z); if (!P.length) return null; const e = P.at(-1); if (hyp(e.x - HQ.x, e.z - HQ.z) > 24) return null; const Q = [{ x, z }, ...P].reverse(), out = [[Q[0].x, Q[0].z]]; let falta = PASO;
    for (let i = 1; i < Q.length; i++) { let ax = Q[i - 1].x, az = Q[i - 1].z, l = hyp(Q[i].x - ax, Q[i].z - az); while (l >= falta) { ax += (Q[i].x - ax) / l * falta; az += (Q[i].z - az) / l * falta; l -= falta; falta = PASO; out.push([ax, az]); } falta -= l; } return out;
  },
  /** Reparte a quien no tenga órdenes por las calles que va a usar la horda: blindados delante, infantería detrás, y todos viendo la calle. */
  forma(ya) {
    const R = this.rap, S = R.lados, w = this.wave + (R.est === 'espera' ? 1 : 0), L = this.squads.filter((s) => s.alive && !s.d.fixed && !s.d.arty && s.fijo !== w && !s.fuera), key = `${w}:${L.map((s) => s.id).join()}`; if (!S.length || (key === R.key && !ya)) return; R.key = key; const T = [];
    S.forEach((D, j) => { const Q = L.filter((s, i) => i % S.length === j), fila = [Q.filter((s) => s.d.air), Q.filter((s) => s.veh && !s.d.air), Q.filter((s) => !s.veh)]; fila.forEach((F, f) => F.forEach((s, i) => {
      const n = [3, 2, 3][f], k = [4, 4, 2][f] + Math.floor(i / n) * 2, m = Math.min(D.C.length - 1, k), c = D.C[m], q = D.C[Math.min(D.C.length - 1, m + 2)], l = hyp(q[0] - c[0], q[1] - c[1]) || 1, nx = -(q[1] - c[1]) / l, nz = (q[0] - c[0]) / l, lej = D.C[Math.min(D.C.length - 1, m + 7)]; let B = null;
      for (const o of [0, 5, -5, 9, -9, 13, -13]) for (const r of [0, 1, 2]) { const e = D.C[Math.min(D.C.length - 1, m + r)], x = e[0] + nx * o, z = e[1] + nz * o; if (s.d.air) { B ||= [0, [x + i * 6, z]]; continue; } if (this.nav.isBlocked(x, z) || T.some((t) => hyp(t[0] - x, t[1] - z) < (s.veh ? 6.5 : 4.4))) continue; const v = Math.abs(o) * 0.1 + r * 0.4 + (this.nav.los(x, z, lej[0], lej[1]) ? 0 : 5); if (!B || v < B[0]) B = [v, [x, z]]; }
      const p = B ? (s.d.air ? B[1] : this.nav.free(...B[1], 8, s.veh)) : this.nav.free(c[0], c[1], 14, s.veh); T.push(p); s.puesto = p; if (hyp(p[0] - s.x, p[1] - s.z) < 4) return; if (s.garrison) this.leave(s); s.attack = null; if (s.d.air) this.orderAir([s], p[0], p[1]); else this.move(s, p[0], p[1]);
    })); });
  },
  hueco() { const L = this.rap.lados; for (let k = 0; k < 60; k++) { const C = L[k % L.length].C, c = C[Math.min(C.length - 1, 2 + (rnd() * 7 | 0))], a = rnd() * TAU, r = 2 + rnd() * 6, x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (this.canPlace(x, z)) return { x, z }; } return null; },
  get alcance() { return 84; },
};
/** Pone estas reglas sobre una partida que ya lleva las de Partida rápida. */
export const tuCiudad = (g) => Object.defineProperties(Object.defineProperties(g, Object.getOwnPropertyDescriptors(Rapida)), Object.getOwnPropertyDescriptors(TuCiudad));
