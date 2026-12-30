// Efectos: humo y fuego simulados (tools/fluidos), trazadoras, cascotes, estelas, cúpula de choque y sombra de las columnas.
import * as THREE from 'three';
import { A, Pool, cargaNuke } from './assets.js'; import { FXT } from './fx_table.js';
import { Disparos } from './disparo.js'; import { Sangre } from './sangre.js'; import { SKYC, SUN, SUNC } from './scene.js'; import { OJO, MIRA, BRUMA, LEJOS } from './libre.js'; import { biomeAt } from '../game/biomes.js';


/** El humo rebaja el canal alfa de la imagen para que la oclusión de lo que tapa no se vea a través de él. */
const VEIL = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
/** Color de la tierra que salta y del polvo que se levanta en cada bioma. */
const EARTH = { desierto: [0.37, 0.265, 0.165], nieve: [0.20, 0.172, 0.152], selva: [0.21, 0.155, 0.10], valle: [0.27, 0.20, 0.128], ciudad: [0.23, 0.215, 0.20], bajo: [0.22, 0.165, 0.115] }, DUST = { desierto: [0.90, 0.70, 0.46], nieve: [0.93, 0.94, 0.96], selva: [0.50, 0.41, 0.29], valle: [0.68, 0.57, 0.40], ciudad: [0.70, 0.68, 0.65], bajo: [0.48, 0.39, 0.29] };
const U = { sun: SUNC, sky: SKYC, warp: { value: 1 }, ...OJO };
/** Conversión de calor a color: rojo apagado, naranja, amarillo y blanco. */
const FIRE = 'vec3 fire(float h){ return vec3(1.,.27,.045)*h*3.4 + vec3(1.,.56,.15)*max(0.,h-.35)*7. + vec3(1.,.86,.66)*max(0.,h-.95)*10.; }';
/**
 * Secuencias simuladas. Cada fotograma trae por separado la luz del sol, la del cielo y el calor, así que el mismo humo sirve de día, de noche
 * y en cualquier bioma. Entre dos fotogramas se desplaza cada punto según su velocidad, y el movimiento sale continuo con muy pocas imágenes.
 */
