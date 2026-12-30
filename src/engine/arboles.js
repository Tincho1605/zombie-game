// Árboles de ciudad por especie: copa de ramos recortados con hojas fotografiadas y tronco con corteza. Se cargan solo al entrar en un barrio real.
import * as THREE from 'three'; import { A, bytes } from './assets.js'; import { relief, veil } from './relief.js'; import { LUZ } from './luz.js';
/** Modelos por especie del censo: plátano, paraíso, fresno, tipa, jacarandá, eucalipto, álamo, sauce, palmera canaria, palmera alta, palo borracho o ceibo, arbusto, conífera y seco. */
export const ESPECIES = ['0a 0b', '1a 1b', '2a 2b', '3a 3b', '4a 4b', '5a 5b', '6a', '7a', '8a 8b', '9a 9b', '10a 10b', '11a 11b', '12a 12b', '13a'].map((s) => s.split(' ').map((k) => 'ar_' + k));
const VERT = (s, viento) => s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLu; varying float vLu;' + (viento ? ' uniform float eT;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>\nvLu = aLu;${viento ? `
  { float h = max(0., position.y-1.5); vec2 o = vec2(0.);\n#ifdef USE_INSTANCING\no = instanceMatrix[3].xz;\n#endif\n float f = eT*1.1+o.x*.11+o.y*.17; transformed.xz += vec2(sin(f)+sin(f*2.3+position.y)*.4, cos(f*.83)+sin(f*1.9+position.x)*.4)*h*.0065; if (uv.y > .26 || uv.x < .49) transformed.y += sin(eT*2.7+position.x*2.1+position.z*1.7+o.x)*.025; }` : ''}`);
const CORTE = 'texture2D(LAM, vec2(vMapUv.x, vMapUv.y*.5)).g';
let pide = null;
export const pideArboles = () => (pide ||= (async () => {
  const [j, im] = await Promise.all([fetch('assets/arboles.json').then((r) => r.json()), fetch('assets/arboles.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY' }))]);
  const map = new THREE.Texture(im); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); m.userData.arbol = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.eT = LUZ.eT; s.vertexShader = VERT(s, true);
    // el recorte se afina con la distancia para que la copa no se quede en los huesos al alejarse
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLu;').replace('#include <map_fragment>', `{ vec4 t = texture2D(map, vec2(vMapUv.x, .5+vMapUv.y*.5)); float a = pow(${CORTE.replace('LAM', 'map')}, .4545), l = max(0., log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv)))*vec2(4096.,2048.).x)); if (a < mix(.45, .17, clamp(l/4.,0.,1.))) discard; diffuseColor.rgb *= t.rgb*vLu; }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    relief(s, { bump: 0, spec: 0.05, gloss: 14, rim: 0.10, trans: 0.10, mat: 'gM = 0.; gW = .2; gR = max(gR, .75);' }); veil(s);
  }; m.customProgramCacheKey = () => 'arbol';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, side: THREE.DoubleSide });
  d.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `if (pow(${CORTE.replace('LAM', 'map')}, .4545) < .32) discard;`); }; d.customProgramCacheKey = () => 'arbol-sombra';
  const b = await bytes(j.d); let o = 0;
  for (const k in j.h) {
    const [n, ni, , nt] = j.h[k], g = new THREE.BufferGeometry(), sig = (C, q) => { const v = new C(b.slice(o, o + q * C.BYTES_PER_ELEMENT)); o += q * C.BYTES_PER_ELEMENT; return v; };
    const p = sig(Int16Array, n * 3), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = p[i] / 256; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(sig(Int8Array, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(sig(Uint16Array, n * 2), 2, true));
    const l = sig(Uint8Array, n), L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = l[i] / 200; g.setAttribute('aLu', new THREE.BufferAttribute(L, 1)); const I = sig(Uint16Array, ni); g.setIndex(new THREE.BufferAttribute(I, 1));
    // de lejos, un ramo de cada dos: los pares van cruzados y desde lo alto basta uno
    if (nt) { const J = [...I.subarray(0, nt)]; for (let i = nt; i < ni; i += 24) for (let q = 0; q < 12; q++) J.push(I[i + q]); const q = new THREE.BufferAttribute(new Uint16Array(J), 1); g.userData.lod = [g.index, g.index, q, q]; }
    g.name = k; g.userData.mat = m; g.userData.sombra = d; g.computeBoundingBox(); A.geo[k] = g;
  }
})());
