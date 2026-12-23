// Cámara del desembarco: acompaña al transporte, baja con la gente y entrega el mando cuando el perímetro está hecho.
import { VIAS } from '../game/desembarco.js'; import { HQ } from '../game/map.js';
const $ = (s) => document.querySelector(s);
export class Llegada {
  constructor(app, L, fin) { this.app = app; this.L = L; this.fin = fin; this.t = 0; this.x = L.Z.x; this.z = L.Z.z; const st = app.stage, p = L.s || L; st.zoom = 46; st.zoomGoal = 40; st.look((p.x + L.Z.x * 2) / 3, (p.z + L.Z.z * 2) / 3, true); document.body.classList.add('incine'); $('#sub').textContent = VIAS[L.via].aviso; app.ctl.enabled = false; app.overlay.hide = true; this.salta = () => { if (this.t > 0.6) this.cierra(true); }; addEventListener('keydown', this.salta); addEventListener('pointerdown', this.salta); }
  update(dt) {
    this.t += dt; const { L, app } = this, st = app.stage, p = L.s || L, k = L.f === 'va' ? Math.min(0.62, 18 / Math.max(18, Math.hypot(p.x - L.Z.x, p.z - L.Z.z)) + 0.12) : 1; st.look(L.Z.x + (p.x - L.Z.x) * (1 - k) * 0.55, L.Z.z + (p.z - L.Z.z) * (1 - k) * 0.55); if (L.f === 'baja' && !this.b) { this.b = true; st.zoomGoal = 21; $('#sub').textContent = '¡Abajo, abajo! Perímetro de seguridad y que nadie se quede en campo abierto.'; }
    if (L.f === 'vuelve') { this.v = (this.v || 0) + dt; if (this.v < 0.1) { st.zoomGoal = 27; $('#sub').textContent = 'Aquí no hay nada, Centinela. Lo que haga falta lo levantáis vosotros. Suerte.'; } if (this.v > 4.4) this.cierra(); } if (this.t > 60) this.cierra();
  }
  cierra(ya) { if (this.off) return; this.off = true; removeEventListener('keydown', this.salta); removeEventListener('pointerdown', this.salta); document.body.classList.remove('incine'); $('#sub').textContent = ''; const st = this.app.stage; st.zoomGoal = 30; st.look(HQ.x, HQ.z, ya); this.app.ctl.enabled = true; this.app.overlay.hide = false; this.app.aterriza = null; this.fin(); }
}
