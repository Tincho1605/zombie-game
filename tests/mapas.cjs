// El reparto de mapas del servidor, con proveedores falsos: node tests/mapas.cjs
const http = require('node:http'), path = require('node:path'); let mal = 0; const ok = (t, v, d = '') => { console.log(v ? 'ok  ' : 'MAL ', t, v ? '' : d); if (!v) mal++; };
(async () => {
  const T = [], Z = []; let agente = '', falla = true;
  const f = http.createServer((q, r) => { agente = q.headers['user-agent']; if (q.url.startsWith('/busca')) { T.push(Date.now()); return r.end(JSON.stringify([{ name: 'Uno', display_name: 'Uno, Pueblo', lat: '40', lon: '-3', address: {}, sobra: 1 }])); } let t = ''; q.on('data', (d) => { t += d; }).on('end', () => { Z.push(new URLSearchParams(t).get('data')); if (q.url === '/malo' && falla) { r.writeHead(504); return r.end(); } r.end('{"elements":[{"type":"way"}]}'); }); });
  await new Promise((s) => f.listen(0, s)); const b = `http://127.0.0.1:${f.address().port}`; Object.assign(process.env, { MAPAS_BUSCA: b + '/busca', MAPAS_ZONA: `${b}/malo,${b}/bueno`, MAPAS_ESPERA: '300' });
  const s = await require('../servidor/sala.cjs').abre(0, '127.0.0.1'), u = `http://127.0.0.1:${s.port}/mapas/`, g = async (r) => { const q = await fetch(u + r); return [q.status, await q.json()]; };
  const R = await Promise.all(['a1', 'b2', 'c3'].map((q) => g('busca?q=' + q))); ok('tres búsquedas a la vez responden', R.every((x) => x[0] === 200 && x[1][0].name === 'Uno' && !x[1][0].sobra), JSON.stringify(R)); ok('salen de una en una y espaciadas', T.length === 3 && T[1] - T[0] >= 290 && T[2] - T[1] >= 290, T.join()); ok('se identifica con nombre propio', /^HordaCero/.test(agente), agente);
  await g('busca?q=A1'); ok('la repetida sale de la memoria', T.length === 3); const [c, z] = await g('zona?lat=40.4168&lon=-3.7038'); ok('si un proveedor falla usa el siguiente', c === 200 && z.elements.length === 1 && Z.length === 2); await g('zona?lat=40.4168&lon=-3.7038'); ok('la zona repetida no se vuelve a pedir', Z.length === 2);
  const osm = await import(require('node:url').pathToFileURL(path.join(__dirname, '../src/game/osm.js')).href); ok('pide lo mismo que el juego', Z[0] === osm.consulta(40.4168, -3.7038), Z[0]?.slice(0, 120));
  ok('rechaza datos raros', (await g('zona?lat=x&lon=1'))[0] === 400 && (await g('zona?lat=99&lon=1'))[0] === 400 && (await g('zona'))[0] === 400 && (await g('busca?q='))[0] === 400 && (await g('otra'))[0] === 404);
  let n = 0; for (let i = 0; i < 40; i++) if ((await g('zona?lat=40.4168&lon=-3.7038'))[0] === 429) n++; ok('frena a quien pide demasiado', n > 0); ok('la sala sigue contestando', (await (await fetch(`http://127.0.0.1:${s.port}/`)).text()).includes('sala de encuentro'));
  await s.cierra(); f.close(); console.log(mal ? `${mal} mal` : 'todo bien'); process.exit(mal ? 1 : 0);
})();
