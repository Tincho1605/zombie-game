// Canal de radio: lo que oye quien lleva el auricular. Pulsador y soplido de un walkie de verdad, el altavoz que ni da graves ni agudos, la señal que va y viene,
// lo que se cuela por el micrófono de quien habla (tiros de su escuadra, palas, motor, el puesto de mando) y las interferencias de explosiones y rayos.
const R = Math.random, lim = (v, a, b) => (v < a ? a : v > b ? b : v), una = (n, k) => n + (((i) => (i ? i + 1 : ''))(R() * k | 0));
/** Cómo suena cada aparato: [corta graves, corta agudos, resalta (Hz), cuánto (dB), saturación]. */
const APARATO = {
  tropa: [300, 4000, 1800, 4, 1.1], mando: [240, 4700, 2100, 3, 0.85], piloto: [420, 3300, 1450, 7, 1.7], cabina: [330, 3700, 1700, 5, 1.35], banda: [380, 3000, 1500, 6, 2.1], lejos: [480, 2600, 1300, 5, 1.8],
};
/** Fondo que se cuela mientras tiene el botón pulsado: [sonido, fuerza, velocidad]. */
const FONDO = { mando: ['f_puesto', 0.15, 1], piloto: ['rotor', 0.4, 1.15], cabina: ['engine', 0.3, 1.1], viento: ['f_viento', 0.16, 1] };
export class Canal {
  /** a: el motor de sonido (contexto, tomas ya cargadas y salida de voces). */
  constructor(a) {
    const c = this.c = a.c; this.a = a; this.cortes = []; this.ini = this.fin = 0; const F = (type, f, Q = 0.7, g = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.gain.value = g; return b; }, G = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
    const sat = c.createWaveShaper(), K = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; K[i] = (Math.tanh(2.2 * x + 0.06) - Math.tanh(0.06)) / 0.98; } sat.curve = K; sat.oversample = '2x';
    this.in = G(1.1); this.hp = [F('highpass', 300), F('highpass', 280)]; this.pk = F('peaking', 1800, 0.8, 4); this.lp = [F('lowpass', 4000, 0.8), F('lowpass', 4200)]; this.sal = G(0.72); this.pan = c.createStereoPanner ? c.createStereoPanner() : G(1); this.ojo = c.createAnalyser(); this.ojo.fftSize = 1024; this.ojo.smoothingTimeConstant = 0.3; this.onda = new Uint8Array(1024);
    [this.in, ...this.hp, this.pk, sat, ...this.lp, this.sal, this.pan].reduce((q, s) => (q.connect(s), s)); this.pan.connect(a.say); this.sal.connect(this.ojo); this.aire = G(); this.malo = G(); this.ruido = G(1); this.aire.connect(this.ruido); this.malo.connect(this.ruido); this.ruido.connect(this.pan); this.ruido.connect(this.ojo); this.clic = G(0.4); this.clic.connect(this.pan);
    this.fondo = G(); this.fondo.connect(this.in); this.mic = G(1); this.mic.connect(this.in); this.gana = null; this.tubo = c.createConvolver(); this.hueco = G(); this.hueco.connect(this.tubo); this.tubo.connect(this.in);
    // si no hay grabación del siseo, uno calculado
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y += ((R() * 2 - 1) - y) * 0.4; d[i] = y * 0.16; } this.liso = b; this.bucles();
  }
  bucle(b, destino, vel = 1) { if (!b) return null; const s = this.c.createBufferSource(), m = b === this.liso ? 0 : 0.1, D = b === this.liso ? b.duration : Math.floor((b.duration - 0.15) * 2) / 2; s.buffer = b; s.loop = true; s.loopStart = m; s.loopEnd = Math.min(b.duration, m + D); s.playbackRate.value = vel; s.connect(destino); s.start(0, m + R() * D * 0.9); return s; }
  bucles() { const B = this.a.b; if (!this.sA || (B.r_aire && this.sA.buffer !== B.r_aire)) { this.sA?.stop(); this.sA = this.bucle(B.r_aire || this.liso, this.aire); } if (!this.sM && B.r_malo) this.sM = this.bucle(B.r_malo, this.malo); if (!this.tubo.buffer && B.eco_calle) this.tubo.buffer = B.eco_calle; }
  suelta(n, t, v = 1, en = this.clic) { const b = this.a.b[n]; if (!b) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.playbackRate.value = 0.96 + R() * 0.08; g.gain.value = v; s.connect(g).connect(en); s.onended = () => g.disconnect(); s.start(t); return s; }
  /** Ruido que corresponde a una señal: k = 0 al lado, 1 perdida. */
  siseo(k) { return 0.08 * Math.exp(3.2 * k); }
  /**
   * Una transmisión: pulsa, suena el fondo de quien habla, dice su frase y suelta. g es el volumen de la voz, dur lo que dura.
   * o: { rad: lo mala que es la señal (0 a 1), ap: aparato, fondo, lado: de -1 a 1, tunel, sinto: antes se busca la emisora }. Devuelve cuándo empieza la voz.
   */
  abre(s, g, dur, o = {}) {
    this.bucles(); const c = this.c, t = c.currentTime, k = lim(o.rad ?? 0.2, 0, 1), A = APARATO[o.ap] || APARATO.tropa, P = (p, v, a = t) => p.setValueAtTime(v, a); this.k = k; this.gana = g; this.voz = s;
    P(this.hp[0].frequency, A[0]); P(this.hp[1].frequency, A[0] * 0.93); P(this.lp[0].frequency, A[1] * (1 - 0.25 * k)); P(this.lp[1].frequency, A[1] * 1.05 * (1 - 0.2 * k)); P(this.pk.frequency, A[2]); P(this.pk.gain, A[3]); P(this.in.gain, A[4]); P(this.sal.gain, 0.56 / (0.6 + 0.4 * A[4])); this.pan.pan?.setTargetAtTime(lim(o.lado || 0, -0.45, 0.45), t, 0.02);
    let ini = t; if (o.sinto) { this.suelta(una('r_sint', 3), t, 1.1); ini += 0.9 + R() * 0.5; } this.suelta(una('r_abre', 4), ini, 1); ini += 0.13 + R() * 0.07; const fin = ini + dur; this.ini = ini; this.fin = fin; s.connect(g).connect(this.in); this.hueco.gain.setValueAtTime(o.tunel ? 0.5 : 0, t); if (o.tunel) g.connect(this.hueco);
    // el aire se abre con el pulsador y se cierra al soltarlo
    const a = this.aire.gain, m = this.malo.gain, base = this.siseo(k), mal = k > 0.3 ? 0.45 * (k - 0.3) ** 1.2 : 0; for (const p of [a, m, g.gain, this.ruido.gain]) p.cancelScheduledValues(t); P(this.ruido.gain, 1); P(a, o.sinto ? 0.3 : 0); if (o.sinto) P(m, 0.12); P(a, Math.max(0.22, base), ini - 0.1); a.linearRampToValueAtTime(base, ini + 0.03); P(m, 0, ini - 0.1); P(g.gain, 1);
    // la señal respira: cuando la voz se hunde, el ruido sube en su lugar; con muy mala señal hay sílabas que no llegan
    this.cortes = []; let u = ini + 0.15, v = 1; if (k > 0.22) while (u < fin - 0.25) {
      const h = Math.max(0.25, 1 - k * (0.25 + R() * 0.75) * 0.85), d = 0.16 + R() * 0.4; g.gain.linearRampToValueAtTime(v = h, u + d); a.linearRampToValueAtTime(base * (1 + (1 - h) * 1.3), u + d); m.linearRampToValueAtTime(mal * (0.3 + (1 - h) * 1.6), u + d); u += d;
      if (k > 0.45 && R() < (k - 0.35) * 0.75 && u < fin - 0.4) { const w = 0.05 + R() * 0.16 * k; this.corta1(g.gain, a, m, u, w, v, base, mal); u += w; }
    }
    P(a, Math.max(0.2, base), fin + 0.02); a.setTargetAtTime(0, fin + 0.16, 0.012); m.setTargetAtTime(0, fin + 0.1, 0.02); this.suelta(una('r_cierra', 4), fin + 0.05, 1);
    const Q = FONDO[o.fondo], fb = Q && this.a.b[Q[0]]; this.sF?.stop(); this.sF = null; if (fb) { this.sF = this.bucle(fb, this.fondo, Q[2]); const f = this.fondo.gain; f.cancelScheduledValues(t); P(f, 0); P(f, 0, ini - 0.06); f.linearRampToValueAtTime(Q[1], ini - 0.03); P(f, Q[1], fin + 0.1); f.linearRampToValueAtTime(0, fin + 0.14); this.sF.stop(fin + 0.4); }
    const M = this.mic.gain; M.cancelScheduledValues(t); P(M, 0); P(M, 1, ini - 0.05); P(M, 0, fin + 0.12); return ini;
  }
  corta1(g, a, m, t, w, v, base, mal) { g.setValueAtTime(v, t); g.linearRampToValueAtTime(0.03, t + 0.006); g.setValueAtTime(0.03, t + w); g.linearRampToValueAtTime(v, t + w + 0.008); a.setValueAtTime(base * 1.9, t); a.setValueAtTime(base * 1.3, t + w); m.setValueAtTime(mal * 2 + 0.05, t); m.setValueAtTime(mal, t + w); this.cortes.push([t, w]); }
  /** Lo que pasa junto a quien habla entra por su micrófono: tiros, gruñidos, explosiones. */
  capta(b, v, rate = 1) { const c = this.c, t = c.currentTime; if (!b || t < this.ini - 0.05 || t > this.fin + 0.1 || t - (this.uM || 0) < 0.045) return false; this.uM = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(this.mic); s.onended = () => g.disconnect(); s.start(); return true; }
  get habla() { const t = this.c.currentTime; return t >= this.ini - 0.15 && t <= this.fin + 0.15; }
  /** Estallido o rayo cerca: el canal se tapa un momento. d: segundos. */
  tapa(k, d = 0.3) { const t = this.c.currentTime; if (!this.gana || t < this.ini || t > this.fin - 0.12) return false; d = Math.min(d, this.fin - t - 0.05); this.suelta(una('r_rafaga', 3), t, 0.75 * k); const s = this.in.gain, v = s.value; s.cancelScheduledValues(t); s.setValueAtTime(v, t); s.linearRampToValueAtTime(v * (1 - k * 0.95), t + 0.015); s.setValueAtTime(v * (1 - k * 0.95), t + d); s.linearRampToValueAtTime(v, t + d + 0.09); this.cortes.push([t, d]); return true; }
  /** Se corta a mitad de frase. pierde: la señal muere entre ruido en vez de soltar el botón. */
  corta(pierde) {
    const c = this.c, t = c.currentTime, a = this.aire.gain, m = this.malo.gain; for (const p of [a, m, this.fondo.gain, this.mic.gain]) p.cancelScheduledValues(t); this.fondo.gain.setTargetAtTime(0, t, 0.02); this.mic.gain.setTargetAtTime(0, t, 0.02); const dentro = t > this.ini - 0.1 && t < this.fin + 0.05; this.fin = Math.min(this.fin, t);
    if (pierde) { this.suelta('r_rafaga2', t, 0.9); a.setValueAtTime(1.1, t); m.setValueAtTime(0.4, t); a.setTargetAtTime(0.4, t + 0.1, 0.2); m.setTargetAtTime(0, t + 0.5, 0.12); a.setTargetAtTime(0, t + 0.95, 0.012); this.suelta('r_cierra', t + 0.93, 1); this.fin = t + 1; } else { a.setTargetAtTime(0, t, 0.02); m.setTargetAtTime(0, t, 0.02); if (dentro) this.suelta(una('r_cierra', 4), t + 0.02, 0.9); }
  }
  /** Volumen de lo que se oye ahora mismo (0 a 1): mueve la boca de quien habla y la aguja de la pantalla. */
  nivel() { if (!this.habla) return 0; const D = this.onda; this.ojo.getByteTimeDomainData(D); let s = 0; for (let i = 0; i < 1024; i += 2) s += ((D[i] - 128) / 128) ** 2; return Math.min(1, Math.sqrt(s / 512) * 5); }
}
