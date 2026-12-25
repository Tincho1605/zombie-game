// Quién habla por radio: su nombre, la cobertura con la que llega, la onda de lo que suena de verdad y sus palabras, que se encienden al ritmo de la voz y se rompen
// cuando la señal se corta. EN dice dónde está quien habla para marcarlo también sobre el terreno y en el minimapa.
const $ = (s) => document.querySelector(s);
/** v: volumen de ahora (0 a 1). s: la escuadra, el vehículo o el sitio desde el que se habla. */
export const EN = { s: null, v: 0, t: 0, q: '' };
/** En qué momento de la frase (0 a 1) empieza cada palabra: pesan sus letras y las pausas de la puntuación. */
export const compas = (t) => { const W = t.split(' '), p = W.map((w) => 2 + w.length + (/[.!?…]$/.test(w) ? 6 : /[,:;]$/.test(w) ? 3.5 : 0)), n = p.reduce((a, b) => a + b, 0) - (/[.!?…]$/.test(t) ? 6 : 0); let u = 0; return W.map((w, i) => { const r = [w, u / n]; u += p[i]; return r; }); };
export const ONDA = {
  /** Abre el recuadro; sin texto, lo cierra. voz: { ini, dur, k } en segundos del motor de sonido. «rota»: se perdió la señal a mitad de frase. */
  onda(w, t, q, voz) {
    const e = $('#onda'), O = this.on; if (voz === 'rota' && O && e.classList.contains('on')) { const i = O.W.findIndex((s) => !s.classList.contains('ya')); O.W.forEach((s, j) => { if (i >= 0 && j >= i) s.remove(); }); O.tx.append(' —'); e.classList.add('rota'); O.fin = true; clearTimeout(this.oT); this.oT = setTimeout(() => { if (this.on === O) this.onda(); }, 1200); return; }
    clearTimeout(this.oT); if (!t || this.app.save.subs === false) { this.on = null; e.classList.remove('on'); return; }
    e.className = ''; e.innerHTML = `<canvas width="96" height="40"></canvas><i class="cob"><s></s><s></s><s></s><s></s></i><b class="q-${q}">${w}</b> <span class="tx">${compas(t).map(([x]) => `<span>${x}</span>`).join(' ')}</span>`; const c = $('#onda canvas'); this.on = { q, voz: voz || null, W: [...e.querySelectorAll('.tx span')], C: compas(t).map((x) => x[1]), tx: e.querySelector('.tx'), c: c.getContext('2d'), col: getComputedStyle(e.querySelector('b')).color, B: [...e.querySelectorAll('.cob s')], n: -1 }; if (!voz) e.classList.add('fija'); e.classList.add('on');
  },
  /** Cada fotograma: la onda, las barras y por qué palabra va. */
  pintaOnda(A) {
    const O = this.on; if (!O?.voz || !A.c) return; const t = A.c.currentTime, V = O.voz, R = A.rad, u = (t - V.ini) / V.dur, roto = !!R?.cortes.some(([a, d]) => t >= a && t < a + d), D = R?.onda, c = O.c, viva = !O.fin && D;
    c.clearRect(0, 0, 96, 40); c.strokeStyle = O.col; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath(); let m = 0; if (viva) for (let i = 1; i < 512; i++) if (D[i - 1] < 128 && D[i] >= 128) { m = i; break; } for (let i = 0; i <= 47; i++) { const v = viva ? (D[m + i * 10] - 128) / 128 : 0, e = Math.sin(i / 47 * Math.PI) ** 0.6; c.lineTo(i * 96 / 47, 20 + Math.max(-18, Math.min(18, v * 62 * e))); } c.stroke();
    const n = O.fin ? 0 : Math.max(0, Math.round(4 * (1 - V.k) + (roto ? -2 : 0) + 0.2)); if (n !== O.n) { O.n = n; O.B.forEach((s, i) => s.classList.toggle('si', i < n)); } if (O.fin) return; O.W.forEach((s, i) => { const ya = u >= O.C[i]; if (ya && !s.classList.contains('ya')) s.classList.add('ya'); if (roto && ya && !(u >= (O.C[i + 1] ?? 1))) s.classList.add('roto'); });
  },
};
