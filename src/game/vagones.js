// Todo lo que se puede enganchar al tren: la locomotora, veintidós vagones con tres niveles y diez blindajes.
/** Metros entre los ganchos de la locomotora y del primer vagón, y entre dos vagones. */
export const PASO = 11.8, PRIMERO = 12.5;
/** Alturas a las que va la tropa: sobre el suelo de un vagón abierto o sobre el techo de uno cerrado. */
export const SUELO = 1.28, TECHO = 3.62;
/** A qué altura pisa quien va encima, según el vagón y dónde (z: metros hacia delante desde el centro; x: a qué lado). Sacado de los modelos. */
const CARGA = [[1.25, 1.25, 1.25, 1.25, 2.1, 1.25, 1.95, 1.25, 1.25], [1.25, 1.25, 1.95, 2.2, 1.25, 1.25, 1.25, 1.25, 2]];
const PISO = { tropa: () => 1.25, carga: (z, x) => (z > 1.8 ? 2.74 : CARGA[x > 0 ? 1 : 0][Math.max(0, Math.min(8, Math.round((z + 5) / 0.8)))]), cisterna: () => 3.32, agua: () => 3.32, pinchos: () => 2.76, genera: (z) => (z < -2.1 ? 1.25 : z > 0.3 && z < 1.8 ? 2.45 : 3.02), drones: (z) => (z < 1.1 ? 1.68 : TECHO), loco: (z) => (z < 1.1 ? 3.28 : z < 4.2 ? 4.05 : 2.72) };
export const pisoDe = (k, abierto, z, x) => PISO[k]?.(z, x) ?? (abierto ? SUELO : TECHO);
const arma = (o) => ({ turn: 5, armor: 1, ...o });
/** Armas de las torretas, por nivel. `tipo` es el arma del juego de la que toma el sonido y el fogonazo. */
export const ARMAS = {
  torre: [arma({ tipo: 'escort', t: 'technical_turret', y: 2.72, range: 36, dmg: 19, rate: 7.5, heavyCal: true, muzzle: [2.1, 3.9] }), arma({ tipo: 'apc', t: 'apc_turret', y: 2.72, range: 39, dmg: 44, rate: 3.6, splash: 2.4, muzzle: [3.2, 3.7] }), arma({ tipo: 'bradley', t: 'bradley_turret', y: 2.72, range: 42, dmg: 56, rate: 4.4, splash: 2.6, anti: { range: 56, dmg: 1200, r: 4, cd: 9, h: 4 }, muzzle: [3.7, 3.6] })],
  canon: [1, 1.45, 2].map((k) => arma({ tipo: 'tank', t: 'tank_turret', y: 2.7, turn: 2.2, range: 48, dmg: 15 * k, rate: 7, cannon: { dmg: 560 * k, r: 5.8 + k, cd: 5.4 / k ** 0.5 }, muzzle: [6.2, 3.3] })),
  cram: [1, 1.4, 1.9].map((k) => arma({ tipo: 'cram', t: 'cram_turret', y: 2.62, turn: 9, range: 42 + k * 3, dmg: 13 * k, rate: 16, heavyCal: true, muzzle: [2.6, 3.6] })),
  cohetes: [1, 1.35, 1.75].map((k, i) => arma({ tipo: 'mlrs', t: 'mlrs_turret', y: 2.72, range: 130, min: 26, arty: 'rockets', shots: 7 + i * 3, spread: 9, blast: 5.6, dmg: 190 * k, reload: 26 - i * 5 })),
};
/**
 * Los vagones. n: nombre; d: para qué sirve, en una frase; niv: qué gana en los niveles 2 y 3; c: precio; e: estaciones liberadas que pide;
 * max: cuántos caben; plazas: escuadras que pueden ir encima; hp, peso; abierto: la tropa va en el suelo y no en el techo.
 */
