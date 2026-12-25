// Progresso guardado neste aparelho: conquistas, estatísticas, recordes por cidade e modo e resultados do desafio do dia.
// Cada partida tem um número próprio (mid). Reabrir uma partida salva atualiza a mesma linha, sem somar de novo.
import { FEATS, judge } from './sim/feats.js';
const KEY = 'zar-progresso', NG = 60, SUM = ['evac', 'killed', 'lost', 'foes', 't', 'cured', 'nestsK', 'troops', 'built', 'heavy', 'shots'];
const blank = () => ({ v: 1, ach: {}, best: {}, rec: {}, games: [], old: { n: 0, w: 0, l: 0 }, won: {}, savedOld: 0, days: {} });
const mem = new Map(), RAM = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
export class Progress {
  // box: onde guardar (localStorage no navegador). Se o navegador não permitir, vale só nesta visita, e a tela avisa
  constructor(box) { this.keep = true; if (!box) { try { box = window.localStorage; const k = KEY + '-teste'; box.setItem(k, '1'); box.removeItem(k); } catch { box = RAM; this.keep = false; } } this.box = box; this.d = this.read(); this.packed = []; }
  read() { try { const d = JSON.parse(this.box.getItem(KEY) || 'null'); if (d && d.v === 1) return { ...blank(), ...d }; } catch { /* conteúdo ilegível: começa de novo */ } return blank(); }
  write() { const s = JSON.stringify(this.d); if (s === this.last) return; this.last = s; try { this.box.setItem(KEY, s); } catch { this.keep = false; } }
  // números que atravessam partidas, usados pelas conquistas de trajetória
  totals(camp = {}) { const d = this.d, W = Object.keys(d.won), g = d.games.filter(q => q.win === 1); return { missions: Object.keys(camp).length, cities: W.length, packed: W.filter(c => this.packed.includes(c)).length, saved: d.savedOld + g.reduce((a, q) => a + q.alive + q.evac, 0), days: Object.values(d.days).filter(q => q.on?.win).length }; }
  // recebe a ficha da simulação durante e no fim da partida. Devolve o que mudou: conquistas novas, recordes e resultado do dia
  apply(R, o = {}) {
    this.d = this.read(); const d = this.d, now = o.now || Date.now(), out = { ach: [], rec: [], day: null, ok: !!(R && R.ok) }; if (!R || !R.ok) return out;
    if (R.mid) { let g = d.games.find(q => q.mid === R.mid); const end = R.over ? R.over.win : -1; if (!g) { g = { mid: R.mid, at: now, win: -1, t: 0 }; d.games.push(g); } if (R.t >= g.t || R.over && g.win < 0) { Object.assign(g, { at: now, city: R.city, cn: R.cname, mode: R.mode, ms: o.mission || 0, day: R.day, pop0: R.pop0, alive: R.alive }); for (const k of SUM) g[k] = R[k]; if (g.win < 0) { g.win = end; if (R.over) { g.score = R.over.total; g.grade = R.over.grade; g.end = R.over.t; } } } while (d.games.length > NG) this.fold(d.games.shift()); }
    if (R.over && !o.seen) { if (R.over.win && R.foes >= Math.max(20, R.pop0 * .02)) d.won[R.city] = 1; out.rec = this.records(R, now, o.mission); if (R.day) out.day = this.dayResult(R, now, o); }
    const T = this.totals(o.camp), V = judge(R, T); for (const q of FEATS) { const v = V[q.id] || 0; if (v >= q.goal) { if (!d.ach[q.id]) { d.ach[q.id] = { at: now, city: R.city, cn: R.cname, mode: R.mode, v }; out.ach.push(q); } } else if (q.goal > 1 && v > (d.best[q.id] || 0)) d.best[q.id] = Math.floor(v); }
    this.write(); return out;
  }
  // conquistas de trajetória que já valem pelo histórico (por exemplo, missões vencidas antes de existirem conquistas)
  sync(camp) { this.d = this.read(); const V = judge(null, this.totals(camp)), l = []; for (const q of FEATS) if (q.g === 'tra' && !this.d.ach[q.id] && V[q.id] >= q.goal) { const g = this.d.games.at(-1); this.d.ach[q.id] = { at: Date.now(), city: g?.city || '', cn: g?.cn || 'campanha', mode: g?.mode || 'campanha', v: V[q.id] }; l.push(q); } if (l.length) this.write(); return l; }
  fold(g) { const o = this.d.old; o.n++; if (g.win === 1) { o.w++; this.d.savedOld += g.alive + g.evac; } else if (g.win === 0) o.l++; for (const k of SUM) o[k] = (o[k] || 0) + (g[k] || 0); } // partidas antigas viram só soma
  stats() { const o = { ...this.d.old }; for (const g of this.d.games) { o.n++; if (g.win === 1) o.w++; else if (g.win === 0) o.l++; for (const k of SUM) o[k] = (o[k] || 0) + (g[k] || 0); } return o; }
  // recordes por cidade e modo, só com partidas terminadas
  records(R, now, mission) {
    const d = this.d, k = R.city + '|' + R.mode, q = d.rec[k] || (d.rec[k] = { city: R.city, cn: R.cname, mode: R.mode, n: 0, w: 0, seen: [] }), won = R.over.win, L = [], up = (f, v, less, name, txt) => { if (q[f] !== undefined && (less ? v >= q[f] : v <= q[f])) return; const had = q[f] !== undefined; q[f] = v; q[f + 'At'] = now; if (had) L.push({ f, name, v, txt }); };
    if (!q.seen.includes(R.mid)) { q.n++; if (won) q.w++; q.seen.push(R.mid); if (q.seen.length > 24) q.seen.shift(); } // recarregar e terminar de novo não conta outra partida
    const first = q.score === undefined; up('score', R.over.total, 0, 'Pontuação'); if (q.scoreAt === now) q.grade = R.over.grade; if (won) { up('lost', Math.round(R.lost / Math.max(1, R.pop0) * 1000) / 10, 1, 'Menor perda de moradores', '%'); up('time', Math.max(0, R.over.t - R.first), 1, 'Contenção mais rápida', 's'); } if (R.saved) up('evac', R.saved, 0, 'Pessoas retiradas'); up('last', R.over.t, 0, 'Maior duração', 's'); if (first) L.unshift({ f: 'first', name: 'Primeiro resultado', v: R.over.total }); return L;
  }
  // resultado do dia: só o que foi jogado na própria data entra como resultado do dia; o resto fica à parte
  dayResult(R, now, o) {
    const d = this.d, q = d.days[R.day] || (d.days[R.day] = { n: 0, seen: [] }), e = { win: R.over.win, score: R.over.total, grade: R.over.grade, t: R.over.t, code: R.code, at: now, ld: R.ld }, better = (a, b) => !b || a.win > b.win || a.win === b.win && a.score > b.score, k = R.on ? 'on' : 'off'; q.code = R.code; q.city = R.city; if (!q.seen.includes(R.mid)) { q.n++; q.seen.push(R.mid); if (q.seen.length > 12) q.seen.shift(); }
    const nw = better(e, q[k]); if (nw) q[k] = e; const ks = Object.keys(d.days).sort(); while (ks.length > 400) delete d.days[ks.shift()]; return { best: nw, on: k === 'on', ...e, n: q.n };
  }
  streak(today, back) { let n = 0; const d = this.d.days; let id = today; if (!d[id]?.on?.win) id = back(id, 1); while (d[id]?.on?.win) { n++; id = back(id, 1); } return n; } // dias seguidos vencidos
  list(camp) { const d = this.d, T = this.totals(camp), V = judge(null, T); return FEATS.map(q => ({ ...q, got: d.ach[q.id] || null, v: Math.min(q.goal, q.g === 'tra' ? V[q.id] : d.best[q.id] || 0) })); }
  wipe() { this.d = blank(); this.last = ''; this.write(); }
}
