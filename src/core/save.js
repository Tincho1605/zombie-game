import { SKILLS, SURVIVOR_NAMES, UNIT_TYPES } from './config.js';

const KEY = 'zona_muerta_save_v1';

let nextId = 1;

function newSurvivor(type, name) {
  return {
    id: 's' + Date.now().toString(36) + (nextId++),
    name: name || SURVIVOR_NAMES[Math.floor(Math.random() * SURVIVOR_NAMES.length)],
    type, injured: false, kills: 0, missions: 0,
  };
}

export function defaultSave() {
  const skills = {};
  for (const k of Object.keys(SKILLS)) skills[k] = 0;
  return {
    version: 1,
    day: 1,
    res: { chatarra: 90, comida: 18, agua: 18, medicinas: 4, municion: 160 },
    buildings: { muros: 0, defensas: 0, taller: 0, enfermeria: 0, huerto: 0, radio: 0, barracones: 0 },
    skills,
    skillPoints: 1,
    xp: 0,
    level: 1,
    weaponTier: { rifle: 0, shotgun: 0, sniper: 0, medic: 0, technical: 0 },
    items: { medkit: 2, decoy: 1, molotov: 0, mine: 0, barricade: 0 },
    roster: [
      newSurvivor('rifle', 'Marta'),
      newSurvivor('rifle', 'Iker'),
      newSurvivor('shotgun', 'Lucía'),
      newSurvivor('rifle', 'Andrés'),
    ],
    completed: {},
    stats: { kills: 0, missions: 0, lost: 0 },
    tutorialSeen: false,
    log: ['Día 1. Hemos encontrado un refugio. Hay que reforzarlo antes de que llegue la horda.'],
  };
}

export const Save = {
  data: null,
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.version === 1) {
          // completar campos nuevos
          const def = defaultSave();
          for (const k of Object.keys(def)) if (d[k] === undefined) d[k] = def[k];
          for (const k of Object.keys(def.skills)) if (d.skills[k] === undefined) d.skills[k] = 0;
          for (const k of Object.keys(def.items)) if (d.items[k] === undefined) d.items[k] = 0;
          this.data = d;
          return d;
        }
      }
    } catch (e) { /* save corrupto: se reinicia */ }
    this.data = defaultSave();
    return this.data;
  },
  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ }
  },
  reset() {
    this.data = defaultSave();
    this.persist();
  },
  hasSave() {
    try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
  },
  canAfford(cost) {
    if (!cost) return true;
    for (const k of Object.keys(cost)) if ((this.data.res[k] || 0) < cost[k]) return false;
    return true;
  },
  pay(cost) {
    if (!this.canAfford(cost)) return false;
    for (const k of Object.keys(cost)) this.data.res[k] -= cost[k];
    return true;
  },
  add(res, mult = 1) {
    for (const k of Object.keys(res)) {
      this.data.res[k] = Math.max(0, Math.round((this.data.res[k] || 0) + res[k] * mult));
    }
  },
  meetsReq(req) {
    if (!req) return true;
    for (const k of Object.keys(req)) if ((this.data.buildings[k] || 0) < req[k]) return false;
    return true;
  },
  squadSize() { return 3 + this.data.buildings.barracones; },
  recruit(type) {
    const def = UNIT_TYPES[type];
    if (!this.meetsReq(def.req) || !this.pay(def.cost)) return null;
    const used = new Set(this.data.roster.map((r) => r.name));
    let name = def.vehicle ? def.name : SURVIVOR_NAMES.find((n) => !used.has(n));
    if (def.vehicle) {
      const n = this.data.roster.filter((r) => r.type === type).length;
      if (n) name += ' ' + (n + 1);
    }
    const s = newSurvivor(type, name);
    this.data.roster.push(s);
    return s;
  },
  addSurvivor(type, name) {
    const s = newSurvivor(type, name);
    this.data.roster.push(s);
    return s;
  },
  healCost() { return this.data.buildings.enfermeria >= 2 ? 1 : this.data.buildings.enfermeria >= 1 ? 2 : 3; },
  addXp(x) {
    const d = this.data;
    d.xp += x;
    let leveled = 0;
    while (d.xp >= this.xpForNext()) {
      d.xp -= this.xpForNext();
      d.level++;
      d.skillPoints++;
      leveled++;
    }
    return leveled;
  },
  xpForNext() { return 60 + (this.data.level - 1) * 45; },
};
