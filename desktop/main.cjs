// Aplicación de escritorio: una ventana con el juego, las partidas guardadas en disco y, si haces de anfitrión en red local, la sala de encuentro.
const { app, BrowserWindow, protocol, net, ipcMain, shell, session } = require('electron'), path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { pathToFileURL } = require('node:url');
const RAIZ = path.join(__dirname, '..', 'dist'), PUERTO = 27315, CASA = 'horda://juego', PRUEBA = process.env.HORDA_PRUEBA;
const steam = require('./steam.cjs'); if (PRUEBA) app.setPath('userData', PRUEBA);
// la tarjeta gráfica buena en los portátiles con dos, y sin frenos cuando la ventana queda detrás (el anfitrión no puede pararse)
for (const s of ['force_high_performance_gpu', 'ignore-gpu-blocklist', 'disable-renderer-backgrounding', 'disable-background-timer-throttling']) app.commandLine.appendSwitch(s); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'horda', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!steam.arranca(app, PRUEBA && process.env.HORDA_STEAM_LIB ? require(process.env.HORDA_STEAM_LIB) : null) || (!PRUEBA && !app.requestSingleInstanceLock())) app.quit();

let win, sala = null, fuera = false;
const carpeta = () => { const d = path.join(app.getPath('userData'), 'partidas'); fs.mkdirSync(d, { recursive: true }); return d; }, ficha = (k) => { if (!/^[a-z0-9-]{1,60}$/.test(k)) throw new Error('nombre no válido'); return path.join(carpeta(), k + '.json'); };
const mio = (e) => e.senderFrame?.url.startsWith(CASA); // solo la página del juego puede pedir cosas
const pide = (n, f) => ipcMain.handle(n, (e, ...a) => { if (!mio(e)) throw new Error('no permitido'); return f(...a); });
// lectura directa al arrancar; si el archivo quedó a medias por un apagón, vale la copia anterior
ipcMain.on('lee', (e, k) => { let r = null; if (mio(e)) for (const x of ['', '.copia']) try { const t = fs.readFileSync(ficha(k) + x, 'utf8'); JSON.parse(t); r = t; break; } catch { /* se prueba la siguiente */ } e.returnValue = r; });
pide('guarda', (k, t) => { const f = ficha(k); if (typeof t !== 'string' || t.length > 5e7) return false; fs.writeFileSync(f + '.nueva', t); if (fs.existsSync(f)) fs.renameSync(f, f + '.copia'); fs.renameSync(f + '.nueva', f); return true; });
pide('borra', (k) => { for (const x of ['', '.copia']) fs.rmSync(ficha(k) + x, { force: true }); });
pide('pantalla', (si) => { win.setFullScreen(si ?? !win.isFullScreen()); return win.isFullScreen(); });
pide('salir', () => app.quit());
pide('carpeta', () => shell.openPath(carpeta()));
pide('sala', async (si) => {
  if (!si) { const s = sala; sala = null; await s?.cierra(); return null; } if (!sala) { const { abre } = require('../servidor/sala.cjs'); try { sala = await abre(PUERTO, '0.0.0.0', true); } catch { sala = await abre(0, '0.0.0.0', true); } }
  const ip = Object.values(os.networkInterfaces()).flat().filter((q) => q.family === 'IPv4' && !q.internal && !q.address.startsWith('169.254.')).map((q) => q.address); return { port: sala.port, ip, fijo: PUERTO };
});

function ventana() {
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 1100, minHeight: 640, backgroundColor: '#0b0d0c', title: 'Horda Cero', show: false, autoHideMenuBar: true, fullscreen: !PRUEBA && !process.argv.includes('--ventana'), icon: path.join(__dirname, 'icono.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  win.removeMenu(); win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  // nada de navegar fuera ni abrir ventanas: los enlaces van al navegador
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(CASA)) e.preventDefault(); });
  win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && !fuera && !win.isDestroyed()) win.reload(); });
  // al cerrar: la ventana desaparece ya, la página guarda (segundo y medio como mucho) y se acaba, esté la tarjeta gráfica como esté
  const w = win; let suelta = false; w.on('close', (e) => { if (suelta) return; e.preventDefault(); if (fuera && !w.isVisible()) return; fuera = true; w.hide(); const fin = () => { if (suelta) return; suelta = true; vigila(); if (!w.isDestroyed()) w.destroy(); }; ipcMain.once('guardado', fin); setTimeout(fin, 1500); w.webContents.send('cierra'); });
  win.loadURL(CASA + '/index.html'); if (process.argv.includes('--comprueba')) comprueba();
}
/** Con la gráfica saturada, destruir la ventana espera a que acabe todo lo pendiente y el proceso principal se queda parado: un hilo aparte corta por lo sano para que el juego no siga vivo por detrás (y no estorbe a la versión nueva). */
function vigila() { const g = app.getAppMetrics().find((q) => q.type === 'GPU')?.pid; try { new (require('node:worker_threads').Worker)(`const mata = (p) => { try { process.kill(p, 'SIGKILL'); } catch { /* ya no está */ } }; ${g ? `setTimeout(() => mata(${g}), 1500);` : ''} setTimeout(() => mata(${process.pid}), 9000);`, { eval: true }).unref(); } catch { /* sin vigilante se cierra igual, solo que cuando la gráfica termine */ } }
/** Comprobación automática del instalador: abre el juego, espera al menú y sale con 0 si todo ha cargado. */
async function comprueba() {
  const mal = []; win.webContents.on('console-message', (e) => { if (e.level === 'error') mal.push(e.message); });
  for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 1000)); const e = await win.webContents.executeJavaScript('window.app && app.state').catch(() => null); if (e === 'menu') { console.log(`COMPROBADO: el menú carga en ${i + 1} s`, mal.slice(0, 3)); return app.exit(0); } } console.log('FALLO: no llega al menú', mal.slice(0, 8)); app.exit(1);
}
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' blob: data: ws: wss: https:";
app.whenReady().then(() => {
  protocol.handle('horda', async (q) => { const u = new URL(q.url), f = path.normalize(path.join(RAIZ, decodeURIComponent(u.pathname))); if (u.host !== 'juego' || !f.startsWith(RAIZ + path.sep) || !fs.existsSync(f)) return new Response('', { status: 404 }); const r = await net.fetch(pathToFileURL(f).toString()), h = new Headers(r.headers); if (f.endsWith('.html')) h.set('Content-Security-Policy', CSP); return new Response(r.body, { status: r.status, headers: h }); });
  // lo que se graba en la Película va solo a Vídeos › Horda Cero, sin preguntar dónde
  session.defaultSession.on('will-download', (_, it, wc) => { const n = path.basename(it.getFilename()).replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(-120); if (!wc?.getURL().startsWith(CASA) || !/\.(webm|mp4)$/i.test(n)) return it.cancel(); let d = PRUEBA; try { d ||= app.getPath('videos'); } catch { d = app.getPath('userData'); } d = path.join(d, 'Horda Cero'); fs.mkdirSync(d, { recursive: true }); it.setSavePath(path.join(d, n)); });
  session.defaultSession.setPermissionRequestHandler((_, p, ok) => ok(p === 'fullscreen' || p === 'pointerLock'));
  ventana(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) { fuera = false; ventana(); } });
  steam.conecta({ pide, manda: (k, v) => { if (win && !win.isDestroyed()) win.webContents.send(k, v); }, trae: () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); } } });
  require('./actualiza.cjs')({ steam: !!steam.numero(), avisa: (E) => { if (win && !win.isDestroyed()) win.webContents.send('version', E); }, mio, cierra: () => { fuera = true; } });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
