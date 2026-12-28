// El marcador del reto semanal: apunta, ordena, no se deja engañar con datos raros y frena a quien insiste. Sin navegador.
const { abre } = require('../servidor/sala.cjs'), ok = (v, t) => { console.log(v ? 'ok  ' : 'MAL ', t); if (!v) process.exitCode = 1; };
(async () => {
  const s = await abre(0, '127.0.0.1'), u = `http://127.0.0.1:${s.port}/marcas`, w = Math.floor((Date.now() / 864e5 + 3) / 7), id = (n) => n.toString(16).padStart(16, '0'), ip = (n) => ({ 'x-forwarded-for': `10.0.0.${n}` });
  const pon = (n, o, k = n) => fetch(`${u}?s=${w}&id=${id(n)}`, { method: 'POST', headers: ip(k), body: JSON.stringify({ s: w, id: id(n), n: 'J' + n, p: n * 100, h: 9, ...o }) });
  for (let i = 1; i <= 14; i++) await pon(i); let r = await (await fetch(`${u}?s=${w}&id=${id(2)}`)).json(); ok(r.N === 14 && r.L[0].n === 'J14' && r.L.length === 11 && r.yo === 13 && r.L[10].yo === 1, 'diez primeras y mi puesto');
  await pon(2, { p: 5000 }); await pon(2, { p: 10 }); r = await (await fetch(`${u}?s=${w}&id=${id(2)}`)).json(); ok(r.yo === 1 && r.L[0].p === 5000 && r.N === 14, 'se queda con la mejor marca');
  ok(!JSON.stringify(r).includes(id(2)), 'no enseña el identificador de nadie');
  await pon(20, { n: '<img src=x onerror=1>\u0007\u202e  hola' }); r = await (await fetch(`${u}?s=${w}&id=${id(20)}`)).json(); ok(!/[<>\u0007\u202e]/.test(r.L.map((q) => q.n).join('')), 'limpia los nombres');
  for (const [t, o] of [['puntos imposibles', { p: 1e6 }], ['puntos que no cuadran con la horda', { p: 20000, h: 1 }], ['semana pasada de fecha', { s: w - 5 }], ['identificador raro', { id: '__proto__' }], ['sin nombre', { n: '  ' }], ['puntos con texto', { p: '9' }]]) ok((await pon(30, o, 31)).status === 400, 'rechaza ' + t);
  ok((await fetch(u + `?s=${w}`, { method: 'POST', body: 'no es json', headers: ip(40) })).status === 400, 'rechaza lo que no es JSON'); let c = 0; for (let i = 0; i < 24; i++) c = (await pon(50, {})).status; ok(c === 429, 'frena a quien insiste'); ok((await (await fetch(`http://127.0.0.1:${s.port}/`)).text()).includes('sala de encuentro'), 'la portada de la sala sigue igual'); await s.cierra();
})();
