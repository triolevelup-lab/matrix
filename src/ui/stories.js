// Histórias na tela: casos marcantes, história completa de cada pessoa, cronologia da cidade, trajetória no mapa e resumo no fim da partida.
import { h, clear, morph, num, clock, toast } from './dom.js';
import { Camera } from '../render/camera.js';
const at = (g, t) => clock(g.h0 + t / 60), day = (g, t) => 1 + ((g.h0 + t / 60) / 24 | 0), see = (g, x, y) => h('button.link', { onclick: () => g.goto(x, y) }, 'Ver');
const who = q => [q.n, q.a ? q.a + ' anos' : '', q.p].filter(Boolean).join(', '), GO = { morreu: 'morreu', virou: 'transformou-se', saiu: 'deixou a cidade', levado: 'desapareceu', aqui: 'está na cidade' };
const FIL = [['', 'Tudo'], ['invasao alerta', 'Ameaças'], ['perda', 'Perdas'], ['evac', 'Resgates'], ['gov aviso', 'Governo e avisos'], ['marco vitoria derrota', 'Marcos']];
export const fresh = () => ({ l: null, chron: [], total: 0, at: -1e9, u: 0, d: null, fil: '', key: '' });

// enquadra a trajetória na parte do mapa que o painel não cobre (no celular ele fica embaixo; no computador, ao lado): usa a projeção real e corrige até caber
export function frame(g, tr) {
  if (!tr?.length) return; const c = g.view.cam, B = g.hud.panel, P = B.hidden ? null : B.getBoundingClientRect(), low = P && P.width > c.w * .8, x0 = low ? 70 : 190, x1 = P && !low ? P.left - 16 : c.w - (low ? 14 : 96), y0 = low ? 108 : 70, y1 = low ? P.top - 8 : c.h - 60, q = new Camera(), o = { x: tr[0][0], y: tr[0][1], d: 400, tilt: .5, hd: c.t.hd || 0 }; Object.assign(q, { w: c.w, h: c.h, W: c.W, H: c.H, fit: c.fit });
  for (let n = 0; n < 14; n++) { q.jump(o); q.update(0); let a = 1e9, b = 1e9, e = -1e9, d = -1e9; for (const [x, y] of tr) { const p = q.project(x, y, 1); if (!p) { o.d *= 1.6; a = NaN; break; } a = Math.min(a, p.x); e = Math.max(e, p.x); b = Math.min(b, p.y); d = Math.max(d, p.y); } if (a !== a) continue; const u = q.ground((a + e) / 2, (b + d) / 2), v = q.ground((x0 + x1) / 2, (y0 + y1) / 2); o.x = q.t.x + u.x - v.x; o.y = q.t.y + u.y - v.y; o.d = Math.min(5200, Math.max(70, o.d * Math.max((e - a) / (x1 - x0), (d - b) / (y1 - y0)) / .8)); }
  g.goto(o.x, o.y, o.d, o.tilt);
}
export function setTrack(g, d) { g.view.track = d && d.tr?.length ? { u: d.u, tr: d.tr, ev: d.ev.filter(e => e.x || e.y).map(e => [e.x, e.y, e.hi]) } : null; }

