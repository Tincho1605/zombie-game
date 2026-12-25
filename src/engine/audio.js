// Sonido: voces limitadas por tipo, atenuación por distancia a la cámara y música que crece con el peligro.
import { VOICE_FILES } from '../ui/radio.js'; import { synth } from './synth.js'; import { raw } from './assets.js'; import { biomeAt } from '../game/biomes.js';
const N = 'brrrt flame rocket launch boom boom_huge pop incoming jet mortar gas z_die growl scream brute_die bite slam thud crumble collapse nest_die man_down engine crush horn crate build garrison win lose m_calm m_battle wind horde'.split(' ');
const GAIN = { flame: 0.32, rocket: 0.6, boom: 0.85, boom_huge: 1.5, growl: 0.4, z_die: 0.35, bite: 0.4, thud: 0.4, engine: 0.3, click: 0.3, horn: 0.8, scream: 0.8, collapse: 1, whistle: 0.42, timbre: 0.4, crate: 0.5, garrison: 0.55, man_down: 0.5, crush: 0.6, launch: 1.1, jet: 0.9, rotor: 0.62, prop: 0.45, brrrt: 1.15, gren: 0.5, rumble: 0.9, dig: 0.55, burst: 0.75, squelch: 0.4, arm: 0.45, eject: 0.95, ignite: 1.25, quake: 1.35, swing: 0.3, golpe: 0.6, chop: 0.55, toc: 0.55, martillo: 0.45, cristal: 0.6, puerta: 0.4, hurga: 0.4, latido: 0.7, flare: 0.4, servo: 0.32, crumble: 0.32, slam: 0.42, build: 0.8, drone: 0.2, llueve: 0.22, zumba: 0.34, imp_tierra: 0.22, imp_metal: 0.26, imp_muro: 0.24, rebote: 0.24, casq: 0.10 };
const GAP = { flame: 0.16, boom: 0.05, growl: 0.5, z_die: 0.18, bite: 0.14, thud: 0.12, man_down: 0.2, crush: 0.06, pop: 0.08, rocket: 0.07, garrison: 0.14, crate: 0.12, engine: 0.24, whistle: 0.2, scream: 0.8, rotor: 0.16, prop: 0.3, brrrt: 0.5, rumble: 0.7, dig: 0.1, burst: 0.12, squelch: 0.07, drone: 0.3, gren: 0.07, toc: 0.1, llueve: 2.5, latido: 0.7, zumba: 0.07, imp_tierra: 0.05, imp_metal: 0.06, imp_muro: 0.05, rebote: 0.22, casq: 0.07 };
const BIG = { boom_huge: 1, quake: 1, ignite: 1 };
// sonidos con varias tomas: se elige una al azar para que la horda no suene repetida
const VAR = { growl: 4, z_die: 2, boom: 3, scream: 2, zumba: 3, imp_tierra: 3, imp_metal: 3, imp_muro: 3, rebote: 3, casq: 3 };
/**
 * Disparos: cada arma tiene varias tomas de cerca (n, n2, n3…) y de lejos (n_l, n_l2…). De cerca manda el estampido seco; con la distancia se apagan los
 * agudos y queda el trueno lejano, que además tarda en llegar. eco: cuánto resuena en el sitio; de: qué suena mientras no haya grabación propia.
 */
