// La mente de la horda. Las primeras hordas son de tanteo: grupos pequeños que prueban cada lado y cada forma de atacar. Cada grupo que llega apunta cuánto daño hizo;
// con eso, un puñado de redes neuronales pequeñas elige por dónde, con qué y cuándo viene la siguiente. Las que aciertan se reproducen y las que fallan desaparecen.
// Aquí está solo la parte que piensa (sirve también para entrenarla fuera del juego, ver tools/mente); lo que toca a la partida está en «ataque.js».
import { rnd } from './azar.js'; import { evoluciona, nuevo, piensa } from './neat.js'; import { BASE } from './mente_base.js';
/** Formas de atacar. mix: qué va en el grupo; v: cuánto «cuesta» cada uno; brutos: cuántos por cada cien. */
export const MODOS = [
  { id: 'masa', n: 'en masa', mix: ['man', 'woman', 'man', 'woman', 'man', 'woman', 'runner'], v: 1 },
  { id: 'carrera', n: 'a la carrera', mix: ['runner'], v: 1.5, w: 2 },
  { id: 'toxica', n: 'con tóxicos delante', mix: ['bloat', 'man', 'woman', 'bloat', 'runner'], v: 1.7, w: 3 },
  { id: 'gritos', n: 'con aulladoras', mix: ['man', 'woman', 'runner', 'man', 'woman', 'runner', 'man', 'woman', 'runner', 'man', 'woman', 'scream'], v: 1.4, w: 4 },
  { id: 'brutos', n: 'detrás de los brutos', mix: ['man', 'woman', 'man', 'woman', 'runner'], v: 1.3, brutos: 9, w: 4 },
  { id: 'suelo', n: 'por debajo de la tierra', mix: ['man', 'woman', 'runner'], v: 1.4, w: 5, bajo: true },
];
export const RUMBOS = ['el sur', 'el sureste', 'el este', 'el noreste', 'el norte', 'el noroeste', 'el oeste', 'el suroeste'];
export const ENTRADAS = 14, REDES = 14;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), celda = () => ({ n: 0, v: 0 }), media = (c, d = 0.5) => (c.n ? (c.v + d * 0.6) / (c.n + 0.6) : d), alto = (r, m) => r * MODOS.length + m;
export class Mente {
  constructor(base = BASE, k = REDES) { this.P = Array.from({ length: k }, (_, i) => (base.length ? { n: base[i % base.length].n, g: base[i % base.length].g.map((c) => [...c]), f: 0 } : nuevo(ENTRADAS))); this.R = Array.from({ length: 8 }, celda); this.M = MODOS.map(celda); this.X = Array.from({ length: 8 * MODOS.length }, celda); this.fuego = Array.from({ length: 8 }, () => [0, 0, 0, 0]); this.ult = -1; this.gen = 0; }
  /** Lo que sabe de un plan: cómo fue ese lado, esa forma y las dos juntas, qué mataba allí a los suyos y qué se espera menos la defensa. */
  mira(r, m, w) {
    const R = this.R[r], M = this.M[m], X = this.X[alto(r, m)], F = this.fuego[r], s = Math.max(6, F[0]), d = this.ult < 0 ? 0.5 : Math.min((r - this.ult + 8) % 8, (this.ult - r + 8) % 8) / 4, k = MODOS[m];
    return [media(R) * 2 - 1, 1 / (1 + R.n), media(M) * 2 - 1, 1 / (1 + M.n), media(X, (media(R) + media(M)) / 2) * 2 - 1, 1 / (1 + X.n), F[1] / s, F[2] / s, F[3] / s, d * 2 - 1, k.id === 'carrera' ? 1 : -1, k.brutos ? 1 : -1, cl(w / 14) * 2 - 1, 1];
  }
  /**
   * Reparte una horda en grupos. n: infectados; vale(r): si por ese lado se puede llegar. Devuelve [{ r, m, n, t, red, papel }].
   * Papel: «tanteo» prueba lo que no conoce; «finta» llega antes para atraer el fuego; «golpe» es el ataque de verdad.
   */
  planea(w, n, vale = () => true) {
    const Rs = [...Array(8).keys()].filter(vale), Ms = MODOS.map((q, i) => i).filter((i) => (MODOS[i].w || 0) <= w), out = []; if (!Rs.length) Rs.push(0);
    if (w <= 3) { // tanteo: uno por lado, a ver qué pasa
      const G = Math.min(Rs.length, w + 1), L = Rs.map((r) => [this.R[r].n + rnd() * 0.9, r]).sort((a, b) => a[0] - b[0]).slice(0, G); L.forEach(([, r], i) => { const m = Ms.map((q) => [this.M[q].n + rnd(), q]).sort((a, b) => a[0] - b[0])[0][1]; out.push({ r, m, n: Math.max(2, Math.round(n / G)), t: i * 7, red: i % this.P.length, papel: 'tanteo' }); }); return out;
    }
    // cada red propone su plan favorito; pesan más las que acertaron antes
    const C = []; for (const r of Rs) for (const m of Ms) C.push([r, m, this.mira(r, m, w)]); const V = this.P.map((G, i) => { let b = null; for (const [r, m, X] of C) { const v = piensa(G, X) + rnd() * 0.06; if (!b || v > b.v) b = { r, m, v, red: i }; } return b; }), voto = new Map(); for (const b of V) { const k = alto(b.r, b.m), q = voto.get(k) || { ...b, p: 0, redes: [] }; q.p += 1 + Math.max(0, b.v); q.redes.push(b.red); voto.set(k, q); }
    const L = [...voto.values()].sort((a, b) => b.p - a.p), frentes = Math.min(L.length, w < 6 ? 2 : w < 10 ? 3 : 4), golpe = L.slice(0, frentes), tot = golpe.reduce((a, q) => a + q.p, 0), ex = Math.max(0.08, 0.26 - w * 0.012), nEx = Math.max(1, Math.round(ex * 6)); let resto = n;
    // siempre guarda unos pocos para seguir probando lo que no conoce: si mueves la defensa, lo descubre
    for (let i = 0; i < nEx; i++) { const [r, m] = C.map(([r, m]) => [r, m, this.X[alto(r, m)].n + this.R[r].n * 0.3 + rnd() * 1.5]).sort((a, b) => a[2] - b[2])[0], k = Math.max(3, Math.round(n * ex / nEx)); resto -= k; out.push({ r, m, n: k, t: 3 + i * 9, red: -1, papel: 'tanteo' }); }
    if (w >= 6 && golpe.length > 1) { const q = golpe[golpe.length - 1], k = Math.round(n * 0.1); resto -= k; out.push({ r: q.r, m: Ms.includes(1) ? 1 : 0, n: k, t: 0, red: -1, papel: 'finta' }); }
    golpe.forEach((q, i) => { const k = Math.round(resto * q.p / tot); if (k > 0) out.push({ r: q.r, m: q.m, n: k, t: (w >= 6 ? 13 : 5) + i * Math.max(0, 9 - w * 0.7), red: q.redes[0], redes: q.redes, papel: 'golpe' }); }); return out;
  }
  /** Un infectado que atacaba cae: dónde, y si fue por una explosión, de lejos o en un obstáculo. */
  cae(r, exp, lejos, campo) { const F = this.fuego[r]; F[0]++; if (exp) F[1]++; if (lejos) F[2]++; if (campo) F[3]++; }
  /** Fin de la horda: cada grupo trae su nota (0 nada, 1 un destrozo) y las redes evolucionan. */
  aprende(G) {
    const N = this.P.map(() => []); let peor = null; for (const g of G) { const v = cl(g.nota), p = g.papel === 'golpe' ? 1 : 0.6; for (const c of [this.R[g.r], this.M[g.m], this.X[alto(g.r, g.m)]]) { c.n += p; c.v += v * p; } for (const i of g.redes || (g.red >= 0 ? [g.red] : [])) N[i].push(v); if (g.papel === 'golpe' && (!peor || g.n > peor.n)) peor = g; }
    if (peor) this.ult = peor.r; for (const c of [...this.R, ...this.X]) { c.n *= 0.72; c.v *= 0.72; } for (const c of this.M) { c.n *= 0.86; c.v *= 0.86; } for (const F of this.fuego) for (let i = 0; i < 4; i++) F[i] *= 0.6;
    this.P.forEach((q, i) => { const s = N[i].length ? N[i].reduce((a, b) => a + b, 0) / N[i].length : 0.25; q.f = s; }); if (N.some((q) => q.length)) { this.P = evoluciona(this.P, ENTRADAS, 0.6, 0.6); this.gen++; }
  }
  /** Cuánto promete un lado: lo que ya ha dado y lo poco que se conoce. */
  gana(r) { return media(this.R[r]) + 0.35 / (1 + this.R[r].n); }
  /** Qué forma de atacar le va mejor a ese lado, a juicio de todas las redes (sin ir bajo tierra). */
  forma(r, w, sabe) { if (!sabe) return 0; let b = 0, bv = -1e9; MODOS.forEach((k, m) => { if ((k.w || 0) > w || k.bajo || k.brutos) return; const X = this.mira(r, m, w); let v = rnd() * 0.4; for (const G of this.P) v += piensa(G, X) / this.P.length; if (v > bv) { bv = v; b = m; } }); return b; }
  /** Lo mejor que sabe ahora mismo: el lado y la forma que más daño le han hecho a la defensa. */
  mejor() { let b = null; for (let r = 0; r < 8; r++) for (let m = 0; m < MODOS.length; m++) { const c = this.X[alto(r, m)]; if (c.n < 0.3) continue; const v = media(c, 0.2); if (!b || v > b.v) b = { r, m, v }; } return b; }
  guarda() { const r = (v) => Math.round(v * 100) / 100, C = (L) => L.map((c) => [r(c.n), r(c.v)]); return { P: this.P.map((q) => [q.n, q.g.map((c) => [c[0], c[1], r(c[2]), c[3]])]), R: C(this.R), M: C(this.M), X: C(this.X), F: this.fuego.map((q) => q.map(r)), u: this.ult, g: this.gen }; }
  carga(S) { if (!S?.P) return this; const C = (L) => L.map(([n, v]) => ({ n, v })); this.P = S.P.map(([n, g]) => ({ n, g, f: 0 })); this.R = C(S.R); this.M = C(S.M); this.X = C(S.X); this.fuego = S.F; this.ult = S.u; this.gen = S.g; return this; }
}
