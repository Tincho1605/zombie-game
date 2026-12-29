// Reto de la semana: Partida rápida con dos reglas raras que cambian cada lunes, iguales para todo el mundo. Los lados por los que viene la horda y las cartas que salen
// también son los mismos, así que la marca se puede comparar. Aquí están las reglas y la cuenta de puntos; la pantalla, en «ui/modo_reto.js».
import * as azar from './azar.js'; import { Game } from './game.js'; import { Rapida } from './rapida.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
/** Número de semana (empiezan el lunes a las 00:00, hora universal). */
export const semana = (t = Date.now()) => Math.floor((t / 864e5 + 3) / 7);
export const faltan = (t = Date.now()) => ((semana(t) + 1) * 7 - 3) * 864e5 - t;
/** c: qué tocan; dos reglas de la misma semana nunca tocan lo mismo. */
export const REGLAS = [
  { id: 'carrera', c: 'z', n: 'Todos corren', t: 'Solo vienen corredores', i: 'bolt' }, { id: 'brutos', c: 'z', n: 'Tierra de gigantes', t: 'El triple de brutos', i: 'skull' },
  { id: 'enjambre', c: 'n', n: 'Enjambre', t: 'El doble de infectados, la mitad de duros', i: 'target' }, { id: 'duros', c: 'n', n: 'Pocos y duros', t: 'La mitad, pero aguantan el triple', i: 'shield' },
  { id: 'sintanque', c: 't', n: 'A pie', t: 'Sin humvees, tanques ni helicópteros', i: 'person' }, { id: 'sintorre', c: 't', n: 'Sin torretas', t: 'No se pueden plantar', i: 'turret' },
  { id: 'pobre', c: 'd', n: 'Bolsillos vacíos', t: 'Todo cuesta un 40 % más', i: 'coin' }, { id: 'rico', c: 'd', n: 'Vacas gordas', t: 'Todo a mitad de precio, hordas un 40 % mayores', i: 'coin' },
  { id: 'cristal', c: 'b', n: 'Base de cristal', t: 'La base tiene un tercio de vida', i: 'hq' }, { id: 'silencio', c: 'a', n: 'Sin apoyo', t: 'Ni morteros, ni bombardeo, ni misil', i: 'mortar' },
];
const dado = (n) => { let a = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };
export const reglas = (w) => { const d = dado(w * 7919 + 13); for (let i = 0; i < 6; i++) d(); const a = REGLAS[d() * REGLAS.length | 0], L = REGLAS.filter((q) => q.c !== a.c); return [a, L[d() * L.length | 0]]; };
/** Mismo azar para todos en lo que decide la partida. */
const igual = (g, k, f) => azar.paso(true, () => { const a = azar.semilla(); azar.siembra(g.reto.w * 7919 + g.wave * 131 + k); try { return f(); } finally { azar.siembra(a); } });
const Reto = {
  hay(id) { return this.reto.R.some((r) => r.id === id); },
  elige() { igual(this, 1, () => Rapida.elige.call(this)); }, offer(n) { return igual(this, 2, () => Rapida.offer.call(this, n)); },
  mix() { return this.hay('carrera') ? ['runner'] : Rapida.mix.call(this); },
  spawnPack(x, z, n, r, o = {}) { const k = this.hay('enjambre') ? 2 : this.hay('duros') ? 0.5 : this.hay('rico') ? 1.4 : 1; return Game.prototype.spawnPack.call(this, x, z, Math.max(1, Math.round(n * k)), r, this.hay('carrera') ? { ...o, mix: ['runner'] } : o); },
  zed(t, x, z, h) { const q = Rapida.zed.call(this, t, x, z, h); if (!q) return q; const k = this.hay('enjambre') ? 0.5 : this.hay('duros') ? 3 : 1; q.hp = q.max *= k; if (t === 'brute' && this.hay('brutos') && !this.reto.copia) { this.reto.copia = true; for (let i = 0; i < 2; i++) this.zed(t, x + 3 - i * 6, z + 3, h); this.reto.copia = false; } return q; },
  cost(t) { return Math.round(Rapida.cost.call(this, t) * (this.hay('pobre') ? 1.4 : this.hay('rico') ? 0.5 : 1) / 5) * 5; },
  vetada(t) { return (this.hay('sintanque') && /technical|tank|apache/.test(t)) || (this.hay('sintorre') && t === 'turret'); },
  abierta(t) { if (this.vetada(t)) return false; return Rapida.abierta.call(this, t); },
  espera(id) { return this.hay('silencio') ? 1 : Rapida.espera.call(this, id); }, power(id, x, z) { return this.hay('silencio') ? false : Rapida.power.call(this, id, x, z); }, misil(x, z) { return this.hay('silencio') ? false : Rapida.misil.call(this, x, z); },
};
/** Pone las reglas del reto sobre una Partida rápida ya montada. */
export function reta(g, w = semana()) { g.reto = { w, R: reglas(w) }; g.modo = 'reto'; Object.defineProperties(g, Object.getOwnPropertyDescriptors(Reto)); if (g.hay('cristal')) g.hq.hp = g.hq.maxHp = g.hq.maxHp / 3; g.elige(); g.forma(true); return g; }
/** Puntos: mil por horda superada, uno por baja, y si se gana, por la base que queda y por el tiempo. */
export const puntos = (g, win) => Math.round((win ? 10 : Math.max(0, g.wave - 1)) * 1000 + Math.min(9000, g.stats.kills) + (win ? 3000 * cl(g.hq.hp / g.hq.maxHp, 0, 1) + cl(900 - g.t, 0, 600) * 5 : 0));
export const TOPE = 25000;
