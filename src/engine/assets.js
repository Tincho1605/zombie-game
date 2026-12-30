// Carga de modelos (GLB horneados en Blender), atlas y personajes animados por vértice.
import { contactos } from './contacto.js'; import * as THREE from 'three'; import { surface, esCasa, AEREA, AEREC } from './relief.js'; import { leeCaras, melena } from './caras.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GROUPS = ['apt_a', 'apt_b', 'house_a', 'house_b', 'walls', 'bunker', 'hospital', 'depot', 'radio', 'nest', 'light', 'heavy', 'air', 'armor', 'helo', 'defs', 'flora', 'market', 'cars', 'props', 'convoy', 'camp', 'army', 'mesas', 'field', 'fsnow', 'fjungle', 'fvalley', 'cliffs', 'ores', 'posts', 'industry', 'mining', 'aurora', 'rampart', 'torres1', 'torres2', 'torres3', 'urbano', 'tunel', 'ruinas', 'obras', 'zanjas', 'tren', 'vagones', 'blindajes', 'linea', 'aereo'];
const CHARS = ['z_man', 'z_woman', 'z_runner', 'z_bloat', 'z_brute', 'z_scream', 's_rifle', 's_mg', 's_sniper', 's_flame', 's_medic', 's_gren', 's_at', 's_op', 's_sap', 'b_gun', 'b_rpg', 'b_mg', 'b_snip', 'b_sap', 'c_miner', 'c_sci', 'c_civ', 'c_civ2'];
const TEX = ['g_sand', 'g_snow', 'g_jungle', 'g_valley', 'g_macro', 'g_splats', 'fx_crater', 'fx_ejecta', 'fx_big', 'fx_big_m', 'fx_big_s', 'fx_mid', 'fx_mid_m', 'fx_fuel', 'fx_fuel_m', 'fx_puff', 'fx_puff_m', 'fx_fire', 'fx_fire_m', 'fx_boca'];

export const A = { geo: {}, mat: {}, char: {}, tex: {}, otros: {} }; // otros: variantes de ropa de un mismo tipo, que se mueven igual

/**
 * Las láminas se descodifican fuera del hilo del juego y suben a la tarjeta gráfica durante la carga; el lienzo descodificado se suelta en cuanto está arriba.
 * Antes subían la primera vez que se veían: una explosión o un bioma nuevos paraban la partida hasta medio segundo. En calidad baja van a la mitad de tamaño.
 */
