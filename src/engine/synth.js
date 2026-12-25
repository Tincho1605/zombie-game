// Los pocos sonidos que se calculan al arrancar (balas que pasan, casquillos, botones y la resonancia de cada sitio). Todo lo demás son grabaciones.
const TAU = Math.PI * 2;
/** Los calcula de uno en uno, cediendo el paso entre medias para que el juego no se pare al empezar. */
export async function synth(c) {
  const R = c.sampleRate, out = {}, cola = [];
  const make = (n, dur, f) => cola.push(() => { const b = c.createBuffer(1, Math.ceil(R * dur), R), d = b.getChannelData(0); f(d, d.length); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); const k = 0.92 / (m || 1), e = Math.min(d.length, R * 0.012 | 0); for (let i = 0; i < d.length; i++) d[i] *= k; for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; out[n] = b; });
  const noise = () => Math.random() * 2 - 1;
  /** Ruido filtrado: a = corte paso bajo, h = corte paso alto (Hz). */
  const band = (a, h = 0) => { let y = 0, z = 0, l = 0; const A = 1 - Math.exp(-TAU * a / R), H = h ? 1 - Math.exp(-TAU * h / R) : 0; return () => { y += (noise() - y) * A; z += (y - z) * A; if (!H) return z; l += (z - l) * H; return z - l; }; };
  const sat = (v, k = 1) => Math.tanh(v * k);
  make('arm', 0.26, (d, n) => { for (const [o, f, k] of [[0, 1900, 1], [0.012, 3100, 0.6], [0.13, 1300, 1.1], [0.14, 2500, 0.6]]) { const w = band(6000, 1200); for (let i = o * R | 0; i < n; i++) { const t = i / R - o; d[i] += (Math.sin(TAU * f * t) * 0.6 + w() * 2) * Math.exp(-t * 130) * k; } } });
  // bengala: chispazo y siseo del magnesio que arde
  make('flare', 1.6, (d, n) => { const h = band(6500, 1800), m = band(1400, 300), s = band(2600, 500); let g = 0; for (let i = 0; i < n; i++) { const t = i / R, e = Math.min(1, t / 0.05) * Math.exp(-t * 1.7); if (Math.random() < 70 / R) g = Math.random(); g *= Math.exp(-1 / (R * 0.006)); d[i] = m() * 6 * Math.exp(-t * 40) + (h() * 1.5 + s() * g * 3) * e * Math.min(1, (1.6 - t) / 0.4); } });
  // torre o tubo que gira: engranaje y aceite a presión, sin zumbido musical
  make('servo', 0.9, (d, n) => { const h = band(2600, 700), l = band(210, 45), c2 = band(1200, 220); let g = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / R, e = Math.min(1, t / 0.12) * Math.min(1, (0.9 - t) / 0.18); p += (34 + 16 * Math.min(1, t / 0.4)) / R; if (p > 1) { p -= 1; g = 0.6 + Math.random() * 0.4; } g *= Math.exp(-1 / (R * 0.005)); d[i] = (h() * 0.7 + l() * 6 + c2() * g * 3) * e + c2() * 5 * Math.exp(-Math.abs(t - 0.78) * 90); } });
  // botón o pestillo: dos golpecitos secos de plástico, sin nota
  make('click', 0.07, (d, n) => { const a = band(2300, 500), b = band(900, 160); for (let i = 0; i < n; i++) { const t = i / R, u = t - 0.032; d[i] = a() * 3 * Math.exp(-t * 420) + b() * 3 * Math.exp(-t * 260) + (u > 0 ? a() * 1.5 * Math.exp(-u * 520) : 0); } });
  // proyectil que cae: aire rasgado que baja de tono, no un silbato
  make('whistle', 1.15, (d, n) => { let y = 0, v = 0; for (let i = 0; i < n; i++) { const t = i / R, u = t / 1.15, w = 2 * Math.sin(Math.PI * (1500 - 950 * u) / R); y += w * v; v += w * (noise() - y - v * 0.16); d[i] = v * u ** 2 * Math.min(1, (1.15 - t) / 0.03); } });
  // despertador de cuerda: el martillo repica entre dos campanas
  make('timbre', 0.55, (d, n) => { const F = [[1980, 1], [2210, 0.9], [4870, 0.5], [5530, 0.4]], w = band(7000, 2500); for (let o = 0, k = 0; o < 0.5; o += 0.042, k++) for (let i = o * R | 0; i < n; i++) { const t = i / R - o, e = Math.exp(-t * 26); if (e < 0.01) break; d[i] += (Math.sin(TAU * F[k % 2][0] * t) + Math.sin(TAU * F[2 + k % 2][0] * t) * 0.5) * e * 0.5 + w() * 2.4 * Math.exp(-t * 300); } });
  // un golpe al aire
  make('swing', 0.24, (d, n) => { const w = band(2600, 500); for (let i = 0; i < n; i++) { const t = i / n; d[i] = w() * Math.sin(Math.PI * t) ** 2; } });
  // balas: chasquido supersónico al pasar (onda en N y silbido de la estela), rebotes y casquillos
  for (const [k, u] of [['', 1], ['2', 1.25], ['3', 0.8]]) {
    make('zumba' + k, 0.42, (d, n) => { const w = band(9000, 1800), l = band(1600, 300); let ph = 0; for (let i = 0; i < n; i++) { const t = i / R, p = t * 1000 / (0.55 / u); d[i] = (p < 1 ? (1 - 2 * p) * 1.7 : 0) + w() * 3.2 * Math.exp(-t * 210) + l() * 2.2 * Math.exp(-Math.max(0, t - 0.03) * 34) * Math.min(1, t / 0.03) * 0.5; ph += TAU * (3300 * u * Math.exp(-t * 7)) / R; d[i] += Math.sin(ph + w() * 0.8) * 0.09 * Math.exp(-t * 16) * Math.min(1, t / 0.01); } });
    make('rebote' + k, 0.75, (d, n) => { const w = band(6500, 1500); let ph = 0; for (let i = 0; i < n; i++) { const t = i / R, f = (2500 * Math.exp(-t * 2.1) + 700) * u, e = Math.exp(-t * 5.2) * Math.min(1, t / 0.012); ph += TAU * f / R; d[i] = w() * 4 * Math.exp(-t * 170) + (Math.sin(ph + Math.sin(TAU * 61 * t) * 2.2) * 0.5 + Math.sin(ph * 1.52) * 0.2) * e * (0.75 + 0.25 * Math.sin(TAU * 38 * t)) + w() * 0.7 * e; } });
    make('casq' + k, 0.42, (d, n) => { for (const [o, a] of [[0, 1], [0.085 / u, 0.55], [0.14 / u, 0.32], [0.18 / u, 0.18], [0.21 / u, 0.1]]) { const F = [[4150, 1], [6320, 0.7], [8870, 0.45], [2630, 0.3]].map(([f, q]) => [f * u * (0.97 + Math.random() * 0.06), q]); for (let i = o * R | 0; i < n; i++) { const t = i / R - o, e = Math.exp(-t * 42); if (e < 0.002) break; for (const [f, q] of F) d[i] += Math.sin(TAU * f * t) * q * a * e * 0.4; } } });
  }
  // resonancia de los sitios: en campo abierto vuelve tarde, difusa y grave; entre edificios, pronto y a golpes
  const sala = (n, dur, f) => cola.push(() => { const b = c.createBuffer(2, Math.ceil(R * dur), R); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); f(d, d.length); let e = 0; for (const v of d) e += v * v; e = 1 / Math.sqrt(e || 1); for (let i = 0; i < d.length; i++) d[i] *= e; } out[n] = b; });
  sala('eco_campo', 2.6, (d, n) => { const w = band(1500, 90), l = band(480, 50), H = [0.17, 0.31, 0.52, 0.83, 1.2].map((o) => [o * (0.92 + Math.random() * 0.16), 0.5 + Math.random() * 0.5]); for (let i = 0; i < n; i++) { const t = i / R; let e = 0.5 * Math.min(1, t / 0.09) * Math.exp(-t * 2.3); for (const [o, a] of H) { const u = t - o; if (u > 0) e += a * 0.55 * Math.min(1, u / 0.035) * Math.exp(-u * 11) * Math.exp(-o * 1.5); } const k = Math.min(1, t / 1.1); d[i] = (w() * (1 - k) + l() * 1.8 * k + l() * 0.6) * e; } });
  sala('eco_calle', 1.7, (d, n) => { const w = band(4200, 160), l = band(1300, 90), H = Array.from({ length: 16 }, (_, i) => [0.018 + i * 0.021 * (0.7 + Math.random() * 0.7), Math.exp(-i * 0.16) * (0.5 + Math.random() * 0.6)]); for (let i = 0; i < n; i++) { const t = i / R; let e = 0.32 * Math.exp(-t * 3.9); for (const [o, a] of H) { const u = t - o; if (u > 0 && u < 0.12) e += a * 0.8 * Math.min(1, u / 0.002) * Math.exp(-u * 95); } const k = Math.min(1, t / 0.6); d[i] = (w() * (1 - k) + l() * 1.5 * k) * e; } });
  let t = performance.now(); for (const f of cola) { f(); if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r)); t = performance.now(); } }
  return out;
}
