// Infecção escondida: incubação, sintomas, observação, triagem e isolamento.
// Só a simulação sabe quem está infectado (A.inf). Moradores, equipes e jogador sabem apenas o que foi visto, contado ou examinado:
// A.isk (o que a própria pessoa sabe e carrega), A.med (o que as autoridades sabem) e a memória de cada um.
import { SPECIES } from './species.js';
import { CATALOG } from './catalog.js';
import { F, BC } from './world.js';
import { MEM, REL, SRC, NMEM, nameOf } from './agents.js';
import { EXTRA_CAUSE, EXTRA_LIFE } from './explain.js';
import { clamp, h01, hyp } from './util.js';
const RUN = 0, OK = 1, FAIL = 2, VALE = 420; // VALE: por quantos segundos a liberação da triagem é aceita
export const IK = { ASSINT: 1, SABE: 2, ESCONDE: 4, FERIDA: 8, CONTATO: 16, SOZINHO: 32, TENTOU: 64 };
// incubação base em segundos de simulação; por espécie: multiplicador do tempo e chance relativa de não haver sintomas
const INCUB = [90, 330], BY = { errante: [1, 1], corredor: [.6, .5], bruto: [1.2, .8], gritador: [.9, 1], espreitador: [1.4, 1.8] };
export const EXAMS = { entrevista: ['Entrevista', 3, 0], temperatura: ['Temperatura', 1.5, 0], corpo: ['Inspeção corporal', 5, 0], sangue: ['Exame de sangue', 9, 3] }; // nome, segundos, custo
Object.assign(EXTRA_CAUSE, { sintoma: () => 'Começou a passar mal', doente: (c, W) => `Percebeu sinais de doença em ${W()}`, convencido: (c, W) => `${W()} convenceu a procurar atendimento`, barrado: () => 'A triagem recusou a entrada', isolado: () => 'Recebeu ordem de isolamento', libertado: () => 'O isolamento terminou', exame: () => 'Recebeu um chamado para exame' });
Object.assign(EXTRA_LIFE, {
  mordido: (a, at) => 'Sofreu uma mordida' + at, adoeceu: (a, at) => 'Começou a passar mal' + at, curado: (a, at) => 'Recebeu tratamento e se curou' + at, examinado: (a, at) => (a ? 'A triagem encontrou sinais suspeitos' : 'Passou pela triagem sem sinais') + at, isolado: (a, at) => 'Entrou em isolamento' + at,
  libertado: (a, at) => 'Saiu do isolamento' + at, barrado: (a, at) => 'Teve a entrada recusada na triagem' + at, cuidou: (a, at, W) => `Convenceu ${W()} a procurar atendimento` + at, denunciou: (a, at, W) => `Comunicou um caso suspeito: ${W()}` + at,
});
const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