let sube = null, media = false;
async function loadTex(name, srgb = true, flip = true, ajusta) {
  const op = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, blob = await get(`${name}.webp`).then((r) => r.blob()), gira = flip ? { imageOrientation: 'flipY' } : {}; let i;
  if (media) { const f = await createImageBitmap(blob, op); i = await createImageBitmap(f, { ...op, ...gira, resizeWidth: f.width >> 1, resizeHeight: f.height >> 1, resizeQuality: 'high' }); f.close(); } else i = await createImageBitmap(blob, { ...op, ...gira });
  const t = new THREE.Texture(i); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = name.startsWith('fx_') ? 2 : 8; if (/^fx_.*_[ms]$/.test(name)) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } ajusta?.(t); t.needsUpdate = true;
  if (sube) { t.onUpdate = () => { t.onUpdate = null; t.source.data = { width: i.width, height: i.height, close() {} }; i.close(); }; await turno(); sube(t); } return t;
}
/** Sube una lámina por fotograma, para que la barra de carga no se quede quieta. */
let cola = Promise.resolve(); const turno = () => (cola = cola.then(() => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); })));
async function get(file) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(`assets/${file}`); if (r.ok) return r; throw new Error(r.status); } catch (e) { if (i === 2) throw new Error('No se pudo cargar ' + file); await new Promise((ok) => setTimeout(ok, 500 * (i + 1))); }
  }
}
export const raw = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
export const bytes = (b64) => new Response(new Blob([raw(b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const bin = async (name) => bytes(await (await get(name + '.json')).json());
let chars; const cast = () => (chars ||= get('chars.json').then((r) => r.json()));

const PADRE = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 2, 3];
/** Los movimientos viajan como el giro de cada hueso más la posición de la cadera y del arma, cada canal como diferencia con el fotograma anterior; aquí se arman las matrices que lee la tarjeta gráfica. */
function huesos(Z, F, J, H, patas) {
  const D = new Int16Array(F * 70), Y = F * 70; for (let k = 0; k < 70; k++) for (let f = 0, a = 0; f < F; f++) { const u = k * F + f, z = Z[u] << 8 | Z[Y + u]; a += (z >>> 1) ^ -(z & 1); D[f * 70 + k] = a; }
  const mat = new Int16Array(F * 192), tb = new Uint16Array(F * 192), X = new Float64Array(48), R = new Float64Array(144);
  for (let f = 0, o = 0; f < F; f++, o += 70) for (let b = 0; b < 16; b++) {
    const i = o + b * 4, n = 1 / Math.hypot(D[i], D[i + 1], D[i + 2], D[i + 3]), x = D[i] * n, y = D[i + 1] * n, z = D[i + 2] * n, w = D[i + 3] * n, r = b * 9, p = PADRE[b], j = J[b], u = (f * 16 + b) * 12;
    R[r] = 1 - 2 * (y * y + z * z); R[r + 1] = 2 * (x * y - z * w); R[r + 2] = 2 * (x * z + y * w); R[r + 3] = 2 * (x * y + z * w); R[r + 4] = 1 - 2 * (x * x + z * z); R[r + 5] = 2 * (y * z - x * w); R[r + 6] = 2 * (x * z - y * w); R[r + 7] = 2 * (y * z + x * w); R[r + 8] = 1 - 2 * (x * x + y * y);
    for (let k = 0; k < 3; k++) {
      const q = p * 9 + k * 3, c = r + k * 3; X[b * 3 + k] = b === 0 ? D[o + 64 + k] / 512 : b === 14 ? D[o + 67 + k] / 512 : X[p * 3 + k] + R[q] * (j[0] - J[p][0]) + R[q + 1] * (j[1] - J[p][1]) + R[q + 2] * (j[2] - J[p][2]);
      const t = X[b * 3 + k] - R[c] * j[0] - R[c + 1] * j[1] - R[c + 2] * j[2], v = u + k * 4; for (let e = 0; e < 3; e++) { mat[v + e] = Math.round(R[c + e] * 32767); tb[v + e] = H(R[c + e]); } mat[v + 3] = Math.max(-32768, Math.min(32767, Math.round(t * 4096))); tb[v + 3] = H(t);
    }
    // patas de insecto: van con el cuerpo, pero la punta pisa donde pisa el pie
    if (patas && b === 15) for (const a of [10, 13]) for (let k = 0; k < 3; k++) { const t = X[a * 3 + k] - R[k * 3] * J[a][0] - R[k * 3 + 1] * J[a][1] - R[k * 3 + 2] * J[a][2]; for (let q = a - 2; q <= a; q++) { const v = (f * 16 + q) * 12 + k * 4; for (let e = 0; e < 3; e++) { mat[v + e] = Math.round(R[k * 3 + e] * 32767); tb[v + e] = H(R[k * 3 + e]); } mat[v + 3] = Math.max(-32768, Math.min(32767, Math.round(t * 4096))); tb[v + 3] = H(t); } }
  } return { mat, tb };
}
/** Grosor del cuerpo alrededor de cada hueso, de la pelvis a la mandíbula: lo que hay de carne hasta el suelo cuando alguien está tendido. */
const GRUESO = [0.10, 0.11, 0.13, 0.10, 0.06, 0.05, 0.06, 0.05, 0.09, 0.06, 0.08, 0.09, 0.06, 0.08];
/** Quien cae de espaldas con la mochila puesta quedaba encima de ella, con las piernas en el aire: el cuerpo baja hasta descansar en el suelo y el bulto se hunde bajo la espalda. */
function tiende({ mat, tb }, J, clips, H) {
  const alto = (f, b) => { const v = (f * 16 + b) * 12 + 4, j = J[b]; return (mat[v] * j[0] + mat[v + 1] * j[1] + mat[v + 2] * j[2]) / 32767 + mat[v + 3] / 4096; }, hueco = (f) => { let m = 9; for (let b = 0; b < 14; b++) m = Math.min(m, alto(f, b) - GRUESO[b]); return m; };
  for (const c of clips) if (/^(die_|hurt)/.test(c.name)) {
    const fin = c.start + c.n - 1, h = hueco(fin), y0 = alto(c.start, 0), y1 = alto(fin, 0); if (h < 0.03) continue;
    for (let f = c.start; f <= fin; f++) { const k = y0 - y1 < 0.2 ? 1 : Math.min(1, Math.max(0, (y0 - alto(f, 0)) / (y0 - y1))), d = h * k * k * (3 - 2 * k); for (let b = 0; b < 16; b++) { const v = (f * 16 + b) * 12 + 7; mat[v] = Math.max(-32768, mat[v] - Math.round(d * 4096)); tb[v] = H(mat[v] / 4096); } }
  }
}
/** Quien habla por radio se lleva la mano izquierda al pulsador del chaleco: se calcula sobre la espera de cada uno, moviendo solo ese brazo. */
function pulsador({ mat, tb }, m, H) {
  const c = m.clips.find((q) => q.name === 'idle'); if (!c || !m.J[5]) return { mat, tb }; const F = m.frames, n = c.n, W = 192, M = new Int16Array((F + n) * W), T = new Uint16Array((F + n) * W); M.set(mat); T.set(tb); M.set(mat.subarray(c.start * W, (c.start + n) * W), F * W); T.set(tb.subarray(c.start * W, (c.start + n) * W), F * W);
  const J4 = new THREE.Vector3(...m.J[4]), J5 = new THREE.Vector3(...m.J[5]), Jm = J5.clone().addScaledVector(J5.clone().sub(J4), 0.95), L1 = J5.distanceTo(J4), L2 = L1 * 0.95, A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Matrix4(), q = new THREE.Quaternion(), Q = new THREE.Matrix4(), V = () => new THREE.Vector3(), e = L1 / 0.3;
  const lee = (f, b, X) => { const o = (f * 16 + b) * 12, g = (i) => M[o + i] / 32767, t = (i) => M[o + i] / 4096; return X.set(g(0), g(1), g(2), t(3), g(4), g(5), g(6), t(7), g(8), g(9), g(10), t(11), 0, 0, 0, 1); }, pon = (f, b, X) => { const o = (f * 16 + b) * 12, E = X.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const v = E[k * 4 + r]; M[o + r * 4 + k] = Math.max(-32768, Math.min(32767, Math.round(v * (k < 3 ? 32767 : 4096)))); T[o + r * 4 + k] = H(v); } };
  /** Gira el hueso alrededor de `en` para que lo que apuntaba de `en` a `va` apunte a `ir`, y lo deja apoyado en `sitio`. */
  const gira = (X, en, va, ir, sitio) => { q.setFromUnitVectors(va.clone().sub(en).normalize(), ir.clone().sub(sitio).normalize()); Q.makeTranslation(-en.x, -en.y, -en.z).premultiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).premultiply(new THREE.Matrix4().makeTranslation(sitio.x, sitio.y, sitio.z)); return X.premultiply(Q); };
  for (let f = F; f < F + n; f++) {
    lee(f, 2, C); lee(f, 4, A); lee(f, 5, B); const S = J4.clone().applyMatrix4(A), E = J5.clone().applyMatrix4(A), D = Jm.clone().applyMatrix4(B), R = new THREE.Matrix4().extractRotation(C), meta = V().set(-0.075 * e, -0.10 * e, 0.17 * e).applyMatrix4(R).add(S), codo = V().set(0.38, -0.92, 0.05).applyMatrix4(R), u = meta.clone().sub(S), d = Math.min(L1 + L2 - 0.01, Math.max(0.06, u.length())); u.normalize(); codo.addScaledVector(u, -codo.dot(u)).normalize();
    const cs = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), E2 = S.clone().addScaledVector(u, L1 * cs).addScaledVector(codo, L1 * Math.sqrt(1 - cs * cs)); gira(A, S, E, E2, S); gira(B, J5.clone().applyMatrix4(B), D, meta, E2); pon(f, 4, A); pon(f, 5, B);
  }
  m.clips.push({ ...c, name: 'radio', start: F }); m.frames = F + n; return { mat: M, tb: T };
}
/** Personaje: malla en reposo, dos huesos por vértice y una textura con la matriz de cada hueso en cada fotograma. Una variante usa los movimientos de su tipo (`base`). */
async function loadChar(name, base) {
  const buf = await bytes((await cast())[name]), dv = new DataView(buf), hl = dv.getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const V = m.verts, B = 16, F0 = m.frames, H = THREE.DataUtils.toHalfFloat; let o = 4 + hl; const take = (T, n) => { const a = new T(buf.slice(o, o + n * T.BYTES_PER_ELEMENT)); o += n * T.BYTES_PER_ELEMENT; return a; };
  const hu = base ? base : huesos(take(Uint8Array, F0 * 140), F0, m.J, H, m.patas); if (!base && name[0] !== 'z') tiende(hu, m.J, m.clips, H); const { mat, tb } = !base && /^[sb]_/.test(name) ? pulsador(hu, m, H) : hu, F = base ? base.F : m.frames;
  const p = take(Int16Array, V * 3), idx = take(Uint16Array, m.tris * 3), nor = take(Int8Array, V * 3), col = take(Uint8Array, V * 4), bi = take(Uint8Array, V * 2), bw = take(Uint8Array, V);
  const bones = base?.bones || new THREE.DataTexture(tb, B * 3, F, THREE.RGBAFormat, THREE.HalfFloatType); bones.minFilter = bones.magFilter = THREE.NearestFilter; bones.generateMipmaps = false; if (!base) bones.needsUpdate = true;
  const pos = new Float32Array(V * 3), skin = new Float32Array(V * 3); for (let i = 0; i < V * 3; i++) pos[i] = p[i] / 8192; for (let i = 0; i < V; i++) { skin[i * 3] = bi[i * 2]; skin[i * 3 + 1] = bi[i * 2 + 1]; skin[i * 3 + 2] = bw[i] / 255; } { const h = (base || m).J[3][1]; melena(pos, skin, h, h / 1.53); }
  const lam = (await cast()).ropa?.[name], de = { nombre: name, lam }; if (base) return { ...base, ...de, V, idx, pos, nor, col, skin, soft: m.soft };
  const clips = {}; for (const c of m.clips) clips[c.name] = c;
  // versiones: el juego pide «walk» y hay «walk», «walk~2», «walk~3»…
  const alt = {}; for (const c of m.clips) (alt[c.name.split('~')[0]] ||= []).push(c.name);
  return contactos({ ...de, V, F, idx, pos, nor, col, skin, bones, clips, alt, J: m.J, palmas: m.palmas, soft: m.soft, height: m.height, mat, zombie: name[0] === 'z', bicho: m.bicho, bando: name[0] });
}

