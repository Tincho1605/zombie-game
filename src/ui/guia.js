// Guía dentro de la partida: un dibujo de lo que hay que pulsar, dos a cuatro palabras y una flecha en el sitio. Cada paso se cumple jugando.
import { TABS } from '../game/data.js';
const hyp = Math.hypot;
export class Guia {
  /** cual: «base» (base montada), «cero» (desembarco) o «rapida». */
  constructor(app, cual = 'base') {
    this.app = app; this.cual = cual; this.i = 0; this.t = 0; this.vistos = {}; const g = this.g = app.game; g.listen('garrison', () => { this.gar = 1; }); g.listen('obra', (o) => { if (o.def.campo) this.campo = 1; });
    this.steps = cual === 'tren' ? this.tren(g) : cual === 'rapida' ? this.rapida(g) : [...(cual === 'cero' ? this.cero(g) : this.base(g)), ...this.comun(g)]; this.sueltos = cual === 'tren' ? this.avisosTren(g) : cual === 'rapida' ? [] : this.avisos(g);
  }
  /** La tarjeta, si su bandeja está abierta; si no, el botón que la abre. */
  carta(t) { const H = this.app.hud, e = H.cards[t]; if (!e) return null; const k = TABS.findIndex((q) => q.list.includes(t)); return H.abierta && H.ti === k ? e : H.tabs.querySelector(`[data-tab="${k}"]`); }
  propias(g) { return g.squads.filter((s) => !s.d.arty && !s.d.fixed && !s.d.npc); }
  base(g) {
    const a = this.app, M = g.sectors.find((s) => s.id === 'mercado');
    return [
      { g: 'izq', t: 'Lanza el misil', v: 'i_misil', at: () => a.horde, ok: () => a.fired }, { ok: () => g.phase === 'war', max: 30 },
      { g: ':E', t: 'Elige tu tropa', v: 'g_tropa', at: () => this.propias(g)[0], ok: () => a.ctl.sel.some((s) => !s.d.arty) },
      { g: 'der', t: 'Mándala aquí', v: 'g_manda', at: () => M, ok: () => this.propias(g).some((s) => s.path.length && hyp(s.path.at(-1).x - M.x, s.path.at(-1).z - M.z) < 24) || M.p > 0 },
      { i: 'flag', t: 'Quédate dentro', v: 'g_dentro', at: () => M, ok: () => M.own, max: 150 },
      { g: 'izq', t: 'Pide refuerzos', v: 'i_refuerzos', el: () => this.carta('mg'), ok: () => g.queue.length > 0 || g.stats.built > 5, max: 90 },
      { g: 'izq', t: 'Envía mineros', v: 'g_mineros', at: () => g.deps[0], ok: () => g.deps.some((d) => d.state !== 'free'), max: 60 },
    ];
  }
  /** Quien llega sin nada: levantar la base, dar trabajo a la gente y fortificarse antes de la primera horda. */
  cero(g) {
    const a = this.app, o = (id) => g.tiene(id) || g.obras.some((q) => q.id === id), M = g.sectors.find((s) => s.id === 'mercado'), sitio = (id) => { if (o(id)) return null; if ((this.sT = (this.sT || 0) - 1) <= 0 || this.sI !== id) { this.sT = 90; this.sI = id; const p = g.sitio(id); this.sP = p && { x: p[0], z: p[1] }; } return this.sP; };
    const obra = (id, t, ok, max) => ({ g: 'izq', t, v: { puesto: 'g_mando', cuartel: 'g_barracones', lab: 'g_lab' }[id], el: () => (a.ctl.mode === id || o(id) ? null : this.carta(id)), at: () => (a.ctl.mode === id ? sitio(id) : o(id) ? g.obras.find((q) => q.id === id) : null), ok, max });
    return [
      obra('puesto', 'Planta el mando', () => o('puesto')), { i: 'wrench', t: 'Se construye solo', v: 'g_solo', at: () => g.obras[0], ok: () => g.tiene('puesto'), max: 60 },
      obra('cuartel', 'Haz los barracones', () => g.tiene('cuartel')), { g: 'izq', t: 'Pide refuerzos', v: 'i_refuerzos', el: () => this.carta('mg'), ok: () => g.queue.length > 0 || g.squads.filter((s) => !s.veh && !s.d.npc).length > 1, max: 90 },
      { g: 'arrastra', t: 'Pon alambre', v: 'g_alambre', el: () => (a.ctl.mode === 'alambre' ? null : this.carta('alambre')), ok: () => this.campo, max: 45 }, obra('lab', 'Monta el laboratorio', () => g.tiene('lab'), 120),
      { g: 'izq', t: 'Envía mineros', v: 'g_mineros', at: () => g.deps[0], ok: () => g.deps.some((d) => d.state !== 'free'), max: 70 }, { g: 'der', t: 'Captura el mercado', v: 'g_mercado', at: () => M, ok: () => M.own, max: 200 },
    ];
  }
  comun(g) {
    const a = this.app, casa = () => { if (!this.casa?.alive) { const s = this.propias(g).find((q) => !q.veh) || g.hq; this.casa = g.map.buildings.filter((b) => b.alive && b.slots && !b.seg && !b.campo).sort((p, q) => hyp(p.x - s.x, p.z - s.z) - hyp(q.x - s.x, q.z - s.z))[0]; } return this.casa; };
    return [
      { g: ':E+der', t: 'Ocupa un edificio', v: 'g_edificio', at: casa, ok: () => this.gar, max: 45 }, { ok: () => !a.hud.pw.ind.hidden, max: 420 }, { g: ':N', t: 'Abre la industria', v: 'g_industria', el: () => a.hud.pw.ind, ok: () => a.hud.factory.open, max: 25 },
      { g: 'izq', t: 'Más armas', v: 'g_armas', el: () => a.hud.tabs.querySelector('[data-tab="2"]'), ok: () => a.hud.abierta && a.hud.ti > 0 && this.t > 2, max: 18 }, { g: ':M', t: 'Abre el mapa', v: 'g_mapa', ok: () => !a.hud.mapa.big.hidden, max: 18 },
    ];
  }
  /** Lo que solo se explica cuando pasa, una vez. */
  avisos(g) {
    return [
      { k: 'convoy', g: ':V', t: 'Protege el convoy', v: 'g_convoy', si: () => g.convoy && !g.convoy.over, at: () => g.convoy?.cars.find((s) => s.alive && !s.done), max: 9 },
      { k: 'tierra', i: 'dig', t: '¡Apártate!', v: 'g_suelo', si: () => g.burrows.some((b) => b.t > 0), at: () => g.burrows.find((b) => b.t > 0), max: 5 },
      { k: 'plaga', g: 'izq', t: 'Mira qué aprenden', v: 'g_plaga', si: () => Object.values(g.memo || {}).some(Boolean), el: () => document.querySelector('#evbox'), ok: () => this.app.hud.factory.open && this.app.hud.factory.tab === 'plaga', max: 9 },
    ];
  }
  /** Primer tramo del modo tren: enganchar un vagón, salir, liberar la estación y volver a subir. */
  tren(g) {
    const a = this.app, U = a.tui, T = g.tren, n0 = T.cars.length, S = () => T.est === 'estacion' && !T.tot, q = (s) => U.el.querySelector(s), at = () => { const O = T.obj; return O && (O.nido || O.gr?.find((s) => s.alive && s.espera) || O.banda?.men.find((m) => !m.dead) || O.at); };
    return [
      { g: 'izq', t: 'Abre el taller', v: 't_taller', el: () => U.q.tal, ok: () => U.abierto || !S(), max: 40 }, { g: 'izq', t: 'Engancha un vagón', v: 't_vagon', el: () => q('[data-buy="torre"]'), ok: () => T.cars.length > n0 || !U.abierto || g.supply < 60, max: 40 },
      { g: 'izq', t: 'En marcha', v: 't_sal', el: () => (U.abierto ? q('.big[data-a="sal"]') : U.vb[2]), ok: () => !S() }, { i: 'rifle', t: 'Disparan solos', v: 't_solos', ok: () => this.t > 6 }, { ok: () => T.est === 'combate', max: 260 },
      { g: 'izq', t: 'Elige una escuadra', v: 't_elige', el: () => U.q.esc.firstElementChild, ok: () => a.ctl.sel.length > 0 || T.est !== 'combate', max: 30 }, { g: 'der', t: 'Mándala al sitio', v: 't_manda', at, ok: () => g.fuera().length > 0 || T.est !== 'combate', max: 40 },
      { ok: () => T.est !== 'combate', max: 400 }, { g: 'izq', t: 'Todos a bordo', v: 't_sube', el: () => U.q.sube, ok: () => !g.fuera().length || T.est !== 'estacion', max: 40 },
    ];
  }
  avisosTren(g) {
    const U = this.app.tui, T = g.tren, ev = (f) => T.ev.find((E) => E.pasos[E.n0] && f(E.pasos[E.n0], E));
    return [
      { k: 'ev', g: 'izq', t: 'Envía un equipo', v: 't_ev', si: () => ev((p) => p.k !== 'elige' && p.k !== 'pasa'), el: () => U.q.ev.querySelector('.go'), ok: () => !T.ev.length || T.ev.some((E) => E.sq || E.manda), max: 12 },
      { k: 'elige', g: 'izq', t: 'Tú decides', v: 't_decide', si: () => ev((p) => p.k === 'elige'), el: () => U.q.ev.querySelector('.ops'), ok: () => !ev((p) => p.k === 'elige'), max: 12 },
    ];
  }
  rapida(g) {
    const a = this.app, R = g.rap, b = (id) => a.rui.b[id], n0 = g.stats.built, P = () => g.squads.filter((s) => !s.d.fixed && !s.d.arty), cerca = () => { let q = null, d = 1e9; for (const z of g.zeds) { const D = hyp(z.x - g.hq.x, z.z - g.hq.z); if (!z.dead && D < d && D > 24) { d = D; q = z; } } return q; };
    const frente = () => { const L = R.lados[0]; return { x: g.hq.x + Math.sin(L.a) * 36, z: g.hq.z + Math.cos(L.a) * 36 }; };
    return [
      { g: 'izq', t: 'Compra tropa', v: 'g_compra', el: () => b('rifle'), ok: () => g.stats.built > n0, max: 40 }, { g: 'izq', t: 'Elige una escuadra', v: 'g_tropa', at: () => P()[0], ok: () => a.ctl.sel.length > 0, max: 25 },
      { g: 'izq', t: 'Muévela', v: 'g_delante', at: () => (a.ctl.sel.length ? frente() : P()[0]), ok: () => P().some((s) => s.fijo !== undefined), max: 25 }, { ok: () => R.est === 'horda' && g.zeds.length > 8 && this.t > 4, max: 60 },
      { g: 'izq', t: 'Pide morteros', v: 'g_morteros', el: () => b('mortar'), ok: () => a.ctl.mode === 'mortar' || g.powers.mortar > 0, max: 25 }, { g: 'izq', t: 'Dispara a la horda', v: 'g_donde', at: cerca, ok: () => g.powers.mortar > 0, max: 14 },
    ];
  }
  update(dt) {
    const a = this.app, on = a.ctl.enabled && a.state === 'play' && !a.ctl.follow; this.t += dt; let s = this.aviso;
    if (s) { s.T += dt; if (s.ok?.() || s.T > s.max) s = this.aviso = null; } else if (on) { s = this.sueltos.find((q) => !this.vistos[q.k] && q.si()); if (s) { this.vistos[s.k] = 1; this.aviso = s; s.T = 0; } }
    if (!s) { s = this.steps[this.i]; if (s && (s.ok() || (s.max && this.t > s.max))) { this.i++; this.t = 0; s = this.steps[this.i]; } if (!s && !this.hecho) { this.hecho = true; if (this.cual === 'rapida') { a.save.rap.guia = true; this.done = true; } else if (this.cual === 'tren') a.save.guiaT = true; else a.save.tut = true; a.store(); } }
    // terminados los pasos, los avisos sueltos siguen atentos un rato y luego se apaga
    if (this.hecho && !this.aviso) { this.fin = (this.fin || 0) + dt; if (this.fin > 420 || this.sueltos.every((q) => this.vistos[q.k])) this.done = true; } const v = on && s?.t ? s : null; this.at = v?.at?.() || null; if (v !== this.dicho) { if (v && v.v !== this.dijo) { this.dijo = v.v; a.audio.dice(v.v); } this.dicho = v; } a.hud.hint(v, v?.el?.());
  }
}