export class Infection {
  initInfection() { this.posts = []; this.gateC = new Map(); this.calls = []; this.shown = 0; this.hc = { sus: 0, conf: 0, iso: 0, l: [] }; }
  // ---------- contágio e evolução ----------
  // mordida: a pessoa sabe que foi ferida, mas não sabe se pegou a infecção
  bite(i, p, by) { const A = this.A; if (!(A.isk[i] & 8)) { A.isk[i] |= 10; if (A.fac[i] === 0) this.life(i, 'mordido', A.x[i], A.y[i]); this.witness(i); } if (this.rng.next() < p * (1 - this.gov.fx.imune) * this.rules.infect) this.infect(i, 'mordida', by); }
  infect(i, via = 'mordida', by = -1, T = 0) {
    const A = this.A, s = SPECIES[A.sp[i]], R = this.rules, r = this.rng; if (!A.alive[i] || s.immune || s.vehicle || A.fac[i] > 1 || A.inf[i] > 0) return false; const k = by >= 0 && BY[SPECIES[A.sp[by]].key] || BY.errante;
    A.inf[i] = A.inf0[i] = T || clamp(r.range(INCUB[0], INCUB[1]) * k[0] * (R.incub ?? 1), 6, 6000); A.isk[i] = A.isk[i] & 126 | (r.next() < (R.asym ?? .16) * k[1] ? 1 : 0) | (via === 'mordida' || via === 'origem' && r.next() < .35 ? 10 : 16); this.infAt(A.x[i], A.y[i], 1); if (via === 'mordida') this.stats.bitten++; else if (via === 'contato') add(this.stats, 'contact'); return true;
  }
  prog(i) { const A = this.A; return A.inf[i] > 0 ? clamp(1 - A.inf[i] / Math.max(A.inf0[i], A.inf[i], 20), 0, 1) : 0; }
  // 0 sem infecção, 1 exposição, 2 incubação, 3 sintomas leves, 4 sintomas graves, 5 colapso. Quem é assintomático só mostra sinais no fim
  stage(i) { const A = this.A; if (A.inf[i] <= 0) return 0; const f = this.prog(i); if (A.inf[i] < 5) return 5; if (A.isk[i] & 1) return f < .12 ? 1 : 2; return f < .12 ? 1 : f < .42 ? 2 : f < .7 ? 3 : f < .93 ? 4 : 5; }
  // o que se vê de fora: de 0 (nada) a 1 (evidente)
  signs(i) { const q = this.stage(i); return Math.max(q === 3 ? .35 : q === 4 ? .75 : q === 5 ? 1 : 0, (this.A.isk[i] & 12) === 8 ? .3 : 0); }
  frail(i) { const q = this.stage(i); return q === 3 ? .92 : q === 4 ? .72 : q === 5 ? .5 : 1; }
  cureInf(i) { const A = this.A, k = A.med[i], kn = A.isk[i] & 2 || k; if (A.inf[i] <= 0) return false; A.inf[i] = A.inf0[i] = 0; A.isk[i] = 0; this.stats.cured++; if (k === 1 || k === 2) { add(this.stats, 'curedK'); A.med[i] = 3; A.medT[i] = this.t; } if (kn && A.fac[i] === 0) this.life(i, 'curado', A.x[i], A.y[i]); if (A.iso[i] > 0) this.freeIso(i); return true; }
  // uma vez por segundo: sintomas avançam e, no fim, a transformação
  ill(i, d) {
    const A = this.A, r = this.rng, a = this.stage(i), b = A.inb[i]; A.inf[i] -= this.cared(i) ? d * .45 : d;
    if (A.inf[i] <= 0) { const P = A.iso[i] > 0 ? this.posts.find(p => p.id === A.iso[i]) : null, held = P && P.staff > 0 && r.next() < .85, x = A.x[i], y = A.y[i]; this.turn(i); if (held) { this.kill(i, 'contenção'); add(this.stats, 'contained'); this.log('aviso', 'Uma pessoa em isolamento se transformou e a equipe conteve o caso', x, y); } return; }
    const q = this.stage(i); if (q > 2 && a < 3) { A.isk[i] = A.isk[i] & ~100 | 2; this.life(i, 'adoeceu', A.x[i], A.y[i]); this.alert(i, { c: 'sintoma' }, 1); } // sente que algo mudou: reavalia o que fazer
    if (q === 3) A.fat[i] = Math.min(1, A.fat[i] + d * .004); else if (q > 3) { A.fat[i] = Math.min(1, A.fat[i] + d * .01); A.str[i] = Math.min(1, A.str[i] + d * .01); A.pain[i] = Math.max(A.pain[i], .35); if (A.hp[i] > A.mhp[i] * .45) A.hp[i] -= d * .25; if (b === -1 && r.next() < d * .12) { this.ev({ t: 'tosse', x: A.x[i], y: A.y[i] }); this.noise(A.x[i], A.y[i], 14, 0, 10); } }
    if (b >= 0 && this.w.bcls[b] === BC.MED && (A.med[i] === 2 || this.signs(i) > 0) && r.next() < d * (.012 + this.gov.fx.cura * .02) * this.medPw(b)) { this.cureInf(i); return; } if (this.rules.via) this.spreadBy(i, q, d);
  }
  // sob cuidados (ambulância, hospital funcionando ou isolamento com equipe) a doença avança mais devagar
  cared(i) { const A = this.A, b = A.inb[i]; if (b >= 0) return this.w.bcls[b] === BC.MED && this.w.bst[b] < 2 && this.medPw(b) > .5; if (A.ride[i] > 0) { const H = this.hauls.get(A.ride[i]); return !!H && H.k === 'ambulancia'; } if (A.iso[i] > 0) { const P = this.posts.find(p => p.id === A.iso[i]); return !!P && P.staff > 0; } return false; }
  // contágio sem mordida, só quando a regra do cenário permite: 1 contato próximo, 2 também pelo ar em lugares fechados
  spreadBy(i, q, d) {
    const A = this.A, r = this.rng, v = this.rules.via | 0, b = A.inb[i], p = d * (q > 2 ? .02 : A.isk[i] & 1 && q === 2 ? .008 : 0) * (1 - this.gov.fx.imune) * this.rules.infect * (A.iso[i] > 0 ? .1 : 1); if (!p) return; const f = (j, m) => { if (j !== i && A.fac[j] === 0 && A.inf[j] <= 0 && r.next() < p * m) this.infect(j, 'contato', i); };
    if (b >= 0) { const l = this.occ.get(b); if (l && l.length > 1) for (let k = 0, n = Math.min(3, l.length); k < n; k++) f(l[r.int(l.length)], v > 1 ? 1 : .4); } else if (A.ride[i] > 0) { const H = this.hauls.get(A.ride[i]); if (H && H.pax.length > 1) for (let k = 0; k < 2; k++) f(r.pick(H.pax), v > 1 ? 1.5 : .7); } else if (b === -1) this.eachNear(A.x[i], A.y[i], v > 1 ? 3 : 1.8, 0, j => f(j, 1));
  }
  // ---------- o que os outros percebem ----------
  // quem estava perto e viu a mordida guarda isso; soldado e policial avisam a central
  witness(i) { const A = this.A, x = A.x[i], y = A.y[i], b = A.inb[i], see = j => { if (j === i) return; if (A.fac[j] === 1) { if (!SPECIES[A.sp[j]].vehicle) this.suspect(i); return; } if (this.rng.next() < .45 + .4 * A.per[j * 12 + 2] / 255) this.remember(j, MEM.SICK, x, y, .8, { r: A.uid[i], n: 2 }); }; if (b >= 0) this.eachOcc(b, see); else if (b === -1) { let n = 0; this.eachNear(x, y, 18, 0, j => { if (n++ < 10 && this.nav.los(x, y, A.x[j], A.y[j])) see(j); }); } }
  suspect(i) { const A = this.A; if (A.fac[i] !== 0 || A.med[i] === 2) return; if (A.med[i] !== 1) { A.med[i] = 1; add(this.stats, 'suspects'); } A.medT[i] = this.t; }
  confirm(i) { const A = this.A; if (A.fac[i] !== 0) return; if (A.med[i] !== 2) { A.med[i] = 2; add(this.stats, 'confirmed'); } A.medT[i] = this.t; }
  // olhar de quem está por perto: depende de atenção, distância, linha de visão e de a pessoa saber que existe uma doença
  seeSick(i, x, y, inb) {
    if (!this.shown) return; const A = this.A, eye = (.25 + .5 * A.per[i * 12 + 2] / 255 + (A.prof[i] === 5 ? .35 : 0)) * (A.sev[i] > .12 || this.hc.conf ? 1 : .45), f = j => { if (j === i || A.fac[j] !== 0) return; const g = A.inf[j] > 0 || A.isk[j] & 8 ? this.signs(j) : 0; if (!g) return; const d = inb >= 0 ? 5 : hyp(A.x[j] - x, A.y[j] - y); if (this.rng.next() < g * eye * clamp(1.15 - d / 13, 0, 1) && (inb >= 0 || this.nav.los(x, y, A.x[j], A.y[j]))) this.notice(i, j, g); };
    if (inb >= 0) { const l = this.occ.get(inb); if (l) for (let k = 0, n = Math.min(6, l.length); k < n; k++) f(l[this.rng.int(l.length)]); } else this.eachNear(x, y, 12, 0, f);
  }
  notice(i, j, g) { const A = this.A, k = this.memOf(i, MEM.SICK, A.uid[j]); this.remember(i, MEM.SICK, A.x[j], A.y[j], .5 + .5 * g, { r: A.uid[j], n: k >= 0 && A.mN[k] === 9 ? 9 : g > .6 ? 2 : 1 }); if (k >= 0) return; add(this.stats, 'noticed'); this.alert(i, { c: 'doente', by: A.uid[j], x: A.x[j], y: A.y[j] }, 1); } // mN 9 = caso já encaminhado
  // pessoa doente que este morador conhece e que está por perto agora
  sickNear(C) { const A = this.A, i = C.i; let b = -1, bd = 1e9; C.skm = -1; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) { if (A.mT[k] !== MEM.SICK || A.mN[k] === 9 || this.sure(k) < .25) continue; const u = A.mR[k], f = j => { if (A.uid[j] !== u || A.fac[j] !== 0 || j === i || A.iso[j] > 0) return; const d = C.inb >= 0 ? 3 : hyp(A.x[j] - C.x, A.y[j] - C.y); if (d < bd) { bd = d; b = j; C.skm = k; } }; if (C.inb >= 0) this.eachOcc(C.inb, f); else this.eachNear(C.x, C.y, 30, 0, f); } return b; }
  idOf(u) { const A = this.A; for (let j = 0; j < A.hi; j++) if (A.uid[j] === u && A.alive[j]) return j; return -1; }
  // onde alguém com sinais pode ser atendido: posto com equipe ou hospital, o que estiver mais perto
  careSteps(j, run = .5) {
    const A = this.A, w = this.w, x = A.x[j], y = A.y[j]; let P = null, bd = 1e9; for (const p of this.posts) if (p.on && p.staff > 0) { const d = hyp(p.gx - x, p.gy - y); if (d < bd) { bd = d; P = p; } } const b = w.nearestB(BC.MED, x, y, 4000, b => w.bst[b] < 2 && w.door(b)), db = b >= 0 ? hyp(w.bdx[b] - x, w.bdy[b] - y) : 1e9;
    if (P && bd <= db && bd < 1500) return [{ op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, run, k: 'Ir à triagem', b: 1 }]; if (b >= 0) return [{ op: 'inT', T: { x: w.bdx[b], y: w.bdy[b], b }, run }, { op: 'wait', lo: 12, hi: 26, k: 'Esperar atendimento' }, { op: 'fx', sel: 'tratar', k: 'Receber tratamento' }]; return P ? [{ op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, run, k: 'Ir à triagem', b: 1 }] : null;
  }
  healthPlan(j, s, c, vow = 0) { const A = this.A, T = s[0].T; if (A.flags[j] & 2) A.flags[j] &= ~2; this.setPlan(j, { g: 'medico', s, c, vow, al: [], x: T ? T.x : A.x[j], y: T ? T.y : A.y[j] }); A.rp[j] = 0; A.cz[j] = null; }
  persuade(i, j) {
    const A = this.A, k = this.memOf(i, MEM.SICK, A.uid[j]); if (k >= 0) A.mN[k] = 9; const q = this.stage(j), p = .3 + .55 * this.trust(j, i) + .2 * A.per[i * 12 + 10] / 255 + (q > 3 ? .25 : 0) + (A.prof[i] === 5 ? .15 : 0) - (A.isk[j] & 4 ? .25 : 0); if (this.rng.next() > p) { this.bond(j, i, REL.VIZINHO, -.1); return false; }
    const s = this.careSteps(j); if (!s) return false; A.isk[j] &= ~4; this.healthPlan(j, s, { c: 'convencido', by: A.uid[i] }, .85); this.life(i, 'cuidou', A.x[j], A.y[j], A.uid[j]); add(this.stats, 'persuaded'); return true;
  }
  denounce(i) { const A = this.A; if (this.tellNest(i)) return true; let b = -1, bv = .2; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if (A.mT[k] === MEM.SICK && A.mN[k] !== 9) { const v = this.sure(k); if (v > bv) { bv = v; b = k; } } if (b < 0) { A.why[i] = 9; return false; } A.mN[b] = 9; const u = A.mR[b], j = this.idOf(u); if (j < 0) { A.why[i] = 9; return false; } const m = A.med[j]; this.suspect(j); add(this.stats, 'reported'); this.life(i, 'denunciou', A.mX[b], A.mY[b], u); if (m !== 1 && m !== 2 && !(this.dnL > this.t - 12)) { this.dnL = this.t; this.log('aviso', 'Um morador comunicou um caso suspeito', A.mX[b], A.mY[b]); } return true; }
  // chamada de ambulância: entra na fila da central, que manda a viatura mais próxima
  canCall() { return !this.scn.noGuard && this.w.byCls[BC.MED].length > 0 && this.calls.length < 5; }
  callAid(i) { const A = this.A; if (!this.canCall()) { A.why[i] = 10; return false; } if (!this.calls.some(c => c.u === A.uid[i])) this.calls.push({ i, u: A.uid[i], x: A.x[i], y: A.y[i], t: this.t }); add(this.stats, 'calls'); return true; }
  answer() { const A = this.A; while (this.calls.length) { const c = this.calls[0]; if (!A.alive[c.i] || A.uid[c.i] !== c.u || A.fac[c.i] !== 0 || A.inb[c.i] === -2 || this.t - c.t > 150) { this.calls.shift(); continue; } const H = this.dispatch(BC.MED, 3, A.x[c.i], A.y[c.i]); this.calls.shift(); if (H) H.fu = c.u; else if (this.t - c.t < 100) this.calls.push(c); return; } }
  // a ambulância pedida por esta pessoa já saiu, ou o pedido ainda está na fila
  aidComing(i) { const u = this.A.uid[i]; if (this.calls.some(c => c.u === u)) return true; for (const H of this.hauls.values()) if (H.fu === u && H.st === 'indo') return true; return false; }
  // lugares vazios onde ficar longe dos outros
  aloneSpots(C, n) {
    const w = this.w, A = this.A, out = [], i = C.i, put = (b, q) => { if (w.bst[b] >= 2 || !w.door(b) || w.bfire[b] > 0) return; const l = this.occ.get(b), o = l ? l.length - (A.inb[i] === b ? 1 : 0) : 0; if (o > 0) return; const bad = this.belief(i, b); this.trip(C, n, w.bdx[b], w.bdy[b], b); out.push({ x: w.bdx[b], y: w.bdy[b], b, t: this.em / C.walk + 20, r: this.er, p: .9 * (1 - bad), q }); };
    if (C.home >= 0) put(C.home, .1); let k = 0; w.near(w.bhash, n.x, n.y, 90, b => { if (k < 3 && b !== C.home && w.barea[b] > 26) { const m = out.length; put(b, 0); if (out.length > m) k++; } }); return out;
  }
  // postos de que a pessoa tem notícia: estão perto, ficam no abrigo ou no ponto que ela conhece, ou o aviso oficial chegou
  postsKnown(C, n) { const A = this.A, i = C.i, out = []; for (const P of this.posts) { if (!P.on) continue; const d = hyp(P.gx - n.x, P.gy - n.y); if (d > 1500 || !(d < 120 || h01(A.uid[i] * 13 + P.id) < this.gov.reach || this.near2Mem(i, P))) continue; this.trip(C, n, P.gx, P.gy, -1); out.push({ x: P.gx, y: P.gy, z: P.id, t: this.em / C.walk + 20 + P.q.length * this.examTime(P) / Math.max(1, P.staff), r: this.er, p: P.staff ? .9 : .3, q: .3 * C.j + .15 * C.gv - .22 * C.m }); } return out; }
  near2Mem(i, P) { const A = this.A; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if ((A.mT[k] === MEM.SAFE || A.mT[k] === MEM.BOARD || A.mT[k] === MEM.MEDIC) && hyp(A.mX[k] - P.gx, A.mY[k] - P.gy) < 160) return true; return false; }
  // ---------- equipes de saúde ----------
  looksIll(j) { const A = this.A; return A.med[j] === 1 || A.inf[j] > 0 && (A.med[j] === 2 || this.signs(j) >= .35); }
  // atendimento de campo: primeiro é preciso notar os sinais, depois confirmar, e só então tratar
  medic(j, p) {
    const A = this.A, r = this.rng; if (A.fac[j] !== 0) { if (A.inf[j] > 0 && r.next() < p) this.cureInf(j); return; } if (A.med[j] === 0 || A.med[j] === 3) { if ((A.inf[j] > 0 || A.isk[j]) && r.next() < .25 * this.signs(j)) this.suspect(j); return; }
    if (A.med[j] === 1 && r.next() < .08) { if (A.inf[j] > 0) this.confirm(j); else { A.med[j] = 3; A.medT[j] = this.t; A.isk[j] = 0; } } if (A.inf[j] > 0 && r.next() < p) this.cureInf(j);
  }
  // consulta no hospital: trata ferimentos; a infecção só é tratada se for descoberta
  treat(i) {
    const A = this.A, pw = A.inb[i] >= 0 ? this.medPw(A.inb[i]) : 1; A.hp[i] = pw > .5 ? A.mhp[i] : Math.max(A.hp[i], A.mhp[i] * .65); A.pain[i] *= pw > .5 ? 0 : .4; this.stats.treated++; /* sem energia só dá para fazer o básico */ A.isk[i] |= 64; if (A.inf[i] <= 0) { A.isk[i] = 0; if (A.med[i] === 1) { A.med[i] = 3; A.medT[i] = this.t; } return; }
    const k = A.isk[i]; if (A.med[i] !== 2 && this.rng.next() > (k & 8 ? k & 4 ? .5 : 1 : 0) + this.signs(i) * .9 + (A.med[i] === 1 ? .35 : .06)) return; this.confirm(i); if (this.rng.next() < .5 + this.gov.fx.cura) { this.cureInf(i); return; } /* ainda não respondeu: fica em observação e recebe outra dose */ const P = A.pl[i]; if (P && P.s.length < 11 && P.s[P.k] && P.s[P.k].sel === 'tratar') P.s.push({ op: 'wait', lo: 14, hi: 24, k: 'Ficar em observação' }, { op: 'fx', sel: 'tratar', k: 'Continuar o tratamento' });
  }
  // ---------- postos de triagem ----------
  // entradas de uma área segura: portões do muro ou, sem muro, onde as vias cruzam o limite
  gates(z) {
    const w = this.w, v = this.inst.length * 65536 + (this.stats.instLost || 0), c = this.gateC.get(z.id); if (c && c.v === v) return c.l; const pts = [], G = [];
    if (z.eq !== undefined) { for (const I of this.inst) if (I.cells && I.gate && I.eq === z.eq && Math.abs(hyp(I.x - z.x, I.y - z.y) - z.r) < 9) for (let k = 0; k < I.cells.length; k += 2) if (I.cells[k + 1] === F.GATE) { const q = I.cells[k]; pts.push([(q % w.gw + .5) * w.cs, ((q / w.gw | 0) + .5) * w.cs]); } }
    else for (let e = 0; e < w.ne; e++) { if (w.eF[e] & 10) continue; const P = w.pts, D = (x, y) => hyp(x - z.x, y - z.y) - z.r; for (let k = w.eP[e] + 2; k < w.eP[e + 1]; k += 2) { const x0 = P[k - 2], y0 = P[k - 1], x1 = P[k], y1 = P[k + 1], a = D(x0, y0); if (a * D(x1, y1) >= 0) continue; let lo = 0, hi = 1; for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (D(x0 + (x1 - x0) * m, y0 + (y1 - y0) * m) * a > 0) lo = m; else hi = m; } pts.push([x0 + (x1 - x0) * lo, y0 + (y1 - y0) * lo]); } }
    for (const [x, y] of pts) { let g = null; for (const q of G) if (hyp(q.sx / q.n - x, q.sy / q.n - y) < 15) { g = q; break; } if (!g) G.push(g = { sx: 0, sy: 0, n: 0, p: [] }); g.sx += x; g.sy += y; g.n++; g.p.push([x, y]); }
    const l = []; for (const g of G) { const mx = g.sx / g.n, my = g.sy / g.n; let b = null, bd = 1e9; for (const p of g.p) { const d = hyp(p[0] - mx, p[1] - my); if (d < bd && w.pass(p[0], p[1], 0)) { bd = d; b = p; } } if (b) l.push({ x: b[0], y: b[1], a: Math.atan2(b[1] - z.y, b[0] - z.x) }); } this.gateC.set(z.id, { v, l }); return l;
  }
  postAt(z, g) { return this.posts.find(p => p.on && p.k === 'zona' && p.ref === z.id && hyp(p.gx - g.x, p.gy - g.y) < 8); }
  taken(g) { return this.posts.some(p => hyp(p.gx - g.x, p.gy - g.y) < 8) || this.pend.some(p => p.f === 'inst' && CATALOG[p.e].kind === 'triagem' && hyp(p.X - g.x, p.Y - g.y) < 8); }
  // onde montar: entrada livre mais perto, ponto de embarque ou, longe de tudo, um posto avulso
  postSpot(x, y, ref) {
    const w = this.w, side = L => L.K ? Math.atan2(L.y - L.K.y, L.x - L.K.x) : 0, put = (k, r, gx, gy, a) => { for (const road of [0, 1]) for (const da of [.9, -.9, 1.5, -1.5, .3, 0]) for (const d of [8, 11, 6, 15]) { const px = gx + Math.cos(a + da) * d, py = gy + Math.sin(a + da) * d; if (w.pass(px, py, 0) && (road || !(w.g[w.cell(px, py)] & F.ROAD)) && this.nav.clearWalk(gx, gy, px, py, 0)) return { k, ref: r, gx, gy, a, x: px, y: py }; } const f = this.freeSpot(gx, gy, 0, 30); return f ? { k, ref: r, gx, gy, a, x: f.x, y: f.y } : { err: 'Sem espaço para a barraca de triagem' }; };
    if (ref !== undefined) {
      const z = this.zones.find(z => z.id === ref), K = this.core || { x: w.W / 2, y: w.H / 2 }; if (z) { const g = this.gates(z).filter(g => !this.taken(g)).sort((a, b) => hyp(a.x - K.x, a.y - K.y) - hyp(b.x - K.x, b.y - K.y))[0]; return g ? put('zona', z.id, g.x, g.y, g.a) : { err: this.gates(z).length ? 'Todas as entradas já têm triagem' : 'Esta área não tem entrada livre' }; }
      const L = this.evacPts.find(l => l.id === ref); if (!L) return { err: 'Local inexistente' }; if (this.taken(L)) return { err: 'Este ponto já tem triagem' }; return put('ponto', L.id, L.x, L.y, side(L));
    }
    let b = null, bd = 1e9; for (const z of this.zones) if (hyp(z.x - x, z.y - y) < z.r + 180) for (const g of this.gates(z)) { const d = hyp(g.x - x, g.y - y); if (d < 180 && d < bd && !this.taken(g)) { bd = d; b = ['zona', z.id, g.x, g.y, g.a]; } } for (const L of this.evacPts) { const d = hyp(L.x - x, L.y - y); if (!L.sq && L.m !== 'portal' && d < 90 && d < bd && !this.taken(L)) { bd = d; b = ['ponto', L.id, L.x, L.y, side(L)]; } }
    if (b) return put(...b); const f = this.freeSpot(x, y, 0, 40); return f ? put('livre', 0, f.x, f.y, 0) : { err: 'Terreno bloqueado' };
  }
  openPost(I, e, x, y, X, Y) {
    const own = e.kind === 'evac', w = this.w, L = own ? this.evacPts.find(l => l.id === I.id) : null; let s = own ? { k: 'ponto', ref: I.id, gx: L.x, gy: L.y, a: L.K ? Math.atan2(L.y - L.K.y, L.x - L.K.x) : 0, x: L.x, y: L.y } : this.postSpot(X ?? x, Y ?? y); if (s.err) s = { k: 'livre', ref: 0, gx: x, gy: y, a: 0, x, y }; if (!own) { I.x = s.x; I.y = s.y; I.ang = s.a; }
    const q = this.bedSpot(s);
    const P = { id: I.id, eq: e.id, k: s.k, ref: s.ref, gx: s.gx, gy: s.gy, a: s.a, x: s.x, y: s.y, ix: q[0], iy: q[1], q: [], now: [], in: [], who: 'todos', ex: { entrevista: 1, temperatura: 1, corpo: 1, sangue: 0 }, iso: 'suspeitos', ent: 'liberados', n: 0, sq: 0, staff: 0, beds: e.x.beds || 8, on: 1, dry: 0, cars: [], let: [], s: { ex: 0, ok: 0, sus: 0, conf: 0, iso: 0, ref: 0, pas: 0, rush: 0 } };
    this.posts.push(P); this.staffPost(P, e.x.staff || 2); P.staff = P.n; this.announce(MEM.MEDIC, P.gx, P.gy, .85, { R: 260, p: this.gov.reach * .5, salt: I.id }); return P;
  }
  // tenda de isolamento: ao lado da barraca, fora da rua
  bedSpot(s) { const w = this.w; for (const da of [2.2, -2.2, 1.2, -1.2, 0, 3.1]) for (const d of [9, 12, 7]) { const px = s.x + Math.cos(s.a + da) * d, py = s.y + Math.sin(s.a + da) * d; if (w.pass(px, py, 0) && !(w.g[w.cell(px, py)] & F.ROAD) && this.nav.clearWalk(s.x, s.y, px, py, 0)) return [px, py]; } return [s.x, s.y]; }
  // o ponto de embarque mudou de rua: a equipe desmonta a barraca e vai a pé até o lugar novo
  movePost(P, L) {
    const far = hyp(L.x - P.gx, L.y - P.gy) > 30, k = this.posts.indexOf(P); if (!far) { P.gx = L.x; P.gy = L.y; return; } this.posts.splice(k, 1); const s = this.postSpot(0, 0, L.id); this.posts.splice(k, 0, P); if (s.err) { P.k = 'livre'; P.ref = 0; return; } const I = this.inst.find(I => I.id === P.id), q = this.squads.get(P.sq); Object.assign(P, { gx: s.gx, gy: s.gy, a: s.a, x: s.x, y: s.y, mv: 1, q: [], now: [] }); [P.ix, P.iy] = this.bedSpot(s); if (I && P.id !== L.id) { I.x = s.x; I.y = s.y; I.ang = s.a; } if (q) { q.order = 'defender'; q.x = s.x; q.y = s.y; q.r = 8; for (const j of q.m) { this.A.stT[j] = 0; this.A.path[j] = null; } }
  }
  addBeds(I, e) { let P = null, bd = 90; for (const p of this.posts) { const d = hyp(p.x - I.x, p.y - I.y); if (d < bd) { bd = d; P = p; } } I.post = P ? P.id : 0; if (P) { P.beds += e.x.beds; P.ix = I.x; P.iy = I.y; } }
  // profissionais: tropa de verdade, parada nas mesas; pode ferir-se, morrer ou receber outra ordem
  staffPost(P, n) {
    const A = this.A, e = CATALOG.find(c => c.name === 'Equipe de paramédicos'), q = this.squads.get(P.sq), s = this.spawnSquad(e, P.x, P.y, { n, order: 'posicao', r: 25 }); s.name = 'Equipe de triagem'; s.post = P.id; P.n = (q ? q.m.length : 0) + s.m.length; if (q && q.m.length) { for (const j of s.m) { A.sq[j] = q.id; q.m.push(j); } s.m = []; this.squads.delete(s.id); } else P.sq = s.id;
    const l = this.squads.get(P.sq).m; l.forEach((j, k) => { const [x, y] = this.desk(P, k), px = x - Math.cos(P.a) * 1.3, py = y - Math.sin(P.a) * 1.3; if (this.w.pass(Math.fround(px), Math.fround(py), 0)) { A.x[j] = px; A.y[j] = py; A.hd[j] = P.a; } }); return s;
  }
  closePost(id) { const k = this.posts.findIndex(p => p.id === id); if (k < 0) return; const P = this.posts[k], q = this.squads.get(P.sq); this.posts.splice(k, 1); this.freeCars(P); for (const e of P.in.slice()) this.freeIso(e.i); if (q) { q.post = 0; q.order = 'proteger'; q.name = 'Equipe de paramédicos'; } }
  freeCars(P) { for (const c of P.cars) if (this.veh.st[c.v] === 1) this.veh.hold[c.v] = 0; P.cars = []; }
  passOk(i) { return this.A.med[i] === 3 && this.t - this.A.medT[i] < VALE; }
  // chegando a uma área com triagem: acha por qual entrada o caminho passa e acrescenta a inspeção ao plano. Quem esconde um ferimento pode procurar uma entrada sem controle
  checkIn(i, o) {
    o.tri = 1; const A = this.A, T = o.T, z = this.zoneAt(T.cx ?? T.x, T.cy ?? T.y, 2), p = A.path[i], S = A.pl[i]; if (!z || !p || !S || hyp(A.x[i] - z.x, A.y[i] - z.y) < z.r - 1 || this.passOk(i)) return 0; if (!this.posts.some(P => P.on && P.k === 'zona' && P.ref === z.id)) return 0;
    let x = A.x[i], y = A.y[i], cx = NaN, cy = 0; for (let k = A.pi[i]; k < p.length; k += 2) { const X = p[k], Y = p[k + 1]; if (hyp(X - z.x, Y - z.y) < z.r) { const dx = X - x, dy = Y - y, fx = x - z.x, fy = y - z.y, a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), D = b * b - 4 * a * (fx * fx + fy * fy - z.r * z.r), t = a > 0 && D >= 0 ? clamp((-b - Math.sqrt(D)) / (2 * a), 0, 1) : 0; cx = x + dx * t; cy = y + dy * t; break; } x = X; y = Y; } if (cx !== cx) return 0;
    const G = this.gates(z); let g = null, gd = 30; for (const q of G) { const d = hyp(q.x - cx, q.y - cy); if (d < gd) { gd = d; g = q; } } const P = g && this.postAt(z, g); if (!P) return 0; const pr = k => A.per[i * 12 + k] / 255; let s = null;
    if ((A.isk[i] & 4 || A.isk[i] & 2 && pr(10) + pr(6) < .75) && this.rng.next() < .35 + .6 * pr(2)) { let b = null, bd = 1e9; for (const q of G) if (!this.postAt(z, q)) { const d = hyp(q.x - A.x[i], q.y - A.y[i]); if (d < bd) { bd = d; b = q; } } if (b) { s = { op: 'goT', T: { x: b.x, y: b.y }, R: 4, run: o.run, k: 'Procurar uma entrada sem controle' }; add(this.stats, 'dodged'); } }
    S.s.splice(S.k, 0, s || { op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, run: o.run, k: 'Passar pela triagem' }); A.ini[i] = 0; A.path[i] = null; return 1;
  }
  desk(P, k) { const ux = Math.cos(P.a), uy = Math.sin(P.a), w = this.w; for (const r of [2.8, 1.8, 3.8]) { const o = (k >> 1) * 1.8 * (k & 1 ? 1 : -1) + (k & 1 ? .9 : -.9), x = P.gx + ux * r - uy * o, y = P.gy + uy * r + ux * o; if (w.pass(x, y, 0)) return [x, y]; } return [P.gx, P.gy]; }
  // lugar na fila: duas colunas para fora da entrada, contornando o que estiver no caminho
  postSlot(P, k) { const w = this.w, r = 5.4 + (k >> 1) * 1.3, o = k & 1 ? .6 : -.6; for (const da of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const ux = Math.cos(P.a + da), uy = Math.sin(P.a + da), x = P.gx + ux * r - uy * o, y = P.gy + uy * r + ux * o; if (w.pass(x, y, 0) && this.nav.clearWalk(P.gx, P.gy, x, y, 0)) return [x, y]; } const f = this.freeSpot(P.gx + Math.cos(P.a) * 6, P.gy + Math.sin(P.a) * 6, 0, 14); return f ? [f.x, f.y] : null; }
  triageStep(i, o, dt) {
    const A = this.A, P = this.posts.find(p => p.id === o.p), t = this.t; if (!P || !P.on) return OK; o.t0 ??= t; if (o.res === 1) return OK; if (o.res === 2) { this.turnedAway(P, i); return FAIL; }
    if (A.near[i] < 15 && A.seen[i] > t - 2) { P.s.rush++; return OK; } /* criatura em cima da fila: ninguém espera exame */ let k = P.q.indexOf(i); const e = P.now.find(e => e.i === i); if (k < 0 && !e) { k = P.q.length; P.q.push(i); }
    const D = e ? this.desk(P, e.d) : this.postSlot(P, k); if (D && hyp(D[0] - A.x[i], D[1] - A.y[i]) > .9) this.walkTo(i, D[0], D[1], 0, dt); else A.vx[i] = A.vy[i] = 0; if (!e && t - o.t0 > 80 + 140 * A.per[i * 12 + 7] / 255 + (k < 4 ? 60 : 0)) { A.why[i] = 11; return FAIL; } return RUN;
  }
  needExam(P, i) { const A = this.A, m = A.med[i]; if (P.who === 'ninguem' || this.passOk(i) || P.let.some(e => e[0] === A.uid[i])) return false; if (P.who === 'todos' || m === 1 || m === 2) return true; return P.who === 'sinais' ? this.signs(i) >= .3 && h01(A.uid[i] * 17 + 3) < .9 : h01(A.uid[i] * 29 + P.id) < .34; }
  examTime(P) { let s = 1.5; for (const k in EXAMS) if (P.ex[k]) s += EXAMS[k][1]; return s; }
  // cada exame tem limites: mentira na entrevista, febre que ainda não apareceu, ferida coberta, amostra colhida cedo demais
  exam(P, i) {
    const A = this.A, r = this.rng, X = P.ex, k = A.isk[i], inf = A.inf[i] > 0, q = this.stage(i), f = this.prog(i), hit = []; let conf = 0; const pr = n => A.per[i * 12 + n] / 255;
    if (X.entrevista && k & 2 && r.next() < (k & 4 ? .06 : .3 + .45 * pr(10) + .2 * pr(6))) hit.push('relato'); if (X.temperatura && r.next() < (q > 3 ? .95 : q === 3 ? .84 : q === 2 && !(k & 1) ? .1 : .02 + (A.fat[i] > .8 ? .03 : 0))) hit.push('febre'); if (X.corpo && (k & 8 ? r.next() < (k & 4 ? .58 : .86) : A.hp[i] < A.mhp[i] * .6 && r.next() < .1)) hit.push('ferimento');
    if (X.sangue && !P.dry && r.next() < (!inf ? .015 : f < .12 ? .15 : f < .35 ? .68 : .93)) { hit.push('sangue'); conf = 1; } return { hit, conf };
  }
  // decisão do posto: 1 entra, 2 recusado, 3 isolado
  verdict(P, i, R) {
    const A = this.A, s = P.s; s.ex++; add(this.stats, 'examined'); this.life(i, 'examinado', A.x[i], A.y[i], R.hit.length); if (!R.hit.length) { A.med[i] = 3; A.medT[i] = this.t; s.ok++; return 1; } if (R.conf) { this.confirm(i); s.conf++; } else { this.suspect(i); s.sus++; }
    if ((P.iso === 'suspeitos' || P.iso === 'confirmados' && R.conf) && P.in.length < P.beds && this.isolate(i, P)) return 3; if (P.ent === 'todos' || P.ent === 'suspeitos' && !R.conf) { P.let.push([A.uid[i], this.t]); return 1; } s.ref++; add(this.stats, 'refusedT'); return 2;
  }
  isolate(i, P) { // isolamento é uma ordem: gente mais agressiva e com pouca confiança nas autoridades pode se negar
    const A = this.A; if (A.fac[i] !== 0 || A.iso[i] > 0) return false; if (this.rng.next() < .3 * A.per[i * 12 + 4] / 255 * (1.3 - this.gov.approval)) { add(this.stats, 'resisted'); return false; } if (A.inb[i] >= 0) this.leave(i); A.flags[i] &= ~2; A.iso[i] = P.id; P.in.push({ i, u: A.uid[i], t0: this.t, nx: this.t + 45, neg: 0 }); P.s.iso++; add(this.stats, 'isolated');
    this.healthPlan(i, [{ op: 'isol', p: P.id, k: 'Ficar em isolamento' }], { c: 'isolado' }); this.life(i, 'isolado', A.x[i], A.y[i]); return true;
  }
  isolStep(i, o, dt) { const A = this.A, P = this.posts.find(p => p.id === o.p); if (!P || A.iso[i] !== P.id) return OK; const k = Math.max(0, P.in.findIndex(e => e.i === i)), r = 1.1 * Math.sqrt(k), a = k * 2.4; let x = P.ix + Math.cos(a) * r, y = P.iy + Math.sin(a) * r; if (!this.w.pass(x, y, 0)) { x = P.ix; y = P.iy; } if (hyp(x - A.x[i], y - A.y[i]) > 1.2) { this.walkTo(i, x, y, 0, dt); return RUN; } A.vx[i] = A.vy[i] = 0; return RUN; }
  freeIso(i, quiet = 0) { const A = this.A, id = A.iso[i]; if (!id) return; A.iso[i] = 0; const P = this.posts.find(p => p.id === id); if (P) { const k = P.in.findIndex(e => e.i === i); if (k >= 0) P.in.splice(k, 1); } if (!quiet && A.alive[i] && A.fac[i] === 0) { this.endPlan(i); this.alert(i, { c: 'libertado' }, 1); } }
  // fim da inspeção de uma pessoa
  examDone(P, i, R) {
    const A = this.A, v = this.verdict(P, i, R); if (v === 3) return; if (P.k !== 'ponto') { const S = A.pl[i], s = S && S.s[S.k]; if (s && s.op === 'triage' && s.p === P.id) s.res = v === 2 && s.b ? 1 : v; if (v === 2 && s && s.b) this.life(i, 'barrado', A.x[i], A.y[i]); return; }
    if (v === 2) { const L = this.evacPts.find(l => l.id === P.ref); A.flags[i] &= ~2; if (L) this.unlearn(i, MEM.BOARD, L.x, L.y); this.life(i, 'barrado', A.x[i], A.y[i]); A.why[i] = 17; this.alert(i, { c: 'barrado', x: P.gx, y: P.gy }, 1); }
  }
  postTick(P) {
    const A = this.A, t = this.t, r = this.rng, q = this.squads.get(P.sq); let n = 0; if (P.let.length) P.let = P.let.filter(e => t - e[1] < 120); if (q) for (const j of q.m) if (A.alive[j] && A.stun[j] < t && hyp(A.x[j] - P.x, A.y[j] - P.y) < 25) n++; if (P.mv && q && n === q.m.length) { P.mv = 0; q.order = 'posicao'; } if (!n && P.staff && P.on && !P.mv) this.log('alerta', 'Posto de triagem sem profissionais: a entrada ficou sem controle', P.gx, P.gy); P.staff = n; if (q && !q.m.length) P.sq = 0;
    if (P.k === 'ponto' && !this.evacPts.some(l => l.id === P.ref) || P.k === 'zona' && !this.zones.some(z => z.id === P.ref)) { P.k = 'livre'; P.ref = 0; } P.dry = P.ex.sangue && (!this.rules.freeMoney && this.gov.money < EXAMS.sangue[2] || !this.postPw(P)) ? 1 : 0;
    // isolados: tratamento, novo exame e saída
    for (const e of P.in.slice()) { const i = e.i; if (!A.alive[i] || A.uid[i] !== e.u || A.fac[i] !== 0 || A.iso[i] !== P.id) { const k = P.in.indexOf(e); if (k >= 0) P.in.splice(k, 1); continue; } A.hun[i] = Math.min(A.hun[i], .55); A.thi[i] = Math.min(A.thi[i], .5); if (!n) continue; if (A.inf[i] > 0 && r.next() < .004 * Math.min(4, n) + this.gov.fx.cura * .02) { this.cureInf(i); continue; } if (t < e.nx) continue; e.nx = t + 45; if (P.ex.sangue && !P.dry) { this.pay(EXAMS.sangue[2]); const R = this.exam({ ex: { temperatura: 1, sangue: 1 } }, i); if (R.conf) this.confirm(i); if (R.hit.length) { e.neg = 0; continue; } if (++e.neg < 2) continue; } else { const R = this.exam({ ex: { temperatura: 1 } }, i); if (R.hit.length) { e.t0 = t; continue; } if (t - e.t0 < 150 * (this.rules.incub ?? 1)) continue; } A.med[i] = 3; A.medT[i] = t; A.isk[i] &= 1; this.life(i, 'libertado', A.x[i], A.y[i]); this.freeIso(i); }
    if (!P.on) { P.q.length = 0; P.now.length = 0; this.freeCars(P); return; }
    const L = P.k === 'ponto' ? this.evacPts.find(l => l.id === P.ref) : null; if (L && hyp(L.x - P.gx, L.y - P.gy) > 1) this.movePost(P, L); const here = i => { if (!A.alive[i] || A.fac[i] !== 0 || A.inb[i] !== -1 || A.iso[i] > 0) return 0; if (L) return A.flags[i] & 2 && hyp(A.x[i] - P.gx, A.y[i] - P.gy) < 60; const S = A.pl[i], s = S && S.s[S.k]; return s && s.op === 'triage' && s.p === P.id && !s.res; };
    P.q = (L ? L.q : P.q).filter(i => here(i) && !P.now.some(e => e.i === i)); P.now = P.now.filter(e => A.uid[e.i] === e.u && here(e.i)); for (const e of P.now.slice()) if (t >= e.t) { P.now.splice(P.now.indexOf(e), 1); if (n) this.examDone(P, e.i, this.exam(P, e.i)); } const used = new Set(P.now.map(e => e.d)), pass = i => { if (L) return; const S = A.pl[i]; S.s[S.k].res = 1; P.s.pas++; };
    let k = 0; while (k < P.q.length && (!n || P.now.length < n)) { const i = P.q[k], S = A.pl[i], s = L ? null : S.s[S.k]; if (!L && hyp(A.x[i] - P.gx, A.y[i] - P.gy) > 16) { k++; continue; } if (s && s.iso && n && P.in.length < P.beds) { P.q.splice(k, 1); this.suspect(i); if (!this.isolate(i, P)) s.res = 1; continue; } if (!n || !(s && s.b) && !this.needExam(P, i)) { if (L) { k++; continue; } P.q.splice(k, 1); pass(i); continue; } if (L && this.passOk(i)) { k++; continue; } let d = 0; while (used.has(d)) d++; used.add(d); P.q.splice(k, 1); if (P.ex.sangue && !P.dry) this.pay(EXAMS.sangue[2]); P.now.push({ i, u: A.uid[i], d, t: t + this.examTime(P) * r.range(.85, 1.2) }); }
    if (P.k === 'zona') this.gateWatch(P, n);
    // posto avulso: chama quem passa por perto com sinais ou já é caso suspeito
    if (P.k === 'livre' && n && P.q.length < 4) { let c = 0; this.eachNear(P.gx, P.gy, 18, 0, i => { if (c || A.fac[i] !== 0 || A.iso[i] || this.passOk(i) || A.st[i] === 2 || !(A.med[i] === 1 || A.med[i] === 2 || this.signs(i) >= .3 && r.next() < .3)) return; const S = A.pl[i], s = S && S.s[S.k]; if (s && s.op === 'triage' || r.next() > .25 + .6 * this.gov.approval) return; c = 1; this.healthPlan(i, [{ op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, k: 'Atender ao chamado da triagem', b: 1 }], { c: 'exame' }, .9); }); }
  }
  pay(v) { if (!this.rules.freeMoney) { this.gov.money = Math.max(0, this.gov.money - v); this.gov.spent += v; } }
  // a entrada vale para qualquer um que passe por ela, a pé ou de carro, seja qual for o motivo da viagem
  gateWatch(P, n) {
    const A = this.A, t = this.t, z = this.zones.find(z => z.id === P.ref); if (!z || !n) return; const inward = (x, y, vx, vy) => vx * (z.x - x) + vy * (z.y - y) > 0 && hyp(x - z.x, y - z.y) > z.r - 4;
    this.eachNear(P.gx, P.gy, 13, 0, i => {
      if (A.fac[i] !== 0 || A.iso[i] || A.flags[i] & 2 || !inward(A.x[i], A.y[i], A.vx[i], A.vy[i]) || !this.needExam(P, i)) return; const S = A.pl[i], s = S && S.s[S.k]; if (s && (s.op === 'triage' || s.op === 'isol')) return; if (A.near[i] < 25 && A.seen[i] > t - 3) { P.s.rush++; return; }
      if (P.q.length > 22) return; const o = { op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, k: 'Passar pela triagem' }; if (S && s) { S.s.splice(S.k, 0, o); A.ini[i] = 0; A.path[i] = null; } else this.healthPlan(i, [o], { c: 'exame' }, .95);
    });
    // um carro por vez: os ocupantes são examinados sem descer; se alguém for barrado, todos descem ali mesmo
    const V = this.veh, crew = v => { const H = V.haul[v] > 0 ? this.hauls.get(V.haul[v]) : null; return [V.drv[v], ...(H ? H.pax : [])].filter(j => j >= 0 && A.alive[j] && A.fac[j] === 0); }, go = v => { if (V.st[v] === 1) V.hold[v] = 0; };
    P.cars = P.cars.filter(c => { const ok = V.st[c.v] === 1 && V.drv[c.v] === c.d && A.alive[c.d] && A.uid[c.d] === c.u; if (!ok) go(c.v); return ok; }); if (P.cars.length && this.threatN(P.gx, P.gy)) { for (const c of P.cars) { go(c.v); P.s.rush++; } P.cars = []; return; }
    const c = P.cars[0]; if (c && c.t && t >= c.t) { P.cars.shift(); const L = crew(c.v).filter(j => this.needExam(P, j)), R = L.map(j => this.exam(P, j)); go(c.v); if (R.some(r => r.hit.length)) V.pullOver(c.v); L.forEach((j, k) => { if (this.verdict(P, j, R[k]) === 2) this.turnedAway(P, j); }); }
    V.each(P.gx, P.gy, 12, v => { if (P.cars.length > 5 || V.st[v] !== 1 || V.job[v] >= 0 || V.hold[v] || V.panic[v] || V.drv[v] < 0 || A.fac[V.drv[v]] !== 0 || !inward(V.x[v], V.y[v], Math.cos(V.hd[v]), Math.sin(V.hd[v])) || !crew(v).some(j => this.needExam(P, j))) return; V.hold[v] = 1; V.v[v] = 0; P.cars.push({ v, d: V.drv[v], u: A.uid[V.drv[v]], t: 0 }); });
    const h = P.cars[0]; if (h && !h.t) { const k = Math.max(1, crew(h.v).filter(j => this.needExam(P, j)).length); h.t = t + this.examTime(P) * k / Math.min(n, k); }
  }
  // recusado: guarda na memória que por ali não passa e escolhe outra coisa para fazer
  turnedAway(P, i) {
    const A = this.A, w = this.w; let e = -1, bd = 20; w.near(w.ehash, P.gx, P.gy, 40, q => { const d = this.segD(q, P.gx, P.gy); if (d < bd) { bd = d; e = q; } }); this.life(i, 'barrado', A.x[i], A.y[i]); A.why[i] = 17; if (P.k !== 'zona') return; const z = this.zones.find(z => z.id === P.ref); if (z) this.unlearn(i, MEM.SAFE, z.x, z.y); if (e >= 0) this.remember(i, MEM.BLOCK, P.gx, P.gy, .95, { r: e, n: 4 });
  }
  // quem não pode embarcar numa linha
  barred(j, L) {
    const A = this.A, m = A.med[j], P = this.posts.find(p => p.on && p.k === 'ponto' && p.ref === L.id); if (P && (P.staff > 0 || m === 2)) { if (m === 1 || m === 2) return !(P.ent === 'todos' || P.ent === 'suspeitos' && m === 1); return this.needExam(P, j); }
    if (m === 2) return true; return this.gov.pol.quarentena ? m === 1 || A.inf[j] > 0 && this.signs(j) >= .7 : false;
  }
  // ---------- uma vez por segundo ----------
  healthTick() { this.countCases(); for (const P of this.posts) this.postTick(P); }
  countCases() {
    const A = this.A, t = this.t, H = { sus: 0, conf: 0, iso: 0, l: [] }; let sh = 0; for (let i = 0; i < A.hi; i++) { if (!A.alive[i] || A.fac[i] !== 0) continue; if ((A.inf[i] > 0 || A.isk[i] & 8) && this.signs(i) > 0) sh++; const m = A.med[i]; if (!m) continue; if (m === 3) { if (t - A.medT[i] > 1500) A.med[i] = 0; continue; } if (m === 1 && !A.iso[i] && t - A.medT[i] > 900) { A.med[i] = 0; continue; } if (m === 1) H.sus++; else H.conf++; if (A.iso[i] > 0) H.iso++; H.l.push(i); }
    if (H.l.length > 60) { H.l.sort((a, b) => A.medT[b] - A.medT[a] || a - b); H.l.length = 60; } this.shown = sh; this.hc = H;
  }
  // logo antes de alguém virar criatura: o que isso revela sobre a triagem e as áreas protegidas
  outbreak(i) {
    const A = this.A; if (A.fac[i] !== 0) return; const x = A.x[i], y = A.y[i], z = A.inb[i] === -2 ? null : this.zoneAt(x, y, 0); if (A.med[i] === 3 && this.t - A.medT[i] < 1500) { add(this.stats, 'falseNeg'); this.log('alerta', 'Uma pessoa liberada na triagem se transformou: o exame não havia encontrado sinais', x, y); }
    if (z && !A.iso[i]) { add(this.stats, 'zoneOut'); if (!(this.zoL > this.t - 25)) { this.zoL = this.t; this.log('alerta', 'Surto dentro da área segura', x, y); } }
  }
  // ---------- leitura: só o que é visível ou já foi descoberto ----------
  shows(i) { const A = this.A; return A.med[i] === 2 || A.inf[i] > 0 && (this.rules.reveal || this.signs(i) >= .7); }
  caseText(i) {
    const A = this.A, q = this.stage(i), m = A.med[i], T = []; if (A.iso[i] > 0) T.push('Em isolamento'); if (m === 2) T.push('Infecção confirmada por exame'); else if (m === 1) T.push('Caso suspeito'); else if (this.passOk(i)) T.push('Liberação recente na triagem'); if (q === 5) T.push('Colapso iminente'); else if (q === 4) T.push('Febre alta, tosse e tremores'); else if (q === 3) T.push('Palidez e febre'); if ((A.isk[i] & 12) === 8) T.push('Marca de mordida à vista');
    if (this.rules.reveal && A.inf[i] > 0) T.push(`Infecção: ${Math.ceil(A.inf[i])} s até a transformação`); return T.join('. ');
  }
  senseHealth(i, now) { const q = this.stage(i), k = this.A.isk[i]; if (q > 2) now.push(q > 3 ? 'Sente febre alta e tremores' : 'Sente febre e fraqueza'); if (k & 8 && (!(k & 4) || this.rules.reveal)) now.push('Tem uma mordida'); }
  // o que a pessoa esconde só aparece na linha do tempo quando é descoberto (ou depois que ela morre, vai embora ou se transforma)
  secret(i, k) { const A = this.A, m = A.med[i]; return k === 'mordido' && !this.rules.reveal && m !== 1 && m !== 2 && !!(A.isk[i] & 4); }
  postInfo(P) { if (!P) return null; return { id: P.id, k: P.k, ref: P.ref, x: P.x, y: P.y, gx: P.gx, gy: P.gy, who: P.who, ex: { ...P.ex }, iso: P.iso, ent: P.ent, n: P.n, staff: P.staff, beds: P.beds, in: P.in.length, q: P.q.length, now: P.now.length, on: P.on, dry: P.dry, s: { ...P.s }, rate: P.staff * 60 / this.examTime(P), st: this.w.streetName(P.gx, P.gy) || '' }; }
  healthInfo() {
    const A = this.A, H = this.hc; return { sus: H.sus, conf: H.conf, iso: H.iso, hid: this.facN[2] + this.facN[3] + this.facN[4] === 0 && this.infected() > 0 ? 1 : 0, z: this.zones.map(z => ({ id: z.id, g: this.gates(z).length, p: this.posts.filter(p => p.k === 'zona' && p.ref === z.id).length })), l: H.l.filter(i => A.alive[i] && A.fac[i] === 0).map(i => ({ id: i, u: A.uid[i], n: nameOf(i, A.fam[i]), m: A.med[i], iso: A.iso[i] > 0 ? 1 : 0, t: A.medT[i], x: Math.round(A.x[i]), y: Math.round(A.y[i]), s: this.signs(i) >= .35 ? 1 : 0 })) };
  }
  // ---------- comandos do jogador ----------
  postCmd(m) {
    if (m.k === 'novo') { const e = CATALOG.find(c => c.kind === 'triagem'), s = this.postSpot(0, 0, m.ref); if (s.err) return s; this.cool.delete(e.id); return this.deploy(e.id, s.gx, s.gy); }
    const P = this.posts.find(p => p.id === m.id); if (!P) return { err: 'Este posto não existe mais' }; const v = m.v;
    if (m.k === 'who' && ['todos', 'sinais', 'amostra', 'ninguem'].includes(v)) P.who = v; else if (m.k === 'iso' && ['suspeitos', 'confirmados', 'ninguem'].includes(v)) P.iso = v; else if (m.k === 'ent' && ['liberados', 'suspeitos', 'todos'].includes(v)) P.ent = v; else if (m.k === 'ex' && EXAMS[v]) { P.ex[v] = P.ex[v] ? 0 : 1; if (!Object.values(P.ex).some(Boolean)) P.ex.entrevista = 1; } else if (m.k === 'on') P.on = v ? 1 : 0;
    else if (m.k === 'n') { const c = 25, q = this.squads.get(P.sq); if (v > 0) { if (P.n >= 8) return { err: 'O posto já tem o máximo de profissionais' }; if (this.gov.money < c && !this.rules.freeMoney) return { err: `Custa ${c}, há ${Math.floor(this.gov.money)}` }; this.pay(c); this.staffPost(P, 1); } else { const j = q && q.m[q.m.length - 1]; if (!q || j === undefined) return { err: 'Não há profissionais para dispensar' }; this.release(j); P.n = q.m.length; } } else return { err: 'Comando desconhecido' }; return { ok: 1, post: this.postInfo(P) };
  }
  caseCmd(m) {
    const A = this.A, i = this.idOf(m.u); if (i < 0 || A.fac[i] !== 0) return { err: 'Esta pessoa não está mais na cidade' };
    if (m.k === 'liberar') { if (A.med[i] !== 3) { A.med[i] = 3; A.medT[i] = this.t; } if (A.iso[i] > 0) { this.life(i, 'libertado', A.x[i], A.y[i]); this.freeIso(i); } return { ok: 1 }; } if (A.iso[i] > 0) return { err: 'Esta pessoa já está em isolamento' }; if (A.inb[i] === -2) return { err: 'Esta pessoa está dentro de um veículo' };
    if (this.rng.next() > .4 + .6 * this.gov.approval - (A.isk[i] & 4 ? .3 : 0)) { add(this.stats, 'resisted'); return { err: 'A pessoa não atendeu ao chamado' }; }
    let s = null; if (m.k === 'isolar') { let P = null, bd = 1e9; for (const p of this.posts) if (p.on && p.staff > 0 && p.in.length < p.beds) { const d = hyp(p.gx - A.x[i], p.gy - A.y[i]); if (d < bd) { bd = d; P = p; } } if (!P) return { err: 'Não há posto de triagem com vaga de isolamento' }; s = [{ op: 'triage', p: P.id, T: { x: P.gx, y: P.gy }, k: 'Ir para o isolamento', b: 1, iso: 1 }]; } else s = this.careSteps(i); if (!s) return { err: 'Não há posto de triagem nem hospital disponível' };
    this.healthPlan(i, s, { c: 'exame' }, .8 + .2 * this.gov.approval); return { ok: 1 };
  }
  resumeHealth(m) { const A = this.A; this.posts = m.posts ? JSON.parse(m.posts) : []; this.calls = m.calls ? JSON.parse(m.calls) : []; for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.inf[i] > 0 && !(A.inf0[i] > 0)) { A.inf0[i] = Math.max(A.inf[i], 50); if (!A.isk[i]) A.isk[i] = 10; } this.countCases(); }
}