/** El hongo nuclear pesa mucho: solo se baja cuando alguien puede llegar a verlo. */
let nuke = null; export const cargaNuke = () => nuke ||= Promise.all(['fx_nuke', 'fx_nuke_m', 'fx_nuke_s'].map(async (t) => { A.tex[t] = await loadTex(t, false, true, null); })).catch(() => { nuke = null; });
const SUELO = new Set(['g_sand', 'g_macro', 'g_snow', 'g_jungle', 'g_valley']); let ligeros = null, nv = 0, ns = 0, nc = 0;
/**
 * Cuánto detalle se dibuja: 0 entero, 1 y 2 las versiones ligeras de tools/lod.cjs, 3 la de la vista aérea. La cámara de juego es ortográfica, así que todo se ve al mismo tamaño y vale un nivel para todos.
 * La sombra lleva el suyo: se queda con menos triángulos sin que se note.
 */
export function detalle(k, s, c = k) { if (k === nv && s === ns && c === nc) return; nv = k; ns = s; nc = c; AEREA.value = k > 2 ? 1 : 0; AEREC.value = c > 2 ? 1 : 0; for (const n in A.geo) { const g = A.geo[n], L = g.userData.lod; if (L) { g.index = L[g.userData.casa ? c : k]; g.sombra = L[s]; } } }
/** Índice de siempre de un modelo, para quien necesita su forma entera. */
export const entero = (g) => g.userData.lod?.[0] || g.index;
THREE.Mesh.prototype.onBeforeShadow = function (r, o, c, l, g) { if (g.sombra) { g.antes = g.index; g.index = g.sombra; } };
THREE.Mesh.prototype.onAfterShadow = function (r, o, c, l, g) { if (g.antes) { g.index = g.antes; g.antes = null; } };

