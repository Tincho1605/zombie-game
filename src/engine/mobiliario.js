// Mobiliario urbano realista (paradas, bancos, semáforos, postes, contenedores): modelos libres reducidos por tools/ciudad/mobiliario.py. Se carga solo al entrar en un barrio real.
import * as THREE from 'three'; import { A, bytes } from './assets.js'; import { relief, veil } from './relief.js';
let pide = null;
export const pideMobiliario = () => (pide ||= (async () => {
  const [j, im] = await Promise.all([fetch('assets/mobiliario.json').then((r) => r.json()), fetch('assets/mobiliario.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }))]);
  const map = new THREE.Texture(im); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { relief(s, { bump: 0.004, spec: 0.12, gloss: 20, rim: 0.10, mat: 'gR = .62; gW = .5;' }); veil(s); }; m.customProgramCacheKey = () => 'mueble';
  const b = await bytes(j.d); let o = 0; const sig = (C, q) => { const v = new C(b.slice(o, o + q * C.BYTES_PER_ELEMENT)); o += q * C.BYTES_PER_ELEMENT; return v; };
  for (const k in j.h) {
    const [n, ni] = j.h[k], g = new THREE.BufferGeometry(), p = sig(Int16Array, n * 3), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = p[i] / 1024 * 1.25;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(sig(Int8Array, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(sig(Uint16Array, n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(sig(Uint16Array, ni), 1));
    g.name = k; g.userData.mat = m; g.computeBoundingBox(); A.geo[k] = g;
  }
})());
