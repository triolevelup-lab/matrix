// npc_brain.js · MATRIX 0.3.0-modular · schema 3
// Cérebro artificial de cada indivíduo: percepção → necessidades e emoções → ações candidatas →
// avaliação de utilidade (necessidades × personalidade × memória × relações × aprendizado) →
// escolha com inércia/interrupção → registro dos fatores → aprendizado com o resultado.
// Não há agenda por horário: a hora do dia só entra como condição percebida (escuridão).
import{clamp,makeRng}from'./core.js';
import{MIN_PER_DAY}from'./npc_time.js';
import{getRel,relScore,SOCIAL_CONFIG}from'./npc_social.js';
import{TRAITS}from'./npc_person.js';

export const NEEDS=[
  {id:'energy',label:'Energia / sono'},{id:'social',label:'Interação social'},{id:'stimulation',label:'Curiosidade / estímulo'},
  {id:'comfort',label:'Conforto'},{id:'safety',label:'Segurança'},{id:'health',label:'Saúde'},{id:'care',label:'Cuidado recebido',childOnly:true}
];
// Necessidades previstas, desativadas até existir uma fonte real de recursos (economia/suprimentos).
export const FUTURE_NEEDS=[{id:'hunger',label:'Fome',requires:'sistema de recursos e economia'},{id:'hydration',label:'Hidratação',requires:'sistema de recursos e economia'}];

export const ACTIONS={
  rest:{label:'Descansar',verb:'descansando',commitment:.35},
  go_home:{label:'Voltar para casa',verb:'voltando para casa',commitment:.12},
  explore:{label:'Explorar uma área',verb:'explorando',commitment:.1},
  visit_building:{label:'Entrar em uma construção',verb:'visitando uma construção',commitment:.15},
  observe:{label:'Observar o ambiente',verb:'observando',commitment:.05},
  seek_company:{label:'Buscar companhia',verb:'procurando companhia',commitment:.12},
  approach:{label:'Aproximar-se de alguém',verb:'aproximando-se',commitment:.1},
  talk:{label:'Iniciar conversa',verb:'puxando conversa',commitment:.2},
  converse:{label:'Conversar',verb:'conversando',commitment:.6},
  avoid:{label:'Evitar alguém',verb:'evitando alguém',commitment:.15},
  care_child:{label:'Cuidar de criança',verb:'cuidando de criança',commitment:.3},
  follow_caregiver:{label:'Acompanhar responsável',verb:'acompanhando o responsável',commitment:.1},
  play:{label:'Brincar por perto',verb:'brincando',commitment:.08},
  carried:{label:'No colo',verb:'no colo',commitment:1}
};
export const BRAIN_CONFIG={decisionInterval:20,childInterval:30,exploreRadius:{adulto:170,idoso:110,adolescente:120},distanceCost:.0011,biasWeight:.25,learningRate:.15,noise:.04};

