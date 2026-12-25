// Conquistas: durante a partida a simulação mede fatos (onde houve infecção, tempo de tempestade com ameaças, quem saiu em transporte)
// e monta uma ficha de resultado. Toda conquista é julgada só por essa ficha: nenhuma depende de apertar um botão.
import { hyp } from './util.js';
import { CATALOG } from './catalog.js';
import { SP, FAC } from './species.js';
const SQK = new Set(['esquadra', 'veiculo', 'blindado', 'tanque', 'heli', 'aviao', 'drone', 'barco']), HEAVY = new Set(['artilharia', 'morteiro', 'ataque', 'barragem', 'bombardeio']), BY_FOOT = new Set(['própria', 'de carro', 'saída', 'teletransporte']);
export const isTroop = e => SQK.has(e.kind), isHeavy = e => HEAVY.has(e.kind) && e.dmg > 0;
const GIANTS = ['colosso', 'marchador', 'escavador'];

export class Feats {
  initFeats() { this.fe = { inf: 0, box: null, storm: 0, dark: 0, high: 0, ev: 0, bus: 0, reun: 0, ld: 0 }; this.tape = this.scn.day ? [] : null; this.fin = null; }
  // no desafio, cada ordem fica registrada com o passo em que foi dada: refazendo a partida com elas dá para conferir a pontuação
  record(m) { if (this.tape && m.c !== 'seguir' && m.c !== 'pmg' && this.tape.length < 8000) this.tape.push([this.tick, JSON.parse(JSON.stringify(m))]); }
  // cada infecção e cada transformação alarga a área atingida
  infAt(x, y, n) { const f = this.fe, b = f.box; f.inf += n; if (!b) f.box = [x, y, x, y]; else { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }
  tickFeats() { const f = this.fe; if (!this.hostiles()) return; if (this.wx.storm > .5) f.storm++; if (this.pe) f.dark = Math.max(f.dark, this.pe.out); }
  // só contam as saídas depois que a ameaça apareceu, e de quem não levava a infecção
  leftBy(how, sick) { if (!this.stats.first || sick) return; this.fe.ev++; if (!BY_FOOT.has(how)) this.fe.bus++; }
  // ficha da partida: só números medidos. `ok` diz se ela vale para conquistas e recordes
  // Terminada a partida, a ficha não muda mais: o que acontecer se a pessoa continuar na cidade não conta
  sheet() { return this.fin || this.measureSheet(); }
  measureSheet() {
    const s = this.stats, f = this.fe, g = this.gov, m = this.scn, R = this.rules, b = f.box, o = this.over; let troops = 0, heavy = 0, built = 0, big = 0; for (const k in s.used) { const e = CATALOG[k], n = s.used[k]; if (isTroop(e)) troops += n; else if (isHeavy(e)) heavy += n; else built += n; } for (const k of GIANTS) big += s.bySp[SP[k]] || 0;
    return { mid: m.mid || '', mode: m.mode || 'livre', day: m.day?.id || '', on: m.day?.on ? 1 : 0, code: m.day?.code || '', city: this.city.id, cname: this.city.name, ok: !R.freeMoney && !R.unlockAll && m.mode !== 'sandbox' && m.mode !== 'tutorial' ? 1 : 0, t: Math.round(this.t), pop0: this.pop0, alive: this.facN[FAC.CITY], evac: s.evac, leaked: s.leaked, lost: Math.max(0, this.pop0 - this.facN[FAC.CITY] - s.evac), saved: f.ev, bus: f.bus, foes: s.spawned + s.turned, killed: s.killed, peak: s.peak, first: Math.round(s.first), last: Math.round(s.last), big, colossus: s.bySp[SP.colosso] || 0, high: f.high,
      inf: f.inf, area: b ? Math.round(hyp(b[2] - b[0], b[3] - b[1])) : 0, confirmed: s.confirmed || 0, cured: s.cured, nestsK: s.nestsKilled || 0, nests: this.nests.length, bLost: s.bDestroyed, nb: this.w.nb, fires: s.extinguished, storm: f.storm, dark: f.dark, out: this.pe ? this.pe.out : 0, troops, heavy, built, spent: Math.round(g.spent), start: Math.round(g.start), shots: s.shots, friendly: s.friendly, hoisted: s.hoisted || 0, reun: f.reun, approval: g.approval, ld: f.ld, over: o ? { win: o.win ? 1 : 0, total: o.score.total, grade: o.score.grade, t: Math.round(o.t), text: o.text } : null };
  }
  dumpFeats() { return { ...this.fe, tape: this.tape, fin: this.fin }; }
  loadFeats(d) { if (d) { const { tape, fin, ...f } = d; Object.assign(this.fe, f); if (tape && this.tape) this.tape = tape; if (fin) this.fin = fin; } this.fe.ld = 1; }
}

// ---------- lista de conquistas: [grupo, id, nome, o que fazer, ficha → valor, alvo]. As de trajetória (T) olham o histórico guardado ----------
const won = R => !!R.over && !!R.over.win, foes = (R, n) => won(R) && R.foes >= Math.max(n, R.pop0 * .02), yes = c => c ? 1 : 0, safe = R => (R.alive + R.evac - R.leaked) / Math.max(1, R.pop0), up = R => R.foes >= 20;
export const GROUPS = { inv: 'Invasões', pes: 'Pessoas', cid: 'Cidade', sau: 'Saúde e ninhos', lim: 'Com limites', tra: 'Trajetória' };
export const FEATS = [
  ['inv', 'resistiu', 'A cidade resistiu', 'Vença uma invasão de pelo menos 20 criaturas.', R => yes(foes(R, 20)), 1],
  ['inv', 'poucas', 'Poucas perdas', 'Vença uma invasão de pelo menos 40 criaturas perdendo no máximo 3% dos moradores.', R => yes(foes(R, 40) && R.lost <= R.pop0 * .03), 1],
  ['inv', 'nenhuma', 'Ninguém ficou para trás', 'Vença uma invasão de pelo menos 40 criaturas sem perder nenhum morador.', R => yes(foes(R, 40) && R.lost === 0), 1],
  ['inv', 'mare', 'Contra a maré', 'Vença uma partida em que havia, ao mesmo tempo, pelo menos uma criatura para cada oito moradores (mínimo de 80).', R => yes(won(R) && R.peak >= Math.max(80, R.pop0 / 8)), 1],
  ['inv', 'gigante', 'O gigante caiu', 'Vença uma partida em que pelo menos um colosso foi derrubado.', R => yes(won(R) && R.colossus > 0), 1],
  ['inv', 'contato', 'Contato encerrado', 'Vença o modo Invasão alienígena.', R => yes(R.mode === 'alien' && won(R)), 1],
  ['inv', 'frentes', 'Três frentes', 'Vença o modo Multiespécies.', R => yes(R.mode === 'multi' && won(R)), 1],
  ['inv', 'vinte', 'Vinte minutos', 'Complete o modo Sobrevivência com pelo menos metade dos moradores a salvo.', R => yes(R.mode === 'sobrevivencia' && won(R) && safe(R) >= .5), 1],
  ['pes', 'fuga1', 'Rota de fuga', 'Retire 100 pessoas da cidade durante uma invasão de pelo menos 20 criaturas.', R => up(R) ? R.saved : 0, 100],
  ['pes', 'fuga2', 'Comboio', 'Retire 500 pessoas da cidade durante uma invasão de pelo menos 20 criaturas.', R => up(R) ? R.saved : 0, 500],
  ['pes', 'fuga3', 'Êxodo', 'Retire 2.000 pessoas da cidade durante uma invasão de pelo menos 20 criaturas.', R => up(R) ? R.saved : 0, 2000],
  ['pes', 'linha', 'Linha de resgate', 'Durante uma invasão de pelo menos 20 criaturas, leve 150 pessoas para fora da cidade em ônibus, helicópteros, barcos ou trens.', R => up(R) ? R.bus : 0, 150],
  ['pes', 'telhado', 'Resgate no telhado', 'Retire 5 pessoas de telhados com guincho de helicóptero, na mesma partida.', R => R.hoisted, 5],
  ['pes', 'familias', 'De volta para casa', 'Vença uma partida em que 20 pessoas reencontraram a família durante a invasão.', R => won(R) ? R.reun : 0, 20],
  ['pes', 'confianca', 'Governo de confiança', 'Vença uma invasão de pelo menos 40 criaturas com aprovação de 75% ou mais.', R => yes(foes(R, 40) && R.approval >= .75), 1],
  ['cid', 'depe', 'De pé', 'Vença uma invasão de pelo menos 60 criaturas sem nenhum prédio desabar.', R => yes(foes(R, 60) && R.bLost === 0), 1],
  ['cid', 'preservada', 'Cidade preservada', 'Vença uma partida com três gigantes derrubados (colossos, marchadores ou escavadores) e 99% dos prédios de pé.', R => yes(won(R) && R.big >= 3 && R.bLost <= R.nb * .01), 1],
  ['cid', 'olho', 'No olho da tempestade', 'Vença uma partida com pelo menos 90 segundos de tempestade durante a invasão e 80% dos moradores a salvo.', R => yes(won(R) && R.storm >= 90 && safe(R) >= .8), 1],
  ['cid', 'acesa', 'Cidade acesa', 'Vença depois de um apagão em 40% dos prédios durante a invasão, com a luz de volta em pelo menos 90%.', R => yes(won(R) && R.dark >= .4 && R.out <= .1), 1],
  ['cid', 'brigada', 'Brigada', 'Durante uma invasão de pelo menos 20 criaturas, apague incêndios em 20 prédios.', R => up(R) ? R.fires : 0, 20],
  ['sau', 'cordao', 'Cordão sanitário', 'Vença uma partida em que uma infecção com pelo menos 8 casos ficou dentro de uma área de 400 metros, sem ninguém infectado sair da cidade.', R => yes(won(R) && R.inf >= 8 && R.area <= 400 && R.leaked === 0), 1],
  ['sau', 'clinico', 'Olho clínico', 'Confirme 10 casos de infecção antes da transformação, na mesma partida.', R => R.confirmed, 10],
  ['sau', 'alta', 'Alta médica', 'Cure 10 pessoas infectadas, na mesma partida.', R => R.cured, 10],
  ['sau', 'raiz', 'Pela raiz', 'Vença uma partida destruindo todos os ninhos, com pelo menos 3 destruídos.', R => won(R) && !R.nests ? R.nestsK : 0, 3],
  ['sau', 'paredes', 'Nem pelas paredes', 'Abata 15 criaturas que estavam escalando ou em cima de telhados, na mesma partida.', R => R.high, 15],
  ['lim', 'semtropa', 'Só engenharia', 'Vença uma invasão de pelo menos 60 criaturas sem enviar tropas, veículos nem aeronaves, com pelo menos 3 equipamentos usados.', R => yes(foes(R, 60) && !R.troops && R.built + R.heavy >= 3), 1],
  ['lim', 'preciso', 'Sem explosivos', 'Vença uma invasão de pelo menos 100 criaturas sem artilharia, morteiros, ataques, barragens nem bombardeios.', R => yes(foes(R, 100) && !R.heavy && R.built + R.troops >= 3), 1],
  ['lim', 'verba', 'Verba curta', 'Vença uma invasão de pelo menos 100 criaturas gastando no máximo 600.', R => yes(foes(R, 100) && R.spent <= 600), 1],
  ['lim', 'controle', 'Fogo controlado', 'Vença uma partida com pelo menos 500 disparos e nenhuma vítima de fogo amigo.', R => yes(won(R) && R.shots >= 500 && !R.friendly), 1],
  ['tra', 'camp7', 'Meio caminho', 'Vença 7 missões da campanha.', (R, T) => T.missions, 7],
  ['tra', 'camp13', 'Campanha completa', 'Vença as 13 missões da campanha.', (R, T) => T.missions, 13],
  ['tra', 'cidades5', 'Cinco cidades', 'Vença invasões em 5 cidades diferentes.', (R, T) => T.cities, 5],
  ['tra', 'mundo', 'Volta ao mundo', 'Vença invasões nas 16 cidades incluídas.', (R, T) => T.packed, 16],
  ['tra', 'vidas', 'Dez mil vidas', 'Some 10.000 moradores vivos ou evacuados em partidas vencidas.', (R, T) => T.saved, 10000],
  ['tra', 'dia1', 'Desafio aceito', 'Vença um desafio do dia.', (R, T) => T.days, 1],
  ['tra', 'dia7', 'Semana inteira', 'Vença os desafios de 7 dias diferentes.', (R, T) => T.days, 7],
].map(([g, id, n, d, f, goal]) => ({ g, id, n, d, f, goal }));
// devolve o valor de cada conquista para esta ficha. Ficha que não vale (Sandbox, recursos ilimitados) só enxerga a trajetória
export function judge(R, T) { const o = {}; for (const q of FEATS) o[q.id] = q.g === 'tra' ? q.f(R, T) : R && R.ok ? q.f(R, T) : 0; return o; }
