// O que faz barulho contínuo na cidade agora (sirenes em serviço, aeronaves, embarcações, blindados, passos de titãs), esteja ou não na tela.
// Só informa a página: não muda nada na simulação.
import { SPECIES, SP } from './species.js'; import { F } from './world.js';
const KEEP = ['disco', 'blindado', 'helicoptero', 'aviao', 'drone', 'barco'].map(k => SP[k]), BIG = ['colosso', 'marchador'].map(k => SP[k]);
export class Soundscape {
  soundScene() { // lista achatada: tipo, identificador, x, y, z (3 a 5 = sirene do veículo; 10 + espécie = motor; 100 + espécie = passos)
    const o = [], V = this.veh, A = this.A, n = {}; for (const H of this.hauls.values()) { const v = H.v; if (v < 0 || V.st[v] !== 1 || H.st !== 'indo' && H.st !== 'levando') continue; const ty = V.ty[v]; if (ty >= 3 && ty <= 5) o.push(ty, v, Math.round(V.x[v]), Math.round(V.y[v]), 0); }
    const want = KEEP.concat(BIG).filter(s => this.count[s] > 0); if (want.length) { const W = new Uint8Array(SPECIES.length); for (const s of want) W[s] = BIG.includes(s) ? 100 : 10; for (let i = 0; i < A.hi; i++) { const s = A.sp[i]; if (!W[s] || !A.alive[i] || A.inb[i] !== -1) continue; if (W[s] === 100 && Math.abs(A.vx[i]) + Math.abs(A.vy[i]) < .15) continue; if ((n[s] = (n[s] || 0) + 1) > 16) continue; o.push(W[s] + s, A.uid[i] % 1e6, Math.round(A.x[i]), Math.round(A.y[i]), Math.round(A.z[i])); } }
    for (const N of this.nests) if (N.z >= 0) o.push(10 + A.sp[N.i], N.id, Math.round(N.x), Math.round(N.y), Math.round(N.z)); return o;
  }
  waterGrid() { // quanto de água há em cada quadrado de 64 m, para se ouvir o mar e os rios
    const w = this.w, S = 64, W = Math.ceil(w.W / S), H = Math.ceil(w.H / S), a = new Uint8Array(W * H), c = new Uint16Array(W * H), t = new Uint16Array(W * H); for (let i = 0; i < w.g.length; i++) { const x = (i % w.gw + .5) * w.cs / S | 0, y = ((i / w.gw | 0) + .5) * w.cs / S | 0, k = y * W + x; if (x >= W || y >= H) continue; t[k]++; if (w.g[i] & F.WATER) c[k]++; } for (let k = 0; k < a.length; k++) a[k] = t[k] ? Math.round(c[k] / t[k] * 255) : 0; return { S, W, H, a };
  }
}
