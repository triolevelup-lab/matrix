// Quem está ao volante: olha a rua, considera as notícias que recebe e escolhe o caminho pelo que sabe, não pelo que o jogo sabe.
// Ao descobrir perigo adiante procura outro caminho. Se não houver, desiste do destino, dá meia-volta e vai para onde acredita estar a salvo.
// Só acelera por cima do perigo quando já não tem outra saída.
import { MEM, NMEM } from './agents.js';
import { SPECIES } from './species.js';
import { EXTRA_LIFE, EXTRA_CAUSE } from './explain.js';
import { ROAD_W } from './world.js';
import { hyp, clamp, h01 } from './util.js';
import { sqr } from './num.js';
const WATCH = new Set([MEM.THREAT, MEM.INVADED, MEM.NEST, MEM.FIRE, MEM.BLOCK]);
EXTRA_LIFE.desviou = (a, at) => (a ? 'Desistiu do destino e deu meia-volta de carro por causa do perigo' : 'Mudou de caminho de carro para não passar pelo perigo') + at;
EXTRA_CAUSE.desviou = () => 'Desistiu de seguir de carro por causa do perigo no caminho';
export class Driving {
  // resumo do que a pessoa sabe sobre perigos e ruas fechadas: muda quando chega notícia nova ou o perigo muda de lugar
  alarmKey(i) { const A = this.A; let h = 1; for (let k = i * NMEM; k < i * NMEM + NMEM; k++) if (WATCH.has(A.mT[k]) && A.mW[k] > .12) h = (h + (A.mT[k] + 1) * 7919 + Math.round(A.mX[k] / 30) * 104729 + Math.round(A.mY[k] / 30) * 1299709) % 2147483647; return h; }
  // o que falta de um caminho, pelo que a pessoa sabe: metros, pior perigo adiante, custo total e perigo no fim dele
  roadLeft(x, y, p, k, mk, lim) {
    let L = 0, q = 0, worst = 0, n = 0, px = x, py = y; const r0 = this.riskAt(x, y); for (; k < p.length; k += 2) {
      const dx = p[k] - px, dy = p[k + 1] - py, d = hyp(dx, dy), m = n < 150 ? Math.max(1, Math.ceil(d / 14)) : 0; for (let z = 1; z <= m; z++) { n++; const r = this.riskAt(px + dx * z / m, py + dy * z / m); q += r * d / m; if (r > worst && (r > r0 + .04 || L + d * z / m > 60)) worst = r; } /* deixar para trás o perigo que está aqui não conta como ir ao encontro dele */ L += d; px = p[k]; py = p[k + 1];
    }
    const end = this.riskAt(px, py); return { L, r: worst, end, c: L + mk * q + 3000 * sqr(Math.max(0, worst - lim)) + 900 * Math.max(0, end - lim * .7) };
  }
  // caminho novo a partir do meio da rua: sai por uma das pontas da quadra em que o carro está, conforme a distância e o perigo de cada lado
  wayFrom(v, goal, mk, rear) { // rear: a rua está fechada à frente, só dá para sair por onde veio
    const V = this.veh, w = this.w, x = V.x[v], y = V.y[v], P = V.path[v], e = P && P.ed && P.ed.length ? P.ed[Math.min(P.ed.length - 1, V.pi[v] >> 1)] : -1; let src; if (e >= 0) {
      const q = w.along(e, x, y), side = (d, z) => { let r = 0; for (let k = 12; k < d && k < 160; k += 14) { const c = w.at(e, q.s + (z ? k : -k)); r = Math.max(r, this.riskAt(c[0], c[1])); } return r; }; src = [w.eA[e], q.s, side(q.s, 0), w.eB[e], q.L - q.s, side(q.L - q.s, 1)]; if (rear) { let k = V.pi[v]; const m = Math.min(P.length - 2, k + 2), a = w.along(e, P[k], P[k + 1]).s, fwd = Math.abs(a - q.s) > 2 ? a > q.s : P.ed[m >> 1] === e ? w.along(e, P[m], P[m + 1]).s > q.s : q.s > q.L / 2; src = fwd ? src.slice(0, 3) : src.slice(3); }
    } else { const a = this.startNode(v); if (a < 0) return null; src = [a, 0, 0]; }
    const R = this.nav.drive(src, goal, mk); if (!R) return null; let r = R, n = R.src; if (e < 0) { const o = V.lay(n, r); o.k = 0; return o.length > 3 ? o : null; }
    if (r.length && r[0] === e) { n = n === w.eA[e] ? w.eB[e] : w.eA[e]; r = r.slice(1); } /* voltaria por esta mesma rua: basta sair pela outra ponta */ const o = V.lay(n === w.eA[e] ? w.eB[e] : w.eA[e], [e, ...r]); let b = 0, bd = 1e12;
    for (let j = 0; j + 3 < o.length && o.ed[(j >> 1) + 1] === e; j += 2) { const ax = o[j], ay = o[j + 1], dx = o[j + 2] - ax, dy = o[j + 3] - ay, l = dx * dx + dy * dy || 1, z = clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1), d = sqr(ax + dx * z - x) + sqr(ay + dy * z - y); if (d < bd) { bd = d; b = j + 2; } } /* o trecho da quadra que já ficou para trás não entra */ o.k = b; return o.length - b > 1 ? o : null;
  }
  // parado há tempo demais: contorna o obstáculo ou aprende que ali está fechado para carros e volta por outro caminho.
  // devolve 1 se achou como seguir, 2 se vai esperar mais um pouco e 0 se desiste do carro
  jammed(v, i, why, ox, oy) {
    if (this.pathBudget <= 0) return 2; this.pathBudget--; const V = this.veh, A = this.A, w = this.w, x = V.x[v], y = V.y[v], P = V.path[v], k = V.pi[v], z = k >> 1, n = V.stk[v] = Math.min(9, V.stk[v] + 1), p = i * 12, mk = 5 + 9 * A.per[p + 1] / 255; if (why === 2) {
      if (n < 3 && V.dodge(v, k)) return 1; for (const f of new Set([P.ed[Math.min(z, P.ed.length - 1)], P.ed[Math.min(z + 1, P.ed.length - 1)]])) if (f >= 0 && w.along(f, ox, oy).d < ROAD_W[w.eC[f]] / 2 + 1) this.remember(i, MEM.BLOCK, ox, oy, 1, { r: f, n: 5 });
    }
    this.mindMap(i, 1); const q = this.wayFrom(v, V.end[v], mk, 1), a = q && this.roadLeft(x, y, q, q.k, mk, .4), b = this.roadLeft(x, y, P, k, mk, .4); if (a && (why === 2 || a.c < b.c + 100 + 80 * n)) { V.path[v] = q; V.pi[v] = q.k; V.bk[v] = -1; V.sig[v] = this.alarmKey(i); this.stats.rerouted = (this.stats.rerouted || 0) + 1; return 1; } return why === 2 && n > 2 || n > 5 ? 0 : 2;
  }
  // para onde ir quando o destino deixou de valer a pena: casa, se for segura; senão um lugar por perto, longe do perigo
  refuges(v, i) {
    const V = this.veh, A = this.A, w = this.w, x = V.x[v], y = V.y[v], L = [], h = A.home[i], g = V.end[v]; if (V.panic[v] === 2) { let b = -1, bd = 1e12; for (const q of this.exits) { const n = V.carNode(q.x, q.y, 120); if (n < 0 || n === g || w.carComp[n] !== w.carMain) continue; const d = hyp(w.nx[n] - x, w.ny[n] - y) + 4000 * this.riskAt(w.nx[n], w.ny[n]); if (d < bd) { bd = d; b = n; } } if (b >= 0) L.push([b, 0, 1]); }
    if (h >= 0 && w.door(h) && w.bst[h] < 1) { const n = V.carNode(w.bdx[h], w.bdy[h], 260); if (n >= 0 && n !== g) L.push([n, 200, 0]); }
    let b = -1, bs = 1e12; w.near(w.nhash, x, y, 520, n => { if (w.carComp[n] !== w.carMain || n === g) return; const d = hyp(w.nx[n] - x, w.ny[n] - y); if (d < 90 || d > 520) return; const r = this.riskAt(w.nx[n], w.ny[n]); let far = 400; for (let k = 0, o = 0; k < this.dn; k++, o += 4) far = Math.min(far, hyp(this.D[o] - w.nx[n], this.D[o + 1] - w.ny[n])); const s = r * 1500 + Math.abs(d - 300) * .3 - far; if (s < bs) { bs = s; b = n; } }); if (b >= 0) L.push([b, 420, 0]); return L;
  }
  // o que a ficha mostra de quem dirige e mudou de ideia no caminho
  wheelText(v, i, o) {
    const V = this.veh; if (V.drv[v] !== i || V.st[v] !== 1) return; if (V.turn[v]) { o.goal = 'Afastar-se do perigo'; o.act = 'Dando meia-volta de carro'; o.next = 'Repensar o que fazer quando parar'; o.why = 'Percebeu perigo no caminho que seguia'; o.reason = 'Nenhum caminho que conhece até o destino evita o perigo.'; } else if (V.said[v] > this.t) { o.act = 'Dirigindo por outro caminho'; o.why = o.why || 'Percebeu perigo no caminho que seguia'; }
  }
  // a cada meio segundo com criaturas por perto; longe delas, a cada 4 s, para pesar as notícias novas
  atWheel(v, i, hot) {
    const V = this.veh, A = this.A, t = this.t, x = V.x[v], y = V.y[v], p = i * 12; let see = 0; if (A.fac[i] !== 0) return; if (hot) { A.hd[i] = V.hd[v]; const R = SPECIES[A.sp[i]].sight * this.eyes(x, y, i), H = this.lookHostiles(i, R); if (H.j >= 0) { see = 1; this.spot(i, H, R); if (H.d < 38 && A.fear[i] > .25 && !V.panic[v]) V.panic[v] = 1; } } if (V.panic[v] === 1 && A.seen[i] < t - 15) V.panic[v] = 0; /* passou o susto */
    if (!see && A.seen[i] < t - 4 && this.toReport(i) >= 0 && this.phoneOk(i) && this.policeUp() && h01(A.uid[i] * 17 + 3) < .25 + .4 * A.per[p + 10] / 255 + .25 * this.gov.approval) this.callPolice(i); /* já se afastou: avisa a polícia pelo viva-voz, sem esperar estacionar */
    const key = this.alarmKey(i), news = key !== V.sig[v]; if (!news && !(see && V.nxt[v] <= t) || this.pathBudget <= 0) return; V.sig[v] = key; V.nxt[v] = t + 2.5; const P = V.path[v]; if (!P || V.pi[v] >= P.length) return; this.mindMap(i, 1); if (!this.dn && !this.bn) return;
    const bold = A.per[p] / 255, shy = A.per[p + 1] / 255, mk = 5 + 9 * shy, lim = clamp(.24 + .34 * bold - .14 * shy, .1, .55), now = this.roadLeft(x, y, P, V.pi[v], mk, lim); if (now.r < lim && now.end < lim) return; this.pathBudget--; let best = null, bc = now.c * .93 - 12, end = V.end[v], back = 0, out = 0;
    if (now.end < lim) { const q = this.wayFrom(v, end, mk), a = q && this.roadLeft(x, y, q, q.k, mk, lim); if (a && a.c < bc) { best = q; bc = a.c; if (a.r >= lim) back = 1; } else back = 1; } else back = 1;
    if (back) { back = 0; for (const [n, give, ex] of this.refuges(v, i)) { if (this.riskAt(this.w.nx[n], this.w.ny[n]) >= lim * .8) continue; const q = this.wayFrom(v, n, mk), a = q && this.roadLeft(x, y, q, q.k, mk, lim); if (a && a.c + give < bc) { best = q; bc = a.c + give; end = n; back = 1; out = ex; } } }
    if (!best) { if (see && this.vh.d < 45 && !V.panic[v]) V.panic[v] = 1; return; } /* sem outro jeito, acelera e passa */
    V.path[v] = best; V.pi[v] = best.k; V.wait[v] = 0; V.bk[v] = -1; if (back) { V.end[v] = end; V.turn[v] = out ? 0 : 1; this.stats.uturns = (this.stats.uturns || 0) + 1; } else this.stats.detours = (this.stats.detours || 0) + 1; if (t > V.said[v]) { V.said[v] = t + 60; this.life(i, 'desviou', x, y, back); }
  }
}
