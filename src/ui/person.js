// Painel de uma pessoa ou criatura: o que percebe, o que quer, o que comparou, por que escolheu e o que pretende fazer depois.
import { h, num, pct, dur, clock, meter } from './dom.js';
import { caseRow } from './health.js';
import { rideBox } from './city.js';
import { openStory, favB } from './stories.js';
const li = (a, b, c) => h('li', {}, h('span', {}, a), b ? h('small', {}, b) : null, c || null), TR = v => v > .7 ? 'confia muito' : v > .4 ? 'confia' : v > .1 ? 'conhece' : v > -.2 ? 'indiferente' : 'desconfia';
const row = (a, b) => b ? [h('dt', {}, a), h('dd', {}, b)] : null;
const climbT = c => c ? `Sobe até ${c.max} m, salta ${String(c.jump).replace('.', ',')} m entre telhados` : '';
export function person(g, hud, i) {
  const X = i.X, civ = i.grp === 'civil', od = hud.od || (hud.od = { need: true, mem: true }), T = g.st?.t ?? 0, at = t => clock(g.h0 + t / 60), see = (x, y) => h('button.link', { onclick: () => g.goto(x, y) }, 'Ver'), sq = i.sq > 0 && g.st?.squads.some(q => q.id === i.sq);
  const box = (k, t, ...c) => h('details', { 'data-k': k, open: !!od[k], ontoggle: e => { od[k] = e.target.open; } }, h('summary', {}, t), c);
  const head = [h('h3.name', {}, i.name), h('p.note', {}, civ ? [i.prof, X.age ? X.age + ' anos' : '', i.sp !== 'Humanos' ? i.sp.toLowerCase() : ''].filter(Boolean).join(', ') : i.sp === i.name ? i.desc : `${i.sp}. ${i.desc}`), X?.was ? h('p.note', {}, `Antes era ${X.was}.`) : null, meter('Saúde', i.hp / i.mhp, i.hp < i.mhp * .4 ? 'bad' : 'ok'), i.infK ? h('p.warn', {}, i.infK) : null];
  const acts = h('div.row', {}, h('button.btn.small', { onclick: () => g.followSel() }, 'Acompanhar'), sq ? h('button.btn.small', { onclick: () => g.selectSquad(i.sq) }, 'Selecionar grupo') : null, civ || i.grp === 'unidade' ? h('button.btn.small', { onclick: () => openStory(g, hud, i.uid) }, civ ? 'História e trajetória' : 'Trajetória') : null), kase = civ ? caseRow(g, i) : null, where = i.up ? i.up : i.inb >= 0 ? 'Dentro de um prédio' : i.inb === -2 ? i.on ? 'Dentro de: ' + i.on.toLowerCase() : 'Em um veículo' : 'Na rua';
  if (!X) return [...head, h('dl.kv', {}, row('Estado', i.st), row('Fazendo', i.act), row('Lado', i.fac), row('Onde', where), row('Escalada', climbT(i.climb)), row('Eliminações', i.kills || '')), rideBox(g, i.ride), acts];
  const bars = (l, on) => { const m = Math.max(.2, ...l.map(q => q.V)); return h('ul.opts', {}, l.map(q => h('li', { 'data-on': q.on ? '1' : '0' }, h('b', {}, q.n), h('i', {}, h('u', { style: { width: Math.round(Math.max(3, q.V / m * 100)) + '%' } }))))); };
  const out = [...head, h('dl.kv.now', {}, row('Estado', X.psy || ''), row('Objetivo', X.goal), row('Agora', X.act), row('Depois', X.next), row('Prioridade', X.long), row('Onde', where), civ ? null : row('Lado', i.fac), row('Escalada', climbT(i.climb)), row('Eliminações', i.kills || '')), acts, kase];
  if (X.steps && X.steps.length > 1) out.push(h('section', {}, h('h3', {}, 'Plano'), h('ol.plan', {}, X.steps.map(s => h('li', { 'data-s': s.st }, h('span', {}, s.n), s.to ? h('small', {}, s.to) : null)))));
  if (i.tac) out.push(h('section', { 'data-k': 'tac' }, h('h3', {}, 'Conduta do grupo'), h('p.say', {}, i.tac.n + '.'), i.tac.x ? h('p.note', {}, i.tac.x + '.') : null));
  if (X.why || X.reason) out.push(h('section', {}, h('h3', {}, 'Por que escolheu isso'), X.why ? h('p.say', {}, X.why + '.') : null, X.why2 ? h('p.note', {}, X.why2 + '.') : null, X.reason ? h('p.note', {}, X.reason) : null));
  if (X.alts?.length) out.push(h('section', {}, h('h3', {}, X.nalt > X.alts.length ? `Alternativas avaliadas (melhores de ${X.nalt})` : 'Alternativas avaliadas'), h('ul.opts', {}, X.alts.map(a => h('li', { 'data-on': String(a.on) }, h('b', {}, a.n), h('span', {}, a.g + (a.to ? ': ' + a.to : '')), h('small', {}, `Chance ${pct(a.p)}, risco ${a.rw}${a.t ? `, ${dur(a.t)}` : ''}${a.f ? '. Já deu errado há pouco' : ''}`), a.x !== undefined && a.n !== 'Voltar ao que fazia' ? see(a.x, a.y) : null)))));
  if (X.day?.length) out.push(h('section', {}, h('h3', {}, civ ? 'O que tem vontade de fazer' : 'O que considera fazer'), bars(X.day)));
  if (X.now?.length) out.push(h('section', {}, h('h3', {}, 'O que percebe agora'), h('ul.plain', {}, X.now.map(t => h('li', {}, t)))));
  if (X.needs) out.push(box('need', 'Necessidades', Object.entries(X.needs).map(([k, v]) => meter(k, v, (k === 'Medo' || k === 'Dor' || k === 'Estresse' || k === 'Sensação de perigo') && v > .5 ? 'bad' : ''))));
  if (i.per) out.push(box('per', X.per ? 'Personalidade: ' + X.per.join(', ').toLowerCase() : 'Características', i.per.map(([k, v]) => meter(k, v))));
  if (X.mem) out.push(box('mem', `O que lembra (${X.mem.length})`, h('ul.mem', {}, X.mem.sort((a, b) => b.t - a.t).map(m => h('li', {}, h('div', {}, h('span', {}, m.n), h('small', {}, `${m.s}, há ${dur(T - m.t)}, certeza ${pct(m.v)}${m.old ? '. Pode ter mudado' : ''}`)), see(m.x, m.y))))));
  if (X.rel?.length) out.push(box('rel', `Quem conhece (${X.rel.length})`, h('ul.mem', {}, X.rel.map(r => h('li', {}, h('div', {}, h('span', {}, r.n), h('small', {}, `${r.k.toLowerCase()}, ${TR(r.v)}`)), r.id >= 0 ? h('button.link', { onclick: () => g.openPerson(r.id) }, 'Ver') : null)))));
  if (X.life?.length) out.push(box('life', `Linha do tempo (${X.life.length})`, h('ol.life', {}, X.life.map(e => h('li', {}, h('time', {}, at(e.t)), h('span', {}, e.n))))));
  return out;
}
// quem já morreu, se transformou ou saiu da cidade: o registro continua disponível
export function farewell(g, hud, i) { const at = t => clock(g.h0 + t / 60); return [h('h3.name', {}, i.name), h('p.note', {}, [i.prof, i.age ? i.age + ' anos' : ''].filter(Boolean).join(', ')), h('p.warn', {}, i.end), h('div.row', {}, h('button.btn.small', { onclick: () => openStory(g, hud, i.id) }, 'História e trajetória'), favB(g, hud, i.id, i.fav)), i.life.length ? h('section', {}, h('h3', {}, 'Linha do tempo'), h('ol.life', {}, i.life.map(e => h('li', {}, h('time', {}, at(e.t)), h('span', {}, e.n))))) : null]; }
export { num };
