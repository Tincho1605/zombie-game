// Disparos: fogonazo con la forma de cada arma, trazadoras, impactos según lo que tocan, rebotes y casquillos.
// Todo es solo vista: no gasta azar de la partida ni la cambia, así que en cooperativo cada pantalla dibuja los suyos.
import * as THREE from 'three';
import { A } from './assets.js'; import { BOCA } from './boca_table.js'; import { MOV } from './mueve.js';
import { SKYC, SUNC } from './scene.js'; import { OJO, MIRA } from './libre.js'; import { biomeAt } from '../game/biomes.js';

const R = Math.random, hyp = Math.hypot, ROJA = [1, 0.27, 0.10], VERDE = [0.30, 1, 0.34];
/**
 * Fichas. f: forma del fogonazo (tools/fluidos/fogonazo.py) y L sus metros de largo; ap: parte de los tiros en que la llama apenas asoma (el apagallamas
 * funciona); traz: una trazadora de cada tantas balas; v: velocidad en pantalla; w: grosor; humo, luz (radio de noche), polvo que levanta la boca, casq: casquillo.
 */
export const ARMAS = {
  fusil: { f: 'jaula', L: 2.4, ap: 0.3, traz: 6, w: 0.05, humo: 0.1, luz: 5, casq: 0.09, k: 0.8 },
  op: { f: 'jaula', L: 0.9, ap: 0.9, traz: 0, w: 0.05, humo: 0.2, luz: 0, casq: 0.09, k: 0.8 },
  mg: { f: 'libre', L: 2.5, ap: 0.1, traz: 5, w: 0.055, humo: 0.16, luz: 6.5, casq: 0.1, polvo: 0.25, k: 0.9 },
  tirador: { f: 'freno', L: 2.5, ap: 0, traz: 0, w: 0.07, humo: 0.8, luz: 7, casq: 0.14, polvo: 1, k: 1.5 },
  m2: { f: 'pesada', L: 3.5, ap: 0.1, traz: 5, w: 0.085, humo: 0.35, luz: 9, casq: 0.16, polvo: 0.2, k: 1.4 },
  auto: { f: 'freno', L: 5, ap: 0, traz: 1, w: 0.12, humo: 0.9, luz: 12, casq: 0.2, polvo: 0.5, k: 1.8, v: 380 },
  vulcan: { f: 'pesada', L: 4.6, ap: 0, traz: 1, w: 0.09, humo: 0.5, luz: 12, k: 1.2, n: 3, v: 460 },
  ak: { f: 'libre', L: 2.2, ap: 0.15, traz: 5, w: 0.05, humo: 0.14, luz: 6, casq: 0.09, col: VERDE, k: 0.85 },
  pkm: { f: 'libre', L: 2.6, ap: 0.08, traz: 4, w: 0.055, humo: 0.16, luz: 6.5, casq: 0.11, col: VERDE, polvo: 0.25, k: 0.95 },
  svd: { f: 'libre', L: 2.2, ap: 0.1, traz: 0, w: 0.06, humo: 0.5, luz: 6.5, casq: 0.11, k: 1.2 },
  dshk: { f: 'pesada', L: 3.6, ap: 0.05, traz: 4, w: 0.085, humo: 0.35, luz: 9, casq: 0.16, col: VERDE, k: 1.4 },
  pistola: { f: 'libre', L: 1.1, ap: 0.25, traz: 0, w: 0.04, humo: 0.25, luz: 4.5, casq: 0.07, k: 0.6 },
  revolver: { f: 'libre', L: 1.7, ap: 0, traz: 0, w: 0.045, humo: 0.5, luz: 5.5, k: 0.9 },
  escopeta: { f: 'pesada', L: 2.4, ap: 0, traz: 0, w: 0.035, humo: 1, luz: 7, casq: 0.13, vaina: [0.62, 0.07, 0.05], k: 0.45 },
  caza: { f: 'libre', L: 2.4, ap: 0, traz: 0, w: 0.055, humo: 0.6, luz: 6.5, casq: 0.1, k: 1.2 },
  rebufo: { f: 'pesada', L: 4.2, ap: 0, traz: 0, humo: 1, luz: 11, k: 1, T: 0.09 },
  virote: { f: 'jaula', L: 0, traz: 0, w: 0.09, humo: 0, k: 0.4, v: 95 },
  gren: { f: 'libre', L: 0.9, ap: 0.6, traz: 0, humo: 1, luz: 3.5 },
  bolas: { f: 'libre', L: 1, traz: 0, w: 0.05, humo: 0, k: 0.6, v: 620 }, // metralla de una mina direccional
  perf: { f: 'canon', L: 1, traz: 1, w: 0.2, humo: 0, k: 3, v: 260 },
  gau: { f: 'pesada', L: 6, ap: 0, traz: 2, w: 0.1, humo: 0.8, luz: 10, k: 1.8, v: 340 },
  canon: { f: 'canon', L: 25, ap: 0, traz: 0, w: 0.3, humo: 0, luz: 34, k: 3, T: 0.17, br: 0.62 },
  obus: { f: 'canon', L: 27, lados: 13, ap: 0, traz: 0, humo: 0, luz: 40, k: 3, T: 0.19, br: 0.62 },
};
/** Cómo salta cada material: color del polvo, cuánto, chispas, esquirlas y qué parte de las balas rebota. */
const MAT = {
  desierto: { c: [0.86, 0.67, 0.45], p: 1, m: 5, reb: 0.22 }, nieve: { c: [0.95, 0.96, 0.98], p: 1.1, m: 6, reb: 0.08 }, selva: { c: [0.36, 0.28, 0.19], p: 0.8, m: 6, reb: 0.1 }, valle: { c: [0.55, 0.45, 0.31], p: 0.9, m: 6, reb: 0.14 }, bajo: { c: [0.48, 0.39, 0.29], p: 0.8, m: 5, reb: 0.2 },
  ciudad: { c: [0.70, 0.68, 0.65], p: 0.7, m: 4, ch: 3, reb: 0.4 }, muro: { c: [0.78, 0.74, 0.68], p: 1, m: 7, ch: 1, reb: 0.2 }, metal: { c: [0.5, 0.5, 0.5], p: 0.25, m: 0, ch: 9, reb: 0.55 },
};
const PRE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, side: THREE.DoubleSide };
/** Tiras y láminas que se orientan con una dirección del mundo: una sola llamada de dibujo por capa. */
function capa(scene, max, attrs, vs, fs, uniforms, order) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = 0;
  const at = attrs.map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms, vertexShader: `attribute vec4 ${attrs.join(',')}; ` + vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m);
  return { max, a: at.map((a) => a.array), fin(n) { g.instanceCount = n; m.visible = n > 0; if (n) for (const a of at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } } };
}
const LADO = MIRA + ' vec3 lado(vec3 d, vec3 p){ vec3 s = cross(d,ojo(p)); float l = length(s); return l < .001 ? oR : s/l; }';

