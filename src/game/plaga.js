// La plaga aprende: observa cómo, dónde y a manos de quién mueren los suyos y cambia su manera de atacar en la horda siguiente.
// No mejora sus números: cambia rutas, separación, ángulos, presas y paciencia. Lo que se deja de usar contra ella, lo olvida.
import { rnd } from './azar.js'; import { HQ } from './map.js'; import { HALF, N } from './nav.js';
const hyp = Math.hypot, TAU = Math.PI * 2, H = 8, HN = Math.ceil(HALF * 2 / H), hc = (v) => Math.max(0, Math.min(HN - 1, (v + HALF) / H | 0));
/** Rasgos que puede desarrollar: qué hace en cada nivel y cómo se le responde. */
export const RASGOS = {
  ruta: { name: 'Recuerda el camino', icon: 'move', text: ['Rodea los lugares donde murieron más', 'Da rodeos largos para no pisar una zona de muerte', 'Busca siempre el hueco que no cubres'], util: 'Cambia de sitio tus armas o deja un paso «abierto» que sea una trampa.' },
  dispersa: { name: 'Se dispersa', icon: 'all', text: ['Marchan más separados', 'Llegan en grupos sueltos', 'Se abren en abanico: una bomba mata a pocos'], util: 'La artillería rinde menos: concentra ametralladoras y alambre.' },
  flanco: { name: 'Ataca por el flanco', icon: 'target', text: ['Una parte llega por otro lado', 'Un tercio de la horda te rodea', 'La mitad entra por donde menos esperas'], util: 'Defiende en círculo y guarda una reserva cerca de la base.' },
  finta: { name: 'Hace una finta', icon: 'flag', text: ['Unos pocos corren primero para atraer el fuego', 'El grueso espera a que mires a otro lado', 'Dos oleadas falsas antes de la buena'], util: 'No muevas a todos con el primer contacto. Las bengalas avisan del ataque de verdad.' },
  obstaculo: { name: 'Conoce tus obstáculos', icon: 'close', text: ['Esquiva el alambre que ya ha visto', 'Rodea fosos y alambradas', 'Los corredores saltan el alambre'], util: 'Mueve las trampas, cúbrelas con fuego y deja fosos nuevos sin descubrir.' },
  odio: { name: 'Elige su presa', icon: 'skull', text: ['Va a por quien más mata', 'Ignora a los demás para llegar hasta él', 'Se lanza en masa contra tu mejor arma'], util: 'Protege esa escuadra con sacos o trinchera, o úsala de cebo.' },
  carga: { name: 'Carga bajo el fuego', icon: 'bolt', text: ['Algunos corren al recibir disparos lejanos', 'Muchos aceleran para acortar distancia', 'Casi todos se lanzan a la carrera'], util: 'Frénalos con alambre y trincheras antes de tu línea.' },
  muro: { name: 'Busca el punto débil', icon: 'wall', text: ['Golpea los muros ya dañados', 'Evita los tramos fuertes', 'Se amontona donde el muro cede'], util: 'Repara cuanto antes o deja un tramo débil batido por tus armas.' },
  tunel: { name: 'Cava por debajo', icon: 'dig', text: ['Más infectados salen del suelo', 'Pasan bajo tus defensas', 'Aparecen dentro del perímetro'], util: 'Deja una escuadra móvil dentro de la base.' },
};
const NOM = { rifle: 'los fusileros', mg: 'las ametralladoras', sniper: 'los tiradores', gren: 'los granaderos', flame: 'los lanzallamas', op: 'los operadores', turret: 'las torretas', technical: 'los Humvee', apc: 'los Stryker', bradley: 'los Bradley', tank: 'los Abrams', sap: 'los zapadores', at: 'los Javelin', medic: 'los médicos', cram: 'el C-RAM' };

