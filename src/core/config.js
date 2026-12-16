// Datos de juego centralizados. Todo el balance vive aquí.

export const UNIT_TYPES = {
  rifle: {
    name: 'Fusilero', short: 'FUS', icon: 'rifle', hp: 100, speed: 4.2, radius: 0.45,
    range: 24, dmg: 16, rof: 0.42, spread: 0.06, mag: 20, reload: 1.8, ammo: 120,
    noise: 30, sight: 30, cost: { comida: 2, agua: 2, chatarra: 0 }, req: null,
    desc: 'Equilibrado. Fuego sostenido a media distancia.',
    colors: [0x4f5b3a, 0x3d4a5c, 0x6b5a3e],
  },
  shotgun: {
    name: 'Escopetero', short: 'ESC', icon: 'shotgun', hp: 125, speed: 4.0, radius: 0.45,
    range: 12, dmg: 11, pellets: 7, rof: 0.95, spread: 0.22, mag: 6, reload: 2.4, ammo: 48,
    noise: 34, sight: 26, cost: { comida: 2, agua: 2, chatarra: 10 }, req: null,
    desc: 'Devastador a corta distancia. Ideal contra corredores.',
    colors: [0x5c3a30, 0x3a3a3a],
  },
  sniper: {
    name: 'Francotirador', short: 'FRT', icon: 'sniper', hp: 80, speed: 3.8, radius: 0.45,
    range: 46, dmg: 85, pierce: 2, rof: 1.7, spread: 0.01, mag: 5, reload: 2.6, ammo: 35,
    noise: 42, sight: 48, cost: { comida: 2, agua: 2, chatarra: 25 }, req: { radio: 1 },
    desc: 'Largo alcance, atraviesa hasta 2 objetivos. Prioriza enemigos especiales.',
    colors: [0x2f3b2a, 0x4a4632],
  },
  medic: {
    name: 'Médico', short: 'MED', icon: 'medic', hp: 90, speed: 4.5, radius: 0.45,
    range: 16, dmg: 9, rof: 0.5, spread: 0.08, mag: 15, reload: 1.5, ammo: 60,
    heal: 7, healRadius: 9, noise: 20, sight: 26, cost: { comida: 2, agua: 2, medicinas: 2 },
    req: { enfermeria: 1 }, desc: 'Cura continuamente a los aliados cercanos.',
    colors: [0xd8d8d0, 0x7a2020],
  },
  technical: {
    name: 'Pick-up artillada', short: 'TEC', icon: 'technical', vehicle: true, hp: 420,
    speed: 7.5, radius: 1.3, range: 26, dmg: 12, rof: 0.11, spread: 0.07, mag: 100,
    reload: 3.5, ammo: 500, noise: 50, sight: 30, ram: 45,
    cost: { comida: 1, agua: 1, chatarra: 60 }, req: { taller: 2 },
    desc: 'Ametralladora montada. Atropella zombies. Muy ruidosa.',
  },
  rocket: {
    name: 'Lanzacohetes', short: 'LCH', icon: 'rocket', vehicle: true, hp: 300, speed: 5.2,
    radius: 1.5, range: 95, minRange: 14, dmg: 170, blast: 7, rof: 0.35, rockets: 12,
    noise: 95, sight: 22, artillery: true, cost: { comida: 1, agua: 1, chatarra: 80 },
    req: { taller: 1 }, desc: 'Artillería de saturación. Apunta con dispersión. Atrae hordas.',
  },
};

