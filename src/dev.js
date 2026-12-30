import { loadAll, A } from './engine/assets.js'; import { Stage } from './engine/scene.js'; import { Ground } from './engine/ground.js'; import { FX } from './engine/fx.js'; import { CrowdType, Anim } from './engine/crowd.js'; import { GameMap } from './game/map.js';
const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.append(cv);
await loadAll(() => {}); const st = new Stage(cv, 'high'), gr = new Ground(st), MV = new URLSearchParams(location.search).get('mvd'), map = MV ? null : new GameMap(st, gr), fx = new FX(st, gr);
const crowd = {}; const L = [];
window.dev = { st, gr, map, fx, A, spawn(t, x, z, yaw, clip) { crowd[t] ||= new CrowdType(st.scene, t, 200); L.push({ t, x, z, yaw, an: new Anim(t, clip) }); }, frame(dt, n = 1) { for (let i = 0; i < n; i++) { fx.update(dt); L.forEach((l) => l.an.step(dt)); st.update(dt); } for (const k in crowd) crowd[k].begin(); L.forEach((l) => crowd[l.t].push(l.x, 0, l.z, l.yaw, l.an, 1.25, 1, 1, 1, 0)); for (const k in crowd) crowd[k].end(); st.render(); } };
if (MV) { // un barrio de la ciudad real, sin juego: para mirar cómo queda
  const { abre, pideFachadas, Urbe } = await import('./engine/urbe.js'), t0 = performance.now(), [LA, D] = await Promise.all([pideFachadas(), abre(MV)]), t1 = performance.now(), u = new Urbe(st, gr, D, LA, 0, 0); for (const t of gr.tiles) t.me.visible = false; Object.assign(window.dev, { u, D, ms: [t1 - t0, performance.now() - t1], tri: [...u.par.values()].reduce((a, o) => [a[0] + o.ni / 3, a[1] + o.nt / 3], [0, 0]) });
}
window.ready = true;
