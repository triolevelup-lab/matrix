// Utilidades mínimas de interface: criação de elementos, formatação e avisos.
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const k in props || {}) {
    const v = props[k];
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) on(el, k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') Object.assign(el.style, v);
    else if (k in el && k !== 'list' && k !== 'type' && typeof v !== 'object') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
// tratadores ficam guardados no elemento para que morph() possa trocá-los sem recriar nada
const fire = e => e.currentTarget._h?.[e.type]?.(e);
function on(el, type, fn) { if (!el._h) el._h = {}; if (!(type in el._h)) el.addEventListener(type, fire); el._h[type] = fn; }
// atualiza "a" para ficar igual a "b" mexendo só no que mudou: mantém foco, rolagem, seções abertas e cliques em andamento
export function morph(a, b) {
  const A = [...a.childNodes], B = [...b.childNodes]; for (let i = 0; i < B.length; i++) {
    const p = A[i], q = B[i]; if (!p) { a.append(q); continue; } if (p.nodeType !== q.nodeType || p.nodeName !== q.nodeName || p.nodeType === 1 && (p.className !== q.className || p.getAttribute('data-k') !== q.getAttribute('data-k'))) { p.replaceWith(q); continue; } if (p.nodeType === 3) { if (p.data !== q.data) p.data = q.data; continue; } if (p.nodeName === 'CANVAS') continue;
    for (const t of q.attributes) if (t.name !== 'open' && p.getAttribute(t.name) !== t.value) p.setAttribute(t.name, t.value); for (const t of [...p.attributes]) if (t.name !== 'open' && !q.hasAttribute(t.name)) p.removeAttribute(t.name); for (const k in q._h || {}) on(p, k, q._h[k]); p._v = undefined; morph(p, q); if ((p.nodeName === 'SELECT' || p.nodeName === 'INPUT') && document.activeElement !== p) { if (p.type === 'checkbox') p.checked = q.checked; else if (p.value !== q.value) p.value = q.value; }
  } for (let i = B.length; i < A.length; i++) A[i].remove();
}
function add(el, kids) { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(el, k); else el.append(k.nodeType ? k : String(k)); } }
// verdadeiro quando o jogo está dentro de outra página (visualização por link): ali o navegador barra downloads e acesso a outros sites
export const framed = (() => { try { return self !== top; } catch { return true; } })();
export const more = (el, ...kids) => add(el, kids);
export const clear = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
export const num = n => Math.round(n).toLocaleString('pt-BR');
export const pct = v => Math.round(v * 100) + '%';
export const clock = hr => { const m = Math.floor((hr % 24) * 60); return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
export const dur = s => { s = Math.max(0, Math.round(s)); return s >= 60 ? `${s / 60 | 0} min ${String(s % 60).padStart(2, '0')} s` : s + ' s'; };
export const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
// só escreve no DOM quando o valor muda
export function put(el, v) { v = String(v); if (el._v !== v) { el._v = v; el.textContent = v; } }
export function meter(label, v, tone) { return h('div.meter', { 'data-tone': tone }, h('span', {}, label), h('i', {}, h('b', { style: { width: Math.round(Math.max(0, Math.min(1, v)) * 100) + '%' } })), h('em', {}, pct(v))); }

let box;
export function toast(msg, tone = 'info', ms = 3600) {
  if (!box) document.body.append(box = h('div.toasts', { role: 'status', 'aria-live': 'polite' }));
  if (box.children.length > 3) box.firstChild.remove();
  const t = h('div.toast', { 'data-tone': tone }, msg); box.append(t); setTimeout(() => t.remove(), ms);
}
// janela com foco preso; devolve uma promessa com o valor escolhido
export function dialog(title, body, actions = [['Fechar', null, 'main']], cls = '') {
  return new Promise(res => {
    const back = document.activeElement, end = v => { document.removeEventListener('keydown', key, true); w.remove(); back?.focus?.(); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } if (e.key === 'Tab') { const f = [...w.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
    const w = h('div.veil', { onclick: e => { if (e.target === w) end(null); } }, h('section.dialog' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), h('div.dialog-body', {}, body), h('footer', {}, actions.map(([t, v, k]) => h('button.btn' + (k ? '.' + k : ''), { onclick: () => end(typeof v === 'function' ? v() : v) }, t)))));
    document.body.append(w); document.addEventListener('keydown', key, true); (w.querySelector('input,select') || w.querySelector('footer .main') || w.querySelector('button'))?.focus();
  });
}
export const S = (d, x = '') => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${x}</svg>`;
export const ICON = {
  bolt: S('<path d="M11 2L4.500 11.500H9.500L8.500 18L15.500 8.500H10.500Z"/>'),
  menu: S('<path d="M3 5h14M3 10h14M3 15h14"/>'), pause: S('<path d="M7 4v12M13 4v12"/>'), play: S('<path d="M6 4l10 6-10 6z"/>'), layers: S('<path d="M10 3l7 4-7 4-7-4zM3 11l7 4 7-4"/>'), camera: S('<path d="M3 6h9v8H3zM12 9l5-3v8l-5-3"/>'),
  sound: S('<path d="M3 8v4h3l4 3.500V4.500L6 8zM13 7.500a3.500 3.500 0 0 1 0 5M15.300 5.200a7 7 0 0 1 0 9.600"/>'), mute: S('<path d="M3 8v4h3l4 3.500V4.500L6 8zM13 8l4.500 4.500M17.500 8L13 12.500"/>'),
  plus: S('<path d="M10 4v12M4 10h12"/>'), minus: S('<path d="M4 10h12"/>'), left: S('<path d="M5 8a6 6 0 1 1-1 5M5 3v5h5"/>'), right: S('<path d="M15 8a6 6 0 1 0 1 5M15 3v5h-5"/>'), tilt: S('<path d="M3 15h14M5 12l10-6"/>'), eye: S('<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2"/>'),
  city: S('<path d="M2.500 17h15M4 17V9h4v8M8 17V4h5v13M13 17v-6h3.500v6M10 7h1M10 10h1M10 13h1"/>'),
  boom: S('<path d="M10 2l1.6 4.6L16 4l-2 4.4 4 1.6-4 1.6 2 4.4-4.4-2.6L10 18l-1.6-4.6L4 16l2-4.4L2 10l4-1.6L4 4l4.4 2.6z"/>'), shield: S('<path d="M10 2l6 2.4v5c0 4-2.6 6.900-6 8.600-3.400-1.700-6-4.600-6-8.600v-5z"/>'), troops: S('<circle cx="7" cy="6" r="2.600"/><path d="M2.500 16c0-3 2-5 4.500-5s4.500 2 4.500 5M13 4.200a2.400 2.400 0 0 1 0 4.600M14 11.200c2 .5 3.500 2.300 3.500 4.800"/>'),
  gov: S('<path d="M3 17h14M4 8h12M10 3l7 5H3zM5.500 8v7M10 8v7M14.500 8v7"/>'), threat: S('<path d="M10 3l7.500 13.500h-15zM10 8v4M10 14.300v.1"/>'), info: S('<circle cx="10" cy="10" r="7.300"/><path d="M10 9v5M10 6.200v.1"/>'), chip: S('<rect x="5" y="5" width="10" height="10" rx="1.500"/><path d="M8 2v3M12 2v3M8 15v3M12 15v3M2 8h3M2 12h3M15 8h3M15 12h3"/>'), stats: S('<path d="M3 17V3M3 17h14M7 14V9M11 14V5M15 14v-3"/>'), close: S('<path d="M5 5l10 10M15 5L5 15"/>'), search: S('<circle cx="9" cy="9" r="5.500"/><path d="M13 13l4 4"/>'), lock: S('<rect x="4.500" y="9" width="11" height="8" rx="1.500"/><path d="M7 9V6.500a3 3 0 0 1 6 0V9"/>'), target: S('<circle cx="10" cy="10" r="6"/><path d="M10 1.500v4M10 14.500v4M1.500 10h4M14.500 10h4"/>'),
};
export const ico = k => h('span.ico', { html: ICON[k] });
