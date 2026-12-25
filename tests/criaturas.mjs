// Criaturas sem presa por perto: nenhuma espécie pode ficar parada para sempre. Quem faz tocaia cansa de esperar, quem falha várias vezes seguidas muda de lugar.
import { Sim } from '../src/sim/sim.js'; import { SP, SPECIES, NEST } from '../src/sim/species.js'; import { loadCity, run, CLEAR, ok, end } from './util.mjs';
const L0 = SPECIES.filter(s => s.fac > 1 && s.fac < 5 && s.grp === 'hostil' && !NEST[s.i]), WAIT = 200;
const T = {
  inquietas(part = 0, of = 1) {
    const bad = [], all = []; for (const s of L0.filter((_, k) => k % of === part)) {
      const S = new Sim(loadCity(s.mv === 3 || s.mv === 4 ? 'veneza' : 'ouropreto'), { pop: 12, seed: 4, noGuard: 1, threats: [] }), A = S.A, w = S.w; for (let k = 0; k < 10; k++) S.step(); const L = [];
      for (let k = 0; k < 60 && L.length < 5; k++) { const n = S.rng.int(w.nx.length), p = s.mv === 3 || s.mv === 4 ? S.waterPts[S.rng.int(S.waterPts.length)] : null, i = S.spawn(s.i, p ? p.wx : w.nx[n], p ? p.wy : w.ny[n]); if (i >= 0) L.push({ i, u: A.uid[i], x: A.x[i], y: A.y[i], t: S.t, mx: 0 }); }
      for (let k = 0; k < 3600; k++) { S.step(); S.events.length = 0; if (k % 10) continue; for (const q of L) { if (!A.alive[q.i] || A.uid[q.i] !== q.u) continue; if (Math.hypot(A.x[q.i] - q.x, A.y[q.i] - q.y) > 15) { q.x = A.x[q.i]; q.y = A.y[q.i]; q.t = S.t; } else q.mx = Math.max(q.mx, S.t - q.t); } }
      const mx = Math.max(...L.map(q => q.mx)); all.push(`${s.name} ${mx | 0}`); if (!(mx < WAIT)) bad.push(`${s.name} ${mx | 0} s`);
    }
    ok(!bad.length, `sem presa à vista, ninguém fica parado: maior espera no mesmo lugar, em segundos: ${all.join(', ')}${bad.length ? ' · PARADAS: ' + bad.join(', ') : ''}`);
  },
  tocaia() { // a espera no telhado existe, mas acaba
    let up = 0, mx = 0, roofs = 0, n = 0; for (const seed of [4, 5, 6]) { const S = new Sim(loadCity('paraty'), { pop: 12, seed, noGuard: 1, threats: [] }), A = S.A, w = S.w; for (let k = 0; k < 10; k++) S.step(); const L = []; for (let k = 0; k < 40 && L.length < 12; k++) { const n = S.rng.int(w.nx.length), i = S.spawn(SP.aranha, w.nx[n], w.ny[n]); if (i >= 0) L.push({ i, u: A.uid[i], b: 0, t: 0, mx: 0, R: new Set() }); }
    for (let k = 0; k < 5000; k++) { S.step(); S.events.length = 0; if (k % 10) continue; for (const q of L) { if (!A.alive[q.i] || A.uid[q.i] !== q.u) continue; const b = A.cs[q.i] === 2 ? A.cb[q.i] : 0; if (b) q.R.add(b); if (b !== q.b) { q.b = b; q.t = S.t; } else if (b) q.mx = Math.max(q.mx, S.t - q.t); } }
    n += L.length; up += L.filter(q => q.mx > 15).length; mx = Math.max(mx, ...L.map(q => q.mx)); roofs += L.reduce((a, q) => a + q.R.size, 0); } ok(up >= n / 2 && mx < 240 && roofs >= n * 1.7, `aranhas esperam no alto e depois trocam de lugar: ${up} de ${n} ficaram de tocaia, no máximo ${mx | 0} s no mesmo telhado, ${roofs} telhados ocupados ao todo`);
  },
  fora() { // matilhas não entram em prédios: não perdem tempo rondando quem está trancado
    let near = 0, t = 0, hid = 0; for (const seed of [4, 5, 6]) {
      const S = new Sim(loadCity('ouropreto'), { pop: 40, seed, noGuard: 1, threats: [], clima: CLEAR, hour: 14, rules: { nests: 0 } }), A = S.A, w = S.w; run(S, 1); const n = w.nearestNode(w.W / 2, w.H / 2, 900); let B = -1; for (let q = 0; q < w.nb && B < 0; q++) if (w.bcap[q] >= 44 && w.door(q) && Math.hypot(w.bx[q] - w.nx[n], w.by[q] - w.ny[n]) < 500) B = q; const keep = [];
      for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] === 0) { if (A.inb[i] >= 0) S.leave(i); if (A.veh[i] >= 0) { S.release(i); continue; } A.x[i] = w.bdx[B]; A.y[i] = w.bdy[B]; if (S.enter(i, B)) keep.push(i); else S.release(i); } const l = []; for (let q = 0; q < 6; q++) { const f = S.freeSpot(w.bdx[B] + 60 + q * 3, w.bdy[B], 0, 60); if (f) l.push(S.spawn(SP.matilha, f.x, f.y)); }
      for (let s = 0; s < 150; s++) { run(S, 1, () => { for (const i of keep) if (A.alive[i] && A.inb[i] >= 0) A.think[i] = S.t + 5; }); if (s > 29) for (const i of l) if (A.alive[i]) { t++; if (Math.hypot(A.x[i] - w.bx[B], A.y[i] - w.by[B]) < 50) near++; } } hid += keep.filter(i => A.alive[i] && A.inb[i] === B).length;
    } ok(hid > 80 && near / t < .35, `com ${hid} pessoas trancadas em três prédios, as matilhas passam só ${(near / t * 100).toFixed(0)}% do tempo por perto`);
  },
  escava() { // escavadores: sentem passos, atacam pelo piso, sobem de verdade e não correm atrás do tremor uns dos outros
    let up = 0, near = 0, floor = 0, shut = 0, dead = 0, stay = 0, late = 0, own = 0, noise = 0; const games = [];
    for (const [city, seed] of [['cubatao', 3], ['paraty', 3], ['cubatao', 5]]) {
      const S = new Sim(loadCity(city), { pop: 1200, seed, clima: CLEAR, hour: 12, noGuard: 1, rules: { nests: 0 } }), A = S.A, w = S.w, down = new Map(), top = new Map(), h0 = S.hearNoise; run(S, 2); S.command({ c: 'invade', o: { sp: 'escavador', n: 14, from: 'aleatorio' } });
      S.hearNoise = function (i, c) { const z = h0.call(this, i, c); if (A.sp[i] === SP.escavador && z) { noise++; if (z.k === 12) own++; } return z; };
      run(S, 240, () => { for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.sp[i] === SP.escavador) { const u = A.uid[i], under = A.z[i] < -1; if (under) { if (!down.has(u)) { if (top.has(u)) { stay += S.t - top.get(u); late++; } } let q = 0; for (let j = 0; j < A.hi && !q; j++) if (A.alive[j] && A.fac[j] === 0 && A.inb[j] === -1 && Math.hypot(A.vx[j], A.vy[j]) > .4 && Math.hypot(A.x[j] - A.x[i], A.y[j] - A.y[i]) < 40) q = 1; down.set(u, q); } else if (down.has(u)) { const q = down.get(u); down.delete(u); top.set(u, S.t); if (q && A.inb[i] < 0) { up++; let d = 1e9; for (let j = 0; j < A.hi; j++) if (A.fac[j] === 0 && A.inb[j] === -1 && (A.alive[j] || A.dt0[j] > S.t - 1)) d = Math.min(d, Math.hypot(A.x[j] - A.x[i], A.y[j] - A.y[i])); if (d < 9) near++; } } } });
      dead += S.stats.dead; games.push(`${city} ${S.stats.dead}`);
    }
    // de noite, com quase todo mundo em casa, eles chegam por baixo
    for (const seed of [3, 4]) { const S = new Sim(loadCity('paraty'), { pop: 1200, seed, clima: CLEAR, hour: 23, noGuard: 1, rules: { nests: 0 } }), A = S.A, w = S.w, e0 = S.enter; run(S, 2); S.command({ c: 'invade', o: { sp: 'escavador', n: 14, from: 'aleatorio' } }); S.enter = function (i, b) { const closed = w.bdoorHp[b] > 0 || w.bbarr[b] > 0, r = e0.call(this, i, b); if (r && A.sp[i] === SP.escavador) { floor++; if (closed) shut++; } return r; }; run(S, 150); }
    ok(dead >= 30, `escavadores alcançam gente: ${dead} vítimas em três partidas de 4 min (${games.join(', ')})`); ok(up > 20 && near > up * .4, `sentem os passos: havendo alguém a andar por perto (40 m), ${near} de ${up} vezes emergiram a menos de 9 m de uma pessoa`); ok(floor >= 3 && shut >= 2, `à noite, entram pelo piso das casas: ${floor} vezes, ${shut} delas com a porta ainda fechada`);
    ok(late > 5 && stay / late > 4, `depois de emergir, passam em média ${(stay / Math.max(1, late)).toFixed(1)} s na superfície, onde dá para atirar`); ok(noise > 0 && !own, `ouviram ${noise} barulhos e nenhum era o tremor de outro escavador`);
  },
};
const a = process.argv.slice(2); if (a[0] === 'inquietas' && a[1]) T.inquietas(+a[1], +a[2]); else for (const k of a.length ? a : Object.keys(T)) T[k](); end('criaturas');
