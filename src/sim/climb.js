// Navegação vertical: que fachadas dão apoio, por onde se sobe, como se passa de um telhado a outro e por onde se entra pelo alto.
// Só as espécies com a característica "climb" (species.js) usam isto. A posição é real: A.z é a altura, A.cb o prédio (+1) e A.cs a situação.
import { SPECIES, CLIMBERS } from './species.js';
import { F, ringArea } from './world.js';
import { MEM, SRC } from './agents.js';
import { MAT, facade, isCold } from './facade.js';
import { ACTIONS } from './actions.js';
import { OPS } from './brain.js';
import { clamp, h01, Heap, hyp } from './util.js';
export const WIN = 16, HATCH = 44; // resistência de uma janela alta e da porta do telhado
const RUN = 0, OK = 1, FAIL = 2, JMAX = 12;
export const CS = { RUA: 0, FACHADA: 1, TELHADO: 2, AR: 3, QUEDA: 4 };
export const CS_NAME = ['', 'Na fachada', 'No telhado', 'Saltando', 'Caindo'];
const gap = (S, i, x, y) => hyp(x - S.A.x[i], y - S.A.y[i]), still = (S, i) => { S.A.vx[i] = S.A.vy[i] = 0; };
const UP = new Set(['scale', 'pounce', 'uphunt', 'perch', 'rooftrail', 'hideup', 'roofshoot', 'descend', 'rest', 'scream', 'healband', 'mind']), CLOSE = /^(chase|surround|abduct|shoot|stalk)$/;
export class Climb {
  initClimb() {
    this.faceC = new Map(); this.linkC = new Map(); this.cl = new Map(); this.fly = new Map(); this.upHp = new Map(); this.upB = new Map(); this.coat = new Map(); this.spike = new Map(); this.upHit = new Map(); this.scratch = new Map(); this.clH = new Heap(256); this.climbB = 0; this.nCl = 0;
    const w = this.w, cold = isCold(this.city); if (!w.bmat) { w.bmat = new Uint8Array(w.nb); for (let b = 0; b < w.nb; b++) w.bmat[b] = facade(w.bcls[b], w.bh[b], b, cold); }
  }
  climbers() { let n = 0; for (const k of CLIMBERS) n += this.count[k]; return n; }
  // ---------- superfícies ----------
  // apoio que a fachada oferece agora: o material conta, mas chuva, gelo, rachaduras, tecido de infestação e película também
  grip(b) {
    const w = this.w, W = this.wx; let g = MAT[w.bmat[b]].g; if (w.bst[b] === 1) g += .16; g *= 1 - .3 * W.wet; g -= .22 * W.ice; if (this.coat.size && (this.coat.get(b) || 0) > this.t) g -= .6; if (this.heldB.has(b)) g += .2; return clamp(g, 0, 1);
  }
  canClimb(s, b) { const w = this.w, C = s.climb; return !!C && w.bst[b] < 2 && w.bh[b] <= C.max && w.bfire[b] < .35 && this.grip(b) >= C.min && this.faces(b).length > 0; }
  // pontos da fachada com chão livre embaixo: x,y no chão · ax,ay na parede · rx,ry já no telhado · a: direção de quem olha para a parede
  faces(b) {
    let L = this.faceC.get(b); if (L) return L; L = []; const w = this.w, p = w.bring[b], n = p.length, sg = ringArea(p) > 0 ? 1 : -1, all = [];
    for (let k = 0; k < n; k += 2) { const q = (k + 2) % n, ex = p[q] - p[k], ey = p[q + 1] - p[k + 1], l = hyp(ex, ey); if (l < 1.4) continue; const nx = ey / l * sg, ny = -ex / l * sg, m = clamp(Math.round(l / 8), 1, 5); for (let j = 0; j < m; j++) all.push([p[k] + ex * (j + .5) / m, p[k + 1] + ey * (j + .5) / m, nx, ny]); }
    const st = Math.max(1, Math.ceil(all.length / 20)); for (let k = 0; k < all.length; k += st) { const [mx, my, nx, ny] = all[k]; for (const o of [1.2, 2.3, 3.4]) { const X = mx + nx * o, Y = my + ny * o; if (X < 1 || Y < 1 || X > w.W - 1 || Y > w.H - 1) break; const c = w.cell(X, Y); if (w.gb[c] >= 0 && w.gb[c] !== b) break; if (!w.pass(X, Y, 7)) continue; const R = this.roofSpot(b, mx - nx * 1.3, my - ny * 1.3); if (R) L.push({ x: X, y: Y, ax: mx + nx * .45, ay: my + ny * .45, rx: R.x, ry: R.y, a: Math.atan2(-ny, -nx) }); break; } }
    this.faceC.set(b, L); return L;
  }
  // face mais próxima de um ponto. wall: compara com a parede (quem já está nela) em vez do chão
  faceNear(b, x, y, wall = 0, out = 0) { const w = this.w; let r = null, bd = 1e12; /* out: quanto pesa cair num pátio sem saída para a rua */ for (const f of this.faces(b)) { const d = wall ? (f.ax - x) ** 2 + (f.ay - y) ** 2 : (f.x - x) ** 2 + (f.y - y) ** 2 + (out && w.own[w.cell(f.x, f.y)] < 0 ? out : 0); if (d < bd && w.pass(f.x, f.y, 7)) { bd = d; r = f; } } return r; }
  // ---------- telhados ----------
  roofSpot(b, x, y) { // ponto do telhado de b mais próximo de (x, y); null quando o prédio não tem área própria no mapa
    const w = this.w, cs = w.cs, gw = w.gw, gh = w.gh, gb = w.gb; if (x > 0 && y > 0 && x < w.W && y < w.H && gb[w.cell(x, y)] === b) return { x, y };
    const cx = x / cs | 0, cy = y / cs | 0, R = Math.min(70, Math.ceil((w.brad[b] + hyp(w.bx[b] - x, w.by[b] - y)) / cs) + 1); let r = null, bd = 1e12;
    for (let k = 1; k <= R; k++) { for (let j = -k; j <= k; j++) for (const [u, v] of Math.abs(j) === k ? Array.from({ length: 2 * k + 1 }, (_, q) => [q - k, j]) : [[-k, j], [k, j]]) { const X = cx + u, Y = cy + v; if (X < 0 || Y < 0 || X >= gw || Y >= gh || gb[Y * gw + X] !== b) continue; const px = (X + .5) * cs, py = (Y + .5) * cs, d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; r = { x: px, y: py }; } } if (r) break; }
    return r;
  }
  roofPath(b, x0, y0, x1, y1) { // caminho sobre o telhado, sem sair do contorno do prédio
    const w = this.w, cs = w.cs, gw = w.gw, gb = w.gb, d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / (cs * .5)); let ok = 1; for (let i = 1; i < n; i++) if (gb[w.cell(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)] !== b) { ok = 0; break; } if (ok) return [x1, y1];
    const a = w.cell(x0, y0), z = w.cell(x1, y1), from = new Map([[a, -1]]), Q = [a]; let h = 0; while (h < Q.length && Q.length < 6000) { const c = Q[h++]; if (c === z) break; for (let k = 0; k < 8; k++) { const v = c + w.dlt[k]; if (from.has(v) || gb[v] !== b) continue; from.set(v, c); Q.push(v); } }
    if (!from.has(z)) return null; const r = []; for (let c = from.get(z); c !== undefined && c !== a && c !== -1; c = from.get(c)) r.push(c); r.reverse(); const o = []; for (let k = 1; k < r.length; k += 2) o.push((r[k] % gw + .5) * cs, ((r[k] / gw | 0) + .5) * cs); o.push(x1, y1); return o;
  }
  roofGo(i, b, tx, ty, v, dt) { // anda pelo telhado até o ponto
    const A = this.A; if (!A.path[i]) { const p = this.roofPath(b, A.x[i], A.y[i], tx, ty); if (!p) return FAIL; A.path[i] = p; A.pi[i] = 0; }
    const p = A.path[i]; let left = v * dt * (A.slow[i] > this.t ? .4 : 1); while (A.pi[i] < p.length) { const k = A.pi[i], dx = p[k] - A.x[i], dy = p[k + 1] - A.y[i], d = hyp(dx, dy); if (d <= left) { A.x[i] = p[k]; A.y[i] = p[k + 1]; left -= d; A.pi[i] += 2; continue; } A.x[i] += dx / d * left; A.y[i] += dy / d * left; A.hd[i] = Math.atan2(dy, dx); A.vx[i] = dx / d * v; A.vy[i] = dy / d * v; return RUN; } A.path[i] = null; still(this, i); return OK;
  }
  // telhados vizinhos ao alcance de um salto: vão entre os dois contornos e os pontos mais próximos (a: neste prédio, b: no vizinho)
  jumps(b) {
    let L = this.linkC.get(b); if (L) return L; L = []; const w = this.w, P = w.bring[b], X = w.bx[b], Y = w.by[b], R = w.brad[b] + JMAX, seen = [];
    const seg = (px, py, Q, out, sw) => { for (let k = 0, n = Q.length; k < n; k += 2) { const j = (k + 2) % n, ax = Q[k], ay = Q[k + 1], dx = Q[j] - ax, dy = Q[j + 1] - ay, l = dx * dx + dy * dy || 1; let f = ((px - ax) * dx + (py - ay) * dy) / l; f = f < 0 ? 0 : f > 1 ? 1 : f; const qx = ax + dx * f, qy = ay + dy * f, d = (qx - px) ** 2 + (qy - py) ** 2; if (d < out.d) { out.d = d; if (sw) { out.ax = qx; out.ay = qy; out.bx = px; out.by = py; } else { out.ax = px; out.ay = py; out.bx = qx; out.by = qy; } } } };
    w.near(w.bhash, X, Y, R + 90, k => { if (k !== b && hyp(w.bx[k] - X, w.by[k] - Y) < R + w.brad[k]) seen.push(k); });
    for (const k of seen) { const Q = w.bring[k], o = { k, d: 1e12, ax: 0, ay: 0, bx: 0, by: 0 }; for (let q = 0; q < P.length; q += 2) seg(P[q], P[q + 1], Q, o, 0); for (let q = 0; q < Q.length; q += 2) seg(Q[q], Q[q + 1], P, o, 1); o.d = Math.sqrt(o.d); if (o.d <= JMAX) L.push(o); }
    this.linkC.set(b, L); return L;
  }
  // dá para saltar do telhado de u para o de v? devolve os segundos que custa, ou 0 quando não dá
  hopCost(s, u, L, v) {
    const w = this.w, C = s.climb, W = this.wx; if (w.bst[v] >= 2 || w.bfire[v] > .35 || L.d > C.jump * (1 - .25 * W.wet - .3 * W.ice)) return 0; const dh = w.bh[v] - w.bh[u]; if (dh > 1.2) return this.canClimb(s, v) ? 1.4 + dh / C.v : 0; return -dh > C.drop * 1.3 ? 0 : 1.4;
  }
  // caminho mais rápido até o telhado de b, partindo da rua (x, y) ou do telhado "from": pode subir por um vizinho e saltar.
  // É assim que um prédio de vidro, que ninguém escala, deixa de ser seguro quando há um de tijolo encostado
  roofWay(s, x, y, from, b) {
    const w = this.w, C = s.climb, H = this.clH, dist = new Map([[b, 0]]), nx = new Map(), done = new Set(); let best = 90, start = -1, face = null, n = 0; H.clear(); H.push(0, b);
    while (H.n && n++ < 60) {
      const u = H.pop(), c = H.topKey; if (done.has(u)) continue; done.add(u); if (c >= best) break; if (u === from) { best = c; start = u; face = null; break; }
      if (from < 0 && this.canClimb(s, u)) { const f = this.faceNear(u, x, y); if (f) { const t = hyp(f.x - x, f.y - y) * 1.25 / s.run + w.bh[u] / C.v + c; if (t < best) { best = t; start = u; face = f; } } }
      for (const L of this.jumps(u)) { const k = L.k; if (done.has(k) || w.bst[k] >= 2) continue; const q = this.hopCost(s, k, L, u); if (!q) continue; const t = c + q + hyp(w.bx[u] - w.bx[k], w.by[u] - w.by[k]) / (s.run * .8); if (t < (dist.get(k) ?? 1e9) && t < best) { dist.set(k, t); nx.set(k, u); H.push(t, k); } }
    }
    if (start < 0) return null; const hops = [start]; for (let u = start; u !== b;) { u = nx.get(u); if (u === undefined || hops.length > 40) return null; hops.push(u); } return { t: best, F: face, hops };
  }
  winZ(b) { const h = this.w.bh[b]; return h < 5.6 ? 0 : 4.4; } // altura das primeiras janelas acima do térreo
  topHp(b, win) { const q = this.upHp.get(b); return (q ? q[win ? 0 : 1] : win ? WIN : HATCH) + (this.upB.get(b) || 0) * (win ? 1 : .5); }
  // plano completo de subida: por qual fachada, até onde e por qual entrada
  wayUp(i, b, win) {
    const A = this.A, w = this.w, s = SPECIES[A.sp[i]], C = s.climb, x = A.x[i], y = A.y[i], on = A.cs[i] ? A.cb[i] - 1 : -1, hit = (s.bdmg + 2) / s.rof, z = win ? this.winZ(b) : 0; let r = null;
    if (z && (on < 0 || on === b && A.cs[i] === 1 && A.z[i] <= z + 1) && this.canClimb(s, b)) { const f = on === b ? this.faceNear(b, x, y, 1) : this.faceNear(b, x, y); if (f) r = { b, win, F: f, z, hops: [b], h: 0, try: 0, t: (on === b ? 0 : hyp(f.x - x, f.y - y) * 1.25 / s.run) + z / C.v + this.topHp(b, 1) / hit }; }
    const W = this.roofWay(s, x, y, on, b); if (W) { const t = W.t + (win ? this.topHp(b, 0) / hit : 0); if (!r || t < r.t) r = { b, win, F: W.F || (A.cs[i] === 1 ? this.faceNear(on, x, y, 1) : null), z: 0, hops: W.hops, h: 0, try: 0, t }; } return r;
  }
  // ---------- movimento vertical ----------
  climbV(i, b, s) { const A = this.A, C = s.climb; return C.v * (.72 + .8 * clamp(this.grip(b) - C.min, 0, .4)) * (A.slow[i] > this.t ? .45 : 1) * (A.hp[i] < A.mhp[i] * .35 ? .6 : 1) * (A.flags[i] & 128 ? .6 : 1); }
  grab(i, b, f) { const A = this.A; A.cs[i] = CS.FACHADA; A.cb[i] = b + 1; A.flags[i] |= 64; A.x[i] = f.ax; A.y[i] = f.ay; A.hd[i] = f.a; A.path[i] = null; still(this, i); this.stats.climbs = (this.stats.climbs || 0) + 1; this.ev({ t: 'escalou', x: f.ax, y: f.ay, z: A.z[i], s: A.sp[i] }); }
  onRoof(i, b, x, y) { const A = this.A; A.cs[i] = CS.TELHADO; A.cb[i] = b + 1; A.flags[i] &= ~64; A.x[i] = x; A.y[i] = y; A.z[i] = this.w.bh[b]; A.path[i] = null; still(this, i); }
  onStreet(i, x, y) { const A = this.A, w = this.w; if (!w.pass(Math.fround(x), Math.fround(y), SPECIES[A.sp[i]].mv === 7 ? 7 : 0)) { const f = this.freeSpot(x, y, 0, 40); if (f) { x = f.x; y = f.y; } } A.cs[i] = CS.RUA; A.cb[i] = 0; A.flags[i] &= ~64; A.x[i] = x; A.y[i] = y; A.z[i] = 0; A.path[i] = null; still(this, i); this.cl.delete(i); }
  // salto: arco real entre dois pontos. k: telhado, fachada, rua, presa ou queda
  leap(i, x1, y1, z1, k, o = {}) { const A = this.A, d = gap(this, i, x1, y1), T = k === 'queda' ? Math.max(.25, Math.sqrt(2 * Math.max(.1, A.z[i]) / 9.8)) : clamp(d / 9 + .28 + Math.max(0, A.z[i] - z1) * .035, .3, 1.7); this.fly.set(i, { x0: A.x[i], y0: A.y[i], z0: A.z[i], x1, y1, z1, t0: this.t, T, k, d, ...o }); A.cs[i] = k === 'queda' ? CS.QUEDA : CS.AR; A.flags[i] &= ~64; A.path[i] = null; if (k !== 'queda' && d > .1) A.hd[i] = Math.atan2(y1 - A.y[i], x1 - A.x[i]); }
  fall(i, why) { // solta-se da parede ou do telhado
    const A = this.A, b = A.cb[i] - 1; if (b < 0 || A.cs[i] === CS.QUEDA) return; const f = this.faceNear(b, A.x[i], A.y[i], 0, SPECIES[A.sp[i]].climb ? 0 : 60) || this.freeSpot(A.x[i], A.y[i], 0, 60) || { x: A.x[i], y: A.y[i] }; this.leap(i, f.x, f.y, 0, 'queda', { why }); this.cl.delete(i); this.stats.falls = (this.stats.falls || 0) + 1;
  }
  hitGround(i, h) { // efeito da queda, conforme a altura e o que o corpo aguenta
    const A = this.A, s = SPECIES[A.sp[i]], safe = s.climb ? s.climb.drop : 2.2, q = h - safe; if (q <= 0) return; this.ev({ t: 'caiu', x: A.x[i], y: A.y[i], s: A.sp[i], h }); A.stun[i] = Math.max(A.stun[i], this.t + Math.min(3, .5 + q * .12)); this.hurt(i, s.climb ? A.mhp[i] * Math.min(1.2, q * .055) / (1 - s.armor * .5) : q * 11, 'queda');
  }
  flight(i) {
    const A = this.A, Q = this.fly.get(i); if (!Q) { this.onStreet(i, A.x[i], A.y[i]); return; } const f = clamp((this.t - Q.t0) / Q.T, 0, 1), x0 = A.x[i], y0 = A.y[i]; if (Q.k === 'presa' && Q.j >= 0 && A.alive[Q.j] && f < .7) { Q.x1 += clamp(A.x[Q.j] - Q.x1, -.35, .35); Q.y1 += clamp(A.y[Q.j] - Q.y1, -.35, .35); }
    A.x[i] = Q.x0 + (Q.x1 - Q.x0) * f; A.y[i] = Q.y0 + (Q.y1 - Q.y0) * f; A.z[i] = Q.k === 'queda' ? Q.z0 * (1 - f * f) : Q.z0 + (Q.z1 - Q.z0) * f + 4 * (.7 + .1 * Q.d) * f * (1 - f); if (Q.k !== 'queda' && Q.z0 > 2) { const w = this.w, c = w.cell(A.x[i], A.y[i]), b = w.g[c] & 1 ? w.gb[c] : -1; if (b >= 0 && w.bst[b] < 2 && w.bh[b] <= Q.z0 + .5 && A.z[i] < w.bh[b]) A.z[i] = w.bh[b]; } /* só começa a cair depois de passar da beirada */ A.vx[i] = (A.x[i] - x0) / this.sdt; A.vy[i] = (A.y[i] - y0) / this.sdt; if (f < 1) return;
    this.fly.delete(i); const h = Q.z0 - Q.z1; if (Q.k === 'telhado' || Q.k === 'fachada') { this.stats.jumps = (this.stats.jumps || 0) + 1; if (this.w.bst[Q.b] >= 2) { A.cb[i] = Q.b + 1; A.cs[i] = CS.TELHADO; this.fall(i, 'desabou'); return; } if (Q.k === 'telhado') { this.onRoof(i, Q.b, Q.x1, Q.y1); this.ev({ t: 'pousou', x: Q.x1, y: Q.y1, z: Q.z1, s: A.sp[i] }); this.noise(Q.x1, Q.y1, 14, 0, 0); if (A.fac[i] > 1) { this.wire(i, Q.b); if (!A.alive[i] || A.cs[i] !== CS.TELHADO) return; } if (h > (SPECIES[A.sp[i]].climb?.drop ?? 2.2)) this.hitGround(i, h); } else { this.grab(i, Q.b, { ax: Q.x1, ay: Q.y1, a: Q.a }); A.z[i] = Q.z1; } return; }
    const top = Q.k === 'presa' && Q.on > 0 ? Q.on - 1 : -1; if (top >= 0 && this.w.bst[top] < 2) this.onRoof(i, top, Q.x1, Q.y1); else this.onStreet(i, Q.x1, Q.y1); this.ev({ t: 'pousou', x: A.x[i], y: A.y[i], z: A.z[i], s: A.sp[i] });
    if (Q.k === 'presa') { const j = Q.j, s = SPECIES[A.sp[i]]; this.stats.pounces = (this.stats.pounces || 0) + 1; if (j >= 0 && A.alive[j] && A.inb[j] === -1 && gap(this, i, A.x[j], A.y[j]) < 2.6 + s.size * .4 && Math.abs(A.z[j] - A.z[i]) < 2.5) { A.stun[j] = Math.max(A.stun[j], this.t + .9); this.hurt(j, s.dmg * 1.6 * this.rng.range(.8, 1.2), 'corpo', i, s.infect); } }
    this.hitGround(i, h);
  }
  // sobe até o telhado de b, ou até uma janela alta dele: vai ao pé da fachada, escala e, se for preciso, salta de telhado em telhado
  ascend(i, b, win, dt) {
    const S = this, A = S.A, w = S.w, s = SPECIES[A.sp[i]], C = s.climb, on = A.cb[i] - 1; let T = S.cl.get(i); if (A.cs[i] === CS.TELHADO && on === b) { S.cl.delete(i); return OK; }
    if (!T || T.b !== b || T.win !== win || A.cs[i] === CS.TELHADO && T.hops[T.h] !== on || A.cs[i] === CS.FACHADA && (T.hops[T.h] !== on || !T.F)) { if (S.climbB <= 0) return RUN; S.climbB--; T = S.wayUp(i, b, win); if (!T) { S.cl.delete(i); return FAIL; } S.cl.set(i, T); A.path[i] = null; }
    if (!A.cs[i]) {
      const f = T.F; if (!f) { S.cl.delete(i); return FAIL; } if (gap(S, i, f.x, f.y) > 1.6) { if (!A.path[i]) { if (T.try++ > 3) { S.cl.delete(i); return FAIL; } const p = S.plan(i, f.x, f.y); if (p === null) { T.try--; return RUN; } if (!p) { S.cl.delete(i); return FAIL; } } if (S.follow(i, S.spd(i, 1), dt, s.mv) === FAIL) { S.cl.delete(i); return FAIL; } return RUN; }
      if (!S.canClimb(s, T.hops[T.h])) { S.cl.delete(i); return FAIL; } S.grab(i, T.hops[T.h], f); return RUN;
    }
    if (A.cs[i] === CS.FACHADA) {
      const top = T.z && T.h === T.hops.length - 1 ? T.z : w.bh[on]; if (S.slip(i, on, s, dt)) return RUN; A.z[i] = Math.min(top, A.z[i] + S.climbV(i, on, s) * dt); A.hd[i] = T.F.a; A.vx[i] = A.vy[i] = 0; S.heardClimb(i, on); if (A.z[i] < top - 1e-3) return RUN; if (T.z && T.h === T.hops.length - 1) return OK; S.onRoof(i, on, T.F.rx, T.F.ry); S.wire(i, on); return RUN;
    }
    const v = T.hops[T.h + 1]; if (v === undefined) { S.cl.delete(i); return RUN; } const r = S.hopTo(i, on, v, dt); if (r === FAIL) { S.cl.delete(i); return FAIL; } if (r === OK) { T.h++; T.F = S.fly.get(i)?.F || null; } return RUN;
  }
  // anda até a beira e salta para o telhado vizinho; OK = saltou
  hopTo(i, u, v, dt) {
    const S = this, A = S.A, w = S.w, s = SPECIES[A.sp[i]], C = s.climb, L = S.jumps(u).find(l => l.k === v); if (!L || !S.hopCost(s, u, L, v)) return FAIL; const p = S.roofSpot(u, L.ax, L.ay); if (!p) return FAIL;
    if (gap(S, i, p.x, p.y) > .9) { const r = S.roofGo(i, u, p.x, p.y, S.spd(i, 1) * .85, dt); return r === FAIL ? FAIL : RUN; }
    const dh = w.bh[v] - w.bh[u], W = S.wx, risk = clamp((L.d / C.jump - .7) * .16 + .1 * W.wet + .18 * W.ice + .12 * Math.max(0, W.gust - .5), 0, .5) * (1 - .6 * s.int), q = S.roofSpot(v, L.bx, L.by), a = Math.atan2(L.d > .3 ? L.by - L.ay : w.by[v] - w.by[u], L.d > .3 ? L.bx - L.ax : w.bx[v] - w.bx[u]); if (!q) return FAIL;
    if (L.d > 1.2 && S.rng.next() < risk) { S.fall(i, 'errou o salto'); return OK; }
    if (dh > 1.2) S.leap(i, L.bx, L.by, w.bh[u] + .4, 'fachada', { b: v, a, F: { ax: L.bx, ay: L.by, rx: q.x, ry: q.y, a } }); else S.leap(i, q.x, q.y, w.bh[v], 'telhado', { b: v }); return OK;
  }
  wire(i, b) { const A = this.A, v = this.spike.get(b); if (!(v > 0) || A.fac[i] < 2) return; const d = this.rng.range(16, 30); if (v - d > 0) this.spike.set(b, v - d); else this.spike.delete(b); this.stats.wire = (this.stats.wire || 0) + 1; this.hurt(i, d, 'corte'); if (A.alive[i] && A.cs[i] === CS.TELHADO && this.rng.next() < .45) this.fall(i, 'arame'); } // arame farpado na beira do telhado
  // aviso do sensor de fachada: quem está no prédio fica sabendo na hora
  warnTop(b) { if (b < 0 || (this.scratch.get(-1 - b) || -99) > this.t - 20) return; this.scratch.set(-1 - b, this.t); const f = j => { if (this.A.fac[j] !== 0) return; this.learnClimb(j, 'oficial'); this.alert(j, { c: 'arranhao', x: this.w.bx[b], y: this.w.by[b] }, 2); }; this.eachOcc(b, f); }
  slip(i, b, s, dt) { // perde o apoio? depende da folga entre o que a parede oferece e o que a espécie precisa, do vento e dos ferimentos
    const A = this.A, w = this.w, g = this.grip(b) - s.climb.min; if (w.bst[b] >= 2 || w.bfire[b] > .5 || g < -.05) { this.fall(i, w.bfire[b] > .5 ? 'fogo' : 'sem apoio'); return true; } if (s.climb.emp) return false;
    const p = .014 * Math.max(0, (.16 - g) / .16) + .03 * Math.max(0, this.wx.gust - .62) + (A.hp[i] < A.mhp[i] * .3 ? .012 : 0); if (p > 0 && this.rng.next() < p * dt) { this.fall(i, 'escorregou'); return true; } return false;
  }
  joltUp(i, dmg, type) { const A = this.A, C = SPECIES[A.sp[i]].climb; if (A.cs[i] === CS.FACHADA && (dmg > A.mhp[i] * .2 || (type === 'explosivo' || type === 'impacto' || type === 'agua' || type === 'sonico') && dmg > 6 || C?.emp && (type === 'emp' || type === 'eletrico'))) this.fall(i, 'atingida'); }
  // quem está dentro pode ouvir a parede sendo arranhada
  heardClimb(i, b) { if ((this.tick + i) % 10) return; const A = this.A, l = this.occ.get(b); if (!l) return; this.scratch.set(b, this.t); for (const j of l.slice(0, 40)) if (A.fac[j] === 0 && this.rng.next() < (this.night ? .16 : .09) * this.hearMul) { this.remember(j, MEM.NOISE, A.x[i], A.y[i], .45, { s: SRC.OUVIU, r: 11 }); this.alert(j, { c: 'arranhao', x: A.x[i], y: A.y[i] }, A.kn[j] & 1 ? 3 : 1); } }
  // desce para a rua pela fachada, com um salto curto ou, sem outra saída, por dentro do prédio
  down(i, dt) {
    const S = this, A = S.A, w = S.w, s = SPECIES[A.sp[i]], C = s.climb, u = A.cb[i] - 1; if (!A.cs[i] || u < 0) return OK; if (!C) return S.byStairs(i, u, dt);
    if (A.cs[i] === CS.FACHADA) { if (S.slip(i, u, s, dt)) return RUN; A.z[i] -= S.climbV(i, u, s) * 1.5 * dt; A.vx[i] = A.vy[i] = 0; if (A.z[i] > .15) return RUN; const f = S.faceNear(u, A.x[i], A.y[i], 1); S.onStreet(i, f ? f.x : A.x[i], f ? f.y : A.y[i]); return OK; }
    let T = S.cl.get(i); if (!T || !T.down || T.u !== u) { if (S.climbB <= 0) return RUN; S.climbB--; T = { down: 1, u, F: null, v: -1 }; const low = w.bh[u] <= C.drop, j = A.tgt[i], z = j >= 0 && A.alive[j], gx = z ? A.x[j] : A.x[i], gy = z ? A.y[j] : A.y[i], f = S.faceNear(u, gx, gy, 0, z && !S.w.toRoad(gx, gy) ? 0 : 2500); /* desce do lado de quem persegue e não volta para um poço sem saída, a não ser que a presa esteja nele */ if (f && (low || S.canClimb(s, u))) { T.F = f; T.low = low; } else { let bs = 1e9; for (const L of S.jumps(u)) if (S.hopCost(s, u, L, L.k) && w.bh[L.k] <= w.bh[u] + 1.2 && (w.bh[L.k] <= C.drop || S.canClimb(s, L.k)) && w.bh[L.k] < bs) { bs = w.bh[L.k]; T.v = L.k; } } S.cl.set(i, T); A.path[i] = null; }
    if (T.F) { const f = T.F; if (gap(S, i, f.rx, f.ry) > .9) { const r = S.roofGo(i, u, f.rx, f.ry, S.spd(i, 1) * .8, dt); if (r === FAIL) return S.byStairs(i, u, dt); return RUN; } if (T.low) S.leap(i, f.x, f.y, 0, 'rua'); else { S.grab(i, u, f); A.z[i] = w.bh[u]; } S.cl.delete(i); return RUN; }
    if (T.v >= 0) { const r = S.hopTo(i, u, T.v, dt); if (r === FAIL) T.v = -1; if (r === OK) S.cl.delete(i); return RUN; } return S.byStairs(i, u, dt);
  }
  // pela escada: força a porta do telhado, passa por dentro e sai pela porta da rua
  byStairs(i, b, dt) { const A = this.A; if (A.inb[i] >= 0) return OK; still(this, i); if (this.t < A.cd[i]) return RUN; const s = SPECIES[A.sp[i]], q = this.upHp.get(b) || [WIN, HATCH]; if (A.fac[i] > 1 && q[1] > 0) { A.cd[i] = this.t + s.rof; q[1] -= s.bdmg + 2; this.upHp.set(b, q); return RUN; } A.cs[i] = 0; A.cb[i] = 0; A.z[i] = 0; this.w.door(b); if (this.enter(i, b)) { if (!(this.occ.get(b) || []).some(j => A.fac[j] < 2) || A.fac[i] < 2) this.leave(i); } else this.onStreet(i, this.w.bdx[b] || A.x[i], this.w.bdy[b] || A.y[i]); this.cl.delete(i); return OK; }
  // sai do prédio pelo alto, em vez da porta: é como passa de um prédio ao seguinte sem tocar a rua
  leaveTop(i) { const A = this.A, b = A.inb[i], s = SPECIES[A.sp[i]]; if (b < 0 || !s.climb || this.w.bst[b] >= 2 || this.w.bh[b] > s.climb.max) { this.leave(i); return false; } const p = this.roofSpot(b, this.w.bx[b], this.w.by[b]); if (!p) { this.leave(i); return false; } this.leave(i, true); this.onRoof(i, b, p.x, p.y); return true; }
  // antes de qualquer passo do plano: salto e queda continuam sozinhos; passo que precisa do chão faz descer primeiro
  aloft(i, dt) {
    const S = this, A = S.A; S.sdt = dt; if (A.cs[i] > CS.TELHADO) { S.flight(i); return true; } if (S.w.bst[A.cb[i] - 1] >= 2) { S.fall(i, 'desabou'); return true; } if (S.w.bfire[A.cb[i] - 1] > .25 && (S.tick + i) % 10 === 0) { S.hurt(i, 4, 'fogo'); if (!A.alive[i]) return true; } if (A.fac[i] === 0) return S.roofCivil ? S.roofCivil(i, dt) : false;
    const c = A.ac[i]; if (c < 0) return false; const st = ACTIONS[c].steps[A.step[i]], o = st && st[A.alt[i]]; if (!o || UP.has(o.op) && !(o.op === 'rest' && A.cs[i] === CS.FACHADA)) return false; const t = A.tgt[i]; if (CLOSE.test(o.op) && t >= 0 && A.alive[t] && A.cs[t] === CS.TELHADO && A.cb[t] === A.cb[i] && A.cs[i] === CS.TELHADO) { if (S.roofFight(i, dt) === FAIL) S.finish(i, true); return true; }
    return S.down(i, dt) === RUN || A.inb[i] >= 0;
  }
  roofFight(i, dt) { const S = this, A = S.A, t = A.tgt[i], s = SPECIES[A.sp[i]], d = gap(S, i, A.x[t], A.y[t]); A.near[i] = d; if (d <= s.reach + .8) { still(S, i); if (S.t >= A.cd[i]) { A.cd[i] = S.t + s.rof * S.rng.range(.8, 1.2); A.hd[i] = Math.atan2(A.y[t] - A.y[i], A.x[t] - A.x[i]); S.hurt(t, s.dmg * S.rng.range(.7, 1.3), 'corpo', i, s.infect); } return RUN; } if (!A.path[i] || A.stT[i] < S.t) { A.path[i] = null; A.stT[i] = S.t + .8; } return S.roofGo(i, A.cb[i] - 1, A.x[t], A.y[t], S.spd(i, 1), dt) === FAIL ? FAIL : RUN; }
  settleZ(i, dt) { const A = this.A, g = this.w.g[this.w.cell(A.x[i], A.y[i])], h = g & (F.WALL | F.GATE) ? 3 : g & F.OBST ? 1.3 : 0; if (A.z[i] !== h) A.z[i] += clamp(h - A.z[i], -6 * dt, 3.4 * dt); } // altura sobre muros e obstáculos
  // ---------- o que a criatura percebe do alto ----------
  sees(i, j) { const A = this.A; return this.see(A.x[i], A.y[i], A.z[i] + 1.4, A.x[j], A.y[j], A.z[j] + 1.1, A.cs[i] ? A.cb[i] - 1 : A.cs[j] ? A.cb[j] - 1 : -1); } // visada em três dimensões; o próprio telhado não atrapalha quem está na beira
  downR(C, dz) { return C.jump * 1.15 + Math.max(0, dz) * .4; } // de cima, o bote alcança mais longe
  perchNear(i, s, R = 42) { // telhado baixo o bastante para dar o bote, perto da rua e fora da vista de tropas
    const S = this, A = S.A, w = S.w, C = s.climb, x = A.x[i], y = A.y[i], hi = Math.min(C.max, C.drop * 1.35); let b = -1, bs = -1e9; w.near(w.bhash, x, y, R + 14, k => { const h = w.bh[k]; if (h < 4 || h > hi || w.barea[k] < 18) return; const d = Math.max(0, hyp(w.bx[k] - x, w.by[k] - y) - w.brad[k]); if (d > R) return; const v = 12 * h01(A.uid[i] * 7 + k) - d * .4 + Math.min(12, h) * .5 + (S.darkAt(w.bx[k], w.by[k]) ? 4 : 0) + (S.occ.has(k) ? 2 : 0); if (v > bs && S.canClimb(s, k)) { bs = v; b = k; } }); return b;
  }
  climbFeat(i, s, X, F_, peek) {
    const S = this, A = S.A, t = A.tgt[i], up = A.cs[i]; X[F_.alto] = up ? 1 : 0; const C = s.climb; if (!C) return; if (t >= 0 && A.alive[t] && A.inb[t] === -1) { const d = gap(S, i, A.x[t], A.y[t]), dz = A.z[i] - A.z[t]; if (up && dz > 1.4 && dz <= C.drop * 1.5 && d <= S.downR(C, dz)) X[F_.salto] = 1; if (A.cs[t] === CS.TELHADO && !(up === CS.TELHADO && A.cb[t] === A.cb[i])) X[F_.presaalta] = 1; }
    const b = A.tb[i]; if (b >= 0 && X[F_.presadentro] && A.inb[i] < 0) X[F_.escala] = S.topWorth(i, b, s, peek); if (!up) X[F_.telhado] = S.perchNear(i, s) >= 0 ? 1 : 0;
  }
  // vale mais a pena entrar por cima? compara o tempo pela porta (com o que a protege) e pelo alto
  topWorth(i, b, s, peek) {
    const S = this, A = S.A, w = S.w; let T = S.cl.get(i); if (!T || T.b !== b || !T.win) { if (!peek && S.climbB <= 0) return 0; if (!peek) S.climbB--; T = S.wayUp(i, b, 1); if (!T) return 0; if (!peek) { T.try = 0; S.cl.set(i, T); } }
    const hp = Math.max(0, w.bbarr[b]) + Math.max(0, w.bdoorHp[b]), td = (w.door(b) ? hyp(w.bdx[b] - A.x[i], w.bdy[b] - A.y[i]) * 1.25 / s.run : 60) + hp / ((s.bdmg + .01) / s.rof) + (A.cs[i] ? w.bh[A.cb[i] - 1] / s.climb.v : 0); return clamp(.5 + (td - T.t) / 36, 0, 1);
  }
  upOn(b) { const w = this.w, A = this.A, l = []; this.eachNear(w.bx[b], w.by[b], w.brad[b] + 3, 2, j => { if (A.cs[j] && A.cs[j] < 3 && A.cb[j] === b + 1) l.push(j); }); return l; } // quem está na fachada ou no telhado
  // o que mudou no mapa: prédio que caiu abre fachadas vizinhas e tira pontos de salto
  climbReset(b) { const w = this.w; this.faceC.delete(b); this.linkC.delete(b); w.near(w.bhash, w.bx[b], w.by[b], w.brad[b] + 60, k => { this.faceC.delete(k); }); for (const [i, T] of this.cl) if (T.hops && T.hops.includes(b)) this.cl.delete(i); this.upB.delete(b); this.upHp.delete(b); }
  // ---------- relatório ----------
  climbInfo(b) { // para o painel do prédio
    const w = this.w, A = this.A, g = this.grip(b), l = CLIMBERS.filter(k => this.canClimb(SPECIES[k], b)), on = this.upOn(b), near = CLIMBERS.filter(k => !l.includes(k) && w.bst[b] < 2 && this.jumps(b).some(L => this.canClimb(SPECIES[k], L.k) && this.hopCost(SPECIES[k], L.k, L, b)));
    return { m: MAT[w.bmat[b]].n, g, by: l.map(k => SPECIES[k].name), roof: near.map(k => SPECIES[k].name), boards: this.upB.get(b) || 0, coat: Math.max(0, (this.coat.get(b) || 0) - this.t), spike: this.spike.get(b) || 0, up: on.filter(j => A.fac[j] > 1).length, ppl: on.filter(j => A.fac[j] < 2).length };
  }
  climbText(i) { const A = this.A, b = A.cb[i] - 1; if (!A.cs[i]) return ''; const h = `${Math.round(A.z[i])} m`, n = this.bname(b); return A.cs[i] === 1 ? `Escalando a fachada de ${n}, a ${h} do chão` : A.cs[i] === 2 ? `No telhado de ${n}, a ${h} do chão` : A.cs[i] === 3 ? 'Saltando' : 'Caindo'; }
  dumpClimb() { return { fly: [...this.fly], upHp: [...this.upHp], upB: [...this.upB], coat: [...this.coat], spike: [...this.spike] }; }
  loadClimb(d) { if (d) { const q = JSON.parse(d); for (const k of ['fly', 'upHp', 'upB', 'coat', 'spike']) this[k] = new Map(q[k] || []); for (const b of this.coat.keys()) this.w.bdirty.add(b); } this.nCl = this.climbers(); const A = this.A; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.cs[i] > 2 && !this.fly.has(i)) this.onStreet(i, A.x[i], A.y[i]); }
}
export const COPS = {
  // entra pelo alto: janela acima do térreo ou alçapão do telhado, sem passar pela porta reforçada
  scale: (S, i, o, dt) => {
    const A = S.A, w = S.w, b = A.tb[i], s = SPECIES[A.sp[i]], t = S.t; if (b < 0 || !s.climb || w.bst[b] >= 2 || !S.occ.get(b)?.some(j => A.fac[j] < 2)) { A.tb[i] = -1; return FAIL; }
    if (A.ini[i] < 5) { const r = S.ascend(i, b, 1, dt); if (r !== OK) return r; A.ini[i] = 5; }
    if (A.cb[i] !== b + 1) { A.ini[i] = 0; return RUN; } still(S, i); if (A.cs[i] === CS.FACHADA && S.slip(i, b, s, dt)) { A.ini[i] = 0; return RUN; } if (t < A.cd[i]) return RUN; A.cd[i] = t + s.rof;
    const win = A.cs[i] === CS.FACHADA, q = S.upHp.get(b) || [WIN, HATCH], k = win ? 0 : 1; let d = (s.bdmg + 2) * S.rng.range(.7, 1.3), bd = S.upB.get(b) || 0; if (bd > 0) { bd -= win ? d : d * 2; if (bd > 0) S.upB.set(b, bd); else S.upB.delete(b); } else { q[k] -= d; S.upHp.set(b, q); } S.upHit.set(b, t); S.noise(A.x[i], A.y[i], 30, 0, 5);
    if (q[k] > 0 || bd > 0) return RUN; S.ev({ t: 'vidro', x: A.x[i], y: A.y[i], z: A.z[i] }); if (!S.enter(i, b)) return FAIL; S.stats.byTop = (S.stats.byTop || 0) + 1; if (!S.stats.top0) S.stats.top0 = t; S.cl.delete(i); return OK;
  },
  // salto do alto sobre a presa
  pounce: (S, i, o, dt) => {
    const A = S.A, s = SPECIES[A.sp[i]], C = s.climb, t = A.tgt[i]; if (A.ini[i] === 9) return OK; if (!C || t < 0 || !A.alive[t] || A.inb[t] !== -1) return FAIL; if (!A.cs[i]) return OK; const dz = A.z[i] - A.z[t], q = .5, x = A.x[t] + A.vx[t] * q, y = A.y[t] + A.vy[t] * q, d = gap(S, i, x, y); if (dz < 1 || dz > C.drop * 1.5 || d > S.downR(C, dz) * 1.1) return FAIL;
    S.leap(i, x, y, A.z[t], 'presa', { j: t, on: A.cs[t] === CS.TELHADO ? A.cb[t] : 0 }); A.ini[i] = 9; return RUN;
  },
  // alcança quem está em cima de um prédio
  uphunt: (S, i, o, dt) => { const A = S.A, t = A.tgt[i], s = SPECIES[A.sp[i]]; if (t < 0 || !A.alive[t] || A.cs[t] !== CS.TELHADO || !s.climb) return FAIL; if (A.cs[i] === CS.TELHADO && A.cb[i] === A.cb[t]) return S.roofFight(i, dt); if (s.ranged && gap(S, i, A.x[t], A.y[t]) < s.reach && S.sees(i, t)) { still(S, i); if (S.t >= A.cd[i]) { A.cd[i] = S.t + s.rof; A.hd[i] = Math.atan2(A.y[t] - A.y[i], A.x[t] - A.x[i]); S.ev({ t: 'tiro', x: A.x[i], y: A.y[i], z: A.z[i] + 1.4, X: A.x[t], Y: A.y[t], Z: A.z[t] + 1, c: s.color, k: 'plasma' }); if (S.rng.next() < .62) S.hurt(t, s.dmg * S.rng.range(.7, 1.3), 'plasma', i); } return RUN; } A.seen[i] = S.t; return S.ascend(i, A.cb[t] - 1, 0, dt) === FAIL ? FAIL : RUN; },
  // sobe a um telhado baixo e espera alguém passar
  perch: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]], C = s.climb; if (!C) return FAIL; if (!A.ini[i]) { if (A.cs[i] === CS.TELHADO && w.bh[A.cb[i] - 1] <= C.drop * 1.35) A.tx[i] = A.cb[i] - 1; else { const b = S.perchNear(i, s); if (b < 0) return FAIL; A.tx[i] = b; } A.ini[i] = 1; }
    const b = A.tx[i]; if (A.ini[i] === 1) { const r = S.ascend(i, b, 0, dt); if (r !== OK) return r; A.ini[i] = 2; }
    if (A.ini[i] === 2) { const n = w.nearestNode(A.x[i], A.y[i], 90), p = n >= 0 && S.roofSpot(b, w.nx[n], w.ny[n]); if (p && gap(S, i, p.x, p.y) > 1) { const r = S.roofGo(i, b, p.x, p.y, S.spd(i, 0), dt); if (r === RUN) return RUN; } A.ini[i] = 3; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); if (n >= 0) A.hd[i] = Math.atan2(w.ny[n] - A.y[i], w.nx[n] - A.x[i]); still(S, i); S.stats.perches = (S.stats.perches || 0) + 1; }
    still(S, i); A.hun[i] = clamp(A.hun[i] + (A.tgt[i] < 0 ? dt / 130 : -dt / 8), 0, 1); /* tocaia sem presa cansa: com fome, procura outro lugar */ return S.t > A.stT[i] ? OK : RUN;
  },
  // avança de telhado em telhado, na direção da presa vista ou do faro
  rooftrail: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]]; if (A.cs[i] === CS.FACHADA && s.climb) return S.ascend(i, A.cb[i] - 1, 0, dt) === FAIL ? FAIL : RUN; /* saltou para uma parede mais alta: termina de subir */ if (A.cs[i] !== CS.TELHADO || !s.climb) return A.cnt[i] > 0 ? (A.cnt[i] = 0, OK) : FAIL; if (!A.ini[i]) { A.ini[i] = 1; A.cnt[i] = 0; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); A.tx[i] = -1; } const u = A.cb[i] - 1;
    if (A.tx[i] < 0 || A.tx[i] === u) { if (S.t > A.stT[i] || A.cnt[i] > 12) { A.cnt[i] = 0; return OK; } if (S.climbB <= 0) return RUN; S.climbB--; const t = A.tgt[i], D = S.nav.fields.preyC, val = k => t >= 0 && A.alive[t] ? hyp(w.bx[k] - A.x[t], w.by[k] - A.y[t]) : (n => n >= 0 ? D[n] : 1e9)(w.nearestNode(w.bx[k], w.by[k], 90)); let b = -1, bs = val(u) - 8; for (const L of S.jumps(u)) { if (!S.hopCost(s, u, L, L.k)) continue; const v = val(L.k) + 6 * h01(A.uid[i] + L.k); if (v < bs) { bs = v; b = L.k; } } if (b < 0) { const c = A.cnt[i]; A.cnt[i] = 0; return c ? OK : FAIL; } A.tx[i] = b; A.path[i] = null; }
    const r = S.hopTo(i, u, A.tx[i], dt); if (r === FAIL) { A.tx[i] = -1; return FAIL; } if (r === OK) A.cnt[i]++; return RUN;
  },
  // ferida ou sob fogo: some no alto e se recompõe
  hideup: (S, i, o, dt) => {
    const A = S.A, w = S.w, s = SPECIES[A.sp[i]], C = s.climb; if (!C) return FAIL; if (!A.ini[i]) { let b = -1, bs = 1e9; const u = S.nearestUnit(A.x[i], A.y[i], 120); if (A.cs[i] === CS.TELHADO && (u < 0 || !S.sees(u, i))) b = A.cb[i] - 1; else w.near(w.bhash, A.x[i], A.y[i], 90, k => { const h = w.bh[k]; if (h < 6 || h > C.max || w.barea[k] < 18) return; let d = hyp(w.bx[k] - A.x[i], w.by[k] - A.y[i]) - w.brad[k] - Math.min(14, h) * .8; if (u >= 0) d -= .4 * hyp(w.bx[k] - A.x[u], w.by[k] - A.y[u]); if (d < bs && S.canClimb(s, k)) { bs = d; b = k; } }); if (b < 0) return FAIL; A.tx[i] = b; A.ini[i] = 1; }
    if (A.ini[i] === 1) { const r = S.ascend(i, A.tx[i], 0, dt); if (r !== OK) return r; A.ini[i] = 2; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); const c = S.roofSpot(A.tx[i], w.bx[A.tx[i]], w.by[A.tx[i]]); A.ty[i] = 0; if (c) A.path[i] = S.roofPath(A.tx[i], A.x[i], A.y[i], c.x, c.y); A.pi[i] = 0; }
    if (A.path[i]) { S.roofGo(i, A.cb[i] - 1, 0, 0, S.spd(i, 1), dt); return RUN; } still(S, i); A.hp[i] = Math.min(A.mhp[i], A.hp[i] + A.mhp[i] * .012 * dt); return S.t > A.stT[i] || A.hp[i] >= A.mhp[i] ? OK : RUN;
  },
  // atira sem sair do telhado
  roofshoot: (S, i, o, dt) => { const A = S.A, s = SPECIES[A.sp[i]]; if (!A.cs[i] || !s.ranged) return FAIL; if (!A.ini[i]) { A.ini[i] = 1; A.stT[i] = S.t + o.lo + (o.hi - o.lo) * S.rng.next(); } const t = A.tgt[i]; still(S, i); if (t < 0 || !A.alive[t] || A.inb[t] !== -1 || gap(S, i, A.x[t], A.y[t]) > s.reach * 1.25 || !S.sees(i, t)) return FAIL; A.near[i] = gap(S, i, A.x[t], A.y[t]); if (S.t >= A.cd[i]) { A.cd[i] = S.t + s.rof * S.rng.range(.8, 1.2); A.hd[i] = Math.atan2(A.y[t] - A.y[i], A.x[t] - A.x[i]); S.ev({ t: 'tiro', x: A.x[i], y: A.y[i], z: A.z[i] + 1.4, X: A.x[t], Y: A.y[t], Z: A.z[t] + 1, c: s.color, k: 'plasma' }); if (S.rng.next() < .66) S.hurt(t, s.dmg * S.rng.range(.7, 1.3), 'plasma', i, s.infect); } return S.t > A.stT[i] ? OK : RUN; },
  descend: (S, i, o, dt) => S.down(i, dt),
};
Object.assign(OPS, COPS);
