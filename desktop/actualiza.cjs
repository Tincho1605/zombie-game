// Versiones nuevas: se buscan al abrir, se bajan solas enseñando cuánto falta y se instalan con un botón, al cerrar el juego o, si quedó pendiente, al abrirlo la vez siguiente.
const { app, ipcMain, shell } = require('electron'), fs = require('node:fs'), path = require('node:path');
const PAGINA = 'https://github.com/tincho1605/zombie-game/releases/latest', CADA = 2 * 3600e3;
/** `avisa` manda el estado a la página; `mio` dice si quien pide es la página del juego; `cierra` deja que la ventana se vaya. */
module.exports = ({ avisa, mio, cierra, steam }) => {
  const casa = app.getPath('userData'), diario = path.join(casa, 'actualizaciones.log'), memo = path.join(casa, 'actualizaciones.json'), E = { v: app.getVersion(), fase: steam ? 'steam' : 'nada' };
  const lee = () => { try { return JSON.parse(fs.readFileSync(memo, 'utf8')); } catch { return {}; } };
  const apunta = (n, t) => { try { if (fs.existsSync(diario) && fs.statSync(diario).size > 3e5) fs.renameSync(diario, diario + '.1'); fs.appendFileSync(diario, `${new Date().toISOString()} ${n} ${t instanceof Error ? t.stack : t}\n`); } catch { /* sin diario se actualiza igual */ } };
  const pon = (o) => { Object.assign(E, o); avisa(E); }; let U = null, bajando = false, ultima = 0;
  apunta('abre', `${E.v} ${process.platform}${app.isPackaged ? '' : ' (sin empaquetar)'}`);
  /** Instala y vuelve a abrir. Si la misma versión ya falló dos veces, no insiste: ofrece bajarla a mano. */
  const instala = () => { if (E.fase !== 'lista') return false; const m = lee(), n = m.v === E.nueva ? (m.n || 0) + 1 : 1; try { fs.writeFileSync(memo, JSON.stringify({ v: E.nueva, n })); } catch { /* solo sirve para contar intentos */ } apunta('instala', `${E.nueva}, intento ${n}`); pon({ fase: 'pone' }); setTimeout(() => { cierra(); U.quitAndInstall(true, true); }, 400); return true; };
  const busca = async () => {
    if (!U || bajando || E.fase === 'lista' || E.fase === 'pone') return E; ultima = Date.now(); pon({ fase: 'mira', error: '' });
    try { const r = await U.checkForUpdates(); if (!r?.isUpdateAvailable) pon({ fase: 'dia' }); else if (process.platform === 'darwin') pon({ fase: 'mano', nueva: r.updateInfo.version }); } catch (e) { apunta('error', e); pon({ fase: 'red', error: String(e.message || e).slice(0, 200) }); } return E;
  };
  for (const [n, f] of [['version', () => E], ['instala', instala], ['busca', busca], ['pagina', () => shell.openExternal(PAGINA)]]) ipcMain.handle('act-' + n, (e) => { if (!mio(e)) throw new Error('no permitido'); return f(); });
  if (steam || !app.isPackaged || process.env.HORDA_PRUEBA) return { busca, E };
  try {
    U = require('electron-updater').autoUpdater; U.logger = { info: (t) => apunta('info', t), warn: (t) => apunta('aviso', t), error: (t) => apunta('error', t), debug: () => {} }; U.autoDownload = process.platform !== 'darwin'; U.autoInstallOnAppQuit = true;
    U.on('update-available', (i) => { bajando = U.autoDownload; pon({ fase: bajando ? 'baja' : 'mano', nueva: i.version, pct: 0, mb: 0, de: 0 }); });
    U.on('download-progress', (p) => pon({ fase: 'baja', pct: p.percent, mb: p.transferred / 1e6, de: p.total / 1e6 }));
    // bajada en otra ocasión y sin instalar: esta vez se pone nada más abrir, con unos segundos para decir que no
    U.on('update-downloaded', (i) => { const de_antes = bajando && !E.mb, m = lee(), mal = m.v === i.version && m.n >= 2; bajando = false; apunta('lista', `${i.version}${de_antes ? ' (de antes)' : ''}`); pon(mal ? { fase: 'mano', nueva: i.version } : { fase: 'lista', nueva: i.version, sola: de_antes }); });
    U.on('error', (e) => { bajando = false; apunta('error', e); if (E.fase === 'baja' || E.fase === 'pone') pon({ fase: 'mano', error: String(e.message || e).slice(0, 200) }); });
    busca(); setInterval(() => { if (Date.now() - ultima > CADA) busca(); }, 600e3).unref?.();
  } catch (e) { apunta('error', e); }
  return { busca, E };
};
