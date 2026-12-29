// Película: la cámara rueda, corta y cambia de escenario sola. Quien mira solo tiene tres botones: otra, grabar y salir.
import { svg } from '../icons.js'; import { SECTORS } from '../../game/map.js'; import { PUEBLOS } from '../../game/ciudad.js'; import { isDeep } from '../../game/nav.js'; import { biomeAt } from '../../game/biomes.js';
import { PLANOS, Sujeto, mano } from './planos.js'; import { Toma, formato, baja } from './rodaje.js'; import { ESCENAS, monta, mantiene, anade } from './escenas.js'; import { cl, mmss, sortea } from './util.js'; import { vestuario, vestidos } from '../../engine/cuerpos.js';
const $ = (s, e = document) => e.querySelector(s), R0 = Math.random, hyp = Math.hypot, TAU = Math.PI * 2, LETRA = '"Barlow Condensed", sans-serif';
/** Cuánto sale cada clase de protagonista. */
const CLASE = { sold: 3.2, zed: 3, band: 2.2, gente: 2, veh: 1.7, aire: 1, sitio: 0.35, misil: 60 };
/** Cada escenario, en segundos: cuándo llega lo más duro, cuánto dura y cuánto tarda en fundirse a negro. */
const DURO = 34, DURA = 68, FUNDE = 0.8;

