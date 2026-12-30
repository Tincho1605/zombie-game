// Tutorial de imágenes: una escena del juego en bucle, el gesto que hay que hacer y dos a cuatro palabras. Nada más.
import { gesto } from './gestos.js'; import { svg } from './icons.js';
const $ = (s, r = document) => r.querySelector(s);
/** [escena grabada, gesto (o «i:» e icono), palabras]. Los vídeos los graba tools/tutorial/graba.cjs. */
export const ESCENAS = {
  mando: [['elige', 'izq', 'Elige tu tropa'], ['mueve', 'der', 'Muévela'], ['captura', 'der', 'Captura'], ['refuerzos', 'izq', 'Pide refuerzos'], ['misil', 'izq', 'Lanza el misil'], ['aguanta', 'i:skull', 'Aguanta la horda']],
  base: [['obra', 'izq', 'Levanta tu base'], ['mineros', 'izq', 'Envía mineros'], ['fabrica', ':N', 'Fabrica equipo'], ['convoy', ':V', 'Pide un convoy'], ['rescata', 'der', 'Rescata supervivientes']],
  defensa: [['trinchera', 'arrastra', 'Cava una trinchera'], ['alambre', 'arrastra', 'Tiende alambre'], ['muralla', ':B+arrastra', 'Levanta un muro'], ['torreta', ':C+izq', 'Planta una torreta'], ['minas', 'izq', 'Esconde minas'], ['ocupa', 'der', 'Ocupa un edificio']],
  tropa: [['pausa', ':Espacio', 'Para el tiempo'], ['sector', ':Y', 'Marca dónde disparar'], ['humo', ':I', 'Lanza humo'], ['solos', ':J', 'Que luchen solos'], ['zoom', 'rueda', 'Acércate o aléjate']],
  cielo: [['embarca', 'der', 'Sube al helicóptero'], ['apache', 'der', 'Ataca desde arriba'], ['bombardeo', ':X+izq', 'Pide un bombardeo'], ['canonero', 'izq', 'Llama al cañonero'], ['cohetes', 'izq', 'Lanza los cohetes'], ['nubomba', ':V+izq', 'Una bomba por partida']],
  tuneles: [['tunel', 'der', 'Entra en el túnel'], ['hunde', ':T', 'Hunde el túnel'], ['desactiva', 'der', 'Desactiva la bomba']],
  plaga: [['suelo', 'i:dig', '¡Apártate!'], ['derrumba', 'izq', 'Derriba el edificio'], ['nutox', 'der', 'Rodea los gases'], ['nuzona', 'i:nuclear', 'Nadie puede vivir ahí'], ['numuerto', 'i:skull', 'Se hacen los muertos']],
  nuevo: [['camilla', 'i:medic', 'Cubre la camilla'], ['levanta', 'i:skull', 'No los dejes solos'], ['aprenden', ':N', 'Mira qué aprenden'], ['reto', 'izq', 'Juega el reto']],
  frente: [['piloto', 'der', 'Rescata al piloto'], ['volante', ':Intro', 'Conduce tú'], ['asalto', 'der', 'Asalta la trinchera'], ['excava', 'arrastra', 'Cava con la excavadora'], ['caza', 'izq', 'Llama al caza']],
  modos: [['lugar', 'izq', 'Defiende tu ciudad'], ['casas', 'der', 'Protege las casas'], ['vuelve', 'izq', 'Vuelve a intentarlo'], ['batalla', 'izq', 'Monta tu batalla']],
  mvd: [['mvmapa', 'izq', 'Elige un barrio'], ['mvnido', 'der', 'Destruye los nidos'], ['mvguardia', 'izq', 'Deja una guardia'], ['mvmejora', 'izq', 'Compra mejoras']],
  amigos: [['sala', 'izq', 'Crea una sala'], ['juntos', 'i:people', 'Jugad juntos']],
};
/** Temas de «Cómo se juega», en el orden en que se enseñan: icono y nombre. */
const TEMAS = { mando: ['target', 'Lo básico'], base: ['hq', 'Tu base'], defensa: ['shield', 'Defensa'], tropa: ['rifle', 'Tropa'], cielo: ['apache', 'Desde el cielo'], tuneles: ['dig', 'Túneles'], plaga: ['skull', 'La plaga'], nuevo: ['star', 'La horda aprende'], frente: ['excava', 'En el frente'], mvd: ['flag', 'Montevideo'], modos: ['city', 'Otros modos'], amigos: ['people', 'Con amigos'] };
export const ruta = (e, x) => `assets/tuto/${e}.${x}`, dibujo = (g) => (g.startsWith('i:') ? svg(g.slice(2)) : gesto(g));
/** Baja la escena entera antes de ponerla: así el bucle no depende de que el servidor sepa saltar dentro del archivo. */
export const baja = (e) => fetch(ruta(e, 'webm')).then((r) => (r.ok ? r.blob() : null)).then((b) => b && URL.createObjectURL(new Blob([b], { type: 'video/webm' }))).catch(() => null);
export class Tutorial {
  /** cual: tema con el que empieza, o nada para elegirlo. `fin` se llama al acabar o al saltarlo. `ambos`: se puede volver a la lista de temas (desde el menú). */
  constructor(app, cual, fin, ambos = false) {
    this.app = app; this.fin = fin; this.i = 0; this.ambos = ambos; const m = this.m = app.hud.screen('<div class="tuto"></div>'); m.className = 'title full tutor';
    m.onclick = (e) => { const b = e.target.closest('button'), a = b?.dataset.a; if (b?.dataset.k) { this.app.audio.play('click'); return this.pon(b.dataset.k); } if (b?.dataset.i) return this.ve(+b.dataset.i); if (a === 'teclas') { this.quita(); return this.app.hud.help(() => this.app.tutorial()); } if (a === 'salta') this.salta(); else if (a === 'atras') this.ve(this.i - 1); else if (a === 'sigue' || e.target.closest('figure')) this.ve(this.i + 1); };
    this.k = (e) => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'escape') this.salta(); else if (!this.cual) return; else if (k === 'arrowleft' || k === 'a') this.ve(this.i - 1); else if (/^(arrowright|d| |enter)$/.test(k)) this.ve(this.i + 1); else return; e.preventDefault(); e.stopPropagation(); }; addEventListener('keydown', this.k, true); if (cual) this.pon(cual); else this.lista();
  }
  /** Todos los temas, con la primera imagen de cada uno. */
  lista() {
    this.cual = null; this.v = null; this.app.audio.noDigas(); const s = this.app.save.temas || {}; this.m.firstChild.className = 'tuto temas'; this.m.firstChild.innerHTML = `<h2>Cómo se juega</h2><button class="salta" data-a="salta">Volver ${svg('close')}</button><div class="rej">${Object.entries(TEMAS).map(([k, [i, n]]) => `<button data-k="${k}" class="${s[k] ? 'visto' : ''}" style="background-image:url(${ruta(ESCENAS[k][0][0], 'webp')})">${s[k] ? `<u>${svg('check')}</u>` : ''}<b>${svg(i)}${n}</b></button>`).join('')}<button data-a="teclas" class="tec"><span class="teclas">${['Q', 'W', 'E'].map((k) => `<kbd class="tecla">${k}</kbd>`).join('')}</span><b>Todas las teclas</b></button></div>`;
  }
  pon(cual) {
    this.cual = cual; this.L = ESCENAS[cual]; const c = this.m.firstChild; c.className = 'tuto'; c.innerHTML = `${this.ambos ? `<nav><button data-a="salta">${svg('grid')}Temas</button><b>${TEMAS[cual][1]}</b></nav>` : `<button class="salta" data-a="salta">Saltar ${svg('close')}</button>`}<figure><video muted loop playsinline preload="auto"></video></figure><div class="pie2"><button data-a="atras" aria-label="Anterior">‹</button><div class="que"></div><button class="big" data-a="sigue"></button></div><div class="puntos"></div>`;
    this.v = $('video', c); this.v.muted = true; this.i = -1; this.ve(0);
  }
  ve(i) {
    if (i < 0) return; if (i >= this.L.length) { (this.app.save.temas ||= {})[this.cual] = 1; this.app.store(); return this.salta(); } if (this.i >= 0) this.app.audio.play('click'); this.i = i; const [e, g, t] = this.L[i]; this.app.audio.dice('i_' + e); (this.app.save.lec ||= {})[e] = 1; const v = this.v, ult = i === this.L.length - 1; v.poster = ruta(e, 'webp'); v.removeAttribute('src'); this.trae(e).then((u) => { if (this.v === v && this.L[this.i]?.[0] === e && !this.off && u) { v.src = u; v.play()?.catch(() => {}); } });
    $('.que', this.m).innerHTML = `<i>${dibujo(g)}</i><b>${t}</b>`; $('.pie2 [data-a=sigue]', this.m).innerHTML = !ult ? 'Siguiente ›' : this.ambos ? 'Más temas' : '¡A jugar!'; $('.pie2 [data-a=atras]', this.m).style.visibility = i ? '' : 'hidden'; $('.puntos', this.m).innerHTML = this.L.map((_, j) => `<button data-i="${j}" class="${j === i ? 'on' : j < i ? 'ok' : ''}" aria-label="Paso ${j + 1}"></button>`).join('');
    if (!ult) this.trae(this.L[i + 1][0]);
  }
  trae(e) { return ((this.pre ||= {})[e] ||= baja(e)); }
  /** Un paso atrás: del tema a la lista, y de la lista (o de un tema suelto) fuera. */
  salta() { if (this.ambos && this.cual) this.lista(); else this.cierra(); }
  quita() { if (this.off) return; this.off = true; this.app.audio.noDigas(); removeEventListener('keydown', this.k, true); this.v?.pause(); this.v?.removeAttribute('src'); for (const p of Object.values(this.pre || {})) p.then((u) => u && URL.revokeObjectURL(u)); this.app.tutor = null; this.app.hud.screen(''); }
  cierra() { if (this.off) return; this.quita(); this.fin(); }
}