export function storyTab(g, hud, s) {
  const D = hud.his || (hud.his = fresh()), now = performance.now(), wait = D.u && hud.stK === 'his' ? 2500 : 7000; if (!D.busy && now - D.at > wait && (D.t !== s.t || D.at < 0)) load(g, hud); draw(g, hud);
}
async function load(g, hud) {
  const D = hud.his, u = hud.stK === 'lin' ? 0 : D.u, host = g.host; D.busy = 1; D.at = performance.now(); const r = await host.ask(u ? { m: 'story', u } : { m: 'stories', n: 12 }); D.busy = 0; if (g.host !== host || hud.his !== D) return; D.t = g.st?.t; if (u) { if (D.u !== u) return; D.d = r; if (r && g.view.track?.u === u) setTrack(g, r); } else { D.l = r.l; D.total = r.total; D.chron = r.chron; } draw(g, hud);
}
export function openTales(g, hud) { Object.assign(hud.his, { u: 0, d: null, at: -1e9 }); g.view.track = null; hud.stK = 'his'; hud.stB = null; hud.open('sta'); }
export function openStory(g, hud, u) { const D = hud.his || (hud.his = fresh()); D.u = u; D.d = null; D.at = -1e9; D.map = 1; hud.stK = 'his'; hud.open('sta'); }
function back(g, hud) { const D = hud.his; D.u = 0; D.d = null; D.at = -1e9; g.view.track = null; hud.body.scrollTop = 0; hud.stat(g.st); }
async function fav(g, hud, u) { const r = await g.cmd({ c: 'seguir', u }); if (!r || r.err) return; toast(r.on ? 'História guardada. Os próximos acontecimentos desta pessoa aparecem como aviso.' : 'História retirada das guardadas.', 'info', 4200); const D = hud.his; if (D) { D.at = -1e9; if (hud.tab === 'sta') hud.stat(g.st); } hud.insK = ''; }
export const favB = (g, hud, u, on) => h('button.btn.small', { 'aria-pressed': String(!!on), onclick: () => fav(g, hud, u) }, on ? 'Deixar de guardar' : 'Guardar história');

