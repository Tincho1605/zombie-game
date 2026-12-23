// Lo único que el juego puede pedirle al ordenador.
const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('escritorio', {
  lee: (k) => r.sendSync('lee', k), guarda: (k, t) => r.invoke('guarda', k, t), borra: (k) => r.invoke('borra', k), pantalla: (si) => r.invoke('pantalla', si), salir: () => r.invoke('salir'), carpeta: () => r.invoke('carpeta'), sala: (si) => r.invoke('sala', si), nueva: (f) => r.on('nueva', (_, v) => f(v)),
});
