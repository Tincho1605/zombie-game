import * as THREE from 'three';
import { BIOMES, ZONES } from './core/config.js';
import { Save } from './core/save.js';
import { Audio } from './core/audio.js';
import { Renderer } from './engine/renderer.js';
import { RTSCamera } from './engine/camera.js';
import { generateWorld } from './world/mapgen.js';
import { Crowd } from './game/crowd.js';
import { Mission } from './game/mission.js';
import { Input } from './game/input.js';
import { HUD } from './ui/hud.js';
import { Hub } from './ui/hub.js';

class App {
  constructor() {
    this.r = new Renderer(document.getElementById('game'));
    this.cam = new RTSCamera(this.r.camera, this.r.canvas);
    this.hud = new HUD(this);
    this.input = new Input(this);
    this.hub = new Hub(this);
    this.mission = null;
    this.state = 'menu';
    this.clock = new THREE.Clock();
    this.fpsT = 0; this.frames = 0; this.fps = 60;
    Save.load();
    this.hud.show(false);
    this.buildBackdrop();
    this.toMenu();
    window.addEventListener('pointerdown', () => Audio.unlock(), { once: true });
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // Escenario 3D del refugio detrás de los menús
  buildBackdrop() {
    this.disposeBackdrop();
    const zone = ZONES.find((z) => z.id === 'refuge');
    this.r.applyBiome(BIOMES.refuge);
    const w = generateWorld(zone, { buildings: Save.data.buildings });
    this.r.scene.add(w.group);
    const crowd = new Crowd(this.r.scene, 40);
    const people = [];
    const n = Math.min(14, Save.data.roster.length);
    for (let i = 0; i < n; i++) {
      const s = crowd.alloc({ armed: i % 2 === 0, pack: true, colors: { shirt: [0x4f5b3a, 0x3d4a5c, 0x6b5a3e, 0x5c3a30][i % 4], pants: 0x2a2a2a, skin: [0xe0b090, 0xc89070, 0x8a5a3a][i % 3] } });
      const f = w.nav.nearestFree(w.nav.cellX(Math.random() * 20 - 10), w.nav.cellZ(Math.random() * 20 - 8), 6);
      if (f) { s.x = w.nav.centerX(f[0]); s.z = w.nav.centerZ(f[1]); }
      people.push({ s, tx: s.x, tz: s.z, t: Math.random() * 4, w });
    }
    this.backdrop = { w, crowd, people };
    this.cam.jumpTo(0, 0, 75);
    this.cam.bounds = 60;
  }

  rebuildBackdrop() { if (this.state === 'hub') this.buildBackdrop(); }

  disposeBackdrop() {
    if (!this.backdrop) return;
    this.r.scene.remove(this.backdrop.w.group);
    this.backdrop.w.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.backdrop.crowd.dispose(this.r.scene);
    this.backdrop = null;
  }

  updateBackdrop(dt) {
    const B = this.backdrop;
    if (!B) return;
    for (const p of B.people) {
      p.t -= dt;
      if (p.t <= 0) {
        p.t = 3 + Math.random() * 5;
        const f = B.w.nav.nearestFree(B.w.nav.cellX(Math.random() * 26 - 13), B.w.nav.cellZ(Math.random() * 26 - 13), 4);
        if (f) { p.tx = B.w.nav.centerX(f[0]); p.tz = B.w.nav.centerZ(f[1]); }
      }
      const dx = p.tx - p.s.x, dz = p.tz - p.s.z, d = Math.hypot(dx, dz);
      if (d > 0.3) {
        const nx = p.s.x + dx / d * 1.6 * dt, nz = p.s.z + dz / d * 1.6 * dt;
        if (!B.w.nav.blockedAt(nx, nz)) { p.s.x = nx; p.s.z = nz; p.s.speed = 1.6; } else { p.t = 0; p.s.speed = 0; }
        p.s.yaw = Math.atan2(dx, dz);
      } else p.s.speed = 0;
    }
    B.crowd.update(dt);
  }

  toMenu() {
    if (this.mission) this.endMission();
    if (!this.backdrop) this.buildBackdrop();
    this.state = 'menu';
    this.cam.orbit = true;
    this.cam.enabled = false;
    this.hub.menu();
  }

  enterHub() {
    if (this.mission) this.endMission();
    if (!this.backdrop) this.buildBackdrop();
    this.state = 'hub';
    this.cam.orbit = true;
    this.cam.enabled = false;
    this.cam.jumpTo(0, 0, 70);
    this.hub.deploy = null;
    this.hub.render();
  }

  startMission(zone, squad, loadout) {
    this.disposeBackdrop();
    this.hub.show(false);
    this.state = 'mission';
    this.input.reset();
    document.getElementById('loading').classList.remove('hidden');
    // dejar que se pinte la pantalla de carga antes de generar
    setTimeout(() => {
      this.mission = new Mission(this, zone, squad, loadout);
      this.hud.startMission(this.mission);
      this.hud.message(zone.brief, 'info', 7);
      this.input.setSelection(this.mission.units.filter((u) => u.selectable));
      document.getElementById('loading').classList.add('hidden');
      if (!Save.data.tutorialSeen) {
        Save.data.tutorialSeen = true;
        this.hud.message('Clic izquierdo: seleccionar · Clic derecho: mover/atacar · WASD: cámara · Espacio: pausa táctica', 'info', 10);
        this.hud.message('Acércate a las cajas para saquearlas. El ruido atrae a los zombies.', 'info', 10);
      }
    }, 30);
  }

  endMission() {
    if (!this.mission) return;
    this.mission.dispose();
    this.mission = null;
    this.input.reset();
    this.hud.clearMission();
  }

  showResults(result) {
    this.endMission();
    this.buildBackdrop();
    this.state = 'results';
    this.cam.orbit = true;
    this.cam.enabled = false;
    this.hub.results(result);
  }

  // Avanza un día: consumo y producción
  advanceDay() {
    const S = Save.data;
    const humans = S.roster.length;
    const prod = [0, 3, 6, 10][S.buildings.huerto];
    S.res.comida += prod; S.res.agua += prod;
    const eat = humans;
    const hungry = S.res.comida < eat || S.res.agua < eat;
    S.res.comida = Math.max(0, S.res.comida - eat);
    S.res.agua = Math.max(0, S.res.agua - eat);
    S.hungry = hungry;
    S.day++;
    return { eat, prod, hungry };
  }

  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT > 1) { this.fps = this.frames / this.fpsT; this.frames = 0; this.fpsT = 0; }
    if (this.mission) {
      // timeScale > 1 solo se usa en pruebas automáticas
      const steps = Math.max(1, Math.round(this.timeScale || 1));
      for (let i = 0; i < steps && this.mission; i++) this.mission.update(dt);
      if (this.mission) { this.input.update(); this.hud.update(dt); }
    } else this.updateBackdrop(dt);
    this.cam.update(dt);
    this.r.updateShadow(this.cam.target, this.cam.zoom);
    Audio.setListener(this.cam.target.x, this.cam.target.z, this.cam.zoom);
    this.r.render();
  }
}

window.addEventListener('DOMContentLoaded', () => { window.__app = new App(); });
