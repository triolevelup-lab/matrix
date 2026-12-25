// Frota das linhas de evacuação e nomes das situações: usado pela simulação, pela interface e pelo desenho.
// frota de cada linha: m = por onde anda (rua, ar, água, para cima, portal), n = veículos, bays = quantos embarcam ao mesmo tempo
export const FLEET = {
  'Ponto de ônibus de emergência': { m: 'rua', ty: 1, n: 3 }, 'Terminal de evacuação': { m: 'rua', ty: 1, n: 6, bays: 2 }, 'Van comunitária': { m: 'rua', ty: 7, n: 2 }, 'Caminhões abertos': { m: 'rua', ty: 2, n: 2 }, 'Centro de triagem': { m: 'rua', ty: 1, n: 2 },
  'Ônibus blindado': { m: 'rua', ty: 8, n: 2 }, 'Comboio escoltado': { m: 'rua', ty: 9, n: 4, bays: 2 }, 'Trem de evacuação': { m: 'rua', ty: 10, n: 1, tow: 3 },
  'Heliponto de resgate': { m: 'ar', sp: 'helicoptero', seats: 16, n: 2, R: 7 }, 'Ponte aérea': { m: 'ar', sp: 'helicoptero', seats: 30, n: 4, bays: 2, R: 8 }, 'Avião de repatriação': { m: 'ar', sp: 'aviao', seats: 100, n: 2, R: 12 },
  'Balsa de evacuação': { m: 'agua', sp: 'barco', seats: 60, n: 2 }, 'Barcos voluntários': { m: 'agua', sp: 'barco', seats: 12, n: 3 },
  'Cápsulas de fuga': { m: 'cima', sp: 'capsula', seats: 5, n: 5, bays: 5, R: 2.6 }, 'Elevador orbital de emergência': { m: 'cima', sp: 'cabine', seats: 300, n: 1, R: 7 }, 'Teleporte de emergência': { m: 'portal', n: 0 },
};
export const HSN = { fora: 'Fora da cidade', vindo: 'A caminho do ponto', icar: 'Içando gente de um telhado', vaga: 'Esperando vaga no ponto', embarque: 'Embarcando', levando: 'Levando gente', desembarque: 'Desembarcando', descendo: 'Pousando', subindo: 'Decolando', livre: 'Em operação', pronto: 'Com gente a bordo, esperando destino', buscar: 'Indo buscar', partindo: 'Deixando a cidade', indo: 'Atendendo chamado', atendendo: 'Prestando socorro' };
export const LWHY = { rota: 'Rota bloqueada', quarentena: 'Saídas fechadas pela quarentena', tempo: 'Mau tempo: aeronaves no chão', pouso: 'Sem área livre para pousar', agua: 'Sem passagem pela água', cheia: 'Destino lotado', suspensa: 'Linha suspensa', frota: 'Sem veículos', perigo: 'Criaturas junto ao ponto', energia: 'Sem energia elétrica' };
export const PRI = { chegada: 'Ordem de chegada', vulneraveis: 'Crianças, idosos e feridos', familias: 'Famílias juntas' };
