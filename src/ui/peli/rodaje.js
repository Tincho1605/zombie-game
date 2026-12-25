// Rodar: junta la imagen del juego, el visor y el sonido en un archivo de vídeo, y guarda las tomas en el equipo.
const TIPOS = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const formato = () => (typeof MediaRecorder === 'undefined' ? null : TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) || null), ext = (t) => (/mp4/.test(t) ? 'mp4' : 'webm');
/** El grabador del navegador no apunta cuánto dura un WebM, y sin eso no se puede adelantar ni atrasar: se lo escribe en la cabecera. */
export async function dura(b, seg) {
  if (!/webm/.test(b.type)) return b; const h = new Uint8Array(await b.slice(0, 512).arrayBuffer()); let i = 0; while (i < h.length - 8 && !(h[i] === 0x15 && h[i + 1] === 0x49 && h[i + 2] === 0xa9 && h[i + 3] === 0x66)) i++; if (i >= h.length - 8) return b;
  const p = i + 4, n = Math.clz32(h[p]) - 23; if (n > 8) return b; let L = h[p] & (255 >> n); for (let k = 1; k < n; k++) L = L * 256 + h[p + k]; const fin = p + n + L; if (fin > h.length) return b; for (let k = p + n; k < fin - 1; k++) if (h[k] === 0x44 && h[k + 1] === 0x89) return b;
  const T = new DataView(new ArrayBuffer(11)); T.setUint16(0, 0x4489); T.setUint8(2, 0x88); T.setFloat64(3, seg * 1000); const M = L + 11; return new Blob([h.slice(0, p), new Uint8Array([0x10 | (M >> 24), (M >> 16) & 255, (M >> 8) & 255, M & 255]), h.slice(p + n, fin), T.buffer, b.slice(fin)], { type: b.type });
}
/** Graba un lienzo con sonido. son: nodo de audio del que se toma la pista. Devuelve { para() → Promise<Blob> }. */
export function graba(cv, son, { fps = 30, mbps } = {}) {
  const t = formato(); if (!t || !cv.captureStream) return null; const S = cv.captureStream(fps); let d = null; if (son) { d = son.context.createMediaStreamDestination(); son.connect(d); d.stream.getAudioTracks().forEach((q) => S.addTrack(q)); } const L = [], r = new MediaRecorder(S, { mimeType: t, videoBitsPerSecond: (mbps || Math.max(6, cv.width * cv.height * fps * 0.16 / 1e6)) * 1e6, audioBitsPerSecond: 192e3 }); r.ondataavailable = (e) => { if (e.data.size) L.push(e.data); }; const t0 = performance.now(); r.start(1000);
  return { tipo: t, para: () => new Promise((si) => { r.onstop = () => { if (d) try { son.disconnect(d); } catch { /* ya estaba suelto */ } S.getTracks().forEach((q) => q.stop()); si(dura(new Blob(L, { type: t.split(';')[0] }), (performance.now() - t0) / 1000)); }; if (r.state === 'inactive') r.onstop(); else r.stop(); }) };
}
/** Almacén de tomas: en la base de datos del navegador o, si no deja, en memoria. */
export const almacen = {
  m: new Map(), async db() { if (this.d !== undefined) return this.d; this.d = await new Promise((si) => { try { const q = indexedDB.open('hc-peli', 1); q.onupgradeneeded = () => q.result.createObjectStore('tomas', { keyPath: 'id' }); q.onsuccess = () => si(q.result); q.onerror = q.onblocked = () => si(null); setTimeout(() => si(null), 2500); } catch { si(null); } }); return this.d; },
  async op(modo, f) { const d = await this.db(); if (!d) return null; return new Promise((si) => { try { const t = d.transaction('tomas', modo), q = f(t.objectStore('tomas')); t.oncomplete = () => si({ v: q?.result }); t.onerror = t.onabort = () => si(null); } catch { si(null); } }); },
  async pon(t) { this.m.set(t.id, t); return !!(await this.op('readwrite', (s) => s.put(t))); }, async quita(id) { this.m.delete(id); await this.op('readwrite', (s) => s.delete(id)); },
  async todas() { const r = await this.op('readonly', (s) => s.getAll()); for (const t of r?.v || []) if (!this.m.has(t.id)) this.m.set(t.id, t); return [...this.m.values()].sort((a, b) => b.id - a.id); },
};
/** Guarda un archivo en el equipo de quien juega. */
export function baja(blob, nombre) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = nombre.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'pelicula'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

export class Rodaje {
  constructor(app, casco) { this.app = app; this.casco = casco; this.on = false; this.t = 0; }
  async cuenta() { return (await almacen.todas()).length; }
  empieza(o = {}) {
    if (this.on) return false; this.app.stage.render(); const gl = this.app.stage.r.domElement, k = Math.min(1, 1920 / gl.width, 1080 / gl.height), cv = this.cv = document.createElement('canvas'); cv.width = Math.round(gl.width * k / 2) * 2; cv.height = Math.round(gl.height * k / 2) * 2; this.x = cv.getContext('2d', { alpha: false }); this.app.audio.unlock(); this.r = graba(cv, this.app.audio.master || null); if (!this.r) return false; this.o = o; this.on = true; this.t = 0; this.t0 = performance.now(); this.cortes = []; this.minis = []; this.sig = 0.6; this.mini = null; this.cuadro(); return true;
  }
  /** Apunta dónde empieza cada plano, para poder partir la toma por ahí al montar. */
  plano(n) { if (this.on && this.t > 0.3) { this.cortes.push([+this.t.toFixed(2), n]); this.sig = this.t + 0.7; } }
  cuadro() { if (!this.on) return; this.t = (performance.now() - this.t0) / 1000; const { x, cv } = this; x.drawImage(this.app.stage.r.domElement, 0, 0, cv.width, cv.height); x.drawImage(this.casco, 0, 0, cv.width, cv.height); if (this.t > this.sig) { this.sig = this.t + 4; const f = this.foto(); this.minis.push([this.t, f]); if (!this.mini || (this.o.pelicula && this.minis.length === 2)) this.mini = f; } }
  foto() { const c = document.createElement('canvas'); c.width = 256; c.height = 144; c.getContext('2d').drawImage(this.cv, 0, 0, 256, 144); return c.toDataURL('image/jpeg', 0.75); }
  async para() {
    if (!this.on) return null; this.on = false; const dur = this.t = (performance.now() - this.t0) / 1000, mini = this.mini || this.foto(), { o, r, minis, cortes } = this, [n, b] = await Promise.all([this.cuenta(), r.para()]), t = { id: Date.now(), titulo: o.pelicula ? o.titulo : `${o.titulo || 'Toma'} ${n + 1}`, pelicula: !!o.pelicula, dur, mini, minis, cortes, blob: b, tipo: b.type }; if (dur < 0.4 || !b.size) return null; await almacen.pon(t); this.app.peli?.marca(n + 1); return t;
  }
}
