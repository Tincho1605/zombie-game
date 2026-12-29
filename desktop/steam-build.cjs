// Compilación para Steam: npx electron-builder --config desktop/steam-build.cjs --win dir   (o --linux dir). El número de la aplicación va en HORDA_APP.
// Es la misma aplicación sin instalador ni actualizador propio (de eso se encarga Steam) y con la biblioteca de Steam dentro.
const b = require('../package.json').build, app = +process.env.HORDA_APP || 480; // 480 es la aplicación de pruebas de Valve
const fuera = { win32: ['linux64', 'osx'], linux: ['win64', 'osx'], darwin: ['linux64', 'win64'] };
module.exports = {
  ...b, publish: null, directories: { ...b.directories, output: process.env.HORDA_DEMO === '1' ? 'steam/demo' : 'steam/completo' }, ...(process.env.HORDA_DEMO === '1' ? { appId: b.appId + '.demo', productName: b.productName + ' Demo' } : {}), extraMetadata: { steam: app },
  files: [...b.files.filter((f) => f !== '!node_modules/steamworks.js/**'), '!node_modules/electron-updater/**', ...(fuera[process.env.HORDA_SO || process.platform] || []).map((d) => `!node_modules/steamworks.js/dist/${d}/**`)],
  asarUnpack: ['node_modules/steamworks.js/**'], win: { ...b.win, target: 'dir' }, linux: { ...b.linux, target: 'dir' }, ...(b.mac ? { mac: { ...b.mac, target: 'dir' } } : {}),
};
