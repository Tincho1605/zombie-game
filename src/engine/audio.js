// Sonido: voces limitadas por tipo, atenuación por distancia a la cámara y música que crece con el peligro.
import { VOICE_FILES } from '../ui/radio.js'; import { synth } from './synth.js'; import { raw } from './assets.js'; import { biomeAt } from '../game/biomes.js'; import { Ambiente } from './ambiente.js'; import { Canal } from './canal.js'; import { Tacto } from './tacto.js'; import { Mesa } from './mesa.js';
const N = 'brrrt flame rocket launch boom boom_huge pop incoming jet mortar gas z_die growl scream brute_die bite slam thud crumble collapse nest_die man_down engine engine_t crush horn crate build garrison win lose m_base m_tema m_pulso m_asalto m_gloria m_golpe caza rotor prop drone rumble tren_rueda tren_motor tren_pita tren_freno quake sirena nuclear geiger burst dig squelch eject ignite gren golpe cristal puerta imp_tierra imp_metal imp_muro'.split(' ');
const GAIN = { flame: 0.32, rocket: 0.45, boom: 0.8, boom_huge: 1.15, growl: 0.3, z_die: 0.26, bite: 0.28, thud: 0.3, engine: 0.18, engine_t: 0.2, tren_rueda: 0.3, tren_motor: 0.24, tren_pita: 0.4, tren_freno: 0.22, click: 0.3, horn: 0.55, scream: 0.55, collapse: 0.85, whistle: 0.3, crate: 0.5, garrison: 0.55, man_down: 0.5, crush: 0.55, launch: 0.9, jet: 0.6, caza: 1.05, m_golpe: 0.6, rotor: 0.36, prop: 0.26, brrrt: 0.85, gren: 0.42, rumble: 0.6, dig: 0.4, burst: 0.5, squelch: 0.26, arm: 0.45, eject: 0.95, ignite: 1, quake: 1.2, sirena: 0.5, nuclear: 1.5, geiger: 0.3, golpe: 0.5, cristal: 0.6, puerta: 0.4, flare: 0.4, servo: 0.32, crumble: 0.34, slam: 0.42, build: 0.55, drone: 0.12, zumba: 0.24, imp_tierra: 0.24, imp_metal: 0.18, imp_muro: 0.17, rebote: 0.17, casq: 0.08 };
const GAP = { flame: 0.16, boom: 0.09, growl: 1.7, z_die: 0.4, bite: 0.4, thud: 0.3, man_down: 0.5, crush: 0.2, pop: 0.16, rocket: 0.12, garrison: 0.14, crate: 0.12, engine: 0.24, whistle: 0.2, scream: 2.5, rotor: 0.16, prop: 0.3, brrrt: 0.8, rumble: 2.5, dig: 0.3, burst: 0.3, squelch: 0.25, geiger: 1.3, drone: 0.3, gren: 0.07, zumba: 0.2, imp_tierra: 0.13, imp_metal: 0.15, imp_muro: 0.13, rebote: 0.5, casq: 0.2 };
/** Capas de la música: todas duran lo mismo y suenan a la vez; solo cambia cuánto se oye cada una. El principio y el final del archivo repiten el bucle para que el corte no se note. */
const CAPAS = ['m_base', 'm_tema', 'm_pulso', 'm_asalto', 'm_gloria'], COMPAS = [0.12, 24 * 4 * 60 / 92], sube = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const BIG = { boom_huge: 1, nuclear: 1, quake: 1, ignite: 1 }, R0 = Math.random;
// sonidos con varias tomas: se elige una al azar para que la horda no suene repetida
const VAR = { geiger: 3, growl: 8, z_die: 6, boom: 3, scream: 3, bite: 3, squelch: 3, crush: 2, crumble: 3, man_down: 2, thud: 3, dig: 3, cristal: 3, puerta: 2, zumba: 3, imp_tierra: 3, imp_metal: 3, imp_muro: 3, rebote: 3, casq: 3 };
/** Lo que suena seguido (motores, palas, lanzallamas) es un solo bucle que sigue vivo mientras alguien lo pida: [segundos que aguanta sin que lo pidan, arranque]. */
const BUCLE = { rotor: [0.75, 0.16], prop: [2.1, 0.5], drone: [0.75, 0.12], engine: [1, 0.14], engine_t: [1, 0.14], tren_rueda: [0.7, 0.25], tren_motor: [0.7, 0.25], flame: [0.34, 0.05] };
/** Cuánto resuena en el sitio cada golpe grande. */
const RESUENA = { nuclear: 0.9, boom: 0.3, boom_huge: 0.8, collapse: 0.4, crumble: 0.12, slam: 0.25, scream: 0.4, growl: 0.08, burst: 0.2, horn: 0.4, tren_pita: 0.6, jet: 0.25, caza: 0.7, rocket: 0.25, launch: 0.4, mortar: 0.35, gren: 0.25, brute_die: 0.5, nest_die: 0.6, cristal: 0.3, puerta: 0.3, golpe: 0.2, crush: 0.15, z_die: 0.18, pop: 0.3 };
/**
 * Disparos: cada arma tiene varias tomas de cerca (n, n2, n3…) y de lejos (n_l, n_l2…). De cerca manda el estampido seco; con la distancia se apagan los
 * agudos y queda el trueno lejano, que además tarda en llegar. eco: cuánto resuena en el sitio; de: qué suena mientras no haya grabación propia.
 */