/** Punta del cañón de un personaje, en reposo: los puntos del arma que más se adelantan al apuntar. */
function punta(c) {
  if (c.boca !== undefined) return c.boca; const k = c.clips[(c.alt.fire || c.alt.aim || c.alt.idle)[0]], f = Math.min(c.F - 1, k.start + (k.n >> 1) || 0), o = (f * 16 + 14) * 12, M = c.mat; let mz = -9; const L = [];
  for (let i = 0; i < c.V; i++) if (c.skin[i * 3] === 14 && c.skin[i * 3 + 2] > 0.9) { const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = c.pos[i * 3 + 2], w = (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z) / 32767 + M[o + 11] / 4096; L.push([w, x, y, z]); if (w > mz) mz = w; }
  if (L.length < 4) return (c.boca = null); const t = [0, 0, 0]; let n = 0; for (const q of L) if (q[0] > mz - 0.03) { n++; for (let i = 0; i < 3; i++) t[i] += q[i + 1]; } return (c.boca = t.map((v) => v / n));
}
/** Punta del cañón de una torreta: lo más adelantado de su malla. */
const PT = new Map(), P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3();
function puntaTorre(o) {
  const g = o.geometry || o.children.find((c) => c.geometry)?.geometry; if (!g) return null; if (PT.has(g)) return PT.get(g); const p = g.attributes.position, X = p.data ? p.data.array : p.array; let mz = -99; const z = (i) => p.getZ(i); for (let i = 0; i < p.count; i++) if (z(i) > mz) mz = z(i); const t = new THREE.Vector3(); let n = 0; for (let i = 0; i < p.count; i++) if (z(i) > mz - 0.12) { t.x += p.getX(i); t.y += p.getY(i); t.z += z(i); n++; } t.divideScalar(n || 1); PT.set(g, X ? t : null); return PT.get(g);
}

