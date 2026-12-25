// Robô que joga uma partida só com ordens de jogador (nada de mexer no estado): usado para conferir desafios, conquistas e integração.
// opção ritmo: segundos mínimos entre duas ordens, para imitar uma pessoa, que pensa e clica devagar
import { CATALOG } from '../src/sim/catalog.js';
import { SPECIES, NEST } from '../src/sim/species.js';
import { banned } from '../src/sim/daily.js';
const by = n => CATALOG.find(e => e.name === n), FOOT = ['Forças especiais', 'Infantaria mecanizada', 'Esquadrão de fuzileiros', 'Patrulha urbana'].map(by), BUS = by('Ponto de ônibus de emergência'), AA = by('Lançador antiaéreo portátil'), POST = by('Posto de triagem'), TENT = by('Tenda de isolamento'), HOSP = by('Hospital de campanha');
export class Robo {
  constructor(S, o = {}) { this.S = S; this.o = o; this.last = -99; this.sent = new Map(); this.n = 0; this.bus = 0; this.eyes = 0; }
  cmd(c) { const t = this.S.t; if (this.o.ritmo && t > 3) { if (t - (this.lc ?? -99) < this.o.ritmo) return { err: 'ritmo' }; this.lc = t; } const r = this.S.command(c); this.S.hash(); if (!r?.err) this.n++; return r; }
  buy(e, x, y) { const S = this.S; if (!e || banned(S.scn, e) || !S.available(e) || S.price(e) > S.gov.money && !S.rules.freeMoney) return 0; const r = this.cmd({ c: 'deploy', e: e.id, x, y }); return r?.err ? 0 : 1; }
  // criaturas que o jogador consegue localizar: na rua, ou dentro de prédio com moradores
  seen() { const S = this.S, A = S.A, l = []; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] > 1 && A.fac[i] < 5 && !NEST[A.sp[i]] && A.z[i] > -1) l.push(i); return l; }
  // procura ninhos como um jogador: tropas vão aos focos suspeitos e, sem suspeita, percorrem a cidade por quadrantes; sensores ajudam
  hunt(k, sq) {
    const S = this.S, A = S.A, t = S.t, hint = S.nests.filter(N => N.known === 1), W = S.w.W, H = S.w.H; if (sq.length < 4 && k % 40 === 0) this.squad(S.core.x + (k % 80 ? 60 : -60), S.core.y + 30, 10); if (k % 25 === 5) { const G = 5, c = this.eyes * 7 % (G * G), e = by(['Detector térmico', 'Sensor sísmico'][(this.eyes / (G * G) | 0) % 2]); if (S.gov.money > e.cost * 2.5) this.eyes += this.buy(e, W * (c % G + .5) / G, H * ((c / G | 0) + .5) / G); }
    sq.forEach((q, i) => { if (t - (q.at || -99) < 70 || !A.alive[q.m[0]]) return; q.at = t; let x, y; if (hint.length) { const N = hint[i % hint.length], a = S.tick * .01 + i * 2.1, r = Math.max(10, N.er * .6); x = N.ex + Math.cos(a) * r; y = N.ey + Math.sin(a) * r; } else { this.spot = (this.spot || 0) + 1; const u = this.spot * .618 % 1, v = this.spot * .7549 % 1; x = W * (.08 + .84 * u); y = H * (.08 + .84 * v); } const e = S.w.nearestNode(x, y, 200); if (e >= 0) this.cmd({ c: 'order', ids: [q.id], order: 'patrulhar', x: S.w.nx[e], y: S.w.ny[e], r: 70 }); });
  }
  tick() { // chamado uma vez por segundo de simulação
    const S = this.S, A = S.A, t = S.t, O = S.scn.objectives || [], k = Math.round(t); if (k === 1) this.start(O); if (k % 5) return; const h = this.seen(), sq = [...S.squads.values()].filter(q => q.m.length);
    if (S.pe && k % 20 === 0) for (const f of S.pe.faults) if (f.kn && !f.pr && f.k === 'se') this.cmd({ c: 'energia', k: 'falha', i: f.id });
    if (O.some(o => o.t === 'ninhos') || S.nests.length) for (const N of S.nests) if (N.known === 2 && t - (this.sent.get(N.id) || -99) > 45) { this.sent.set(N.id, t); let near = 0; for (const q of sq) if (Math.hypot(A.x[q.m[0]] - N.x, A.y[q.m[0]] - N.y) < 220) near++; if (near < 3) this.squad(N.x, N.y, 30); /* tropa nova chega de transporte; a que está longe iria a pé */ this.cmd({ c: 'foco', k: 'tropas', id: N.id }); }
    if (!O.some(o => o.t === 'ninhos')) for (const N of S.nests) if (N.known === 1 && t - (this.sent.get('r' + N.id) || -99) > 60) { this.sent.set('r' + N.id, t); if (!sq.some(q => Math.hypot(A.x[q.m[0]] - N.ex, A.y[q.m[0]] - N.ey) < 260)) this.squad(N.ex, N.ey, 6); this.cmd({ c: 'foco', k: 'tropas', id: N.id, n: 2 }); } /* área suspeita: o mesmo que o botão Investigar */
    if (O.some(o => o.t === 'ninhos') && !S.nests.some(N => N.known === 2) && S.nests.length) this.hunt(k, sq);
    if (S.evacPts.length < 3 && O.some(o => o.t === 'evacuar') && k % 60 === 0) this.stop();
    if (h.length && t - this.last > 10) {
      this.last = t; const air = h.filter(j => SPECIES[A.sp[j]].mv === 2 && A.z[j] > 8); if (air.length) { const j = air[k % air.length]; let n = 0; for (const I of S.inst) if (Math.hypot(I.x - A.x[j], I.y - A.y[j]) < 220) n++; if (n < 3) this.buy(AA, A.x[j] + 10, A.y[j] + 10); }
      const g = h.filter(j => A.z[j] < 8), j = g.length ? g[k * 7 % g.length] : -1; if (j >= 0) { let near = 0; for (const q of sq) if (Math.hypot(q.x - A.x[j], q.y - A.y[j]) < 130) near++; if (near < 2) this.squad(A.x[j], A.y[j], 14); }
    }
    for (const q of sq) if (h.length && t - (q.at || -99) > 25) { let b = -1, bd = 900; for (const j of h) { if (A.z[j] > 12) continue; const d = Math.hypot(A.x[j] - A.x[q.m[0]], A.y[j] - A.y[q.m[0]]); if (d < bd) { bd = d; b = j; } } if (b >= 0) { q.at = t; this.cmd({ c: 'order', ids: [q.id], order: 'perseguir', x: A.x[b], y: A.y[b], r: 60 }); } }
    if (S.hc.l.length && k % 15 === 0) for (const i of S.hc.l.slice(0, 6)) if (A.alive[i] && !(A.iso[i] > 0) && t - (this.sent.get('c' + A.uid[i]) || -99) > 90) { this.sent.set('c' + A.uid[i], t); this.cmd({ c: 'caso', u: A.uid[i], k: 'isolar' }); }
  }
  squad(x, y, d) { for (const e of FOOT) if (this.buy(e, x + d, y + d * .7)) return 1; return 0; }
  stop() { const S = this.S, w = S.w; for (let k = 0; k < 30; k++) { const a = this.bus * 2.1 + k * .9, r = 60 + 40 * this.bus + k * 9, e = w.nearestNode(S.core.x + Math.cos(a) * r, S.core.y + Math.sin(a) * r, 90); if (e >= 0 && this.buy(BUS, w.nx[e], w.ny[e])) { this.bus++; return; } } }
  start(O) {
    const S = this.S, c = S.core; if (O.some(o => o.t === 'evacuar')) { this.stop(); this.stop(); this.cmd({ c: 'policy', k: 'evacuar', v: 1 }); }
    if (S.pe && S.pe.faults.length) this.cmd({ c: 'energia', k: 'equipe' }); if ((S.scn.threats || []).some(q => q.from === 'infeccao')) { this.buy(POST, c.x + 30, c.y); this.buy(TENT, c.x + 50, c.y + 20); this.buy(HOSP, c.x - 40, c.y + 20); }
  }
}
export function jogar(S, secs, o = {}) { const R = new Robo(S, o); for (let k = 0; k < secs * 10 && !S.over; k++) { if (k % 10 === 0 && !o.nada) R.tick(); S.step(); S.events.length = 0; o.each?.(S, k); } return R; }
