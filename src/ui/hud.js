import * as THREE from 'three';
import { ITEMS, RESOURCE_LABELS } from '../core/config.js';
import { Audio } from '../core/audio.js';
import { icon } from './icons.js';

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const ITEM_KEYS = ['medkit', 'molotov', 'decoy', 'mine', 'barricade'];
const ABILITY = { rifle: 'Supresión', shotgun: 'Empujón', sniper: 'Tiro letal', medic: 'Inyección', technical: 'Bocina', rocket: 'Artillería' };

export class HUD {
  constructor(app) {
    this.app = app;
    this.root = $('#hud');
    this.modalOpen = false;
    this.plates = new Map();
    this.floats = [];
    this.v = new THREE.Vector3();
    this.build();
  }

  build() {
    this.root.innerHTML = `
      <div class="hud-top-left panel" id="obj"></div>
      <div class="hud-top-center">
        <div class="threat"><span>AMENAZA</span><div class="bar"><i id="threat-fill"></i></div><b id="threat-val">0</b></div>
        <div class="stats"><span id="zcount">0</span> infectados · <span id="kills">0</span> abatidos · <span id="clock">00:00</span></div>
        <div id="corebar" class="corebar hidden"><span>GENERADOR</span><div class="bar"><i id="core-fill"></i></div></div>
      </div>
      <div class="hud-top-right panel"><canvas id="minimap" width="220" height="220"></canvas></div>
      <div id="msgs" class="msgs"></div>
      <div class="hud-bottom">
        <div id="cards" class="cards"></div>
        <div class="actions panel">
          <button id="btn-ability" class="act" title="Habilidad (F)"><b>F</b><span id="ability-name">Habilidad</span><i class="cd"></i></button>
          <div id="items" class="items"></div>
          <button id="btn-stop" class="act small" title="Detener (X)"><b>X</b><span>Alto</span></button>
          <button id="btn-pause" class="act small" title="Pausa táctica (Espacio)"><b>␣</b><span>Pausa</span></button>
        </div>
      </div>
      <div id="plates" class="plates"></div>
      <div id="selbox" class="selbox hidden"></div>
      <div id="cursor-label" class="cursor-label hidden"></div>
      <div id="paused-badge" class="paused-badge hidden">PAUSA TÁCTICA — da órdenes y pulsa ESPACIO</div>
      <div id="vignette" class="vignette"></div>
      <div id="whiteflash" class="whiteflash"></div>
      <div id="pause-menu" class="modal hidden">
        <div class="modal-box">
          <h2>Pausa</h2>
          <button class="btn" id="pm-resume">Continuar</button>
          <button class="btn" id="pm-help">Controles</button>
          <button class="btn danger" id="pm-retreat">Retirada (abandonar misión)</button>
          <div id="pm-helptext" class="helptext hidden"></div>
        </div>
      </div>`;
    $('#btn-ability').onclick = () => this.app.input.ability();
    $('#btn-stop').onclick = () => { for (const u of this.app.input.selected) u.stop(); };
    $('#btn-pause').onclick = () => { const M = this.app.mission; M.paused = !M.paused; this.setPausedBadge(M.paused); };
    $('#pm-resume').onclick = () => this.togglePause();
    $('#pm-help').onclick = () => { $('#pm-helptext').innerHTML = HELP; $('#pm-helptext').classList.toggle('hidden'); };
    $('#pm-retreat').onclick = () => { this.togglePause(); this.app.mission.finish(false, 'La escuadra se ha retirado.'); };
    const mm = $('#minimap');
    this.mm = mm; this.mmx = mm.getContext('2d');
    const mmEvent = (e) => {
      const r = mm.getBoundingClientRect();
      const M = this.app.mission;
      if (!M) return null;
      const S = M.world.size;
      return { x: ((e.clientX - r.left) / r.width - 0.5) * S, z: ((e.clientY - r.top) / r.height - 0.5) * S };
    };
    mm.addEventListener('mousedown', (e) => {
      const p = mmEvent(e);
      if (!p) return;
      if (e.button === 0) { this.app.cam.focus(p.x, p.z); this.mmDrag = true; }
      if (e.button === 2) this.app.mission.orderMove(this.app.input.selected, p.x, p.z);
    });
    mm.addEventListener('mousemove', (e) => { if (this.mmDrag) { const p = mmEvent(e); if (p) this.app.cam.focus(p.x, p.z); } });
    window.addEventListener('mouseup', () => { this.mmDrag = false; });
    mm.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  show(v) { this.root.classList.toggle('hidden', !v); }

  startMission(M) {
    this.show(true);
    $('#msgs').innerHTML = '';
    for (const p of this.plates.values()) p.el.remove();
    this.plates.clear();
    $('#corebar').classList.toggle('hidden', !M.siege);
    this.buildMinimapBase(M);
    this.refreshUnits();
    this.refreshItems();
    this.setPausedBadge(false);
    $('#pause-menu').classList.add('hidden');
    this.modalOpen = false;
  }

  togglePause() {
    const M = this.app.mission;
    if (!M || M.state === 'won' || M.state === 'lost') return;
    const pm = $('#pause-menu');
    const open = pm.classList.contains('hidden');
    pm.classList.toggle('hidden', !open);
    this.modalOpen = open;
    M.paused = open;
    if (!open) this.setPausedBadge(false);
  }

  setPausedBadge(v) { $('#paused-badge').classList.toggle('hidden', !v); }

  message(text, type = 'info', dur = 4) {
    const box = $('#msgs');
    const m = el('div', 'msg ' + type, text);
    box.appendChild(m);
    while (box.children.length > 5) box.firstChild.remove();
    setTimeout(() => { m.classList.add('out'); setTimeout(() => m.remove(), 600); }, dur * 1000);
  }

  float(unit, text, color = '#fff') {
    const f = el('div', 'float', text);
    f.style.color = color;
    $('#plates').appendChild(f);
    this.floats.push({ el: f, x: unit.x, z: unit.z, t: 0 });
  }

  box(b) {
    const s = $('#selbox');
    if (!b) { s.classList.add('hidden'); return; }
    s.classList.remove('hidden');
    s.style.left = Math.min(b.x0, b.x1) + 'px';
    s.style.top = Math.min(b.y0, b.y1) + 'px';
    s.style.width = Math.abs(b.x1 - b.x0) + 'px';
    s.style.height = Math.abs(b.y1 - b.y0) + 'px';
  }

  cursorLabel(text, x, y) {
    const c = $('#cursor-label');
    if (!text) { c.classList.add('hidden'); return; }
    c.classList.remove('hidden');
    c.textContent = text;
    c.style.left = (x + 18) + 'px';
    c.style.top = (y + 18) + 'px';
  }

  whiteFlash() {
    const w = $('#whiteflash');
    w.classList.remove('on');
    void w.offsetWidth;
    w.classList.add('on');
  }

  coreHit() { this.coreHitT = 0.4; }

  refreshUnits() {
    const M = this.app.mission;
    if (!M) return;
    const box = $('#cards');
    box.innerHTML = '';
    this.cards = [];
    for (const u of M.units) {
      if (u.turret) continue;
      const c = el('div', 'card');
      c.innerHTML = `<div class="ic">${icon(u.type)}</div><div class="nm">${u.name}</div><div class="hp"><i></i></div><div class="am"></div><div class="ab"><i></i></div>`;
      c.onclick = (e) => {
        if (!u.alive) return;
        if (e.shiftKey) this.app.input.setSelection([...this.app.input.selected, u]);
        else this.app.input.setSelection([u]);
      };
      c.ondblclick = () => this.app.cam.focus(u.x, u.z);
      box.appendChild(c);
      this.cards.push({ u, c, hp: c.querySelector('.hp i'), am: c.querySelector('.am'), ab: c.querySelector('.ab i') });
    }
    const sel = this.app.input.selected;
    const types = [...new Set(sel.map((u) => u.type))];
    $('#ability-name').textContent = types.length === 1 ? ABILITY[types[0]] : types.length ? 'Habilidades' : 'Habilidad';
  }

  refreshItems() {
    const M = this.app.mission;
    const box = $('#items');
    box.innerHTML = '';
    ITEM_KEYS.forEach((k, i) => {
      const n = M.items[k] || 0;
      const b = el('button', 'act item' + (n ? '' : ' empty'), `<b>${i + 1}</b><div class="ic">${icon(k)}</div><span>${n}</span>`);
      b.title = `${ITEMS[k].name}: ${ITEMS[k].desc}`;
      b.onclick = () => this.app.input.startItem(k);
      box.appendChild(b);
    });
  }

  buildMinimapBase(M) {
    const W = M.world;
    const c = document.createElement('canvas');
    c.width = c.height = 220;
    const g = c.getContext('2d');
    const s = 220 / W.size;
    g.drawImage(W.gctx.canvas, 0, 0, 220, 220);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, 220, 220);
    for (const r of W.rects) {
      g.save();
      g.translate((r.x + W.half) * s, (r.z + W.half) * s);
      g.rotate(-r.rot);
      g.fillStyle = r.kind === 'building' ? 'rgba(200,190,170,0.85)' : r.kind === 'wall' ? 'rgba(160,150,130,0.7)' : r.kind === 'tanker' ? '#d05030' : r.kind === 'roadblock' ? '#e04040' : 'rgba(120,120,120,0.8)';
      g.fillRect(-r.w / 2 * s, -r.d / 2 * s, Math.max(1.5, r.w * s), Math.max(1.5, r.d * s));
      g.restore();
    }
    this.mmBase = c;
    this.mmT = 0;
  }

