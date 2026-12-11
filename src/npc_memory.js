// npc_memory.js · MATRIX 0.3.0-modular · schema 3
// Memória individual: curto prazo (situação imediata, expira), episódica (acontecimentos importantes,
// com retenção por importância e recência) e o vínculo com a memória social (relações ficam em
// person.relationships, ver npc_social.js). Cada indivíduo tem sua própria instância.
import{clamp}from'./core.js';
import{MIN_PER_DAY}from'./npc_time.js';

export const MEMORY_LIMITS={shortTerm:14,shortTermTtl:8*60,episodic:80,retentionHalfLifeDays:120};

export class NpcMemory{
  constructor(data={}){
    this.shortTerm=Array.isArray(data.shortTerm)?data.shortTerm.slice(-MEMORY_LIMITS.shortTerm):[];
    this.episodic=Array.isArray(data.episodic)?data.episodic.slice():[];
    this.serial=Number(data.serial)||0;
    const byId=new Map(this.episodic.map(m=>[m.id,m]));this.shortTerm=this.shortTerm.map(m=>byId.get(m.id)||m);
  }
  // Registra uma experiência. Importância >= 0,35 (ou fixada) também entra na memória episódica.
  remember(entry,now){
    const item={
      id:++this.serial,at:now,type:entry.type||'evento',text:String(entry.text||''),
      importance:clamp(Number(entry.importance)||0,0,1),valence:clamp(Number(entry.valence)||0,-1,1),
      people:(entry.people||[]).slice(),place:entry.place||null,pinned:!!entry.pinned,shareable:!!entry.shareable,
      key:entry.key||null,source:entry.source||'experiencia',from:entry.from||null,sharedWith:[]
    };
    this.shortTerm.push(item);if(this.shortTerm.length>MEMORY_LIMITS.shortTerm)this.shortTerm.shift();
    if(item.importance>=.35||item.pinned){this.episodic.push(item);this._enforceLimit(now);}
    return item;
  }
  retention(item,now){
    if(item.pinned)return Infinity;
    const ageDays=Math.max(0,(now-item.at)/MIN_PER_DAY);
    return item.importance*(.35+.65*Math.pow(.5,ageDays/MEMORY_LIMITS.retentionHalfLifeDays))+Math.abs(item.valence)*.15;
  }
  _enforceLimit(now){
    while(this.episodic.length>MEMORY_LIMITS.episodic){
      let worst=-1,worstScore=Infinity;
      this.episodic.forEach((item,i)=>{const s=this.retention(item,now);if(s<worstScore){worstScore=s;worst=i;}});
      if(worst<0||worstScore===Infinity)break;
      this.episodic.splice(worst,1);
    }
  }
  forget(now){this.shortTerm=this.shortTerm.filter(item=>now-item.at<=MEMORY_LIMITS.shortTermTtl);}
  hasKey(key){return!!key&&(this.episodic.some(m=>m.key===key)||this.shortTerm.some(m=>m.key===key));}
  about(personId){return this.episodic.filter(m=>m.people.includes(personId));}
  // Sentimento acumulado sobre alguém: média de valência ponderada por importância e recência.
  sentimentAbout(personId,now){
    let sum=0,weight=0;
    for(const m of this.episodic){if(!m.people.includes(personId))continue;const w=m.importance*(m.pinned?1:Math.pow(.5,Math.max(0,now-m.at)/MIN_PER_DAY/60));sum+=m.valence*w;weight+=w;}
    return weight>0?clamp(sum/weight,-1,1):0;
  }
  recentFailures(type,now,windowMinutes=6*60){return this.shortTerm.filter(m=>m.type==='falha'&&m.key===type&&now-m.at<=windowMinutes).length;}
  // Notícias que podem ser contadas a alguém que ainda não as ouviu desta pessoa.
  shareableFor(personId,now){return this.episodic.filter(m=>m.shareable&&!m.people.includes(personId)&&!m.sharedWith.includes(personId)&&now-m.at<30*MIN_PER_DAY).sort((a,b)=>b.importance-a.importance);}
  important(n=8,now=0){return this.episodic.slice().sort((a,b)=>(b.pinned-a.pinned)||(this.retention(b,now)-this.retention(a,now))).slice(0,n);}
  serialize(){return{shortTerm:this.shortTerm.map(m=>({...m,people:m.people.slice(),sharedWith:m.sharedWith.slice()})),episodic:this.episodic.map(m=>({...m,people:m.people.slice(),sharedWith:m.sharedWith.slice()})),serial:this.serial};}
}
