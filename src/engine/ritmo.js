// Fluidez: elige la calidad según el equipo y la ajusta sola mientras se juega, para que la partida vaya a unos 60 fotogramas por segundo.
/** De más a menos exigente: calidad, resolución interna y si las sombras se rehacen un fotograma sí y otro no. */
export const ESCALA = [['high', 1, false], ['high', 0.85, true], ['mid', 1, false], ['mid', 0.85, true], ['low', 1, false], ['low', 0.8, true], ['low', 0.65, true]];
const PRIMERO = { high: 0, mid: 2, low: 4 };
/** Por dónde empezar con esta tarjeta gráfica: 0 si es dedicada, media si va integrada en el procesador, lo mínimo si no hay ninguna. */
export function segunEquipo(gl) {
  let n = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* algunos navegadores no lo dicen */ }
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(n)) return { n, k: 6, sin: true }; if (/intel.*(hd|uhd|iris|graphics)(?!.*arc)|radeon\(?(tm)?\)? (vega \d+ )?graphics|vega \d+|mali|adreno|powervr/i.test(n) && !/arc|radeon (rx|pro)/i.test(n)) return { n, k: 2 }; return { n, k: 0 };
}
/** Se mezcla con `app`. */
export const RITMO = {
  /** Pone el peldaño `k` de la escala. En una calidad elegida a mano solo baja la resolución interna. */
  peldano(k) {
    const s = this.save, auto = s.auto !== false, a = auto ? 0 : PRIMERO[s.quality], b = auto ? ESCALA.length - 1 : a + (s.quality === 'low' ? 2 : 1); this.esc = k = Math.max(a, Math.min(b, k)); const [q, e, alt] = ESCALA[k]; if (auto) { s.quality = q; s.esc = k; this.store(); } this.stage.nivel(q, e, alt); this.ac = 0; this.quieto = 3;
  },
  /** Al arrancar: la calidad guardada o la que toca por el equipo. Devuelve si las láminas van a media resolución. */
  arranca(gl, prueba) {
    const s = this.save; if (prueba) { this.esc = PRIMERO[s.quality] ?? 0; return s.quality; } const E = this.equipo = segunEquipo(gl); if (s.auto === false) this.esc = PRIMERO[s.quality]; else { this.esc = Math.min(6, s.esc ?? Math.max(E.k, PRIMERO[s.quality] ?? 0)); s.quality = ESCALA[this.esc][0]; } return s.quality;
  },
  cycleQuality() { const s = this.save; if (s.auto !== false) { s.auto = false; s.quality = 'high'; } else if (s.quality === 'low') { s.auto = true; this.peldano(this.equipo?.k ?? 0); return; } else s.quality = s.quality === 'high' ? 'mid' : 'low'; this.peldano(PRIMERO[s.quality]); this.store(); },
  /**
   * Mira cada dos segundos cuánto tarda un fotograma. Si no llega, baja un peldaño; si sobra tarjeta gráfica, lo recupera, y si al recuperarlo vuelve a faltar, tarda cada vez más en intentarlo.
   * Si bajar no sirve de nada (un portátil que ahorra batería, una pantalla de 30 imágenes por segundo) deshace lo bajado y lo deja estar.
   */
  adapt(dt, cpu) {
    if (document.hidden || dt > 0.09) return; this.ft = (this.ft ?? 0.016) * 0.96 + dt * 0.04; this.cpu = (this.cpu ?? 0.004) * 0.96 + cpu * 0.04; this.edadE = (this.edadE || 0) + dt; if (this.quieto > 0) { this.quieto -= dt; return; } if ((this.ac = (this.ac || 0) + dt) < 2) return; this.ac = 0;
    const ft = this.ft, g = this.stage.gpu, k = this.esc, P = this.prob ||= { antes: 0, nada: 0, sube: 24, subio: false };
    if (ft > 0.0205) {
      if (P.antes) { if (ft > P.antes * 0.94) { if (++P.nada >= 2) { this.peldano(P.base); this.quieto = 150; P.antes = P.nada = 0; return; } } else { P.nada = 0; P.base = k; } } else P.base = k;
      if (P.subio && this.edadE < 20) P.sube = Math.min(600, P.sube * 2); P.subio = false; this.edadE = 0;
      if (g && g < 0.010 && this.cpu < 0.011) { P.antes = P.nada = 0; return; } // ni la tarjeta ni el procesador van cargados: lo frena otra cosa
      if (g ? g < ft * 0.55 && this.cpu > g : this.cpu > ft * 0.7) { this.stage.alterna = true; P.antes = P.nada = 0; return; } // el límite es el procesador: con menos resolución se vería peor y no iría mejor
      this.peldano(k + (ft > 0.036 ? 2 : 1)); if (this.esc === k) P.antes = P.nada = 0; else P.antes = ft; // en el último peldaño no hay nada que deshacer
    } else { P.antes = P.nada = 0; if (ft < 0.0175 && k > 0 && this.edadE > P.sube && (g ? g < 0.0085 : true)) { P.subio = true; this.edadE = 0; this.peldano(k - 1); } }
  },
  /** En pantallas de 120 imágenes por segundo o más se dibuja una de cada dos: la mitad de trabajo y de calor. «Sin límite» lo desactiva. */
  toca(t) {
    const L = this.pul ||= [], d = t - (this.ultR ?? t); this.ultR = t; if (d > 1 && d < 60 && L.length < 90) { L.push(d); if (L.length === 90) { L.sort((a, b) => a - b); this.cada = Math.max(1, Math.floor(17.17 / L[30])); } }
    this.nR = (this.nR || 0) + 1; return this.save.fps === 'max' || !(this.nR % (this.cada || 1));
  },
};
