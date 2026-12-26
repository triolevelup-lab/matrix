// Telhados como refúgio: quem sobe e por quê, o que cada pessoa sabe sobre criaturas que escalam, a porta do telhado forçada por dentro e o resgate por guincho.
// Ninguém "sabe" que uma criatura escala antes de ver, ouvir de alguém ou receber o aviso oficial: até lá, um telhado parece um lugar seguro.
import { SPECIES } from './species.js';
import { MEM, REL, SRC, NREL } from './agents.js';
import { F, PASS } from './world.js';
import { OPS } from './brain.js';
import { EXTRA_CAUSE, EXTRA_LIFE } from './explain.js';
import { CS, WIN, HATCH } from './climb.js';
import { clamp, h01, hyp } from './util.js';
import { matan2, mcos, msin, sqr } from './num.js';
const RUN = 0, OK = 1, FAIL = 2, STAY = new Set(['wait', 'look', 'fx', 'phone', 'shout', 'report', 'roof', 'hop', 'jumpoff', 'hide']);
const gap = (S, i, x, y) => hyp(x - S.A.x[i], y - S.A.y[i]), still = (S, i) => { S.A.vx[i] = S.A.vy[i] = 0; };
EXTRA_CAUSE.escala = c => c.how === 'viu' ? 'Viu uma criatura escalando um prédio' : c.how === 'oficial' ? 'O comunicado oficial avisou que há criaturas que escalam prédios' : 'Soube que há criaturas que escalam prédios';
EXTRA_CAUSE.abaixo = () => 'Ouviu criaturas nos andares de baixo'; EXTRA_CAUSE.escada = () => 'Viu criaturas na escada quando ia descer'; EXTRA_CAUSE.arranhao = () => 'Ouviu arranhões do lado de fora da parede'; EXTRA_CAUSE.altohit = () => 'Algo está quebrando uma janela do andar de cima'; EXTRA_CAUSE.alcapao = () => 'A porta do telhado está sendo arrombada'; EXTRA_CAUSE.notelhado = () => 'Chegou ao telhado'; EXTRA_CAUSE.heli = () => 'Viu um helicóptero de resgate se aproximar';
EXTRA_LIFE.telhado = (a, at) => 'Subiu ao telhado para escapar' + at; EXTRA_LIFE.escalada = (a, at) => 'Viu uma criatura escalando um prédio' + at; EXTRA_LIFE.guincho = (a, at) => 'Saiu do telhado pelo guincho de um helicóptero' + at; EXTRA_LIFE.saltou = (a, at) => 'Saltou para o telhado vizinho' + at; EXTRA_LIFE.caiu = (a, at) => 'Caiu de um telhado' + at; EXTRA_LIFE.pulou = (a, at) => 'Pulou do telhado para a rua' + at;
export class Roof {
  initRoof() { this.nRoof = 0; this.roofN = new Map(); this.roofCalls = new Map(); this.stair = new Map(); this.yards = new Map(); this.hail = new Map(); this.cnAt = 0; this.cnDone = 0; this.cnTip = 0; }
  // ---------- o que se sabe ----------
  learnClimb(i, how) {
    const A = this.A; if (A.kn[i] & 1 || A.fac[i] !== 0) return; A.kn[i] |= 1; this.stats.knowClimb = (this.stats.knowClimb || 0) + 1; A.fear[i] = clamp(A.fear[i] + (how === 'viu' ? .14 : .05) * (.5 + A.per[i * 12 + 1] / 255), 0, 1); if (how === 'viu') this.life(i, 'escalada', A.x[i], A.y[i]);
    if (A.cs[i] || A.inb[i] >= 0 && (A.sev[i] > .1 || how === 'oficial' && A.inb[i] === A.home[i] && A.age[i] > 13)) this.alert(i, { c: 'escala', how, x: A.x[i], y: A.y[i] }, A.cs[i] ? 2 : 1);
  }
  // vale reforçar o alto deste prédio? pesa a fachada, o que já foi feito e há quanto tempo saiu o aviso
  topNeed(i, b) { if (b < 0 || !(this.A.kn[i] & 1) || this.w.bh[b] < 3.6) return 0; const u = 1 - (this.upB.get(b) || 0) / 60; return u <= 0 ? 0 : u * this.climbBad(i, b) * clamp(1.4 - (this.t - this.cnAt) / 260, 0, 1); }
  // quanto a fachada ajuda quem escala, a olho nu; só pesa para quem já sabe que isso existe
  climbBad(i, b) { return this.A.kn[i] & 1 ? clamp((this.grip(b) - .25) / .45, 0, 1) : 0; }
  roofTick() {
    const A = this.A, t = this.t; for (const [b, T] of this.coat) if (T <= t) { this.coat.delete(b); this.w.bdirty.add(b); } if (this.nRoof) { this.roofN.clear(); let n = 0; for (let i = 0; i < A.hi; i++) if (A.cs[i] === CS.TELHADO && A.alive[i] && A.fac[i] === 0) { const b = A.cb[i] - 1; this.roofN.set(b, (this.roofN.get(b) || 0) + 1); n++; if (this.hauls.size && (this.hail.get(b) || -99) < t - 25 && (this.roofCalls.get(b)?.t ?? -99) < t - 25 && this.skyHelp(i)) { this.hail.set(b, t); for (const j of this.upOn(b)) if (A.fac[j] === 0) this.alert(j, { c: 'heli', x: A.x[j], y: A.y[j] }, 2); } } this.nRoof = n; for (const [b, q] of this.roofCalls) if (!this.roofN.has(b) || t - q.t > 120) this.roofCalls.delete(b); }
    // confirmação oficial: tropa ou sensor precisa ter visto alguma delas numa fachada ou telhado; o aviso sai depois e alcança quem o governo alcança
    if (this.cnDone || !this.nCl && !this.cnAt && !this.cnTip) return; if (!this.cnAt) { let j = -1; if (this.cnTip > 0) j = -2; else for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.cs[i] && A.cs[i] < 3 && A.fac[i] > 1 && SPECIES[A.sp[i]].climb && this.isSpotted(i)) { j = i; break; } if (j === -1) return; this.cnAt = t + 25; this.log('alerta', 'Confirmado: há criaturas capazes de escalar prédios. Portas reforçadas não bastam contra elas', j >= 0 ? A.x[j] : undefined, j >= 0 ? A.y[j] : undefined); return; }
    if (t < this.cnAt) return; this.cnDone = 1; let n = 0; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] === 0 && !(A.kn[i] & 1) && h01(A.uid[i] * 5 + 2) < this.gov.reach) { this.learnClimb(i, 'oficial'); n++; } this.log('gov', `Comunicado oficial: reforcem as janelas de cima e evitem telhados baixos (${n === 1 ? '1 pessoa recebeu' : `${n} pessoas receberam`})`);
  }
  // ---------- opções de quem está dentro ou no telhado ----------
  roofOpt(C, n) {
    const S = this, w = S.w, b = C.inb, i = C.i, A = S.A; if (n.d || b < 0 || !(C.inv || C.door) || w.bh[b] < 3.6 || w.bh[b] > 110 || w.bfire[b] > .3) return []; if ((S.upHit.get(b) || -99) > S.t - 25 || (S.roofN.get(b) || 0) >= Math.max(2, w.barea[b] / 3)) return []; const h = w.bh[b], bad = S.climbBad(i, b), W = S.wx;
    return [{ x: w.bx[b], y: w.by[b], b, t: 3 + h / (C.old ? 1.1 : 2.2), r: (C.inv ? .2 : .07) + h * .003 + .5 * bad + .25 * Math.max(0, W.storm || 0) + (S.facN[4] && S.skySeen(i) ? .3 : 0), p: .86 - .12 * C.old - (C.inv ? .08 : 0), q: .04 + .1 * C.n - .12 * bad }];
  }
  // helicóptero de resgate à vista de quem está no telhado
  skyHelp(i) { const A = this.A; if (A.cs[i] !== CS.TELHADO) return false; for (const H of this.hauls.values()) { const a = H.a; if (H.k !== 'resgate' || !(a >= 0) || !A.alive[a] || H.out || A.z[a] < 6) continue; const d = gap(this, i, A.x[a], A.y[a]); if (d < 300 * this.wx.vis && this.see(A.x[i], A.y[i], A.z[i] + 1.6, A.x[a], A.y[a], A.z[a], A.cb[i] - 1)) return true; } return false; }
  skySeen(i) { const A = this.A, j = A.tgt[i]; return j >= 0 && A.alive[j] && SPECIES[A.sp[j]].mv === 2; }
  topOpt(C) { const S = this, b = C.inb, w = S.w; if (b < 0 || w.bh[b] < 3.6 || !(C.top || S.A.kn[C.i] & 1) || (S.upB.get(b) || 0) >= 90) return []; const g = clamp((S.grip(b) - .2) / .4, 0, 1); if (g < .1 && !C.top) return []; return [{ t: 28, r: .03 + (C.top ? .12 : 0), p: .95, q: .05 + .16 * C.n * g + .08 * C.a + (C.top ? .22 : 0) + (C.fort ? .1 : 0) }]; }
  // vão que a pessoa consegue saltar, conforme idade, corpo e cansaço
  leapMax(i) { const A = this.A, a = A.age[i]; return (a > 0 && a < 10 || a > 66 ? 1 : a > 48 ? 1.9 : 3) * (.5 + .5 * A.hp[i] / A.mhp[i]) * (1 - .35 * A.fat[i]) * (1 - .3 * this.wx.wet); }
  hopOpt(C) {
    const S = this, A = S.A, w = S.w, i = C.i, u = A.cb[i] - 1; if (!C.roof || !(C.im > .15 || C.below || C.fire)) return []; const mx = S.leapMax(i), l = []; for (const L of S.jumps(u)) { const v = L.k, dh = w.bh[v] - w.bh[u]; if (L.d > mx || dh > .9 || dh < -3.4 || w.bst[v] >= 2 || w.bfire[v] > .05 || S.upOn(v).some(j => A.fac[j] > 1)) continue; const p = S.roofSpot(v, L.bx, L.by), p0 = p && S.roofSpot(u, L.ax, L.ay); if (!p0 || !S.roofPath(u, C.x, C.y, p0.x, p0.y)) continue; /* precisa dar para chegar à beirada */ l.push({ x: p.x, y: p.y, b: v, t: 2 + gap(S, i, L.ax, L.ay) / 3, r: .06 + .5 * Math.max(0, L.d / mx - .45) + Math.max(0, -dh - 2) * .16 + (S.hostB.has(v) ? .2 : 0), p: .9 - .1 * C.m, q: .05 * C.c }); } return l.sort((a, b) => a.r - b.r).slice(0, 3);
  }
  jumpOpt(C) { const S = this, A = S.A, u = A.cb[C.i] - 1; if (!C.roof || !(C.im > .35 || C.below || C.fire) || S.w.bh[u] > (C.im > .8 || C.fire ? Math.min(10.4, 1.4 + A.hp[C.i] / 11) : 7.5)) return []; /* encurralada, aceita uma queda pior, desde que sobreviva a ela */ const f = S.faceNear(u, C.x, C.y, 0, 900), h = S.w.bh[u]; return f && (gap(S, C.i, f.rx, f.ry) <= 2.5 || S.roofPath(u, C.x, C.y, f.rx, f.ry)) ? [{ x: f.x, y: f.y, t: 2, r: .1 + Math.max(0, h - 2.4) * .12 + S.riskAt(f.x, f.y) * .5, p: .85, q: 0 }] : []; }
  // ---------- no telhado ----------
  goRoof(i, b) {
    const S = this, A = S.A, w = S.w, a = h01(A.uid[i] * 17 + b) * 6.28, R = Math.min(w.brad[b] * .5, 9) * Math.sqrt(h01(A.uid[i] * 5 + 3)); if ((S.roofN.get(b) || 0) >= Math.max(2, w.barea[b] / 3)) return false; const p = S.roofSpot(b, w.bx[b] + mcos(a) * R, w.by[b] + msin(a) * R); if (!p) return false;
    S.leave(i, true); S.onRoof(i, b, p.x, p.y); S.roofN.set(b, (S.roofN.get(b) || 0) + 1); S.nRoof++; S.stats.toRoof = (S.stats.toRoof || 0) + 1; S.life(i, 'telhado', p.x, p.y, b); return true;
  }
  // desce pela escada; quem está lá dentro a encontra no caminho
  roofDown(i, dt) {
    const S = this, A = S.A, b = A.cb[i] - 1, q = S.stair.get(i); if (q === undefined) { const f = S.roofSpot(b, S.w.bx[b], S.w.by[b]), foe = S.upOn(b).some(j => A.fac[j] > 1 && A.fac[j] < 5); if (f && gap(S, i, f.x, f.y) > 1.3 && S.roofGo(i, b, f.x, f.y, S.spd(i, foe || A.fear[i] > .35 ? 1 : 0), dt) === RUN) return true; /* primeiro vai até a porta do telhado */ still(S, i); A.path[i] = null; S.stair.set(i, S.t + (foe ? 1 : 1.5 + S.w.bh[b] / 3)); return true; } still(S, i); if (S.t < q) return true; S.stair.delete(i); if (S.hostB.has(b) && S.w.bfire[b] < .3 && !A.pl[i]?.s.some(s => s.op === 'fight' || s.op === 'aid') && S.rng.next() < .92) { /* vê as criaturas da escada e volta */ S.w.door(b); S.remember(i, MEM.INVADED, S.w.bdx[b] || S.w.bx[b], S.w.bdy[b] || S.w.by[b], 1, { r: b }); A.fear[i] = clamp(A.fear[i] + .25, 0, 1); S.endPlan(i); S.alert(i, { c: 'escada', x: A.x[i], y: A.y[i] }, 3); S.stats.stairBack = (S.stats.stairBack || 0) + 1; return true; } A.cs[i] = A.cb[i] = 0; A.z[i] = 0; S.w.door(b); if (!S.enter(i, b)) S.onStreet(i, S.w.bdx[b] || A.x[i], S.w.bdy[b] || A.y[i]); A.ini[i] = 0; A.path[i] = null; return true;
  }
  // passo do plano de quem está no telhado: esperar, olhar e telefonar dá para fazer ali; o resto exige descer. true = já usou a vez
  roofStep(i, s, dt) {
    const S = this, A = S.A; if (A.cs[i] !== CS.TELHADO) return true; if (STAY.has(s.op)) { S.stair.delete(i); return false; } if (s.op === 'follow') { const L = A.lead[i]; if (L >= 0 && A.alive[L] && A.cs[L] === CS.TELHADO && A.cb[L] === A.cb[i]) { still(S, i); return true; } }
    if (s.op === 'fight') { const t = A.tgt[i]; if (t >= 0 && A.alive[t] && A.cs[t] === CS.TELHADO && A.cb[t] === A.cb[i]) { if (!A.ini[i]) { A.ini[i] = 1; A.tx[i] = S.t + s.lo; } const d = gap(S, i, A.x[t], A.y[t]); if (d > 1.9) { A.path[i] = null; S.roofGo(i, A.cb[i] - 1, A.x[t], A.y[t], S.spd(i, 1), dt); return true; } still(S, i); if (S.t >= A.cd[i]) { A.cd[i] = S.t + 1; S.hurt(t, SPECIES[A.sp[i]].dmg * (A.arm[i] ? 3.2 : 1) * S.rng.range(.6, 1.4), 'corpo', i); if (A.alive[t] && S.rng.next() < .18) S.fall(t, 'empurrada'); } return true; } }
    return S.roofDown(i, dt);
  }
  // pátio fechado entre prédios (quem pulou ou caiu ali): não há saída para a rua, só atravessando um prédio vizinho
  yard(i) {
    const S = this, A = S.A, w = S.w, c0 = w.cell(A.x[i], A.y[i]), ok = PASS[0]; if (A.inb[i] !== -1 || A.cs[i] || w.own[c0] >= 0 || !ok[w.g[c0]]) return false; const Q = [c0], up = new Map([[c0, -1]]); let b = -1, e = -1;
    for (let h = 0; h < Q.length && h < 900 && b < 0; h++) for (let k = 0; k < 4; k++) { const v = Q[h] + w.dlt[k], u = w.gb[v]; if (up.has(v) || v < 0 || v >= w.g.length) continue; if (u >= 0) { if (w.bst[u] < 2 && w.bfire[u] < .3 && w.door(u) && w.bdoorOk[u] > 0 && !(A.fac[i] === 0 && S.memOf(i, MEM.INVADED, u) >= 0)) { b = u; e = Q[h]; break; } } else if (ok[w.g[v]]) { up.set(v, Q[h]); Q.push(v); } }
    if (b < 0) return false; const P = [], cs = w.cs, gw = w.gw; for (let c = e; c >= 0; c = up.get(c)) P.unshift((c % gw + .5) * cs, ((c / gw | 0) + .5) * cs); if (P.length > 2) P.splice(0, 2); A.path[i] = P; A.pi[i] = 0; S.yards.set(i, { u: A.uid[i], b, x: P[P.length - 2], y: P[P.length - 1], t: 0 }); return true;
  }
  // ponto dentro de um pátio fechado, ou na parede que dá para ele: devolve onde pisar lá dentro (null quando há rua por perto)
  innerSpot(x, y) {
    const w = this.w, cs = w.cs, ok = PASS[0]; let f = null; if (w.own[w.cell(x, y)] >= 0) return null; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i * cs, Y = y + j * cs; if (X < 1 || Y < 1 || X > w.W - 1 || Y > w.H - 1) continue; const c = w.cell(X, Y); if (!ok[w.g[c]] || w.g[c] & F.WATER) continue; if (w.own[c] >= 0) { if (Math.abs(i) < 2 && Math.abs(j) < 2) return null; continue; } const d = hyp(i, j); if (!f || d < f.d) f = { d, x: (c % w.gw + .5) * cs, y: ((c / w.gw | 0) + .5) * cs }; } return f;
  }
  // caminho inverso: para chegar a alguém num pátio fechado, entra pela porta da frente de um prédio que dá para ele
  yardTo(i, tx, ty) {
    const S = this, A = S.A, w = S.w, c0 = w.cell(tx, ty), ok = PASS[0]; if (w.own[c0] >= 0 || !ok[w.g[c0]] || w.g[c0] & F.WATER) return null; const Q = [c0], seen = new Set(Q); let b = -1, e = -1, bd = 1e12;
    for (let h = 0; h < Q.length && h < 900 && b < 0; h++) for (let k = 0; k < 4; k++) { const v = Q[h] + w.dlt[k]; if (seen.has(v) || v < 0 || v >= w.g.length) continue; seen.add(v); const u = w.gb[v]; if (u >= 0) { if (u === b || w.bst[u] >= 2 || w.bfire[u] > .3 || !w.door(u) || w.bdoorOk[u] <= 0) continue; const d = sqr(w.bdx[u] - A.x[i]) + sqr(w.bdy[u] - A.y[i]); if (d < bd) { bd = d; b = u; e = Q[h]; } } else if (ok[w.g[v]]) Q.push(v); }
    if (b < 0) return null; S.yards.set(i, { u: A.uid[i], b, x: w.bdx[b], y: w.bdy[b], t: 0, X: (e % w.gw + .5) * w.cs, Y: ((e / w.gw | 0) + .5) * w.cs }); return { x: w.bdx[b], y: w.bdy[b] };
  }
  // junto à parede dos fundos: gente abre a porta e atravessa; criatura precisa quebrar a janela
  crossYard(i) {
    const S = this, A = S.A, w = S.w, q = S.yards.get(i), s = SPECIES[A.sp[i]], b = q.b, end = () => { S.yards.delete(i); A.path[i] = null; return RUN; }; if (q.u !== A.uid[i] || A.inb[i] !== -1 || A.cs[i] || w.bst[b] >= 2 || gap(S, i, q.x, q.y) > 2) { S.yards.delete(i); return q.u === A.uid[i] ? RUN : OK; }
    still(S, i); A.path[i] = [q.x, q.y]; A.pi[i] = 0; A.hd[i] = matan2(w.by[b] - A.y[i], w.bx[b] - A.x[i]);
    if (A.fac[i] > 1) { let h = S.winHp.get(b) ?? 22 + w.bbarr[b] * .5; if (h > 0) { if (S.t < A.cd[i]) return RUN; A.cd[i] = S.t + s.rof; h -= (s.bdmg || 1) * S.rng.range(.7, 1.3) + 2; S.winHp.set(b, h); S.doorHit.set(b, S.t); S.noise(A.x[i], A.y[i], 36, 0, 5); if (h > 0) return RUN; S.ev({ t: 'vidro', x: A.x[i], y: A.y[i] }); } if (S.enter(i, b)) { S.stats.byWindow = (S.stats.byWindow || 0) + 1; return end(); } S.onStreet(i, w.bdx[b], w.bdy[b]); return end(); }
    if (!q.t) q.t = S.t + 2 + w.brad[b] * .12 + (w.bbarr[b] > 0 ? 2 : 0); if (S.t < q.t) return RUN; S.stats.yards = (S.stats.yards || 0) + 1; if (q.X) { S.onStreet(i, q.X, q.Y); return end(); } if (A.fac[i] !== 0 || !S.enter(i, b)) S.onStreet(i, w.bdx[b], w.bdy[b]); return end();
  }
  // sem plano em andamento, a rotina também precisa do chão
  roofCivil(i, dt) { const A = this.A; if (A.pl[i] || A.rp[i] || A.ac[i] < 0) return false; if (this.hostB.has(A.cb[i] - 1) && this.memOf(i, MEM.INVADED, A.cb[i] - 1) >= 0) { still(this, i); this.alert(i, { c: 'abaixo', x: A.x[i], y: A.y[i] }, 2); return true; } return this.roofDown(i, dt); }
  // criaturas dentro do prédio, sem mais ninguém nos andares: sobem a escada e forçam a porta do telhado
  forceHatch(b, H, P) {
    const S = this, A = S.A, r = S.rng, q = S.upHp.get(b) || [WIN, HATCH]; let bd = S.upB.get(b) || 0, n = 0; if (q[1] > 0) { for (const h of H) { if (n >= 3 || A.stun[h] > S.t || r.next() > .26) continue; n++; /* a escada é estreita: poucas alcançam a porta */ const d = ((SPECIES[A.sp[h]].bdmg || 1) * .6 + 1.5) * r.range(.6, 1.3); if (bd > 0) { bd -= d; if (bd > 0) S.upB.set(b, bd); else S.upB.delete(b); } else q[1] -= d; } S.upHp.set(b, q); if (n && (S.tick / 5 | 0) % 4 === 0) { S.noise(P.length ? A.x[P[0]] : S.w.bx[b], P.length ? A.y[P[0]] : S.w.by[b], 26, 0, 5); for (const p of P) if (A.fac[p] === 0 && !(A.flags[p] & 16)) { A.flags[p] |= 16; S.alert(p, { c: 'alcapao', x: A.x[p], y: A.y[p] }, 3); } } if (q[1] > 0) return; S.ev({ t: 'vidro', x: S.w.bx[b], y: S.w.by[b], z: S.w.bh[b] }); S.stats.hatch = (S.stats.hatch || 0) + 1; }
    n = 0; for (const h of H) { if (n >= 2 || A.stun[h] > S.t) continue; const p = P[r.int(P.length)], f = S.roofSpot(b, S.w.bx[b], S.w.by[b]); if (!f) return; n++; S.leave(h, true); S.onRoof(h, b, f.x, f.y); A.tgt[h] = p; A.seen[h] = S.t; A.near[h] = gap(S, h, A.x[p], A.y[p]); S.interrupt(h); } if (n) for (const p of P) if (A.fac[p] === 0) { A.seen[p] = S.t; S.alert(p, { c: 'alcapao', x: A.x[p], y: A.y[p] }, 3); }
  }
  // quem não escala, mas vê gente no telhado, vai atrás da porta do prédio
  roofPrey(i, s) { const S = this, A = S.A; if (!S.nRoof || s.climb || s.ranged || s.mv === 2 || A.inb[i] >= 0) return -1; let b = -1, bd = 1e9; for (const [k] of S.roofN) { const d = hyp(S.w.bx[k] - A.x[i], S.w.by[k] - A.y[i]) - S.w.brad[k]; if (d > s.sight * .7 || d > bd || S.w.bst[k] >= 2) continue; const p = S.roofSpot(k, A.x[i], A.y[i]); if (p && S.see(A.x[i], A.y[i], 1.4, p.x, p.y, S.w.bh[k] + 1.2, k)) { bd = d; b = k; } } return b; }
  // ---------- resgate por guincho ----------
  roofSignal(i) { const S = this, A = S.A, b = A.cb[i] - 1; if (A.cs[i] !== CS.TELHADO) return false; const q = S.roofCalls.get(b), n = S.roofN.get(b) || 1; if (!q || S.t - q.l > 90) S.log('evac', `${n > 1 ? n + ' pessoas isoladas' : 'Uma pessoa isolada'} no telhado de ${S.bname(b)} ${n > 1 ? 'pedem' : 'pede'} resgate`, A.x[i], A.y[i]); S.roofCalls.set(b, { t: S.t, l: q && S.t - q.l <= 90 ? q.l : S.t }); S.ev({ t: 'aceno', x: A.x[i], y: A.y[i], z: A.z[i] }); S.nRoof = S.nRoof || 1; return true; }
  // helicóptero de resgate: antes de pousar no ponto, busca quem pediu ajuda de um telhado próximo
  hoistFor(i, H, q) {
    const S = this, A = S.A, w = S.w; if (!S.nRoof || H.pax.length >= H.cap || !S.flyOk(A.x[i], A.y[i])) return false; const x = q ? q.x : A.x[i], y = q ? q.y : A.y[i]; let b = -1, bd = 420; for (const [k] of S.roofCalls) { if (!S.roofN.get(k) || [...S.hauls.values()].some(h => h !== H && h.ic && h.ic.b === k)) continue; const d = hyp(w.bx[k] - x, w.by[k] - y); if (d < bd) { bd = d; b = k; } }
    /* a tripulação também procura: vê gente encurralada num telhado sem ninguém ter acenado */ if (b < 0) { bd = 170 * S.wx.vis * (S.night ? .6 : 1); for (const [k] of S.roofN) { if (!(S.hostB.has(k) || S.threatN(w.bx[k], w.by[k]) > 2) || [...S.hauls.values()].some(h => h !== H && h.ic && h.ic.b === k)) continue; const d = hyp(w.bx[k] - A.x[i], w.by[k] - A.y[i]); if (d < bd && S.see(A.x[i], A.y[i], A.z[i], w.bx[k], w.by[k], w.bh[k] + 1.6, k)) { bd = d; b = k; } } }
    if (b < 0) return false; H.ic = { b, t: S.t, n: 0, j: -1, w: 0 }; H.st = 'icar'; H.pad = null; return true;
  }
  hoist(i, H, L, dt) {
    const S = this, A = S.A, w = S.w, I = H.ic, b = I.b, top = w.bh[b] + 10, near = w.bst[b] < 2 ? S.upOn(b).filter(j => A.fac[j] === 0 && A.cs[j] === CS.TELHADO) : []; const end = () => { H.ic = null; if (H.pax.length && (H.pax.length >= H.cap || !S.hoistFor(i, H, S.squads.get(H.sq)))) { if (!S.depart(H, L)) H.st = 'vindo'; } else if (H.st === 'icar' && !H.ic) H.st = 'vindo'; };
    if (!near.length || H.pax.length >= H.cap || S.t - I.t > 150 || !S.flyOk(A.x[i], A.y[i])) { S.roofCalls.delete(b); end(); return; } if (I.j < 0 || !near.includes(I.j)) { let bd = 1e9; for (const j of near) { const d = gap(S, i, A.x[j], A.y[j]) + (A.age[j] < 14 ? -6 : 0); if (d < bd) { bd = d; I.j = j; } } I.w = 0; }
    const j = I.j, d = gap(S, i, A.x[j], A.y[j]), dz = top - A.z[i]; A.z[i] += clamp(dz, -5 * dt, 7 * dt); if (dz > 3 && d < w.brad[b] + 14) return; if (d > .9) { S.move(i, A.x[j], A.y[j], Math.min(48 * (S.windMul || 1), 2 + d * .5) * dt, 2); return; } if (Math.abs(dz) > .8) return; I.w += dt; if ((S.tick + i) % 5 === 0) S.ev({ t: 'cabo', x: A.x[j], y: A.y[j], z: A.z[i], Z: w.bh[b] + 1.4 }); if (I.w < 2.1) return;
    A.cs[j] = A.cb[j] = 0; S.stair.delete(j); S.life(j, 'guincho', A.x[j], A.y[j]); S.boardHaul(H, j); A.z[j] = 0; S.endPlan(j); A.rp[j] = 0; S.stats.hoisted = (S.stats.hoisted || 0) + 1; I.n++; I.j = -1; S.roofN.set(b, Math.max(0, (S.roofN.get(b) || 1) - 1));
  }
  dumpRoof() { return { calls: [...this.roofCalls], stair: [...this.stair], hail: [...this.hail], cn: [this.cnAt, this.cnDone, this.cnTip] }; }
  loadRoof(d) { if (d) { this.roofCalls = new Map(d.calls || []); this.stair = new Map(d.stair || []); this.hail = new Map(d.hail || []); [this.cnAt, this.cnDone, this.cnTip] = d.cn || [0, 0, 0]; } const A = this.A; this.nRoof = 0; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] === 0 && A.cs[i] === CS.TELHADO) { this.nRoof++; const b = A.cb[i] - 1; this.roofN.set(b, (this.roofN.get(b) || 0) + 1); } }
}
Object.assign(OPS, {
  roof: (S, i) => {
    const A = S.A, w = S.w, b = A.inb[i]; if (A.cs[i] === CS.TELHADO) return OK; if (b < 0 || w.bst[b] >= 2) { A.why[i] = 2; return FAIL; } if (!A.ini[i]) { A.ini[i] = 1; A.tx[i] = S.t + 1.5 + w.bh[b] / (A.age[i] > 70 || A.age[i] > 0 && A.age[i] < 8 ? 1.1 : 2.2); still(S, i); return RUN; } if (S.t < A.tx[i]) return RUN;
    if (!S.goRoof(i, b)) { A.why[i] = 4; return FAIL; } const q = S.upHp.get(b) || [WIN, HATCH]; if (q[1] > 0) { q[1] = Math.min(120, q[1] + 8 + 16 * A.per[i * 12 + 2] / 255); S.upHp.set(b, q); } /* trava a porta com o que encontra lá em cima */ for (let k = i * NREL; k < i * NREL + NREL; k++) if (A.rK[k] === REL.FAMILIA) { const j = A.rI[k]; if (A.alive[j] && A.uid[j] === A.rU[k] && A.fac[j] === 0 && A.inb[j] === b && (A.age[j] < 14 || A.lead[j] === i) && S.goRoof(j, b)) { S.endPlan(j); S.alert(j, { c: 'notelhado', x: A.x[j], y: A.y[j] }, 1); } } return OK; // leva as crianças da família
  },
  hop: (S, i, o, dt) => {
    const A = S.A, w = S.w, v = o.T.b, u = A.cb[i] - 1; if (A.ini[i] === 9) { if (A.cs[i] === CS.TELHADO && u === v) return OK; A.why[i] = 2; return FAIL; } if (A.cs[i] !== CS.TELHADO) return FAIL; const L = S.jumps(u).find(l => l.k === v), p = L && S.roofSpot(u, L.ax, L.ay), q = L && S.roofSpot(v, L.bx, L.by); if (!p || !q || w.bst[v] >= 2) { A.why[i] = 2; return FAIL; }
    if (gap(S, i, p.x, p.y) > .9) { if (S.roofGo(i, u, p.x, p.y, S.spd(i, 1) * .8, dt) !== FAIL) return RUN; A.why[i] = 2; return FAIL; } A.ini[i] = 9; const mx = S.leapMax(i); if (S.rng.next() < clamp((L.d / mx - .5) * .3 + .08 * S.wx.wet + .1 * S.wx.ice, .005, .5)) { S.life(i, 'caiu', A.x[i], A.y[i]); S.fall(i, 'errou o salto'); return RUN; } S.leap(i, q.x, q.y, w.bh[v], 'telhado', { b: v }); S.life(i, 'saltou', q.x, q.y); S.stats.civHops = (S.stats.civHops || 0) + 1; return RUN;
  },
  jumpoff: (S, i, o, dt) => { const A = S.A, u = A.cb[i] - 1; if (A.ini[i] === 9) return OK; if (A.cs[i] !== CS.TELHADO) return FAIL; const f = S.faceNear(u, A.x[i], A.y[i], 0, 900); if (!f) { A.why[i] = 2; return FAIL; } if (gap(S, i, f.rx, f.ry) > 2.5) { /* primeiro vai até a beirada */ const r = S.roofGo(i, u, f.rx, f.ry, S.spd(i, 1), dt); if (r === RUN) return RUN; if (r === FAIL) { A.why[i] = 2; return FAIL; } } A.ini[i] = 9; S.life(i, 'pulou', f.x, f.y); S.leap(i, f.x, f.y, 0, 'rua'); return RUN; },
});