export const ZOMBIE_TYPES = {
  walker: {
    name: 'Común', hp: 55, speed: 1.35, dmg: 9, atkRate: 1.3, reach: 1.1, sight: 15,
    hearing: 1, scale: 1, radius: 0.4, xp: 1,
    skin: [0x7c8a6a, 0x8d8a74, 0x6f7d64], cloth: [0x3d3a36, 0x4a3b30, 0x2f3a40, 0x5a4b3a, 0x40322e],
  },
  runner: {
    name: 'Corredor', hp: 40, speed: 5.3, dmg: 7, atkRate: 0.75, reach: 1.1, sight: 22,
    hearing: 1.3, scale: 0.95, radius: 0.38, xp: 2,
    skin: [0x9a8f7a, 0x8a7f6a], cloth: [0x612b24, 0x3a2b2b],
  },
  tank: {
    name: 'Tanque', hp: 950, speed: 1.9, dmg: 42, atkRate: 2.0, reach: 2.0, sight: 16,
    hearing: 0.8, scale: 1.95, radius: 0.95, knock: 6, xp: 12, armor: 0.25,
    skin: [0x6a6f5e], cloth: [0x2a2a2a],
  },
  toxic: {
    name: 'Tóxico', hp: 80, speed: 1.55, dmg: 8, atkRate: 1.3, reach: 1.1, sight: 14,
    hearing: 1, scale: 1.12, radius: 0.48, gas: { dps: 13, radius: 4.2, life: 6, every: 7 }, xp: 4,
    skin: [0xa6c23a], cloth: [0x4a5a20],
  },
  mutant: {
    name: 'Mutante', hp: 700, speed: 3.6, dmg: 32, atkRate: 1.1, reach: 1.8, sight: 28,
    hearing: 1.5, scale: 1.55, radius: 0.75, leap: { min: 6, max: 20, cd: 7 },
    scream: { radius: 60, cd: 16 }, xp: 25, armor: 0.15,
    skin: [0x8a3a3a], cloth: [0x2a1616],
  },
};

// Biomas: paleta, densidad y luz.
export const BIOMES = {
  city: {
    ground: '#8c8070', groundAlt: '#6e665c', road: '#3a3836', sky: 0xc9a27a, fog: 0xb89878,
    fogDensity: 0.0065, sun: 0xffc48a, sunI: 3.2, hemiSky: 0xd8c0a0, hemiGround: 0x4a3a2a,
    hemiI: 0.9, sunAngle: [0.6, 1, 0.35], night: false,
  },
  road: {
    ground: '#8a7a55', groundAlt: '#6f6440', road: '#333233', sky: 0xd6b48a, fog: 0xcaa880,
    fogDensity: 0.006, sun: 0xffd09a, sunI: 3.4, hemiSky: 0xe0c8a0, hemiGround: 0x4a3a22,
    hemiI: 1.0, sunAngle: [-0.5, 1, 0.45], night: false,
  },
  hospital: {
    ground: '#6f7466', groundAlt: '#5c6155', road: '#38393a', sky: 0x8f9a8e, fog: 0x8c968a,
    fogDensity: 0.0075, sun: 0xd8e6d0, sunI: 1.9, hemiSky: 0xa8b8a8, hemiGround: 0x30352c,
    hemiI: 1.1, sunAngle: [0.3, 1, -0.6], night: false,
  },
  forest: {
    ground: '#3a4a30', groundAlt: '#2a3822', road: '#4a4232', sky: 0x1e2a3a, fog: 0x1a2432,
    fogDensity: 0.0105, sun: 0x9ab4ff, sunI: 1.7, hemiSky: 0x5a6a94, hemiGround: 0x141a10,
    hemiI: 0.85, sunAngle: [0.4, 1, 0.5], night: true,
  },
  military: {
    ground: '#c8a878', groundAlt: '#b09060', road: '#7a6a52', sky: 0xe8cfa6, fog: 0xdcc29a,
    fogDensity: 0.0045, sun: 0xffe0b0, sunI: 3.6, hemiSky: 0xf0dcc0, hemiGround: 0x6a5030,
    hemiI: 1.0, sunAngle: [0.7, 1, 0.3], night: false,
  },
  refuge: {
    ground: '#7e6e56', groundAlt: '#685a46', road: '#564a3e', sky: 0xb07a5a, fog: 0x9a6a50,
    fogDensity: 0.0055, sun: 0xffaa6a, sunI: 3.0, hemiSky: 0xc8a088, hemiGround: 0x3a2a20,
    hemiI: 1.05, sunAngle: [-0.8, 0.65, 0.3], night: false,
  },
};