export const VAGONES = {
  tropa: { n: 'Vagón de tropa', i: 'rifle', m: 'tr_tropa', c: 90, e: 0, max: 4, plazas: 2, hp: 1500, peso: 1, d: 'Dos escuadras más, disparando desde el tren.', niv: ['Llegan refuerzos el doble de rápido', 'Caben tres escuadras encima'] },
  torre: { n: 'Ametralladora', i: 'turret', m: 'tr_torre', c: 130, e: 0, max: 5, plazas: 1, hp: 1600, peso: 1.2, abierto: 1, arma: 1, d: 'Una torreta que dispara sola a todo lo que se acerca.', niv: ['Cañón automático de 30 mm', 'Cañón de 25 mm y misiles'] },
  carga: { n: 'Vagón de carga', i: 'crate', m: 'tr_carga', c: 60, e: 0, max: 3, plazas: 1, hp: 1500, peso: 1, d: 'Más sitio y más chatarra en cada estación.', niv: ['+50 % de chatarra', '+75 % de chatarra'] },
  cisterna: { n: 'Cisterna', i: 'gas', m: 'tr_cisterna', c: 80, e: 0, max: 3, plazas: 1, hp: 1300, peso: 1.3, d: 'Mucho más combustible. Si revienta, revienta de verdad.', niv: ['Caben 100 más', 'Caben 160 más'] },
  cocina: { n: 'Cocina', i: 'pot', m: 'tr_cocina', c: 90, e: 1, max: 1, plazas: 1, hp: 1300, peso: 1, d: 'La comida cunde el doble y la tropa se recupera antes.', niv: ['Cunde el triple', 'Cunde cuatro veces más'] },
  huerto: { n: 'Laboratorio de comida', i: 'leaf', m: 'tr_huerto', c: 120, e: 1, max: 2, plazas: 1, hp: 1100, peso: 1, d: 'Cultiva comida sin parar mientras avanzáis.', niv: ['Crece al doble', 'Crece al triple'] },
  taller: { n: 'Taller', i: 'wrench', m: 'tr_taller', c: 130, e: 1, max: 2, plazas: 1, hp: 1500, peso: 1.1, d: 'Repara los vagones en marcha y da repuestos.', niv: ['Repara el doble', 'Repara el triple'] },
  medico: { n: 'Hospital', i: 'medic', m: 'tr_medico', c: 120, e: 1, max: 1, plazas: 1, hp: 1300, peso: 1, d: 'Cura a la tropa a bordo y frena los contagios.', niv: ['Cura el doble', 'Nadie enferma a bordo'] },
  litera: { n: 'Dormitorio', i: 'bed', m: 'tr_litera', c: 100, e: 1, max: 3, plazas: 1, hp: 1300, peso: 1, d: 'Sitio para llevar una escuadra más.', niv: ['Y otra más', 'La tropa empieza con más experiencia'] },
  agua: { n: 'Depósito de agua', i: 'drop', m: 'tr_agua', c: 90, e: 2, max: 1, plazas: 1, hp: 1400, peso: 1.3, d: 'Apaga solo los incendios del tren y riega los cultivos.', niv: ['Apaga más deprisa', 'Los incendios casi no prenden'] },
  armas: { n: 'Laboratorio de armas', i: 'flask', m: 'tr_armas', c: 170, e: 2, max: 1, plazas: 1, hp: 1300, peso: 1, d: 'Mejora las armas de todos en cada estación que liberáis.', niv: ['Mejora más en cada estación', 'Balas que queman'] },
  fuego: { n: 'Lanzallamas', i: 'flame', m: 'tr_fuego', c: 180, e: 2, max: 3, plazas: 1, hp: 1500, peso: 1.1, abierto: 1, arma: 1, d: 'Quema a los dos lados de la vía a quien se pegue al tren.', niv: ['Llega más lejos', 'Quema el doble'] },
  grua: { n: 'Grúa de vía', i: 'crane', m: 'tr_grua', c: 130, e: 2, max: 1, plazas: 1, hp: 1700, peso: 1.4, abierto: 1, d: 'Las vías rotas y los estorbos se arreglan en la mitad de tiempo.', niv: ['Tres veces más deprisa', 'Aparta sola lo pequeño'] },
  mando: { n: 'Vagón de mando', i: 'radio', m: 'tr_mando', c: 150, e: 3, max: 1, plazas: 1, hp: 1400, peso: 1, d: 'Avisa mucho antes de lo que hay en la vía y las torretas ven más lejos.', niv: ['Más alcance', 'Pide un ataque aéreo en cada tramo'] },
  genera: { n: 'Generador', i: 'bolt', m: 'tr_genera', c: 140, e: 3, max: 1, plazas: 1, hp: 1300, peso: 1.1, d: 'Focos en todo el tren y torretas más rápidas.', niv: ['Torretas aún más rápidas', 'Descarga a quien trepe'] },
  canon: { n: 'Cañón de 120 mm', i: 'tank', m: 'tr_torre', c: 280, e: 3, max: 3, plazas: 1, hp: 2100, peso: 1.7, abierto: 1, arma: 1, d: 'Una torre de tanque. Revienta grupos y brutos.', niv: ['Más daño y más cadencia', 'El doble de daño'] },
  plana: { n: 'Plataforma con vehículo', i: 'truck', m: 'tr_plana', c: 260, e: 4, max: 2, plazas: 1, hp: 1500, peso: 1.6, abierto: 1, arma: 1, d: 'Lleva un vehículo que dispara desde arriba y baja a pelear en las paradas.', niv: ['Blindado de ocho ruedas', 'Tanque Abrams'] },
  casa: { n: 'Viviendas', i: 'people', m: 'tr_casa', c: 140, e: 4, max: 2, plazas: 1, hp: 1100, peso: 1, d: 'Los supervivientes viven a bordo y trabajan: chatarra en cada estación.', niv: ['Caben 20 más', 'Caben 30 más'] },
  polvorin: { n: 'Polvorín', i: 'ammo', m: 'tr_polvorin', c: 180, e: 5, max: 1, plazas: 1, hp: 1500, peso: 1.3, d: 'Munición de sobra: todas las armas hacen más daño.', niv: ['+20 % de daño', '+32 % de daño'] },
  drones: { n: 'Drones', i: 'drone', m: 'tr_drones', c: 230, e: 5, max: 2, plazas: 1, hp: 1200, peso: 1, d: 'Un dron armado que escolta al tren y a la tropa de abajo.', niv: ['Dos drones', 'Tres drones'] },
  pinchos: { n: 'Vagón de pinchos', i: 'spikes', m: 'tr_pinchos', c: 150, e: 6, max: 2, plazas: 1, hp: 2600, peso: 1.5, d: 'Durísimo. Hiere a quien lo toca y no se puede trepar.', niv: ['Hiere el doble', 'Hiere el triple'] },
  cram: { n: 'Antiaéreo Vulcan', i: 'cram', m: 'tr_torre', c: 340, e: 6, max: 2, plazas: 1, hp: 1700, peso: 1.4, abierto: 1, arma: 1, d: 'Tritura hordas y derriba cohetes en el aire.', niv: ['+40 % de daño', '+90 % de daño'] },
  cohetes: { n: 'Lanzacohetes', i: 'mlrs', m: 'tr_torre', c: 400, e: 8, max: 2, plazas: 1, hp: 1700, peso: 1.6, abierto: 1, arma: 1, d: 'Salvas sobre las hordas lejanas, sin pedirlo.', niv: ['Más cohetes', 'Salvas mucho más seguidas'] },
};
export const LOCO = { n: 'Locomotora', i: 'train', m: 'tr_loco', hp: 5200, plazas: 1, d: 'Si cae la locomotora, se acabó el viaje.' };
/** Niveles de la locomotora: cuántos vagones arrastra, velocidad y precio. */
export const MOTOR = [{ tira: 6, v: 1, c: 0 }, { tira: 9, v: 1.08, c: 220 }, { tira: 13, v: 1.16, c: 420 }, { tira: 17, v: 1.24, c: 700 }, { tira: 22, v: 1.32, c: 1100 }];
/** Lo que cuesta subir un vagón al nivel 2 y al 3, sobre su precio. */
export const SUBIR = [0, 0.9, 1.6];
/** Los diez blindajes. red: daño que para; peso: por vagón; trepa: cuánto cuesta subirse; extra: lo que lo hace distinto. c: precio de fabricarlo; e: estaciones que pide. */
export const BLINDAJES = [
  { id: 1, n: 'Chapa vieja', red: 0.14, peso: 0.05, trepa: 1, c: 80, e: 0, extra: 'Mejor que nada.' },
  { id: 2, n: 'Troncos y sacos', red: 0.22, peso: 0.16, trepa: 0.9, c: 140, e: 1, arde: 1.6, extra: 'Barato, pero arde con facilidad.' },
  { id: 3, n: 'Puertas de coche', red: 0.27, peso: 0.05, trepa: 0.85, c: 210, e: 2, extra: 'Ligero: el tren no pierde velocidad.' },
  { id: 4, n: 'Rejas', red: 0.3, peso: 0.08, trepa: 0.35, c: 300, e: 3, extra: 'Casi nadie consigue trepar.' },
  { id: 5, n: 'Acero remachado', red: 0.4, peso: 0.16, trepa: 0.75, c: 420, e: 4, extra: 'Aguanta de todo un poco.' },
  { id: 6, n: 'Hormigón', red: 0.52, peso: 0.32, trepa: 0.7, c: 540, e: 6, extra: 'Durísimo y muy pesado.' },
  { id: 7, n: 'Compuesto inclinado', red: 0.5, peso: 0.1, trepa: 0.5, balas: 0.5, c: 700, e: 7, extra: 'Las balas de los bandidos rebotan.' },
  { id: 8, n: 'Reactivo', red: 0.55, peso: 0.16, trepa: 0.6, estalla: 1, c: 880, e: 9, extra: 'Explota hacia fuera cuando lo golpean.' },
  { id: 9, n: 'Pinchos', red: 0.55, peso: 0.18, trepa: 0.15, espina: 1, c: 1050, e: 11, extra: 'Quien muerde el tren se hiere.' },
  { id: 10, n: 'Titanio', red: 0.7, peso: 0.04, trepa: 0.4, c: 1500, e: 13, extra: 'Lo mejor que hay: duro y ligero.' },
];
/** Tropa que se puede contratar en una estación: precio y estaciones que pide. */
export const TROPA_TREN = [{ id: 'rifle', c: 70, e: 0 }, { id: 'mg', c: 100, e: 0 }, { id: 'sap', c: 110, e: 0 }, { id: 'medic', c: 90, e: 1 }, { id: 'gren', c: 140, e: 2 }, { id: 'sniper', c: 150, e: 3 }, { id: 'flame', c: 150, e: 4 }, { id: 'at', c: 200, e: 5 }, { id: 'op', c: 240, e: 7 }];
/** Vehículo que lleva la plataforma en cada nivel. */
export const RUEDAS = ['technical', 'apc', 'tank'];
