// Dados dos focos, sem lógica: usados pela simulação e pela interface.
// breed: [espécie, peso, nível mínimo] · doms: quem funda e adota · r: alcance · cap: crias no nível 1 · need: criaturas juntas para fundar · see: de que distância um morador percebe
export const NK = ['infestacao', 'ninho', 'colmeia', 'base', 'desova', 'broto'];
export const NEST_K = {
  infestacao: { n: 'Infestação', f: 1, art: 'uma infestação', fac: 2, doms: ['zumbi', 'espreita'], r: 1, cap: 7, need: 3, see: 60, base: .32, breed: [['errante', 6, 1], ['corredor', 3, 1], ['gritador', .7, 2], ['bruto', .5, 3], ['espreitador', .6, 3], ['trepador', .7, 3]] },
  ninho: { n: 'Ninho de feras', art: 'um ninho', fac: 4, doms: ['fera', 'voador', 'trepa'], r: 1.15, cap: 5, need: 3, see: 45, base: .34, breed: [['matilha', 1, 1]] },
  colmeia: { n: 'Colmeia', f: 1, art: 'uma colmeia', fac: 4, doms: ['escava'], r: 1.25, cap: 3, need: 2, see: 40, base: .36, breed: [['escavador', 1, 1]] },
  base: { n: 'Base alienígena', f: 1, art: 'uma base alienígena', fac: 3, doms: ['alien', 'comando', 'nave'], r: 1.3, cap: 6, need: 3, see: 130, base: .34, breed: [['saqueador', 5, 1], ['cerebral', .5, 3], ['infiltrador', 1, 2], ['disco', .5, 4], ['marchador', .12, 5]] },
  desova: { n: 'Zona de reprodução', f: 1, art: 'uma zona de reprodução', fac: 4, doms: ['aquatico'], r: 1.1, cap: 6, need: 3, see: 50, base: .3, breed: [['abissal', 1, 1]] },
  broto: { n: 'Estrutura de expansão', f: 1, art: 'uma estrutura estranha', fac: 4, doms: [], r: .7, cap: 2, need: 9, see: 40, base: .5, breed: [] },
};
export const NEST_WHY = { comida: 'alimento disponível', fome: 'falta alimento', escuro: 'escuridão', claro: 'luz do dia', frio: 'frio', umido: 'umidade', seco: 'solo seco', mata: 'vegetação fechada', gente: 'gente por perto', sossego: 'pouco movimento', movimento: 'movimento demais', tropas: 'tropas por perto', fogo: 'fogo', ferido: 'está sendo atacado', rival: 'espécie rival por perto', predios: 'prédios para desmontar', fundacoes: 'fundações para escavar', comando: 'há um comando ativo', mae: 'ligada ao foco principal', orfa: 'perdeu o foco principal', calor: 'calor', ruido: 'explosões por perto' };
export const NEST_HOW = { morador: 'relato de moradores', tropa: 'avistado por uma equipe', sensor: 'detectado por sensor', jogador: 'marcado por você', sumico: 'desaparecimentos na região', busca: 'busca das equipes da cidade', rastro: 'rastro das criaturas abatidas', aberto: 'à vista de todos' };
