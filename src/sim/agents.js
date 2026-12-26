// Armazenamento das entidades (estrutura de arrays): barato para dezenas de milhares e fácil de salvar.
import { SPECIES, SP, MV, FAC, NEST } from './species.js';
import { h01, clamp } from './util.js';
import { mexp, sqr } from './num.js';
export const ST = { ROT: 0, ALERT: 1, PANIC: 2, SHELT: 3, EVAC: 4, INJ: 5, INF: 6, UNIT: 7, CRE: 8 };
export const ST_NAME = ['Rotina', 'Alerta', 'Pânico', 'Abrigado', 'Evacuando', 'Ferido', 'Infectado', 'Em serviço', 'Criatura'];
export const PROF = ['Sem ocupação', 'Comércio', 'Escritório', 'Indústria', 'Motorista', 'Saúde', 'Ensino', 'Estudante', 'Trabalho autônomo', 'Aposentadoria'];
// memória: o que é, onde, com que certeza, quando, de quem veio e a quem ou a que se refere
export const MEM = { NONE: 0, THREAT: 1, SHELTER: 2, FOOD: 3, FAMILY: 4, BLOCK: 5, ORDER: 6, SAFE: 7, LOSS: 8, NOISE: 9, FIRE: 10, BODY: 11, INVADED: 12, NEST: 13, CAR: 14, TROOP: 15, BOARD: 16, WATER: 17, RUN: 18, HELPED: 19, LEFT: 20, MEDIC: 21, SICK: 22, PREY: 23, DARK: 24 };
export const MEM_NAME = ['', 'Ameaça', 'Abrigo conhecido', 'Lugar com comida', 'Onde estava a família', 'Caminho bloqueado', 'Ordem das autoridades', 'Área segura', 'Perdeu alguém', 'Barulho suspeito', 'Incêndio', 'Corpo na rua', 'Prédio invadido', 'Ninho', 'Veículo que dá para usar', 'Tropas', 'Ponto de embarque', 'Lugar com água', 'Gente correndo', 'Pessoa que ajudou', 'Pessoa que abandonou', 'Atendimento médico', 'Pessoa com sinais de doença', 'Presa', 'Região sem luz'];
// tempo (s) para a certeza cair a 37%: barulho some rápido, quem ajudou ou abandonou quase não se esquece
export const TAU = [1, 420, 2400, 2400, 700, 900, 900, 1800, 6000, 110, 260, 600, 900, 3000, 500, 320, 1200, 2400, 90, 9000, 9000, 3000, 900, 60, 400];
export const SRC = { NADA: 0, VIU: 1, OUVIU: 2, CONTARAM: 3, OFICIAL: 4, TELEFONE: 5, DEDUZIU: 6 };
export const SRC_NAME = ['', 'viu', 'ouviu', 'contaram', 'aviso oficial', 'por telefone', 'deduziu'];
const PERSON = new Set([MEM.PREY, MEM.FAMILY, MEM.HELPED, MEM.LEFT, MEM.SICK, MEM.LOSS]), PLACE = new Set([MEM.INVADED, MEM.NEST, MEM.CAR, MEM.BLOCK]); // lembranças que se referem a alguém ou a algo, não só a um ponto
// tipo de ordem oficial, guardado em mN: geral (sirene, abrigo) ou dirigida à pessoa para que saia da cidade
export const ORD = { GERAL: 1, SAIR: 2 };
export const REL = { NONE: 0, FAMILIA: 1, AMIGO: 2, VIZINHO: 3, COLEGA: 4, AJUDOU: 5, ABANDONOU: 6, AGREDIU: 7, GRUPO: 8 };
export const REL_NAME = ['', 'Família', 'Amizade', 'Vizinhança', 'Trabalho', 'Ajudou', 'Abandonou', 'Agrediu', 'Mesmo grupo'];
export const NMEM = 16, NREL = 8, NT = 40; // lembranças, relações e pontos de trajetória por pessoa
const F32 = ['x', 'y', 'z', 'vx', 'vy', 'hd', 'hp', 'mhp', 'hun', 'fat', 'soc', 'fun', 'fear', 'grief', 'inf', 'think', 'stT', 'seen', 'tx', 'ty', 'cd', 'cd2', 'burn', 'slow', 'stun', 'poison', 'conf', 'off', 'stuck', 'air', 'near', 'thi', 'sle', 'pain', 'str', 'sev', 'dt0', 'told', 'inf0', 'medT', 'chl'];
const I32 = ['inb', 'home', 'work', 'fam', 'lead', 'tgt', 'tb', 'sq', 'veh', 'ammo', 'shelter', 'mate', 'last', 'uid', 'sus', 'bk', 'lastN', 'ride', 'iso', 'nst', 'cb', 'tog', 'togU'];
const U8 = ['alive', 'sp', 'fac', 'st', 'step', 'alt', 'prof', 'arm', 'flags', 'kills', 'ini', 'cnt', 'gL', 'gM', 'rer', 'rp', 'age', 'why', 'qn', 'isk', 'med', 'cs', 'kn', 'trN'];
const MF = ['mX', 'mY', 'mW', 'mAt'], MI = ['mR', 'mB'], MU = ['mT', 'mS', 'mN'], RI = ['rI', 'rU'], RU = ['rK'], TR = ['trX', 'trY', 'trT'], NOG = 4;
// quantas posições cada campo ocupa por entidade (1 quando não aparece aqui)
export const SLOTS = { per: 12, nog: NOG, nogT: NOG, ...Object.fromEntries(TR.map(k => [k, NT])), ...Object.fromEntries([...MF, ...MI, ...MU].map(k => [k, NMEM])), ...Object.fromEntries([...RI, ...RU, 'rT'].map(k => [k, NREL])) };
export const SAVE_KEYS = [...F32, ...I32, ...U8, 'ac', 'eq', 'per', ...MU, ...MF, ...MI, ...RI, ...RU, 'rT', ...TR, 'nog', 'nogT'];
export class Agents {
  constructor(cap) {
    // todas as colunas são declaradas aqui, uma a uma: criadas só pelos laços abaixo, o objeto cairia no modo lento do motor (busca em tabela a cada leitura)
    this.x = this.y = this.z = this.vx = this.vy = this.hd = this.hp = this.mhp = this.hun = this.fat = this.soc = this.fun = this.fear = this.grief = this.inf = this.think = this.stT = this.seen = this.tx = this.ty = this.cd = this.cd2 = this.burn = this.slow = this.stun = this.poison = this.conf = this.off = this.stuck = this.air = this.near = this.thi = this.sle = this.pain = this.str = this.sev = this.dt0 = this.told = this.inf0 = this.medT = this.chl = null;
    this.inb = this.home = this.work = this.fam = this.lead = this.tgt = this.tb = this.sq = this.veh = this.ammo = this.shelter = this.mate = this.last = this.uid = this.sus = this.bk = this.lastN = this.ride = this.iso = this.nst = this.cb = this.tog = this.togU = null;
    this.alive = this.sp = this.fac = this.st = this.step = this.alt = this.prof = this.arm = this.flags = this.kills = this.ini = this.cnt = this.gL = this.gM = this.rer = this.rp = this.age = this.why = this.qn = this.isk = this.med = this.cs = this.kn = this.trN = null;
    this.mX = this.mY = this.mW = this.mAt = this.mR = this.mB = this.mT = this.mS = this.mN = this.rI = this.rU = this.rK = this.trX = this.trY = this.trT = this.rT = this.ac = this.eq = this.per = this.pl = this.cz = this.path = this.pi = this.free = this.nog = this.nogT = null;
    this.cap = cap; this.n = this.hi = 0; for (const k of F32) this[k] = new Float32Array(cap); for (const k of I32) this[k] = new Int32Array(cap).fill(-1); for (const k of U8) this[k] = new Uint8Array(cap);
    this.ride.fill(0); this.iso.fill(0); this.cb.fill(0); this.tog.fill(0); this.togU.fill(0); this.trX = new Int16Array(cap * NT); this.trY = new Int16Array(cap * NT); this.trT = new Uint16Array(cap * NT); this.ac = new Int16Array(cap).fill(-1); this.eq = new Int16Array(cap).fill(-1); this.per = new Uint8Array(cap * 12);
    for (const k of MU) this[k] = new Uint8Array(cap * NMEM); for (const k of MF) this[k] = new Float32Array(cap * NMEM); for (const k of MI) this[k] = new Int32Array(cap * NMEM).fill(-1);
    for (const k of RI) this[k] = new Int32Array(cap * NREL).fill(-1); this.rK = new Uint8Array(cap * NREL); this.rT = new Float32Array(cap * NREL);
    this.nog = new Int16Array(cap * NOG).fill(-1); this.nogT = new Float32Array(cap * NOG); // ações que acabaram de dar errado e até quando a pessoa evita repetir
    this.pl = new Array(cap).fill(null); this.cz = new Array(cap).fill(null); // plano em andamento e motivo pendente
    this.path = new Array(cap).fill(null); this.pi = new Int32Array(cap); this.free = []; for (let i = cap - 1; i >= 0; i--) this.free.push(i); this.n = 0; this.hi = 0;
  }
  bytes() { let b = 0; for (const k in this) if (ArrayBuffer.isView(this[k])) b += this[k].byteLength; return b; }
}
export class Population { // operações de vida, morte, transformação e ocupação de prédios
  initPop(cap) { this.gone = new Map(); this.A = new Agents(cap); this.occ = new Map(); this.hostB = new Set(); this.famM = new Map(); this.corpses = []; this.count = new Int32Array(SPECIES.length); this.facN = new Int32Array(6); }
  spawn(sp, x, y, o = {}) {
    const A = this.A, i = A.free.pop(); if (i === undefined) { this.stats.capHit++; return -1; } const s = SPECIES[sp], r = this.rng; A.n++; if (i >= A.hi) A.hi = i + 1;
    A.alive[i] = 1; A.sp[i] = sp; A.fac[i] = s.fac; A.x[i] = x; A.y[i] = y; A.z[i] = s.alt || 0; A.vx[i] = A.vy[i] = 0; A.hd[i] = r.next() * 6.28; A.mhp[i] = A.hp[i] = s.hp * r.range(.85, 1.15);
    for (const k of ['fear', 'grief', 'inf', 'burn', 'slow', 'stun', 'poison', 'conf', 'stuck', 'cd', 'cd2', 'seen', 'stT', 'near', 'thi', 'sle', 'pain', 'str', 'sev', 'dt0', 'gL', 'gM', 'rer', 'rp', 'age', 'why', 'bk', 'ride', 'qn', 'inf0', 'medT', 'chl', 'iso', 'isk', 'med', 'nst', 'cb', 'cs', 'kn', 'tog', 'togU', 'trN']) A[k][i] = 0; A.told[i] = A.seen[i] = -99; A.near[i] = 999; /* ainda não viu criatura nenhuma */ for (const k of ['inb', 'home', 'work', 'fam', 'lead', 'tgt', 'tb', 'sq', 'veh', 'ammo', 'shelter', 'mate', 'last', 'sus']) A[k][i] = -1; A.uid[i] = ++this.people; A.lastN[i] = this.noiseId; A.pl[i] = A.cz[i] = null;
    A.hun[i] = r.next() * .6; A.fat[i] = r.next() * .5; A.soc[i] = r.next() * .6; A.fun[i] = r.next() * .6; A.st[i] = s.grp === 'civil' ? ST.ROT : s.grp === 'unidade' ? ST.UNIT : ST.CRE; A.prof[i] = A.arm[i] = A.flags[i] = A.kills[i] = A.ini[i] = A.step[i] = A.alt[i] = A.cnt[i] = 0; A.ac[i] = -1; A.eq[i] = -1; A.path[i] = null; A.pi[i] = 0; A.think[i] = this.t + r.next() * 2; A.off[i] = (r.next() < .5 ? -1 : 1) * r.range(.8, 1.15);
    for (let k = 0; k < 12; k++) A.per[i * 12 + k] = clamp((r.next() + r.next() + r.next()) / 3 * 1.5 - .25, 0, 1) * 255; if (s.int) A.per[i * 12 + 2] = clamp(A.per[i * 12 + 2] * .5 + s.int * 127, 0, 255);
    A.mT.fill(0, i * NMEM, i * NMEM + NMEM); A.nog.fill(-1, i * NOG, i * NOG + NOG); A.nogT.fill(0, i * NOG, i * NOG + NOG); A.rK.fill(0, i * NREL, i * NREL + NREL); if (s.grp === 'civil') this.temper(i); A.air[i] = s.mv === MV.FLY ? 1 : 0; Object.entries(o).forEach(([k, v]) => { A[k][i] = v; }); this.count[sp]++; this.facN[A.fac[i]]++; return i;
  }
  // registro de quem morreu, se transformou ou saiu: nome e destino continuam consultáveis
  farewell(i, f, c = '', by = -1) { const A = this.A; if (A.age[i] > 0 || SPECIES[A.sp[i]].grp === 'civil') this.gone.set(A.uid[i], { n: nameOf(i, A.fam[i]), f, c, t: Math.round(this.t), x: Math.round(A.x[i]), y: Math.round(A.y[i]), a: A.age[i], p: A.prof[i], o: A.fam[i], ...this.lastFacts(i, f, by) }); if (this.favs.size) this.favGone(A.uid[i]); }
  release(i) { const A = this.A; if (!A.alive[i]) return; if (A.cs[i]) { this.cl.delete(i); this.fly.delete(i); } if (A.inb[i] >= 0) this.leave(i, true); if (A.veh[i] >= 0) this.veh.ejectDriver(i); if (A.ride[i]) this.offRide(i); A.alive[i] = 0; A.path[i] = null; A.free.push(i); A.n--; this.count[A.sp[i]]--; this.facN[A.fac[i]]--; const f = this.famM.get(A.fam[i]); if (f) { const k = f.indexOf(i); if (k >= 0) f.splice(k, 1); } if (A.sq[i] >= 0) { const q = this.squads.get(A.sq[i]); if (q) { const k = q.m.indexOf(i); if (k >= 0) q.m.splice(k, 1); } } }
  kill(i, cause = '', by = -1) {
    const A = this.A; if (!A.alive[i]) return; const s = SPECIES[A.sp[i]], x = A.x[i], y = A.y[i], fac = A.fac[i], inb = A.inb[i];
    if (by >= 0 && A.alive[by] && A.kills[by] < 255) A.kills[by]++; if (A.flags[i] & 128) this.dropBody(i);
    if (s.grp === 'civil') {
      this.stats.dead++; this.stats.causes[cause] = (this.stats.causes[cause] || 0) + 1; if (A.inf[i] > 0 && !s.immune) { this.turn(i); this.stats.dead--; this.stats.causes[cause]--; return; } this.farewell(i, 'morreu', cause, by); if (this.nests.length) this.nestKill(x, y);
      for (let k = i * NREL; k < i * NREL + NREL; k++) if (A.rK[k] && A.rT[k] > .3) { const j = A.rI[k]; if (A.alive[j] && A.uid[j] === A.rU[k] && A.fac[j] === 0 && (inb >= 0 ? A.inb[j] === inb : inb === -2 && A.ride[i] > 0 ? A.ride[j] === A.ride[i] : A.inb[j] === -1 && sqr(A.x[j] - x) + sqr(A.y[j] - y) < 1600)) this.mourn(j, A.uid[i], x, y); } // só fica sabendo quem estava perto; os outros descobrem depois
    } else if (s.grp === 'hostil') { this.noteKill(i, by, cause); this.stats.killed++; if (A.nst[i] > 0 && (by < 0 || A.fac[by] < 2)) this.nestTrail(i); if (A.cs[i]) this.fe.high++; this.stats.bySp[A.sp[i]] = (this.stats.bySp[A.sp[i]] || 0) + 1; this.gov.money += 1.5 + s.hp / 90; } else if (s.grp === 'unidade') this.stats.unitsLost++; else if (s.nest) { this.nestDied(i, cause, by); this.release(i); return; }
    if (inb < 0 && !(inb === -2 && A.ride[i] > 0)) { this.corpses.push({ x, y, t: this.t, sp: A.sp[i], uid: s.grp === 'civil' ? A.uid[i] : 0, z: A.cs[i] ? A.z[i] : 0 }); if (this.corpses.length > 700) this.corpses.shift(); this.ev({ t: 'morte', x, y, sp: A.sp[i], s: s.size }); if (s.size >= 4) this.booms.push([x, y, s.size * 1.5]); }
    this.release(i);
  }
  turn(i, sp) { // humano -> zumbi, preservando lugar, prédio e identidade da entidade
    this.outbreak(i); this.farewell(i, 'virou'); this.infAt(this.A.x[i], this.A.y[i], 0); const A = this.A, r = this.rng.next(), n = sp ?? (r < .62 ? SP.errante : r < .86 ? SP.corredor : r < .91 ? SP.gritador : r < .95 ? SP.bruto : r < .98 ? SP.espreitador : SP.trepador); if (A.veh[i] >= 0) this.veh.ejectDriver(i); if (A.ride[i] < 0) A.ride[i] = 0; this.count[A.sp[i]]--; this.facN[A.fac[i]]--; const f = this.famM.get(A.fam[i]); if (f) { const k = f.indexOf(i); if (k >= 0) f.splice(k, 1); }
    if (A.sq[i] >= 0) { const q = this.squads.get(A.sq[i]); if (q) q.m.splice(q.m.indexOf(i), 1); A.sq[i] = -1; }
    A.sp[i] = n; A.fac[i] = FAC.ZOMBIE; this.count[n]++; this.facN[FAC.ZOMBIE]++; A.st[i] = ST.CRE; A.pl[i] = A.cz[i] = null; A.rp[i] = 0; A.flags[i] = 0; A.age[i] = 0; A.mhp[i] = A.hp[i] = SPECIES[n].hp; A.inf[i] = A.inf0[i] = A.isk[i] = A.med[i] = A.iso[i] = A.medT[i] = 0; A.ac[i] = -1; A.path[i] = null; A.tgt[i] = -1; A.think[i] = this.t + 1.5; A.stun[i] = this.t + 1.2; A.lead[i] = -1; A.eq[i] = -1; A.arm[i] = 0; this.stats.turned++; this.lastTurn = this.t;
    if (A.inb[i] >= 0) this.hostB.add(A.inb[i]); if (A.ride[i] > 0) this.turnAboard(i); else this.ev({ t: 'virou', x: A.x[i], y: A.y[i] });
  }
  enter(i, b) { const A = this.A; if (A.inb[i] === b) return true; if (A.inb[i] >= 0) this.leave(i); let l = this.occ.get(b); if (!l) this.occ.set(b, l = []); if (l.length >= this.w.room(b) * (A.home[i] === b || A.work[i] === b ? 2 : 1) || this.w.bst[b] >= 2) return false; /* quem mora ou trabalha ali ainda se aperta para entrar */ l.push(i); A.inb[i] = b; A.vx[i] = A.vy[i] = 0; A.path[i] = null; if (A.cs[i]) { A.cs[i] = A.cb[i] = A.z[i] = 0; A.flags[i] &= ~64; } if (this.w.bdoorOk[b] > 0) { A.x[i] = this.w.bdx[b]; A.y[i] = this.w.bdy[b]; } if (A.fac[i] > 1) this.hostB.add(b); return true; }
  leave(i, quiet) { const A = this.A, b = A.inb[i]; if (b < 0) return; const l = this.occ.get(b); if (l) { const k = l.indexOf(i); if (k >= 0) { l[k] = l[l.length - 1]; l.pop(); } if (!l.length) { this.occ.delete(b); this.hostB.delete(b); if (this.w.bst[b] < 2) this.w.bbarr[b] = Math.min(this.w.bbarr[b], 20); } } A.inb[i] = -1; if (!quiet) { const o = this.w.wayOut(b); if (o) { A.x[i] = o.x; A.y[i] = o.y; } } }
  // certeza atual de uma lembrança: cai com o tempo, em ritmo que depende do assunto
  sure(k) { const A = this.A; return A.mT[k] ? A.mW[k] * mexp(-(this.t - A.mAt[k]) / TAU[A.mT[k]]) : 0; }
  // guarda uma informação. o = { s: fonte, by: quem contou, r: a quem/que se refere, n: quantidade, at: quando foi observada }. Devolve a posição, ou -1 se já sabia melhor
  remember(i, type, x, y, w, o = {}) {
    if (this.wy && this.wy.i === i) this.wy = null; /* lembrança nova: o caminho que tinha em mente precisa ser refeito */
    const A = this.A, s = i * NMEM, ref = o.r ?? -1, at = o.at ?? this.t, who = PERSON.has(type), what = PLACE.has(type), R = type === MEM.THREAT || type === MEM.NOISE || type === MEM.RUN ? 2500 : 900; let k = -1, lo = 9, hit = 0;
    for (let j = s; j < s + NMEM; j++) { const T = A.mT[j]; if (T === type && (who || what && ref >= 0 && A.mR[j] >= 0 ? A.mR[j] === ref : sqr(A.mX[j] - x) + sqr(A.mY[j] - y) < R)) { k = j; hit = 1; break; } const v = T ? this.sure(j) * (T === type ? .8 : 1) * (T === MEM.LOSS || T === MEM.HELPED || T === MEM.LEFT ? 1.5 : 1) : -1; if (v < lo) { lo = v; k = j; } }
    if (hit && at < A.mAt[k] - 1 && this.sure(k) >= w * mexp(-(this.t - at) / TAU[type])) return -1; if (!hit && lo > w * 1.6) return -1;
    A.mT[k] = type; A.mX[k] = x; A.mY[k] = y; A.mW[k] = hit ? Math.min(1, Math.max(w, this.sure(k) * .5 + w * .7)) : w; A.mAt[k] = at; A.mR[k] = ref; A.mS[k] = o.s ?? SRC.VIU; A.mB[k] = o.by ?? -1; A.mN[k] = Math.min(255, o.n ?? 1); if (w > .34 && A.fac[i] === 0) this.heard(i, type, x, y, A.mS[k] === SRC.VIU); return k;
  }
  recall(i, type, min = .08) { const A = this.A, s = i * NMEM; let b = -1, bw = min; for (let j = s; j < s + NMEM; j++) if (A.mT[j] === type) { const v = this.sure(j); if (v > bw) { bw = v; b = j; } } return b; }
  forget(k) { this.A.mT[k] = 0; }
  // ---------- relações: confiança de -1 a 1 ----------
  relOf(i, j) { const A = this.A; if (j < 0 || !A.alive[j]) return -1; for (let k = i * NREL; k < i * NREL + NREL; k++) if (A.rK[k] && A.rI[k] === j && A.rU[k] === A.uid[j]) return k; return -1; }
  trust(i, j) { const k = this.relOf(i, j); return k >= 0 ? this.A.rT[k] : .18 + .22 * this.A.per[i * 12 + 5] / 255; } // desconhecidos: depende de quanto a pessoa é sociável
  bond(i, j, kind, v, set = 0) { // cria ou ajusta a relação; sem espaço, esquece o conhecido menos importante
    if (i === j || j < 0) return; const A = this.A; let k = this.relOf(i, j); if (k < 0) { let lo = 9; for (let q = i * NREL; q < i * NREL + NREL; q++) { const gone = !A.rK[q] || !A.alive[A.rI[q]] || A.rU[q] !== A.uid[A.rI[q]], s = A.rK[q] === REL.FAMILIA ? 8 : gone ? -1 : Math.abs(A.rT[q]); /* parente que saiu da cidade ou de quem não se tem notícia não é esquecido para dar lugar a um conhecido */ if (s < lo) { lo = s; k = q; } } if (lo > Math.abs(v) + .3) return; A.rI[k] = j; A.rU[k] = A.uid[j]; A.rK[k] = kind; A.rT[k] = set ? v : clamp(.25 + v, -1, 1); return; }
    A.rT[k] = set ? v : clamp(A.rT[k] + v, -1, 1); if (kind > REL.COLEGA && A.rK[k] !== REL.FAMILIA) A.rK[k] = kind;
  }
  // temperamento: metade das pessoas tem um traço dominante bem marcado, o que as faz decidir de forma diferente
  temper(i) {
    const A = this.A, p = i * 12, r = this.rng, up = (k, v) => { A.per[p + k] = clamp(A.per[p + k] + v * 255, 6, 250); }, T = TEMPER[r.next() < .62 ? r.int(TEMPER.length) : -1]; if (T) for (const [k, v] of T[1]) up(k, v * r.range(.75, 1.15));
    A.thi[i] = r.next() * .5; A.sle[i] = r.next() * .5; A.str[i] = r.next() * .15; A.sus[i] = -1;
  }
}
// traços: 0 coragem, 1 medo, 2 inteligência, 3 curiosidade, 4 agressividade, 5 sociabilidade, 6 lealdade, 7 sobrevivência, 8 liderança, 9 adaptação, 10 altruísmo, 11 experiência
export const TEMPER = [
  ['Coragem', [[0, .38], [1, -.34], [7, -.1]]], ['Medo', [[1, .4], [0, -.34], [7, .16]]], ['Inteligência', [[2, .34], [9, .22], [3, .12]]], ['Altruísmo', [[10, .42], [6, .2], [4, -.16]]], ['Egoísmo', [[10, -.38], [6, -.3], [7, .3], [5, -.12]]],
  ['Liderança', [[8, .44], [5, .2], [0, .12]]], ['Agressividade', [[4, .44], [10, -.2], [0, .16]]], ['Curiosidade', [[3, .42], [1, -.12]]], ['Cautela', [[7, .36], [3, -.2], [2, .12]]], ['Apego à família', [[6, .42], [10, .1]]], ['Isolamento', [[5, -.38], [8, -.24]]], ['Improviso', [[9, .42], [11, .16]]],
];
// descreve a personalidade pelos traços reais, do mais marcante ao menos
export function persona(A, i) { const p = k => A.per[i * 12 + k] / 255, L = [['Coragem', p(0) - p(1) * .5], ['Medo', p(1) - p(0) * .5], ['Inteligência', p(2) - .22], ['Altruísmo', p(10) - .12], ['Egoísmo', .62 - p(10) * .7 - p(6) * .5 + p(7) * .4], ['Liderança', p(8) - .1], ['Agressividade', p(4) - .08], ['Curiosidade', p(3) - .12], ['Cautela', p(7) - .14 + p(1) * .1 - p(3) * .15], ['Apego à família', p(6) - .13], ['Isolamento', .72 - p(5) - p(8) * .2], ['Improviso', p(9) - .16]].sort((a, b) => b[1] - a[1]); return L.filter((q, k) => q[1] > .5 || !k).slice(0, 3).map(q => q[0]); }
export const lifeAge = (prof, h) => prof === 7 ? 6 + h * 17 | 0 : prof === 9 ? 63 + h * 25 | 0 : 20 + h * 42 | 0;
const FN = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabriela', 'Hugo', 'Inês', 'João', 'Karina', 'Lucas', 'Marina', 'Nilo', 'Olívia', 'Pedro', 'Quésia', 'Rafael', 'Sofia', 'Tiago', 'Úrsula', 'Vítor', 'Wanda', 'Xande', 'Yara', 'Zeca', 'Akira', 'Chloé', 'Emma', 'Noah', 'Mei', 'Omar', 'Sven', 'Lara', 'Otto', 'Nina', 'Alice', 'Bento', 'Cecília', 'Danilo', 'Estela', 'Felipe', 'Glória', 'Heitor', 'Iara', 'Jorge', 'Kauã', 'Letícia', 'Miguel', 'Noemi', 'Osvaldo', 'Priscila', 'Renan', 'Sílvia', 'Tomás', 'Valéria', 'Walter', 'Yuri', 'Zilda', 'Amir', 'Beatriz', 'Caio', 'Dalva', 'Ícaro', 'Joana', 'Leandro', 'Mirela', 'Rute'];
const LN = ['Almeida', 'Barros', 'Costa', 'Dias', 'Esteves', 'Farias', 'Gomes', 'Haas', 'Ito', 'Jordão', 'Klein', 'Lopes', 'Moura', 'Nunes', 'Ortiz', 'Prado', 'Queiroz', 'Rocha', 'Silva', 'Tanaka', 'Uchoa', 'Vieira', 'Weber', 'Ximenes', 'Yamada', 'Zanetti', 'Rossi', 'Dubois', 'Smith', 'Novak'];
// membros da mesma família nunca têm o mesmo primeiro nome (os índices são vizinhos)
export const nameOf = (i, fam) => FN[((h01((fam < 0 ? i * 3 : fam) * 31 + 7) * FN.length | 0) + i * 7) % FN.length] + ' ' + LN[h01((fam < 0 ? i : fam) * 17 + 3) * LN.length | 0];