class Flip {
  constructor(scene, k, max, order) {
    const T = this.d = FXT[k], asp = T.asp.toFixed(4); this.max = max; this.items = []; const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position;
    this.at = ['iP', 'iA', 'iB', 'iM', 'iC', 'iS', 'iD'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...VEIL, uniforms: { t: { value: A.tex['fx_' + k] }, m: { value: A.tex['fx_' + k + '_m'] }, ...U },
      vertexShader: `attribute vec4 iP,iA,iB,iM,iC,iS,iD; varying vec2 q0,q1; varying vec4 M,C,S,E; varying vec4 F; varying float vN; ${MIRA} ${LEJOS}
        void main(){ vec2 h0 = vec2(iA.z*${asp},iA.z)*.5, h1 = vec2(iB.z*${asp},iB.z)*.5, lo = min(iA.xy-h0,iB.xy-h1), hi = max(iA.xy+h0,iB.xy+h1), p = mix(lo,hi,position.xy+.5); q0 = (p-iA.xy)/h0*.5+.5; q1 = (p-iB.xy)/h1*.5+.5;
          M = vec4(iM.x, iM.y/iA.z, iM.z/iB.z, 0.); C = iC; S = iS; E = iD; F = vec4(mod(iA.w,${T.cols}.), floor(iA.w/${T.cols}.), mod(iB.w,${T.cols}.), floor(iB.w/${T.cols}.));
          float c = cos(iM.w), s = sin(iM.w); p = vec2(p.x*c-p.y*s, p.x*s+p.y*c)*iS.x; vN = 1.; vec3 Q = iP.xyz; if (oP > .5) { vec3 d = cameraPosition-Q; float l = length(d), e = min(iP.w, l*.45); p *= (l-e)/l; vN = smoothstep(.35,1.6,l-e); Q += d/l*e; vN *= 1.-lejos(iP.xyz); } else Q += oD*iP.w; gl_Position = projectionMatrix*viewMatrix*vec4(Q+oR*p.x+oU*p.y, 1.); }`,
      fragmentShader: `uniform sampler2D t,m; uniform vec3 sun,sky; uniform float warp; varying vec2 q0,q1; varying vec4 M,C,S,E,F; varying float vN; ${FIRE}
        vec2 at(vec2 q, vec2 c){ return vec2((c.x+q.x)/${T.cols}., 1.-(c.y+1.-q.y)/${T.rows}.); }
        float inside(vec2 q){ vec2 e = smoothstep(vec2(0.),vec2(.012),q)*smoothstep(vec2(0.),vec2(.012),1.-q); return e.x*e.y; }
        void main(){ vec2 a = q0, b = q1, k = vec2(1./${asp}, 1.); vec3 v0 = texture2D(m,at(clamp(a,.01,.99),F.xy)).rgb, v1 = texture2D(m,at(clamp(b,.01,.99),F.zw)).rgb; float f = M.x;
          if (warp > .5) { a -= (v0.rg*2.-1.)*M.y*f*k; b += (v1.rg*2.-1.)*M.z*(1.-f)*k; }
          vec4 s = mix(texture2D(t,at(clamp(a,0.,1.),F.xy))*inside(a), texture2D(t,at(clamp(b,0.,1.),F.zw))*inside(b), f); float al = s.a; if (al < .004) discard;
          vec3 c = s.rgb/max(al,.004)*al; c = s.rgb*s.rgb; float dirt = mix(v0.b,v1.b,f)*S.z;
          vec3 k3 = mix(C.rgb, E.rgb, dirt)*(sun*c.g*1.45 + sky*(c.r*1.05+.03)) + fire(c.b*3.*S.y);
          al *= smoothstep(0.,1.,C.a*1.9-(1.-al)*.9)*min(1.,C.a*1.6); al *= vN; if (al < .004) discard; gl_FragColor = vec4(k3, al); }` });
    const me = this.m = new THREE.Mesh(g, this.mat); me.frustumCulled = false; me.renderOrder = order; scene.add(me);
  }
  add(o) { if (this.items.length >= this.max) this.items.shift(); this.items.push(o); return o; }
  update(dt) {
    const I = this.items, D = this.d, T = D.T, N = D.n, end = T[N - 1]; let n = 0;
    for (let i = 0; i < I.length; i++) { const o = I[i]; o.t += dt; if (o.t >= o.life) continue; if (o.vx || o.vy || o.vz) { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const d = Math.exp(-dt * (o.drag || 0)); o.vx *= d; o.vy *= d; o.vz *= d; } I[n++] = o; }
    I.length = n; I.sort((p, q) => (p.x + p.z) - (q.x + q.z)); const [P, R0, R1, M, C, S, E] = this.at.map((a) => a.array);
    for (let i = 0; i < n; i++) {
      const o = I[i], k = o.t / o.life, j = i * 4, V = (o.v || 0) % D.vars * N; let a, b, f, w;
      if (o.fps) { const p = (o.f0 + o.t * o.fps) % N; a = Math.floor(p); b = (a + 1) % N; f = p - a; w = T[1] - T[0]; }
      else { const u = Math.min(end * 0.9999, o.real ? o.t * o.real : (o.k0 || 0) * end + k * (1 - (o.k0 || 0)) * end); let q = 0; while (q < N - 2 && T[q + 1] <= u) q++; a = q; b = q + 1; w = T[b] - T[a]; f = (u - T[a]) / w; }
      const r0 = D.R[D.R.length > 1 ? V + a : 0], r1 = D.R[D.R.length > 1 ? V + b : 0], s = (o.s0 + (o.s1 - o.s0) * Math.sqrt(k)) * (D.R.length > 1 ? 1 : 1.32 / r0[2]), u = this.tone ? this.tone(o, k) : o;
      P[j] = o.x; P[j + 1] = o.y; P[j + 2] = o.z; P[j + 3] = o.push ?? s * r0[2] * 0.5; R0[j] = r0[0]; R0[j + 1] = r0[1]; R0[j + 2] = r0[2]; R0[j + 3] = V + a; R1[j] = r1[0]; R1[j + 1] = r1[1]; R1[j + 2] = r1[2]; R1[j + 3] = V + b;
      M[j] = f; M[j + 1] = D.v[V + a] * w; M[j + 2] = D.v[V + b] * w; M[j + 3] = o.rot || 0; C[j] = u.r; C[j + 1] = u.g; C[j + 2] = u.b; C[j + 3] = o.al * (k < o.fin ? k / o.fin : 1) * (k > o.fout ? 1 - (k - o.fout) / (1 - o.fout) : 1); S[j] = s; S[j + 1] = o.heat ?? 1; S[j + 2] = o.dirt ? 1 : 0; const e = o.dirt || EARTH.desierto; E[j] = e[0]; E[j + 1] = e[1]; E[j + 2] = e[2];
    }
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  }
}
const base = { t: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, al: 1, fin: 0, fout: 0.6 }, mixc = (a, b, k) => ({ r: a[0] + (b[0] - a[0]) * k, g: a[1] + (b[1] - a[1]) * k, b: a[2] + (b[2] - a[2]) * k });

