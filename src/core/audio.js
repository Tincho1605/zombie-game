// Sonido 100% procedural con WebAudio (sin archivos externos).

let ctx = null;
let master = null;
let noiseBuf = null;
let listener = { x: 0, z: 0, zoom: 60 };
const lastPlay = {};
let ambient = null;

function init() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return false; }
  master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 6;
  master.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

function vol(x, z) {
  if (x === undefined) return 1;
  const dx = x - listener.x, dz = z - listener.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const ref = 25 + listener.zoom * 0.6;
  return Math.max(0, 1 - d / (ref * 3)) * Math.min(1, ref / Math.max(ref, d));
}

function pan(x) {
  if (x === undefined) return 0;
  return Math.max(-0.8, Math.min(0.8, (x - listener.x) / 50));
}

function throttle(key, ms) {
  const t = performance.now();
  if (lastPlay[key] && t - lastPlay[key] < ms) return false;
  lastPlay[key] = t;
  return true;
}

function out(v, p) {
  const g = ctx.createGain();
  g.gain.value = v;
  if (ctx.createStereoPanner) {
    const s = ctx.createStereoPanner();
    s.pan.value = p;
    g.connect(s).connect(master);
  } else g.connect(master);
  return g;
}

function noiseBurst({ dur = 0.2, freq = 1000, q = 1, type = 'lowpass', gain = 1, x, z, attack = 0.002, sweep = 0 }) {
  const v = vol(x, z) * gain;
  if (v < 0.02) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(v, pan(x)));
  src.start(t, Math.random() * 1.5, dur + 0.05);
}

