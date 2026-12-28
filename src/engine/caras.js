// Rostros de cerca. El cuerpo lleva una cabeza sencilla; cuando la cámara se acerca, esta malla ocupa su sitio con la cara de cada cual:
// las formas van en una textura (una persona por bloque de filas), las pieles y los peinados en láminas apiladas, y todo un grupo sale en una llamada.
import * as THREE from 'three'; import { A, raw } from './assets.js'; import { relief } from './relief.js'; import { SUN } from './scene.js'; import { VIVO } from './esqueleto.js';
export const CARAS = { lista: false, umbral: 24, base: 24, tope: 40, n: 0, k: 0, gente: [], tipos: {} };
const ANCHO = 1024; let pidiendo = null;
/** Datos comunes: llegan con los personajes, porque el color de la piel hace falta desde lejos. */
export function leeCaras(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; const de = (T, k) => { const a = new T(buf.slice(o, o + k * T.BYTES_PER_ELEMENT)); o += k * T.BYTES_PER_ELEMENT; return a; }, par = () => { if ((o - 4 - n) % 2) o++; };
  const uv = de(Uint16Array, h.nv * 2), idx = de(Uint16Array, h.nt * 3), igual = de(Uint16Array, h.nv), jaw = de(Uint8Array, h.nv), pecho = de(Uint8Array, h.nv), zona = de(Uint8Array, h.nv); par(); const formas = h.gente.map(() => de(Int16Array, h.nv * 3)), gestos = [0, 1].map(() => de(Int16Array, h.nv * 3));
  const pelo = h.pelo.map((p) => { const r = { n: p.n, pos: de(Int16Array, p.v * 3), uv: de(Uint16Array, p.v * 2), nor: de(Int8Array, p.v * 3) }; par(); r.idx = de(Uint16Array, p.t * 3); return r; });
  Object.assign(CARAS, { h, uv, idx, igual, jaw, pecho, zona, formas, gestos, pelo, gente: h.gente, tipos: h.tipos, sinpelo: new Set(h.sinpelo) });
}
/** Persona que le toca a un individuo según su semilla: siempre la misma, de lejos y de cerca. */
export const persona = (tipo, sem) => { const L = CARAS.tipos[tipo]; return L ? L[Math.min(L.length - 1, (sem % 1) * L.length | 0)] : -1; };
/** Matiz de su piel respecto al que trae pintada la malla del cuerpo. */
export function matices(tipo) { const L = CARAS.tipos[tipo]; if (!L) return null; const b = CARAS.gente[L[0]].tono.map((x) => x ** 2.2), o = {}; for (const k of L) o[k] = CARAS.gente[k].tono.map((x, i) => x ** 2.2 / b[i]); return o; }

