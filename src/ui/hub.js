import { ITEMS, RESOURCE_LABELS, SKILLS, UNIT_TYPES, UPGRADES, WEAPON_TIERS, ZONES } from '../core/config.js';
import { Save } from '../core/save.js';
import { Audio } from '../core/audio.js';
import { icon } from './icons.js';
import { HELP } from './hud.js';

const $ = (s, r = document) => r.querySelector(s);
const costStr = (c) => Object.entries(c || {}).filter(([, v]) => v).map(([k, v]) => `<span class="cost ${Save.data.res[k] >= v ? '' : 'short'}">${v} ${RESOURCE_LABELS[k] || k}</span>`).join(' ');
const reqStr = (r) => Object.entries(r || {}).map(([k, v]) => `${UPGRADES[k].name} ${v}`).join(', ');
const stars = (n) => '☠'.repeat(n) + '<span class="dim">' + '☠'.repeat(Math.max(0, 4 - n)) + '</span>';

// Interfaz del refugio (hub): misiones, mejoras, taller, supervivientes y habilidades.
export class Hub {
  constructor(app) {
    this.app = app;
    this.root = $('#hub');
    this.tab = 'misiones';
    this.deploy = null;
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  show(v) { this.root.classList.toggle('hidden', !v); }

  menu() {
    const has = Save.hasSave();
    this.root.innerHTML = `
      <div class="menu">
        <div class="title"><h1>ZONA MUERTA</h1><p>Estrategia táctica en tiempo real · Supervivencia zombie</p></div>
        <div class="menu-btns">
          ${has ? '<button class="btn big" data-a="continue">Continuar</button>' : ''}
          <button class="btn big ${has ? 'ghost' : ''}" data-a="new">Nueva partida</button>
          <button class="btn ghost" data-a="help">Controles</button>
        </div>
        <div id="menu-help" class="helptext hidden">${HELP}</div>
        <p class="credits">Dirige a un grupo de supervivientes. Cada disparo hace ruido. Cada explosión atrae a la horda.</p>
      </div>`;
    this.show(true);
  }

  render() {
    const S = Save.data;
    const tabs = [['misiones', 'Misiones'], ['refugio', 'Refugio'], ['taller', 'Taller'], ['supervivientes', 'Supervivientes'], ['habilidades', 'Habilidades' + (S.skillPoints ? ` (${S.skillPoints})` : '')]];
    const res = Object.keys(RESOURCE_LABELS).map((k) => `<div class="res"><small>${RESOURCE_LABELS[k]}</small><b>${S.res[k]}</b></div>`).join('');
    const xpPct = Math.round(S.xp / Save.xpForNext() * 100);
    this.root.innerHTML = `
      <div class="hub">
        <header>
          <div class="brand">ZONA MUERTA <small>Día ${S.day}${S.hungry ? ' · <span class="bad">Hambre</span>' : ''}</small></div>
          <div class="resbar">${res}</div>
          <div class="lvl">Nivel ${S.level}<div class="xp"><i style="width:${xpPct}%"></i></div></div>
          <button class="btn ghost small" data-a="menu">Menú</button>
        </header>
        <nav>${tabs.map(([k, n]) => `<button class="tab ${this.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${n}</button>`).join('')}</nav>
        <main>${this.deploy ? this.renderDeploy() : this['tab_' + this.tab]()}</main>
        <aside class="log">${S.log.slice(-6).reverse().map((l) => `<p>${l}</p>`).join('')}</aside>
      </div>`;
    this.show(true);
  }

  tab_misiones() {
    const S = Save.data;
    return `<h2>Zonas</h2><p class="sub">Mejora la <b>Torre de radio</b> para captar señales de nuevas zonas.</p><div class="grid zones">${ZONES.map((z) => {
      const ok = Save.meetsReq(z.req);
      return `<div class="zone ${ok ? '' : 'locked'} biome-${z.biome}">
        <div class="zh"><h3>${z.name}</h3><span class="diff">${stars(z.difficulty)}</span></div>
        <p>${z.brief}</p>
        <ul>${z.objectives.map((o) => `<li>${o.label}${o.count ? ' (' + o.count + ')' : ''}${o.time ? ' (' + o.time + ' s)' : ''}</li>`).join('')}</ul>
        <div class="rw">Recompensa: ${Object.entries(z.reward).map(([k, v]) => `${v} ${RESOURCE_LABELS[k]}`).join(', ')}</div>
        <div class="zf">${S.completed[z.id] ? `<span class="done">Completada ×${S.completed[z.id]}</span>` : '<span></span>'}
        ${ok ? `<button class="btn" data-a="prep" data-v="${z.id}">Preparar</button>` : `<span class="lock">Requiere ${reqStr(z.req)}</span>`}</div>
      </div>`;
    }).join('')}</div>`;
  }

  tab_refugio() {
    const S = Save.data;
    return `<h2>Mejoras del refugio</h2><div class="grid">${Object.entries(UPGRADES).map(([k, u]) => {
      const l = S.buildings[k];
      const max = l >= u.max;
      const c = u.cost[l];
      return `<div class="card-b">
        <h3>${u.name} <span class="lvlb">Nv ${l}/${u.max}</span></h3>
        <p>${u.desc}</p>
        <p class="eff">Ahora: ${u.effect(l)}${max ? '' : `<br>Siguiente: <b>${u.effect(l + 1)}</b>`}</p>
        ${max ? '<span class="done">Nivel máximo</span>' : `<div class="buy">${costStr(c)}<button class="btn" data-a="upgrade" data-v="${k}" ${Save.canAfford(c) ? '' : 'disabled'}>Mejorar</button></div>`}
      </div>`;
    }).join('')}</div>`;
  }

  tab_taller() {
    const S = Save.data;
    const t = S.buildings.taller;
    const items = Object.entries(ITEMS).map(([k, it]) => {
      const ok = t >= it.req;
      return `<div class="card-b ${ok ? '' : 'locked'}"><div class="row"><div class="ic">${icon(k)}</div><h3>${it.name} <span class="lvlb">×${S.items[k] || 0}</span></h3></div>
        <p>${it.desc}</p>${ok ? `<div class="buy">${costStr(it.cost)}<button class="btn" data-a="craft" data-v="${k}" ${Save.canAfford(it.cost) ? '' : 'disabled'}>Fabricar</button></div>` : `<span class="lock">Requiere Taller ${it.req}</span>`}</div>`;
    }).join('');
    const weapons = ['rifle', 'shotgun', 'sniper', 'medic', 'technical'].map((k) => {
      const lv = S.weaponTier[k];
      const next = WEAPON_TIERS[lv + 1];
      return `<div class="card-b"><div class="row"><div class="ic">${icon(k)}</div><h3>${UNIT_TYPES[k].name}</h3></div>
        <p>Arma: <b>${WEAPON_TIERS[lv].name}</b> (×${WEAPON_TIERS[lv].mult} daño)</p>
        ${next ? (t >= next.taller ? `<div class="buy">${costStr(next.cost)}<button class="btn" data-a="weapon" data-v="${k}" ${Save.canAfford(next.cost) ? '' : 'disabled'}>${next.name}</button></div>` : `<span class="lock">${next.name}: requiere Taller ${next.taller}</span>`) : '<span class="done">Máximo</span>'}
      </div>`;
    }).join('');
    const vehicles = ['rocket', 'technical'].map((k) => {
      const d = UNIT_TYPES[k];
      const ok = Save.meetsReq(d.req);
      return `<div class="card-b ${ok ? '' : 'locked'}"><div class="row"><div class="ic">${icon(k)}</div><h3>${d.name}</h3></div><p>${d.desc}</p>
        ${ok ? `<div class="buy">${costStr(d.cost)}<button class="btn" data-a="recruit" data-v="${k}" ${Save.canAfford(d.cost) ? '' : 'disabled'}>Construir</button></div>` : `<span class="lock">Requiere ${reqStr(d.req)}</span>`}</div>`;
    }).join('');
    return `<h2>Taller</h2><p class="sub">Nivel ${t}. Fabrica herramientas para las misiones, mejora las armas y construye vehículos.</p>
      <h3 class="sec">Herramientas</h3><div class="grid">${items}</div>
      <h3 class="sec">Armas</h3><div class="grid">${weapons}</div>
      <h3 class="sec">Vehículos</h3><div class="grid">${vehicles}</div>`;
  }

  tab_supervivientes() {
    const S = Save.data;
    const hc = Save.healCost();
    const roster = S.roster.map((r) => {
      const d = UNIT_TYPES[r.type];
      return `<div class="srow ${r.injured ? 'inj' : ''}"><div class="ic">${icon(r.type)}</div><div class="sn"><b>${r.name}</b><small>${d.name}</small></div>
        <div class="ss">${r.missions} misiones · ${r.kills} bajas</div>
        ${r.injured ? `<button class="btn small" data-a="heal" data-v="${r.id}" ${S.res.medicinas >= hc ? '' : 'disabled'}>Curar (${hc} med.)</button>` : '<span class="ok">Listo</span>'}
        <button class="btn ghost small" data-a="dismiss" data-v="${r.id}" title="Despedir">✕</button></div>`;
    }).join('');
    const rec = ['rifle', 'shotgun', 'sniper', 'medic'].map((k) => {
      const d = UNIT_TYPES[k];
      const ok = Save.meetsReq(d.req);
      return `<div class="card-b ${ok ? '' : 'locked'}"><div class="row"><div class="ic">${icon(k)}</div><h3>${d.name}</h3></div><p>${d.desc}</p>
        <p class="eff">PV ${d.hp} · Alcance ${d.range} m</p>
        ${ok ? `<div class="buy">${costStr(d.cost)}<button class="btn" data-a="recruit" data-v="${k}" ${Save.canAfford(d.cost) ? '' : 'disabled'}>Reclutar</button></div>` : `<span class="lock">Requiere ${reqStr(d.req)}</span>`}</div>`;
    }).join('');
    return `<h2>Supervivientes (${S.roster.length})</h2><p class="sub">Cada día consumen 1 de comida y 1 de agua. Los heridos graves necesitan medicinas.</p>
      <div class="roster">${roster}</div><h3 class="sec">Reclutar</h3><div class="grid">${rec}</div>`;
  }

  tab_habilidades() {
    const S = Save.data;
    return `<h2>Habilidades</h2><p class="sub">Puntos disponibles: <b>${S.skillPoints}</b>. Ganas uno por cada nivel de experiencia.</p>
      <div class="grid">${Object.entries(SKILLS).map(([k, s]) => {
        const l = S.skills[k];
        return `<div class="card-b"><h3>${s.name} <span class="lvlb">${l}/${s.max}</span></h3><p>${s.desc}</p>
          <div class="pips">${Array.from({ length: s.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
          ${l < s.max ? `<button class="btn" data-a="skill" data-v="${k}" ${S.skillPoints ? '' : 'disabled'}>Aprender</button>` : '<span class="done">Dominada</span>'}</div>`;
      }).join('')}</div>`;
  }

  renderDeploy() {
    const S = Save.data;
    const z = this.deploy.zone;
    const max = Save.squadSize();
    const sel = this.deploy.squad;
    const rows = S.roster.map((r) => {
      const d = UNIT_TYPES[r.type];
      const on = sel.includes(r.id);
      return `<div class="srow pick ${on ? 'on' : ''} ${r.injured ? 'inj' : ''}" data-a="${r.injured ? '' : 'toggle'}" data-v="${r.id}">
        <div class="ic">${icon(r.type)}</div><div class="sn"><b>${r.name}</b><small>${d.name}</small></div>
        <div class="ss">PV ${d.hp} · ${d.vehicle ? 'Vehículo' : 'Alcance ' + d.range + ' m'}</div><span class="chk">${r.injured ? 'Herido' : on ? '✔' : ''}</span></div>`;
    }).join('');
    const items = Object.entries(ITEMS).map(([k, it]) => `<div class="itm"><div class="ic">${icon(k)}</div>${it.name}<b>×${S.items[k] || 0}</b></div>`).join('');
    return `<div class="deploy">
      <h2>${z.name}</h2><p class="sub">${z.brief}</p>
      <div class="cols">
        <div><h3 class="sec">Escuadra (${sel.length}/${max})</h3><div class="roster">${rows}</div>
          <p class="sub">Mejora los <b>Barracones</b> para llevar más unidades. Munición en almacén: ${S.res.municion}.</p></div>
        <div><h3 class="sec">Equipo</h3><div class="items-list">${items}</div>
          <p class="sub">Todos los objetos fabricados viajan con la escuadra. Los que no uses vuelven al refugio.</p>
          ${S.hungry ? '<p class="bad">Tus supervivientes tienen hambre: empiezan con menos vida.</p>' : ''}
        </div>
      </div>
      <div class="dbtns"><button class="btn ghost" data-a="cancelDeploy">Volver</button>
      <button class="btn big" data-a="launch" ${sel.length ? '' : 'disabled'}>Desplegar</button></div></div>`;
  }

  // Diálogo de confirmación propio (confirm() no está disponible en todos los entornos)
  ask(text, action, value = '') {
    $('#ask')?.remove();
    const d = document.createElement('div');
    d.id = 'ask';
    d.className = 'modal';
    d.innerHTML = `<div class="modal-box"><p>${text}</p><div class="dbtns"><button class="btn ghost" data-a="askNo">Cancelar</button><button class="btn danger" data-a="${action}" data-v="${value}">Confirmar</button></div></div>`;
    this.root.appendChild(d);
  }

  log(text) {
    const S = Save.data;
    S.log.push(`Día ${S.day}. ${text}`);
    if (S.log.length > 40) S.log.shift();
  }

  onClick(e) {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled || !b.dataset.a) return;
    Audio.unlock();
    Audio.play('click');
    const a = b.dataset.a, v = b.dataset.v;
    const S = Save.data;
    switch (a) {
      case 'new':
        if (Save.hasSave()) { this.ask('¿Empezar una partida nueva? Se perderá el progreso actual.', 'newYes'); return; }
        Save.reset();
        this.app.enterHub();
        return;
      case 'newYes': Save.reset(); this.app.enterHub(); return;
      case 'askNo': $('#ask')?.remove(); return;
      case 'continue': Save.load(); this.app.enterHub(); return;
      case 'help': $('#menu-help').classList.toggle('hidden'); return;
      case 'menu': this.app.toMenu(); return;
      case 'tab': this.tab = v; this.deploy = null; break;
      case 'prep': {
        const zone = ZONES.find((z) => z.id === v);
        const avail = S.roster.filter((r) => !r.injured);
        // preselección: vehículos primero si los hay, luego infantería
        const pref = [...avail.filter((r) => UNIT_TYPES[r.type].artillery), ...avail.filter((r) => !UNIT_TYPES[r.type].artillery)];
        this.deploy = { zone, squad: pref.slice(0, Save.squadSize()).map((r) => r.id) };
        break;
      }
      case 'toggle': {
        const sq = this.deploy.squad;
        const i = sq.indexOf(v);
        if (i >= 0) sq.splice(i, 1);
        else if (sq.length < Save.squadSize()) sq.push(v);
        break;
      }
      case 'cancelDeploy': this.deploy = null; break;
      case 'launch': {
        const squad = this.deploy.squad.map((id) => S.roster.find((r) => r.id === id)).filter(Boolean);
        const loadout = { ...S.items };
        for (const k in S.items) S.items[k] = 0;
        const zone = this.deploy.zone;
        this.deploy = null;
        this.app.startMission(zone, squad, loadout);
        return;
      }
      case 'upgrade': {
        const u = UPGRADES[v];
        const l = S.buildings[v];
        if (l < u.max && Save.pay(u.cost[l])) { S.buildings[v]++; this.log(`${u.name} mejorado a nivel ${S.buildings[v]}.`); this.app.rebuildBackdrop(); }
        break;
      }
      case 'craft': if (Save.pay(ITEMS[v].cost)) S.items[v] = (S.items[v] || 0) + 1; break;
      case 'weapon': {
        const next = WEAPON_TIERS[S.weaponTier[v] + 1];
        if (next && Save.pay(next.cost)) { S.weaponTier[v]++; this.log(`Armas de ${UNIT_TYPES[v].name.toLowerCase()}: ${next.name}.`); }
        break;
      }
      case 'recruit': {
        const r = Save.recruit(v);
        if (r) this.log(`${r.name} (${UNIT_TYPES[v].name}) se une al refugio.`);
        break;
      }
      case 'heal': {
        const r = S.roster.find((x) => x.id === v);
        if (r && S.res.medicinas >= Save.healCost()) { S.res.medicinas -= Save.healCost(); r.injured = false; }
        break;
      }
      case 'dismiss': {
        const r = S.roster.find((x) => x.id === v);
        if (r && S.roster.length > 1) this.ask(`¿Despedir a ${r.name}? Se irá del refugio para siempre.`, 'dismissYes', v);
        return;
      }
      case 'dismissYes': {
        const r = S.roster.find((x) => x.id === v);
        if (r && S.roster.length > 1) S.roster.splice(S.roster.indexOf(r), 1);
        break;
      }
      case 'skill':
        if (S.skillPoints > 0 && S.skills[v] < SKILLS[v].max) { S.skills[v]++; S.skillPoints--; }
        break;
      case 'results': this.app.enterHub(); return;
    }
    Save.persist();
    this.render();
  }

  results(r) {
    const S = Save.data;
    const gained = Object.entries(r.gained || {}).filter(([, v]) => v).map(([k, v]) => `<div class="res"><small>${RESOURCE_LABELS[k]}</small><b>+${v}</b></div>`).join('') || '<p class="sub">Nada</p>';
    const kills = Object.entries(r.killsByType).map(([k, v]) => `${v} ${({ walker: 'comunes', runner: 'corredores', tank: 'tanques', toxic: 'tóxicos', mutant: 'mutantes' })[k]}`).join(' · ') || 'ninguno';
    const d = r.daily;
    this.log(r.success ? `Misión cumplida en ${r.zone.name}. ${r.kills} infectados abatidos.` : `Fracaso en ${r.zone.name}: ${r.reason}`);
    Save.persist();
    this.root.innerHTML = `<div class="results ${r.success ? 'win' : 'lose'}">
      <h1>${r.success ? 'MISIÓN CUMPLIDA' : 'MISIÓN FALLIDA'}</h1>
      <p class="sub">${r.reason}</p>
      <h3 class="sec">Recursos obtenidos</h3><div class="resbar">${gained}</div>
      <h3 class="sec">Infectados abatidos: ${r.kills}</h3><p>${kills}</p>
      ${r.rescued.length ? `<h3 class="sec">Nuevos supervivientes</h3><p>${r.rescued.join(', ')}</p>` : ''}
      ${r.lost.length ? `<h3 class="sec bad">Bajas</h3><p>${r.lost.join(', ')}</p>` : ''}
      <h3 class="sec">Experiencia +${r.xp}${r.levelUps ? ` · ¡Nivel ${S.level}! +${r.levelUps} punto de habilidad` : ''}</h3>
      <h3 class="sec">Fin del día ${S.day - 1}</h3><p>Consumo: −${d.eat} comida, −${d.eat} agua${d.prod ? ` · Huerto: +${d.prod} comida y agua` : ''}${d.hungry ? ' · <span class="bad">¡No hay suficiente comida o agua!</span>' : ''}</p>
      <button class="btn big" data-a="results">Volver al refugio</button></div>`;
    this.show(true);
  }
}
