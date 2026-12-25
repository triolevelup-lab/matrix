// Criaturas: sentidos próprios de cada espécie, lembrança da presa, busca, entradas alternativas e diferenças entre indivíduos.
// Nenhuma delas conhece a posição das pessoas: só o que vê, ouve, fareja ou lembra.
import { SPECIES, FAC } from './species.js';
import { MEM, NMEM } from './agents.js';
import { ACTIONS, BYDOM, score } from './actions.js';
import { clamp, h01, hyp } from './util.js';
import { nearDoor } from './brain.js'; import { F as GF } from './world.js';
const RUN = 0, OK = 1, FAIL = 2, IDLE = /^(roam|rest|sniff|herd|rejoin|noise|circle|swim|lurk|breach|hunt|search|migrate|tolight|ambush|nestguard|nesthome|haulbody|perch|rooftrail|hideup|descend)$/;
const still = (S, i) => { S.A.vx[i] = S.A.vy[i] = 0; }, gap = (S, i, x, y) => hyp(x - S.A.x[i], y - S.A.y[i]);
export class Beasts {
  initBeasts() { this.winC = new Map(); this.winHp = new Map(); }
  senseCreature(i) {
    const S = this, A = S.A, s = SPECIES[A.sp[i]], t0 = A.tgt[i], x = A.x[i], y = A.y[i], j = S.nearestPrey(i, s.sight * (S.night && s.fac === FAC.ZOMBIE ? .82 + .36 * S.lightAt(x, y) : 1) * S.vis(x, y) * (s.fac === FAC.ALIEN ? .5 + .5 * S.wx.see : S.wx.see)); /* sensores alienígenas sofrem metade com a neblina */
    if (j >= 0) {
      A.tgt[i] = j; A.near[i] = gap(S, i, A.x[j], A.y[j]); A.seen[i] = S.t; const px = A.x[j] + A.vx[j] * 1.7, py = A.y[j] + A.vy[j] * 1.7, ok = S.w.pass(px, py, 0); S.remember(i, MEM.PREY, ok ? px : A.x[j], ok ? py : A.y[j], 1, { r: A.uid[j] });
      const cur = ACTIONS[A.ac[i]]; if (t0 < 0 && cur && IDLE.test(cur.steps[0][0].op) && !(cur.steps[0][0].op === 'breach' && A.near[i] > 15)) S.interrupt(i);
    } else if (t0 >= 0 && (!A.alive[t0] || S.t - A.seen[i] > 4 || A.inb[t0] >= 0)) { if (A.alive[t0] && A.inb[t0] >= 0 && S.t - A.seen[i] < 4) A.tb[i] = A.inb[t0]; A.tgt[i] = -1; } // viu por onde a presa entrou
    // som novo enquanto não faz nada importante: para e decide de novo
    if (A.tgt[i] < 0 && S.noiseId > A.lastN[i]) { const n0 = A.lastN[i], c = ACTIONS[A.ac[i]], op = c && c.steps[0][0].op; A.lastN[i] = S.noiseId; if (c && IDLE.test(op) && op !== 'breach' && op !== 'noise' && op !== 'ambush') { const z = S.hearNoise(i); if (z && z.id > n0 && S.rng.next() < .75) S.interrupt(i); } }
    if (S.nRoof && A.tgt[i] < 0 && A.tb[i] < 0 && ((S.tick / 6 | 0) + i) % 4 === 0) { const b = S.roofPrey(i, s); if (b >= 0) { A.tb[i] = b; const c = ACTIONS[A.ac[i]]; if (c && IDLE.test(c.steps[0][0].op)) S.interrupt(i); } } /* vê gente no telhado: vai forçar a porta */ if (A.tgt[i] < 0 && ((S.tick / 6 | 0) + i) % 10 === 0) S.reconsider(i, s);
  }
  // a cada 6 s, enquanto vaga ou procura: se algo ao redor vale bem mais do que o que está fazendo, muda de ideia
  reconsider(i, s) { const A = this.A, c = ACTIONS[A.ac[i]], op = c && c.steps[0][0].op; if (!c || !IDLE.test(op) || op === 'breach' || op === 'hunt' || op === 'ambush') return; const V = this.featCreature(i); let cur = 0, b = null, bs = -9; for (const a of BYDOM[s.dom]) { const v = score(a.terms, V) + this.quirk(i, a.id); if (a === c) cur = v; if (v > bs) { bs = v; b = a; } } if (b !== c && bs > cur + .3) this.interrupt(i); }
  // perto da água o anfíbio dá um bote: arranca bem mais rápido do que em terra firme
  shore(x, y) { const w = this.w; for (let r = 0; r < 25; r += 8) for (let k = 0; k < 8; k++) { const X = x + Math.cos(k * .785) * r, Y = y + Math.sin(k * .785) * r; if (X > 0 && Y > 0 && X < w.W && Y < w.H && w.g[w.cell(X, Y)] & GF.WATER) return true; if (!r) break; } return false; }
  // faro: 0 a 1, conforme a distância pelas ruas até gente e o alcance da espécie; multidões são percebidas de mais longe
  scent(i, s, peek = 0) { const n = this.w.own[this.w.cell(this.A.x[i], this.A.y[i])], D = s.mv === 2 ? this.openPrey(i, s.smell, peek).d : n >= 0 ? this.nav.fields[s.climb ? 'preyC' : s.out ? 'preyO' : 'prey'][n] : 1e9; return D > 1e8 ? 0 : clamp(1.4 - D / (s.smell * (1 - .5 * this.wet())), 0, 1); }
  // quem voa não segue as ruas: percebe do alto a gente ao ar livre, de preferência o grupo maior e mais próximo
  openPrey(i, R, peek = 0) { const A = this.A, x = A.x[i], y = A.y[i], G = this.flock(i, peek); let b = -1, bs = 0, bd = 1e9; for (const j of this.preyNear(x, y, R)) { if (A.inb[j] !== -1 || A.flags[j] & 1) continue; const d = hyp(A.x[j] - x, A.y[j] - y), v = (2 + this.crowdAt(A.x[j], A.y[j])) / (90 + d + (G ? .8 * hyp(A.x[j] - G.x, A.y[j] - G.y) : 0)); /* caça onde o bando está caçando */ if (v > bs) { bs = v; b = j; bd = d; } } return { j: b, d: bd }; }
  // bando no ar: onde estão as companheiras ao alcance do grito e quem vai à frente
  flock(i, peek = 0) { const A = this.A, l = this.packOf(i, peek); if (!l.length) return null; let x = 0, y = 0, h = i; for (const j of l) { x += A.x[j]; y += A.y[j]; if (A.uid[j] < A.uid[h]) h = j; } return { x: x / l.length, y: y / l.length, n: l.length, h }; }
  // gente dentro de prédios: percebida por barulho, luz acesa, porta sendo forçada ou proximidade. Quem fica em silêncio quase não é notado
  senseInside(i, x, y, s) {
    const S = this, w = S.w, A = S.A, R = clamp(s.hear / 3.6, 14, 40), wet = S.wet(); let b = -1, bs = 0; w.near(w.bhash, x, y, R + 12, k => {
      const l = S.occ.get(k); if (!l || w.bst[k] >= 2) return; const d = Math.max(0, hyp(w.bx[k] - x, w.by[k] - y) - w.brad[k] * .7); if (d > R) return; let n = 0, q = 0; for (const j of l) if (A.fac[j] < 2) { n++; if (!(A.flags[j] & 1)) q++; } if (!n) return;
      const p = (.05 + .035 * Math.min(10, q) + .004 * Math.min(20, n) + (d < 6 ? .18 : 0) + ((S.doorHit.get(k) || -9) > S.t - 8 ? .5 : 0) + (S.night && q ? .16 * S.lit(k) : 0) - (w.bbarr[k] > 30 ? .06 : 0) - .1 * wet) * (1 - d / (R + 8)), v = p * (.6 + .8 * S.rng.next()); if (v > bs) { bs = v; b = k; }
    }); return b >= 0 && S.rng.next() < bs * 2.4 ? b : -1;
  }
  // pontos da fachada alcançáveis a pé e longe da porta: janelas e outras aberturas
  windows(b) {
    let L = this.winC.get(b); if (L) return L; const w = this.w, p = w.bring[b], n = p.length; L = []; if (w.door(b)) for (let k = 0; k < n && L.length < 6; k += 2) { const q = (k + 2) % n, ex = p[q] - p[k], ey = p[q + 1] - p[k + 1], l = hyp(ex, ey); if (l < 2.5) continue; const mx = (p[k] + p[q]) / 2, my = (p[k + 1] + p[q + 1]) / 2; let nx = ey / l, ny = -ex / l; if ((mx - w.bx[b]) * nx + (my - w.by[b]) * ny < 0) { nx = -nx; ny = -ny; } for (const o of [1.6, 2.8]) { const X = mx + nx * o, Y = my + ny * o; if (X < 2 || Y < 2 || X > w.W - 2 || Y > w.H - 2 || !w.pass(X, Y, 0) || w.own[w.cell(X, Y)] < 0 || hyp(X - w.bdx[b], Y - w.bdy[b]) < 5) continue; L.push([X, Y]); break; } } this.winC.set(b, L); return L;
  }
  glow(x, y) { // claridade que chama atenção no escuro: fogo e sinalizadores
    let g = null, bd = 230 * 230; for (const h of this.haz) if (h.k === 'luz' || h.k === 'fogo') { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < bd) { bd = d; g = h; } } for (const b of this.burning) if (this.w.bfire[b] > .3) { const d = (this.w.bx[b] - x) ** 2 + (this.w.by[b] - y) ** 2; if (d < bd) { bd = d; g = { x: this.w.bdx[b] || this.w.bx[b], y: this.w.bdy[b] || this.w.by[b] }; } } return g && bd > 400 ? g : null;
  }
  // bando: companheiros da mesma espécie até onde chega um uivo. A lista é refeita a cada segundo; quem só consulta (peek) não a altera
  packOf(i, peek = 0) {
    const A = this.A, s = A.sp[i], f = A.fac[i], k = this.tick / 10 | 0, R = SPECIES[s].hear * 6 * this.hearMul, l = []; let L = this.pkT === k ? this.pkL.get(s) : null; if (!L) { L = []; for (let j = 0; j < A.hi; j++) if (A.alive[j] && A.sp[j] === s) L.push(j); if (!peek) { if (this.pkT !== k) { this.pkT = k; this.pkL = new Map(); } this.pkL.set(s, L); } }
    for (const j of L) if (j !== i && A.alive[j] && A.sp[j] === s && A.fac[j] === f && hyp(A.x[j] - A.x[i], A.y[j] - A.y[i]) < R) l.push(j); return l;
  }
  // com quem se juntar: o grupo maior e mais próximo entre os que responderam ao uivo; -1 se já está com todos ou se ninguém ouviu
  packMate(i) { const A = this.A; let b = -1, bs = 0; for (const j of this.packOf(i)) { const d = hyp(A.x[j] - A.x[i], A.y[j] - A.y[i]); if (d < 24) continue; const v = (1 + this.packN(j)) / (90 + d); if (v > bs) { bs = v; b = j; } } return b; }
  // cada criatura tem preferências fixas: duas da mesma espécie não fazem sempre a mesma coisa
  quirk(i, id) { return (h01(this.A.uid[i] * 13 + id * 7) - .5) * .4; }
  dropPrey(i, x, y, R = 24) { const A = this.A; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if (A.mT[k] === MEM.PREY && (A.mX[k] - x) ** 2 + (A.mY[k] - y) ** 2 < R * R) A.mT[k] = 0; }
}
export const BOPS = {
  // perdido do bando: uiva, escuta a resposta e corre ao encontro do companheiro, corrigindo o rumo enquanto o outro também se move
  rejoin: (S, i, o, dt) => {
    const A = S.A, s = SPECIES[A.sp[i]]; if (!A.ini[i]) { const j = S.packMate(i); if (j < 0) return FAIL; const p = S.plan(i, A.x[j], A.y[j]); if (p === null) return RUN; if (!p) return FAIL; A.lead[i] = j; A.ini[i] = 1; A.stT[i] = S.t + 60; A.tx[i] = A.x[j]; A.ty[i] = A.y[j]; A.cd2[i] = S.t + 5; S.noise(A.x[i], A.y[i], s.hear * 2, 0, 7); S.ev({ t: 'uivo', x: A.x[i], y: A.y[i] }); S.stats.howls = (S.stats.howls || 0) + 1; }
    const j = A.lead[i]; if (j < 0 || !A.alive[j] || A.fac[j] !== A.fac[i] || S.t > A.stT[i]) return OK; if (gap(S, i, A.x[j], A.y[j]) < 14) { S.stats.rejoined = (S.stats.rejoined || 0) + 1; return OK; }
    if (S.t > A.cd2[i]) { A.cd2[i] = S.t + 5; const far = gap(S, i, A.x[j], A.y[j]); if (!A.path[i] || hyp(A.x[j] - A.tx[i], A.y[j] - A.ty[i]) > Math.max(12, far * .2)) { /* só refaz o caminho quando o outro saiu mesmo do lugar */ const p = S.plan(i, A.x[j], A.y[j]); if (p === null) return RUN; if (!p) return FAIL; A.tx[i] = A.x[j]; A.ty[i] = A.y[j]; } } const r = S.follow(i, S.spd(i, 1) * .8, dt, s.mv); if (r === FAIL) return FAIL; if (r === OK) A.cd2[i] = 0; return RUN;
  },
  // vai até onde viu a presa pela última vez, procura sinais e confere os prédios ao lado
  hunt: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]]; if (!A.ini[i]) { const m = S.recall(i, MEM.PREY, .15); if (m < 0) return FAIL; A.tx[i] = A.mX[m]; A.ty[i] = A.mY[m]; const p = S.plan(i, A.tx[i], A.ty[i]); if (p === null) return RUN; if (!p) { A.mT[m] = 0; return FAIL; } A.ini[i] = 1; }
    if (A.ini[i] === 1) { const r = S.follow(i, S.spd(i, 1) * .85, dt, s.mv); if (r === RUN) return RUN; const x = A.tx[i], y = A.ty[i]; S.dropPrey(i, x, y); if (r === FAIL) return FAIL; A.ini[i] = 2; A.stT[i] = S.t + 2 + 3 * S.rng.next(); still(S, i); S.stats.hunts = (S.stats.hunts || 0) + 1; let b = -1, bd = 14 * 14; w.near(w.bhash, x, y, 34, k => { if (w.bst[k] >= 2 || !(w.bdoorOk[k] > 0) || !S.occ.get(k)) return; const d = (w.bdx[k] - x) ** 2 + (w.bdy[k] - y) ** 2; if (d < bd) { bd = d; b = k; } }); if (b >= 0 && S.rng.next() < .4 + .5 * s.int) A.tb[i] = b; return RUN; }
    A.hd[i] += 1.5 * dt * (i & 1 ? 1 : -1); return S.t > A.stT[i] || A.tb[i] >= 0 ? OK : RUN;
  },
  // vasculha os arredores em pequenos trechos
  search: (S, i, o, dt) => { const A = S.A, mv = SPECIES[A.sp[i]].mv; if (!A.ini[i]) { A.ini[i] = 1; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); A.path[i] = null; } if (S.t > A.stT[i]) return OK; if (!A.path[i]) { const a = A.hd[i] + S.rng.range(-1.9, 1.9), d = S.rng.range(7, 24), x = clamp(A.x[i] + Math.cos(a) * d, 3, S.w.W - 3), y = clamp(A.y[i] + Math.sin(a) * d, 3, S.w.H - 3); if (S.nav.clearWalk(A.x[i], A.y[i], x, y, mv)) { A.path[i] = [x, y]; A.pi[i] = 0; } else { A.hd[i] += 1.1; still(S, i); } return RUN; } S.follow(i, S.spd(i, 0) * 1.25, dt, mv); return RUN; },
  // avança pelas ruas mantendo o rumo; é assim que uma horda sem pista nenhuma percorre a cidade
  migrate: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]]; if (!A.ini[i]) { const x = A.x[i], y = A.y[i], c = S.core || { x: w.W / 2, y: w.H / 2 }, dc = hyp(c.x - x, c.y - y), ac = Math.atan2(c.y - y, c.x - x); let a = A.hd[i]; const da = Math.atan2(Math.sin(ac - a), Math.cos(ac - a)); a += da * (dc > 350 ? .6 : .1) + S.rng.range(-.7, .7); for (const e of [0, .7, -.7, 1.6, -1.6, 3]) { const d = S.rng.range(130, 300), n = w.nearestNode(clamp(x + Math.cos(a + e) * d, 4, w.W - 4), clamp(y + Math.sin(a + e) * d, 4, w.H - 4), 110); if (n < 0 || hyp(w.nx[n] - x, w.ny[n] - y) < 40) continue; const p = S.plan(i, w.nx[n], w.ny[n]); if (p === null) return RUN; if (p) { A.ini[i] = 1; break; } } if (!A.ini[i]) return FAIL; A.stT[i] = S.t + 110; }
    const r = S.follow(i, S.spd(i, 0) * 1.3, dt, s.mv), end = S.t > A.stT[i] ? OK : r; if (end) A.hun[i] *= .25; return end;
  },
  tolight: (S, i, o, dt) => { const A = S.A; if (!A.ini[i]) { const g = S.glow(A.x[i], A.y[i]); if (!g) return FAIL; const p = S.plan(i, g.x + S.rng.range(-9, 9), g.y + S.rng.range(-9, 9)); if (p === null) return RUN; if (!p) return FAIL; A.ini[i] = 1; } return S.follow(i, S.spd(i, 0) * 1.4, dt, SPECIES[A.sp[i]].mv); },
  // variante inteligente: espera do lado de fora de um abrigo até alguém sair
  ambush: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]]; if (!A.ini[i]) { const b = A.tb[i] >= 0 ? A.tb[i] : S.findOccupied(A.x[i], A.y[i], 110, s); if (b < 0 || !w.door(b)) return FAIL; for (let k = 0; k < 9; k++) { const a = S.rng.next() * 6.28, d = S.rng.range(11, 22), x = w.bdx[b] + Math.cos(a) * d, y = w.bdy[b] + Math.sin(a) * d; if (!w.pass(x, y, s.mv) || !S.nav.los(x, y, w.bdx[b], w.bdy[b])) continue; const p = S.plan(i, x, y); if (p === null) return RUN; if (p) { A.ini[i] = 1; A.tb[i] = b; break; } } if (!A.ini[i]) return FAIL; }
    if (A.ini[i] === 1) { const r = S.follow(i, S.spd(i, 0), dt, s.mv); if (r === RUN) return RUN; if (r === FAIL) return FAIL; A.ini[i] = 2; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); still(S, i); S.stats.ambush = (S.stats.ambush || 0) + 1; } return S.t > A.stT[i] || A.tgt[i] >= 0 && A.near[i] < 21 ? OK : RUN;
  },
  // porta primeiro; se ela não cede, há fila ou a criatura é esperta, procura uma janela
  breach: (S, i, o, dt) => {
    const A = S.A, w = S.w, b = A.tb[i], s = SPECIES[A.sp[i]], t = S.t; if (b < 0 || w.bst[b] >= 2 || !S.occ.get(b)?.length && !S.roofN.has(b)) { A.tb[i] = -1; A.flags[i] &= ~8; return FAIL; }
    if (!(A.flags[i] & 8)) {
      const r = nearDoor(S, i, b, dt); if (r !== OK) return r; still(S, i); if (w.bbarr[b] <= 0 && w.bdoorHp[b] <= 0) return S.enter(i, b) ? OK : FAIL; if (t < A.cd[i]) return RUN;
      A.cd[i] = t + s.rof; const d = s.bdmg * S.rng.range(.7, 1.3); if (w.bbarr[b] > 0) w.bbarr[b] = Math.max(0, w.bbarr[b] - d); else w.bdoorHp[b] = Math.max(0, w.bdoorHp[b] - d); S.doorHit.set(b, t); S.noise(A.x[i], A.y[i], 30, 0, 5); A.cnt[i]++;
      if (s.size < 1.6 && w.bbarr[b] + w.bdoorHp[b] > s.bdmg * 5 && A.cnt[i] > 4 + h01(A.uid[i]) * 9 - s.int * 7) { A.cnt[i] = 0; const L = S.windows(b); if (L.length) { const q = L[(A.uid[i] + (t | 0)) % L.length], p = S.plan(i, q[0], q[1]); if (p) { A.flags[i] |= 8; A.tx[i] = q[0]; A.ty[i] = q[1]; A.ini[i] = 1; S.stats.windows = (S.stats.windows || 0) + 1; } } } return RUN;
    }
    if (gap(S, i, A.tx[i], A.ty[i]) > 2.4) { const r = S.follow(i, S.spd(i, 1), dt, s.mv); if (r === RUN) return RUN; if (r === FAIL || gap(S, i, A.tx[i], A.ty[i]) > 3.4) { A.flags[i] &= ~8; return FAIL; } }
    still(S, i); let h = S.winHp.get(b) ?? 22 + w.bbarr[b] * .5; if (h > 0 && t >= A.cd[i]) { A.cd[i] = t + s.rof; A.hd[i] = Math.atan2(w.by[b] - A.y[i], w.bx[b] - A.x[i]); h -= s.bdmg * S.rng.range(.7, 1.3) + 2; S.winHp.set(b, h); S.doorHit.set(b, t); S.noise(A.x[i], A.y[i], 36, 0, 5); if (h <= 0) S.ev({ t: 'vidro', x: A.x[i], y: A.y[i] }); }
    if (h > 0) return RUN; A.flags[i] &= ~8; if (!S.enter(i, b)) return FAIL; S.stats.byWindow = (S.stats.byWindow || 0) + 1; return OK;
  },
};
