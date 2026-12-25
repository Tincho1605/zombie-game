// Une lo que se ve con lo que se oye: el rayo antes que el trueno, la bandada con sus graznidos, las pisadas, la boca de quien habla y su recuadro.
import { Aves } from '../engine/aves.js'; import { VISTA } from '../engine/crowd.js'; import { biomeAt } from '../game/biomes.js';
export const SENTIDOS = {
  sentidos(g, dt) {
    const A = this.audio, st = this.stage, V = this.aves ||= new Aves(st), Q = A.tacto; V.update(dt); this.radio?.cuadro(dt); this.hud.pintaOnda(A); VISTA.boca = A.boca; if (Q) Q.cuadro(this.state === 'play' || this.state === 'end' || this.state === 'cine' ? g : null, st, dt); if (!A.amb || A.amb.alver) return;
    const fuera = () => !this.game?.yo?.dentro && !st.bounds && !document.body.classList.contains('bajo'), rapaz = (z) => biomeAt(st.target.x, z ?? st.target.z) !== 'nieve';
    A.amb.alver = (q, k) => { if (q === 'rayo') { if (fuera()) st.relampago(k); A.rad?.tapa(0.45 + 0.5 * k, 0.2 + 0.25 * k); } else if (q === 'canon') { if (k > 0.35 && fuera()) st.relampago(0.4 * k, true); } else if (fuera()) V.suelta(k); };
    // un estallido espanta a los pájaros que hubiera cerca
    A.alza = (x, z) => { const t = performance.now(); if (t - (this.avT || -1e9) < 24e3 || Math.random() < 0.45 || !fuera() || !rapaz() || !st.onScreen(x, z, 0.8)) return; this.avT = t; const a = Math.random() * 6.28, r = 9 + Math.random() * 6, de = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; if (V.suelta(undefined, de)) { A.breve('aleteo', 2, 0.4, A.lado(de.x, de.z), 1, 0, 0.25); A.amb.detalle(Math.random() < 0.5 ? 'cuervos1' : 'cuervos2', 0.7, 0.5, 0.6, A.lado(de.x, de.z)); } };
  },
};
