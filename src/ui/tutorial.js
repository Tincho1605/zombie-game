// Apertura y guía contextual: cada paso se cumple jugando.
export class Tutorial {
  constructor(app) { this.app = app; this.i = 0; this.t = 0; const g = app.game, sec = (id) => g.sectors.find((s) => s.id === id); g.listen('garrison', () => { this.gar = 1; });
    this.steps = [
      { k: 'Fuego', at: () => app.horde, text: () => `Hay ${g.count(app.horde.x, app.horde.z, 24)} infectados en la avenida y tu misil está listo. <b>Haz clic en el centro de la horda.</b>`, ok: () => app.fired },
      { k: 'Impacto', text: () => 'Lanzamiento confirmado. No apartes la vista.', ok: () => g.phase === 'war' },
      { k: 'Avanza', at: () => sec('mercado'), text: () => 'Pulsa <b>E</b> para seleccionar tus tropas y <b>haz clic derecho en el Mercado</b>.', ok: () => g.squads.some((s) => !s.d.arty && s.path.length && Math.hypot(s.path.at(-1).x - 30, s.path.at(-1).z - 68) < 24) || sec('mercado').p > 0 },
      { k: 'Captura', at: () => sec('mercado'), text: () => 'Limpia el círculo de infectados y quédate dentro hasta que sea tuyo. Cada sector da ingresos y desbloquea algo.', ok: () => sec('mercado').own },
      { k: 'Recluta', text: () => 'Gasta suministros en la barra de abajo: una <b>Ametralladora</b> parada frena hordas enteras.', ok: () => g.queue.length > 0 || g.stats.built > 5 },
      { k: 'Guarnece', text: () => `Selecciona una escuadra de infantería y haz clic derecho en un <b>edificio</b>: dispara más lejos y los zombis tienen que derribarlo.`, ok: () => this.gar, max: 45 },
      { k: 'Reservas', text: () => 'La base gasta <b>reservas</b> y solo las repone un convoy del cuartel. Cuando salga uno, cúbrelo: los bandidos lo esperan en la carretera. <b>V</b> te lleva hasta él.', ok: () => g.delivered > 0, max: 22 },
      { k: 'Explora', text: () => 'El desierto está por descubrir: hay petróleo, una granja y campamentos de bandidos. <b>M</b> abre el mapa.', ok: () => false, max: 14 },
      { k: 'Objetivo', at: () => g.nests.find((n) => n.alive), text: () => 'Destruye los <b>cuatro nidos</b>. La artillería es la mejor llave: captura el Depósito para tener lanzacohetes.', ok: () => false, max: 14 },
    ]; }
  update(dt) { const s = this.steps[this.i], a = this.app; if (!s) { a.hud.hint(null); this.at = null; this.done = true; return; } this.t += dt; this.u = (this.u || 0) - dt; if (this.u <= 0) { this.u = 0.5; a.hud.hint(a.ctl.enabled ? s.text() : null, s.k); } this.at = a.ctl.enabled ? s.at?.() : null; if (s.ok() || (s.max && this.t > s.max)) { this.i++; this.t = 0; this.u = 0; a.audio.play('tick'); if (this.i >= this.steps.length) { a.save.tut = true; a.store(); } } }
}
