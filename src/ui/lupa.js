// Mando de zoom en pantalla: de verle la cara a un soldado a ver media ciudad. Solo se enseña mientras se usa el zoom o con el ratón en esa esquina.
import { svg } from './icons.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)); let ult = 0, prisa = 0;
/** Un golpe de rueda. Girarla deprisa salta más: el recorrido completo son unas doce muescas. */
export function rueda(st, dy) { const t = performance.now(); prisa = t - ult < 95 ? Math.min(1, prisa + 0.25) : 0; ult = t; st.zoomGoal = cl(st.zoomGoal * Math.exp(Math.sign(dy) * (0.16 + 0.12 * prisa)), st.minZoom, st.maxZoom); }
export class Lupa {
  constructor(app) {
    this.app = app; const el = this.el = document.createElement('div'); el.id = 'lupa'; el.innerHTML = `<button data-z="-1" title="Acercar" aria-label="Acercar">${svg('mas')}</button><input type="range" min="0" max="1000" step="1" title="Zoom" aria-label="Zoom"><button data-z="1" title="Alejar" aria-label="Alejar">${svg('menos')}</button>`; { const m = document.querySelector('#mini'); m.insertBefore(el, m.lastElementChild); } const r = this.r = el.querySelector('input');
    el.addEventListener('click', (e) => { const z = e.target.closest('button')?.dataset.z; if (!z) return; e.target.closest('button').blur(); this.mueve(app.stage.zoomGoal * Math.exp(z * 0.42)); }); r.addEventListener('input', () => { const s = app.stage; this.mueve(s.minZoom * (s.maxZoom / s.minZoom) ** (r.value / 1000)); this.tira = performance.now(); }); r.addEventListener('change', () => r.blur());
  }
  mueve(z) { const s = this.app.stage; this.app.ctl.follow = null; s.zoomGoal = cl(z, s.minZoom, s.maxZoom); }
  update() { const s = this.app.stage; if (performance.now() - (this.tira || 0) < 300) return; const v = Math.round(1000 * Math.log(s.zoomGoal / s.minZoom) / Math.log(s.maxZoom / s.minZoom)); if (v !== this.v) { if (this.v !== undefined && Math.abs(v - this.v) > 2) this.ve = performance.now(); this.v = v; this.r.value = v; } const on = performance.now() - (this.ve ?? -1e9) < 1600; if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } }
}