// ── necessidades e emoções ───────────────────────────────────────────────────────────────────
export function updateNeeds(p,minutes,ctx){
  const h=minutes/60,n=p.needs,per=p.personality,a=p.action,age=ctx.ageOf(p),atHome=ctx.atHome(p),dark=ctx.darkness;
  const resting=a&&a.type==='rest'&&a.phase==='resting',moving=a&&a.phase==='travel',outside=p.location.mode==='outside'&&!p.location.carriedBy;
  const late=p.pregnancy&&ctx.pregnancyProgress(p)>.66?1.25:1;
  n.energy+=resting?.13*h*(atHome?1:.6):-.05*h*(moving?1.25:1)*late*(age<12?1.15:1);
  if(!(a&&a.type==='converse'))n.social-=.015*h*(.5+per.sociability)*(age<2?.3:1)*(resting?.35:1);
  n.stimulation-=.03*h*(.5+per.curiosity)*(resting?.3:1);
  n.comfort+=atHome?.05*h:resting?.03*h:-.015*h-(outside?.02*h*dark:0);
  n.safety+=outside&&dark>.5?-.03*h*(1-per.riskTolerance)*dark:.06*h;
  n.health+=n.energy<.12?-.02*h:n.care<.2&&age<12?-.01*h:.01*h;
  if(age<12)n.care-=(age<2?.1:.035)*h;else n.care=1;
  for(const k of Object.keys(n))n[k]=clamp(n[k],0,1);
}
export function updateEmotion(p,minutes){
  const n=p.needs,e=p.emotion,h=Math.min(1,minutes/60);
  const recent=p.memory.shortTerm.slice(-4),events=recent.length?recent.reduce((s,m)=>s+m.valence*m.importance,0)/recent.length:0;
  const target=clamp((n.energy+n.social+n.stimulation+n.comfort+n.safety)/5*2-1+events*.6+(n.health-1)*.5,-1,1);
  e.valence+=(target-e.valence)*.25*h;
  const stressTarget=clamp((1-n.safety)*.5+(1-n.energy)*.25+Math.max(0,-events)*.6+(p.pregnancy?.05:0),0,1);
  e.stress+=(stressTarget-e.stress)*.3*h;e.arousal+=(clamp(.3+n.energy*.4+(1-n.stimulation)*.2,0,1)-e.arousal)*.3*h;
  e.label=n.energy<.25?'cansado':e.stress>.55?'tenso':n.social<.25?'solitario':n.stimulation<.25?'entediado':e.valence>.45?(e.arousal>.6?'animado':'contente'):e.valence<-.3?'triste':'tranquilo';
}
export const readiness=p=>clamp(.4*p.needs.energy+.3*(p.emotion.valence+1)/2+.3*p.personality.sociability,0,1);

// ── percepção ────────────────────────────────────────────────────────────────────────────────
// Só registra o que é observável: presença, posição, ação visível, fase da vida. Não lê a mente de ninguém.
export function perceive(p,ctx){
  const now=ctx.now,people=[];
  for(const{person:o,distance}of ctx.nearbyPeople(p,SOCIAL_CONFIG.perceptionOutside)){
    const rel=getRel(p,o.id,now),firstSight=rel.knowledge===0;
    rel.knowledge=clamp(rel.knowledge+(firstSight?.1:.002),0,1);rel.lastSeen=now;rel.lastSeenAt={x:o.location.x,z:o.location.z,mode:o.location.mode,buildingId:o.location.buildingId,floor:o.location.floor};
    if(o.location.mode==='inside'&&o.location.buildingId===o.home?.buildingId)rel.knownHome=rel.knownHome||o.home.buildingId;
    if(firstSight&&!rel.knowsName){
      p.memory.remember({type:'avistamento',text:'Vi alguém que eu não conhecia ('+ctx.describeLooks(o)+').',importance:.45,valence:.1,people:[o.id]},now);
      ctx.logEvent('perceived_first',p.name+' avistou '+o.name+' pela primeira vez.',[p.id,o.id]);
    }
    people.push({id:o.id,person:o,distance,conversing:o.action?.type==='converse',phase:ctx.phaseOf(o).id,carried:!!o.location.carriedBy});
  }
  const buildings=p.location.mode==='outside'?ctx.nearbyBuildings(p,70).filter(b=>b.id!==p.home?.buildingId).slice(0,5):[];
  return{people,buildings,atHome:ctx.atHome(p),darkness:ctx.darkness,districtId:ctx.districtAt(p)};
}

