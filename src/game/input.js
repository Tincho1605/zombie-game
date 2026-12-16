import * as THREE from 'three';
import { ITEMS } from '../core/config.js';
import { Audio } from '../core/audio.js';

const ITEM_KEYS = ['medkit', 'molotov', 'decoy', 'mine', 'barricade'];
const SALVOS = [1, 4, 8, 12];

// Selección y órdenes estilo RTS.
export class Input {
  constructor(app) {
    this.app = app;
    this.canvas = app.r.canvas;
    this.camera = app.r.camera;
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mouse = new THREE.Vector2();
    this.screen = { x: 0, y: 0 };
    this.world = new THREE.Vector3();
    this.drag = null;
    this.mode = null; // null | {type:'artillery', unit} | {type:'item', key}
    this.sheaf = 10;
    this.salvo = 1;
    this.lastClick = 0;
    this.selected = [];
    this.makeTargetVisuals();

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('mousedown', (e) => this.onDown(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    this.canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
    app.cam.wheelBlocked = (e) => {
      if (this.mode && this.mode.type === 'artillery' && e.shiftKey) {
        this.sheaf = THREE.MathUtils.clamp(this.sheaf + (e.deltaY > 0 ? -2 : 2), 2, 30);
        e.preventDefault();
        return true;
      }
      return false;
    };
  }

  get M() { return this.app.mission; }
  get active() { return this.M && this.M.state !== 'won' && this.M.state !== 'lost' && !this.app.hud.modalOpen; }

  makeTargetVisuals() {
    const scene = this.app.r.scene;
    const ringGeo = new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2);
    this.tRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.9, depthWrite: false }));
    this.tFill = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.12, depthWrite: false }));
    this.rangeRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.35, depthWrite: false }));
    for (const m of [this.tRing, this.tFill, this.rangeRing]) { m.position.y = 0.12; m.visible = false; m.renderOrder = 5; scene.add(m); }
    const pts = new Float32Array(40 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.arc = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xff8a30, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0.9 }));
    this.arc.visible = false;
    this.arc.frustumCulled = false;
    scene.add(this.arc);
  }

  reset() {
    this.selected = [];
    this.cancelMode();
    this.drag = null;
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.screen.x = e.clientX; this.screen.y = e.clientY;
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.mouse, this.camera);
    this.ray.ray.intersectPlane(this.plane, this.world);
    return this.world;
  }

  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight, behind: v.z > 1 };
  }

  unitAtScreen(sx, sy) {
    let best = null, bd = 30;
    for (const u of this.M.units) {
      if (!u.selectable) continue;
      const p = this.project(u.x, u.vehicle ? 1.5 : 1, u.z);
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bd + (u.vehicle ? 15 : 0)) { bd = d; best = u; }
    }
    return best;
  }

  zombieAt(x, z) {
    let best = null, bd = 2.2;
    this.M.hash.query(x, z, 3, (zb) => {
      if (!zb.alive) return;
      const d = Math.hypot(zb.x - x, zb.z - z) - zb.radius;
      if (d < bd) { bd = d; best = zb; }
    });
    return best;
  }

  setSelection(list) {
    for (const u of this.M.units) u.selected = false;
    this.selected = list.filter((u) => u.selectable);
    for (const u of this.selected) u.selected = true;
    if (this.selected.length) Audio.play('click');
    this.app.hud.refreshUnits();
  }

  onDown(e) {
    if (!this.active) return;
    Audio.unlock();
    const p = this.pick(e);
    if (e.button === 0) {
      if (this.mode) { this.confirmMode(p, e.shiftKey); return; }
      this.drag = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    } else if (e.button === 2) {
      if (this.mode) { this.cancelMode(); return; }
      const sel = this.selected.filter((u) => u.alive);
      if (!sel.length) return;
      const zb = this.zombieAt(p.x, p.z);
      if (zb) this.M.orderAttack(sel, zb);
      else this.M.orderMove(sel, p.x, p.z);
    }
  }

  onUp(e) {
    if (e.button !== 0 || !this.drag || !this.M) { this.drag = null; this.app.hud.box(null); return; }
    const d = this.drag;
    this.drag = null;
    this.app.hud.box(null);
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    let list;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY);
      list = this.M.units.filter((u) => {
        if (!u.selectable) return false;
        const p = this.project(u.x, 1, u.z);
        return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
      });
    } else {
      const u = this.unitAtScreen(e.clientX, e.clientY);
      const now = performance.now();
      if (u && now - this.lastClick < 320 && this.lastUnit === u) {
        list = this.M.units.filter((o) => o.selectable && o.type === u.type);
      } else list = u ? [u] : [];
      this.lastClick = now;
      this.lastUnit = u;
    }
    if (d.shift) {
      const set = new Set(this.selected);
      for (const u of list) { if (set.has(u) && list.length === 1) set.delete(u); else set.add(u); }
      list = [...set];
    }
    this.setSelection(list);
  }

  onMove(e) {
    if (!this.M) return;
    const p = this.pick(e);
    if (this.drag) {
      const d = this.drag;
      if (Math.abs(e.clientX - d.x) > 6 || Math.abs(e.clientY - d.y) > 6) this.app.hud.box({ x0: d.x, y0: d.y, x1: e.clientX, y1: e.clientY });
    }
    if (!this.mode && this.selected.length) {
      const zb = this.zombieAt(p.x, p.z);
      this.canvas.style.cursor = zb ? 'crosshair' : 'default';
    }
  }

  onKey(e) {
    if (!this.M || this.app.state !== 'mission') return;
    if (e.code === 'Escape') {
      if (this.mode) this.cancelMode();
      else this.app.hud.togglePause();
      return;
    }
    if (!this.active) return;
    const sel = this.selected.filter((u) => u.alive);
    switch (e.code) {
      case 'Space':
        e.preventDefault();
        this.M.paused = !this.M.paused;
        this.app.hud.setPausedBadge(this.M.paused);
        break;
      case 'KeyF':
        this.ability();
        break;
      case 'KeyR':
        if (this.mode && this.mode.type === 'artillery') {
          this.salvo = SALVOS[(SALVOS.indexOf(this.salvo) + 1) % SALVOS.length];
        }
        break;
      case 'KeyX':
        for (const u of sel) { u.stop(); u.forced = null; }
        break;
      case 'KeyA':
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.setSelection(this.M.units.filter((u) => u.selectable)); }
        break;
      case 'Tab': {
        e.preventDefault();
        const all = this.M.units.filter((u) => u.selectable);
        if (!all.length) break;
        const i = sel.length ? all.indexOf(sel[0]) : -1;
        const u = all[(i + 1) % all.length];
        this.setSelection([u]);
        this.app.cam.focus(u.x, u.z);
        break;
      }
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': {
        const key = ITEM_KEYS[Number(e.code.slice(5)) - 1];
        this.startItem(key);
        break;
      }
      case 'KeyM':
        this.muted = !this.muted;
        Audio.setVolume(this.muted ? 0 : 0.55);
        this.app.hud.message(this.muted ? 'Sonido desactivado (M)' : 'Sonido activado (M)', 'info', 2);
        break;
      case 'KeyC': {
        const c = this.M.squadCenter();
        this.app.cam.focus(c.x, c.z);
        break;
      }
    }
  }

  ability() {
    const sel = this.selected.filter((u) => u.alive);
    if (!sel.length) { this.app.hud.message('Selecciona una unidad', 'warn'); return; }
    const arty = sel.find((u) => u.def.artillery);
    if (arty) { this.startArtillery(arty); return; }
    let used = 0;
    for (const u of sel) if (u.useAbility()) used++;
    if (!used) this.app.hud.message('Habilidad en recarga', 'warn');
  }

  startArtillery(u) {
    if (u.rockets <= 0) { this.app.hud.message('El lanzacohetes no tiene cohetes', 'warn'); return; }
    this.mode = { type: 'artillery', unit: u };
    this.canvas.style.cursor = 'crosshair';
    Audio.play('click');
  }

  startItem(key) {
    if (!key) return;
    if (!this.M.items[key]) { this.app.hud.message(`No tienes ${ITEMS[key].name.toLowerCase()}. Fabrícalo en el Taller.`, 'warn'); return; }
    this.mode = { type: 'item', key };
    this.canvas.style.cursor = 'crosshair';
    Audio.play('click');
  }

  cancelMode() {
    this.mode = null;
    this.canvas.style.cursor = 'default';
    for (const m of [this.tRing, this.tFill, this.rangeRing, this.arc]) m.visible = false;
    this.app.hud.cursorLabel(null);
  }

  confirmMode(p, keep) {
    const m = this.mode;
    if (m.type === 'artillery') {
      if (m.unit.fireMission(p.x, p.z, this.sheaf, this.salvo)) {
        Audio.play('order');
        this.M.fx.ring(p.x, p.z, this.sheaf, 0xff6020, 1.2, 0);
        if (!keep) this.cancelMode();
      }
    } else if (m.type === 'item') {
      if (this.M.useItem(m.key, p.x, p.z)) {
        Audio.play('order');
        this.app.hud.refreshItems();
        if (!keep || !this.M.items[m.key]) this.cancelMode();
      }
    }
  }

  // Actualiza visuales de apuntado cada frame
  update() {
    if (!this.M) return;
    const m = this.mode;
    if (!m) return;
    const p = this.world;
    if (m.type === 'artillery') {
      const u = m.unit;
      if (!u.alive) { this.cancelMode(); return; }
      const d = Math.hypot(p.x - u.x, p.z - u.z);
      const ok = d <= u.range && d >= u.def.minRange;
      const col = ok ? 0xff8a30 : 0xff2020;
      this.tRing.material.color.set(col);
      this.tFill.material.color.set(col);
      this.tRing.position.set(p.x, 0.12, p.z);
      this.tFill.position.set(p.x, 0.11, p.z);
      this.tRing.scale.setScalar(this.sheaf);
      this.tFill.scale.setScalar(this.sheaf);
      this.rangeRing.position.set(u.x, 0.12, u.z);
      this.rangeRing.scale.setScalar(u.range);
      this.tRing.visible = this.tFill.visible = this.rangeRing.visible = true;
      // arco de trayectoria
      const pos = this.arc.geometry.attributes.position;
      const h = 8 + d * 0.32;
      for (let i = 0; i < 40; i++) {
        const k = i / 39;
        pos.setXYZ(i, u.x + (p.x - u.x) * k, 3 * (1 - k) + Math.sin(k * Math.PI) * h, u.z + (p.z - u.z) * k);
      }
      pos.needsUpdate = true;
      this.arc.computeLineDistances();
      this.arc.material.color.set(col);
      this.arc.visible = true;
      this.app.hud.cursorLabel(`DISPERSIÓN ${this.sheaf} m · ${Math.min(this.salvo, u.rockets)} COHETES${ok ? '' : ' · FUERA DE ALCANCE'}`, this.screen.x, this.screen.y);
    } else {
      const def = ITEMS[m.key];
      this.tRing.material.color.set(0x60d0ff);
      this.tFill.material.color.set(0x60d0ff);
      this.tRing.position.set(p.x, 0.12, p.z);
      this.tFill.position.set(p.x, 0.11, p.z);
      this.tRing.scale.setScalar(def.radius);
      this.tFill.scale.setScalar(def.radius);
      this.tRing.visible = this.tFill.visible = true;
      this.rangeRing.visible = false;
      this.arc.visible = false;
      this.app.hud.cursorLabel(`${def.name.toUpperCase()} · ${this.M.items[m.key]} restantes`, this.screen.x, this.screen.y);
    }
  }
}
