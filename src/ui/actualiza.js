// Versiones nuevas, solo en la aplicación de escritorio: una tarjeta en la portada que dice cuál es, cuánto falta por bajar y la instala con un botón. Se pinta aparte del juego, para que salga aunque algo falle al cargar.
const W = window.escritorio, oyen = new Set(); let el = null, reloj = 0, quedan = 0, luego = false;
export const estado = { v: VERSION, fase: 'nada' }; export const alCambiar = (f) => (oyen.add(f), () => oyen.delete(f));
/** Lo que se lee en Ajustes. */
export const enPalabras = () => ({ nada: '', mira: 'Buscando…', dia: 'Al día', baja: `Bajando la ${estado.nueva}: ${Math.round(estado.pct || 0)} %`, lista: `Instalar la ${estado.nueva}`, pone: 'Instalando…', mano: `Descargar la ${estado.nueva || 'nueva'}`, red: 'Sin conexión: probar otra vez' })[estado.fase];
export const instala = () => { if (estado.fase === 'mano') return W.pagina(); if (estado.fase !== 'lista') return W?.busca(); try { window.app?.keep?.(); } catch { /* sin partida que guardar */ } W.instala(); };
const enJuego = () => document.body.classList.contains('ingame');
function pinta() {
  const e = estado, n = `<b>Versión ${e.nueva}</b>`; let h = '';
  if (e.fase === 'baja') h = `${n}<p>Bajando: ${Math.round(e.mb || 0)}${e.de ? ` de ${Math.round(e.de)}` : ''} MB. Puedes jugar mientras tanto.</p><u><i style="transform:scaleX(${(e.pct || 0) / 100})"></i></u>`;
  else if (e.fase === 'lista' && !luego) h = `${n}<p>${quedan ? `Se instala en ${quedan} s y el juego vuelve a abrirse solo.` : 'Lista para instalar. Tarda un momento y el juego vuelve a abrirse solo.'}</p><div><button class="big" data-n="ya">Actualizar</button><button data-n="luego">${quedan ? 'Ahora no' : 'Al cerrar'}</button></div>`;
  else if (e.fase === 'pone') h = `${n}<p>Instalando. El juego se cierra y vuelve a abrirse solo.</p><u class="va"><i></i></u>`;
  else if (e.fase === 'mano') h = `${e.nueva ? n : '<b>Versión nueva</b>'}<p>No se ha podido instalar sola. Bájala y ábrela: tus partidas se conservan.</p><div><button class="big" data-n="ya">Descargar</button></div>`;
  if (!h) { el.hidden = true; return; } el.hidden = false; if (el.h !== h) el.innerHTML = el.h = h;
}
if (W?.version) {
  el = document.createElement('div'); el.id = 'nueva'; el.hidden = true; document.body.append(el);
  el.onclick = (e) => { const a = e.target.closest('button')?.dataset.n; if (!a) return; clearInterval(reloj); quedan = 0; if (a === 'ya') instala(); else { luego = true; pinta(); } };
  W.version((e) => {
    const antes = estado.fase; Object.assign(estado, e);
    // quedó bajada la última vez: se instala al abrir, salvo que ya se esté jugando o se diga que no
    if (e.fase === 'lista' && antes !== 'lista' && e.sola && !enJuego()) { quedan = 8; clearInterval(reloj); reloj = setInterval(() => { if (enJuego()) { clearInterval(reloj); quedan = 0; } else if (--quedan <= 0) { clearInterval(reloj); quedan = 0; instala(); } pinta(); }, 1000); }
    pinta(); for (const f of oyen) f(estado);
  });
}