function tone({ f0 = 200, f1 = 100, dur = 0.3, type = 'sine', gain = 0.5, x, z }) {
  const v = vol(x, z) * gain;
  if (v < 0.02) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(v, pan(x)));
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const Audio = {
  unlock() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
  },
  setListener(x, z, zoom) { listener.x = x; listener.z = z; listener.zoom = zoom; },
  setVolume(v) { if (master) master.gain.value = v; },
  play(name, x, z) {
    if (!ctx || ctx.state !== 'running') return;
    switch (name) {
      case 'rifle':
        if (!throttle('rifle', 45)) return;
        noiseBurst({ dur: 0.16, freq: 2400, sweep: 0.25, gain: 0.5, x, z });
        tone({ f0: 160, f1: 50, dur: 0.12, type: 'triangle', gain: 0.35, x, z });
        break;
      case 'shotgun':
        if (!throttle('shotgun', 60)) return;
        noiseBurst({ dur: 0.35, freq: 1500, sweep: 0.15, gain: 0.8, x, z });
        tone({ f0: 120, f1: 35, dur: 0.25, type: 'triangle', gain: 0.5, x, z });
        break;
      case 'sniper':
        noiseBurst({ dur: 0.5, freq: 4000, sweep: 0.08, gain: 0.85, x, z });
        tone({ f0: 220, f1: 40, dur: 0.4, type: 'sawtooth', gain: 0.25, x, z });
        break;
      case 'mg':
        if (!throttle('mg', 70)) return;
        noiseBurst({ dur: 0.12, freq: 1800, sweep: 0.3, gain: 0.55, x, z });
        tone({ f0: 110, f1: 45, dur: 0.1, type: 'square', gain: 0.18, x, z });
        break;
      case 'turret':
        if (!throttle('turret', 80)) return;
        noiseBurst({ dur: 0.1, freq: 2600, sweep: 0.3, gain: 0.4, x, z });
        break;
      case 'rocket':
        noiseBurst({ dur: 1.1, freq: 600, sweep: 3, type: 'bandpass', q: 0.7, gain: 0.9, x, z, attack: 0.05 });
        tone({ f0: 90, f1: 300, dur: 0.8, type: 'sawtooth', gain: 0.12, x, z });
        break;
      case 'explosion':
        if (!throttle('explosion', 40)) return;
        noiseBurst({ dur: 1.6, freq: 900, sweep: 0.08, gain: 1.2, x, z, attack: 0.004 });
        tone({ f0: 70, f1: 22, dur: 1.2, type: 'sine', gain: 1.0, x, z });
        break;
      case 'bigexplosion':
        noiseBurst({ dur: 3.2, freq: 700, sweep: 0.05, gain: 1.6, x, z, attack: 0.01 });
        tone({ f0: 55, f1: 16, dur: 2.6, type: 'sine', gain: 1.4, x, z });
        break;
      case 'groan': {
        if (!throttle('groan', 260)) return;
        const b = 70 + Math.random() * 60;
        tone({ f0: b * 1.3, f1: b * 0.7, dur: 0.9 + Math.random() * 0.6, type: 'sawtooth', gain: 0.12, x, z });
        noiseBurst({ dur: 0.8, freq: 500, type: 'bandpass', q: 3, gain: 0.15, x, z, attack: 0.15 });
        break;
      }
      case 'scream':
        tone({ f0: 900, f1: 300, dur: 1.4, type: 'sawtooth', gain: 0.35, x, z });
        tone({ f0: 620, f1: 180, dur: 1.4, type: 'square', gain: 0.15, x, z });
        noiseBurst({ dur: 1.4, freq: 1400, type: 'bandpass', q: 2, gain: 0.5, x, z, attack: 0.1 });
        break;
      case 'hit':
        if (!throttle('hit', 50)) return;
        noiseBurst({ dur: 0.07, freq: 700, gain: 0.25, x, z });
        break;
      case 'hurt':
        if (!throttle('hurt', 300)) return;
        tone({ f0: 320, f1: 160, dur: 0.25, type: 'triangle', gain: 0.4, x, z });
        break;
      case 'bash':
        if (!throttle('bash', 120)) return;
        noiseBurst({ dur: 0.18, freq: 400, gain: 0.5, x, z });
        tone({ f0: 90, f1: 60, dur: 0.15, type: 'square', gain: 0.2, x, z });
        break;
      case 'reload':
        if (!throttle('reload', 200)) return;
        tone({ f0: 1800, f1: 1200, dur: 0.05, type: 'square', gain: 0.08, x, z });
        break;
      case 'gas':
        if (!throttle('gas', 300)) return;
        noiseBurst({ dur: 1.0, freq: 3000, type: 'highpass', gain: 0.3, x, z, attack: 0.1 });
        break;
      case 'fire':
        if (!throttle('fire', 400)) return;
        noiseBurst({ dur: 1.2, freq: 900, type: 'bandpass', q: 0.5, gain: 0.4, x, z, attack: 0.2 });
        break;
      case 'alarm':
        if (!throttle('alarm', 500)) return;
        tone({ f0: 900, f1: 1300, dur: 0.4, type: 'square', gain: 0.25, x, z });
        break;
      case 'pickup':
        tone({ f0: 600, f1: 1200, dur: 0.18, type: 'triangle', gain: 0.35 });
        break;
      case 'click':
        tone({ f0: 1200, f1: 900, dur: 0.05, type: 'triangle', gain: 0.15 });
        break;
      case 'order':
        if (!throttle('order', 80)) return;
        tone({ f0: 500, f1: 700, dur: 0.08, type: 'triangle', gain: 0.18 });
        break;
      case 'objective':
        tone({ f0: 440, f1: 440, dur: 0.18, type: 'triangle', gain: 0.4 });
        setTimeout(() => tone({ f0: 660, f1: 660, dur: 0.3, type: 'triangle', gain: 0.4 }), 160);
        break;
      case 'fail':
        tone({ f0: 300, f1: 120, dur: 1.2, type: 'sawtooth', gain: 0.3 });
        break;
      case 'leap':
        noiseBurst({ dur: 0.4, freq: 300, sweep: 4, type: 'bandpass', gain: 0.5, x, z });
        break;
    }
  },
  startAmbient(night) {
    if (!ctx) return;
    this.stopAmbient();
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = night ? 260 : 380;
    const g = ctx.createGain();
    g.gain.value = 0.07;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 0.04;
    lfo.connect(lg).connect(g.gain);
    src.connect(f).connect(g).connect(master);
    src.start();
    lfo.start();
    ambient = { src, lfo };
  },
  stopAmbient() {
    if (ambient) {
      try { ambient.src.stop(); ambient.lfo.stop(); } catch (e) { /* ya parado */ }
      ambient = null;
    }
  },
};
