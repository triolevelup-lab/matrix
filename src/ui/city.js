// Aba Cidade: linhas de transporte, áreas seguras e tropas em trânsito.
import { h, num, dur, toast, morph, clear } from './dom.js';
import { icon } from './icons.js';
import { CATALOG } from '../sim/catalog.js';
import { FLEET, PRI } from '../sim/fleet.js';
import { VT } from '../sim/vehicles.js';
import { health } from './health.js';
import { weather } from './weather.js';
import { energy } from './energy.js';

export const tap = () => matchMedia('(pointer: coarse)').matches ? 'toque' : 'clique';
export const kv = l => h('dl.kv', {}, l.filter(x => x && x[1] !== '' && x[1] !== undefined && x[1] !== null).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]));
export const plu = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`, CR = { helicoptero: ['helicóptero', 'helicópteros'], aviao: ['avião', 'aviões'], barco: ['barco', 'barcos'], capsula: ['cápsula', 'cápsulas'], cabine: ['cabine', 'cabines'] };
// lugares ocupados
export const seats = (n, cap) => h('span.seats', { title: `${n} de ${cap} lugares ocupados` }, h('i', {}, h('b', { style: { width: Math.round(100 * Math.min(1, n / Math.max(1, cap))) + '%' } })), h('em', {}, `${n}/${cap}`));
export function fleetText(e) { const T = FLEET[e.name]; if (!T) return ''; if (T.m === 'portal') return 'Leva quem estiver junto ao portal em intervalos regulares'; const n = T.n, s = T.seats || VT[T.ty][5] * (1 + (T.tow || 0)), N = T.sp ? CR[T.sp][n > 1 ? 1 : 0] : T.tow ? 'trem' : { Ônibus: 'ônibus', Van: 'vans', Caminhão: 'caminhões', 'Ônibus blindado': 'ônibus blindados', 'Caminhão militar': 'caminhões militares' }[VT[T.ty][0]] || VT[T.ty][0].toLowerCase(); return `${n} ${N}, ${s} lugares${n > 1 ? ' cada' : ''}`; }
const watch = (g, H) => { g.select(H.v >= 0 ? { k: 'v', id: H.v } : { k: 'a', id: H.a }); g.goto(H.x, H.y, Math.min(g.view.cam.t.d, 220)); };

// quem viaja dentro de um veículo
export function rideBox(g, R) { if (!R) return null; return h('section', { 'data-k': 'ride' }, h('h3', {}, 'A bordo'), seats(R.n, R.cap), kv([['Situação', R.st], ['Destino', R.to]]), R.who.length ? h('ul.mem', {}, R.who.map(p => h('li', {}, h('div', {}, h('span', {}, p.n)), h('button.link', { onclick: () => g.openPerson(p.id) }, 'Ver'))), R.n > R.who.length ? h('li', {}, h('small', {}, `e mais ${R.n - R.who.length}`)) : null) : null, R.ln && g.st?.evac.some(l => l.id === R.ln && !l.sq) ? h('div.row', {}, h('button.btn.small', { onclick: () => { g.select({ k: 'i', id: R.ln }); g.hud.insK = ''; g.hud.open('ins'); } }, 'Abrir a linha')) : null); }

// controles completos de uma linha
export function lineBox(g, L) {
  const set = async (k, v, o) => { const r = await g.cmd({ c: 'line', id: L.id, k, v, ...o }); return r; }, Z = g.st?.zones || [], d = L.dest || { k: 'saida' }, fixed = !!L.sq || L.m === 'portal', up = L.m === 'cima';
  const cur = d.k === 'zona' ? 'z' + Math.max(0, Z.findIndex(z => z.id === d.id)) : d.k === 'saida' ? 's' : 'x', state = L.hold ? 'Suspensa' : L.why || (L.n || fixed ? 'Funcionando' : 'Sem veículos');
  const dest = fixed || up ? null : h('label.fld', {}, 'Destino', h('select', { onchange: e => { const v = e.target.value; if (v === 's') set('dest', { k: 'saida' }); else if (v === 'm') { e.target.value = cur; g.setTool({ kind: 'linedest', id: L.id, text: `${tap() === 'toque' ? 'Toque' : 'Clique'} no prédio ou no ponto onde os passageiros vão descer` }); } else if (v[0] === 'z') set('dest', { k: 'zona', id: Z[+v.slice(1)].id }); } }, h('option', { value: 's', selected: cur === 's' }, 'Fora da cidade'), Z.map((z, i) => h('option', { value: 'z' + i, selected: cur === 'z' + i }, zoneName(g, z, i))), cur === 'x' ? h('option', { value: 'x', selected: true }, L.to) : null, h('option', { value: 'm' }, 'Escolher no mapa…')));
  const pri = L.m === 'portal' ? null : h('label.fld', {}, 'Quem entra primeiro', h('select', { onchange: e => set('pri', e.target.value) }, Object.entries(PRI).map(([k, n]) => h('option', { value: k, selected: k === L.pri }, n))));
  return [h('p.state', { 'data-tone': L.hold ? '' : L.why || !L.n && !fixed ? 'bad' : 'ok' }, state), kv([['Na fila', num(L.q)], ['Chegando ao ponto', L.near ? num(L.near) : ''], ['Viagens', num(L.trips)], ['Pessoas levadas', num(L.moved)], ['Veículos perdidos', L.lost || ''], ['Próxima abertura', L.next >= 0 ? dur(L.next) : '']]), dest, pri,
    fixed ? null : h('div.stepper', {}, h('span', {}, 'Frota'), h('button.btn.small', { disabled: L.n < 1, 'aria-label': 'Retirar um veículo', onclick: () => set('n', -1) }, '−'), h('b', {}, L.n), h('button.btn.small', { disabled: L.n >= 12, 'aria-label': 'Acrescentar um veículo', onclick: () => set('n', 1) }, '+'), h('small', {}, `mais um custa ${num(L.cost)}`)),
    h('div.row', {}, L.sq || L.m === 'portal' ? null : h('button.btn.small', { disabled: !L.fleet.some(H => H.s === 'embarque' && H.pax), title: 'Fecha as portas e parte com quem já entrou', onclick: async () => { const r = await set('go'); if (r.ok) toast('O veículo vai partir com quem já embarcou', 'ok'); } }, 'Partir agora'), h('button.btn.small', { 'aria-pressed': String(!!L.hold), onclick: () => set('hold', L.hold ? 0 : 1) }, L.hold ? 'Retomar' : 'Suspender'), h('button.btn.small', { title: 'Pede que os moradores de uma região venham para este ponto', onclick: () => g.setTool({ kind: 'call', id: L.id, drag: true, text: 'Arraste do centro até a borda da região que deve vir para este ponto' }) }, 'Convocar região')),
    L.fleet.length ? h('ul.fleet', {}, L.fleet.map(H => h('li', { 'data-k': H.id }, h('div', {}, h('span', {}, H.n), h('small', {}, H.st + (H.to ? ': ' + H.to.toLowerCase().replace(/^fora/, 'fora') : ''))), seats(H.pax, H.cap), H.s === 'fora' ? h('span') : h('button.link', { onclick: () => watch(g, H) }, 'Ver')))) : null];
}
export const zoneName = (g, z, i) => { const r = typeof z.id === 'string' ? g.scn?.regions?.[+z.id.slice(1)]?.name : ''; return r || `${CATALOG[z.eq]?.name || 'Área segura'} ${i + 1}`; };

// seção Transporte da aba
export function transport(g, hud, s) {
  const open = hud.lnO || (hud.lnO = {}), all = g.scn?.rules?.unlockAll || g.edit, S = s.stats, L = s.evac, aboard = L.reduce((n, l) => n + l.fleet.reduce((k, H) => k + H.pax, 0), 0), items = CATALOG.filter(e => FLEET[e.name]), free = g.scn?.rules?.freeMoney, k = g.costMul(), car = s.squads.filter(q => q.h);
  const make = h('details', { 'data-k': 'make', open: open.make ?? !L.length, ontoggle: e => { open.make = e.target.open; } }, h('summary', {}, 'Criar linha de evacuação'), h('div.items', {}, items.sort((a, b) => a.tier - b.tier || a.cost - b.cost).map(e => { const lk = !all && e.tier > s.tier, c = Math.round(e.cost * k); return h('div.item-row' + (lk ? '.locked' : ''), { 'data-k': e.id }, h('button.item' + (!free && !lk && c > s.money ? '.poor' : ''), { 'aria-pressed': String(g.tool?.e === e), onclick: () => lk ? toast(`Liberado no nível ${e.tier}. Pesquise convênios na aba Governo.`, 'warn') : g.setTool(g.tool?.e === e ? null : e) }, icon(e), h('span', {}, h('b', {}, e.name), h('small', {}, fleetText(e))), h('em', {}, lk ? `Nível ${e.tier}` : free ? 'livre' : num(c)))); })));
  return [L.length || S.boarded ? kv([['Na fila agora', num(L.reduce((n, l) => n + l.q, 0))], ['A bordo agora', num(aboard)], ['Embarcaram até agora', num(S.boarded || 0)], ['Pessoas levadas', num(S.moved || 0)], ['Ficaram para trás', S.leftBehind || ''], ['Surtos a bordo', S.outbreaks || '']]) : h('p.note', {}, 'Crie um ponto de embarque: os moradores que souberem dele vão até lá, esperam na fila e entram enquanto houver lugar.'),
    L.map(l => { const e = CATALOG[l.e], n = l.fleet.filter(H => H.s === 'embarque').length; return h('details.line', { 'data-k': 'l' + l.id, open: !!open[l.id], ontoggle: ev => { open[l.id] = ev.target.open; } }, h('summary', {}, icon(e, 34), h('span', {}, h('b', {}, e.name), h('small', { 'data-tone': l.hold ? '' : l.why ? 'bad' : 'ok' }, [l.hold ? 'Suspensa' : l.why || (n ? 'Embarcando' : l.fleet.some(H => H.s === 'vindo') ? 'Veículo a caminho' : 'À espera'), plu(l.q, 'na fila', 'na fila')].join(', '))), h('button.link', { onclick: ev => { ev.preventDefault(); g.goto(l.x, l.y, 190); } }, 'Ver')), h('div', {}, lineBox(g, l))); }), make,
    s.zones.length ? h('section', { 'data-k': 'zonas' }, h('h3', {}, 'Áreas seguras'), h('ul.fleet', {}, s.zones.map((z, i) => h('li', { 'data-k': z.id }, h('div', {}, h('span', {}, zoneName(g, z, i)), h('small', {}, z.quar ? 'Quarentena' : (z.n || 0) >= z.cap ? 'Lotada' : 'Com espaço')), seats(z.n || 0, z.cap), h('button.link', { onclick: () => g.goto(z.x, z.y, Math.max(200, z.r * 4)) }, 'Ver'))))) : null,
    car.length ? h('section', { 'data-k': 'tropas' }, h('h3', {}, 'Transporte de tropas e resgate'), h('ul.fleet', {}, car.map(q => h('li', { 'data-k': q.id }, h('div', {}, h('span', {}, q.name), h('small', {}, q.h.st)), seats(q.h.pax, q.h.cap), h('button.link', { onclick: () => { g.selectSquad(q.id); g.goto(q.ax, q.ay, 220); } }, 'Ver'))))) : null];
}

export const SECTIONS = [['tra', 'Transporte', transport], ['sau', 'Saúde', health], ['cli', 'Clima', weather], ['ene', 'Energia', energy]];
export function cityTab(g, hud, s) {
  if (!s) return; const sec = SECTIONS.find(x => x[0] === hud.sec) || SECTIONS[0], box = h('div.city', {}, SECTIONS.length > 1 ? h('div.seg.wide', { role: 'radiogroup', 'aria-label': 'Assunto' }, SECTIONS.map(([k, n]) => h('button', { role: 'radio', 'aria-checked': String(k === sec[0]), onclick: () => { hud.sec = k; clear(hud.body); cityTab(g, hud, g.st); } }, n))) : null, h('div', { 'data-k': sec[0] }, sec[2](g, hud, s))), old = hud.body.firstElementChild;
  if (old?.className === 'city') morph(old, box); else clear(hud.body, box);
}
