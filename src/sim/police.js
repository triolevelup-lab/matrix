// Chamados à polícia. Quem vê uma ameaça e tem sinal pode telefonar; ligações sobre o mesmo lugar viram uma ocorrência só. A ronda a pé mais
// próxima atende o que está perto, a viatura sai para o que está longe e, terminado o atendimento, a equipe volta à ronda.
// A polícia só sabe o que lhe contam: sem sinal, sem testemunha ou sem delegacia, ninguém vem.
import { hyp } from './util.js';
import { SPECIES, MV } from './species.js';
import { CATALOG } from './catalog.js';
import { MEM, NMEM } from './agents.js';
import { BC } from './world.js';
import { EXTRA_LIFE } from './explain.js';
const VALE = 150, JUNTO = 90, PERTO = 480, add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; }; /* segundos que uma ligação vale; metros para ser a mesma ocorrência; até onde a ronda vai a pé */
EXTRA_LIFE.policia = (a, at) => 'Telefonou para a polícia' + at;

export class Police {
  initPolice() { this.sos = []; this.sosId = 0; this.sosSaid = -99; }
  policeUp() { return !this.scn.noGuard && this.w.byCls[BC.POLICE].some(b => this.w.bst[b] < 2); }
  // a lembrança que vale uma ligação: ameaça ou prédio invadido, recente, que esta pessoa ainda não contou à polícia
  toReport(i) {
    const A = this.A, u = A.uid[i]; let b = -1, bt = this.t - 90; for (const c of this.sos) { const q = c.who.indexOf(u); if (q >= 0) bt = Math.max(bt, c.wt?.[q] ?? c.t0); } /* o que já sabia quando ligou, já contou */ for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if ((A.mT[k] === MEM.THREAT || A.mT[k] === MEM.INVADED) && A.mAt[k] > bt && this.sure(k) > .35 && A.mS[k] <= 2 && !this.sos.some(c => (c.who.includes(u) || c.done > A.mAt[k]) && hyp(c.x - A.mX[k], c.y - A.mY[k]) < JUNTO)) { b = k; bt = A.mAt[k]; } return b;
  }
  callPolice(i) {
    const A = this.A, k = this.toReport(i); if (k < 0 || !this.policeUp()) return false; this.sosAt(A.mX[k], A.mY[k], A.uid[i], A.mT[k] === MEM.THREAT ? Math.max(1, A.mN[k]) : 1); A.told[i] = this.t; A.str[i] = Math.max(0, A.str[i] - .05); add(this.stats, 'sosCalls'); this.life(i, 'policia', A.x[i], A.y[i]); return true;
  }
  // registra o aviso; a informação mais nova corrige o lugar
  sosAt(x, y, u, n) {
    const t = this.t; let c = this.sos.find(c => hyp(c.x - x, c.y - y) < JUNTO); if (!c) { if (this.sos.length > 40) this.sos.shift(); this.sos.push(c = { id: ++this.sosId, x, y, t, t0: t, n: 0, hos: 0, who: [], to: 0 }); add(this.stats, 'sosNew'); if (t - this.sosSaid > 40) { this.sosSaid = t; this.log('aviso', `Chamado à polícia: ${n > 1 ? 'criaturas' : 'uma criatura'}${this.near1({ x, y })}`, x, y); } }
    if (c.done) { c.done = c.to = c.n = 0; c.t0 = t; } c.x = x; c.y = y; c.p = this.placeName(x, y); c.t = t; c.n++; c.hos = Math.max(c.hos * .8 | 0, n); { const q = c.who.indexOf(u); if (q >= 0) (c.wt || (c.wt = []))[q] = t; else if (c.who.length < 14) { c.who.push(u); (c.wt || (c.wt = []))[c.who.length - 1] = t; } } const q = c.to && this.squads.get(c.to); if (q && q.base) { q.x = x; q.y = y; } return c;
  }
  // grupo armado a pé, em ronda, sem combate e sem outro chamado
  canAnswer(q) { const A = this.A, j = q.m[0], e = CATALOG[q.eq], T = this.tacs.get(q.id); if (j === undefined || q.base || q.post || q.tr || q.lift || q.end || q.order !== 'patrulhar' || !e.dmg || A.ride[j] || A.inb[j] !== -1) return false; const s = SPECIES[A.sp[j]]; return !s.vehicle && s.mv !== MV.FLY && !(T && T.n); }
  sendPatrol(q, c) { q.base = { x: q.x, y: q.y, r: q.r, c: c.id, t: this.t, a: 0 }; q.x = c.x; q.y = c.y; q.r = 45; c.to = q.id; for (const j of q.m) { this.A.path[j] = null; this.A.stT[j] = 0; } }
  endSos(q) { const b = q.base, c = this.sos.find(c => c.id === b.c); if (c) { c.done = c.t = this.t; c.to = 0; } /* a ocorrência encerrada fica na lista por um tempo: quem viu antes disso não precisa ligar de novo */ q.x = b.x; q.y = b.y; q.r = b.r; q.base = null; for (const j of q.m) this.A.stT[j] = 0; add(this.stats, 'sosDone'); }
  // a cada três segundos: acompanha quem está na rua e manda alguém para o que ainda não tem equipe
  sosTick(car) {
    const A = this.A, t = this.t; let np = 0; for (const c of this.sos) if (c.to && !this.squads.get(c.to)?.m.length) c.to = 0; this.sos = this.sos.filter(c => t - c.t < (c.done ? 90 : c.to ? 420 : VALE));
    for (const q of this.squads.values()) {
      if (q.auto && !q.post && CATALOG[q.eq].dmg && q.m.length) np++; const b = q.base, j = q.m[0]; if (!b || j === undefined || A.ride[j]) continue; const T = this.tacs.get(q.id); if (q.order !== 'patrulhar') { const c = this.sos.find(c => c.id === b.c); if (c) c.to = 0; q.base = null; continue; } /* quem joga deu outra ordem */
      if (T && T.n) { b.a = b.t = t; continue; } if (!b.a && hyp(A.x[j] - q.x, A.y[j] - q.y) < 26) b.a = t; if (b.a ? t - b.a > 22 : t - b.t > 260) this.endSos(q); // conferiu o lugar e não há mais nada, ou não conseguiu chegar
    }
    const l = this.sos.filter(c => !c.to && !c.done).sort((a, b) => b.n + b.hos * .3 - a.n - a.hos * .3 || a.id - b.id); if (!l.length || !this.policeUp()) return;
    for (const c of l) {
      const far = car && np < 3 + this.pop0 / 1200, lim = far ? PERTO : PERTO * 2; let b = null, bd = lim; for (const q of this.squads.values()) { if (!this.canAnswer(q)) continue; const d = hyp(A.x[q.m[0]] - c.x, A.y[q.m[0]] - c.y); if (d < bd && (q.auto || d < 260)) { bd = d; b = q; } } if (b) { this.sendPatrol(b, c); continue; }
      if (far) { const H = this.dispatch(BC.POLICE, 4, c.x, c.y), q = H && this.squads.get(H.sq); if (q) { q.base.c = c.id; c.to = q.id; } car = 0; }
    }
  }
  sosInfo() { return this.sos.filter(c => !c.done).map(c => { const q = c.to ? this.squads.get(c.to) : null; return { id: c.id, p: c.p, x: c.x, y: c.y, n: c.n, h: c.hos, t: c.t0, s: !q ? 0 : q.base && q.base.a ? 2 : 1 }; }); }
}
