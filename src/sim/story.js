// Histórias: a trajetória de cada pessoa, os grupos que andaram juntos, a cronologia da cidade e a escolha dos casos mais marcantes.
// Tudo sai do diário (`lives`), do registro de saída (`gone`) e das trajetórias. Cada frase corresponde a um fato registrado: nada é sorteado nem inventado.
import { hyp } from './util.js';
import { SPECIES, NEST } from './species.js';
import { PROF, ST, NT, nameOf } from './agents.js';
import { EXTRA_LIFE, DEATH, inSt } from './explain.js';
import { sqr } from './num.js';

const N = (n, a, b) => `${n} ${n === 1 ? a : b}`, list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1], uniq = l => [...new Set(l)], low = k => (SPECIES[k] ? SPECIES[k].name : 'criatura').toLowerCase(), first = n => n.split(' ')[0];
// um segundo da simulação vale um minuto no relógio da cidade
const span = s => { const m = Math.max(1, Math.round(s)); return m < 60 ? N(m, 'minuto', 'minutos') : `${m / 60 | 0} h${m % 60 ? ` ${m % 60} min` : ''}`; };
Object.assign(EXTRA_LIFE, {
  desvio: (a, at) => 'Mudou de caminho ao perceber perigo à frente' + at,
  chegou: (a, at) => 'Chegou à área segura' + (a[0] ? ` com mais ${N(a[0], 'pessoa', 'pessoas')}` : ' sem companhia') + at,
  salvo: (a, at, W, S) => (typeof a[1] === 'number' ? `${S.nm(a[1])} derrubou a criatura que vinha atrás` : a[1] ? `${a[1]}: derrubou a criatura que vinha atrás` : `A criatura que vinha atrás morreu (${DEATH[a[2]] || a[2] || 'causa desconhecida'})`) + at,
  matou: (a, at) => `Enfrentou e derrubou uma criatura (${low(a)})` + at,
  ferido: (a, at) => `Ficou em estado grave (${DEATH[a] || a || 'ferimento'})` + at,
  escapou: (a, at) => `Despistou uma criatura que chegou a ${a} m` + at,
  gritou: (a, at) => `Gritou um aviso para ${N(a, 'pessoa', 'pessoas')} em volta` + at,
  ligou: (a, at, W) => `Falou por telefone com ${W()}`,
  juntos: (a, at, W) => `Seguiu junto com ${W()} em meio ao perigo` + at,
  escombros: (a, at) => 'Sobreviveu ao desabamento do prédio' + at,
  zonacaiu: (a, at) => 'Estava na área segura quando criaturas entraram' + at,
});
// peso de cada tipo de acontecimento na cronologia da cidade
const WT = { aviso: 1, alerta: 2, evac: 2, gov: 2, perda: 3, marco: 3, invasao: 4, vitoria: 5, derrota: 5 };
// fatos comuns: são os primeiros a sair do diário quando ele enche
const PLAIN = new Set(['viu', 'bloqueio', 'desvio', 'abrigou', 'escapou', 'gritou', 'ligou', 'mensagem', 'desviou', 'meta', 'examinado']);
const HELP = { ajudar: 'ia socorrer', familia: 'ia encontrar', avisar: 'ia avisar', cuidar: 'tentava convencer a buscar ajuda', adulto: 'procurava' };

