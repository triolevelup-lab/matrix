// Matemática com o mesmo resultado em qualquer navegador.
// O padrão do JavaScript só define exatamente + − × ÷ (e, na prática, a raiz quadrada). Já sin, cos, exp, atan2 e pow podem variar no último dígito
// de um motor para outro. Quase sempre isso some no arredondamento; quando não some, muda uma decisão e a partida toma outro rumo.
// Aqui tudo é feito só com as operações exatas: a mesma semente e as mesmas ordens dão a mesma partida em toda parte.
const P1 = 1.5707963267341256, P2 = 6.077100506506192e-11, PI = 3.141592653589793, HALF = 1.5707963267948966, QUART = .7853981633974483; // π/2 em duas partes: a primeira tem zeros no fim, e n × P1 sai exato
const sn = (r, z) => r + r * z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800 + z * (-1 / 1307674368000)))))));
const cs = z => 1 - z / 2 + z * z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 + z * (-1 / 87178291200 + z * (1 / 20922789888000)))))));
export function msin(x) { const n = Math.round(x * .6366197723675814), r = x - n * P1 - n * P2, z = r * r, q = n & 3; return q === 0 ? sn(r, z) : q === 1 ? cs(z) : q === 2 ? -sn(r, z) : -cs(z); }
export function mcos(x) { const n = Math.round(x * .6366197723675814), r = x - n * P1 - n * P2, z = r * r, q = n & 3; return q === 0 ? cs(z) : q === 1 ? -sn(r, z) : q === 2 ? -cs(z) : sn(r, z); }
export const mtan = x => msin(x) / mcos(x);
// arco de tangente para |u| ≤ tan(π/8); polinômio ajustado com 70 casas, erro abaixo de 2e-16
const at = u => { const z = u * u; return u * (1 + z * (-.3333333333332844 + z * (.1999999999885511 + z * (-.14285714180976467 + z * (.11111106180455946 + z * (-.09090773074808414 + z * (.07689953496306857 + z * (-.06640233930429408 + z * (.056883492268090106 + z * (-.04348052215716462 + z * .021135373157693246)))))))))); };
export function matan2(y, x) { const a = Math.abs(x), b = Math.abs(y); if (a === 0 && b === 0) return 0; const q = b > a ? a / b : b / a; let r = q > .41421356237309503 ? QUART + at((q - 1) / (q + 1)) : at(q); if (b > a) r = HALF - r; if (x < 0) r = PI - r; return y < 0 ? -r : r; }
export const macos = x => matan2(Math.sqrt((1 - x) * (1 + x)), x);
const L1 = .6931471803691238, L2 = 1.9082149292705877e-10, E2 = new Float64Array(2099); { let v = 1; for (let k = 1075; k < 2099; k++) { E2[k] = v; v *= 2; } v = 1; for (let k = 1075; k >= 0; k--) { E2[k] = v; v /= 2; } } // potências de 2, todas exatas
export function mexp(x) { if (x !== x) return x; if (x > 709) return Infinity; if (x < -745) return 0; const n = Math.round(x * 1.4426950408889634), r = x - n * L1 - n * L2; return (1 + r * (1 + r * (1 / 2 + r * (1 / 6 + r * (1 / 24 + r * (1 / 120 + r * (1 / 720 + r * (1 / 5040 + r * (1 / 40320 + r * (1 / 362880 + r * (1 / 3628800 + r * (1 / 39916800 + r / 479001600)))))))))))) * E2[n + 1075]; }
const F = new Float64Array(1), U = new Uint32Array(F.buffer), HI = (F[0] = 1, U[1] ? 1 : 0);
export function mln(x) {
  if (!(x > 0) || x === Infinity) return x === 0 ? -Infinity : x > 0 ? x : NaN; let e = -1023; if (x < 2.2250738585072014e-308) { x *= 18014398509481984; e -= 54; } F[0] = x; const h = U[HI]; e += h >>> 20; U[HI] = h & 0xFFFFF | 0x3FF00000; let m = F[0]; if (m > 1.4142135623730951) { m /= 2; e++; }
  const f = (m - 1) / (m + 1), s = f * f; return e * L1 + (2 * f * (1 + s * (1 / 3 + s * (1 / 5 + s * (1 / 7 + s * (1 / 9 + s * (1 / 11 + s * (1 / 13 + s * (1 / 15 + s * (1 / 17 + s / 19))))))))) + e * L2);
}
export const mlog10 = x => mln(x) * .4342944819032518;
export function mpow(x, y) {
  if (y === 0) return 1; if (y === .5) return Math.sqrt(x); const k = Math.abs(y); if (k <= 64 && k === Math.round(k)) { let n = k, r = 1, b = x; for (; ;) { if (n & 1) r *= b; n >>= 1; if (!n) break; b *= b; } return y < 0 ? 1 / r : r; }
  return x === 0 ? y > 0 ? 0 : Infinity : mexp(y * mln(x));
}
export const sqr = x => x * x;
