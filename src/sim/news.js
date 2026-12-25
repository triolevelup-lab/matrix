// Como a notícia de um perigo corre pela cidade: quem ficou sabendo e está a salvo pega o telefone e avisa quem conhece.
// O recado leva o que a pessoa acredita, com a data original do fato. Cada repasse chega com menos certeza, segundo a confiança entre os dois,
// e quem recebe decide sozinho o que fazer e se passa adiante. Sem sinal nada sai: um apagão nas antenas atrasa a notícia.
import { MEM, REL, ST, NREL } from './agents.js';
import { ACTIONS } from './actions.js';
import { EXTRA_LIFE } from './explain.js';
const DANGER = new Set([MEM.THREAT, MEM.INVADED, MEM.NEST]), NAP = new Set(ACTIONS.map((a, k) => /^Dormir/.test(a.name) ? k : -1)), AGAIN = 200, near2 = (a, b, c, d, r) => (a - c) * (a - c) + (b - d) * (b - d) < r * r;
EXTRA_LIFE.mensagem = (a, at) => `Mandou mensagem avisando ${a > 1 ? a + ' conhecidos' : 'alguém de confiança'} sobre o perigo` + at;
export class News {
  // fila de recados a mandar: [pessoa, identidade, hora, tentativas, x, y do perigo]; e o último que cada pessoa mandou
  initNews() { this.outbox = []; this.sent = new Map(); }
  asleep(i) { const A = this.A, P = A.pl[i]; if (A.inb[i] < 0) return false; if (P) { const s = P.s[P.k], z = P.s[P.k + 1]; return !!(s && s.op === 'wait' && z && z.sel === 'dormir'); } return NAP.has(A.ac[i]) && A.step[i] > 0; }
  // chamada quando alguém guarda na memória um perigo em que acredita
  heard(i, type, x, y, first) {
    if (!DANGER.has(type)) return; const A = this.A, u = A.uid[i], l = this.sent.get(i); if (A.age[i] > 0 && A.age[i] < 9) return;
    if (l && l[0] === u && (l[1] < 0 || this.t - l[1] < 40 || this.t - l[1] < AGAIN && near2(l[2], l[3], x, y, 220))) return; /* já vai avisar, ou já avisou disso */
    this.sent.set(i, [u, -1, x, y]); this.outbox.push([i, u, this.t + (first ? 3 : 5) + 15 * this.rng.next(), 0, x, y]);
  }
  // 1 vez por segundo: quem está fugindo, em choque ou sem sinal deixa para depois
  tickNews() {
    const A = this.A, Q = this.outbox; if (!Q.length) return; let o = 0; for (const q of Q) {
      const i = q[0]; if (!A.alive[i] || A.uid[i] !== q[1] || A.fac[i] !== 0) continue; if (q[2] > this.t) { Q[o++] = q; continue; }
      const busy = A.near[i] < 35 && A.seen[i] > this.t - 4 || A.stun[i] > this.t || A.st[i] === ST.PANIC && A.fear[i] > .6, mute = !busy && !this.phoneOk(i);
      if (busy || mute) { if (mute) this.stats.noSignal = (this.stats.noSignal || 0) + 1; if (++q[3] > 14) this.sent.delete(i); else { q[2] = this.t + (mute ? 14 : 4) + 5 * this.rng.next(); Q[o++] = q; } continue; }
      this.sent.set(i, [q[1], this.t, q[4], q[5]]); this.message(i);
    } Q.length = o;
  }
  message(i) { // primeiro a família, depois as pessoas em quem mais confia; quantas, depende do temperamento
    const A = this.A, p = i * 12, lim = 1 + Math.round(7 * (.3 * A.per[p + 5] + .3 * A.per[p + 6] + .4 * A.per[p + 10]) / 255), L = []; let n = 0, got = 0;
    for (let k = i * NREL; k < i * NREL + NREL; k++) { const j = A.rI[k]; if (!A.rK[k] || A.rT[k] < -.1 || !A.alive[j] || A.uid[j] !== A.rU[k] || A.fac[j] !== 0) continue; if (A.inb[i] >= 0 ? A.inb[j] === A.inb[i] : A.inb[j] === -1 && near2(A.x[i], A.y[i], A.x[j], A.y[j], 20)) continue; /* está ao lado: conta de viva voz */ L.push(k); }
    L.sort((a, b) => (A.rK[b] === REL.FAMILIA ? 2 : 0) + A.rT[b] - (A.rK[a] === REL.FAMILIA ? 2 : 0) - A.rT[a]); for (const k of L) {
      if (n++ >= lim) break; const j = A.rI[k]; if (!this.phoneOk(j) || this.rng.next() < (this.asleep(j) ? .7 : .1)) continue; /* não viu a mensagem */
      if (A.rK[k] === REL.FAMILIA) this.remember(j, MEM.FAMILY, A.x[i], A.y[i], 1, { s: 5, r: A.uid[i], n: A.inb[i] >= 0 ? 2 : 1 }); if (this.tell(i, j, 'msg')) got++;
    }
    if (got) { this.stats.messages = (this.stats.messages || 0) + got; A.str[i] = Math.max(0, A.str[i] - .03); this.life(i, 'mensagem', A.x[i], A.y[i], got); } return got;
  }
  // quem espera notícias pergunta a um conhecido; se ninguém responde, a dúvida incomoda
  askNews(i) {
    const A = this.A, L = []; if (this.phoneOk(i)) for (let k = i * NREL; k < i * NREL + NREL; k++) { const j = A.rI[k]; if (A.rK[k] && A.rT[k] > 0 && A.alive[j] && A.uid[j] === A.rU[k] && A.fac[j] === 0 && !(A.inb[i] >= 0 && A.inb[j] === A.inb[i]) && this.phoneOk(j)) L.push(j); }
    if (!L.length) { A.str[i] = Math.min(1, A.str[i] + .02); return 0; } this.stats.asked = (this.stats.asked || 0) + 1; return this.tell(this.rng.pick(L), i, 'msg');
  }
  dumpNews() { return [this.outbox, [...this.sent]]; }
  loadNews(d) { if (d) { this.outbox = d[0]; this.sent = new Map(d[1]); } }
}
