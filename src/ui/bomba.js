// Lo que se ve y se oye alrededor de la bomba nuclear y de las zonas contaminadas, igual en todos los modos.
import { Bomba } from './seguir.js'; import { ZONA } from '../game/nuclear.js';
export function avisaNuclear(app, g) {
  const dicho = {}, H = app.hud, O = app.overlay, on = (k, f) => g.listen(k, f);
  on('nuke', (x, z) => { H.banner('BOMBA NUCLEAR', 'Aparta a tu gente', 'bad', 3200); app.audio.dice('q_nuke', 4); if (app.save.follow !== false || g.rap) { app.ctl.follow?.suelta?.(); app.ctl.follow = new Bomba(app.stage, g, x, z); } });
  on('estalla', (x, z) => { H.hush?.(); g.after(9, () => { if (!g.over) O.float(x, z, 'ZONA RADIACTIVA'); }); });
  on('zona', (s, q) => { O.arrow(s.x, s.z, 4, ZONA[q.k].n.toUpperCase()); H.deny(q.k === 'rad' ? 'Radiación: sal de ahí' : 'Gases tóxicos: sal de ahí'); if (!dicho[q.k]) { dicho[q.k] = 1; app.audio.dice('q_zona', 3); } });
}
