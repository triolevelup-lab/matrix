// Armazenamento das entidades (estrutura de arrays): barato para dezenas de milhares e fácil de salvar.
import { SPECIES, SP, MV, FAC } from './species.js';
import { h01, clamp } from './util.js';
export const ST = { ROT: 0, ALERT: 1, PANIC: 2, SHELT: 3, EVAC: 4, INJ: 5, INF: 6, UNIT: 7, CRE: 8 };
export const ST_NAME = ['Rotina', 'Alerta', 'Pânico', 'Abrigado', 'Evacuando', 'Ferido', 'Infectado', 'Em serviço', 'Criatura'];
export const PROF = ['Sem ocupação', 'Comércio', 'Escritório', 'Indústria', 'Motorista', 'Saúde', 'Professor', 'Estudante', 'Autônomo', 'Aposentado'];
export const MEM = { NONE: 0, THREAT: 1, SHELTER: 2, FOOD: 3, FAMILY: 4, BLOCK: 5, ORDER: 6, SAFE: 7, LOSS: 8 };
export const MEM_NAME = ['', 'Viu ameaça', 'Abrigo conhecido', 'Lugar com comida', 'Onde estava a família', 'Caminho bloqueado', 'Ordem recebida', 'Área segura', 'Perdeu alguém'];
export const NMEM = 8;
const F32 = ['x', 'y', 'z', 'vx', 'vy', 'hd', 'hp', 'mhp', 'hun', 'fat', 'soc', 'fun', 'fear', 'grief', 'inf', 'think', 'stT', 'seen', 'tx', 'ty', 'cd', 'cd2', 'burn', 'slow', 'stun', 'poison', 'conf', 'off', 'stuck', 'air', 'near'];
const I32 = ['inb', 'home', 'work', 'fam', 'lead', 'tgt', 'tb', 'sq', 'veh', 'ammo', 'shelter', 'mate', 'last'];
const U8 = ['alive', 'sp', 'fac', 'st', 'step', 'alt', 'prof', 'arm', 'flags', 'kills', 'ini', 'cnt'];
export const SAVE_KEYS = [...F32, ...I32, ...U8, 'ac', 'eq', 'per', 'mT', 'mX', 'mY', 'mW', 'mAt'];
export class Agents {
  constructor(cap) {
    this.cap = cap; for (const k of F32) this[k] = new Float32Array(cap); for (const k of I32) this[k] = new Int32Array(cap).fill(-1); for (const k of U8) this[k] = new Uint8Array(cap);
    this.ac = new Int16Array(cap).fill(-1); this.eq = new Int16Array(cap).fill(-1); this.per = new Uint8Array(cap * 12);
    this.mT = new Uint8Array(cap * NMEM); this.mX = new Float32Array(cap * NMEM); this.mY = new Float32Array(cap * NMEM); this.mW = new Float32Array(cap * NMEM); this.mAt = new Float32Array(cap * NMEM);
    this.path = new Array(cap).fill(null); this.pi = new Int32Array(cap); this.free = []; for (let i = cap - 1; i >= 0; i--) this.free.push(i); this.n = 0; this.hi = 0;
  }
  bytes() { let b = 0; for (const k in this) if (ArrayBuffer.isView(this[k])) b += this[k].byteLength; return b; }
}
export class Population { // operações de vida, morte, transformação e ocupação de prédios
  initPop(cap) { this.A = new Agents(cap); this.occ = new Map(); this.hostB = new Set(); this.famM = new Map(); this.corpses = []; this.count = new Int32Array(SPECIES.length); this.facN = new Int32Array(6); }
  spawn(sp, x, y, o = {}) {
    const A = this.A, i = A.free.pop(); if (i === undefined) { this.stats.capHit++; return -1; } const s = SPECIES[sp], r = this.rng; A.n++; if (i >= A.hi) A.hi = i + 1;
    A.alive[i] = 1; A.sp[i] = sp; A.fac[i] = s.fac; A.x[i] = x; A.y[i] = y; A.z[i] = s.alt || 0; A.vx[i] = A.vy[i] = 0; A.hd[i] = r.next() * 6.28; A.mhp[i] = A.hp[i] = s.hp * r.range(.85, 1.15);
    for (const k of ['fear', 'grief', 'inf', 'burn', 'slow', 'stun', 'poison', 'conf', 'stuck', 'cd', 'cd2', 'seen', 'stT', 'near']) A[k][i] = 0; for (const k of ['inb', 'home', 'work', 'fam', 'lead', 'tgt', 'tb', 'sq', 'veh', 'ammo', 'shelter', 'mate', 'last']) A[k][i] = -1;
    A.hun[i] = r.next() * .6; A.fat[i] = r.next() * .5; A.soc[i] = r.next() * .6; A.fun[i] = r.next() * .6; A.st[i] = s.grp === 'civil' ? ST.ROT : s.grp === 'unidade' ? ST.UNIT : ST.CRE; A.prof[i] = A.arm[i] = A.flags[i] = A.kills[i] = A.ini[i] = A.step[i] = A.alt[i] = A.cnt[i] = 0; A.ac[i] = -1; A.eq[i] = -1; A.path[i] = null; A.pi[i] = 0; A.think[i] = this.t + r.next() * 2; A.off[i] = (r.next() < .5 ? -1 : 1) * r.range(.8, 1.15);
    for (let k = 0; k < 12; k++) A.per[i * 12 + k] = clamp((r.next() + r.next() + r.next()) / 3 * 1.5 - .25, 0, 1) * 255; if (s.int) A.per[i * 12 + 2] = clamp(A.per[i * 12 + 2] * .5 + s.int * 127, 0, 255);
    A.mT.fill(0, i * NMEM, i * NMEM + NMEM); A.air[i] = s.mv === MV.FLY ? 1 : 0; Object.entries(o).forEach(([k, v]) => { A[k][i] = v; }); this.count[sp]++; this.facN[A.fac[i]]++; return i;
  }
  release(i) { const A = this.A; if (!A.alive[i]) return; if (A.inb[i] >= 0) this.leave(i, true); if (A.veh[i] >= 0) this.veh.ejectDriver(i); A.alive[i] = 0; A.path[i] = null; A.free.push(i); A.n--; this.count[A.sp[i]]--; this.facN[A.fac[i]]--; const f = this.famM.get(A.fam[i]); if (f) { const k = f.indexOf(i); if (k >= 0) f.splice(k, 1); } if (A.sq[i] >= 0) { const q = this.squads.get(A.sq[i]); if (q) { const k = q.m.indexOf(i); if (k >= 0) q.m.splice(k, 1); } } }
  kill(i, cause = '', by = -1) {
    const A = this.A; if (!A.alive[i]) return; const s = SPECIES[A.sp[i]], x = A.x[i], y = A.y[i], fac = A.fac[i], inb = A.inb[i];
    if (by >= 0 && A.alive[by] && A.kills[by] < 255) A.kills[by]++;
    if (s.grp === 'civil') {
      this.stats.dead++; this.stats.causes[cause] = (this.stats.causes[cause] || 0) + 1; if (A.inf[i] > 0 && !s.immune) { this.turn(i); this.stats.dead--; this.stats.causes[cause]--; return; }
      const f = this.famM.get(A.fam[i]); if (f) for (const j of f) if (j !== i) { A.grief[j] = 1; this.remember(j, MEM.LOSS, x, y, 1); }
    } else if (s.grp === 'hostil') { this.stats.killed++; this.stats.bySp[A.sp[i]] = (this.stats.bySp[A.sp[i]] || 0) + 1; this.gov.money += 1.5 + s.hp / 90; } else if (s.grp === 'unidade') this.stats.unitsLost++;
    if (inb < 0) { this.corpses.push({ x, y, t: this.t, sp: A.sp[i] }); if (this.corpses.length > 700) this.corpses.shift(); this.ev({ t: 'morte', x, y, sp: A.sp[i], s: s.size }); if (s.size >= 4) this.explode(x, y, s.size * 1.5, 40, 'explosivo', { quiet: 1 }); }
    this.release(i);
  }
  turn(i, sp) { // humano -> zumbi, preservando lugar, prédio e identidade da entidade
    const A = this.A, r = this.rng.next(), n = sp ?? (r < .62 ? SP.errante : r < .87 ? SP.corredor : r < .92 ? SP.gritador : r < .965 ? SP.bruto : SP.espreitador); if (A.veh[i] >= 0) this.veh.ejectDriver(i); this.count[A.sp[i]]--; this.facN[A.fac[i]]--; const f = this.famM.get(A.fam[i]); if (f) { const k = f.indexOf(i); if (k >= 0) f.splice(k, 1); }
    if (A.sq[i] >= 0) { const q = this.squads.get(A.sq[i]); if (q) q.m.splice(q.m.indexOf(i), 1); A.sq[i] = -1; }
    A.sp[i] = n; A.fac[i] = FAC.ZOMBIE; this.count[n]++; this.facN[FAC.ZOMBIE]++; A.st[i] = ST.CRE; A.mhp[i] = A.hp[i] = SPECIES[n].hp; A.inf[i] = 0; A.ac[i] = -1; A.path[i] = null; A.tgt[i] = -1; A.think[i] = this.t + 1.5; A.stun[i] = this.t + 1.2; A.lead[i] = -1; A.eq[i] = -1; A.arm[i] = 0; this.stats.turned++; this.lastTurn = this.t;
    if (A.inb[i] >= 0) this.hostB.add(A.inb[i]); this.ev({ t: 'virou', x: A.x[i], y: A.y[i] });
  }
  enter(i, b) { const A = this.A; if (A.inb[i] === b) return true; if (A.inb[i] >= 0) this.leave(i); let l = this.occ.get(b); if (!l) this.occ.set(b, l = []); if (l.length >= this.w.bcap[b] || this.w.bst[b] >= 2) return false; l.push(i); A.inb[i] = b; A.vx[i] = A.vy[i] = 0; A.path[i] = null; if (this.w.bdoorOk[b] > 0) { A.x[i] = this.w.bdx[b]; A.y[i] = this.w.bdy[b]; } if (A.fac[i] > 1) this.hostB.add(b); return true; }
  leave(i, quiet) { const A = this.A, b = A.inb[i]; if (b < 0) return; const l = this.occ.get(b); if (l) { const k = l.indexOf(i); if (k >= 0) { l[k] = l[l.length - 1]; l.pop(); } if (!l.length) { this.occ.delete(b); this.hostB.delete(b); if (this.w.bst[b] < 2) this.w.bbarr[b] = Math.min(this.w.bbarr[b], 20); } } A.inb[i] = -1; if (!quiet) { A.x[i] = this.w.bdx[b] || A.x[i]; A.y[i] = this.w.bdy[b] || A.y[i]; } }
  remember(i, type, x, y, w) { // memória compacta: substitui lembrança parecida ou a mais fraca
    const A = this.A, s = i * NMEM; let k = -1, lo = 9; for (let j = s; j < s + NMEM; j++) { if (A.mT[j] === type && (A.mX[j] - x) ** 2 + (A.mY[j] - y) ** 2 < 2500) { k = j; break; } const v = A.mT[j] ? A.mW[j] * Math.exp(-(this.t - A.mAt[j]) / 900) : -1; if (v < lo) { lo = v; k = j; } } A.mT[k] = type; A.mX[k] = x; A.mY[k] = y; A.mW[k] = w; A.mAt[k] = this.t;
  }
  recall(i, type) { const A = this.A, s = i * NMEM; let b = -1, bw = .08; for (let j = s; j < s + NMEM; j++) if (A.mT[j] === type) { const v = A.mW[j] * Math.exp(-(this.t - A.mAt[j]) / 900); if (v > bw) { bw = v; b = j; } } return b; }
  shareMem(i, j) { const A = this.A; let n = 0; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if (A.mT[k] === MEM.THREAT || A.mT[k] === MEM.SHELTER || A.mT[k] === MEM.ORDER || A.mT[k] === MEM.SAFE) { this.remember(j, A.mT[k], A.mX[k], A.mY[k], A.mW[k] * .8); n++; } return n; }
}
const FN = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabriela', 'Hugo', 'Inês', 'João', 'Karina', 'Lucas', 'Marina', 'Nilo', 'Olívia', 'Pedro', 'Quésia', 'Rafael', 'Sofia', 'Tiago', 'Úrsula', 'Vítor', 'Wanda', 'Xande', 'Yara', 'Zeca', 'Akira', 'Chloé', 'Emma', 'Noah', 'Mei', 'Omar', 'Sven', 'Lara', 'Otto', 'Nina'];
const LN = ['Almeida', 'Barros', 'Costa', 'Dias', 'Esteves', 'Farias', 'Gomes', 'Haas', 'Ito', 'Jordão', 'Klein', 'Lopes', 'Moura', 'Nunes', 'Ortiz', 'Prado', 'Queiroz', 'Rocha', 'Silva', 'Tanaka', 'Uchoa', 'Vieira', 'Weber', 'Ximenes', 'Yamada', 'Zanetti', 'Rossi', 'Dubois', 'Smith', 'Novak'];
export const nameOf = (i, fam) => FN[h01(i * 31 + 7) * FN.length | 0] + ' ' + LN[h01((fam < 0 ? i : fam) * 17 + 3) * LN.length | 0];