const TIRO = {
  rifle: { g: 0.40, t: 4, l: 3, eco: 0.3, gap: 0.048 }, mg: { g: 0.40, t: 4, l: 2, eco: 0.28, gap: 0.055 }, hmg: { g: 0.55, t: 3, l: 2, eco: 0.42, gap: 0.06 }, sniper: { g: 0.72, t: 3, l: 2, eco: 1, gap: 0.05 },
  cannon: { g: 0.60, t: 3, l: 2, eco: 0.6, gap: 0.06 }, tank: { g: 1.25, t: 2, l: 2, eco: 1.1, gap: 0.12, far: 1 }, obus: { g: 1.3, t: 2, l: 0, eco: 1.2, gap: 0.12, far: 1, de: 'tank' }, supp: { g: 0.26, t: 3, l: 0, eco: 0.1, gap: 0.04 }, cram: { g: 0.40, t: 2, l: 0, eco: 0.5, gap: 0.045 },
  ak: { g: 0.40, t: 4, l: 3, eco: 0.32, gap: 0.048, de: 'rifle' }, pkm: { g: 0.40, t: 4, l: 2, eco: 0.3, gap: 0.055, de: 'mg' }, svd: { g: 0.62, t: 3, l: 2, eco: 0.9, gap: 0.05, de: 'sniper' }, dshk: { g: 0.52, t: 3, l: 0, eco: 0.42, gap: 0.06, de: 'hmg' },
  pistola: { g: 0.48, t: 4, l: 2, eco: 0.5, gap: 0.03, de: 'rifle' }, revolver: { g: 0.55, t: 3, l: 2, eco: 0.7, gap: 0.03, de: 'sniper' }, escopeta: { g: 0.66, t: 3, l: 2, eco: 0.8, gap: 0.03, de: 'cannon' }, caza: { g: 0.66, t: 4, l: 2, eco: 0.95, gap: 0.03, de: 'sniper' },
};
const TOMAS = Object.entries(TIRO).flatMap(([n, T]) => [...Array.from({ length: T.t }, (_, i) => (i ? n + (i + 1) : n)), ...Array.from({ length: T.l }, (_, i) => `${n}_l${i ? i + 1 : ''}`)]);
/** Cómo resuena cada sitio: [campo abierto, calles]. La nieve y la selva se tragan el eco; la ciudad y los túneles lo devuelven. */
const ECO = { desierto: [1, 0], valle: [0.9, 0.05], nieve: [0.5, 0], selva: [0.42, 0.12], ciudad: [0.25, 1], bajo: [0, 1.5] };
const ALL = [...new Set([...N.flatMap((n) => [n, ...Array.from({ length: (VAR[n] || 1) - 1 }, (_, i) => n + (i + 2))]), ...TOMAS])];
/** El viento de cada sitio: [fuerza, brillo en Hz]. En la nieve silba, en la selva solo mueve hojas y entre edificios se vuelve hueco. */
const VIENTO = { desierto: [0.15, 1500], valle: [0.12, 2600], nieve: [0.24, 1900], selva: [0.10, 4200], ciudad: [0.14, 700], bajo: [0.02, 300] };
export class Sound {
  constructor() { this.b = {}; this.vol = { master: 1, fx: 1, mus: 1, say: 1 }; try { Object.assign(this.vol, JSON.parse(localStorage.getItem('hc-vol'))); } catch { /* valores de fábrica */ } this.last = {}; this.voices = 0; try { this.muted = localStorage.getItem('hc-mute') === '1'; } catch { this.muted = false; } this.raw = {}; for (const n of ALL) this.raw[n] = fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); const V = fetch('assets/voces.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})); for (const n of VOICE_FILES) this.raw[n] = V.then((o) => (o[n] ? raw(o[n]) : null)); try { if (localStorage.getItem('hc-voces') === '0') { this.vol.say = 0; localStorage.setItem('hc-vol', JSON.stringify(this.vol)); } localStorage.removeItem('hc-voces'); } catch { /* da igual */ } const u = () => this.unlock(); addEventListener('pointerdown', u); addEventListener('keydown', u); }
  async unlock() {
    if (this.c) { if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9 * this.vol.master; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.2; this.master.connect(k).connect(c.destination);
    this.fx = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.V = Object.fromEntries(['fx', 'mus', 'say'].map((k) => { const n = c.createGain(); n.gain.value = this.vol[k]; n.connect(this.master); return [k, n]; })); this.fx.connect(this.lp).connect(this.V.fx); this.mus = c.createGain(); this.mus.gain.value = 0.5; this.under = c.createGain(); this.mus.connect(this.under).connect(this.V.mus);
    this.hit = c.createGain(); this.hit.connect(this.V.fx); // grandes explosiones: no las apaga el silencio previo
    this.say = c.createGain(); this.say.gain.value = 1.15; this.say.connect(this.V.say);
    this.eco = ['eco_campo', 'eco_calle'].map(() => { const g = c.createGain(), v = c.createConvolver(), o = c.createGain(); o.gain.value = 0; g.connect(v).connect(o).connect(this.fx); return { g, v, o }; }); this.suena = {};
    await Promise.all(ALL.map(async (n) => { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* sonido no disponible */ } })); this.listo = synth(c).then((o) => { for (const k in o) this.b[k] ||= o[k]; this.eco[0].v.buffer = o.eco_campo; this.eco[1].v.buffer = o.eco_calle; }); this.loops = {}; for (const n of ['m_calm', 'm_battle', 'wind', 'horde']) { if (!this.b[n]) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; g.gain.value = 0; if (n === 'wind') { const f = this.vf = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; s.connect(g).connect(f).connect(this.fx); } else s.connect(g).connect(n === 'horde' ? this.fx : this.mus); s.start(); this.loops[n] = g; } this.music(this.want || 'menu'); this.paquete();
    for (const n of VOICE_FILES) { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* voz no disponible */ } }
  }
  /**
   * Canal de radio: el altavoz de un walkie no da graves ni agudos, satura y arrastra el siseo del aire. Abre y cierra con un soplido, sin pitidos.
   * ruido (0 a 1): lo mala que es la señal.
   */
  canal() {
    if (this.rad) return this.rad; const c = this.c, F = (type, f, Q = 0.7, g = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.gain.value = g; return b; }, R = { in: c.createGain(), sis: c.createGain(), sal: c.createGain() };
    const sat = c.createWaveShaper(), K = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; K[i] = Math.tanh(3.1 * x + 0.12) - Math.tanh(0.12); } sat.curve = K; sat.oversample = '2x'; R.in.gain.value = 1.5;
    [R.in, F('highpass', 360), F('highpass', 330), F('peaking', 1750, 0.9, 7), sat, F('lowpass', 3000, 0.8), F('lowpass', 3500), R.sal].reduce((q, s) => (q.connect(s), s)); R.sal.gain.value = 0.62; R.sal.connect(this.say);
    // siseo con chasquidos sueltos, en bucle; solo se abre mientras alguien tiene el botón pulsado
    const n = c.sampleRate * 3 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let g = 0; for (let i = 0; i < n; i++) { if (Math.random() < 7 / c.sampleRate) g = 1.2 + Math.random() * 1.6; g *= Math.exp(-900 / c.sampleRate); d[i] = (Math.random() * 2 - 1) * (0.32 + g); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; R.sis.gain.value = 0; [s, F('highpass', 700), F('peaking', 2100, 0.8, 6), F('lowpass', 3600), R.sis].reduce((q, x) => (q.connect(x), x)); R.sis.connect(this.say); s.start(); return this.rad = R;
  }
  /** Reserva el micrófono para una conversación: hasta que acabe, solo la corta algo más importante. */
  reserva(ch) { if (!this.libre(ch.pri)) return false; this.interrumpe(); this.charla = ch; return true; }
  /** ¿Puede hablar alguien con esta importancia? */
  libre(pri) { return !!this.c && this.c.state === 'running' && !this.muted && !!this.vol.say && pri > Math.max(this.cur?.pri ?? -1, this.charla?.pri ?? -1); }
  interrumpe() { const ch = this.charla; this.charla = null; ch?.corta?.(); this.calla(); }
  calla() { const q = this.cur, t = this.c?.currentTime; if (!q) return; this.cur = null; q.s.onended = null; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, 0.03); q.s.stop(t + 0.15); q.o.corta?.(); if (q.rad) this.cierra(t); }
  /** Suelta el botón: soplido corto y silencio. */
  cierra(t) { const g = this.rad.sis.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.30, t); g.setValueAtTime(0.30, t + 0.07); g.linearRampToValueAtTime(0, t + 0.13); }
  suelta(ch) { if (this.charla !== ch) return; this.charla = null; this.sigue(); }
  sigue() { const q = this.next; this.next = null; if (q && this.c.currentTime - q.t < 5) this.voice(q.n, q.pri, q.o); if (!this.cur && !this.charla) this.under.gain.setTargetAtTime(1, this.c.currentTime, 0.4); }
  /**
   * Reproduce una frase. Devuelve false si otra igual o más importante tiene la palabra.
   * o.rad: por radio, con ese ruido de fondo (0 a 1). o.de: conversación a la que pertenece. o.fin y o.corta: al terminar y si la interrumpen.
   */
  voice(n, pri = 1, o = {}) {
    const c = this.c, b = o.b || this.b[n]; if (!c || !b || this.muted || !this.vol.say || c.state !== 'running') return false; const t = c.currentTime;
    if (!(o.de && o.de === this.charla) && (this.cur || this.charla)) { if (!this.libre(pri)) { if (pri >= 3 && !(this.next?.pri > pri)) { this.next = { n, pri, t, o }; return true; } return false; } this.interrumpe(); } else this.calla();
    const s = c.createBufferSource(), g = c.createGain(), rad = o.rad !== undefined; s.buffer = b; let ini = t; if (rad) {
      const R = this.canal(), k = Math.min(1, o.rad), sg = R.sis.gain, D = b.duration; ini = t + 0.1; s.connect(g).connect(R.in); sg.cancelScheduledValues(t); sg.setValueAtTime(0.26, t); sg.linearRampToValueAtTime(0.02 + 0.13 * k, t + 0.12); sg.setValueAtTime(0.02 + 0.13 * k, ini + D); sg.linearRampToValueAtTime(0.30, ini + D + 0.02); sg.setValueAtTime(0.30, ini + D + 0.09); sg.linearRampToValueAtTime(0, ini + D + 0.15);
      // con mala señal la voz se entrecorta y el siseo sube en su lugar
      if (k > 0.45) for (let x = 0.5 + Math.random() * 0.5; x < D - 0.35; x += 0.7 + Math.random() * 1.5) { const w = 0.03 + Math.random() * 0.07 * k, a = ini + x; g.gain.setValueAtTime(1, a); g.gain.setValueAtTime(0.12, a + 0.004); g.gain.setValueAtTime(1, a + w); sg.setValueAtTime(0.22, a); sg.setValueAtTime(0.02 + 0.13 * k, a + w); }
    } else s.connect(g).connect(this.say);
    const me = this.cur = { n, pri, s, g, o, rad, hasta: ini + b.duration }; this.under.gain.setTargetAtTime(0.45, t, 0.08);
    s.onended = () => { if (this.cur !== me) return; this.cur = null; if (o.fin) o.fin(); if (!this.cur && !this.charla) this.sigue(); }; s.start(ini); return true;
  }
  /** Las conversaciones van en un paquete aparte: se baja una vez y cada frase se descomprime cuando toca. */
  paquete() { return this.pq ||= fetch('assets/radio.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((o) => (this.rd = o)); }
  hay(id) { return !!this.rd?.[id]; }
  async frase(id) {
    const o = await this.paquete(), M = this.fr ||= new Map(); if (!o[id] || !this.c) return null; if (M.has(id)) { const p = M.get(id); M.delete(id); M.set(id, p); return p; }
    const p = this.c.decodeAudioData(raw(o[id])).catch(() => null); M.set(id, p); if (M.size > 36) M.delete(M.keys().next().value); return p;
  }
  hush() { this.next = null; if (!this.c) return; this.interrumpe(); this.under?.gain.setTargetAtTime(1, this.c.currentTime, 0.2); }
  toggle() { this.muted = !this.muted; try { localStorage.setItem('hc-mute', this.muted ? '1' : '0'); } catch { /* da igual */ } this.unlock(); if (this.c) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9 * this.vol.master, this.c.currentTime, 0.05); }
  setVol(k, v) { this.vol[k] = v; if (k === 'say' && !v) this.hush(); try { localStorage.setItem('hc-vol', JSON.stringify(this.vol)); } catch { /* da igual */ } if (this.c) (k === 'master' ? this.master : this.V[k]).gain.setTargetAtTime(k === 'master' ? (this.muted ? 0 : 0.9 * v) : v, this.c.currentTime, 0.05); }
  /** Narración larga: devuelve por dónde va y cómo pararla. */
  narrate(n) {
    const o = { at: () => undefined, stop: () => { o.dead = true; o.s?.stop(); this.under?.gain.setTargetAtTime(1, this.c.currentTime, 0.4); } }; (this.raw[n] ||= fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)).then(async (r) => { while (!this.V && !o.dead) await new Promise((f) => setTimeout(f, 60)); if (!r || o.dead) return; this.nb ||= await this.c.decodeAudioData(r.slice(0)); if (o.dead) return; const s = o.s = this.c.createBufferSource(); s.buffer = this.nb; s.connect(this.say); this.under.gain.setTargetAtTime(0.5, this.c.currentTime, 0.3); s.start(); const t0 = this.c.currentTime; o.at = () => (this.c.state === 'running' ? this.c.currentTime - t0 : undefined); }).catch(() => {}); return o;
  }
  suspend(v) { if (this.c) (v ? this.c.suspend() : this.c.resume()); }
  duck(v) { if (this.c) { this.fx.gain.setTargetAtTime(v ? 0.1 : 1, this.c.currentTime, 0.08); this.mus.gain.setTargetAtTime(v ? 0.2 : 0.5, this.c.currentTime, 0.2); } }
  /** Silencio de d segundos antes del impacto; después el oído tarda en recuperarse. */
  still(d) { if (!this.c) return; const t = this.c.currentTime; for (const [n, lo, mid, hi] of [[this.fx.gain, 0.05, 0.4, 1], [this.mus.gain, 0.03, 0.16, 0.5]]) { n.cancelScheduledValues(t); n.setTargetAtTime(lo, t, 0.09); n.setTargetAtTime(mid, t + d, 0.05); n.setTargetAtTime(hi, t + d + 1.6, 0.9); } }
  music(w) { this.want = w; this.crowd(0); if (this.loops) this.viento('desierto', 0); this.level(w === 'menu' ? 0.9 : 0.75, 0); }
  /** Murmullo de fondo según los infectados que hay a la vista (0 a 1). */
  crowd(v) { if (this.loops?.horde) this.loops.horde.gain.setTargetAtTime(v * 0.42, this.c.currentTime, 0.7); }
  /** Viento del sitio; las tormentas lo levantan y desde muy arriba se oye más. */
  viento(b, tormenta = 0) { const [g, f] = VIENTO[b] || VIENTO.valle, t = this.c.currentTime, alto = this.s ? Math.max(0, this.s.zoom - 40) / 200 : 0; this.loops?.wind?.gain.setTargetAtTime(g * (1 + alto) + tormenta * 0.5, t, 1.2); this.vf?.frequency.setTargetAtTime(f + tormenta * 2600, t, 1.2); }
  level(a, b) { if (!this.loops) return; const t = this.c.currentTime; this.loops.m_calm?.gain.setTargetAtTime(a, t, 1.2); this.loops.m_battle?.gain.setTargetAtTime(b, t, 1); }
  mood(g, dt) { this.mt = (this.mt || 0) - dt; if (this.mt > 0) return; this.mt = 0.6; if (this.eco && this.s) { const E = ECO[biomeAt(this.s.target.x, this.s.target.z)] || ECO.valle; this.eco.forEach((e, i) => e.o.gain.setTargetAtTime(E[i], this.c.currentTime, 0.6)); const B = biomeAt(this.s.target.x, this.s.target.z); this.viento(B, g.vida ? (g.vida.llueve > 0 ? 0.25 : 0) : B === 'desierto' ? g.storm || 0 : 0); } const d = Math.max(g.danger, g.phase === 'tide' ? 0.9 : 0); this.level(0.75 * (1 - d * 0.7), Math.min(0.85, d * 1.5)); if (this.s) { const T = this.s.target, R = this.s.zoom * 1.5 + 8; let n = 0; for (const q of g.zeds) { const k = Math.hypot(q.x - T.x, q.z - T.z); if (k < R) n += 1 - k / R; } n += (g.gentioCerca?.(T.x, T.z, R) || 0) * 0.25; this.crowd(Math.min(1, (n / 28) ** 0.7)); } if (this.lp) this.lp.frequency.setTargetAtTime(g.scale < 0.6 ? 700 : 20000, this.c.currentTime, g.scale < 0.6 ? 0.05 : 0.5); }
  /** Desde dónde se oye: el centro de la vista o, con la cámara libre, la propia cámara. */
  at(s) { const o = this.s ||= { target: { x: 0, z: 0 }, zoom: 20, aspect: 1.78, rx: Math.SQRT1_2, rz: -Math.SQRT1_2 }, q = s.oido || s.target; o.target.x = q.x; o.target.z = q.z; o.zoom = s.per ? 15 : Math.min(95, s.zoom); o.aspect = s.aspect; if (s.per) { const e = s.pc.matrixWorld.elements; o.rx = e[0]; o.rz = e[2]; } else { o.rx = Math.SQRT1_2; o.rz = -Math.SQRT1_2; } }
  /** Toma al azar sin repetir la anterior. */
  toma(k, n) { let i = Math.random() * n | 0; if (n > 1 && i === this.suena['#' + k]) i = (i + 1) % n; this.suena['#' + k] = i; return this.b[i ? k + (i + 1) : k]; }
  /** Un disparo: capa de cerca, capa de lejos y eco del sitio, según lo lejos que esté de quien mira. */
  tiro(n, x, z, o = {}) {
    const c = this.c, T = TIRO[n]; if (!c || this.muted || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < T.gap) return;
    const S = this.s, zoom = S?.zoom || 20; let d = 0, pan = 0; if (x !== undefined && S) { d = Math.hypot(x - S.target.x, z - S.target.z); pan = Math.max(-0.85, Math.min(0.85, ((x - S.target.x) * S.rx + (z - S.target.z) * S.rz) / (zoom * S.aspect) * 0.8)); }
    const R = zoom * (T.far || o.far ? 6 : 3.2) + 46, D = Math.hypot(d, zoom), g = T.g * (o.v ?? 1) * Math.max(T.far || o.far ? 0.2 : 0, 1 - d / R) ** 1.5 * (1.15 - zoom / 130); if (g < 0.01) return;
    // si hay demasiado ruido a la vez se callan los más flojos y los más viejos del mismo tipo
    const L = this.suena[n] ||= []; while (L.length && L[0].fin < t) L.shift(); if (this.voices > 80 || (this.voices > 60 && g < 0.2)) return; while (L.length > 9) L.shift().a.gain.setTargetAtTime(0, t, 0.03); for (const v of L) if (!v.baja && v.ini < t) { v.baja = 1; v.a.gain.setTargetAtTime(v.g * 0.22, t, 0.035); } this.last[n] = t; // el disparo nuevo se abre sitio en la cola de los anteriores
    const lejos = Math.max(0, Math.min(1, (D - 16) / 62)), tarda = Math.min(1.6, Math.max(0, D - 14) / 343), k = n + '_l', q = 0.955 + Math.random() * 0.09, base = this.b[n] ? n : T.de || n, tb = TIRO[base] || T, cerca = this.toma(base, Math.max(1, tb.t)), hondo = this.b[k] ? this.toma(k, T.l) : this.b[base + '_l'] ? this.toma(base + '_l', tb.l) : null;
    const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = pan; p.connect(this.fx); const eco = c.createGain(); eco.gain.value = T.eco * (0.35 + 0.65 * lejos) * 0.55; for (const e of this.eco) eco.connect(e.g);
    const pon = (b, amp, corte) => { if (!b || amp < 0.004) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = q * (base !== n ? 0.94 : 1); a.gain.value = amp; if (corte < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; f.Q.value = 0.3; s.connect(f).connect(a); } else s.connect(a); a.connect(p); a.connect(eco); this.voices++; s.onended = () => { this.voices--; a.disconnect(); if (--vivas === 0) { p.disconnect(); eco.disconnect(); } }; vivas++; s.start(t + tarda); L.push({ a, g: amp, ini: t + tarda, fin: t + tarda + b.duration / q }); };
    let vivas = 0; pon(cerca, g * (hondo ? Math.sqrt(1 - lejos * 0.92) : 1 - lejos * 0.35), Math.max(700, 21000 * Math.exp(-Math.max(0, D - 20) / 48))); if (hondo) pon(hondo, g * Math.sqrt(lejos) * 0.95, Math.max(1100, 21000 * Math.exp(-Math.max(0, D - 60) / 120)));
  }
  play(n, x, z, o = {}) {
    if (TIRO[n]) return this.tiro(n, x, z, o);
    const c = this.c, v = VAR[n] ? 1 + Math.floor(Math.random() * VAR[n]) : 1, b = (v > 1 && this.b[n + v]) || this.b[n]; if (!c || !b || this.muted || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < (GAP[n] || 0.03) || this.voices > 42) return; let g = (GAIN[n] ?? 0.5) * (o.v ?? 1), pan = 0;
    if (x !== undefined && this.s) { const T = this.s.target, d = Math.hypot(x - T.x, z - T.z), R = this.s.zoom * (o.far ? 6 : 2.4) + 22; g *= Math.max(o.far ? 0.25 : 0, 1 - d / R) ** 1.4 * (1.15 - this.s.zoom / 130); pan = Math.max(-0.8, Math.min(0.8, ((x - T.x) * this.s.rx + (z - T.z) * this.s.rz) / (this.s.zoom * this.s.aspect) * 0.8)); } if (g < 0.012) return;
    const big = BIG[n], late = o.now || !(o.far || big) || x === undefined || !this.s ? 0 : Math.hypot(x - this.s.target.x, z - this.s.target.z, this.s.zoom * 3.6) / 343; // el sonido tarda en llegar
    this.last[n] = t; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = x === undefined ? 1 : 0.92 + Math.random() * 0.16; a.gain.value = g; s.connect(a); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; a.connect(p).connect(big || o.now ? this.hit : this.fx); } else a.connect(big || o.now ? this.hit : this.fx); this.voices++; s.onended = () => { this.voices--; }; s.start(t + Math.min(2.4, late));
  }
}
