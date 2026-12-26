// Combate de tropas a pé. O grupo compara duas coisas que consegue ver: em quanto tempo as criaturas encostam e em quanto tempo o próprio
// fogo as derruba. Daí sai a conduta: segurar a posição, recuar em lances (metade cobre, metade anda), romper contato quando não há como
// vencer, esperar quem ficou para trás ou socorrer outro grupo. Cada pessoa ainda cuida de si: quem morde e anda mais devagar não encosta.
import { SPECIES, NEST } from './species.js';
import { CATALOG } from './catalog.js';
import { ARM } from './combat.js';
import { AS_NAME } from './assault.js';
import { clamp, hyp } from './util.js';
import { matan2, mcos, msin } from './num.js';
export const TAC_NAME = { segurar: 'Atirando da posição', chegar: 'Aproximando-se para poder atirar', recuar: 'Recuando e atirando', romper: 'Rompendo contato', juntar: 'Reunindo o grupo', espera: 'Longe do perigo, à espera de uma chance', buscar: 'Procurando quem sumiu de vista', ajudar: 'Indo ajudar outro grupo', chamado: 'Atendendo a um chamado' };
const TURN = Array.from({ length: 12 }, (_, k) => [mcos(k * Math.PI / 6), msin(k * Math.PI / 6)]), FREE = { defender: 1, patrulhar: 1, perseguir: 1, proteger: 1, avancar: 1 }, CACA = 260; /* até onde a equipe que atende a um chamado segue o que viu, em metros a partir do endereço */

