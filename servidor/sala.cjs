// Sala de encuentro del cooperativo. No sabe nada del juego: reúne a los jugadores por código y pasa mensajes entre ellos y su anfitrión.
// La misma pieza corre en tres sitios: dentro de la aplicación (red local), en un alojamiento público (partidas por internet) y en las pruebas.
const http = require('node:http'), { WebSocketServer } = require('ws'), { randomInt } = require('node:crypto');
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX = 8, SALAS = 400, PESO = 1 << 20;
const codigo = (S) => { for (;;) { let c = ''; for (let i = 0; i < 5; i++) c += LETRAS[randomInt(LETRAS.length)]; if (!S.has(c)) return c; } };

/**
 * Marcador del reto semanal: GET /marcas?s=semana&id=yo da las diez primeras y mi puesto; POST además apunta una marca {s, id, n, p, h}.
 * Todo en memoria y solo la semana en curso y las vecinas (por los relojes): cada juego reenvía la suya al abrirlo, así que un reinicio se rehace solo.
 */
const TOPE = 25000, FILAS = 2000, limpia = (t) => String(t ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16), esId = (t) => /^[0-9a-f]{16}$/.test(t);
function marcador(q, r, marcas, envios) {
  const da = (c, o) => { r.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); }, u = new URL(q.url, 'http://x'), ahora = Math.floor((Date.now() / 864e5 + 3) / 7), vale = (s) => Number.isInteger(s) && Math.abs(s - ahora) <= 1;
  const lista = () => { const s = +u.searchParams.get('s'), id = String(u.searchParams.get('id') || ''); if (!vale(s)) return da(400, { error: 'semana' }); const L = [...(marcas.get(s) || new Map()).entries()].sort((a, b) => b[1].p - a[1].p || a[1].t - b[1].t), k = esId(id) ? L.findIndex((x) => x[0] === id) : -1, f = (i) => ({ i: i + 1, n: L[i][1].n, p: L[i][1].p, h: L[i][1].h, ...(i === k ? { yo: 1 } : {}) }), S = L.slice(0, 10).map((x, i) => f(i)); if (k >= 10) S.push(f(k)); da(200, { N: L.length, yo: k + 1, L: S }); };
  if (q.method === 'GET') return lista(); if (q.method !== 'POST') return da(405, { error: 'metodo' });
  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim(), n = (envios.get(ip) || 0) + 1; envios.set(ip, n); if (n > 20) return da(429, { error: 'espera' });
  let t = '', fin = false; q.setEncoding('utf8'); q.on('error', () => {}); q.on('data', (d) => { if (fin) return; t += d; if (t.length > 600) { fin = true; da(413, { error: 'largo' }); q.destroy(); } });
  q.on('end', () => {
    if (fin) return; let m; try { m = JSON.parse(t); } catch { return da(400, { error: 'datos' }); } const nom = limpia(m?.n); if (!m || !vale(m.s) || !esId(String(m.id)) || !nom || !Number.isInteger(m.p) || m.p < 1 || m.p > TOPE || !Number.isInteger(m.h) || m.h < 0 || m.h > 10 || (m.h < 10 && m.p > m.h * 1000 + 9000)) return da(400, { error: 'datos' });
    for (const s of marcas.keys()) if (!vale(s)) marcas.delete(s); const T = marcas.get(m.s) || new Map(); marcas.set(m.s, T); const v = T.get(m.id); if (!v || m.p > v.p) T.set(m.id, { n: nom, p: m.p, h: m.h, t: Date.now() }); else v.n = nom; if (T.size > FILAS) { let b = null; for (const [k, x] of T) if (!b || x.p < b[1].p) b = [k, x]; T.delete(b[0]); } lista();
  });
}
/** `local`: sala propia de un equipo, donde se entra sin código si solo hay una partida. */
function abre(port = 0, host, local = false) {
  const salas = new Map(), intentos = new Map();
  const marcas = new Map(), envios = new Map();
  const mapas = local ? null : require('./mapas.cjs')();
  const web = http.createServer((q, r) => { if (mapas && /^\/mapas\//.test(q.url)) return mapas(q, r); if (/^\/marcas\b/.test(q.url)) return marcador(q, r, marcas, envios); r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' }); r.end(`Horda Cero: sala de encuentro. Partidas abiertas: ${salas.size}`); });
  const wss = new WebSocketServer({ server: web, maxPayload: PESO, perMessageDeflate: false }), di = (w, o) => { if (w && w.readyState === 1) w.send(JSON.stringify(o)); };
  const echa = (w, por) => { di(w, { t: 'no', por }); w.close(); };
  // freno a quien prueba códigos al azar: 30 intentos fallidos por minuto y dirección
  const reloj = setInterval(() => { intentos.clear(); envios.clear(); }, 60000), latido = setInterval(() => { for (const w of wss.clients) { if (w.mudo) { w.terminate(); continue; } w.mudo = true; w.ping(); } }, 25000);
  wss.on('connection', (w, q) => {
    const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim(); w.on('pong', () => { w.mudo = false; }); w.on('error', () => {}); w.cuota = 0; w.desde = Date.now(); const plazo = setTimeout(() => { if (!w.sala) w.close(); }, 15000);
    w.on('message', (d, bin) => {
      w.mudo = false; const S = w.sala;
      if (bin) { // [destino, …datos]; 255 = todos. Al llegar, el primer byte dice quién lo envía
        if (!S || d.length < 1) return; const a = d[0]; d[0] = w.n; const va = (v) => { if (v && v !== w && v.readyState === 1 && v.bufferedAmount < 4 * PESO) v.send(d, { binary: true }); };
        if (w.n) va(S.p[0]); else if (a === 255) S.p.forEach((v, i) => i && va(v)); else va(S.p[a]); return;
      }
      let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
      if (!S) {
        if (m.t === 'crear') { if (salas.size >= SALAS) return echa(w, 'lleno'); const cod = codigo(salas), s = { cod, v: String(m.v || '').slice(0, 20), p: [w], max: Math.min(MAX, Math.max(2, m.max | 0 || MAX)), cerrada: false }; salas.set(cod, s); w.sala = s; w.n = 0; di(w, { t: 'sala', cod }); }
        else if (m.t === 'entrar') {
          const n = intentos.get(ip) || 0; if (n > 30) return echa(w, 'espera'); const cod = String(m.cod || '').toUpperCase().trim(), s = local && cod === 'LOCAL' && salas.size === 1 ? [...salas.values()][0] : salas.get(cod); if (!s) { intentos.set(ip, n + 1); return echa(w, 'codigo'); } if (s.v !== String(m.v || '')) return echa(w, 'version'); if (s.cerrada) return echa(w, 'cerrada');
          let i = 1; while (s.p[i]) i++; if (i >= s.max) return echa(w, 'llena'); s.p[i] = w; w.sala = s; w.n = i; di(w, { t: 'dentro', n: i }); di(s.p[0], { t: 'llega', n: i });
        } else w.close(); if (w.sala) clearTimeout(plazo); return;
      }
      if (m.t === 'a') { if (w.n) di(S.p[0], { t: 'a', n: w.n, d: m.d }); else di(S.p[m.n | 0], { t: 'a', n: 0, d: m.d }); } // señales para conectar directamente
      else if (!w.n && m.t === 'echa') { const v = S.p[m.n | 0]; if (v && m.n) echa(v, 'expulsado'); }
      else if (!w.n && m.t === 'cierra') S.cerrada = !!m.si;
    });
    w.on('close', () => { clearTimeout(plazo); const S = w.sala; if (!S) return; if (!w.n) { salas.delete(S.cod); S.p.forEach((v, i) => { if (i && v) echa(v, 'fin'); }); } else if (S.p[w.n] === w) { S.p[w.n] = null; di(S.p[0], { t: 'sale', n: w.n }); } });
  });
  return new Promise((ok, mal) => { web.once('error', mal); web.listen(port, host, () => ok({ port: web.address().port, salas, cierra: () => new Promise((r) => { clearInterval(reloj); clearInterval(latido); mapas?.cierra(); for (const w of wss.clients) w.terminate(); wss.close(); web.close(() => r()); }) })); });
}
module.exports = { abre, MAX };
if (require.main === module) abre(+process.env.PORT || 27315).then((s) => console.log('Sala de encuentro en el puerto', s.port));
