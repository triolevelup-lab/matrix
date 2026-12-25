// Jogo: junta simulação (Worker), cena (PixiJS), entrada e interface.
import { scenarioPanel, addRegion, regionMarks } from './ui/scenario.js';
import { View, OV } from './render/view.js';
import { CAMS } from './render/camera.js';
import { Host } from './host.js';
import { Store, prefs } from './store.js';
import { gunzip } from './sim/core.js';
import { CATALOG } from './sim/catalog.js';
import { SPECIES } from './sim/species.js';
import { modeScenario, CAMPAIGN } from './sim/scenarios.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Sound } from './audio/sound.js';
import { h, clear, toast, dialog, num, dur, clock } from './ui/dom.js';

// ---------- cidades empacotadas: cada arquivo dist/cities/<id>.js chama ZAR_CITY(id, dados) ----------
const waiting = new Map(), packed = new Map(); let INDEX = [];
window.ZAR_INDEX = l => { INDEX = l; };
window.ZAR_CITY = (id, gz) => { packed.set(id, gz); waiting.get(id)?.ok(gz); waiting.delete(id); };
const cityData = id => packed.has(id) ? Promise.resolve(packed.get(id)) : new Promise((ok, no) => { waiting.set(id, { ok }); const s = document.createElement('script'); s.src = `dist/cities/${id}.js`; s.onerror = () => { waiting.delete(id); no(new Error('Não foi possível abrir o arquivo da cidade ' + id)); }; document.head.append(s); });

