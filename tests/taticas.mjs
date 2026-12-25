// Tropas a pé: mantêm distância, recuam em lances, rompem contato, chamam ajuda, dividem os alvos e obedecem a quem manda ficar.
// uso: node tests/taticas.mjs [distancia lances desarmada radio rapidas ficar alvos sumiu morteiro explica]
import { loadCity, ok, end, run, CLEAR } from './util.mjs'; import { Sim } from '../src/sim/sim.js'; import { CATALOG } from '../src/sim/catalog.js'; import { TAC_NAME } from '../src/sim/tactics.js';
const only = process.argv.slice(2), on = k => !only.length || only.includes(k), city = loadCity('paraty'), id = n => CATALOG.find(e => e.name === n).id;
const game = (seed, o = {}) => { const S = new Sim(city, { seed, pop: 200, econ: 5, hour: 11, money: 9000, noGuard: 1, clima: CLEAR, threats: [], objectives: [], rules: { nests: 0 }, ...o }); run(S, 2); return S; };
const squad = (S, name, x, y) => { const had = new Set(S.squads.keys()); const r = S.command({ c: 'deploy', e: id(name), x, y }); if (r?.err) throw new Error(r.err); S.hash(); run(S, 14); return [...S.squads.values()].find(q => !had.has(q.id)); }, horde = (S, sp, n, x, y) => S.command({ c: 'invade', o: { sp, n, from: { x, y } } });
const foes = S => { const l = [], A = S.A; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.fac[i] > 1 && A.fac[i] < 5 && A.inb[i] === -1) l.push(i); return l; }, gap = (S, j) => { const A = S.A; let d = 1e9; for (const f of foes(S)) d = Math.min(d, Math.hypot(A.x[f] - A.x[j], A.y[f] - A.y[j])); return d; };
if (on('distancia')) {
  let lost = 0, all = 0, close = 0, n = 0, down = 0; for (const seed of [101, 102, 103, 104, 105, 106]) { const S = game(seed), q = squad(S, 'Patrulha urbana', 700, 736); all += q.m.length; const n0 = q.m.length; horde(S, 'errante', 16, 608, 737); const h0 = S.hostiles(); S.command({ c: 'order', ids: [q.id], order: 'defender', x: 660, y: 736, r: 45 }); for (let k = 0; k < 120 && S.hostiles(); k++) run(S, 1, () => { if (S.tick % 5) return; for (const j of q.m) { n++; if (gap(S, j) < 2.2) close++; } }); lost += n0 - q.m.length; down += h0 - S.hostiles(); }
  ok(lost <= 1, `patrulhas de quatro contra dezesseis zumbis lentos: ${lost} perdas em ${all}`); ok(close / n < .02, `quase nunca deixam encostar (${(close / n * 100).toFixed(1)}% do tempo)`); ok(down > 45, `e mesmo assim abatem ${down} de 96`);
}
if (on('lances')) {
  let both = 0, runs = 0, back = 0, saw = 0; for (const seed of [111, 112, 113]) { const S = game(seed), A = S.A, q = squad(S, 'Patrulha urbana', 700, 736); horde(S, 'errante', 40, 650, 737); let d0 = null; for (let k = 0; k < 60; k++) run(S, 1, () => { const T = S.tacs.get(q.id); if (T?.k !== 'recuar' || S.tick % 4) return; saw = 1; runs++; let mv = 0, st = 0; for (const j of q.m) A.vx[j] || A.vy[j] ? mv++ : st++; if (mv && st) both++; const c = [q.m.reduce((s, j) => s + A.x[j], 0) / q.m.length, q.m.reduce((s, j) => s + A.y[j], 0) / q.m.length]; if (d0 === null) d0 = c; back = Math.max(back, Math.hypot(c[0] - d0[0], c[1] - d0[1])); }); }
  ok(saw, 'em desvantagem, o grupo recua atirando'); ok(both / Math.max(1, runs) > .25, `parte cobre enquanto parte anda (${Math.round(both / Math.max(1, runs) * 100)}% dos instantes)`); ok(back > 15, `ganha terreno de verdade: ${back.toFixed(0)} m`);
}
if (on('desarmada')) {
  let hurt = 0, all = 0, away = 0; for (const seed of [121, 122, 123]) { const S = game(seed), A = S.A, q = squad(S, 'Equipe de paramédicos', 700, 736), l = q.m.slice(); all += l.length; horde(S, 'errante', 10, 640, 737); let d = 1e9; run(S, 60, () => { if (S.tacs.get(q.id)?.k === 'romper') away = 1; }); for (const j of l) if (!q.m.includes(j) || A.hp[j] < A.mhp[j]) hurt++; }
  ok(away, 'equipe sem armas se afasta de quem chega perto'); ok(hurt <= 1, `quase ninguém se fere (${hurt} de ${all})`);
}
if (on('radio')) {
  let came = 0, log = 0, home = 0; for (const seed of [131, 132, 133]) { const S = game(seed), A = S.A, a = squad(S, 'Patrulha urbana', 700, 736), b = squad(S, 'Esquadrão de fuzileiros', 848, 698), hx = A.x[b.m[0]], hy = A.y[b.m[0]]; horde(S, 'errante', 45, 640, 737); const d0 = Math.hypot(A.x[a.m[0]] - hx, A.y[a.m[0]] - hy); let best = d0, help = 0; run(S, 60, () => { if (!a.m.length || !b.m.length || S.tick % 10) return; best = Math.min(best, Math.hypot(A.x[a.m[0]] - A.x[b.m[0]], A.y[a.m[0]] - A.y[b.m[0]])); if (S.tacs.get(b.id)?.k === 'ajudar') help = 1; }); if (help && best < d0 * .6) came++; if (S.logs.some(l => /pede ajuda/.test(l.m))) log++; }
  ok(came >= 2, `o outro grupo ouve o rádio e vai ajudar (${came} de 3)`); ok(log >= 1, 'o pedido aparece nas ocorrências');
}
if (on('rapidas')) {
  let ran = 0, n = 0, lost = 0; for (const seed of [141, 142, 143]) { const S = game(seed), q = squad(S, 'Esquadrão de fuzileiros', 700, 736), n0 = q.m.length; horde(S, 'corredor', 12, 620, 737); run(S, 40, () => { const T = S.tacs.get(q.id); if (T?.n && S.tick % 6 === 0) { n++; if (T.k === 'recuar') ran++; } }); lost += n0 - q.m.length; }
  ok(ran / Math.max(1, n) < .15, 'não foge de quem corre mais: junta o grupo e atira'); ok(lost <= 3, `perdas ${lost} de 18`);
}
if (on('ficar')) {
  const S = game(151), A = S.A, q = squad(S, 'Esquadrão de fuzileiros', 700, 736); S.command({ c: 'order', ids: [q.id], order: 'posicao' }); run(S, 2); const p = q.m.map(j => [j, A.x[j], A.y[j]]); horde(S, 'errante', 14, 640, 737); let far = 0; run(S, 40, () => { for (const [j, x, y] of p) if (A.alive[j]) far = Math.max(far, Math.hypot(A.x[j] - x, A.y[j] - y)); }); ok(far < 3, `«Manter posição» é obedecida mesmo com criaturas perto (${far.toFixed(1)} m)`);
}
if (on('alvos')) {
  let two = 0, n = 0; for (const seed of [161, 162]) { const S = game(seed), A = S.A, q = squad(S, 'Esquadrão de fuzileiros', 690, 736); horde(S, 'errante', 10, 648, 737); run(S, 20, () => { if (S.tick % 5) return; const t = q.m.map(j => A.tgt[j]).filter(j => j >= 0 && A.alive[j]); if (t.length < 4 || foes(S).length < 5) return; n++; if (new Set(t).size > 1) two++; }); } ok(n && two / n > .7, `o grupo divide os alvos (${Math.round(two / Math.max(1, n) * 100)}% do tempo)`);
}
if (on('sumiu')) {
  let went = 0, tries = 0; for (const seed of [171, 172, 173, 174]) { const S = game(seed), A = S.A, q = squad(S, 'Patrulha urbana', 700, 736); horde(S, 'errante', 3, 640, 737); let look = 0; run(S, 50, () => { if (S.tacs.get(q.id)?.k === 'buscar') look = 1; }); tries++; if (look || !S.hostiles()) went++; } ok(went >= 3, `quem some de vista é procurado (${went} de ${tries})`);
}
if (on('morteiro')) { // arma que não atira de perto: abre distância antes
  const e = CATALOG[229]; let shot = 0, late = 0, lost = 0, down = 0, all = 0, n = 0; for (const seed of [101, 102, 103, 104]) {
    const S = game(seed), A = S.A, had = new Set(S.squads.keys()), r = S.command({ c: 'deploy', e: e.id, x: 700, y: 736 }); if (r?.err) throw new Error(r.err); S.hash(); run(S, 7); const i = [...S.squads.values()].find(q => !had.has(q.id)).m[0], h0 = S.hostiles(); horde(S, 'errante', 10, A.x[i] - 24, A.y[i]); all += S.hostiles() - h0; n++; let first = 0; for (let k = 0; k < 90 && A.alive[i] && S.hostiles(); k++) { run(S, 1); if (!first && S.stats.fired[e.id]) first = k + 1; } if (first) { shot++; late = Math.max(late, first); } if (!A.alive[i]) lost++; down += h0 + 10 - S.hostiles();
  } ok(shot === n && late <= 15 && !lost, `morteiro com criaturas a 24 m, dentro da distância em que não pode atirar: em ${shot} de ${n} partidas ele se afasta e atira em até ${late} s, sem ser alcançado`); ok(down >= all * .7, `e abate ${down} de ${all}`);
}
if (on('explica')) {
  const S = game(181), q = squad(S, 'Patrulha urbana', 700, 736); horde(S, 'errante', 20, 640, 737); const seen = new Set(); let bad = 0; for (let k = 0; k < 60; k++) { run(S, 1); const a = S.stateHash(), t = S.tacText(q), i = q.m.length ? S.inspect({ k: 'a', id: q.m[0] }) : null, b = S.stateHash(); if (a !== b) bad++; if (t) { seen.add(t.n); if (!t.x || /undefined|NaN/.test(t.x) || i && !i.tac) bad++; } } ok(!bad, 'a explicação não altera a simulação e sempre tem motivo'); ok(seen.size >= 2 && [...seen].every(n => Object.values(TAC_NAME).includes(n)), 'condutas vistas: ' + [...seen].join(', ').toLowerCase());
}
end('táticas');
