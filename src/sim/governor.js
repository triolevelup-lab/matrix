// P.M.G. — Performance & Memory Governor. Agente determinístico por regras: mede, decide e registra o motivo.
// A câmera NUNCA entra aqui como critério de simulação: ela só decide o que é desenhado/enviado.
export class Governor {
  constructor(S) { this.S = S; this.stride = 4; this.pathB = 40; this.localB = 60; this.snapHz = 12; this.effects = 1; this.quality = 3; this.auto = true; this.ms = 0; this.peak = 0; this.fps = 60; this.log = []; this.t0 = 0; this.bad = 0; this.good = 0; this.fbad = 0; this.fgood = 0; this.slow = 1; this.mem = 0; this.active = 0; this.walk = 0; this.indoor = 0; this.saved = 0; this.runs = 0; }
  note(m) { this.log.unshift({ t: this.S.t, m }); if (this.log.length > 24) this.log.pop(); }
  sample(ms) { this.ms += (ms - this.ms) * .06; this.peak = Math.max(this.peak * .995, ms); }
  frame(f) { this.fps = f.fps; this.gpu = f; }
  bytes() { const S = this.S, w = S.w; let b = S.A.bytes() + S.veh.bytes() + S.smoke.byteLength; for (const k in w) if (ArrayBuffer.isView(w[k])) b += w[k].byteLength; for (const k in S.nav.fields) b += S.nav.fields[k].byteLength; let p = 0; for (let i = 0; i < S.A.hi; i++) if (S.A.path[i]) p += S.A.path[i].length * 8 + 32; return this.mem = b + p; }
  think(speed) { // 1 vez por segundo de relógio real
    if (!this.auto) return; const budget = 100 / Math.max(1, speed) * .75; // ms por tick para manter a velocidade pedida
    if (this.ms > budget) { this.bad++; this.good = 0; } else if (this.ms < budget * .45) { this.good++; this.bad = 0; } else this.bad = this.good = 0;
    if (this.bad >= 2) { this.bad = 0; if (this.stride < 10) { this.stride += 2; this.note(`Tick em ${this.ms.toFixed(1)} ms (meta ${budget.toFixed(0)}): moradores calmos passam a atualizar a cada ${this.stride} ticks`); } else if (this.pathB > 14) { this.pathB = Math.max(14, this.pathB - 8); this.localB = Math.max(20, this.localB - 10); this.note(`Limite de rotas por tick reduzido para ${this.pathB}`); } }
    if (this.good >= 6) { this.good = 0; if (this.pathB < 40) { this.pathB = Math.min(40, this.pathB + 8); this.localB = Math.min(60, this.localB + 10); this.note(`Folga de processamento: ${this.pathB} rotas por tick`); } else if (this.stride > 4) { this.stride -= 2; this.note(`Folga de processamento: atualização a cada ${this.stride} ticks`); } }
    if (this.fps < 26) { this.fbad++; this.fgood = 0; } else if (this.fps > 50) { this.fgood++; this.fbad = 0; } else this.fbad = this.fgood = 0;
    if (this.fbad >= 3 && this.quality > 0) { this.fbad = 0; this.quality--; this.effects = [.3, .5, .75, 1][this.quality]; this.snapHz = this.quality < 2 ? 8 : 12; this.note(`${this.fps.toFixed(0)} quadros/s: qualidade visual ${this.quality + 1} de 4`); } if (this.fgood >= 12 && this.quality < 3) { this.fgood = 0; this.quality++; this.effects = [.3, .5, .75, 1][this.quality]; this.snapHz = this.quality < 2 ? 8 : 12; this.note(`Desenho estável: qualidade visual ${this.quality + 1} de 4`); }
  }
  report() { const S = this.S; return { ms: this.ms, peak: this.peak, stride: this.stride, pathB: this.pathB, snapHz: this.snapHz, quality: this.quality, effects: this.effects, auto: this.auto, mem: this.bytes(), active: this.active, walk: this.walk, indoor: this.indoor, saved: this.saved, slow: this.slow, ents: S.A.n, cap: S.A.cap, free: S.A.free.length, veh: S.veh.n, route: S.nav.stats.route, local: S.nav.stats.local, field: S.nav.stats.field, log: this.log.slice(0, 12) }; }
}
