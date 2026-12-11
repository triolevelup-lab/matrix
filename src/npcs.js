// npcs.js · MATRIX 0.3.0-modular · schema 3
// Gerenciador da população: registro de indivíduos, ciclo de vida, passos de simulação, eventos,
// consultas espaciais e serialização. Serve de contexto (ctx) para cérebro, ações, social e
// reprodução, sem que esses módulos se importem entre si de forma circular.
import{CITY_HALF,WATER_Z,clamp,distance2D,worldToChunk,CHUNKS_SIDE}from'./core.js';
import{MIN_PER_DAY,CALENDAR_START,LifeCalendar}from'./npc_time.js';
import{FOUNDER_CONFIG,createFounder,phaseOf,ageOf,isAdult,serializePerson,restorePerson,formatId,serialOf,SEX_LABELS}from'./npc_person.js';
import{NpcNavigator,metersPerSimMinute,floorBase,Mover}from'./npc_navigation.js';
import{SocialSystem,coolDown}from'./npc_social.js';
import{ACTIONS,BRAIN_CONFIG,updateNeeds,updateEmotion,decide,learn,develop}from'./npc_brain.js';
import{startAction,updateAction}from'./npc_actions.js';
import{familyIntention,attemptConception,giveBirth,pregnancyProgress}from'./npc_reproduction.js';
import{selectTestHouse,modelIdFor,TYPE_LABELS}from'./interiors.js';

export const POPULATION_CONFIG={stepMinutes:5,maxStepsPerFrame:24,maxStepMinutes:60,historyLimit:300,chronicleLimit:600,spatialCell:32,farDistance:600};
// Marcos da vida: guardados à parte e nunca empurrados por eventos rotineiros.
export const MILESTONE_EVENTS=new Set(['founder_created','perceived_first','met','relationship_started','romance_declined','family_consent','family_declined','pregnancy','birth','naming','phase_change','relationship_change','conflict','population_reset']);
const FAVORITES=['explore','visit_building','observe','rest','converse','play'];