/** Estela continua: una cinta que mira a la cámara, se ensancha con la edad y se deshace por trozos. */
class Ribbon {
  constructor(scene, max = 260) {
    this.max = max; this.p = []; const g = this.g = new THREE.BufferGeometry(), idx = []; this.a = new THREE.BufferAttribute(new Float32Array(max * 2 * 3), 3); this.b = new THREE.BufferAttribute(new Float32Array(max * 2 * 4), 4); for (const t of [this.a, this.b]) t.setUsage(THREE.DynamicDrawUsage); this.c = new THREE.BufferAttribute(new Float32Array(max * 2), 1); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.a); g.setAttribute('iB', this.b); g.setAttribute('iL', this.c);
    for (let i = 0; i < max - 1; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...VEIL, uniforms: { ...U, n: { value: A.tex.g_macro }, glow: { value: new THREE.Vector3(1, 0.62, 0.42) } },
      vertexShader: 'attribute vec4 iB; attribute float iL; varying vec4 v; varying float L; void main(){ v = iB; L = iL; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D n; uniform vec3 sun,sky,glow; varying vec4 v; varying float L;
        void main(){ float x = v.x, y = v.y, age = v.z; float n0 = texture2D(n, vec2(x*.021, y*.06+x*.004)).r, n1 = texture2D(n, vec2(x*.067+.3, y*.17+.5)).g, n2 = texture2D(n, vec2(x*.19+.7, y*.4)).r, w = n0*.5+n1*.32+n2*.18;
          float k = min(1., age*.55), e = 1.-abs(y+(w-.5)*(.5+.9*k)); float a = smoothstep(0., mix(.35,.9,k), e-(1.-w)*.42*k)*v.w; if (a < .004) discard;
          float lit = clamp(.60+y*L*.55+(w-.5)*1.5, .10, 1.2); vec3 c = vec3(.95,.93,.92)*(sun*lit*.95+sky*.85); c += glow*exp(-age*2.6)*3.2; gl_FragColor = vec4(c, a); }` });
    const me = this.m = new THREE.Mesh(g, this.mat); me.frustumCulled = false; me.renderOrder = 9; scene.add(me); me.visible = false; this.len = 0;
  }
  /** Añade un punto; brk corta la cinta para empezar otra estela. */
  put(x, y, z, w = 1, brk = false) { const P = this.p, q = P[P.length - 1]; if (q && !brk) this.len += Math.hypot(x - q.x, y - q.y, z - q.z); if (P.length >= this.max) P.shift(); P.push({ x, y, z, w, t: 0, s: this.len, brk }); }
  update(dt, wind) {
    const P = this.p; for (const q of P) { q.t += dt; q.x += wind.x * dt * 0.8; q.z += wind.z * dt * 0.8; } while (P.length && P[0].t > 14) P.shift(); const n = P.length; this.m.visible = n > 1; if (n < 2) return;
    const a = this.a.array, b = this.b.array, c = this.c.array, d = V.d, s = V.s;
    for (let i = 0; i < n; i++) {
      const q = P[i], o = P[Math.min(n - 1, i + 1)], u = P[Math.max(0, i - 1)], O = o.brk ? q : o, W = q.brk ? q : u; d.set(O.x - W.x, O.y - W.y, O.z - W.z); s.crossVectors(OJO.oP.value ? V.o.copy(this.cam.position).sub(q) : OJO.oD.value, d).normalize(); if (!s.lengthSq()) s.copy(OJO.oR.value); const w = q.w * (0.55 + 1.9 * (1 - Math.exp(-q.t * 0.9)) + q.t * 0.16), al = Math.min(1, (14 - q.t) / 8) * (q.brk || (P[i + 1]?.brk) ? 0 : 1) * (i === 0 ? 0 : 1), j = i * 6, k = i * 8;
      a[j] = q.x + s.x * w; a[j + 1] = q.y + s.y * w; a[j + 2] = q.z + s.z * w; a[j + 3] = q.x - s.x * w; a[j + 4] = q.y - s.y * w; a[j + 5] = q.z - s.z * w; b[k] = b[k + 4] = q.s; b[k + 1] = 1; b[k + 5] = -1; b[k + 2] = b[k + 6] = q.t; b[k + 3] = b[k + 7] = al; c[i * 2] = c[i * 2 + 1] = s.dot(SUN);
    }
    this.g.setDrawRange(0, (n - 1) * 6); this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}
const V = { d: new THREE.Vector3(), s: new THREE.Vector3(), o: new THREE.Vector3() };

/** Llama del motor: cono aditivo que cuelga del misil. */
let plumeG, plumeM;
export function plume() {
  plumeG ||= new THREE.CylinderGeometry(0.42, 0.05, 1, 20, 12, true).translate(0, -0.5, 0);
  plumeM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalize(normalMatrix*normal); vec3 p = position; float k = -p.y; p.xz *= 1.+2.2*k*(1.-k); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform float time; varying vec2 u; varying vec3 n; void main(){ float k = 1.-u.y, f = pow(abs(n.z), 1.5), w = .75+.25*sin(k*38.-time*90.); float a = f*pow(1.-k, 1.3)*w; gl_FragColor = vec4(mix(vec3(9.,3.2,.7), vec3(16.,13.,9.), pow(1.-k, 2.5)*f)*a, 1.); }' });
  const m = new THREE.Mesh(plumeG, plumeM); m.renderOrder = 13; m.frustumCulled = false; return m;
}
const domeV = 'uniform vec3 oD; varying float f; void main(){ f = dot(normalize(mat3(modelMatrix)*position), oD); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
export class FX {
  constructor(stage, ground) {
    const s = this.scene = stage.scene; this.stage = stage; this.ground = ground; U.warp.value = stage.q === 'low' ? 0 : 1;
    this.big = new Flip(s, 'big', 6, 12); this.mid = new Flip(s, 'mid', 70, 11); this.fuel = new Flip(s, 'fuel', 30, 11); this.puffs = new Flip(s, 'puff', stage.q === 'low' ? 280 : 720, 10); this.fires = new Flip(s, 'fire', 200, 9);
    // el hongo nace oscuro de hollín y se aclara al enfriarse
    this.big.tone = (o) => { const k = Math.min(1, o.t / 6); return mixc([0.40, 0.355, 0.32], [0.80, 0.75, 0.68], k ** 0.8); }; this.fuel.tone = (o, k) => mixc([0.15, 0.13, 0.115], [0.34, 0.31, 0.29], k);
    this.ribbons = Array.from({ length: 20 }, (_, i) => Object.assign(new Ribbon(s, i < 4 ? 420 : 120), { cam: stage.pc }));
    this.domes = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, oD: OJO.oD }, vertexShader: domeV, fragmentShader: 'uniform float k; varying float f; void main(){ float e = smoothstep(0.,.22,abs(f)); gl_FragColor = vec4(mix(vec3(14.,7.5,3.), vec3(20.,18.,15.), e)*k*(.35+.65*e), 1.); }' })); m.visible = false; m.renderOrder = 13; m.frustumCulled = false; m.userData = { t: 9 }; s.add(m); return m; });
    this.tiros = new Disparos(this, stage); this.sangre = new Sangre(this, stage);
    // cascotes
    this.chunks = new Pool(s, 'chunk', 340); for (let i = 0; i < 340; i++) this.chunks.hide(this.chunks.m.count++); this.ch = Array.from({ length: 340 }, () => ({ on: false })); this.ci = 0;
    // sombra proyectada por la columna de humo
    this.shadowMat = (n = 'big') => { const D = FXT[n]; return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { t: { value: A.tex[`fx_${n}_s`] }, f: { value: new THREE.Vector3() }, a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D t; uniform vec3 f; uniform float a; varying vec2 u; float g(float i){ return texture2D(t, vec2((mod(i,${D.cols}.)+u.x)/${D.cols}., 1.-(floor(i/${D.cols}.)+1.-u.y)/${D.rows}.)).r; } void main(){ vec2 e = smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(0.),vec2(.06),1.-u); float s = mix(g(f.x), g(f.y), f.z)*a*e.x*e.y; gl_FragColor = vec4(mix(vec3(1.), vec3(.30,.34,.42), s), 1.); }` }); };
    this.shadows = [];
    this.emit = [];   // focos persistentes: incendios y humo
    this.wind = new THREE.Vector3(0.9, 0, -0.35);
  }
  puff(x, y, z, o = {}) { return this.puffs.add({ ...base, x, y, z, life: 1.6, s0: 1, s1: 3, rot: Math.random() * 0.7 - 0.35, v: Math.random() * 4 | 0, k0: 0.17, fin: 0.06, fout: 0.25, ...o }); } // empieza ya deshecha: los primeros cuadros de la simulación son bolas macizas
  dust(x, z, n = 1, s = 1) { const [r, g, b] = DUST[biomeAt(x, z)]; for (let i = 0; i < n; i++) this.puff(x + (Math.random() - 0.5) * s * 2, 0.4 * s, z + (Math.random() - 0.5) * s * 2, { r, g, b, al: 0.5, s0: 0.7 * s, s1: 2.6 * s, life: 0.9 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 2 * s, vz: (Math.random() - 0.5) * 2 * s, vy: 0.5 * s, drag: 2 }); }
  /** Balazo en la carne: neblina corta y gotas que salen por detrás, en la dirección de la bala. */
  bloodHit(x, y, z, k = 1, dx = 0, dz = 0) { const v = dx || dz ? 4.2 : 1.2, z0 = this.stage.zoom, n = z0 < 14 ? 16 : z0 < 32 ? 9 : z0 < 70 ? 4 : 0; this.sangre.niebla(x, y, z, dx, dz, 0.7 + k * 0.6); if (n) { this.sangre.echa(x, y, z, dx, dz, v, Math.round(n * (0.5 + k * 0.5)), 0.8 + k * 0.25); if (v > 2) this.sangre.echa(x, y, z, -dx, -dz, 1.6, n >> 2, 0.7); } }
  /** Chorro de sangre al arrancar un miembro. */
  gush(x, y, z, vx, vz, k = 1) { const z0 = this.stage.zoom, l = Math.hypot(vx, vz) || 1; this.sangre.niebla(x, y, z, vx / l, vz / l, 1.5 * k); this.sangre.echa(x, y, z, vx / l, vz / l, Math.min(6, 1.5 + l * 0.5), z0 < 14 ? 34 : z0 < 45 ? 18 : 6, 1.25 * k); }
  drip(x, y, z, k = 1) { this.sangre.echa(x, y, z, 0, 0, 0.5, this.stage.zoom < 30 ? 2 : 1, 1.1 * k); }
  /** Tierra que salta por los aires. */
  dirt(x, z, k = 1) { const n = Math.ceil(3 * k), [r, g, b] = EARTH[biomeAt(x, z)]; for (let i = 0; i < n; i++) this.puff(x + (Math.random() - 0.5) * k, 0.3 * k, z + (Math.random() - 0.5) * k, { r, g, b, al: 0.85, s0: 0.6 * k ** 0.6, s1: 2.1 * k ** 0.7, life: 0.7 + Math.random() * 0.6, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: 1.2 + Math.random() * 2.4 * k ** 0.4, drag: 2 }); if (k > 0.7) for (let i = 0; i < Math.min(9, 2 * k); i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; this.chunk(x, 0.2, z, 0.07 + Math.random() * 0.12 * k ** 0.5, Math.cos(a) * v, 4 + Math.random() * 4 * k ** 0.4, Math.sin(a) * v); } }
  smokeTrail(x, y, z, s = 1, c = 0.92) { this.puff(x, y, z, { r: c, g: c, b: c, al: 0.75, s0: 0.8 * s, s1: 2.7 * s, life: 1.5 + Math.random() * 0.9, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, vy: 0.3, drag: 1 }); }
  /** Disparo de un arma (fichas en disparo.js): fogonazo, bala, impacto, humo y casquillo. */
  tiro(arma, de, a, o) { this.tiros.tiro(arma, de, a, o); }
  muzzle(x, y, z, s = 1) { this.fires.add({ ...base, x, y, z, life: 0.055, s0: 1.2 * s, s1: 1.5 * s, f0: Math.random() * 30, fps: 30, rot: Math.random() * 6.28, fout: 0.95, push: 0.5, heat: 1.5 }); }
  flame(x, y, z, o = {}) { return this.fires.add({ ...base, x, y, z, life: 0.5, s0: 1, s1: 2.6, f0: Math.random() * 30, fps: 22, fout: 0.5, heat: 0.62, ...o }); }
  chunk(x, y, z, s, vx, vy, vz) { const i = this.ci++ % 340, c = this.ch[i]; if (c.k) { c.k.fin = null; c.k.pinta = null; c.k.vida = 0; c.k.hunde = false; c.k = null; } Object.assign(c, { on: true, rest: false, x, y, z, s, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, w: (Math.random() - 0.5) * 14, life: 9, sm: 0 }); if (this.fis) c.k = this.fis.casca(c, i, this.chunks); }
  debris(x, z, n, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (3 + Math.random() * 9) * k; this.chunk(x, 0.6, z, (0.12 + Math.random() * 0.34) * k, Math.cos(a) * v, (7 + Math.random() * 11) * k, Math.sin(a) * v); } }
  /** Estela libre para un proyectil; null si están todas en uso. */
  trail(big) { const free = (q, i) => (big ? i < 4 : i > 3) && !q.busy, r = this.ribbons.find((q, i) => free(q, i) && !q.p.length) || (big && this.ribbons.find(free)); if (r) r.busy = true; return r || null; }
  small(x, y, z, s = 1) { const sp = Math.min(2.6, 1 / Math.sqrt(0.62 * s)); this.mid.add({ ...base, x, y, z, v: Math.random() * 2 | 0, life: 3 / sp, real: sp, s0: 0.62 * s, s1: 0.62 * s, fout: 0.55, push: 5 * s, dirt: y > 2 ? null : EARTH[biomeAt(x, z)], r: 0.36, g: 0.33, b: 0.30 }); this.stage.flash(x, y + 3, z, 260 * s, 0.18); }
  medium(x, z, s = 1, fuel = false) {
    const sp = 1 / Math.sqrt(Math.max(0.3, s)), dirt = EARTH[biomeAt(x, z)]; this.mid.add({ ...base, x, y: 0, z, v: Math.random() * 2 | 0, life: 3 / sp, real: sp, s0: s, s1: s, fout: 0.6, push: 8 * s, dirt, r: 0.33, g: 0.30, b: 0.275 });
    if (fuel) this.fuel.add({ ...base, x, y: 0.4, z, life: 6 / sp, real: sp, s0: 0.62 * s, s1: 0.62 * s, fout: 0.6, push: 9 * s, heat: 0.72 });
    this.debris(x, z, 9 * s | 0, 0.8 * s); if (s > 0.6) this.streamers(x, z, 3 * s | 0, 0.7 * s); this.stage.flash(x, 4, z, 900 * s, 0.28); if (s > 0.6) this.stage.shock(x, z, 20 * s, 0.34 * Math.min(1.2, s)); for (let i = 0; i < 3; i++) this.emit.push({ x: x + (Math.random() - 0.5) * 2 * s, y: 0.3, z: z + (Math.random() - 0.5) * 2 * s, t: 5 + Math.random() * 7, cd: 0, rate: 0.35, kind: 'smoke', s: 0.8 * s, c: 0.3 });
  }
  /** Cascotes que dejan un hilo de humo oscuro. */
  streamers(x, z, n, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (7 + Math.random() * 13) * k; this.chunk(x, 0.8, z, (0.25 + Math.random() * 0.4) * k, Math.cos(a) * v, (12 + Math.random() * 14) * k, Math.sin(a) * v); this.ch[(this.ci - 1) % 340].sm = 0.7 + Math.random() * 0.9; } }
  dome(x, z, R) { const m = this.domes.reduce((a, b) => (a.userData.t > b.userData.t ? a : b)); m.position.set(x, 0, z); m.userData = { t: 0, R }; m.visible = true; }
  /** Sombra de una columna de humo sobre el suelo, larga y en dirección contraria al sol. real: a qué velocidad corre la simulación. */
  sombraHongo(n, x, z, s, life, real = 1) {
    const [L0, L1, W] = FXT[n].shadow.map((v) => v * s), g = new THREE.PlaneGeometry(1, 1), dir = new THREE.Vector3(-SUN.x, 0, -SUN.z).normalize(), P = g.attributes.position; for (let i = 0; i < 4; i++) { const a = P.getX(i) * W, b = L0 + (L1 - L0) * (0.5 - P.getY(i)); P.setXYZ(i, dir.x * b + dir.z * a, 0.06, dir.z * b - dir.x * a); }
    const me = new THREE.Mesh(g, this.shadowMat(n)); me.position.set(x, 0, z); me.renderOrder = 5; me.frustumCulled = false; this.scene.add(me); this.shadows.push({ me, t: 0, life, T: FXT[n].T, real });
  }
  /** Prepara el hongo nuclear durante la cuenta atrás, para que al estallar ya esté en la memoria gráfica. */
  nukeLista() { return this.nukeP ||= cargaNuke().then(() => { if (!A.tex.fx_nuke || !FXT.nuke || this.stage.scene !== this.scene) return; const F = this.nuke = new Flip(this.scene, 'nuke', 3, 12), r = this.stage.r; for (const t of ['fx_nuke', 'fx_nuke_m', 'fx_nuke_s']) r.initTexture(A.tex[t]); F.tone = (o) => mixc([0.36, 0.31, 0.275], [0.76, 0.70, 0.63], Math.min(1, o.t / 13) ** 0.9); }); }
  /** Bomba nuclear: luz que lo borra todo, bola de fuego, hongo, muro de polvo que avanza con la onda y aire que vuelve hacia el centro. */
  nuclear(x, z) {
    const st = this.stage, bio = biomeAt(x, z), s = 1.5, life = 27, real = 0.44, en = () => { this.nuke.add({ ...base, x, y: 0, z, life, real, s0: s, s1: s * 1.14, fout: 0.62, push: 52 * s, dirt: EARTH[bio], heat: 1.35 }); this.sombraHongo('nuke', x, z, s, life, real); }; if (this.nuke) en(); else this.nukeLista().then(() => this.nuke && this.onda && en());
    st.cegado = 1.5; st.blind(x, z, 3.4); st.flash(x, 26, z, 70000, 1.6, 0xffd9b0, 420); st.flash(x, 34, z, 15000, 13, 0xff7a2c, 330); st.shock(x, z, 124, 1, 2.6); this.dome(x, z, 34); this.debris(x, z, 80, 2.4); this.streamers(x, z, 34, 2.3); this.onda = { x, z, t: 0, cd: 0 };
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, d = 8 + Math.random() * 62; this.emit.push({ x: x + Math.cos(a) * d, y: 0.2, z: z + Math.sin(a) * d, t: 22 + Math.random() * 40, cd: 1 + d / 40, rate: i % 3 ? 0.3 : 0.1, kind: i % 3 ? 'smoke' : 'fire', s: 1.5 + Math.random(), c: 0.24 }); }
  }
  stepNuclear(dt) {
    const o = this.onda; if (!o) return; o.t += dt; const T = 2.6, R = 122, [r, g, b] = DUST[biomeAt(o.x, o.z)], low = this.stage.q === 'low';
    if (o.t < T) { o.cd -= dt; if (o.cd <= 0) { o.cd = 0.045; const k = o.t / T, d = R * (0.08 + 0.92 * (1 - (1 - k) ** 1.5)), v = R * 0.92 * 1.5 * Math.sqrt(1 - k) / T, n = low ? 10 : 20, h = 1 - 0.55 * k; for (let i = 0; i < n; i++) { const a = (i + Math.random()) / n * 6.283, c = Math.cos(a), q = Math.sin(a); this.puff(o.x + c * d, 1.6 + Math.random() * 3 * h, o.z + q * d, { r: r * 0.86, g: g * 0.83, b: b * 0.78, al: 0.46 * (1 - 0.6 * k), s0: ((6 + 5 * k) * h + 3) * (0.7 + Math.random() * 0.6), s1: (22 + 14 * k) * h + 5, life: 2.6 + Math.random() * 2, vx: c * v * 0.8, vz: q * v * 0.8, vy: 1.2 * h, drag: 1.7, fout: 0.15 }); } } }
    // el aire que falta en el centro lo arrastra todo de vuelta y sube por el tallo
    else if (o.t < 12) { o.cd -= dt; if (o.cd <= 0) { o.cd = low ? 0.16 : 0.07; const a = Math.random() * 6.283, c = Math.cos(a), q = Math.sin(a), d = 34 + Math.random() * 34, v = 13 + Math.random() * 8; this.puff(o.x + c * d, 1.2, o.z + q * d, { r: r * 0.55, g: g * 0.52, b: b * 0.49, al: 0.26, s0: 3.5, s1: 11, life: 1.9, vx: -c * v, vz: -q * v, vy: 1.1, drag: 0.35, fin: 0.2, fout: 0.45 }); } } else this.onda = null;
  }
  /** Impacto del misil: destello, cúpula blanca, onda de choque, hongo simulado, tierra lanzada y sombra. */
  huge(x, z, s = 1) {
    const life = 16, bio = biomeAt(x, z); this.big.add({ ...base, x, y: 0, z, life, real: 1, s0: s, s1: s, fout: 0.72, push: 34 * s, dirt: EARTH[bio], heat: 1.15 });
    this.sombraHongo('big', x, z, s, life);
    this.dome(x, z, 17 * s); this.stage.shock(x, z, 105 * s, 1); this.debris(x, z, 90, 1.9 * s); this.streamers(x, z, 26 * s | 0, 1.5 * s); this.stage.flash(x, 14, z, 30000 * s, 1.8, 0xffa860, 210); this.stage.blind(x, z, Math.min(1.5, 0.3 + 1.2 * s));
    const [r, gg, b] = DUST[bio]; for (let i = 0; i < 54; i++) { const a = (i + Math.random()) / 54 * 6.28, v = (30 + Math.random() * 12) * s; this.puff(x + Math.cos(a) * 7 * s, 1.0, z + Math.sin(a) * 7 * s, { r, g: gg, b, al: 0.42, s0: 4 * s, s1: 13 * s, life: 2.8 + Math.random() * 1.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.5, drag: 1.55, fout: 0.1 }); }
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, d = Math.random() * 12 * s; this.emit.push({ x: x + Math.cos(a) * d, y: 0.2, z: z + Math.sin(a) * d, t: 14 + Math.random() * 18, cd: 0, rate: i < 4 ? 0.09 : 0.3, kind: i < 4 ? 'fire' : 'smoke', s: 1.7, c: 0.28 }); } this.ground.ejecta(x, z, 27 * s);
  }
  collapse(x, z, w, d, h) {
    for (let i = 0; i < 70; i++) { const px = x + (Math.random() - 0.5) * w, pz = z + (Math.random() - 0.5) * d, a = Math.atan2(pz - z, px - x), v = 3 + Math.random() * 8; this.puff(px, Math.random() * h * 0.7, pz, { r: 0.95, g: 0.82, b: 0.64, al: 0.8, s0: 3, s1: 9 + Math.random() * 6, life: 3 + Math.random() * 4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: -1 + Math.random() * 3, drag: 1.1, fout: 0.25 }); }
    for (let i = 0; i < 46; i++) this.chunk(x + (Math.random() - 0.5) * w, Math.random() * h, z + (Math.random() - 0.5) * d, 0.3 + Math.random() * 0.9, (Math.random() - 0.5) * 11, Math.random() * 6, (Math.random() - 0.5) * 11);
  }
  burn(x, z, t = 20, s = 1, y = 0.1) { const e = { x, y, z, t, cd: 0, rate: 0.09, kind: 'fire', s, c: 0.22 }; this.emit.push(e); return e; }
  update(dt) {
    const E = this.emit; let n = 0;
    for (const e of E) {
      e.t -= dt; if (e.t <= 0) continue; E[n++] = e; e.cd -= dt; if (e.cd > 0) continue; e.cd = e.rate * (0.7 + Math.random() * 0.6); const k = Math.min(1, e.t / 5), j = e.s * 0.7;
      if (e.kind === 'fire') { this.flame(e.x + (Math.random() - 0.5) * j, e.y + 0.95 * e.s, e.z + (Math.random() - 0.5) * j, { s0: 1.7 * e.s * k, s1: 2.6 * e.s * k, life: 0.55, vy: 1.4 }); if (Math.random() < 0.3) this.puff(e.x, e.y + 2.6 * e.s, e.z, { r: e.c, g: e.c * 0.95, b: e.c * 0.9, al: 0.7 * k, s0: 1.2 * e.s, s1: 5 * e.s, life: 3.2, vx: this.wind.x, vz: this.wind.z, vy: 3, drag: 0.2 }); }
      else this.puff(e.x + (Math.random() - 0.5) * j, e.y + 0.4, e.z + (Math.random() - 0.5) * j, { r: e.c * 1.25, g: e.c * 1.12, b: e.c, al: 0.55 * k, s0: 0.8 * e.s, s1: 3.4 * e.s, life: 2.8, vx: this.wind.x, vz: this.wind.z, vy: 1.8, drag: 0.2 });
    }
    E.length = n; this.stepNuclear(dt); if (this.nuke) this.nuke.update(dt); for (const l of [this.big, this.mid, this.fuel, this.puffs, this.fires]) l.update(dt); for (const r of this.ribbons) { r.update(dt, this.wind); if (!r.p.length) r.busy = false; } if (plumeM) plumeM.uniforms.time.value = (plumeM.uniforms.time.value + dt) % 60;
    for (const d of this.domes) { const u = d.userData; if (!d.visible) continue; u.t += dt; const k = Math.min(1, u.t / 0.5); d.scale.setScalar(u.R * (0.25 + 0.75 * (1 - (1 - k) ** 3))); d.material.uniforms.k.value = (1 - k) ** 1.4 * (this.stage.softFlash ? 0.35 : 1); d.visible = k < 1; }
    this.tiros.update(dt); this.sangre.update(dt);
    this.ch.forEach((c, i) => {
      if (!c.on) return; if (c.k) { if (!c.k.va) c.sm = 0; } else c.life -= dt; if (c.life <= 0) { c.on = false; this.chunks.hide(i); return; }
      if (c.sm > 0 && !c.rest) { c.sm -= dt; if ((c.sc = (c.sc || 0) - dt) <= 0) { c.sc = 0.03; this.puff(c.x, c.y, c.z, { r: 0.20, g: 0.175, b: 0.155, al: 0.85 * Math.min(1, c.sm * 1.6), s0: 1.35 + c.s, s1: 3 + c.s * 2, life: 1.3 + Math.random() * 0.8, drag: 1, vy: 0.4 }); } }
      if (c.k) return; if (!c.rest) { c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.w * dt; if (c.y < c.s * 0.2 && c.vy < 0) { c.y = c.s * 0.2; if (c.vy < -6) { c.vy *= -0.32; c.vx *= 0.5; c.vz *= 0.5; c.w *= 0.5; } else c.rest = true; } } else if (c.life < 1) c.y -= dt * 0.5;
      this.chunks.set(i, c.x, c.y, c.z, c.ry, c.s, c.rx);
    });
    this.shadows = this.shadows.filter((s) => { s.t += dt; const k = s.t / s.life, u = s.me.material.uniforms, T = s.T, t = Math.min(s.t * s.real, T[T.length - 1] * 0.9999); let q = 0; while (q < T.length - 2 && T[q + 1] <= t) q++; u.f.value.set(q, q + 1, (t - T[q]) / (T[q + 1] - T[q])); u.a.value = Math.min(1, s.t * 1.4) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1) * (1 - 0.9 * this.stage.nite); if (k >= 1) { this.scene.remove(s.me); s.me.geometry.dispose(); s.me.material.dispose(); return false; } return true; });
  }
}
