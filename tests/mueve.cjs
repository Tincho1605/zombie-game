// Movimiento: pies que no resbalan, marcha según la velocidad real, caídas, muertes y coste de dibujo.
// Uso: node tests/mueve.cjs [infectados|caidas|tropa|coste]
const nav = require('./navegador.cjs'), parte = process.argv[2] || 'todo'; let mal = 0; const ok = (t, c, x = '') => { if (!c) mal++; console.log(c ? '  ok ' : '  MAL', t, x === '' ? '' : JSON.stringify(x)); };
(async () => {
  const p = await nav({ width: 320, height: 200 }), ev = (f, a) => p.evaluate(f, a), hay = (k) => parte === 'todo' || parte === k;
  await ev(() => {
    app.manual = true; app.save.tut = true; app.save.inicio = 'base'; app.play(); app.cine = []; app.levelUp = () => {}; app.ctl.enabled = false; const g = window.g = app.game; for (let i = 0; i < 5; i++) app.tick(0.033);
    app.stage.render = () => {}; g.launchWave = () => {}; g.nextWave = 1e9; g.ambushT = 1e9; g.zeds = []; [window.X, window.Z] = g.nav.free(g.hq.x + 40, g.hq.z + 34, 8); app.stage.look(X, Z, true); window.corre = (t, f) => { for (let k = 0; k < t; k += 1 / 60) { f?.(k); app.tick(1 / 60); } };
    // sitio en el mundo de un hueso tal y como se dibuja
    window.hueso = (q, b) => { const m = q.an.vis, k = m.k, M = k.mat, J = k.J[b], at = (f) => [0, 1, 2].map((i) => { const o = (f * 16 + b) * 12 + i * 4; return (M[o] * J[0] + M[o + 1] * J[1] + M[o + 2] * J[2]) / 32767 + M[o + 3] / 4096; }), A = at(m.fa), B = at(m.fb), v = A.map((a, i) => a + (B[i] - a) * m.mix); if (m.b) { const C = at(m.fc), D = at(m.fd); for (let i = 0; i < 3; i++) v[i] = v[i] * (1 - m.peso) + (C[i] + (D[i] - C[i]) * m.mix2) * m.peso; } const s = q.s || 1.42, h = q.yaw + m.tw, c = Math.cos(h), e = Math.sin(h); return [q.x + (v[0] * c + v[2] * e) * s, (q.y || 0) + v[1] * s, q.z + (v[2] * c - v[0] * e) * s]; };
    // metros por segundo que se mueve el pie apoyado, sin contar los fundidos entre movimientos
    window.pies = (L, T, f) => { const P = new Map(); let sum = 0, n = 0; corre(T, (t) => { f?.(t); for (const q of L) { const m = q.an.vis; if (!m || q.dead) continue; const H = [hueso(q, 10), hueso(q, 13)], o = P.get(q); P.set(q, H); if (!o || t < 1.2 || m.peso > 0.02) continue; const v = H.map((h, i) => h[1] < m.k.J[10 + i * 3][1] * (q.s || 1.42) + (q.y || 0) + 0.035 ? Math.hypot(h[0] - o[i][0], h[2] - o[i][2]) * 60 : 1e9), w = Math.min(...v); if (w < 1e9) { sum += w; n++; } } }); return { pie: +(sum / Math.max(1, n)).toFixed(2), n }; };
  });
  if (hay('infectados')) {
    console.log('INFECTADOS');
    for (const [t, tope] of [['man', 0.45], ['woman', 0.45], ['bloat', 0.45], ['runner', 0.8], ['brute', 0.9]]) {
      const r = await ev((t) => { g.thinkZed = (q) => { q.think = 1e9; }; g.zeds = []; const L = []; for (let i = 0; i < 8; i++) { const q = g.zed(t, X + i % 4 * 4, Z + (i >> 2) * 4, true); q.think = 1e9; q.yaw = i * 0.8; q.dx = Math.sin(q.yaw); q.dz = Math.cos(q.yaw); L.push(q); } const r = pies(L, 3.4); r.formas = new Set(L.map((q) => q.an.vis.a.name)).size; return r; }, t);
      ok(`${t}: el pie apoyado no resbala`, r.n > 300 && r.pie < tope, r); if (t === 'man') ok('no todos andan igual', r.formas > 2, r.formas);
    }
    // hacia dónde miran, de media, cadera, pecho y cabeza en cada andar: ha de ser hacia donde se avanza
    const r = await ev(() => { const q = g.zed('brute', X, Z, true); app.tick(1 / 60); const K = q.an.vis.k, M = K.mat, o = {}; for (const m of ['walk', 'roam', 'run']) for (const i of K.alt[m]) { const c = K.clips[i], f0 = c.start; o[c.name] = Math.round(Math.max(...[0, 2, 3].map((b) => { let x = 0, z = 0; for (let f = f0; f < f0 + c.n; f++) { const e = (f * 16 + b) * 12; x += M[e + 2]; z += M[e + 10]; } return Math.abs(Math.atan2(x, z)) * 57.3; }))); } return o; });
    ok('el bruto anda y corre de frente, no de costado (grados)', Object.keys(r).length > 8 && Object.values(r).every((a) => a < 8), r);
    // y en ningún momento del paso se tuerce tanto que parezca que va de lado
    const u = await ev(() => { const K = g.zeds.at(-1).an.vis.k, M = K.mat, o = {}; for (const m of ['walk', 'roam', 'run']) for (const i of K.alt[m]) { const c = K.clips[i]; let p = 0; for (let f = c.start; f < c.start + c.n; f++) for (const b of [0, 2, 3]) { const e = (f * 16 + b) * 12; p = Math.max(p, Math.abs(Math.atan2(M[e + 2], M[e + 10])) * 57.3); } o[c.name] = Math.round(p); } return o; });
    ok('el bruto no se tuerce al andar (grados, lo máximo)', Object.values(u).every((a) => a < 26), u);
    // muerto, el tronco y las piernas tocan el suelo: no queda en el aire apoyado en los pinchos, los brazos o la cabeza (que puede haber perdido)
    const w = await ev(() => { const K = g.zeds.at(-1).an.vis.k, M = K.mat, P = K.pos, S = K.skin, o = {}; for (const m of ['die_a', 'die_b', 'die_c', 'die_d']) for (const i of K.alt[m]) { const c = K.clips[i], f = c.start + c.n - 1, L = []; for (let v = 0; v < K.V; v++) { if ([3, 4, 5, 6, 7, 14, 15].includes(S[v * 3 + (S[v * 3 + 2] < 0.5 ? 1 : 0)])) continue; const y = (b) => { const e = (f * 16 + b) * 12 + 4; return (M[e] * P[v * 3] + M[e + 1] * P[v * 3 + 1] + M[e + 2] * P[v * 3 + 2]) / 32767 + M[e + 3] / 4096; }, k = S[v * 3 + 2]; L.push(y(S[v * 3]) * k + y(S[v * 3 + 1]) * (1 - k)); } L.sort((a, b) => a - b); o[c.name] = +L[L.length * 0.05 | 0].toFixed(2); } return o; });
    ok('el bruto muerto descansa en el suelo (alto del cuerpo)', Object.keys(w).length > 10 && Object.values(w).every((a) => a > -0.2 && a < 0.08), w);
  }
  if (hay('caidas')) {
    console.log('CAÍDAS');
    let r = await ev(() => { g.thinkZed = (q) => { q.think = 1e9; }; g.zeds = []; const L = window.L = []; for (let i = 0; i < 16; i++) { const q = g.zed(['man', 'woman', 'runner', 'bloat'][i % 4], X + i % 4 * 5, Z + (i >> 2) * 5, true); q.think = 1e9; q.dx = q.dz = 0; q.hunt = q.wander = false; q.yaw = i; L.push(q); } corre(0.4); for (const q of L) { q.kx = Math.sin(q.yaw) * -3; q.kz = Math.cos(q.yaw) * -3; g.topple(q); } let bajo = 1e9, suelo = 0, visto = false; corre(6, (t) => { for (const q of L) { bajo = Math.min(bajo, hueso(q, 0)[1] - (q.y || 0), hueso(q, 3)[1] - (q.y || 0)); if (t > 1 && !visto) suelo += hueso(q, 3)[1] - (q.y || 0) < 1.2; } if (t > 1) visto = true; }); return { bajo: +bajo.toFixed(2), suelo, pie: L.filter((q) => q.an.clip === 'idle' && hueso(q, 3)[1] - (q.y || 0) > 1.2).length }; });
    ok('derribados: van al suelo sin atravesarlo', r.suelo >= 14 && r.bajo > 0, r); ok('después todos se levantan', r.pie === 16, r.pie);
    r = await ev(() => { const de = []; for (const q of L) { q.kx = Math.sin(q.yaw) * 2; q.kz = Math.cos(q.yaw) * 2; g.killZed(q, null); de.push(q.an.cur.name); } corre(3.6); return { quietos: L.filter((q) => q.an.fijo && q.an.vis.quieto).length, alto: +Math.max(...L.map((q) => hueso(q, 3)[1] - (q.y || 0))).toFixed(2), formas: new Set(de).size }; });
    ok('los muertos quedan tendidos y dejan de gastar', r.quietos === 16 && r.alto < 1, r); ok('mueren de formas distintas', r.formas > 2, r.formas);
  }
  if (hay('tropa')) {
    console.log('TROPA');
    // cada cual se coloca y arranca a su tiempo (unos 3 s): se mide ya quietos y ya a la carrera
    let r = await ev(() => { g.zeds = []; const s = window.s = g.squad('rifle', X, Z); corre(4.5); const q = pies(s.members, 3); return q; }); ok('parados, los pies no se mueven', r.pie < 0.06, r);
    r = await ev(() => { const v = s.members.map(() => 0), a = []; const q = g.nav.free(X - 30, Z + 20, 8); s.path = g.nav.path(s.x, s.z, q[0], q[1]); s.state = 'move'; let cambios = 0, antes = []; const r = pies(s.members, 4.5, (t) => { if (t < 2.6 || t > 4.2) return; s.members.forEach((m, i) => { const k = m.an.vis?.a.name; if (antes[i] && k !== antes[i]) cambios++; antes[i] = k; }); }); return { ...r, cambios, anda: s.members.filter((m) => !/idle/.test(m.an.vis.a.name)).length }; });
    ok('en marcha, el pie apoyado aguanta en el sitio', r.n > 50 && r.pie < 1.3, r); ok('no cambian de paso a cada momento', r.cambios <= 3, r.cambios);
    r = await ev(() => { const c = s.members[0]; for (let i = 0; i < 12; i++) g.zed('man', c.x + 14 + i % 4 * 1.5, c.z + 8 + (i >> 2) * 1.5, true).hp = 400; let culata = 0, dobla = 0; corre(5, () => { for (const m of s.members) if (m.an.vis) culata = Math.max(culata, Math.hypot(m.an.vis.gx || 0, m.an.vis.gz || 0)); for (const q of g.zeds) if (q.an.vis) dobla = Math.max(dobla, Math.hypot(q.an.vis.gx || 0, q.an.vis.gz || 0)); }); return { culata: +culata.toFixed(2), dobla: +dobla.toFixed(2), clips: [...new Set(s.members.map((m) => m.an.clip))] }; }); ok('el arma da retroceso y el impacto dobla el cuerpo', r.culata > 0.01 && r.dobla > 0.02, r);
  }
  if (hay('coste')) {
    console.log('COSTE'); const r = await ev(() => { g.zeds = []; const L = []; for (let i = 0; i < 1000; i++) L.push(g.zed(['man', 'woman', 'runner', 'bloat'][i % 4], X + i % 40 * 1.1 - 20, Z + (i / 40 | 0) * 1.1 - 14, true)); corre(0.4); const T = []; for (let i = 0; i < 60; i++) { const t = performance.now(); g.draw(1 / 60); T.push(performance.now() - t); } T.sort((a, b) => a - b); return +T[30].toFixed(2); }); ok('dibujar 1000 infectados cuesta poco (ms de procesador)', r < 8, r);
  }
  ok('sin errores en la página', !p.errs.length, p.errs.slice(0, 3)); await p.b.close(); process.exit(mal ? 1 : 0);
})();
