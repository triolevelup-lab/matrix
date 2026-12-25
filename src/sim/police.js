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
EXTRA_LIFE.indicou = (a, at) => 'Contou à polícia para onde as criaturas foram' + at;

export class Police {
  initPolice() { this.sos = []; this.sosId = 0; this.sosSaid = -99; }
  policeUp() { return !this.scn.noGuard && this.w.byCls[BC.POLICE].some(b => this.w.bst[b] < 2); }
  // a lembrança que vale uma ligação: ameaça ou prédio invadido, recente, que esta pessoa ainda não contou à polícia
  toReport(i) {
    const A = this.A, u = A.uid[i]; let b = -1, bt = this.t - 90; for (const c of this.sos) { const q = c.who.indexOf(u); if (q >= 0) bt = Math.max(bt, c.wt?.[q] ?? c.t0); } /* o que já sabia quando ligou, já contou */ for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if ((A.mT[k] === MEM.THREAT || A.mT[k] === MEM.INVADED) && A.mAt[k] > bt && this.sure(k) > .35 && A.mS[k] <= 2 && !this.sos.some(c => (c.who.includes(u) || c.done > A.mAt[k]) && hyp(c.x - A.mX[k], c.y - A.mY[k]) < JUNTO)) { b = k; bt = A.mAt[k]; } return b;
  }
  callPolice(i) {
    const A = this.A, k = this.toReport(i); if (k < 0 || !this.policeUp()) { A.why[i] = k < 0 ? 19 : 20; return false; } this.sosAt(A.mX[k], A.mY[k], A.uid[i], A.mT[k] === MEM.THREAT ? Math.max(1, A.mN[k]) : 1); A.told[i] = this.t; A.str[i] = Math.max(0, A.str[i] - .05); add(this.stats, 'sosCalls'); this.life(i, 'policia', A.x[i], A.y[i]); return true;
  }
  // registra o aviso; a informação mais nova corrige o lugar
  sosAt(x, y, u, n) {
    const t = this.t; let c = this.sos.find(c => hyp(c.x - x, c.y - y) < JUNTO); if (!c) { if (this.sos.length > 40) this.sos.shift(); this.sos.push(c = { id: ++this.sosId, x, y, t, t0: t, n: 0, hos: 0, who: [], to: 0 }); add(this.stats, 'sosNew'); if (t - this.sosSaid > 40) { this.sosSaid = t; this.log('aviso', `Chamado à polícia: ${n > 1 ? 'criaturas' : 'uma criatura'}${this.near1({ x, y })}`, x, y); } }
    if (c.done) { c.done = c.to = c.n = 0; c.t0 = t; } c.x = x; c.y = y; c.p = this.placeName(x, y); c.t = t; c.n++; c.hos = Math.max(c.hos * .8 | 0, n); { const q = c.who.indexOf(u); if (q >= 0) (c.wt || (c.wt = []))[q] = t; else if (c.who.length < 400) { c.who.push(u); (c.wt || (c.wt = []))[c.who.length - 1] = t; } } const q = c.to && this.squads.get(c.to); if (q && q.base) { q.x = x; q.y = y; } return c;
  }
  // grupo armado a pé, em ronda, sem combate e sem outro chamado
  canAnswer(q) { const A = this.A, j = q.m[0], e = CATALOG[q.eq], T = this.tacs.get(q.id); if (j === undefined || q.base || q.post || q.tr || q.lift || q.end || q.order !== 'patrulhar' || !e.dmg || A.ride[j] || A.inb[j] !== -1) return false; const s = SPECIES[A.sp[j]]; return !s.vehicle && s.mv !== MV.FLY && !(T && T.n); }
  sendPatrol(q, c) { q.base = { x: q.x, y: q.y, r: q.r, c: c.id, t: this.t, a: 0 }; q.x = c.x; q.y = c.y; q.r = 45; c.to = q.id; for (const j of q.m) { this.A.path[j] = null; this.A.stT[j] = 0; } }
  endSos(q) { const b = q.base, c = this.sos.find(c => c.id === b.c); if (c) { c.done = c.t = this.t; c.to = 0; } /* a ocorrência encerrada fica na lista por um tempo: quem viu antes disso não precisa ligar de novo */ q.x = b.x; q.y = b.y; q.r = b.r; q.base = null; for (const j of q.m) this.A.stT[j] = 0; add(this.stats, 'sosDone'); }
  // a cada três segundos: acompanha quem está na rua e manda alguém para o que ainda não tem equipe
  sosTick(car) {
    const A = this.A, t = this.t; let np = 0; for (const c of this.sos) if (c.to && !this.squads.get(c.to)?.m.length) c.to = 0; this.sos = this.sos.filter(c => t - c.t < (c.done ? 90 : c.to ? 420 : VALE));
    for (const q of this.squads.values()) {
      if (q.auto && !q.post && CATALOG[q.eq].dmg && q.m.length) np++; const j = q.m[0], T = this.tacs.get(q.id); if (!q.base && T && T.n && this.ownFind(q, T)) continue; const b = q.base; if (!b || j === undefined || A.ride[j]) continue; if (q.order !== 'patrulhar') { const c = this.sos.find(c => c.id === b.c); if (c) c.to = 0; q.base = null; continue; } /* quem joga deu outra ordem */
      if (T && T.n) { b.a = b.t = t; continue; } if (b.a && t - b.a > 3 && (b.k || 0) < 4 && this.askAround(q, b)) continue; if (!b.a && hyp(A.x[j] - q.x, A.y[j] - q.y) < 26) b.a = t; if (b.a ? t - b.a > 22 : t - b.t > 260) this.endSos(q); // conferiu o lugar e não há mais nada, ou não conseguiu chegar
    }
    const l = this.sos.filter(c => !c.to && !c.done).sort((a, b) => b.n + b.hos * .3 - a.n - a.hos * .3 || a.id - b.id); if (!l.length || !this.policeUp()) return;
    for (const c of l) {
      const far = car && np < 3 + this.pop0 / 1200, lim = far ? PERTO : PERTO * 2; let b = null, bd = lim; for (const q of this.squads.values()) { if (!this.canAnswer(q)) continue; const d = hyp(A.x[q.m[0]] - c.x, A.y[q.m[0]] - c.y); if (d < bd && (q.auto || d < 260)) { bd = d; b = q; } } if (b) { this.sendPatrol(b, c); continue; }
      if (far) { const H = this.dispatch(BC.POLICE, 4, c.x, c.y), q = H && this.squads.get(H.sq); if (q) { q.base.c = c.id; c.to = q.id; } car = 0; }
    }
  }
  // a ronda viu criaturas fora da própria área: avisa pelo rádio e vai atrás, se der conta delas
  ownFind(q, T) {
    const A = this.A, j = q.m[0], e = CATALOG[q.eq]; if (!q.auto || q.post || q.tr || q.lift || q.end || q.order !== 'patrulhar' || !e.dmg || j === undefined || A.ride[j] || A.inb[j] !== -1 || SPECIES[A.sp[j]].vehicle || T.late > 1 || T.k === 'romper') return false; const f = T.foes[0], x = A.x[f.j], y = A.y[f.j]; if (hyp(x - q.x, y - q.y) < q.r + e.range * .9) return false; /* dentro da área, a tática já cuida */
    const c = this.sosAt(x, y, A.uid[j], T.n); if (c.to) return false; this.sendPatrol(q, c); q.base.t = q.base.a = this.t; add(this.stats, 'sosOwn'); return true;
  }
  // chegou e não há nada à vista: pergunta a quem está por perto se viu para onde elas foram
  askAround(q, b) {
    const A = this.A, w = this.w, t = this.t, i = q.m[0], x = A.x[i], y = A.y[i]; let k = -1, bt = Math.max(t - 80, b.z || 0), who = -1; const f = j => { if (A.fac[j] !== 0 || !A.alive[j]) return; for (let m = j * NMEM; m < j * NMEM + NMEM; m++) if ((A.mT[m] === MEM.THREAT || A.mT[m] === MEM.INVADED) && A.mS[m] <= 2 && A.mAt[m] > bt && hyp(A.mX[m] - x, A.mY[m] - y) < 320) { bt = A.mAt[m]; k = m; who = j; } };
    this.eachNear(x, y, 45, 0, f); let n = 0; w.near(w.bhash, x, y, 60, h => { if (n < 60 && this.occ.has(h) && hyp(w.bdx[h] - x, w.bdy[h] - y) < 40) this.eachOcc(h, j => { if (n++ < 60) f(j); }); }); if (k < 0) return false; b.z = bt; if (hyp(A.mX[k] - x, A.mY[k] - y) < 30) return false; /* é daqui mesmo */
    b.k = (b.k || 0) + 1; b.a = 0; b.t = t; q.x = A.mX[k]; q.y = A.mY[k]; const c = this.sos.find(c => c.id === b.c); if (c) { c.x = q.x; c.y = q.y; c.t = t; c.p = this.placeName(q.x, q.y); } for (const j of q.m) { A.path[j] = null; A.stT[j] = 0; } add(this.stats, 'sosAsk'); this.life(who, 'indicou', A.x[who], A.y[who]); return true;
  }
  // onde a viatura para: se a rua mais próxima exige uma volta enorme, a dupla desce antes e termina a pé (escadarias, passarelas); −2: é mais rápido ir a pé da delegacia
  dropNode(st, a, e, x, y) {
    const S = this, w = S.w, V = S.veh, N = S.nav, len = (p, q, car) => { if (p === q) return 0; const r = N.route(p, q, car, 0, 30000); if (!r) return 1e9; let s = 0; for (const k of r) s += w.eL[k]; return s; }, D = hyp(w.nx[a] - x, w.ny[a] - y), L = len(a, e, true), T = w.nearestNode(x, y, 120); if (T < 0 || D > 250 && L < D * 2.2 + 200) return e; let b = e, bt = 8 + L / 9 + len(e, T, false) / 3; if (D < 400) { const o = w.nearestNode(w.bdx[st], w.bdy[st], 120), f = o >= 0 ? len(o, T, false) / 3 : 1e9; if (f < bt) { bt = f; b = -2; } } if (L < D * 2.2 + 200) return b;
    const l = []; w.near(w.nhash, x, y, 420, n => { if (n === a || w.carComp[n] !== w.carMain) return; const d = hyp(w.nx[n] - x, w.ny[n] - y); if (d < 420) l.push([hyp(w.nx[n] - w.nx[a], w.ny[n] - w.ny[a]) * .12 + d * .4, n]); }); l.sort((p, q) => p[0] - q[0]); for (const [, n] of l.slice(0, 7)) { const t = 8 + len(a, n, true) / 9 + len(n, T, false) / 3; if (t < bt) { bt = t; b = n; } } if (b !== e) add(S.stats, 'sosWalk'); return b;
  }
  sendOnFoot(b, x, y) { const w = this.w, q = this.spawnSquad(CATALOG.find(e => e.name === 'Patrulha urbana'), w.bdx[b], w.bdy[b], { n: 2, order: 'patrulhar', r: 45, auto: 1 }); q.base = { x, y, r: 140, c: 0, t: this.t, a: 0 }; q.x = x; q.y = y; add(this.stats, 'sosFoot'); return { sq: q.id }; }
  sosInfo() { return this.sos.filter(c => !c.done).map(c => { const q = c.to ? this.squads.get(c.to) : null; return { id: c.id, p: c.p, x: c.x, y: c.y, n: c.n, h: c.hos, t: c.t0, s: !q ? 0 : q.base && q.base.a ? 2 : 1 }; }); }
}
