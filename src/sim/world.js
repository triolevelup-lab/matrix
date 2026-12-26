// Mundo físico: geometria real -> grade de colisão, prédios, malha viária. Não depende da câmera.
import { RNG, hashStr, h01, clamp, hyp } from './util.js';
import { mpow, sqr } from './num.js';
export const F = { BUILD: 1, WATER: 2, BRIDGE: 4, RUBBLE: 8, WALL: 16, OBST: 32, ROAD: 64, GATE: 128 };
// tabela de passagem por tipo de locomoção (ver MV em species.js)
export const PASS = Array.from({ length: 8 }, (_, mv) => Uint8Array.from({ length: 256 }, (_, f) => {
  const solid = f & (F.BUILD | F.WALL | F.OBST), wet = (f & F.WATER) && !(f & F.BRIDGE);
  switch (mv) {
    case 0: return !solid && !wet ? 1 : 0;
    case 1: return !solid && !wet && !(f & F.GATE) ? 1 : 0;
    case 2: return 1;
    case 3: return (f & F.WATER) && !solid ? 1 : 0;
    case 4: return !solid && !(f & F.GATE) ? 1 : 0;
    case 5: return !wet ? 1 : 0;
    case 7: return !(f & F.BUILD) && !wet ? 1 : 0; // quem escala passa por cima de muros, portões e obstáculos
    default: return !(f & (F.BUILD | F.WALL)) && !wet ? 1 : 0;
  }
}));
export const BCLS = ['Residência', 'Comércio', 'Indústria', 'Hospital', 'Escola', 'Templo', 'Órgão público', 'Transporte', 'Rural', 'Militar', 'Escritório', 'Polícia', 'Bombeiros', 'Mercado', 'Lazer'];
const ROOM = [1, 2, 1, 2, 2.5, 2.5, 2, 2, 1, 1.5, 1.5, 1.5, 1.5, 2, 2];
export const BC = { HOME: 0, SHOP: 1, IND: 2, MED: 3, SCHOOL: 4, CHURCH: 5, CIVIC: 6, TRANSP: 7, FARM: 8, MIL: 9, OFFICE: 10, POLICE: 11, FIRE: 12, FOOD: 13, FUN: 14 };
export const ROAD_W = [16, 14, 12, 10, 8, 7, 5.5, 4.5, 6, 2.4]; // largura visual/lógica por classe
export const ROAD_NAME = ['Rodovia', 'Via expressa', 'Avenida', 'Avenida secundária', 'Rua coletora', 'Rua', 'Rua calma', 'Via de serviço', 'Calçadão', 'Passagem de pedestres'];

export function decodeRing(a, q) { const n = a.length >> 1, o = new Float32Array(n * 2); let x = 0, y = 0; for (let i = 0; i < n; i++) { x += a[2 * i]; y += a[2 * i + 1]; o[2 * i] = x * q; o[2 * i + 1] = y * q; } return o; }
export function ringArea(p) { let s = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; }
export function inRing(p, x, y) { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

// árvores: dados reais + preenchimento determinístico em parques e florestas (mesmo resultado na simulação e no desenho)
export function genTrees(city) {
  const q = city.q, out = [], t = city.tr || [], r = new RNG(hashStr(city.id) ^ 77), W = city.w, H = city.h;
  for (let i = 0; i < t.length; i += 2) out.push(t[i] * q, t[i + 1] * q);
  const G = 24, bw = Math.ceil(W / G), occ = new Uint8Array(bw * Math.ceil(H / G + 1));
  for (const b of city.bg) { const p = decodeRing(b, q); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } for (let y = Math.max(0, y0 / G | 0); y <= y1 / G; y++) for (let x = Math.max(0, x0 / G | 0); x <= x1 / G; x++) occ[y * bw + x] = 1; }
  const polys = city.la.filter(l => l[0] === 2 || l[0] === 1 || l[0] === 3).map(l => ({ k: l[0], rs: l.slice(1).map(a => decodeRing(a, q)) }));
  const wat = city.wa.map(l => l.slice(1).map(a => decodeRing(a, q))), inP = (rs, x, y) => { let c = false; for (const g of rs) if (inRing(g, x, y)) c = !c; return c; };
  let budget = 11000;
  for (const { k, rs } of polys) {
    const a = Math.abs(ringArea(rs[0])); let n = Math.min(budget, 2600, a / (k === 2 ? 95 : 420)) | 0; const p = rs[0];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    for (let tries = n * 3; n > 0 && tries > 0; tries--) { const x = r.range(x0, x1), y = r.range(y0, y1); if (x < 2 || y < 2 || x > W - 2 || y > H - 2 || occ[(y / G | 0) * bw + (x / G | 0)] || !inP(rs, x, y)) continue; if (wat.some(w => inP(w, x, y))) continue; out.push(x, y); n--; budget--; }
    if (budget <= 0) break;
  }
  return Float32Array.from(out);
}

