// Cooperativo por dentro: quién está en la partida, qué tropa es de cada cual y las órdenes que antes daba la pantalla directamente.
// Todo lo de aquí se ejecuta igual en todos los ordenadores, dentro de un paso de simulación.
import { HQ } from './map.js'; import { limpio } from './enseres.js'; import { KITS } from './industry.js'; import { DOCTRINE } from './mando.js';

export const Equipo = {
  /** eq[n]: jugador del puesto n. pid: identificador que conserva de una partida a otra. */
  initEquipo() { this.eq = []; this.ins = []; this.ausentes = {}; this.conocidos = {}; this.ofertas = null; },
  /** Cuántas personas juegan ahora; en solitario, una. */
  get gente() { let n = 0; for (const q of this.eq) if (q) n++; return n || 1; },
  /** Cuánto crece algo por cada compañero de más. */
  porGente(k) { return 1 + (this.gente - 1) * k; },
  dueno(s, n) { s.due = n; s.pid = this.eq[n]?.pid || null; },
  /** Entra alguien. En Horda recupera su tropa o recibe una escuadra; en Supervivencia, su personaje. */
  entraJug(q, nuevo) {
    this.eq[q.n] = { n: q.n, nombre: limpio(q.nombre, 'Jugador'), color: q.color | 0, pid: String(q.pid || q.n) }; const p = this.eq[q.n].pid;
    if (this.vida) { const a = this.ausentes[p]; if (a) { delete this.ausentes[p]; this.vuelveVivo(q.n, a); } else { const j = this.jug.find((e) => e.vivo && e.pid === p); if (j) this.toma(j, q.n); else if (q.ficha && !this.conocidos[p]) this.nace(q.ficha, q.n); } return; }
    let suyas = 0; for (const s of this.squads) if (s.pid === p && !s.d.npc) { s.due = q.n; suyas++; } if (this.conocidos[p]) return; this.conocidos[p] = 1;
    if (nuevo && !suyas) { const z = this.nav.free(HQ.x - 12 + q.n * 5, HQ.z + 16, 14), s = this.squad('rifle', z[0], z[1], 3.9); this.dueno(s, q.n); this.emit('toast', `${this.eq[q.n].nombre} llega con una escuadra de fusileros`, 'good'); }
  },
  /** Se va alguien: su tropa queda a las órdenes del anfitrión; su personaje se guarda hasta que vuelva. */
  saleJug(n) {
    const q = this.eq[n]; if (!q) return; this.eq[n] = null; this.ins[n] = null; this.vistas[n] = null; if (this.vida) { for (const j of this.jug) if (j.vivo && j.n === n) this.ausenta(j); return; }
    if (this.cmd.de) this.cmd.de[n] = false; for (const s of this.squads) if (s.due === n) s.due = 0;
  },
  toma(j, n) { j.n = n; j.pid = this.eq[n].pid; j.color = this.eq[n].color; },
  /** Nace el personaje de un jugador. */
  nace(F, n) { if (this.jug.some((j) => j.vivo && j.n === n)) return null; this.over = null; const j = this.naceVivo(F, this.vida.sitio); this.toma(j, n); this.conocidos[j.pid] = 1; this.reveal(j.m.x, j.m.z, 40); this.emit('nace', j); return j; },
  ausenta(j) { const f = { ...this.fichaVivo(j), x: j.m.x, z: j.m.z }; if (j.auto) this.bajaAuto(j); if (j.dentro) f.d = [j.dentro.c.b.id, j.dentro.f, j.dentro.x, j.dentro.z]; if (j.abre) this.cierraCont(j); this.ausentes[j.pid || j.nombre] = f; j.vivo = false; j.fuera = true; j.s.alive = false; this.squads = this.squads.filter((q) => q !== j.s); this.jug = this.jug.filter((q) => q !== j); },
  vuelveVivo(n, f) { const j = this.llegaVivo(f, f.x, f.z); this.cargaFicha(j, f); this.toma(j, n); if (f.d) this.ponDentro(j, f.d); this.reveal(j.m.x, j.m.z, 40); this.emit('nace', j); return j; },
  // ---------- órdenes de la pantalla ----------
  postura(L, v) { for (const s of L) s.stance = v; this.sfx('order', undefined, undefined, { v: 0.4 }); this.emit('stance', v, L); },
  aTajo(L, o) { for (const s of L) s.tarea = o; },
  doctrina(k) { if (DOCTRINE[k]) this.cmd.doc = k; },
  turnoKit(k) { if (KITS[k]) this.make[k] = !this.make[k]; },
  /** ¿Manda el estado mayor sobre esta escuadra? En cooperativo, solo si lo ha activado su dueño. */
  enMando(s) { return this.cmd.on && (!this.red || !!this.cmd.de?.[s.due || 0]); },
  /** Subida de nivel en equipo: las cartas salen para todos y decide el primero que elige. */
  ofrece() { if (this.pending && !this.ofertas && !this.over) { const L = this.offer(3); if (L.length) { this.ofertas = L; this.emit('oferta', L); } else this.pending = 0; } },
  elige(id) { const c = this.ofertas?.find((q) => q.id === id); if (!c) return; this.ofertas = null; this.take(c); this.emit('elegida', c, this.quien); },
  /** Estado que hay que conservar para volver a la misma partida con la misma gente. */
  guardaEquipo() { const A = { ...this.ausentes }; return { c: { ...this.conocidos }, a: A }; },
  cargaEquipo(s) { if (!s) return; this.conocidos = { ...s.c }; this.ausentes = { ...s.a }; },
};