export const ZONES = [
  {
    id: 'city', name: 'Ciudad abandonada', biome: 'city', size: 150, req: { radio: 0 },
    brief: 'Bloques de apartamentos saqueados. Recupera alijos de suministros y evacúa.',
    objectives: [{ type: 'collect', count: 3, label: 'Recupera alijos de suministros' }],
    mix: { walker: 70, runner: 18, toxic: 8, tank: 4 }, startZombies: 55, threatBase: 1,
    reward: { chatarra: 60, comida: 8, agua: 8, municion: 60 }, difficulty: 1,
  },
  {
    id: 'road', name: 'Carretera bloqueada', biome: 'road', size: 160, req: { radio: 1 },
    brief: 'La autopista está cortada por una barricada. Rescata a los atrapados y vuélala.',
    objectives: [
      { type: 'rescue', count: 2, label: 'Rescata supervivientes atrapados' },
      { type: 'destroy', count: 1, label: 'Destruye la barricada de la autopista' },
    ],
    mix: { walker: 60, runner: 25, toxic: 7, tank: 8 }, startZombies: 70, threatBase: 1.2,
    reward: { chatarra: 110, comida: 6, agua: 10, municion: 80 }, difficulty: 2,
  },
  {
    id: 'hospital', name: 'Hospital infestado', biome: 'hospital', size: 150, req: { radio: 1 },
    brief: 'El hospital central aún guarda medicinas. El aire está contaminado.',
    objectives: [{ type: 'collect', count: 4, label: 'Recoge cajas de medicinas', item: 'medicinas' }],
    mix: { walker: 55, runner: 15, toxic: 25, tank: 5 }, startZombies: 80, threatBase: 1.3,
    reward: { chatarra: 70, medicinas: 10, agua: 4, municion: 50 }, difficulty: 2,
  },
  {
    id: 'forest', name: 'Bosque oscuro', biome: 'forest', size: 160, req: { radio: 2 },
    brief: 'Noche cerrada. Un equipo de exploradores desapareció entre los pinos.',
    objectives: [{ type: 'rescue', count: 3, label: 'Encuentra a los exploradores' }],
    mix: { walker: 45, runner: 40, toxic: 5, tank: 7, mutant: 3 }, startZombies: 75,
    threatBase: 1.5, reward: { chatarra: 90, comida: 16, agua: 12, municion: 60 }, difficulty: 3,
  },
  {
    id: 'military', name: 'Instalación militar', biome: 'military', size: 170, req: { radio: 3 },
    brief: 'Base destruida. Activa el enlace de radio y resiste hasta completar la descarga.',
    objectives: [
      { type: 'defend', time: 100, label: 'Defiende el enlace de radio' },
    ],
    mix: { walker: 62, runner: 22, toxic: 10, tank: 5, mutant: 1 }, startZombies: 60,
    threatBase: 1.8, reward: { chatarra: 200, municion: 200, medicinas: 6 }, difficulty: 4,
    boss: 'mutant',
  },
  {
    id: 'refuge', name: 'Asedio al refugio', biome: 'refuge', size: 130, req: { radio: 0 },
    brief: 'Una horda viene hacia el refugio. Tus muros y torretas marcarán la diferencia.',
    objectives: [{ type: 'survive', time: 150, label: 'Protege el generador del refugio' }],
    mix: { walker: 60, runner: 25, toxic: 8, tank: 7 }, startZombies: 0, threatBase: 2.5,
    reward: { chatarra: 120, comida: 6, agua: 6, municion: 40 }, difficulty: 2, siege: true,
  },
];

// Edificios del refugio. Cada nivel tiene coste.
export const UPGRADES = {
  muros: {
    name: 'Muros', desc: 'Murallas del refugio más resistentes durante los asedios.', max: 3,
    cost: [{ chatarra: 60 }, { chatarra: 140 }, { chatarra: 260 }],
    effect: (l) => `Muros con ${[300, 600, 1000, 1600][l]} PV`,
  },
  defensas: {
    name: 'Torretas', desc: 'Torretas automáticas en el refugio. Disparan a todo lo que se acerca.', max: 3,
    cost: [{ chatarra: 90, municion: 40 }, { chatarra: 170, municion: 80 }, { chatarra: 300, municion: 120 }],
    effect: (l) => `${[0, 2, 4, 6][l]} torretas`,
  },
  taller: {
    name: 'Taller', desc: 'Desbloquea recetas, mejoras de armas y vehículos.', max: 3,
    cost: [{ chatarra: 80 }, { chatarra: 180 }, { chatarra: 320 }],
    effect: (l) => ['Recetas básicas', 'Lanzacohetes + molotovs', 'Pick-up artillada + minas', 'Armas de nivel 3'][l],
  },
  enfermeria: {
    name: 'Enfermería', desc: 'Permite reclutar médicos y reduce el coste de curar heridos.', max: 2,
    cost: [{ chatarra: 70, medicinas: 4 }, { chatarra: 160, medicinas: 8 }],
    effect: (l) => ['Sin enfermería', 'Médicos · curar = 2 med', 'Curar = 1 med · +20% PV'][l],
  },
  huerto: {
    name: 'Huerto y depurador', desc: 'Produce comida y agua cada día.', max: 3,
    cost: [{ chatarra: 60, agua: 4 }, { chatarra: 130, agua: 8 }, { chatarra: 240, agua: 12 }],
    effect: (l) => `+${[0, 3, 6, 10][l]} comida y agua al día`,
  },
  radio: {
    name: 'Torre de radio', desc: 'Capta señales: desbloquea nuevas zonas y francotiradores.', max: 3,
    cost: [{ chatarra: 100 }, { chatarra: 220 }, { chatarra: 380, municion: 60 }],
    effect: (l) => ['Solo la ciudad', 'Carretera y hospital', 'Bosque oscuro', 'Instalación militar'][l],
  },
  barracones: {
    name: 'Barracones', desc: 'Más supervivientes por misión.', max: 3,
    cost: [{ chatarra: 80, comida: 6 }, { chatarra: 170, comida: 10 }, { chatarra: 300, comida: 16 }],
    effect: (l) => `Escuadra de ${3 + l} unidades`,
  },
};