// ── ações candidatas ─────────────────────────────────────────────────────────────────────────
export function generateCandidates(p,percept,ctx){
  const now=ctx.now,age=ctx.ageOf(p),out=[],cool=k=>(p.brain.cooldowns[k]||0)>now;
  if(age<2)return[{type:'carried'}];
  out.push({type:'rest'},{type:'observe'});
  if(p.home&&!percept.atHome)out.push({type:'go_home'});
  const child=age<12;
  if(child){
    const cg=ctx.get(p.caregiverId);if(cg&&!ctx.isNear(p,cg,15))out.push({type:'follow_caregiver',targetId:cg.id});
    out.push({type:'play'});
  }else{
    const radius=BRAIN_CONFIG.exploreRadius[ctx.phaseOf(p).id]||150;
    const rng=makeRng(ctx.seed,p.id,'explore',p.brain.decisions);
    if(p.location.mode==='outside'||!cool('explore')){
      for(let i=0;i<3;i++){const ang=rng.next()*Math.PI*2,dist=radius*(.35+.65*rng.next()),pt=ctx.clampToCity({x:p.location.x+Math.sin(ang)*dist,z:p.location.z+Math.cos(ang)*dist});const area=ctx.areaAt(pt);if(!cool('explore:'+area))out.push({type:'explore',target:pt,districtId:ctx.districtAt(pt),area,distance:dist});}
    }
    for(const b of percept.buildings)if(!cool('visit:'+b.id))out.push({type:'visit_building',targetId:b.id,distance:ctx.distanceToBuilding(p,b)});
  }
  for(const seen of percept.people){
    if(seen.carried||ctx.ageOf(seen.person)<2)continue;
    const rel=getRel(p,seen.id,now);
    if(rel.resentment>.3||rel.rivalry>.3)out.push({type:'avoid',targetId:seen.id,distance:seen.distance});
    if(seen.conversing||cool('talk:'+seen.id))continue;
    out.push({type:seen.distance<=SOCIAL_CONFIG.talkRange?'talk':'approach',targetId:seen.id,distance:seen.distance});
  }
  const visible=new Set(percept.people.map(s=>s.id));
  const known=Object.values(p.relationships).filter(r=>r.knowledge>=.1&&!visible.has(r.id)&&(r.lastSeenAt||r.knownHome)&&ctx.get(r.id)).sort((a,b)=>relScore(b)-relScore(a)).slice(0,2);
  for(const rel of known)if(!cool('seek:'+rel.id)&&!(child&&!ctx.kinship(p,ctx.get(rel.id))))out.push({type:'seek_company',targetId:rel.id});
  for(const kid of ctx.childrenOf(p))if(ctx.ageOf(kid)<12&&(kid.location.carriedBy===p.id||visible.has(kid.id))&&kid.needs.care<.75)out.push({type:'care_child',targetId:kid.id});
  return out;
}