export async function loadAll(onProgress, low = false, subir = null) {
  sube = subir; media = low; const total = GROUPS.length * 2 + CHARS.length + TEX.length; let done = 0;
  const tick = (x) => { onProgress(++done / total); return x; };
  const gltf = new GLTFLoader();
  leeCaras(await bytes((await cast()).caras));
  await Promise.all([
    ...GROUPS.map(async (g) => {
      const [model, map] = await Promise.all([bin(g + '_glb').then((b) => gltf.parseAsync(b, '')).then(tick), loadTex(g, true, false).then(tick)]);
      const mat = surface(new THREE.MeshLambertMaterial({ map, side: ['fsnow', 'fjungle', 'fvalley', 'posts', 'industry', 'mining'].includes(g) || g === 'flora' || g === 'bunker' || g === 'market' || g === 'convoy' || g === 'camp' || g === 'army' || g === 'obras' || g === 'zanjas' || g === 'linea' || g === 'tren' || g === 'blindajes' || g === 'vagones' || g === 'aereo' ? THREE.DoubleSide : THREE.FrontSide }), g);
      A.mat[g] = mat;
      model.scene.traverse((o) => { if (o.isMesh) { const k = o.name.replace(/\.\d+$/, ''); A.geo[k] = o.geometry; o.geometry.name = k; o.geometry.userData.mat = mat; o.geometry.userData.casa = esCasa(g); o.geometry.computeBoundingBox(); } });
    }),
    ...CHARS.map(async (c) => { A.char[c] = tick(await loadChar(c)); }),
...TEX.map(async (t) => { A.tex[t] = tick(await loadTex(t, t !== 'g_macro' && (!t.startsWith('fx_') || t === 'fx_crater' || t === 'fx_ejecta'), true, SUELO.has(t) ? (q) => { q.wrapS = q.wrapT = THREE.RepeatWrapping; if (t !== 'g_macro') q.anisotropy = 12; } : null)); }),
    get('lod.json').then((r) => r.json()).then(async (q) => { ligeros = { h: q.h, d: new Uint16Array(await bytes(q.d)), c: new Uint8Array(await bytes(q.c)) }; }).catch(() => {}),
  ]);
  for (const n of Object.keys(await cast())) if (n.includes('~')) { const b = n.split('~')[0]; A.char[n] = await loadChar(n, A.char[b]); (A.otros[b] ||= []).push(n); }
  if (ligeros) { let o = 0, oc = 0; for (const n of Object.keys(ligeros.h)) { const [V, I, ...N] = ligeros.h[n], g = A.geo[n], lee = (k) => { const L = new Uint16Array(k); for (let i = 0, v = 0; i < k; i++) L[i] = v = (v + ligeros.d[o++]) & 65535; return L; }, X = N.map(lee), us = N[2] ? [...new Set(X[2])].sort((a, b) => a - b) : [], c0 = oc; oc += us.length * 3; if (!g || g.attributes.position.count !== V || g.index.count !== I) continue; g.userData.lod = [g.index, ...X.map((x) => (x.length ? new THREE.BufferAttribute(x, 1) : g.index))]; if (us.length) { const c = new Uint8Array(V * 4).fill(255); us.forEach((i, k) => { for (let n = 0; n < 3; n++) c[i * 4 + n] = ligeros.c[c0 + k * 3 + n]; c[i * 4 + 3] = 0; }); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); } } ligeros = null; }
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
    this.m.castShadow = cast; this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.count = 0; if (A.geo[name].userData.sombra) this.m.customDepthMaterial = A.geo[name].userData.sombra;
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
  matriz(i, m) { this.m.setMatrixAt(i, m); this.m.instanceMatrix.needsUpdate = true; }
  hide(i) { this.set(i, 0, -500, 0, 0, 0.0001); }
  /** Para huecos que se reutilizan: dibuja solo hasta el último ocupado. */
  trim(last) { this.m.count = last + 1; }
}

