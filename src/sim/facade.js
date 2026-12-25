// Material das fachadas. O mesmo cálculo serve à simulação (quem consegue escalar o quê) e ao desenho (o que se vê na tela):
// um prédio que aparece envidraçado é de vidro também para quem tenta subir por ele.
// g: apoio que a superfície oferece, de 0 (lisa) a 1 (cheia de saliências)
import { h01 } from './util.js';
export const MAT = [
  { k: 'reboco', n: 'Reboco', g: .52 }, { k: 'tijolo', n: 'Tijolo aparente', g: .74 }, { k: 'madeira', n: 'Madeira', g: .8 }, { k: 'pedra', n: 'Pedra', g: .82 },
  { k: 'concreto', n: 'Concreto liso', g: .36 }, { k: 'metal', n: 'Chapa metálica', g: .29 }, { k: 'vidro', n: 'Vidro', g: .08 }, { k: 'varanda', n: 'Varandas', g: .93 },
];
const R = 0, T = 1, M = 2, P = 3, C = 4, Z = 5, V = 6, S = 7;
// participação de cada material por uso do prédio: baixo (até 10 m) e alto
const MIX = [
  [[R, .5, T, .28, M, .22], [R, .38, T, .2, S, .42]], [[R, .5, T, .3, V, .2], [V, .45, C, .35, R, .2]], [[Z, .62, C, .22, T, .16], [C, .6, Z, .4]], [[R, .75, C, .25], [R, .6, C, .4]], [[T, .55, R, .45], [T, .5, C, .5]],
  [[P, .7, R, .3], [P, .9, R, .1]], [[P, .5, R, .3, C, .2], [P, .45, C, .55]], [[C, .55, Z, .45], [C, .6, V, .4]], [[M, .75, Z, .25], [M, .5, Z, .5]], [[C, 1], [C, 1]],
  [[R, .4, T, .25, V, .35], [V, .68, C, .32]], [[C, .5, T, .5], [C, 1]], [[T, 1], [T, 1]], [[R, .5, T, .3, Z, .2], [C, .6, R, .4]], [[R, .5, C, .3, V, .2], [V, .5, C, .5]],
];
export function facade(cls, h, b, cold = 0) { // cold: lugares frios usam mais madeira
  const L = (MIX[cls] || MIX[0])[h > 10 ? 1 : 0]; let v = h01(b * 31 + 7); if (cold && cls === 0 && h <= 10 && h01(b * 17 + 3) < .45) return M; for (let k = 0; k < L.length; k += 2) if ((v -= L[k + 1]) < 0) return L[k]; return L[0];
}
export const isCold = city => Math.abs(city.lat || 0) > 45;