function draw(g, hud) {
  if (hud.tab !== 'sta' || hud.stK === 'num' || !hud.stB) return; const D = hud.his, B = hud.stB, box = h('div'); D.fit = null; if (hud.stK === 'lin') lines(g, hud, D, box); else if (D.u) full(g, hud, D, box); else cases(g, hud, D, box); morph(B, box); if (D.fit) frame(g, D.fit); // só depois de o painel assumir o tamanho final
}
const last = q => q.k === 'sacrificio' || q.k === 'levado' ? null : h('p.fate', {}, q.fate.n); // nesses dois, o texto principal já conta o desfecho
const tale = (g, hud, q) => h('article.tale', { 'data-k': 'p' + q.u, 'data-f': q.fate.k }, h('h3', {}, q.fav ? '★ ' : '', q.title), h('p.who', {}, who(q)), h('p', {}, q.head), last(q), h('div.row', {}, h('button.btn.small', { onclick: () => openStory(g, hud, q.u) }, 'Ver história completa'), favB(g, hud, q.u, q.fav)));
function cases(g, hud, D, box) {
  if (!D.l) return box.append(h('p.note', {}, 'Lendo os registros da cidade')); box.append(h('p.note', {}, D.total ? `${num(D.total)} ${D.total === 1 ? 'pessoa tem' : 'pessoas têm'} uma história registrada até agora. Estas são as mais marcantes. Tudo aqui aconteceu nesta partida.` : 'Nenhuma história por enquanto. Elas aparecem quando algo marcante acontece com alguém da cidade.'), ...D.l.map(q => tale(g, hud, q)));
}
function full(g, hud, D, box) {
  const d = D.d; box.append(h('button.link', { 'data-k': 'volta', onclick: () => back(g, hud) }, 'Voltar às histórias')); if (d === null) return box.append(h('p.note', {}, D.busy || D.at < 0 ? 'Lendo os registros' : 'Não há registros desta pessoa.')); if (D.map) { D.map = 0; setTrack(g, d); D.fit = d.tr; }
  const on = g.view.track?.u === d.u; box.append(h('h3.name', {}, d.n), h('p.note', {}, [d.a ? d.a + ' anos' : '', d.p].filter(Boolean).join(', ')), h('section.tale', { 'data-k': 'res', 'data-f': d.fate.k }, d.title !== d.n ? h('h3', {}, d.title) : null, h('p', {}, d.head), last(d)),
    h('div.row', {}, d.tr.length > 1 ? h('button.btn.small', { 'aria-pressed': String(on), onclick: () => { if (on) g.view.track = null; else { setTrack(g, d); frame(g, d.tr); } draw(g, hud); } }, on ? 'Esconder trajetória' : 'Mostrar trajetória') : null, favB(g, hud, d.u, d.fav), d.i >= 0 ? h('button.btn.small', { onclick: () => g.openPerson(d.i) }, 'Abrir painel') : null),
    d.tr.length > 1 ? h('p.note', {}, `Trajetória registrada das ${at(g, d.tr[0][2])} às ${at(g, d.tr.at(-1)[2])}.`) : h('p.note', {}, 'Sem deslocamentos registrados.'),
    d.ev.length ? h('section', { 'data-k': 'ev' }, h('h3', {}, 'Linha do tempo'), h('ol.life', {}, d.ev.map(e => h('li', { 'data-hi': String(e.hi) }, h('time', {}, at(g, e.t)), h('span', {}, e.n, ' ', e.x || e.y ? see(g, e.x, e.y) : null)))), d.ev.some(e => e.hi) ? h('p.note', {}, 'Em destaque, os acontecimentos que formam a história.') : null) : null,
    d.who.length ? h('section', { 'data-k': 'quem' }, h('h3', {}, 'Quem aparece nesta história'), h('ul.mem', {}, d.who.map(q => h('li', {}, h('div', {}, h('span', {}, q.n), h('small', {}, GO[q.f] || '')), h('button.link', { onclick: () => { hud.body.scrollTop = 0; openStory(g, hud, q.u); } }, 'História'))))) : null);
}
// cronologia: faixa com todos os marcos em ordem e lista com o mais recente primeiro
function lines(g, hud, D, box) {
  const L = D.chron, T = Math.max(60, D.t || 1, L.at(-1)?.t || 1); if (!L.length) return box.append(h('p.note', {}, D.l ? 'Nada de importante aconteceu até agora.' : 'Lendo os registros da cidade')); const F = D.fil.split(' '), l = D.fil ? L.filter(e => F.includes(e.k)) : L;
  box.append(h('div.strip', { 'data-k': 'faixa', role: 'img', 'aria-label': `${L.length} acontecimentos entre ${at(g, 0)} e ${at(g, T)}`, onclick: e => { const r = e.currentTarget.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * T; let b = null, bd = 1e9; for (const q of l) if (Math.abs(q.t - t) < bd) { bd = Math.abs(q.t - t); b = q; } const el = b && hud.stB.querySelector(`[data-q="${L.indexOf(b)}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 1600); } } }, L.map(e => h('i', { 'data-k': e.k, style: { left: (e.t / T * 100).toFixed(2) + '%', height: 20 + e.w * 16 + '%', opacity: D.fil && !F.includes(e.k) ? .15 : 1 } }))), h('div.ends', {}, h('span', {}, at(g, 0)), h('span', {}, at(g, T))),
    h('div.chips', { role: 'radiogroup', 'aria-label': 'Filtrar' }, FIL.map(([k, n]) => h('button.chip', { role: 'radio', 'aria-checked': String(D.fil === k), onclick: () => { D.fil = k; draw(g, hud); } }, n))), l.length ? h('ol.log', {}, l.map((e, i) => [e, L.indexOf(e)]).reverse().map(([e, i]) => h('li', { 'data-q': i }, h('time', {}, (day(g, T) > 1 ? `${day(g, e.t)}º dia ` : '') + at(g, e.t)), h('i', { 'data-k': e.k }), h('span', {}, e.n), e.x !== undefined && e.x !== null ? see(g, e.x, e.y) : null))) : h('p.note', {}, 'Nada deste tipo até agora.'));
}
// fim de partida: três casos em destaque dentro do resultado
export async function overTales(g, box) {
  const r = await g.host.ask({ m: 'stories', n: 3 }).catch(() => null); if (!r || !box.isConnected) return; if (!r.l.length) return box.append(h('p.note', {}, 'Nenhuma história marcante foi registrada nesta partida.')); clear(box, h('h3', {}, 'O que aconteceu com algumas pessoas'), r.l.slice(0, 3).map(q => h('article.tale', { 'data-f': q.fate.k }, h('h3', {}, q.title), h('p.who', {}, who(q)), h('p', {}, q.head), last(q))));
}
