// Sonidos que se calculan al arrancar: rotores, cañones, temblores y tierra. No hay archivo que descargar.
const TAU = Math.PI * 2;
export function synth(c) {
  const R = c.sampleRate, out = {};
  const make = (n, dur, f) => { const b = c.createBuffer(1, Math.ceil(R * dur), R), d = b.getChannelData(0); f(d, d.length); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); const k = 0.92 / (m || 1), e = Math.min(d.length, R * 0.012 | 0); for (let i = 0; i < d.length; i++) d[i] *= k; for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; out[n] = b; };
  const noise = () => Math.random() * 2 - 1;
  /** Ruido filtrado: a = corte paso bajo, h = corte paso alto (Hz). */
  const band = (a, h = 0) => { let y = 0, z = 0, l = 0; const A = 1 - Math.exp(-TAU * a / R), H = h ? 1 - Math.exp(-TAU * h / R) : 0; return () => { y += (noise() - y) * A; z += (y - z) * A; if (!H) return z; l += (z - l) * H; return z - l; }; };
  const sat = (v, k) => Math.tanh(v * k);
  // disparo o estallido: golpe grave que cae de tono, chasquido y cola
  const bang = (d, { f0, f1, body, tail, lp, crack = 1, low = 1, k = 2 }) => { const n = band(lp), t2 = band(lp * 0.25), cr = band(9000, 1500); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / R; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 26)) / R; d[i] += sat(Math.sin(ph) * Math.exp(-t / body) * low + n() * 3 * Math.exp(-t / (body * 0.7)) + t2() * 5 * Math.exp(-t / tail) * 0.6 + cr() * 2.4 * crack * Math.exp(-t * 90), k); } };
  // rotor de cuatro palas: golpes graves con soplo; dura dos vueltas y se encadena
  make('rotor', 0.62, (d, n) => { const w = band(900, 90), s = band(3800, 900); for (let i = 0; i < n; i++) { const t = i / R, p = (t * 13.2) % 1, e = Math.exp(-p * 7), env = Math.min(1, t / 0.09) * Math.min(1, (0.62 - t) / 0.2); d[i] = (Math.sin(TAU * (62 - 24 * p) * p / 13.2 * 1.2) * e * 0.9 + w() * 5 * (0.25 + e) + s() * 0.35 + Math.sin(TAU * 214 * t) * 0.05) * env; } });
  make('prop', 1.1, (d, n) => { const w = band(700, 60); let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / R, env = Math.min(1, t / 0.35) * Math.min(1, (1.1 - t) / 0.45); a += TAU * 84 / R; b += TAU * 86.6 / R; d[i] = (sat(Math.sin(a) + 0.5 * Math.sin(2 * a) + Math.sin(b) + 0.4 * Math.sin(3 * b), 1.4) * 0.5 + w() * 2.2) * env; } });
  // cañón rotativo de 30 mm: 65 disparos por segundo fundidos en un rugido, con la cola de la detonación
  make('brrrt', 2.1, (d, n) => { const w = band(2600, 120), l = band(420, 30), r = band(900, 60); for (let i = 0; i < n; i++) { const t = i / R, p = (t * 65) % 1, on = t < 1.15 ? Math.min(1, t / 0.03) : Math.exp(-(t - 1.15) * 9), e = Math.exp(-p * 3.2); d[i] = sat((Math.sin(TAU * 65 * t) * 0.8 + Math.sin(TAU * 130 * t) * 0.4 + w() * 5 * e + l() * 4) * on * (0.9 + 0.1 * Math.sin(t * 31)), 1.7) + r() * 3 * Math.min(1, t) * Math.exp(-Math.max(0, t - 0.8) * 2.2); } });
  make('cram', 0.16, (d, n) => { const w = band(5200, 350); for (let i = 0; i < n; i++) { const t = i / R, p = (t * 75) % 1; d[i] = sat((Math.sin(TAU * 75 * t) * 0.6 + w() * 4 * Math.exp(-p * 4)) * Math.min(1, t / 0.008) * Math.min(1, (0.16 - t) / 0.05), 1.6); } });
  make('tank', 1.7, (d) => bang(d, { f0: 150, f1: 34, body: 0.2, tail: 0.6, lp: 1500, crack: 1.5, low: 1.5, k: 2.4 }));
  make('gren', 0.34, (d, n) => { bang(d, { f0: 260, f1: 90, body: 0.045, tail: 0.09, lp: 1100, crack: 0.4, low: 1.3, k: 1.6 }); for (let i = 0; i < n; i++) { const t = i / R - 0.16; if (t > 0) d[i] += Math.sin(TAU * 2350 * t) * Math.exp(-t * 90) * 0.16; } });
  make('rumble', 2.4, (d, n) => { const a = band(110, 18), b = band(700, 160); let g = 0; for (let i = 0; i < n; i++) { const t = i / R, env = Math.min(1, t / 0.5) * Math.min(1, (2.4 - t) / 0.9); if (Math.random() < 14 / R) g = 1; g *= Math.exp(-1 / (R * 0.05)); d[i] = sat((a() * 16 * (0.7 + 0.3 * Math.sin(TAU * 5.5 * t)) + b() * (0.6 + 4 * g)) * env, 1.3); } });
  const earth = (d, n, dens, dur, lp) => { const a = band(lp, 220), b = band(260, 40); let g = 0; for (let i = 0; i < n; i++) { const t = i / R, k = Math.exp(-t / dur); if (Math.random() < dens * k / R) g = 0.4 + Math.random() * 0.6; g *= Math.exp(-1 / (R * 0.012)); d[i] += a() * (0.35 * k + g) * 4 + b() * 3 * Math.exp(-t / (dur * 0.5)); } };
  make('dig', 0.55, (d, n) => earth(d, n, 60, 0.18, 2600));
  make('burst', 0.95, (d, n) => { bang(d, { f0: 120, f1: 42, body: 0.1, tail: 0.2, lp: 700, crack: 0.15, low: 1, k: 1.5 }); earth(d, n, 110, 0.3, 3000); });
  make('squelch', 0.3, (d, n) => { const w = band(1500, 260); let g = 0, f = 300, ph = 0; for (let i = 0; i < n; i++) { const t = i / R, k = Math.exp(-t * 15); if (Math.random() < 70 * k / R) { g = 1; f = 160 + Math.random() * 480; } g *= Math.exp(-1 / (R * 0.009)); ph += TAU * f * (1 + g) / R; d[i] = w() * (k + g) * 3 + Math.sin(ph) * g * 0.45; } });
  make('arm', 0.26, (d, n) => { for (const [o, f, k] of [[0, 1900, 1], [0.012, 3100, 0.6], [0.13, 1300, 1.1], [0.14, 2500, 0.6]]) { const w = band(6000, 1200); for (let i = o * R | 0; i < n; i++) { const t = i / R - o; d[i] += (Math.sin(TAU * f * t) * 0.6 + w() * 2) * Math.exp(-t * 130) * k; } } });
  return out;
}
