// Logros: valen en cualquier versión; en Steam, además, se marcan en la cuenta. Ninguno se pierde: se miran con lo que ya hay guardado y con lo que pasa en la partida.
/** id (el mismo que en Steamworks), dibujo, nombre, qué hay que hacer. n: hasta cuánto cuenta. */
export const LOGROS = [
  ['PRIMER_MISIL', 'missile', 'Fuego', 'Lanza tu primer misil'],
  ['DIEZ_MINUTOS', 'bolt', 'Diez minutos', 'Gana una Partida rápida'],
  ['NIVEL_5', 'star', 'Veterano', 'Llega al nivel 5 en Partida rápida', 5],
  ['BASE_CERO', 'hq', 'Base Cero', 'Levanta el puesto de mando con tus propias manos'],
  ['MERCADO', 'flag', 'Terreno propio', 'Captura diez sectores', 10],
  ['CONVOY_ENTERO', 'truck', 'Ni un camión menos', 'Trae un convoy entero a la base'],
  ['PILOTO', 'medic', 'Nadie se queda atrás', 'Rescata a un piloto derribado'],
  ['VOLANTE', 'volante', 'Déjame a mí', 'Conduce tú un vehículo durante un combate'],
  ['TRINCHERA', 'pick', 'Cuerpo a tierra', 'Toma una trinchera enemiga'],
  ['BANDIDOS', 'skull', 'Carretera libre', 'Arrasa los campamentos de bandidos'],
  ['TUNEL', 'pick', 'Bajo tierra', 'Limpia o hunde un túnel'],
  ['SUPERVIVIENTES', 'people', 'Hay sitio y hay sopa', 'Pon a salvo a cien supervivientes', 100],
  ['CONTAGIO', 'shield', 'A tiempo', 'Salva a un grupo rodeado antes de que se convierta'],
  ['MADRE', 'nest', 'Muestra conseguida', 'Destruye un nido madre'],
  ['AURORA', 'missile', 'Aurora', 'Lanza el cohete y gana la guerra'],
  ['HORDA_15', 'target', 'Quince noches', 'Llega a la horda 15 en el modo Horda', 15],
  ['MIL', 'skull', 'Mil menos', 'Mil infectados en una sola partida', 1000],
  ['CIEN_SEGUIDAS', 'missile', 'De una vez', 'Cien bajas en una sola racha'],
  ['PRIMER_DIA', 'flag', 'El primer día', 'Completa tu primera misión'],
  ['HISTORIA', 'star', 'Se acabó la noche', 'Completa las doce misiones', 12],
  ['TU_CALLE', 'city', 'Mi calle', 'Defiende un lugar real'],
  ['CINCO_LUGARES', 'city', 'Vuelta al mundo', 'Salva cinco lugares reales', 5],
  ['ESTACION', 'train', 'Viajeros al tren', 'Libera tu primera estación'],
  ['VUELTA', 'train', 'Fin de trayecto', 'Completa la vuelta del tren'],
  ['EQUIPO', 'people', 'Todos a una', 'Supera cinco hordas en cooperativo', 5],
  ['RETO', 'bolt', 'Cita semanal', 'Juega el reto de la semana'],
];
const F = Object.fromEntries(LOGROS.map((l) => [l[0], l]));
export class Logros {
  /** da: qué hacer al conseguir uno (id, ficha). */
  constructor(app, da) { this.app = app; this.da = da; }
  get s() { return this.app.save.logros ||= { si: {}, n: {} }; }
  /** Apunta uno. Con «v», solo cuando la cuenta llega a lo que pide. */
  pon(id, v) { const f = F[id], s = this.s; if (!f || s.si[id]) return false; if (f[4] && v !== undefined) { if ((s.n[id] || 0) >= v) return false; s.n[id] = v; if (v < f[4]) return false; } s.si[id] = 1; delete s.n[id]; this.app.store(); this.da?.(id, f); return true; }
  suma(id, k = 1) { this.pon(id, (this.s.n[id] || 0) + k); }
  /** Lo que ya estaba hecho antes de que hubiera logros, o en otro ordenador. */
  repasa(hist = 0) { const s = this.app.save, R = s.rap, B = Object.values(s.bar || {}).filter((q) => q.g).length; if (R?.ganadas) this.pon('DIEZ_MINUTOS'); if (R?.nivel) this.pon('NIVEL_5', R.nivel); if (s.wins) this.pon('AURORA'); if (hist) { this.pon('PRIMER_DIA'); this.pon('HISTORIA', hist); } if (B) { this.pon('TU_CALLE'); this.pon('CINCO_LUGARES', B); } }
  ata(g) {
    if (g.bat) return; const on = (k, f) => g.listen(k, (...a) => { if (!g.peli && this.app.state !== 'cine') f(...a); });
    on('fire', (s) => { if (s.type === 'tel') { this.pon('PRIMER_MISIL'); } }); on('combo', (n) => { if (n >= 100) this.pon('CIEN_SEGUIDAS'); }); on('capture', () => this.suma('MERCADO')); on('hecha', (o) => { if (o.id === 'puesto') this.pon('BASE_CERO'); });
    on('convoyEnd', (C) => { if (C.inn && !C.lost) this.pon('CONVOY_ENTERO'); }); on('pilotoOk', () => this.pon('PILOTO')); on('trinchera', () => this.pon('TRINCHERA')); on('camp', (c, q) => { if (!q) this.pon('BANDIDOS'); }); on('netEnd', () => this.pon('TUNEL')); on('people', (n) => this.suma('SUPERVIVIENTES', n || 1)); on('salvada', () => this.pon('CONTAGIO'));
    on('nest', (n) => { if (n.mother) this.pon('MADRE'); }); on('wave', (n) => { if (g.red) this.pon('EQUIPO', n - 1); else if (!g.rap && !g.tren && !g.mission && !g.barrio) this.pon('HORDA_15', n); }); on('libera', (e, o) => { this.pon('ESTACION'); if (o?.vuelta) this.pon('VUELTA'); });
    on('end', (win) => { if (g.stats.kills >= 1000) this.pon('MIL', g.stats.kills); if (g.reto) this.pon('RETO'); if (win && g.barrio) this.pon('TU_CALLE'); else if (win && g.rap && !g.reto) this.pon('DIEZ_MINUTOS'); else if (win && g.tren) this.pon('VUELTA'); else if (win && !g.mission && !g.rap) this.pon('AURORA'); queueMicrotask(() => this.repasa(Object.keys(this.app.save.hist || {}).length)); });
  }
  /** Cada poco: lo que no avisa solo. */
  mira(g) { if (!g || g.bat || g.peli) return; if (g.stats.kills >= 1000) this.pon('MIL', 1000); if (this.app.vol?.on && this.app.vol.f && g.stats.kills > (this.k0 ?? g.stats.kills)) this.pon('VOLANTE'); this.k0 = g.stats.kills; }
}