export class Tactics {
  initTactics() { this.tacs = new Map(); this.off = new Map(); } // conduta de cada grupo; é refeita em instantes, por isso não vai para o arquivo salvo
  // o que o grupo vê agora e o que isso significa para ele
  assess(q, e) {
    const S = this, A = S.A, t = S.t; let T = S.tacs.get(q.id); if (!T) { T = { foes: [], n: 0, k: '', x: 0, y: 0, v: 0, tb: 0, wait: 0, help: -99, aid: 0, aidT: 0, go: new Map(), tc: 99, need: 0, late: -99, js: 0, said: -99, seek: null, bl: 0 }; S.tacs.set(q.id, T); } T.at = t + .6;
    const m = q.m.filter(j => A.inb[j] === -1 && !A.ride[j] && !A.cs[j]), was = T.k; if (!m.length) { T.foes = []; T.n = 0; T.k = ''; return T; } let cx = 0, cy = 0, far = 0; for (const j of m) { cx += A.x[j]; cy += A.y[j]; } cx /= m.length; cy /= m.length; for (const j of m) far = Math.max(far, hyp(A.x[j] - cx, A.y[j] - cy)); T.cx = cx; T.cy = cy; T.far = far;
    // criaturas que alguém do grupo enxerga (ou perdeu de vista há menos de 4 s) e as que um sensor marcou
    const R = 85 * S.wx.vis, L = [], F = [], old = T.foes; S.eachNear(cx, cy, R + Math.min(40, far), 1, j => { const s = SPECIES[A.sp[j]]; if (NEST[A.sp[j]] || A.fac[j] === 5 || A.z[j] < -1) return; let d = 1e9, k = -1; for (const i of m) { const v = hyp(A.x[i] - A.x[j], A.y[i] - A.y[j]); if (v < d) { d = v; k = i; } } if (d < R) L.push({ j, k, d, v: A.stun[j] > t ? 0 : s.run * (A.slow[j] > t ? .4 : 1), far: s.reach > 8 ? s.reach : 0, hit: s.dmg / s.rof, hp: A.hp[j] / Math.max(.05, 1 - s.armor * (ARM[e.dt] ?? .5)), t, x: A.x[j], y: A.y[j], u: A.uid[j] }); });
    L.sort((a, b) => a.d - b.d); let looks = 0; for (const f of L) { if (F.length >= 24) break; if (A.fun[f.j] > t || f.d < 6 || looks++ < 18 && S.see(A.x[f.k], A.y[f.k], A.z[f.k] + 1.6, A.x[f.j], A.y[f.j], A.z[f.j] + 1)) F.push(f); else { const o = old.find(o => o.j === f.j); if (o && t - o.t < 4) { f.t = o.t; f.x = o.x; f.y = o.y; F.push(f); } } }
    T.foes = F; T.n = F.length; if (!F.length) { /* sumiram de vista: vai conferir o último lugar em que viu alguma viva */ if (old.length && was !== 'romper' && was !== 'recuar') { let b = null, bd = 1e9; for (const f of old) { const d = hyp(f.x - cx, f.y - cy); if (A.alive[f.j] && A.uid[f.j] === f.u && d < bd) { bd = d; b = f; } } if (b && e.dmg) T.seek = { x: b.x, y: b.y, t: t + 9 + bd / 2.5 }; } T.k = was === 'romper' && t < T.wait || was === 'espera' && t < T.wait ? 'espera' : was === 'buscar' || was === 'ajudar' ? was : ''; T.tc = 99; T.late = -99; T.bl = 0; return T; }
    if (m.some(j => A.tgt[j] >= 0 && A.alive[A.tgt[j]])) T.bl = 0; else if (!T.bl) T.bl = t; // desde quando ninguém do grupo tem linha de tiro
    // força do grupo e ritmo de quem se aproxima
    let dps = 0, hp = 0, run = 99; for (const j of m) { hp += A.hp[j]; run = Math.min(run, SPECIES[A.sp[j]].run * (e.x.spm || 1)); if (e.dmg && (A.ammo[j] > 0 || !e.ammo)) dps += e.dmg * S.weaponK(e.dt) * clamp((e.acc + S.accAt(A.x[j], A.y[j])) * .8, .05, .99) / Math.max(.05, e.reload * S.rofMul(cx, cy)) * (e.aoe || e.x.cone ? 2 : 1); } T.run = run;
    for (const f of F) f.tc = Math.max(0, f.d - (f.far || 2)) / Math.max(.1, f.v); F.sort((a, b) => a.tc - b.tc);
    let need = 0, late = -99, quick = 0, w = 0, shot = 0; for (const f of F) { need += dps ? f.hp / dps : 999; late = Math.max(late, need - f.tc); if (f.far) { if (f.d < f.far + 4) shot += f.hit; } else { const g = 1 / (1 + f.tc); w += g; if (f.v > run * .93) quick += g; } } T.tc = F[0].tc; T.need = need; T.late = late; T.dps = dps; const slow = !w || quick / w < .5, tol = q.order === 'proteger' || q.order === 'escoltar' ? 3 : .4, die = shot ? hp / (shot * .55) : 1e9;
    let k = 'segurar'; if (!dps) k = T.tc < (was === 'romper' ? 10 : 5) ? 'romper' : ''; /* sem arma, trabalha só longe delas */ else if (need > die * 1.4) k = 'romper'; /* troca de tiros perdida: sai da linha de visão */ else if (slow && w && late > (was === 'recuar' ? -2 : tol)) k = need / Math.max(.12, 1 - .75) > 160 || e.ammo && need * m.length > 400 ? 'romper' : 'recuar'; else if (far > 30 && m.length > 2 && T.tc > 5 && t - (T.js || t) < 8) { k = 'juntar'; if (was !== k) T.js = t; }
    if (k !== 'juntar') T.js = 0; if (q.order === 'posicao' && k !== '') k = 'segurar'; T.k = k; T.slow = slow; T.shot = shot;
    if (k === 'recuar' || k === 'romper') { if (was !== k || t > T.tb || hyp(T.x - cx, T.y - cy) < 9) { T.tb = t + 5; S.fallBack(q, T, k === 'romper'); } if (k === 'romper') T.wait = t + 25; if (late > 2 || k === 'romper') S.askHelp(q, T, e); }
    return T;
  }
  // rua para onde recuar: longe de todas elas, sem passar por perto, com continuação e, se houver, perto de apoio
  fallBack(q, T, far) {
    const S = this, A = S.A, w = S.w, R = far ? 170 : 85, F = T.foes.slice(0, 10), cx = T.cx, cy = T.cy, help = []; for (const z of S.zones) help.push([z.x, z.y, z.r + 20, 14]); for (const I of S.inst) { const e = CATALOG[I.eq]; if (e.kind === 'torre' && I.ammo > 0) help.push([I.x, I.y, Math.min(45, e.range * .5), 9]); } for (const r of S.squads.values()) if (r !== q && r.m.length && CATALOG[r.eq].dmg) help.push([A.x[r.m[0]], A.y[r.m[0]], 40, 8]);
    let b = -1, bs = -1e9; w.near(w.nhash, cx, cy, R, n => { const X = w.nx[n], Y = w.ny[n], d = hyp(X - cx, Y - cy); if (d < 16 || d > R || w.comp[n] !== w.mainComp) return; let v = -d * .1; for (const f of F) { const x = A.x[f.j], y = A.y[f.j], g = 1 / (1 + f.tc * .5), D = hyp(X - x, Y - y), k = clamp(((x - cx) * (X - cx) + (y - cy) * (Y - cy)) / (d * d), 0, 1), s = hyp(cx + (X - cx) * k - x, cy + (Y - cy) * k - y); v += (Math.min(D, 130) - Math.min(f.d, 130)) * g; if (s < 14) v -= (14 - s) * 5 * g; } if (w.aS[n + 1] - w.aS[n] < 2) v -= 12; if (S.threatAt(X, Y)) v -= 6; for (const h of help) if (hyp(X - h[0], Y - h[1]) < h[2]) v += h[3]; if (v > bs) { bs = v; b = n; } });
    if (b >= 0) { T.x = w.nx[b]; T.y = w.ny[b]; } else { let fx = 0, fy = 0; for (const f of F) { const g = 1 / (1 + f.d); fx += (cx - A.x[f.j]) * g; fy += (cy - A.y[f.j]) * g; } const l = hyp(fx, fy) || 1, p = S.freeSpot(cx + fx / l * 35, cy + fy / l * 35, 0, 30); T.x = p ? p.x : cx; T.y = p ? p.y : cy; } T.v++;
  }
  // pelo rádio, chama até dois grupos armados que estejam perto e sem combate
  askHelp(q, T, e) {
    const S = this, A = S.A, t = S.t; if (t < T.help) return; T.help = t + 18; const l = []; for (const r of S.squads.values()) { const j = r.m[0], x = CATALOG[r.eq]; if (r === q || j === undefined || !x.dmg || !FREE[r.order] || r.tr || r.lift || SPECIES[A.sp[j]].vehicle || SPECIES[A.sp[j]].mv === 2 || A.ride[j]) continue; const o = S.tacs.get(r.id), d = hyp(A.x[j] - T.cx, A.y[j] - T.cy); if (d < 240 && !(o && o.n)) l.push([d, r.id]); } l.sort((a, b) => a[0] - b[0]);
    for (const [, id] of l.slice(0, 2)) { let o = S.tacs.get(id); if (!o) o = S.assess(S.squads.get(id), CATALOG[S.squads.get(id).eq]); o.aid = q.id; o.aidT = t + 30; } if (t - T.said > 45 && (T.k === 'romper' && e.dmg || T.late > 6)) { T.said = t; S.log('aviso', `${q.name}: ${T.k === 'romper' ? 'grupo rompe contato' : 'grupo recua atirando'}${l.length ? ' e pede ajuda' : ''}`, T.cx, T.cy); }
  }
  // passo para longe de quem está quase encostando, sem ir na direção das outras; devolve 0 se estiver sem saída
  sideStep(i, T, dist, mv) {
    const S = this, A = S.A, w = S.w, x = A.x[i], y = A.y[i], N = []; for (const f of T.foes) { const d = hyp(A.x[f.j] - x, A.y[f.j] - y); if (d < 18) N.push([A.x[f.j], A.y[f.j], d]); } let b = null, bs = .15; const fr = Math.fround; for (const [c, s] of TURN) { if (!w.pass(fr(x + c * 1.3), fr(y + s * 1.3), mv) || !w.pass(fr(x + c * 2.8), fr(y + s * 2.8), mv)) continue; let v = w.pass(fr(x + c * 6), fr(y + s * 6), mv) ? .25 : -.1; for (const [X, Y, d] of N) v += (hyp(x + c * 3 - X, y + s * 3 - Y) - d) / (1 + d * .4); if (T.k === 'recuar' || T.k === 'romper') { const D = hyp(T.x - x, T.y - y); if (D > 4) v += .25 * ((T.x - x) * c + (T.y - y) * s) / D; } if (A.vx[i] || A.vy[i]) v += .12 * mcos(A.hd[i] - matan2(s, c)); if (v > bs) { bs = v; b = [c, s]; } }
    if (!b) return 0; S.move(i, x + b[0] * 5, y + b[1] * 5, dist, mv); return 1;
  }
  // devolve 1 quando a tática já decidiu o que esta pessoa faz neste passo
  tactic(i, q, e, tg, dt, mv) {
    const S = this, A = S.A, t = S.t, x = A.x[i], y = A.y[i], o = q.order; if (o === 'recuar' || A.cs[i]) return 0; let T = S.tacs.get(q.id); if (T ? t >= T.at && (T.n || T.k || S.threatAt(x, y)) : S.threatAt(x, y)) T = S.assess(q, e); if (!T) return 0;
    const c = q.m.indexOf(i), mul = S.moveMul(i), run = SPECIES[A.sp[i]].run * (e.x.spm || 1) * mul, stop = () => { A.vx[i] = A.vy[i] = 0; return 1; };
    const go = (gx, gy, sp, near) => { if (hyp(gx - x, gy - y) < near && !A.path[i]) return stop(); if (!A.path[i] || T.go.get(i) !== T.v) { if (t < A.stT[i] && T.go.get(i) === T.v) return stop(); A.stT[i] = t + .9; T.go.set(i, T.v); const a = c * 2.4, r = c ? 1.8 * Math.sqrt(c) : 0, p = S.freeSpot(gx + mcos(a) * r, gy + msin(a) * r, mv, 20); if (!p) return stop(); A.path[i] = null; if (c && !T.n) S.leadWay(q, T, gx, gy, mv); if (!(c && !T.n && S.fileIn(i, q, p.x, p.y))) S.plan(i, p.x, p.y); if (!A.path[i]) return stop(); } A.step[i] = sp / mul > 3 ? 1 : 0; const r = S.follow(i, sp / mul, dt, mv); /* follow já aplica ladeira e entulho */ if (r) A.path[i] = null; return 1; };
    if (!T.n) {
      if (T.k === 'espera') return go(T.x, T.y, run * .7, 12);
      if (T.aid && t < T.aidT && FREE[o]) { const O = S.tacs.get(T.aid); if (O && O.n && S.squads.has(T.aid)) { if (Math.abs(O.cx - T.x) + Math.abs(O.cy - T.y) > 25) { T.x = O.cx; T.y = O.cy; T.v++; } T.k = 'ajudar'; return go(T.x, T.y, run, 14); } T.aid = 0; } if (T.k === 'ajudar') { T.k = ''; A.path[i] = null; }
      const s = T.seek; if (s && t < s.t && FREE[o] && (o === 'perseguir' || o === 'avancar' || hyp(s.x - q.x, s.y - q.y) < (q.base ? CACA : q.r + e.range * .6))) { if (T.k !== 'buscar') { T.k = 'buscar'; T.x = s.x; T.y = s.y; T.v++; } if (i === q.m[0] && hyp(s.x - x, s.y - y) < 7) T.seek = null; return go(T.x, T.y, run * .6, 6); } if (T.k === 'buscar') { T.k = ''; T.seek = null; A.path[i] = null; } return 0;
    }
    // cuida de si: escudos e blindados pesados aguentam o contato; os demais mantêm a distância que a própria arma permite
    let b = null, bd = 1e9; if (o !== 'posicao') { for (const f of T.foes) { if (f.far || f.v >= run * .95 || !A.alive[f.j] || A.cs[f.j]) continue; const d = hyp(A.x[f.j] - x, A.y[f.j] - y); if (d < bd) { bd = d; b = f; } } if (b && ((e.x.hpm || 1) < 1.8 || A.hp[i] < A.mhp[i] * .4)) { const lim = clamp(3 + b.v * 2 - .8 * (A.per[i * 12] / 255 - .5), 4.5, Math.max(4.5, Math.min(12, (e.range || 30) * .45))); if (bd < lim && S.sideStep(i, T, run * dt, mv)) { A.path[i] = null; return 1; } } }
    if (T.k === 'recuar') { const hurt = A.hp[i] < A.mhp[i] * .4; if (!hurt && tg >= 0 && ((t / 1.6 | 0) + c) % 2 && bd > 9) return stop(); return go(T.x, T.y, run, 5); }
    if (T.k === 'romper') return go(T.x, T.y, run, 5);
    if (T.k === 'juntar') { const f = T.foes[0].k; if (f === i || !A.alive[f]) return stop(); return hyp(A.x[f] - x, A.y[f] - y) < 14 ? stop() : (Math.abs(A.x[f] - T.x) + Math.abs(A.y[f] - T.y) > 8 && (T.x = A.x[f], T.y = A.y[f], T.v++), go(T.x, T.y, run, 8)); }
    if (T.k === 'segurar' && tg >= 0 && A.alive[tg]) { const d = hyp(A.x[tg] - x, A.y[tg] - y); /* contra quem é mais rápido, o grupo se fecha */ if (!T.slow && T.tc > 1.2 && hyp(T.cx - x, T.cy - y) > 9 && o !== 'posicao') return S.move(i, T.cx, T.cy, run * dt, mv), 1; if (T.late > -5 || d < e.range * .6) { A.path[i] = null; return stop(); } }
    // sabe onde elas estão, dá conta delas e ninguém consegue atirar: procura um ângulo, sem largar a área que protege
    if (T.k === 'segurar' && T.bl && t - T.bl > .8 && T.late < 0 && FREE[o] && e.dmg) { const f = T.foes[0], X = A.x[f.j], Y = A.y[f.j]; if (A.alive[f.j] && A.inb[f.j] === -1 && (o === 'perseguir' || o === 'avancar' || hyp(X - q.x, Y - q.y) < (q.base ? CACA : q.r + e.range * .9))) { if (Math.abs(X - T.x) + Math.abs(Y - T.y) > 12) { T.x = X; T.y = Y; T.v++; } T.adv = t; return go(T.x, T.y, run * .85, e.range * .3); } }
    return 0;
  }
  // arma de tiro curvo não acerta quem está perto demais: quem a leva sobre rodas recua até a distância em que volta a poder atirar
  standOff(i, q, e, dt, mv) {
    const S = this, A = S.A, w = S.w, t = S.t, m = e.x.minr, x = A.x[i], y = A.y[i]; let Z = S.off.get(i); if (!Z) S.off.set(i, Z = { at: 0, go: 0, x: 0, y: 0 });
    if (t >= Z.at) {
      Z.at = t + .8; const N = []; S.eachNear(x, y, m * 1.1, 1, j => { if (NEST[A.sp[j]] || A.fac[j] === 5 || A.z[j] < -1) return; const d = hyp(A.x[j] - x, A.y[j] - y); if (d < 14 || S.see(x, y, 2, A.x[j], A.y[j], A.z[j] + 1)) N.push([A.x[j], A.y[j]]); }); if (!N.length) { if (Z.go) A.path[i] = null; Z.go = 0; return 0; }
      if (!Z.go || !A.path[i] || hyp(Z.x - x, Z.y - y) < 9) {
        const R = m * 2.4 + 30; let b = -1, bs = -1e9; w.near(w.nhash, x, y, R, n => { const X = w.nx[n], Y = w.ny[n], d = hyp(X - x, Y - y); if (d < 18 || d > R || w.comp[n] !== w.mainComp) return; let v = -d * .12, lo = 1e9; for (const [a, c] of N) { const k = clamp(((a - x) * (X - x) + (c - y) * (Y - y)) / (d * d), 0, 1), s = hyp(x + (X - x) * k - a, y + (Y - y) * k - c); lo = Math.min(lo, hyp(X - a, Y - c)); if (s < 14) v -= (14 - s) * 5; } v += Math.min(lo, m * 1.7) - .1 * Math.max(0, hyp(X - q.x, Y - q.y) - q.r - m); if (S.threatAt(X, Y)) v -= 8; if (v > bs) { bs = v; b = n; } });
        Z.go = 0; if (b < 0) return 0; A.path[i] = null; S.plan(i, w.nx[b], w.ny[b]); if (!A.path[i]) return 0; Z.go = 1; Z.x = w.nx[b]; Z.y = w.ny[b]; S.stats.standoff = (S.stats.standoff || 0) + 1;
      }
    }
    if (!Z.go || !A.path[i]) return 0; A.step[i] = 1; if (S.follow(i, SPECIES[A.sp[i]].run * (e.x.spm || 1), dt, mv)) { A.path[i] = null; Z.go = 0; Z.at = t; } return 1;
  }
  // quem puxa a fila escolhe o caminho antes dos demais; sem isso, num cruzamento cada um iria por um lado
  leadWay(q, T, gx, gy, mv) { const A = this.A, L = q.m[0]; if (T.go.get(L) === T.v && A.path[L] || !A.alive[L] || A.inb[L] !== -1 || A.cs[L] || SPECIES[A.sp[L]].mv !== mv) return; const p = this.freeSpot(gx, gy, mv, 20); if (!p) return; T.go.set(L, T.v); A.stT[L] = this.t + .9; A.path[L] = null; this.plan(L, p.x, p.y); }
  // o grupo anda junto: quem não puxa a fila segue o caminho de quem puxa, em equipes de cinco
  fileIn(i, q, gx, gy) {
    const S = this, A = S.A, c = q.m.indexOf(i); if (c < 1) return 0; const L = q.m[c % 5 ? c - c % 5 : 0], p = A.path[L]; if (!p || hyp(A.x[L] - A.x[i], A.y[L] - A.y[i]) > 24) return 0; const n = p.length; if (hyp(p[n - 2] - gx, p[n - 1] - gy) > Math.max(30, q.r)) return 0; const k = Math.min(A.pi[L], n - 2), mv = SPECIES[A.sp[i]].mv; if (!S.nav.clearWalk(A.x[i], A.y[i], p[k], p[k + 1], mv)) return 0; const o = p.slice(k); if (o.length > 2 && S.nav.clearWalk(o[o.length - 4], o[o.length - 3], gx, gy, mv)) { o[o.length - 2] = gx; o[o.length - 1] = gy; } A.path[i] = o; A.pi[i] = 0; return 1;
  }
  // em quem atirar: quem encosta antes, sem que o grupo inteiro gaste munição na mesma criatura
  aim(i, q, e) {
    const S = this, A = S.A, T = S.tacs.get(q.id); if (!T || !T.n || e.x.minr) return -2; const x = A.x[i], y = A.y[i], z = A.z[i] + 1.7, md = 0, l = []; for (const f of T.foes) { const j = f.j; if (!A.alive[j] || A.inb[j] !== -1 || A.fac[j] < 2) continue; const d = hyp(A.x[j] - x, A.y[j] - y); if (d > e.range || d < md || !S.canHit(e, j, z)) continue; let n = 0; for (const m of q.m) if (m !== i && A.tgt[m] === j) n++; const per = Math.max(1, Math.ceil(f.hp / Math.max(1, e.dmg * 2.5))); l.push([Math.max(0, d - (f.far || 2)) / Math.max(.3, f.v) + (n >= per ? 3 + n : 0) + d * .02, j]); } if (!l.length) return -2; l.sort((a, b) => a[0] - b[0]); for (let k = 0; k < Math.min(5, l.length); k++) { const j = l[k][1]; if (S.see(x, y, z, A.x[j], A.y[j], A.z[j] + 1)) return j; } return -2;
  }
  // explicação para o painel de seleção
  tacText(q) {
    if (CATALOG[q.eq].x.minr && this.off.get(q.m[0])?.go) return { n: 'Abrindo distância para poder atirar', x: `Este armamento não acerta quem está a menos de ${CATALOG[q.eq].x.minr} m.` };
    if (q.as && this.t - q.as.t < 9) return { n: AS_NAME[q.as.k][0], x: AS_NAME[q.as.k][1] };
    const T = this.tacs.get(q.id), c = q.base && this.sos.find(c => c.id === q.base.c); if (!T || !T.k) return q.base ? { n: TAC_NAME.chamado, x: q.base.a ? 'Chegou ao lugar e confere se ainda há perigo' : q.base.k ? 'Segue a indicação de quem viu para onde as criaturas foram' : c ? `${c.n} ${c.n === 1 ? 'pessoa avisou' : 'avisos'} sobre ${c.hos > 1 ? 'criaturas' : 'uma criatura'}${this.near1(c)}` : 'A caminho do lugar indicado' } : null; const n = T.n, s = v => v < 1 ? 'menos de 1 s' : `${Math.round(v)} s`, who = `${n} ${n === 1 ? 'criatura à vista' : 'criaturas à vista'}`; let x = ''; if (T.k === 'segurar' && T.bl && this.t - (T.adv || -9) < 1.5) return { n: TAC_NAME.chegar, x: `${who}, ainda sem linha de tiro` }; if (T.k === 'segurar') x = `${who}. O fogo do grupo derruba todas em cerca de ${s(T.need)}, antes de encostarem`; if (T.k === 'segurar' && T.late > .4) x = `${who}. São mais rápidas: correr delas seria pior do que atirar junto do grupo`; if (T.k === 'recuar') x = `${who}, a primeira a ${s(T.tc)}. O grupo precisa de uns ${s(T.need)} para derrubar todas e recua para ganhar esse tempo`; if (T.k === 'romper') x = T.dps ? T.shot ? `${who}. O grupo perderia esta troca de tiros e sai da linha de visão` : `${who}. São demais para a munição e o fogo do grupo` : `${who}. Sem armas, a equipe se afasta até o caminho ficar livre`; if (T.k === 'juntar') x = 'Parte do grupo ficou para trás; quem está na frente espera antes de avançar'; if (T.k === 'espera') x = 'Mantém distância e volta quando houver chance'; if (T.k === 'buscar') x = 'Viu uma criatura há pouco e vai conferir onde ela sumiu'; if (T.k === 'ajudar') x = `${this.squads.get(T.aid)?.name || 'Outro grupo'} pediu ajuda pelo rádio`; return { n: TAC_NAME[T.k], x };
  }
}