export class PopulationManager{
  constructor({world,nav,clock=null,calendar=null,bus=null,storage=null,config={}}){
    this.world=world;this.nav=nav;this.clock=clock;this.bus=bus;this.storage=storage;this.config={...POPULATION_CONFIG,...config};
    this.calendar=calendar||new LifeCalendar(CALENDAR_START);this.seed=world.seed;
    this.navigator=new NpcNavigator({world,nav});this.social=new SocialSystem(this);
    this.people=new Map();this.nextSerial=0;this.history=[];this.chronicle=[];this.historySerial=0;this.stats={births:0,pregnancies:0,conversations:0};
    this.simNow=this.calendar.totalMinutes;this.backlog=0;this.spatial=new Map();this.conceptionDays={};this.observer=null;
    this.storageStatus={status:'nenhum'};this.lastSaveReal=0;this.version=0;
  }
  // ── tempo e contexto ─────────────────────────────────────────────────────────────────────────
  get now(){return this.simNow;}
  get hour(){return Math.floor(((this.simNow%MIN_PER_DAY)+MIN_PER_DAY)%MIN_PER_DAY/60);}
  get darkness(){const m=((this.simNow%MIN_PER_DAY)+MIN_PER_DAY)%MIN_PER_DAY/60;return m<5||m>=21?1:m<7?(7-m)/2:m>=19?(m-19)/2:0;}
  formatDate(t){return this.calendar.format(t);}
  get(id){return id?this.people.get(id)||null:null;}
  list(){return[...this.people.values()];}
  ageOf(p){return ageOf(p,this.simNow);}
  phaseOf(p){return phaseOf(p,this.simNow);}
  isAdult(p){return isAdult(p,this.simNow);}
  commitment(type){return ACTIONS[type]?.commitment||.1;}
  pregnancyProgress(p){return pregnancyProgress(p,this.simNow);}
  familyIntention(p,partner){return familyIntention(p,partner,this);}
  learn(p,key,v){learn(p,key,v);}
  develop(p,kind,v){develop(p,kind,v,this.ageOf(p));}
  displayName(p){return p.name;}
  // ── parentesco ───────────────────────────────────────────────────────────────────────────────
  parentsOf(p){return[p.parents.mother,p.parents.father].filter(Boolean);}
  isChildOf(child,parent){return!!child&&!!parent&&this.parentsOf(child).includes(parent.id);}
  childrenOf(p){return p.children.map(id=>this.get(id)).filter(Boolean);}
  kinship(a,b){
    if(!a||!b||a===b)return null;
    const pa=this.parentsOf(a),pb=this.parentsOf(b),g=x=>x==='F';
    if(pa.includes(b.id))return g(b.sex)?'Mãe':'Pai';
    if(pb.includes(a.id))return g(b.sex)?'Filha':'Filho';
    if(pa.some(id=>pb.includes(id)))return g(b.sex)?'Irmã':'Irmão';
    const ga=pa.flatMap(id=>this.get(id)?this.parentsOf(this.get(id)):[]),gb=pb.flatMap(id=>this.get(id)?this.parentsOf(this.get(id)):[]);
    if(ga.includes(b.id))return g(b.sex)?'Avó':'Avô';
    if(gb.includes(a.id))return g(b.sex)?'Neta':'Neto';
    if(pa.some(id=>{const par=this.get(id);return par&&this.parentsOf(par).some(x=>pb.includes(x))&&!pb.includes(id);}))return g(b.sex)?'Tia':'Tio';
    if(pb.some(id=>{const par=this.get(id);return par&&this.parentsOf(par).some(x=>pa.includes(x))&&!pa.includes(id);}))return g(b.sex)?'Sobrinha':'Sobrinho';
    return null;
  }
  closeKin(a,b){return!!this.kinship(a,b);}
  // ── espaço ───────────────────────────────────────────────────────────────────────────────────
  sameSpace(a,b){const la=a.location,lb=b.location;return la.mode===lb.mode&&(la.mode==='outside'||(la.buildingId===lb.buildingId&&la.floor===lb.floor));}
  distance(a,b){return distance2D(a.location.x,a.location.z,b.location.x,b.location.z);}
  isNear(a,b,r){return this.sameSpace(a,b)&&this.distance(a,b)<=r;}
  canReach(p,o){return!!o&&(this.sameSpace(p,o)||!!this.navigator.interior(o.location.buildingId||'')||o.location.mode==='outside');}
  districtAt(x){const p=x.location?x.location:x;const d=this.world.query.getDistrictAt(p.x,p.z);return d?d.id:null;}
  areaAt(pt){const b=this.navigator.blockAt(pt.x,pt.z);return b?b.id:this.districtAt(pt);}
  noteDistrict(p,d){p.learning.districts=p.learning.districts||{};if(!p.learning.districts[d]){p.learning.districts[d]=this.simNow;p.memory.remember({type:'exploracao',text:'Conheci o bairro '+d+'.',importance:.42,valence:.3,place:d,shareable:true,key:'bairro:'+p.id+':'+d},this.simNow);}}
  clampToCity(pt){return{x:clamp(pt.x,-CITY_HALF+20,CITY_HALF-20),z:clamp(pt.z,-CITY_HALF+20,WATER_Z-20)};}
  _rebuildSpatial(){
    this.spatial.clear();const cell=this.config.spatialCell;
    for(const p of this.people.values()){if(p.location.mode!=='outside'||p.location.carriedBy)continue;const k=Math.floor(p.location.x/cell)+','+Math.floor(p.location.z/cell);if(!this.spatial.has(k))this.spatial.set(k,[]);this.spatial.get(k).push(p);}
  }
  nearbyPeople(p,radius){
    const out=[],l=p.location;
    if(l.mode==='inside'){for(const o of this.people.values())if(o!==p&&this.sameSpace(p,o)){const d=this.distance(p,o);if(d<=25)out.push({person:o,distance:d});}return out;}
    const cell=this.config.spatialCell,cx=Math.floor(l.x/cell),cz=Math.floor(l.z/cell),r=Math.ceil(radius/cell);
    for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++)for(const o of this.spatial.get((cx+dx)+','+(cz+dz))||[]){if(o===p)continue;const d=this.distance(p,o);if(d<=radius)out.push({person:o,distance:d});}
    for(const o of this.people.values())if(o.location.carriedBy&&o.location.mode==='outside'){const d=this.distance(p,o);if(d<=radius&&o.location.carriedBy!==p.id)out.push({person:o,distance:d});}
    return out.sort((a,b)=>a.distance-b.distance);
  }
  nearbyBuildings(p,radius){
    const l=p.location,cx=worldToChunk(l.x),cz=worldToChunk(l.z),out=[];
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=CHUNKS_SIDE||z>=CHUNKS_SIDE)continue;for(const b of this.world.getChunk(x,z).buildings)if(modelIdFor(b)){const d=distance2D(l.x,l.z,b.entrance.x,b.entrance.z);if(d<=radius)out.push({b,d});}}
    return out.sort((a,b)=>a.d-b.d).map(e=>e.b);
  }
  distanceToBuilding(p,b){return p.location.mode==='inside'&&p.location.buildingId===b.id?0:distance2D(p.location.x,p.location.z,b.entrance.x,b.entrance.z)+(p.location.mode==='inside'?15:0);}
  distanceToHome(p){const b=p.home&&this.world.registry.get(p.home.buildingId);return b?this.distanceToBuilding(p,b):0;}
  distanceToRemembered(p,rel){const t=rel.lastSeenAt||(rel.knownHome&&this.world.registry.get(rel.knownHome)?.entrance);return t?distance2D(p.location.x,p.location.z,t.x,t.z):200;}
  atHome(p){return!!p.home&&p.location.mode==='inside'&&p.location.buildingId===p.home.buildingId;}
  homeRoom(p,kind){
    if(!p.home)return null;const floor=p.home.floor||0,plan=this.navigator.floorPlan(p.home.buildingId,floor);if(!plan)return null;
    const apt=p.home.apartment,rooms=plan.routes.map(r=>r.room).filter(r=>!apt||r.includes(apt));
    const pick=kind==='rest'?rooms.find(r=>/quarto/.test(r)):rooms.find(r=>/sala/.test(r))||rooms.find(r=>/corredor|hall/.test(r));
    return{floor,roomId:pick||rooms[0]};
  }
  atHomeRoom(p,home){if(!this.atHome(p)||p.location.floor!==home.floor)return false;const plan=this.navigator.floorPlan(p.home.buildingId,home.floor),room=plan&&plan.roomAt(p.location.x,p.location.z);return!!room&&room.id===home.roomId;}
  fleePoint(p,other,dist){
    if(p.location.mode==='inside'){const b=this.world.registry.get(p.location.buildingId);return b?{kind:'point',...this.navigator.doorStep(b)}:null;}
    const dx=p.location.x-other.location.x,dz=p.location.z-other.location.z,len=Math.hypot(dx,dz)||1;
    return{kind:'point',...this.clampToCity({x:p.location.x+dx/len*dist,z:p.location.z+dz/len*dist})};
  }
  playSpot(p,rng){
    if(p.location.mode==='inside'){const g=this.navigator.floorGraph(p.location.buildingId,p.location.floor);if(!g||!g.nodes.length)return null;const n=g.nodes[rng.int(0,g.nodes.length-1)];return{kind:'building',buildingId:p.location.buildingId,floor:p.location.floor,point:{x:n.x,z:n.z}};}
    const home=p.home&&this.world.registry.get(p.home.buildingId);if(!home)return null;
    const door=this.navigator.doorStep(home),n={x:home.entrance.x-home.x,z:home.entrance.z-home.z},len=Math.hypot(n.x,n.z)||1;
    const spot={x:door.x+n.x/len*rng.float(1,4)+(n.z/len)*rng.float(-3,3),z:door.z+n.z/len*rng.float(1,4)-(n.x/len)*rng.float(-3,3)};
    return this.navigator.segmentHitsBuilding(spot,spot,0)?{kind:'point',...door}:{kind:'point',...spot};
  }
  speed(p){const age=this.ageOf(p);return metersPerSimMinute(this.clock?this.clock.speed:6)*(age<12?.8:age>=65?.85:1)*(p.pregnancy&&this.pregnancyProgress(p)>.66?.85:1);}
  applyOp(p,op){
    const l=p.location,now=this.simNow,b=this.world.registry.get(op.buildingId);
    if(op.op==='enter'){Object.assign(l,{mode:'inside',buildingId:op.buildingId,floor:0,y:0,x:op.x,z:op.z});
      const own=p.home&&p.home.buildingId===op.buildingId;
      p.memory.remember({type:'lugar',text:(own?'Entrei em casa':'Entrei em '+op.buildingId+' ('+(TYPE_LABELS[b.type]||b.type)+')')+'.',importance:own?.05:(p.learning.buildings[op.buildingId]?.15:.4),valence:.1,people:[],place:op.buildingId,shareable:!own&&!p.learning.buildings[op.buildingId],key:own?null:'visita:'+p.id+':'+op.buildingId},now);
      this.logEvent('entered_building',p.name+' entrou em '+(own?'sua casa':'uma construção')+' ('+op.buildingId+', '+(TYPE_LABELS[b.type]||b.type).toLowerCase()+').',[p.id]);}
    else if(op.op==='exit'){Object.assign(l,{mode:'outside',buildingId:null,floor:0,y:0,roomId:null,x:op.x,z:op.z});this.logEvent('exited_building',p.name+' saiu de '+op.buildingId+'.',[p.id]);}
    else if(op.op==='floor'){Object.assign(l,{floor:op.floor,y:floorBase(op.floor),x:op.x,z:op.z});p.memory.remember({type:'lugar',text:(op.via==='elevador'?'Peguei o elevador':'Usei a escada')+' até o andar '+(op.floor+1)+' de '+op.buildingId+'.',importance:.1,valence:.02},now);}
  }
  // ── descrições usadas pelos diálogos e pela interface ────────────────────────────────────────
  describePlace(p){const l=p.location;if(l.mode==='inside'){const plan=this.navigator.floorPlan(l.buildingId,l.floor),room=plan&&plan.roomAt(l.x,l.z);return(room?room.name.toLowerCase():'este lugar')+' de '+l.buildingId;}const d=this.world.query.getDistrictAt(l.x,l.z);return d?'o bairro '+d.id+' ('+d.label.toLowerCase()+')':'esta região';}
  districtLabel(p){const d=this.world.query.getDistrictAt(p.location.x,p.location.z);if(!d)return'outros bairros';const n=this.world.districts[(d.gz*6+((d.gx+1)%6))];return'o bairro '+n.id;}
  homeDescription(o){if(!o.home)return'lugar nenhum fixo';const b=this.world.registry.get(o.home.buildingId);return b?b.id+' ('+(TYPE_LABELS[b.type]||b.type).toLowerCase()+' no bairro '+b.districtId+')':'uma casa aqui perto';}
  describeLooks(o){const ph=this.phaseOf(o).id,who=ph==='adulto'||ph==='idoso'?(o.sex==='F'?'mulher':'homem'):ph==='adolescente'?'adolescente':'criança';return who+' de cabelo '+o.appearance.hairColor;}
  describeLocation(p){
    const l=p.location;
    if(l.carriedBy){const c=this.get(l.carriedBy);return'no colo de '+(c?c.name:'alguém');}
    if(l.mode==='inside'){const b=this.world.registry.get(l.buildingId),plan=this.navigator.floorPlan(l.buildingId,l.floor),room=plan&&plan.roomAt(l.x,l.z);return l.buildingId+' · '+(TYPE_LABELS[b?.type]||'')+' · andar '+(l.floor+1)+(room?' · '+room.name:'');}
    const d=this.world.query.getDistrictAt(l.x,l.z);return'rua · '+(d?d.id+' '+d.label:'—');
  }
  favoriteActivity(p){
    let best=null,bv=.05;for(const k of FAVORITES){const v=p.learning.bias[k]||0;if(v>bv){bv=v;best=k;}}
    if(best)return best;const per=p.personality;
    return this.ageOf(p)<12?'play':per.curiosity>.65?'explore':per.sociability>.6?'converse':per.introversion>.6?'observe':'rest';
  }
  // ── eventos ──────────────────────────────────────────────────────────────────────────────────
  logEvent(type,text,people=[]){
    const entry={id:++this.historySerial,at:this.simNow,date:this.calendar.format(this.simNow),type,text,people:people.slice()};
    this.history.push(entry);if(this.history.length>this.config.historyLimit)this.history.shift();
    if(MILESTONE_EVENTS.has(type)){this.chronicle.push(entry);if(this.chronicle.length>this.config.chronicleLimit)this.chronicle.shift();}
    if(type==='birth')this.stats.births++;if(type==='pregnancy')this.stats.pregnancies++;if(type==='conversation_ended')this.stats.conversations++;
    this.version++;if(this.bus)this.bus.emit('npc:event',entry);return entry;
  }
  // ── criação ──────────────────────────────────────────────────────────────────────────────────
  allocateId(){let id;do{id=formatId(++this.nextSerial);}while(this.people.has(id));return id;}
  usedNames(){return new Set(this.list().map(p=>p.name.toLowerCase()));}
  addPerson(p){
    if(this.people.has(p.id))throw new Error('ID de NPC duplicado: '+p.id);
    if(this.usedNames().has(p.name.toLowerCase()))throw new Error('Nome de NPC duplicado: '+p.name);
    p.phaseId=this.phaseOf(p).id;p.location.districtId=this.districtAt(p);this.people.set(p.id,p);this.nextSerial=Math.max(this.nextSerial,serialOf(p.id));this.version++;return p;
  }
  founderHomes(){
    const first=selectTestHouse(this.world),others=this.world.buildings.filter(b=>b.type==='casa'&&b.id!==first.id).sort((a,b)=>distance2D(first.x,first.z,a.x,a.z)-distance2D(first.x,first.z,b.x,b.z)||(a.id<b.id?-1:1));
    return[first,others[0]];
  }
  createFounders(){
    const now=this.simNow,homes=this.founderHomes();
    [FOUNDER_CONFIG.adam,FOUNDER_CONFIG.eve].forEach((cfg,i)=>{
      const home=homes[i],door=this.navigator.doorStep(home),n={x:home.entrance.x-home.x,z:home.entrance.z-home.z},len=Math.hypot(n.x,n.z)||1;
      const p=createFounder(cfg,{seed:this.seed,now,home:{buildingId:home.id,floor:0},x:door.x+n.x/len*1.5,z:door.z+n.z/len*1.5,heading:Math.atan2(n.x,n.z)});
      this.addPerson(p);
      p.memory.remember({type:'origem',text:'Comecei minha vida na cidade, morando em '+home.id+'.',importance:.9,valence:.3,place:home.id,pinned:true},now);
      p.life.push({at:now,text:'Fundador(a) da população · casa '+home.id});
      this.logEvent('founder_created',p.name+' ('+p.id+', '+SEX_LABELS[p.sex].toLowerCase()+', '+Math.floor(this.ageOf(p))+' anos) passou a viver na cidade, em '+home.id+'.',[p.id]);
    });
    this.nextSerial=Math.max(this.nextSerial,2);
  }
  // ── conversas (chamadas pelo SocialSystem) ────────────────────────────────────────────────────
  beginConversation(p,conv,other){
    if(p.action&&p.action.type!=='converse')p.memory.remember({type:'interrupcao',text:'Interrompi "'+p.action.label+'" para conversar com '+other.name+'.',importance:.1,valence:0,people:[other.id]},this.simNow);
    p.action={type:'converse',label:'Conversar · '+other.name,targetId:other.id,conversationId:conv.id,phase:'talking',startedAt:this.simNow,mover:new Mover(),data:{}};
    p.intent='Conversar com '+other.name;p.goal='Companhia de '+other.name;
    p.heading=Math.atan2(other.location.x-p.location.x,other.location.z-p.location.z);
  }
  finishConversation(p,conv,valence){
    const otherId=conv.participants.find(id=>id!==p.id);
    learn(p,'converse',valence);learn(p,'talk:'+otherId,valence);
    p.lastAction={type:'converse',label:'Conversar',status:'done',valence:+valence.toFixed(2),at:this.simNow};
    p.action=null;p.brain.nextDecisionAt=this.simNow;p.brain.cooldowns['talk:'+otherId]=this.simNow+90;
  }
  // ── ciclo ────────────────────────────────────────────────────────────────────────────────────
  // Processa minutos simulados em passos limitados por quadro; o excedente fica acumulado (nada se perde).
  update(simMinutes){
    if(Number.isFinite(simMinutes)&&simMinutes>0)this.backlog+=simMinutes;
    const{stepMinutes,maxStepsPerFrame,maxStepMinutes}=this.config;let steps=0;
    while(this.backlog>1e-6&&steps<maxStepsPerFrame){
      const ideal=this.backlog/(maxStepsPerFrame-steps),dt=Math.min(this.backlog,clamp(ideal,stepMinutes,maxStepMinutes));
      this._step(dt);this.backlog-=dt;steps++;
    }
    return steps;
  }
  // Simulação acelerada sem quadros (testes e avanço controlado): mesma lógica, passos maiores.
  fastForward(minutes,step=30){let left=minutes;while(left>1e-6){const dt=Math.min(step,left);this.calendar.advance(dt);this._step(dt);left-=dt;}if(this.clock)this.clock.minutes=this.calendar.minuteOfDay;}
  _step(dt){
    this.simNow+=dt;const now=this.simNow;
    this._rebuildSpatial();
    for(const p of this.people.values()){
      updateNeeds(p,dt,this);updateEmotion(p,dt);
      if(this.ageOf(p)<2){this._carry(p);continue;}
      if(p.action&&p.action.type!=='converse'){const r=updateAction(p,dt,this);if(['done','failed'].includes(r.status))this._complete(p,r);}
      const busy=p.action&&p.action.type==='converse';
      if(!busy&&(!p.action||now>=p.brain.nextDecisionAt)){
        const d=decide(p,this,{force:!p.action});
        if(d){if(p.action)this._interrupt(p,d);startAction(p,d,this);}
        const far=this.observer&&distance2D(this.observer.x,this.observer.z,p.location.x,p.location.z)>this.config.farDistance;
        p.brain.nextDecisionAt=now+(this.ageOf(p)<12?BRAIN_CONFIG.childInterval:BRAIN_CONFIG.decisionInterval)*(far?2:1);
      }
      if(p.location.mode==='inside'){const plan=this.navigator.floorPlan(p.location.buildingId,p.location.floor),room=plan&&plan.roomAt(p.location.x,p.location.z);p.location.roomId=room?room.id:null;}
      p.location.districtId=this.districtAt(p);
      if((now|0)%60<dt)p.memory.forget(now);
    }
    this.social.update(dt);
    this._separate();
    this._lifecycle(now,dt);
    for(const p of this.people.values())if(p.location.carriedBy)this._carry(p);
  }
  _carry(p){
    let cg=this.get(p.caregiverId);
    if(!cg){cg=this.parentsOf(p).map(id=>this.get(id)).find(Boolean)||null;p.caregiverId=cg?cg.id:null;}
    if(!cg)return;
    p.action=p.action&&p.action.type==='carried'?p.action:{type:'carried',label:'No colo de '+cg.name,phase:'carried',startedAt:this.simNow,mover:new Mover(),data:{}};
    p.intent='No colo de '+cg.name;p.goal='Receber cuidado';
    const off=.28;Object.assign(p.location,{mode:cg.location.mode,buildingId:cg.location.buildingId,floor:cg.location.floor,y:cg.location.y,roomId:cg.location.roomId,x:cg.location.x+Math.sin(cg.heading)*off,z:cg.location.z+Math.cos(cg.heading)*off,carriedBy:cg.id});p.heading=cg.heading;
  }
  _interrupt(p,d){p.memory.remember({type:'interrupcao',text:'Interrompi "'+p.action.label+'" para: '+d.label+'.',importance:.12,valence:0},this.simNow);}
  _complete(p,r){
    const a=p.action,now=this.simNow;
    learn(p,a.type,r.valence);
    if(a.targetId&&['approach','talk'].includes(a.type))learn(p,'talk:'+a.targetId,r.valence);
    if(a.type==='explore'){p.stats.explorations++;this.develop(p,'explore',r.valence);if(r.status==='done'&&a.data.area){p.learning.places[a.data.area]=(p.learning.places[a.data.area]||0)+1;this.noteDistrict(p,this.districtAt(p));}}
    if(r.status==='failed'){
      p.memory.remember({type:'falha',key:a.type,text:'Não consegui: '+a.label+(r.reason?' ('+r.reason+')':'')+'.',importance:.25,valence:-.3,people:a.targetId&&this.get(a.targetId)?[a.targetId]:[]},now);
      const key=a.type==='explore'&&a.target?'explore:'+this.areaAt(a.target):a.type==='visit_building'?'visit:'+a.targetId:a.type==='seek_company'?'seek:'+a.targetId:a.type;
      p.brain.cooldowns[key]=now+120;
    }
    p.lastAction={type:a.type,label:a.label,status:r.status,valence:+(r.valence||0).toFixed(2),at:now,reason:r.reason||null};
    p.action=null;p.brain.nextDecisionAt=now;
  }
  _separate(){
    for(const list of this.spatial.values())for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i],b=list[j],talking=a.action?.conversationId&&a.action.conversationId===b.action?.conversationId,min=talking?1.1:.7;
      const dx=b.location.x-a.location.x,dz=b.location.z-a.location.z,d=Math.hypot(dx,dz);
      if(d<min){const push=(min-d)/2,nx=d>1e-6?dx/d:1,nz=d>1e-6?dz/d:0;a.location.x-=nx*push;a.location.z-=nz*push;b.location.x+=nx*push;b.location.z+=nz*push;}
    }
  }
  _lifecycle(now,dt){
    for(const p of[...this.people.values()]){
      const phase=this.phaseOf(p);
      if(phase.id!==p.phaseId){
        const before=p.phaseId;p.phaseId=phase.id;
        if(before){p.life.push({at:now,text:'Tornou-se '+phase.label.toLowerCase()});p.memory.remember({type:'crescimento',text:'Agora sou '+phase.label.toLowerCase()+'.',importance:.5,valence:.2,pinned:phase.id==='adulto'},now);this.logEvent('phase_change',p.name+' entrou na fase: '+phase.label.toLowerCase()+' ('+Math.floor(this.ageOf(p))+' anos).',[p.id]);}
        if(this.ageOf(p)>=2&&p.location.carriedBy){p.location.carriedBy=null;p.action=null;p.brain.nextDecisionAt=now;}
      }
      if(p.pregnancy&&now>=p.pregnancy.dueAt)giveBirth(p,this);
    }
    const day=Math.floor(now/MIN_PER_DAY);
    if(day!==this._lastCoolDay){this._lastCoolDay=day;for(const p of this.people.values())for(const rel of Object.values(p.relationships))coolDown(rel,now);}
    for(const p of this.people.values()){
      if(p.sex!=='F'||!this.isAdult(p)||p.pregnancy)continue;
      for(const rel of Object.values(p.relationships)){
        if(!rel.partner||!rel.familyConsentAt)continue;const partner=this.get(rel.id);if(!partner)continue;
        const key=p.id+'|'+partner.id;if(this.conceptionDays[key]===day)continue;
        const result=attemptConception(p,partner,this);if(result.ok)this.conceptionDays[key]=day; // uma tentativa por dia quando todas as condições são atendidas
      }
    }
  }
  // ── estatísticas ─────────────────────────────────────────────────────────────────────────────
  counts(){
    const list=this.list(),pairs=new Set(),friends=new Set();
    for(const p of list)for(const r of Object.values(p.relationships)){const k=[p.id,r.id].sort().join('|');if(r.partner)pairs.add(k);if(r.friendship>.35&&!r.family)friends.add(k);}
    const age=p=>this.ageOf(p);
    return{total:list.length,male:list.filter(p=>p.sex==='M').length,female:list.filter(p=>p.sex==='F').length,children:list.filter(p=>age(p)<12).length,adolescents:list.filter(p=>age(p)>=12&&age(p)<18).length,adults:list.filter(p=>age(p)>=18).length,pregnant:list.filter(p=>p.pregnancy).length,relationships:pairs.size,friendships:friends.size,births:this.stats.births,conversations:this.stats.conversations};
  }
  // ── persistência ─────────────────────────────────────────────────────────────────────────────
  serialize(){return{seed:this.seed,simNow:this.simNow,nextSerial:this.nextSerial,people:this.list().map(serializePerson),history:this.history.slice(-200),chronicle:this.chronicle.slice(),historySerial:this.historySerial,stats:{...this.stats},conceptionDays:{...this.conceptionDays},socialSerial:this.social.serial};}
  restore(data){
    this.people.clear();this.social.conversations.clear();
    this.simNow=Number(data.simNow);this.calendar.totalMinutes=this.simNow;this.backlog=0;
    for(const raw of data.people){const p=restorePerson(raw);this.people.set(p.id,p);}
    this.nextSerial=Math.max(Number(data.nextSerial)||0,...this.list().map(p=>serialOf(p.id)));
    this.history=Array.isArray(data.history)?data.history:[];this.chronicle=Array.isArray(data.chronicle)?data.chronicle:[];this.historySerial=Number(data.historySerial)||this.history.length;
    this.stats={births:0,pregnancies:0,conversations:0,...(data.stats||{})};this.conceptionDays={...(data.conceptionDays||{})};this.social.serial=Number(data.socialSerial)||0;
    for(const p of this.people.values()){p.brain.nextDecisionAt=this.simNow;p.speech=null;}
    this.version++;
  }
  loadOrCreate(){
    if(this.storage){
      const res=this.storage.load();this.storageStatus=res;
      if(res.status==='ok'&&res.data.seed===this.seed){try{this.restore(res.data);return'carregada';}catch(error){this.storageStatus={status:'corrompido',error:error.message};this.storage.backupCorrupt&&this.storage.backupCorrupt('restore: '+error.message);}}
    }
    this.people.clear();this.history=[];this.chronicle=[];this.stats={births:0,pregnancies:0,conversations:0};this.nextSerial=0;
    this.createFounders();this.save();return'criada';
  }
  save(){if(!this.storage)return false;const ok=this.storage.save(this.serialize());this.storageStatus={status:ok?'salvo':'erro',error:ok?null:this.storage.lastError,at:this.simNow};return ok;}
  maybeSave(realNow,interval=30000){if(realNow-this.lastSaveReal>=interval){this.lastSaveReal=realNow;return this.save();}return false;}
  // Reinicia somente a população (e o calendário de vida). O mundo não é tocado.
  resetPopulation(){
    this.people.clear();this.social.conversations.clear();this.history=[];this.chronicle=[];this.historySerial=0;this.stats={births:0,pregnancies:0,conversations:0};this.conceptionDays={};
    this.nextSerial=0;this.simNow=CALENDAR_START;this.calendar.totalMinutes=CALENDAR_START;this.backlog=0;if(this.clock)this.clock.minutes=this.calendar.minuteOfDay;
    if(this.storage)this.storage.clear();
    this.createFounders();this.logEvent('population_reset','A população foi reiniciada pelo observador.',[]);this.save();this.version++;
  }
}
