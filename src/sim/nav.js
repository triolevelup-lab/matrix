// Navegação: rotas na malha viária, desvio local na grade, visada e campos de distância compartilhados.
import { Heap, hyp } from './util.js';
import { PASS, F, ROAD_W } from './world.js';
const WN = 96; // janela da busca local
export class Nav {
  constructor(w) {
    this.w = w; const n = w.nn; this.gs = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.sid = 0; this.heap = new Heap();
    this.fields = { threat: new Float32Array(n).fill(1e9), prey: new Float32Array(n).fill(1e9), safe: new Float32Array(n).fill(1e9), bus: new Float32Array(n).fill(1e9), preyC: new Float32Array(n).fill(1e9), preyO: new Float32Array(n).fill(1e9) }; // preyC: presas para quem passa por cima de muros; preyO: só quem está ao ar livre, para as espécies que não entram em prédios
    this.lg = new Float32Array(WN * WN); this.lf = new Int32Array(WN * WN); this.ls = new Int32Array(WN * WN); this.lid = 0; this.stats = { route: 0, local: 0, field: 0, exp: 0 };
  }
  // ---------- mapa mental: perigos e bloqueios em que UMA pessoa acredita, marcados nos cruzamentos por perto ----------
  // D: Float64Array [x, y, peso, raio] por perigo; BL: trechos que ela acredita estarem fechados
  mark(D, n, BL, bn, BC) {
    const w = this.w; if (!this.pen) { this.pen = new Float32Array(w.nn); this.ps = new Int32Array(w.nn); this.pid = 0; this.rs = new Int32Array(w.nn); this.rf = new Int32Array(w.nn); this.rd = new Float32Array(w.nn); this.rm = new Float32Array(w.nn); this.rr = new Float32Array(w.nn); this.rk = new Int32Array(w.nn); this.rid = 0; this.rl = []; } if (!this.pe || this.pe.length < w.ne) { this.pe = new Int32Array(w.ne + 64); this.pc = new Float32Array(w.ne + 64); this.es = new Int32Array(w.ne + 64); this.ep = new Float32Array(w.ne + 64); } const { es, ep } = this;
    const id = ++this.pid, { pen, ps, nx, ny } = { pen: this.pen, ps: this.ps, nx: w.nx, ny: w.ny }; for (let k = 0; k < n; k++) { const x = D[k * 4], y = D[k * 4 + 1], q = D[k * 4 + 2], r = D[k * 4 + 3]; w.near(w.nhash, x, y, r, v => { const d = hyp(nx[v] - x, ny[v] - y); if (d >= r) return; const p = q * (1 - d / r); if (ps[v] !== id) { ps[v] = id; pen[v] = p; } else pen[v] += p; }); w.near(w.ehash, x, y, Math.min(r, 46) + 45, e => { const d = this.edgeD(e, x, y); if (d >= r) return; const p = q * (1 - d / r); if (es[e] !== id) { es[e] = id; ep[e] = p; } else ep[e] += p; }); } for (let k = 0; k < bn; k++) if (BL[k] >= 0 && BL[k] < w.ne) { this.pe[BL[k]] = id; this.pc[BL[k]] = BC ? BC[k] : 1e9; }
  }
  edgeD(e, x, y) { const w = this.w, P = w.pts, t = w.eP[e + 1] - 2; let b = 1e12; for (let i = w.eP[e]; i < t; i += 2) { const ax = P[i], ay = P[i + 1], dx = P[i + 2] - ax, dy = P[i + 3] - ay, l = dx * dx + dy * dy || 1; let q = ((x - ax) * dx + (y - ay) * dy) / l; q = q < 0 ? 0 : q > 1 ? 1 : q; const u = ax + dx * q - x, v = ay + dy * q - y, d = u * u + v * v; if (d < b) b = d; } return Math.sqrt(b); }
  penAt(v) { return this.ps[v] === this.pid ? this.pen[v] : 0; }
  // o que dá para alcançar a pé a partir de um cruzamento, pelo mapa mental marcado antes: distância, pior perigo do caminho e por onde se vai
  reach(src, R, N, dg) { // src: pontos de partida em trios (nó, metros até ele, risco no caminho)
    const w = this.w, { nx, aS, aE, eA, eB, eL, eF0 } = w, { rs, rf, rd, rm, rr, rk, pen, ps, pe, pc, pid, heap, es, ep } = this, id = ++this.rid, L = this.rl; L.length = 0; heap.clear(); for (let k = 0; k < src.length; k += 3) { const a = src[k], m = src[k + 1], d = m * (1 + dg * src[k + 2]); if (a < 0 || rs[a] === id && rd[a] <= d) continue; rs[a] = id; rf[a] = -1; rd[a] = d; rm[a] = m; rr[a] = Math.max(src[k + 2], ps[a] === pid ? pen[a] : 0); heap.push(d, a); }
    while (heap.n && L.length < N) { const u = heap.pop(); if (rk[u] === id) continue; rk[u] = id; L.push(u); for (let k = aS[u]; k < aS[u + 1]; k++) { const e = aE[k]; if (eF0[e] & 2 || pe[e] === pid && pc[e] > 200) continue; const v = eA[e] === u ? eB[e] : eA[e], m = rm[u] + eL[e] + (pe[e] === pid ? pc[e] : 0); if (m > R) continue; let p = ps[v] === pid ? pen[v] : 0; if (es[e] === pid && ep[e] > p) p = ep[e]; const d = rd[u] + eL[e] * (1 + dg * p) + (pe[e] === pid ? pc[e] : 0); if (rs[v] !== id || d < rd[v] - 1e-3) { rs[v] = id; rd[v] = d; rm[v] = m; rr[v] = Math.max(rr[u], p); rf[v] = e; heap.push(d, v); } } }
    this.stats.reach = (this.stats.reach || 0) + 1; return L;
  }
  // rota pelo mapa mental: só evita o que a pessoa sabe. Trecho fechado que ela desconhece entra na rota e será descoberto no caminho;
  // o que ela acredita estar fechado tem custo próprio: pouco para quem consegue passar por cima, muito para quem teria de ir conferir, e intransponível se acabou de ver
  mental(a, b, dg, max = 9000, shut = 2, src = null) {
    const { nx, ny, aS, aE, eA, eB, eL, eF0 } = this.w, { gs, from, stamp, heap, pen, ps, pe, pc, pid, es, ep } = this, id = ++this.sid, C0 = this.w.comp0; if (a < 0 || b < 0 || shut === 2 && C0 && C0[a] !== C0[b]) return null; /* sem ligação nenhuma no mapa que todos conhecem */ this.stats.route++; const done = this.done || (this.done = new Int32Array(this.w.nn));
    heap.clear(); const X = nx[b], Y = ny[b]; if (!src) { gs[a] = 0; stamp[a] = id; from[a] = -1; heap.push(0, a); } else for (let k = 0; k < src.length; k += 3) { const v = src[k], g = src[k + 1] * (1 + dg * src[k + 2]); if (stamp[v] === id && gs[v] <= g) continue; gs[v] = g; stamp[v] = id; from[v] = -1; heap.push(g + hyp(nx[v] - X, ny[v] - Y), v); } let exp = 0;
    while (heap.n) { const u = heap.pop(); if (u === b) break; if (done[u] === id) continue; done[u] = id; if (++exp > max) return null; const g = gs[u]; for (let k = aS[u]; k < aS[u + 1]; k++) { const e = aE[k]; if (eF0[e] & shut || pe[e] === pid && pc[e] > 1e6) continue; const v = eA[e] === u ? eB[e] : eA[e]; if (done[v] === id) continue; const p = es[e] === pid ? (ps[v] === pid && pen[v] > ep[e] ? pen[v] : ep[e]) : ps[v] === pid ? pen[v] : 0, d = g + eL[e] * (1 + dg * p) + (pe[e] === pid ? pc[e] : 0); if (stamp[v] !== id || d < gs[v] - 1e-3) { stamp[v] = id; gs[v] = d; from[v] = e; heap.push(d + hyp(nx[v] - X, ny[v] - Y), v); } } }
    this.stats.exp += exp; if (stamp[b] !== id) return null; const r = []; let u = b; while (from[u] !== -1) { const e = from[u]; r.push(e); u = eA[e] === u ? eB[e] : eA[e]; if (r.length > 5000) return null; } r.reverse(); r.src = u; return r;
  }
  // A* na malha; danger pondera trechos perto de ameaças conhecidas; known (opcional) = bloqueios já comunicados: sem ele, vale o estado real
  route(a, b, car, danger, max = 30000, known = null, climb = 0) {
    const { nx, ny, aS, aE, eA, eB, eL, eC } = this.w, eF = known ? this.w.eF0 : this.w.eF, { gs, from, stamp, heap } = this, id = ++this.sid, mask = car ? 4 : climb ? 16 : 2, T = this.fields.threat; if (a < 0 || b < 0 || (!car && !climb && this.w.comp[a] !== this.w.comp[b])) return null; this.stats.route++;
    heap.clear(); gs[a] = 0; stamp[a] = id; from[a] = -1; const X = nx[b], Y = ny[b]; heap.push(0, a); let exp = 0; const done = this.done || (this.done = new Int32Array(this.w.nn));
    while (heap.n) {
      const u = heap.pop(); if (u === b) break; if (done[u] === id) continue; done[u] = id; if (++exp > max) return null; const g = gs[u];
      for (let k = aS[u]; k < aS[u + 1]; k++) {
        const e = aE[k]; if (eF[e] & mask || known !== null && known.has(e)) continue; const v = eA[e] === u ? eB[e] : eA[e]; let c = eL[e]; if (car) c *= eC[e] < 3 ? .6 : eC[e] < 5 ? .8 : eC[e] === 7 ? 2 : 1; if (danger && T[v] < 140) c *= 1 + danger * (140 - T[v]) / 14;
        const d = g + c; if (stamp[v] !== id || d < gs[v] - 1e-3) { stamp[v] = id; gs[v] = d; from[v] = e; heap.push(d + (car ? .6 : 1) * hyp(nx[v] - X, ny[v] - Y), v); }
      }
    }
    this.stats.exp += exp; if (stamp[b] !== id) return null; const r = []; for (let u = b; u !== a;) { const e = from[u]; r.push(e); u = eA[e] === u ? eB[e] : eA[e]; if (r.length > 5000) return null; } return r.reverse();
  }
  // caminho de carro pelo mapa mental marcado antes; src: partidas em trios (cruzamento, metros até ele, perigo até ele)
  drive(src, b, mk, max = 9000) {
    if (b < 0) return null; const { nx, ny, aS, aE, eA, eB, eL, eC, eF } = this.w, { gs, from, stamp, heap, pen, ps, pe, pc, pid, es, ep } = this, id = ++this.sid, done = this.done || (this.done = new Int32Array(this.w.nn)), X = nx[b], Y = ny[b]; this.stats.route++; heap.clear();
    for (let k = 0; k < src.length; k += 3) { const v = src[k], g = src[k + 1] * (1 + mk * src[k + 2]); if (v < 0 || stamp[v] === id && gs[v] <= g) continue; gs[v] = g; stamp[v] = id; from[v] = -1; heap.push(g + .6 * hyp(nx[v] - X, ny[v] - Y), v); } let exp = 0;
    while (heap.n) { const u = heap.pop(); if (u === b) break; if (done[u] === id) continue; done[u] = id; if (++exp > max) { this.stats.exp += exp; return null; } const g = gs[u]; for (let k = aS[u]; k < aS[u + 1]; k++) { const e = aE[k]; if (eF[e] & 4 || pe[e] === pid && pc[e] > 1e6) continue; const v = eA[e] === u ? eB[e] : eA[e]; if (done[v] === id) continue; let p = es[e] === pid ? ep[e] : 0; if (ps[v] === pid && pen[v] > p) p = pen[v]; const d = g + eL[e] * (eC[e] < 3 ? .6 : eC[e] < 5 ? .8 : eC[e] === 7 ? 2 : 1) * (1 + mk * p); if (stamp[v] !== id || d < gs[v] - 1e-3) { stamp[v] = id; gs[v] = d; from[v] = e; heap.push(d + .6 * hyp(nx[v] - X, ny[v] - Y), v); } } }
    this.stats.exp += exp; if (stamp[b] !== id) return null; const r = []; let u = b; while (from[u] !== -1) { const e = from[u]; r.push(e); u = eA[e] === u ? eB[e] : eA[e]; if (r.length > 5000) return null; } r.reverse(); r.src = u; return r;
  }
  // converte arestas em pontos, andando pela calçada (side) quando houver espaço
  toPoints(a, edges, side, out = []) {
    const w = this.w, P = w.pts; let u = a;
    for (const e of edges) {
      const fwd = w.eA[e] === u, s = w.eP[e], t = w.eP[e + 1], off = w.eC[e] < 8 ? (ROAD_W[w.eC[e]] / 2 + 1.1) : Math.min(1, ROAD_W[w.eC[e]] / 4);
      for (let i = fwd ? s + 2 : t - 4; fwd ? i < t : i >= s; i += fwd ? 2 : -2) {
        const j = fwd ? i - 2 : i + 2, dx = P[i] - P[j], dy = P[i + 1] - P[j + 1], d = hyp(dx, dy) || 1; let x = P[i], y = P[i + 1];
        for (const o of [off, off * .45]) { const px = x - dy / d * o * side, py = y + dx / d * o * side; if (w.pass(px, py, 0) && (!out.length || this.clearWalk(out[out.length - 2], out[out.length - 1], px, py, 0))) { x = px; y = py; break; } } out.push(x, y);
      }
      u = fwd ? w.eB[e] : w.eA[e];
    }
    return out;
  }
  los(x0, y0, x1, y1, mask = F.BUILD) { const w = this.w, d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / w.cs), g = w.g; for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (g[(y / w.cs | 0) * w.gw + (x / w.cs | 0)] & mask) return false; } return true; }
  // dá para andar em linha reta? confere todas as células que o segmento cruza; entre duas quinas que se tocam ninguém passa
  clearWalk(x0, y0, x1, y1, mv) {
    const w = this.w, cs = w.cs, gw = w.gw, g = w.g, P = PASS[mv]; if (!(x0 >= 0 && y0 >= 0 && x1 >= 0 && y1 >= 0 && x0 < w.W && y0 < w.H && x1 < w.W && y1 < w.H)) return false;
    let cx = x0 / cs | 0, cy = y0 / cs | 0; const ex = x1 / cs | 0, ey = y1 / cs | 0, dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(dx), ay = Math.abs(dy), ux = ax ? cs / ax : 1e9, uy = ay ? cs / ay : 1e9;
    let tx = ax ? (dx > 0 ? (cx + 1) * cs - x0 : x0 - cx * cs) / ax : 1e9, ty = ay ? (dy > 0 ? (cy + 1) * cs - y0 : y0 - cy * cs) / ay : 1e9;
    for (let n = Math.abs(ex - cx) + Math.abs(ey - cy); n > 0;) {
      if (cx !== ex && cy !== ey && Math.abs(tx - ty) < 1e-7) { if (!P[g[cy * gw + cx + sx]] && !P[g[(cy + sy) * gw + cx]]) return false; cx += sx; cy += sy; tx += ux; ty += uy; n -= 2; } else if (cy === ey || cx !== ex && tx < ty) { cx += sx; tx += ux; n--; } else { cy += sy; ty += uy; n--; }
      if (!P[g[cy * gw + cx]]) return false;
    } return true;
  }
  // A* em janela da grade: contorna carros, destroços e prédios
  local(x0, y0, x1, y1, mv, limit = 1400) {
    const w = this.w, cs = w.cs, gw = w.gw, gh = w.gh, P = PASS[mv], { lg, lf, ls, heap } = this, id = ++this.lid; this.stats.local++;
    const cx = x0 / cs | 0, cy = y0 / cs | 0, ox = cx - WN / 2, oy = cy - WN / 2; let tx = (x1 / cs | 0) - ox, ty = (y1 / cs | 0) - oy; const m = WN - 2;
    if (tx < 1 || ty < 1 || tx > m || ty > m) { const dx = tx - WN / 2, dy = ty - WN / 2, s = (WN / 2 - 2) / Math.max(Math.abs(dx), Math.abs(dy)); tx = WN / 2 + dx * s | 0; ty = WN / 2 + dy * s | 0; }
    const S = (WN / 2) * WN + WN / 2; heap.clear(); lg[S] = 0; ls[S] = id; lf[S] = -1; heap.push(0, S); let best = S, bh = 1e9, exp = 0;
    while (heap.n && exp++ < limit) {
      const u = heap.pop(), ux = u % WN, uy = u / WN | 0, h = hyp(ux - tx, uy - ty); if (h < bh) { bh = h; best = u; if (h < 1) break; } const g = lg[u];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const vx = ux + dx, vy = uy + dy; if (vx < 0 || vy < 0 || vx >= WN || vy >= WN) continue; const gx = vx + ox, gy = vy + oy; if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue; const f = w.g[gy * gw + gx]; if (!P[f]) continue;
        if (dx && dy && !(P[w.g[(uy + oy) * gw + gx]] && P[w.g[gy * gw + ux + ox]])) continue;
        const v = vy * WN + vx, d = g + (dx && dy ? 1.414 : 1) * (mv === 7 && f & (F.WALL | F.OBST | F.GATE) ? 4 : f & F.RUBBLE ? 2 : 1); if (ls[v] !== id || d < lg[v] - 1e-4) { ls[v] = id; lg[v] = d; lf[v] = u; heap.push(d + hyp(vx - tx, vy - ty), v); }
      }
    }
    if (best === S) return null; const r = []; let k = 0; for (let u = best; u !== S; u = lf[u]) r.push(((u / WN | 0) + oy + .5) * cs, (u % WN + ox + .5) * cs); r.reverse(); const o = []; let ax = x0, ay = y0; while (k < r.length) { if (k + 2 < r.length && this.clearWalk(ax, ay, r[k + 2], r[k + 3], mv)) k += 2; /* pula um ponto só quando dá para ir reto ao seguinte */ ax = r[k]; ay = r[k + 1]; o.push(ax, ay); k += 2; } o.reached = bh < 2.5; return o;
  }
  // campo multi-origem (Dijkstra limitado) usado por muitos agentes ao mesmo tempo. shut: bit de trecho fechado; keep: soma novas origens ao campo que já existe
  field(name, src, maxd, car = false, known = null, shut = 0, keep = 0) {
    const D = this.fields[name], w = this.w, { aS, aE, eA, eB, eL } = w, eF = known ? w.eF0 : w.eF, h = this.heap; if (!keep) D.fill(1e9); h.clear(); this.stats.field++; for (let i = 0; i < src.length; i += 2) if (src[i] >= 0 && src[i + 1] < D[src[i]]) { D[src[i]] = src[i + 1]; h.push(src[i + 1], src[i]); }
    const mask = shut || (car ? 4 : 2); while (h.n) { const u = h.pop(), g = h.topKey; if (g > D[u] + 1e-2 || g > maxd) continue; for (let k = aS[u]; k < aS[u + 1]; k++) { const e = aE[k]; if (eF[e] & mask || known !== null && known.has(e)) continue; const v = eA[e] === u ? eB[e] : eA[e], d = g + eL[e]; if (d < D[v] - 1e-2) { D[v] = d; h.push(d, v); } } }
  }
  hop(name, u, up, shut = 2) { const D = this.fields[name], w = this.w; let b = -1, bd = up ? D[u] : D[u]; for (let k = w.aS[u]; k < w.aS[u + 1]; k++) { const e = w.aE[k]; if (w.eF[e] & shut) continue; const v = w.eA[e] === u ? w.eB[e] : w.eA[e]; if (up ? D[v] > bd : D[v] < bd) { bd = D[v]; b = e; } } return b; }
}
