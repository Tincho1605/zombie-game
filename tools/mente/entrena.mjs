// Entrena la mente de la horda contra defensas inventadas que también se adaptan, para que al empezar una partida ya sepa tantear y sacar conclusiones.
// Uso: node tools/mente/entrena.mjs [generaciones]   →   escribe src/game/mente_base.js y dice cuánto mejora frente a atacar al azar.
import fs from 'fs'; import { rnd, siembra, paso } from '../../src/game/azar.js'; import { Mente, MODOS, ENTRADAS } from '../../src/game/mente.js'; import { evoluciona, nuevo } from '../../src/game/neat.js';
/** Lo que aguanta cada arma contra cada forma de atacar: ametralladora, artillería, anticarro, obstáculos. */
const EFI = { masa: [1, 1.5, 0.3, 1.2], carrera: [1.35, 0.5, 0.2, 0.8], toxica: [0.8, 1.1, 0.4, 0.9], gritos: [0.9, 1, 0.3, 0.9], brutos: [0.35, 0.8, 1.9, 0.3], suelo: [0.8, 0.2, 0.3, 0.1] };
/** Una partida de mentira: la defensa reparte su fuerza por lados, refuerza por donde le pegan y vuelve a lo suyo. */
export function partida(M, azar = false, hordas = 16) {
  const arma = [rnd(), rnd() * 0.8, rnd() * 0.6, rnd() * 0.5], sa = arma.reduce((a, b) => a + b, 0), D = Array.from({ length: 8 }, () => 0.15 + rnd() * rnd() * 2), listo = 0.15 + rnd() * 0.5, mal = rnd() * 8 | 0; D[mal] *= 0.25; let tot = 0;
  for (let w = 1; w <= hordas; w++) {
    const n = 8 + 6 * w + 0.9 * w ** 2.35, fuerza = (20 + w * 13) * 1.05, sD = D.reduce((a, b) => a + b, 0); let G = M.planea(w, n); if (azar && w > 3) G = G.map((g) => ({ ...g, r: rnd() * 8 | 0, m: rnd() * MODOS.length | 0 })); const carga = Array(8).fill(0); for (const g of G) carga[g.r] += g.n;
    for (const g of G) { const k = MODOS[g.m], e = EFI[k.id].reduce((a, v, i) => a + v * arma[i], 0) / sa, d = fuerza * D[g.r] / sD * 8 * 0.42 * e * (g.n / Math.max(1, carga[g.r])) * (0.8 + rnd() * 0.4), pasa = Math.max(0, g.n - d) / g.n; g.nota = pasa * (0.8 + rnd() * 0.3); tot += Math.max(0, g.n - d) * (w > 3 ? 1 : 0) / n; const m = Math.round(Math.min(12, g.n)); for (let i = 0; i < m; i++) M.cae(g.r, rnd() * sa < arma[1], rnd() < 0.4, rnd() * sa < arma[3] * 0.6); }
    for (let r = 0; r < 8; r++) D[r] = D[r] * (1 - listo) + (0.35 + 6 * carga[r] / n * (0.4 + rnd() * 0.6)) * listo * (r === mal && rnd() < 0.7 ? 0.3 : 1); M.aprende(G);
  } return tot / (hordas - 3);
}
const mide = (base, n, azar) => { let s = 0; for (let i = 0; i < n; i++) { siembra(5000 + i); s += partida(new Mente(base), azar); } return s / n; };
if (process.argv[1].endsWith('entrena.mjs')) paso(true, () => {
  const gen = +process.argv[2] || 60, T = 48; siembra(7); let P = Array.from({ length: T }, () => nuevo(ENTRADAS));
  for (let g = 0; g < gen; g++) { const S = Array.from({ length: 14 }, (_, i) => g * 100 + i + 1); for (const q of P) { let s = 0; for (const k of S) { siembra(k); s += partida(new Mente([q], 3)); } q.f = s / S.length; } siembra(90000 + g); if (g < gen - 1) { const L = [...P].sort((a, b) => b.f - a.f); if (g % 10 === 0) console.log('generación', g, 'mejor', L[0].f.toFixed(3), 'media', (P.reduce((a, q) => a + q.f, 0) / T).toFixed(3)); P = evoluciona(P, ENTRADAS, 0.3, 1); } }
  P.sort((a, b) => b.f - a.f); const B = P.slice(0, 14).map((q) => ({ n: q.n, g: q.g.map((c) => [c[0], c[1], Math.round(c[2] * 100) / 100, c[3]]) })); console.log('al azar', mide(B, 200, true).toFixed(3), '· sin entrenar', mide([], 200).toFixed(3), '· entrenada', mide(B, 200).toFixed(3));
  fs.writeFileSync(new URL('../../src/game/mente_base.js', import.meta.url), '// Redes ya entrenadas con tools/mente/entrena.mjs. No editar a mano.\nexport const BASE = ' + JSON.stringify(B) + ';\n');
});