export class Disparos {
  constructor(fx, stage) {
    this.fx = fx; this.stage = stage; this.fl = []; this.tr = []; this.mo = []; this.cola = []; this.cuenta = {}; this.luces = []; const s = stage.scene, bajo = stage.q === 'low'; this.bajo = bajo; const sun = { sun: SUNC, sky: SKYC };
    // fogonazos: iP boca y largo, iD dirección y celda, iC calor, humo, volteo y opacidad
    this.F = capa(s, 90, ['iP', 'iD', 'iC'], `varying vec2 q; varying vec4 c; ${LADO} void main(){ vec3 s = lado(iD.xyz,iP.xyz); vec2 u = position.xy+.5; float X = iC.w; vec3 p = iP.xyz+iD.xyz*(u.x+X)*iP.w+s*position.y*iP.w/${BOCA.asp.toFixed(4)}+ojo(iP.xyz)*(oP > .5 ? .02 : .35); if(iC.z<0.) u.y = 1.-u.y; q = vec2((mod(iD.w,${BOCA.cols}.)+u.x)/${BOCA.cols}., 1.-(floor(iD.w/${BOCA.cols}.)+1.-u.y)/${BOCA.rows}.); c = iC; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform sampler2D t; uniform vec3 sun,sky; varying vec2 q; varying vec4 c; void main(){ vec3 k = texture2D(t,q).rgb; float e = k.r*1.265, h = e*e*c.x; vec3 f = vec3(1.,.30,.05)*min(h,.5)*4.6 + vec3(1.,.50,.13)*max(0.,h-.22)*3.6 + vec3(1.,.80,.50)*max(0.,h-.75)*7.; f += vec3(1.,.24,.045)*k.b*k.b*c.x*.9; float a = clamp(h*3.,0.,.94), g = k.g*c.y*(1.-a); a += g; if (a+f.r < .01) discard; gl_FragColor = vec4(f+vec3(.62,.60,.57)*(sun*.55+sky*.8)*g, a); }`, { t: { value: A.tex.fx_boca }, ...sun, ...OJO }, 14);
    // balas: i0 cola y grosor, i1 cabeza y brillo, iC color y si es trazadora
    this.T = capa(s, 340, ['i0', 'i1', 'iC'], `varying vec2 q; varying vec4 c; varying float b; ${LADO} void main(){ vec3 d = i1.xyz-i0.xyz; float l = length(d); q = vec2(position.x+.5,position.y*2.); c = iC; b = i1.w; vec3 p = mix(i0.xyz,i1.xyz,position.x+.5)+lado(d/max(l,.001),mix(i0.xyz,i1.xyz,position.x+.5))*position.y*i0.w; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `varying vec2 q; varying vec4 c; varying float b; void main(){ float y = 1.-abs(q.y), x = smoothstep(0.,.75,q.x)*(1.-smoothstep(.96,1.,q.x)), a = y*x; if (c.a > .5) { float n = y*y*y*smoothstep(.35,.95,q.x); gl_FragColor = vec4((c.rgb*a*6.+(c.rgb*.62+.38)*n*6.)*b, min(1.,a*.75*b)); } else gl_FragColor = vec4(c.rgb*a*b, a*b*.55); }`, { ...OJO }, 13);
    // motas: tierra, chispas, esquirlas y casquillos; i1.w > 0 brilla por sí misma
    this.M = capa(s, 420, ['i0', 'i1', 'iC'], `varying vec4 c; varying vec2 q; varying float e; ${LADO} void main(){ vec3 d = i1.xyz-i0.xyz; float l = length(d); q = position.xy*2.; c = iC; e = i1.w; vec3 p = mix(i0.xyz,i1.xyz,position.x+.5)+lado(d/max(l,.001),mix(i0.xyz,i1.xyz,position.x+.5))*position.y*i0.w; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform vec3 sun,sky; varying vec4 c; varying vec2 q; varying float e; void main(){ if (e > 0.) { float a = (1.-abs(q.y))*(q.x*.5+.5); gl_FragColor = vec4(c.rgb*a*e, a*.5*c.a); } else { float a = smoothstep(1.,.55,abs(q.y))*c.a; if (a < .02) discard; float br = e < -.5 ? .55+1.6*pow(max(0.,1.-abs(q.y+.25)*1.7),3.) : .8; gl_FragColor = vec4(c.rgb*(sun*.85*br+sky*.8)*a, a); } }`, { ...sun, ...OJO }, 8);
  }
  /** ¿Se ve ese punto? Lo de fuera de pantalla no se dibuja. */
  ve(x, z, m = 1.9) { const t = this.stage.target, P = this.stage.per; if (P) return Math.abs(x - t.x) + Math.abs(z - t.z) < P.R * (m > 1.5 ? 1 : 0.5); return Math.abs(x - t.x) + Math.abs(z - t.z) < this.stage.zoom * m * 1.8 + 14; }
  /** Metros que mide un píxel, para que nada quede tan fino que desaparezca. */
  get px() { return (this.stage.per ? 11 : 2 * this.stage.zoom) / (this.stage.r.domElement.height || 900); }
  /** Boca del arma: la de la malla que se está viendo; si no hay, la que da la partida. */
  boca(de, quien, o) {
    if (quien?.turret && !quien.sinBoca) { const t = puntaTorre(quien.turret); if (t) { quien.turret.updateWorldMatrix(true, false); o.copy(t).applyMatrix4(quien.turret.matrixWorld); if (hyp(o.x - de.x, o.z - de.z) < 9) return o; } }
    const v = quien?.an?.vis; if (v?.k && MOV.n - v.n < 3 && v.s) {
      const t = punta(v.k), M = v.k.mat; if (t) { const r = (f, k) => { const u = (f * 16 + 14) * 12 + k * 4; return (M[u] * t[0] + M[u + 1] * t[1] + M[u + 2] * t[2]) / 32767 + M[u + 3] / 4096; }, a = Math.round(v.fa), b = Math.round(v.fb), q = (k) => (r(a, k) * (1 - v.mix) + r(b, k) * v.mix) * v.s, px = q(0), py = q(1), pz = q(2), C = Math.cos(quien.yaw), s = Math.sin(quien.yaw); o.set(quien.x + px * C + pz * s, (quien.y || 0) + py, quien.z - px * s + pz * C); if (Math.abs(o.y - de.y) < 1.6 && hyp(o.x - de.x, o.z - de.z) < 3.4) return o; }
    } return o.set(de.x, de.y, de.z);
  }
  /**
   * Un disparo completo. de y a: de dónde sale y adónde va; quien: soldado o vehículo que tira, para hallar la punta del cañón.
   * da: qué toca al llegar («carne» no dibuja nada aquí, la sangre la pone la partida; un material de MAT, o «suelo» para mirar el bioma).
   */
  tiro(arma, de, a, { quien = null, da = 'carne', sinCasq = false } = {}) {
    const W = ARMAS[arma] || ARMAS.fusil, b = this.boca(de, quien, P), x = b.x, y = b.y, z = b.z; D.set(a.x - x, a.y - y, a.z - z); const L = D.length() || 1, dx = D.x / L, dy = D.y / L, dz = D.z / L, ve = this.ve(x, z);
    if (ve) this.fogonazo(W, x, y, z, dx, dy, dz, sinCasq);
    if (ve || this.ve(a.x, a.z)) for (let i = 0; i < (W.n || 1); i++) this.bala(arma, x, y, z, a.x + (i ? R() * 1.4 - 0.7 : 0), a.y, a.z + (i ? R() * 1.4 - 0.7 : 0), da, i);
  }
  /** Solo la bala: rastro, trazadora si le toca y lo que pasa al llegar. */
  bala(arma, x, y, z, ax, ay, az, da = 'carne', i = 0) {
    const W = ARMAS[arma] || ARMAS.fusil, v = W.v || 430, L = hyp(ax - x, ay - y, az - z) || 1, dx = (ax - x) / L, dy = (ay - y) / L, dz = (az - z) / L, c = (this.cuenta[arma] = (this.cuenta[arma] || (R() * 5 | 0)) + 1), T = !!W.traz && c % W.traz === 0;
    if (this.tr.length < this.T.max && W.w) this.tr.push({ x, y, z, dx, dy, dz, L, p: 0.4 - i * v / 75, v: v * (0.93 + R() * 0.14), W, T, n: 0 }); if (da !== 'carne' && this.cola.length < 400) this.cola.push({ t: L / v + i * 0.013, x: ax, y: ay, z: az, dx, dy, dz, da, W, T });
    if (W.col && !i && this.stage.zoom < 34 && R() < 0.45 && this.ve(ax, az, 0.8)) this.son?.('zumba', ax, az); // las del enemigo pasan silbando
  }
  /** Fogonazo suelto en una dirección: ventanas, morteros, rebufos. */
  destello(arma, x, y, z, dx, dy, dz) { if (!this.ve(x, z)) return; const l = hyp(dx, dy, dz) || 1; this.fogonazo(ARMAS[arma], x, y, z, dx / l, dy / l, dz / l, true); }
  chispas(x, y, z, n = 5) { if (this.ve(x, z)) for (let i = 0; i < n; i++) { const A = R() * 6.28, v = 1 + R() * 4; this.mota(x, y, z, Math.sin(A) * v, 0.5 + R() * 3.5, Math.cos(A) * v, { c: [1, 0.62, 0.22], e: 6, w: 0.04, l: 0.035, est: 1, life: 0.15 + R() * 0.3, g: 11 }); } }
  fogonazo(W, x, y, z, dx, dy, dz, sinCasq) {
    const px = this.px * (this.stage.r.getPixelRatio?.() || 1), t = BOCA.t[W.f], tenue = R() < W.ap, k = tenue ? 0.35 + R() * 0.3 : 0.8 + R() * 0.45, suave = this.stage.softFlash ? 0.45 : 1, L = Math.max(W.L * (tenue ? 0.6 : 0.82 + R() * 0.36), tenue ? 0 : px * 9);
    if (this.fl.length < 90) this.fl.push({ x, y, z, dx, dy, dz, L, t, v: R() * t.v | 0, k: k * suave * (W.br || 1), g: W.br ? 0.06 : Math.min(1, W.humo) * 0.22, s: R() < 0.5 ? -1 : 1, e: 0, n: 0, T: W.T || 0.05 });
    if (W.lados) for (const s of [-1, 1]) { const f = BOCA.t.pesada; this.fl.push({ x, y, z, dx: -dz * s * 0.93 - dx * 0.36, dy: 0, dz: dx * s * 0.93 - dz * 0.36, L: W.lados, t: f, v: R() * f.v | 0, k: k * suave * 0.6, g: 0.15, s, e: 0, n: 0, T: 0.09 }); }
    if (W.luz && !tenue) this.luces.push({ x: x + dx * 0.6, z: z + dz * 0.6, r: W.luz * (0.85 + R() * 0.4), k: suave * (0.7 + R() * 0.7), t: W.T ? 0.13 : 0.045, T: W.T ? 0.13 : 0.045 });
    // humo de la pólvora: una bocanada tenue que se queda atrás; de cerca se nota, de lejos no se dibuja
    const cerca = this.stage.zoom < 34, fx = this.fx; if (W.humo && (cerca || W.humo > 0.7) && R() < (W.humo < 0.3 ? 0.4 : 0.9) * (this.bajo ? 0.4 : 1)) { const q = Math.min(1, W.L / 3); fx.puff(x + dx * W.L * 0.3, y, z + dz * W.L * 0.3, { r: 0.80, g: 0.80, b: 0.80, k0: 0.2, al: Math.min(0.36, 0.08 + W.humo * 0.2), s0: 0.22 + 0.5 * q, s1: 0.8 + 1.9 * q, life: 0.5 + R() * 0.6 + q * 0.5, vx: dx * (4 + 6 * q) + fx.wind.x * 0.6, vz: dz * (4 + 6 * q) + fx.wind.z * 0.6, vy: 0.5, drag: 3.5, fin: 0.12, fout: 0.15 }); }
    if (W.polvo && y < 1.7 && R() < W.polvo && (cerca || W.polvo > 0.6)) this.polvo(x + dx * 1.2, z + dz * 1.2, dx, dz, 0.5 + W.L * 0.08, W.polvo > 0.6 ? 3 : 1);
    if (W.casq && !sinCasq && this.stage.zoom < 27 && !this.bajo) { const v = 2.2 + R() * 1.4, f = -0.4 + R() * 0.5; this.mota(x - dx * 1.05, y - 0.05, z - dz * 1.05, -dz * v + dx * f, 2.3 + R() * 1.3, dx * v + dz * f, { c: W.vaina || [0.86, 0.60, 0.24], w: W.casq * 0.45, l: W.casq * 1.5, life: 2.6 + R() * 1.6, bota: 0.38, gira: 9 + R() * 14, e: -1 }); if (this.stage.zoom < 13 && R() < 0.4) this.cola.push({ t: 0.5 + R() * 0.2, x, z, casq: 1 }); }
  }
  /** Polvo que barre el golpe de aire de la boca cuando se tira a ras de suelo. */
  polvo(x, z, dx, dz, s, n) { const [r, g, b] = (MAT[biomeAt(x, z)] || MAT.valle).c; for (let i = 0; i < n; i++) this.fx.puff(x + (R() - 0.5) * s, 0.3 * s, z + (R() - 0.5) * s, { r, g, b, al: 0.24, s0: 1.1 * s, s1: 3.2 * s, life: 0.8 + R() * 0.7, vx: dx * 2.5 + (R() - 0.5) * 3, vz: dz * 2.5 + (R() - 0.5) * 3, vy: 0.3, drag: 2.5, k0: 0.25, fin: 0.12, fout: 0.1 }); }
  /** Mota que vuela y cae: tierra, chispa (e > 0), esquirla o casquillo (gira y bota). */
  mota(x, y, z, vx, vy, vz, o) { if (this.mo.length >= this.M.max) return; this.mo.push({ x, y, z, vx, vy, vz, t: 0, a: R() * 6.28, e: 0, g: 13, c: [1, 1, 1], w: 0.05, l: 0.1, life: 0.5, ...o }); }
  /** Bala que llega a algo que no es carne. */
  impacto(da, x, y, z, dx, dy, dz, W = ARMAS.fusil, T = false) {
    if (this.stage.zoom < 36 && R() < 0.6) this.son?.(da === 'metal' ? 'imp_metal' : da === 'muro' ? 'imp_muro' : 'imp_tierra', x, z, { v: Math.min(1.5, W.k || 1) });
    const m = MAT[da] || MAT[biomeAt(x, z)] || MAT.valle, k = W.k || 1, fx = this.fx, h = Math.max(0.05, y), zoom = this.stage.zoom; if (!this.ve(x, z)) return;
    if (zoom < 60 || k > 1.2) {
      // penacho estrecho y alto que sale contra la bala, y otro bajo que se abre
      const [r, g, b] = m.c, a = 0.62 * Math.min(1, m.p); if (da === 'muro' || da === 'metal') fx.puff(x - dx * 0.2, h, z - dz * 0.2, { r, g, b, al: a, s0: 0.18 * k, s1: 1.1 * k * m.p, life: 0.45 + R() * 0.4, vx: -dx * 2.4 + (R() - 0.5), vz: -dz * 2.4 + (R() - 0.5), vy: 0.4, drag: 3, fout: 0.1 });
      else { fx.puff(x, 0.12, z, { r, g, b, al: a, s0: 0.16 * k, s1: 0.75 * k * m.p, life: 0.38 + R() * 0.25, vy: (4.2 + R() * 2.5) * k ** 0.5, vx: dx * 1.2, vz: dz * 1.2, drag: 4.5, fout: 0.1 }); if (R() < 0.6) fx.puff(x, 0.15, z, { r, g, b, al: a * 0.6, s0: 0.3 * k, s1: 1.5 * k * m.p, life: 0.7 + R() * 0.5, vy: 0.6, vx: fx.wind.x * 0.5, vz: fx.wind.z * 0.5, drag: 1.5, fout: 0.1 }); }
    }
    if (zoom < 38 && !this.bajo) { for (let i = 0; i < m.m * Math.min(1.6, k); i++) { const A = R() * 6.28, v = 0.6 + R() * 2.2; this.mota(x, h, z, Math.cos(A) * v - dx * 0.8, 2.4 + R() * 4 * k ** 0.4, Math.sin(A) * v - dz * 0.8, { c: m.c.map((q) => q * 0.62), w: 0.05 + R() * 0.05 * k, l: 0.07, life: 0.8, g: 15 }); } }
    if (m.ch && zoom < 60) for (let i = 0, n = Math.ceil(m.ch * Math.min(1.7, k) * (0.4 + R() * 0.6)); i < n; i++) { const A = Math.atan2(-dx, -dz) + (R() - 0.5) * 2.6, v = 4 + R() * 9; this.mota(x, h, z, Math.sin(A) * v, 1 + R() * 5, Math.cos(A) * v, { c: [1, 0.62, 0.22], e: 7, w: 0.045, l: 0.035, est: 1, life: 0.12 + R() * 0.28, g: 11 }); }
    // rebote: la bala sale desviada hacia arriba; si era trazadora se ve cómo se pierde
    if (R() < m.reb && (T || da === 'metal' && R() < 0.4) && this.tr.length < this.T.max) { const A = Math.atan2(dx, dz) + (R() - 0.5) * 1.5, u = 0.12 + R() * 0.55, c = Math.cos(u); this.tr.push({ x, y: h, z, dx: Math.sin(A) * c, dy: Math.sin(u), dz: Math.cos(A) * c, L: 26 + R() * 34, p: 0, v: 95 + R() * 80, W, T: true, reb: 1, n: 0 }); if (zoom < 30 && R() < 0.5) this.son?.('rebote', x, z); }
  }
  /** Boca de un cañón grande: la llamarada, el anillo de polvo que levanta el golpe de aire y el humo que se abre a los lados. */
  canon(arma, de, a, quien) {
    const b = this.boca(de, quien, Q), x = b.x, y = b.y, z = b.z, W = ARMAS[arma], fx = this.fx; D.set(a.x - x, 0, a.z - z).normalize(); const dx = D.x, dz = D.z, sube = arma === 'obus' ? 0.45 : 0, ob = arma === 'obus'; if (!this.ve(x, z, 2.4)) return b; const c = Math.cos(sube); this.fogonazo(W, x, y, z, dx * c, Math.sin(sube), dz * c, true);
    this.stage.flash(x + dx * 2.5, y + 2.6, z + dz * 2.5, (ob ? 95 : 70) * (this.stage.softFlash ? 0.4 : 1), 0.1, 0xffb060, 46); const m = MAT[biomeAt(x, z)] || MAT.valle, [r, g, bb] = m.c;
    // polvo del suelo: sale despedido en abanico bajo el cañón y queda flotando
    for (let i = 0, n = this.bajo ? 9 : 20; i < n; i++) { const A = Math.atan2(dx, dz) + (i / n - 0.5) * 5.2 + (R() - 0.5) * 0.3, f = Math.cos((i / n - 0.5) * 5.2) * 0.4 + 0.75, v = (9 + R() * 9) * f; fx.puff(x + dx * 1.2 + Math.sin(A) * 1.4, 0.35, z + dz * 1.2 + Math.cos(A) * 1.4, { r, g, b: bb, al: 0.36, k0: 0.3, s0: 2.6, s1: 6 + R() * 3.5, life: 1.2 + R() * 1.4, vx: Math.sin(A) * v, vz: Math.cos(A) * v, vy: 0.5 + R() * 0.7, drag: 2.6, fout: 0.1, fin: 0.05 }); }
    // humo de la pólvora: gris, empujado hacia delante y a los lados del freno
    for (let i = 0; i < (this.bajo ? 4 : 9); i++) { const l = i % 3 - 1, v = 9 + R() * 10; fx.puff(x + dx * (1 + R() * 3), y + (R() - 0.5) * 0.8, z + dz * (1 + R() * 3), { r: 0.66, g: 0.64, b: 0.61, al: 0.34, k0: 0.25, s0: 2.2, s1: 5.6 + R() * 3, life: 1.3 + R() * 1.2, vx: dx * v * (l && ob ? 0.2 : 1) - dz * l * (ob ? 11 : 3), vz: dz * v * (l && ob ? 0.2 : 1) + dx * l * (ob ? 11 : 3), vy: 0.8 + sube * 5, drag: 2.7, fin: 0.06, fout: 0.12 }); }
    for (let i = 0; i < (this.bajo ? 0 : 12); i++) { const v = 14 + R() * 20, l = (R() - 0.5) * 9; this.mota(x, y, z, dx * v - dz * l, R() * 5, dz * v + dx * l, { c: [1, 0.55, 0.18], e: 6, w: 0.07, l: 0.03, est: 1, life: 0.2 + R() * 0.35, g: 9 }); } return b;
  }
  update(dt) {
    if (dt <= 0) return; const px = this.px; let n = 0; { const C = this.cola; for (const c of C) { c.t -= dt; if (c.t <= 0) c.casq ? this.son?.('casq', c.x, c.z) : this.impacto(c.da, c.x, c.y, c.z, c.dx, c.dy, c.dz, c.W, c.T); else C[n++] = c; } C.length = n; }
    n = 0; for (const l of this.luces) { if (l.v) l.t -= dt; l.v = 1; if (l.t > 0) this.luces[n++] = l; } this.luces.length = n;
    // fogonazos: el primer fotograma siempre sale entero, por lento que vaya el ordenador
    n = 0; { const [P, D, C] = this.F.a, L = this.fl; for (const f of L) { if (f.n++) f.e += dt; if (f.e >= f.T) continue; L[n] = f; const u = f.e / f.T * (f.t.n - 0.001) | 0, i = n++ * 4, k = f.n === 1 || f.t.n > 2 ? 1 : 1 - f.e / f.T * 0.5; P[i] = f.x; P[i + 1] = f.y; P[i + 2] = f.z; P[i + 3] = f.L; D[i] = f.dx; D[i + 1] = f.dy; D[i + 2] = f.dz; D[i + 3] = f.t.i + f.v * f.t.n + u; C[i] = f.k * k; C[i + 1] = f.g; C[i + 2] = f.s; C[i + 3] = f.t.x0; } L.length = n; this.F.fin(n); }
    // balas: el rastro es lo que la bala recorre mientras el obturador está abierto
    n = 0; { const [p0, p1, C] = this.T.a, L = this.tr, zoom = this.stage.zoom; for (const t of L) {
      if (t.n++) t.p += t.v * dt; if (t.reb) { t.dy -= 0.16 * dt; } const l = t.T ? (t.reb ? 3.2 : 7.5) : 5; if (t.p - l >= t.L || (t.reb && t.y + t.dy * t.p < 0)) continue; L[n] = t; const i = n++ * 4, a = Math.max(0, t.p - l), b = Math.max(a + 0.01, Math.min(t.L, Math.max(t.p, t.n === 1 ? 1.5 : 0))), f = t.reb ? Math.max(0, 1 - t.p / t.L) : 1;
      p0[i] = t.x + t.dx * a; p0[i + 1] = t.y + t.dy * a; p0[i + 2] = t.z + t.dz * a; p0[i + 3] = Math.max(t.W.w * (t.T ? 2.3 : 1.2), px * (t.T ? 2.8 : 1.5)); p1[i] = t.x + t.dx * b; p1[i + 1] = t.y + t.dy * b; p1[i + 2] = t.z + t.dz * b; const c = t.T ? t.W.col || ROJA : [0.9, 0.88, 0.82]; p1[i + 3] = t.p < 0 ? 0 : t.T ? f : zoom < 40 ? 0.3 : 0.2; C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; C[i + 3] = t.T ? 1 : 0;
    } L.length = n; this.T.fin(n); }
    n = 0; { const [p0, p1, C] = this.M.a, L = this.mo; for (const m of L) {
      m.t += dt; if (m.t >= m.life) continue; if (!m.q) { m.vy -= m.g * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; if (m.y < 0.04 && m.vy < 0) { m.y = 0.04; if (m.e > 0 || !m.bota) { if (m.e > 0) { m.vy *= -0.4; } else continue; } else if (m.vy < -1.6) { m.vy *= -m.bota; m.vx *= 0.55; m.vz *= 0.55; m.gira *= 0.6; } else m.q = 1; } }
      L[n] = m; const i = n++ * 4, f = Math.min(1, (m.life - m.t) / (m.life * 0.3)); let ax, ay, az, l; if (m.est) { l = m.l; ax = m.vx; ay = m.vy; az = m.vz; } else if (m.gira !== undefined) { if (!m.q) m.a += m.gira * dt; l = m.l; ax = Math.cos(m.a); ay = m.q ? 0 : Math.sin(m.a * 1.3); az = Math.sin(m.a); } else { l = m.l; ax = 0; ay = 1; az = 0; }
      p0[i] = m.x - ax * l * 0.5; p0[i + 1] = m.y - ay * l * 0.5; p0[i + 2] = m.z - az * l * 0.5; p0[i + 3] = Math.max(m.w, px * (m.e > 0 ? 1.6 : 1.1)); p1[i] = m.x + ax * l * 0.5; p1[i + 1] = m.y + ay * l * 0.5; p1[i + 2] = m.z + az * l * 0.5; p1[i + 3] = m.e > 0 ? m.e * f : m.e; C[i] = m.c[0]; C[i + 1] = m.c[1]; C[i + 2] = m.c[2]; C[i + 3] = f;
    } L.length = n; this.M.fin(n); }
  }
}