// Objetos del taller (herramientas desplegables durante las misiones)
export const ITEMS = {
  medkit: {
    name: 'Botiquín', key: 'medkit', cost: { medicinas: 1, chatarra: 5 }, req: 0,
    desc: 'Cura 60 PV a las unidades en 6 m.', target: 'ground', radius: 6,
  },
  molotov: {
    name: 'Molotov', key: 'molotov', cost: { chatarra: 10, agua: 1 }, req: 1,
    desc: 'Fuego en área durante 8 s. Poco ruido.', target: 'ground', radius: 5, range: 22,
  },
  decoy: {
    name: 'Señuelo ruidoso', key: 'decoy', cost: { chatarra: 15 }, req: 0,
    desc: 'Alarma que atrae a los zombies durante 12 s y luego explota.', target: 'ground',
    radius: 4, range: 30,
  },
  mine: {
    name: 'Mina casera', key: 'mine', cost: { chatarra: 25, municion: 10 }, req: 2,
    desc: 'Explota cuando pasa un zombie.', target: 'ground', radius: 6, range: 8,
  },
  barricade: {
    name: 'Barricada', key: 'barricade', cost: { chatarra: 20 }, req: 1,
    desc: 'Bloquea el paso. Los zombies deben romperla.', target: 'ground', radius: 2, range: 10,
  },
};

export const WEAPON_TIERS = [
  { name: 'Improvisada', mult: 1 },
  { name: 'Reforzada', mult: 1.3, cost: { chatarra: 70 }, taller: 1 },
  { name: 'Militar', mult: 1.65, cost: { chatarra: 160, municion: 40 }, taller: 2 },
  { name: 'Élite', mult: 2.0, cost: { chatarra: 300, municion: 80 }, taller: 3 },
];

export const SKILLS = {
  punteria: { name: 'Puntería', desc: '+12% daño de armas ligeras por nivel', max: 3 },
  dureza: { name: 'Dureza', desc: '+12% PV de supervivientes por nivel', max: 3 },
  sigilo: { name: 'Sigilo', desc: '-15% ruido de disparos por nivel', max: 3 },
  logistica: { name: 'Logística', desc: '+20% munición y cargadores más rápidos', max: 3 },
  carronero: { name: 'Carroñero', desc: '+20% botín de cajas por nivel', max: 3 },
  artilleria: { name: 'Artillería', desc: '+2 cohetes y +12% radio de explosión', max: 3 },
  medicina: { name: 'Medicina de campo', desc: '+30% curación por nivel', max: 2 },
  liderazgo: { name: 'Liderazgo', desc: '+8% velocidad y cadencia de la escuadra', max: 2 },
};

export const RESOURCE_LABELS = {
  chatarra: 'Chatarra', comida: 'Comida', agua: 'Agua', medicinas: 'Medicinas', municion: 'Munición',
};

export const SURVIVOR_NAMES = [
  'Marta', 'Iker', 'Lucía', 'Andrés', 'Nora', 'Raúl', 'Elena', 'Tomás', 'Carla', 'Diego',
  'Inés', 'Bruno', 'Sara', 'Hugo', 'Paula', 'Óscar', 'Vera', 'Mateo', 'Alba', 'Gael',
  'Irene', 'Leo', 'Julia', 'Pablo', 'Clara', 'Samuel', 'Noa', 'Víctor', 'Lara', 'Rubén',
];
