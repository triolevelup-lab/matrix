// O que muda quando falta luz: ruas escuras, hospitais, telefones, água, equipamentos, abrigos — e o que o governo,
// cada morador e cada criatura fazem com isso. Quem decide se há energia é a rede (power.js).
import { SPECIES } from './species.js';
import { CATALOG } from './catalog.js';
import { MEM } from './agents.js';
import { BC } from './world.js';
import { OPS } from './brain.js';
import { EXTRA_CAUSE, EXTRA_LIFE } from './explain.js';
import { clamp } from './util.js';
const RUN = 0, OK = 1, FAIL = 2, GS = 32, near2 = (a, b, c, d, r) => (a - c) * (a - c) + (b - d) * (b - d) < r * r, add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
// ---------- equipamentos que dependem de energia: segundos de bateria e o que acontece sem ela ----------
const SELF = /Balão|Drone|Satélite|Radar orbital|Boia|Designador|Sonar|Torre de observação|Rota sinalizada/, ELEC = new Set(['laser', 'plasma', 'eletrico', 'sonico', 'gravidade', 'emp', 'gelo']), needs = new Map();
export function needOf(e) {
  let n = needs.get(e.id); if (n !== undefined) return n; const X = e.x; n = null; switch (e.kind) {
    case 'sensor': if (!SELF.test(e.name)) n = { bat: e.tier > 2 ? 200 : 120, off: 1 }; break; case 'torre': n = ELEC.has(e.dt) ? { bat: 80, off: 1 } : e.cat === 2 ? { bat: 160, off: 0 } : null; break; /* postos com gente dentro não dependem da rede */
    case 'campo': if (!X.dur) n = { bat: 60, off: 1 }; break; case 'barreira': if (X.zap) n = { bat: 45, off: 1 }; break; case 'alerta': if (e.hp && !SELF.test(e.name)) n = { bat: 240, off: 1 }; break; case 'pesquisa': case 'fabrica': n = { bat: 30, off: 1 }; break;
    case 'evac': if (/Trem|Teletransporte|Portal|orbital/i.test(e.name)) n = { bat: 45, off: 1 }; break; case 'triagem': n = { bat: 260, off: 0 }; break;
  } needs.set(e.id, n); return n;
}
EXTRA_CAUSE.apagou = c => c.out ? 'A luz da rua acabou' : 'A luz do prédio acabou'; EXTRA_CAUSE.hospescuro = () => 'O hospital está sem energia'; EXTRA_CAUSE.abrigoescuro = () => 'O abrigo ficou no escuro';
EXTRA_LIFE.apagou = (a, at) => 'Ficou no escuro quando a energia acabou' + at; EXTRA_LIFE.avisouluz = (a, at) => 'Avisou a companhia elétrica sobre a falta de luz' + at; EXTRA_LIFE.consertouluz = (a, at) => 'Consertou a rede elétrica do quarteirão' + at; EXTRA_LIFE.choque = (a, at) => 'Levou um choque tentando religar a energia' + at; EXTRA_LIFE.hospescuro = (a, at) => 'Encontrou o hospital sem energia' + at;
export class Blackout {
  initBlackout() { this.unlit = new Set(); this.candle = new Map(); this.sab = new Map(); this.lum = new Map(); this.lumV = 0; }
  // ---------- luz ----------
  // claridade de um ponto à noite: 1 sob um poste aceso, 0 no escuro; fogo, holofotes e torres de luz também contam
  lightAt(x, y) { const w = this.w; let v = 0; const n = w.own[w.cell(x, y)]; if (n >= 0 && this.lamp(n)) { const d = (w.nx[n] - x) ** 2 + (w.ny[n] - y) ** 2; v = d < 1600 ? 1 : d < 5000 ? .6 : .25; } if (v < 1 && this.lum.size) { const q = this.lum.get((y / GS | 0) * 4096 + (x / GS | 0)); if (q > v) v = q; } return v; }
  darkAt(x, y) { return this.night && this.lightAt(x, y) < .2; }
  lumMap() { const M = this.lum, w = this.w; M.clear(); const put = (x, y, r, v) => { const a = Math.max(0, (x - r) / GS | 0), b = (x + r) / GS | 0, c = Math.max(0, (y - r) / GS | 0), d = (y + r) / GS | 0; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (Math.hypot((i + .5) * GS - x, (j + .5) * GS - y) < r + GS * .4) { const k = j * 4096 + i; if (!(M.get(k) >= v)) M.set(k, v); } }; if (!this.night) return; let n = 0; for (const b of this.burning) if (w.bfire[b] > .25 && n++ < 80) put(w.bx[b], w.by[b], w.brad[b] + 26, .8); for (const h of this.haz) if (h.k === 'luz') put(h.x, h.y, h.r, 1); else if (h.k === 'fogo' && n++ < 120) put(h.x, h.y, h.r + 14, .7); for (const I of this.inst) { const X = CATALOG[I.eq].x; if (X.luz && I.on) put(I.x, I.y, X.luz, 1); } for (const H of this.hauls.values()) if (H.k === 'eletrica' && H.st === 'obra' && H.v >= 0) put(this.veh.x[H.v], this.veh.y[H.v], 22, .8); }
  // luz acesa denuncia quem está dentro à noite; vela denuncia menos
  lit(b) { if (this.heldB.has(b) || this.unlit.has(b)) return 0; if (this.powered(b)) return 1; return this.candle.get(b) > this.t ? .45 : 0; }
  // alcance da visão de noite: quem está sob um poste aceso vê e é visto de mais longe
  nightEye(x, y, i = -1) { const l = this.lightAt(x, y); return .44 + .34 * (i >= 0 && this.A.kn[i] & 8 ? Math.max(l, .55) : l); }
  // ---------- telefone e água ----------
  netAt(x, y) { const E = this.pe; if (!E || !E.G.ants.length) return 1; const G = E.G, C = 128, W = Math.ceil(this.w.W / C); if (!E.cov) { const c = E.cov = new Uint8Array(W * Math.ceil(this.w.H / C)); G.ants.forEach((a, k) => { if (!E.an[k].on) return; const x0 = Math.max(0, (a.x - a.r) / C | 0), x1 = Math.min(W - 1, (a.x + a.r) / C | 0), y0 = Math.max(0, (a.y - a.r) / C | 0), y1 = Math.min(c.length / W - 1, (a.y + a.r) / C | 0); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (Math.hypot((i + .5) * C - a.x, (j + .5) * C - a.y) < a.r + 40) c[j * W + i] = 1; }); } return E.cov[Math.min(E.cov.length - 1, (y / C | 0) * W + Math.min(W - 1, x / C | 0))]; }
  phoneOk(i) { const A = this.A; return !(A.age[i] > 0 && A.age[i] < 9) && !!this.netAt(A.x[i], A.y[i]) && !(this.nests.length && this.jam(A.x[i], A.y[i])); }
  pumpOf(x, y) { const P = this.pe.G.pumps; let k = -1, bd = 1e18; for (const p of P) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; k = p.id; } } return k; }
  dryAt(x, y) { const E = this.pe; if (!E || !E.G.pumps.length) return false; return E.pu[this.pumpOf(x, y)].res <= 0; }
  tapOk(b) { return !this.dryAt(this.w.bx[b], this.w.by[b]); }
  // ---------- hospitais ----------
  medPw(b) { const p = this.powerOf(b); return p === 1 ? 1 : p === 2 ? .8 : .25; } // capacidade: rede, gerador, nada
  bedsOf(b) { const w = this.w; return Math.max(2, Math.round(Math.min(60, 4 + w.barea[b] / 90 * Math.sqrt(Math.max(1, w.bh[b] / 4))) * this.medPw(b))); }
  medBusy(b) { let n = 0; const A = this.A; this.eachOcc(b, j => { const P = A.pl[j]; if (P && (P.g === 'medico' || P.g === 'cuidar' || P.g === 'sintoma') && P.s[P.k] && P.s[P.k].sel === 'tratar') n++; }); return n; }
  // vez de ser atendido: sem energia ou lotado, a pessoa espera; se não melhorar, desiste e procura outro lugar
  medTurn(i, b) { const A = this.A, k = this.medPw(b), P = A.pl[i]; if ((k > .5 || this.rng.next() < .3) && this.medBusy(b) <= this.bedsOf(b)) return 1; add(this.stats, 'medWait'); if (P && P.s.length < 10 && P.s[P.k] && P.s[P.k].sel === 'tratar') { P.s.push({ op: 'wait', lo: 14, hi: 26, k: k > .5 ? 'Esperar vaga no hospital' : 'Esperar atendimento: hospital sem energia' }, { op: 'fx', sel: 'tratar', k: 'Receber tratamento' }); return 0; } if (k < .5) { this.remember(i, MEM.DARK, this.w.bdx[b], this.w.bdy[b], 1, { r: b }); this.life(i, 'hospescuro', A.x[i], A.y[i]); add(this.stats, 'medGone'); } return -1; }
  knowsDark(i, b) { const k = this.memOf(i, MEM.DARK, b); return k >= 0 && this.sure(k) > .15; }
  // hospital para onde a ambulância leva: o mais perto que ainda tem energia
  bestMed(x, y) { const w = this.w; let b = -1, bs = 1e18; for (const i of w.byCls[BC.MED]) { if (w.bst[i] >= 2 || this.hostB.has(i)) continue; const d = Math.hypot(w.bx[i] - x, w.by[i] - y) * (this.medPw(i) < .5 ? 3.5 : 1) + (this.medPw(i) < .5 ? 900 : 0); if (d < bs) { bs = d; b = i; } } return b; }
  // ---------- equipamentos ----------
  // 1 rede, 2 bateria, 3 fonte de emergência, 0 desligado
  feedInst(I) { return I.pw ?? 1; }
  postPw(P) { const I = this.inst.find(I => I.id === P.id); return !I || this.feedInst(I) > 0; }
  feedAll() {
    const E = this.pe, w = this.w; for (const I of this.inst) { const e = CATALOG[I.eq], n = needOf(e); if (!n) continue; if (I.nd === undefined) { const c = w.own[w.cell(I.x, I.y)]; I.nd = c >= 0 && Math.hypot(w.nx[c] - I.x, w.ny[c] - I.y) < 260 ? c : -1; I.bt = n.bat; } const o = I.pw; if (I.nd < 0) I.pw = 1; /* longe da cidade: traz gerador próprio */ else if ((I.b < 0 || !E.tb[E.G.bt[I.b]]) && this.fed(I.nd, 2)) I.pw = 1; else if (E.tn.has(I.nd) || I.b >= 0 && E.tmp.has(I.b)) I.pw = 3; else I.pw = I.bt > 0 ? 2 : 0; if (I.pw === 2) I.bt--; else if (I.pw) I.bt = Math.min(n.bat, I.bt + 1.5);
      if (I.kind === 'sensor' && !o !== !I.pw) { const q = this.sensors.find(q => q.id === I.id); if (q) q.off = I.pw ? 0 : 1; }
      if (o !== I.pw && !I.pw) { add(this.stats, 'pwInst'); if (this.t > (E.lg || 0)) { E.lg = this.t + 12; this.log('aviso', `${e.name}: ${n.off ? 'sem energia, parou de funcionar' : 'sem energia, em modo manual'}`, I.x, I.y); } } }
  }
  // ---------- fontes de emergência: geradores, baterias, torres de luz, subestação móvel e cabo provisório ----------
  sources() {
    const E = this.pe, w = this.w, G = E.G, t = this.t; let ch = 0, any = 0; for (const s of E.su) s.mob = 0; for (const I of this.inst) { const e = CATALOG[I.eq], X = e.x; if (e.kind !== 'energia') continue; any = 1; if (I.fu === undefined) I.fu = X.fuel || 0; if (I.nd === undefined) I.nd = w.own[w.cell(I.x, I.y)]; const on0 = I.on || 0; if (X.sub) { let k = -1, bd = 300; G.subs.forEach((s, i) => { const d = Math.hypot(s.x - I.x, s.y - I.y); if (d < bd && E.su[i].st) { bd = d; k = i; } }); I.on = k >= 0 ? 1 : 0; if (k >= 0) E.su[k].mob = 1; if (I.on !== on0) { E.dirty = 1; E.man = t + 2; } continue; }
      const grid = I.nd >= 0 && this.fed(I.nd, 2), sun = X.sol && this.hour > this.wx.rise && this.hour < this.wx.set ? 1 - .7 * this.wx.cloud : 0; if (X.luz) { I.on = this.lampTime() && (grid || I.fu > 0) ? 1 : 0; if (I.on && !grid) I.fu--; } else { const need = !grid || I.low; if (X.bat && grid && !I.low) I.fu = Math.min(X.fuel, I.fu + 2); if (sun) I.fu = Math.min(X.fuel, I.fu + sun * 1.5); I.on = need && I.fu > 0 ? 1 : 0; if (I.on) I.fu--; if (I.on !== on0) ch = 1; } if (I.on !== on0 && !I.on && I.fu <= 0) this.log('aviso', `${e.name}: ${X.bat || X.sol ? 'bateria esgotada' : 'acabou o combustível'}`, I.x, I.y); }
    if (!any) { if (E.tmp.size || E.tn.size) { E.tmp.clear(); E.tn.clear(); E.rev++; } return; } if (!ch && E.srcRev === E.rev && (this.tick / 10 | 0) % 8) return; const tmp = new Map(), tn = new Set(); for (const I of this.inst) { const e = CATALOG[I.eq], X = e.x; if (e.kind !== 'energia' || !X.gen) continue; const l = [], R = e.range; I.low = 0; w.near(w.bhash, I.x, I.y, R, b => { const d = Math.hypot(w.bx[b] - I.x, w.by[b] - I.y) - w.brad[b] * .5; if (d > R || w.bst[b] >= 2) return; const n = G.tr.v[G.bt[b]]; if (!E.tb[G.bt[b]] && this.fed(n, G.bc[b])) return; I.low = 1; l.push([E.pri[G.bc[b]] * -500 + d - (E.gens.has(b) ? 900 : 0), b]); }); if (!I.on) continue; let k = X.gen; l.sort((a, b) => a[0] - b[0]); for (const [, b] of l) { const q = G.bl[b] * .6; if (q > k && k < X.gen) continue; k -= q; tmp.set(b, I.id); if (k <= 0) break; } w.near(w.nhash, I.x, I.y, R, n => { if (Math.hypot(w.nx[n] - I.x, w.ny[n] - I.y) < R) tn.add(n); }); }
    if (tmp.size !== E.tmp.size || tn.size !== E.tn.size || [...tmp].some(([b, i]) => E.tmp.get(b) !== i)) E.rev++; E.tmp = tmp; E.tn = tn; E.srcRev = E.rev;
  }
  // pontas de um cabo provisório: cada uma vai para a esquina mais próxima. Sem a segunda ponta, procura a rua mais perto que esteja no estado oposto (com ou sem energia)
  cableEnds(x, y, X, Y, R) {
    const E = this.pe, w = this.w; if (!E) return { err: 'Nesta partida a rede elétrica não falha' }; const a = w.nearestNode(x, y, 90, false); let b = -1; if (a < 0) return { err: 'A ponta do cabo precisa ficar perto de uma rua' };
    if (X === undefined) { const on = this.fed(a, 5); let bd = R; w.near(w.nhash, x, y, R, n => { const d = Math.hypot(w.nx[n] - x, w.ny[n] - y); if (d < bd && this.fed(n, 5) !== on) { bd = d; b = n; } }); if (b < 0) return { err: on ? 'Arraste do trecho com energia até o trecho sem energia' : 'Nenhuma rua com energia ao alcance do cabo' }; }
    else { const d = Math.hypot(X - x, Y - y), k = d > R ? R / d : 1; b = w.nearestNode(x + (X - x) * k, y + (Y - y) * k, 90, false); if (b < 0) return { err: 'A outra ponta também precisa ficar perto de uma rua' }; } if (a === b) return { err: 'Arraste até outra rua: as duas pontas estão na mesma esquina' };
    return { x: w.nx[a], y: w.ny[a], X: w.nx[b], Y: w.ny[b] };
  }
  layCable(id, x, y, X, Y) { const E = this.pe, w = this.w; if (!E) return false; const a = w.nearestNode(x, y, 90, false), b = w.nearestNode(X, Y, 90, false); if (a < 0 || b < 0 || a === b) return false; E.ties.push([a, b, id]); E.tie(a, b); E.man = this.t + 1; E.dirty = 1; return true; }
  cutCable(id) { const E = this.pe; if (!E) return; const k = E.ties.findIndex(q => q[2] === id); if (k < 0) return; const [a, b] = E.ties[k]; E.ties.splice(k, 1); for (const [p, q] of [[a, b], [b, a]]) { const l = E.vx.get(p), i = l ? l.indexOf(q) : -1; if (i >= 0) l.splice(i, 1); } E.man = this.t + 1; E.dirty = 1; }
  // ---------- a cada segundo ----------
  blackout() {
    const t = this.t, s = this.tick / 10 | 0; this.sources(); this.feedAll(); if (s % 2 === 0) this.lumMap(); this.darkTalk(s); if (s % 5 === 0) this.darkZones(); if (s % 10 === 3) this.gridGov(); if (s % 12 === 5) { for (const [b, u] of this.candle) if (u < t || this.powered(b)) this.candle.delete(b); for (const b of this.unlit) { let k = 0; this.eachOcc(b, j => { if (this.A.fac[j] === 0 && (this.recall(j, MEM.THREAT, .3) >= 0 || this.recall(j, MEM.INVADED, .3) >= 0)) k = 1; }); if (!k || !this.night) this.unlit.delete(b); } } if (s % 4 === 1) this.cityEyes();
  }
  // câmeras de trânsito nos cruzamentos com semáforo: só enxergam com energia e com alguma luz
  cityEyes() { const E = this.pe, S = E.G.sig, w = this.w, A = this.A; if (!S.length || !this.hostiles()) return; for (const j of this.threatSample) { if (!A.alive[j] || A.inb[j] >= 0 || A.z[j] < -.5 || A.z[j] > 12) continue; const n = w.own[w.cell(A.x[j], A.y[j])]; if (n < 0 || n % 3) continue; if (!E.cams) E.cams = new Set(S.filter(n => n % 3 === 0)); if (!E.cams.has(n) || !this.fed(n, 3) || !near2(A.x[j], A.y[j], w.nx[n], w.ny[n], 45) || this.vis(w.nx[n], w.ny[n]) < .45) continue; this.spotted(j); add(this.stats, 'camSpots'); } }
  // cada pessoa percebe quando a luz acaba onde ela está, e quando volta
  darkTalk(s) {
    const E = this.pe, A = this.A, r = this.rng; if (!E.out && !this.night && !E.was) return; E.was = E.out > 0 ? 1 : 0; for (let i = s % 8; i < A.hi; i += 8) { if (!A.alive[i] || A.fac[i] !== 0 || A.inb[i] === -2) continue; const b = A.inb[i], d = b >= 0 ? !this.powered(b) : this.night && this.lightAt(A.x[i], A.y[i]) < .2, k = A.kn[i]; if (d && b < 0 && !E.out) continue; // lugares que nunca têm poste não são novidade
      if (d) { const m = A.per[i * 12 + 1] / 255; if (this.night || b >= 0 && !(this.hour > 8 && this.hour < 17)) { A.fear[i] = Math.min(1, A.fear[i] + (b < 0 ? .05 : .02) * m * (1 + 3 * this.danger)); A.str[i] = Math.min(1, A.str[i] + .02); } if (!(k & 2)) { A.kn[i] = k | 2; add(this.stats, 'darkSeen'); if (this.night || b >= 0 && r.next() < .4) { this.life(i, 'apagou', A.x[i], A.y[i]); this.alert(i, { c: 'apagou', out: b < 0 ? 1 : 0, x: A.x[i], y: A.y[i] }, 1); } } } else if (k & 2) { A.kn[i] = k & ~26; A.fear[i] *= .85; } else if (k & 24) A.kn[i] = k & ~24; }
  }
  // abrigos no escuro: medo sobe, portões e alarmes ficam manuais
  darkZones() { const A = this.A, E = this.pe; for (const z of this.zones) { const n = this.w.own[this.w.cell(z.x, z.y)], p = n < 0 || this.fed(n, 2) || E.tn.has(n) ? 1 : 0; z.pw = p; if (p) { if (z.dk > 20) this.log('aviso', 'Energia de volta na área segura', z.x, z.y); z.dk = 0; continue; } z.dk = (z.dk || 0) + 5; if (z.dk === 20) { add(this.stats, 'zoneDark'); this.log('alerta', 'Área segura sem energia: portões e alarmes só funcionam à mão', z.x, z.y); } if (this.night && z.dk > 15) { const o = Math.max(0, this.lightAt(z.x, z.y)) > .5 ? .4 : 1; this.eachNear(z.x, z.y, z.r, 0, j => { if (A.fac[j] === 0) A.fear[j] = Math.min(1, A.fear[j] + .03 * o * A.per[j * 12 + 1] / 255); }); } } }
  // ---------- governo: muda os planos quando a infraestrutura falha ----------
  gridGov() {
    const E = this.pe, w = this.w, t = this.t; if (!E.auto) return; const said = E.said || (E.said = {}), once = (k, dt) => { if (said[k] > t) return false; said[k] = t + dt; return true; };
    // hospital às escuras: avisa a população e manda as ambulâncias para outro
    for (const [b, g] of E.gens) { if (this.powerOf(b) || g.dk < 12) continue; const o = this.bestMed(w.bx[b], w.by[b]); if (!once('h' + b, 200)) continue; add(this.stats, 'govPlans'); w.door(b); this.announce(MEM.DARK, w.bdx[b], w.bdy[b], .9, { p: this.gov.reach * .8 + .1, salt: b, r: b }); this.log('gov', o >= 0 && o !== b && this.medPw(o) > .5 ? 'Hospital sem energia: ambulâncias passam a levar feridos para outro hospital' : 'Hospital sem energia: atendimento reduzido ao mínimo', w.bx[b], w.by[b]); }
    // abrigo às escuras por muito tempo: a evacuação muda de destino, se houver outro melhor
    for (const L of this.evacPts) { if (!L.dest || L.dest.k !== 'zona' || L.sq) continue; const z = this.zones.find(z => z.id === L.dest.id); if (!z || !(z.dk > 40) || !this.night) continue; const o = this.zones.find(q => q !== z && !q.quar && q.pw && (q.n || 0) < q.cap * .8), v = o ? { k: 'zona', id: o.id } : !this.gov.pol.quarentena ? { k: 'saida' } : null; if (!v || !once('l' + L.id, 120)) continue; const r = this.lineCmd({ c: 'line', id: L.id, k: 'dest', v }); if (r && r.ok) { add(this.stats, 'govPlans'); this.log('gov', `Área segura sem energia: ${CATALOG[L.e].name.toLowerCase()} passa a levar os moradores ${o ? 'para outro abrigo' : 'para fora da cidade'}`, L.x, L.y); } }
    // falta de geração: indústria para antes das casas; volta quando sobra energia
    const miss = E.dem1 > E.cap1 * 1.12 && E.cap1 > 0; if (miss && !E.cam && E.pri[7] > 0 && once('ind', 60)) { E.cam = 1; E.pri0 = E.pri[7]; E.pri[7] = 0; add(this.stats, 'govPlans'); this.log('gov', 'Racionamento: a indústria foi desligada para poupar casas e hospitais', E.G.cx, E.G.cy); } else if (E.cam && E.dem1 < E.cap1 * .9 && once('ind', 90)) { E.cam = 0; if (E.pri[7] === 0) E.pri[7] = E.pri0 || 1; this.log('gov', 'Fim do racionamento: a indústria voltou a receber energia', E.G.cx, E.G.cy); }
  }
  // ---------- moradores ----------
  // segue o cabo da casa (ou da esquina) até a subestação e aponta a falha que apagou o lugar
  reportDark(i) { const E = this.pe; if (!E) return false; const A = this.A, w = this.w, G = E.G, b = A.inb[i], t = b >= 0 ? G.bt[b] : -1; add(this.stats, 'pwCalls'); A.kn[i] |= 16; let f = t >= 0 && E.tb[t] ? this.faultOf('trafo', t) : null; for (let n = t >= 0 ? G.tr.v[t] : w.own[w.cell(A.x[i], A.y[i])], k = 0; !f && n >= 0 && k < 4000; n = G.pn[n], k++) { const e = G.par[n]; if (e >= 0 && E.cut[e]) f = this.faultOf('cabo', e); } if (f && !f.kn) { f.kn = this.t; add(this.stats, 'pwTold'); } this.life(i, 'avisouluz', A.x[i], A.y[i]); return true; }
  // falha que esta pessoa conseguiria consertar: precisa de ofício e de estar por perto
  trade(C) { const p = this.A.prof[C.i]; return p === 3 ? .75 + .4 * C.e : p === 8 ? .5 + .4 * C.e : 0; }
  fixable(C, n) { const E = this.pe, A = this.A, k = this.trade(C); if (!E || C.kid || k < .6 || A.hp[C.i] < A.mhp[C.i] * .6) return []; let b = null, bd = 130; for (const f of E.faults) { if (f.k !== 'trafo' && f.k !== 'cabo' || f.cr) continue; const d = Math.hypot(f.x - C.x, f.y - C.y); if (d < bd && (f.kn || d < 70)) { bd = d; b = f; } } if (!b) return []; const s = this.spotOf(b); this.trip(C, n, s.x, s.y); return [{ x: s.x, y: s.y, t: 20 + this.em / C.walk, r: this.er + .12 * (1 - k * .5), p: .4 + .4 * k, q: -.3 + .75 * C.j + .4 * C.c }]; }
  // rua iluminada mais próxima, à vista ou onde a pessoa sabe que há movimento
  litSpots(C, n) { const w = this.w, out = []; for (const R of [60, 130, 240]) { for (let k = 0; k < 8; k++) { const a = k * .785 + C.i, m = w.nearestNode(clamp(n.x + Math.cos(a) * R, 1, w.W - 1), clamp(n.y + Math.sin(a) * R, 1, w.H - 1), 40); if (m < 0 || !this.lamp(m)) continue; this.trip(C, n, w.nx[m], w.ny[m]); out.push({ x: w.nx[m], y: w.ny[m], t: this.em / C.walk, r: this.er, p: .85, q: 0 }); if (out.length > 1) return out; } if (out.length) return out; } return out; }
  inDark(i, b, x, y) { if (!this.pe || !this.pe.out) return 0; if (b >= 0) return !this.powered(b) && !(this.candle.get(b) > this.t) && !(this.A.kn[i] & 8) && (this.night || this.hour < 7 || this.hour > 18) ? 1 : 0; return this.night && !(this.A.kn[i] & 8) && this.lightAt(x, y) < .2 ? 1 : 0; }
  // ---------- criaturas ----------
  // peça da rede que vale a pena derrubar: subestação primeiro, depois torre de transmissão
  gridTarget(i) { const E = this.pe; if (!E) return null; const A = this.A, G = E.G, x = A.x[i], y = A.y[i], f = SPECIES[A.sp[i]].mv === 2; let b = null, bd = f ? 2200 : 900; G.subs.forEach((s, k) => { if (E.su[k].st >= 2 || !E.su[k].ok) return; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = { k: 'se', i: k, x: s.x, y: s.y, hw: s.b >= 0 ? this.w.brad[s.b] * .7 : s.hw, hh: s.b >= 0 ? this.w.brad[s.b] * .7 : s.hh, b: s.b }; } }); if (!b && G.tx.length) this.w.near(E.hW, x, y, 500, k => { if (E.th[k] <= 0) return; const d = Math.hypot(G.tx[k] - x, G.ty[k] - y); if (d < bd) { bd = d; b = { k: 'torre', i: k, x: G.tx[k], y: G.ty[k], hw: 1.5, hh: 1.5, b: -1 }; } }); return b; }
  gridUp(g) { const E = this.pe; return !!E && (g.k === 'se' ? E.su[g.i].st < 2 : E.th[g.i] > 0); }
  hitGrid(g, d) { if (g.b >= 0) { this.damageB(g.b, d * .5, 'plasma'); this.hurtSub(g.i, d); } else if (g.k === 'se') this.hurtSub(g.i, d); else this.hurtTower(g.i, d); }
  gridFeat(i, s, X, F_) { const E = this.pe; if (!E) return; if (s.dom === 'alien' || s.dom === 'nave' || s.dom === 'tita') X[F_.rede] = this.A.cd2[i] <= this.t && this.gridTarget(i) ? 1 : 0; X[F_.escuro] = this.darkAt(this.A.x[i], this.A.y[i]) ? 1 : 0; }
  powerLight() { return { un: [...this.unlit], ca: [...this.candle] }; }
}
// ---------- execução ----------
Object.assign(OPS, {
  // alcança uma peça da rede elétrica e a destrói; outras tarefas mais urgentes interrompem
  sabota: (S, i, o, dt) => {
    const A = S.A, s = SPECIES[A.sp[i]]; let g = S.sab.get(i); if (!A.ini[i]) { g = S.gridTarget(i); if (!g) return FAIL; A.ini[i] = 1; A.stT[i] = S.t + 150; A.path[i] = null; S.sab.set(i, g); } if (!g || S.t > A.stT[i] || !S.gridUp(g)) { if (g && !S.gridUp(g)) add(S.stats, 'sabotage'); S.sab.delete(i); A.cd2[i] = S.t + 40; return OK; }
    const x = A.x[i], y = A.y[i], d = Math.hypot(Math.max(0, Math.abs(x - g.x) - g.hw), Math.max(0, Math.abs(y - g.y) - g.hh)), R = s.ranged ? Math.min(55, s.sight * .5) : 3.5 + s.size * .6; if (d > R) { if (s.mv === 2) S.move(i, g.x, g.y, s.run * dt, 2); else { const a = Math.atan2(y - g.y, x - g.x), r = S.walkTo(i, g.x + Math.cos(a) * (g.hw + 2.5), g.y + Math.sin(a) * (g.hh + 2.5), 1, dt); if (r === FAIL) { S.sab.delete(i); A.cd2[i] = S.t + 60; return FAIL; } } return RUN; }
    A.vx[i] = A.vy[i] = 0; A.path[i] = null; A.hd[i] = Math.atan2(g.y - y, g.x - x); if (S.t > A.cd[i]) { A.cd[i] = S.t + 1; if (s.ranged) S.ev({ t: 'tiro', x, y, z: A.z[i] + 1.4, X: g.x + S.rng.range(-3, 3), Y: g.y + S.rng.range(-3, 3), Z: 3, k: 'plasma', b: 0 }); S.hitGrid(g, 26 + s.dmg * 1.6 + (s.bdmg || 1) * 5); S.noise(x, y, 90, 0, 1); } return RUN;
  },
});
