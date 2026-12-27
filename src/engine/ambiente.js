// Ambiente vivo: un lecho de fondo por sitio y hora (grabaciones reales en bucle que se funden entre sí), detalles sueltos a tu alrededor y el tiempo que haga.
// Cada archivo se baja cuando hace falta y se suelta al dejar de usarse: un lecho descomprimido ocupa unos 17 MB.
const MAR = 0.1; // margen a cada lado del bucle, para que la compresión no deje un hueco en la costura
const LECHO = { desierto: ['desierto', 'desierto_n'], nieve: ['nieve', 'nieve_n'], selva: ['selva', 'selva_n'], valle: ['valle', 'valle_n'], ciudad: ['ciudad', 'ciudad_n'], bajo: ['bajo', 'bajo'] };
/** Fuerza de cada lecho. */
const FUERZA = { desierto: 0.5, desierto_n: 0.46, nieve: 0.62, nieve_n: 0.58, selva: 0.5, selva_n: 0.46, valle: 0.5, valle_n: 0.4, ciudad: 0.56, ciudad_n: 0.6, bajo: 0.75, lluvia: 0.5, lluvia_d: 0.6, ventisca: 0.75, fuego: 0.6, horda: 0.5 };
const G = (s) => s.split(' ');
/** Qué se oye de vez en cuando en cada sitio: [de día, de noche, segundos mínimos y máximos entre uno y otro]. */
export const DETALLES = { // (los tiempos se alargan en paso: el fondo acompaña, no reclama)
  desierto: [G('molino puertavieja cuervos2 chapa2 bolsa molino'), G('coyotes1 coyotes2 coyotes3 chotacabras sapos molino'), 15, 40],
  nieve: [G('silbido cuervos2 hielo alud silbido'), G('lobos1 lobos2 lobos3 silbido hielo'), 16, 42],
  selva: [G('aulladores gibon ranas aulladores'), G('ranas sapos gibon buho2'), 14, 36],
  valle: [G('cuervos1 cuervos3 cuervos4 veleta cigarras'), G('buho1 buho2 buho3 buho4 zorro perros2 ranas'), 14, 36],
  ciudad: [G('cuervos1 cuervos3 chapa1 chapa2 verja chirrido contraventana cascotes1 cascotes2 bolsa cable'), G('perros1 perros2 sirena1 sirena2 caja verja chirrido chapa1 contraventana cascotes3 zorro'), 9, 26],
  bajo: [G('hueco puertahierro gotas cascotes1 cascotes2 chirrido'), G('hueco puertahierro gotas cascotes1 cascotes2 chirrido'), 9, 24],
};
export const TRUENOS = G('trueno1 trueno2 trueno3 trueno4 trueno5 trueno6'), LEJOS = G('lejos1 lejos2 lejos3 lejos4 lejos5 lejos6');
const BAJO = new Set([...TRUENOS, ...LEJOS, 'alud']); // vienen de muy lejos: graves y sin sitio exacto
export class Ambiente {
  /** sal: a dónde va el sonido; eco: entradas de resonancia del sitio. */
  constructor(c, sal, eco) {
    this.c = c; this.eco = eco; this.L = {}; this.b = new Map(); this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 20000; this.g = c.createGain(); this.g.connect(this.f).connect(sal); this.prox = 5 + Math.random() * 6; this.truena = 6; this.canon = 25; this.dichos = []; this.on = {}; this.techo = this.ced = 1; this.alver = null; /* avisa a la imagen de lo que va a sonar: rayo, cañonazo lejano o pájaros */
  }
  carga(n) {
    const M = this.b; if (M.has(n)) { const p = M.get(n); M.delete(n); M.set(n, p); return p; } const p = fetch(`assets/amb/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((r) => r && this.c.decodeAudioData(r)).catch(() => null); M.set(n, p);
    const d = [...M.keys()].filter((k) => k.startsWith('d/')); if (d.length > 10) M.delete(d[0]); return p;
  }
  /** Lleva un lecho a esa fuerza (0 a 1) con un fundido de tc segundos; lo arranca si no sonaba y lo suelta cuando lleva un rato callado. */
  nivel(n, v, tc = 2, lado = 0) {
    const c = this.c, t = c.currentTime; let q = this.L[n]; if (v < 0.01) { if (q && !q.fin) { q.fin = t + tc * 5; q.v = 0; q.g?.gain.setTargetAtTime(0, t, tc); } return; }
    q?.p?.pan?.setTargetAtTime(lado, t, 0.6); if (!q) { q = this.L[n] = { v, tc }; this.carga(n).then((b) => { if (this.L[n] !== q) return; if (!b) { q.nulo = true; return; } const s = q.s = c.createBufferSource(), g = q.g = c.createGain(), D = Math.round(b.duration - 2 * MAR); s.buffer = b; s.loop = true; s.loopStart = MAR; s.loopEnd = Math.min(b.duration, MAR + D); g.gain.value = 0; q.p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (q.p.pan) q.p.pan.value = lado; s.connect(g).connect(q.p).connect(this.g); s.start(0, MAR + Math.random() * D * 0.9); g.gain.setTargetAtTime(q.v * (FUERZA[n] || 0.5), c.currentTime, q.tc); }); return; }
    q.fin = 0; if (Math.abs(q.v - v) > 0.012) { q.v = v; q.tc = tc; q.g?.gain.setTargetAtTime(v * (FUERZA[n] || 0.5), t, tc); }
  }
  /** Se aparta mientras alguien habla por radio. */
  cede(k) { this.ced = k; this.g.gain.setTargetAtTime(this.techo * k, this.c.currentTime, k < 1 ? 0.12 : 0.7); }
  limpia() { const t = this.c.currentTime; for (const n in this.L) { const q = this.L[n]; if (q.fin && t > q.fin) { q.s?.stop(); q.p?.disconnect(); delete this.L[n]; this.b.delete(n); } } }
  /** Un detalle suelto, en algún punto de alrededor. cerca: de 0 (lejísimos) a 1. */
  async detalle(n, cerca = Math.random(), v = 1, tarda = 0, donde) {
    const c = this.c, b = await this.carga('d/' + n); if (!b || c.state !== 'running') return; const far = BAJO.has(n), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), e = c.createGain(), lado = donde ?? (Math.random() < 0.5 ? -1 : 1);
    s.buffer = b; s.playbackRate.value = 0.95 + Math.random() * 0.1; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = far ? 9000 : 1500 + 8500 * cerca; g.gain.value = v * (far ? 1 : 0.2 + 0.5 * cerca); if (p.pan) p.pan.value = lado * (far ? Math.random() * 0.35 : 0.25 + Math.random() * 0.6); e.gain.value = far ? 0.25 : 0.55 - 0.3 * cerca;
    s.connect(f).connect(g).connect(p).connect(this.g); g.connect(e); for (const q of this.eco) e.connect(q.g); s.onended = () => { p.disconnect(); e.disconnect(); g.disconnect(); }; s.start(c.currentTime + tarda); this.ultimo = n; return n;
  }
  /** Elige uno que no haya sonado hace poco. */
  elige(L) { const l = L.filter((n) => !this.dichos.includes(n)), n = (l.length ? l : L)[Math.random() * (l.length || L.length) | 0]; this.dichos.push(n); if (this.dichos.length > 5) this.dichos.shift(); return n; }
  /**
   * o: { b: sitio, noche, lluvia, polvo, nieva, fuego (0 a 1), gente: infectados a la vista, peligro (0 a 1), alto: cámara lejos, techo: bajo cubierto, guerra: hay frentes abiertos }
   */
  paso(o, dt) {
    const c = this.c; if (c.state !== 'running') return; const t = c.currentTime, [D, N] = LECHO[o.b] || LECHO.valle, n = Math.min(1, Math.max(0, o.noche || 0)), k = (0.42 + 0.1 * (o.alto || 0)) * (1 - 0.65 * (o.peligro || 0)), en = {}, techo = o.techo ? 1 : 0;
    if (D === N) en[D] = k; else { en[D] = Math.cos(n * Math.PI / 2) * k; en[N] = Math.sin(n * Math.PI / 2) * k; }
    const ll = o.b === 'bajo' ? 0 : o.lluvia || 0; en.lluvia = ll * (1 - techo) * 0.6; en.lluvia_d = ll * techo * 0.6; en.ventisca = Math.max(o.polvo || 0, Math.max(0, (o.nieva || 0) - 0.75) * 1.6) * (o.b === 'bajo' ? 0 : 0.6); en.fuego = (o.fuego || 0) * 0.55; en.horda = (o.gente || 0) * 0.55;
    for (const x of new Set([...Object.keys(this.L), ...Object.keys(en)])) this.nivel(x, en[x] || 0, x === 'horda' || x === 'fuego' ? 0.7 : x in LECHO || x.endsWith('_n') ? 2.4 : 1.6, o.lados?.[x] || 0); this.on = en; this.limpia();
    this.f.frequency.setTargetAtTime(techo ? 1100 : 20000, t, 0.35); this.techo = techo ? 0.7 : 1; this.g.gain.setTargetAtTime(this.techo * this.ced, t, 0.35);
    const calma = 1 - (o.peligro || 0); if ((this.prox -= dt * (0.25 + 0.75 * calma)) <= 0) {
      const [d, noc, a, z] = DETALLES[o.b] || DETALLES.valle; this.prox = (a + Math.random() * (z - a)) * 2.2;
      if (!(ll > 0.4 && o.b !== 'bajo')) { const q = this.elige(n > 0.5 ? noc : d), L = Math.random() < 0.5 ? -1 : 1, ave = /^cuervos/.test(q) && !techo; if (ave) this.alver?.('aves', L); this.detalle(q, ave ? 0.6 : Math.random() * (1 - 0.4 * (o.alto || 0)), (0.55 + 0.45 * calma) * 0.6, 0, L); }
    }
    // primero se ve el rayo; el trueno tarda lo que diga la distancia
    if (ll > 0.35 && (this.truena -= dt) <= 0) { this.truena = 14 + Math.random() * 30; const k = Math.random(), s = this.elige(TRUENOS); this.carga('d/' + s).then(() => { this.alver?.('rayo', 0.35 + 0.65 * k); this.detalle(s, 1, (0.22 + 0.34 * k) * (0.6 + 0.4 * ll), 0.35 + (1 - k) * 3.6); }); }
    if (o.guerra && (this.canon -= dt * calma) <= 0) { this.canon = 100 + Math.random() * 160; const s = this.elige(LEJOS); this.carga('d/' + s).then(() => { this.alver?.('canon', n); this.detalle(s, 0, 0.18 + Math.random() * 0.2, 2 + Math.random() * 2.5); }); }
  }
  calla(tc = 1) { for (const n in this.L) this.nivel(n, 0, tc); }
}