async function laminas(d, nombres, lado, srgb) {
  const D = new Uint8Array(lado * lado * 4 * nombres.length), c = new OffscreenCanvas(lado, lado), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  const abre = (n) => createImageBitmap(new Blob([raw(d[n])], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  // se abren por tandas a la vez (de una en una, cada cual esperaría un fotograma entero) y se copian de cuatro en cuatro, para que no se note el tirón
  for (let i = 0; i < nombres.length; i += 8) {
    const T = await Promise.all(nombres.slice(i, i + 8).map(abre));
    for (let k = 0; k < T.length; k++) { g.clearRect(0, 0, lado, lado); g.drawImage(T[k], 0, 0, lado, lado); T[k].close(); D.set(g.getImageData(0, 0, lado, lado).data, (i + k) * lado * lado * 4); if (k === 3) await new Promise((ok) => setTimeout(ok)); }
  }
  const t = new THREE.DataArrayTexture(D, lado, lado, nombres.length); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Posiciones y normales de todas las personas en una textura de coma flotante: cada fila, 1024 vértices. La normal va plegada en un solo número. */
function formas() {
  const { h, formas: F, gestos: G, igual, idx } = CARAS, V = h.nv, R = Math.ceil(V / ANCHO), T = new Float32Array(ANCHO * R * 4 * (F.length + G.length)), n = new Float32Array(V * 3), E = 1e-5; CARAS.R = R;
  F.forEach((p, k) => {
    n.fill(0); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let q = 0; q < 3; q++) { const w = igual[idx[i + q]] * 3; n[w] += x; n[w + 1] += y; n[w + 2] += z; } }
    for (let i = 0; i < V; i++) { const o = (k * R * ANCHO + i) * 4, w = igual[i] * 3; let x = n[w], y = n[w + 1], z = n[w + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } T[o] = p[i * 3] * E; T[o + 1] = p[i * 3 + 1] * E; T[o + 2] = p[i * 3 + 2] * E; T[o + 3] = Math.round((x * 0.5 + 0.5) * 2047) + Math.round((y * 0.5 + 0.5) * 2047) * 2048; }
  });
  G.forEach((p, k) => { for (let i = 0; i < V; i++) { const o = ((F.length + k) * R * ANCHO + i) * 4; T[o] = p[i * 3] * E; T[o + 1] = p[i * 3 + 1] * E; T[o + 2] = p[i * 3 + 2] * E; } });
  const t = new THREE.DataTexture(T, ANCHO, R * (F.length + G.length), THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
/** Se piden la primera vez que alguien se ve de cerca; mientras llegan sigue la cabeza sencilla. */
export function pideCaras(q) {
  return pidiendo ||= (async () => {
    try {
      const d = await (await fetch('assets/caras.json')).json(), alto = q === 'high';
      CARAS.piel = await laminas(d, CARAS.gente.map((g) => g.n), alto ? 768 : 512, true); CARAS.mechon = await laminas(d, CARAS.pelo.map((p) => 'pelo_' + p.n), alto ? 512 : 256, false); CARAS.forma = formas();
      const g = CARAS, V = g.h.nv, p = new Float32Array(V * 3), s = new Float32Array(V * 3); for (let i = 0; i < V; i++) { p[i * 3] = g.uv[i * 2] / 65535; p[i * 3 + 1] = g.uv[i * 2 + 1] / 65535; p[i * 3 + 2] = g.zona[i]; const j = g.jaw[i] / 255, c = g.pecho[i] / 255; s[i * 3] = 3; s[i * 3 + 1] = j > 0 ? 15 : 2; s[i * 3 + 2] = 1 - Math.max(j, c); }
      CARAS.gp = new THREE.BufferAttribute(p, 3); CARAS.gs = new THREE.BufferAttribute(s, 3); CARAS.gi = new THREE.BufferAttribute(g.idx, 1); CARAS.lista = true;
    } catch (e) { console.warn('Sin rostros de cerca:', e.message); }
  })();
}
const VS_CARA = `attribute vec4 iCa; uniform highp sampler2D tF; uniform vec4 uCab; varying vec3 vU; flat varying float vCa; varying vec3 vOj;
  vec3 gP,gN;
  vec4 fila(int k){ int i=gl_VertexID; return texelFetch(tF,ivec2(i&${ANCHO - 1},k*RR+(i>>10)),0); }
  void rostro(){ vec4 t=fila(int(iCa.x+.5)); gP=t.xyz; vec2 e=vec2(mod(t.w,2048.),floor(t.w/2048.))/2047.*2.-1.; gN=vec3(e,1.-abs(e.x)-abs(e.y)); if(gN.z<0.) gN.xy=(1.-abs(gN.yx))*vec2(gN.x<0.?-1.:1.,gN.y<0.?-1.:1.); gN=normalize(gN);
    if(iCa.y>.01) gP+=fila(NP).xyz*iCa.y; if(iCa.z>.01) gP+=fila(NP+1).xyz*iCa.z;
    if(position.z>3.5&&position.z<4.5&&abs(iCa.w)>.004){ vec3 c=gP-gN*.0135; float a=iCa.w; gN=vec3(gN.x*cos(a)+gN.z*sin(a),gN.y,gN.z*cos(a)-gN.x*sin(a)); gP=c+gN*.0135; }
    gP=gP*uCab.w+uCab.xyz; }\n`;
/** Rostros y pelo de un tipo de personaje. Comparte el esqueleto y el sombreador de posturas con la multitud a la que sirve. */
export class Rostros {
  constructor(scene, tipo, c, VS, max = 48) {
    this.max = max; this.n = 0; this.tipo = tipo; const at = (g, k, a) => g.setAttribute(k, a), I = this.at = {}; for (const k of ['iPos', 'iAnim', 'iTint', 'iEx', 'iBl', 'iDy', 'iPv', 'iMi', 'iCa']) { I[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); I[k].setUsage(THREE.DynamicDrawUsage); }
    const H = c.J[3][1] / 1.53, U = { tB: { value: c.bones }, tV: VIVO.u, uJ: { value: c.J.map((j) => new THREE.Vector3(...j)) }, tF: { value: CARAS.forma }, uSol: { value: SUN }, uPiel: { value: CARAS.piel }, uMe: { value: CARAS.mechon }, uCab: { value: new THREE.Vector4(...c.J[3], H) } }, zo = c.zombie, L = CARAS.tipos[tipo];
    const V = VS.replace('vec4 v=vec4(position,1.)', 'vec4 v=vec4(gP,1.)').replace(/dot\(K(\d)\.xyz,normal\)/g, 'dot(K$1.xyz,gN)').replace('attribute vec4 vcol;', '').replace('varying vec4 vC;', ''), pinta = (s, pelo) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define RR ${CARAS.R}\n#define NP ${CARAS.gente.length}\n` + (pelo ? 'attribute vec3 aPe; uniform vec4 uCab; attribute vec4 iCa; uniform float uEs[NP]; varying vec3 vU; vec3 gP,gN; void rostro(){ gP=position*uCab.w+uCab.xyz; gN=normalize(normal); }\n' : VS_CARA) + V)
        // la sombra se consulta un palmo hacia el sol: así no la ensucian las facetas de la cabeza sencilla, que es la que la proyecta
        .replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSol*.2;\n#endif\n#include <shadowmap_vertex>').replace('#include <common>', '#include <common>\nuniform vec3 uSol;')
        .replace('#include <beginnormal_vertex>', 'rostro(); vec3 pz = pose(); vec3 objectNormal = rotY(poseN(), iPos.w);').replace('#include <begin_vertex>', pelo ? `vFl = iTint.w; vR = gP; vSd = iEx.w; vU = aPe; vec3 transformed = rotY(pz, iPos.w)+iPos.xyz; if (abs(aPe.z-uEs[int(iCa.x+.5)]) > .5) transformed = iPos.xyz;` : `vFl = iTint.w; vR = gP; vSd = iEx.w; vU = position; vCa = iCa.x; vec3 transformed = rotY(pz, iPos.w)+iPos.xyz;`);
      const W = zo ? 'vec3(.18,.10,.07)' : 'vec3(.27,.12,.07)'; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray ${pelo ? 'uMe' : 'uPiel'}; varying vec3 vU; varying vec3 vR; varying float vFl,vSd; ${pelo ? 'uniform vec3 uTi[' + CARAS.gente.length + ']; flat varying float vCa;' : 'flat varying float vCa;'} float mojado, ojo, hebra;`)
        .replace('#include <map_fragment>', pelo ? `{ vec4 t = texture(uMe, vU); if (t.a*1.25 < .16+.52*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))) discard; vec3 k = uTi[int(vCa+.5)]; hebra = t.r; diffuseColor.rgb = pow(k,vec3(2.2))*(t.r*t.r*5.2+.12)*1.5; ${zo ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060,.046,.030)*(.4+2.4*t.r*t.r), .55);' : ''} mojado = ojo = 0.; }` : `{ vec4 t = texture(uPiel, vec3(vU.xy, vCa)); vec3 c = t.rgb; mojado = smoothstep(2.6,5.,c.r/(c.g+.012))*smoothstep(.01,.05,c.r); ojo = step(3.5,vU.z)*step(vU.z,4.5); diffuseColor.rgb = c*TONO; }`)
        .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight*(1.+vFl*vec3(1.3,.5,.4)) + vFl*vec3(.10,.018,.01);\n#include <opaque_fragment>').replace('#include <common>', '#include <common>\n#define TONO 1.28');
      relief(s, pelo ? { bump: 0, spec: zo ? 0.03 : 0.06, gloss: zo ? 14 : 24, rim: 0.05, mat: 'normal = normalize(vNormal); gS *= .15+2.2*hebra*hebra;' } : { bump: zo ? 0.0045 : 0.0010, spec: zo ? 0.10 : 0.13, gloss: 15, rim: 0.12, mat: 'gS += mojado*.45+ojo*.9; gG = mix(mix(gG,60.,mojado),140.,ojo); gB *= 1.-ojo;' });
      // la luz entra un poco en la piel: el borde de la sombra queda rojizo y no negro
      if (!pelo) s.fragmentShader = s.fragmentShader.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = saturate((vec3(dot(geometryNormal, directLight.direction))+${W})/(1.+${W})) * directLight.color;`);
      if (pelo) { s.uniforms.uEs = { value: CARAS.gente.map((g) => g.p) }; s.uniforms.uTi = { value: CARAS.gente.map((g) => new THREE.Vector3(...g.tinte)) }; s.vertexShader = s.vertexShader.replace('varying vec3 vU;', 'varying vec3 vU; flat varying float vCa;').replace('vU = aPe;', 'vU = aPe; vCa = iCa.x;'); }
    };
    const crea = (g, pelo) => { for (const k in I) at(g, k, I[k]); g.instanceCount = 0; const m = new THREE.MeshLambertMaterial({ side: pelo ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = (s) => pinta(s, pelo); m.customProgramCacheKey = () => (pelo ? 'pelo' : 'cara') + (zo ? 'z' : 'h'); const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; me.castShadow = false; scene.add(me); return me; };
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(CARAS.gi); at(g, 'position', CARAS.gp); at(g, 'aSkin', CARAS.gs); at(g, 'normal', CARAS.gp); this.m = crea(g, false); // «normal» solo está para que no se dibuje facetado: la de verdad viene en la textura
    const P = CARAS.sinpelo.has(tipo) ? [] : [...new Set(L.map((k) => CARAS.gente[k].p).filter((p) => p >= 0))]; if (P.length) this.pelo = crea(junta(P), true);
  }
  get lleno() { return this.n >= this.max; }
  /** Copia la postura que la multitud acaba de calcular para el individuo `i` y añade lo suyo: persona, párpados, habla y mirada. */
  pon(t, i, k, parpado, habla, mira) { const j = this.n++ * 4, S = [t.p, t.a, t.t, t.e, t.b, t.d, t.v, t.m4], I = this.at, D = [I.iPos, I.iAnim, I.iTint, I.iEx, I.iBl, I.iDy, I.iPv, I.iMi]; for (let q = 0; q < 8; q++) { const a = S[q].array, b = D[q].array; b[j] = a[i]; b[j + 1] = a[i + 1]; b[j + 2] = a[i + 2]; b[j + 3] = a[i + 3]; } const c = I.iCa.array; c[j] = k; c[j + 1] = parpado; c[j + 2] = habla; c[j + 3] = mira; }
  end() { for (const m of [this.m, this.pelo]) if (m) { m.visible = this.n > 0; m.geometry.instanceCount = this.n; } if (this.n) for (const k in this.at) { const a = this.at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}
/** La melena larga se queda por los hombros, con mechones desiguales y las puntas más juntas, y cada vértice suelto lleva la marca (segundo hueso 32) que lo hace colgar en el sombreador en vez de girar tieso con la cabeza. */
const NUCA = 0.03, SUELTO = 32;
export function melena(pos, sk, y0, H) {
  let n = 0; const yn = y0 + NUCA * H; for (let i = 0; i < pos.length; i += 3) {
    if (sk[i] !== 3 || sk[i + 2] < 0.95 || pos[i + 1] >= yn) continue; const m = Math.sin(Math.floor(pos[i] / H * 48) * 12.9898 + (pos[i + 2] < 0 ? 0 : 4)) * 43758.5453, r = m - Math.floor(m), s = 1 - Math.exp(-(yn - pos[i + 1]) / H / 0.17);
    pos[i + 1] = yn - H * s * (0.15 + 0.11 * r); pos[i] *= 1 - 0.22 * s; pos[i + 2] += 0.045 * H * s; sk[i + 1] = SUELTO; sk[i + 2] = 1; n++;
  }
  // el resto de la melena se ciñe al cráneo: suelta hacia los lados, al agacharse parecía una tapa cuadrada
  if (n) for (let i = 0; i < pos.length; i += 3) { if (sk[i] !== 3 || sk[i + 2] < 0.95) continue; const f = 1 - 0.68 * Math.min(1, Math.max(0, (y0 + 0.24 * H - pos[i + 1]) / (0.17 * H))), x = Math.abs(pos[i]) - 0.082 * H, z = -0.125 * H - pos[i + 2]; if (x > 0) pos[i] = Math.sign(pos[i]) * (0.082 * H + x * f); if (z > 0) pos[i + 2] = -0.125 * H - z * f; }
  return n;
}
/** Une los peinados que usa un tipo (la melena larga cuelga: véase melena); cada vértice sabe de cuál es y el sombreador esconde los que no tocan. */
function junta(P) {
  let v = 0, t = 0; for (const p of P) { v += CARAS.pelo[p].pos.length / 3; t += CARAS.pelo[p].idx.length; } const pos = new Float32Array(v * 3), no = new Float32Array(v * 3), pe = new Float32Array(v * 3), sk = new Float32Array(v * 3), ix = new Uint32Array(t); let a = 0, b = 0;
  for (const p of P) { const h = CARAS.pelo[p], n = h.pos.length / 3; for (let i = 0; i < n; i++) { const o = (a + i) * 3; for (let q = 0; q < 3; q++) { pos[o + q] = h.pos[i * 3 + q] * 1e-5; no[o + q] = h.nor[i * 3 + q] / 127; } pe[o] = h.uv[i * 2] / 65535; pe[o + 1] = h.uv[i * 2 + 1] / 65535; pe[o + 2] = p; sk[o] = 3; sk[o + 1] = 2; sk[o + 2] = 1; } for (let i = 0; i < h.idx.length; i++) ix[b + i] = h.idx[i] + a; melena(pos.subarray(a * 3, (a + n) * 3), sk.subarray(a * 3, (a + n) * 3), 0, 1); a += n; b += h.idx.length; }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('aPe', new THREE.BufferAttribute(pe, 3)); g.setAttribute('aSkin', new THREE.BufferAttribute(sk, 3)); return g;
}
