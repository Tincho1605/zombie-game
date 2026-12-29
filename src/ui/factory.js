// Panel de industria (tecla N): mineros, laboratorio, investigación y Proyecto Aurora. La partida sigue mientras está abierto.
import { ingles } from './idioma.js';
import { MODOS, RUMBOS } from '../game/mente.js'; import { svg } from './icons.js'; import { MATS, KITS, TECHS, PIECES, CREW } from '../game/industry.js'; import { BIOMES } from '../game/biomes.js'; import { HQ } from '../game/map.js'; import { RASGOS } from '../game/plaga.js';
const $ = (s, r = document) => r.querySelector(s), TABS = [['minas', 'Mineros', 'pick'], ['lab', 'Laboratorio', 'flask'], ['inv', 'Investigación', 'gear'], ['aurora', 'Aurora', 'missile'], ['plaga', 'Plaga', 'skull']];
const price = (g, c) => Object.entries(c).map(([k, v]) => `<span class="mat ${g.mats[k] < v ? 'no' : ''}" style="--c:${MATS[k].col}">${v} ${MATS[k].name.toLowerCase()}</span>`).join('');
export class Factory {
  constructor(app) {
    this.app = app; this.e = $('#factory'); this.tab = 'minas'; this.t = 0;
    this.e.addEventListener('pointerdown', (e) => e.stopPropagation()); this.e.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) this.act(b.dataset); });
  }
  get open() { return !this.e.hidden; }
  toggle(tab, v) { const same = !tab || tab === this.tab; if (tab) this.tab = tab; this.e.hidden = !(v ?? (this.e.hidden || !same)) || this.app.state !== 'play'; this.key = ''; if (this.open) { this.app.hud.cierra(); this.draw(this.app.game); } }
  act(d) {
    const g = this.app.game, n = +d.n; if (d.tab) { this.tab = d.tab; this.key = ''; } if (d.a === 'close') return this.toggle(null, false); if (d.a === 'send') g.sendMiners(g.deps[n]); if (d.a === 'recall') g.recall(g.deps[n]); if (d.a === 'see') this.app.stage.look(g.deps[n].x, g.deps[n].z); if (d.a === 'sci') g.setSci(g.sci + n); if (d.a === 'make') g.turnoKit(d.k); if (d.a === 'tech') g.research(d.k); if (d.a === 'piece') g.orderPiece(n); if (d.a === 'launch' && g.launch()) this.toggle(null, false); if (d.a === 'nest') { const q = g.nests.find((o) => o.mother === d.k); this.app.stage.look(q.x, q.z); } this.app.audio.play('click'); this.draw(g, true);
  }
  update(g, dt) { if (this.open && (this.t -= dt) <= 0) { this.t = 0.25; this.draw(g); } }
  /** Solo se reescribe lo que cambia, para no perder un clic a medias. */
  draw(g, force) {
    const html = `<header>${TABS.map(([k, n, i]) => `<button data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${svg(i)}<b>${n}</b></button>`).join('')}<button data-a="close" aria-label="Cerrar">${svg('close')}</button></header><section>${this[this.tab](g)}</section>`;
    if (html === this.key && !force) return; const y = $('section', this.e)?.scrollTop || 0, k = this.tab === this.last; this.key = html; this.e.innerHTML = html; if (k) $('section', this.e).scrollTop = y; this.last = this.tab;
  }
  people(g) { return `<div class="folk"><span>${svg('people')}<b>${g.people}</b> supervivientes</span><span>${svg('pick')}<b>${g.crewed}</b> en minas</span><span>${svg('flask')}<b>${g.sci}</b> en el laboratorio</span><span class="${g.idle < CREW ? 'no' : ''}"><b>${g.idle}</b> libres</span></div>`; }
  minas(g) {
    const S = { go: 'De camino', build: 'Montando el taladro', on: 'En marcha' }, D = g.deps.filter((d) => d.seen || d.state !== 'free').sort((a, b) => (b.state !== 'free') - (a.state !== 'free') || Math.hypot(a.x - HQ.x, a.z - HQ.z) - Math.hypot(b.x - HQ.x, b.z - HQ.z));
    return `${this.people(g)}<p class="dim">Cada mina ocupa a ${CREW} mineros y un volquete lleva la mena a la fundición. Protégelas: el humo atrae a los infectados. Explora para encontrar más yacimientos y supervivientes.</p><div class="list">${D.map((d) => { const no = d.state === 'free' && g.canMine(d), st = d.state === 'free' ? (d.rare && !g.tech.profunda ? 'Exige Perforación profunda' : 'Sin explotar') : d.state === 'on' && !d.crew ? 'Sin mineros' : d.state === 'on' && !d.run ? (d.buf > 100 ? 'Esperando volquete' : 'Llegan los mineros') : S[d.state]; return `<div class="row2 ${d.state}"><i style="--c:${MATS[d.ore].col}"></i><b>${MATS[d.ore].name}</b><span>${BIOMES[d.bio].name} · a ${Math.round(Math.hypot(d.x - HQ.x, d.z - HQ.z) / 10) * 10} m<small>${st}</small></span><button data-a="see" data-n="${d.i}">Ver</button>${d.state === 'free' ? `<button class="go" data-a="send" data-n="${d.i}" ${no ? 'disabled' : ''}>Enviar mineros · ${g.mineCost(d)}</button>` : `<button data-a="recall" data-n="${d.i}">Retirar</button>`}</div>`; }).join('')}</div>`;
  }
  /** Lo que la horda ha aprendido de ti y cómo responderle. */
  plaga(g) {
    const L = Object.entries(RASGOS).map(([k, r]) => [k, r, g.nivel(k)]).sort((a, b) => b[2] - a[2]), si = L.filter((q) => q[2]), no = L.filter((q) => !q[2]);
    return `${this.brujula(g)}<p class="dim">Entre horda y horda, la plaga recuerda dónde y cómo murieron los suyos y cambia de táctica. Si dejas de usar algo contra ella, lo olvida. Destruir un nido le borra parte de la memoria, y si matas a los aulladores antes de que griten aprende la mitad.</p>
      <div class="list">${si.length ? si.map(([k, r, n]) => `<div class="row2 rasgo">${svg(r.icon)}<b>${r.name}<i class="pts">${[1, 2, 3].map((i) => `<u class="${i <= n ? 'on' : ''}"></u>`).join('')}</i></b><span>${r.text[n - 1]}<small>${r.util}</small></span></div>`).join('') : '<div class="row2"><span>Todavía no ha aprendido nada de ti.</span></div>'}</div>
      ${no.length ? `<p class="dim">Aún no sabe: ${no.map(([, r]) => r.name.toLowerCase()).join(' · ')}.</p>` : ''}`;
  }
  /** Por dónde ha hecho más daño la horda y qué formas de atacar le funcionan. El norte, arriba, como en el mapa. */
  brujula(g) {
    const E = g.mente; if (!E || g.mission || g.wave < 1) return ''; const R = E.R.map((c, r) => [r, c.n < 0.2 ? null : c.v / c.n]), max = Math.max(0.12, ...R.map((q) => q[1] || 0)), M = E.M.map((c, i) => [i, c.n < 0.2 ? 0 : c.v / c.n]).filter((q) => q[1] > 0.04).sort((a, b) => b[1] - a[1]).slice(0, 3), P = (a, d) => `${(60 + Math.sin(a) * d).toFixed(1)} ${(60 + Math.cos(a) * d).toFixed(1)}`, peor = R.reduce((a, b) => ((b[1] || 0) > (a[1] || 0) ? b : a));
    const gajos = R.map(([r, v]) => { const a = r * Math.PI / 4, d = 0.36, L = 20 + (v === null ? 6 : 6 + 26 * v / max); return `<path d="M${P(a - d, 18)}L${P(a - d, L)}L${P(a + d, L)}L${P(a + d, 18)}Z" class="${v === null ? 'nada' : v / max > 0.75 ? 'mal' : v / max > 0.4 ? 'med' : 'bien'}"/>`; }).join('');
    return `<div class="bruj"><svg viewBox="0 0 120 120" width="120" height="120">${gajos}<circle cx="60" cy="60" r="11"/><text x="60" y="7">N</text><text x="60" y="119">S</text><text x="116" y="63">E</text><text x="4" y="63">${ingles() ? 'W' : 'O'}</text></svg><div><b>${peor[1] > 0.04 ? `Vuestro punto débil: ${RUMBOS[peor[0]]}` : 'Todavía no ha encontrado un punto débil'}</b><span>${M.length ? `Lo que mejor le funciona: ${M.map(([i]) => MODOS[i].n).join(', ')}.` : 'Ninguna forma de atacar le ha funcionado aún.'}</span><small>Presión de la horda: ×${g.presion.toFixed(1).replace('.', ',')}. Sube si la rechazáis sin esfuerzo. Mueve la defensa: lo que sabe deja de servirle.</small></div></div>`;
  }
  lab(g) {
    const J = g.job, v = g.labSpeed(); return `${this.people(g)}<div class="sci"><b>Científicos</b><button data-a="sci" data-n="-1" ${g.sci ? '' : 'disabled'}>−</button><em>${g.sci}</em><button data-a="sci" data-n="1" ${g.idle && g.sci < 10 ? '' : 'disabled'}>+</button><span>${g.map.lab.broken ? 'Laboratorio dañado: aleja a los infectados para que se repare' : `Ritmo ${Math.round(v * 100)} %`}</span></div>
      <p class="dim">La fundición convierte hierro y carbón en acero, y hierro y cobre en circuitos. El laboratorio los transforma en armas que se reparten solas a la tropa que esté en la base o en una avanzada, y a cada recluta nuevo.</p>
      <div class="now">${J ? `<b>Fabricando: ${J.k in KITS ? KITS[J.k].name : PIECES[J.i].name}</b><u><i style="transform:scaleX(${(J.t / J.max).toFixed(2)})"></i></u>` : '<b>Taller parado</b><span class="dim">Faltan materiales o ya hay equipo de sobra</span>'}</div>
      <div class="list">${Object.entries(KITS).map(([k, q]) => { const L = q.tech && !g.tech[q.tech]; return `<div class="row2 ${L ? 'locked' : ''}">${svg(q.icon)}<b>${q.name}</b><span>${q.text}<small>${L ? `Exige ${TECHS.find((t) => t.id === q.tech).name}` : price(g, q.cost)}</small></span><em>${g.kits[k]} en almacén</em><button data-a="make" data-k="${k}" ${L ? 'disabled' : ''} class="${g.make[k] && !L ? 'on' : ''}">${g.make[k] ? 'Fabricar: sí' : 'Fabricar: no'}</button></div>`; }).join('')}</div>`;
  }
  inv(g) {
    const S = g.study; return `<div class="now">${S ? `<b>Investigando: ${TECHS.find((t) => t.id === S.id).name}</b><u><i style="transform:scaleX(${(S.p / S.pts).toFixed(2)})"></i></u>` : '<b>Sin investigación en curso</b><span class="dim">Más científicos, más rápido</span>'}</div><div class="tech">${TECHS.map((t) => { const ok = g.tech[t.id], lock = t.need && !g.tech[t.need], cur = S?.id === t.id; return `<button data-a="tech" data-k="${t.id}" class="${ok ? 'done' : cur ? 'cur' : ''}" ${ok || lock || S || !g.has2(t.cost) || !g.sci ? 'disabled' : ''}>${svg(t.icon)}<b>${t.name}</b><span>${t.text}</span><small>${ok ? 'Conseguida' : cur ? 'En curso' : lock ? `Antes: ${TECHS.find((q) => q.id === t.need).name}` : price(g, t.cost)}</small></button>`; }).join('')}</div>`;
  }
  aurora(g) {
    const G = g.goal(), full = g.pieces.every((p) => p > 1); return `<p class="dim">La plaga no se acaba matándola. El <b>Aurora</b> dispersará un antígeno desde la estratosfera: necesita una muestra del nido madre de cada bioma y cuatro piezas hechas con sus materiales raros.</p><div class="goal"><b>Fase ${G.i} de 4 · ${G.title}</b>${G.lines.map(([a, b, ok]) => `<span class="${ok ? 'ok' : ''}">${a}<em>${b}</em></span>`).join('')}</div>
      <div class="list">${PIECES.map((p, i) => { const s = g.samples[p.bio], st = g.pieces[i]; return `<div class="row2 ${st > 1 ? 'on' : ''}">${svg(BIOMES[p.bio].icon)}<b>${p.name}</b><span>${s ? `Muestra: ${BIOMES[p.bio].name}` : `Falta la muestra: ${BIOMES[p.bio].name}`}<small>${st ? '' : price(g, p.cost)}</small></span><button data-a="nest" data-k="${p.bio}">Nido madre</button><button class="go" data-a="piece" data-n="${i}" ${g.canPiece(i) ? 'disabled' : ''}>${st > 1 ? 'Montada' : st ? (g.job?.k === 'pieza' && g.job.i === i ? `${Math.round(g.job.t / g.job.max * 100)} %` : 'En cola') : 'Construir'}</button></div>`; }).join('')}</div>
      <button class="big" data-a="launch" ${full && g.phase === 'war' ? '' : 'disabled'}>${full ? 'Iniciar la cuenta atrás' : 'Lanzamiento bloqueado'}</button><p class="dim">Al lanzarlo, todos los infectados irán a por el cohete durante dos minutos y medio.</p>`;
  }
}
