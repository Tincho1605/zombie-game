// Números del juego: unidades, zombis, poderes, cartas de mejora y mejoras permanentes.
export const UNITS = {
  rifle: { name: 'Fusileros', icon: 'rifle', ch: 's_rifle', n: 5, hp: 62, speed: 5.6, range: 27, dmg: 12.5, rate: 2.5, cost: 80, time: 7, pop: 1, desc: 'Escuadra equilibrada. Dispara en movimiento.' },
  mg: { name: 'Ametralladora', icon: 'mg', ch: 's_mg', n: 3, hp: 66, speed: 4.6, range: 33, dmg: 11, rate: 6.2, cost: 120, time: 9, pop: 1, still: true, pose: 'prone', desc: 'Barre hordas. Tiene que estar parada para disparar.' },
  sniper: { name: 'Tiradores', icon: 'sniper', ch: 's_sniper', n: 2, hp: 50, speed: 5.4, range: 54, dmg: 210, rate: 0.62, cost: 150, time: 10, pop: 1, still: true, pose: 'prone', elite: true, req: 'cuartel', desc: 'Alcance enorme. Busca brutos y aulladoras.' },
  flame: { name: 'Lanzallamas', icon: 'flame', ch: 's_flame', n: 3, hp: 90, speed: 5.4, range: 12, dmg: 62, rate: 6, cost: 160, time: 10, pop: 1, req: 'cuartel', desc: 'Quema todo a corta distancia.' },
  medic: { name: 'Médicos', icon: 'medic', ch: 's_medic', n: 2, hp: 60, speed: 5.8, range: 18, dmg: 11, rate: 1.6, cost: 100, time: 8, pop: 1, heal: 9, req: 'hospital', desc: 'Curan y reponen bajas a su alrededor.' },
  technical: { name: 'Técnica', icon: 'truck', veh: ['technical', 'technical_turret', [0, 1.12, -1.35]], n: 1, hp: 460, speed: 13, range: 32, dmg: 15, rate: 8, cost: 190, time: 10, pop: 1, radius: 1.9, crush: 5, desc: 'Muy rápida. Atropella y barre con calibre pesado.' },
  apc: { name: 'Blindado', icon: 'apc', veh: ['apc', 'apc_turret', [0, 2.25, 0.2]], n: 1, hp: 1700, speed: 8.5, range: 34, dmg: 40, rate: 3.2, splash: 2.4, cost: 320, time: 18, pop: 2, radius: 2.7, crush: 3, reinforce: true, req: 'deposito', desc: 'Cañón automático. Repone escuadras cercanas.' },
  mlrs: { name: 'Lanzacohetes', icon: 'mlrs', veh: ['mlrs', 'mlrs_turret', [0, 1.6, -1.6]], n: 1, hp: 420, speed: 8.5, range: 125, min: 32, arty: 'rockets', shots: 12, spread: 12, blast: 6.2, dmg: 260, reload: 24, cost: 340, time: 16, pop: 2, radius: 2.7, req: 'deposito', desc: 'Salva de 12 cohetes sobre una zona.' },
  tel: { name: 'Misil balístico', icon: 'missile', veh: ['tel', null, null], n: 1, hp: 420, speed: 6.5, range: 400, min: 42, arty: 'missile', shots: 1, spread: 2, blast: 21, dmg: 3000, reload: 62, cost: 700, time: 28, pop: 3, radius: 3, req: 'radio', desc: 'Borra una manzana entera. Recarga lenta.' },
  turret: { name: 'Torreta', icon: 'turret', veh: ['sandbags', 'technical_turret', [0, 0.55, 0]], n: 1, hp: 750, speed: 0, range: 34, dmg: 21, rate: 7, cost: 130, time: 0, pop: 0, radius: 1.8, fixed: true, desc: 'Defensa fija. Colócala cerca de tu base, de una mina o de un sector tuyo.' },
};
/** Tropas del cuartel: no se controlan. */
export const ALLIES = {
  truck: { name: 'Camión de suministros', icon: 'supply', veh: ['truck', null, null], n: 1, hp: 1150, speed: 7.2, range: 0, npc: true, unarmed: true, pop: 0, radius: 2.4, crush: 3 },
  escort: { name: 'Escolta', icon: 'truck', veh: ['technical', 'technical_turret', [0, 1.12, -1.35]], n: 1, hp: 620, speed: 7.6, range: 30, dmg: 8, rate: 6, npc: true, pop: 0, radius: 1.9, crush: 4 },
  miner: { name: 'Mineros', icon: 'pick', ch: 'c_miner', n: 3, hp: 85, speed: 5.6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  civ: { name: 'Supervivientes', icon: 'people', ch: 'c_civ', n: 3, hp: 90, speed: 6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  civ2: { name: 'Supervivientes', icon: 'people', ch: 'c_civ2', n: 3, hp: 90, speed: 6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  dumper: { name: 'Volquete', icon: 'truck', veh: ['dumper', null, null], n: 1, hp: 780, speed: 10.5, range: 0, npc: true, unarmed: true, pop: 0, radius: 2.2, crush: 3 },
};
export const BUILD_ORDER = ['rifle', 'mg', 'technical', 'medic', 'sniper', 'flame', 'apc', 'mlrs', 'tel'];

export const ZOMBIES = {
  man: { ch: 'z_man', hp: 62, speed: 2.35, dmg: 12, cd: 1.1, clip: 'walk', xp: 1, sup: 1, r: 0.5 },
  woman: { ch: 'z_woman', hp: 54, speed: 2.7, dmg: 11, cd: 1.0, clip: 'walk', xp: 1, sup: 1, r: 0.5 },
  runner: { ch: 'z_runner', hp: 42, speed: 6.6, dmg: 11, cd: 0.8, clip: 'run', xp: 1.5, sup: 1, r: 0.5 },
  bloat: { ch: 'z_bloat', hp: 210, speed: 2.0, dmg: 10, cd: 1.3, clip: 'walk', xp: 3, sup: 3, r: 0.8, gas: true, name: 'Tóxico' },
  brute: { ch: 'z_brute', hp: 2000, speed: 2.9, dmg: 95, cd: 1.7, clip: 'walk', xp: 14, sup: 15, r: 1.2, heavy: true, name: 'Bruto' },
  scream: { ch: 'z_scream', hp: 260, speed: 3, dmg: 12, cd: 1.1, clip: 'walk', xp: 8, sup: 8, r: 0.55, scream: true, name: 'Aulladora' },
};

export const BANDITS = {
  gun: { ch: 'b_gun', hp: 105, speed: 5.1, range: 25, dmg: 4.6, rate: 2.2, clip: 'run', xp: 3, sup: 8, r: 0.5, bandit: true, name: 'Bandido' },
  rpg: { ch: 'b_rpg', hp: 95, speed: 4.7, range: 31, dmg: 130, rate: 0.17, clip: 'run', xp: 6, sup: 14, r: 0.5, bandit: true, rocket: true, name: 'Lanzagranadas' },
  raider: { veh: true, hp: 620, speed: 11, range: 28, dmg: 8.5, rate: 6.5, xp: 16, sup: 40, r: 2.1, bandit: true, heavy: true, name: 'Camioneta bandida' },
};
/** Reservas de la base: bajan solas y solo las repone un convoy. */
export const STOCK = { drain: 0.42, farm: 0.6, low: 45, truck: 34, supply: 130, cooldown: 55 };

export const POWERS = {
  mortar: { name: 'Morteros', icon: 'mortar', cd: 42, radius: 10, desc: '9 proyectiles sobre una zona. Siempre disponible.' },
  air: { name: 'Bombardeo', icon: 'plane', cd: 80, radius: 12, req: 'radio', desc: 'Un bombardero barre una franja de 70 m.' },
};
export const HQ_LEVELS = [{ cost: 260, text: 'Más resistencia, 2 de mando y una ametralladora extra' }, { cost: 480, text: 'Más resistencia, 3 de mando y recarga de artillería un 20 % más rápida' }];

/** r: 0 común, 1 rara, 2 legendaria */
export const CARDS = [
  { id: 'dmg', r: 0, max: 5, icon: 'rifle', name: 'Munición perforante', text: '+18 % de daño de todas las armas ligeras', f: (m) => { m.dmg *= 1.18; } },
  { id: 'rate', r: 0, max: 4, icon: 'mg', name: 'Gatillo fácil', text: '+15 % de cadencia', f: (m) => { m.rate *= 1.15; } },
  { id: 'hp', r: 0, max: 4, icon: 'shield', name: 'Chalecos reforzados', text: '+25 % de vida de la infantería y curación completa', f: (m, g) => { m.hp *= 1.25; g.healAll(); } },
  { id: 'veh', r: 0, max: 3, icon: 'apc', name: 'Planchas soldadas', text: '+30 % de vida de vehículos y torretas, y reparación completa', f: (m, g) => { m.vehHp *= 1.3; g.healAll(); } },
  { id: 'range', r: 0, max: 3, icon: 'sniper', name: 'Ópticas nuevas', text: '+12 % de alcance', f: (m) => { m.range *= 1.12; } },
  { id: 'inc', r: 0, max: 5, icon: 'supply', name: 'Ruta de contrabando', text: '+1,2 suministros por segundo', f: (m) => { m.income += 1.2; } },
  { id: 'cash', r: 0, max: 99, icon: 'crate', name: 'Lanzamiento en paracaídas', text: '+260 suministros ahora mismo', f: (m, g) => { g.supply += 260; } },
  { id: 'mortar', r: 0, max: 3, icon: 'mortar', name: 'Batería ampliada', text: 'Morteros: +4 proyectiles', f: (m) => { m.mortarN += 4; } },
  { id: 'cd', r: 0, max: 3, icon: 'radio', name: 'Enlace por radio', text: 'Los poderes recargan un 20 % antes', f: (m) => { m.powerCd *= 0.8; } },
  { id: 'reload', r: 0, max: 4, icon: 'mlrs', name: 'Cargadores expertos', text: 'La artillería recarga un 20 % antes', f: (m) => { m.reload *= 0.8; } },
  { id: 'speed', r: 0, max: 2, icon: 'truck', name: 'Marcha forzada', text: '+20 % de velocidad de todas las unidades', f: (m) => { m.speed *= 1.2; } },
  { id: 'pop', r: 1, max: 3, icon: 'flag', name: 'Más manos', text: '+3 de mando', f: (m) => { m.pop += 3; } },
  { id: 'fire', r: 1, max: 1, icon: 'flame', name: 'Balas incendiarias', text: 'Uno de cada cinco impactos prende fuego al zombi', f: (m) => { m.burn = 0.2; } },
  { id: 'boom', r: 1, max: 2, icon: 'grenade', name: 'Puntas explosivas', text: 'Un 7 % de los disparos explota en área', f: (m) => { m.boom += 0.07; } },
  { id: 'blast', r: 1, max: 3, icon: 'mlrs', name: 'Carga termobárica', text: '+18 % de radio en toda la artillería', f: (m) => { m.blast *= 1.18; } },
  { id: 'rockets', r: 1, max: 2, icon: 'mlrs', name: 'Raíles dobles', text: 'Los lanzacohetes disparan 8 cohetes más', f: (m) => { m.rockets += 8; } },
  { id: 'free', r: 1, max: 1, icon: 'medic', name: 'Nadie se queda atrás', text: 'Las bajas se reponen solas en cualquier sitio, poco a poco', f: (m) => { m.regen = true; } },
  { id: 'chain', r: 1, max: 1, icon: 'skull', name: 'Muerte contagiosa', text: 'Los zombis quemados estallan en llamas al morir', f: (m) => { m.chain = true; } },
  { id: 'turrets', r: 1, max: 2, icon: 'turret', name: 'Torretas pesadas', text: 'Torretas: +60 % de daño y cuestan la mitad', f: (m) => { m.turret *= 1.6; m.turretCost *= 0.5; } },
  { id: 'mirv', r: 2, max: 1, icon: 'missile', name: 'Cabeza múltiple', text: 'El misil balístico se divide en tres', f: (m) => { m.mirv = true; } },
  { id: 'twin', r: 2, max: 1, icon: 'plane', name: 'Escuadrilla', text: 'El bombardeo trae dos aviones', f: (m) => { m.planes = 2; } },
  { id: 'elite', r: 2, max: 1, icon: 'star', name: 'Veteranos de la zona cero', text: 'Las unidades nuevas llegan con dos galones', f: (m) => { m.startRank = 2; } },
  { id: 'reaper', r: 2, max: 1, icon: 'skull', name: 'Cosecha', text: 'Cada 40 bajas de artillería adelantan 10 s su recarga', f: (m) => { m.reaper = true; } },
];
/** Mejoras permanentes compradas con medallas entre partidas. */
export const PERKS = [
  { id: 'sup', name: 'Reservas', icon: 'supply', text: 'Empiezas con +60 suministros por nivel', max: 3, cost: [3, 6, 10] },
  { id: 'hq', name: 'Hormigón', icon: 'shield', text: '+20 % de vida de la base por nivel', max: 3, cost: [3, 6, 10] },
  { id: 'pop', name: 'Veteranos', icon: 'flag', text: '+1 de mando por nivel', max: 3, cost: [4, 8, 14] },
  { id: 'card', name: 'Buen ojo', icon: 'star', text: 'Eliges entre una carta más', max: 1, cost: [12] },
  { id: 'mg', name: 'Guardia', icon: 'mg', text: 'Empiezas con una ametralladora extra', max: 1, cost: [8] },
  { id: 'mis', name: 'Artilleros', icon: 'missile', text: 'El misil recarga un 12 % antes por nivel', max: 2, cost: [6, 12] },
];
export const DIFF = {
  easy: { name: 'Recluta', horde: 0.6, hp: 0.8, gap: 1.2, medal: 0.7, text: 'Para aprender' }, normal: { name: 'Comandante', horde: 1, hp: 1, gap: 1, medal: 1, text: 'La experiencia pensada' }, hard: { name: 'Zona cero', horde: 1.32, hp: 1.1, gap: 0.92, medal: 1.5, text: 'Sin margen de error' },
};
