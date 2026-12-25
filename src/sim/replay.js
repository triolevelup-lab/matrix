// Refaz uma partida do desafio do dia só com a configuração e a lista de ordens. Serve para conferir uma pontuação: num servidor, num teste ou neste aparelho.
import { Sim } from './sim.js';
export function replay(city, scn, tape, o = {}) {
  const S = new Sim(city, structuredClone(scn)); S.pmg.auto = false; let k = 0; const end = Math.round((o.t || 7200) * 10);
  while (S.tick < end && !S.over) { while (k < tape.length && tape[k][0] <= S.tick) { S.command(structuredClone(tape[k++][1])); S.hash(); } S.step(); S.events.length = 0; }
  return { sheet: S.sheet(), hash: S.stateHash(), used: k };
}
// compara a ficha enviada com a refeita
export function verify(city, scn, tape, claim) { const r = replay(city, scn, tape, { t: claim.t + 1 }), a = r.sheet.over, b = claim.over; return { ok: !!a && !!b && a.total === b.total && a.win === b.win && a.t === b.t, got: a, sheet: r.sheet }; }
