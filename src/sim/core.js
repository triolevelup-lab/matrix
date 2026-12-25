// Laço da simulação. O mesmo código roda no Worker e, se ele não puder ser criado, na própria página.
import { Sim } from './sim.js';
export async function gunzip(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
export class Core {
  constructor(post) { this.post = post; this.S = null; this.speed = 0; this.cam = { x0: 0, y0: 0, x1: 0, y1: 0 }; this.sel = null; this.acc = 0; this.last = 0; this.k = 0; this.nx = this.ns = this.no = this.ni = 0; }
  async on(m) {
    try {
      if (m.m === 'init') { clearTimeout(this.tm); this.speed = 0; const c = m.city || JSON.parse(await gunzip(m.gz)); const t = Date.now(); this.S = new Sim(c, m.scn, m.saved); this.sel = null; const S = this.S; S.clock = () => performance.now(); for (const e of S.debris) S.ev({ t: 'entulho', x: e.x, y: e.y, c: e.c, o: e.o }); S.w.treeSt.forEach((s, i) => { if (s) S.events.push({ t: 'arvore', i, s }); }); if (m.saved) { for (const e of S.deadBridges) { const a = S.w.eP[e], b = S.w.eP[e + 1]; S.events.push({ t: 'ponte', pts: Array.from(S.w.pts.slice(a, b)), w: 9 }); } } this.post({ m: 'ready', ms: Date.now() - t, cls: S.w.bcls, W: S.w.W, H: S.w.H, exits: S.exits, pop: S.pop0, parks: S.parks.length, water: S.waterPts.length, rules: S.rules, wat: S.waterGrid(), net: S.gridStatic() }); this.snap(); this.status(); this.last = performance.now(); this.loop(); return; }
      const S = this.S; if (!S) return; switch (m.m) {
        case 'speed': this.speed = m.v; this.last = performance.now(); this.acc = 0; if (!m.v) this.snap(); break; /* ao pausar, a tela mostra o instante exato da pausa */ case 'cam': this.cam = m.r; if (!this.speed) this.snap(); break; case 'frame': S.pmg.frame(m); break; case 'sel': this.sel = m.s; this.ins(); break; case 'pick': { if (m.e >= 0 && S.A.alive[m.e]) { this.sel = { k: 'a', id: m.e }; this.ins(1); break; } const s = m.b >= 0 && !m.any ? { k: 'b', id: m.b } : S.pick(m.x, m.y, m.r); const a = S.pick(m.x, m.y, m.r); this.sel = a.k !== 'r' && a.k !== 'b' && !(a.k === 'e' && m.b >= 0) ? a : m.b >= 0 ? { k: 'b', id: m.b } : a.k === 'b' ? a : s; this.ins(1); break; }
        case 'cmd': { const r = S.command(m.c) || {}; this.post({ m: 'res', id: m.id, r }); S.hash(); this.status(); this.snap(); break; } case 'save': { const d = S.dump(); this.post({ m: 'saved', id: m.id, d }); break; } case 'hash': this.post({ m: 'res', id: m.id, r: S.stateHash() }); break; case 'stories': this.post({ m: 'res', id: m.id, r: { ...S.stories(m.n), chron: S.chron } }); break; case 'story': this.post({ m: 'res', id: m.id, r: S.storyOf(m.u) }); break; case 'full': this.post({ m: 'res', id: m.id, r: S.fullest(m.x, m.y, m.R) }); break; case 'tape': this.post({ m: 'res', id: m.id, r: S.tape }); break;
      }
    } catch (e) { this.post({ m: 'err', e: String(e && e.stack || e), id: m.id }); }
  }
  snap() { const s = this.S.snapshot(this.cam); this.post({ m: 'snap', s }, [s.ag.buffer, s.veh.buffer, s.bd.buffer]); }
  status() { this.post({ m: 'status', s: this.S.status(), p: this.S.pmg.report() }); } ins(f) { const i = this.S.inspect(this.sel); if (!i) this.sel = null; this.post({ m: 'ins', i, s: this.sel, f }); }
  loop() {
    const S = this.S, now = performance.now(), dt = Math.min(400, now - this.last); this.last = now; try {
      if (this.speed) { this.acc += dt * this.speed / 100; let n = 0; const end = now + 55; while (this.acc >= 1 && performance.now() < end) { const a = performance.now(); S.step(); S.pmg.sample(performance.now() - a); this.acc--; n++; } S.pmg.slow = this.acc > 2 ? Math.max(.1, n / (n + this.acc)) : 1; if (this.acc > 6) this.acc = 1; if (n && now >= this.nx) { this.nx = now + 1000 / S.pmg.snapHz; this.snap(); } }
      if (now >= this.ns) { this.ns = now + 450; this.status(); } if (this.speed && now >= this.no) { this.no = now + 1000; S.pmg.think(this.speed); const o = S.overview(); this.post({ m: 'over', o }, [o.p.buffer, o.h.buffer, o.d.buffer, o.f.buffer, o.sm.buffer, o.u.buffer, o.terr.buffer]); } if (this.sel && now >= this.ni) { this.ni = now + 220; this.ins(); }
    } catch (e) { this.speed = 0; this.post({ m: 'err', e: String(e && e.stack || e), fatal: 1 }); } this.tm = setTimeout(() => this.loop(), 12);
  }
}