/** Decorado repartido por todo el mundo: guarda cada pieza por parcelas de 64 m y solo envía a la GPU las que están cerca de la cámara. `max` limita las que se dibujan a la vez, no las que existen. */
const A_geo = (g) => { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return { y: Math.max(0.3, b.max.y), r: Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)) }; };
const FC = 64, key = (x, z) => (Math.floor(x / FC) + 512) * 1024 + Math.floor(z / FC) + 512;
export class FieldPool extends Pool {
  constructor(scene, name, max, cast = true) { super(scene, name, max, cast); this.n = 0; this.all = new Float32Array(64 * 16); this.cells = new Map(); this.at = []; this.dirty = true; this.sm = 1; this.m.userData.field = true; }
  add(x, z, ry = 0, s = 1, y = 0) { const i = this.n++; if (i * 16 >= this.all.length) { const b = new Float32Array(this.all.length * 2); b.set(this.all); this.all = b; } this.set(i, x, y, z, ry, s); return i; }
  set(i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { if (i < 0) return; if (s > this.sm) this.sm = s; const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); o.updateMatrix(); o.matrix.toArray(this.all, i * 16); const k = y < -100 ? -1 : key(x, z), was = this.at[i]; if (was !== k) { if (was >= 0) { const L = this.cells.get(was), j = L.indexOf(i); L[j] = L[L.length - 1]; L.pop(); } if (k >= 0) { let L = this.cells.get(k); if (!L) this.cells.set(k, L = []); L.push(i); } this.at[i] = k; } this.dirty = true; }
  /** Piezas a menos de r metros de un punto. */
  cerca(x, z, r, f) { const A = this.all; for (let c = Math.floor((x - r) / FC); c <= Math.floor((x + r) / FC); c++) for (let d = Math.floor((z - r) / FC); d <= Math.floor((z + r) / FC); d++) { const L = this.cells.get((c + 512) * 1024 + d + 512); if (L) for (const i of L) { const a = A[i * 16 + 12], b = A[i * 16 + 14]; if (Math.abs(a - x) < r && Math.abs(b - z) < r && Math.hypot(a - x, b - z) < r) f(i, a, b); } } }
  /** Dobla una pieza hacia (dx, dz) sin moverla de sitio: k cerca de 1,3 la deja pegada al suelo. */
  dobla(i, m, dx, dz, k) { const A = this.all, o = i * 16, h = Math.cos(Math.min(1.45, k)), s = Math.sin(Math.min(1.45, k)); for (let c = 0; c < 12; c += 4) { const y = m[c + 1]; A[o + c] = m[c] + dx * y * s; A[o + c + 1] = y * Math.max(0.1, h); A[o + c + 2] = m[c + 2] + dz * y * s; } this.dirty = true; }
  /** Más sitio en la tarjeta gráfica: desde lo alto se ven a la vez muchas más piezas que a ras de suelo. */
  crece(k) { const M = this.m, v = M.instanceMatrix.array; this.max = Math.min(this.n, Math.max(k, this.max * 2)); M.dispose(); const a = M.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 16), 16); a.array.set(v.subarray(0, Math.min(v.length, a.array.length))); return a.array; }
  /** Manda a la tarjeta gráfica solo lo que entra en la pantalla (`st.cabe`), con m metros de margen para no repetirlo a cada paso de la cámara. Lo que mediría menos de dos píxeles no se manda. */
  cull(st, m) {
    const A = this.all, V = st.vis; let B = this.m.instanceMatrix.array; const r = V.per ? V.R + m + 8 : Math.hypot(V.a, V.b) + m + 8, x = V.x, z = V.z, c0 = Math.floor((x - r) / FC), c1 = Math.floor((x + r) / FC), d0 = Math.floor((z - r) / FC), d1 = Math.floor((z + r) / FC); let k = 0;
    if (!this.alto) { const g = A_geo(this.m.geometry); this.alto = g.y; this.ancho = g.r; } if (V.px > 0.2 && this.bulto === undefined) { const b = this.m.geometry.boundingBox, X = b.max.x - b.min.x, Y = b.max.y - b.min.y, Z = b.max.z - b.min.z; this.bulto = Math.sqrt(X * Z * 0.67 + Math.max(X, Z) * Y * 0.74); } if (this.bulto * this.sm < V.px * 2.8) { this.m.count = 0; this.m.visible = false; this.dirty = false; return; } const h = this.alto * this.sm, w = m + this.ancho * this.sm;
    for (let c = c0; c <= c1; c++) for (let d = d0; d <= d1; d++) { const L = this.cells.get((c + 512) * 1024 + d + 512); if (!L || !L.length || !st.cabe((c + 0.5) * FC, (d + 0.5) * FC, w + FC * 0.71, h)) continue; for (const i of L) { const o = i * 16; if (!st.cabe(A[o + 12], A[o + 14], w, h)) continue; if (k >= this.max) { if (V.px < 0.2) continue; B = this.crece(k + 1); } const e = k++ * 16; for (let q = 0; q < 16; q++) B[e + q] = A[o + q]; } }
    this.m.count = k; this.m.visible = k > 0; const a = this.m.instanceMatrix; if (k) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 16); a.needsUpdate = true; } this.dirty = false;
  }
}