// ── avaliação de utilidade ───────────────────────────────────────────────────────────────────
export function evaluate(p,cand,percept,ctx){
  const now=ctx.now,n=p.needs,per=p.personality,f=[],add=(name,value)=>{if(value)f.push({name,value:+value.toFixed(4)});};
  const d={energy:1-n.energy,social:1-n.social,stimulation:1-n.stimulation,comfort:1-n.comfort,safety:1-n.safety};
  const distCost=m=>-(m||0)*BRAIN_CONFIG.distanceCost*(1+d.energy);
  const other=cand.targetId?ctx.get(cand.targetId):null,rel=other?getRel(p,other.id,now):null;
  switch(cand.type){
    case'carried':add('dependência',1);break;
    case'rest':add('cansaço',Math.pow(d.energy,1.4)*1.15);add('desconforto',d.comfort*.25);add('em casa',percept.atHome?.08:0);add('escuridão',percept.darkness*.12*(1-per.impulsivity));add('paciência',per.patience*.05);add('base',.03);break;
    case'go_home':add('desconforto',d.comfort*.5);add('insegurança',d.safety*.45);add('cansaço',d.energy*.45);add('introversão',per.introversion*.12);add('escuridão',percept.darkness*.2*(1-per.riskTolerance));add('distância',distCost(ctx.distanceToHome(p)));if(ctx.ageOf(p)<12)add('criança longe de casa',.15);break;
    case'explore':{const fam=p.learning.places[cand.area]||0;add('tédio',d.stimulation*.6*(.4+per.curiosity));add('curiosidade',per.curiosity*.22);add('risco aceito',per.riskTolerance*.08);add('novidade do lugar',per.curiosity*.2/(1+fam*.25));add('procurar pessoas',d.social*.25*per.sociability*(Object.keys(p.relationships).length?0:1));add('cansaço',-d.energy*.6);add('escuridão',-percept.darkness*.25*(1-per.riskTolerance));add('distância',distCost(cand.distance));break;}
    case'visit_building':{const b=ctx.world.registry.get(cand.targetId),visited=p.learning.buildings[cand.targetId]||0;add('tédio',d.stimulation*.45*(.4+per.curiosity));add('construção desconhecida',visited?0:.22*per.curiosity);add('criatividade',per.creativity*.08);add('cansaço',-d.energy*.45);add('andares',b&&b.floors>2?.04*per.curiosity:0);add('distância',distCost(cand.distance));break;}
    case'observe':add('paciência',per.patience*.12);add('introversão',per.introversion*.1);add('tédio leve',d.stimulation*.1);add('base',.1);break;
    case'seek_company':{const known=relScore(rel),wherePenalty=rel.lastSeenAt?0:-.05;add('solidão',d.social*.75*(.4+per.sociability));add('vínculo',known*.35);add('lembranças',p.memory.sentimentAbout(other.id,now)*.25);add('ressentimento',-rel.resentment*.7);add('cansaço',-d.energy*.35);add('incerteza do paradeiro',wherePenalty-Math.min(.2,(now-rel.lastSeen)/MIN_PER_DAY*.05));add('distância',distCost(ctx.distanceToRemembered(p,rel)));if(ctx.kinship(p,other))add('família',.1);break;}
    case'approach':case'talk':{
      const unknown=rel.familiarity<.05;
      add('necessidade social',d.social*.7*(.4+per.sociability));
      if(unknown)add('curiosidade por alguém novo',per.curiosity*.3*(.4+per.confidence)+per.extroversion*.1);else add('relação',relScore(rel)*.5);
      add('lembranças',p.memory.sentimentAbout(other.id,now)*.3);add('ressentimento',-rel.resentment*.8-rel.rivalry*.4);
      add('cansaço',-d.energy*.3);add('extroversão',per.extroversion*.08);
      if(rel.partner)add('parceiro(a)',.15);if(ctx.kinship(p,other))add('família',.12);
      add('aprendizado social',(p.learning.bias['talk:'+other.id]||0)*.3);
      if(cand.type==='talk')add('ao alcance',.08);else add('distância',distCost(cand.distance));
      break;}
    case'avoid':add('ressentimento',rel.resentment*.9+rel.rivalry*.6);add('insegurança social',(1-per.confidence)*.15);add('sociabilidade',-per.sociability*.1);break;
    case'care_child':{const kid=other,need=1-kid.needs.care;add('necessidade da criança',need*.95*(.5+per.empathy*.5));add('desejo de família',per.familyDesire*.15);add('vínculo',relScore(getRel(p,kid.id,now))*.2);add('base',.12);break;}
    case'follow_caregiver':add('distância do responsável',.45+ctx.distance(p,other)*.004);add('dependência',(1-per.independence)*.2);break;
    case'play':add('tédio',d.stimulation*.55);add('energia',n.energy*.15);add('curiosidade',per.curiosity*.15);add('escuridão',-percept.darkness*.2);break;
  }
  const bias=p.learning.bias[cand.type]||0;add('experiência anterior',bias*BRAIN_CONFIG.biasWeight);
  const failures=p.memory.recentFailures(cand.type,now);if(failures)add('tentativas frustradas',-.12*failures);
  const score=f.reduce((s,x)=>s+x.value,0);
  return{score,factors:f.sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))};
}

export const describeCandidate=(cand,ctx)=>{const base=ACTIONS[cand.type]?.label||cand.type,o=cand.targetId?ctx.get(cand.targetId):null,b=cand.type==='visit_building'?ctx.world.registry.get(cand.targetId):null;return base+(o?' · '+o.name:'')+(b?' · '+b.id:'')+(cand.districtId&&cand.type==='explore'?' · '+cand.districtId:'');};

