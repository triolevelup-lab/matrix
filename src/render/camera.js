// Câmera em perspectiva: alvo no chão, distância, inclinação (0 = vista de cima) e rumo. y cresce para o sul.
import { clamp } from '../sim/util.js';
export const FOV = .62, CAMS = {
  estrategica: ['Aérea estratégica', c => ({ d: c.fit * .55, tilt: .02 })], aerea: ['Aérea próxima', () => ({ d: 260, tilt: .12 })], obliqua: ['Oblíqua', () => ({ d: 330, tilt: .92 })], isometrica: ['Isométrica', () => ({ d: 420, tilt: .96, hd: Math.PI / 4 })], lateral: ['Lateral inclinada', () => ({ d: 210, tilt: 1.16 })], bairro: ['Bairro', () => ({ d: 720, tilt: .72 })], regiao: ['Região', c => ({ d: Math.min(c.fit, 2100), tilt: .5 })], territorio: ['Território completo', c => c.whole()],
};
export class Camera {
  constructor() { this.x = this.y = 0; this.d = 900; this.tilt = .5; this.hd = 0; this.t = { x: 0, y: 0, d: 900, tilt: .5, hd: 0 }; this.w = 800; this.h = 600; this.vp = new Float32Array(16); this.eye = new Float32Array(3); this.shake = 0; this.follow = null; this.W = this.H = 1000; this.fit = 2000; this.top = this.right = 0; }
  bounds(W, H) { this.W = W; this.H = H; const asp = this.w / this.h; this.fit = Math.max(H, W / asp) / (2 * Math.tan(FOV / 2)) * 1.3; }
  whole() { const m = Math.max(this.W / Math.max(120, this.w - this.right - 24), this.H / Math.max(120, this.h - this.top - 24)); return { d: m * this.h / (2 * Math.tan(FOV / 2)), tilt: 0, hd: 0, x: this.W / 2 + this.right / 2 * m, y: this.H / 2 }; } // enquadra a cidade na área livre da tela
  jump(o) { Object.assign(this.t, o); Object.assign(this, o); }
  mode(k) { const o = CAMS[k][1](this); if (o.hd !== undefined) o.hd = this.near(o.hd); Object.assign(this.t, o); this.name = k; if (k === 'territorio' || k === 'estrategica') this.follow = null; }
  near(a) { return this.t.hd + Math.atan2(Math.sin(a - this.t.hd), Math.cos(a - this.t.hd)); }
  update(dt) {
    const t = this.t; t.d = clamp(t.d, 14, this.fit * 1.25); t.tilt = clamp(t.tilt, 0, 1.28); const mg = Math.min(300, t.d * .28); t.x = clamp(t.x, -mg, this.W + mg); t.y = clamp(t.y, -mg, this.H + mg); /* uma folga na borda, para ver o limite da cidade quando um painel cobre parte da tela */ const k = 1 - Math.exp(-dt * 9), kf = this.follow ? 1 - Math.exp(-dt * 14) : k; this.x += (t.x - this.x) * kf; this.y += (t.y - this.y) * kf; this.d *= Math.pow(t.d / this.d, k); this.tilt += (t.tilt - this.tilt) * k; this.hd += (t.hd - this.hd) * k; this.shake *= Math.exp(-dt * 5);
    const st = Math.sin(this.tilt), ct = Math.cos(this.tilt), sh = Math.sin(this.hd), ch = Math.cos(this.hd), d = this.d, q = this.shake * Math.min(1, d / 200), jx = q ? (Math.random() - .5) * q : 0, jy = q ? (Math.random() - .5) * q : 0; const e = this.eye; e[0] = sh * st * d + jx; e[1] = ch * st * d + jy; e[2] = ct * d;
    const f = this.f = [-sh * st, -ch * st, -ct], r = this.r = [ch, -sh, 0], u = this.u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const s = 1 / Math.tan(FOV / 2), sx = s / (this.w / this.h), n = Math.max(.6, d * .04), fr = d * 7 + 900, A = (fr + n) / (fr - n), B = -2 * fr * n / (fr - n), dr = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), du = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), df = -(f[0] * e[0] + f[1] * e[1] + f[2] * e[2]), m = this.vp;
    m[0] = r[0] * sx; m[4] = r[1] * sx; m[8] = r[2] * sx; m[12] = dr * sx; m[1] = u[0] * s; m[5] = u[1] * s; m[9] = u[2] * s; m[13] = du * s; m[2] = f[0] * A; m[6] = f[1] * A; m[10] = f[2] * A; m[14] = df * A + B; m[3] = f[0]; m[7] = f[1]; m[11] = f[2]; m[15] = df;
    this.px = 2 * Math.tan(FOV / 2) / this.h; this.mpp = this.d * this.px;
  }
  ray(sx, sy) { const s = Math.tan(FOV / 2), a = (sx / this.w * 2 - 1) * s * this.w / this.h, b = (1 - sy / this.h * 2) * s, { f, r, u } = this; return [f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b]; }
  ground(sx, sy, z = 0) { const v = this.ray(sx, sy); if (v[2] > -.02) v[2] = -.02; const k = (z - this.eye[2]) / v[2]; return { x: this.x + this.eye[0] + v[0] * k, y: this.y + this.eye[1] + v[1] * k }; }
  project(x, y, z = 0) { const m = this.vp, a = x - this.x, b = y - this.y, w = m[3] * a + m[7] * b + m[11] * z + m[15]; if (w <= .1) return null; return { x: ((m[0] * a + m[4] * b + m[8] * z + m[12]) / w + 1) * .5 * this.w, y: (1 - (m[1] * a + m[5] * b + m[9] * z + m[13]) / w) * .5 * this.h, w }; }
  rect() { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [a, b] of [[0, 0], [this.w, 0], [0, this.h], [this.w, this.h]]) { const p = this.ground(a, b), dx = p.x - this.x, dy = p.y - this.y, l = Math.hypot(dx, dy), k = Math.min(1, this.d * 5 / l); p.x = this.x + dx * k; p.y = this.y + dy * k; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } return { x0, y0, x1, y1 }; }
  pan(dx, dy) { const a = this.ground(this.w / 2, this.h * .55), b = this.ground(this.w / 2 - dx, this.h * .55 - dy); this.t.x += b.x - a.x; this.t.y += b.y - a.y; this.follow = null; }
  zoomAt(k, sx, sy) { const t = this.t, d0 = t.d; t.d = clamp(t.d * k, 14, this.fit * 1.25); if (this.follow) return; const p = this.ground(sx, sy), q = 1 - t.d / d0; t.x += (p.x - this.x) * q; t.y += (p.y - this.y) * q; }
}
