// Tutorial jogável, a parte que não precisa de navegador: lugares da demonstração, etapas bem formadas e a caçada da etapa 9 com várias sementes.
// As doze etapas com mouse, teclado e toque de verdade estão em ui.mjs (tutorial, tutorialcel). uso: node tests/tutorial.mjs [lugares cacada]
import { loadCity, ok, end, run } from './util.mjs'; import { Sim } from '../src/sim/sim.js'; import { CATALOG } from '../src/sim/catalog.js';
globalThis.document ??= { createElement: () => ({ style: {}, classList: { add() {} } }), querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, documentElement: { style: {} } }; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { DEMO, AT, STEPS } = await import('../src/ui/tutorial.js'), only = process.argv.slice(2), on = k => !only.length || only.includes(k), city = loadCity(DEMO.city), id = n => CATALOG.find(e => e.name === n).id;
if (on('lugares')) {
  const S = new Sim(city, structuredClone(DEMO.scn)), w = S.w, all = { ...AT }; delete all.ir; const L = [...Object.entries(all), ...AT.ir.map((p, k) => ['ir ' + (k + 1), p])], bad = [];
  for (const [n, [x, y]] of L) { const r = w.toRoad(x, y); if (!w.pass(x, y, 0) || !r) bad.push(`${n}: não é chão ligado à rua`); else { let d = 1e9; for (let e = 0; e < w.ne; e++) w.walkEdge(e, 3, (a, b) => { d = Math.min(d, Math.hypot(a - x, b - y)); }); if (d > 12) bad.push(`${n}: a ${d.toFixed(0)} m de qualquer rua ou calçadão`); } }
  ok(!bad.length, `os ${L.length} lugares da demonstração ficam em rua por onde se passa ${bad.join(', ')}`);
  const T = w.nearestNode(...AT.invasao), cut = AT.ir.filter(p => !S.nav.route(T, w.nearestNode(...p), false, 0, 30000)); ok(!cut.length, 'e dá para ir a pé de onde as criaturas chegam até qualquer um deles');
  ok(S.command({ c: 'deploy', e: id('Torre leve Sentinela'), x: AT.torre[0], y: AT.torre[1] }).ok, 'a torre cabe no lugar indicado'); run(S, 2); ok(S.command({ c: 'deploy', e: id('Ponto de ônibus de emergência'), x: AT.onibus[0], y: AT.onibus[1] }).ok, 'o ponto de ônibus também');
  ok(STEPS.length === 12 && new Set(STEPS.map(s => s.id)).size === 12, 'doze etapas'); ok(STEPS.every(s => s.n && s.t && s.g.length && s.g.every(g => g.n && typeof g.ok === 'function')), 'cada etapa explica o que fazer e confere o estado real do jogo'); ok(!S.hostiles() && !DEMO.scn.threats.length, 'a cidade começa em paz');
}
if (on('cacada')) {
  const l = []; for (const seed of [77, 81, 3, 14, 25, 36]) { const S = new Sim(city, { ...structuredClone(DEMO.scn), seed }); run(S, 40); S.command({ c: 'deploy', e: id('Patrulha urbana'), x: 760, y: 736 }); S.command({ c: 'deploy', e: id('Torre leve Sentinela'), x: AT.torre[0], y: AT.torre[1] }); S.hash(); run(S, 12); const q = [...S.squads.values()][0]; S.command({ c: 'order', ids: [q.id], order: 'defender', x: 700, y: 915, r: 45 }); run(S, 60); S.command({ c: 'invade', o: { sp: 'errante', n: 6, from: { x: AT.invasao[0], y: AT.invasao[1] } } }); run(S, 20); S.command({ c: 'order', ids: [q.id], order: 'perseguir' }); let t = 0; for (; t < 420 && S.hostiles(); t++) run(S, 1); l.push({ seed, t, left: S.hostiles(), lost: 4 - q.m.length }); }
  console.log(l.map(r => `semente ${r.seed}: ${r.left ? 'faltaram ' + r.left : 'fim'} em ${r.t} s, ${r.lost} perdas`).join('; ')); ok(l.every(r => !r.left), 'em «Perseguir», a patrulha encontra e elimina o grupo em todas as sementes'); ok(l.every(r => r.lost < 4), 'e sobrevive');
}
end('tutorial');
