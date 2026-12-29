// Lo único que el juego puede pedirle al ordenador.
const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  lee: (k) => r.sendSync('lee', k), guarda: (k, t) => r.invoke('guarda', k, t), borra: (k) => r.invoke('borra', k), pantalla: (si) => r.invoke('pantalla', si), salir: () => r.invoke('salir'), carpeta: () => r.invoke('carpeta'), sala: (si) => r.invoke('sala', si),
  // al cerrar la ventana: la página guarda y avisa de que ya está
  alCerrar: (f) => r.on('cierra', () => { try { f(); } finally { r.send('guardado'); } }),
  // Steam: quién juega (nada si no se abrió desde allí), logros, sala con invitaciones y tienda
  steam: () => r.invoke('steam'), logro: (id) => r.invoke('steam-logro', id), invita: (cod, abre) => r.invoke('steam-sala', cod, abre), tienda: (id) => r.invoke('steam-tienda', id), alInvitar: (f) => r.on('steam-invitan', (_, c) => f(c)),
  // versiones nuevas: estado, instalar ya, volver a buscar y la página de descarga
  version: (f) => { r.on('version', (_, v) => f(v)); r.invoke('act-version').then(f); }, instala: () => r.invoke('act-instala'), busca: () => r.invoke('act-busca'), pagina: () => r.invoke('act-pagina'),
});