export const Plaga = {
  initPlaga() { this.memo = {}; this.calor = new Float32Array(HN * HN); this.calN = 0; this.odiado = null; this.olvido = {}; this.vista(); this.plT = 0; this.listen('nest', () => { let n = 0; for (const k in this.memo) if (this.memo[k] > 0) { this.memo[k]--; n++; } if (n) this.emit('toast', 'Sin ese nido, la plaga pierde parte de lo aprendido', 'good'); this.huele(); }); this.listen('scream', () => { this.ola.gritos++; }); },
  vista() { this.ola = { n: 0, exp: 0, campo: 0, lejos: 0, muro: 0, tiros: 0, rumbo: new Float32Array(8), por: {}, gritos: 0, aull: 0 }; },
  nivel(k) { return this.memo[k] || 0; },
  /** Cada muerte de un infectado que atacaba deja rastro: causa, lugar y culpable. */
  testigo(q, s) {
    if (q.d.bandit || !q.hunt) return; const O = this.ola, d = hyp(q.x - HQ.x, q.z - HQ.z); O.n++; if (q.d.scream) O.aull++; if (this.blast) O.exp++; if (q.porCampo) O.campo++; else if (this.campoN && this.nav.campo[this.nav.i(q.x, q.z)]) O.campo += 0.5; if (s && !this.blast) { O.tiros++; if (hyp(s.x - q.x, s.z - q.z) > 19) O.lejos++; O.por[s.type] = (O.por[s.type] || 0) + 1; } if (q.hit?.w || q.hit?.g?.seg) O.muro++; if (d < 130) O.rumbo[((Math.round(Math.atan2(q.x - HQ.x, q.z - HQ.z) / (TAU / 8)) % 8) + 8) % 8]++;
    if (d > 17) { this.calor[hc(q.z) * HN + hc(q.x)] += 1; this.calN++; }
  },
  /** Traduce el recuerdo de las muertes en coste de paso: la corriente de la horda se desvía sola. */
  huele() {
    const P = this.nav.pena, C = this.calor, k = this.nivel('ruta'), o = this.nivel('obstaculo'), V = this.nav, L = this.penas ||= []; V.ver = (V.ver | 0) + 1; for (const i of L) P[i] = 0; L.length = 0; const sube = (i, v) => { if (!v) return; if (!P[i]) L.push(i); P[i] = Math.min(250, Math.max(P[i], v)); };
    if (k) for (let a = 1; a < HN - 1; a++) for (let b = 1; b < HN - 1; b++) { const i = a * HN + b, v = C[i] * 0.5 + (C[i - 1] + C[i + 1] + C[i - HN] + C[i + HN]) * 0.125; if (v < 1.2) continue; const p = Math.min(26 + k * 26, v * (2 + k * 2.4)) | 0; for (let r = a * 4; r < a * 4 + 4; r++) for (let c = b * 4; c < b * 4 + 4; c++) if (r < N && c < N) sube(r * N + c, p); }
    if (o) for (const u of this.unidades) if (u.id === 'alambre' || (u.id === 'foso' && !u.tapa)) for (const i of u.C) sube(i, u.id === 'foso' ? 80 + o * 50 : 25 + o * 35);
    const m = this.nivel('muro'); if (m) for (const w of this.map.walls) if (w.alive && w.hp > w.maxHp * 0.6) { const i = V.i(w.x, w.z), c = Math.cos(w.ry), s = Math.sin(w.ry); for (let t = -2; t <= 2; t += 1) { const j = V.i(w.x + c * t, w.z - s * t); if (V.block[j] === 2) sube(j, 30 + m * 45); } if (V.block[i] === 2) sube(i, 30 + m * 45); }
  },
  /** Entre horda y horda saca conclusiones: como mucho dos lecciones nuevas, y olvida lo que ya no le sirve. */
  aprende() {
    const O = this.ola, w = this.wave; if (O.n < 14 || w < 1) { return null; } const n = O.n, T = Math.max(1, O.tiros), top = Object.entries(O.por).sort((a, b) => b[1] - a[1])[0], rt = O.rumbo.reduce((a, b) => a + b, 0) || 1, foco = Math.max(...O.rumbo) / rt, cierre = (this.zan.size + this.map.walls.filter((q) => q.alive && (q.firm || q.campo)).length * 2 + this.unidades.length) / 60;
    const S = { ruta: 0.45, dispersa: O.exp / n * 1.7, flanco: (foco - 0.34) * 1.9, finta: this.nivel('flanco') >= 2 ? (foco - 0.3) * 1.8 : 0, obstaculo: O.campo / n * 3.2, odio: top && T > 10 ? (top[1] / T - 0.25) * 1.6 : 0, carga: O.lejos / T * 1.1 * (T / n), muro: O.muro / n * 3, tunel: Math.min(0.9, cierre * 0.6) * (w > 3 ? 1 : 0) }, max = 1 + Math.floor(w / 3), nuevo = [], pierde = [];
    // si los aulladores no llegaron a gritar, nadie contó lo que pasó
    const calla = O.aull > 0 && O.gritos === 0, cupo = (calla ? 1 : 2) * (this.diff.horde < 0.8 && w % 2 ? 0 : 1); for (const k in S) if (S[k] < 0.1 && this.nivel(k) && k !== 'ruta') { this.olvido[k] = (this.olvido[k] || 0) + 1; if (this.olvido[k] >= 2) { this.memo[k]--; this.olvido[k] = 0; pierde.push(k); } } else this.olvido[k] = 0;
    for (const [k, v] of Object.entries(S).map(([k, v]) => [k, v / (1 + this.nivel(k) * 0.55) * (0.85 + rnd() * 0.3)]).sort((a, b) => b[1] - a[1])) { if (nuevo.length >= cupo) break; if (v < 0.3 || this.nivel(k) >= Math.min(3, max)) continue; this.memo[k] = this.nivel(k) + 1; nuevo.push(k); }
    if (top && this.nivel('odio')) this.odiado = top[0]; for (let i = 0; i < this.calor.length; i++) if (this.calor[i]) { this.calor[i] *= 0.62; if (this.calor[i] < 0.3) this.calor[i] = 0; } this.huele(); this.vista(); const R = { w, nuevo, pierde, calla, odiado: nuevo.includes('odio') ? NOM[this.odiado] || 'tu mejor escuadra' : null }; if (nuevo.length || pierde.length) this.emit('aprende', R); return R;
  },
  lema(k) { const n = this.nivel(k); return RASGOS[k].text[Math.max(0, Math.min(2, n - 1))]; },
  /** Por dónde y cuándo entra cada grupo de la horda según lo aprendido. */
  entrada(X, Z, i, tot, size) {
    const f = this.nivel('flanco'), g = this.nivel('finta'), d = this.nivel('dispersa'), out = { x: X, z: Z, t: i * 2.2 * (1 + d * 0.25), r: 9 + d * 5, corre: false }; if (g && tot > 2) { if (i < g) { out.corre = true; out.n = Math.max(3, size * 0.35); return out; } out.t += 9 + g * 4; }
    if (f && ((i * 7 + this.wave) % 10) / 10 < [0, 0.2, 0.34, 0.5][f]) { const D = hyp(X - HQ.x, Z - HQ.z), a0 = Math.atan2(X - HQ.x, Z - HQ.z); for (let k = 0; k < 8; k++) { const a = a0 + (k & 1 ? -1 : 1) * (1.1 + rnd() * 1.1), p = this.nav.free(HQ.x + Math.sin(a) * D, HQ.z + Math.cos(a) * D, 16); if (this.nav.inside(p[0], p[1]) && this.nav.siege[this.nav.i(p[0], p[1])] < 4000) { out.x = p[0]; out.z = p[1]; out.flanco = true; out.t += 4; break; } } } return out;
  },
  /** Cuánto le importa esta presa: por debajo de 1 la prefiere. */
  odia(s) { return this.odiado && s.type === this.odiado ? 1 - 0.17 * this.nivel('odio') : 1; },
  /** Un disparo lejano hace que se lance a la carrera. */
  acosa(q, s) { const k = this.nivel('carga'); if (k && !q.d.heavy && !q.crawl && !(q.rage > 0) && s && hyp(s.x - q.x, s.z - q.z) > 17 && rnd() < 0.09 * k) q.rage = 1.6 + k * 0.5; },
  stepPlaga(dt) { this.plT -= dt; if (this.plT > 0) return; this.plT = 7; if (this.nivel('ruta') || this.nivel('obstaculo') || this.nivel('muro')) this.huele(); },
  guardaPlaga() { const c = []; this.calor.forEach((v, i) => { if (v >= 0.8) c.push([i, Math.round(v * 10) / 10]); }); return { m: this.memo, o: this.odiado, f: this.olvido, c }; },
  cargaPlaga(S) { if (!S) return; this.memo = { ...S.m }; this.odiado = S.o || null; this.olvido = { ...S.f }; for (const [i, v] of S.c || []) this.calor[i] = v; this.huele(); },
};
