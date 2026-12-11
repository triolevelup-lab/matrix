// npc_tests.js · MATRIX 0.3.0-modular · schema 3
// Grupo N — NPCs e vida autônoma. Os testes lógicos usam populações isoladas (armazenamento em
// memória, nunca o save do usuário). Os testes ao vivo verificam visual, câmera e isolamento na página.
import{assert,distance2D,rectContains,sleepFrame,CITY_HALF}from'./core.js';
import{SimulationTime,LifeCalendar,MIN_PER_DAY,MIN_PER_YEAR,CALENDAR_START}from'./npc_time.js';
import{TRAITS,createPerson}from'./npc_person.js';
import{PopulationManager}from'./npcs.js';
import{perceive,generateCandidates,evaluate,decide}from'./npc_brain.js';
import{startAction}from'./npc_actions.js';
import{getRel,SOCIAL_CONFIG}from'./npc_social.js';
import{conceptionCheck,attemptConception,pregnancyProgress,REPRO_CONFIG}from'./npc_reproduction.js';
import{Mover,buildFloorGraph,VEHICLE_INTERFACE}from'./npc_navigation.js';
import{createPopulationStorage,createMemoryBackend,storageKey,POPULATION_SCHEMA}from'./npc_persistence.js';
import{CollisionWorld}from'./collision.js';

function runCase(name,fn){const start=performance.now();try{const detail=fn();return{name,ok:true,detail:detail||'OK',ms:performance.now()-start};}catch(error){return{name,ok:false,detail:error.message,ms:performance.now()-start};}}