  drawMinimap(M) {
    const g = this.mmx;
    const W = M.world;
    const s = 220 / W.size;
    const X = (x) => (x + W.half) * s;
    g.drawImage(this.mmBase, 0, 0);
    g.fillStyle = '#e03a2a';
    for (const z of M.zombies) if (z.alive) g.fillRect(X(z.x) - 1, X(z.z) - 1, z.def.scale > 1.4 ? 4 : 2, z.def.scale > 1.4 ? 4 : 2);
    for (const l of W.loot) if (!l.taken) { g.fillStyle = '#c8a060'; g.fillRect(X(l.x) - 1.5, X(l.z) - 1.5, 3, 3); }
    const blink = Math.sin(performance.now() / 200) > 0;
    const mark = (x, z, col) => { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(X(x), X(z), blink ? 6 : 4, 0, 7); g.stroke(); };
    for (const sp of M.collectSpots) if (!sp.done) mark(sp.x, sp.z, '#40c8ff');
    for (const c of M.civilians) if (c.alive && !c.rescued) mark(c.x, c.z, '#ffd040');
    if (W.spots.defend && !M.objectives.every((o) => o.done)) mark(W.spots.defend.x, W.spots.defend.z, '#ff6040');
    if (W.spots.destroy && M.objectives.some((o) => o.type === 'destroy' && !o.done)) mark(W.spots.destroy.x, W.spots.destroy.z, '#ff4040');
    if (M.state === 'extract') mark(W.extract.x, W.extract.z, '#50ff70');
    for (const u of M.units) {
      if (!u.alive) continue;
      g.fillStyle = u.turret ? '#a0c0ff' : u.selected ? '#ffffff' : '#6aff6a';
      g.fillRect(X(u.x) - 2.5, X(u.z) - 2.5, 5, 5);
    }
    // encuadre de cámara
    const cam = this.app.cam;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.screenToGround(a, b));
    if (corners.every(Boolean)) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      corners.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.z)) : g.moveTo(X(p.x), X(p.z))));
      g.closePath();
      g.stroke();
    }
    void cam;
  }

  screenToGround(nx, ny) {
    const r = this._ray || (this._ray = new THREE.Raycaster());
    r.setFromCamera({ x: nx, y: ny }, this.app.r.camera);
    const p = new THREE.Vector3();
    const plane = this._plane || (this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    return r.ray.intersectPlane(plane, p) ? p : null;
  }

  project(x, y, z) {
    this.v.set(x, y, z).project(this.app.r.camera);
    return { x: (this.v.x + 1) / 2 * window.innerWidth, y: (1 - this.v.y) / 2 * window.innerHeight, ok: this.v.z < 1 && Math.abs(this.v.x) < 1.2 && Math.abs(this.v.y) < 1.2 };
  }

  update(dt) {
    const M = this.app.mission;
    if (!M) return;
    // objetivos
    const objHtml = [`<h3>${M.zone.name}</h3>`];
    for (const o of M.objectives) {
      let prog = '';
      if (o.type === 'collect' || o.type === 'rescue') prog = ` ${o.progress}/${o.count}`;
      else if (o.type === 'destroy') prog = ` ${Math.round(o.progress / 0.6 * 100)}%`;
      else if (o.type === 'defend') prog = ` ${Math.round(o.progress * 100)}%`;
      else if (o.type === 'survive') prog = ` ${Math.max(0, Math.ceil(o.time - M.surviveT))} s`;
      objHtml.push(`<div class="o ${o.done ? 'done' : ''}">${o.done ? '✔' : '◆'} ${o.label}<b>${prog}</b></div>`);
    }
    if (M.state === 'extract') {
      const sq = M.aliveSquad().length;
      objHtml.push(`<div class="o extract">➜ Evacuación: ${M.extractInside || 0}/${sq} en zona ${M.extractT > 0 ? '· ' + Math.ceil(5 - M.extractT) + ' s' : ''}</div>`);
    }
    const loot = Object.entries(M.loot).filter(([, v]) => v > 0).map(([k, v]) => `${RESOURCE_LABELS[k]} +${v}`).join(' · ');
    if (loot) objHtml.push(`<div class="loot">Botín: ${loot}</div>`);
    const html = objHtml.join('');
    if (html !== this._objHtml) { $('#obj').innerHTML = html; this._objHtml = html; }

    $('#threat-fill').style.width = M.threat + '%';
    $('#threat-fill').style.background = M.threat > 66 ? '#e0402a' : M.threat > 33 ? '#e0a02a' : '#8ac04a';
    $('#threat-val').textContent = Math.round(M.threat);
    $('#zcount').textContent = M.aliveZombies || 0;
    $('#kills').textContent = M.kills;
    const t = Math.floor(M.time);
    $('#clock').textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    if (M.siege && M.world.spots.core) {
      const c = M.world.spots.core;
      $('#core-fill').style.width = Math.max(0, c.hp / c.maxHp * 100) + '%';
      this.coreHitT = Math.max(0, (this.coreHitT || 0) - dt);
      $('#corebar').classList.toggle('hit', this.coreHitT > 0);
    }

    // tarjetas
    if (this.cards) {
      for (const k of this.cards) {
        const u = k.u;
        k.c.classList.toggle('sel', u.selected);
        k.c.classList.toggle('dead', !u.alive);
        k.c.classList.toggle('hurt', u.dmgFlash > 0.3);
        k.hp.style.width = Math.max(0, u.hp / u.maxHp * 100) + '%';
        k.hp.style.background = u.hp / u.maxHp < 0.3 ? '#e0402a' : '#7ad04a';
        const am = u.def.artillery ? `${u.rockets} cohetes` : u.reloadT > 0 ? 'recargando…' : `${u.mag}/${u.ammo}`;
        if (k.am.textContent !== am) k.am.textContent = am;
        k.ab.style.width = (u.abilityCd > 0 ? (1 - u.abilityCd / 25) * 100 : 100) + '%';
      }
    }
    // botón de habilidad
    const sel = this.app.input.selected.filter((u) => u.alive);
    const cdMin = sel.length ? Math.min(...sel.map((u) => u.abilityCd)) : 0;
    $('#btn-ability').classList.toggle('disabled', !sel.length || cdMin > 0);

    // placas sobre unidades
    const seen = new Set();
    const plates = $('#plates');
    const addPlate = (key, ent, kind) => {
      seen.add(key);
      let p = this.plates.get(key);
      if (!p) {
        const e = el('div', 'plate ' + kind);
        if (kind === 'unit') e.innerHTML = `<div class="pi">${icon(ent.turret ? 'turret' : ent.type)}</div><div class="pb"><i></i></div>`;
        else if (kind === 'boss') e.innerHTML = `<div class="pi">${icon('zombie')}</div><div class="pb"><i></i></div>`;
        else e.innerHTML = `<div class="pg"><i></i></div>`;
        plates.appendChild(e);
        p = { el: e, bar: e.querySelector('i') };
        this.plates.set(key, p);
      }
      return p;
    };
    for (const u of M.units) {
      if (!u.alive) continue;
      const p = addPlate('u' + u.id, u, 'unit');
      const s = this.project(u.x, u.vehicle ? 4.2 : u.turret ? 3.4 : 2.6, u.z);
      p.el.style.display = s.ok ? '' : 'none';
      p.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
      p.el.classList.toggle('sel', u.selected);
      p.el.classList.toggle('hurt', u.dmgFlash > 0.3);
      p.bar.style.width = Math.max(0, u.hp / u.maxHp * 100) + '%';
    }
    for (const z of M.zombies) {
      if (!z.alive || z.def.xp < 10 || (z.type === 'tank' && z.hp >= z.maxHp && !z.boss)) continue;
      const p = addPlate('z' + z.slot?.i + z.type, z, 'boss');
      const s = this.project(z.x, 2.2 * z.def.scale + 0.8, z.z);
      p.el.style.display = s.ok ? '' : 'none';
      p.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
      p.bar.style.width = Math.max(0, z.hp / z.maxHp * 100) + '%';
    }
    for (const s of M.collectSpots) {
      if (s.done || s.t <= 0) continue;
      const p = addPlate('c' + s.x, s, 'prog');
      const sc = this.project(s.x, 2.5, s.z);
      p.el.style.transform = `translate(${sc.x}px, ${sc.y}px)`;
      p.bar.style.width = s.t * 100 + '%';
    }
    for (const l of M.world.loot) {
      if (l.taken || l.progress <= 0) continue;
      const p = addPlate('l' + l.index + l.x, l, 'prog');
      const sc = this.project(l.x, 1.8, l.z);
      p.el.style.transform = `translate(${sc.x}px, ${sc.y}px)`;
      p.bar.style.width = l.progress * 100 + '%';
    }
    for (const [k, p] of this.plates) if (!seen.has(k)) { p.el.remove(); this.plates.delete(k); }
    // textos flotantes
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      if (f.t > 1.6) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const s = this.project(f.x, 3 + f.t * 2, f.z);
      f.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
      f.el.style.opacity = 1 - f.t / 1.6;
    }
    // viñeta de daño
    const hurt = M.units.some((u) => u.alive && !u.turret && M.time - u.lastHurt < 0.4);
    $('#vignette').classList.toggle('on', hurt);

    this.mmT -= dt;
    if (this.mmT <= 0) { this.mmT = 0.1; this.drawMinimap(M); }
  }

  clearMission() {
    for (const p of this.plates.values()) p.el.remove();
    this.plates.clear();
    for (const f of this.floats) f.el.remove();
    this.floats = [];
    this.cursorLabel(null);
    this.show(false);
  }
}

