// Navegação: rotas na malha viária, desvio local na grade, visada e campos de distância compartilhados.
import { Heap } from './util.js';
import { PASS, F, ROAD_W } from './world.js';
const WN = 96; // janela da busca local
export class Nav {
  constructor(w) {
    this.w = w; const n = w.nn; this.gs = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.sid = 0; this.heap = new Heap();
    this.fields = { threat: new Float32Array(n).fill(1e9), prey: new Float32Array(n).fill(1e9), safe: new Float32Array(n).fill(1e9) };
    this.lg = new Float32Array(WN * WN); this.lf = new Int32Array(WN * WN); this.ls = new Int32Array(WN * WN); this.lid = 0; this.stats = { route: 0, local: 0, field: 0, exp: 0 };
  }
  // A* na malha; danger pondera trechos perto de ameaças conhecidas
  route(a, b, car, danger, max = 30000) {
    const { nx, ny, aS, aE, eA, eB, eL, eF, eC } = this.w, { gs, from, stamp, heap } = this, id = ++this.sid, mask = car ? 4 : 2, T = this.fields.threat; if (a < 0 || b < 0 || (!car && this.w.comp[a] !== this.w.comp[b])) return null; this.stats.route++;
    heap.clear(); gs[a] = 0; stamp[a] = id; from[a] = -1; const X = nx[b], Y = ny[b]; heap.push(0, a); let exp = 0; const done = this.done || (this.done = new Int32Array(this.w.nn));
    while (heap.n) {
      const u = heap.pop(); if (u === b) break; if (done[u] === id) continue; done[u] = id; if (++exp > max) return null; const g = gs[u];
      for (let k = aS[u]; k < aS[u + 1]; k++) {
        const e = aE[k]; if (eF[e] & mask) continue; const v = eA[e] === u ? eB[e] : eA[e]; let c = eL[e]; if (car) c *= eC[e] < 3 ? .6 : eC[e] < 5 ? .8 : eC[e] === 7 ? 2 : 1; if (danger && T[v] < 140) c *= 1 + danger * (140 - T[v]) / 14;
        const d = g + c; if (stamp[v] !== id || d < gs[v] - 1e-3) { stamp[v] = id; gs[v] = d; from[v] = e; heap.push(d + (car ? .6 : 1) * Math.hypot(nx[v] - X, ny[v] - Y), v); }
      }
    }
    this.stats.exp += exp; if (stamp[b] !== id) return null; const r = []; for (let u = b; u !== a;) { const e = from[u]; r.push(e); u = eA[e] === u ? eB[e] : eA[e]; if (r.length > 5000) return null; } return r.reverse();
  }
  // converte arestas em pontos, andando pela calçada (side) quando houver espaço
  toPoints(a, edges, side, out = []) {
    const w = this.w, P = w.pts; let u = a;
    for (const e of edges) {
      const fwd = w.eA[e] === u, s = w.eP[e], t = w.eP[e + 1], off = w.eC[e] < 8 ? (ROAD_W[w.eC[e]] / 2 + 1.1) : Math.min(1, ROAD_W[w.eC[e]] / 4);
      for (let i = fwd ? s + 2 : t - 4; fwd ? i < t : i >= s; i += fwd ? 2 : -2) {
        const j = fwd ? i - 2 : i + 2, dx = P[i] - P[j], dy = P[i + 1] - P[j + 1], d = Math.hypot(dx, dy) || 1; let x = P[i], y = P[i + 1];
        for (const o of [off, off * .45]) { const px = x - dy / d * o * side, py = y + dx / d * o * side; if (w.pass(px, py, 0) && (!out.length || this.clearWalk(out[out.length - 2], out[out.length - 1], px, py, 0))) { x = px; y = py; break; } } out.push(x, y);
      }
      u = fwd ? w.eB[e] : w.eA[e];
    }
    return out;
  }
  los(x0, y0, x1, y1, mask = F.BUILD) { const w = this.w, d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / w.cs), g = w.g; for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (g[(y / w.cs | 0) * w.gw + (x / w.cs | 0)] & mask) return false; } return true; }
  clearWalk(x0, y0, x1, y1, mv) { const w = this.w, d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / (w.cs * .7)), P = PASS[mv]; for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (x < 0 || y < 0 || x >= w.W || y >= w.H || !P[w.g[(y / w.cs | 0) * w.gw + (x / w.cs | 0)]]) return false; } return true; }
  // A* em janela da grade: contorna carros, destroços e prédios
  local(x0, y0, x1, y1, mv, limit = 1400) {
    const w = this.w, cs = w.cs, gw = w.gw, gh = w.gh, P = PASS[mv], { lg, lf, ls, heap } = this, id = ++this.lid; this.stats.local++;
    const cx = x0 / cs | 0, cy = y0 / cs | 0, ox = cx - WN / 2, oy = cy - WN / 2; let tx = (x1 / cs | 0) - ox, ty = (y1 / cs | 0) - oy; const m = WN - 2;
    if (tx < 1 || ty < 1 || tx > m || ty > m) { const dx = tx - WN / 2, dy = ty - WN / 2, s = (WN / 2 - 2) / Math.max(Math.abs(dx), Math.abs(dy)); tx = WN / 2 + dx * s | 0; ty = WN / 2 + dy * s | 0; }
    const S = (WN / 2) * WN + WN / 2; heap.clear(); lg[S] = 0; ls[S] = id; lf[S] = -1; heap.push(0, S); let best = S, bh = 1e9, exp = 0;
    while (heap.n && exp++ < limit) {
      const u = heap.pop(), ux = u % WN, uy = u / WN | 0, h = Math.hypot(ux - tx, uy - ty); if (h < bh) { bh = h; best = u; if (h < 1) break; } const g = lg[u];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const vx = ux + dx, vy = uy + dy; if (vx < 0 || vy < 0 || vx >= WN || vy >= WN) continue; const gx = vx + ox, gy = vy + oy; if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue; const f = w.g[gy * gw + gx]; if (!P[f]) continue;
        if (dx && dy && !(P[w.g[(uy + oy) * gw + gx]] && P[w.g[gy * gw + ux + ox]])) continue;
        const v = vy * WN + vx, d = g + (dx && dy ? 1.414 : 1) * (f & F.RUBBLE ? 2 : 1); if (ls[v] !== id || d < lg[v] - 1e-4) { ls[v] = id; lg[v] = d; lf[v] = u; heap.push(d + Math.hypot(vx - tx, vy - ty), v); }
      }
    }
    if (best === S) return null; const r = []; let k = 0; for (let u = best; u !== S; u = lf[u]) r.push(((u / WN | 0) + oy + .5) * cs, (u % WN + ox + .5) * cs); r.reverse(); const o = []; for (; k < r.length; k += 2) if (((k >> 1) & 1) || k + 2 >= r.length) o.push(r[k], r[k + 1]); o.reached = bh < 2.5; return o;
  }
  // campo multi-origem (Dijkstra limitado) usado por muitos agentes ao mesmo tempo
  field(name, src, maxd, car = false) {
    const D = this.fields[name], w = this.w, { aS, aE, eA, eB, eL, eF } = w, h = this.heap; D.fill(1e9); h.clear(); this.stats.field++; for (let i = 0; i < src.length; i += 2) if (src[i] >= 0 && src[i + 1] < D[src[i]]) { D[src[i]] = src[i + 1]; h.push(src[i + 1], src[i]); }
    const mask = car ? 4 : 2; while (h.n) { const u = h.pop(), g = h.topKey; if (g > D[u] + 1e-2 || g > maxd) continue; for (let k = aS[u]; k < aS[u + 1]; k++) { const e = aE[k]; if (eF[e] & mask) continue; const v = eA[e] === u ? eB[e] : eA[e], d = g + eL[e]; if (d < D[v] - 1e-2) { D[v] = d; h.push(d, v); } } }
  }
  hop(name, u, up) { const D = this.fields[name], w = this.w; let b = -1, bd = up ? D[u] : D[u]; for (let k = w.aS[u]; k < w.aS[u + 1]; k++) { const e = w.aE[k]; if (w.eF[e] & 2) continue; const v = w.eA[e] === u ? w.eB[e] : w.eA[e]; if (up ? D[v] > bd : D[v] < bd) { bd = D[v]; b = e; } } return b; }
}
