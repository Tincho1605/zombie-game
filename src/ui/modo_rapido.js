// Partida rápida vista desde la aplicación: su propia pantalla (pocos botones, grandes y con dibujo), avisos, cartas y final.
import { rapida, TROPA, ATAQUES, HORDAS } from '../game/rapida.js'; import { HQ } from '../game/map.js'; import { svg } from './icons.js'; import { Seguir } from './seguir.js'; import { clear } from '../game/savegame.js'; import { Guia } from './guia.js';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), $ = (s, r = document) => r.querySelector(s), foto = (id) => `assets/rap/${id}.webp`, mmss = (t) => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const TECLAS = { mortar: 'Z', air: 'X', misil: 'C' }, DIBUJO = { g_rifle: 'rifle', g_turret: 'turret', g_tank: 'tank' };
/** Los botones y contadores del modo rápido. */
export class RapidaUI {
  constructor(app) {
    this.app = app; const e = this.el = document.createElement('div'); e.id = 'rap'; e.hidden = true; $('#hud').append(e);
    e.innerHTML = `<div class="r-izq"><div class="r-din">${svg('coin')}<b>0</b></div><div class="r-base">${svg('hq')}<u><i></i></u></div></div>
      <div class="r-top"><div class="r-pips">${Array.from({ length: HORDAS }, (_, i) => `<i>${svg(i === HORDAS - 1 ? 'corona' : 'skull')}</i>`).join('')}</div><div class="r-est"><b></b><u><i></i></u></div></div>
      <button class="r-ya" aria-label="Empezar ya la horda">${svg('play')}<b>¡Ya!</b><span></span></button>
      <div class="r-tropa">${TROPA.map((t, i) => `<button data-t="${t.id}" aria-label="${t.n}"><img src="${foto(t.id)}" alt=""><b>${t.n}</b><span>${svg('coin', 'xs')}<em></em></span><kbd>${i + 1}</kbd><small></small></button>`).join('')}</div>
      <div class="r-ataq">${ATAQUES.map((t) => `<button data-p="${t.id}" aria-label="${t.n}"><img src="${foto(t.id)}" alt=""><i></i><b>${t.n}</b><kbd>${TECLAS[t.id]}</kbd><small></small></button>`).join('')}</div>`;
    e.onclick = (ev) => { const b = ev.target.closest('button'); if (!b || app.state !== 'play') return; if (b.dataset.t) app.pick(b.dataset.t); else if (b.dataset.p) app.ctl.setMode(b.dataset.p); else { const p = app.game.adelanta(); if (p) app.overlay.float(HQ.x, HQ.z, `+${p}`); app.audio.play('click'); } };
    this.b = Object.fromEntries([...e.querySelectorAll('[data-t],[data-p]')].map((b) => [b.dataset.t || b.dataset.p, b])); this.pips = [...e.querySelectorAll('.r-pips i')]; this.q = {}; for (const [k, s] of Object.entries({ din: '.r-din b', base: '.r-base', bar: '.r-base u i', est: '.r-est b', prog: '.r-est u i', top: '.r-top', ya: '.r-ya', yaN: '.r-ya span' })) this.q[k] = $(s, e);
  }
  set(k, v) { const e = this.q[k]; if (e._v !== v) { e._v = v; e.textContent = v; } }
  /** Marca un botón como recién estrenado hasta que se use. */
  nuevo(id) { this.b[id].classList.add('nuevo'); }
  update(g, dt) {
    if ((this.t = (this.t || 0) - dt) > 0) return; this.t = 0.08; const R = g.rap, C = this.app.ctl, Q = this.q, h = g.hq.hp / g.hq.maxHp; this.set('din', Math.floor(g.supply)); Q.bar.style.transform = `scaleX(${Math.max(0, h)})`; Q.base.className = `r-base ${h < 0.35 ? 'mal' : h < 0.65 ? 'ojo' : ''}`;
    const esp = R.est === 'espera'; this.set('est', esp ? (g.pending || this.app.state === 'cards' ? '' : `${Math.max(0, Math.ceil(R.t))}`) : `HORDA ${g.wave}`); Q.prog.style.transform = `scaleX(${esp ? 0 : Math.max(0, Math.min(1, g.quedan / R.tot))})`; Q.top.classList.toggle('esp', esp); Q.top.classList.toggle('ya', esp && R.t < 5.5);
    const n = g.wave - (esp ? 0 : 1); if (this._n !== n + (esp ? 0.5 : 0)) { this._n = n + (esp ? 0.5 : 0); this.pips.forEach((e, i) => { e.className = i < n ? 'ok' : i === n && !esp ? 'on' : i === n ? 'sig' : ''; }); }
    const y = esp && !g.pending && R.t > 1 && !g.over; Q.ya.hidden = !y; if (y) this.set('yaN', `+${Math.floor(R.t) * 3}`);
    for (const t of TROPA) { const b = this.b[t.id], a = g.abierta(t.id), c = g.cost(t.id), em = $('em', b), ll = a && g.lleno(t.id), v = ll ? 'MÁX' : a ? c : g.vetada?.(t.id) ? 'No' : `Horda ${t.h}`; if (em._v !== v) { em._v = v; em.textContent = v; } b.classList.toggle('cerrada', !a); b.classList.toggle('pobre', a && !ll && g.supply < c); b.classList.toggle('llena', ll); b.classList.toggle('act', C.mode === t.id); }
    for (const t of ATAQUES) { const b = this.b[t.id], k = Math.max(0, Math.min(1, g.espera(t.id))); b.style.setProperty('--k', k); b.classList.toggle('lista', k <= 0); b.classList.toggle('act', C.mode === t.id); const s = k > 0 ? Math.ceil(t.id === 'misil' ? g.rap.tel.reload : g.powers[t.id]) || '' : ''; const e = $('small', b); if (e._v !== s) { e._v = s; e.textContent = s; } }
  }
}
export const ModoRapido = {
  playRapida(sv = null, reto = false) {
    if (!reto) clear('rapida'); const s = this.save.rap ||= { nivel: 1, ayuda: 0, mejor: 0, ganadas: 0 }, g = this.open({ modo: 'rapida', diff: 'normal', perks: {} }), st = this.stage; this.rui ||= new RapidaUI(this); document.body.className = 'ingame rapida'; this.rui.el.hidden = false; this.rui._n = null; for (const b of Object.values(this.rui.b)) b.classList.remove('nuevo');
    if (DEMO) s.nivel = Math.min(2, s.nivel); rapida(g, { nivel: s.nivel, ayuda: s.ayuda, sv }); this.radio.bind(g); this.wireRapida(g); this.fired = true; this.fallback = 1e9; this.cine = []; this.state = 'play'; this.lw = 0; this.primero = false; st.minZoom = 4; st.maxZoom = 130; st.cerco = [HQ.x - 72, HQ.z - 72, HQ.x + 46, HQ.z + 46]; st.zoom = 54; st.zoomGoal = 38; st.look(HQ.x - 13, HQ.z - 13, true); this.view(true);
    this.ctl.enabled = true; this.ctl.artyMove = false; this.tut = s.guia || sv ? null : new Guia(this, 'rapida'); if (sv) this.hud.banner(`HORDA ${g.wave + 1}`, '', '', 2400); else if (s.nivel > 1) this.hud.banner(`NIVEL ${s.nivel}`, '', '', 2400); this.audio.music('calm'); return g;
  },
  wireRapida(g) {
    const H = this.hud, O = this.overlay, on = (k, f) => g.listen(k, f); on('deny', (t) => H.deny(t)); on('combo', (n, b) => H.combo(n, b)); on('float', (x, z, t) => O.float(x, z, t));
    on('oleada', (n, k, L) => { H.banner(n === HORDAS ? 'ÚLTIMA HORDA' : `HORDA ${n}`, '', 'bad', 2300); if (n === HORDAS || n < 3) this.audio.dice(n === HORDAS ? 'q_ultima' : 'q_viene', 3); L.forEach((q) => O.arrow(q.x, q.z, 6, '')); }); on('ronda', (n, p, N) => { H.banner('¡SUPERADA!', `+${p}`, 'good', 2100); if (n < 3) this.audio.dice('q_gana', 3); N.forEach((t) => this.rui.nuevo(t.id)); });
    let avisos = 0; on('entran', (c) => { if (avisos++ < 3) H.banner('¡ENTRAN EN UNA CASA!', 'Lleva tropa a la puerta', 'bad', 2600); O.arrow(c.px, c.pz, 5, 'CASA'); }); on('salvada', (c) => { O.float(c.px, c.pz, 'A SALVO'); }); on('contagio', (c, n, o) => { H.banner(`${n} INFECTADOS MÁS`, o ? 'Van a por la casa de al lado' : '', 'bad', 2600); O.arrow(c.px, c.pz, 6, ''); }); on('vecinos', (n) => O.float(HQ.x, HQ.z, `+${n} de los vecinos`));
    on('fire', (s, x, z) => { if (this.primero || this.save.follow === false || this.ctl.follow) return; this.primero = true; this.ctl.follow = new Seguir(this.stage, s, x, z); }); on('eject', (s, p) => { const f = this.ctl.follow; if (f?.s === s) f.eject(p); });
    on('hq', (k) => { if (k === 'hqlow') H.banner('¡LA BASE!', '', 'bad', 2400); }); on('end', (win) => this.finRapida(g, win));
  },
  /** Tres cartas con dibujo: se elige una y sigue la partida. */
  cartasRapida() {
    const g = this.game, C = g.offer(3); this.state = 'cards'; this.ctl.enabled = false; const m = this.hud.screen(`<div class="r-cartas">${C.map((c, i) => `<button data-i="${i}" style="--i:${i}"><img src="${foto(DIBUJO[c.id] || c.id)}" alt=""><b>${c.v}</b><span>${c.n}</span></button>`).join('')}</div>`), t0 = performance.now(); m.className = 'dim';
    const f = (i) => { if (performance.now() - t0 < 350 || !C[i] || this.state !== 'cards') return; removeEventListener('keydown', k); this.hud.screen(''); g.take(C[i]); g.forma(true); this.state = 'play'; this.ctl.enabled = true; }, k = (e) => { if (/^[1-3]$/.test(e.key)) { e.stopPropagation(); f(+e.key - 1); } }; addEventListener('keydown', k); m.onclick = (e) => { const b = e.target.closest('button'); if (b) f(+b.dataset.i); };
  },
  finRapida(g, win) {
    if (g.reto) return this.finReto(g, win);
    const bar = g.barrio, pt = win ? (clear(g.modo), null) : this.derrota(g), s = this.save.rap || {}, n = win ? HORDAS : g.wave - 1, E = win ? g.estrellas : 0; this.state = 'end'; this.ctl.enabled = false; this.tut = null; this.hud.hint(null); if (bar) this.finBarrio(g, win); else { s.mejor = Math.max(s.mejor, n); if (win) { s.ganadas++; s.nivel++; s.ayuda = 0; s.mejor = 0; } else s.ayuda = Math.min(0.3, (s.ayuda || 0) + 0.1); this.save.runs++; this.store(); } this.finalRapida(g, win, pt, n, E); this.audio.music(win ? 'menu' : 'calm');
  },
  finalRapida(g, win, pt, n, E) {
    const bar = g.barrio, s = this.save.rap || {}, m = this.hud.screen(`<div class="panel end r-fin ${win ? 'win' : 'lose'}"><h2>${win ? '¡Victoria!' : 'Tu base ha caído'}</h2>${bar ? `<p class="lead">${esc(bar.n)}</p>` : ''}${win ? `<div class="r-est3">${[0, 1, 2].map((i) => `<i class="${i < E ? 'on' : ''}" style="--i:${i}">${svg('star')}</i>`).join('')}</div>` : `<div class="r-pips">${Array.from({ length: HORDAS }, (_, i) => `<i class="${i < n ? 'ok' : i === n ? 'on' : ''}">${svg(i === HORDAS - 1 ? 'corona' : 'skull')}</i>`).join('')}</div>`}${win ? '' : this.causa(g.donde)}<div class="stats"><div>${svg('skull')}<b>${g.stats.kills}</b></div><div>${svg('grenade')}<b>${g.stats.best}</b></div><div>${svg('reloj')}<b>${mmss(g.t)}</b></div></div>${pt ? `<button class="big" data-a="pt">Reintentar la horda ${pt.wave + 1}</button>` : `<button class="big" data-a="otra">${win && !bar ? `Nivel ${s.nivel}` : 'Otra vez'}</button>`}<div class="row">${pt ? '<button data-a="otra">Desde el principio</button>' : ''}${!win && g.cinta.length > 35 ? '<button data-a="ver">Repetición</button>' : ''}${bar ? '<button data-a="lugar">Otro lugar</button>' : ''}<button data-a="menu">Menú</button></div></div>`); m.className = 'dim'; m.onclick = (e) => { const a = e.target.closest('button')?.dataset.a; if (a === 'pt') return this.reintenta(pt); if (a === 'ver') return this.otraVez(g, () => this.finalRapida(g, win, pt, n, E)); if (a === 'otra') { if (bar) this.playBarrio(bar); else this.playRapida(); } if (a === 'menu' || a === 'lugar') this.toMenu(); if (a === 'lugar') this.menuBarrio(); };
  },
};
