// Sangre: gotas oscuras que salen despedidas en la dirección del golpe, caen por su peso y salpican el suelo, y una neblina que apenas dura.
// Todas las gotas son una sola llamada de dibujo. Solo se ve: no toca la partida.
import * as THREE from 'three'; import { capa, LADO } from './disparo.js'; import { SUNC, SKYC } from './scene.js'; import { OJO } from './libre.js';
const R = Math.random;
export class Sangre {
  constructor(fx, stage) {
    this.fx = fx; this.max = { low: 160, mid: 520 }[stage.q] || 1100; this.L = [];
    this.c = capa(stage.scene, this.max, ['iG', 'iV'], `varying vec2 q; varying float vA; ${LADO}
      void main(){ float v = length(iV.xyz); vec3 d = v > .05 ? iV.xyz/v : vec3(0.,1.,0.), s = lado(d, iG.xyz); q = position.xy*2.; vA = iV.w; float l = iG.w*(1.+min(5.,v*.32)); gl_Position = projectionMatrix*viewMatrix*vec4(iG.xyz+s*position.x*2.*iG.w+d*position.y*2.*l, 1.); }`,
    `varying vec2 q; varying float vA; uniform vec3 sun,sky; void main(){ float r = dot(q,q); if (r > 1.) discard; float a = vA*smoothstep(1.,.55,r), z = sqrt(1.-r); vec3 c = vec3(.115,.0035,.0025)*(sun*(.35+.65*z)*1.2+sky*.8)+sun*pow(max(0.,z*.8+q.x*.3-q.y*.25),14.)*.10; gl_FragColor = vec4(c*a, a); }`,
    { sun: SUNC, sky: SKYC, ...OJO }, 9);
  }
  /** n gotas desde un punto. dx,dz: hacia dónde va el golpe; v: fuerza; k: tamaño. */
  echa(x, y, z, dx, dz, v, n, k = 1) {
    if (!this.fx.stage.per) k *= Math.min(2.2, Math.max(1, this.fx.stage.zoom / 8)); // desde lejos, un poco mayores para que se vean
    for (let i = 0; i < n; i++) { if (this.L.length >= this.max) this.L.shift(); const f = v * (0.25 + R() * R() * 1.2), a = 0.75 * (0.3 + v * 0.12); this.L.push({ x: x + (R() - 0.5) * 0.15, y: y + (R() - 0.5) * 0.2, z: z + (R() - 0.5) * 0.15, vx: dx * f + (R() - 0.5) * 3.4 * a, vy: R() * 3.2 * a - 0.3 + v * 0.1, vz: dz * f + (R() - 0.5) * 3.4 * a, r: (0.005 + R() ** 3 * 0.021) * k, t: 0 }); }
  }
  /** Neblina del impacto. */
  niebla(x, y, z, dx, dz, k = 1) { this.fx.puff(x + dx * 0.2, y, z + dz * 0.2, { r: 0.20, g: 0.010, b: 0.007, al: 0.42, s0: 0.18 * k, s1: 0.75 * k, life: 0.2 + R() * 0.1, vx: dx * 2.4 + (R() - 0.5), vz: dz * 2.4 + (R() - 0.5), vy: 0.4, drag: 4, fout: 0.02 }); }
  update(dt) {
    const L = this.L, [G, V] = this.c.a; if (!L.length) { if (this.n) this.c.fin(this.n = 0); return; } let n = 0; const g = this.fx.ground;
    this.L = L.filter((d) => { d.t += dt; d.vy -= 13 * dt; const f = 1 - Math.min(0.9, dt * 0.9); d.vx *= f; d.vz *= f; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < 0.02) { if (d.r > 0.014 && R() < 0.16) g?.blood(d.x, d.z, 0.10 + d.r * 4 * R(), 0.8); return false; } const i = n++ * 4; G[i] = d.x; G[i + 1] = d.y; G[i + 2] = d.z; G[i + 3] = d.r; V[i] = d.vx; V[i + 1] = d.vy; V[i + 2] = d.vz; V[i + 3] = 0.96; return d.t < 3; }); this.c.fin(this.n = n);
  }
}
