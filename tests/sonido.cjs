// El juego se oye: se mide la señal que sale de verdad, también después de un silencio antiguo, de apagarlo y de que el sistema lo pare.
const ok = (n, v) => console.log((v ? 'ok    ' : 'FALLO ') + n + (typeof v === 'string' ? ' · ' + v : ''));
(async () => {
  const p = await require('./navegador.cjs')({ width: 1280, height: 720 }), w = (t) => new Promise((r) => setTimeout(r, t));
  const pico = () => p.evaluate(async () => { const a = app.audio, c = a.c; if (!c) return 0; const x = window.AN ||= c.createAnalyser(), B = new Float32Array(x.fftSize = 2048); if (!window.ANc) { a.salida.connect(x); window.ANc = 1; } let m = 0; for (let i = 0; i < 45; i++) { x.getFloatTimeDomainData(B); for (const v of B) m = Math.max(m, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)); } return m; });
  const suena = async (n) => { const v = await pico(); ok(n, v > 0.004 && 'pico ' + v.toFixed(3)); }, arranca = async () => { await p.evaluate(() => { app.manual = true; app.stage.setQuality('low'); }); await p.mouse.click(4, 4); /* sin dibujar: aquí solo importa el sonido */ await p.waitForFunction(() => app.audio.loops && Object.keys(app.audio.loops).length === 5); await w(2500); };
  await arranca(); await suena('la música del menú se oye');
  await p.evaluate(() => { localStorage.setItem('hc-mute', '1'); localStorage.setItem('hc-vol', '{"master":null,"fx":1}'); }); await p.reload(); await p.waitForFunction('window.ready'); await arranca(); await suena('un silencio guardado por una versión antigua no deja mudo el juego'); ok('sin botón de más cuando hay sonido', await p.evaluate(() => !document.querySelector('.pie [data-a=son]')));
  await p.evaluate(() => app.audio.c.suspend()); await w(3500); await suena('si el sistema para el sonido, vuelve solo');
  await p.evaluate(() => app.hud.settings(() => app.hud.menu())); await p.click('[data-t=son]'); await w(700); ok('se apaga en Ajustes', (await pico()) < 1e-4 && await p.evaluate(() => document.querySelector('[data-t=son]').textContent === 'No'));
  await p.reload(); await p.waitForFunction('window.ready'); await arranca(); ok('sigue apagado al volver', (await pico()) < 1e-4); await p.waitForSelector('.pie [data-a=son]'); await p.click('.pie [data-a=son]'); await w(700); await suena('el menú deja encenderlo');
  await p.evaluate(() => { app.audio.setVol('master', 0); app.hud.menu(); }); await p.click('.pie [data-a=son]'); await w(700); await suena('y también si el volumen general estaba a cero');
  await p.evaluate(() => { app.playRapida(); }); await p.adv(2, 0.1); await w(2500); await suena('en la partida se oye'); ok('sin errores', !p.errs.length || !p.errs.filter((e) => !/404/.test(e)).length); await p.b.close();
})();
