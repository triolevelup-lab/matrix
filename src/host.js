// Ponte página ↔ simulação: Worker quando possível, na própria página quando o navegador não deixa.
import src from 'zar-worker'; import { Core } from './sim/core.js';
export class Host {
  constructor(h) { this.h = h; this.n = 0; this.wait = new Map(); this.mode = 'worker'; try { const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = e => this.on(e.data); this.w.onerror = e => { if (!this.ok) this.local(); else h.err?.({ e: e.message }); }; } catch { this.local(); } }
  local() { this.mode = 'página'; this.w?.terminate?.(); const c = new Core(m => this.on(m)); this.w = { postMessage: m => c.on(m), terminate() { clearTimeout(c.tm); } }; if (this.first) this.w.postMessage(this.first); }
  on(m) { this.ok = 1; if (m.id && this.wait.has(m.id)) { const f = this.wait.get(m.id); this.wait.delete(m.id); f(m.m === 'saved' ? m.d : m.m === 'err' ? { err: m.e } : m.r); if (m.m !== 'err') return; } this.h[m.m]?.(m); }
  send(m) { if (m.m === 'init') this.first = m; this.w.postMessage(m); } ask(m) { return new Promise(r => { const id = ++this.n; this.wait.set(id, r); this.w.postMessage({ ...m, id }); }); } cmd(c) { return this.ask({ m: 'cmd', c }); }
}
