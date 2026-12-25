// P.M.G. — Performance & Memory Governor. Agente determinístico por regras: mede, decide e registra o motivo.
// A câmera NUNCA entra aqui como critério de simulação: ela só decide o que é desenhado/enviado.
export class Governor {
  constructor(S) { this.S = S; this.stride = 4; this.pathB = 40; this.localB = 60; this.thinkB = 60; this.ai = 0; this.aiMs = 0; this.aiN = 0; this.aiQ = 0; this.snapHz = 12; this.effects = 1; this.quality = 3; this.auto = true; this.ms = 0; this.peak = 0; this.fps = 60; this.log = []; this.t0 = 0; this.bad = 0; this.good = 0; this.fbad = 0; this.fgood = 0; this.slow = 1; this.mem = 0; this.active = 0; this.walk = 0; this.indoor = 0; this.saved = 0; this.runs = 0; this.aiT = 0; this.aiD = 0; this.alt = 0; this.fixed = 0; this.w0 = 0; this.i0 = 0; this.tk0 = 0; }
  note(m) { this.log.unshift({ t: this.S.t, m }); if (this.log.length > 24) this.log.pop(); }
  sample(ms) { this.ms += (ms - this.ms) * .06; this.peak = Math.max(this.peak * .995, ms); }
  frame(f) { this.fps = f.fps; this.gpu = f; }
  bytes() { const S = this.S, w = S.w; let b = S.A.bytes() + S.veh.bytes() + S.smoke.byteLength; for (const k in w) if (ArrayBuffer.isView(w[k])) b += w[k].byteLength; for (const k in S.nav.fields) b += S.nav.fields[k].byteLength; let p = 0; for (let i = 0; i < S.A.hi; i++) if (S.A.path[i]) p += S.A.path[i].length * 8 + 32; return this.mem = b + p; }
  // custo da inteligência: tempo por passo, decisões por segundo simulado e quantas esperaram vez. Decisões adiadas continuam na fila: ninguém perde objetivo, plano ou memória
  measure() {
    const S = this.S, s = S.stats, n = S.tick - this.tk0; if (n < 5) return; const w = s.waited || 0, q = s.instinct || 0; this.aiMs = this.ai / n; this.aiN = ((s.thought || 0) - this.aiT) / n * 10; this.aiQ = (w - this.w0) / n; this.aiI = (q - this.i0) / n; this.ai = 0; this.aiT = s.thought || 0; this.w0 = w; this.i0 = q; this.tk0 = S.tick;
  }
  think(speed) { // 1 vez por segundo de relógio real
    this.measure(); if (!this.auto) return; if (this.fixed) return this.look(); /* no desafio do dia os limites da simulação não mudam: as mesmas ordens dão o mesmo resultado em qualquer aparelho */ const lim = Math.max(3, 70 / Math.max(1, speed)); // fatia do passo que a IA pode usar
    if (this.aiMs > lim && this.thinkB > 12) { this.thinkB = Math.max(12, Math.round(this.thinkB * .75)); this.note(`Decisões em ${this.aiMs.toFixed(1)} ms por passo: até ${this.thinkB} por vez, as outras esperam na fila sem perder o objetivo`); } else if (this.aiMs < lim * .4 && this.thinkB < 60) { this.thinkB = Math.min(60, this.thinkB + 8); if (this.thinkB === 60) this.note('Folga de processamento: decisões voltam ao ritmo normal'); } const budget = 100 / Math.max(1, speed) * .75; // ms por tick para manter a velocidade pedida
    if (this.ms > budget) { this.bad++; this.good = 0; } else if (this.ms < budget * .45) { this.good++; this.bad = 0; } else this.bad = this.good = 0;
    if (this.bad >= 2) { this.bad = 0; if (this.stride < 10) { this.stride += 2; this.note(`Tick em ${this.ms.toFixed(1)} ms (meta ${budget.toFixed(0)}): moradores calmos passam a atualizar a cada ${this.stride} ticks`); } else if (this.pathB > 14) { this.pathB = Math.max(14, this.pathB - 8); this.localB = Math.max(20, this.localB - 10); this.note(`Limite de rotas por tick reduzido para ${this.pathB}`); } }
    if (this.good >= 6) { this.good = 0; if (this.pathB < 40) { this.pathB = Math.min(40, this.pathB + 8); this.localB = Math.min(60, this.localB + 10); this.note(`Folga de processamento: ${this.pathB} rotas por tick`); } else if (this.stride > 4) { this.stride -= 2; this.note(`Folga de processamento: atualização a cada ${this.stride} ticks`); } }
    this.look();
  }
  look() { // só o desenho
    if (this.fps < 26) { this.fbad++; this.fgood = 0; } else if (this.fps > 50) { this.fgood++; this.fbad = 0; } else this.fbad = this.fgood = 0;
    if (this.fbad >= 3 && this.quality > 0) { this.fbad = 0; this.quality--; this.effects = [.3, .5, .75, 1][this.quality]; this.snapHz = this.quality < 2 ? 8 : 12; this.note(`${this.fps.toFixed(0)} quadros/s: qualidade visual ${this.quality + 1} de 4`); } if (this.fgood >= 12 && this.quality < 3) { this.fgood = 0; this.quality++; this.effects = [.3, .5, .75, 1][this.quality]; this.snapHz = this.quality < 2 ? 8 : 12; this.note(`Desenho estável: qualidade visual ${this.quality + 1} de 4`); }
  }
  report() { const S = this.S; return { ms: this.ms, peak: this.peak, stride: this.stride, pathB: this.pathB, snapHz: this.snapHz, quality: this.quality, effects: this.effects, auto: this.auto, fixed: this.fixed, mem: this.bytes(), active: this.active, walk: this.walk, indoor: this.indoor, saved: this.saved, slow: this.slow, aiMs: this.aiMs, aiN: this.aiN, aiQ: this.aiQ, thinkB: this.thinkB, minds: S.planN || 0, ents: S.A.n, cap: S.A.cap, free: S.A.free.length, veh: S.veh.n, route: S.nav.stats.route, local: S.nav.stats.local, field: S.nav.stats.field, log: this.log.slice(0, 12) }; }
}