export class NpcTestSuite{
  constructor({world,nav}){this.world=world;this.nav=nav;}
  fresh(){const backend=createMemoryBackend(),pop=new PopulationManager({world:this.world,nav:this.nav,storage:createPopulationStorage(this.world.seed,{backend})});pop.loadOrCreate();pop._backend=backend;return pop;}
  // Coloca duas pessoas lado a lado na rua (estado controlado para testes).
  place(pop,a,b,dist=5){const x=a.location.x,z=a.location.z;Object.assign(b.location,{mode:'outside',buildingId:null,floor:0,y:0,x:x+dist,z});a.action=b.action=null;pop._rebuildSpatial();}
  couple(pop,a,b){const now=pop.now;for(const[p,o]of[[a,b],[b,a]]){const r=getRel(p,o.id,now);Object.assign(r,{knowledge:1,familiarity:.9,trust:.9,friendship:.85,affinity:.85,affection:.9,romance:.85,knowsName:true,partner:true,partnerSince:now-400*MIN_PER_DAY,familyConsentAt:now});p.personality.familyDesire=.9;}}
  walkable(plan,a,b){const c=new CollisionWorld(this.world);c.setInternalColliders(plan.colliders);c.setMode('internal');let cur={x:a.x,y:plan.base+1.6,z:a.z};for(let i=0;i<500;i++){const dx=b.x-cur.x,dz=b.z-cur.z,d=Math.hypot(dx,dz);if(d<.05)return true;const k=Math.min(.1,d)/d;cur=c.resolve(cur,{x:cur.x+dx*k,y:cur.y,z:cur.z+dz*k});}return Math.hypot(b.x-cur.x,b.z-cur.z)<.1;}
  insideAnyBuilding(x,z){const ch=this.world.query.getChunkAt(x,z);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const b of this.world.getChunk(ch.cx+dx,ch.cz+dz).buildings)if(rectContains(b.bounds,x,z,-.15))return b.id;return null;}

  runStatic(){return[
    runCase('N1 · dois fundadores com identidade própria',()=>{const pop=this.fresh(),list=pop.list(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');
      assert(list.length===2,'Esperados 2 fundadores, há '+list.length);assert(a&&a.name==='Adão'&&a.sex==='M','Adão incorreto');assert(e&&e.name==='Eva'&&e.sex==='F','Eva incorreta');
      assert(new Set(list.map(p=>p.id)).size===2&&new Set(list.map(p=>p.name)).size===2,'Registros duplicados');
      for(const p of list){assert(pop.phaseOf(p).id==='adulto','Fundador não adulto');assert(p.home&&this.world.registry.get(p.home.buildingId),'Sem casa');assert(p.memory!==null&&Object.keys(p.relationships).length===0,'Relação inicial predefinida');}
      assert(a.home.buildingId!==e.home.buildingId,'Moram juntos por definição');
      return'Adão '+a.id+' ('+Math.floor(pop.ageOf(a))+' anos, '+a.home.buildingId+') · Eva '+e.id+' ('+Math.floor(pop.ageOf(e))+' anos, '+e.home.buildingId+') · nenhuma relação inicial';}),
    runCase('N2 · novos identificadores e nomes únicos',()=>{const pop=this.fresh(),id1=pop.allocateId(),id2=pop.allocateId();
      assert(id1==='NPC-000003'&&id2==='NPC-000004','Sequência inesperada '+id1+' '+id2);
      const base=pop.get('NPC-000001'),mk=(id,name)=>createPerson({id,name,sex:'F',seed:'t',birthMinute:pop.now,genome:base.genome});
      let dupId=false,dupName=false;try{pop.addPerson(mk('NPC-000001','Outra'));}catch(e){dupId=true;}try{pop.addPerson(mk(id1,'Eva'));}catch(e){dupName=true;}
      assert(dupId&&dupName,'Duplicatas não bloqueadas');return id1+', '+id2+' · ID e nome duplicados recusados';}),
    runCase('N3 · personalidades individuais influenciam avaliações',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');
      for(const p of[a,e])for(const t of TRAITS)assert(p.personality[t]>=0&&p.personality[t]<=1,t+' fora de [0,1]');
      assert(Math.abs(a.personality.introversion-(1-a.personality.extroversion))<1e-9,'Introversão incoerente');
      const diff=TRAITS.filter(t=>Math.abs(a.personality[t]-e.personality[t])>.05).length;assert(diff>=8,'Personalidades parecidas demais ('+diff+')');
      const percept=perceive(a,pop),cand={type:'explore',target:{x:a.location.x+60,z:a.location.z},area:'X',districtId:'D22',distance:60};a.needs.stimulation=.3;
      a.personality.curiosity=.95;const hi=evaluate(a,cand,percept,pop).score;a.personality.curiosity=.05;const lo=evaluate(a,cand,percept,pop).score;
      assert(hi>lo+.2,'Curiosidade não altera a utilidade de explorar');return diff+' de '+TRAITS.length+' traços diferentes · explorar: '+hi.toFixed(2)+' (curioso) vs '+lo.toFixed(2);}),
    runCase('N4 · cérebro gera e avalia possibilidades',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,12);
      const percept=perceive(a,pop),cands=generateCandidates(a,percept,pop),types=new Set(cands.map(c=>c.type));
      assert(types.size>=5,'Poucas possibilidades: '+[...types].join(','));assert(types.has('approach')||types.has('talk'),'Não considerou a pessoa percebida');
      const d=decide(a,pop,{force:true});assert(d&&d.factors.length&&d.alternatives.length&&d.reason,'Decisão sem fatores registrados');
      return cands.length+' candidatas ('+[...types].join(', ')+') · escolheu "'+d.label+'"';}),
    runCase('N5 · necessidades influenciam escolhas',()=>{const pop=this.fresh(),a=pop.get('NPC-000001');
      a.needs.energy=.03;a.needs.stimulation=.9;const tired=decide(a,pop,{force:true});
      a.needs.energy=1;a.needs.stimulation=.02;a.needs.comfort=1;a.needs.safety=1;const bored=decide(a,pop,{force:true});
      assert(tired.type==='rest','Exausto não escolheu descansar ('+tired.type+')');assert(['explore','visit_building','observe'].includes(bored.type)&&bored.type!=='rest','Entediado escolheu '+bored.type);
      return'exausto → '+tired.label+' · descansado e entediado → '+bored.label;}),
    runCase('N6 · memória influencia decisões futuras',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,8);
      const r=getRel(a,e.id,pop.now);Object.assign(r,{knowledge:1,familiarity:.5,knowsName:true});a.needs.social=.3;
      const cand={type:'approach',targetId:e.id,distance:8},percept=perceive(a,pop),before=evaluate(a,cand,percept,pop).score,invBefore=pop.social.evaluateInvitation(a,e).score;
      for(let i=0;i<4;i++)a.memory.remember({type:'conflito',text:'Brigamos feio.',importance:.8,valence:-.8,people:[e.id]},pop.now);
      const after=evaluate(a,cand,percept,pop).score,invAfter=pop.social.evaluateInvitation(a,e).score;
      assert(after<before-.15&&invAfter<invBefore-.15,'Lembranças negativas não reduziram a disposição');
      return'aproximar-se de Eva: '+before.toFixed(2)+' → '+after.toFixed(2)+' · aceitar convite: '+invBefore.toFixed(2)+' → '+invAfter.toFixed(2);}),
    runCase('N7 · ação pode ser interrompida e substituída',()=>{const pop=this.fresh(),a=pop.get('NPC-000001');a.needs.energy=.9;
      const obs=decide(a,pop,{force:true});startAction(a,{...obs,cand:{type:'observe'},label:'Observar o ambiente'},pop);assert(a.action.type==='observe','Ação inicial não iniciada');
      a.needs.energy=.01;const d=decide(a,pop);assert(d&&d.type==='rest'&&d.interrupted==='observe','Não interrompeu observar para descansar');
      a.needs.energy=.9;startAction(a,{...d,cand:{type:'observe'},label:'Observar o ambiente'},pop);a.needs.energy=.85;const kept=decide(a,pop);
      return'observar → interrompido por "'+d.label+'" (utilidade '+(d.score).toFixed(2)+')'+(kept?'':' · sem urgência, a ação atual é mantida');}),
    runCase('N8 · sem rotina fixa por horário',()=>{const pop=this.fresh(),a=pop.get('NPC-000001');
      const percept=perceive(a,pop),cands=generateCandidates(a,percept,pop),score=t=>{pop.simNow=t;const p2=perceive(a,pop);return cands.map(c=>evaluate(a,c,p2,pop).score.toFixed(6)).join(',');};
      const base=Math.floor(pop.now/MIN_PER_DAY)*MIN_PER_DAY;assert(score(base+10*60)===score(base+15*60),'A hora do dia mudou utilidades com o mesmo estado (agenda oculta)');
      const pop2=this.fresh(),byDay=[];for(let d=0;d<6;d++){pop2.fastForward(MIN_PER_DAY,10);byDay.push(pop2.list().map(p=>p.action?p.action.type:'—').join('/'));}
      assert(new Set(byDay).size>=2,'Mesmas ações no mesmo horário todos os dias');
      return'mesmo estado às 10h e 15h → utilidades idênticas · ações às 08h em 6 dias: '+byDay.join(' | ');}),
    runCase('N9 · memória individual, retenção e serialização',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');
      assert(a.memory!==e.memory,'Memória compartilhada');a.memory.remember({type:'teste',text:'Só Adão sabe disso.',importance:.9,valence:.2,key:'segredo'},pop.now);
      assert(a.memory.hasKey('segredo')&&!e.memory.hasKey('segredo'),'Eva acessou memória de Adão');
      a.memory.remember({type:'encontro',text:'Marco fixado.',importance:.9,valence:.5,pinned:true,key:'fixo'},pop.now);
      for(let i=0;i<300;i++)a.memory.remember({type:'trivial',text:'Detalhe '+i,importance:.36,valence:0},pop.now+i);
      assert(a.memory.episodic.length<=80,'Limite de memória ignorado');assert(a.memory.hasKey('fixo')&&a.memory.hasKey('segredo'),'Memórias importantes foram descartadas');
      const copy=JSON.parse(JSON.stringify(a.memory.serialize()));assert(copy.episodic.length===a.memory.episodic.length,'Serialização incompleta');
      return'memórias independentes · '+a.memory.episodic.length+'/80 episódicas após 300 triviais · marcos preservados';}),
    runCase('N10 · percepção, convite, conversa e relações',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,10);
      const seen=perceive(a,pop).people.map(s=>s.id);assert(seen.includes(e.id),'Adão não percebeu Eva a 10 m');
      Object.assign(e.needs,{energy:.05,social:.9});e.action={type:'rest',phase:'resting',label:'Descansar',mover:new Mover(),data:{}};
      const refused=pop.social.evaluateInvitation(e,a);assert(!refused.accept,'Aceitou exausta e descansando');
      e.action=null;Object.assign(e.needs,{energy:.95,social:.05});const accepted=pop.social.evaluateInvitation(e,a);assert(accepted.accept,'Recusou mesmo solitária');
      this.place(pop,a,e,1.5);a.needs.energy=e.needs.energy=.95;const res=pop.social.invite(a,e);assert(res.accepted,'Convite não aceito');
      let guard=0;while(pop.social.conversations.size&&guard++<100)pop.social.update(SOCIAL_CONFIG.turnMinutes);
      const conv=res.conversation;assert(conv.turns.length>=2,'Conversa curta demais');
      const lines=conv.turns.flatMap(t=>t.lines);assert(lines.every(l=>typeof l==='string'&&l.length>3),'Falas vazias');assert(conv.turns[0].topic==='apresentacao','Primeiro assunto não foi apresentação');
      assert(a.memory.about(e.id).some(m=>m.type==='conversa')&&e.memory.about(a.id).some(m=>m.type==='conversa'),'Participantes sem lembrança própria');
      const ra=getRel(a,e.id,pop.now),re=getRel(e,a.id,pop.now);assert(ra.knowsName&&re.knowsName&&ra.familiarity>0&&re.familiarity>0,'Relação não mudou');
      assert(pop.history.some(h=>h.type==='conversation_started')&&pop.history.some(h=>h.type==='conversation_ended'),'Eventos de conversa ausentes');
      return conv.turns.length+' turnos · "'+lines[0]+'" / "'+lines[1]+'" · familiaridade '+ra.familiarity.toFixed(2);}),
    runCase('N11 · reprodução só com todas as condições e consentimento mútuo',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,1.5);this.couple(pop,a,e);
      const reasons=()=>conceptionCheck(e,a,pop).reasons.join(', ');
      assert(conceptionCheck(e,a,pop).ok,'Condições completas recusadas: '+reasons());
      getRel(a,e.id,pop.now).familyConsentAt=null;assert(/consentimento/.test(reasons()),'Sem consentimento de Adão e ainda assim permitido');getRel(a,e.id,pop.now).familyConsentAt=pop.now;
      const desire=e.personality.familyDesire,aff=getRel(e,a.id,pop.now).affection;e.personality.familyDesire=0;getRel(e,a.id,pop.now).affection=0;assert(/não quer mais/.test(reasons()),'Eva sem vontade e ainda assim permitido');e.personality.familyDesire=desire;getRel(e,a.id,pop.now).affection=aff;
      const birth=e.birthMinute;e.birthMinute=pop.now-16*MIN_PER_YEAR;assert(/não é adulto/.test(reasons()),'Menor de idade permitido');e.birthMinute=birth;
      this.place(pop,a,e,60);assert(/não estão juntos/.test(reasons()),'Separados e ainda assim permitido');this.place(pop,a,e,1.5);
      const res=attemptConception(e,a,pop,0);assert(res.conceived&&e.pregnancy,'Concepção não registrada');
      assert(Math.abs((e.pregnancy.dueAt-e.pregnancy.conceivedAt)/MIN_PER_DAY-REPRO_CONFIG.gestationDays)<1e-9,'Duração da gestação incorreta');
      return'bloqueios: sem consentimento, sem vontade, menor, separados · gestação de '+REPRO_CONFIG.gestationDays+' dias simulados';}),
    runCase('N12 · gestação, nascimento, nome e genética',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,1.5);this.couple(pop,a,e);attemptConception(e,a,pop,0);
      pop.fastForward(100*MIN_PER_DAY,120);const prog=pregnancyProgress(e,pop.now);assert(e.pregnancy&&Math.abs(prog-100/270)<.01,'Progresso incorreto: '+prog.toFixed(3));assert(pop.people.size===2,'Nascimento precoce');
      pop.fastForward(e.pregnancy.dueAt-pop.now+60,120);assert(pop.people.size===3,'Esperado exatamente 1 nascimento, há '+(pop.people.size-2));
      const child=pop.get('NPC-000003');assert(child&&!e.pregnancy,'Criança ausente ou gestação ativa');
      pop.fastForward(3*MIN_PER_DAY,120);assert(pop.people.size===3,'Nascimento duplicado');
      assert(child.parents.mother===e.id&&child.parents.father===a.id&&e.children.includes(child.id)&&a.children.includes(child.id),'Pais não registrados');
      assert(!['adão','eva'].includes(child.name.toLowerCase())&&child.namedBy&&pop.chronicle.some(h=>h.type==='naming'&&/escolheram o nome/.test(h.text)),'Nome não escolhido pelos pais');
      assert(e.genome.eyes.includes(child.genome.eyes[0])&&a.genome.eyes.includes(child.genome.eyes[1])&&e.genome.hair.includes(child.genome.hair[0])&&a.genome.hair.includes(child.genome.hair[1]),'Alelos não vieram de ambos');
      const same=TRAITS.filter(t=>t!=='introversion'&&(child.genome.predispositions[t]===a.personality[t]||child.genome.predispositions[t]===e.personality[t])).length;assert(same<3,'Predisposições copiadas de um genitor');
      assert(pop.phaseOf(child).id==='recem_nascido'&&child.location.carriedBy===e.id,'Recém-nascido com fase ou cuidado incorretos');
      return child.name+' ('+child.id+', '+(child.sex==='F'?'filha':'filho')+') · olhos '+child.appearance.eyeColor+' ['+child.genome.eyes+'] · cabelo '+child.appearance.hairColor+' · nome proposto por '+pop.get(child.namedBy.proposer).name;}),
    runCase('N13 · crescimento e anos de simulação sem inconsistências',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,1.5);this.couple(pop,a,e);attemptConception(e,a,pop,0);
      pop.fastForward(e.pregnancy.dueAt-pop.now+60,240);const child=pop.list().find(p=>p.generation===1);const phases=[pop.phaseOf(child).id];
      for(let y=0;y<3;y++){pop.fastForward(MIN_PER_YEAR,720);const ph=pop.phaseOf(child).id;if(phases.at(-1)!==ph)phases.push(ph);}
      child.birthMinute-=10*MIN_PER_YEAR;pop.fastForward(2*MIN_PER_DAY,720);const ph=pop.phaseOf(child).id;if(phases.at(-1)!==ph)phases.push(ph);
      assert(phases.join('>')==='recem_nascido>bebe>crianca>adolescente','Sequência de fases: '+phases.join('>'));
      for(const p of pop.list()){assert(Number.isFinite(p.location.x)&&Number.isFinite(p.location.z)&&Math.abs(p.location.x)<=CITY_HALF&&Math.abs(p.location.z)<=CITY_HALF,p.name+' em posição inválida');assert(Math.abs(pop.ageOf(p)-(pop.now-p.birthMinute)/MIN_PER_YEAR)<1e-9,'Idade inconsistente');for(const v of Object.values(p.needs))assert(v>=0&&v<=1,'Necessidade fora da faixa');}
      assert(!child.location.carriedBy,'Criança ainda carregada');assert(new Set(pop.list().map(p=>p.id)).size===pop.people.size,'IDs repetidos');
      return'fases: '+phases.join(' → ')+' · '+(pop.now/MIN_PER_YEAR).toFixed(1)+' anos simulados · '+pop.people.size+' pessoas consistentes';}),
    runCase('N14 · rotas externas válidas, sem atravessar construções',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002'),N=pop.navigator;
      const tower=this.world.buildings.find(b=>b.type==='torre_residencial');
      for(const dest of[e.home.buildingId,tower.id]){const r=N.routeOutside(a.location,N.doorStep(this.world.registry.get(dest)));assert(r.ok,'Sem rota até '+dest);for(let i=1;i<r.points.length;i++){const hit=N.segmentHitsBuilding(r.points[i-1],r.points[i]);assert(!hit,'Rota até '+dest+' atravessa '+hit);}}
      const p={location:{...a.location},heading:0},plan=N.planJourney(p.location,{kind:'point',...N.doorStep(tower)}),m=new Mover();m.set(plan.steps);let t=0,last={...p.location},stall=0;
      while(m.active&&t<20000){m.advance(p,30,pop.speed(a),()=>{});t+=30;const moved=distance2D(last.x,last.z,p.location.x,p.location.z);stall=moved<.01?stall+1:0;assert(stall<3,'Agente preso');assert(!this.insideAnyBuilding(p.location.x,p.location.z),'Posição dentro de construção');last={...p.location};}
      assert(!m.active,'Não chegou ao destino');
      pop.fastForward(2*MIN_PER_DAY,5);for(const x of pop.list())if(x.location.mode==='outside')assert(!this.insideAnyBuilding(x.location.x,x.location.z),x.name+' dentro de uma construção pelo lado de fora');
      return'casa de Eva e torre '+tower.id+' sem cruzar edifícios · viagem de '+Math.round(plan.length)+' m em '+Math.round(t/60)+' h simuladas';}),
    runCase('N15 · navegação interna lógica (portas, escadas, elevador)',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002'),N=pop.navigator;
      const tower=this.world.buildings.find(b=>b.type==='torre_residencial'&&b.elevator&&b.floors>=10),targets=[{b:e.home.buildingId,floor:1},{b:tower.id,floor:6}],log=[];
      for(const t of targets){
        const p={...a,location:{...a.location},heading:0},plan=N.planJourney(p.location,{kind:'building',buildingId:t.b,floor:t.floor,roomId:N.floorPlan(t.b,t.floor).routes.at(-1).room});assert(plan.ok,'Sem plano para '+t.b+': '+plan.reason);
        const ops=[];const m=new Mover();m.set(plan.steps);let guard=0,prev=null;
        while(m.active&&guard++<5000){const before={...p.location};m.advance(p,5,pop.speed(a),op=>{ops.push(op.op+(op.via?'/'+op.via:''));pop.applyOp(p,op);});
          if(p.location.mode==='inside'&&before.mode==='inside'&&before.floor===p.location.floor){const fp=N.floorPlan(p.location.buildingId,p.location.floor);assert(this.walkable(fp,before,p.location),'Atravessou parede em '+t.b+' andar '+(t.floor+1));}}
        assert(p.location.mode==='inside'&&p.location.buildingId===t.b&&p.location.floor===t.floor,'Não chegou ao andar '+(t.floor+1)+' de '+t.b);log.push(t.b+': '+ops.join(' → '));
        const back=N.planJourney(p.location,{kind:'point',...N.doorStep(this.world.registry.get(t.b))});const m2=new Mover();m2.set(back.steps);guard=0;while(m2.active&&guard++<5000)m2.advance(p,5,pop.speed(a),op=>pop.applyOp(p,op));
        assert(p.location.mode==='outside','Não saiu de '+t.b);
      }
      const g=buildFloorGraph(N.floorPlan(tower.id,6));
      return log.join(' · ')+' · retorno à rua OK · grafo do andar 7: '+g.nodes.length+' nós';}),
    runCase('N16 · persistência: salvar, recarregar, corrupção e reinício',()=>{const pop=this.fresh(),a=pop.get('NPC-000001'),e=pop.get('NPC-000002');this.place(pop,a,e,1.5);this.couple(pop,a,e);attemptConception(e,a,pop,0);pop.fastForward(3*MIN_PER_DAY,30);
      a.memory.remember({type:'teste',text:'Lembrança persistente.',importance:.9,valence:.4,pinned:true,key:'persist'},pop.now);
      pop.save();pop.save();const backend=pop._backend,reload=new PopulationManager({world:this.world,nav:this.nav,storage:createPopulationStorage(this.world.seed,{backend})});
      assert(reload.loadOrCreate()==='carregada','Não carregou o save');assert(reload.people.size===pop.people.size,'Indivíduos duplicados ou perdidos');
      const ra=reload.get('NPC-000001'),re=reload.get('NPC-000002');assert(ra&&re&&ra.name==='Adão','IDs não restaurados');
      assert(ra.memory.hasKey('persist'),'Memória não restaurada');assert(getRel(ra,'NPC-000002',reload.now,false)?.partner,'Relação não restaurada');
      assert(re.pregnancy&&re.pregnancy.dueAt===e.pregnancy.dueAt,'Gestação não restaurada');assert(reload.now===pop.now,'Calendário não restaurado');
      const key=storageKey(this.world.seed);backend.setItem(key,'{quebrado');const broken=new PopulationManager({world:this.world,nav:this.nav,storage:createPopulationStorage(this.world.seed,{backend})});
      assert(broken.loadOrCreate()==='criada'&&broken.people.size===2&&backend.getItem(key+':corrompido')==='{quebrado','Dados corrompidos não tratados');
      backend.setItem(key,JSON.stringify({...pop.serialize(),schema:POPULATION_SCHEMA+5}));const newer=createPopulationStorage(this.world.seed,{backend}).load();assert(newer.status==='incompativel','Versão mais nova não detectada');
      const sig=this.world.seed+':'+this.world.buildings.length+':'+this.world.buildings[10].x;reload.fastForward(MIN_PER_DAY,60);reload.resetPopulation();
      assert(reload.people.size===2&&reload.now===CALENDAR_START&&this.world.seed+':'+this.world.buildings.length+':'+this.world.buildings[10].x===sig,'Reinício alterou o mundo ou não recriou os fundadores');
      return'save duplo sem duplicar · IDs, memórias, relação, gestação e calendário restaurados · corrupção e versão nova tratadas · reinício preserva o mundo';}),
    runCase('N17 · calendário, pausa e aceleração',()=>{const clock={minutes:480,speed:6},time=new SimulationTime({clock}),t0=time.calendar.totalMinutes;
      time.setMultiplier(0);time.update(1);assert(time.calendar.totalMinutes===t0&&clock.minutes===480,'Pausa não congelou');
      const steps={};for(const m of[1,10,100]){time.setMultiplier(m);const before=time.calendar.totalMinutes;time.update(1);steps[m]=time.calendar.totalMinutes-before;}
      assert(steps[1]===6&&steps[10]===60&&steps[100]===600,'Aceleração incorreta '+JSON.stringify(steps));assert(!time.setMultiplier(7),'Aceitou velocidade inválida');
      assert(clock.minutes===time.calendar.minuteOfDay,'Relógio dessincronizado');
      const cal=new LifeCalendar(0),d=cal.dateOf(400*MIN_PER_DAY+13*60);assert(d.year===2&&d.month===2&&d.day===11&&d.hour===13,'Data incorreta '+JSON.stringify(d));
      const pop=this.fresh(),input=1500,beforeBacklog=pop.backlog,startNow=pop.now;const n=pop.update(input);assert(n<=pop.config.maxStepsPerFrame,'Passos sem limite');
      assert(Math.abs((pop.now-startNow)+pop.backlog-beforeBacklog-input)<1e-6,'Tempo perdido no processamento limitado');
      return'pausa 0 · 1× +6 · 10× +60 · 100× +600 min/s · '+n+' passos no quadro, '+pop.backlog.toFixed(0)+' min aguardando (nada perdido)';}),
    runCase('N18 · veículos identificados como etapa futura',()=>{assert(VEHICLE_INTERFACE.status==='futuro','Status inesperado');for(const k of['identifyVehicle','reserveSeat','board','alight','transport','setDestination']){const r=VEHICLE_INTERFACE[k]();assert(r.ok===false&&/não implementado/.test(r.reason),k+' finge funcionar');}return'interface reservada; todas as operações respondem "não implementado"';})
  ];}

  async runLive({population,npcRender,renderer,controls,interior,time}){
    if(!population||!npcRender||!renderer||!controls)return[{name:'N20 · testes ao vivo',ok:false,detail:'Sistemas de NPC não disponíveis nesta página',ms:0}];
    const results=[],userPose=controls.getPose(),wasInside=interior&&interior.active;if(wasInside)interior.exit();
    const a=population.get('NPC-000001')||population.list()[0],e=population.get('NPC-000002')||population.list()[1];
    try{
      const target=a.location.mode==='outside'?a:e.location.mode==='outside'?e:null;
      if(target){const l=target.location;controls.setPose({x:l.x-6,y:4,z:l.z-6,yaw:Math.atan2(6,6),pitch:-.35});}
      for(let i=0;i<6;i++)await sleepFrame();
      results.push(runCase('N20 · modelos visuais e nomes acima da cabeça',()=>{
        assert(target,'Nenhum fundador está na rua agora (ambos dentro de construções); repita o teste mais tarde');
        const rig=npcRender.rigs.get(target.id);assert(rig&&rig.root.parent===npcRender.group,'Modelo de '+target.name+' ausente perto da câmera');
        assert(rig.label&&rig.labelText.startsWith(target.name)&&rig.label.material.depthTest===true,'Nome ausente ou visível através de paredes');
        let meshes=0;rig.root.traverse(o=>{if(o.isMesh)meshes++;});assert(meshes>=15,'Humanoide simplificado demais ('+meshes+' partes)');
        const other=target===a?e:a,keyA=npcRender._key(target,population.now),keyB=npcRender._key(other,population.now);assert(keyA!==keyB,'Modelos de Adão e Eva idênticos');
        return target.name+': '+meshes+' partes, etiqueta "'+target.name+'" com teste de profundidade · '+npcRender.stats.visible+' visível(is)';}));
      const pose=controls.getPose(),wasActive=interior.active;population.update(120);for(let i=0;i<5;i++)await sleepFrame();
      results.push(runCase('N21 · NPCs não controlam a câmera observadora',()=>{const now=controls.getPose();assert(Math.hypot(now.x-pose.x,now.y-pose.y,now.z-pose.z)<1e-6&&now.yaw===pose.yaw,'A câmera mudou com a simulação dos NPCs');assert(interior.active===wasActive&&!renderer.interior,'O InteriorController foi acionado pelos NPCs');return'120 min simulados de vida sem alterar a câmera nem o interior visível';}));
      const house=interior.building;interior.goTo(house);await sleepFrame();const entered=interior.enter();for(let i=0;i<4;i++)await sleepFrame();
      results.push(runCase('N22 · isolamento: NPCs externos ocultos no interior',()=>{assert(entered,'Não entrou na casa de teste');const ctx=npcRender._context();assert(ctx.inside&&ctx.buildingId===house.id,'Contexto interior não detectado');
        for(const p of population.list()){const vis=npcRender.isVisible(p);if(p.location.mode==='outside')assert(!vis,p.name+' (na rua) apareceria dentro da casa');}
        const fakeIn={location:{mode:'inside',buildingId:house.id,floor:0,x:0,z:0}},fakeOther={location:{mode:'inside',buildingId:house.id,floor:1,x:0,z:0}};
        assert(npcRender.isVisible(fakeIn)&&!npcRender.isVisible(fakeOther),'Regra de andar incorreta');
        return'dentro de '+house.id+': '+npcRender.stats.visible+' NPC(s) visível(is), todos no mesmo andar · externos ocultos';}));
    }finally{if(interior.active)interior.exit();controls.setPose(userPose);}
    return results;
  }
}
