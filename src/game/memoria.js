// Lo que la partida recuerda: los últimos segundos antes de caer (para repetirlos), por dónde entraron y con qué, y una copia al empezar cada horda.
import { HQ } from './map.js'; import { snapshot } from './savegame.js';
const hyp = Math.hypot, PASO = 0.1, CABEN = 130, CERCA = 66;
export const Memoria = {
  initMemoria() { this.cinta = []; this.cintaE = []; this.golpes = []; this.puntos = []; this.ciT = 0; },
  /** Cada golpe a la base, con quién lo da y de dónde venía. */
  golpeHQ(k, q) { if (!q?.d) return; this.golpes.push({ t: this.t, k, x: q.x, z: q.z, ox: q.ox ?? q.x, oz: q.oz ?? q.z, tipo: q.type }); if (this.golpes.length > 900) this.golpes.splice(0, 300); },
  /** Graba quién está dónde diez veces por segundo, solo cuando la base está en apuros. */
  stepMemoria(dt) {
    if (this.red || this.over || (this.ciT -= dt) > 0) return; this.ciT = PASO; const T = this.fx.tiros, H = this.hq;
    if (!H.alive || H.hp > H.maxHp * 0.6 || (this.mission && !this.mission.def.base)) { if (this.cinta.length) { this.cinta = []; this.cintaE = []; } T.graba = null; return; }
    T.graba ||= (a) => { if (this.cintaE.length < 4000) this.cintaE.push([this.t, 't', a]); }; const Z = [], S = []; this.near(H.x, H.z, CERCA, (q) => { Z.push(q, q.x, q.y, q.z, q.yaw, q.an.clip); });
    for (const s of this.squads) if (hyp(s.x - H.x, s.z - H.z) < CERCA) if (s.veh) S.push(s, s.x, s.z, s.yaw, s.alt || 0, null); else for (const m of s.members) if (!m.inside) S.push(m, m.x, m.z, m.yaw, m.y || 0, m.an.clip, s);
    this.cinta.push({ t: this.t, Z, S }); if (this.cinta.length > CABEN) this.cinta.shift(); const t0 = this.cinta[0].t; let i = 0; while (i < this.cintaE.length && this.cintaE[i][0] < t0) i++; if (i > 200) this.cintaE.splice(0, i);
  },
  /** Por dónde entraron: el lado del que venía quien más daño hizo, el camino que siguió y por qué salió mal. */
  porDonde() {
    const G = this.golpes.filter((g) => this.t - g.t < 75); if (!G.length) return null; const B = Array.from({ length: 12 }, () => ({ k: 0, x: 0, z: 0, ox: 0, oz: 0 })), T = {}; let tot = 0;
    for (const g of G) { const a = Math.atan2(g.ox - HQ.x, g.oz - HQ.z) / Math.PI / 2 + 1, b = B[Math.floor(a * 12) % 12]; b.k += g.k; b.x += g.x * g.k; b.z += g.z * g.k; b.ox += g.ox * g.k; b.oz += g.oz * g.k; tot += g.k; T[g.tipo] = (T[g.tipo] || 0) + g.k; }
    const m = B.reduce((a, b) => (b.k > a.k ? b : a)), ox = m.ox / m.k, oz = m.oz / m.k, l = hyp(ox - HQ.x, oz - HQ.z) || 1, dx = (ox - HQ.x) / l, dz = (oz - HQ.z) / l, [ax, az] = this.nav.free(HQ.x + dx * Math.min(l, 78), HQ.z + dz * Math.min(l, 78), 16), P = this.nav.path(ax, az, m.x / m.k, m.z / m.k), C = [[HQ.x + dx * 8, HQ.z + dz * 8]]; let falta = 4;
    const Q = [{ x: ax, z: az }, ...P].reverse(); for (let i = 1; i < Q.length; i++) { let x = Q[i - 1].x, z = Q[i - 1].z, d = hyp(Q[i].x - x, Q[i].z - z); while (d >= falta) { x += (Q[i].x - x) / d * falta; z += (Q[i].z - z) / d * falta; d -= falta; falta = 4; C.push([x, z]); } falta -= d; }
    const lado = this.squads.filter((s) => s.alive && !s.d.npc && !s.d.civil && !s.d.arty && (s.x - HQ.x) * dx + (s.z - HQ.z) * dz > hyp(s.x - HQ.x, s.z - HQ.z) * 0.5 && hyp(s.x - HQ.x, s.z - HQ.z) < 75), cuantos = this.squads.filter((s) => s.alive && !s.d.npc && !s.d.civil && !s.d.arty).length, bruto = (T.brute || 0) / tot;
    const por = bruto > 0.45 ? ['Los brutos hicieron casi todo el daño', 'Tanque, morteros o misil: las balas les hacen poco'] : cuantos < 2 ? ['Te quedaste sin tropa', 'Compra soldados antes que nada: sin ellos no hay defensa'] : !lado.length ? ['No había nadie defendiendo este lado', 'Deja al menos una escuadra y una torreta aquí'] : lado.length < cuantos * 0.35 ? [`Aquí solo había ${lado.length} de tus ${cuantos} escuadras`, 'Repártelas: la horda va por donde hay menos gente'] : ['Eran demasiados para esta tropa', 'Morteros y bombardeo en cuanto se junten'];
    return { x: ax, z: az, C, parte: m.k / tot, lado: lado.length, por, foco: [m.x / m.k, m.z / m.k] };
  },
  /** Copia para volver a este momento. Se guardan las tres últimas hordas. */
  apunta() { if (this.red || this.over) return; try { const s = structuredClone(snapshot(this)); s.punto = 1; this.puntos.push(s); if (this.puntos.length > 3) this.puntos.shift(); } catch (e) { console.warn('punto', e); } },
  /** La copia que toca al reintentar: si ya se ha repetido dos veces la misma horda, se vuelve una más atrás. La base sale con algo de vida para que tenga arreglo. */
  punto() { const L = this.puntos; let s = L.at(-1); if (!s) return null; if ((s.veces || 0) >= 2 && L.length > 1) s = L.at(-2); s.veces = (s.veces || 0) + 1; s.hq[0] = Math.max(s.hq[0], Math.round(s.hq[1] * 0.6)); s.previos = L.filter((q) => q !== s && q.wave < s.wave).map(({ previos, ...q }) => q); s.med = (this.medPrev || 0) + (this.medals || 0); return s; },
};
