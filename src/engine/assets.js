// Carga de modelos (GLB horneados en Blender), atlas y personajes animados por vértice.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GROUPS = ['apt_a', 'apt_b', 'house_a', 'house_b', 'walls', 'bunker', 'hospital', 'depot', 'radio', 'nest', 'light', 'heavy', 'air', 'flora', 'market', 'cars', 'props', 'convoy', 'camp', 'army', 'mesas', 'field', 'fsnow', 'fjungle', 'fvalley', 'cliffs', 'ores', 'posts', 'industry', 'mining', 'aurora', 'rampart'];
const CHARS = ['z_man', 'z_woman', 'z_runner', 'z_bloat', 'z_brute', 'z_scream', 's_rifle', 's_mg', 's_sniper', 's_flame', 's_medic', 'b_gun', 'b_rpg', 'c_miner', 'c_sci', 'c_civ', 'c_civ2'];
const TEX = ['g_sand', 'g_snow', 'g_jungle', 'g_valley', 'g_macro', 'g_splats', 'fx_big', 'fx_mid', 'fx_puff', 'fx_fire', 'fx_crater'];

export const A = { geo: {}, mat: {}, char: {}, tex: {} };

function loadTex(name, srgb = true) {
  return get(`${name}.webp`).then((r) => r.blob()).then((b) => new Promise((ok, no) => {
    const url = URL.createObjectURL(b);
    new THREE.TextureLoader().load(url, (t) => {
      URL.revokeObjectURL(url);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      ok(t);
    }, undefined, () => no(new Error('No se pudo leer ' + name)));
  }));
}
async function get(file) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(`assets/${file}`); if (r.ok) return r; throw new Error(r.status); } catch (e) { if (i === 2) throw new Error('No se pudo cargar ' + file); await new Promise((ok) => setTimeout(ok, 500 * (i + 1))); }
  }
}
async function bin(name) { const s = atob(await (await get(name + '.json')).json()), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }

async function loadChar(name) {
  const buf = await bin(name + '_bin'), dv = new DataView(buf), hl = dv.getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const { verts: V, frames: F } = meta, n = V * F;
  let o = 4 + hl;
  const pos = new Int16Array(buf, o, n * 3); o += n * 6;
  const nor = new Int8Array(buf, o, n * 3); o += n * 3;
  const col = new Uint8Array(buf, o, V * 4); o += V * 4;
  const idx = new Uint16Array(buf.slice(o, o + meta.tris * 6));
  const pf = new Uint16Array(n * 4), nf = new Uint8Array(n * 4), H = THREE.DataUtils.toHalfFloat;
  // tabla de conversión: Int16 -> half (valor/8192)
  for (let i = 0; i < n; i++) {
    pf[i * 4] = H(pos[i * 3] / 8192); pf[i * 4 + 1] = H(pos[i * 3 + 1] / 8192); pf[i * 4 + 2] = H(pos[i * 3 + 2] / 8192); pf[i * 4 + 3] = 15360;
    nf[i * 4] = nor[i * 3] + 128; nf[i * 4 + 1] = nor[i * 3 + 1] + 128; nf[i * 4 + 2] = nor[i * 3 + 2] + 128; nf[i * 4 + 3] = 255;
  }
  const pt = new THREE.DataTexture(pf, V, F, THREE.RGBAFormat, THREE.HalfFloatType);
  const nt = new THREE.DataTexture(nf, V, F, THREE.RGBAFormat, THREE.UnsignedByteType);
  for (const t of [pt, nt]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  const clips = {};
  for (const c of meta.clips) clips[c.name] = c;
  let height = 0; for (let i = 0; i < V; i++) height = Math.max(height, pos[i * 3 + 1] / 8192);
  return { V, idx, col, pt, nt, clips, height };
}

export async function loadAll(onProgress) {
  const total = GROUPS.length * 2 + CHARS.length + TEX.length; let done = 0;
  const tick = (x) => { onProgress(++done / total); return x; };
  const gltf = new GLTFLoader();
  await Promise.all([
    ...GROUPS.map(async (g) => {
      const [model, map] = await Promise.all([bin(g + '_glb').then((b) => gltf.parseAsync(b, '')).then(tick), loadTex(g).then(tick)]);
      map.flipY = false; map.needsUpdate = true;
      const mat = new THREE.MeshLambertMaterial({ map, side: ['fsnow', 'fjungle', 'fvalley', 'posts', 'industry', 'mining'].includes(g) || g === 'flora' || g === 'bunker' || g === 'market' || g === 'convoy' || g === 'camp' || g === 'army' ? THREE.DoubleSide : THREE.FrontSide });
      A.mat[g] = mat;
      model.scene.traverse((o) => { if (o.isMesh) { const k = o.name.replace(/\.\d+$/, ''); A.geo[k] = o.geometry; o.geometry.userData.mat = mat; o.geometry.computeBoundingBox(); } });
    }),
    ...CHARS.map(async (c) => { A.char[c] = tick(await loadChar(c)); }),
    ...TEX.map(async (t) => { A.tex[t] = tick(await loadTex(t, t !== 'g_macro')); }),
  ]);
  for (const t of ['g_sand', 'g_macro', 'g_snow', 'g_jungle', 'g_valley']) A.tex[t].wrapS = A.tex[t].wrapT = THREE.RepeatWrapping;
  for (const t of ['g_sand', 'g_snow', 'g_jungle', 'g_valley']) A.tex[t].anisotropy = 8;
}

export const mesh = (name) => {
  const m = new THREE.Mesh(A.geo[name], A.geo[name].userData.mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** Conjunto instanciado de un mismo modelo, con altas y bajas. */
export class Pool {
  constructor(scene, name, max, cast = true) {
    this.m = new THREE.InstancedMesh(A.geo[name], A.geo[name].userData.mat, max);
    this.m.castShadow = cast; this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.count = 0;
    this.max = max; this.o = new THREE.Object3D(); scene.add(this.m);
  }
  add(x, z, ry = 0, s = 1, y = 0) {
    if (this.m.count >= this.max) return -1;
    const i = this.m.count++; this.set(i, x, y, z, ry, s); return i;
  }
  set(i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
    const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); o.updateMatrix();
    this.m.setMatrixAt(i, o.matrix); this.m.instanceMatrix.needsUpdate = true;
  }
  hide(i) { this.set(i, 0, -500, 0, 0, 0.0001); }
}

/** Decorado repartido por todo el mundo: guarda cada pieza y solo envía a la GPU las que están cerca de la cámara. */
export class FieldPool extends Pool {
  constructor(scene, name, max, cast = true) { super(scene, name, max, cast); this.n = 0; this.all = new Float32Array(max * 16); this.dirty = true; this.m.userData.field = true; }
  add(x, z, ry = 0, s = 1, y = 0) { if (this.n >= this.max) return -1; const i = this.n++; this.set(i, x, y, z, ry, s); return i; }
  set(i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { if (i < 0) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); o.updateMatrix(); o.matrix.toArray(this.all, i * 16); this.dirty = true; }
  cull(x, z, r) { const A = this.all, B = this.m.instanceMatrix.array, R = r * r; let k = 0; for (let i = 0; i < this.n; i++) { const o = i * 16, a = A[o + 12] - x, b = A[o + 14] - z; if (a * a + b * b > R || A[o + 13] < -100) continue; for (let q = 0; q < 16; q++) B[k * 16 + q] = A[o + q]; k++; } this.m.count = k; this.m.visible = k > 0; const m = this.m.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, k * 16); m.needsUpdate = true; this.dirty = false; }
}