// Decide: avalia todas as possibilidades; a ação atual recebe inércia e só é interrompida quando
// outra opção supera seu valor por uma margem que depende da paciência e da impulsividade.
export function decide(p,ctx,{force=false}={}){
  const now=ctx.now,percept=perceive(p,ctx),cands=generateCandidates(p,percept,ctx),per=p.personality;
  const rng=makeRng(ctx.seed,p.id,'decision',p.brain.decisions);
  const evaluated=cands.map(c=>{const e=evaluate(p,c,percept,ctx),noise=(rng.next()-.5)*2*BRAIN_CONFIG.noise;return{cand:c,score:e.score+noise,factors:e.factors,noise};}).sort((a,b)=>b.score-a.score);
  p.brain.decisions++;
  const best=evaluated[0];if(!best)return null;
  const cur=p.action;
  if(cur&&!force&&cur.type!=='converse'){
    const same=evaluated.find(e=>e.cand.type===cur.type&&(e.cand.targetId||null)===(cur.targetId||null));
    const curScore=(same?same.score:0)+(ACTIONS[cur.type]?.commitment||.1)*(.5+per.patience);
    const margin=.12+.1*per.patience-.08*per.impulsivity;
    if(best.score<=curScore+margin||(same&&same===best)){
      p.brain.lastCheck={at:now,kept:cur.type,curScore:+curScore.toFixed(3),best:describeCandidate(best.cand,ctx),bestScore:+best.score.toFixed(3)};
      return null;
    }
    best.interrupted=cur.type;
  }
  const decision={at:now,type:best.cand.type,label:describeCandidate(best.cand,ctx),cand:best.cand,score:+best.score.toFixed(3),factors:best.factors.slice(0,7),interrupted:best.interrupted||null,
    alternatives:evaluated.slice(1,5).map(e=>({label:describeCandidate(e.cand,ctx),score:+e.score.toFixed(3)})),candidates:evaluated.length,needs:{...p.needs},
    reason:explain(best,evaluated[1])};
  p.brain.lastDecision=decision;p.brain.log.push({at:now,label:decision.label,score:decision.score,reason:decision.reason});if(p.brain.log.length>14)p.brain.log.shift();
  return decision;
}
function explain(best,second){
  const top=best.factors.filter(f=>f.value>0).slice(0,2).map(f=>f.name),neg=best.factors.find(f=>f.value<0);
  return(top.length?'Pesou mais: '+top.join(' e '):'Sem fator dominante')+(neg?'; contra: '+neg.name:'')+(second?' · margem '+(best.score-second.score).toFixed(2)+' sobre a 2ª opção':'');
}

// ── aprendizado ──────────────────────────────────────────────────────────────────────────────
export function learn(p,key,valence){
  const b=p.learning.bias[key]||0;p.learning.bias[key]=clamp(b+BRAIN_CONFIG.learningRate*(clamp(valence,-1,1)-b),-.6,.6);
}
// Desenvolvimento gradual da personalidade pelas experiências (maior na infância e adolescência).
export function develop(p,kind,valence,age){
  const rate=(age<18?.004:.0008)*clamp(valence,-1,1),per=p.personality;
  const shift=(t,k=1)=>{per[t]=clamp(per[t]+rate*k,.02,.98);};
  if(kind==='social'){shift('sociability');shift('confidence',.6);shift('extroversion',.5);shift('empathy',.3);}
  else if(kind==='explore'){shift('curiosity');shift('riskTolerance',.5);}
  else if(kind==='care'){shift('confidence',.8);shift('empathy',.5);shift('patience',.3);}
  else if(kind==='rejection'){shift('confidence',.7);shift('sociability',.4);}
  per.introversion=clamp(1-per.extroversion,0,1);
  for(const t of TRAITS)per[t]=clamp(per[t],0,1);
}
