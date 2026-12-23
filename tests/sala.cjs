// La sala de encuentro responde: crea una partida, entra otra persona y se pasan un mensaje en los dos sentidos.
// Uso: node tests/sala.cjs [wss://direccion]   Sin dirección abre una en este equipo.
const { WebSocket } = require('ws'), url = process.argv[2]; let S; const fin = (n, t) => { console.log(t); S?.cierra(); setTimeout(() => process.exit(n), 200); }, plazo = setTimeout(() => fin(1, 'FALLO la sala no contesta'), url ? 100000 : 8000);
(async () => {
  let dir = url; if (!url) { S = await require('../servidor/sala.cjs').abre(0); dir = `ws://localhost:${S.port}`; } else for (let i = 0; i < 20; i++) { try { const r = await fetch(url.replace(/^ws/, 'http'), { signal: AbortSignal.timeout(20000) }); console.log('despierta:', r.status, await r.text()); break; } catch { await new Promise((r) => setTimeout(r, 3000)); } }
  const v = 'comprobacion', t0 = Date.now(), a = new WebSocket(dir); a.on('error', (e) => fin(1, 'FALLO ' + e.message)); a.on('open', () => a.send(JSON.stringify({ t: 'crear', v, max: 2 })));
  a.on('message', (d, bin) => {
    if (bin) { if (d.subarray(1).toString() === 'hola' && d[0] === 1) a.send(Buffer.concat([Buffer.from([1]), Buffer.from('bienvenida')])); return; } const m = JSON.parse(d); if (m.t !== 'sala') return; console.log('ok    sala creada', m.cod);
    const b = new WebSocket(dir); b.on('error', (e) => fin(1, 'FALLO ' + e.message)); b.on('open', () => b.send(JSON.stringify({ t: 'entrar', cod: m.cod, v }))); b.on('message', (q, bb) => { if (bb) { clearTimeout(plazo); if (q.subarray(1).toString() !== 'bienvenida' || q[0] !== 0) return fin(1, 'FALLO mensaje alterado'); console.log('ok    mensajes en los dos sentidos'); a.close(); b.close(); return fin(0, `ok    todo en ${Date.now() - t0} ms`); } if (JSON.parse(q).t === 'dentro') b.send(Buffer.concat([Buffer.from([0]), Buffer.from('hola')])); });
  });
})();
