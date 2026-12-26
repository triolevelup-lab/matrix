// Clima: estado próprio, que muda sozinho conforme o lugar, o mês e a hora, com sorteios separados dos da cidade.
// Nada do que o jogador faz decide o tempo; a chuva artificial só acrescenta água ao que já existe. Todo efeito sai dos números daqui.
import { RNG, clamp, hashStr, hyp } from './util.js';
import { SPECIES, MV } from './species.js';
import { EXTRA_CAUSE } from './explain.js';
import { macos, mcos, mexp, mpow, msin, mtan, sqr } from './num.js';
// nuvens, água caindo, neblina, vento, trovoada, duração mínima e máxima (s = minutos do jogo)
const RG = {
  limpo: [.06, 0, 0, .18, 0, 140, 420], parcial: [.42, 0, 0, .26, 0, 110, 330], nublado: [.86, 0, .03, .28, 0, 90, 280], garoa: [.9, .22, .1, .22, 0, 60, 200], chuva: [.95, .5, .08, .38, .04, 80, 250],
  forte: [1, .84, .12, .56, .2, 40, 130], tempestade: [1, .96, .1, .86, 1, 45, 140], neblina: [.5, 0, .88, .06, 0, 90, 270], ventania: [.5, 0, 0, .82, 0, 70, 200],
};
export const WEATHERS = Object.keys(RG);
export const W_NAME = { limpo: 'Céu limpo', parcial: 'Parcialmente nublado', nublado: 'Nublado', garoa: 'Garoa', chuva: 'Chuva', forte: 'Chuva forte', tempestade: 'Tempestade', neblina: 'Neblina', ventania: 'Ventania' };
const SNOW = { garoa: 'Neve fraca', chuva: 'Neve', forte: 'Neve forte', tempestade: 'Nevasca' };
export const TREND = { normal: 'Típico do lugar', seco: 'Mais seco', chuvoso: 'Mais chuvoso', tempestuoso: 'Muitas tempestades' };
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// clima de cada cidade: temperatura média em janeiro e em julho, variação do dia, umidade (jan, jul), neblina, vento, trovoada (jan, jul)
const CL = {
  banff: [-9.3, 14.8, 6.5, .5, .4, .15, .35, 0, .35], brasilia: [21.5, 19, 5.5, .75, .03, .05, .25, .8, 0], cubatao: [26, 19, 4, .75, .4, .5, .25, .7, .1], florianopolis: [24.5, 16.5, 3.8, .6, .35, .2, .55, .55, .15],
  hallstatt: [-1, 18, 4.5, .5, .6, .5, .25, 0, .5], holambra: [24, 17.5, 6, .7, .15, .2, .2, .7, .05], londres: [5.3, 18.9, 3.5, .5, .35, .35, .5, 0, .15], novayork: [.7, 25.3, 4, .35, .35, .15, .5, 0, .5],
  ouropreto: [20.5, 14.5, 5, .8, .1, .65, .3, .75, .03], paraty: [26, 19.5, 4, .75, .35, .25, .25, .65, .08], paris: [5, 20.5, 4.5, .5, .35, .3, .4, 0, .3], reykjavik: [.1, 11.6, 2.3, .6, .45, .15, .85, 0, 0],
  rio: [27, 21.5, 4, .6, .25, .12, .35, .7, .05], saopaulo: [22.5, 16.5, 4.8, .75, .2, .35, .25, .85, .05], toquio: [5.4, 25.7, 4, .2, .45, .1, .4, 0, .45], veneza: [3.5, 24.2, 4, .3, .3, .75, .25, 0, .55],
};
// cidade importada ou editada: estimativa pela latitude e pelo ambiente descrito
function climateOf(c) {
  if (CL[c.id]) return CL[c.id]; const la = Number.isFinite(c.lat) ? c.lat : -23, a = Math.abs(la), e = String(c.env || '').toLowerCase(), hi = /montanh|serra|alp|neve/.test(e), sea = /mar|praia|litor|costa|ilha|ba[íi]a|porto/.test(e), dry = /desert|árid|cerrado|savana/.test(e), m = 27.5 - .0055 * a * a - (hi ? 4 : 0), s = a * (sea ? .16 : .23), sg = la < 0 ? 1 : -1, w = a < 24 ? .3 : .06, h = dry ? .12 : .45, st = clamp((m - 6) / 30, 0, .6);
  return [m + sg * s, m - sg * s, sea ? 3.6 : 5.2, clamp(h + sg * w, .02, .9), clamp(h - sg * w, .02, .9), hi ? .45 : sea ? .2 : .25, sea ? .45 : .3, clamp(st + sg * .3, 0, .8), clamp(st - sg * .3, 0, .8)];
}
const OPT = /^(Câmera urbana|Rede de câmeras|Balão de observação|Torre de observação|Drone vigia fixo|Designador de alvos)$/, near = (a, b, tau) => a + (b - a) * (1 - mexp(-1 / tau));
EXTRA_CAUSE.tempo = c => ({ tempestade: 'Tempestade com raios', nevasca: 'Nevasca', forte: 'Chuva muito forte', vento: 'Vento perigoso', frio: 'Frio intenso na rua', calor: 'Calor intenso na rua' })[c.k] || 'O tempo piorou';
export class Weather {
  initWeather() {
    const s = this.scn, o = s.clima || {}, c = climateOf(this.city), m = clamp(Math.round(o.mes || s.mes || 3), 1, 12), q = (1 + mcos((m - 1) / 6 * Math.PI)) / 2, mix = (a, b) => b + (a - b) * q, la = (Number.isFinite(this.city.lat) ? this.city.lat : -23) * Math.PI / 180;
    this.wxr = new RNG(hashStr(this.city.id + ':clima:' + (s.seed || s.salt || 1))); const r = this.wxr, tr = TREND[o.tend] ? o.tend : 'normal'; let h = mix(c[3], c[4]), st = mix(c[7], c[8]); if (tr === 'seco') { h *= .3; st *= .4; } else if (tr === 'chuvoso') h = Math.min(1, h * 1.4 + .3); else if (tr === 'tempestuoso') { h = Math.min(1, h + .3); st = Math.min(1.2, st * 1.3 + .5); }
    const de = -.409 * mcos(2 * Math.PI * ((m - .5) * 30.4 + 10) / 365), H = macos(clamp(-mtan(la) * mtan(de), -.96, .96)) * 12 / Math.PI; // duração do dia pela latitude e pelo mês
    this.wx = { k: 'parcial', nx: 'parcial', t0: 0, end: 0, q: 0, j: 1, cloud: .4, rain: 0, fog: 0, wind: .25, gust: 0, dir: r.next() * 6.28, storm: 0, temp: 20, feel: 20, hum: .5, wet: 0, snow: 0, ice: 0, an: (o.temp || 0) + r.range(-1.5, 1.5), month: m, trend: tr, h, s: st, f: c[5], w: c[6], mean: mix(c[0], c[1]), amp: c[2], off: o.temp || 0, pace: o.ritmo || 1, lock: o.fixo ? 1 : 0, rise: 12 - H, set: 12 + H, vis: 12000, see: 1, walk: 1, grip: 1, road: 1, burn: 1, spread: 1, bad: 0, why: '', air: 1, airWhy: '', warn: 0, sd: 0 };
    const W = this.wx; let k = 'parcial', hr = (this.h0 + 18) % 24; for (let n = 0; n < 5; n++) { k = this.drawWeather(k, hr); hr = (hr + 1.3) % 24; } if (RG[o.ini]) k = o.ini; this.setRegime(k, 1); const G = RG[k]; for (const [q, v] of [['cloud', G[0]], ['rain', G[1] * W.j], ['fog', G[2] * W.j], ['wind', this.windGoal(G)], ['storm', G[4]]]) W[q] = clamp(v, 0, 1); W.temp = this.tempGoal(); W.ice = W.temp < 1 ? 1 : 0; W.wet = W.rain > .1 && !W.ice ? Math.min(1, W.rain * 1.4) : 0; W.snow = W.mean + W.off < -1 ? clamp(.35 - (W.mean + W.off) * .06, 0, .85) : 0; this.hearMul = this.windMul = this.heat = 1; this.derive();
  }
  // ---------- mudança natural ----------
  skyOdds(k, hr) { // chance de cada passagem, com a umidade do mês, a hora do dia e o vento do lugar
    const W = this.wx, h = W.h, day = mexp(-(sqr((hr - 17) / 4.5))), s = W.s * (.25 + 1.1 * day), cool = W.mean < 16 ? 1.25 : 1, f = W.f * cool * (hr >= 2 && hr < 9.5 ? 1.5 : hr >= 21 || hr < 2 ? .8 : .12), w = W.w;
    switch (k) {
      case 'limpo': return [['limpo', 2.2], ['parcial', 5], ['neblina', 2.8 * f], ['ventania', .9 * w]]; case 'parcial': return [['limpo', 3.4 * (1.15 - h)], ['parcial', 1], ['nublado', 4.2 * (.3 + h)], ['chuva', 1.2 * h], ['tempestade', 1.5 * s], ['ventania', .9 * w], ['neblina', 1.2 * f]];
      case 'nublado': return [['parcial', 3.4 * (1.15 - h)], ['nublado', .7], ['garoa', 2.3 * h], ['chuva', 2.8 * h], ['tempestade', 2.2 * s], ['neblina', 1.6 * f], ['ventania', .8 * w]]; case 'garoa': return [['nublado', 3], ['chuva', 2.4 * h], ['neblina', 1.2 * f], ['parcial', 1.2]];
      case 'chuva': return [['garoa', 2], ['nublado', 2.4], ['forte', 2.1 * h], ['tempestade', 2.6 * s], ['parcial', .5]]; case 'forte': return [['chuva', 3], ['garoa', 1.4], ['nublado', 1.2], ['tempestade', 3 * s]]; case 'tempestade': return [['forte', 1.8], ['chuva', 2.6], ['garoa', 1.2], ['nublado', 1.8], ['parcial', .8]];
      case 'neblina': return [['limpo', 1.8], ['parcial', 3], ['nublado', 2.4], ['garoa', .8 * h]]; default: return [['parcial', 3], ['nublado', 2.6], ['limpo', 1.2], ['tempestade', 1.6 * s], ['chuva', .9 * h]];
    }
  }
  drawWeather(k, hr) { const o = this.skyOdds(k, hr); let v = this.wxr.next() * o.reduce((a, b) => a + b[1], 0); for (const [q, p] of o) { v -= p; if (v <= 0) return q; } return o[0][0]; }
  setRegime(k, quiet) {
    const W = this.wx, r = this.wxr, G = RG[k], was = W.k, d = (r.range(G[5], G[6]) + 55 * Math.max(0, G[0] - W.cloud)) / W.pace; W.k = k; W.t0 = this.t; W.end = this.t + d; W.j = r.range(.86, 1.12); W.an = W.off + (W.an - W.off) * .7 + r.range(-1, 1) * 2; W.dir += r.range(-.6, .6); W.warn = 0; W.nx = this.drawWeather(k, (this.hour + d / 60) % 24); if (quiet || k === was) return;
    const n = this.weatherName(k), dry = RG[was][1] < .1; if (k === 'tempestade') this.log('alerta', W.ice ? 'Nevasca sobre a cidade: pouca visibilidade e ruas cobertas' : 'Tempestade sobre a cidade: raios e vento forte'); else if (k === 'neblina') this.log('aviso', 'Neblina se formando: a visibilidade vai cair'); else if (k === 'ventania') this.log('aviso', 'Vento forte: risco para aeronaves e queda de árvores'); else if (G[1] > .3 && dry) this.log('aviso', W.ice ? 'Começou a nevar' : 'Começou a chover'); else if (k === 'forte') this.log('aviso', n + ' sobre a cidade'); else if (G[1] < .1 && !dry) this.log('aviso', W.ice ? 'Parou de nevar' : 'A chuva passou');
  }
  weatherName(k = this.wx.k) { return this.wx.ice && SNOW[k] || W_NAME[k]; }
  windGoal(G) { const W = this.wx; return clamp(G[3] * W.j + (W.w - .3) * .35 + W.gust, 0, 1); }
  tempGoal() { const W = this.wx, d = mcos((this.hour - 15) / 12 * Math.PI); return W.mean + W.an + W.amp * d * (1 - .55 * W.cloud) - 2.6 * W.rain - (d > 0 ? 1.4 : -.6) * W.cloud; }
  tickWeather() { // 1 vez por segundo
    const W = this.wx, r = this.wxr, t = this.t; if (W.lock) W.end = Math.max(W.end, t + 30); else { const next = RG[W.nx], left = W.end - t; if (!W.warn && left < 45 && left > 5) { W.warn = 1; if (W.nx === 'tempestade' && W.k !== 'tempestade') this.log('aviso', `Previsão: ${W.ice ? 'nevasca' : 'tempestade'} em cerca de ${Math.round(left / 5) * 5} min`); else if (W.nx === 'neblina' && W.k !== 'neblina') this.log('aviso', `Previsão: neblina em cerca de ${Math.round(left / 5) * 5} min`); } if (left <= 0) this.setRegime(next && r.next() > .1 ? W.nx : this.drawWeather(W.k, this.hour)); }
    const G = RG[W.k], art = this.rain > t, z = t < W.q ? .3 : 1; W.gust = clamp(W.gust * .93 + r.range(-1, 1) * .035 * (1 + 2 * G[4]), -.12, .16); W.dir += r.range(-1, 1) * .025; W.cloud = near(W.cloud, art ? Math.max(.92, G[0]) : G[0], art ? 8 : 38 * z); W.rain = near(W.rain, art ? Math.max(.85, G[1] * W.j) : G[1] * W.j * clamp((W.cloud - .5) * 3.5, 0, 1), art ? 3 : 14 * z); W.fog = near(W.fog, G[2] * W.j * (1 - .7 * clamp(W.wind - .3, 0, 1)), 40 * z); W.wind = near(W.wind, this.windGoal(G), 18 * z); W.storm = near(W.storm, G[4], 16 * z); if (W.rain < .01) W.rain = 0; if (W.fog < .01) W.fog = 0; if (W.storm < .01) W.storm = 0;
    W.temp = near(W.temp, this.tempGoal(), 40); W.ice = W.temp < .8 ? 1 : W.temp > 1.8 ? 0 : W.ice; const sun = this.hour > W.rise && this.hour < W.set ? 1 - .8 * W.cloud : 0; if (W.ice) W.snow = Math.min(1, W.snow + W.rain * .0035); else { W.wet = Math.min(1, W.wet + W.rain * .03 + (W.fog > .5 ? .0012 : 0)); if (W.temp > 1) { const m = Math.min(W.snow, (.0004 + .00012 * W.temp) * (1 + W.rain * 2)); W.snow -= m; W.wet = Math.min(1, W.wet + m * 2); } } if (W.rain < .05) W.wet = Math.max(0, W.wet - (.0016 + .0035 * sun * clamp(W.temp / 25, .2, 1.4) + .0022 * W.wind));
    this.derive(); this.airCheck(); this.storms(); if (W.bad > .58) this.seekCover(); if (this.smoke.length && W.wind > .3) this.driftSmoke();
  }
  derive() { // consequências, calculadas uma vez por segundo e lidas pelos outros sistemas
    const W = this.wx, p = W.rain, f = W.fog, w = W.wind, sn = W.snow, g = Math.max(0, w - .35); W.hum = clamp(.34 + .3 * W.h + .35 * p + .22 * f + .08 * W.cloud, 0, 1); const T = W.temp; W.feel = T - (T < 14 ? w * 6.5 * (1 - Math.max(0, T) / 22) : w * 1.6) - (T < 20 && !W.ice ? 2.4 * p : 0) + (T > 25 ? (W.hum - .5) * 7 : 0);
    W.vis = Math.max(60, 12000 * mexp(-(5.45 * f + (W.ice ? 4.4 : 2.9) * p))); W.see = 1 / (1 + mpow(110 / W.vis, 1.1)); this.fog = f; this.hearMul = clamp(1 - (W.ice ? .1 : .4) * p - .25 * g, .4, 1); this.windMul = 1 - .5 * g; W.grip = clamp(1 - .28 * W.wet - .5 * sn, .35, 1); W.road = clamp(1 - .14 * W.wet - .34 * sn, .5, 1); W.walk = 1 - .04 * W.wet - .1 * Math.max(0, p - .35) - .22 * sn - .16 * Math.max(0, w - .6); this.heat = W.feel > 25 ? 1 + (W.feel - 25) * .06 : 1;
    W.burn = clamp(1 + (.55 - W.hum) * .8 + (T - 22) * .012 + (w - .25) * .7 - .3 * sn, .45, 1.8); W.spread = clamp(W.burn * (1 + 1.1 * (w - .25)) * (1 - .92 * p) * (1 - .4 * W.wet), 0, 3); const cold = clamp((6 - W.feel) / 24, 0, 1), hot = clamp((W.feel - 34) / 12, 0, 1), c = [['tempestade', W.ice ? 0 : W.storm * .95], ['nevasca', W.ice ? Math.max(W.storm * .95, .75 * Math.max(0, p - .3) / .7) : 0], ['forte', W.ice ? 0 : .75 * Math.max(0, p - .3) / .7], ['frio', cold * .95], ['calor', hot * .85], ['vento', Math.max(0, w - .7) * 1.5]]; let b = 0, y = ''; for (const [k, v] of c) if (v > b) { b = v; y = k; } W.bad = clamp(b, 0, 1); W.why = y;
  }
  // aeronaves civis e de resgate não decolam com tempo perigoso; a margem entre parar e voltar evita liga-desliga
  airCheck() { const W = this.wx, h = W.air ? 0 : 1, y = W.storm > (h ? .2 : .4) ? W.ice ? 'nevasca' : 'tempestade' : W.fog > (h ? .45 : .62) ? 'neblina' : W.wind > (h ? .6 : .76) ? 'vento forte' : W.vis < (h ? 420 : 260) ? 'pouca visibilidade' : ''; if (W.air === (y ? 0 : 1)) { if (y) W.airWhy = y; return; } W.air = y ? 0 : 1; W.airWhy = y; if (y) this.stats.grounded = (this.stats.grounded || 0) + 1; if (this.evacPts.some(p => p.m === 'ar') || [...this.hauls.values()].some(H => H.m === 'ar')) this.log('evac', y ? `Voos suspensos: ${y}` : 'Voos liberados: o tempo melhorou'); }
  flyOk() { return !!this.wx.air; }
  // ---------- raios e vento ----------
  storms() {
    const W = this.wx, r = this.wxr, w = this.w, A = this.A, ar = Math.sqrt(w.W * w.H / 6e6), st = this.stats; if (W.storm > .3 && !W.ice && r.next() < W.storm * .15 * ar) this.lightning(); if (W.storm > .6) { if (W.sd === 0) { W.sd = 1; st.storms = (st.storms || 0) + 1; } if (this.hostiles() > 0) st.stormT = (st.stormT || 0) + 1; } else if (W.storm < .2) W.sd = 0;
    if (W.wind > .74 && w.treeSt.length && r.next() < (W.wind - .7) * .5 * ar) { for (let k = 0; k < 12; k++) { const i = r.int(w.treeSt.length), x = w.trees[2 * i], y = w.trees[2 * i + 1]; if (!w.treeSt[i] && x > 1 && y > 1 && x < w.W - 1 && y < w.H - 1) { this.fallTrees(x, y, .6, 1); st.windTrees = (st.windTrees || 0) + 1; break; } } }
    if (W.storm > .5) for (let i = 0; i < A.hi; i++) if (A.alive[i] && A.z[i] > 8 && SPECIES[A.sp[i]].mv === MV.FLY && SPECIES[A.sp[i]].fac !== 3 && r.next() < .008) this.hurt(i, A.mhp[i] * .06, 'vento'); // turbulência
  }
  // o raio procura o ponto mais alto entre os que estão no caminho; boa parte fica entre as nuvens
  lightning() {
    const r = this.wxr, w = this.w; let x = r.next() * w.W, y = r.next() * w.H; this.stats.bolts = (this.stats.bolts || 0) + 1; if (r.next() < .5) { this.ev({ t: 'raio', x: Math.round(x), y: Math.round(y), n: 1 }); return; }
    let b = -1, s = -1; for (let k = 0; k < 8; k++) { const px = r.next() * w.W, py = r.next() * w.H; let q = -1, h = 1; w.near(w.bhash, px, py, 40, j => { if (w.bst[j] < 2 && w.bh[j] > h && hyp(w.bx[j] - px, w.by[j] - py) < 40) { h = w.bh[j]; q = j; } }); const v = (h + 4) * (.4 + r.next()); if (v > s) { s = v; b = q; x = q >= 0 ? w.bx[q] : px; y = q >= 0 ? w.by[q] : py; } } this.strikeAt(x, y, b);
  }
  strikeAt(x, y, b = -1) {
    const w = this.w, A = this.A, r = this.wxr, h = b >= 0 ? w.bh[b] : 0, st = this.stats; st.boltHits = (st.boltHits || 0) + 1; this.ev({ t: 'raio', x: Math.round(x), y: Math.round(y), h: Math.round(h), n: 0 }); this.noise(x, y, 420, 0, 9);
    if (b >= 0) { this.damageB(b, w.bmax[b] * .02 + 6, 'eletrico'); if (r.next() < .3 * this.rules.fire * (1 - .55 * this.wx.rain)) this.igniteB(b, .28, 1); } else { this.fallTrees(x, y, 5, r.next() < .3 ? 2 : 1); this.eachNear(x, y, 8, 2, i => { if (A.z[i] < 6) this.hurt(i, 120 * (1 - hyp(A.x[i] - x, A.y[i] - y) / 9), 'relampago'); }); }
    this.eachNear(x, y, 45, 2, i => { if (A.z[i] > 10 && SPECIES[A.sp[i]].fac !== 3) this.hurt(i, A.mhp[i] * .22, 'relampago'); }); if (this.boltPower) this.boltPower(x, y, b);
  }
  driftSmoke() { const W = this.wx, s = this.smoke, n = this.sw, dx = Math.round(mcos(W.dir)), dy = Math.round(msin(W.dir)), k = .16 * W.wind, H = Math.floor(s.length / n), q = this.smokeB && this.smokeB.length === s.length ? this.smokeB.fill(0) : (this.smokeB = new Float32Array(s.length)); let any = 0; for (let c = 0; c < s.length; c++) if (s[c] > .02) { const m = s[c] * k, x = c % n + dx, y = (c / n | 0) + dy; s[c] -= m; any = 1; if (x >= 0 && y >= 0 && x < n && y < H) q[y * n + x] += m; } if (any) for (let c = 0; c < s.length; c++) if (q[c]) s[c] = Math.min(4, s[c] + q[c]); }
  // ---------- gente ----------
  // quem está na rua percebe o tempo perigoso e pensa no que fazer; uma parte por vez, sem insistir com quem já decidiu
  seekCover() { const W = this.wx, A = this.A, q = (this.tick / 10 | 0) % 6; for (let i = q; i < A.hi; i += 6) { if (!A.alive[i] || A.fac[i] !== 0 || A.inb[i] !== -1 || A.pl[i] || A.rp[i] || A.st[i] !== 0 || A.ride[i] || A.veh[i] >= 0) continue; const m = this.minds.get(i); if (m && this.t - m.t < 40) continue; this.alert(i, { c: 'tempo', k: W.why }, 1); } }
  weatherBad(x, y, i = -1) { return i < 0 ? this.wx.bad : clamp(this.wx.bad + Math.max(0, Math.abs(this.A.chl[i]) - .3) * .7, 0, 1); }
  // frio e calor se acumulam em quem fica na rua e passam dentro de um prédio
  expose(i, d, vv) {
    const A = this.A, W = this.wx, o = A.inb[i] === -1, c = A.chl[i]; if (!o && !c) return; let g = 0; if (o) { g = W.feel < 9 ? (9 - W.feel) / 28 * (vv > .5 ? .78 : 1) : W.feel > 33 ? -(W.feel - 33) / 13 * (vv > 3 ? 1.4 : 1) : 0; if (g && this.nearZone(A.x[i], A.y[i], 0)) g *= .5; } if (g > 1.4) g = 1.4; else if (g < -1.4) g = -1.4;
    const v = c + (g - c) * Math.min(1, d / (o && Math.abs(g) > Math.abs(c) ? 260 : 70)); A.chl[i] = !g && Math.abs(v) < .01 ? 0 : v; const a = Math.abs(v); if (a > .5) A.fat[i] = Math.min(1, A.fat[i] + d * (a - .5) / 400); if (a > .85) { A.hp[i] -= d * (a - .85) * .22; if (A.hp[i] <= 0) this.kill(i, v > 0 ? 'frio' : 'calor'); }
  }
  // quanto o tempo muda o passo de cada um: gente e zumbis sentem o chão e o frio, aves sentem o vento, quem vive na água gosta da chuva
  footK(i, s) { const W = this.wx, A = this.A; if (A.inb[i] >= 0) return 1; if (s.mv === MV.FLY) return s.fac === 3 ? 1 : 1 - .45 * Math.max(0, W.wind - .4) * (s.key === 'drone' ? 1.6 : 1); if (s.mv === MV.BURROW || s.size > 3) return 1; if (s.mv === MV.WATER) return 1 - .3 * Math.max(0, W.wind - .5); if (s.mv === MV.AMPHIB) return 1 + .14 * W.wet; let k = W.walk; if (s.dom === 'zumbi' && W.temp < 0) k *= 1 - Math.min(.35, -W.temp * .022); const c = Math.abs(A.chl[i]); return c > .5 ? k * (1 - .4 * (c - .5)) : k; }
  senseText(i, now) { const W = this.wx, A = this.A, b = A.inb[i], s = SPECIES[A.sp[i]]; if (A.chl[i] > .35) now.push(A.chl[i] > .75 ? 'Está com muito frio' : 'Está com frio'); else if (A.chl[i] < -.35) now.push(A.chl[i] < -.75 ? 'Está passando mal de calor' : 'Está com calor'); if (b >= 0) return; if (W.fog > .4 || W.vis < 400) now.push(`Enxerga pouco: visibilidade de ${Math.round(W.vis / 10) * 10} m`); if (W.storm > .4 && !W.ice) now.push('Há raios por perto'); else if (W.rain > .3) now.push(W.ice ? 'Neva' : W.rain > .7 ? 'Chove forte' : 'Chove'); if (s.mv === MV.AMPHIB && W.wet > .4) now.push('A chuva permite se afastar mais da água'); if (s.dom === 'zumbi' && W.temp < -2) now.push('O frio deixa o corpo mais lento'); }
  // ---------- armas e sensores ----------
  wet() { return this.wx.rain; } // chuva apaga cheiro
  weaponK(dt) { const W = this.wx; return dt === 'laser' ? 1 - .45 * W.fog - .25 * W.rain : dt === 'fogo' ? 1 - .4 * W.rain : dt === 'eletrico' ? 1 + .25 * W.wet : 1; }
  sensorK(e) { const W = this.wx; return OPT.test(e.name) ? .25 + .75 * W.see : e.name === 'Satélite tático' ? 1 - .5 * W.cloud : e.name === 'Microfones direcionais' ? this.hearMul : 1; }
  // ---------- controle e leitura ----------
  canWeather() { const m = this.scn.mode; return !m || m === 'livre' || m === 'sandbox' || !!this.rules.clima; }
  weatherCmd(c) { const W = this.wx; if (!this.canWeather()) return { err: 'Neste modo o tempo segue o próprio curso' }; if (RG[c.k]) { this.setRegime(c.k); W.q = this.t + 40; return { ok: 1 }; } if (c.k === 'fixar') { W.lock = c.v ? 1 : 0; if (!W.lock) W.end = this.t + 20; return { ok: 1 }; } if (c.k === 'temp') { const v = clamp(Math.round(c.v) || 0, -20, 20); W.an += v - W.off; W.off = v; return { ok: 1 }; } if (c.k === 'ritmo') { W.pace = clamp(c.v || 1, .25, 6); W.end = Math.min(W.end, this.t + RG[W.k][6] / W.pace); return { ok: 1 }; } return { err: 'Comando desconhecido' }; }
  weatherInfo() { const W = this.wx, q = v => Math.round(v * 100) / 100; return { k: W.k, n: this.weatherName(), nx: W.nx, nn: this.weatherName(W.nx), left: Math.max(0, W.end - this.t), cloud: q(W.cloud), rain: q(W.rain), fog: q(W.fog), wind: q(W.wind), dir: q(W.dir), storm: q(W.storm), temp: q(W.temp), feel: q(W.feel), wet: q(W.wet), snow: q(W.snow), ice: W.ice, vis: Math.round(W.vis), see: q(W.see), hear: q(this.hearMul), walk: q(W.walk), road: q(W.road), grip: q(W.grip), spread: q(W.spread), heat: q(this.heat), bad: q(W.bad), air: W.air, airWhy: W.airWhy, month: W.month, rise: q(W.rise), set: q(W.set), lock: W.lock, off: W.off, pace: W.pace, art: this.rain > this.t ? Math.round(this.rain - this.t) : 0, can: this.canWeather() ? 1 : 0, bolts: this.stats.boltHits || 0 }; }
}
