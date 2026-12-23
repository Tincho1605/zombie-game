// Canal entre los jugadores. Empieza pasando por la sala de encuentro y, si las dos redes lo permiten, abre una vía directa con menos espera.
// El anfitrión es siempre el puesto 0; un invitado solo habla con él. Cada mensaje es texto JSON con un primer byte: a quién va o de quién viene.
const E = new TextEncoder(), D = new TextDecoder(), TROZO = 200000, HIELO = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export const MOTIVOS = { codigo: 'No hay ninguna partida con ese código', version: 'Tenéis versiones distintas del juego', cerrada: 'Esa partida ya no admite a nadie más', llena: 'La partida está completa', lleno: 'El servidor está lleno. Prueba en un rato', espera: 'Demasiados intentos seguidos. Espera un minuto', expulsado: 'El anfitrión te ha sacado de la partida', fin: 'El anfitrión ha cerrado la partida', red: 'No se ha podido conectar', corte: 'Se ha perdido la conexión' };
export class Canal {
  /** oye: { llega(n), sale(n), dato(n, objeto), fin(motivo) } */
  constructor(oye) { this.oye = oye; this.n = -1; this.via = new Map(); this.medio = new Map(); this.nT = 0; this.directo = true; }
  get anfitrion() { return this.n === 0; }
  /** Abre una sala (sin código) o entra en la que lo tenga. Devuelve el código. */
  conecta(url, v, cod) {
    return new Promise((ok, mal) => {
      let w, listo = false; const no = (por) => { if (listo) return; listo = true; clearTimeout(t); try { w?.close(); } catch { /* ya cerrado */ } mal(new Error(por)); }, t = setTimeout(() => no('red'), 20000); try { w = this.ws = new WebSocket(url); } catch { return no('red'); }
      w.binaryType = 'arraybuffer'; w.onopen = () => w.send(JSON.stringify(cod ? { t: 'entrar', cod, v } : { t: 'crear', v, max: 8 })); w.onerror = () => no('red');
      w.onclose = () => { no('red'); if (!this.fuera && listo) this.corte('corte'); };
      w.onmessage = (e) => {
        if (typeof e.data !== 'string') return this.llegaDato(new Uint8Array(e.data)); const m = JSON.parse(e.data);
        if (m.t === 'sala' || m.t === 'dentro') { listo = true; clearTimeout(t); this.n = m.n || 0; this.cod = m.cod || cod; this.late = setInterval(() => { if (w.readyState === 1) w.send('{"t":"vivo"}'); }, 60000); ok(this.cod); }
        else if (m.t === 'no') { if (!listo) return no(m.por); this.corte(m.por); } else if (m.t === 'llega') { this.oye.llega?.(m.n); if (this.directo) this.ofrece(m.n); } else if (m.t === 'sale') { this.suelta(m.n); this.oye.sale?.(m.n); } else if (m.t === 'a') this.senal(m.n, m.d);
      };
    });
  }
  /** Se ha caído la sala. Si la vía directa sigue en pie, la partida continúa por ella. */
  corte(por) { if (this.fuera) return; if (por !== 'expulsado' && [...this.via.values()].some((q) => q.dc?.readyState === 'open')) { this.sinSala = por; return; } this.cierra(); this.oye.fin?.(por); }
  // ---------- enviar y recibir ----------
  manda(a, o) {
    const t = JSON.stringify(o); if (t.length > TROZO) { const id = ++this.nT, n = Math.ceil(t.length / TROZO); for (let i = 0; i < n; i++) this.manda(a, { k: '…', id, i, n, s: t.slice(i * TROZO, (i + 1) * TROZO) }); return; }
    const b = E.encode('.' + t); if (!this.anfitrion) return this.envia(0, b, false); if (a !== 255) return this.envia(a, b, true); let algun = false; for (const q of this.via.values()) if (q.dc?.readyState === 'open') algun = true;
    if (!algun) { b[0] = 255; if (this.ws?.readyState === 1) this.ws.send(b); } else for (const n of this.dentro) this.envia(n, b.slice(), true);
  }
  envia(n, b) { b[0] = n; const v = this.via.get(n)?.dc; if (v?.readyState === 'open' && b.length < 60000) v.send(b); else if (this.ws?.readyState === 1) this.ws.send(b); }
  /** Puestos ocupados; lo mantiene quien usa el canal. */
  dentro = new Set();
  llegaDato(b, n = b[0]) {
    let o; try { o = JSON.parse(D.decode(b.subarray(1))); } catch { return; } if (o?.k === '…') { const c = n + ':' + o.id, L = this.medio.get(c) || []; if (o.n > 200) return; L[o.i] = o.s; this.medio.set(c, L); let hay = 0; for (const q of L) if (q !== undefined) hay++; if (hay < o.n) return; this.medio.delete(c); try { o = JSON.parse(L.join('')); } catch { return; } } if (o && typeof o === 'object') this.oye.dato?.(n, o);
  }
  // ---------- vía directa ----------
  par(n) { if (!globalThis.RTCPeerConnection) return null; const q = { cola: [] }; q.pc = new RTCPeerConnection(HIELO); q.pc.onicecandidate = (e) => { if (e.candidate) this.di(n, { c: e.candidate.toJSON() }); }; q.pc.onconnectionstatechange = () => { if (/failed|closed/.test(q.pc.connectionState)) this.cae(n); }; this.via.set(n, q); return q; }
  di(n, d) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'a', n, d })); }
  monta(n, dc) { const q = this.via.get(n); q.dc = dc; dc.binaryType = 'arraybuffer'; dc.onmessage = (e) => this.llegaDato(new Uint8Array(e.data), n); dc.onclose = () => this.cae(n); }
  cae(n) { if (!this.via.has(n)) return; this.suelta(n); if (!this.sinSala || this.fuera) return; if (this.anfitrion) this.oye.sale?.(n); else { const por = this.sinSala; this.cierra(); this.oye.fin?.(por); } }
  suelta(n) { const q = this.via.get(n); if (!q) return; this.via.delete(n); try { q.dc?.close(); q.pc.close(); } catch { /* ya cerrado */ } }
  async ofrece(n) { try { const q = this.par(n); if (!q) return; this.monta(n, q.pc.createDataChannel('juego')); await q.pc.setLocalDescription(await q.pc.createOffer()); this.di(n, { s: q.pc.localDescription.toJSON() }); } catch { this.suelta(n); } }
  async senal(n, d) {
    try {
      let q = this.via.get(n); if (d.s?.type === 'offer' && !this.anfitrion) { q = this.par(n); if (!q) return; q.pc.ondatachannel = (e) => this.monta(n, e.channel); } if (!q) return;
      if (d.s) { await q.pc.setRemoteDescription(d.s); q.lista = true; for (const c of q.cola.splice(0)) await q.pc.addIceCandidate(c); if (d.s.type === 'offer') { await q.pc.setLocalDescription(await q.pc.createAnswer()); this.di(n, { s: q.pc.localDescription.toJSON() }); } }
      if (d.c) { if (q.lista) await q.pc.addIceCandidate(d.c); else q.cola.push(d.c); }
    } catch { this.suelta(n); }
  }
  echa(n) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'echa', n })); this.suelta(n); }
  cierra() { this.fuera = true; clearInterval(this.late); for (const n of [...this.via.keys()]) this.suelta(n); try { this.ws?.close(); } catch { /* ya cerrado */ } }
}