export class World {
  constructor(city) {
    const t0 = Date.now(); this.city = city; const W = this.W = city.w, H = this.H = city.h, q = city.q;
    const cs = this.cs = Math.max(2, Math.sqrt(W * H / 5.5e6)), gw = this.gw = Math.ceil(W / cs), gh = this.gh = Math.ceil(H / cs);
    this.g = new Uint8Array(gw * gh); this.gb = new Int32Array(gw * gh).fill(-1); this.dirtyCells = 0;
    this.rng = new RNG(hashStr(city.id));
    for (const w of city.wa) this.fillRings(w.slice(1).map(a => decodeRing(a, q)), c => { this.g[c] |= F.WATER; });
    this.initBuildings(); this.initRoads(); this.initAccess(); this.classify(); this.trees = genTrees(city); this.treeSt = new Uint8Array(this.trees.length >> 1);
    this.initTreeHash(); this.initTerrain(); this.buildMs = Date.now() - t0;
  }
  cell(x, y) { const cx = clamp(x / this.cs | 0, 0, this.gw - 1), cy = clamp(y / this.cs | 0, 0, this.gh - 1); return cy * this.gw + cx; }
  pass(x, y, mv) { return x >= 0 && y >= 0 && x < this.W && y < this.H && PASS[mv][this.g[(y / this.cs | 0) * this.gw + (x / this.cs | 0)]]; }
  fillRings(rings, fn) { // varredura par-ímpar pelos centros das células
    const cs = this.cs, gw = this.gw, gh = this.gh; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < rings[0].length; i += 2) { const y = rings[0][i]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const xs = [], a = Math.max(0, Math.floor(y0 / cs)), b = Math.min(gh - 1, Math.ceil(y1 / cs)); let n = 0;
    for (let r = a; r <= b; r++) {
      const y = (r + .5) * cs; xs.length = 0;
      for (const p of rings) for (let i = 0, m = p.length, j = m - 2; i < m; j = i, i += 2) { const ya = p[j + 1], yb = p[i + 1]; if ((ya > y) !== (yb > y)) xs.push(p[j] + (y - ya) / (yb - ya) * (p[i] - p[j])); }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) { const c0 = Math.max(0, Math.ceil(xs[k] / cs - .5)), c1 = Math.min(gw - 1, Math.floor(xs[k + 1] / cs - .5)); for (let c = c0; c <= c1; c++) { fn(r * gw + c); n++; } }
    }
    return n;
  }
  initBuildings() {
    const c = this.city, n = this.nb = c.bg.length, q = c.q;
    for (const k of ['bx', 'by', 'barea', 'bh', 'bhp', 'bmax', 'bfire', 'bdoorHp', 'bdx', 'bdy', 'brad']) this[k] = new Float32Array(n);
    this.bst = new Uint8Array(n); this.bcls = new Uint8Array(n); this.bdoorOk = new Int8Array(n); this.bnode = new Int32Array(n).fill(-1); this.bbarr = new Float32Array(n); this.bcap = new Uint16Array(n);
    this.bring = new Array(n); this.bdirty = new Set();
    for (let i = 0; i < n; i++) {
      const p = this.bring[i] = decodeRing(c.bg[i], q); let x = 0, y = 0; const m = p.length; for (let k = 0; k < m; k += 2) { x += p[k]; y += p[k + 1]; } x /= m / 2; y /= m / 2;
      let r = 0; for (let k = 0; k < m; k += 2) r = Math.max(r, hyp(p[k] - x, p[k + 1] - y));
      this.bx[i] = x; this.by[i] = y; this.brad[i] = r; const a = this.barea[i] = Math.abs(ringArea(p)) || 10, h = this.bh[i] = Math.max(2.5, c.bh[i] / 10);
      this.bmax[i] = this.bhp[i] = clamp(60 + Math.sqrt(a) * mpow(h, .8) * 2.2, 70, 6000); this.bdoorHp[i] = 40 + Math.min(120, Math.sqrt(a) * 2); this.bcap[i] = clamp(a * h / 60, 3, 900);
      const k = this.fillRings([p], c => { this.g[c] |= F.BUILD; this.gb[c] = i; });
      if (!k) { const c = this.cell(x, y); this.g[c] |= F.BUILD; this.gb[c] = i; }
    }
    this.bhash = this.hash2(this.bx, this.by, n, 48);
  }
  hash2(X, Y, n, S) { // índice espacial estático (CSR)
    const w = Math.ceil(this.W / S) + 1, h = Math.ceil(this.H / S) + 1, st = new Int32Array(w * h + 1), id = new Int32Array(n), k = new Int32Array(n);
    for (let i = 0; i < n; i++) { k[i] = clamp(Y[i] / S | 0, 0, h - 1) * w + clamp(X[i] / S | 0, 0, w - 1); st[k[i] + 1]++; }
    for (let i = 0; i < w * h; i++) st[i + 1] += st[i]; const f = st.slice(); for (let i = 0; i < n; i++) id[f[k[i]]++] = i; return { S, w, h, st, id };
  }
  near(hs, x, y, r, fn) { const { S, w, h, st, id } = hs, x0 = clamp((x - r) / S | 0, 0, w - 1), x1 = clamp((x + r) / S | 0, 0, w - 1), y0 = clamp((y - r) / S | 0, 0, h - 1), y1 = clamp((y + r) / S | 0, 0, h - 1); for (let j = y0; j <= y1; j++) for (let k = st[j * w + x0], e = st[j * w + x1 + 1]; k < e; k++) fn(id[k]); }
  initRoads() {
    const c = this.city, q = c.q, use = new Map(), key = (x, y) => (x + 4000) * 80000 + y + 4000, R = [];
    const X1 = (this.W - 1.5) / q, Y1 = (this.H - 1.5) / q, add = (k, br, nm, P) => { if (P.length < 4) return; for (let i = 0; i < P.length; i += 2) { const e = key(P[i], P[i + 1]); use.set(e, (use.get(e) || 0) + ((i === 0 || i === P.length - 2) ? 2 : 1)); } R.push([k, br, nm, P]); };
    for (const [k, br, nm, a] of c.r) { let x = 0, y = 0, P = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; if (x * q < 1.5 || y * q < 1.5 || x > X1 || y > Y1) { add(k, br, nm, P); P = []; } else P.push(x, y); } add(k, br, nm, P); } // trechos fora do recorte são descartados
    const nx = [], ny = [], nid = new Map(), eA = [], eB = [], eC = [], eF = [], eN = [], eP = [0], pts = [];
    const node = (x, y) => { const k = key(x, y); let n = nid.get(k); if (n === undefined) { n = nx.length; nid.set(k, n); nx.push(x * q); ny.push(y * q); } return n; }, STEP = 45 / q;
    for (const [k, br, nm, P] of R) {
      let a = node(P[0], P[1]), len = 0, cur = [P[0] * q, P[1] * q];
      const close = (x, y) => { const b = node(x, y); if (b !== a && cur.length >= 4) { eA.push(a); eB.push(b); eC.push(k); eF.push(br ? 1 : 0); eN.push(nm); for (const v of cur) pts.push(v); eP.push(pts.length); } a = b; len = 0; cur = [x * q, y * q]; };
      for (let i = 2; i < P.length; i += 2) {
        const x0 = P[i - 2], y0 = P[i - 1], x1 = P[i], y1 = P[i + 1], d = hyp(x1 - x0, y1 - y0), m = Math.max(1, Math.ceil(d / STEP));
        for (let s = 1; s <= m; s++) { const x = s === m ? x1 : Math.round(x0 + (x1 - x0) * s / m), y = s === m ? y1 : Math.round(y0 + (y1 - y0) * s / m); cur.push(x * q, y * q); len += d / m; if (len >= STEP || (s === m && ((use.get(key(x, y)) || 0) > 1 || i === P.length - 2))) close(x, y); }
      }
    }
    const ne = this.ne = eA.length, nn = this.nn = nx.length;
    this.nx = Float32Array.from(nx); this.ny = Float32Array.from(ny); this.eA = Int32Array.from(eA); this.eB = Int32Array.from(eB); this.eC = Uint8Array.from(eC); this.eF = Uint8Array.from(eF); this.eN = Int32Array.from(eN); this.eP = Int32Array.from(eP); this.pts = Float32Array.from(pts);
    this.eL = new Float32Array(ne); this.eHp = new Float32Array(ne);
    for (let e = 0; e < ne; e++) { let L = 0; for (let i = eP[e] + 2; i < eP[e + 1]; i += 2) L += hyp(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); this.eL[e] = Math.max(.5, L); this.eHp[e] = 260 + ROAD_W[eC[e]] * 45; this.rasterRoad(e); }
    const deg = new Int32Array(nn + 1); for (let e = 0; e < ne; e++) { deg[eA[e] + 1]++; deg[eB[e] + 1]++; } for (let i = 0; i < nn; i++) deg[i + 1] += deg[i];
    this.aS = deg; const f = deg.slice(); this.aE = new Int32Array(ne * 2); for (let e = 0; e < ne; e++) { this.aE[f[eA[e]]++] = e; this.aE[f[eB[e]]++] = e; }
    for (let e = 0; e < ne; e++) this.checkEdge(e);
    this.eF0 = this.eF.slice(); // trechos fechados desde sempre: quem mora aqui já sabe
    this.components(); this.nhash = this.hash2(this.nx, this.ny, nn, 40);
    const mx = new Float32Array(ne), my = new Float32Array(ne); for (let e = 0; e < ne; e++) { mx[e] = (this.nx[eA[e]] + this.nx[eB[e]]) / 2; my[e] = (this.ny[eA[e]] + this.ny[eB[e]]) / 2; } this.ehash = this.hash2(mx, my, ne, 64);
    this.carEdges = []; for (let e = 0; e < ne; e++) if (eC[e] < 7 && eC[e] !== 8 && !(this.eF[e] & 6) && this.carComp && this.carComp[eA[e]] === this.carMain) this.carEdges.push(e);
  }
  walkEdge(e, step, fn) { const P = this.pts; for (let i = this.eP[e] + 2; i < this.eP[e + 1]; i += 2) { const x0 = P[i - 2], y0 = P[i - 1], dx = P[i] - x0, dy = P[i + 1] - y0, d = hyp(dx, dy) || 1e-3, m = Math.max(1, Math.ceil(d / step)); for (let s = 0; s <= m; s++) fn(x0 + dx * s / m, y0 + dy * s / m, dx / d, dy / d); } }
  rasterRoad(e) {
    const w = Math.max(this.cs * .5, ROAD_W[this.eC[e]] / 2 + (this.eC[e] < 8 ? 1.5 : 0)), cs = this.cs, g = this.g, m = Math.ceil(w / cs), foot = this.eC[e] === 9; let pc = -1;
    this.walkEdge(e, cs * .4, (x, y, ux, uy) => {
      if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const c = this.cell(x, y);
      // a via real vence: becos mais estreitos que a célula, passagens cobertas e viadutos ficam livres só na linha central
      if (g[c] & F.BUILD) { g[c] &= ~F.BUILD; this.gb[c] = -1; }
      // a rua não pode se ligar só pela quina de dois prédios: abre a célula por onde a linha passa mais perto
      if (pc >= 0 && pc !== c) { const X = c % this.gw, Y = c / this.gw | 0, U = pc % this.gw, V = pc / this.gw | 0; if (X !== U && Y !== V && Math.abs(X - U) === 1 && Math.abs(Y - V) === 1) { const a = V * this.gw + X, b = Y * this.gw + U; if (g[a] & F.BUILD && g[b] & F.BUILD) { const d = hyp((X + .5) * cs - x, (V + .5) * cs - y) < hyp((U + .5) * cs - x, (Y + .5) * cs - y) ? a : b; g[d] &= ~F.BUILD; this.gb[d] = -1; if (!foot) g[d] |= F.ROAD; } } } pc = c;
      for (let k = -m; k <= m; k++) { const o = k * w / m, px = x - uy * o, py = y + ux * o; if (px < 0 || py < 0 || px >= this.W || py >= this.H) continue; const d = this.cell(px, py); if (g[d] & F.WATER) g[d] |= F.BRIDGE; if (!foot && !(g[d] & F.BUILD)) g[d] |= F.ROAD; }
    });
  }
  // eF: 1 ponte · 2 bloqueada p/ pedestres · 4 bloqueada p/ carros · 8 destruída · 16 bloqueada até para quem escala
  checkEdge(e) {
    const g = this.g, P0 = PASS[0]; let car = 0, hit = 0;
    if (this.eF[e] & 8) { this.eF[e] |= 22; return; }
    this.walkEdge(e, this.cs * .4, (x, y, ux, uy) => {
      if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; if (P0[g[this.cell(x, y)]]) return; hit = 1; if (car) return;
      let ok = 0; for (const s of [-1, 1]) if (this.pass(x - uy * s * this.cs, y + ux * s * this.cs, 0)) ok = 1; if (!ok) car = 1;
    });
    const ped = hit && this.sealed(e, 0), cl = ped && this.sealed(e, 7); if (ped) car = 1;
    this.eF[e] = (this.eF[e] & 9) | (ped ? 2 : 0) | (car || this.eC[e] > 7 ? 4 : 0) | (cl ? 16 : 0);
  }
  // há um trecho da rua que não dá para contornar? cada parte bloqueada passa por uma busca local de até quatro células para os lados:
  // assim um muro em diagonal fecha a rua de verdade, e um monte de entulho no meio dela não
  sealed(e, mv) {
    const T = PASS[mv], g = this.g, S = []; this.walkEdge(e, this.cs * .4, (x, y) => { if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const c = this.cell(x, y); if (S[S.length - 1] !== c) S.push(c); });
    for (let k = 0; k < S.length; k++) { if (T[g[S[k]]]) continue; const a = k - 1; while (k < S.length && !T[g[S[k]]]) k++; if (!this.around(S, a, k, T)) return 1; } return 0;
  }
  anchor(c, T) { const gw = this.gw, X = c % gw, Y = c / gw | 0; let r = -1, bd = 99; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = X + i, y = Y + j, d = i * i + j * j; if (d < bd && x >= 0 && y >= 0 && x < gw && y < this.gh && T[this.g[y * gw + x]]) { bd = d; r = y * gw + x; } } return r; }
  around(S, a, b, T) {
    const gw = this.gw, gh = this.gh, g = this.g, M = 4, n = S.length, i0 = Math.max(0, a), i1 = Math.min(n - 1, b); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let k = i0; k <= i1; k++) { const x = S[k] % gw, y = S[k] / gw | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, x0 - M); y0 = Math.max(0, y0 - M); x1 = Math.min(gw - 1, x1 + M); y1 = Math.min(gh - 1, y1 + M); const w = x1 - x0 + 1, h = y1 - y0 + 1, seen = new Uint8Array(w * h), Q = [];
    const put = (x, y) => { if (x < x0 || y < y0 || x > x1 || y > y1) return; const q = (y - y0) * w + x - x0; if (!seen[q] && T[g[y * gw + x]]) { seen[q] = 1; Q.push(q); } };
    // esquina coberta por um muro: todas as ruas dela usam o mesmo ponto livre mais próximo, senão os dois lados do muro se encontrariam nela
    const c0 = a >= 0 ? S[a] : this.anchor(S[0], T), c1 = b < n ? S[b] : this.anchor(S[n - 1], T); if (c0 < 0 || c1 < 0) return false; put(c0 % gw, c0 / gw | 0); const goal = (c1 / gw | 0) * w - y0 * w + c1 % gw - x0;
    for (let k = 0; k < Q.length; k++) { const q = Q[k]; if (q === goal) return true; const x = q % w + x0, y = (q / w | 0) + y0, L = x > 0 && T[g[y * gw + x - 1]], R = x < gw - 1 && T[g[y * gw + x + 1]], U = y > 0 && T[g[(y - 1) * gw + x]], D = y < gh - 1 && T[g[(y + 1) * gw + x]]; put(x - 1, y); put(x + 1, y); put(x, y - 1); put(x, y + 1); if (L && U) put(x - 1, y - 1); if (R && U) put(x + 1, y - 1); if (L && D) put(x - 1, y + 1); if (R && D) put(x + 1, y + 1); }
    return false;
  }
  components() {
    const lab = (mask, E = this.eF) => { const c = new Int32Array(this.nn).fill(-1), sz = []; const st = []; for (let s = 0; s < this.nn; s++) { if (c[s] >= 0) continue; const id = sz.length; let n = 0; c[s] = id; st.push(s); while (st.length) { const u = st.pop(); n++; for (let k = this.aS[u]; k < this.aS[u + 1]; k++) { const e = this.aE[k]; if (E[e] & mask) continue; const v = this.eA[e] === u ? this.eB[e] : this.eA[e]; if (c[v] < 0) { c[v] = id; st.push(v); } } } sz.push(n); } let m = 0; sz.forEach((v, i) => { if (v > sz[m]) m = i; }); return [c, m, sz]; };
    let sz; [this.comp, this.mainComp, sz] = lab(2); this.okc = Uint8Array.from(sz, n => n >= 40 || n === Math.max(...sz.slice(0, 50)) ? 1 : 0); this.okc[this.mainComp] = 1; /* a rede que já valia no começo continua valendo mesmo quando um muro a separa do resto */ if (!this.ok0) { this.ok0 = new Uint8Array(this.nn); for (let n = 0; n < this.nn; n++) this.ok0[n] = this.okc[this.comp[n]]; } else for (let n = 0; n < this.nn; n++) if (this.ok0[n]) this.okc[this.comp[n]] = 1; [this.carComp, this.carMain] = lab(4);
    if (this.eF0 && this.nc0 !== this.ne) { this.nc0 = this.ne; this.comp0 = lab(2, this.eF0)[0]; } /* ligações da cidade como todos a conhecem, antes de qualquer estrago */
  }
  revalidate(x, y, r) { const l = []; this.near(this.ehash, x, y, r + 40, e => { this.checkEdge(e); l.push(e); }); this.compDirty = true; this.reflood(x, y, r + 12); return l; }
  classify() {
    const c = this.city, n = this.nb, W = this.W, r = this.rng, lu = new Uint8Array(this.gw * this.gh), counts = new Int32Array(15), area = this.barea;
    for (const l of c.la) if ([5, 6, 8].includes(l[0])) this.fillRings(l.slice(1).map(a => decodeRing(a, c.q)), k => { lu[k] = l[0]; });
    this.byCls = Array.from({ length: 15 }, () => []);
    for (let i = 0; i < n; i++) {
      let k = c.bc[i]; const u = lu[this.cell(this.bx[i], this.by[i])], v = h01(i * 7919 + 13), a = area[i];
      if (k < 0 || (k === 0 && v > .8 && a > 90)) { if (k === 0) k = v > .95 ? 10 : v > .87 ? 1 : 13; else if (u === 5 && a > 120) k = 2; else if (u === 6) k = v < .55 ? 1 : v < .8 ? 10 : 13; else if (a > 3500) k = v < .5 ? 2 : 1; else if (a < 45) k = 0; else k = v < .7 ? 0 : v < .82 ? 1 : v < .89 ? 10 : v < .96 ? 13 : 14; }
      if (k === 1 && v > .55) k = v > .85 ? 14 : 13; this.bcls[i] = k;
    }
    const given = i => c.bc[i] >= 0; // mapas minúsculos: respeita o uso escolhido e mantém ao menos metade como moradia
    const need = (k, m, minA) => { if (n < 60 && this.bcls.reduce((a, c) => a + (c === 0), 0) <= Math.ceil(n / 2)) return; let have = 0; for (let i = 0; i < n; i++) if (this.bcls[i] === k) have++; const q = Math.max(1, Math.round(n / m)); let t = 0; while (have < q && t++ < 4000) { const i = r.int(n); if (this.bcls[i] !== k && (n >= 60 || !given(i)) && area[i] > minA && this.bcls[i] !== 3 && this.bcls[i] !== 11 && this.bcls[i] !== 12) { this.bcls[i] = k; have++; } } };
    need(3, 6000, Math.min(200, W / 12)); need(11, 3500, 80); need(12, 4500, 80); need(4, 900, 100); need(13, 60, 40); need(14, 120, 40);
    for (let i = 0; i < n; i++) this.byCls[this.bcls[i]].push(i);
    this.clsHash = this.byCls.map(l => { const X = Float32Array.from(l, i => this.bx[i]), Y = Float32Array.from(l, i => this.by[i]), h = this.hash2(X, Y, l.length, 160); h.map = l; return h; });
  }
  // Malha de acesso: cada célula caminhável sabe em que direção fica a rua mais próxima POR CAMINHO (não em linha reta).
  initAccess() {
    const N = this.g.length, gw = this.gw, own = this.own = new Int32Array(N).fill(-1), dir = this.adir = new Uint8Array(N).fill(255), Q = new Int32Array(N); this.adx = [1, 0, -1, 0, 1, -1, -1, 1]; this.ady = [0, 1, 0, -1, 1, 1, -1, -1]; this.dlt = this.adx.map((x, k) => x + this.ady[k] * gw); let t = 0;
    for (let pass = 0; pass < 2; pass++) for (let e = 0; e < this.ne; e++) { if (this.eF[e] & 10 || (this.eF[e] & 1) !== pass || !this.okc[this.comp[this.eA[e]]]) continue; const L = this.eL[e] / 2, P = this.pts; let d = 0, px = P[this.eP[e]], py = P[this.eP[e] + 1]; this.walkEdge(e, this.cs * .8, (x, y) => { d += hyp(x - px, y - py); px = x; py = y; const c = this.cell(x, y); if (own[c] < 0 && PASS[0][this.g[c]]) { own[c] = d < L ? this.eA[e] : this.eB[e]; dir[c] = 8; Q[t++] = c; } }); }
    this.flood(Q, 0, t);
  }
  flood(Q, h, t) { const { own, adir: dir, g, gw, dlt } = this, P = PASS[0], X1 = this.W / this.cs - .5, Y1 = this.H / this.cs - .5; /* a última fileira de células pode ter o centro fora do mapa: por ali ninguém anda */ while (h < t) { const c = Q[h++], x = c % gw, y = (c - x) / gw; for (let k = 0; k < 8; k++) { if (x + this.adx[k] < 0 || x + this.adx[k] >= X1 || y + this.ady[k] < 0 || y + this.ady[k] >= Y1) continue; const v = c + dlt[k]; if (own[v] >= 0 || !P[g[v]]) continue; if (k > 3 && !(P[g[c + this.adx[k]]] && P[g[c + this.ady[k] * gw]])) continue; own[v] = own[c]; dir[v] = k < 4 ? k ^ 2 : k === 4 ? 6 : k === 5 ? 7 : k === 6 ? 4 : 5; Q[t++] = v; } } }
  reflood(x, y, r) { const cs = this.cs, gw = this.gw, x0 = clamp((x - r) / cs | 0, 1, gw - 2), x1 = clamp((x + r) / cs | 0, 1, gw - 2), y0 = clamp((y - r) / cs | 0, 1, this.gh - 2), y1 = clamp((y + r) / cs | 0, 1, this.gh - 2), Q = []; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * gw + i; if (this.own[c] >= 0 && PASS[0][this.g[c]]) Q.push(c); } this.flood(Q, 0, Q.length); }
  toRoad(x, y) { let c = this.cell(x, y); const n = this.own[c]; if (n < 0) return null; const o = [], cs = this.cs, gw = this.gw; for (let k = 0; k < 4000 && this.adir[c] < 8; k++) { c += this.dlt[this.adir[c]]; if (k % 2 || this.adir[c] === 8) o.push((c % gw + .5) * cs, ((c / gw | 0) + .5) * cs); } return { n, p: o }; }
  // posição ao longo de uma rua: metros desde o começo, afastamento e comprimento
  along(e, x, y) { const P = this.pts, t = this.eP[e + 1] - 2; let b = 1e12, s = 0, at = 0; for (let i = this.eP[e]; i < t; i += 2) { const ax = P[i], ay = P[i + 1], dx = P[i + 2] - ax, dy = P[i + 3] - ay, l = dx * dx + dy * dy || 1, L = Math.sqrt(l); let q = ((x - ax) * dx + (y - ay) * dy) / l; q = q < 0 ? 0 : q > 1 ? 1 : q; const u = ax + dx * q - x, v = ay + dy * q - y, d = u * u + v * v; if (d < b) { b = d; at = s + L * q; } s += L; } return { e, s: at, d: Math.sqrt(b), L: s }; }
  // ponto a s metros do começo de uma rua
  at(e, s) { const P = this.pts, t = this.eP[e + 1] - 4; for (let i = this.eP[e]; ; i += 2) { const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], l = hyp(dx, dy); if (s <= l || i >= t) { const q = l ? clamp(s / l, 0, 1) : 0; return [P[i] + dx * q, P[i + 1] + dy * q]; } s -= l; } }
  // rua em que alguém está: a que passa mais perto entre as que chegam ao nó n
  street(n, x, y, R = 14) { let r = null; for (let k = this.aS[n]; k < this.aS[n + 1]; k++) { const e = this.aE[k]; if (this.eF0[e] & 2) continue; const q = this.along(e, x, y); if (q.d < (r ? r.d : R)) r = q; } return r; }
  room(b) { return this.bcap[b] * ROOM[this.bcls[b]]; } // quanta gente cabe: loja, escola e templo recebem bem mais por metro que uma casa
  door0(b) { return 40 + Math.min(120, Math.sqrt(this.barea[b]) * 2); } // resistência da porta inteira
  door(b) { // porta sob demanda: célula da borda com acesso REAL à rua, a mais próxima dela
    if (this.bdoorOk[b]) return this.bdoorOk[b] > 0; const cs = this.cs, gw = this.gw, r = this.brad[b] + cs * 2, x0 = clamp((this.bx[b] - r) / cs | 0, 1, gw - 2), x1 = clamp((this.bx[b] + r) / cs | 0, 1, gw - 2), y0 = clamp((this.by[b] - r) / cs | 0, 1, this.gh - 2), y1 = clamp((this.by[b] + r) / cs | 0, 1, this.gh - 2); let bs = 1e12, bc = -1;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * gw + i; if (this.gb[c] !== b) continue; for (let k = 0; k < 4; k++) { const v = c + this.dlt[k]; if (this.own[v] < 0 || !PASS[0][this.g[v]] || (v % gw + .5) * cs >= this.W || ((v / gw | 0) + .5) * cs >= this.H) continue; const n = this.own[v], s = sqr(this.nx[n] - (v % gw + .5) * cs) + sqr(this.ny[n] - ((v / gw | 0) + .5) * cs); if (s < bs) { bs = s; bc = v; } } }
    if (bc < 0) { this.bdoorOk[b] = -1; return false; } this.bdx[b] = (bc % gw + .5) * cs; this.bdy[b] = ((bc / gw | 0) + .5) * cs; this.bnode[b] = this.own[bc]; this.bdoorOk[b] = 1; return true;
  }
  // por onde se sai de um prédio: a porta ou, se ela não existe ou foi tapada por uma obra, o chão livre mais próximo que dá na rua
  wayOut(b) {
    if (this.door(b) && this.pass(this.bdx[b], this.bdy[b], 0)) return { x: this.bdx[b], y: this.bdy[b] }; const cs = this.cs, gw = this.gw, X = this.bx[b] / cs | 0, Y = this.by[b] / cs | 0, n = Math.ceil((this.brad[b] + 60) / cs); let f = null, fd = 1e9, g = null, gd = 1e9;
    for (let r = 0; r <= n && !(f && r > fd); r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : Math.max(1, 2 * r)) { const x = (X + i + .5) * cs, y = (Y + j + .5) * cs; if (!this.pass(x, y, 0)) continue; const d = hyp(i, j), c = (Y + j) * gw + X + i; if (this.own[c] >= 0) { if (d < fd) { fd = d; f = { x, y }; } } else if (d < gd) { gd = d; g = { x, y }; } } return f || g;
  }
  nearestNode(x, y, R = 120, main = true) {
    let best = -1, bd = R * R; for (let r = 40; r <= R + 40; r *= 2) { this.near(this.nhash, x, y, Math.min(r, R), n => { if (main && !this.okc[this.comp[n]]) return; const d = sqr(this.nx[n] - x) + sqr(this.ny[n] - y); if (d < bd) { bd = d; best = n; } }); if (best >= 0 && bd <= r * r) break; } return best;
  }
  nearestB(k, x, y, R, ok) { const h = this.clsHash[k]; let b = -1, bd = R * R; for (let r = 160; r <= R * 2; r *= 2) { this.near(h, x, y, Math.min(r, R), j => { const i = h.map[j], d = sqr(this.bx[i] - x) + sqr(this.by[i] - y); if (d < bd && this.bst[i] < 2 && (!ok || ok(i))) { bd = d; b = i; } }); if (b >= 0 && bd <= r * r) break; } return b; }
  initTreeHash() { const n = this.trees.length >> 1, X = new Float32Array(n), Y = new Float32Array(n); for (let i = 0; i < n; i++) { X[i] = this.trees[2 * i]; Y[i] = this.trees[2 * i + 1]; } this.thash = this.hash2(X, Y, n, 48); }
  initTerrain() { const el = this.city.el; this.slope = new Float32Array(4096); if (!el) return; const sx = this.W / 63, sy = this.H / 63; for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const a = el[j * 64 + Math.min(63, i + 1)] - el[j * 64 + Math.max(0, i - 1)], b = el[Math.min(63, j + 1) * 64 + i] - el[Math.max(0, j - 1) * 64 + i]; this.slope[j * 64 + i] = 1 / (1 + 1.4 * hyp(a / (2 * sx), b / (2 * sy))); } }
  slopeAt(x, y) { return this.slope[clamp(y / this.H * 63 | 0, 0, 63) * 64 + clamp(x / this.W * 63 | 0, 0, 63)] || 1; }
  streetName(x, y) { let b = '', bd = 1e9; this.near(this.ehash, x, y, 60, e => { if (this.eN[e] < 0) return; const n = this.eA[e], d = sqr(this.nx[n] - x) + sqr(this.ny[n] - y); if (d < bd) { bd = d; b = this.city.names[this.eN[e]]; } }); return b; }
}
