// Sonido: voces limitadas por tipo, atenuación por distancia a la cámara y música que crece con el peligro.
import { VOICE_FILES } from '../ui/radio.js'; import { synth } from './synth.js';
const N = 'rifle mg hmg sniper cannon flame rocket launch boom boom_huge pop whistle incoming jet mortar gas z_die growl scream brute_die bite slam thud crumble collapse nest_die man_down engine crush alarm servo horn warn ready rank capture card level click select order deny tick crate build garrison win lose m_calm m_battle wind horde'.split(' ');
const GAIN = { rifle: 0.30, mg: 0.26, hmg: 0.36, sniper: 0.6, cannon: 0.42, flame: 0.32, rocket: 0.6, boom: 0.85, boom_huge: 1.5, growl: 0.4, z_die: 0.35, bite: 0.4, thud: 0.4, engine: 0.3, click: 0.4, select: 0.4, order: 0.4, deny: 0.4, horn: 0.8, scream: 0.8, capture: 0.6, level: 0.55, collapse: 1, whistle: 0.5, servo: 0.5, alarm: 0.55, ready: 0.45, warn: 0.45, tick: 0.35, crush: 0.6, launch: 1.1, jet: 0.9, rotor: 0.5, prop: 0.45, brrrt: 1.15, tank: 1.1, gren: 0.5, supp: 0.3, drone: 0.22, rumble: 0.9, dig: 0.55, burst: 0.75, squelch: 0.4, cram: 0.34, arm: 0.45, eject: 0.95, ignite: 1.25, quake: 1.35 };
const GAP = { rifle: 0.045, mg: 0.05, hmg: 0.055, flame: 0.16, boom: 0.05, growl: 0.5, z_die: 0.18, bite: 0.14, thud: 0.12, man_down: 0.2, crush: 0.06, pop: 0.08, rocket: 0.07, warn: 2, engine: 0.24, ready: 0.4, whistle: 0.2, scream: 0.8, rotor: 0.16, prop: 0.3, brrrt: 0.5, tank: 0.12, rumble: 0.7, dig: 0.1, burst: 0.12, squelch: 0.07, cram: 0.045, supp: 0.05, drone: 0.3, gren: 0.07 };
const BIG = { boom_huge: 1, quake: 1, ignite: 1 };
// sonidos con varias tomas: se elige una al azar para que la horda no suene repetida
const VAR = { growl: 4, z_die: 2, boom: 3, scream: 2 };
const ALL = N.flatMap((n) => [n, ...Array.from({ length: (VAR[n] || 1) - 1 }, (_, i) => n + (i + 2))]);
export class Sound {
  constructor() { this.b = {}; this.vol = { master: 1, fx: 1, mus: 1, say: 1 }; try { Object.assign(this.vol, JSON.parse(localStorage.getItem('hc-vol'))); } catch { /* valores de fábrica */ } this.last = {}; this.voices = 0; try { this.muted = localStorage.getItem('hc-mute') === '1'; } catch { this.muted = false; } this.raw = {}; for (const n of [...ALL, ...VOICE_FILES]) this.raw[n] = fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); try { this.talk = localStorage.getItem('hc-voces') !== '0'; } catch { this.talk = true; } const u = () => this.unlock(); addEventListener('pointerdown', u); addEventListener('keydown', u); }
  async unlock() {
    if (this.c) { if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9 * this.vol.master; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.2; this.master.connect(k).connect(c.destination);
    this.fx = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.V = Object.fromEntries(['fx', 'mus', 'say'].map((k) => { const n = c.createGain(); n.gain.value = this.vol[k]; n.connect(this.master); return [k, n]; })); this.fx.connect(this.lp).connect(this.V.fx); this.mus = c.createGain(); this.mus.gain.value = 0.5; this.under = c.createGain(); this.mus.connect(this.under).connect(this.V.mus);
    this.hit = c.createGain(); this.hit.connect(this.V.fx); // grandes explosiones: no las apaga el silencio previo
    this.say = c.createGain(); this.say.gain.value = 1.15; this.say.connect(this.V.say);
    await Promise.all(ALL.map(async (n) => { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* sonido no disponible */ } })); this.b = { ...synth(c), ...this.b }; this.loops = {}; for (const n of ['m_calm', 'm_battle', 'wind', 'horde']) { if (!this.b[n]) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(n === 'horde' ? this.fx : this.mus); s.start(); this.loops[n] = g; } this.music(this.want || 'menu');
    for (const n of VOICE_FILES) { const r = await this.raw[n]; if (r) try { this.b[n] = await c.decodeAudioData(r); } catch { /* voz no disponible */ } }
  }
  /** Reproduce una frase. Devuelve false si otra igual o más importante tiene la palabra. */
  voice(n, pri = 1) {
    const c = this.c, b = this.b[n]; if (!c || !b || this.muted || !this.talk || c.state !== 'running') return false; const cur = this.cur, t = c.currentTime;
    if (cur) { if (pri <= cur.pri) { if (pri >= 3 && !(this.next?.pri > pri)) { this.next = { n, pri, t }; return true; } return false; } cur.g.gain.setTargetAtTime(0, t, 0.03); cur.s.onended = null; cur.s.stop(t + 0.15); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g).connect(this.say); const me = this.cur = { n, pri, s, g }; this.under.gain.setTargetAtTime(0.45, t, 0.08);
    s.onended = () => { if (this.cur !== me) return; this.cur = null; const q = this.next; this.next = null; if (q && c.currentTime - q.t < 5) this.voice(q.n, q.pri); if (!this.cur) this.under.gain.setTargetAtTime(1, c.currentTime, 0.4); }; s.start(); return true;
  }
  hush() { this.next = null; if (this.cur) { this.cur.s.onended = null; this.cur.s.stop(); this.cur = null; this.under.gain.setTargetAtTime(1, this.c.currentTime, 0.2); } }
  toggleTalk() { this.talk = !this.talk; if (!this.talk) this.hush(); try { localStorage.setItem('hc-voces', this.talk ? '1' : '0'); } catch { /* da igual */ } }
  toggle() { this.muted = !this.muted; try { localStorage.setItem('hc-mute', this.muted ? '1' : '0'); } catch { /* da igual */ } this.unlock(); if (this.c) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9 * this.vol.master, this.c.currentTime, 0.05); }
  setVol(k, v) { this.vol[k] = v; try { localStorage.setItem('hc-vol', JSON.stringify(this.vol)); } catch { /* da igual */ } if (this.c) (k === 'master' ? this.master : this.V[k]).gain.setTargetAtTime(k === 'master' ? (this.muted ? 0 : 0.9 * v) : v, this.c.currentTime, 0.05); }
  /** Narración larga: devuelve por dónde va y cómo pararla. */
  narrate(n) {
    const o = { at: () => undefined, stop: () => { o.dead = true; o.s?.stop(); this.under?.gain.setTargetAtTime(1, this.c.currentTime, 0.4); } }; (this.raw[n] ||= fetch(`assets/sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)).then(async (r) => { while (!this.V && !o.dead) await new Promise((f) => setTimeout(f, 60)); if (!r || o.dead) return; this.nb ||= await this.c.decodeAudioData(r.slice(0)); if (o.dead) return; const s = o.s = this.c.createBufferSource(); s.buffer = this.nb; s.connect(this.say); this.under.gain.setTargetAtTime(0.5, this.c.currentTime, 0.3); s.start(); const t0 = this.c.currentTime; o.at = () => (this.c.state === 'running' ? this.c.currentTime - t0 : undefined); }).catch(() => {}); return o;
  }
  suspend(v) { if (this.c) (v ? this.c.suspend() : this.c.resume()); }
  duck(v) { if (this.c) { this.fx.gain.setTargetAtTime(v ? 0.1 : 1, this.c.currentTime, 0.08); this.mus.gain.setTargetAtTime(v ? 0.2 : 0.5, this.c.currentTime, 0.2); } }
  /** Silencio de d segundos antes del impacto; después el oído tarda en recuperarse. */
  still(d) { if (!this.c) return; const t = this.c.currentTime; for (const [n, lo, mid, hi] of [[this.fx.gain, 0.05, 0.4, 1], [this.mus.gain, 0.03, 0.16, 0.5]]) { n.cancelScheduledValues(t); n.setTargetAtTime(lo, t, 0.09); n.setTargetAtTime(mid, t + d, 0.05); n.setTargetAtTime(hi, t + d + 1.6, 0.9); } }
  music(w) { this.want = w; this.crowd(0); this.level(w === 'menu' ? 0.9 : 0.75, 0); }
  /** Murmullo de fondo según los infectados que hay a la vista (0 a 1). */
  crowd(v) { if (this.loops?.horde) this.loops.horde.gain.setTargetAtTime(v * 0.42, this.c.currentTime, 0.7); }
  level(a, b) { if (!this.loops) return; const t = this.c.currentTime; this.loops.m_calm?.gain.setTargetAtTime(a, t, 1.2); this.loops.m_battle?.gain.setTargetAtTime(b, t, 1); this.loops.wind?.gain.setTargetAtTime(0.35, t, 1); }
  mood(g, dt) { this.mt = (this.mt || 0) - dt; if (this.mt > 0) return; this.mt = 0.6; const d = Math.max(g.danger, g.phase === 'tide' ? 0.9 : 0); this.level(0.75 * (1 - d * 0.7), Math.min(0.85, d * 1.5)); if (this.s) { const T = this.s.target, R = this.s.zoom * 1.5 + 8; let n = 0; for (const q of g.zeds) { const k = Math.hypot(q.x - T.x, q.z - T.z); if (k < R) n += 1 - k / R; } this.crowd(Math.min(1, (n / 28) ** 0.7)); } if (this.lp) this.lp.frequency.setTargetAtTime(g.scale < 0.6 ? 700 : 20000, this.c.currentTime, g.scale < 0.6 ? 0.05 : 0.5); }
  at(s) { this.s = s; }
  play(n, x, z, o = {}) {
    const c = this.c, v = VAR[n] ? 1 + Math.floor(Math.random() * VAR[n]) : 1, b = (v > 1 && this.b[n + v]) || this.b[n]; if (!c || !b || this.muted || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < (GAP[n] || 0.03) || this.voices > 42) return; let g = (GAIN[n] ?? 0.5) * (o.v ?? 1), pan = 0;
    if (x !== undefined && this.s) { const T = this.s.target, d = Math.hypot(x - T.x, z - T.z), R = this.s.zoom * (o.far ? 6 : 2.4) + 22; g *= Math.max(o.far ? 0.25 : 0, 1 - d / R) ** 1.4 * (1.15 - this.s.zoom / 130); pan = Math.max(-0.8, Math.min(0.8, ((x - T.x) - (z - T.z)) / 1.41 / (this.s.zoom * this.s.aspect) * 0.8)); } if (g < 0.012) return;
    const big = BIG[n], late = o.now || !(o.far || big) || x === undefined || !this.s ? 0 : Math.hypot(x - this.s.target.x, z - this.s.target.z, this.s.zoom * 3.6) / 343; // el sonido tarda en llegar
    this.last[n] = t; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = x === undefined ? 1 : 0.92 + Math.random() * 0.16; a.gain.value = g; s.connect(a); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; a.connect(p).connect(big || o.now ? this.hit : this.fx); } else a.connect(big || o.now ? this.hit : this.fx); this.voices++; s.onended = () => { this.voices--; }; s.start(t + Math.min(2.4, late));
  }
}
