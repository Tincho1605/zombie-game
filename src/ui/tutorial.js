// Tutorial de imágenes: una escena del juego en bucle, el gesto que hay que hacer y dos a cuatro palabras. Nada más.
import { gesto } from './gestos.js'; import { svg } from './icons.js';
const $ = (s, r = document) => r.querySelector(s);
/** [escena grabada, gesto (o «i:» e icono), palabras]. Los vídeos los graba tools/tutorial/graba.cjs. */
export const ESCENAS = {
  mando: [['elige', 'izq', 'Elige tu tropa'], ['mueve', 'der', 'Muévela'], ['captura', 'der', 'Captura'], ['refuerzos', 'izq', 'Pide refuerzos'], ['misil', 'izq', 'Lanza el misil'], ['aguanta', 'i:skull', 'Aguanta la horda']],
  vida: [['camina', ':W A S D', 'Muévete'], ['dispara', 'der+izq', 'Apunta y dispara'], ['registra', ':E', 'Registra'], ['tapia', ':X', 'Tapia la casa']],
};
const ruta = (e, x) => `assets/tuto/${e}.${x}`;
export class Tutorial {
  /** cual: «mando» o «vida». `fin` se llama al acabar o al saltarlo. `ambos`: pestañas para ver los dos (desde el menú). */
  constructor(app, cual, fin, ambos = false) {
    this.app = app; this.fin = fin; this.i = 0; const m = this.m = app.hud.screen(`<div class="tuto">${ambos ? `<nav>${[['mando', 'people', 'Mando'], ['vida', 'star', 'Supervivencia']].map(([k, i, n]) => `<button data-k="${k}">${svg(i)}${n}</button>`).join('')}</nav>` : ''}<button class="salta" data-a="salta">Saltar ${svg('close')}</button><figure><video muted loop playsinline preload="auto"></video></figure><div class="pie2"><button data-a="atras" aria-label="Anterior">‹</button><div class="que"></div><button class="big" data-a="sigue"></button></div><div class="puntos"></div></div>`); m.className = 'title full tutor';
    this.v = $('video', m); this.v.muted = true; m.onclick = (e) => { const b = e.target.closest('button'), a = b?.dataset.a; if (b?.dataset.k) return this.pon(b.dataset.k); if (b?.dataset.i) return this.ve(+b.dataset.i); if (a === 'salta') this.cierra(); else if (a === 'atras') this.ve(this.i - 1); else if (a === 'sigue' || e.target.closest('figure')) this.ve(this.i + 1); };
    this.k = (e) => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'escape') this.cierra(); else if (k === 'arrowleft' || k === 'a') this.ve(this.i - 1); else if (/^(arrowright|d| |enter)$/.test(k)) this.ve(this.i + 1); else return; e.preventDefault(); e.stopPropagation(); }; addEventListener('keydown', this.k, true); this.pon(cual);
  }
  pon(cual) { this.cual = cual; this.L = ESCENAS[cual]; for (const b of this.m.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.k === cual); this.i = -1; this.ve(0); }
  ve(i) {
    if (i < 0) return; if (i >= this.L.length) return this.cierra(); if (this.i >= 0) this.app.audio.play('click'); this.i = i; const [e, g, t] = this.L[i]; this.app.audio.dice('i_' + e); const v = this.v, ult = i === this.L.length - 1; v.poster = ruta(e, 'webp'); v.removeAttribute('src'); this.trae(e).then((u) => { if (this.i === i && this.L[i][0] === e && !this.off && u) { v.src = u; v.play()?.catch(() => {}); } });
    $('.que', this.m).innerHTML = `<i>${g.startsWith('i:') ? svg(g.slice(2)) : gesto(g)}</i><b>${t}</b>`; $('.pie2 [data-a=sigue]', this.m).innerHTML = ult ? '¡A jugar!' : 'Siguiente ›'; $('.pie2 [data-a=atras]', this.m).style.visibility = i ? '' : 'hidden'; $('.puntos', this.m).innerHTML = this.L.map((_, j) => `<button data-i="${j}" class="${j === i ? 'on' : j < i ? 'ok' : ''}" aria-label="Paso ${j + 1}"></button>`).join('');
    if (!ult) this.trae(this.L[i + 1][0]);
  }
  /** Baja la escena entera antes de ponerla: así el bucle no depende de que el servidor sepa saltar dentro del archivo. */
  trae(e) { return ((this.pre ||= {})[e] ||= fetch(ruta(e, 'webm')).then((r) => (r.ok ? r.blob() : null)).then((b) => b && URL.createObjectURL(new Blob([b], { type: 'video/webm' }))).catch(() => null)); }
  cierra() { if (this.off) return; this.off = true; this.app.audio.noDigas(); removeEventListener('keydown', this.k, true); this.v.pause(); this.v.removeAttribute('src'); for (const p of Object.values(this.pre || {})) p.then((u) => u && URL.revokeObjectURL(u)); this.app.tutor = null; this.app.hud.screen(''); this.fin(); }
}
