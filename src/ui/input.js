// Entrada: mouse, teclado e toque. Traduz gestos em câmera, seleção, colocação de equipamento e ordens.
import { clamp } from '../sim/util.js'; import { toast } from './dom.js';
export class Input {
  constructor(game, el) {
    this.g = game; this.el = el; this.keys = new Set(); this.pt = new Map(); this.d = null; this.mouse = { x: 0, y: 0, in: false };
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e)); el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', e => this.cancel(e)); el.addEventListener('pointerleave', () => { this.mouse.in = false; });
    el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('dblclick', e => { if (!this.g.tool) this.g.followAt(e.offsetX, e.offsetY); });
    el.addEventListener('wheel', e => { e.preventDefault(); this.g.view.cam.zoomAt(Math.exp(clamp(e.deltaY, -240, 240) * .0014), e.offsetX, e.offsetY); }, { passive: false });
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  get cam() { return this.g.view.cam; }
  down(e) {
    if (!this.g.active) return; document.activeElement?.blur?.(); this.el.setPointerCapture?.(e.pointerId); this.pt.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); this.touch = e.pointerType === 'touch';
    if (this.pt.size === 2) { this.d = null; this.g.dragEnd(true); this.two = this.pair(); this.two.p = [...this.pt.values()].map(q => ({ x: q.x, y: q.y })); this.gest = ''; return; } if (this.pt.size > 2) return;
    const T = this.g.tool, p = { x: e.offsetX, y: e.offsetY }; let k = 'pan';
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) k = 'turn'; else if (e.button === 1) k = 'pan'; else if (T?.drag && !this.touch) k = 'line'; else if (e.shiftKey && !T) k = 'box';
    this.d = { k, x0: p.x, y0: p.y, x: p.x, y: p.y, moved: false, b: e.button, t: performance.now() }; if (k === 'line') this.g.dragStart(p.x, p.y);
  }
  pair() { const [a, b] = [...this.pt.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; }
  move(e) {
    this.mouse = { x: e.offsetX, y: e.offsetY, in: e.pointerType !== 'touch' }; if (!this.g.active) return; const q = this.pt.get(e.pointerId); if (q) { q.x = e.offsetX; q.y = e.offsetY; }
    if (this.pt.size === 2 && this.two) { const n = this.pair(), o = this.two, c = this.cam;
      if (!this.gest) { // decide o gesto depois que os dois dedos se movem: juntos na vertical inclinam; o resto aproxima, gira e arrasta
        const m = [...this.pt.values()].map((q, i) => [q.x - o.p[i].x, q.y - o.p[i].y]), L = m.map(v => Math.hypot(v[0], v[1])); if (Math.max(...L) < 8 || Math.min(...L) < 6 && Math.max(...L) < 26) return;
        this.gest = Math.min(...L) >= 6 && m.every(v => Math.abs(v[1]) > Math.abs(v[0]) * 1.5) && m[0][1] * m[1][1] > 0 ? 'inclinar' : 'livre'; this.two = n; return;
      }
      if (this.gest === 'inclinar') { c.t.tilt = clamp(c.t.tilt - (n.y - o.y) * .006, 0, 1.28); c.name = ''; this.two = n; return; }
      c.pan(n.x - o.x, 0); c.zoomAt(o.d / Math.max(20, n.d), n.x, n.y); let da = n.a - o.a; da = Math.atan2(Math.sin(da), Math.cos(da)); c.t.hd += da; c.pan(0, n.y - o.y); this.two = n; return; }
    const d = this.d; if (!d) { this.g.hover(e.offsetX, e.offsetY); return; } const dx = e.offsetX - d.x, dy = e.offsetY - d.y; if (!d.moved && Math.hypot(e.offsetX - d.x0, e.offsetY - d.y0) < (this.touch ? 9 : 4)) return; d.moved = true; d.x = e.offsetX; d.y = e.offsetY;
    if (d.k === 'pan') this.cam.pan(dx, dy); else if (d.k === 'turn') { this.cam.t.hd -= dx * .005; this.cam.t.tilt = clamp(this.cam.t.tilt + -dy * .004, 0, 1.28); this.cam.name = ''; } else if (d.k === 'line') this.g.dragMove(d.x, d.y); else if (d.k === 'box') this.g.box(d.x0, d.y0, d.x, d.y);
  }
  up(e) {
    this.pt.delete(e.pointerId); if (this.two) { if (this.pt.size < 2) this.two = null; this.d = null; return; } const d = this.d; this.d = null; if (!d || !this.g.active) return; const x = e.offsetX, y = e.offsetY;
    if (d.k === 'line') return this.g.dragEnd(false, d.moved); if (d.k === 'box') return this.g.boxEnd(d.x0, d.y0, x, y, d.moved); if (d.moved) return; if (d.b === 2 || d.k === 'turn') return this.g.context(x, y); if (d.b === 0) this.g.click(x, y, e, this.touch);
  }
  cancel(e) { this.pt.delete(e.pointerId); this.d = this.two = null; this.g.dragEnd(true); }
  key(e) {
    const t = e.target; if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || e.ctrlKey || e.metaKey || e.altKey || !this.g.active) return; if (t.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; if (document.querySelector('.veil')) return;
    const g = this.g, c = this.cam; this.keys.add(e.code); switch (e.code) {
      case 'Space': g.togglePause(); e.preventDefault(); break; case 'Escape': g.escape(); break; case 'Digit1': g.setSpeed(1); break; case 'Digit2': g.setSpeed(2); break; case 'Digit3': g.setSpeed(4); break; case 'Digit4': g.setSpeed(8); break;
      case 'KeyV': g.followSel(); break; case 'KeyM': toast(g.snd.toggle() ? 'Som ligado' : 'Som desligado'); g.hud.sound(); break; case 'KeyC': g.nextCam(); break; case 'KeyL': g.nextLayer(); break; case 'KeyH': g.hud.help(); break; case 'Home': c.mode('territorio'); break; case 'ArrowUp': case 'ArrowDown': case 'ArrowLeft': case 'ArrowRight': e.preventDefault();
    }
  }
  tick(dt) { // movimento contínuo pelo teclado
    const K = this.keys, c = this.cam, s = 620 * dt; if (!K.size) return; const on = (...k) => k.some(x => K.has(x)); let x = 0, y = 0; if (on('KeyA', 'ArrowLeft')) x += s; if (on('KeyD', 'ArrowRight')) x -= s; if (on('KeyW', 'ArrowUp')) y += s; if (on('KeyS', 'ArrowDown')) y -= s; if (x || y) c.pan(x, y); if (on('KeyQ')) c.t.hd += dt * 1.6; if (on('KeyE')) c.t.hd -= dt * 1.6; if (on('KeyR')) c.t.tilt = clamp(c.t.tilt + dt, 0, 1.28); if (on('KeyF')) c.t.tilt = clamp(c.t.tilt - dt, 0, 1.28); if (on('Equal', 'NumpadAdd')) c.t.d *= Math.exp(-dt * 1.7); if (on('Minus', 'NumpadSubtract')) c.t.d *= Math.exp(dt * 1.7);
  }
}
