// Cooperativo por dentro: quién está en la partida y las órdenes que antes daba la pantalla directamente.
// La base, los suministros y la tropa son de todos: cualquiera mueve a cualquiera. `s.due` solo recuerda quién le dio la última orden.
// Todo lo de aquí se ejecuta igual en todos los ordenadores, dentro de un paso de simulación.
import { HQ } from './map.js'; import { KITS } from './industry.js'; import { DOCTRINE } from './mando.js';
/** Nombre de quien juega, sin nada raro dentro. */
export const limpio = (t, d) => String(t || d).replace(/[<>&]/g, '').trim().slice(0, 16) || d;

export const Equipo = {
  /** eq[n]: jugador del puesto n. pid: identificador que conserva de una partida a otra. */
  initEquipo() { this.eq = []; this.conocidos = {}; this.ofertas = null; },
  /** Cuántas personas juegan ahora; en solitario, una. */
  get gente() { let n = 0; for (const q of this.eq) if (q) n++; return n || 1; },
  /** Cuánto crece algo por cada compañero de más. */
  porGente(k) { return 1 + (this.gente - 1) * k; },
  /** Entra alguien. Si es la primera vez que pisa esta partida, trae una escuadra más para todos. */
  entraJug(q, refuerzo) {
    this.eq[q.n] = { n: q.n, nombre: limpio(q.nombre, 'Jugador'), color: q.color | 0, pid: String(q.pid || q.n) }; const p = this.eq[q.n].pid; if (this.conocidos[p]) return; this.conocidos[p] = 1;
    if (refuerzo) { const z = this.nav.free(HQ.x - 12 + q.n * 5, HQ.z + 16, 14), s = this.squad('rifle', z[0], z[1], 3.9); s.due = q.n; this.emit('toast', `${this.eq[q.n].nombre} llega con una escuadra de fusileros`, 'good'); }
  },
  /** Se va alguien: la tropa sigue ahí para los demás. */
  saleJug(n) { if (!this.eq[n]) return; this.eq[n] = null; this.vistas[n] = null; for (const s of this.squads) if (s.due === n) s.due = 0; },
  // ---------- órdenes de la pantalla ----------
  postura(L, v) { for (const s of L) s.stance = v; this.emit('stance', v, L); },
  aTajo(L, o) { for (const s of L) s.tarea = o; },
  doctrina(k) { if (DOCTRINE[k]) this.cmd.doc = k; },
  turnoKit(k) { if (KITS[k]) this.make[k] = !this.make[k]; },
  /** Subida de nivel en equipo: las cartas salen para todos y decide el primero que elige. */
  ofrece() { if (this.pending && !this.ofertas && !this.over) { const L = this.offer(3); if (L.length) { this.ofertas = L; this.emit('oferta', L); } else this.pending = 0; } },
  elige(id) { const c = this.ofertas?.find((q) => q.id === id); if (!c) return; this.ofertas = null; this.take(c); this.emit('elegida', c, this.quien); },
  /** Quién ha pasado ya por esta partida, para no regalarle otra escuadra cuando vuelva. */
  guardaEquipo() { return { c: { ...this.conocidos } }; },
  cargaEquipo(s) { if (s) this.conocidos = { ...s.c }; },
};
