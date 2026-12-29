// Interfaz de la partida. Regla de la casa: solo se ve lo que hace falta ahora. Abajo, cinco botones redondos que abren su bandeja; arriba, lo que tienes y lo que viene; lo demás aparece
// cuando importa o al pasar el ratón. Con «Interfaz: completa» (html.full) sale todo a la vez.
import { svg } from './icons.js'; import { ONDA } from './onda.js'; import { OBRAS } from '../game/obras.js'; import { UNITS, TABS, OTROS, DE_MAS, POWERS, HQ_LEVELS, PERKS } from '../game/data.js'; import { SECTORS, HQ, NESTS } from '../game/map.js'; import { MATS } from '../game/industry.js'; import { BIOMES, biomeAt } from '../game/biomes.js'; import { Factory } from './factory.js'; import { Mapa } from './mapa.js'; import { Menus } from './menu.js'; import { Panel } from './escuadra.js'; import { gesto } from './gestos.js'; import { Consejo } from './consejo.js'; import { clear } from '../game/savegame.js';
const $ = (s, r = document) => r.querySelector(s), h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }, mmss = (t) => `${t / 60 | 0}:${String(Math.max(0, Math.floor(t % 60))).padStart(2, '0')}`;
/** Orden en que conviene levantar la base: la primera que falta se enciende. */
const ORDEN = ['puesto', 'cuartel', 'refugio', 'lab', 'fundicion', 'taller', 'helipuerto', 'medico', 'plataforma'];
/** Nombre de una palabra para que quepa en una tarjeta: el completo sale en la ficha y en el aviso. */
const corto = (n) => (/^Puesto de /.test(n) ? n.slice(10).replace(/^./, (c) => c.toUpperCase()) : n.replace(/^(\S{5,}) (de|del) .+$/, '$1'));
/** Primera partida de Horda con la base montada: las bandejas se abren con las hordas, para no tenerlo todo encima desde el principio. */
const PRIMERA = { ind: 3, obra: 2, veh: 2, def: 1, apoyo: 1 };
export class Hud {
  constructor(app) {
    this.app = app; this.root = $('#hud'); this.toasts = $('#toasts'); this.tip = $('#tip'); this.factory = new Factory(app); this.mapa = new Mapa(app); this.consejo = new Consejo(app); this.build();
  }
  get full() { return this.app.save.hud === 'full'; }
  // ---------- barra ----------
  build() {
    const b = $('#build'); this.cards = {}; this.ti = 0; this.abierta = false; this.dicho = new Map();
    this.row = h('<div class="row" hidden></div>'); this.tabs = h(`<nav class="tabs" role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${i}" aria-label="${t.name}"><i class="an"></i>${svg(t.icon)}<b>${t.name}</b><kbd>${i + 1}</kbd></button>`).join('')}<button data-a="ind" aria-label="Industria">${svg('pick')}<b>Industria</b><kbd>N</kbd></button><div id="cmd"></div></nav>`); b.replaceChildren(this.row, this.tabs);
    this.tabs.addEventListener('click', (e) => { const q = e.target.closest('button'); if (!q) return; q.blur(); if (q.dataset.a === 'ind') this.factory.toggle(); else if (q.dataset.tab) this.toca(+q.dataset.tab); });
    TABS.forEach((T, k) => T.list.forEach((t) => this.carta(t, k))); this.pw = { ind: $('[data-a=ind]', this.tabs) }; for (const t of ['mortar', 'air', 'turret', 'convoy', 'wall', 'hq']) this.pw[t] = this.cards[t];
    // la bandeja se recoge sola un rato después de alejar el ratón
    const B = $('#bar'); B.addEventListener('pointerenter', () => { this.encima = true; }); B.addEventListener('pointerleave', () => { this.encima = false; this.lejos = 0; });
    this.buildPanel(); $('#bpause').innerHTML = svg('menu'); $('#bpause').onclick = () => this.app.pause(); for (const [id, i] of [['supic', 'supply'], ['popic', 'people'], ['stic', 'hq'], ['evic', 'skull']]) $('#' + id).innerHTML = svg(i);
    $('#mats').onclick = () => this.factory.toggle('minas'); $('#evbox').onclick = () => this.factory.toggle('plaga'); $('#goal').onclick = () => { if (!this.app.game?.mission) this.factory.toggle('aurora'); }; $('#convoy').onclick = () => this.app.ctl.convoy();
    const g = () => this.app.game; this.hover($('#supbox'), () => `<b>Suministros</b><p>Pagan la tropa y las obras. Llegan solos, con cada baja y con cada sector que captures.</p>`, 1); this.hover($('#popbox'), () => `<b>Tropa: ${g().pop} de ${g().popCap}</b><p>Captura sectores${g().cero && !g().tiene('cuartel') ? ' y levanta los barracones' : ''} para poder mandar a más gente.</p>`, 1); this.hover($('#stbox'), () => '<b>Reservas de la base</b><p>Bajan solas. Sin ellas entra menos dinero y la base no cura. Las rellena un convoy.</p>', 1);
  }
  /** Una tarjeta de la bandeja. */
  carta(t, k) {
    const o = OBRAS[t], u = UNITS[t], p = POWERS[t], x = OTROS[t], d = o || u || p || x, c = o ? o.cost || 'Gratis' : u ? u.cost : x && t === 'wall' ? 1 : '', e = h(`<button class="unit ${o ? 'obra' : p ? 'sup' : ''}" data-t="${t}" data-k="${k}" aria-label="${d.name}"><i class="${p || t === 'convoy' ? 'cd' : 'q'}"></i>${svg(d.icon)}<b>${d.corto || d.name}</b><span class="cost"><i>${svg(t === 'wall' ? 'wall' : 'supply', 'xs')}</i><em>${c}</em></span><kbd></kbd><small class="n"></small></button>`);
    e.onclick = () => { e.blur(); this.app.pick(t); }; e.oncontextmenu = (ev) => { ev.preventDefault(); const g = this.app.game, q = g?.queue.findLastIndex((w) => w.type === t); if (q >= 0) g.cancel(q); }; this.hover(e, () => this.ficha(t)); this.row.append(e); this.cards[t] = e; return e;
  }
  /** Lo que se cuenta de cada tarjeta al pasar el ratón: para qué sirve y qué le falta. */
  ficha(t) {
    const g = this.app.game, o = OBRAS[t], u = UNITS[t], p = POWERS[t]; let d = o || u || p || OTROS[t], s = d.desc, n = '';
    if (t === 'hq') { const l = HQ_LEVELS[g.hq.level]; return l ? `<b>Mejorar la base · ${l.cost}</b><p>${l.text}</p>` : '<b>Base al máximo</b>'; } if (o) n = o.nota || 'La levanta tu gente: cuantas más manos, antes.'; else if (p) n = `Recarga: ${p.cd} s`; else if (t === 'wall') n = `Tienes ${g.mats.acero} de acero`; else if (u && !u.fixed) n = `Ocupa ${u.pop} de tropa`; const f = this.falta(g, t); return `<b>${d.name}</b><p>${s}</p><p class="${f ? 'no' : 'dim'}">${f ? `Falta: ${f.n}` : n}</p>`;
  }
  /** Qué impide usar una tarjeta: el nombre y, si es un sitio del mapa, dónde está. */
  falta(g, t) {
    const o = OBRAS[t], d = UNITS[t] || POWERS[t]; if (o) return t !== 'puesto' && !o.campo && !g.tiene('puesto') ? { n: 'Puesto de mando', obra: 'puesto' } : null; if (!d) return (t === 'wall' || t === 'hq') && !g.tiene('puesto') ? { n: 'Puesto de mando', obra: 'puesto' } : t === 'convoy' && g.phase === 'intro' ? { n: 'esperar a la primera horda' } : null;
    if (UNITS[t] ? g.unlocked(d) : g.has(d.req)) return null; const n = UNITS[t] ? g.falta(d) : SECTORS.find((s) => s.id === (d.or || d.req)).name, id = Object.keys(OBRAS).find((k) => OBRAS[k].name === n); return id ? { n, obra: id } : { n, at: g.sectors.find((s) => s.name === n) };
  }
  /** Lo que se ve en una bandeja, en el orden de las teclas. */
  visibles(k) { return TABS[k].list.filter((t) => !this.cards[t].classList.contains('fuera')); }
  /** Pone al día qué bandejas y tarjetas existen: en la interfaz sencilla, lo que ya se puede usar y lo siguiente que se abrirá. */
  reparte(g) {
    const full = this.full, base = g.tiene('puesto'), hq = !!HQ_LEVELS[g.hq.level], S = this.app.save, nuevo = !full && S.inicio === 'base' && S.suelto === false && !g.red && !g.mission && !g.rap, abre = (id) => !nuevo || g.wave >= (PRIMERA[id] || 0); if (nuevo && g.wave >= 4) S.suelto = true; TABS.forEach((T, k) => {
      let sig = false, n = 0; const L = T.list.filter((t) => { const o = OBRAS[t], f = this.falta(g, t); let v = true; if (o?.accion) v = g.tiene('helipuerto'); else if (o) v = !(o.uno && g.tiene(t)) && !f; else if (t === 'hq') v = base && hq; else if (t === 'wall') v = full || g.mats.acero > 0; else if (t === 'convoy') v = !f; else if (f && !full) { v = !sig && base; sig = true; } if (!full && DE_MAS.has(t)) v = false; return v; });
      for (const t of T.list) { const e = this.cards[t], v = L.includes(t); if (e._f === !v) { /* sigue igual */ } else { e._f = !v; e.classList.toggle('fuera', !v); } const kb = v && ++n < 10 ? n : ''; if (e._k !== kb) { e._k = kb; $('kbd', e).textContent = kb; } }
      const b = this.tabs.children[k], v = full || (abre(T.id) && (base || k === 3) && L.some((t) => !this.falta(g, t))); if (b._v !== v) { b._v = v; b.hidden = !v; if (v && this.vistas && g.t > 3) { b.classList.add('nuevo'); setTimeout(() => b.classList.remove('nuevo'), 9000); } }
    }); { const v = full || !abre('ind') ? full : g.tiene('lab') || g.tiene('fundicion') || g.maxMines > 0, b = this.pw.ind; if (b._v !== v) { b._v = v; b.hidden = !v; if (v && this.vistas && g.t > 3) { b.classList.add('nuevo'); setTimeout(() => b.classList.remove('nuevo'), 9000); } } } this.vistas = true; if (this.abierta && this.tabs.children[this.ti].hidden) this.cierra();
  }
  /** Tocar un botón de la barra abre su bandeja; tocarlo otra vez, la recoge. */
  toca(i) { if (this.abierta && this.ti === i) this.cierra(); else this.tab(i); }
  /** Abre una bandeja; sin argumento, la siguiente. «fija»: no se recoge sola hasta que se elija algo. */
  tab(i, fija = false) {
    if (i === undefined) { const n = TABS.length; i = this.ti; for (let q = this.abierta ? 1 : 0; q <= n; q++) { const j = (this.ti + q) % n; if (!this.tabs.children[j].hidden) { i = j; break; } } }
    if (this.factory?.open) this.factory.toggle(null, false); this.ti = i; this.abierta = true; this.fija = fija; this.lejos = 0; this.row.hidden = false; for (const e of this.row.children) e.hidden = +e.dataset.k !== i; this.marca(); this.tip.hidden = true; if (this.app.game && !this.app.game.rap) { this.reparte(this.app.game); this.tk = 0; }
  }
  /** Hace brillar una tarjeta unos segundos. */
  luce(t) { const e = this.cards[t]; e.classList.remove('nuevo'); void e.offsetWidth; e.classList.add('nuevo'); setTimeout(() => e.classList.remove('nuevo'), 5000); }
  cierra() { if (!this.abierta) return false; this.abierta = this.fija = false; this.row.hidden = true; this.marca(); this.tip.hidden = true; return true; }
  marca() { TABS.forEach((T, k) => { const b = this.tabs.children[k], on = this.abierta && k === this.ti; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); }
  // ---------- avisos ----------
  /** Mapa grande: la partida sigue. Clic lleva la cámara; clic derecho da la orden. */
  map(v) { this.mapa.toggle(v); }
  hover(e, f, abajo) { e.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'mouse' || !this.app.game) return; this.tip.innerHTML = f(); this.tip.hidden = false; const r = e.getBoundingClientRect(), t = this.tip.getBoundingClientRect(); this.tip.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + 'px'; this.tip.style.top = (abajo ? r.bottom + 10 : Math.max(8, r.top - t.height - 10)) + 'px'; }); e.addEventListener('pointerleave', () => { this.tip.hidden = true; }); }
  /** Aviso breve; con un punto del mapa, un clic lleva la cámara hasta allí. Nunca más de dos a la vez ni el mismo dos veces en veinte segundos. «mas»: solo en la interfaz completa. */
  toast(t, k = '', ms = 3200, at = null, mas = false) {
    if (mas && !this.full) return; const n = performance.now(); if (n - (this.dicho.get(t) ?? -1e9) < 20000) return; this.dicho.set(t, n); if (this.dicho.size > 60) this.dicho.delete(this.dicho.keys().next().value);
    const e = h(at ? `<button class="toast go ${k}">${t}<em>Ver</em></button>` : `<div class="toast ${k}">${t}</div>`); if (at) e.onclick = () => { if (typeof at === 'function') at(); else this.app.stage.look(at.x, at.z); e.remove(); }; this.toasts.append(e); while (this.toasts.children.length > (this.full ? 3 : 2)) this.toasts.firstChild.remove(); setTimeout(() => e.classList.add('out'), ms); setTimeout(() => e.remove(), ms + 400);
  }
  /** «No se puede»: qué falta, con números, y el contador que toca da un latido. */
  deny(t, n) {
    const g = this.app.game; let q = null; if (/suministros|dinero/.test(t)) { q = 'supbox'; if (n > g?.supply && !g.rap) t = `Te faltan ${Math.ceil(n - g.supply)} suministros`; } else if (/Mando al límite/.test(t)) { q = 'popbox'; t = 'Tropa al máximo: captura un sector'; } else if (/acero/i.test(t)) q = 'mats';
    const e = $('#deny'), c = this.app.ctl.cur, z = this.app.save.ui || 1; e.textContent = t; e.style.left = Math.max(170, Math.min(innerWidth - 170, c.x)) / z + 'px'; e.style.top = Math.max(80, Math.min(innerHeight - 60, c.y - 58)) / z + 'px'; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); const b = q && $('#' + q); if (b) { b.classList.remove('late'); void b.offsetWidth; b.classList.add('late'); }
  }
  banner(a, b = '', k = '', ms = 3400) { const e = $('#banner'); e.className = 'on ' + k; e.innerHTML = `<b>${a}</b><span>${b}</span>`; clearTimeout(this.bt); this.bt = setTimeout(() => { e.className = ''; }, ms); }
  combo(n, bonus) { const rap = this.app.game?.rap; if (!rap && !this.full && n < 30) return; const e = $('#combo'), t = n >= 90 ? 'ANIQUILACIÓN' : n >= 55 ? 'MASACRE' : n >= 30 ? 'CARNICERÍA' : 'BUENA SALVA'; e.innerHTML = `<b>${n}</b><span>${t}</span><small>+${bonus}${rap ? '' : ' suministros'}</small>`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  set(id, v) { const e = this['_' + id] ||= $('#' + id); if (e._v !== v) { e._v = v; e.textContent = v; } }
  /** Paso de la guía: dibujo del gesto y pocas palabras; con `el`, una flecha que bota sobre ese botón. */
  hint(s, el) {
    const e = $('#hint'), f = $('#flecha'); if (!s) { e.hidden = f.hidden = true; e._s = null; return; } if (e._s !== s) { e._s = s; e.innerHTML = `<i>${s.g ? gesto(s.g) : svg(s.i)}</i><b>${s.t}</b><button aria-label="Saltar la guía">${svg('close')}</button>`; $('button', e).onclick = () => this.app.skipTutorial(); e.hidden = false; }
    const r = el?.getBoundingClientRect(); f.hidden = !r?.width; if (r?.width) { const z = this.app.save.ui || 1; f.style.left = (r.left + r.width / 2) / z + 'px'; f.style.top = r.top / z + 'px'; f.classList.toggle('abajo', r.top < 90); if (r.top < 90) f.style.top = r.bottom / z + 'px'; }
  }
  // ---------- cada fotograma ----------
  update(g, dt) {
    this.set('sup', Math.floor(g.supply)); this.set('inc', `+${g.income.toFixed(1).replace('.', ',')}`); this.set('pop', `${g.pop}/${g.popCap}`); $('#popbox').classList.toggle('tope', g.pop >= g.popCap); const st = Math.ceil(g.stock), sb = $('#stbox'); this.set('stock', st ? `${st} %` : 'Sin reservas'); sb.className = 'r ' + (g.stock < 20 ? 'bad' : g.stock < 45 ? 'low' : ''); sb.hidden = !this.full && g.stock >= 60; this.factory.update(g, dt); this.reloj(g);
    if (this.abierta && !this.encima && !this.fija && !(this.app.tut && !this.app.tut.hecho)) { this.lejos = (this.lejos || 0) + dt; if (this.lejos > 5.5) this.cierra(); } this.consejo.update(g, dt);
    this.tk = (this.tk || 0) - dt; if (this.tk > 0) return; this.tk = 0.15; this.reparte(g); this.objetivo(g); if (this.full) this.detalle(g); if (this.abierta) for (const t of TABS[this.ti].list) if (!this.cards[t]._f) this.estado(g, t);
    const f = g.queue[0], O = g.obras.find((o) => !o.campo) || g.obras[0]; TABS.forEach((T, k) => { const L = T.list, p = f && L.includes(f.type) ? 1 - f.t / f.max : O && L.includes(O.id) ? O.p : k === 4 && g.powers.mortar > 0 && this.full ? 0 : -1, a = this.tabs.children[k].firstChild, v = p < 0 ? '' : (p * 100 | 0) + '%'; if (a._v !== v) { a._v = v; a.style.setProperty('--p', v || '0%'); a.classList.toggle('va', p >= 0); } });
    { const v = this.app.ctl.mode; for (const e of this.row.children) if (e._a !== (e.dataset.t === v)) { e._a = e.dataset.t === v; e.classList.toggle('act', e._a); } this.pw.ind.classList.toggle('on', this.factory.open); this.pw.ind.classList.toggle('ready', this.full && g.idle >= 3 && g.deps.some((d) => d.seen && !g.canMine(d))); } this.convoyBox(g); this.panel(g); this.mapa.draw(g); if (!this.mapa.big.hidden) this.mapa.draw(g, true);
  }
  /** Estado de una tarjeta: precio, recarga, cola y qué falta. */
  estado(g, t) {
    const e = this.cards[t], o = OBRAS[t], U = UNITS[t], P = POWERS[t], em = $('em', e), f = this.falta(g, t); let c = '', poco = false, listo = false, hecho = 0, n = '', cd = 0;
    if (f) c = corto(f.n); else if (o?.accion) { c = g.vueloCd > 0 ? `${Math.ceil(g.vueloCd)}\u00a0s` : o.cost; poco = g.supply < o.cost || g.vueloCd > 0; }
    else if (o) { const q = g.obras.find((w) => w.id === t); c = q && o.uno ? `${Math.floor(q.p * 100)}\u00a0%` : o.cost ? (o.acero ? `${o.cost} · ${o.acero} ac` : o.cost) : 'Gratis'; poco = !q && (g.supply < o.cost || (o.acero || 0) > g.mats.acero); hecho = q ? q.p : 0; n = o.uno ? '' : g.hechas.filter((w) => w.id === t).length || ''; listo = !q && !poco && !o.campo && ORDEN.find((k) => !g.tiene(k) && !g.obras.some((w) => w.id === k)) === t; }
    else if (P) { const max = P.cd * g.mod.powerCd; cd = g.powers[t] / max; c = cd > 0 ? `${Math.ceil(g.powers[t])}\u00a0s` : 'Listo'; listo = cd <= 0; }
    else if (t === 'convoy') { c = g.convoy ? 'En camino' : g.convoyCd > 0 ? `${Math.ceil(g.convoyCd)}\u00a0s` : 'Listo'; cd = g.convoy ? 0 : g.convoyCd / 55; listo = !g.convoy && g.convoyCd <= 0 && g.stock < 70; } else if (t === 'wall') { c = 1; poco = g.mats.acero < 1; } else if (t === 'hq') { c = HQ_LEVELS[g.hq.level].cost; poco = g.supply < c; listo = !poco; }
    else { c = U.fixed ? g.cost(t) : U.cost; const q = g.queue.filter((w) => w.type === t).length, a = g.queue[0]; poco = g.supply < c || (!U.fixed && g.pop + U.pop > g.popCap); n = U.fixed ? (t === 'claymore' ? g.mines.length : g.squads.filter((s) => s.type === t).length) || '' : q || ''; hecho = a?.type === t ? 1 - a.t / a.max : 0; }
    const s = `${f ? 'l' : ''}${poco ? 'p' : ''}${listo ? 'r' : ''}`; if (e._s !== s) { e._s = s; e.classList.toggle('lock', !!f); e.classList.toggle('poor', !f && poco); e.classList.toggle('ready', !f && listo); $('.cost i', e).innerHTML = f || P || t === 'convoy' ? '' : svg(t === 'wall' ? 'wall' : 'supply', 'xs'); } if (e._c !== c) { e._c = c; em.textContent = c; } if (f) n = '#'; if (e._n !== n) { e._n = n; const w = $('.n', e); if (n === '#') w.innerHTML = svg('lock', 'xs'); else w.textContent = n; } const v = P || t === 'convoy' ? cd : hecho; if (e._q !== v) { e._q = v; e.firstChild.style.transform = `scaleY(${v})`; }
  }
  /** Arriba en el centro: qué viene y cuándo. Antes de la primera horda no hay nada que contar. */
  reloj(g) {
    if (g.mission) return $('#wavebox').classList.toggle('hot', g.nextWave < 1e8 && g.nextWave - g.t < 12); const e = $('#wavebox'), T = g.phase === 'tide', q = T ? g.tideEnd - g.t : g.nextWave - g.t, on = T || g.phase === 'war'; if (e.hidden === on) e.hidden = !on; if (!on) return;
    this.set('wname', T ? (g.fly ? 'Despegue' : 'Aguanta') : `Horda ${g.wave + 1}${g.dark ? ' · noche' : ''}`); this.set('wtime', mmss(Math.max(0, q))); this.wm = Math.max(q, this.wm0 === (T ? -1 : g.wave) ? this.wm || 0 : 0); this.wm0 = T ? -1 : g.wave; $('#wbar').style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - q / (this.wm || 1))).toFixed(3)})`; e.classList.toggle('hot', T || q < 12);
  }
  /** Qué hay que hacer: una línea; al pasar el ratón se despliega con el detalle. */
  objetivo(g) {
    if (g.mission) return this.objectives(g); const G = g.goal(), n = G.lines.filter((q) => q[2]).length, B = BIOMES[biomeAt(this.app.stage.target.x, this.app.stage.target.z)], t = `<b>${svg('target')}${G.title}<em>${G.lines.length > 1 ? `${n}/${G.lines.length}` : ''}</em></b><div>${G.lines.map(([a, v, ok]) => `<span class="${ok ? 'ok' : ''}">${a}<em>${v}</em></span>`).join('')}<p>${svg(B.icon)}${B.name}<i>${B.pro}</i><i>${B.con}</i></p></div>`, e = $('#goal'); if (e._h !== t) { e._h = t; e.innerHTML = t; }
  }
  /** Lo que solo sale en la interfaz completa: nivel, materiales, plaga y nidos. */
  detalle(g) {
    this.set('lvl', `Nivel ${g.level}`); $('#xpbar').style.transform = `scaleX(${Math.min(1, g.xp / g.xpNeed)})`; this.set('evo', `${Math.round(g.evo * 100)} %`);
    const m = Object.entries(MATS).filter(([k, v]) => !v.rare || g.mats[k] > 0 || g.tech.profunda).map(([k, v]) => `<span style="--c:${v.col}">${v.name}<b>${g.mats[k]}</b></span>`).join('') + `<span style="--c:#f3ecdc">Libres<b>${g.idle}</b></span>`, M = $('#mats'); if (M._h !== m) { M._h = m; M.innerHTML = m; }
    const n = g.nests.map((q) => +q.alive).join(''), N = $('#nests'); if (N._h !== n) { N._h = n; N.innerHTML = [...g.nests].sort((a, b) => !!b.mother - !!a.mother).map((q) => `<i class="${q.alive ? 'on' : ''} ${q.mother ? 'm' : ''}">${svg('nest')}</i>`).join(''); }
  }
  convoyBox(g) {
    const e = $('#convoy'), C = g.convoy, n = C ? C.cars.filter((s) => s.type === 'truck' && s.alive && !s.done).length : 0; if (!n) { e.hidden = true; return; } const s = C.cars.find((q) => q.alive && !q.done), d = Math.round(Math.hypot(s.x - HQ.x, s.z - HQ.z) / 10) * 10; if (C.cars.some((q) => q.alive && q.hurt > 0)) C.red = g.t; const red = C.red && g.t - C.red < 4;
    e.hidden = false; e.className = red ? 'bad' : ''; const t = `${svg('truck')}<b>${red ? 'Atacan el convoy' : 'Convoy'}</b><span>${d} m</span><kbd>V</kbd>`; if (e._h !== t) { e._h = t; e.innerHTML = t; }
  }
  // ---------- pantallas ----------
  screen(html) { const m = $('#modal'); m.innerHTML = html || ''; m.hidden = !html; return m; }
  perks() { const s = this.app.save, m = this.screen(`<div class="panel"><h2>Mejoras permanentes</h2><p class="dim">Ganas medallas en cada partida, también cuando pierdes. Tienes <b>${s.medals}</b>.</p><div class="perks">${PERKS.map((p) => { const l = s.perks[p.id] || 0, c = p.cost[l]; return `<button data-p="${p.id}" ${c === undefined || c > s.medals ? 'disabled' : ''}>${svg(p.icon)}<b>${p.name}</b><span>${p.text}</span><i>${'●'.repeat(l)}${'○'.repeat(p.max - l)}</i><em>${c === undefined ? 'Completa' : c + ' medallas'}</em></button>`; }).join('')}</div><button data-a="back">Volver</button></div>`); m.className = ''; m.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return this.menu(); const p = PERKS.find((q) => q.id === b.dataset.p), l = s.perks[p.id] || 0; s.medals -= p.cost[l]; s.perks[p.id] = l + 1; this.app.store(); this.perks(); }; }
  level(g, cards, done) { const N = ['Común', 'Rara', 'Legendaria'], m = this.screen(`<div class="lvl"><h2>Nivel ${g.level}</h2><p>${g.red ? 'Vale para todo el equipo: cuenta la primera que alguien elija' : 'Elige una mejora para esta partida'}</p><div class="cards">${cards.map((c, i) => `<button class="card r${c.r}" data-i="${i}" style="--i:${i}"><small>${N[c.r]}</small>${svg(c.icon)}<b>${c.name}</b><span>${c.text}</span><i>${c.max > 1 && c.max < 9 ? '●'.repeat(g.cards[c.id] || 0) + '○'.repeat(c.max - (g.cards[c.id] || 0)) : ''}</i><kbd>${i + 1}</kbd></button>`).join('')}</div></div>`); m.className = 'dim'; const t0 = performance.now(), f = (i) => { if (performance.now() - t0 < 350 || !cards[i]) return; removeEventListener('keydown', k); this.screen(''); done(cards[i]); }, k = (e) => { if (/^[1-4]$/.test(e.key)) { e.stopPropagation(); f(+e.key - 1); } }; addEventListener('keydown', k); m.onclick = (e) => { const b = e.target.closest('.card'); if (b) f(+b.dataset.i); }; return () => { removeEventListener('keydown', k); this.screen(''); }; }
  end(g, win, s, pt) { const S = g.stats, m = this.screen(`<div class="panel end ${win ? 'win' : 'lose'}"><h2>${win ? 'La plaga retrocede' : 'Tu base ha caído'}</h2><p class="dim">${win ? `El Aurora ha dispersado el antígeno sobre los cuatro biomas. Salvaste a ${g.total.saved} supervivientes y equipaste a la tropa ${g.total.kits} veces.` : `Aguantaste ${mmss(g.t)} y destruiste ${S.nests} de ${NESTS.length} nidos. Muestras: ${Object.keys(g.samples).length} de 4. Las medallas te ayudarán en la próxima.`}</p>${win ? '' : this.app.causa(g.donde)}<div class="stats"><div><b>${S.kills}</b><span>Bajas</span></div><div><b>${S.arty}</b><span>Con artillería</span></div><div><b>${S.best}</b><span>Mejor salva</span></div><div><b>${mmss(g.t)}</b><span>Tiempo</span></div></div><p class="medal">${svg('star')} +${g.medals} medallas <em>(${s.medals} en total)</em></p>${g.red ? `<div class="row">${this.app.red?.host ? '<button class="big" data-a="sala">Volver a la sala con todos</button>' : '<p class="dim">El anfitrión puede llevaros de vuelta a la sala.</p>'}<button data-a="menu">Salir</button></div>` : `${pt ? `<button class="big" data-a="pt">Reintentar la horda ${pt.wave + 1}</button>` : ''}<button class="${pt ? '' : 'big'}" data-a="again">Otra partida</button><div class="row">${!win && g.cinta.length > 35 ? '<button data-a="ver">Repetición</button>' : ''}<button data-a="perks">Gastar medallas</button><button data-a="menu">Menú</button></div>`}</div>`); m.className = 'dim'; m.onclick = (e) => { const a = e.target.closest('button')?.dataset.a; if (a === 'sala') this.app.red?.aSala(); if (a === 'pt') return this.app.reintenta(pt); if (a === 'ver') return this.app.otraVez(g, () => this.end(g, win, s, pt)); if (a === 'again') { clear(); this.app.play(); } if (a === 'menu') this.app.toMenu(); if (a === 'perks') { this.app.toMenu(); this.perks(); } }; }
}
Object.assign(Hud.prototype, Menus, Panel, ONDA);
