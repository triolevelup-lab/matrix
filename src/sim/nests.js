// Ninhos: focos que as próprias ameaças fundam, alimentam e defendem. Cada foco é uma entidade da cidade (pode ser alvejado, queimado, visto por
// sensores e atacado por espécies rivais) mais um registro com reserva de alimento, território, crias e condições do lugar.
// Nada cresce por roteiro: o ritmo sai do que existe em volta (comida, escuridão, umidade, frio, tropas, fogo, prédios).
import { SPECIES, SP, FAC, MV, NEST } from './species.js';
import { MEM, SRC, REL, NMEM, NREL } from './agents.js';
import { F, ROAD_W, BC } from './world.js';
import { clamp, h01 } from './util.js';
import { EXTRA_CAUSE, EXTRA_LIFE, inSt } from './explain.js';
import { CATALOG } from './catalog.js';
import { OPS } from './brain.js';
import { ACTIONS } from './actions.js';
import { NK, NEST_K } from './nestdata.js';
const INF = [0, 20, 32, 46, 62, 80], GROW = [0, 90, 120, 150, 190], EVERY = [0, 44, 38, 33, 28, 24], LVH = [0, 1, 1.7, 2.5, 3.4, 4.4], NB = 1e6, RUN = 0, OK = 1, FAIL = 2, ASH = 7;
const KIND = {}; for (const k of NK) for (const d of NEST_K[k].doms) KIND[d] = k;
const gap = (S, i, x, y) => Math.hypot(x - S.A.x[i], y - S.A.y[i]), still = (S, i) => { S.A.vx[i] = S.A.vy[i] = 0; }, cost = s => .6 + s.hp / 150;
export class Nests {
  initNests() {
    const w = this.w; this.nests = []; this.nestId = 0; this.sites = []; this.siteId = 0; this.sterile = []; this.condemned = new Set(); this.heldB = new Map(); this.seeds = []; this.CS = Math.max(w.W, w.H) > 8000 ? 16 : 8; this.cw = Math.ceil(w.W / this.CS); this.ch = Math.ceil(w.H / this.CS); this.creep = new Uint8Array(this.cw * this.ch); this.crN = 0; this.crD = new Set();
    this.seeds = (this.scn.nests || []).map(o => ({ at: 0, ...o }));
  }
  nestMax() { return Math.round(clamp(2 + this.w.nb / 7000 + this.pop0 / 6000, 2, 9) * (this.rules.nests === 2 ? 1.6 : 1)); }
  nestBy(i) { for (const N of this.nests) if (N.i === i) return N; return null; }
  nestById(id) { return this.nests.find(N => N.id === id) || null; }
  nestAt(x, y, R, fac = -1) { let b = null, bd = R; for (const N of this.nests) { if (fac >= 0 && N.fac !== fac) continue; const d = Math.hypot(N.x - x, N.y - y); if (d < bd) { bd = d; b = N; } } return b; }
  nestOf(i) { const id = this.A.nst[i]; return id > 0 ? this.nestById(id) : null; }
  // telhados altos para os padrões desta cidade: [altura mínima, prédios]
  roofs() { if (this.roofL) return this.roofL; const w = this.w, l = []; for (let b = 0; b < w.nb; b++) if (w.barea[b] >= 40) l.push(b); l.sort((a, b) => w.bh[b] - w.bh[a] || a - b); const m = Math.min(9, l.length ? w.bh[l[Math.min(l.length - 1, 40)]] : 9); return this.roofL = [m, l.filter(b => w.bh[b] >= m).slice(0, 4000)]; }
  sterileAt(x, y) { for (const s of this.sterile) if ((s.x - x) ** 2 + (s.y - y) ** 2 < s.r * s.r) return true; return false; }
  bodies(x, y, R) { let n = 0; for (const c of this.corpses) if (!c.by && (c.x - x) ** 2 + (c.y - y) ** 2 < R * R) n++; return n; }
  // ---------- escolha do lugar: cada tipo procura condições próprias ----------
  siteNear(k, x, y, R, sp = '') {
    const S = this, w = S.w, r = S.rng, A = S.A; let best = null;
    const put = (X, Y, q, o = {}) => { if (q < .15 || best && best.q >= q || X < 6 || Y < 6 || X > w.W - 6 || Y > w.H - 6) return; if (S.sterileAt(X, Y) || S.nestAt(X, Y, 170) || S.nearZone(X, Y, 90)) return; best = { k, x: X, y: Y, q: Math.min(1, q), b: -1, z: 0, sp, ...o }; };
    const some = (n, f) => { for (let q = 0; q < n; q++) { const a = r.next() * 6.283, d = R * Math.sqrt(r.next()), X = clamp(x + Math.cos(a) * d, 6, w.W - 6), Y = clamp(y + Math.sin(a) * d, 6, w.H - 6), g = w.g[w.cell(X, Y)]; if (w.pass(X, Y, MV.CITY) && !(g & (F.ROAD | F.BUILD | F.WATER)) && w.own[w.cell(X, Y)] >= 0) f(X, Y); } };
    const built = (X, Y, q) => { let n = 0; w.near(w.bhash, X, Y, q, b => { if (w.bst[b] < 2 && Math.hypot(w.bx[b] - X, w.by[b] - Y) < q) n++; }); return n; };
    if (k === 'infestacao') w.near(w.bhash, x, y, R, b => { // prédio com porta, de preferência com mortos por perto e sem moradores vivos
      if (w.bst[b] >= 2 || w.bfire[b] > .02 || w.barea[b] < 45 || S.heldB.has(b) || S.condemned.has(b) || !w.door(b)) return; let c = 0; for (const j of S.occ.get(b) || []) if (A.fac[j] < 2) c++; put(w.bdx[b], w.bdy[b], .5 + .12 * Math.min(3, S.bodies(w.bx[b], w.by[b], 40)) - .05 * c + (w.bst[b] ? .12 : 0) + Math.min(.2, w.barea[b] / 1500) - .0015 * Math.hypot(w.bx[b] - x, w.by[b] - y), { b });
    }); else if (k === 'ninho' && sp === 'harpia') w.near(w.bhash, x, y, Math.min(R, 160), b => { if (w.bst[b] || w.bh[b] < S.roofs()[0] || S.heldB.has(b) || S.condemned.has(b) || w.barea[b] < 40) return; put(w.bx[b], w.by[b], .35 + Math.min(.5, (w.bh[b] - 8) / 45), { b, z: w.bh[b] }); }); // telhado alto
    else if (k === 'ninho' && sp === 'aranha') { w.near(w.bhash, x, y, R, b => { if (w.bst[b] < 2 && w.bh[b] >= 3.6 && w.door(b) && !S.occ.get(b)?.length && !S.heldB.has(b)) put(w.bdx[b], w.bdy[b], .42 + (w.bst[b] === 1 ? .16 : 0) + Math.min(.16, w.bh[b] / 120) - .03 * S.crowdAt(w.bdx[b], w.bdy[b])); }); if (!best) some(12, (X, Y) => put(X, Y, .2 - .02 * S.crowdAt(X, Y))); } // porta de prédio vazio
    else if (k === 'ninho') { // mata fechada e pouco movimento; sem mata, ruínas
      const c = new Map(); w.near(w.thash, x, y, R, i => { if (w.treeSt[i]) return; const X = w.trees[2 * i], Y = w.trees[2 * i + 1], g = (Y / 20 | 0) * 65536 + (X / 20 | 0), e = c.get(g); if (e) e[0]++; else c.set(g, [1, X, Y]); }); for (const [n, X, Y] of c.values()) { if (n < 3) continue; const f = S.freeSpot(X, Y, MV.CITY, 10); if (f) put(f.x, f.y, .32 + Math.min(.45, n * .05) - .03 * S.crowdAt(X, Y)); }
      if (!best) w.near(w.bhash, x, y, R, b => { if (w.bst[b] === 1 && w.door(b) && !S.occ.get(b)?.length) put(w.bdx[b], w.bdy[b], .42); }); if (!best) some(12, (X, Y) => put(X, Y, .24 - .02 * S.crowdAt(X, Y)));
    } else if (k === 'colmeia') some(26, (X, Y) => put(X, Y, .4 + .06 * Math.min(6, built(X, Y, 45)) - .1 * S.wx.wet, { z: -2 }));
    else if (k === 'base') some(26, (X, Y) => { let o = 0; for (let q = 0; q < 8; q++) { const X1 = X + Math.cos(q * .785) * 10, Y1 = Y + Math.sin(q * .785) * 10; if (w.pass(X1, Y1, MV.CITY)) o++; } if (o < 6) return; put(X, Y, .3 + .05 * o + .04 * Math.min(5, built(X, Y, 60)) - .01 * S.crowdAt(X, Y)); });
    else if (k === 'desova') for (const p of S.waterPts) { if ((p.x - x) ** 2 + (p.y - y) ** 2 < R * R * 4) put(p.x, p.y, .5 + .3 * S.wx.wet - .02 * S.crowdAt(p.x, p.y) - .0008 * Math.hypot(p.x - x, p.y - y)); }
    else some(14, (X, Y) => put(X, Y, .5));
    return best;
  }
  // ---------- nascimento de um foco ----------
  foundNest(Q, o = {}) {
    const k = Q.k, K = NEST_K[k], fac = o.fac ?? K.fac, id = this.nestId + 1, kk = o.kk || '', i = this.spawn(SP[k], Q.x, Q.y, { fac, z: Q.z || 0, nst: id }); if (i < 0) return null; this.nestId = id;
    const A = this.A, N = { id, k, kk, i, u: A.uid[i], x: Q.x, y: Q.y, z: Q.z || 0, b: Q.b ?? -1, fac, sp: Q.sp || '', lv: 1, g: 0, food: o.food ?? 2.5, inf: INF[1] * K.r, par: o.par || 0, t0: this.t, known: 0, er: 0, ex: 0, ey: 0, how: '', kt: 0, rep: 0, miss: 0, nx: this.t + 14, made: 0, vict: 0, hurtT: -99, bs: [], ex2: [], q: 1, why: [], call: this.t + 260, bud: this.t + 90, tb: -1, near: 0, n: 0 };
    this.nests.push(N); A.hd[i] = h01(id * 37) * 6.28 + 10 * Math.max(0, NK.indexOf(kk)); if (N.b >= 0 && k === 'infestacao') this.takeB(N, N.b); if (!this.stats.first) this.stats.first = this.t || .1; this.stats.nestsMade = (this.stats.nestsMade || 0) + 1; this.fitNest(N, 1); this.ev({ t: 'foco', x: N.x, y: N.y, z: N.z, k, lv: 1 }); for (let q = 1; q < (o.lv || 1); q++) this.growNest(N, 1); for (let q = 0; q < 4 * (o.lv || 1); q++) this.spreadCreep(N);
    if (this.nestVis(N) > 100) this.spotNest(N, 'aberto', 60); return N;
  }
  fitNest(N, full) { const A = this.A, i = N.i, m = SPECIES[A.sp[i]].hp * LVH[N.lv]; A.hp[i] = full ? m : Math.min(m, A.hp[i] + Math.max(0, m - A.mhp[i])); A.mhp[i] = m; N.inf = INF[N.lv] * NEST_K[N.k].r * (N.k === 'desova' ? 1 + .3 * this.wx.wet : 1); }
  growNest(N, quiet) {
    if (N.lv >= (N.k === 'broto' ? 3 : 5)) return; N.lv++; N.g = 0; this.fitNest(N); this.ev({ t: 'foco', x: N.x, y: N.y, z: N.z, k: N.k, lv: N.lv }); if (N.k === 'colmeia' && N.lv >= 3 && N.z < 0) { N.z = 0; this.A.z[N.i] = 0; this.ev({ t: 'poeira', x: N.x, y: N.y, r: 9 }); this.noise(N.x, N.y, 120, 0, 6); } /* a colmeia rompe o chão */
    if (N.lv >= 3) this.nestWalls(N); if (N.known === 2 && !quiet) this.log('alerta', `${NEST_K[N.k].n}${this.near1(N)} cresceu: nível ${N.lv}`, N.x, N.y);
  }
  near1(N) { const s = this.placeName(N.x, N.y); return s ? inSt(s) : ''; }
  // focos previstos no cenário; o lugar é escolhido pelas condições, como faria a própria espécie
  plant(o) {
    const w = this.w, r = this.rng, k = NEST_K[o.k] ? o.k : 'infestacao', K = NEST_K[k], sp = o.sp || (k === 'ninho' ? ['harpia', 'aranha', 'matilha'][(v => v < .3 ? 0 : v < .55 ? 1 : 2)(r.next())] : ''); let Q = null; if (o.x !== undefined) Q = this.siteNear(k, o.x, o.y, o.R || 45, sp) || this.siteNear(k, o.x, o.y, 140, sp);
    else { const l = k === 'desova' ? this.waterPts : k === 'ninho' && sp === 'matilha' ? this.parks : null; for (let q = 0; q < 24 && (!Q || Q.q < .5); q++) { let x, y; if (sp === 'harpia') { const b = r.pick(this.roofs()[1]); if (b === undefined) break; x = w.bx[b]; y = w.by[b]; } else if (l && l.length) { const p = r.pick(l); x = p.x; y = p.y; } else { const n = r.int(w.nn); if (!w.okc[w.comp[n]]) continue; x = w.nx[n]; y = w.ny[n]; } if (this.core && o.from === 'longe' && Math.hypot(x - this.core.x, y - this.core.y) < 350) continue; if (this.nearestUnit(x, y, 150) >= 0) continue; const c = this.siteNear(k, x, y, 90, sp); if (c && (!Q || c.q > Q.q)) Q = c; } }
    if (!Q) return null; const N = this.foundNest(Q, { lv: clamp(o.lv || 1, 1, 5), food: 4 }); if (N && o.known) this.spotNest(N, 'aberto', 0); return N;
  }
  // ---------- criaturas soltas procuram onde se estabelecer ----------
  seekSites() {
    const S = this, A = S.A, t = S.t; S.sites = S.sites.filter(s => s.end > t && !s.done); if (S.rules.nests === 0 || S.nests.length + S.sites.length >= S.nestMax() || !S.threatSample.length) return;
    for (let q = 0; q < 6; q++) {
      const j = S.threatSample[S.rng.int(S.threatSample.length)]; if (!A.alive[j] || A.nst[j] > 0 || A.inb[j] >= 0 || A.tgt[j] >= 0) continue; const s = SPECIES[A.sp[j]], k = KIND[s.dom]; if (!k || t - A.dt0[j] < 45) continue; /* precisa ter sobrevivido um tempo na cidade */ const x = A.x[j], y = A.y[j], K = NEST_K[k]; if (S.nestAt(x, y, 300, K.fac) || S.sites.some(z => z.fac === K.fac && Math.hypot(z.x - x, z.y - y) < 260)) continue; let n = 0; S.eachNear(x, y, 60, 1, h => { if (KIND[SPECIES[A.sp[h]].dom] === k) n++; }); if (n < K.need || S.nearestUnit(x, y, 90) >= 0) continue;
      const Q = S.siteNear(k, x, y, 110, s.dom === 'voador' ? 'harpia' : s.dom === 'trepa' ? 'aranha' : s.dom === 'fera' ? 'matilha' : ''); if (!Q || Q.q < .42) continue; S.sites.push({ ...Q, id: ++S.siteId, fac: K.fac, p: 0, need: 26 + 8 * K.need, min: K.need, wk: {}, end: t + 190 }); return;
    }
  }
  siteFor(i) { const A = this.A, k = KIND[SPECIES[A.sp[i]].dom], dm = SPECIES[A.sp[i]].dom, sp = dm === 'voador' ? 'harpia' : dm === 'trepa' ? 'aranha' : 'matilha'; let b = null, bd = 230; for (const s of this.sites) if (s.k === k && !s.done && (k !== 'ninho' || (s.sp || 'matilha') === sp)) { const d = Math.hypot(s.x - A.x[i], s.y - A.y[i]); if (d < bd) { bd = d; b = s; } } return b; }
  // quem escolheu o lugar chama as outras: só quem está sem presa e sem foco larga o que faz
  callCrew(Q) { const A = this.A; let n = 0; Q.callT = this.t; this.eachNear(Q.x, Q.y, 240, 1, j => { if (n < Q.min * 2 && !A.nst[j] && A.tgt[j] < 0 && KIND[SPECIES[A.sp[j]].dom] === Q.k && !(Q.wk[A.uid[j]] > this.t - 5) && ACTIONS[A.ac[j]]?.steps[0][0].op !== 'found') { n++; this.interrupt(j); } }); }
  buildSite(Q, i, dt) { const t = this.t, W = Q.wk; W[this.A.uid[i]] = t; let n = 0; for (const u in W) if (t - W[u] < 2.5) n++; Q.n = n; if (n < Q.min) { Q.end = Math.max(Q.end, t + 12); return; } Q.p += dt; Q.end = Math.max(Q.end, t + 40); if (Q.p < Q.need) return; Q.done = 1; const N = this.foundNest(Q); if (!N) return; this.eachNear(Q.x, Q.y, 60, 1, j => { if (KIND[SPECIES[this.A.sp[j]].dom] === Q.k && !this.A.nst[j]) this.A.nst[j] = N.id; }); this.stats.nestsFounded = (this.stats.nestsFounded || 0) + 1; }
  // ---------- 1× por segundo ----------
  tickNests() {
    const S = this, A = S.A, w = S.w, t = S.t, sec = S.tick / 10 | 0, r = S.rng; for (const o of S.seeds) if (!o.done && t >= o.at) { if (S.plant(o) || (o.n = (o.n || 0) + 1) > 6) o.done = 1; else o.at = t + 9; } if (sec % 11 === 5) S.seekSites(); if (!S.nests.length) return; if (sec % 35 === 9) S.sweep(); if (sec % 5 === 1) S.kinCount(); const born = S.brood || 0, lim = clamp(40 + S.pop0 * .05, 40, 620) * (S.rules.nests === 2 ? 1.4 : 1);
    for (const N of S.nests.slice()) {
      const i = N.i, K = NEST_K[N.k]; if (!A.alive[i] || A.uid[i] !== N.u) { const k = S.nests.indexOf(N); if (k >= 0) S.nests.splice(k, 1); continue; } if (N.b >= 0 && w.bst[N.b] >= 2) { S.kill(i, 'desabamento'); continue; } if (N.b >= 0 && w.bfire[N.b] > .12) S.hurt(i, 9 * w.bfire[N.b], 'fogo'); if (!A.alive[i]) continue;
      if ((sec + N.id) % 5 === 0) S.nestCond(N); if (N.q > 0 || N.g > 0) N.g = Math.max(0, N.g + N.q / GROW[Math.min(4, N.lv)]); if (N.g >= 1) { if (N.k === 'broto' && N.lv >= 3) { S.ripen(N); continue; } if (N.lv < 5) S.growNest(N); else N.g = .99; }
      if (t - N.hurtT > 10 && A.hp[i] < A.mhp[i] && N.food > .3) { A.hp[i] = Math.min(A.mhp[i], A.hp[i] + A.mhp[i] * (N.k === 'base' ? .009 : .005)); N.food -= .015; }
      if (N.k !== 'broto' || N.lv > 1) { if (t >= N.nx && born < lim && S.roomFor(N)) S.birth(N); }
      if ((sec + N.id * 3) % 6 === 0) S.nestWorks(N); if ((sec + N.id) % 3 === 0) S.spreadCreep(N);
      if (N.k !== 'broto' && N.lv >= 3 && t >= N.bud && N.food > 2.5) S.sprout(N); if (N.lv >= 4 && t >= N.call && N.k !== 'broto') S.nestCall(N);
      for (const b of N.bs) { const l = S.occ.get(b); if (l && N.fac === FAC.ZOMBIE) for (const j of l.slice()) if (A.fac[j] === 0 && A.alive[j]) { S.meetNest(j, N, 6); if (r.next() < .07) S.hurt(j, 7, 'corpo', -1, .22); } } /* dentro de um prédio tomado o ambiente fere e contamina */
    }
  }
  roomFor(N) { const M = N.k === 'broto' && this.nestById(N.par) || N, K = NEST_K[M.k === 'broto' ? M.kk : M.k]; return M.n < K.cap * (1 + .85 * (M.lv - 1)) * clamp(this.pop0 / 3500, .6, 2.2) * (M === N ? 1 : 1.25); }
  kinCount() { const A = this.A, c = new Map(); let n = 0; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.nst[i] > 0 && !NEST[A.sp[i]]) { c.set(A.nst[i], (c.get(A.nst[i]) || 0) + 1); n++; } this.brood = n; for (const N of this.nests) { N.n = c.get(N.id) || 0; if (N.k === 'broto') continue; const K = NEST_K[N.k], R = 200 + 110 * N.lv; for (let q = 0; q < 14; q++) { const j = this.threatSample[this.rng.int(this.threatSample.length)]; if (j === undefined) break; if (A.alive[j] && !A.nst[j] && KIND[SPECIES[A.sp[j]].dom] === N.k && Math.hypot(A.x[j] - N.x, A.y[j] - N.y) < R && this.rng.next() < .5) { A.nst[j] = N.id; N.n++; this.stats.attracted = (this.stats.attracted || 0) + 1; } } } }
  // condições da região: o que acelera e o que freia o crescimento, com o motivo guardado para o jogador poder agir sobre ele
  // crise quase no fim: sem criaturas soltas, a cidade vasculha o que restou e estreita a busca aos poucos. Quando achar os focos é o próprio objetivo, a procura fica com quem joga
  sweep() {
    const S = this, z = S.stats; if (S.scn.noGuard || (S.scn.objectives || []).some(o => o.t === 'ninhos')) return; if (S.hostiles() - S.nests.length > 4 || S.waves.some(w => !w.done && !w.every) || S.facN[0] + S.facN[1] < 20) { z.calm0 = 0; return; } if (!z.calm0) { z.calm0 = S.t; return; } if (S.t - z.calm0 < 60) return;
    let b = null; for (const N of S.nests) if (N.known < 2 && (!b || N.known > b.known || N.known === b.known && N.t0 < b.t0)) b = N; if (b) { S.spotNest(b, 'busca', 200); z.sweeps = (z.sweeps || 0) + 1; }
  }
  nestCond(N) {
    const S = this, A = S.A, W = S.wx, kk = N.kk || N.k, q = [], add = (c, v) => { if (Math.abs(v) >= .03) q.push([c, Math.round(v * 100) / 100]); }, K = NEST_K[N.k], dark = S.night ? S.darkAt(N.x, N.y) ? 1.35 : 1 : 0; /* sem iluminação pública, a noite é ainda melhor para eles */ let u = 0, c = 0; S.eachNear(N.x, N.y, Math.max(90, N.inf * 1.25), 0, j => { if (A.fac[j] !== 1) c++; else { u++; if (N.known < 2 && N.z >= 0 && Math.hypot(A.x[j] - N.x, A.y[j] - N.y) < Math.min(90, S.nestVis(N) * 1.4) && S.see(A.x[j], A.y[j], A.z[j] + 2, N.x, N.y, N.z + 3, N.b)) S.spotNest(N, 'tropa', 0); } }); N.near = c; S.digHint(N);
    if (S.corpses.length && N.food < 14) { for (let k = S.corpses.length - 1; k >= 0; k--) { const e = S.corpses[k]; if (e.by || (e.x - N.x) ** 2 + (e.y - N.y) ** 2 > N.inf * N.inf) continue; S.corpses.splice(k, 1); N.food += 1.1; if (e.uid) N.vict++; S.stats.eaten = (S.stats.eaten || 0) + 1; break; } } /* corpos dentro do território são consumidos */
    add(N.food > 1 ? 'comida' : 'fome', N.food > 1 ? .42 : -.14); if (u) add('tropas', -Math.min(.7, u * .1)); let fogo = 0; for (const h of S.haz) if (h.k === 'fogo' && Math.hypot(h.x - N.x, h.y - N.y) < h.r + 14) fogo = 1; if (N.b >= 0 && S.w.bfire[N.b] > .05) fogo = 1; if (fogo) add('fogo', -.8); if (S.t - N.hurtT < 25) add('ferido', -.9); for (const M of S.nests) if (M.fac !== N.fac && Math.hypot(M.x - N.x, M.y - N.y) < 320) { add('rival', -.25); break; } if (S.noises.some(z => z.k === 1 && S.t - z.t < 8 && Math.hypot(z.x - N.x, z.y - N.y) < 200)) add('ruido', kk === 'colmeia' ? -.4 : -.15);
    const cold = W.temp < 5 ? Math.min(.5, (5 - W.temp) * .035) : 0; switch (kk) {
      case 'infestacao': add(dark ? 'escuro' : 'claro', dark ? .26 : -.06); add('umido', .14 * W.wet); add('frio', -cold); if (c) add('gente', Math.min(.3, c * .03)); break;
      case 'ninho': { if (!(N.trT > S.t)) { let n = 0; N.trT = S.t + 45; S.w.near(S.w.thash, N.x, N.y, 45, i => { if (!S.w.treeSt[i] && Math.hypot(S.w.trees[2 * i] - N.x, S.w.trees[2 * i + 1] - N.y) < 45) n++; }); N.tr = n; } add('mata', N.z > 3 ? 0 : Math.min(.4, N.tr * .02)); add(c > 8 ? 'movimento' : 'sossego', c > 8 ? -Math.min(.4, c * .02) : .16); add('frio', -cold * .5); break; }
      case 'colmeia': add(W.temp > 22 ? 'calor' : 'frio', W.temp > 22 ? Math.min(.25, (W.temp - 22) * .03) : -cold); if (W.wet > .3) add('umido', -.3 * W.wet); else add('seco', .1); if (N.tb >= 0) add('fundacoes', .2); break;
      case 'base': if (N.tb >= 0) add('predios', .3); if (S.count[SP.cerebral]) add('comando', .2); add('comida', 0); break;
      case 'desova': add(W.wet > .15 ? 'umido' : 'seco', W.wet > .15 ? .5 * W.wet : -.1); add('escuro', dark * .16); add('frio', -cold * 1.2); N.food = Math.min(14, N.food + .08); break;
    }
    if (N.k === 'broto') { const M = S.nestById(N.par); add(M ? 'mae' : 'orfa', M ? .3 : .05); } let s = K.base; for (const e of q) s += e[1]; N.q = clamp(s, -.5, 2); N.why = q.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6); if (N.k === 'desova') this.fitNest(N);
  }
  breedOf(N) { const kk = N.kk || N.k; if (kk === 'ninho') return [[N.sp || 'matilha', 1, 1]]; return NEST_K[kk].breed.filter(b => b[2] <= (N.k === 'broto' ? 1 : N.lv)); }
  birth(N) {
    const S = this, r = S.rng, w = S.w, L = S.breedOf(N); let v = r.next() * L.reduce((a, b) => a + b[1], 0), key = L[0][0]; for (const b of L) { v -= b[1]; if (v <= 0) { key = b[0]; break; } } const s = SPECIES[SP[key]], c = cost(s); N.nx = S.t + EVERY[N.lv] * c * r.range(.8, 1.2) * (N.food > .5 ? 1 : 2.4) * (N.q < .1 ? 1.8 : 1); if (N.food <= .1 && r.next() < .5) return;
    let x = N.x, y = N.y; if (N.bs.length > 1 && r.next() < .5) { const b = r.pick(N.bs); if (w.bst[b] < 2 && w.door(b)) { x = w.bdx[b]; y = w.bdy[b]; } } else if (N.ex2.length && r.next() < .6) [x, y] = r.pick(N.ex2); const a = r.next() * 6.28, d = 3 + s.size * 1.2 + 3 * r.next(), f = s.mv === MV.FLY ? { x, y } : S.freeSpot(clamp(x + Math.cos(a) * d, 2, w.W - 2), clamp(y + Math.sin(a) * d, 2, w.H - 2), s.mv, 34); if (!f) return;
    const i = S.spawn(s.i, f.x, f.y, { nst: N.id }); if (i < 0) return; if (N.k === 'broto' && S.nestById(N.par)) S.A.nst[i] = N.par; N.made++; N.n++; S.brood = (S.brood || 0) + 1; S.stats.nestBorn = (S.stats.nestBorn || 0) + 1; S.stats.spawned++; N.food = Math.max(0, N.food - c * .4); S.ev({ t: 'nasceu', x, y, z: N.z > 0 ? N.z : 0, k: N.kk || N.k });
  }
  // o que cada tipo faz com o lugar
  nestWorks(N) {
    const S = this, w = S.w, r = S.rng, kk = N.kk || N.k, R = N.inf; if (kk !== 'ninho') { let b = -1, bd = R; w.near(w.thash, N.x, N.y, R, i => { if (w.treeSt[i]) return; const d = Math.hypot(w.trees[2 * i] - N.x, w.trees[2 * i + 1] - N.y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { w.treeSt[b] = 4; S.stats.trees++; S.ev({ t: 'arvore', i: b, s: 4 }); } } // vegetação seca a partir do centro
    if (N.k === 'infestacao' && N.lv >= 2 && N.bs.length < 1 + 2 * (N.lv - 1)) { let b = -1, bd = R * 1.1; w.near(w.bhash, N.x, N.y, R * 1.1, k => { if (w.bst[k] >= 2 || w.bfire[k] > .03 || S.heldB.has(k) || S.condemned.has(k) || !w.door(k)) return; const d = Math.hypot(w.bdx[k] - N.x, w.bdy[k] - N.y); if (d < bd) { bd = d; b = k; } }); if (b >= 0) { let c = 0; for (const j of S.occ.get(b) || []) if (S.A.fac[j] === 0) { c++; S.meetNest(j, N, 8); } if (!c || r.next() < .15) S.takeB(N, b); } } // prédios vizinhos: primeiro expulsa quem está dentro
    if (kk === 'colmeia' || kk === 'base') { if (N.tb < 0 || w.bst[N.tb] >= 2 || r.next() < .02) { N.tb = -1; let bd = R; w.near(w.bhash, N.x, N.y, R + 20, k => { if (w.bst[k] >= 2) return; const d = Math.hypot(w.bx[k] - N.x, w.by[k] - N.y) - w.brad[k] * .6; if (d < bd) { bd = d; N.tb = k; } }); } if (N.tb >= 0) { const b = N.tb, v = w.bmax[b] * (kk === 'colmeia' ? .016 : .02) * (N.k === 'broto' ? .5 : N.lv) + 12; S.damageB(b, v, kk === 'colmeia' ? 'escavar' : 'desmonte'); N.food = Math.min(14, N.food + (kk === 'base' ? .3 : .2)); S.ev(kk === 'base' ? { t: 'desmonte', x: w.bx[b], y: w.by[b], h: w.bh[b], X: N.x, Y: N.y } : { t: 'poeira', x: w.bx[b], y: w.by[b], r: 4 }); if (w.bst[b] >= 2) { S.stats.nestB = (S.stats.nestB || 0) + 1; N.food = Math.min(14, N.food + 2); } } }
    if ((kk === 'colmeia' || kk === 'desova') && N.ex2.length < N.lv - 1) { if (kk === 'desova') { const l = S.waterPts.filter(p => { const d = Math.hypot(p.x - N.x, p.y - N.y); return d > 10 && d < R && !N.ex2.some(e => Math.hypot(e[0] - p.x, e[1] - p.y) < 9); }); if (l.length) { const p = r.pick(l); N.ex2.push([p.x, p.y]); S.ev({ t: 'poeira', x: p.x, y: p.y, r: 3 }); } } else for (let q = 0; q < 6; q++) { const a = r.next() * 6.28, d = R * r.range(.5, .95), x = N.x + Math.cos(a) * d, y = N.y + Math.sin(a) * d; if (w.pass(x, y, MV.CITY) && !(w.g[w.cell(x, y)] & F.ROAD)) { N.ex2.push([x, y]); S.ev({ t: 'poeira', x, y, r: 5 }); break; } } } // novas saídas e novos bancos de ovos
  }
  takeB(N, b) { const w = this.w; if (this.heldB.has(b)) return; this.heldB.set(b, N.id); N.bs.push(b); w.bbarr[b] = 0; w.bdoorHp[b] = 0; w.bdirty.add(b); this.stats.taken = (this.stats.taken || 0) + 1; }
  // nível 3 em diante: barreiras que fecham ruas do território; engenheiros conseguem retirá-las
  nestWalls(N) {
    const w = this.w, kk = N.kk || N.k; if (kk === 'ninho' || N.z > 3) return; const L = []; w.near(w.ehash, N.x, N.y, N.inf + 25, e => { if (w.eC[e] > 7 || w.eF[e] & 15) return; let bx = 0, by = 0, bd = 1e9, ux = 1, uy = 0, px = -1, py = -1; w.walkEdge(e, 3, (x, y) => { const d = Math.abs(Math.hypot(x - N.x, y - N.y) - N.inf * .8); if (d < bd && px >= 0) { bd = d; bx = x; by = y; const l = Math.hypot(x - px, y - py) || 1; ux = (x - px) / l; uy = (y - py) / l; } px = x; py = y; }); if (bd < 7) L.push([bd, bx, by, ux, uy, ROAD_W[w.eC[e]] / 2 + 1.5]); }); L.sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [, x, y, ux, uy, h] of L) { if (k >= 2) break; let n = 0; this.eachNear(x, y, 7, 2, () => n++); if (n) continue; for (let q = -h; q <= h; q += 1.6) this.addDebris(x - uy * q, y + ux * q, 0, 1, kk === 'base' ? 2 : 1); this.reval.push([x, y, 14]); this.stats.nestWalls = (this.stats.nestWalls || 0) + 1; k++; }
  }
  sprout(N) { // estrutura de expansão: estende o território e pode virar um foco independente
    N.bud = this.t + 150; let n = 0; for (const M of this.nests) if (M.par === N.id) n++; if (n >= 2 || this.nests.length >= this.nestMax() + 3) return; const r = this.rng, w = this.w; for (let q = 0; q < 12; q++) { const a = r.next() * 6.28, d = N.inf + r.range(35, 85), x = N.x + Math.cos(a) * d, y = N.y + Math.sin(a) * d; if (x < 8 || y < 8 || x > w.W - 8 || y > w.H - 8 || !w.pass(x, y, MV.CITY) || w.own[w.cell(x, y)] < 0 || w.g[w.cell(x, y)] & F.ROAD || this.sterileAt(x, y) || this.nestAt(x, y, 50) || this.nearZone(x, y, 60)) continue; if (this.foundNest({ k: 'broto', x, y, sp: N.sp }, { fac: N.fac, kk: N.k, par: N.id, food: 1.5 })) { N.food -= 2.2; this.stats.sprouts = (this.stats.sprouts || 0) + 1; } return; }
  }
  ripen(N) { // a expansão amadurece: vira um foco completo do mesmo tipo da origem
    if (this.nests.filter(M => M.k !== 'broto').length >= this.nestMax()) { N.g = .9; return; } const near = this.nests; this.nests = near.filter(M => M !== N); const Q = this.siteNear(N.kk, N.x, N.y, 40, N.sp) || (N.kk === 'infestacao' || N.kk === 'desova' ? null : { k: N.kk, x: N.x, y: N.y, z: N.kk === 'colmeia' ? -2 : 0, b: -1, sp: N.sp }); if (!Q) { this.nests = near; N.g = .5; return; } N.quiet = 1; this.release(N.i); const M = this.foundNest(Q, { lv: 1, food: N.food + 1 }); if (M && N.known) { M.known = N.known; M.ex = N.ex; M.ey = N.ey; M.er = N.er; M.how = N.how; if (N.known === 2) this.log('alerta', `Uma estrutura de expansão${this.near1(M)} virou ${NEST_K[M.k].art}`, M.x, M.y); }
  }
  nestCall(N) { // um foco maduro atrai outras ameaças da mesma origem para a cidade
    N.call = this.t + this.rng.range(230, 330); if ((this.brood || 0) > 40 + this.pop0 * .05 || !this.exits.length) return; const L = this.breedOf(N), key = this.rng.pick(L)[0], n = Math.max(1, Math.round((3 + N.lv) / cost(SPECIES[SP[key]]))), before = this.people, made = this.invade({ sp: key, n, from: key === 'abissal' ? 'agua' : 'borda', quiet: 1 }); if (!made) return; for (let i = 0; i < this.A.hi; i++) if (this.A.alive[i] && this.A.uid[i] > before && this.A.fac[i] === N.fac) this.A.nst[i] = N.id; this.ev({ t: 'chamado', x: N.x, y: N.y, z: N.z, k: N.k }); this.stats.nestCalls = (this.stats.nestCalls || 0) + 1; if (N.known) this.log('invasao', `${NEST_K[N.k].n}${this.near1(N)} atraiu mais ameaças para a cidade`, N.x, N.y);
  }
  // ---------- território ----------
  setCr(c, v) { if (this.creep[c] === v) return; if (!this.creep[c] !== !v) this.crN += v ? 1 : -1; this.creep[c] = v; this.crD.add(c); }
  spreadCreep(N) {
    const w = this.w, r = this.rng, cs = this.CS, k = NK.indexOf(N.kk || N.k), n = 8 + N.inf * .45 / (cs / 8) | 0; if (N.z > 3) return; for (let q = 0; q < n; q++) { const a = r.next() * 6.283, d = N.inf * 1.05 * Math.sqrt(r.next()), x = N.x + Math.cos(a) * d, y = N.y + Math.sin(a) * d; if (x < 0 || y < 0 || x >= w.W || y >= w.H || k !== 4 && w.g[w.cell(x, y)] & F.WATER) continue; const c = (y / cs | 0) * this.cw + (x / cs | 0), v = this.creep[c], o = v & 31, ok = v >> 5; if (ok === ASH) continue; /* solo inutilizado não volta */ const tg = Math.round(31 * clamp((1.12 - d / (N.inf * (.8 + .45 * h01(c * 7 + 3)))) * 1.7, 0, 1)); if (tg <= 0) continue; const nv = Math.min(tg, (ok === k ? o : 0) + 8); if (nv > o || ok !== k) this.setCr(c, k << 5 | nv); }
  }
  creepAt(x, y) { const v = this.creep[(y / this.CS | 0) * this.cw + (x / this.CS | 0)]; return v && v >> 5 !== ASH ? v : 0; }
  // o chão tomado atrasa quem é de fora e favorece quem é da casa
  creepK(i, s) { const A = this.A; if (A.inb[i] >= 0 || s.mv === MV.FLY || A.z[i] > 1) return 1; const v = this.creepAt(A.x[i], A.y[i]); if (!v) return 1; const f = NEST_K[NK[v >> 5]].fac; return f === A.fac[i] ? 1 + .12 * (v & 31) / 31 : 1 - .38 * (v & 31) / 31; }
  creepTouch(i) { const A = this.A, v = this.creepAt(A.x[i], A.y[i]); if (v && v >> 5 === 0 && (v & 31) > 12 && A.inf[i] <= 0 && this.rng.next() < .0022 * this.rules.infect * (v & 31) / 31) this.infect(i, 'solo', -1); }
  jam(x, y) { for (const N of this.nests) if (N.k === 'base' && N.lv >= 3 && (N.x - x) ** 2 + (N.y - y) ** 2 < (N.inf * 2.6) ** 2) return true; return false; } // bases maduras calam telefones e sensores
  // ---------- como alguém descobre ----------
  nestVis(N) { const K = NEST_K[N.k]; return N.z < 0 ? 0 : K.see * (.22 + .18 * N.lv) * (N.z > 3 ? 1.6 : 1); } // foco novo passa despercebido; foco maduro se vê de longe
  nref(N) { return N.b >= 0 ? N.b : NB + N.id; }
  seeNests(i, x, y, sight) {
    for (const N of this.nests) { const R = Math.min(sight * 1.1, this.nestVis(N)), d = Math.hypot(N.x - x, N.y - y); if (!R || d > R || d > 12 && !this.see(x, y, 1.7, N.x, N.y, N.z + 3, N.b)) continue; this.meetNest(i, N, d); }
    if (this.crN && this.A.inb[i] < 0) { const v = this.creepAt(x, y); if (v && (v & 31) > 9) { const N = this.nestAt(x, y, 120); if (N && N.z >= 0) this.meetNest(i, N, 30, 1); } }
  }
  meetNest(i, N, d, sign = 0) { // vê o foco (ou os sinais dele no chão) e guarda na memória
    const A = this.A, r = this.nref(N), k = this.memOf(i, MEM.NEST, r), nw = k < 0 || this.sure(k) < .4, n = k >= 0 && A.mN[k] === 9 ? 9 : N.lv; if (!nw && this.t - A.mAt[k] < 6) return; this.remember(i, MEM.NEST, N.x, N.y, sign ? .6 : 1, { r, n }); if (!nw) return; this.stats.nestSeen = (this.stats.nestSeen || 0) + 1; A.fear[i] = clamp(A.fear[i] + .14 + .16 * A.per[i * 12 + 1] / 255, 0, 1); this.life(i, 'ninho', N.x, N.y, NK.indexOf(N.k)); this.alert(i, { c: 'ninho', x: N.x, y: N.y, k: NK.indexOf(N.k), d }, d < 40 ? 3 : 2);
  }
  // registro oficial: suspeita com margem de erro, ou local confirmado
  spotNest(N, how, er = 0, name = '') {
    const t = this.t; N.kt = t; if (N.known === 2) return; N.rep++; const n0 = N.known, K = NEST_K[N.k]; if (er < 24 || n0 && N.rep >= 4) { N.known = 2; N.er = 0; N.ex = N.x; N.ey = N.y; } else if (!n0) { const a = this.rng.next() * 6.28, d = er * .6 * this.rng.next(); N.known = 1; N.er = er; N.ex = N.x + Math.cos(a) * d; N.ey = N.y + Math.sin(a) * d; } else { N.er = Math.min(N.er, er) * .7; N.ex += (N.x - N.ex) * .5; N.ey += (N.y - N.ey) * .5; if (N.er < 24) { N.known = 2; N.er = 0; N.ex = N.x; N.ey = N.y; } }
    if (N.known > n0 || !N.how) N.how = how; if (name) N.who = name; if (N.known === n0) return; this.stats[N.known === 2 ? 'nestFound' : 'nestHint'] = (this.stats[N.known === 2 ? 'nestFound' : 'nestHint'] || 0) + 1; const at = this.placeName(N.ex, N.ey), where = at ? inSt(at) : '';
    if (N.known === 2) { this.log('alerta', `${K.n} localizad${K.f ? 'a' : 'o'}${where}`, N.x, N.y); this.nestAlarm(N, 2); } else { this.nestAlarm(N, 1); this.log('aviso', how === 'sumico' ? `Pessoas estão desaparecendo${where || ' em uma região da cidade'}` : how === 'rastro' ? `O rastro das criaturas abatidas leva a uma região${where || ' da cidade'}` : how === 'busca' ? `Equipes de busca encontraram sinais de atividade${where || ' em uma região da cidade'}` : `Relatos de algo estranho${where}`, N.ex, N.ey); }
  }
  nestAlarm(N, n) { // patrulhas automáticas da cidade vão conferir
    let k = 0; const l = [...this.squads.values()].filter(q => q.auto && q.m.length && CATALOG[q.eq].dmg && !q.post).map(q => [Math.hypot(this.A.x[q.m[0]] - N.ex, this.A.y[q.m[0]] - N.ey), q]).filter(q => q[0] < 1100).sort((a, b) => a[0] - b[0]); for (const [, q] of l) { if (k++ >= n) break; q.x = N.ex; q.y = N.ey; for (const j of q.m) { this.A.path[j] = null; this.A.stT[j] = 0; } }
  }
  nestSensor(j, I, e) { // cada tipo só aparece para o sensor certo; bases maduras bloqueiam o sinal
    const N = this.nestBy(j), X = e.x; if (!N) return; const k = N.kk || N.k, d = Math.hypot(I.x - N.x, I.y - N.y), far = e.range > 1000 ? .5 : 1; if (N.known === 2) return; const ok = k === 'colmeia' ? X.sub || N.z >= 0 && d < 90 : k === 'desova' ? X.aqua || d < 110 : k === 'infestacao' ? X.ind || d < 95 : k === 'ninho' ? d < Math.min(260, e.range) : true; if (ok && this.rng.next() < .5 * far) this.spotNest(N, 'sensor', far < 1 ? 60 : 0, e.name);
  }
  nestMemory(i) { const A = this.A; let b = -1, bv = .3; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if (A.mT[k] === MEM.NEST && A.mN[k] !== 9) { const v = this.sure(k); if (v > bv) { bv = v; b = k; } } return b; }
  tellNest(i) { // morador comunica: quem viu acerta o lugar, quem ouviu falar indica só a região
    const A = this.A, k = this.nestMemory(i); if (k < 0) return false; A.mN[k] = 9; const N = this.nestAt(A.mX[k], A.mY[k], 60); this.stats.nestReports = (this.stats.nestReports || 0) + 1; this.life(i, 'comunicou', A.mX[k], A.mY[k], N ? NK.indexOf(N.k) : 1); if (N) this.spotNest(N, 'morador', A.mS[k] === SRC.VIU ? 34 : 80); return true;
  }
  nestHurt(i, dmg, by) { const N = this.nestBy(i); if (!N) return; N.hurtT = this.t; if (by >= 0 && this.A.alive[by] && this.A.fac[by] === 1) this.spotNest(N, 'tropa', 0); }
  nestKill(x, y) { // morte de morador no território: alimento para o foco e pista para quem investiga
    for (const N of this.nests) if (Math.hypot(N.x - x, N.y - y) < N.inf * 1.4 + 12) { N.food = Math.min(14, N.food + .5); N.miss++; if (!N.known && N.miss >= 3) this.spotNest(N, 'sumico', 130); return; }
  }
  nestTrail(i) { // cada cria abatida é uma pista: as equipes refazem o caminho dela e, somando rastros, apontam de onde veio. Perto do foco a trilha é mais clara
    const N = this.nestOf(i); if (!N || N.known === 2) return; const d = Math.hypot(this.A.x[i] - N.x, this.A.y[i] - N.y); N.trail = (N.trail || 0) + clamp(420 / (d + 60), .25, 2); if (N.trail < 6) return; N.trail = 0; this.stats.trails = (this.stats.trails || 0) + 1; this.spotNest(N, 'rastro', clamp(d * .4, 110, 240));
  }
  nestFeed(i, v) { const N = this.nestOf(i) || this.nestAt(this.A.x[i], this.A.y[i], 900, this.A.fac[i]); if (N) { N.food = Math.min(14, N.food + v); N.vict++; } }
  // ---------- fim de um foco: o lugar nunca volta a ser o mesmo ----------
  nestDied(i) {
    const N = this.nestBy(i); if (!N) return; const A = this.A, w = this.w, r = this.rng, st = this.stats, K = NEST_K[N.k], R = N.inf * 1.35 + 10, cs = this.CS; this.nests.splice(this.nests.indexOf(N), 1); st.nestsKilled = (st.nestsKilled || 0) + 1; st.nestK = st.nestK || {}; st.nestK[N.k] = (st.nestK[N.k] || 0) + 1; this.gov.money += 35 + 45 * N.lv; this.gov.approval = clamp(this.gov.approval + .012 * N.lv, 0, 1); this.sterile.push({ x: N.x, y: N.y, r: Math.max(26, N.inf * .95), k: N.k, kk: N.kk, lv: N.lv, t: Math.round(this.t), b: N.b });
    for (let y = N.y - R; y <= N.y + R; y += cs) for (let x = N.x - R; x <= N.x + R; x += cs) { if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue; const c = (y / cs | 0) * this.cw + (x / cs | 0), v = this.creep[c]; if (v && v >> 5 !== ASH) this.setCr(c, ASH << 5 | Math.max(7, (v & 31) * .75 | 0)); } // solo estéril
    for (const b of N.bs) { this.heldB.delete(b); if (w.bst[b] >= 2) continue; w.bhp[b] = Math.min(w.bhp[b], w.bmax[b] * .32); if (!w.bst[b]) { w.bst[b] = 1; st.bDamaged++; } this.condemned.add(b); w.bdirty.add(b); } if (N.z > 3 && N.b >= 0 && w.bst[N.b] < 2) { this.damageB(N.b, w.bmax[N.b] * .2, 'fogo'); } /* prédios tomados ficam interditados */
    if (N.z <= 3) { this.scars.push({ x: N.x, y: N.y, r: 3 + N.lv * 1.3 }); if (this.scars.length > 300) this.scars.shift(); } this.fallTrees(N.x, N.y, 6 + N.lv * 2, 1);
    for (const M of this.nests) if (M.par === N.id) { M.par = 0; M.bud = this.t; } for (let j = 0; j < A.hi; j++) if (A.alive[j] && A.nst[j] === N.id && j !== i) { A.nst[j] = 0; const d = Math.hypot(A.x[j] - N.x, A.y[j] - N.y); if (d < 380) { A.conf[j] = this.t + r.range(8, 22); this.interrupt(j); } } // as crias perdem a coordenação
    for (const o of this.waves) if (o.from === 'ninho' && !this.nests.some(M => M.k !== 'broto' && M.fac === SPECIES[SP[o.sp]].fac)) o.done = 1; this.ev({ t: 'focoFim', x: N.x, y: N.y, z: N.z, k: N.kk || N.k, r: N.inf, lv: N.lv }); this.noise(N.x, N.y, 160, 0, 1); this.log('aviso', `${K.n}${this.near1(N)} foi destruíd${K.f ? 'a' : 'o'}. O local ficou inutilizado.`, N.x, N.y);
  }
  // ---------- o que as criaturas consideram ao decidir ----------
  nestFeat(i, s, X, F_) {
    const A = this.A, x = A.x[i], y = A.y[i], N = this.nestOf(i); if (A.nst[i] > 0 && !N) A.nst[i] = 0; if (N) { const d = Math.hypot(N.x - x, N.y - y); X[F_.ninho] = 1; X[F_.guarda] = h01(A.uid[i] * 31 + 7) < (this.t - N.hurtT < 60 ? .5 : .3) ? 1 : 0; X[F_.ninholonge] = clamp((d - N.inf * 1.3) / 320, 0, 1); X[F_.ninhoperigo] = this.t - N.hurtT < 14 && d < 420 ? 1 : 0; X[F_.carga] = N.food < 10 && d < 520 && d > N.inf * .8 && s.size < 3 && this.freeBody(i, 26) >= 0 ? 1 - .5 * d / 520 : 0; } else if (this.sites.length) { const Q = this.siteFor(i); X[F_.fundar] = Q ? Q.q * (this.t - (Q.callT || -99) < 40 ? 1.7 : Q.n > 0 || X[F_.bando] > .25 ? 1 : .6) : 0; }
  }
  freeBody(i, R) { const A = this.A, x = A.x[i], y = A.y[i]; let b = -1, bd = R * R; for (let k = this.corpses.length - 1; k >= 0 && k > this.corpses.length - 160; k--) { const c = this.corpses[k], d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd && !c.by && !(c.no > this.t)) { bd = d; b = k; } } return b; }
  dropBody(i) { const A = this.A; A.flags[i] &= ~128; const u = A.uid[i]; for (const c of this.corpses) if (c.by === u) { c.by = 0; c.x = A.x[i]; c.y = A.y[i]; this.ev({ t: 'mancha', x: c.x, y: c.y }); } }
  // quem vê a própria casa destruída ou interditada procura outro teto: parentes e amigos primeiro, depois uma casa por perto
  loseHome(i) {
    const A = this.A, w = this.w, h = A.home[i], x = A.x[i], y = A.y[i]; if (Math.hypot(w.bdx[h] - x, w.bdy[h] - y) > 75) return; const bad = b => b < 0 || b === h || w.bst[b] >= 2 || this.condemned.has(b) || this.heldB.has(b) || !w.door(b); let b = -1, who = 0, bv = .35;
    for (let k = i * NREL; k < i * NREL + NREL; k++) { const j = A.rI[k]; if (!A.rK[k] || j < 0 || !A.alive[j] || A.uid[j] !== A.rU[k] || bad(A.home[j])) continue; const v = A.rT[k] + (A.rK[k] === REL.FAMILIA ? 1 : 0); if (v > bv) { bv = v; b = A.home[j]; who = A.uid[j]; } }
    if (b < 0) b = w.nearestB(BC.HOME, w.bx[h], w.by[h], 700, q => !bad(q)); A.home[i] = b; A.str[i] = Math.min(1, A.str[i] + .2); this.stats.homeless = (this.stats.homeless || 0) + 1; this.life(i, 'semcasa', x, y, who);
  }
  nestInB(b) { const id = this.heldB.get(b), N = id && this.nestById(id); return N && N.known === 2 ? NEST_K[N.k].n : ''; }
  // ---------- jogador ----------
  nestCmd(m) {
    const free = !this.scn.mode || this.scn.mode === 'livre' || this.scn.mode === 'sandbox' || this.rules.clima || this.rules.freeNests; if (m.k === 'marcar') { let b = null, bd = m.R || 30; for (const N of this.nests) { if (N.z < 0) continue; const d = Math.hypot(N.x - m.x, N.y - m.y); if (d < bd) { bd = d; b = N; } } if (!b) return { err: 'Nenhum foco visível neste ponto' }; this.spotNest(b, 'jogador', 0); return { ok: 1, id: b.id }; }
    if (m.k === 'tropas') { const N = this.nestById(m.id); if (!N || !N.known) return { err: 'Local desconhecido' }; const l = [...this.squads.values()].filter(q => q.m.length && CATALOG[q.eq].dmg && !q.post && q.order !== 'posicao').map(q => [Math.hypot(this.A.x[q.m[0]] - N.ex, this.A.y[q.m[0]] - N.ey), q]).sort((a, b) => a[0] - b[0]).slice(0, m.n || 3); if (!l.length) return { err: 'Nenhuma tropa de combate disponível' }; const ids = l.map(q => q[1].id); this.command({ c: 'order', ids, x: N.ex, y: N.ey, order: 'patrulhar', r: Math.max(20, N.er || 14) }); return { ok: 1, n: ids.length, ids }; }
    if (!free) return { err: 'Só é possível criar focos na simulação livre e no sandbox' }; if (m.k === 'criar') { const N = this.plant({ k: m.v, x: m.x, y: m.y, sp: m.sp, lv: m.lv, R: 55 }); if (!N) return { err: 'O lugar não tem as condições desse foco' }; return { ok: 1, id: N.id, x: N.x, y: N.y }; } return { err: 'Comando desconhecido' };
  }
  nestCard(N) { const A = this.A, K = NEST_K[N.k], kk = N.kk || N.k; return { id: N.id, i: N.i, k: N.k, kk, sp: N.sp, n: K.n, of: N.kk ? NEST_K[N.kk].n : '', lv: N.lv, g: N.lv < 5 ? N.g : 1, x: N.known === 2 ? N.x : N.ex, y: N.known === 2 ? N.y : N.ey, er: N.er, z: Math.round(N.z), known: N.known, how: N.how, who: N.who || '', inf: N.inf, hp: A.hp[N.i] / A.mhp[N.i], kin: N.n, made: N.made, vict: N.vict, food: N.food, q: N.q, why: N.why, age: this.t - N.t0, hurt: this.t - N.hurtT < 12 ? 1 : 0, bs: N.bs.length, tb: N.tb >= 0 ? 1 : 0, st: this.placeName(N.ex || N.x, N.ey || N.y), breed: this.breedOf(N).map(b => SPECIES[SP[b[0]]].name), desc: SPECIES[SP[N.k]].desc, par: N.par }; }
  nestInfo() { const l = []; for (const N of this.nests) if (N.known) { const c = this.nestCard(N); if (N.known === 1) { c.sub = N.dig >= 8 ? 1 : 0; c.z = 0; c.lv = 0; c.why = []; c.hp = 1; c.kin = -1; c.k = c.kk = ''; c.n = 'Foco suspeito'; c.breed = []; c.desc = ''; } l.push(c); } return { l, left: this.nests.length || this.seeds.some(q => !q.done) ? 1 : 0, dead: this.stats.nestsKilled || 0, old: this.sterile.map(s => [Math.round(s.x), Math.round(s.y), Math.round(s.r)]) }; }
  dumpNests() { const cr = []; if (this.crN) for (let c = 0; c < this.creep.length; c++) if (this.creep[c]) cr.push(c, this.creep[c]); return { nests: this.nests, nestId: this.nestId, siteId: this.siteId, sites: this.sites, sterile: this.sterile, cond: [...this.condemned], seeds: this.seeds, cr }; }
  loadNests(s) { if (!s) return; const d = JSON.parse(s); this.nests = d.nests; this.nestId = d.nestId; this.siteId = d.siteId || 0; this.sites = d.sites; this.sterile = d.sterile; this.condemned = new Set(d.cond); this.seeds = d.seeds || []; for (let k = 0; k < d.cr.length; k += 2) this.setCr(d.cr[k], d.cr[k + 1]); for (const N of this.nests) for (const b of N.bs) { this.heldB.set(b, N.id); this.w.bdirty.add(b); } for (const b of this.condemned) this.w.bdirty.add(b); }
}
EXTRA_CAUSE.ninho = c => `Descobriu ${NEST_K[NK[c.k]]?.art || 'um ninho'}${c.d < 25 ? ' bem perto' : ''}`;
EXTRA_LIFE.semcasa = (a, at, W) => a ? `Perdeu a casa e foi morar com ${W()}` : 'Perdeu a casa e precisou se mudar';
EXTRA_LIFE.ninho = (a, at) => `Descobriu ${NEST_K[NK[a]]?.art || 'um ninho'}` + at; EXTRA_LIFE.comunicou = (a, at) => `Avisou as autoridades sobre ${NEST_K[NK[a]]?.art || 'um ninho'}` + at;
// ---------- ações das criaturas ligadas aos focos ----------
const toward = (S, i, x, y, run, dt, R) => { const A = S.A, mv = SPECIES[A.sp[i]].mv; if (gap(S, i, x, y) < R) return OK; if (!A.ini[i]) { const a = S.rng.next() * 6.28, d = Math.min(R * .6, 8) * S.rng.next(), f = S.freeSpot(x + Math.cos(a) * d, y + Math.sin(a) * d, mv, 30); if (!f) return FAIL; const p = S.plan(i, f.x, f.y); if (p === null) return RUN; if (!p) return FAIL; A.ini[i] = 1; A.stT[i] = S.t + 90; } const r = S.follow(i, S.spd(i, run), dt, mv); if (r === OK) return gap(S, i, x, y) < R * 1.6 + 4 ? OK : FAIL; return S.t > A.stT[i] ? FAIL : r; };
export const NOPS = {
  todefend: (S, i, o, dt) => { const N = S.nestOf(i); if (!N) return FAIL; return toward(S, i, N.x, N.y, 1, dt, 14); },
  nesthome: (S, i, o, dt) => { const N = S.nestOf(i); if (!N) return FAIL; const r = toward(S, i, N.x, N.y, 0, dt, Math.max(12, N.inf * .6)); if (r === OK && S.A.hp[i] < S.A.mhp[i]) S.A.hp[i] = Math.min(S.A.mhp[i], S.A.hp[i] + S.A.mhp[i] * .15); return r; },
  // ronda: percorre pontos do território e para para observar
  nestguard: (S, i, o, dt) => { const A = S.A, N = S.nestOf(i), mv = SPECIES[A.sp[i]].mv; if (!N) return FAIL; if (!A.ini[i]) { A.ini[i] = 1; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); A.path[i] = null; } if (S.t > A.stT[i]) return OK; if (!A.path[i]) { const a = S.rng.next() * 6.28, d = N.inf * (.35 + .75 * S.rng.next()), x = clamp(N.x + Math.cos(a) * d, 3, S.w.W - 3), y = clamp(N.y + Math.sin(a) * d, 3, S.w.H - 3); if (mv === MV.FLY || S.nav.clearWalk(A.x[i], A.y[i], x, y, mv)) { A.path[i] = [x, y]; A.pi[i] = 0; } else { A.hd[i] += 1.4 * dt; still(S, i); if (gap(S, i, N.x, N.y) > N.inf * 1.6) return FAIL; } return RUN; } S.follow(i, S.spd(i, 0) * 1.1, dt, mv); return RUN; },
  haulbody: (S, i, o, dt) => {
    const A = S.A, s = SPECIES[A.sp[i]], N = S.nestOf(i); if (!N) { if (A.flags[i] & 128) S.dropBody(i); return FAIL; }
    if (!A.ini[i]) { const c = S.freeBody(i, 30); if (c < 0) return FAIL; const q = S.corpses[c]; if (S.nav.clearWalk(A.x[i], A.y[i], q.x, q.y, s.mv)) { A.path[i] = [q.x, q.y]; A.pi[i] = 0; } else { const p = S.plan(i, q.x, q.y); if (p === null) return RUN; if (!p) { q.no = S.t + 90; return FAIL; } } A.tx[i] = q.x; A.ty[i] = q.y; A.ini[i] = 1; A.stT[i] = S.t + 20; }
    if (A.ini[i] === 1) { if (gap(S, i, A.tx[i], A.ty[i]) > 2.4) { const r = S.follow(i, S.spd(i, 0) * 1.2, dt, s.mv); if (r === RUN && S.t < A.stT[i]) return RUN; if (gap(S, i, A.tx[i], A.ty[i]) > 3.6) { const c = S.freeBody(i, 30); if (c >= 0) S.corpses[c].no = S.t + 90; return FAIL; } } const c = S.freeBody(i, 4.5); if (c < 0) return FAIL; const p = S.plan(i, N.x, N.y); if (p === null) return RUN; if (!p) return FAIL; S.corpses[c].by = A.uid[i]; A.flags[i] |= 128; A.ini[i] = 2; A.stT[i] = S.t + 260; still(S, i); return RUN; }
    const u = A.uid[i]; let c = -1; for (let k = 0; k < S.corpses.length; k++) if (S.corpses[k].by === u) { c = k; break; } if (c < 0) { A.flags[i] &= ~128; return FAIL; } const q = S.corpses[c]; q.x = A.x[i]; q.y = A.y[i]; q.t = Math.max(q.t, S.t - 200); const r = S.follow(i, S.spd(i, 0) * 1.05, dt, s.mv), d = gap(S, i, N.x, N.y);
    if (d < 9 + SPECIES[A.sp[N.i]].size) { A.flags[i] &= ~128; S.corpses.splice(c, 1); N.food = Math.min(14, N.food + 1.7); if (q.uid) N.vict++; S.stats.hauled = (S.stats.hauled || 0) + 1; still(S, i); return OK; } if (r === RUN && S.t < A.stT[i]) return RUN; S.dropBody(i); return FAIL;
  },
  found: (S, i, o, dt) => {
    const A = S.A, Q = S.siteFor(i), e = A.tgt[i]; if (!Q) return A.ini[i] === 2 ? OK : FAIL; if (e >= 0 && A.alive[e] && gap(S, i, A.x[e], A.y[e]) < 40) return FAIL; /* presa ao alcance: larga a obra e caça */ if (A.ini[i] !== 2) { const r = toward(S, i, Q.x, Q.y, .5, dt, 10); if (r === RUN) return RUN; if (r === FAIL) return FAIL; A.ini[i] = 2; A.path[i] = null; A.stT[i] = S.t + 70; }
    still(S, i); A.hd[i] += .9 * dt * (i & 1 ? 1 : -1); S.buildSite(Q, i, dt); if (!Q.done && Q.n < Q.min && S.t > (Q.callT || 0) + 16) S.callCrew(Q); return Q.done ? OK : S.t > A.stT[i] ? FAIL : RUN;
  },
};
Object.assign(OPS, NOPS);