const LINE = ['barreira', 'ponte'], DIR = ['bombardeio'];
export class Game {
  constructor(root) {
    this.root = root; this.store = new Store(); this.pf = prefs.get(); this.view = new View(); this.stage = h('div.stage'); this.snd = new Sound(this); this.hud = new Hud(this); this.hud.sound(); this.menu = new Menu(this); this.load = h('div.loading', { hidden: true }, h('b'), h('span'), h('i')); root.append(this.stage, this.hud.el, this.menu.el, this.load);
    this.speed = 0; this.lastSpeed = 1; this.paused = true; this.active = false; this.fps = 60; this.tool = null; this.chase = false; this.st = null; this.ins = null; this.pm = null; this.index = []; this.h0 = 8; this.t0 = 0; if (this.pf.colors) this.pf.colors.forEach((c, i) => { if (SPECIES[i] && c !== null) this.view.colors[i] = c; });
  }
  async boot() {
    try { await this.view.init(this.stage); } catch (e) { return this.fatal('Este navegador não conseguiu iniciar o WebGL, necessário para desenhar a cidade.', e); }
    new ResizeObserver(() => { if (this.view.city || this.stage.clientWidth) this.view.resize(); }).observe(this.stage); this.input = new Input(this, this.view.r.canvas); this.view.onEvent = e => this.simEvent(e); this.index = INDEX;
    addEventListener('visibilitychange', () => { if (document.hidden && this.playing) this.autosave(); }); let last = performance.now(), n = 0, acc = 0, tcam = 0; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t; if (!this.view.city) return; acc += dt; n++; if (acc > .5) { this.fps = n / acc; n = acc = 0; this.host?.send({ m: 'frame', fps: this.fps }); } this.input.tick(dt); this.snd.frame(dt); if (this.demo) this.view.cam.t.hd += dt * .025; this.view.frame(dt); if (this.playing) { this.hud.labelsUp(); if (this.input.mouse.in && !this.input.d) { const p = this.view.cam.ground(this.input.mouse.x, this.input.mouse.y); this.hud.hoverRegion(p.x, p.y); } else if (n % 20 === 0) this.hud.hoverRegion(this.view.cam.x, this.view.cam.y); } if (t - tcam > 90) { tcam = t; const r = this.view.rect, o = this.rs; if (!o || Math.abs(o.x0 - r.x0) + Math.abs(o.y0 - r.y0) + Math.abs(o.x1 - r.x1) + Math.abs(o.y1 - r.y1) > 1) { this.rs = { ...r }; this.host?.send({ m: 'cam', r: this.rs }); } } }; requestAnimationFrame(loop);
    this.menu.open('inicio'); if (this.index.length) this.start({ id: 'hallstatt', scn: { ...modeScenario('livre', { pop: 220, econ: 1 }, { clima: { mes: new Date().getMonth() + 1, ini: 'parcial' } }), hour: 9 }, demo: true }).catch(() => {});
  }
  fatal(msg, e) { console.error(e); clear(this.load, h('b', {}, msg), h('span', {}, String(e?.message || e || ''))); this.load.hidden = false; }
  busy(a, b, p = 0) { this.load.hidden = !a; if (!a) return; const [x, y, z] = this.load.children; x.textContent = a; y.textContent = b; z.style.setProperty('--p', p); }
  idOf(name) { return CATALOG.find(e => e.name === name)?.id; } // usado pelos testes
  async cityJson(id) { return JSON.parse(await gunzip(await cityData(id))); }
  // ---------- partida ----------
  async start(o) { // { id | city, scn, saved, demo, edit, mission, slot }
    const tk = this.token = {}; const say = (b, p) => o.demo ? null : this.busy(o.city?.name || this.index.find(c => c.id === o.id)?.name || 'Cidade', b, p), breathe = () => new Promise(r => setTimeout(r, 30)); say('Lendo o mapa', .15); await breathe();
    try {
      let city = o.city, gz = null; if (!city) { if (!this.index.some(c => c.id === o.id)) { city = await this.store.get('cities', o.id).then(r => r?.city); if (!city) throw new Error('Esta cidade não está mais neste navegador'); } else { gz = await cityData(o.id); city = JSON.parse(await gunzip(gz)); } } if (tk !== this.token) return;
      say('Reconstruindo ruas, água e prédios', .45); await breathe(); this.setTool(null); this.view.loadCity(city); this.rs = null; this.city = city; this.last = o; this.scn = o.scn; this.h0 = o.scn.hour ?? 7; this.demo = !!o.demo; this.edit = o.edit || null; this.mission = o.mission || null; this.slot = o.slot || 'auto'; this.playing = this.active = false; this.st = null; this.ins = null; this.overSeen = false; this.view.selSq = new Set(); this.chase = false; this.hud.boomB.classList.remove('on');
      say(`Povoando com ${num(o.scn.pop ?? city.pop)} moradores`, .75); await breathe(); this.host?.w?.terminate?.(); const host = this.host = new Host({ ready: m => ok(m), snap: m => this.host === host && this.view.setSnap(m.s), status: m => this.host === host && this.status(m), over: m => this.host === host && this.view.setOverview(m.o), ins: m => this.host === host && this.onIns(m), err: m => { if (this.host === host) this.simError(m, no); } }); let ok, no; const ready = new Promise((a, b) => { ok = a; no = b; }); host.send({ m: 'init', gz, city: gz ? null : city, scn: o.scn, saved: o.saved }); this.ready = await ready; if (tk !== this.token) return host.w.terminate();
      this.view.setClasses(this.ready.cls); if (o.demo) { Object.assign(this.view.cam.t, { d: 520, tilt: .95, x: city.w * .52, y: city.h * .42 }); this.view.layer = 'nenhuma'; host.send({ m: 'speed', v: 1 }); this.paused = false; return; }
      this.hud.city(city); this.view.marks = this.edit ? [] : regionMarks(this.scn.regions); this.view.layer = this.pf.layer || 'territorios'; const c = this.view.cam; c.follow = null; if (o.cam) c.jump(o.cam); else { c.jump({ x: city.w / 2, y: city.h / 2, d: c.fit * .8, tilt: .3, hd: 0 }); Object.assign(c.t, { d: Math.min(c.fit * .5, 1100), tilt: .74 }); } this.playing = this.active = true; this.menu.close(); this.hud.show(true); this.busy(); if (this.edit) { this.setSpeed(0); this.hud.open('thr'); this.editMarks(); } else this.setSpeed(o.saved ? 0 : 1); if (o.saved) toast('Partida carregada. Pressione Espaço para retomar.', 'ok'); else if (this.mission) dialog(this.mission.name, h('p', {}, this.mission.brief), [['Começar', 1, 'main']]); else if (!this.pf.seen) { prefs.set({ seen: 1 }); this.pf.seen = 1; this.hud.help(); }
    } catch (e) { if (tk !== this.token) return; console.error(e); this.busy(); if (o.demo) return; toast('Não foi possível abrir: ' + (e.message || e), 'bad', 7000); this.menu.open('inicio'); }
  }
  simError(m, no) { console.error(m.e); no?.(new Error(String(m.e).split('\n')[0])); if (m.fatal) { this.setSpeed(0); toast('A simulação parou por um erro interno. Salve ou recarregue a cidade.', 'bad', 9000); } }
  restart() { if (this.last) this.start({ ...this.last, saved: null, slot: 'auto' }); }
  playMission(id) { const m = CAMPAIGN.find(m => m.id === id); if (m) this.start({ id: m.city, scn: { mode: 'campanha', seed: 1000 + id, clima: m.wx, ...m.scn }, mission: m }); }
  status(m) {
    this.st = this.view.st = m.s; this.pm = m.p; this.snd.status(m.s); if (m.p.quality !== this.view.quality) this.view.setRes(m.p.quality); if (!this.playing) return; this.hud.status(m.s); this.hud.pmg(m.p);
    if (m.s.over && !this.overSeen) { this.overSeen = true; this.lastSpeed = this.speed || 1; this.setSpeed(0); if (m.s.over.win && this.mission) { const d = { ...this.pf.camp, [this.mission.id]: Math.max(this.pf.camp?.[this.mission.id] || 0, m.s.over.score.total) }; this.pf.camp = d; prefs.set({ camp: d }); } if (!this.last.saved || m.s.over.t > this.last.saved.meta.t) this.hud.over(m.s.over); }
    if (!this.paused && !this.edit && performance.now() - (this.t0 || 0) > 60000) { this.t0 = performance.now(); this.autosave(); }
  }
  simEvent(e) { this.snd.event(e); if (this.chase && this.playing && e.t === 'boom' && e.d > 6) { const t = performance.now(); if (t - (this.ct || 0) > 1400) { this.ct = t; const c = this.view.cam; c.follow = null; Object.assign(c.t, { x: e.x, y: e.y, d: Math.min(c.t.d, 260), tilt: Math.max(.85, c.t.tilt) }); } } }
  setSpeed(v) { if (this.edit && v) return toast('No editor de cenário o tempo fica parado. Use Testar cenário.', 'warn'); if (v) this.lastSpeed = v; this.speed = v; this.paused = !v; this.host?.send({ m: 'speed', v }); this.hud.setSpeed(this.lastSpeed, !v); }
  togglePause() { this.setSpeed(this.paused ? this.lastSpeed || 1 : 0); }
  async cmd(c) { const r = await this.host.cmd(c) || {}; if (r.err) toast(r.err, 'warn'); return r; }
  costMul() { const s = this.st; return s ? (s.done.log ? .88 : 1) * (s.pol.marcial ? .85 : 1) : 1; }
  // ---------- câmera ----------
  setCam(k) { this.view.cam.mode(k); } nextCam() { const l = Object.keys(CAMS), c = this.view.cam, k = l[(l.indexOf(c.name) + 1) % l.length]; c.mode(k); toast('Câmera: ' + CAMS[k][0], 'info', 1300); }
  setLayer(k) { this.view.layer = k; this.view.paint(); prefs.set({ layer: k }); this.pf.layer = k; } nextLayer() { const l = Object.keys(OV), k = l[(l.indexOf(this.view.layer) + 1) % l.length]; this.setLayer(k); toast('Camada: ' + OV[k], 'info', 1300); }
  goto(x, y, d, tilt) { const c = this.view.cam; c.follow = null; c.t.x = x; c.t.y = y; c.t.d = d || Math.min(c.t.d, 260); if (tilt) c.t.tilt = tilt; }
  followSel() { const v = this.view, c = v.cam; if (c.follow) { c.follow = null; this.hud.folB.classList.remove('on'); return; } const i = this.ins; if (!i || i.x === undefined) return toast('Selecione algo no mapa primeiro', 'warn'); if (i.k === 'a' || i.k === 'v') { c.follow = () => (i.k === 'a' ? v.selA : v.selP) || (this.ins && this.ins.id === i.id ? { x: this.ins.x, y: this.ins.y } : null); this.hud.folB.classList.add('on'); c.t.d = Math.min(c.t.d, 150); } else this.goto(i.x, i.y, 160, .9); }
  followAt(x, y) { if (!this.active) return; this.pickAt(x, y).then(i => { if (i && (i.k === 'a' || i.k === 'v')) { this.view.cam.follow = null; this.followSel(); } else { const p = this.view.cam.ground(x, y); this.goto(p.x, p.y, this.view.cam.t.d * .55); } }); }
  async findSpecies(sp) { const o = this.view.ov, s = this.view.snap; for (let i = 0; i < (s?.n || 0); i++) if ((s.ag[i * 7 + 5] & 63) === sp) return this.goto(s.ag[i * 7 + 1], s.ag[i * 7 + 2], 180, .85); if (o) { let b = -1, m = 0; o.h.forEach((v, i) => { if (v > m) { m = v; b = i; } }); if (b >= 0) return this.goto((b % o.W + .5) * o.S, ((b / o.W | 0) + .5) * o.S, 420, .6); } toast('Nenhuma visível agora. Pode estar dentro de prédios.', 'info'); }
  // ---------- seleção ----------
  openNest(N) { this.goto(N.x, N.y, 170); this.select({ k: 'a', id: N.i }); this.hud.insK = ''; this.hud.open('ins'); }
  openPerson(id) { this.select({ k: 'a', id }); this.hud.insK = ''; this.hud.open('ins'); this.look = id; }
  select(s) { this.view.sel = s; this.ins = null; this.view.route = this.view.mind = this.view.routes = null; this.view.selP = null; this.view.cam.follow = null; this.hud.folB.classList.remove('on'); this.host.send({ m: 'sel', s }); }
  pickAt(x, y) { const p = this.view.pick(x, y), c = this.view.cam; this.view.cam.follow = null; this.hud.folB.classList.remove('on'); return new Promise(r => { this.pickR = r; this.host.send({ m: 'pick', x: p.x, y: p.y, r: Math.max(1.6, c.mpp * 13), b: p.b }); setTimeout(() => r(this.ins), 700); }); }
  onIns(m) { this.ins = m.i; this.view.sel = m.i ? m.s : null; this.view.route = m.i?.path || null; this.view.routes = m.i?.line?.routes || null; this.view.mind = m.i?.X?.draw || null; if (this.look !== undefined && m.i) { if (m.i.id === this.look && m.i.x !== undefined) this.goto(m.i.x, m.i.y, Math.min(this.view.cam.t.d, 170)); this.look = undefined; } if (m.i?.k === 'v') this.view.selP = this.view.selP || { x: m.i.x, y: m.i.y }; if (m.f) { this.hud.insK = ''; if (this.playing && m.i) { if (m.i.k === 'a' && m.i.sq > 0 && this.st?.squads.some(q => q.id === m.i.sq)) this.selectSquad(m.i.sq, false, true); else if (this.view.selSq?.size && m.i.k !== 'a') this.view.selSq.clear(); this.hud.open(this.view.selSq?.size ? 'tro' : 'ins'); } this.pickR?.(m.i); this.pickR = null; } this.hud.inspect(m.i); }
  selectSquad(id, add, quiet) { const s = this.view.selSq; if (add) s.has(id) ? s.delete(id) : s.add(id); else { s.clear(); s.add(id); } if (this.st && this.hud.tab === 'tro') this.hud.troops(this.st); else if (!quiet) this.hud.open('tro'); }
  box(x0, y0, x1, y1) { if (!this.rb) this.stage.append(this.rb = h('div.rubber')); Object.assign(this.rb.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px', width: Math.abs(x1 - x0) + 'px', height: Math.abs(y1 - y0) + 'px' }); }
  boxEnd(x0, y0, x1, y1, moved) { this.rb?.remove(); this.rb = null; if (!moved || !this.st) return; const s = this.view.selSq; s.clear(); for (const q of this.st.squads) { const p = this.view.cam.project(q.ax, q.ay, 1); if (p && p.x > Math.min(x0, x1) && p.x < Math.max(x0, x1) && p.y > Math.min(y0, y1) && p.y < Math.max(y0, y1)) s.add(q.id); } if (s.size) this.hud.open('tro'); else toast('Nenhuma tropa nessa área'); }
  order(o, p = {}) { const ids = [...this.view.selSq]; if (!ids.length) return; if (o === 'avancar' && p.x === undefined) return this.setTool({ kind: 'dest', text: `Avançar: ${matchMedia('(pointer: coarse)').matches ? 'toque' : 'clique'} no destino` }); this.cmd({ c: 'order', ids, order: o, ...p }); this.hud.troK = ''; }
  async dismiss() { const ids = [...this.view.selSq]; if (ids.length && await dialog('Dispensar tropas?', h('p', {}, 'Elas saem de campo e parte do custo volta para a verba.'), [['Cancelar', false], ['Dispensar', true, 'main']])) { await this.cmd({ c: 'dismiss', ids }); this.view.selSq.clear(); this.hud.troK = ''; } }
  // leva tropas a pé dentro de um transporte até o ponto escolhido
  liftTool(C, foot) { this.setTool({ kind: 'lift', id: C.id, ids: foot.map(q => q.id), text: `${C.name}: ${matchMedia('(pointer: coarse)').matches ? 'toque' : 'clique'} onde a tropa deve descer` }); }
  areaTool() { this.setTool({ kind: 'area', drag: true, text: 'Arraste no mapa do centro até a borda da área de atuação' }); }
  // ---------- ferramentas (colocar equipamento, marcar área, invadir) ----------
  setTool(t) {
    if (t && t.cost !== undefined) { const e = t, line = LINE.includes(e.kind), dir = DIR.includes(e.kind) && e.x.line; t = { kind: 'equip', e, drag: line || !!dir, text: `${e.name}: ${line ? 'arraste para definir o traçado' : dir ? 'clique no alvo ou arraste para dar a direção' : '' + (matchMedia('(pointer: coarse)').matches ? 'toque' : 'clique') + ' no mapa'}` }; } this.tool = t; this.drag = null; this.view.ghost = null; this.root.classList.toggle('placing', !!t); this.hud.tool(t); if (this.st && this.hud.tab === 'def') this.hud.defUp(this.st);
  }
  ghost(x, y, X, Y) { const t = this.tool, p = { x, y, X: X ?? x, Y: Y ?? y }; if (t.kind === 'equip') { const e = t.e; this.view.ghost = { ...p, range: ['ataque', 'barragem', 'bombardeio'].includes(e.kind) || LINE.includes(e.kind) ? 0 : e.range, aoe: e.aoe, minr: e.x.minr || 0, wall: LINE.includes(e.kind) && X !== undefined, line: X !== undefined && t.drag, bad: x < 0 || y < 0 || x > this.city.w || y > this.city.h }; } else if (t.kind === 'area' || t.kind === 'region' || t.kind === 'call') this.view.ghost = { ...p, area: Math.max(10, Math.hypot(p.X - x, p.Y - y)) }; else this.view.ghost = { ...p, aoe: 12 }; }
  hover(x, y) { if (!this.tool || this.input.touch) return; const p = this.view.cam.ground(x, y); this.ghost(p.x, p.y); }
  dragStart(x, y) { const p = this.view.cam.ground(x, y); this.drag = { x: p.x, y: p.y }; this.ghost(p.x, p.y); }
  dragMove(x, y) { if (!this.drag) return; const p = this.view.cam.ground(x, y); this.drag.X = p.x; this.drag.Y = p.y; this.ghost(this.drag.x, this.drag.y, p.x, p.y); }
  dragEnd(cancel, moved) { const d = this.drag; this.drag = null; if (!d || cancel || !this.tool) return; this.apply(d.x, d.y, moved ? d.X : undefined, moved ? d.Y : undefined); }
  click(x, y, e, touch) {
    const t = this.tool; if (!t) { this.pickAt(x, y); return; } const p = this.view.cam.ground(x, y); if (!touch) return this.apply(p.x, p.y);
    if (t.drag && t.p && !t.q) { t.q = p; this.ghost(t.p.x, t.p.y, p.x, p.y); } else { t.p = p; t.q = null; this.ghost(p.x, p.y); } this.hud.tool({ ...t, text: t.drag && !t.q ? 'Toque no ponto final, ou confirme' : t.text, confirm: () => { this.apply(t.p.x, t.p.y, t.q?.x, t.q?.y); if (this.tool) { this.tool.p = this.tool.q = null; this.hud.tool(this.tool); } } });
  }
  async apply(x, y, X, Y) {
    const t = this.tool; if (t.kind === 'equip') { const e = t.e; if (this.edit) { (this.scn.setup = this.scn.setup || []).push({ e: e.id, x: Math.round(x), y: Math.round(y), ...(X !== undefined ? { X: Math.round(X), Y: Math.round(Y) } : {}) }); this.editMarks(); return; } if (LINE.includes(e.kind) && X === undefined) return toast('Arraste para definir o traçado', 'warn'); const r = await this.host.cmd({ c: 'deploy', e: e.id, x, y, X, Y }); if (r?.err) toast(r.err, 'warn'); return; }
    if (t.kind === 'region') { if (X === undefined) return toast('Arraste para definir o tamanho', 'warn'); addRegion(this, t.k, x, y, Math.hypot(X - x, Y - y)); this.setTool(null); return; }
    if (t.kind === 'dest') { this.order('avancar', { x, y }); this.setTool(null); return; }
    if (t.kind === 'linedest') { this.setTool(null); const r = await this.cmd({ c: 'line', id: t.id, k: 'dest', v: { k: 'ponto', x, y } }); if (r.ok) toast('Novo destino da linha definido', 'ok'); return; }
    if (t.kind === 'lift') { this.setTool(null); const r = await this.cmd({ c: 'lift', id: t.id, k: 'go', ids: t.ids, x, y }); if (r.ok) toast(r.n ? `${r.n} integrantes vão embarcar${r.trips > 1 ? `, em ${r.trips} viagens` : ''}` : 'A caminho do ponto de desembarque', 'ok'); this.hud.troK = ''; return; }
    if (t.kind === 'call') { if (X === undefined) return toast('Arraste para definir a região', 'warn'); this.setTool(null); const r = await this.cmd({ c: 'line', id: t.id, k: 'call', x, y, r: Math.max(20, Math.min(1200, Math.hypot(X - x, Y - y))) }); if (r.ok) toast(r.n ? `${num(r.n)} ${r.n === 1 ? 'pessoa convocada' : 'pessoas convocadas'} para o embarque` : 'Não há moradores nessa região', r.n ? 'ok' : 'warn'); return; }
    if (t.kind === 'area') { if (X === undefined) return; this.order(null, { x, y, r: Math.max(10, Math.min(600, Math.hypot(X - x, Y - y))) }); toast('Área de atuação definida', 'ok'); this.setTool(null); return; }
    if (t.kind === 'marcar') { const r = await this.host.cmd({ c: 'foco', k: 'marcar', x, y, R: Math.max(18, this.view.cam.mpp * 26) }); if (r?.err) return toast(r.err, 'warn'); toast('Ninho marcado: as equipes já sabem o lugar', 'ok'); this.setTool(null); return; }
    if (t.kind === 'foco') { const [k, sp] = t.o.v.split(':'); if (this.edit) { (this.scn.nests = this.scn.nests || []).push({ k, ...(sp ? { sp } : {}), x: Math.round(x), y: Math.round(y), lv: t.o.lv, at: t.o.at || 0 }); this.setTool(null); this.editMarks(); this.hud.threats(); return; } const r = await this.host.cmd({ c: 'foco', k: 'criar', v: k, sp, x, y, lv: t.o.lv }); if (r?.err) return toast(r.err, 'warn'); toast('Um ninho surgiu na cidade', 'bad'); this.setTool(null); this.goto(r.x, r.y, 240); return; }
    if (t.kind === 'invade') { this.spawn({ ...t.o, from: { x: Math.round(x), y: Math.round(y) } }); this.setTool(null); }
  }
  context(x, y) { if (this.tool) return this.setTool(null); if (!this.view.selSq?.size) return; const p = this.view.cam.ground(x, y); const cur = this.st?.squads.find(q => this.view.selSq.has(q.id)); this.order(cur && ['recuar', 'escoltar'].includes(cur.order) ? 'posicao' : null, { x: p.x, y: p.y }); this.view.fx.rings.push({ x: p.x, y: p.y, r: 2, R: Math.max(12, this.view.cam.mpp * 40), t: 0, d: .6, c: [.95, .7, .24], a: 1 }); }
  invade(I) { const o = { sp: I.sp, n: I.n, from: I.from }; if (this.edit) { o.at = I.at; if (I.every) { o.every = I.every; o.grow = 1.2; } } if (I.from === 'mapa') return this.setTool({ kind: 'invade', o, text: 'Clique no ponto onde a ameaça vai surgir' }); this.spawn(o); }
  async spawn(o) { if (this.edit) { (this.scn.threats = this.scn.threats || []).push(o); this.editMarks(); this.hud.threats(); return; } const r = await this.cmd({ c: 'invade', o }); if (r.ok) { toast(`${num(r.ok)}× ${SPECIES.find(s => s.key === o.sp).name}`, 'bad'); if (this.paused) toast('O jogo está pausado', 'warn'); } else toast(o.from === 'mutacao' ? 'Não há criaturas na cidade que possam virar essa espécie' : 'Não foi possível surgir nesse lugar', 'warn'); }
  escape() { const pop = this.root.querySelector('.pop'); if (pop) return pop.remove(); if (this.tool) this.setTool(null); else if (this.view.cam.follow) this.followSel(); else if (this.ins || this.view.selSq?.size) { this.view.selSq.clear(); this.select(null); this.hud.open(null); } else if (this.hud.tab) this.hud.open(null); else this.openMenu(); }
  openMenu() { if (this.playing) { this.menuPaused = this.paused; if (!this.paused) this.setSpeed(0); } this.active = false; this.menu.open('inicio'); }
  resume() { this.menu.close(); this.active = true; if (!this.menuPaused && !this.edit) this.setSpeed(this.lastSpeed || 1); }
  // ---------- editor de cenário ----------
  editMarks() { const s = this.scn; this.view.marks = [...regionMarks(s.regions), ...(s.threats || []).filter(t => t.from?.x !== undefined).map(t => ({ x: t.from.x, y: t.from.y, r: 14, s: 1, c: [1, .3, .22] })), ...(s.nests || []).filter(t => t.x !== undefined).map(t => ({ x: t.x, y: t.y, r: 10 + 9 * (t.lv || 1), s: 2, c: [1, .5, .2] })), ...(s.setup || []).flatMap(d => d.X !== undefined ? [{ x: d.x, y: d.y, r: 5 }, { x: d.X, y: d.Y, r: 5 }] : [{ x: d.x, y: d.y, r: 6 }])]; if (this.hud.tab === 'thr') this.hud.threats(); }
  editPanel() { return scenarioPanel(this); }
  testScenario() { const scn = structuredClone(this.scn); this.start({ ...this.last, scn, edit: null, saved: null }); }
  async saveScenario() { const f = h('input', { value: this.scn.title || 'Meu cenário', maxLength: 60, 'aria-label': 'Nome' }); const n = await dialog('Guardar cenário', h('label.fld', {}, 'Nome', f), [['Cancelar', null], ['Guardar', () => f.value.trim() || 'Meu cenário', 'main']]); if (!n) return; this.scn.title = n; this.scn.sid = this.scn.sid || 'c' + Date.now().toString(36); try { await this.store.put('scenarios', { id: this.scn.sid, title: n, city: this.city.id, cityName: this.city.name, scn: structuredClone(this.scn), at: Date.now() }); toast('Cenário guardado neste navegador', 'ok'); } catch (e) { toast('Não foi possível guardar: ' + e.message, 'bad'); } }
  // ---------- salvar ----------
  async save(slot, title) {
    const d = await this.host.ask({ m: 'save' }); if (!d || d.err) throw new Error(d?.err || 'sem resposta da simulação'); const c = this.view.cam, s = this.st; const r = await this.store.save(slot, { title, city: this.city.id, cityName: this.city.name, mission: this.mission?.id, scn: this.scn, t: d.meta.t, pop: s?.pop, hos: s?.hos, cam: { x: c.x, y: c.y, d: c.d, tilt: c.tilt, hd: c.hd } }, d); this.lastSave = r; return r;
  }
  async autosave() { if (this.saving || !this.playing || this.edit) return; this.saving = true; try { await this.save('auto', 'Salvamento automático'); } catch (e) { if (!this.saveWarn) { this.saveWarn = 1; toast('O salvamento automático não funciona neste navegador: ' + e.message, 'warn', 6000); } } this.saving = false; }
  async saveDialog() {
    if (this.edit) return this.saveScenario(); let l = []; try { l = (await this.store.list('saves')).filter(s => s.slot !== 'auto').sort((a, b) => b.at - a.at); } catch (e) { return toast('Este navegador não permite salvar: ' + e.message, 'bad'); }
    const f = h('input', { value: `${this.city.name}, dia ${1 + ((this.st?.t || 0) / 1440 | 0)} ${clock(this.st?.hour || 0)}`, maxLength: 60, 'aria-label': 'Nome' }), sel = h('select', {}, h('option', { value: '' }, 'Nova partida salva'), l.map(s => h('option', { value: s.slot, selected: s.slot === this.slot }, 'Substituir: ' + s.title))); const v = await dialog('Salvar partida', h('div', {}, h('label.fld', {}, 'Nome', f), l.length ? h('label.fld', {}, 'Onde', sel) : null), [['Cancelar', null], ['Salvar', () => ({ slot: sel.value || 's' + Date.now().toString(36), title: f.value.trim() || this.city.name }), 'main']]); if (!v) return; try { const r = await this.save(v.slot, v.title); this.slot = v.slot; toast(`Partida salva: ${r.wrote} ${r.wrote === 1 ? 'região gravada' : 'regiões gravadas'}${r.kept ? `, ${r.kept} sem mudança` : ''}`, 'ok'); } catch (e) { toast('Não foi possível salvar: ' + e.message, 'bad', 6000); }
  }
  async loadSlot(slot) { try { this.busy('Carregando partida', 'Lendo as regiões salvas', .1); const { head, saved } = await this.store.load(slot); await this.start({ id: head.city, scn: head.scn, saved, cam: head.cam, mission: CAMPAIGN.find(m => m.id === head.mission), slot }); } catch (e) { this.busy(); toast('Não foi possível carregar: ' + e.message, 'bad', 6000); } }
}
const game = window.ZAR = new Game(document.getElementById('app')); addEventListener('DOMContentLoaded', () => game.boot());
