// Lo que une a la mente de la horda con la partida: convierte sus planes en grupos que salen por un lado concreto, apunta el daño que hace cada uno y ajusta la presión.
// Las primeras hordas son pocos infectados que tantean. Después, cada horda que rechazas sin despeinarte hace la siguiente mayor y mejor pensada.
import { rnd } from './azar.js'; import { DIFF } from './data.js'; import { HQ } from './map.js'; import { LAUNCH } from './industry.js'; import { Mente, MODOS, RUMBOS } from './mente.js';
const hyp = Math.hypot, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Lo que vale el daño según a quién se lo hacen. */
const PESO = { hq: 1, m: 2.2, veh: 1.2, g: 0.8, w: 0.25 };
export const rumbo = (x, z) => ((Math.round(Math.atan2(x - HQ.x, z - HQ.z) / (TAU / 8)) % 8) + 8) % 8;
/** Infectados de la horda w antes de contar la dificultad y la presión: casi nada al principio y cada vez más deprisa. */
export const marea = (w) => 58 + 17 * w + 1.25 * w ** 2.35;
export const Ataque = {
  initAtaque() { this.mente = new Mente(); this.presion = this.vigor = 1; this.grupos = []; this.antes = null; },
  /** ¿Cómo le fue a la defensa en la última horda? 0 ni se enteró, 1 estuvo a punto de caer. */
  aprieto() { const a = this.antes; if (!a) return null; const n = Math.max(8, a.gente); return cl((a.hq - this.hq.hp) / this.hq.maxHp * 1.6 + (this.stats.lost - a.lost) / n * 1.3, 0, 1); },
  foto() { this.antes = { hq: this.hq.hp, lost: this.stats.lost, gente: this.squads.reduce((n, s) => n + (s.d.npc ? 0 : s.veh ? 3 : s.members.length), 0) }; },
  /** Se cierra una horda: notas para cada grupo, evolución de la mente y más o menos presión. */
  juzga() {
    const G = this.grupos.filter((g) => g.salen > 0), d = this.aprieto(), w = this.wave; if (!G.length || d === null) { this.grupos = []; return null; } for (const g of G) g.nota = cl(g.v / (g.salen * 60), 0, 1); this.mente.aprende(G); this.grupos = [];
    const k = this.diff === DIFF.easy ? 0.5 : this.diff === DIFF.hard ? 1.35 : 1; if (w >= 3) this.presion = this.rap ? cl(this.presion + (d < 0.06 ? 0.15 : d < 0.2 ? 0.09 : d < 0.45 ? 0.04 : -0.03) * k, 1, this.D ? 1.7 : 1.5) : cl(this.presion * (1 + (d < 0.06 ? 0.2 : d < 0.2 ? 0.12 : d < 0.4 ? 0.04 : -0.05) * k), 1 + (w - 3) * 0.05 * k, 400); const b = this.mente.mejor(), R = { w, d, mejor: b, presion: this.presion }; this.emit('mente', R); return R;
  },
  /** Punto despejado desde el que un grupo llega por ese lado, o null si por ahí no hay camino. */
  acceso(r, W = this.puntosR ||= new Map()) {
    if (W.has(r)) return W.get(r); let p = null; for (const D of [235, 205, 170, 140, 110]) for (const da of [0, 0.22, -0.22, 0.4, -0.4]) { if (p) break; const a = r * TAU / 8 + da, q = this.nav.free(HQ.x + Math.sin(a) * D, HQ.z + Math.cos(a) * D, 14); if (this.nav.inside(q[0], q[1]) && !this.nav.isBlocked(...q) && this.nav.siege[this.nav.i(q[0], q[1])] < 4000 && hyp(q[0] - HQ.x, q[1] - HQ.z) > 90) p = q; } W.set(r, p); return p;
  },
  /** Sale un grupo de la mente. */
  tropel(g, x, z) {
    const k = MODOS[g.m], n = Math.max(2, Math.round(g.n / k.v)), T = Math.ceil(n / 20), d = this.nivel('dispersa'), ritmo = g.papel === 'golpe' ? 1.7 : 2.4;
    if (k.bajo) { const P = []; for (let i = 0; i < 60 && P.length < T; i++) { const a = g.r * TAU / 8 + (rnd() - 0.5) * 0.7, D = 30 + rnd() * 34, X = HQ.x + Math.sin(a) * D, Z = HQ.z + Math.cos(a) * D; if (this.diggable(X, Z) && P.every((p) => hyp(p[0] - X, p[1] - Z) > 9)) P.push([X, Z]); } if (P.length) { P.forEach((p, i) => this.after(i * 3, () => this.burrow(p[0], p[1], n / P.length, { siege: true, gr: g }))); return; } }
    for (let i = 0; i < T; i++) this.after(i * ritmo, () => { if (!this.over) this.spawnPack(x, z, Math.round(n * (i + 1) / T) - Math.round(n * i / T), 9 + d * 5, { mix: k.mix, gr: g }); });
    const B = k.brutos ? Math.min(14, Math.max(1, Math.round(n * k.brutos / 100))) : g.papel === 'golpe' && this.wave > 6 ? Math.min(5, n / 70 | 0) : 0; for (let i = 0; i < B; i++) this.after(0.5 + i * 1.6, () => { const p = this.nav.free(x + rnd() * 14 - 7, z + rnd() * 14 - 7, 9), q = !this.over && this.zed('brute', p[0], p[1]); if (q) { q.gr = g; g.salen += 6; } });
  },
  /** Una horda de verdad: la mente reparte, y a quien defiende se le dice lo que se ve venir (que puede ser una finta). */
  oleadaMente() {
    this.apunta(); this.aprende(); this.juzga(); this.wave++; this.creceTox(); const w = this.wave, vivos = this.nests.filter((n) => n.alive); if (!vivos.length) { this.wave--; this.nextWave = this.t + 60; return; }
    const M = marea(w) * (1 + this.evo * 0.4) * (1 + 0.2 * (this.nk || 0)) * this.diff.horde * this.presion , n = Math.min(1500, M) * this.porGente(0.35), cava = this.nivel('tunel') ? this.undermine(n) : 0; this.puntosR = new Map(); this.foto(); this.vigor = Math.max(1, M / 1500);
    const G = this.mente.planea(w, n * (1 - cava), (r) => !!this.acceso(r)); for (const g of G) { g.v = 0; g.salen = 0; g.x = 0; const p = this.acceso(g.r) || this.nav.free(vivos[0].x, vivos[0].z, 20); [g.x, g.z] = p; this.after(g.t * (1 + this.nivel('finta') * 0.15), () => { if (this.over) return; g.fuera = true; if (g.papel === 'golpe' && w >= 6) this.emit('flanco', g.x, g.z); this.tropel(g, g.x, g.z); }); } this.grupos = G;
    const visto = G.filter((g) => (w < 6 ? g.papel !== 'tanteo' || w <= 3 : g.papel === 'finta')), S = (visto.length ? visto : G.slice(0, 1)).map((g) => ({ name: RUMBOS[g.r], x: g.x, z: g.z, r: g.r })); this.nextWave = this.t + Math.max(72, 122 - w * 2.6) * this.diff.gap; this.sfx('horn', undefined, undefined, { v: 0.9 }); this.emit('wave', w, Math.round(n), S, w <= 3 ? 'tanteo' : 'ataque');
  },
  /** La horda final: sale de los ocho lados a la vez, con todo lo que ha aprendido, y crece hasta el último segundo. */
  startTide() {
    this.phase = 'tide'; const id = this.tideId = this.uid++, w = Math.max(12, this.wave), F = 16; this.tideEnd = this.t + LAUNCH; this.nextWave = 1e9; this.puntosR = new Map(); this.grupos = []; const R = [...Array(8).keys()].filter((r) => this.acceso(r)); if (!R.length) R.push(0);
    const N = Math.min(4200, (this.mission ? 1150 : 2300 + w * 80) * this.diff.horde * (this.mission ? 1 : 0.75 + this.presion * 0.25)) * this.porGente(0.35), T = 26, sabe = R.map((r) => [this.mente.gana(r), r]).sort((a, b) => b[0] - a[0]).map((q) => q[1]); this.finalN = Math.round(N); this.emit('tide', this.finalN); this.sfx('horn');
    let suma = 0; for (let k = 0; k < T; k++) suma += 0.45 + k / T; for (let k = 0; k < T; k++) this.after(F + k * (LAUNCH - F - 18) / T, () => {
      if (this.tideId !== id || this.over) return; const n = N * (0.45 + k / T) / suma, L = k % 5 === 4 ? R : [sabe[k % Math.min(3, sabe.length)], R[(k * 3) % R.length]]; if (k % 5 === 4) this.sfx('horn', undefined, undefined, { v: 0.8 });
      for (const r of L) { const p = this.acceso(r) || [HQ.x, HQ.z - 120], m = this.mente.forma(r, w, 1); this.spawnPack(p[0], p[1], Math.round(n / L.length), 11, { mix: k % 2 ? MODOS[m].mix : null }); if (k > 3 && k % 2) this.zed('brute', p[0], p[1]); }
    });
  },
  /** Lo que ya no cabe en número se vuelve fuerza: aguantan más, pegan más y corren algo más. */
  curte(q) { const v = this.vigor; if (v <= 1.01 || q.d.bandit) return; q.max = q.hp = q.hp * v; q.sp *= Math.min(1.3, v ** 0.13); q.fza = Math.min(5, v ** 0.45); },
  /** Daño hecho por un infectado de un grupo: es la nota de su plan. */
  cobra(q, T, k) { const g = q.gr; if (!g) return; const s = T.s; g.v += k * (T.hq ? PESO.hq : T.w ? PESO.w : T.g ? PESO.g : s?.veh ? PESO.veh : PESO.m); if (T.m && (T.m.st === 'down' || T.m.dead)) g.v += 110; },
  /** Al morir, lo cerca que llegó también cuenta. */
  caeGrupo(q, s) { const g = q.gr; if (!g) return; const d = hyp(q.x - HQ.x, q.z - HQ.z); g.v += 16 * cl(1 - d / 200, 0, 1); this.mente.cae(g.r, !!this.blast, !!s && !this.blast && hyp(s.x - q.x, s.z - q.z) > 19, !!q.porCampo); },
  guardaMente() { return { ...this.mente.guarda(), p: Math.round(this.presion * 100) / 100, v: Math.round(this.vigor * 100) / 100 }; },
  cargaMente(S) { if (S?.P) { this.mente.carga(S); this.presion = S.p || 1; this.vigor = S.v || 1; } },
};