export class Peli {
  constructor(app) {
    this.app = app; this.on = false; this.escena = null; this.vel = 1; this.negro = 0; this.quieto = 0; this.rot = null; this.toma = null; this.cola = []; this.ult = [];
    const cv = this.cv = document.createElement('canvas'), el = this.el = document.createElement('div'); cv.id = 'velo'; el.id = 'peli'; cv.hidden = el.hidden = true; $('#ov').after(cv); $('#hud').after(el); this.x = cv.getContext('2d');
    el.innerHTML = `<p role="status" hidden></p><nav><button data-p="otra">${svg('play')}<b></b></button><button data-p="rec">${svg('rec')}<b></b></button><button data-p="sal">${svg('close')}<b>Salir</b></button></nav>`;
    const T = { otra: () => this.otra(), rec: () => this.graba(), sal: () => this.sal() }, mueve = () => { this.quieto = 0; };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); mueve(); T[b.dataset.p](); } }); addEventListener('pointermove', mueve); addEventListener('pointerdown', mueve); addEventListener('resize', () => this.mide());
    const TECLA = { ' ': 'otra', arrowright: 'otra', r: 'rec', escape: 'sal', f2: 'sal' };
    addEventListener('keydown', (e) => { if (!this.on) { if (e.key === 'F2' && app.state === 'play') { e.preventDefault(); e.stopImmediatePropagation(); this.entra(); } return; } e.stopImmediatePropagation(); const a = TECLA[e.key.toLowerCase()]; if (!a) return; e.preventDefault(); if (!e.repeat) T[a](); }, true); addEventListener('keyup', (e) => { if (this.on) e.stopImmediatePropagation(); }, true);
  }
  get g() { return this.app.game; }
  mide() { const k = Math.min(devicePixelRatio || 1, 2); this.cv.width = innerWidth * k; this.cv.height = innerHeight * k; this.sucio = true; }

  // ---------- entrar, cambiar y salir ----------
  /** Desde el menú: empieza por un escenario al azar y sigue con los demás hasta que alguien pulse Salir. */
  estreno(id) { this.carga(ESCENAS.find((e) => e.id === id) || this.baraja()); }
  baraja() { if (!this.cola.length) this.cola = [...ESCENAS].sort(() => R0() - 0.5).filter((e) => e !== this.escena); return this.cola.pop(); }
  /** Monta el escenario en un mundo limpio, que no se guarda ni cuenta como partida. */
  carga(E) {
    const A = this.app, sigue = this.on; if (sigue) this.suelta(); const g = A.open({ modo: 'historia', diff: 'normal' }); if (A.radio) A.radio.g = null; document.body.className = 'ingame'; A.fired = true; A.fallback = A.keepT = 1e9; A.tut = null; A.cine = []; A.state = 'play'; A.ctl.enabled = false; monta(g, E); g.stage.look(E.at[0], E.at[1], true); for (let i = 0; i < 30; i++) g.step(0.05); A.view(true); A.audio.music('battle');
    vestuario(A.stage.q); this.vT = 0; this.entra(E); this.negro = 1; this.rot = { t: -0.3, T: 4.6, titulo: E.n, pie: E.d };
  }
  /** Enciende la cámara sobre la partida en curso o sobre un escenario. */
  entra(E = null) {
    const A = this.app, g = this.g; if (this.on || !g || !A.stage || g.over || A.state !== 'play') return; A.vol?.sal(); A.aterriza?.cierra(true); for (const [, f] of A.cine.splice(0)) f(); /* lo que quedara de la entrada se da por visto: si no, al salir no volvía el mando */ this.on = true; this.escena = E; this.antes = { ctl: A.ctl.enabled, vel: A.speed }; A.ctl.enabled = false; A.ctl.follow = null; if (A.tactical) A.setSpeed(0); A.speed = 1; this.vel = 1; A.hud.map?.(false); A.hud.factory?.toggle(null, false); A.overlay.hide = true; document.body.classList.add('encine'); this.el.hidden = this.cv.hidden = false; this.mide(); this.c = this.v = this.cambio = null; this.ult = []; this.vistos = new Set(); this.T = this.negro = this.quieto = this.paso1 = 0; this.eT = g.t; $('[data-p=otra] b', this.el).textContent = E ? 'Otra escena' : 'Otro plano'; $('[data-p=rec]', this.el).hidden = !formato(); this.pinta0(); this.elige();
  }
  suelta() { const A = this.app; this.on = false; this.rot = this.cambio = null; this.negro = 0; this.vel = 1; A.stage.toma(null); A.overlay.hide = false; }
  sal() {
    if (!this.on) return; if (this.toma) this.graba(); const A = this.app, P = this.antes, E = this.escena; this.suelta(); this.escena = null; document.body.classList.remove('encine', 'encine-solo', 'rodando'); this.el.hidden = this.cv.hidden = true; if (E) return A.toMenu(); A.ctl.enabled = P.ctl; A.speed = P.vel;
  }
  /** En un escenario, el siguiente; en una partida, otro plano. */
  otra() { if (!this.escena) return this.elige(); if (!this.cambio) this.cambio = { t: 0, n: 0, E: this.baraja() }; }
  /** Primer toque: graba. Segundo: el vídeo se guarda solo. */
  async graba() {
    if (!this.toma) { if (formato()) this.toma = new Toma(this.app, this.cv); return this.pinta0(); } const t = this.toma; this.toma = null; this.pinta0(); const r = await t.para(); if (r.dur < 0.5 || !r.blob.size) return this.dice('La toma era demasiado corta'); const d = new Date(), n = (q) => String(q).padStart(2, '0'); baja(r.blob, `Horda Cero ${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}.${n(d.getMinutes())}.${n(d.getSeconds())}.${r.ext}`); this.dice(window.escritorio ? 'Vídeo guardado en tu carpeta Vídeos, dentro de Horda Cero' : 'Vídeo guardado en Descargas');
  }
  dice(t) { const p = $('p', this.el); p.textContent = t; p.hidden = false; clearTimeout(this.pT); this.pT = setTimeout(() => { p.hidden = true; }, 4500); }
  pinta0() { const b = $('[data-p=rec]', this.el), s = this.toma ? `Guardar · ${mmss(this.toma.t)}` : 'Grabar'; b.classList.toggle('on', !!this.toma); document.body.classList.toggle('rodando', !!this.toma); if (b.lastChild.textContent !== s) b.lastChild.textContent = s; }

  // ---------- a quién se puede filmar ----------
  /** Todo lo que se ve ahora mismo: [clase, quién, escuadra, interés]. Lo que pelea interesa más. */
  lista() {
    const g = this.g, L = [], E = this.escena, C = this.v || g.stage.target, mas = (k, o, s, p) => { if (p <= 0 || isDeep(o.z) || (E ? hyp(o.x - E.at[0], o.z - E.at[1]) > 96 : !g.explored(o.x, o.z))) return; const d = E ? 0 : hyp(o.x - C.x, o.z - C.z); L.push([k, o, s, p / (1 + (d / 170) ** 2)]); }, cerca = (o, r) => { let n = 0; g.near(o.x, o.z, r, (q) => { if (q !== o && q.hunt) n++; }); return n; };
    for (const s of g.squads) { if (!s.alive) continue; if (s.members.length) { const civ = s.d.civil; for (const m of s.members) if (!m.inside && m.st !== 'down') mas(civ ? 'gente' : 'sold', m, s, 1 + (m.fire > 0 ? 3 : 0) + Math.min(4, cerca(m, 14)) + (m.hp < m.maxHp * 0.6 ? 1.5 : 0) + (s.speed > 1 || s.path?.length ? 0.8 : 0) + (civ ? 0.6 : 0)); } else mas(s.d.air ? 'aire' : 'veh', s, null, 1.4 + (s.targets?.length ? 3 : 0) + (s.path?.length ? 1.2 : 0) + (s.type === 'tank' ? 1 : 0) - (s.d.fixed ? 0.7 : 0)); }
    for (const q of g.guards || []) if (q.an) mas('gente', q, null, 0.5);
    for (const q of g.zeds) { if (q.dead || q.rising || q.dentro) continue; if (q.d.bandit) { if (q.an) mas('band', q, null, 0.8 + (q.tgt ? 3.4 : 0)); } else mas('zed', q, null, (q.hunt ? 0.9 : 0.1) + (q.tgt ? 1.6 : 0) + (q.d.heavy ? 4 : 0) + (q.d.scream ? 2.4 : 0) + (q.burn > 0 ? 2 : 0)); }
    const S = E ? [{ x: E.at[0], z: E.at[1], h: 7, name: E.n }] : [...(g.hq.alive ? [{ x: g.hq.x, z: g.hq.z, h: 8, name: 'Base' }] : []), ...SECTORS.map((s) => ({ x: s.x, z: s.z, h: 8, name: s.name })), ...PUEBLOS.map(([x, z, , name]) => ({ x, z, h: 6, name }))]; for (const q of S) { const d = hyp(q.x - C.x, q.z - C.z); mas('sitio', q, null, d < 260 ? 1.2 * (1 - d / 300) : 0); }
    for (const p of g.proj) if (p.kind === 'missile' && !p.done && p.t > 1) mas('misil', p, null, 40); return L;
  }
  /** Altura de lo que hay en un punto: edificios, muros o coches. */
  bulto(x, z) { const n = this.g.nav, i = n.i(x, z); if (!n.block[i]) return 0; if (!n.tall[i]) return 1.5; const m = this.casas ||= new Map(), id = n.owner[i]; let b = m.get(id); if (b === undefined) { b = this.g.map.buildings.find((q) => q.id === id) || null; m.set(id, b); } return b ? Math.max(5, (b.h || 0) + 1.2) : 3; }
  /** Alguien que se cruza por delante del objetivo: cuerpos pegados a la cámara o entre ella y el protagonista. */
  estorba(v, S, cerca) { const dx = S.x - v.x, dz = S.z - v.z, D = hyp(dx, dz) || 1, ux = cerca ? (v.tx - v.x) / 10 : dx / D, uz = cerca ? (v.tz - v.z) / 10 : dz / D, gr = !cerca && !S.persona, L = cerca ? 2.6 : gr ? Math.min(D - (S.o.d?.radius || 2) * 0.9, 7) : Math.min(D - 0.9, 9), G = this.g, y = v.y; const pega = (q, h) => { if (q === S.o || (q.y || 0) + h < y - 0.5) return false; const a = q.x - v.x, b = q.z - v.z, k = a * ux + b * uz; return k > -0.3 && k < L && Math.abs(a * uz - b * ux) < (cerca ? 0.75 : gr ? 0.5 + 0.42 * Math.max(0, k) : 0.55); }; for (const s of G.squads) { if (Math.abs(s.x - v.x) > 30 || Math.abs(s.z - v.z) > 30) continue; for (const m of s.members) if (pega(m, 2.5)) return true; if (s.veh && s !== S.o && hyp(s.x - v.x, s.z - v.z) < (s.d.radius || 2) + 0.6 && (s.alt || 0) < v.y + 2) return true; } let r = false; G.near(v.x + ux * L / 2, v.z + uz * L / 2, L / 2 + 1.5, (q) => { if (!r && pega(q, 1.75 * q.s)) r = true; }); return r; }
  /** Qué parte del camino entre dos puntos está libre, de 0 a 1. */
  claro(a, b) { const d = hyp(b.x - a.x, b.z - a.z), n = Math.min(70, Math.ceil(d / 0.8)); for (let i = 1; i <= n; i++) { const k = i / n, h = this.bulto(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k); if (h && a.y + (b.y - a.y) * k < h) return (i - 1) / n; } return 1; }

  // ---------- director ----------
  /** Elige protagonista y plano: que se vea bien, que no repita y que en plena pelea se note. */
  elige(o = {}) {
    if (this.cambio) return true; const ant = this.c, pelea = this.g.danger || 0, abre = this.escena && this.T < 4; this.casas = null; let L = o.S ? null : this.lista(); if (L && !L.length) L = [['sitio', { x: this.g.hq.x, z: this.g.hq.z, h: 8, name: 'Base' }, null, 1]];
    // plano y contraplano: tras un soldado que dispara, su blanco; tras un infectado, su presa
    if (L && ant && !abre && R0() < 0.42) { const B = ant.S.blanco?.o, c = B && L.find((q) => q[1] === B); if (c) L = [c]; }
    const G = {}; for (const q of L || []) (G[q[0]] ||= []).push(q); const clase = () => sortea(Object.keys(G).map((k) => [k, (CLASE[k] || 1) * Math.min(1.6, 0.5 + Math.max(...G[k].map((q) => q[3])) / 5) * (ant?.S.k === k ? 0.55 : 1) * (k === 'sitio' && abre ? 14 : 1)]));
    for (let t = 0; t < 34; t++) {
      const S = o.S || (([k, q, s]) => new Sujeto(this.g, k, q, s))(sortea((G[clase()] || L).map((q) => [q, q[3] ** 1.5 * (this.vistos?.has(q[1]) ? 0.25 : 1)])));
      const P = Object.entries(PLANOS).filter(([id, p]) => (o.plano ? id === o.plano : true) && p.para.includes(S.k)); if (!P.length) continue;
      const id = sortea(P.map(([i, p]) => { const u = this.ult.indexOf(i); return [i, (u < 0 ? 1 : 0.06 + u * 0.1) * (ant && ant.P.esc === p.esc ? 0.45 : 1) * (1 + pelea * (p.pega - 1)) * (abre ? (p.esc === 3 ? 9 : 0.05) : 1)]; })), P1 = PLANOS[id]; if (abre && !o.plano && t < 24 && P1.esc !== 3) continue; const c = { id, P: P1, S, t: 0, dt: 0, m: {}, r: { a: R0() * TAU, lado: R0() < 0.5 ? -1 : 1 }, T: P1.dur[0] + R0() * (P1.dur[1] - P1.dur[0]), tapado: 0, muerto: 0 };
      const v = this.calcula(c, 0), y = { x: S.x, y: S.y + S.H * 0.7, z: S.z }; if (t < 30 && !(o.S && t > 12) && (this.bulto(v.x, v.z) > v.y - 0.3 || this.claro(y, v) < 0.97 || (P1.esc < 3 && (S.persona || S.k === 'veh') && this.estorba(v, S)))) continue;
      const b = biomeAt(S.x, S.z); if (b !== this.bio) { this.bio = b; this.app.stage.air = this.app.stage.hz = null; } this.c = c; this.ult = [id, ...this.ult.filter((i) => i !== id)].slice(0, 7); (this.vistos ||= new Set()).add(S.o); if (this.vistos.size > 9) this.vistos.delete(this.vistos.values().next().value); return true;
    }
    return false;
  }
  calcula(c, dt) {
    const v = this.v = { R: 220, S: 50, ...c.P.v }; c.dt = dt; c.P.f(c, v);
    // la cámara no atraviesa paredes ni se mete bajo tierra
    const S = c.S, y = { x: S.x, y: S.y + S.H * 0.75, z: S.z }, q = c.tapa = this.claro(y, v), f = q < 0.97 && !c.P.quieta && c.P.esc < 3 ? Math.max(0.16, q - 0.06) : 1; c.cf = c.cf === undefined ? f : c.cf + (f - c.cf) * Math.min(1, dt * (f < c.cf ? 14 : 2.5)); if (c.cf < 0.99) { v.x = y.x + (v.x - y.x) * c.cf; v.y = y.y + (v.y - y.y) * c.cf; v.z = y.z + (v.z - y.z) * c.cf; }
    v.y = Math.max(isDeep(v.z) ? -9 : 0.26, v.y); v.tono = this.escena?.tono || 'natural'; v.barra = cl((1 - this.app.stage.aspect / 2.39) / 2, 0, 0.14); if (this.app.stage.q === 'low') { v.R *= 0.7; v.dof = 0; } return v;
  }

  // ---------- cada fotograma ----------
  /** dt: tiempo real transcurrido. Se llama antes de colocar la cámara del motor. */
  paso(dt) {
    if (!this.on || !this.g) return; const g = this.g, E = this.escena; if (E) { mantiene(g, dt * this.vel); if (!this.T && !vestidos() && (this.vT = (this.vT || 0) + dt) < 5) { this.negro = 1; if (this.c && this.v) this.app.stage.toma(this.v); return; } if (this.cambio) { this.cambio.t += dt; this.negro = cl(this.cambio.t / FUNDE); } else this.negro = cl(1 - this.T / 1.2); } else if (g.over) return this.sal(); this.T += dt;
    if (E && !this.cambio) { if (!this.paso1 && this.T > DURO) { this.paso1 = 1; anade(g, E, 'horda'); g.after(5, () => anade(g, E, E.golpe)); } if (this.T > DURA) this.otra(); }
    const e = dt * this.vel, c = this.c; if (!c) return this.elige(); c.t += e; c.S.lee(e); const v = this.calcula(c, e); if (!/^(cenital|paisaje)$/.test(c.id)) mano(v, c.t + c.r.a * 9, c.P.esc === 0 ? 0.003 : 0.0045); this.app.stage.toma(v);
    // motivos para cortar: el protagonista ha caído, algo lo tapa, sale un misil, estalla o ya ha durado bastante
    const vivo = c.S.vivo; if (!vivo) c.muerto += e; const tapado = c.tapa < 0.9 && (c.P.quieta || c.P.esc === 3 || c.tapa < 0.3); if ((c.T2 = (c.T2 || 0) - e) <= 0) { c.T2 = 0.25; c.est = (c.S.persona ? c.P.esc < 2 : c.S.k === 'veh' && c.P.esc < 3) && this.estorba(v, c.S); } c.tapado = tapado || c.est ? c.tapado + e * (tapado ? 1 : 0.5) : 0;
    const X = g.empuje, gordo = X && X.t > this.eT && X.r > 11; if (X) this.eT = Math.max(this.eT, X.t); if (gordo && !this.app.red && c.t > 0.5) this.lenta = 1.5; this.lenta = Math.max(0, (this.lenta || 0) - dt); this.vel += ((this.lenta > 0 ? 0.35 : 1) - this.vel) * Math.min(1, dt * 6);
    const mis = c.id !== 'misil' && c.t > 1 && g.proj.find((p) => p.kind === 'missile' && !p.done && p.t > 1.2 && p.t < 2.4); if (mis) return this.elige({ S: new Sujeto(g, 'misil', mis), plano: 'misil' });
    if (gordo && c.t > 0.8 && c.id === 'misil') return this.elige({ S: new Sujeto(g, 'sitio', { x: X.x, z: X.z, h: 8, name: '' }), plano: R0() < 0.6 ? 'dron' : 'paisaje' }); if (c.muerto > 1.1 || c.t > c.T || c.tapado > 0.7) this.elige();
  }
  /** Se llama con la imagen ya pintada: fundidos, título y grabación. Aquí, y no a mitad de fotograma, se cambia de escenario. */
  pinta(dt) {
    if (!this.on || !this.g) return; const { x, cv } = this, w = cv.width, h = cv.height, r = this.rot, X = this.cambio; if (r && (r.t += dt) > r.T) this.rot = null; const hay = this.negro > 0 || this.rot;
    if (this.sucio) x.clearRect(0, 0, w, h); this.sucio = hay; if (this.negro > 0) { x.fillStyle = `rgba(0,0,0,${this.negro})`; x.fillRect(0, 0, w, h); } if (X && this.negro === 1) this.titulo(X.E.n, '', 1); else if (this.rot) this.titulo(r.titulo, r.pie, cl(Math.min((r.t + 0.3) / 0.5, (r.T - r.t) / 0.8)));
    this.toma?.cuadro(); if (this.toma) this.pinta0(); this.quieto += dt; document.body.classList.toggle('encine-solo', this.quieto > 2.6); if (X && this.negro === 1 && ++X.n > 2) this.carga(X.E);
  }
  titulo(a, b, k) { const { x, cv } = this, u = cv.height / 1080, X = cv.width / 2, Y = cv.height * 0.52; x.save(); x.globalAlpha = k; x.textAlign = 'center'; x.fillStyle = '#f4ead7'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 18 * u; x.letterSpacing = `${14 * u}px`; x.font = `700 ${92 * u}px ${LETRA}`; x.fillText(a.toUpperCase(), X, Y); x.letterSpacing = `${1.5 * u}px`; x.font = `500 ${34 * u}px ${LETRA}`; x.fillText(b, X, Y + 56 * u); x.restore(); }
}
export { ESCENAS };
