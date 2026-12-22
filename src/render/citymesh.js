// Converte a cidade (dados vetoriais) em geometria: chão, ruas, prédios extrudados por blocos e árvores.
import earcut from 'earcut'; import { decodeRing, ROAD_W } from '../sim/world.js';
export const CH = 512, SCH = 2048;
const flat = rs => { const v = [], h = []; for (let i = 0; i < rs.length; i++) { if (i) h.push(v.length / 2); for (const q of rs[i]) v.push(q); } return [v, h]; };
export function groundMesh(c) {
  const V = [], I = [], add = (rs, k) => { const [v, h] = flat(rs), b = V.length / 3, t = earcut(v, h); for (let i = 0; i < v.length; i += 2) V.push(v[i], v[i + 1], k); for (const q of t) I.push(b + q); }, m = Math.max(c.w, c.h) * 2.2; add([[-m, -m, c.w + m, -m, c.w + m, c.h + m, -m, c.h + m]], 0);
  const ord = { 7: 0, 6: 0, 5: 1, 8: 1, 10: 1, 4: 2, 12: 2, 13: 2, 14: 2, 2: 3, 1: 4, 3: 4, 11: 4, 9: 5 }; for (const l of c.la.slice().sort((a, b) => (ord[a[0]] || 0) - (ord[b[0]] || 0))) add(l.slice(1).map(a => decodeRing(a, c.q)), l[0]); for (const w of c.wa) add(w.slice(1).map(a => decodeRing(a, c.q)), 20); return { v: Float32Array.from(V), i: Uint32Array.from(I) };
}
export function roadMesh(c) {
  const V = [], I = [], R = c.r.slice().sort((a, b) => b[0] - a[0]); for (const [k, br, , a] of R) {
    const P = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; const X = x * c.q, Y = y * c.q, n = P.length; if (n && Math.hypot(P[n - 2] - X, P[n - 1] - Y) < .4) continue; P.push(X, Y); } const n = P.length / 2; if (n < 2) continue; const hw = ROAD_W[k] / 2; let u = 0; const b0 = V.length / 8;
    for (let i = 0; i < n; i++) { let ax = 0, ay = 0, bx = 0, by = 0; if (i) { ax = P[2 * i] - P[2 * i - 2]; ay = P[2 * i + 1] - P[2 * i - 1]; const d = Math.hypot(ax, ay); u += d; ax /= d; ay /= d; } if (i < n - 1) { bx = P[2 * i + 2] - P[2 * i]; by = P[2 * i + 3] - P[2 * i + 1]; const d = Math.hypot(bx, by); bx /= d; by /= d; } if (!i) { ax = bx; ay = by; } if (i === n - 1) { bx = ax; by = ay; } let nx = -(ay + by), ny = ax + bx; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const q = Math.min(1.9, 1 / Math.max(.35, nx * -ay + ny * ax)); let X = P[2 * i], Y = P[2 * i + 1]; if (!i) { X -= bx * hw * .7; Y -= by * hw * .7; } if (i === n - 1) { X += ax * hw * .7; Y += ay * hw * .7; } for (const s of [-1, 1]) V.push(X, Y, nx * q * s, ny * q * s, hw, k, s, u); }
    for (let i = 0; i < n - 1; i++) { const b = b0 + i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  } return { v: Float32Array.from(V), i: Uint32Array.from(I) };
}
export class Footprints {
  constructor(c) {
    this.c = c; const n = this.n = c.bg.length; this.h = new Float32Array(n); this.cx = new Float32Array(n); this.cy = new Float32Array(n); this.r = new Float32Array(n); this.nx = Math.ceil(c.w / CH); this.ny = Math.ceil(c.h / CH); this.cells = Array.from({ length: this.nx * this.ny }, () => []); this.grid = new Map();
    for (let i = 0; i < n; i++) { const p = this.ring(i); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); } const x = (x0 + x1) / 2, y = (y0 + y1) / 2; this.cx[i] = x; this.cy[i] = y; this.r[i] = Math.hypot(x1 - x0, y1 - y0) / 2; this.h[i] = Math.max(2.5, c.bh[i] / 10); this.cells[Math.min(this.ny - 1, Math.max(0, y / CH | 0)) * this.nx + Math.min(this.nx - 1, Math.max(0, x / CH | 0))].push(i); for (let gy = y0 / 64 | 0; gy <= y1 / 64; gy++) for (let gx = x0 / 64 | 0; gx <= x1 / 64; gx++) { const k = gy * 4096 + gx; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(i); } }
  }
  ring(i) { return decodeRing(this.c.bg[i], this.c.q); }
  mesh(ids, wallMin) {
    const V = [], I = []; for (const i of ids) { const p = this.ring(i), n = p.length / 2, b = V.length / 6; let ar = 0, u = 0; for (let k = 0; k < n; k++) { const j = (k + 1) % n; ar += p[2 * k] * p[2 * j + 1] - p[2 * j] * p[2 * k + 1]; V.push(p[2 * k], p[2 * k + 1], 1, i, 0, -10); } const sg = ar > 0 ? 1 : -1; for (const q of earcut(p)) I.push(b + q); if (this.h[i] < wallMin) continue; for (let k = 0; k < n; k++) { const j = (k + 1) % n, o = V.length / 6, dx = p[2 * j] - p[2 * k], dy = p[2 * j + 1] - p[2 * k + 1], L = Math.hypot(dx, dy), a = Math.atan2(-dx * sg, dy * sg), w = u + L; V.push(p[2 * k], p[2 * k + 1], 0, i, u, a, p[2 * j], p[2 * j + 1], 0, i, w, a, p[2 * j], p[2 * j + 1], 1, i, w, a, p[2 * k], p[2 * k + 1], 1, i, u, a); u = w; I.push(o, o + 1, o + 2, o, o + 2, o + 3); } } return V.length ? { v: Float32Array.from(V), i: Uint32Array.from(I) } : null;
  }
  at(x, y, z = 0) { const l = this.grid.get((y / 64 | 0) * 4096 + (x / 64 | 0)); if (!l) return -1; for (const i of l) { if (this.h[i] < z) continue; const p = this.ring(i); let c = false; for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if ((p[a + 1] > y) !== (p[b + 1] > y) && x < (p[b] - p[a]) * (y - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) c = !c; if (c) return i; } return -1; }
}
