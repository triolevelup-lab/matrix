// Governo: orçamento, políticas com efeito real, aprovação e pesquisa.
export const POLICIES = {
  toque: ['Toque de recolher', 'Moradores tendem a ficar em casa. Reduz arrecadação e aprovação.'],
  abrigo: ['Ordem de abrigo', 'Quem sente perigo procura abrigo e zonas seguras e permanece lá.'],
  evacuar: ['Evacuação geral', 'Moradores alcançados pelo aviso vão aos pontos de evacuação ou às saídas da cidade.'],
  marcial: ['Lei marcial', 'Equipamentos 15% mais baratos e prontos na metade do tempo. Aprovação cai continuamente.'],
  quarentena: ['Quarentena da cidade', 'Fecha as saídas e impede o embarque de casos suspeitos ou confirmados.'],
  fogo: ['Fogo restrito', 'Armas de área automáticas não disparam com civis na zona de impacto.'],
};
export const RESEARCH = [
  ['nivel1', 'Convênio estadual', 'Libera um nível a mais de equipamentos', 40, []], ['nivel2', 'Convênio nacional', 'Libera outro nível de equipamentos', 110, ['nivel1']], ['nivel3', 'Programa estratégico', 'Libera o nível máximo de equipamentos', 240, ['nivel2']],
  ['mira', 'Treinamento de tiro', '+8% de precisão para tropas e torres', 45, []], ['mira2', 'Computação balística', '+10% de precisão', 120, ['mira']], ['log', 'Logística', 'Equipamentos 12% mais baratos', 60, []], ['log2', 'Pré-montagem', 'Implantação 35% mais rápida', 95, ['log']],
  ['imune', 'Profilaxia', '20% menos infecções por mordida', 70, []], ['cura', 'Antiviral', '+30% de chance de cura em hospitais e com médicos', 130, ['imune']], ['zona', 'Saúde nas zonas', 'Zonas seguras curam quem está dentro', 65, []], ['fogo', 'Normas anti-incêndio', 'Fogo se espalha metade', 50, []], ['econ', 'Economia de crise', '+35% de arrecadação', 80, []],
];
export class Gov {
  constructor(S, o) { this.S = S; this.money = o.money; this.start = o.money; this.spent = 0; this.sci = o.sci || 0; this.econ = o.econ; this.approval = .7; this.reach = .45; this.pol = { toque: false, abrigo: false, evacuar: false, marcial: false, quarentena: false, fogo: true }; this.tax = 1; this.done = {}; this.fx = { acc: 0, cost: 1, deploy: 1, imune: 0, cura: 0, zona: 0, income: 1 }; this.income = 0; }
  tier() { return Math.min(5, this.econ + (this.done.nivel1 ? 1 : 0) + (this.done.nivel2 ? 1 : 0) + (this.done.nivel3 ? 5 : 0) + (this.S.danger > .75 ? 1 : 0)); }
  research(id) { const r = RESEARCH.find(r => r[0] === id); if (!r || this.done[id]) return { err: 'Indisponível' }; if (r[4].some(k => !this.done[k])) return { err: 'Falta o pré-requisito' }; if (this.sci < r[3]) return { err: `Precisa de ${r[3]} pontos de pesquisa` }; this.sci -= r[3]; this.apply(id); return { ok: 1 }; }
  apply(id) { this.done[id] = 1; const f = this.fx; ({ mira: () => f.acc += .08, mira2: () => f.acc += .1, log: () => f.cost *= .88, log2: () => f.deploy *= .65, imune: () => f.imune = 1 - (1 - f.imune) * .8, cura: () => f.cura += .3, zona: () => f.zona = 1, fogo: () => this.S.rules.fire *= .5, econ: () => f.income *= 1.35 })[id]?.(); }
  tick() { // 1 vez por segundo
    const S = this.S, p = this.pol, alive = S.facN[0], calm = 1 - S.danger * .7; const per = alive / Math.max(1, S.pop0); this.income = (1.1 + this.econ * .9) * per * calm * this.tax * this.fx.income * (.6 + this.approval * .6) * (p.toque ? .6 : 1) * (p.marcial ? .75 : 1) * (p.abrigo ? .8 : 1) * S.rules.income; this.money += this.income; this.sci += (.12 + S.w.byCls[4].length * .0004 + this.econ * .04) * per;
    let d = .0004 - (this.tax - 1) * .0012 - (p.toque ? .0007 : 0) - (p.marcial ? .0012 : 0); if (S.stats.dead > (this.ld || 0)) d -= Math.min(.02, (S.stats.dead - (this.ld || 0)) / Math.max(200, S.pop0) * 1.2); this.ld = S.stats.dead; this.approval = Math.max(.05, Math.min(1, this.approval + d)); this.reach = Math.max(.35 + this.approval * .25, this.reach - .0005);
  }
}