// ---------- tipos de história ----------
// cada tipo tem uma nota, dada só pelos fatos do diário, e um texto montado com esses mesmos fatos
// F: { u, i, g, L (diário), c (contagem por tipo), n, a, p, fam, ok (sobreviveu) }
const refs = (F, k) => uniq(F.L.filter(e => e[1] === k).map(e => e[4])), when = (F, k) => F.L.find(e => e[1] === k), LS = (F, k) => { let r = null; for (const e of F.L) if (e[1] === k) r = e; return r; };
// o que houve com as pessoas citadas
const outcome = (S, l) => { const n = l.filter(u => S.lived(u)).length; return l.length < 2 ? `${first(S.nm(l[0]))} ${n ? 'sobreviveu' : 'não sobreviveu'}.` : n === l.length ? `As ${n} pessoas sobreviveram.` : n ? `${n} de ${l.length} sobreviveram.` : 'Nenhuma dessas pessoas sobreviveu.'; };
const TALES = {
  grupo: [(S, F) => { const l = S.band(F.u); if (l.length < 2) return 0; const ok = l.filter(q => S.lived(q[0])).length; return ok < l.length / 2 ? 0 : 62 + 6 * Math.min(6, l.length) + Math.min(20, l[0][1] / 15) - 20 * (1 - ok / l.length); }, (S, F) => {
    const l = S.band(F.u), B = S.bands.get(F.u), ok = l.filter(q => S.lived(q[0])).length, m = l[l.length - 1][1]; return [`${l.length + 1} pessoas, um grupo só`, `${N(l.length, 'pessoa seguiu', 'pessoas seguiram')} junto com ${first(F.n)} por pelo menos ${span(m)} enquanto havia criaturas na cidade: ${S.names(l.map(q => q[0]))}. O grupo se formou às ${S.hm(B.t0)}${S.at(B.x, B.y)}. ${F.ok && ok === l.length ? 'Todas as pessoas sobreviveram.' : `${ok + (F.ok ? 1 : 0)} de ${l.length + 1} sobreviveram.`}`, ['liderou', 'encontrou', 'abrigou', 'chegou'], l.map(q => q[0])]; }],
  reencontro: [(S, F) => { const e = S.kinMet(F); return e ? 66 + (S.exit(F.u) && S.exit(e[4]) ? 14 : 0) + Math.min(15, 3 * ((F.c.bloqueio || 0) + (F.c.desvio || 0))) + (F.c.perdeu ? 8 : 0) + (F.a < 13 ? 8 : 0) : 0; }, (S, F) => {
    const e = S.kinMet(F), r = e[4], nb = F.L.filter(q => q[0] <= e[0] && (q[1] === 'bloqueio' || q[1] === 'desvio')).length, both = S.exit(F.u) && S.exit(r); return [`O reencontro com ${first(S.nm(r))}`, `${e[1] === 'encontrou' ? 'Encontrou' : 'Recebeu a chegada de'} ${S.nm(r)}, da mesma família, às ${S.hm(e[0])}${S.at(e[2], e[3])}${S.stats.first ? `, ${span(e[0] - S.stats.first)} depois do início da ameaça` : ''}.${nb ? ` Antes disso precisou mudar de caminho ${N(nb, 'vez', 'vezes')}.` : ''} ${both ? 'As duas pessoas deixaram a cidade.' : F.ok && S.lived(r) ? 'As duas pessoas sobreviveram.' : F.ok ? `${first(S.nm(r))} não sobreviveu.` : S.lived(r) ? `${first(S.nm(r))} sobreviveu.` : 'Nenhuma das duas sobreviveu.'}`, ['encontrou', 'encontrado', 'bloqueio', 'desvio'], [r]]; }],
  guia: [(S, F) => { const l = S.led(F); return l.length ? 62 + 9 * Math.min(5, l.length) : 0; }, (S, F) => { const l = S.led(F), e = l.e, k = l.filter(u => S.lived(u)).length + (F.ok ? 1 : 0), z = e[1] === 'chegou'; return [z ? 'O caminho até a área segura' : 'O caminho até um abrigo', `${S.names(l)} ${l.length > 1 ? 'seguiram' : 'seguiu'} ${first(F.n)} e ${l.length > 1 ? 'chegaram' : 'chegou'} ${z ? 'à área segura' : `a este abrigo: ${S.bname(e[4]) || 'um prédio'}`}, por volta das ${S.hm(e[0])}. ${k === l.length + 1 ? 'Todas as pessoas sobreviveram.' : `${k} de ${l.length + 1} sobreviveram.`}`, ['liderou', 'abrigou', 'chegou'], l]; }],
  porta: [(S, F) => { const l = refs(F, 'abriu'); return l.length ? 44 + 12 * Math.min(4, l.length) : 0; }, (S, F) => { const l = refs(F, 'abriu'), e = when(F, 'abriu'); return [l.length > 1 ? `A porta que se abriu para ${l.length} pessoas` : 'A porta que se abriu', `Abriu a porta de onde estava para ${S.names(l)}${l.length > 1 ? '. A primeira vez foi' : ''} às ${S.hm(e[0])}${S.at(e[2], e[3])}. ${outcome(S, l)}`, ['abriu'], l]; }],
  socorro: [(S, F) => { const l = refs(F, 'ajudou'); return l.length ? 42 + 11 * Math.min(5, l.length) + (F.c.cuidou ? 6 : 0) : 0; }, (S, F) => { const l = refs(F, 'ajudou'), e = when(F, 'ajudou'); return ['Quem parou para ajudar', `Socorreu ${S.names(l)}${l.length > 1 ? '. O primeiro socorro foi' : ''} às ${S.hm(e[0])}${S.at(e[2], e[3])}. ${outcome(S, l)}`, ['ajudou', 'cuidou'], l]; }],
  sacrificio: [(S, F) => { const g = F.g; return g && g.f === 'morreu' && (g.g === 'defender' || HELP[g.g] && g.w >= 0) ? 80 + (F.c.ajudou || F.c.abriu ? 8 : 0) : 0; }, (S, F) => { const g = F.g; return [g.g === 'defender' ? 'Até o fim' : 'A última tentativa', (g.g === 'defender' ? 'Morreu enquanto enfrentava criaturas' : `Morreu enquanto ${HELP[g.g]} ${S.nm(g.w)}`) + `, às ${S.hm(g.t)}${S.at(g.x, g.y)}. Causa: ${DEATH[g.c] || g.c || 'desconhecida'}${g.k >= 0 ? ` (${low(g.k)})` : ''}.${g.w >= 0 ? S.lived(g.w) ? ` ${first(S.nm(g.w))} sobreviveu.` : ` ${first(S.nm(g.w))} também não sobreviveu.` : ''}`, ['ajudou', 'abriu', 'perdeu'], g.w >= 0 ? [g.w] : []]; }],
  sozinho: [(S, F) => { const e = F.L.find(e => e[1] === 'chegou' && !e[4][0]); return e && F.ok && e[4][1] > 120 ? 40 + Math.min(30, e[4][1] / 30) + 4 * Math.min(5, F.c.bloqueio || 0) : 0; }, (S, F) => { const e = F.L.find(e => e[1] === 'chegou' && !e[4][0]), nb = F.L.filter(q => q[0] <= e[0] && (q[1] === 'bloqueio' || q[1] === 'desvio')).length; return ['Sem companhia até a área segura', `Saiu de um ponto a cerca de ${Math.round(e[4][1] / 10) * 10} m dali e chegou a pé à área segura, sem ninguém do grupo ou da família por perto, às ${S.hm(e[0])}.${nb ? ` No caminho, precisou mudar de rota ${N(nb, 'vez', 'vezes')}.` : ''}`, ['chegou', 'bloqueio', 'desvio'], []]; }],
  desvios: [(S, F) => { const n = (F.c.bloqueio || 0) + (F.c.desvio || 0); return n > 2 && F.ok ? 34 + 7 * Math.min(8, n) : 0; }, (S, F) => { const b = F.c.bloqueio || 0, d = F.c.desvio || 0; return [`${b + d} mudanças de caminho`, `Precisou mudar de caminho ${b + d} vezes: ${[b ? `${b} por passagem bloqueada` : '', d ? `${d} por perigo à frente` : ''].filter(Boolean).join(' e ')}. Mesmo assim, sobreviveu.`, ['bloqueio', 'desvio'], []]; }],
  telhado: [(S, F) => F.c.guincho ? 80 : F.c.telhado && F.ok ? 47 : 0, (S, F) => { const e = when(F, 'telhado'), k = LS(F, 'guincho'); return k ? ['Do telhado para o helicóptero', `${e ? `Subiu ao telhado às ${S.hm(e[0])}${S.at(e[2], e[3])} e saiu` : 'Saiu do telhado'} pelo guincho de um helicóptero às ${S.hm(k[0])}.`, ['telhado', 'guincho'], []] : ['Refúgio no telhado', `Subiu ao telhado para escapar às ${S.hm(e[0])}${S.at(e[2], e[3])} e sobreviveu.`, ['telhado', 'saltou'], []]; }],
  volta: [(S, F) => F.c.revertido && F.ok ? 92 : 0, (S, F) => { const m = when(F, 'mordido'), r = LS(F, 'revertido'); return ['De volta', `${m ? `Sofreu uma mordida às ${S.hm(m[0])}${S.at(m[2], m[3])}, transformou-se` : 'Transformou-se'}${r[4] ? ` às ${S.hm(r[4])}` : ''} e voltou ao normal às ${S.hm(r[0])}${S.at(r[2], r[3])}.`, ['mordido', 'adoeceu', 'revertido'], []]; }],
  mordida: [(S, F) => { const g = F.g; return F.c.mordido && F.c.curado && F.ok ? 84 : g && g.f === 'virou' && F.c.mordido && g.h ? 82 + (g.z ? 10 : 0) : g && g.f === 'virou' && F.c.mordido ? 36 : 0; }, (S, F) => { const e = when(F, 'mordido'), g = F.g, c = LS(F, 'curado'); return c && F.ok ? ['A mordida que não venceu', `Sofreu uma mordida às ${S.hm(e[0])}${S.at(e[2], e[3])} e se livrou da infecção às ${S.hm(c[0])}, ${span(c[0] - e[0])} depois.`, ['mordido', 'adoeceu', 'curado', 'isolado'], []] : [g.h ? 'Uma ferida escondida' : 'Depois da mordida', `Sofreu uma mordida às ${S.hm(e[0])}${S.at(e[2], e[3])}${g.h ? ' e escondeu o ferimento' : ''}. A transformação veio ${span(g.t - e[0])} depois${g.z ? ', dentro da área segura' : ''}.`, ['mordido', 'adoeceu', 'examinado'], []]; }],
  perda: [(S, F) => { const l = refs(F, 'perdeu'); return l.length > 1 && F.ok ? 50 + 9 * Math.min(4, l.length) : 0; }, (S, F) => { const l = refs(F, 'perdeu'); return ['Quem ficou', `Perdeu ${S.names(l)}. Sobreviveu.`, ['perdeu'], l]; }],
  ninho: [(S, F) => F.c.ninho && F.c.comunicou ? 66 : F.c.ninho ? 38 : 0, (S, F) => { const e = when(F, 'ninho'), c = when(F, 'comunicou'); return ['Alguém viu o ninho', `${S.lifeText(e)}, às ${S.hm(e[0])}${c ? `, e avisou as autoridades às ${S.hm(c[0])}` : ''}.`, ['ninho', 'comunicou'], []]; }],
  luz: [(S, F) => F.c.consertouluz ? 60 : 0, (S, F) => { const e = when(F, 'consertouluz'); return ['A luz de volta', `Consertou a rede elétrica do quarteirão às ${S.hm(e[0])}${S.at(e[2], e[3])}${F.c.choque ? ', depois de levar um choque na primeira tentativa' : ''}.`, ['apagou', 'consertouluz', 'choque', 'avisouluz'], []]; }],
  deixado: [(S, F) => F.c.abandonado && F.ok ? 50 : F.L.some(e => e[1] === 'abandonou' && !S.lived(e[4])) ? 45 : 0, (S, F) => { const e = F.c.abandonado && F.ok ? when(F, 'abandonado') : F.L.find(e => e[1] === 'abandonou' && !S.lived(e[4])); return e[1] === 'abandonado' ? ['Ficou para trás e sobreviveu', `Às ${S.hm(e[0])}${S.at(e[2], e[3])}, ${S.nm(e[4])} foi embora sem ajudar. Mesmo assim, sobreviveu.`, ['abandonado', 'ajudado'], [e[4]]] : ['Quem ficou para trás', `Deixou ${S.nm(e[4])} para trás às ${S.hm(e[0])}${S.at(e[2], e[3])}. ${first(S.nm(e[4]))} não sobreviveu.`, ['abandonou'], [e[4]]]; }],
  defesa: [(S, F) => F.c.matou ? 50 + 10 * Math.min(4, F.c.matou) : 0, (S, F) => { const n = F.c.matou, e = when(F, 'matou'); return ['Frente a frente', `Enfrentou e derrubou ${N(n, 'criatura', 'criaturas')}${n > 1 ? '. A primeira foi' : ''} às ${S.hm(e[0])}${S.at(e[2], e[3])}. ${F.ok ? 'Sobreviveu.' : 'Não sobreviveu.'}`, ['matou', 'ferido'], []]; }],
  salvo: [(S, F) => F.c.salvo && F.ok ? 43 + 3 * Math.min(4, F.c.salvo) : 0, (S, F) => { const e = when(F, 'salvo'); return ['Por pouco', `${S.lifeText(e)}, às ${S.hm(e[0])}. Sobreviveu.`, ['salvo', 'viu', 'ferido'], typeof e[4][1] === 'number' ? [e[4][1]] : []]; }],
  escombros: [(S, F) => F.c.escombros && F.ok ? 60 : 0, (S, F) => { const e = when(F, 'escombros'); return ['Debaixo do prédio', `Estava dentro de um prédio que desabou às ${S.hm(e[0])}${S.at(e[2], e[3])} e sobreviveu.`, ['escombros', 'ferido', 'ajudado', 'internado'], []]; }],
  batida: [(S, F) => F.c.acidentado && F.ok ? 57 : 0, (S, F) => { const e = when(F, 'acidentado'); return ['Depois da batida', `${S.lifeText(e)}, às ${S.hm(e[0])}. Sobreviveu.`, ['embarcou', 'acidentado'], []]; }],
  zona: [(S, F) => F.c.zonacaiu && F.ok ? 52 : 0, (S, F) => { const e = when(F, 'zonacaiu'); return ['A área segura não era segura', `Estava na área segura quando criaturas entraram, às ${S.hm(e[0])}, e sobreviveu.`, ['chegou', 'zonacaiu', 'escapou'], []]; }],
  levado: [(S, F) => F.g && F.g.f === 'levado' ? 42 : 0, (S, F) => [`O desaparecimento de ${first(F.n)}`, `Alienígenas levaram ${first(F.n)} às ${S.hm(F.g.t)}${S.at(F.g.x, F.g.y)}. Não há mais registros depois disso.`, ['viu'], []]],
  triagem: [(S, F) => F.c.barrado && F.g && F.g.f === 'virou' ? 56 : 0, (S, F) => { const e = when(F, 'barrado'); return ['A triagem estava certa', `A triagem recusou a entrada às ${S.hm(e[0])}${S.at(e[2], e[3])}. ${span(F.g.t - e[0])} depois, veio a transformação.`, ['barrado', 'mordido', 'examinado'], []]; }],
  aviso: [(S, F) => { let n = 0; for (const e of F.L) if (e[1] === 'gritou') n += e[4]; return n > 7 ? 34 + Math.min(26, n / 3) : 0; }, (S, F) => { let n = 0; for (const e of F.L) if (e[1] === 'gritou') n = Math.max(n, e[4]); const k = F.c.gritou, e = when(F, 'gritou'); return ['O grito na rua', `Gritou avisos ${N(k, 'vez', 'vezes')} para quem estava em volta, a partir das ${S.hm(e[0])}${S.at(e[2], e[3])}. No maior deles, ${n} pessoas ouviram. ${F.ok ? 'Sobreviveu.' : 'Não sobreviveu.'}`, ['gritou'], []]; }],
  fuga: [(S, F) => F.c.escapou > 1 && F.ok ? 32 + 6 * Math.min(5, F.c.escapou) : 0, (S, F) => { const m = Math.min(...F.L.filter(e => e[1] === 'escapou').map(e => e[4])); return ['Mais rápido que elas', `Despistou criaturas ${F.c.escapou} vezes. A mais próxima chegou a ${m} m.`, ['escapou'], []]; }],
  partida: [(S, F) => F.g && F.g.f === 'saiu' && F.c.embarcou ? 26 : 0, (S, F) => { const e = LS(F, 'embarcou'); return ['A saída da cidade', `${S.lifeText(e)}, às ${S.hm(e[0])}. ${S.endText(F.g)}`, ['embarcou', 'desembarcou'], []]; }],
};
export const TALE_KEYS = Object.keys(TALES);

