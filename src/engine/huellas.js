// Huellas y rodadas: un mapa de relieve que acompaña a la cámara. Cada pisada, rueda u oruga estampa su forma; el terreno lo lee para hundirse, levantar rebordes y cambiar de color.
import * as THREE from 'three';

/** Clases de marca: bota, neumático, oruga, pie que arrastra, cuerpo que repta, hoyo redondo, hierba aplastada, bota con sangre. */
export const HUELLA = { bota: 0, rueda: 1, oruga: 2, arrastre: 3, repta: 4, hoyo: 5, hierba: 6, sangre: 7 };
const MAX = 40960, F = 8, BATCH = 4096;
const VS = `attribute vec4 iA, iB; uniform vec4 uC; varying vec2 q, wl; varying vec3 kd; varying float ph;
  void main(){ float m = uC.w, L = max(iA.w, iB.y > .5 && iB.y < 2.5 ? 0. : m), W = max(iB.x, m); q = position.xy*2.; wl = vec2(W, L); kd = vec3(iB.y, iB.z, 1.); ph = iB.w; vec2 p = vec2(position.x*W, position.y*L); float c = cos(iA.z), s = sin(iA.z); vec2 w = vec2(p.x*c+p.y*s, -p.x*s+p.y*c)+iA.xy; gl_Position = vec4((w-uC.xy)*uC.z*2., 0., 1.); }`;
// salida: r hundimiento, g reborde, b compactado o aplastado, a sangre
const FS = `varying vec2 q, wl; varying vec3 kd; varying float ph;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){ float k = kd.y, t = kd.x, r = 0., g = 0., b = 0., a = 0.; vec2 m = q*wl*.5;
    if (t < .5 || t > 6.5) { float s = length((q-vec2(.04,.34))/vec2(.62,.50)), e = length((q-vec2(-.02,-.52))/vec2(.50,.32)), d = min(s,e); r = smoothstep(1.05,.72,d); g = smoothstep(1.55,1.1,d)*(1.-r)*.55; b = r*.6; if (t > 6.5) { a = r*.9; r = g = b = 0.; } }
    else if (t < 1.5) { float x = abs(q.x), y = ph+m.y, e = smoothstep(.74,.60,x), tr = .5+.5*sin((y+x*wl.x*.55)*20.); r = e*(.76+.24*step(.45,tr)*step(.12,x)); g = smoothstep(.98,.80,x)*smoothstep(.62,.76,x)*.75; b = e; }
    else if (t < 2.5) { float x = abs(q.x), y = ph+m.y, e = smoothstep(.82,.72,x), bar = smoothstep(.25,.45,abs(fract(y/.21)-.5)); r = e*(.74+.26*bar)*(1.-.30*smoothstep(.10,.04,x)); g = smoothstep(1.,.86,x)*smoothstep(.72,.84,x); b = e; }
    else if (t < 3.5) { float w = mix(.85,.45,q.y*.5+.5), x = abs(q.x+sin(q.y*2.+ph)*.12)/w; r = smoothstep(1.,.45,x)*smoothstep(1.,.75,q.y)*smoothstep(-1.,-.1,q.y); g = smoothstep(1.35,1.,x)*(1.-r)*.35*smoothstep(1.,.8,abs(q.y)); b = r*.7; }
    else if (t < 4.5) { float x = abs(q.x+sin((ph+m.y)*3.)*.10), e = smoothstep(.95,.5,x)*(.72+.28*sin((ph+m.y)*9.)); r = e*.8; g = smoothstep(1.,.85,x)*smoothstep(.7,.9,x)*.5; b = e; a = e*.35; }
    else if (t < 5.5) { float d = length(q)+(h(floor(q*9.+ph))-.5)*.10; r = smoothstep(.72,.38,d); g = smoothstep(1.,.80,d)*smoothstep(.58,.76,d)*.9; b = smoothstep(1.,.6,d); }
    else { b = smoothstep(1.,.35,length(q)); }
    gl_FragColor = vec4(r,g,b,a)*k; }`;

