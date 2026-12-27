// Grabar: junta la imagen del juego, los títulos y el sonido en un archivo de vídeo y lo guarda en el equipo.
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
/** Guarda un archivo en el equipo de quien juega. */
export function baja(blob, nombre) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = nombre.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'pelicula'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

/** Una toma: cada fotograma se copia ya con sus títulos encima, y al parar sale el archivo. */
export class Toma {
  constructor(app, velo) { this.app = app; this.velo = velo; app.stage.render(); const gl = app.stage.r.domElement, k = Math.min(1, 1920 / gl.width, 1080 / gl.height), cv = this.cv = document.createElement('canvas'); cv.width = Math.round(gl.width * k / 2) * 2; cv.height = Math.round(gl.height * k / 2) * 2; this.x = cv.getContext('2d', { alpha: false }); app.audio.unlock(); this.r = graba(cv, app.audio.master || null); this.t0 = performance.now(); this.cuadro(); }
  get t() { return (performance.now() - this.t0) / 1000; }
  cuadro() { const { x, cv } = this; x.drawImage(this.app.stage.r.domElement, 0, 0, cv.width, cv.height); x.drawImage(this.velo, 0, 0, cv.width, cv.height); }
  async para() { const dur = this.t, blob = await this.r.para(); return { blob, dur, ext: ext(blob.type) }; }
}