export class Story {
  initStory() { this.chron = []; this.bands = new Map(); this.favs = new Set(); this.mark = {}; this.goneTr = 0; }
  // ---------- registro, a cada segundo ----------
  tickStory() {
    const A = this.A, t = this.t, tt = Math.min(65535, Math.round(t)), hot = this.hostiles() > 0; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] < 2) {
      const o = i * NT, n = A.trN[i], x = Math.round(A.x[i]), y = Math.round(A.y[i]); if (!n) this.pin(i, x, y, tt); else { const k = o + n - 1, dx = x - A.trX[k], dy = y - A.trY[k], d = dx * dx + dy * dy; if (d > 400 || d > 36 && n < 2) this.pin(i, x, y, tt); else if (d > 36) { const ux = A.trX[k] - A.trX[k - 1], uy = A.trY[k] - A.trY[k - 1]; if (dx * ux + dy * uy < .82 * Math.sqrt(d * (ux * ux + uy * uy))) this.pin(i, x, y, tt); } } // ponto novo a cada 20 m, em cada curva e logo na primeira saída, para que uma ida curta também apareça
      const L = A.lead[i]; if (hot && L >= 0 && A.fac[i] === 0) this.together(i, L);
    }
    if (this.zones.length) this.zoneWatch(); this.milestones(hot);
  }
  // guarda um ponto; quando a lista enche, a parte antiga perde metade dos pontos e mantém o desenho geral
  pin(i, x, y, t) { const A = this.A, o = i * NT; let n = A.trN[i]; if (n === NT) { let m = 1; for (let k = 2; k < NT; k += k < 27 ? 2 : 1) { A.trX[o + m] = A.trX[o + k]; A.trY[o + m] = A.trY[o + k]; A.trT[o + m] = A.trT[o + k]; m++; } n = m; } A.trX[o + n] = x; A.trY[o + n] = y; A.trT[o + n] = t; A.trN[i] = n + 1; }
  trackList(i, max = NT) { const A = this.A, o = i * NT, n = A.trN[i], l = [], q = Math.max(1, n / max); for (let k = 0; k < n; k += q) { const j = o + (k | 0); l.push([A.trX[j], A.trY[j], A.trT[j]]); } const e = l[l.length - 1], x = Math.round(A.x[i]), y = Math.round(A.y[i]); const p = [x, y, Math.round(this.t)]; if (!e || hyp(e[0] - x, e[1] - y) > 3) l.push(p); else l[l.length - 1] = p; /* a linha termina exatamente onde a pessoa está */ return l; }
  // tempo em que cada pessoa andou ao lado de quem lidera, só enquanto há perigo na cidade
  together(i, L) {
    const A = this.A; if (!A.alive[L] || A.fac[L] !== 0 || L === i) return; const u = A.uid[L]; if (A.togU[i] !== u) { A.togU[i] = u; A.tog[i] = 0; } const near = A.inb[i] >= 0 ? A.inb[L] === A.inb[i] : A.ride[i] > 0 ? A.ride[L] === A.ride[i] : A.inb[L] === -1 && sqr(A.x[i] - A.x[L]) + sqr(A.y[i] - A.y[L]) < 2025; if (!near) return;
    const s = ++A.tog[i]; if (s < 45) return; let B = this.bands.get(u); if (!B) this.bands.set(u, B = { t0: Math.max(0, Math.round(this.t - 45)), x: Math.round(A.x[L]), y: Math.round(A.y[L]), m: {} }); B.m[A.uid[i]] = s; if (s === 45) this.life(i, 'juntos', A.x[i], A.y[i], u);
  }
  zoneWatch() { const A = this.A; for (const z of this.zones) { let n = 0; this.eachNear(z.x, z.y, z.r, 1, j => { if (!NEST[A.sp[j]] && sqr(A.x[j] - z.x) + sqr(A.y[j] - z.y) < z.r * z.r) n++; }); if (n) { if (!z.brk) { this.log('perda', 'Criaturas entraram na área segura' + this.at(z.x, z.y), z.x, z.y); this.eachNear(z.x, z.y, z.r, 0, j => { if (A.fac[j] === 0 && sqr(A.x[j] - z.x) + sqr(A.y[j] - z.y) < z.r * z.r) this.life(j, 'zonacaiu', A.x[j], A.y[j]); }); } z.brk = this.t; } else if (z.brk && this.t - z.brk > 30) z.brk = 0; } }
  // marcos da partida, medidos nas estatísticas reais
  milestones(hot) {
    const M = this.mark, s = this.stats, up = (k, v, steps, f, kind = 'marco') => { const a = M[k] || 0; let b = a; for (const q of steps) if (v >= q && q > b) b = q; if (b > a) { M[k] = b; this.chronicle(kind, f(b)); } }, big = [50, 100, 250, 500, 1000, 2500, 5000, 10000], F = n => n.toLocaleString('pt-BR');
    up('dead', s.dead, [10, ...big], n => `${F(n)} mortes desde o início`, 'perda'); up('evac', s.evac, big, n => `${F(n)} pessoas já deixaram a cidade`, 'evac'); up('kill', s.killed, [25, ...big.slice(1)], n => `${F(n)} criaturas eliminadas`); up('turn', s.turned, [10, ...big], n => `${F(n)} pessoas transformadas`, 'perda'); up('fall', s.bDestroyed, [1, 10, ...big], n => n > 1 ? `${F(n)} prédios destruídos` : 'Primeiro prédio destruído', 'perda'); up('help', s.helped, [10, ...big], n => `${F(n)} socorros entre moradores`); up('kin', s.reunited, [10, ...big], n => `${F(n)} reencontros entre familiares`);
    if (hot) M.hot = 1; else if (M.hot && s.first && this.t - s.last > 20) { M.hot = 0; this.chronicle('marco', 'Nenhuma criatura ativa na cidade'); }
  }
  chronicle(k, n, x, y) { const L = this.chron, t = Math.round(this.t), w = WT[k] || 1; for (let q = L.length - 1; q >= 0 && t - L[q].t < 60; q--) if (L[q].n === n) return; L.push({ t, k, n, x, y, w }); if (L.length > 320) { let b = 4; for (let q = 4; q < 200; q++) if (L[q].w < L[b].w) b = q; L.splice(b, 1); } }
  // ---------- fatos registrados por outros módulos ----------
  // chegada a pé a uma área segura: quantas pessoas do mesmo grupo ou da mesma família vieram junto e a que distância começou a caminhada
  reached(i, from) { const A = this.A, L = A.lead[i], f = A.fam[i]; let n = 0; this.eachNear(A.x[i], A.y[i], 24, 0, j => { if (j !== i && A.fac[j] === 0 && sqr(A.x[j] - A.x[i]) + sqr(A.y[j] - A.y[i]) < 576 && (A.lead[j] === i || L >= 0 && (j === L || A.lead[j] === L) || f >= 0 && A.fam[j] === f)) n++; }); this.life(i, 'chegou', A.x[i], A.y[i], [n, Math.round(hyp(A.x[i] - from[0], A.y[i] - from[1]))]); }
  // criatura abatida: quem a derrubou e quem ela estava perseguindo
  noteKill(i, by, cause) {
    const A = this.A, t = A.tgt[i], civ = by >= 0 && A.alive[by] && A.fac[by] === 0; if (civ) this.life(by, 'matou', A.x[by], A.y[by], A.sp[i]); if (t < 0 || t === by || !A.alive[t] || A.fac[t] !== 0 || A.inb[t] !== A.inb[i] || sqr(A.x[t] - A.x[i]) + sqr(A.y[t] - A.y[i]) > 196) return;
    const q = by >= 0 && A.sq[by] >= 0 ? this.squads.get(A.sq[by]) : null; this.life(t, 'salvo', A.x[t], A.y[t], [A.sp[i], civ ? A.uid[by] : q ? q.name : by >= 0 && A.alive[by] ? SPECIES[A.sp[by]].name : '', cause]);
  }
  // o que se sabe da pessoa no instante em que ela sai de cena: o que fazia, por quem, o que a atingiu e por onde andou
  lastFacts(i, f, by) {
    const A = this.A, P = A.pl[i], o = {}; if (P) { o.g = P.g; const s = P.s[P.k], T = s && s.T && s.T.uid >= 0 ? s.T.uid : (P.s.find(q => q.T && q.T.uid >= 0) || { T: {} }).T.uid; if (T >= 0) o.w = T; } if (by >= 0 && A.alive[by]) o.k = A.sp[by]; if (this.zoneAt(A.x[i], A.y[i], 0)) o.z = 1; if (A.isk[i] & 4) o.h = 1;
    if (f === 'morreu' && !this.mark.d1) { this.mark.d1 = 1; this.chronicle('perda', `Primeira morte: ${nameOf(i, A.fam[i])}`, Math.round(A.x[i]), Math.round(A.y[i])); } if (f === 'virou' && !this.mark.v1) { this.mark.v1 = 1; this.chronicle('perda', `Primeira transformação: ${nameOf(i, A.fam[i])}`, Math.round(A.x[i]), Math.round(A.y[i])); }
    const L = this.lives.get(A.uid[i]); if (L && L.length > 1 && (this.goneTr < 1500 || this.favs.has(A.uid[i]))) { this.goneTr++; o.tr = this.trackList(i, 18); } return o;
  }
  // diário cheio: sai primeiro o fato mais comum e mais antigo
  trimLife(L) { let k = L.findIndex((e, q) => q > 1 && q < L.length - 6 && PLAIN.has(e[1])); if (k < 0) k = 4; L.splice(k, 1); }
  // ---------- consultas (só leitura) ----------
  hm(t) { const h = (this.h0 + t / 60) % 24; return `${String(h | 0).padStart(2, '0')}:${String(h % 1 * 60 | 0).padStart(2, '0')}`; }
  at(x, y) { const s = this.placeName(x, y); return s ? inSt(s) : ''; }
  nm(u) { const g = this.gone.get(u); return g ? g.n : this.who(u); } // nome como a pessoa era conhecida
  names(l) { const n = l.slice(0, 3).map(u => this.nm(u)); return l.length > 3 ? n.join(', ') + ` e mais ${N(l.length - 3, 'pessoa', 'pessoas')}` : list(n); }
  uidMap(f = 0) { const A = this.A, M = new Map(); for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] <= f) M.set(A.uid[i], i); return M; }
  lived(u) { const g = this.gone.get(u); return g ? g.f === 'saiu' : u >= 0; } exit(u) { const g = this.gone.get(u); return !!g && g.f === 'saiu'; }
  band(u) { const B = this.bands.get(u); return B ? Object.entries(B.m).map(([k, s]) => [+k, s]).filter(q => q[1] >= 60).sort((a, b) => b[1] - a[1] || a[0] - b[0]) : []; }
  famOf(u, M) { const g = this.gone.get(u); if (g) return g.o; const i = (M || this.uidM || this.uidMap()).get(u); return i === undefined ? -1 : this.A.fam[i]; }
  kinMet(F) { const t0 = this.stats.first || 0; for (const e of F.L) if ((e[1] === 'encontrou' || e[1] === 'encontrado') && e[0] >= t0 && F.fam >= 0 && this.famOf(e[4]) === F.fam) return e; return null; }
  // quem andava junto e chegou ao mesmo lugar, na mesma hora
  led(F) { const B = this.bands.get(F.u), out = []; if (!B) return out; for (const e of F.L) if (e[1] === 'abrigou' || e[1] === 'chegou') { for (const k in B.m) { const u = +k; if (!out.includes(u) && (this.lives.get(u) || []).some(q => q[1] === e[1] && (e[1] === 'chegou' || q[4] === e[4]) && Math.abs(q[0] - e[0]) < 40)) { out.push(u); out.e = out.e || e; } } if (out.length) break; } return out; }
  facts(u, M) {
    const A = this.A, g = this.gone.get(u), i = g ? -1 : M.get(u); if (!g && i === undefined) return null; const L = (this.lives.get(u) || []).filter(e => this.over || i < 0 || !this.secret(i, e[1])), c = {}; for (const e of L) c[e[1]] = (c[e[1]] || 0) + 1;
    const s = i >= 0 && A.fac[i] === 1 ? SPECIES[A.sp[i]] : null, q = s && this.squads.get(A.sq[i]); return { u, i, g, L, c, n: s ? s.name + (q && q.name !== s.name ? ` (${q.name.toLowerCase()})` : '') : g ? g.n : nameOf(i, A.fam[i]), a: s ? 0 : g ? g.a : A.age[i], p: s ? 'Tropas' : PROF[g ? g.p : A.prof[i]], fam: s ? -1 : g ? g.o : A.fam[i], ok: !g || g.f === 'saiu' };
  }
  tale(F) { let b = null, v = 0; for (const k of TALE_KEYS) { const s = TALES[k][0](this, F); if (s > v) { v = s; b = k; } } return b ? { k: b, v: v + Math.min(12, 1.5 * Object.keys(F.c).length), F } : null; }
  fate(F) { const A = this.A, i = F.i; if (F.g) return { k: F.g.f, t: F.g.t, n: this.endText(F.g) }; const b = A.inb[i], z = b === -1 && this.zoneAt(A.x[i], A.y[i], 0), H = A.ride[i] > 0 ? this.hauls.get(A.ride[i]) : null; return { k: 'aqui', n: z ? 'Está na área segura.' : b >= 0 ? `Está em ${this.bname(b)}.` : H ? `Está a bordo: ${this.haulName(H).toLowerCase()}.` : 'Está' + (this.at(A.x[i], A.y[i]) || ' na rua') + '.' }; }
  card(q) { const F = q.F, [title, head, hi, w] = q.k ? TALES[q.k][1](this, F) : [F.n, F.L.length ? `${N(F.L.length, 'acontecimento registrado', 'acontecimentos registrados')} até agora.` : 'Ainda sem acontecimentos marcantes.', [], []]; return { u: F.u, i: F.i, n: F.n, a: F.a, p: F.p, k: q.k || '', v: Math.round(q.v || 0), title, head: head.replace(/ {2,}/g, ' ').replace(/(não |das duas |dessas pessoas )?(sobreviveu|sobreviveram)/g, (m, no) => no || this.over ? m : m + ' até agora'), /* com a partida em andamento, nada está decidido */ fate: this.fate(F), fav: this.favs.has(F.u) ? 1 : 0, hi, w }; }
  // os casos mais marcantes, sem repetir pessoas e com o máximo de variedade; quem o jogador acompanha vem primeiro
  stories(n = 8) {
    const M = this.uidM = this.uidMap(), all = [], out = [], cnt = {}, used = new Set(); for (const u of this.lives.keys()) { const F = this.facts(u, M), q = F && this.tale(F); if (q) all.push(q); } all.sort((a, b) => b.v - a.v || a.F.u - b.F.u); const add = q => { const c = this.card(q); out.push(c); cnt[q.k] = (cnt[q.k] || 0) + 1; used.add(c.u); for (const u of c.w) used.add(u); };
    for (const u of this.favs) { const F = this.facts(u, M); if (F) add(this.tale(F) || { k: '', v: 0, F }); } const base = out.length; for (let lim = 1; lim < 5 && out.length < n + base; lim++) for (const q of all) { if (out.length >= n + base) break; if ((cnt[q.k] || 0) >= lim || used.has(q.F.u)) continue; add(q); } this.uidM = null; return { l: out, total: all.length, t: this.t };
  }
  // história completa de uma pessoa: resumo, linha do tempo, quem aparece nela e por onde passou
  storyOf(u) {
    const M = this.uidM = this.uidMap(1), F = this.facts(u, M); if (!F) { this.uidM = null; return null; } const c = this.card(this.tale(F) || { k: '', v: 0, F }), H = new Set(c.hi), who = [], add = v => { if (v >= 0 && v !== u && !who.some(q => q.u === v) && who.length < 8) { const g = this.gone.get(v), i = g ? -1 : M.get(v) ?? -1; if (g || i >= 0) who.push({ u: v, i, n: this.nm(v), f: g ? g.f : 'aqui' }); } };
    for (const v of c.w) add(v); for (const e of F.L) if (['encontrou', 'encontrado', 'ajudou', 'ajudado', 'abriu', 'acolhido', 'perdeu', 'abandonou', 'abandonado', 'juntos', 'cuidou'].includes(e[1])) add(e[4]); c.ev = F.L.map(e => ({ t: e[0], k: e[1], n: this.lifeText(e), x: e[2], y: e[3], hi: H.has(e[1]) ? 1 : 0 })); c.who = who; c.tr = F.g ? F.g.tr || [] : this.trackList(F.i); this.uidM = null; return c;
  }
  favCmd(m) { const u = m.u; if (!this.gone.has(u) && !this.uidMap().has(u)) return { err: 'Esta pessoa não está nos registros' }; if (m.v === 0 || m.v === undefined && this.favs.has(u)) this.favs.delete(u); else { if (this.favs.size >= 12) return { err: 'Dá para guardar até 12 histórias' }; this.favs.add(u); } return { ok: 1, on: this.favs.has(u) ? 1 : 0 }; }
  // quem o jogador guardou: posição para o mapa e aviso quando algo acontece. Só leitura: a simulação não muda por causa disso
  favList() { if (!this.favs.size) return null; const A = this.A, M = this.uidMap(1); return [...this.favs].map(u => { const g = this.gone.get(u), i = g ? -1 : M.get(u) ?? -1; return { u, i, n: g || i < 0 || A.fac[i] === 0 ? this.nm(u) : SPECIES[A.sp[i]].name, f: g ? g.f : '', x: Math.round(g ? g.x : i >= 0 ? A.x[i] : 0), y: Math.round(g ? g.y : i >= 0 ? A.y[i] : 0) }; }); }
  favNote(i, u, e) { if (!PLAIN.has(e[1]) && !this.secret(i, e[1])) this.ev({ t: 'pessoa', u, n: this.nm(u), m: this.lifeText(e), x: e[2], y: e[3] }); }
  favGone(u) { const g = this.gone.get(u); if (g && this.favs.has(u)) this.ev({ t: 'pessoa', u, n: g.n, m: this.endText(g).split('. Causa')[0].replace(/\.$/, ''), x: g.x, y: g.y, bad: g.f === 'saiu' ? 0 : 1 }); }
  // prédio com mais moradores perto de um ponto (o tutorial mostra um deles)
  fullest(x, y, R = 90) { const w = this.w, A = this.A; let b = null, n = 0; w.near(w.bhash, x, y, R, k => { if (hyp(w.bx[k] - x, w.by[k] - y) > R) return; const l = this.occ.get(k), m = l ? l.filter(i => A.fac[i] === 0).length : 0; if (m > n) { n = m; b = k; } }); return b === null ? null : { b, n, x: w.bx[b], y: w.by[b] }; }
  dumpStory() { return { chron: this.chron, bands: [...this.bands], favs: [...this.favs], mark: this.mark, goneTr: this.goneTr }; }
  loadStory(d) { if (!d) { for (const l of this.logs) this.chron.push({ t: Math.round(l.t), k: l.k, n: l.m, x: l.x, y: l.y, w: WT[l.k] || 1 }); return; } this.chron = d.chron; this.bands = new Map(d.bands); this.favs = new Set(d.favs); this.mark = d.mark; this.goneTr = d.goneTr || 0; }
}
