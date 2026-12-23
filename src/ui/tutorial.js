// Apertura y guía contextual: cada paso se cumple jugando.
export class Tutorial {
  constructor(app, cero) { this.app = app; this.i = 0; this.t = 0; const g = app.game, sec = (id) => g.sectors.find((s) => s.id === id); g.listen('garrison', () => { this.gar = 1; });
    this.steps = [
      { k: 'Fuego', at: () => app.horde, text: () => `Hay ${g.count(app.horde.x, app.horde.z, 24)} infectados en la avenida y tu misil está listo. <b>Haz clic en el centro de la horda.</b>`, ok: () => app.fired },
      { k: 'Impacto', text: () => 'Lanzamiento confirmado. No apartes la vista.', ok: () => g.phase === 'war' },
      { k: 'Avanza', at: () => sec('mercado'), text: () => 'Pulsa <b>E</b> para seleccionar tus tropas y <b>haz clic derecho en el Mercado</b>.', ok: () => g.squads.some((s) => !s.d.arty && s.path.length && Math.hypot(s.path.at(-1).x - 30, s.path.at(-1).z - 68) < 24) || sec('mercado').p > 0 },
      { k: 'Captura', at: () => sec('mercado'), text: () => 'Limpia el círculo de infectados y quédate dentro hasta que sea tuyo. Cada sector da ingresos y desbloquea algo.', ok: () => sec('mercado').own },
      { k: 'Recluta', text: () => 'Gasta suministros en la barra de abajo: una <b>Ametralladora</b> parada frena hordas enteras.', ok: () => g.queue.length > 0 || g.stats.built > 5 },
      { k: 'Mineros', at: () => g.deps[0], text: () => 'Con metal se fabrican mejores armas. <b>Haz clic en el yacimiento de hierro</b>, al este de la base, para enviar mineros.', ok: () => g.deps.some((d) => d.state !== 'free'), max: 60 },
      { k: 'Industria', text: () => 'Abre la <b>Industria con N</b>: abre también cobre y carbón, y el laboratorio armará solo a cada escuadra que pase por la base.', ok: () => app.hud.factory.open, max: 40 },
      { k: 'Guarnece', text: () => `Selecciona una escuadra de infantería y haz clic derecho en un <b>edificio</b>: dispara más lejos y los zombis tienen que derribarlo.`, ok: () => this.gar, max: 45 },
      { k: 'Reservas', text: () => 'La base gasta <b>reservas</b> y solo las repone un convoy del cuartel. Cuando salga uno, cúbrelo: los bandidos lo esperan en la carretera. <b>V</b> te lleva hasta él.', ok: () => g.delivered > 0, max: 22 },
      { k: 'Arsenal', text: () => 'Con <b>Tab</b> cambias de pestaña: infantería, <b>vehículos</b> y <b>aire y defensas</b>. Los sectores que captures desbloquean Abrams, Apache, Black Hawk y aviones de apoyo.', ok: () => app.hud.ti > 0, max: 26 },
      { k: 'Logística', text: () => 'Cada escuadra lleva <b>munición</b> y cada vehículo <b>combustible</b>. Se reponen cerca de la base, del polvorín y de los sectores con el camino libre. Un <b>Camión logístico</b> los lleva solo hasta quien ande corto.', ok: () => false, max: 15 },
      { k: 'Sector de tiro', text: () => 'Elige una escuadra, apunta con el cursor y pulsa <b>Y</b>: vigilará esa franja. Dos escuadras que <b>cruzan sus fuegos</b> hacen más daño que las mismas de frente.', ok: () => g.squads.some((s) => s.arc), max: 24 },
      { k: 'La plaga aprende', text: () => 'Los infectados <b>recuerdan cómo mueren</b>: rodean, se dispersan o van a por tu mejor arma. Haz clic en <b>Plaga</b>, arriba a la izquierda, para ver qué saben y cómo responder.', ok: () => app.hud.factory.open && app.hud.factory.tab === 'plaga', max: 18 },
      { k: 'Madrigueras', text: () => 'Los infectados también <b>salen de debajo de la tierra</b>, dentro de tus líneas. Cuando el suelo tiemble tienes unos segundos: apártate, o entiérralos con morteros.', ok: () => false, max: 13 },
      { k: 'Explora', text: () => 'Hay <b>nieve</b> al norte, <b>selva</b> al oeste, <b>valle</b> al sur y dunas al este. Cada bioma ayuda y castiga a su manera. <b>M</b> abre el mapa.', ok: () => false, max: 14 },
      { k: 'Objetivo', text: () => 'El <b>Proyecto Aurora</b> acabará con la plaga: levanta la industria, arranca una muestra al nido madre de cada bioma, monta el cohete y defiéndelo. Tu progreso está a la izquierda.', ok: () => false, max: 14 },
    ]; if (cero) { g.listen('obra', (o) => { if (o.def.campo) this.campo = 1; }); this.steps.splice(0, 7, ...this.desdeCero(g, sec)); } }
  /** Guía de quien llega sin nada: levantar la base, dar trabajo a la gente y fortificarse antes de la primera horda. */
  desdeCero(g, sec) {
    const o = (id) => g.tiene(id) || g.obras.some((q) => q.id === id), sitio = (id) => { if (o(id)) return null; if ((this.sT = (this.sT || 0) - 1) <= 0 || this.sI !== id) { this.sT = 90; this.sI = id; const p = g.sitio(id); this.sP = p && { x: p[0], z: p[1] }; } return this.sP; }, tajo = () => g.obras[0];
    return [
      { k: 'Puesto de mando', at: () => sitio('puesto'), text: () => 'No hay base: hay que levantarla. Pulsa <b>1</b> o la tarjeta <b>Mando</b> y haz clic donde quieras plantarlo. <b>R</b> lo gira.', ok: () => o('puesto') },
      { k: 'Manos a la obra', at: tajo, text: () => 'Tus tres fusileros, el minero y el técnico <b>trabajan solos</b> en las obras cercanas. Cuantas más manos, antes acaban. Con clic derecho sobre una obra mandas a una escuadra.', ok: () => g.tiene('puesto') },
      { k: 'Barracones', at: () => sitio('cuartel'), text: () => 'Los <b>Barracones</b> permiten reclutar infantería y el <b>Refugio</b> aloja a los civiles. Levanta los dos.', ok: () => g.tiene('cuartel') },
      { k: 'Refuerzos', text: () => 'Abre <b>Infantería</b> con <b>Tab</b> y pide una <b>Ametralladora</b>: parada y con buen campo de tiro frena hordas enteras.', ok: () => g.queue.length > 0 || g.squads.filter((s) => !s.veh && !s.d.npc).length > 1 },
      { k: 'Fortifícate', text: () => 'En la pestaña <b>Fortificar</b> hay trincheras, alambre de púas, sacos, erizos y trampas. Pon el <b>alambre delante</b> y la <b>trinchera detrás</b>: lo que se enreda no llega.', ok: () => this.campo, max: 60 },
      { k: 'Laboratorio', at: () => sitio('lab'), text: () => 'El <b>Laboratorio</b> fabrica equipo y la <b>Fundición</b> convierte mena en acero. Tu técnico y tu minero no están aquí para mirar.', ok: () => g.tiene('lab') },
      { k: 'Mineros', at: () => g.deps[0], text: () => '<b>Haz clic en el yacimiento de hierro</b>, al este, para enviar a quien esté libre. Con el <b>Helipuerto</b>, la tarjeta <b>Personal</b> de Construir trae más gente.', ok: () => g.deps.some((d) => d.state !== 'free'), max: 70 },
      { k: 'Captura', at: () => sec('mercado'), text: () => 'Cada sector da ingresos y desbloquea armas. Lleva tropa al <b>Mercado</b>, límpialo y quédate dentro hasta que sea tuyo.', ok: () => sec('mercado').own, max: 200 },
    ];
  }
  update(dt) { const s = this.steps[this.i], a = this.app; if (!s) { a.hud.hint(null); this.at = null; this.done = true; return; } this.t += dt; this.u = (this.u || 0) - dt; if (this.u <= 0) { this.u = 0.5; a.hud.hint(a.ctl.enabled ? s.text() : null, s.k); } this.at = a.ctl.enabled ? s.at?.() : null; if (s.ok() || (s.max && this.t > s.max)) { this.i++; this.t = 0; this.u = 0; a.audio.play('tick'); if (this.i >= this.steps.length) { a.save.tut = true; a.store(); } } }
}
