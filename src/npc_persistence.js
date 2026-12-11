// npc_persistence.js · MATRIX 0.3.0-modular · schema 3
// Persistência isolada e versionada da população (só dados lógicos serializáveis). Usa localStorage
// com chave própria por semente do mundo; não toca no IndexedDB nem em outros sistemas do projeto.
// Trata armazenamento indisponível, dados corrompidos (cópia de segurança) e versões incompatíveis.

export const POPULATION_SCHEMA=1;
export const storageKey=seed=>'matrix.population.v'+POPULATION_SCHEMA+':'+seed;

export function createMemoryBackend(){const map=new Map();return{getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{map.set(k,String(v));},removeItem:k=>{map.delete(k);},_map:map};}

function probe(backend){try{const k='__matrix_probe__';backend.setItem(k,'1');backend.removeItem(k);return true;}catch(error){return false;}}

export function validatePopulation(data){
  if(!data||typeof data!=='object')return'formato inválido';
  if(typeof data.schema!=='number')return'sem versão';
  if(!Array.isArray(data.people)||!data.people.length)return'lista de indivíduos ausente';
  if(!Number.isFinite(data.simNow))return'calendário inválido';
  const ids=new Set();
  for(const p of data.people){
    if(!p||typeof p.id!=='string'||!/^NPC-\d{6}$/.test(p.id))return'identificador inválido';
    if(ids.has(p.id))return'identificador duplicado '+p.id;ids.add(p.id);
    if(typeof p.name!=='string'||!p.name)return'nome inválido em '+p.id;
    if(!p.personality||!p.genome||!p.location||!Number.isFinite(p.birthMinute))return'dados incompletos em '+p.id;
    if(p.pregnancy&&!(Number.isFinite(p.pregnancy.conceivedAt)&&Number.isFinite(p.pregnancy.dueAt)))return'gestação inválida em '+p.id;
  }
  return null;
}

export function createPopulationStorage(seed,{backend=null}={}){
  let store=backend;
  if(!store){try{store=globalThis.localStorage||null;}catch(error){store=null;}}
  const available=!!store&&probe(store);
  if(!available)store=createMemoryBackend();
  const key=storageKey(seed);
  const api={
    key,available,persistent:available,lastError:null,
    load(){
      let raw=null;
      try{raw=store.getItem(key);}catch(error){api.lastError=error.message;return{status:'indisponivel',error:error.message};}
      if(!raw)return{status:'vazio'};
      let data;try{data=JSON.parse(raw);}catch(error){api.backupCorrupt(raw);return{status:'corrompido',error:'JSON inválido'};}
      if(typeof data.schema==='number'&&data.schema>POPULATION_SCHEMA)return{status:'incompativel',error:'versão '+data.schema+' é mais nova que '+POPULATION_SCHEMA};
      const problem=validatePopulation(data);
      if(problem){api.backupCorrupt(raw);return{status:'corrompido',error:problem};}
      return{status:'ok',data};
    },
    save(data){
      try{store.setItem(key,JSON.stringify({...data,schema:POPULATION_SCHEMA,savedAt:Date.now()}));api.lastError=null;return true;}
      catch(error){api.lastError=error.message;return false;}
    },
    clear(){try{store.removeItem(key);}catch(error){api.lastError=error.message;}},
    backupCorrupt(raw){try{store.setItem(key+':corrompido',typeof raw==='string'?raw:String(raw));}catch(error){api.lastError=error.message;}},
    rawBackend:store
  };
  return api;
}