const TIRO = {
  rifle: { g: 0.40, t: 4, l: 3, eco: 0.3, gap: 0.048 }, mg: { g: 0.40, t: 4, l: 2, eco: 0.28, gap: 0.055 }, hmg: { g: 0.55, t: 3, l: 2, eco: 0.42, gap: 0.06 }, sniper: { g: 0.72, t: 3, l: 2, eco: 1, gap: 0.05 },
  cannon: { g: 0.60, t: 3, l: 2, eco: 0.6, gap: 0.06 }, tank: { g: 1.25, t: 2, l: 2, eco: 1.1, gap: 0.12, far: 1 }, obus: { g: 1.3, t: 2, l: 0, eco: 1.2, gap: 0.12, far: 1, de: 'tank' }, supp: { g: 0.26, t: 3, l: 0, eco: 0.1, gap: 0.04 }, cram: { g: 0.40, t: 2, l: 0, eco: 0.5, gap: 0.045 },
  ak: { g: 0.40, t: 4, l: 3, eco: 0.32, gap: 0.048, de: 'rifle' }, pkm: { g: 0.40, t: 4, l: 2, eco: 0.3, gap: 0.055, de: 'mg' }, svd: { g: 0.62, t: 3, l: 2, eco: 0.9, gap: 0.05, de: 'sniper' }, dshk: { g: 0.52, t: 3, l: 0, eco: 0.42, gap: 0.06, de: 'hmg' },
};
const TOMAS = Object.entries(TIRO).flatMap(([n, T]) => [...Array.from({ length: T.t }, (_, i) => (i ? n + (i + 1) : n)), ...Array.from({ length: T.l }, (_, i) => `${n}_l${i ? i + 1 : ''}`)]);
/** Cómo resuena cada sitio: [campo abierto, calles]. La nieve y la selva se tragan el eco; la ciudad y los túneles lo devuelven. */
const ECO = { desierto: [1, 0], valle: [0.9, 0.05], nieve: [0.5, 0], selva: [0.42, 0.12], ciudad: [0.25, 1], bajo: [0, 1.5] };
const ALL = [...new Set([...N.flatMap((n) => [n, ...Array.from({ length: (VAR[n] || 1) - 1 }, (_, i) => n + (i + 2))]), ...TOMAS])];
export class Sound {
  constructor() { this.b = {}; this.vol = { master: 1, fx: 1, amb: 1, mus: 1, say: 1 }; try { const g = JSON.parse(localStorage.getItem('hc-vol')) || {}; for (const k in this.vol) if (Number.isFinite(g[k])) this.vol[k] = g[k]; } catch { /* valores de fábrica */ } this.last = {}; this.voices = 0; this.muted = false; try { localStorage.removeItem('hc-mute'); this.muted = localStorage.getItem('hc-sin') === '1'; } catch { /* da igual */ } /* el silencio de antes de la 4.0 ya no tenía botón para quitarlo: se olvida */ this.raw = {}; for (const n of ALL) this.raw[n] = fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); this.menudo = fetch('assets/pasos.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})); const V = fetch('assets/voces.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})); for (const n of VOICE_FILES) this.raw[n] = V.then((o) => (o[n] ? raw(o[n]) : null)); try { if (localStorage.getItem('hc-voces') === '0') { this.vol.say = 0; localStorage.setItem('hc-vol', JSON.stringify(this.vol)); } localStorage.removeItem('hc-voces'); } catch { /* da igual */ } const u = () => this.unlock(); for (const e of ['pointerdown', 'keydown', 'focus']) addEventListener(e, () => (e !== 'focus' || this.c) && u()); setInterval(() => this.vigila(), 1500); }
  /** El sistema puede parar el sonido por su cuenta (al volver de otra ventana, al cambiar de auriculares): si no corre, se reanuda, y si el reloj está clavado, se reabre la salida. */
  vigila() {
    const c = this.c; if (!c || document.hidden) { this.reloj = -1; return; } if (c.state !== 'running') { this.reloj = -1; c.resume().catch(() => {}); return; }
    if (this.reloj === c.currentTime) { this.reloj = -1; c.suspend().then(() => c.resume()).catch(() => {}); } else this.reloj = c.currentTime;
  }
  /** ¿Está apagado del todo? */
  get callado() { return this.muted || !(this.vol.master > 0); }
  async unlock() {
    if (this.c) { if (this.c.state !== 'running' && !document.hidden) this.c.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9 * this.vol.master; const k = c.createDynamicsCompressor(); k.threshold.value = -17; k.knee.value = 12; k.ratio.value = 3; k.attack.value = 0.006; k.release.value = 0.28; const f = this.salida = c.createGain(); f.gain.value = 0.72; this.master.connect(k).connect(f).connect(c.destination); // el compresor del navegador sube el volumen por su cuenta: se deja margen para que nada sature
    this.fx = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.V = Object.fromEntries(['fx', 'amb', 'mus', 'say'].map((k) => { const n = c.createGain(); n.gain.value = this.vol[k]; n.connect(this.master); return [k, n]; })); this.mesa = new Mesa(c, this.fx, this.lp); this.lp.connect(this.V.fx); this.fa = c.createGain(); this.fa.connect(this.V.amb); this.mus = c.createGain(); this.mus.gain.value = 0.5; this.under = c.createGain(); this.mus.connect(this.under).connect(this.V.mus);
    this.hit = c.createGain(); this.hit.connect(this.V.fx); // grandes explosiones: no las apaga el silencio previo
    this.say = c.createGain(); this.say.gain.value = 1; this.say.connect(this.V.say);
    this.eco = ['eco_campo', 'eco_calle'].map(() => { const g = c.createGain(), v = c.createConvolver(), o = c.createGain(); o.gain.value = 0; g.connect(v).connect(o).connect(this.fx); return { g, v, o }; }); this.suena = {}; this.bu = {}; this.amb = new Ambiente(c, this.fa, this.eco); this.tacto = new Tacto(this); const M = this.menudo.then((o) => Promise.all(Object.entries(o).map(async ([n, q]) => { try { this.b[n] = await c.decodeAudioData(raw(q)); } catch { /* sonido no disponible */ } })));
    await Promise.all(ALL.map(async (n) => { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* sonido no disponible */ } })); this.listo = synth(c).then((o) => { for (const k in o) this.b[k] ||= o[k]; this.eco[0].v.buffer = o.eco_campo; this.eco[1].v.buffer = o.eco_calle; }); this.loops = {}; const t0 = this.mus0 = c.currentTime + 0.1; for (const n of CAPAS) { if (!this.b[n]) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; s.loopStart = COMPAS[0]; s.loopEnd = COMPAS[0] + COMPAS[1]; g.gain.value = 0; s.connect(g).connect(this.mus); s.start(t0, COMPAS[0]); this.loops[n] = g; } this.music(this.want || 'menu'); this.paquete(); await M;
    for (const n of VOICE_FILES) { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* voz no disponible */ } }
  }
  /** El canal de radio se monta la primera vez que alguien habla. */
  canal() { return this.rad ||= new Canal(this); }
  /** Reserva el micrófono para una conversación: hasta que acabe, solo la corta algo más importante. */
  reserva(ch) { if (!this.libre(ch.pri)) return false; this.interrumpe(); this.charla = ch; return true; }
  /** ¿Puede hablar alguien con esta importancia? */
  libre(pri) { return !!this.c && this.c.state === 'running' && !this.muted && !!this.vol.say && pri > Math.max(this.cur?.pri ?? -1, this.charla?.pri ?? -1); }
  interrumpe() { const ch = this.charla; this.charla = null; ch?.corta?.(); this.calla(); }
  /** Calla a quien habla. pierde: no suelta el botón, se pierde la señal. */
  calla(pierde) { const q = this.cur, t = this.c?.currentTime; if (!q) return; this.cur = null; q.s.onended = null; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, pierde ? 0.008 : 0.03); q.s.stop(t + 0.15); q.o.corta?.(); if (q.rad) this.rad.corta(pierde); }
  suelta(ch) { if (this.charla !== ch) return; this.charla = null; this.sigue(); }
  sigue() { const q = this.next; this.next = null; if (q && this.c.currentTime - q.t < 5) this.voice(q.n, q.pri, q.o); if (!this.cur && !this.charla) { this.under.gain.setTargetAtTime(1, this.c.currentTime, 0.4); this.amb?.cede(1); this.mesa?.cede(1); } }
  /**
   * Reproduce una frase. Devuelve false si otra igual o más importante tiene la palabra.
   * o.rad: por radio, con ese ruido de fondo (0 a 1); o.ap, o.fondo, o.lado, o.tunel y o.sinto, como en canal.js. o.de: conversación a la que pertenece.
   * o.fin y o.corta: al terminar y si la interrumpen. o.x, o.z: dónde está quien habla; si se le ve de cerca también se le oye en persona.
   */
  voice(n, pri = 1, o = {}) {
    const c = this.c, b = o.b || this.b[n]; if (!c || !b || this.muted || !this.vol.say || c.state !== 'running') return false; const t = c.currentTime;
    if (!(o.de && o.de === this.charla) && (this.cur || this.charla)) { if (!this.libre(pri)) { if (pri >= 3 && !(this.next?.pri > pri)) { this.next = { n, pri, t, o }; return true; } return false; } this.interrumpe(); } else this.calla();
    const s = c.createBufferSource(), g = c.createGain(), rad = o.rad !== undefined; s.buffer = b; let ini = t; if (rad) { ini = this.canal().abre(s, g, b.duration, o); if (o.x !== undefined) this.enPersona(s, o); } else s.connect(g).connect(this.say);
    const me = this.cur = { n, pri, s, g, o, rad, ini, dur: b.duration, hasta: ini + b.duration }; this.under.gain.setTargetAtTime(0.45, t, 0.08); this.amb?.cede(0.5); this.mesa.cede(0.66);
    o.empieza?.(me); s.onended = () => { if (this.cur !== me) return; this.cur = null; if (o.fin) o.fin(); if (!this.cur && !this.charla) this.sigue(); }; s.start(ini); return true;
  }
  /** La voz sin radio, desde el propio soldado, cuando la cámara está encima. */
  enPersona(s, o) { const S = this.s, c = this.c; if (!S) return; const d = Math.hypot(o.x - S.target.x, o.z - S.target.z), k = Math.max(0, 1 - d / 26) * Math.max(0, Math.min(1, (34 - S.zoom) / 18)); if (k < 0.03) return; const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), e = c.createGain(); f.type = 'highpass'; f.frequency.value = 160; g.gain.value = 0.55 * k; if (p.pan) p.pan.value = this.lado(o.x, o.z); e.gain.value = 0.25; s.connect(f).connect(g).connect(p).connect(this.fx); g.connect(e); for (const q of this.eco) e.connect(q.g); }
  /** De -0,8 a 0,8 según a qué lado de la pantalla queda un punto. */
  lado(x, z, m = 0.8) { const S = this.s; return S ? Math.max(-m, Math.min(m, ((x - S.target.x) * S.rx + (z - S.target.z) * S.rz) / (S.zoom * S.aspect) * m)) : 0; }
  /** Dónde está el micrófono abierto: lo que suene cerca se cuela en la transmisión. */
  micro(p) { this.mi = p; }
  /** Volumen de la voz que se oye ahora (0 a 1), para mover la boca de quien habla. */
  get boca() { const q = this.cur; return !q ? 0 : q.rad ? this.rad.nivel() : 0.5; }
  /** Las conversaciones van en un paquete aparte: se baja una vez y cada frase se descomprime cuando toca. */
  paquete() { return this.pq ||= fetch('assets/radio.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((o) => (this.rd = o)); }
  hay(id) { return !!this.rd?.[id]; }
  async frase(id) {
    const o = await this.paquete(), M = this.fr ||= new Map(); if (!o[id] || !this.c) return null; if (M.has(id)) { const p = M.get(id); M.delete(id); M.set(id, p); return p; }
    const p = this.c.decodeAudioData(raw(o[id])).catch(() => null); M.set(id, p); if (M.size > 36) M.delete(M.keys().next().value); return p;
  }
  hush() { this.next = null; if (!this.c) return; this.interrumpe(); this.under?.gain.setTargetAtTime(1, this.c.currentTime, 0.2); this.amb?.cede(1); this.mesa?.cede(1); }
  toggle() { this.muted = !this.callado; try { localStorage.setItem('hc-sin', this.muted ? '1' : '0'); } catch { /* da igual */ } if (!this.muted && !(this.vol.master > 0)) this.setVol('master', 1); this.unlock(); if (this.c) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9 * this.vol.master, this.c.currentTime, 0.05); }
  setVol(k, v) { this.vol[k] = v; if (k === 'master' && v && this.muted) { this.muted = false; try { localStorage.removeItem('hc-sin'); } catch { /* da igual */ } } if (k === 'say' && !v) this.hush(); try { localStorage.setItem('hc-vol', JSON.stringify(this.vol)); } catch { /* da igual */ } if (this.c) (k === 'master' ? this.master : this.V[k]).gain.setTargetAtTime(k === 'master' ? (this.muted ? 0 : 0.9 * v) : v, this.c.currentTime, 0.05); }
  /** Narración larga: devuelve por dónde va y cómo pararla. */
  narrate(n) {
    const o = { at: () => undefined, stop: () => { o.dead = true; o.s?.stop(); this.under?.gain.setTargetAtTime(1, this.c.currentTime, 0.4); } }; (this.raw[n] ||= fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)).then(async (r) => { while (!this.V && !o.dead) await new Promise((f) => setTimeout(f, 60)); if (!r || o.dead) return; this.nb ||= await this.c.decodeAudioData(r.slice(0)); if (o.dead) return; const s = o.s = this.c.createBufferSource(); s.buffer = this.nb; s.connect(this.say); this.under.gain.setTargetAtTime(0.5, this.c.currentTime, 0.3); s.start(); const t0 = this.c.currentTime; o.at = () => (this.c.state === 'running' ? this.c.currentTime - t0 : undefined); }).catch(() => {}); return o;
  }
  /** Instrucciones habladas: voz limpia, sin radio. Solo suena la última que se pide; se apagan en Ajustes. */
  async dice(id, pri = 2.5) {
    this.pide = id; if (this.sinGuia || !id) return; const o = await (this.gq ||= fetch('assets/guia.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))); if (!o[id]) return; for (let i = 0; i < 40 && !this.say; i++) await new Promise((f) => setTimeout(f, 50)); if (!this.c || this.pide !== id) return;
    const b = await ((this.gb ||= {})[id] ||= this.c.decodeAudioData(raw(o[id])).catch(() => null)); if (!b || this.pide !== id) return; if (this.cur?.o.guia) this.calla(); this.voice('g_' + id, pri, { b, guia: true });
  }
  /** Ya no hace falta la instrucción que estuviera sonando. */
  noDigas() { this.pide = null; if (this.cur?.o.guia) this.calla(); }
  suspend(v) { if (this.c) (v ? this.c.suspend() : this.c.resume()); }
  duck(v) { if (this.c) { for (const q of [this.fx, this.fa]) q.gain.setTargetAtTime(v ? 0.1 : 1, this.c.currentTime, 0.08); this.mus.gain.setTargetAtTime(v ? 0.2 : 0.5, this.c.currentTime, 0.2); } }
  /** Silencio de d segundos antes del impacto; después el oído tarda en recuperarse. */
  still(d) { if (!this.c) return; const t = this.c.currentTime; for (const [n, lo, mid, hi] of [[this.fx.gain, 0.05, 0.4, 1], [this.fa.gain, 0.05, 0.4, 1], [this.mus.gain, 0.03, 0.16, 0.5]]) { n.cancelScheduledValues(t); n.setTargetAtTime(lo, t, 0.09); n.setTargetAtTime(mid, t + d, 0.05); n.setTargetAtTime(hi, t + d + 1.6, 0.9); } }
  music(w) { this.want = w; this.silencio = 0; this.capas(w === 'menu' ? [0.95, 1, 0, 0, 0] : [0.95, 0, 0, 0, 0]); }
  /** Lo que se oye alrededor sin que nadie dispare: sitio, hora, tiempo, fuegos y el murmullo de los infectados a la vista. Sin partida (menú) solo pone el sitio. */
  ambienta(g, dt) {
    const S = this.s; if (!this.amb || !S || (this.at0 = (this.at0 || 0) - dt) > 0) return; const paso = 0.5; this.at0 = paso; this.mesa.paso(paso); const T = S.target, B = S.bajo ? 'bajo' : biomeAt(T.x, T.z), A = S.air || {}, E = ECO[B] || ECO.valle, t = this.c.currentTime; this.eco.forEach((e, i) => e.o.gain.setTargetAtTime(E[i], t, 0.6)); if (!g) return this.amb.paso({ b: B, noche: 0, lluvia: A.rain, nieva: A.snow, polvo: A.dust }, paso);
    const R = S.zoom * 1.5 + 8, d = Math.max(g.danger || 0, g.phase === 'tide' ? 0.9 : 0); let n = 0, f = 0, ln = 0, lf = 0; for (const q of g.zeds) { const k = Math.hypot(q.x - T.x, q.z - T.z); if (k < R) { const w = 1 - k / R; n += w; ln += w * this.lado(q.x, q.z); } } ln /= n || 1; n += (g.gentioCerca?.(T.x, T.z, R) || 0) * 0.25;
    for (const e of g.fx?.emit || []) if (e.kind === 'fire') { const k = Math.hypot(e.x - T.x, e.z - T.z) / R; if (k < 1) { const w = (1 - k) * Math.min(2, e.s || 1); f += w; lf += w * this.lado(e.x, e.z); } }
    this.amb.paso({ b: B, noche: g.nk || 0, lluvia: A.rain, nieva: A.snow, polvo: A.dust, techo: false, gente: Math.min(1, (n / 28) ** 0.7), fuego: Math.min(1, f / 5), peligro: Math.min(1, d), alto: Math.max(0, Math.min(1, (S.zoom - 40) / 55)), guerra: !S.bajo, lados: { horda: ln * 0.8, fuego: f ? lf / f : 0 } }, paso);
  }
  /** Volumen de cada capa: base, tema, pulso, asalto y metales. */
  capas(v, tau = 1.4) { if (!this.loops) return; const t = this.c.currentTime; CAPAS.forEach((n, i) => this.loops[n]?.gain.setTargetAtTime(v[i], t, tau)); this.mezcla = v; }
  /** Momentos en los que la música se calla del todo: los segundos antes de que asome la horda y la aproximación a una trinchera. */
  tensa(g, d) { const f = g.nextWave - g.t; return (g.phase === 'war' && !g.rap && f > 0 && f < 7.5 && d < 0.3) || (d < 0.7 && g.squads.some((s) => s.asalto && /humo|granada|acerca/.test(s.asalto.ph))); }
  mood(g, dt) {
    this.ambienta(g, dt); this.mt = (this.mt || 0) - dt; if (this.mt > 0) return; this.mt = 0.6; const T = g.phase === 'tide', d = Math.max(g.danger, T ? 0.9 : 0), now = this.c?.currentTime || 0;
    if (this.tensa(g, d)) { if (!this.silencio) { this.silencio = now; this.capas([0, 0, 0, 0, 0], 0.7); } } else {
      // al romperse el silencio, o si el peligro salta de golpe, entra el golpe de tambores
      if (((this.silencio && d > 0.25) || (d > 0.5 && (this.dAnt ?? 1) < 0.25)) && now - (this.golpeT ?? -99) > 70) { this.golpeT = now; this.play('m_golpe', undefined, undefined, { v: 1 }); } if (d < 0.2 || d > 0.5) this.dAnt = d; this.silencio = 0;
      const vuelta = Math.floor((now - (this.mus0 || 0)) / COMPAS[1]), M = T || d > 0.8, a = sube(d, 0.38, 0.62); this.capas([0.95 - 0.7 * sube(d, 0.1, 0.6), d < 0.12 && vuelta % 3 === 1 ? 0.75 : 0, sube(d, 0.08, 0.3) * (M ? 0.4 : 0.8), a * 0.62, M ? 0.62 : 0], d > (this.dMez || 0) ? 0.9 : 2.6); this.dMez = d;
    }
    if (this.lp) this.lp.frequency.setTargetAtTime(g.scale < 0.6 ? 700 : 20000, this.c.currentTime, g.scale < 0.6 ? 0.05 : 0.5);
  }
  /** Desde dónde se oye: el centro de la vista o, con la cámara libre, la propia cámara. */
  at(s) { const o = this.s ||= { target: { x: 0, z: 0 }, zoom: 20, aspect: 1.78, rx: Math.SQRT1_2, rz: -Math.SQRT1_2 }, q = s.oido || s.target; o.target.x = q.x; o.target.z = q.z; o.zoom = s.per ? 15 : Math.min(95, s.zoom); o.aspect = s.aspect; o.air = s.air; o.bajo = document.body.classList.contains('bajo'); o.per = !!s.per; if (s.per) { const e = s.pc.matrixWorld.elements; o.rx = e[0]; o.rz = e[2]; } else { o.rx = Math.SQRT1_2; o.rz = -Math.SQRT1_2; } }
  /** Toma al azar sin repetir la anterior. */
  toma(k, n) { let i = Math.random() * n | 0; if (n > 1 && i === this.suena['#' + k]) i = (i + 1) % n; this.suena['#' + k] = i; return this.b[i ? k + (i + 1) : k]; }
  /** Un disparo: capa de cerca, capa de lejos y eco del sitio, según lo lejos que esté de quien mira. */
  tiro(n, x, z, o = {}) {
    const c = this.c, T = TIRO[n]; if (!c || this.muted || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < T.gap) return;
    const S = this.s, zoom = S?.zoom || 20; let d = 0, pan = 0; if (x !== undefined && S) { d = Math.hypot(x - S.target.x, z - S.target.z); pan = Math.max(-0.85, Math.min(0.85, ((x - S.target.x) * S.rx + (z - S.target.z) * S.rz) / (zoom * S.aspect) * 0.8)); }
    const R = zoom * (T.far || o.far ? 6 : 3.2) + 46, D = Math.hypot(d, zoom); let g = T.g * 0.8 * (o.v ?? 1) * Math.max(T.far || o.far ? 0.2 : 0, 1 - d / R) ** 1.5 * (1.15 - zoom / 130); if (g < 0.014) return;
    // si hay demasiado ruido a la vez se callan los más flojos y los más viejos del mismo tipo
    const L = this.suena[n] ||= []; while (L.length && L[0].fin < t) L.shift(); if (this.voices > 44 || !(g = this.mesa.dispara(n, g))) return; while (L.length > 5) L.shift().a.gain.setTargetAtTime(0, t, 0.03); for (const v of L) if (!v.baja && v.ini < t) { v.baja = 1; v.a.gain.setTargetAtTime(v.g * 0.22, t, 0.035); } this.last[n] = t; // el disparo nuevo se abre sitio en la cola de los anteriores
    const lejos = Math.max(0, Math.min(1, (D - 16) / 62)), tarda = Math.min(1.6, Math.max(0, D - 14) / 343), k = n + '_l', q = 0.955 + Math.random() * 0.09, base = this.b[n] ? n : T.de || n, tb = TIRO[base] || T, cerca = this.toma(base, Math.max(1, tb.t)), hondo = this.b[k] ? this.toma(k, T.l) : this.b[base + '_l'] ? this.toma(base + '_l', tb.l) : null;
    const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = pan; p.connect(this.fx); const eco = c.createGain(); eco.gain.value = T.eco * (0.35 + 0.65 * lejos) * 0.55; for (const e of this.eco) eco.connect(e.g);
    const pon = (b, amp, corte) => { if (!b || amp < 0.004) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = q * (base !== n ? 0.94 : 1); a.gain.value = amp; if (corte < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; f.Q.value = 0.3; s.connect(f).connect(a); } else s.connect(a); a.connect(p); a.connect(eco); this.voices++; s.onended = () => { this.voices--; a.disconnect(); if (--vivas === 0) { p.disconnect(); eco.disconnect(); } }; vivas++; s.start(t + tarda); L.push({ a, g: amp, ini: t + tarda, fin: t + tarda + b.duration / q }); };
    let vivas = 0; pon(cerca, g * (hondo ? Math.sqrt(1 - lejos * 0.92) : 1 - lejos * 0.35), Math.max(700, 21000 * Math.exp(-Math.max(0, D - 20) / 48))); if (hondo && lejos > 0.12) pon(hondo, g * Math.sqrt(lejos) * 0.95, Math.max(1100, 21000 * Math.exp(-Math.max(0, D - 60) / 120)));
  }
  /** Un motor, unas palas o una llama: un solo bucle por tipo, que se queda con el más cercano y se apaga solo cuando nadie lo pide. */
  motor(n, g, pan, r = 1) {
    const c = this.c, t = c.currentTime, [aguanta, sube] = BUCLE[n]; let q = this.bu[n]; if (!q) { const s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), b = this.b[n], D = Math.round(b.duration - 0.2); s.buffer = b; s.loop = true; s.loopStart = 0.1; s.loopEnd = Math.min(b.duration, 0.1 + D); a.gain.value = 0; s.connect(a).connect(p).connect(this.fx); s.start(0, 0.1 + Math.random() * D * 0.9); q = this.bu[n] = { s, a, p, g: 0, hasta: 0 }; }
    if (t < q.hasta && g < q.g * 0.98) return; q.g = g; q.hasta = t + aguanta; q.a.gain.cancelScheduledValues(t); q.a.gain.setTargetAtTime(g, t, sube); q.a.gain.setTargetAtTime(0, q.hasta, sube * 1.6); q.p.pan?.setTargetAtTime(pan, t, 0.2); q.s.playbackRate.setTargetAtTime(r, t, 0.35);
    clearTimeout(q.k); q.k = setTimeout(() => { if (this.bu[n] === q) { q.s.stop(); q.p.disconnect(); delete this.bu[n]; } }, (aguanta + sube * 12 + 1) * 1000);
  }
  /** Si alguien tiene el botón pulsado, lo que pasa a su lado también sale por la radio; y una gran explosión o un rayo tapan el canal. */
  cuela(n, x, z, o) {
    const C = this.rad; if (!C?.habla || BUCLE[n]) return; if (BIG[n]) return void C.tapa(1, 0.55); if (x === undefined) return; const m = this.mi; if (!m) return; const d = Math.hypot(x - m.x, z - m.z); if (n === 'boom' && d < 45) C.tapa(1 - d / 60, 0.22 + 0.2 * R0()); if (d > 34) return;
    const T = TIRO[n], b = T ? this.toma(this.b[n] ? n : T.de || n, (TIRO[this.b[n] ? n : T.de] || T).t) : VAR[n] ? this.toma(n, VAR[n]) : this.b[n]; C.capta(b, (T ? T.g * 0.55 : (GAIN[n] ?? 0.5) * 0.5) * (o.v ?? 1) * (1 - d / 36) ** 1.3, 0.97 + R0() * 0.06);
  }
  /** Sonido menudo y seco, ya con su volumen: pisadas, ropa, cargadores. */
  breve(n, tomas, g, pan = 0, rate = 1, corte = 0, tarda = 0) { const c = this.c, b = this.toma(n, tomas) || this.b[n]; if (!b || this.voices > 40 || !(g = this.mesa.pasa(n, g, 'paso'))) return; const s = c.createBufferSource(), a = c.createGain(); let q = a; s.buffer = b; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); if (corte) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; f.Q.value = 0.3; q.connect(f); q = f; } if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; q.connect(p); q = p; } q.connect(this.fx); this.voices++; s.onended = () => { this.voices--; q.disconnect(); }; s.start(tarda ? c.currentTime + tarda : 0); }
  play(n, x, z, o = {}) {
    this.cuela(n, x, z, o); if (x !== undefined && (n === 'boom' || BIG[n])) this.alza?.(x, z); if (TIRO[n]) return this.tiro(n, x, z, o);
    const c = this.c; if (!c || !this.b[n] || this.muted || c.state !== 'running') return; const t = c.currentTime, B = BUCLE[n]; if (!B && (t - (this.last[n] || -9) < (GAP[n] || 0.03) || this.voices > 42)) return; let g = (GAIN[n] ?? 0.5) * (o.v ?? 1), pan = 0, D = 0;
    if (x !== undefined && this.s) { const T = this.s.target, d = Math.hypot(x - T.x, z - T.z), R = this.s.zoom * (o.far ? 6 : 2.4) + 22; D = Math.hypot(d, this.s.zoom); g *= Math.max(o.far ? 0.25 : 0, 1 - d / R) ** 1.4 * (1.15 - this.s.zoom / 130); pan = this.lado(x, z); } if (g < 0.014) return; if (B) return this.motor(n, g, pan, o.r); if (!(g = this.mesa.pasa(n, g))) return;
    const big = BIG[n], late = o.now || !(o.far || big) || x === undefined || !this.s ? 0 : Math.hypot(x - this.s.target.x, z - this.s.target.z, this.s.zoom * 3.6) / 343; // el sonido tarda en llegar
    const b = VAR[n] ? this.toma(n, VAR[n]) || this.b[n] : this.b[n], sal = big || o.now ? this.hit : this.fx, corte = big ? 2e4 : 21000 * Math.exp(-Math.max(0, D - 26) / 60); this.last[n] = t; const s = c.createBufferSource(), a = c.createGain(); let q = a; s.buffer = b; s.playbackRate.value = x === undefined ? 1 : 0.92 + Math.random() * 0.16; a.gain.value = g; s.connect(a);
    if (corte < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(900, corte); f.Q.value = 0.3; q.connect(f); q = f; } if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; q.connect(p); q = p; } q.connect(sal); let e = null; if (RESUENA[n] && x !== undefined) { e = c.createGain(); e.gain.value = RESUENA[n] * (0.3 + Math.min(0.7, D / 110)); a.connect(e); for (const k of this.eco) e.connect(k.g); }
    this.voices++; s.onended = () => { this.voices--; q.disconnect(); e?.disconnect(); }; s.start(t + Math.min(2.4, late));
  }
}
