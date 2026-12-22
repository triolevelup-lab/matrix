// Música composta na hora, em camadas. A tensão (0 a 1) sobe e desce devagar e decide andamento, acordes e quais instrumentos entram.
import { clamp } from '../sim/util.js';
const CALM = [[[0, 7, 12, 15], [-4, 3, 8, 12], [3, 7, 10, 14], [-2, 5, 10, 14]], [[0, 7, 14, 15], [3, 10, 14, 19], [5, 8, 12, 15], [-4, 3, 7, 12]], [[-4, 3, 8, 14], [-2, 5, 10, 14], [0, 7, 12, 15], [-5, 2, 7, 10]]]; // lá menor, em semitons
const DARK = [[[0, 7, 12, 15], [1, 5, 8, 13], [0, 7, 12, 14], [-5, 2, 6, 11]], [[0, 3, 7, 13], [-4, 1, 8, 12], [1, 5, 8, 12], [-5, -1, 5, 8]], [[0, 7, 8, 15], [0, 6, 9, 15], [-2, 3, 6, 13], [1, 5, 8, 11]]];
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19], OST = [[0, 0, 7, 0, 3, 0, 7, 8], [0, 12, 7, 12, 3, 12, 7, 10], [0, 0, 1, 0, 0, 0, 3, 1]];
const rng = s => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; let t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
export const layers = k => ({ sino: clamp(1 - k * 2.3, 0, 1), coro: clamp(1.1 - k * 1.5, 0, 1) * .8, pad: 1 - k * .45, baixo: clamp((k - .08) * 2.4, 0, 1), coracao: clamp((k - .16) * 5, 0, 1) * clamp((.62 - k) * 6, 0, 1), tambor: clamp((k - .3) * 3.2, 0, 1), ostinato: clamp((k - .4) * 3, 0, 1), cordas: clamp((k - .5) * 2.6, 0, 1), tique: clamp((k - .62) * 3.5, 0, 1), metal: k > .78 ? 1 : 0 });
export class Music {
  constructor(S) { this.S = S; this.k = 0; this.to = 0; this.i = 0; this.next = 0; this.live = new Set(); this.r = rng(7); this.key = 0; this.set = 0; this.mel = 4; this.notes = 0; this.bpm = 60; this.hist = []; }
  /** Cada cidade tem o seu tom e a sua sequência de acordes. */
  tune(name) { let h = 2166136261; for (const c of String(name || 'zar')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h >>>= 0; this.key = h % 8 - 5; this.set = (h >>> 5) % 3; this.r = rng(h | 1); this.i = 0; this.mel = 4; }
  /** Aproxima a tensão do alvo: sobe em cerca de 10 s, desce em cerca de meio minuto. */
  drift(dt) { this.k += (this.to - this.k) * (1 - Math.exp(-dt / (this.to > this.k ? 8 : 17))); if (Math.abs(this.k - this.to) < .002) this.k = this.to; return this.k; }
  tick() {
    const c = this.S.ctx, now = c.currentTime; if (!this.S.has('pad') || !this.S.has('baixo')) return; if (this.next < now - 1) this.next = now + .08; // voltou de uma pausa longa
    while (this.next < now + .55) { this.step(this.next); this.bpm = 58 + 46 * this.k; this.next += 60 / this.bpm / 4; }
  }
  note(name, st, t, g, o = {}) { // toca um instrumento `st` semitons acima do lá de base
    const S = this.S, c = S.ctx, b = S.pick(name); if (!b || this.live.size > 30) return null; const n = c.createBufferSource(), a = c.createGain(); n.buffer = b; n.playbackRate.value = 2 ** (st / 12); const at = o.at ?? .004, d = o.d; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + at); n.connect(a); let out = a; if (o.p && S.panner) { const p = c.createStereoPanner(); p.pan.value = o.p; a.connect(p); out = p; } out.connect(S.cat.musica);
    if (d) { n.loop = true; a.gain.setValueAtTime(g, t + Math.max(at, d - .2)); a.gain.setTargetAtTime(0, t + d, (o.rl || 1.6) / 3); n.start(t, this.r() * (b.duration - .1)); n.stop(t + d + (o.rl || 1.6) * 1.6); } else n.start(t); const V = { n, a, name }; this.live.add(V); this.notes++; n.onended = () => { this.live.delete(V); a.disconnect(); if (out !== a) out.disconnect(); }; return V;
  }
  step(t) { // semicolcheia
    const k = this.k, L = layers(k), s = this.i % 16, bar = this.i >> 4, r = this.r, key = this.key, sx = 60 / this.bpm / 4, prog = (k > .42 ? DARK : CALM)[this.set], ch = prog[(bar >> 1) % 4], first = s === 0 && !(bar & 1); this.i++;
    if (first) { const d = sx * 32; // acorde novo a cada dois compassos
      ch.forEach((n, i) => this.note('pad', key + n, t, .2 * L.pad * (i ? .8 : 1), { at: 1.5, d, rl: 2.4, p: (i - 1.5) * .3 })); if (L.coro > .05) this.note('coro', key + ch[2] - 12 * (key + ch[2] > 12), t, .17 * L.coro, { at: 2.4, d, rl: 3 }); if (L.baixo > .03) this.note('baixo', key + ch[0], t, .5 * L.baixo, { at: .5, d, rl: 1 }); if (L.cordas > .03) { this.note('cordas', key + ch[1], t, .2 * L.cordas, { at: .9, d, rl: 1, p: -.45 }); this.note('cordas', key + ch[3], t, .17 * L.cordas, { at: 1.1, d, rl: 1, p: .45 }); }
      if (L.metal && !(bar % 8)) this.note('metal', key + ch[0], t, .3); this.hist.push(+k.toFixed(3)); if (this.hist.length > 60) this.hist.shift(); }
    if (L.sino > .02 && s % 2 === 0 && r() < (s % 8 === 0 ? .42 : .15) * L.sino) { this.mel = clamp(this.mel + (r() * 5 | 0) - 2, 0, PENTA.length - 1); this.note('sino', key + PENTA[this.mel] - (r() < .3 ? 12 : 0), t, (.13 + .09 * r()) * L.sino, { p: r() * 1.2 - .6 }); }
    if (L.coracao > .03 && s % 8 === 0) this.note('coracao', 0, t, .62 * L.coracao);
    if (L.tambor > .03) { const P = k > .75 ? [1, 0, 0, .5, 0, 0, .7, 0, .9, 0, .4, 0, .8, 0, .5, .4] : k > .52 ? [1, 0, 0, 0, 0, 0, .6, 0, .9, 0, 0, 0, 0, 0, .5, 0] : [1, 0, 0, 0, 0, 0, 0, 0, .7, 0, 0, 0, 0, 0, 0, 0]; if (P[s]) this.note('tambor', s % 8 ? 2 : 0, t, .6 * P[s] * L.tambor); }
    if (L.ostinato > .03 && (s % 2 === 0 || k > .76)) { const O = OST[this.set], n = O[(this.i - 1 >> (k > .76 ? 0 : 1)) % 8]; this.note('ostinato', key + ch[0] + n - (key + ch[0] > 4 ? 12 : 0), t, (s % 4 === 0 ? .3 : .19) * L.ostinato, { p: s % 4 < 2 ? -.3 : .3 }); }
    if (L.tique > .03 && s % 2) this.note('tique', 0, t, (s % 4 === 3 ? .3 : .16) * L.tique, { p: .25 }); if (L.tique > .2 && s === 0 && bar % 8 === 6) this.note('prato', 0, t, .3 * L.tique);
  }
  hit() { const c = this.S.ctx; if (c) this.note('metal', this.key, c.currentTime + .03, .34); } // entrada de uma ameaça enorme
  finale(win) { // desfecho da partida
    const c = this.S.ctx; if (!c) return; const t = c.currentTime + .05, K = this.key; if (win) [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((h, i) => { h.forEach((n, j) => { this.note('sino', K + n, t + i * .42 + j * .03, .3); this.note('cordas', K + n - 12, t + i * .42, .16, { at: .1, d: i === 3 ? 2.6 : .4, rl: i === 3 ? 2 : .3 }); }); this.note('tambor', 0, t + i * .42, .5); }); else [[0, 3, 7], [-2, 1, 6], [-5, -2, 1]].forEach((h, i) => h.forEach(n => this.note('cordas', K + n - 12, t + i * 1.1, .2, { at: .3, d: i === 2 ? 3 : 1, rl: i === 2 ? 3 : .6 })), this.note('metal', K - 12, t, .3)); this.next = t + 4.5; this.to = 0; this.k *= .4;
  }
  silence() { const c = this.S.ctx; for (const V of this.live) { V.a.gain.cancelScheduledValues(c.currentTime); V.a.gain.setTargetAtTime(0, c.currentTime, .12); try { V.n.stop(c.currentTime + .6); } catch { /* já parou */ } } this.next = 0; }
}