export const HELP = `
<table>
<tr><td>Clic izq. / arrastrar</td><td>Seleccionar unidades (Shift añade, doble clic = mismo tipo)</td></tr>
<tr><td>Clic derecho</td><td>Mover · sobre un zombie: atacar</td></tr>
<tr><td>WASD / flechas / bordes</td><td>Mover cámara · botón central arrastra</td></tr>
<tr><td>Rueda · Q / E</td><td>Zoom · rotar cámara</td></tr>
<tr><td>F</td><td>Habilidad (Lanzacohetes: apuntar artillería)</td></tr>
<tr><td>Artillería</td><td>Clic = disparar · Shift+rueda = dispersión · R = nº cohetes · Shift+clic = seguir apuntando</td></tr>
<tr><td>1 – 5</td><td>Objetos: botiquín, molotov, señuelo, mina, barricada</td></tr>
<tr><td>Espacio</td><td>Pausa táctica (puedes dar órdenes)</td></tr>
<tr><td>Tab · C</td><td>Siguiente unidad · centrar en la escuadra</td></tr>
<tr><td>Ctrl+A · X</td><td>Seleccionar todo · detener</td></tr>
<tr><td>Esc · M</td><td>Cancelar / menú · silenciar</td></tr>
</table>
<p>El <b>ruido</b> atrae a los zombies y sube la <b>AMENAZA</b>: con amenaza alta llegan hordas más grandes.
Los cohetes y la ametralladora son los más ruidosos. Los bidones rojos y las cisternas explotan.</p>`;

export { Audio };
