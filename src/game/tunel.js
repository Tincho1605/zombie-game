// Redes de túneles: galerías excavadas en la franja oculta de la rejilla, con salas, entibado, luces y paredes de tierra.
import * as THREE from 'three'; import { A, mesh } from '../engine/assets.js'; import { CELL, N, HALF } from './nav.js'; import { FIRME } from '../engine/asfalto.js';
const U = 78, V = 68, ZC = 1450, hyp = Math.hypot;
const seeded = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Bocas de cada red en la superficie; la primera de cada una está junto a un campamento o en plena ciudad. */
export const NETS = [
  { id: 'cuervos', name: 'Túneles de Los Cuervos', slot: -600, at: [[-38, 220], [22, 196], [-104, 178]], zed: 0 }, { id: 'cantera', name: 'Galerías de La Cantera', slot: 0, at: [[218, 218], [172, 178]], zed: 0 },
  { id: 'metro', name: 'Metro abandonado', slot: 600, at: [[1002, -60], [1132, 44], [1088, -190]], zed: 0.5 }, { id: 'guarida', name: 'Pasadizos de La Guarida', slot: -1200, at: [[-536, -238], [-462, -190]], zed: 0.34 }, { id: 'matadero', name: 'Sótanos de El Matadero', slot: 1200, at: [[-458, 842], [-396, 790]], zed: 0.25 },
];
let MAT = null;
/** Tierra excavada en las paredes; el color de vértice oscurece lo que queda lejos de la galería. */
function earth() {
  if (MAT) return MAT; const m = MAT = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tS: { value: A.tex.g_sand }, tM: { value: A.tex.g_macro } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wq; varying vec3 wn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwq = position; wn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wq; varying vec3 wn; uniform sampler2D tS,tM;').replace('#include <map_fragment>', `
      vec3 w = pow(abs(normalize(wn)), vec3(4.)); w /= w.x+w.y+w.z; vec3 D = texture2D(tS, wq.xz/5.).rgb*w.y+texture2D(tS, wq.zy/4.).rgb*w.x+texture2D(tS, wq.xy/4.).rgb*w.z, B = texture2D(tM, wq.xz/23.+wq.y*.03).rgb; float d = dot(D, vec3(.33)), st = smoothstep(.35,.65,fract(wq.y*.9+B.r*1.4));
      vec3 c = mix(vec3(.19,.135,.09), vec3(.36,.275,.195), smoothstep(.3,.7,B.g*.6+st*.4))*(.35+d*1.5); c = mix(c, vec3(.42,.40,.37)*(.4+d), smoothstep(.66,.70,B.b)*.7); diffuseColor = vec4(c*1.5, 1.);`);
  }; m.customProgramCacheKey = () => 'cueva'; return m;
}
export function digNet(game, def, k) {
  const R = seeded(911 + k * 77), nav = game.nav, c0 = nav.cx(def.slot) - U / 2, r0 = nav.cx(ZC) - V / 2, G = new Uint8Array(U * V), at = (u, v) => u >= 0 && v >= 0 && u < U && v < V && G[v * U + u] === 1, X = (u) => nav.wx(c0 + u), Z = (v) => nav.wx(r0 + v), rooms = [];
  const room = (w, h, type, tries = 60, zone) => { for (let t = 0; t < tries; t++) { const u = zone ? zone[0] + (R() * zone[2] | 0) : 4 + (R() * (U - w - 8) | 0), v = zone ? zone[1] + (R() * zone[3] | 0) : 4 + (R() * (V - h - 8) | 0); if (rooms.some((q) => u < q.u + q.w + 5 && u + w + 5 > q.u && v < q.v + q.h + 5 && v + h + 5 > q.v)) continue; const q = { u, v, w, h, type, cu: u + w / 2 | 0, cv: v + h / 2 | 0 }; q.x = X(q.cu); q.z = Z(q.cv); rooms.push(q); for (let b = v; b < v + h; b++) for (let a = u; a < u + w; a++) { const e = (a === u || a === u + w - 1) && (b === v || b === v + h - 1); if (!e) G[b * U + a] = 1; } return q; } return null; };
  const zones = [[5, 5, 8, 8], [U - 18, V - 18, 6, 6], [5, V - 18, 8, 6]]; def.at.forEach((_, i) => room(7, 7, 'entrada', 60, zones[i])); room(13, 10, 'mando', 80, [U / 2 - 12, V / 2 - 10, 10, 8]); room(11, 8, 'taller'); room(10, 8, 'arsenal'); room(11, 9, 'cuartel'); room(9, 7, 'generador'); room(10, 8, 'cuartel'); room(8, 7, 'pozo');
  // galerías: árbol mínimo entre salas y un par de atajos para que haya flancos
  const line = (a, b) => { let u = a.cu, v = a.cv; const dig = (w) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = u + i, q = v + j; if (p > 2 && q > 2 && p < U - 3 && q < V - 3) G[q * U + p] = 1; } if (w) path.push([u, v]); }, path = []; const hor = R() < 0.5, mid = 0.3 + R() * 0.4; const legs = hor ? [[a.cu + Math.round((b.cu - a.cu) * mid), a.cv], [a.cu + Math.round((b.cu - a.cu) * mid), b.cv], [b.cu, b.cv]] : [[a.cu, a.cv + Math.round((b.cv - a.cv) * mid)], [b.cu, a.cv + Math.round((b.cv - a.cv) * mid)], [b.cu, b.cv]]; for (const [p, q] of legs) while (u !== p || v !== q) { u += Math.sign(p - u); if (u === p) v += Math.sign(q - v); dig(1); } halls.push(path); }, halls = [];
  const inn = [rooms[0]], out = rooms.slice(1); while (out.length) { let b = null; for (const p of inn) for (const q of out) { const d = hyp(p.cu - q.cu, p.cv - q.cv); if (!b || d < b[0]) b = [d, p, q]; } line(b[1], b[2]); inn.push(b[2]); out.splice(out.indexOf(b[2]), 1); } line(rooms[1], rooms[Math.min(rooms.length - 1, def.at.length)]); line(rooms[0], rooms[rooms.length - 1]);
  for (let v = 3; v < V - 3; v++) for (let u = 3; u < U - 3; u++) if (!G[v * U + u] && (at(u - 1, v) || at(u + 1, v)) + (at(u, v - 1) || at(u, v + 1)) && R() < 0.10) G[v * U + u] = 2; for (let i = 0; i < G.length; i++) if (G[i] === 2) G[i] = 1;
  const L = []; for (let v = -2; v < V + 2; v++) for (let u = -2; u < U + 2; u++) { const i = (r0 + v) * N + c0 + u; if ((r0 + v) >= N) continue; const f = at(u, v); nav.block[i] = nav.tall[i] = f ? 0 : 1; nav.owner[i] = -1; L.push(i); } nav.edge(L.filter((i) => i / N < N - 2));
  const net = { ...def, k, i: k, rooms, halls, G, group: null, ends: [], open: false, cleared: false, x0: def.slot - U, x1: def.slot + U, z0: ZC - V, z1: ZC + V, lamps: [], props: [], band: null };
  def.at.forEach(([x, z], i) => { const q = rooms[i], p = nav.free(x, z, 10, true); net.ends.push({ i, net, x: p[0], z: p[1], ux: q.x, uz: q.z, seen: false, dead: false }); }); net.build = () => shape(game, net, at, X, Z, R); return net;
}
/** Construye la geometría la primera vez que alguien baja. */
function shape(game, net, at, X, Z, R) {
  const P = [], C = [], I = [], g = net.group = new THREE.Group(), H = 3.1, near = new Uint8Array(U * V).fill(9); for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) if (at(u, v)) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const p = u + a, q = v + b; if (p >= 0 && q >= 0 && p < U && q < V) near[q * U + p] = Math.min(near[q * U + p], Math.max(Math.abs(a), Math.abs(b))); }
  const px = (u, v) => X(0) - 1 + u * 2 + (hash(u, v) - 0.5) * 0.9, pz = (u, v) => Z(0) - 1 + v * 2 + (hash(v + 71, u) - 0.5) * 0.9, py = (u, v) => H + (hash(u + 13, v + 5) - 0.5) * 0.9, vt = (x, y, z, c) => { P.push(x, y, z); C.push(c, c, c); return P.length / 3 - 1; };
  const shade = (u, v) => { let k = 9; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const p = u + a, q = v + b; if (p >= 0 && q >= 0 && p < U && q < V) k = Math.min(k, near[q * U + p]); } return k <= 0 ? 0.85 : k === 1 ? 0.30 : k === 2 ? 0.07 : 0; };
  const top = new Map(), T = (u, v) => { const k = v * 99 + u; if (!top.has(k)) top.set(k, vt(px(u, v), py(u, v), pz(u, v), shade(u, v))); return top.get(k); };
  const low = new Map(), S = (u, v, h) => { const k = (v * 99 + u) * 2 + h; if (!low.has(k)) low.set(k, h ? vt(px(u, v) + (hash(u, v + 9) - 0.5) * 0.7, 1.5, pz(u, v) + (hash(u + 9, v) - 0.5) * 0.7, 0.8) : vt(px(u, v), -0.05, pz(u, v), 0.5)); return low.get(k); };
  const face = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) if (!at(u, v)) {
    if (near[v * U + u] < 4 || (u + v) % 1 === 0) face(T(u, v), T(u, v + 1), T(u + 1, v + 1), T(u + 1, v)); const w = (a, b, c, d) => { face(T(a, b), S(a, b, 1), S(c, d, 1), T(c, d)); face(S(a, b, 1), S(a, b, 0), S(c, d, 0), S(c, d, 1)); };
    if (at(u, v + 1)) w(u, v + 1, u + 1, v + 1); if (at(u, v - 1)) w(u + 1, v, u, v); if (at(u + 1, v)) w(u + 1, v + 1, u + 1, v); if (at(u - 1, v)) w(u, v, u, v + 1);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); const m = new THREE.Mesh(G, earth()); m.receiveShadow = true; g.add(m);
  const black = new THREE.MeshBasicMaterial({ color: 0 }), cx = (net.x0 + net.x1) / 2, cz = (net.z0 + net.z1) / 2; for (const [x, z, w, d] of [[cx, net.z0 - 60, 460, 120], [cx, net.z1 + 60, 460, 120], [net.x0 - 75, cz, 150, 300], [net.x1 + 75, cz, 150, 300]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, d + 1).rotateX(-Math.PI / 2), black); o.position.set(x, H, z); g.add(o); }
  // suelo de tierra pisada: la misma cinta que las calles, así recibe sangre y quemaduras encima
  const F = game.map.asf, dw = (u, v) => (at(u, v) && at(u - 1, v) && at(u, v - 1) && at(u - 1, v - 1) ? 2.2 : 0); for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) if (at(u, v) || near[v * U + u] === 1) { const c = F.bin(X(u), Z(v)), x = X(u), z = Z(v), q = (a, b) => { const e = dw(a, b); return [0, 0, e, e]; }; F.quad(c, [[x - 1, z - 1], [x - 1, z + 1], [x + 1, z + 1], [x + 1, z - 1]], [q(u, v), q(u, v + 1), q(u + 1, v + 1), q(u + 1, v)], FIRME.cueva, 0.012); } F.build();
  const put = (n, x, z, ry = 0, s = 1, bl = 0) => { const o = mesh(n); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(s); g.add(o); if (bl) { const i = game.nav.i(x, z); game.nav.block[i] = 1; game.nav.owner[i] = -1; game.nav.edge([i]); net.props.push([x, z]); } return o; }, lamp = (x, z, r = 13, k = 1, c = [1, 0.74, 0.42]) => net.lamps.push({ x, z, r, k, c, f: R() * 9 });
  for (const h of net.halls) for (let i = 4; i < h.length - 3; i += 5) { const [u, v] = h[i], [a, b] = h[i - 1]; if (at(u - 2, v) === at(u + 2, v) && at(u, v - 2) === at(u, v + 2) && at(u + 2, v) === at(u, v + 2)) continue; put('puntal', X(u), Z(v), v !== b ? 0 : Math.PI / 2, 1.02); if (i % 2) lamp(X(u), Z(v), 11, 0.9); void a; }
  for (const q of net.rooms) {
    const x = q.x, z = q.z, w = q.w - 3, d = q.h - 3; lamp(x, z, 6 + Math.max(w, d) * 1.35, 1.25, q.type === 'taller' ? [1, 0.6, 0.35] : q.type === 'entrada' ? [0.8, 0.92, 1.1] : [1, 0.74, 0.42]);
    if (q.type === 'entrada') put('escalera', x, z - 2.2); else if (q.type === 'cuartel') for (let i = 0; i < 4; i++) put('litera', x + (i % 2 ? 1 : -1) * w * 0.55, z + (i < 2 ? -1 : 1) * d * 0.72, i < 2 ? 0 : Math.PI, 1.15, 1); else if (q.type === 'taller') { put('taller', x, z - d * 0.72, 0, 1.2, 1); put('taller', x + w * 0.72, z, -Math.PI / 2, 1.2, 1); put('mortero', x - w * 0.6, z + d * 0.5, 1, 1.1, 1); put('carga', x - w * 0.6, z - d * 0.5, 1, 1, 1); } else if (q.type === 'arsenal') { for (let i = 0; i < 4; i++) put('arsenal', x + (i % 2 ? 1 : -1) * w * 0.5, z + (i < 2 ? -1 : 1) * d * 0.66, R() * 0.5, 1.2, 1); } else if (q.type === 'generador') { put('generador', x, z - d * 0.4, 0.5, 1.4, 1); put('carga', x + w * 0.6, z + d * 0.3, 0, 1, 1); } else if (q.type === 'mando') { put('taller', x, z - d * 0.72, 0, 1.2, 1); put('arsenal', x + w * 0.7, z + d * 0.4, 1.5, 1.2, 1); put('sandbags', x - w * 0.2, z + d * 0.55, 0, 1, 1); put('sandbags', x + w * 0.3, z + d * 0.55, 0, 1, 1); lamp(x - w * 0.6, z, 12, 0.9); } else put('sandbags', x, z + 1, R() * 3, 1, 1);
  }
  g.traverse((o) => { o.updateMatrixWorld(); }); game.scene.add(g); return g;
}
export { HALF, CELL };
