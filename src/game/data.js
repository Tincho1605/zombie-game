// Números del juego: unidades, zombis, poderes, cartas de mejora y mejoras permanentes.
export const UNITS = {
  rifle: { name: 'Fusileros', icon: 'rifle', ch: 's_rifle', n: 4, hp: 70, speed: 5.6, range: 27, dmg: 12.5, rate: 2.5, cost: 80, time: 7, pop: 1, desc: 'Equipo de cuatro, equilibrado. Dispara en movimiento.' },
  mg: { name: 'Ametralladora', icon: 'mg', ch: 's_mg', n: 3, hp: 66, speed: 4.6, range: 33, dmg: 11, rate: 6.2, cost: 120, time: 9, pop: 1, still: true, pose: 'prone', desc: 'Barre hordas. Tiene que estar parada para disparar.' },
  sniper: { name: 'Tiradores', icon: 'sniper', ch: 's_sniper', n: 2, hp: 50, speed: 5.4, range: 54, dmg: 210, rate: 0.62, cost: 150, time: 10, pop: 1, still: true, pose: 'prone', elite: true, req: 'cuartel', desc: 'Alcance enorme. Busca brutos y aulladoras.' },
  flame: { name: 'Lanzallamas', icon: 'flame', ch: 's_flame', n: 3, hp: 90, speed: 5.4, range: 12, dmg: 62, rate: 6, cost: 160, time: 10, pop: 1, req: 'cuartel', desc: 'Quema todo a corta distancia.' },
  medic: { name: 'Médicos', icon: 'medic', ch: 's_medic', n: 2, hp: 60, speed: 5.8, range: 18, dmg: 11, rate: 1.6, cost: 100, time: 8, pop: 1, heal: 9, req: 'hospital', desc: 'Curan y reponen bajas a su alrededor.' },
  sap: { name: 'Zapadores', icon: 'wrench', ch: 's_sap', n: 3, hp: 72, speed: 5.4, range: 25, dmg: 12.5, rate: 2.3, sapper: true, cost: 130, time: 9, pop: 1, desc: 'Ingenieros de combate: desactivan explosivos, reparan, levantan parapetos (T), abren brecha y derrumban túneles.' },
  op: { name: 'Operadores', icon: 'nvg', ch: 's_op', n: 4, hp: 92, speed: 6.4, range: 29, dmg: 23, rate: 2.6, quiet: true, nvg: true, cost: 260, time: 14, pop: 2, req: 'comisaria', or: 'cuartel', desc: 'Fuerzas especiales: armas con silenciador, visión nocturna y los mejores limpiando edificios y túneles.' },
  technical: { name: 'Humvee', icon: 'truck', muzzle: [2.1, 3.0], heavyCal: true, veh: ['technical', 'technical_turret', [0, 1.95, 0.1]], n: 1, hp: 460, speed: 13, range: 32, dmg: 15, rate: 8, cost: 190, time: 10, pop: 1, radius: 1.9, crush: 5, desc: 'M1151 con ametralladora de 12,7 mm. Muy rápido: atropella y barre.' },
  apc: { name: 'Stryker', icon: 'apc', armor: 0.7, muzzle: [3.2, 3.0], veh: ['apc', 'apc_turret', [0, 2.1, 0.2]], n: 1, hp: 1700, speed: 8.5, range: 34, dmg: 40, rate: 3.2, splash: 2.4, cost: 320, time: 18, pop: 2, radius: 2.7, crush: 3, reinforce: true, req: 'deposito', desc: 'Blindado de ocho ruedas con cañón de 30 mm. Repone escuadras cercanas.' },
  mlrs: { name: 'HIMARS', icon: 'mlrs', veh: ['mlrs', 'mlrs_turret', [0, 1.5, -1.6]], n: 1, hp: 420, speed: 8.5, range: 125, min: 32, arty: 'rockets', shots: 12, spread: 12, blast: 6.2, dmg: 260, reload: 24, cost: 340, time: 16, pop: 2, radius: 2.7, req: 'deposito', desc: 'Artillería de cohetes: salva de 12 sobre una zona.' },
  tel: { name: 'Dark Eagle', icon: 'missile', veh: ['tel', null, null], n: 1, hp: 420, speed: 6.5, range: 400, min: 42, arty: 'missile', shots: 1, spread: 2, blast: 21, dmg: 3000, reload: 62, cost: 700, time: 28, pop: 3, radius: 3, req: 'radio', desc: 'Misil balístico. Borra una manzana entera. Recarga lenta.' },
  turret: { name: 'Torreta', icon: 'turret', muzzle: [2, 1.7], heavyCal: true, bags: true, veh: ['sandbags', 'm2_nest', [0, 0, 0]], n: 1, hp: 750, speed: 0, range: 34, dmg: 21, rate: 7, cost: 130, time: 0, pop: 0, radius: 1.8, fixed: true, desc: 'Defensa fija. Colócala cerca de tu base, de una mina o de un sector tuyo.' },
  gren: { name: 'Granaderos', icon: 'gren', ch: 's_gren', n: 3, hp: 64, speed: 5.2, range: 31, dmg: 105, blast: 3.6, rate: 0.62, lob: true, cost: 150, time: 9, pop: 1, req: 'cuartel', desc: 'Lanzagranadas M32: revienta grupos por encima de los muros.' },
  at: { name: 'Javelin', icon: 'javelin', ch: 's_at', n: 2, hp: 62, speed: 5.0, range: 27, dmg: 13, rate: 2.2, anti: { range: 62, dmg: 1650, r: 4.6, cd: 8.5, top: true }, cost: 210, time: 12, pop: 1, req: 'deposito', desc: 'Misil guiado que cae desde arriba. Busca brutos, camionetas y nidos; con el resto usa la carabina.' },
  bradley: { name: 'Bradley', icon: 'bradley', armor: 0.6, muzzle: [3.7, 2.5], veh: ['bradley', 'bradley_turret', [0.12, 1.82, 0.1]], n: 1, hp: 2300, speed: 8, range: 37, dmg: 46, rate: 4, splash: 2, anti: { range: 52, dmg: 1200, r: 4, cd: 11, h: 3 }, cost: 460, time: 20, pop: 2, radius: 2.7, crush: 4, req: 'deposito', desc: 'M2A3 con cañón de 25 mm y misiles TOW contra brutos y camionetas.' },
  tank: { name: 'Abrams', icon: 'tank', armor: 0.42, muzzle: [6.2, 2.1], turn: 1.5, veh: ['tank_hull', 'tank_turret', [0, 1.52, 0.1]], n: 1, hp: 4000, speed: 7, range: 44, dmg: 15, rate: 9, cannon: { dmg: 620, r: 6.2, cd: 4.6 }, cost: 720, time: 28, pop: 3, radius: 3.1, crush: 9, req: 'refineria', or: 'control', desc: 'M1A2: cañón de 120 mm, coaxial y 60 toneladas que lo aplastan todo.' },
  paladin: { name: 'Paladin', icon: 'paladin', armor: 0.7, muzzle: [6.4, 3.2], veh: ['paladin', 'paladin_turret', [0, 1.46, -0.75]], n: 1, hp: 900, speed: 7, range: 230, min: 44, arty: 'gun', gap: 0.85, shots: 6, spread: 7, blast: 8.4, dmg: 520, reload: 21, cost: 520, time: 20, pop: 2, radius: 2.9, req: 'control', desc: 'Obús M109 de 155 mm: seis proyectiles muy agrupados a gran distancia.' },
  apache: { name: 'Apache', icon: 'apache', air: true, armor: 1, veh: ['apache', null, null], n: 1, hp: 900, alt: 15, speed: 24, range: 40, dmg: 44, rate: 5, splash: 2.2, ammo: 260, rcd: 3.4, rdmg: 230, cost: 640, time: 24, pop: 3, radius: 3, req: 'radio', desc: 'Vuela sobre todo y los zombis no lo alcanzan. Cañón de 30 mm y cohetes Hydra; vuelve al helipuerto a rearmarse.' },
  blackhawk: { name: 'Black Hawk', icon: 'blackhawk', air: true, armor: 1, veh: ['blackhawk', null, null], n: 1, hp: 1100, alt: 14, speed: 26, range: 30, dmg: 12, rate: 13, heavyCal: true, cap: 2, cost: 420, time: 18, pop: 2, radius: 3, req: 'hospital', desc: 'Lleva dos escuadras a cualquier punto del mapa. Selecciónalo y pulsa G para embarcar o desembarcar.' },
  cram: { name: 'C-RAM', icon: 'cram', muzzle: [2.6, 2.1], heavyCal: true, turn: 9, veh: ['cram', 'cram_turret', [0, 1.15, 0]], n: 1, hp: 1300, speed: 0, range: 44, dmg: 17, rate: 17, cost: 380, time: 0, pop: 0, radius: 2.4, fixed: true, req: 'deposito', desc: 'Phalanx de 20 mm: tritura hordas y derriba en vuelo cohetes y escombros. Colócalo cerca de tu base, una mina o un sector.' },
  claymore: { name: 'Claymore', icon: 'claymore', n: 0, cost: 20, time: 0, pop: 0, fixed: true, desc: 'Mina direccional: 700 bolas de acero hacia fuera en cuanto se acerca un zombi. Mayús para poner varias.' },
  excava: { name: 'Excavadora blindada', corto: 'Excavadora', icon: 'excava', armor: 0.5, veh: ['excava', 'excava_torre', [0, 1.46, 0]], n: 1, hp: 2400, speed: 5.4, range: 0, unarmed: true, excava: true, cost: 240, time: 15, pop: 1, radius: 2.9, crush: 5, req: 'deposito', or: 'taller', desc: 'Ingenieros con brazo hidráulico. Cava trincheras, fosos y nidos como diez hombres a pala y rellena los socavones que frenan a tus vehículos. Desarmada: protégela.' },
  logi: { name: 'Camión logístico', corto: 'Logística', icon: 'supply', veh: ['truck', null, null], n: 1, hp: 900, speed: 8.5, range: 0, unarmed: true, cost: 110, time: 9, pop: 1, radius: 2.4, crush: 3, desc: 'LMTV con munición y combustible. Reparte solo a quien ande corto y vuelve a la base a cargar. Desarmado: protégelo.' },
};
/** Tropas del cuartel: no se controlan. */
export const ALLIES = {
  truck: { name: 'Camión de suministros', icon: 'supply', veh: ['truck', null, null], n: 1, hp: 1150, speed: 7.2, range: 0, npc: true, unarmed: true, pop: 0, radius: 2.4, crush: 3 },
  escort: { name: 'Escolta', icon: 'truck', muzzle: [2.1, 3.0], heavyCal: true, veh: ['technical', 'technical_turret', [0, 1.95, 0.1]], n: 1, hp: 620, speed: 7.6, range: 30, dmg: 8, rate: 6, npc: true, pop: 0, radius: 1.9, crush: 4 },
  miner: { name: 'Mineros', icon: 'pick', ch: 'c_miner', n: 3, hp: 85, speed: 5.6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  civ: { name: 'Supervivientes', icon: 'people', ch: 'c_civ', n: 3, hp: 90, speed: 6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  civ2: { name: 'Supervivientes', icon: 'people', ch: 'c_civ2', n: 3, hp: 90, speed: 6, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  piloto: { name: 'Piloto', icon: 'piloto', ch: 's_op', n: 1, hp: 210, speed: 5.4, range: 0, npc: true, civil: true, unarmed: true, pop: 0 },
  dumper: { name: 'Volquete', icon: 'truck', veh: ['dumper', null, null], n: 1, hp: 780, speed: 10.5, range: 0, npc: true, unarmed: true, pop: 0, radius: 2.2, crush: 3 },
};
/** Las cinco bandejas de la barra: cada una con sus tarjetas, que responden a las teclas 1 a 9 mientras está abierta. */
export const TABS = [
  { id: 'inf', name: 'Tropa', icon: 'rifle', list: ['rifle', 'mg', 'medic', 'sap', 'gren', 'sniper', 'flame', 'at', 'op'] },
  { id: 'veh', name: 'Vehículos', icon: 'tank', list: ['technical', 'apc', 'bradley', 'tank', 'blackhawk', 'apache', 'mlrs', 'paladin', 'tel', 'excava', 'logi'] },
  { id: 'def', name: 'Defensas', icon: 'shield', list: ['turret', 'alambre', 'zanja', 'nido', 'wall', 'claymore', 'torre', 'cram', 'saco', 'gavion', 'erizo', 'foso', 'bengala'] },
  { id: 'obra', name: 'Construir', icon: 'wrench', list: ['puesto', 'refugio', 'cuartel', 'lab', 'fundicion', 'taller', 'medico', 'helipuerto', 'plataforma', 'polvorin', 'cisterna', 'hq', 'personal'] },
  { id: 'apoyo', name: 'Apoyo', icon: 'plane', list: ['mortar', 'air', 'a10', 'caza', 'ac130', 'reaper', 'nuke', 'convoy'] },
];
/** Lo que se pide desde la barra y no es ni tropa, ni edificio, ni apoyo aéreo. */
export const OTROS = {
  wall: { name: 'Muralla', icon: 'wall', tecla: 'B', desc: 'Arrastra para trazarla. Cada tramo cuesta 1 de acero. Deja huecos para que pase tu tropa.' },
  convoy: { name: 'Convoy de suministros', corto: 'Convoy', icon: 'truck', tecla: 'V', desc: 'Tres camiones rellenan las reservas de la base. Vienen solos cuando quedan pocas, pero puedes adelantarlos.' },
  hq: { name: 'Mejorar la base', corto: 'Mejorar base', icon: 'hq', desc: 'La base aguanta más y trabaja mejor.' },
};
/** Lo que la interfaz sencilla se guarda: en Ajustes, «Interfaz: completa» lo enseña todo. */
export const DE_MAS = new Set(['saco', 'gavion', 'erizo', 'foso', 'bengala', 'logi', 'polvorin', 'cisterna']);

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
  mg: { ch: 'b_mg', hp: 130, speed: 4.4, range: 29, dmg: 4.2, rate: 6.5, sup2: 0.2, still: true, clip: 'run', xp: 5, sup: 12, r: 0.5, bandit: true, snd: 'mg', name: 'Ametrallador' },
  snip: { ch: 'b_snip', hp: 80, speed: 4.6, range: 44, dmg: 48, rate: 0.24, sup2: 0.35, snipe: true, clip: 'run', xp: 7, sup: 16, r: 0.5, bandit: true, snd: 'sniper', name: 'Francotirador' },
  sap: { ch: 'b_sap', hp: 110, speed: 5, range: 22, dmg: 4.6, rate: 2, clip: 'run', xp: 6, sup: 15, r: 0.5, bandit: true, name: 'Artificiero' },
  bomb: { veh: true, boom: true, hp: 420, speed: 12.5, range: 1, dmg: 0, rate: 1, xp: 14, sup: 25, r: 2.1, bandit: true, heavy: true, name: 'Camioneta explosiva' },
  raider: { veh: true, hp: 620, speed: 11, range: 28, dmg: 8.5, rate: 6.5, xp: 16, sup: 40, r: 2.1, bandit: true, heavy: true, name: 'Camioneta bandida' },
};
/** Reservas de la base: bajan solas y solo las repone un convoy. */
export const STOCK = { drain: 0.42, farm: 0.6, low: 45, truck: 34, supply: 130, cooldown: 55 };

export const POWERS = {
  mortar: { name: 'Morteros', icon: 'mortar', cd: 42, radius: 10, desc: '9 proyectiles sobre una zona. Siempre disponible.' },
  air: { name: 'Bombardeo', icon: 'plane', cd: 80, radius: 12, req: 'radio', desc: 'Un B-52 barre una franja de 70 m.' },
  a10: { name: 'A-10', icon: 'a10', cd: 58, radius: 9, req: 'radio', desc: 'Pasada rasante con el cañón de 30 mm: una línea de 75 m, muy precisa. Puedes pedirla cerca de tu tropa.' },
  caza: { name: 'Pasada de caza', corto: 'Caza', icon: 'caza', cd: 48, radius: 9, req: 'radio', desc: 'Un reactor a ras de suelo. No tira nada: tumba a los que tiene debajo y el estruendo se lleva detrás a los demás.' },
  ac130: { name: 'AC-130', icon: 'ac130', cd: 190, radius: 30, dur: 26, req: 'control', desc: 'Cañonero que da vueltas 26 s sobre la zona con 25, 40 y 105 mm.' },
  reaper: { name: 'Reaper', icon: 'reaper', cd: 120, radius: 34, dur: 34, req: 'cuartel', desc: 'Dron MQ-9 que vigila la zona 34 s y lanza misiles Hellfire a brutos, camionetas y grupos.' },
  nuke: { name: 'Bomba nuclear', corto: 'Nuclear', icon: 'nuclear', cd: 900, radius: 40, req: 'control', desc: 'Borra todo en 40 m y tumba lo que haya en 120. Donde cae no se puede volver a vivir: la radiación mata a tu tropa y endurece a los infectados que la cruzan.' },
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
  easy: { name: 'Recluta', horde: 0.6, hp: 0.8, gap: 1.2, medal: 0.7, text: 'Para aprender' }, normal: { name: 'Comandante', horde: 1, hp: 1, gap: 1, medal: 1, text: 'La experiencia pensada' }, hard: { name: 'Zona cero', horde: 1.45, hp: 1.18, gap: 0.92, medal: 1.5, text: 'Sin margen de error' },
};
