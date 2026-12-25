// Focos fora do alcance das armas comuns. Colmeia debaixo da terra: a tropa lança cargas pelas bocas dos túneis. Ninho em telhado alto: a tropa
// sobe pela escada do prédio e ataca lá em cima. E a busca: quem vasculha uma área e não acha nada na superfície conclui que está enterrado.
import { SPECIES } from './species.js';
import { CATALOG } from './catalog.js';
import { clamp, h01 } from './util.js';
const NEAR = 14, UP = 6, gap = (S, i, x, y) => Math.hypot(x - S.A.x[i], y - S.A.y[i]);
export class Assault {
  initAssault() { this.asc = new Map(); } // quem está na escada: { u: quem é, b: prédio, t: quando chega }. Não vai para o arquivo salvo: ao recarregar, a pessoa sai pela porta e recomeça
  // foco localizado que este grupo não consegue atingir de onde está
  hardNest(i, q, e) {
    const S = this, A = S.A, w = S.w; let b = null, bd = 1e9; for (const N of S.nests) {
      if (N.known !== 2 || N.z >= -1 && (N.z < 20 || N.b < 0 || w.bst[N.b] >= 2 || S.canHit(e, N.i, 1.7))) continue; const d = gap(S, i, N.x, N.y); if (d < bd && Math.min(d, Math.hypot(N.x - q.x, N.y - q.y)) < Math.max(70, q.r + 45)) { bd = d; b = N; }
    } return b;
  }
  // devolve 1 quando já decidiu o que a pessoa faz. go: anda até um ponto, com a mesma regra das outras ordens
  assaultNest(i, q, e, N, go) {
    const S = this, A = S.A, c = q.m.indexOf(i); if (N.z < -1) { if (gap(S, i, N.x, N.y) < NEAR) return 1; const a = c * 1.05 + N.id, r = 7 + c % 3 * 2; go(N.x + Math.cos(a) * r, N.y + Math.sin(a) * r, 1, 1.5); return 1; }
    if (c >= UP) return 0; if (!N.way || !S.w.pass(N.way.x, N.way.y, 0)) N.way = S.w.wayOut(N.b); /* porta ou, sem ela, o ponto livre mais próximo da parede */ if (!N.way) return 0; const { x, y } = N.way; if (gap(S, i, x, y) > 3.5) { go(x, y, 1, .7); return 1; } q.as = { k: 'telhado', t: S.t }; if (S.enter(i, N.b)) S.asc.set(i, { u: A.uid[i], b: N.b, t: S.t + 2 + clamp(S.w.bh[N.b] / 3.4, 1, 45) + c * .8 }); return 1;
  }
  // carga na boca do túnel: engenheiros e quem já usa explosivo fazem isso bem melhor
  mineHive(i, q, e, N) {
    const S = this, A = S.A; if (N.z >= -1 || S.t < A.cd[i] || gap(S, i, N.x, N.y) >= NEAR + 3 || SPECIES[A.sp[i]].key === 'policial') return; const k = e.x.eng || (e.x.role || SPECIES[A.sp[i]].role) === 'eng' || e.dt === 'explosivo' || e.dt === 'gas' ? 2.4 : 1, r = S.rng; q.as = { k: 'tunel', t: S.t };
    A.cd[i] = S.t + r.range(3.4, 5); A.hd[i] = Math.atan2(N.y - A.y[i], N.x - A.x[i]); S.ev({ t: 'boom', x: N.x + r.range(-3, 3), y: N.y + r.range(-3, 3), r: 2.6, k: 'explosivo', d: 40 * k, z: 0 }); S.noise(N.x, N.y, 130, 0, 1); S.stats.charges = (S.stats.charges || 0) + 1; S.hurt(N.i, 42 * k * r.range(.8, 1.2), 'explosivo', i);
  }
  // tropa dentro de um prédio: sobe a escada; sem motivo para estar ali, sai pela porta
  stairTroop(i) {
    const S = this, A = S.A, b = A.inb[i], T = S.asc.get(i); if (!T || T.u !== A.uid[i] || T.b !== b || S.w.bst[b] >= 2) { S.asc.delete(i); S.leave(i); return; } if (S.t < T.t) return;
    const N = S.nests.find(N => N.b === b && N.known === 2), a = h01(A.uid[i] * 13) * 6.28, p = S.roofSpot(b, S.w.bx[b] + Math.cos(a) * 5, S.w.by[b] + Math.sin(a) * 5), e = CATALOG[A.eq[i]]; if (N && !p) { /* telhado sem espaço para pisar: ataca da porta de cima */ S.hurt(N.i, e.dmg * .5 / Math.max(.12, e.reload), e.dt, i); return; } S.asc.delete(i); if (!N) { S.leave(i); return; } S.leave(i, true); S.onRoof(i, b, p.x, p.y); S.stats.roofRaid = (S.stats.roofRaid || 0) + 1;
  }
  // tropa no telhado: atira de lá e desce quando o ninho acaba ou a ordem muda
  roofTroop(i, q, e, dt) {
    const S = this, A = S.A, t = S.t, b = A.cb[i] - 1, x = A.x[i], y = A.y[i]; A.vx[i] = A.vy[i] = 0; if (t > A.think[i]) { A.think[i] = t + .45; let j = e.dmg || e.aoe ? S.acquire(x, y, A.z[i] + 1.7, e, b, e.range) : -1; if (j >= 0 && !S.safeShot(e, j)) j = -1; A.tgt[i] = j; }
    const j = A.tgt[i]; if (j >= 0 && A.alive[j] && A.fac[j] > 1 && gap(S, i, A.x[j], A.y[j]) < e.range && t >= A.cd[i] && (A.ammo[i] > 0 || !e.ammo)) { A.cd[i] = t + e.reload * S.rofMul(x, y) * S.rng.range(.85, 1.15); if (e.ammo) A.ammo[i]--; A.hd[i] = Math.atan2(A.y[j] - y, A.x[j] - x); S.fire(e, x, y, A.z[i] + 1.5, j, i); }
    if (S.t > A.cd2[i]) { A.cd2[i] = t + 1; if (A.ammo[i] <= 0 && e.ammo && S.rng.next() < .2) A.ammo[i] = Math.ceil(e.ammo * .5); }
    const N = S.nests.find(N => N.b === b && N.known === 2 && N.z > 8), T = S.asc.get(i), stay = N && q.order !== 'recuar' && Math.hypot(q.x - N.x, q.y - N.y) < Math.max(160, q.r * 2 + 60) || q.order === 'perseguir' && N; if (stay) { q.as = { k: 'telhado', t }; if (T) S.asc.delete(i); return; }
    if (!T || T.u !== A.uid[i]) { S.asc.set(i, { u: A.uid[i], b, t: t + 1 + clamp(S.w.bh[b] / 4, 1, 40) }); return; } if (t < T.t) return; S.asc.delete(i); const o = S.w.wayOut(b); S.onStreet(i, o ? o.x : x, o ? o.y : y);
  }
  // busca numa área suspeita: nada na superfície depois de um tempo quer dizer que está enterrado; insistindo, a equipe acaba achando a boca do túnel
  digHint(N) {
    const S = this, A = S.A; if (N.known !== 1 || N.z >= 0) return; let n = 0; S.eachNear(N.ex, N.ey, Math.max(45, N.er), 0, j => { if (A.fac[j] === 1 && A.inb[j] === -1 && !A.z[j] && Math.hypot(A.x[j] - N.ex, A.y[j] - N.ey) < Math.max(45, N.er)) n++; }); if (n < 2) return; N.dig = (N.dig || 0) + 1;
    if (N.dig === 8) S.log('aviso', `As equipes não acharam nada na superfície${S.near1({ x: N.ex, y: N.ey })}. Deve estar debaixo da terra: um sensor sísmico mostra o ponto exato`, N.ex, N.ey); else if (N.dig >= 34) S.spotNest(N, 'tropa', 0);
  }
}
export const AS_NAME = { tunel: ['Atacando os túneis', 'Lança cargas pelas bocas dos túneis para atingir a colmeia'], telhado: ['Subindo ao telhado', 'Entra no prédio e sobe para atacar o ninho no telhado'] };
