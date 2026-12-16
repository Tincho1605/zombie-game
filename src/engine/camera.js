import * as THREE from 'three';

// Cámara RTS: paneo (teclado, borde, botón central), zoom con rueda, rotación Q/E.
export class RTSCamera {
  constructor(camera, canvas) {
    this.cam = camera;
    this.canvas = canvas;
    this.target = new THREE.Vector3(0, 0, 0);
    this.goal = new THREE.Vector3(0, 0, 0);
    this.zoom = 70; this.zoomGoal = 70;
    this.yaw = Math.PI * 0.25; this.yawGoal = this.yaw;
    this.minZoom = 22; this.maxZoom = 150;
    this.bounds = 80;
    this.keys = {};
    this.mouse = { x: 0, y: 0, inside: false };
    this.edgePan = true;
    this.shake = 0;
    this.enabled = true;
    this.orbit = false; // modo menú: órbita lenta
    this.dragging = false;
    this.dragLast = null;

    window.addEventListener('keydown', (e) => { this.keys[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.inside = true;
      if (this.dragging && this.dragLast) {
        const dx = e.clientX - this.dragLast.x, dy = e.clientY - this.dragLast.y;
        this.dragLast = { x: e.clientX, y: e.clientY };
        const k = this.zoom * 0.0022;
        this.panLocal(-dx * k, -dy * k);
      }
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 1) { this.dragging = true; this.dragLast = { x: e.clientX, y: e.clientY }; e.preventDefault(); }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 1) this.dragging = false; });
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled || this.wheelBlocked?.(e)) return;
      e.preventDefault();
      this.zoomGoal = THREE.MathUtils.clamp(this.zoomGoal * (e.deltaY > 0 ? 1.12 : 0.89), this.minZoom, this.maxZoom);
    }, { passive: false });
  }

  panLocal(dx, dz) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    // dx: derecha de pantalla, dz: abajo de pantalla
    this.goal.x += dx * c + dz * s;
    this.goal.z += -dx * s + dz * c;
    this.clamp();
  }

  clamp() {
    const b = this.bounds;
    this.goal.x = THREE.MathUtils.clamp(this.goal.x, -b, b);
    this.goal.z = THREE.MathUtils.clamp(this.goal.z, -b, b);
  }

  jumpTo(x, z, zoom) {
    this.goal.set(x, 0, z);
    this.target.copy(this.goal);
    if (zoom) { this.zoom = this.zoomGoal = zoom; }
  }

  focus(x, z) { this.goal.set(x, 0, z); this.clamp(); }

  addShake(v) { this.shake = Math.min(2.5, this.shake + v); }

  update(dt) {
    if (this.orbit) {
      this.yaw += dt * 0.05;
      this.yawGoal = this.yaw;
    } else if (this.enabled) {
      const sp = this.zoom * 1.1 * dt;
      let mx = 0, mz = 0;
      const k = this.keys;
      const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
      if (!typing) {
        if (k.KeyW || k.ArrowUp) mz -= 1;
        if (k.KeyS || k.ArrowDown) mz += 1;
        if (k.KeyA || k.ArrowLeft) mx -= 1;
        if (k.KeyD || k.ArrowRight) mx += 1;
        if (k.KeyQ) this.yawGoal += dt * 1.6;
        if (k.KeyE) this.yawGoal -= dt * 1.6;
      }
      if (this.edgePan && this.mouse.inside && !this.dragging) {
        const m = 6, w = window.innerWidth, h = window.innerHeight;
        if (this.mouse.x < m) mx -= 1;
        if (this.mouse.x > w - m) mx += 1;
        if (this.mouse.y < m) mz -= 1;
        if (this.mouse.y > h - m) mz += 1;
      }
      if (mx || mz) this.panLocal(mx * sp, mz * sp);
    }
    const a = 1 - Math.pow(0.0001, dt);
    this.target.lerp(this.goal, a);
    this.zoom += (this.zoomGoal - this.zoom) * a;
    this.yaw += (this.yawGoal - this.yaw) * a;

    // inclinación: más cenital lejos, más baja de cerca
    const t = (this.zoom - this.minZoom) / (this.maxZoom - this.minZoom);
    const pitch = THREE.MathUtils.lerp(0.78, 1.08, t);
    const d = this.zoom;
    const h = Math.sin(pitch) * d;
    const r = Math.cos(pitch) * d;
    let sx = 0, sy = 0;
    if (this.shake > 0.01) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.02, dt);
    }
    this.cam.position.set(
      this.target.x + Math.sin(this.yaw) * r + sx,
      h + sy,
      this.target.z + Math.cos(this.yaw) * r + sx,
    );
    this.cam.lookAt(this.target.x + sx * 0.5, 0, this.target.z + sy * 0.5);
  }
}
