// Contagio en cadena: en algunas casas queda gente. Si los infectados llegan a la puerta entran, y al rato salen todos convertidos y van
// a por la casa de al lado. Hay aviso y unos segundos para frenarlo: basta con llevar tropa a la puerta o matar a los que entran.
import { rnd } from './azar.js'; import { HQ } from './map.js';
const hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Segundos que aguanta una casa desde que entran, y desde qué distancia la defiende una escuadra. */
export const AGUANTE = 15, GUARDIA = 24;
export const Contagio = {
  initContagio() { this.casas = []; this.caT = 0; this.vecinos = { total: 0, perdidos: 0 }; },
  /** Apunta una casa con gente. b: edificio, o un punto con w y d para los que se esconden sin techo. */
  habita(b, n, o = {}) { const p = this.portal(b), c = { b, n, n0: n, x: b.x, z: b.z, px: p[0], pz: p[1], est: 'bien', t: AGUANTE, max: AGUANTE, dentro: 0, cd: 0, ...o }; this.casas.push(c); this.vecinos.total += n; return c; },
  /** El sitio despejado junto a la fachada, donde está la puerta. */
  portal(b) { let B = null; const w = (b.lw || b.w || 4) / 2 + 1.6, d = (b.ld || b.d || 4) / 2 + 1.6; for (const [u, v] of [[0, d], [w, 0], [0, -d], [-w, 0], [w * 0.5, d], [-w * 0.5, d], [w * 0.5, -d], [-w * 0.5, -d]]) { const p = this.deEd(b, u, v); if (this.nav.isBlocked(...p)) continue; const k = (this.nav.onRoad(...p) ? 0 : 3) + hyp(p[0] - HQ.x, p[1] - HQ.z) * 0.01; if (!B || k < B[0]) B = [k, p]; } return B ? B[1] : this.nav.free(b.x, b.z, 16); },
  /** Tropa que cubre la puerta: dentro del edificio, o cerca y sin paredes en medio. */
  guardada(c) { if (c.b.squads?.length) return true; for (const s of this.squads) { if (!s.alive || s.d.arty || s.d.civil || s.d.npc || s.d.air || s.type === 'miner') continue; const D = hyp(s.x - c.px, s.z - c.pz); if (D < GUARDIA && (D < 9 || this.nav.los(s.x, s.z, c.px, c.pz, c.b.id ?? -1))) return true; } return false; },
  stepContagio(dt) {
    if (!this.casas?.length || (this.caT -= dt) > 0) return; const k = 0.25 - this.caT; this.caT = 0.25;
    for (const c of this.casas) {
      if (c.est === 'caida' || c.est === 'fuera') continue; if (c.b.alive === false) { c.est = 'caida'; this.vecinos.perdidos += c.n; this.emit('casaHundida', c); continue; } if (c.vale && !c.vale(c)) { if (c.est === 'mal') { c.est = 'bien'; if (c.h?.found) { this.stats.casas = (this.stats.casas || 0) + 1; this.emit('salvada', c); } } continue; }
      const r = c.b.squads ? this.rectR(c.b) + 2.6 : 5; let q0 = null, n = 0; this.near(c.x, c.z, r + 1, (q) => { if (q.dead || q.rising || q.d.bandit || q.d.heavy || !q.hunt) return; if ((c.b.squads ? this.rectDist(c.b, q.x, q.z) : hyp(q.x - c.x, q.z - c.z)) > 2.6) return; n++; if (!q0 || hyp(q.x - c.px, q.z - c.pz) < hyp(q0.x - c.px, q0.z - c.pz)) q0 = q; });
      const G = this.guardada(c); c.hay = n;
      if (c.est === 'bien') { c.t = Math.min(c.max, c.t + k); if (n > 0 && !c.b.squads?.length && (n > 2 || !G)) { c.est = 'mal'; c.cd = 0.5; this.alerta = c; this.sfx('crumble', c.px, c.pz, { v: 0.8 }); this.emit('entran', c); } continue; }
      // ya están dentro: cada poco se cuela otro; con guardia en la puerta y sin nadie más llegando, la casa se recupera
      if ((c.cd -= k) <= 0 && q0 && c.dentro < 6 && !G) { c.cd = 1.4; c.dentro++; q0.dead = true; this.fx.dust(q0.x, q0.z, 3, 0.8); if (rnd() < 0.5) this.sfx('thud', c.px, c.pz, { v: 0.4 }); }
      if (G && n < 3) { c.t += k * 3.2; if (c.t >= c.max) { c.est = 'bien'; c.t = c.max; this.stats.kills += c.dentro; c.dentro = 0; this.stats.casas = (this.stats.casas || 0) + 1; this.emit('salvada', c); } } else { c.t -= k * (G ? 0.35 : 1); if (c.t <= 0) this.contagia(c); }
    }
  },
  rectR(b) { return hyp(b.lw || b.w, b.ld || b.d) / 2; },
  /** Se acabó el tiempo: sale la gente convertida, con los que habían entrado, y la mitad busca la casa habitada más cercana. */
  contagia(c) {
    const n = c.n + c.dentro, otra = this.siguiente(c); c.est = 'caida'; this.vecinos.perdidos += c.n; this.emit('contagio', c, n, otra); this.sfx('scream', c.px, c.pz, { v: 0.8 }); this.fx.dust(c.px, c.pz, 10, 2);
    const P = otra ? this.nav.path(c.px, c.pz, otra.px, otra.pz) : []; for (let i = 0; i < n; i++) this.after(0.15 + i * 0.22, () => { if (this.over) return; const p = this.nav.free(c.px + rnd() * 2.4 - 1.2, c.pz + rnd() * 2.4 - 1.2, 6), q = this.zed(i % 5 === 4 && this.wave > 1 ? 'runner' : i % 2 ? 'woman' : 'man', p[0], p[1]); if (!q) return; q.vecino = 1; if (P.length && i % 2) q.ruta = P.map((e) => [e.x, e.z]); }); if (c.cae) c.cae(c);
  },
  siguiente(c) { let B = null, D = 75; for (const q of this.casas) if (q !== c && q.est === 'bien' && (!q.vale || q.vale(q))) { const d = hyp(q.px - c.px, q.pz - c.pz); if (d < D) { D = d; B = q; } } return B; },
  /** Los que van a por una casa siguen su camino mientras no tengan a nadie a mano. */
  sigueRuta(q) { const p = q.ruta[0], dx = p[0] - q.x, dz = p[1] - q.z, l = hyp(dx, dz); if (l < 1.8) { q.ruta.shift(); if (!q.ruta.length) q.ruta = null; return !!q.ruta && this.sigueRuta(q); } if (++q.pasos > 260) { q.ruta = null; return false; } q.pasos ||= 1; q.dx = dx / l; q.dz = dz / l; return true; },
  /** Manda a parte de un grupo recién llegado a una casa con gente que quede cerca de su camino. */
  tienta(L, C) { let B = null, D = 34; for (const c of this.casas) if (c.est === 'bien') for (let i = 6; i < C.length; i++) { const d = hyp(C[i][0] - c.px, C[i][1] - c.pz); if (d < D) { D = d; B = c; } } if (!B) return; for (const q of L) if (!q.dead && !q.d.heavy) { const P = this.nav.path(q.x, q.z, B.px, B.pz); if (P.length) q.ruta = P.map((e) => [e.x, e.z]); } },
  /** Horda: quien se esconde en el mundo y el refugio de la base también pueden caer. */
  habitaMundo() {
    for (const h of this.hide) this.habita({ x: h.x, z: h.z, w: 3, d: 3 }, h.n, { h, max: 26, t: 26, vale: () => !h.found && this.explored(h.x, h.z), cae: () => { h.found = true; h.caido = true; } });
  },
  /** Cuando los infectados rompen el refugio, parte de la gente que había dentro sale convertida. */
  caeRefugio(b) { const n = Math.min(14, Math.floor(this.people * 0.4)); if (n < 1) return; this.people -= n; const p = this.portal(b); this.emit('contagio', { b, n, px: p[0], pz: p[1], x: b.x, z: b.z, refugio: true }, n, null); this.sfx('scream', p[0], p[1], { v: 0.8 }); for (let i = 0; i < n; i++) this.after(0.2 + i * 0.25, () => { if (this.over) return; const e = this.nav.free(p[0] + rnd() * 3 - 1.5, p[1] + rnd() * 3 - 1.5, 6); const q = this.zed(i % 2 ? 'woman' : 'man', e[0], e[1]); if (q) q.vecino = 1; }); },
};
