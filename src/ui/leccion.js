// Lecciones: la primera vez que se puede hacer algo nuevo, una tarjeta pequeña lo enseña en vídeo con su gesto y dos a cuatro palabras. De una en una y sin parar la partida.
import { ESCENAS, ruta, dibujo, baja } from './tutorial.js'; import { svg } from './icons.js';
const hyp = Math.hypot, FICHA = Object.fromEntries(Object.values(ESCENAS).flat().map((q) => [q[0], q])), DURA = 13, PAUSA = 38;
/** Cuándo toca cada una en Horda e Historia. Las primeras tienen preferencia. a: aplicación, g: partida, S: escuadras elegidas, T: escuadras propias. */
const GUERRA = {
  piloto: ({ g }) => g.pilotos?.some((p) => p.f === 'espera' && p.t > 1), asalto: ({ g, T }) => g.camps.some((c) => c.zanja?.length && g.explored(c.x, c.z) && g.zan.size && cerca(T, c, 75)), excava: ({ T }) => T.some((s) => s.type === 'excava'), caza: ({ g }) => g.powers.caza <= 0 && g.wave >= 3 && tuyo(g, 'radio'), volante: ({ g, S }) => g.wave >= 2 && S.length === 1 && S[0].veh && !S[0].d.air && !S[0].d.unarmed && !S[0].d.npc,
  casas: ({ g }) => g.casas?.some((c) => c.est === 'mal'), suelo: ({ g }) => g.burrows.some((b) => b.t > 0), desactiva: ({ g, T }) => g.ieds.some((e) => e.seen && !e.dead && cerca(T, e, 45)),
  convoy: ({ g }) => g.stock < 48 && !g.convoy && g.convoyCd <= 0 && g.phase === 'war', obra: ({ a }) => ve(a, 3), trinchera: ({ a }) => ve(a, 2), alambre: ({ a }) => ve(a, 2),
  torreta: ({ a, g }) => (ve(a, 2) && g.wave >= 2) || (g.wave >= 3 && g.supply > 200), minas: ({ a, g }) => ve(a, 2) && g.wave >= 2, embarca: ({ T }) => T.some((s) => s.type === 'blackhawk'), apache: ({ T }) => T.some((s) => s.type === 'apache'), cohetes: ({ T }) => T.some((s) => s.type === 'mlrs' || s.type === 'paladin'),
  hunde: ({ g, S }) => S.some((s) => s.d.sapper && bocas(g).some((e) => hyp(e.x - s.x, e.z - s.z) < 40)), tunel: ({ g, T }) => bocas(g).some((e) => cerca(T, e, 36)), rescata: ({ g, T }) => g.hide.some((h) => !h.found && g.explored(h.x, h.z) && cerca(T, h, 70)),
  humo: ({ g, S }) => S.some((s) => !s.veh && s.smoke > 0 && s.foe && g.zeds.some((q) => q.bandit && !q.dead && hyp(q.x - s.x, q.z - s.z) < 34)), aprenden: ({ g }) => Object.values(g.memo || {}).some(Boolean), bombardeo: ({ g }) => tuyo(g, 'radio'), canonero: ({ g }) => tuyo(g, 'control'),
  mineros: ({ g }) => g.wave >= 2 && g.supply > 90 && g.deps.some((d) => d.seen && !g.canMine(d)) && g.deps.every((d) => d.state === 'free'), fabrica: ({ g }) => g.mats.acero >= 8 && g.tiene('lab'), solos: ({ S }) => S.length >= 3, sector: ({ g, S }) => g.wave >= 2 && S.some((s) => s.type === 'mg'),
  pausa: ({ g, S }) => g.wave >= 2 && S.some((s) => s.foe), muralla: ({ g }) => g.wave >= 3 && g.supply > 350, derrumba: ({ g, S }) => g.wave >= 3 && S.some((s) => s.d.arty), zoom: ({ L }) => L.t > 150,
};
const ve = (a, i) => a.hud.abierta && a.hud.ti === i, cerca = (T, o, r) => T.some((s) => hyp(s.x - o.x, s.z - o.z) < r), bocas = (g) => g.nets.filter((n) => !n.buried).flatMap((n) => n.ends).filter((e) => e.seen && !e.dead), tuyo = (g, id) => g.sectors.some((s) => s.id === id && s.own);
export class Lecciones {
  constructor(app) {
    this.app = app; this.cada = 0; const e = this.el = document.createElement('div'); e.id = 'leccion'; e.hidden = true; e.innerHTML = '<canvas width="640" height="360"></canvas><div><i></i><b></b></div><button data-a="cerrar" aria-label="Cerrar">' + svg('close') + '</button><button data-a="nunca">No enseñar más</button><u></u>'; { const d = document.querySelector('#der'); d.insertBefore(e, d.lastElementChild); } this.v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true }); this.c = e.querySelector('canvas').getContext('2d');
    e.addEventListener('pointerenter', () => { this.quieta = true; }); e.addEventListener('pointerleave', () => { this.quieta = false; }); e.addEventListener('click', (q) => { const a = q.target.closest('button')?.dataset.a; if (a === 'nunca') { app.save.lecOff = true; app.store(); } if (a) this.fuera(); });
  }
  empieza(g) { this.g = g; this.t = 0; this.espera = 20; this.fuera(); }
  update(g, dt) {
    if (g !== this.g) this.empieza(g); this.t += dt; const A = this.app, s = A.save;
    if (this.e) { if (!this.quieta) this.T += dt; this.el.lastChild.style.transform = `scaleX(${Math.max(0, 1 - this.T / DURA)})`; if (this.T > DURA || A.state !== 'play' || A.peli?.on || s.lecOff) this.fuera(); return; }
    if ((this.espera -= dt) > 0 || (this.cada -= dt) > 0) return; this.cada = 0.7; if (s.lecOff || g.rap || g.over || A.state !== 'play' || A.peli?.on || A.aterriza || A.cine?.length || (A.tut && !A.tut.hecho) || document.body.classList.contains('chase')) return; const v = s.lec ||= {};
    if (!document.querySelector('#hint').hidden) return; if (!A.ctl.enabled || A.hud.factory.open || !A.hud.mapa.big.hidden) return; const o = { a: A, g, L: this, S: A.ctl.sel || [], T: g.squads.filter((q) => !q.d.npc) };
    for (const k in GUERRA) if (!v[k] && GUERRA[k](o)) return this.sale(k);
  }
  sale(k) { const [e, g, t] = FICHA[k], s = this.app.save; this.e = k; this.T = 0; this.quieta = false; (s.lec ||= {})[k] = 1; this.app.store(); this.el.querySelector('i').innerHTML = dibujo(g); this.el.querySelector('b').textContent = t; const v = this.v, im = new Image(); this.c.clearRect(0, 0, 640, 360); im.onload = () => { if (this.e === k && v.readyState < 2) this.c.drawImage(im, 0, 0, 640, 360); }; im.src = ruta(e, 'webp'); this.el.hidden = false; this.pinta(); document.body.classList.add('conlec'); baja(e).then((u) => { if (this.e !== k || !u) return u && URL.revokeObjectURL(u); this.u = u; v.src = u; v.play()?.catch(() => {}); }); this.app.audio.dice('i_' + e, 1.5); }
  /** El vídeo se copia a un lienzo sin fondo: con algo opaco encima de la escena, el navegador puede dejar un hueco liso en otra parte de la imagen. */
  pinta() { cancelAnimationFrame(this.raf); if (!this.e) return; if (this.v.readyState > 1) this.c.drawImage(this.v, 0, 0, 640, 360); this.raf = requestAnimationFrame(() => this.pinta()); }
  fuera() { if (!this.e) return; this.e = null; this.espera = PAUSA; this.el.hidden = true; document.body.classList.remove('conlec'); this.v.pause(); this.v.removeAttribute('src'); this.v.load(); if (this.u) URL.revokeObjectURL(this.u); this.u = null; }
}
