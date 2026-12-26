// Persistência no navegador (IndexedDB): partidas em blocos de 512 m, cidades importadas e cenários criados.
// O salvamento é incremental: só regrava os blocos cuja assinatura mudou desde a última gravação do mesmo espaço.
// o motivo dado pelo navegador vem em inglês e não ajuda: traduz e diz o que fazer
const why = e => e?.name === 'QuotaExceededError' ? new Error('acabou o espaço que o navegador reserva para o jogo. Apague partidas antigas e tente de novo.') : ['SecurityError', 'InvalidStateError', 'NotAllowedError', 'UnknownError'].includes(e?.name) ? new Error('o armazenamento está bloqueado nesta página. Se estiver jogando por um link ou em janela anônima, abra o arquivo index.html para poder salvar.') : e;
const open = () => new Promise((ok, no) => {
  if (typeof indexedDB === 'undefined') return no(new Error('Este navegador não oferece IndexedDB'));
  const r = indexedDB.open('zar', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('saves', { keyPath: 'slot' }); d.createObjectStore('chunks'); d.createObjectStore('cities', { keyPath: 'id' }); d.createObjectStore('scenarios', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(why(r.error)); r.onblocked = () => no(new Error('Banco bloqueado por outra aba'));
});
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(why(r.error)); });
const done = t => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(why(t.error) || new Error('Gravação cancelada')); });
export class Store {
  db() { return this.p || (this.p = open().catch(e => { this.p = null; throw why(e); })); }
  async list(s) { return req((await this.db()).transaction(s).objectStore(s).getAll()); }
  async get(s, k) { return req((await this.db()).transaction(s).objectStore(s).get(k)); }
  async put(s, v) { const t = (await this.db()).transaction(s, 'readwrite'); t.objectStore(s).put(v); return done(t); }
  async del(s, k) { const t = (await this.db()).transaction(s, 'readwrite'); t.objectStore(s).delete(k); return done(t); }
  // grava uma partida; devolve quantos blocos precisaram ser regravados
  async save(slot, head, d) {
    const db = await this.db(), old = (await this.get('saves', slot))?.sig || {}, sig = {}; let wrote = 0, kept = 0;
    const t = db.transaction(['saves', 'chunks'], 'readwrite'), C = t.objectStore('chunks');
    for (const k in d.chunks) { const c = d.chunks[k]; sig[k] = c.h; if (old[k] === c.h) kept++; else { C.put(c, slot + '|' + k); wrote++; } }
    for (const k in old) if (!(k in sig)) C.delete(slot + '|' + k);
    t.objectStore('saves').put({ ...head, slot, sig, meta: d.meta, at: Date.now() }); await done(t); return { wrote, kept };
  }
  async load(slot) {
    const s = await this.get('saves', slot); if (!s) throw new Error('Partida não encontrada'); const C = (await this.db()).transaction('chunks').objectStore('chunks'), chunks = {};
    await Promise.all(Object.keys(s.sig).map(async k => { chunks[k] = await req(C.get(slot + '|' + k)); if (!chunks[k]) throw new Error('Partida incompleta: falta o bloco ' + k); })); return { head: s, saved: { meta: s.meta, chunks } };
  }
  async drop(slot) { const s = await this.get('saves', slot); if (!s) return; const t = (await this.db()).transaction(['saves', 'chunks'], 'readwrite'); for (const k in s.sig) t.objectStore('chunks').delete(slot + '|' + k); t.objectStore('saves').delete(slot); return done(t); }
}
export const prefs = { get() { try { return JSON.parse(localStorage.getItem('zar') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('zar', JSON.stringify({ ...this.get(), ...o })); } catch { /* sem armazenamento: vale só nesta visita */ } } };
