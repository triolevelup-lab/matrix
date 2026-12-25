// Criaturas sem presa por perto: nenhuma espécie pode ficar parada para sempre. Quem faz tocaia cansa de esperar, quem falha várias vezes seguidas muda de lugar.
import { Sim } from '../src/sim/sim.js'; import { SP, SPECIES, NEST } from '../src/sim/species.js'; import { loadCity, ok, end } from './util.mjs';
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
    const S = new Sim(loadCity('paraty'), { pop: 12, seed: 4, noGuard: 1, threats: [] }), A = S.A, w = S.w; for (let k = 0; k < 10; k++) S.step(); const L = []; for (let k = 0; k < 40 && L.length < 12; k++) { const n = S.rng.int(w.nx.length), i = S.spawn(SP.aranha, w.nx[n], w.ny[n]); if (i >= 0) L.push({ i, u: A.uid[i], b: 0, t: 0, mx: 0, R: new Set() }); }
    for (let k = 0; k < 5000; k++) { S.step(); S.events.length = 0; if (k % 10) continue; for (const q of L) { if (!A.alive[q.i] || A.uid[q.i] !== q.u) continue; const b = A.cs[q.i] === 2 ? A.cb[q.i] : 0; if (b) q.R.add(b); if (b !== q.b) { q.b = b; q.t = S.t; } else if (b) q.mx = Math.max(q.mx, S.t - q.t); } }
    const up = L.filter(q => q.mx > 15).length, mx = Math.max(...L.map(q => q.mx)), roofs = L.reduce((a, q) => a + q.R.size, 0); ok(up >= 6 && mx < 240 && roofs >= 20, `aranhas esperam no alto e depois trocam de lugar: ${up} de ${L.length} ficaram de tocaia, no máximo ${mx | 0} s no mesmo telhado, ${roofs} telhados ocupados ao todo`);
  },
};
const a = process.argv.slice(2); if (a[0] === 'inquietas' && a[1]) T.inquietas(+a[1], +a[2]); else for (const k of a.length ? a : Object.keys(T)) T[k](); end('criaturas');
