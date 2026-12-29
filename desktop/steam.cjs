// Versión de Steam: logros, invitaciones y nombre de la cuenta. Solo existe en la compilación de Steam (package.json lleva «steam» con el número de la aplicación);
// en las demás, o si Steam no está abierto, el juego funciona igual y esto no hace nada. Las partidas viajan solas con Steam Cloud (la carpeta «partidas»; ver docs/STEAM.md).
const fs = require('node:fs'), path = require('node:path');
/** Número de la aplicación, o 0 si esta no es la versión de Steam. */
const numero = () => { try { return +JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).steam || +process.env.HORDA_STEAM || 0; } catch { return 0; } };
module.exports = {
  numero,
  /** Antes de crear la ventana. Devuelve falso si hay que cerrar porque Steam va a abrir el juego por su cuenta. */
  arranca(app, lib = null) {
    const id = numero(); if (!id) return true; try { this.S = lib || require('steamworks.js'); if (app.isPackaged && this.S.restartAppIfNecessary(id)) return false; this.c = this.S.init(id); this.S.electronEnableSteamOverlay(true); } catch (e) { this.c = null; this.error = String(e.message || e); } return true;
  },
  /** Las peticiones de la página. `pide` registra una; `manda` le envía algo; `trae` pone la ventana delante. */
  conecta({ pide, manda, trae }) {
    const c = this.c; let L = null; const lee = async (id) => { try { const l = await c.matchmaking.joinLobby(id), cod = l.getData('sala'); l.leave(); return cod || null; } catch { return null; } };
    pide('steam', async () => { if (!c) return null; const i = process.argv.indexOf('+connect_lobby'), id = i > 0 ? process.argv[i + 1] : ''; return { nombre: c.localplayer.getName(), idioma: c.apps.currentGameLanguage(), deck: c.utils.isSteamRunningOnSteamDeck(), sala: /^\d{5,25}$/.test(id) ? await lee(BigInt(id)) : null }; });
    pide('steam-logro', (id) => { if (!c || !/^[A-Z0-9_]{2,40}$/.test(id)) return false; return c.achievement.isActivated(id) || c.achievement.activate(id); });
    // la sala de Steam solo lleva el código de la nuestra: así un amigo entra desde su lista sin escribir nada
    pide('steam-sala', async (cod, invita) => { if (!c) return false; if (!cod) { L?.leave(); L = null; c.localplayer.setRichPresence('steam_player_group', null); return true; } if (!/^[A-Z0-9]{5}$/.test(cod)) return false; if (!L || L.getData('sala') !== cod) { L?.leave(); L = await c.matchmaking.createLobby(1, 8); L.setData('sala', cod); c.localplayer.setRichPresence('steam_player_group', cod); } if (invita) L.openInviteDialog(); return true; });
    pide('steam-tienda', (id) => { if (c) c.overlay.activateToStore(Number.isInteger(id) ? id : numero(), 0); return !!c; });
    if (c) c.callback.register(this.S.SteamCallback.GameLobbyJoinRequested, async (q) => { const cod = await lee(q.lobby_steam_id); trae(); if (cod) manda('steam-invitan', cod); });
  },
};
