// Asalto a trinchera: humo para cruzar lo descubierto, granada en el primer tramo y limpieza por dentro, tramo a tramo, con un hombre abriendo y otro cubriéndolo.
// Los campamentos de bandidos tienen la suya, y los infectados que caen en una la recorren hasta quien haya dentro.
import { rnd } from './azar.js'; import { N } from './nav.js'; import { HQ } from './map.js'; import { ZANJA } from './campo.js';
const hyp = Math.hypot, VEC = [1, -1, N, -N], TRAMO = 4, HILERA = 1.05;
export const Trinchera = {
  // ---------- las de los bandidos ----------
  initTrinchera() {
    this.zflT = 0; this.asaltos = []; if (this.barrio || this.bat || this.rap || this.tren) return; for (const c of this.camps) {
      const a0 = Math.atan2(HQ.x - c.x, HQ.z - c.z); let mejor = null; for (const D of [26, 22, 30]) for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) { const a = a0 + da, S = Math.sin(a), C = Math.cos(a), q = (u) => ({ x: c.x + S * D + C * u, z: c.z + C * D - S * u }); let run = [], top = []; for (const u of this.traza('zanja', q(-15), q(15))) { if (this.sirveZanja(u.x, u.z)) run.push(u); else { if (run.length > top.length) top = run; run = []; } } if (run.length > top.length) top = run; const w = top.length - Math.abs(da) * 1.5; if (top.length > 7 && (!mejor || w > mejor.w)) mejor = { w, L: top.slice(0, 18), a }; if (mejor && mejor.w > 15) break; }
      if (!mejor) continue; for (const u of mejor.L) this.monta('zanja', { x: u.x, z: u.z, ry: 0 }, true); c.zanja = mejor.L.map((u) => this.nav.i(u.x, u.z)); const n = Math.min(5, 3 + Math.round(this.diff.horde)); for (let i = 0; i < n; i++) { const u = mejor.L[Math.floor((i + 0.5) / n * mejor.L.length)], b = this.bandit(['gun', 'mg', 'gun', 'gun', 'rpg'][i], u.x, u.z, c.band); b.zanja = { x: u.x, z: u.z, cov: 0.9 }; b.post = b.zanja; b.y = -1.37; b.home = b.zanja; b.yaw = mejor.a; }
    }
  },
  sirveZanja(x, z) { const V = this.nav, i = V.i(x, z); return V.inside(x, z) && !V.block[i] && !V.near[i] && !V.campo[i] && !V.road[i] && !this.talud(x, z); },
  // ---------- de quién es ----------
  /** Celdas de la trinchera que pasa por (x, z), ordenadas desde un extremo. */
  ramal(i0) {
    const Z = this.zan, van = (i) => { const D = new Map([[i, 0]]), L = [i]; for (let k = 0; k < L.length && k < 160; k++) for (const v of VEC) { const j = L[k] + v; if (!D.has(j) && Z.get(j)?.f >= 1) { D.set(j, D.get(L[k]) + 1); L.push(j); } } return [L, D]; }; const [A] = van(i0), [L, D] = van(A.at(-1)); // el más lejano de cualquiera es un extremo
    return { L: L.map((i) => Z.get(i)), D };
  },
  enemigosEn(R) { const L = []; for (const c of R.L) this.near(c.x, c.z, 1.5, (q) => { if (!q.dead && (q.y || 0) < -0.4 && !L.includes(q)) L.push(q); }); return L; },
  /** ¿Se ha señalado una trinchera con enemigos dentro? */
  zanjaEn(x, z) { if (!this.zan.size) return null; let b = null, d = 3.4; for (const c of this.zan.values()) if (c.f >= 1) { const D = hyp(c.x - x, c.z - z); if (D < d) { d = D; b = c; } } if (!b) return null; const R = this.ramal(b.i); return R.L.length > 3 && this.enemigosEn(R).length ? R : null; },
  // ---------- órdenes ----------
  /** Una escuadra entra y las demás la apoyan con fuego desde fuera. Devuelve las que ya tienen su papel. */
  planAsalto(list, x, z) {
    const inf = list.filter((s) => !s.veh && !s.d.arty && !s.d.unarmed); if (!inf.length) return null; const R = this.zanjaEn(x, z); if (!R) return null; const val = (s) => hyp(s.x - x, s.z - z) + (/sniper|mg|at|medic|gren/.test(s.type) ? 60 : 0) + (s.type === 'op' ? -15 : 0) + (s.members.length < 2 ? 40 : 0), s = inf.sort((a, b) => val(a) - val(b))[0]; if (s.asalto && s.asalto.R.L.includes(R.L[0])) return inf; this.asalta(s, R); s.asalto.apoyo = inf.filter((o) => o !== s);
    const m = R.L[R.L.length >> 1]; inf.filter((o) => o !== s).forEach((o, i) => { o.asalto = null; o.goBuilding = o.attack = null; if (o.garrison) return; const a = Math.atan2(o.x - m.x, o.z - m.z) + (i % 2 ? 0.25 : -0.25) * (1 + (i >> 1)), r = Math.min(hyp(o.x - m.x, o.z - m.z), this.range(o) * 0.75), p = this.nav.free(m.x + Math.sin(a) * r, m.z + Math.cos(a) * r, 8); this.move(o, p[0], p[1]); o.duty = null; }); return inf;
  },
  asalta(s, R) {
    if (s.garrison) this.leave(s); const L = R.L, a = L[0], b = L.at(-1); if (hyp(b.x - s.x, b.z - s.z) < hyp(a.x - s.x, a.z - s.z)) L.reverse(); // se entra por el extremo más próximo
    const e = L[0], h = L[Math.min(3, L.length - 1)]; let ux = e.x - h.x, uz = e.z - h.z; const l = hyp(ux, uz) || 1; ux /= l; uz /= l; const v = Math.atan2(s.x - e.x, s.z - e.z), w = Math.atan2(ux, uz); let g = v - w; while (g > Math.PI) g -= Math.PI * 2; while (g < -Math.PI) g += Math.PI * 2; const k = w + Math.max(-1.1, Math.min(1.1, g)); let p = null; for (const r of [16, 13, 19, 10]) { const X = e.x + Math.sin(k) * r, Z = e.z + Math.cos(k) * r; if (!this.nav.isBlocked(X, Z) && !this.nav.campo[this.nav.i(X, Z)]) { p = [X, Z]; break; } } p ||= this.nav.free(s.x, s.z, 8);
    s.asalto = { R, ph: 'acerca', t: 0, f: 0, p, n: 0, gr: 0, t0: this.t, k0: s.kills }; this.asaltos.push(s); s.goBuilding = s.attack = null; if (hyp(p[0] - s.x, p[1] - s.z) > 4) this.move(s, ...p); s.manT = Math.max(s.manT || 0, this.t + 40); this.tactic(s, 'asalto', 'Se acerca a la trinchera'); this.emit('asalto', s);
  },
  // ---------- el asalto ----------
  /** Lleva la cuenta del asalto; el movimiento y el tiro son los de siempre, con cada hombre en su sitio de la fila. */
  stepAsalto(s, L, dt) {
    const Q = s.asalto, C = Q.R.L, V = this.nav; Q.t += dt; Q.gr -= dt; const fin = (t, bien) => { s.asalto = null; s.base = { x: s.x, z: s.z }; for (const m of L) { m.post = null; m.prisa = 0; } this.tactic(s, 'guard', t); if (bien) { this.addXp(12); this.supply += 40; this.say(L[0], '¡Trinchera limpia!'); this.emit('trinchera', s, C[C.length >> 1]); } };
    if (!L.length || this.t - Q.t0 > 110 || !this.zan.has(C[0].i)) return fin('Asalto detenido');
    if (Q.ph === 'acerca') { if (hyp(Q.p[0] - s.x, Q.p[1] - s.z) < 4.5 || hyp(C[0].x - s.x, C[0].z - s.z) < 13) { s.path = []; s.state = 'idle'; Q.ph = 'humo'; Q.t = 0; } else if (!s.path.length && Q.t > 1.2) { Q.t = 0; if (++Q.n > 4) return fin('No hay paso hasta la trinchera'); this.move(s, ...Q.p); } return; }
    const e = C[0], libre = () => L.find((m) => !m.aid && !m.thr && !m.load) || L[0]; s.base = { x: s.x, z: s.z };
    if (Q.ph === 'humo') { if (!Q.h) { Q.h = 1; const o = C[Math.min(4, C.length - 1)], x = o.x + (s.x - o.x) * 0.36, z = o.z + (s.z - o.z) * 0.36; if (s.smoke > 0) this.smokeOut(s, libre(), x, z); else Q.t = 1.4; this.tactic(s, 'asalto', 'Humo para cruzar'); } if (Q.t > 2.3) { Q.ph = 'granada'; Q.t = 0; } }
    else if (Q.ph === 'granada') { if (!Q.g) { Q.g = 1; const o = C[Math.min(2, C.length - 1)]; this.lanza(s, libre(), o.x, o.z); this.tactic(s, 'asalto', 'Granada al primer tramo'); } if (Q.t > 2.1) { Q.ph = 'salto'; Q.t = 0; this.say(L[0], '¡Adentro!'); this.tactic(s, 'asalto', 'Salta dentro'); } }
    else if (Q.ph === 'salto') { if (L.some((m) => m.y < -0.6) || Q.t > 7) { Q.ph = 'limpia'; Q.t = 0; Q.f = 0; } }
    else {
      // dentro: el primero avanza mientras no haya nadie delante; antes de cada recodo, granada
      const n = Math.min(C.length - 1, Math.floor(Q.f)), F = this.enemigosEn(Q.R); let cerca = 1e9, ob = null; for (const q of F) { let j = 0, w = 1e9; for (let k = 0; k < C.length; k++) { const D = hyp(C[k].x - q.x, C[k].z - q.z); if (D < w) { w = D; j = k; } } const D = Math.abs(j - n); if (D < cerca) { cerca = D; ob = [q, j]; } }
      Q.cerca = cerca; const T = Math.floor(n / TRAMO); this.tactic(s, 'asalto', `Limpia la trinchera: tramo ${T + 1} de ${Math.ceil(C.length / TRAMO)}`); const cabeza = L.reduce((m, o) => Math.min(m, hyp(o.x - C[n].x, o.z - C[n].z)), 1e9);
      if (ob && cerca >= 4 && cerca < 10 && Q.gr <= 0 && s.frags > 0 && !L.some((m) => hyp(m.x - ob[0].x, m.z - ob[0].z) < 6.5)) { Q.gr = 3.4; Q.esp = 1.9; this.lanza(s, libre(), ob[0].x, ob[0].z); }
      Q.esp = Math.max(0, (Q.esp || 0) - dt); const f0 = Q.f; if (!Q.esp && (cerca > 3 || Q.atas > 3.5) && (cabeza < 2.6 || Q.atas > 3.5)) Q.f = Math.min(C.length - 1, Q.f + dt * (F.length ? 1.15 : 1.9));
      // si algo lo frena (un recodo sin visión, el primero atendiendo a un herido), a los pocos segundos siguen de todas formas
      if (Q.atas > 6) Q.atas = 0; Q.atas = Q.f > f0 && !(Q.atas > 3.5) ? 0 : (Q.atas || 0) + dt;
      if (!F.length && Q.f >= C.length - 1.01) return fin('Trinchera tomada', true);
    }
    const c = L.reduce((p, m) => [p[0] + m.x / L.length, p[1] + m.z / L.length], [0, 0]), k = Math.min(1, dt * 3); if (!V.isBlocked(...c)) { s.x += (c[0] - s.x) * k; s.z += (c[1] - s.z) * k; }
  },
  lanza(s, m, x, z) { if (s.frags > 0) s.frags--; s.gcd = Math.max(s.gcd, 4); m.thr = { t: 0, x, z, k: 'frag' }; this.say(m, '¡Granada dentro!'); },
  /** Puesto de cada hombre mientras dura: en fila dentro de la zanja, o rodilla en tierra antes de entrar. */
  puestoAsalto(s, m, k) {
    const Q = s.asalto; if (!Q || Q.ph === 'acerca') return false; const C = Q.R.L; m.prisa = Q.ph === 'salto' ? 1 : 0; if (Q.ph === 'humo' || Q.ph === 'granada') { m.post = null; m.sec = Math.atan2(C[0].x - m.x, C[0].z - m.z); return true; }
    const n = Math.max(0, Math.min(C.length - 1, Math.floor(Q.f) - Math.floor(k / HILERA))), c = C[n], d = C[Math.min(C.length - 1, n + 2)], P = m.pa ||= { cov: 0.9, zan: 1 }; P.x = c.x; P.z = c.z; P.cov = (Q.cerca ?? 99) < 9 ? 0.55 : 0.9; P.ex = d.x; P.ez = d.z; if (m.post !== P) { m.post = P; m.mt = this.t; } m.tope = 0; if (d !== c) m.sec = Math.atan2(d.x - c.x, d.z - c.z); return true;
  },
  // ---------- los de dentro ----------
  stepTrinchera(dt) {
    if (!this.zan.size) return; this.zflT -= dt; if (this.zflT <= 0) { this.zflT = 0.4; const Z = this.zan, L = []; for (const c of Z.values()) c.fl = 99; for (const s of this.squads) if (!s.veh) for (const m of s.members) if (m.y < -0.6 && !m.inside) { const c = Z.get(this.nav.i(m.x, m.z)); if (c && c.fl) { c.fl = 0; L.push(c); } } for (const m of this.bandits) if (m.y < -0.6 && !m.dead) { const c = Z.get(this.nav.i(m.x, m.z)); if (c && c.fl) { c.fl = 0; L.push(c); } } for (let k = 0; k < L.length; k++) { const c = L[k]; if (c.fl > 30) break; for (const v of VEC) { const o = Z.get(c.i + v); if (o && o.f >= 1 && o.fl > c.fl + 1) { o.fl = c.fl + 1; L.push(o); } } } this.zfl = L.length > 0; }
    this.asT = (this.asT ?? 2) - dt; if (this.asT > 0) return; this.asT = 1.5;
    // si la escuadra que ha entrado cae, la releva una de las que cubrían
    const A = this.asaltos; this.asaltos = []; const siguen = A.filter((s) => { const Q = s.asalto; if (!Q) return false; if (s.alive && s.members.some((m) => m.st === 'ok')) return true; const o = (Q.apoyo || []).filter((q) => q.alive && !q.asalto && !q.garrison && this.up(q).length).sort((a, b) => /sniper|mg|at|medic|gren/.test(a.type) - /sniper|mg|at|medic|gren/.test(b.type) || this.up(b).length - this.up(a).length)[0]; s.asalto = null; if (!o || !Q.R.L.some((c) => this.zan.has(c.i))) return false; const R = this.ramal(Q.R.L.find((c) => this.zan.has(c.i)).i); this.asalta(o, R); o.asalto.apoyo = Q.apoyo.filter((q) => q !== o); this.say(this.up(o)[0], '¡Os relevamos, entramos nosotros!'); return false; }); this.asaltos.unshift(...siguen);
    // las que actúan solas también asaltan
    for (const s of this.squads) if (s.auto && !s.veh && !s.asalto && !s.garrison && !s.cqb && s.members.length > 1 && s.foe?.k === 'gun' && s.foe.q?.zanja && s.foe.d < 30 && this.eligible(s) && !/sniper|mg|at|medic|gren/.test(s.type)) { const R = this.zanjaEn(s.foe.q.x, s.foe.q.z); if (R && !this.squads.some((o) => o.asalto && o.asalto.R.L.includes(R.L[0]))) { this.asalta(s, R); break; } }
  },
  /** Un infectado dentro de la zanja va por ella hacia quien tenga a mano; si no hay nadie, trepa y sigue. */
  recorre(q) { if (!this.zfl) return false; const c = this.zan.get(this.nav.i(q.x, q.z)); if (!c || !(c.fl < 30)) return false; let b = c; for (const v of VEC) { const o = this.zan.get(c.i + v); if (o && o.fl < b.fl) b = o; } if (b === c) return false; const D = hyp(b.x - q.x, b.z - q.z) || 1; q.dx = (b.x - q.x) / D; q.dz = (b.z - q.z) / D; q.trepa = 0; return true; },
};
