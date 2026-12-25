// Classificação on-line: só a ligação. O jogo não tem servidor; enquanto `url` estiver vazia, `online` é falso, nada é enviado e a tela diz que não há classificação.
// Para ligar um servidor: preencher `url` e atender a dois endereços (detalhes em docs/TECNICO.md):
//   GET  {url}/desafios/{código}  → { lista: [{ nome, pontos, venceu, tempo }] }
//   POST {url}/desafios/{código}  ← prova({ nome }) → { posicao }
// O servidor não precisa confiar na pontuação enviada: a prova leva as ordens dadas, e `verify` (src/sim/replay.js) refaz a partida e compara.
export class Rank {
  constructor(o = {}) { this.url = (o.url || '').replace(/\/+$/, ''); this.fetch = o.fetch || ((...a) => fetch(...a)); this.ms = o.ms || 8000; this.sendMs = o.sendMs || 180000; } // quem recebe refaz a partida antes de responder: o envio espera bem mais que a consulta
  get online() { return !!this.url; }
  async ask(path, o, ms = this.ms) { if (!this.online) throw new Error('não há servidor de classificação'); const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await this.fetch(this.url + path, { ...o, signal: c.signal }); if (!r.ok) throw new Error('resposta ' + r.status); return await r.json(); } catch (e) { throw e.name === 'AbortError' ? new Error('sem resposta') : e; } finally { clearTimeout(t); } }
  async top(code) { const r = await this.ask('/desafios/' + encodeURIComponent(code)); if (!Array.isArray(r?.lista)) throw new Error('resposta inesperada'); return r.lista.filter(q => q && typeof q.nome === 'string' && Number.isFinite(q.pontos)).slice(0, 50).map(q => ({ nome: q.nome.slice(0, 24), pontos: Math.round(q.pontos), venceu: !!q.venceu, tempo: +q.tempo || 0 })); }
  // só partidas terminadas do desafio e jogadas de uma vez: depois de recarregar, as ordens não bastam para refazer tudo igual
  proof(sheet, tape, name = '') { if (!sheet?.day || !sheet.over || !tape) return null; if (sheet.ld) return null; return { v: 1, nome: String(name).trim().slice(0, 24), dia: sheet.day, codigo: sheet.code, resultado: { t: sheet.t, over: sheet.over }, ordens: tape }; }
  send(p) { return this.ask('/desafios/' + encodeURIComponent(p.codigo), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }, this.sendMs); }
}