/** Ventana cuadrada de `span` metros con las marcas de alrededor de la cámara. */
class Capa {
  constructor(r, span, res, step, min) { this.span = span; this.res = res; this.step = step; this.min = min; this.x = this.z = 1e9; this.rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.u = new THREE.Vector4(0, 0, 1 / span, 0); this.strip = 0; }
}
export class Huellas {
  constructor(stage) {
    const q = stage.q, r = this.r = stage.r; this.stage = stage; this.n = 0; this.d = new Float32Array(MAX * F); this.age = 0; this.rate = 0.6 / 255; this.done = 0;
    this.capas = [new Capa(r, 176, q === 'high' ? 4096 : q === 'mid' ? 3072 : 1536, 22, 0), new Capa(r, 560, q === 'low' ? 1024 : 2048, 70, 0.34)];
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    const add = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
    this.uC = { value: new THREE.Vector4() }; this.me = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uC: this.uC }, ...add })); this.me.frustumCulled = false;
    this.uK = { value: new THREE.Vector4() }; this.uS = { value: new THREE.Vector4() }; this.fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'uniform vec4 uS; void main(){ gl_Position = vec4(position.x, mix(uS.x, uS.y, position.y*.5+.5), 0., 1.); }', fragmentShader: 'uniform vec4 uK; void main(){ gl_FragColor = uK; }', uniforms: { uK: this.uK, uS: this.uS }, ...add, blendEquation: THREE.ReverseSubtractEquation, blendEquationAlpha: THREE.ReverseSubtractEquation })); this.fade.frustumCulled = false; this.cam = new THREE.OrthographicCamera(); this.debt = [0, 0]; this.u = { tHa: { value: this.capas[0].rt.texture }, tHb: { value: this.capas[1].rt.texture }, uHa: { value: this.capas[0].u }, uHb: { value: this.capas[1].u } };
  }
  /** Marca de `len` × `wid` metros mirando a `ang`, con fuerza k (0 a 1). `far`: también se dibuja en la capa lejana. */
  pon(kind, x, z, ang, len, wid, k, ph = 0, far = true) { const i = (this.n++ % MAX) * F, d = this.d; d[i] = x; d[i + 1] = z; d[i + 2] = ang; d[i + 3] = len; d[i + 4] = wid; d[i + 5] = kind + (far ? 0 : 100); d[i + 6] = k + this.age; d[i + 7] = ph; }
  /** Dibuja en una capa las marcas i0..i1. La edad acumulada descuenta lo que el viento o la nieve ya han borrado. */
  tira(c, i0, i1) {
    const d = this.d, A = this.a.array, B = this.b.array, h = c.span / 2 + 4; let n = 0; this.uC.value.set(c.x, c.z, 1 / c.span, c.min); const out = () => { if (!n) return; for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.g.instanceCount = n; this.r.render(this.me, this.cam); n = 0; };
    for (let j = Math.max(i0, i1 - MAX); j < i1; j++) { const i = (j % MAX) * F; if (Math.abs(d[i] - c.x) > h || Math.abs(d[i + 1] - c.z) > h) continue; let t = d[i + 5]; if (t >= 100) { if (c.min) continue; t -= 100; } const k = d[i + 6] - this.age; if (k < 0.01) continue; const o = n * 4; A[o] = d[i]; A[o + 1] = d[i + 1]; A[o + 2] = d[i + 2]; A[o + 3] = d[i + 3]; B[o] = d[i + 4]; B[o + 1] = t; B[o + 2] = c.min && t !== 1 && t !== 2 ? k * 0.4 : k; B[o + 3] = d[i + 7] % 100; if (++n === BATCH) out(); } out();
  }
  update(dt) {
    const r = this.r, st = this.stage, auto = r.autoClear, sh = r.shadowMap.autoUpdate, was = r.getRenderTarget(); r.autoClear = false; r.shadowMap.autoUpdate = false; this.age += dt * this.rate;
    this.capas.forEach((c, i) => {
      const near = i === 0, on = !near || st.zoom < 52; c.u.w = on ? 1 : 0; this.debt[i] += dt * this.rate; const far = Math.max(Math.abs(st.target.x - c.x), Math.abs(st.target.z - c.z)); r.setRenderTarget(c.rt);
      if (far > c.step || c.dirty) { c.dirty = false; c.x = Math.round(st.target.x / 4) * 4; c.z = Math.round(st.target.z / 4) * 4; c.u.x = c.x; c.u.y = c.z; r.setClearColor(0, 0); r.clear(true, false, false); this.tira(c, this.n - Math.min(this.n, MAX), this.n); this.debt[i] = 0; }
      else { if (this.n > this.done) this.tira(c, this.done, this.n); if (this.debt[i] > 1 / 255) { const q = Math.floor(this.debt[i] * 255) / 255; this.debt[i] -= q; this.uK.value.set(q, q, q, q); this.uS.value.set(-1, 1, 0, 0); r.render(this.fade, this.cam); } }
    }); this.done = this.n; r.setRenderTarget(was); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
  /** Lectura de comprobación: suma de cada capa en un cuadro de r metros. Solo para pruebas, porque obliga a esperar a la GPU. */
  mide(x, z, r, i = 0) { const c = this.capas[i], k = c.res / c.span, n = Math.max(1, Math.round(r * 2 * k)), b = new Uint8Array(n * n * 4), X = Math.round((x - r - c.x + c.span / 2) * k), Z = Math.round((z - r - c.z + c.span / 2) * k); this.r.readRenderTargetPixels(c.rt, X, Z, n, n, b); const o = [0, 0, 0, 0]; for (let j = 0; j < b.length; j++) o[j & 3] += b[j] / 255; return o.map((v) => v / (n * n)); }
  dispose() { for (const c of this.capas) c.rt.dispose(); this.g.dispose(); this.me.material.dispose(); this.fade.material.dispose(); }
}
/** Código para el sombreado del suelo: `hue(p)` devuelve las cuatro capas en un punto del mundo. */
export const HUE = `uniform sampler2D tHoyo; void hoyo(vec2 p){ if (texture2D(tHoyo, p/3072.+.5).r > .5) discard; }
uniform sampler2D tHa,tHb; uniform vec4 uHa,uHb; vec4 hC; vec4 hue(vec2 p){ vec2 a = (p-uHa.xy)*uHa.z; if (uHa.w > .5 && max(abs(a.x),abs(a.y)) < .496) return texture2D(tHa, a+.5); a = (p-uHb.xy)*uHb.z; float m = max(abs(a.x),abs(a.y)); return m < .5 ? texture2D(tHb, a+.5)*smoothstep(.5,.44,m) : vec4(0.); }
float hAlt(vec4 h){ return h.g*.55*(1.-h.r)-h.r; }`;
