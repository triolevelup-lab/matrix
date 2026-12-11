// npc_actions.js · MATRIX 0.3.0-modular · schema 3
// Execução das ações escolhidas pelo cérebro. Cada ação tem fases (viagem, observação, descanso,
// cuidado…) e termina com um resultado (valência) que alimenta o aprendizado. Movimento sempre por
// viagens planejadas pelo NpcNavigator; nada aqui controla a câmera ou o InteriorController.
import{clamp,distance2D,makeRng}from'./core.js';
import{Mover}from'./npc_navigation.js';
import{ACTIONS}from'./npc_brain.js';
import{SOCIAL_CONFIG,getRel}from'./npc_social.js';

const RETARGET_MINUTES=12,RETARGET_MOVE=4;

function travel(p,a,ctx,destination){
  const plan=ctx.navigator.planJourney(p.location,destination);
  if(!plan.ok){a.failReason=plan.reason;return false;}
  a.mover.set(plan.steps);a.phase='travel';a.destination=destination;a.plannedAt=ctx.now;return true;
}
// Destino que representa a posição atual de outra pessoa (rua, edifício e andar).
function destinationOf(o,ctx){
  const l=o.location.carriedBy?ctx.get(o.location.carriedBy)?.location||o.location:o.location;
  return l.mode==='inside'?{kind:'building',buildingId:l.buildingId,floor:l.floor,point:{x:l.x,z:l.z}}:{kind:'point',x:l.x,z:l.z};
}
function look(a,ctx,minutes){a.phase='look';a.until=ctx.now+minutes;}

export function startAction(p,decision,ctx){
  const cand=decision.cand,now=ctx.now,rng=makeRng(ctx.seed,p.id,'action',p.brain.decisions),def=ACTIONS[cand.type];
  const a={type:cand.type,label:decision.label,targetId:cand.targetId||null,target:cand.target||null,startedAt:now,phase:'start',mover:new Mover(),data:{},replans:0};
  p.action=a;p.intent=decision.label;p.goal=goalFor(cand,p,ctx);
  const other=a.targetId?ctx.get(a.targetId):null;let ok=true;
  switch(a.type){
    case'carried':a.phase='carried';break;
    case'rest':{const home=ctx.homeRoom(p,'rest');if(home&&!ctx.atHomeRoom(p,home))ok=travel(p,a,ctx,{kind:'building',buildingId:p.home.buildingId,floor:home.floor,roomId:home.roomId});else a.phase='resting';break;}
    case'go_home':{const home=ctx.homeRoom(p,'living');ok=!!home&&travel(p,a,ctx,{kind:'building',buildingId:p.home.buildingId,floor:home.floor,roomId:home.roomId});break;}
    case'explore':ok=travel(p,a,ctx,{kind:'point',x:a.target.x,z:a.target.z});a.data.novelty=1/(1+(p.learning.places[cand.area]||0)*.35);a.data.area=cand.area;break;
    case'visit_building':{const b=ctx.world.registry.get(a.targetId),inst=ctx.navigator.interior(a.targetId);if(!b||!inst){ok=false;a.failReason='Sem interior';break;}
      const floor=Math.min(inst.floors-1,rng.int(0,Math.round(1+p.personality.curiosity*4))),plan=ctx.navigator.floorPlan(b.id,floor),room=rng.pick(plan.routes).room;
      a.data={floor,roomId:room,novelty:p.learning.buildings[b.id]?.4:1};ok=travel(p,a,ctx,{kind:'building',buildingId:b.id,floor,roomId:room});break;}
    case'observe':look(a,ctx,20+rng.int(0,30));break;
    case'play':ok=startPlay(p,a,ctx,rng);break;
    case'seek_company':{const rel=getRel(p,a.targetId,now),allowed=rel.trust>=.5&&rel.familiarity>=.4||ctx.kinship(p,other);
      const stale=!rel.lastSeenAt||now-rel.lastSeen>6*60;
      let dest=null;
      if(rel.knownHome&&stale)dest=allowed?{kind:'building',buildingId:rel.knownHome,floor:0}:{kind:'point',...ctx.navigator.doorStep(ctx.world.registry.get(rel.knownHome))};
      else if(rel.lastSeenAt)dest=rel.lastSeenAt.mode==='inside'?(allowed?{kind:'building',buildingId:rel.lastSeenAt.buildingId,floor:rel.lastSeenAt.floor,point:{x:rel.lastSeenAt.x,z:rel.lastSeenAt.z}}:{kind:'point',...ctx.navigator.doorStep(ctx.world.registry.get(rel.lastSeenAt.buildingId))}):{kind:'point',x:rel.lastSeenAt.x,z:rel.lastSeenAt.z};
      ok=!!dest&&travel(p,a,ctx,dest);break;}
    case'approach':case'follow_caregiver':ok=!!other&&chase(p,a,other,ctx,true);break;
    case'talk':ok=!!other;break;
    case'care_child':ok=!!other;a.phase=other&&(other.location.carriedBy===p.id||ctx.distance(p,other)<2.5)?'caring':'chase';if(a.phase==='caring')a.until=now+40;else ok=ok&&chase(p,a,other,ctx,true);break;
    case'avoid':{const away=ctx.fleePoint(p,other,40);ok=!!away&&travel(p,a,ctx,away);break;}
  }
  if(!ok){a.phase='failed';}
  else if(['explore','visit_building','go_home','seek_company','avoid','care_child'].includes(a.type))ctx.logEvent('decision',p.name+' decidiu: '+decision.label.toLowerCase()+'.',[p.id].concat(a.targetId&&ctx.get(a.targetId)?[a.targetId]:[]));
  return a;
}

function startPlay(p,a,ctx,rng){
  const spot=ctx.playSpot(p,rng);if(!spot){look(a,ctx,15);return true;}
  return travel(p,a,ctx,spot);
}
function chase(p,a,other,ctx,force){
  const dest=destinationOf(other,ctx),tl=other.location;
  if(!force&&a.data.lastTarget&&distance2D(a.data.lastTarget.x,a.data.lastTarget.z,tl.x,tl.z)<RETARGET_MOVE&&a.data.lastTarget.mode===tl.mode&&ctx.now-a.plannedAt<RETARGET_MINUTES)return true;
  a.data.lastTarget={x:tl.x,z:tl.z,mode:tl.mode};
  if(ctx.sameSpace(p,other)&&p.location.mode==='inside'){
    const path=ctx.navigator.interiorPath(p.location.buildingId,p.location.floor,p.location,tl);if(!path)return false;
    a.mover.set(path.slice(1).map(pt=>({type:'move',space:'inside',buildingId:p.location.buildingId,floor:p.location.floor,x:pt.x,z:pt.z})));a.phase='chase';a.plannedAt=ctx.now;return true;
  }
  const ok=travel(p,a,ctx,dest);if(ok)a.phase='chase';return ok;
}
function goalFor(cand,p,ctx){
  const o=cand.targetId?ctx.get(cand.targetId):null;
  switch(cand.type){
    case'rest':return'Recuperar energia';case'go_home':return'Estar em casa';case'explore':return'Conhecer '+(cand.districtId||'uma área');
    case'visit_building':return'Conhecer o interior de '+cand.targetId;case'seek_company':case'approach':case'talk':return'Companhia de '+(o?o.name:'alguém');
    case'avoid':return'Manter distância de '+(o?o.name:'alguém');case'care_child':return'Cuidar de '+(o?o.name:'criança');default:return ACTIONS[cand.type]?.label||cand.type;
  }
}

// Atualiza a ação pelo tempo simulado. Devolve {status:'running'|'done'|'failed'|'replaced', valence}.
export function updateAction(p,minutes,ctx){
  const a=p.action;if(!a)return{status:'done',valence:0};
  const now=ctx.now,h=minutes/60,n=p.needs,other=a.targetId?ctx.get(a.targetId):null;
  if(a.phase==='failed')return{status:'failed',valence:-.3,reason:a.failReason};
  if(a.type==='converse'||a.type==='carried')return{status:'running'};
  if(a.phase==='travel'||a.phase==='chase'){
    if(a.phase==='chase'&&other){
      if(!ctx.canReach(p,other))return{status:'failed',valence:-.1,reason:'perdeu de vista'};
      const range=a.type==='follow_caregiver'?6:a.type==='care_child'?2.2:SOCIAL_CONFIG.talkRange;
      if(ctx.sameSpace(p,other)&&ctx.distance(p,other)<=range)return arrive(p,a,ctx);
      if(!chase(p,a,other,ctx,false))return{status:'failed',valence:-.15,reason:'sem caminho até '+other.name};
    }
    const before=ctx.districtAt(p),res=a.mover.advance(p,minutes,ctx.speed(p),op=>ctx.applyOp(p,op));
    if(a.type==='explore')n.stimulation=clamp(n.stimulation+.14*h*a.data.novelty,0,1);
    const after=ctx.districtAt(p);if(after&&after!==before)ctx.noteDistrict(p,after);
    if(res.done)return a.phase==='chase'?{status:'running'}:arrive(p,a,ctx);
    return{status:'running'};
  }
  switch(a.phase){
    case'start':if(a.type==='talk')return arrive(p,a,ctx);return{status:'done',valence:0};
    case'resting':if(n.energy>=.97||(n.energy>.85&&ctx.darkness<.3&&p.personality.impulsivity>.6))return{status:'done',valence:.25+(ctx.atHome(p)?.1:0)};return{status:'running'};
    case'look':n.stimulation=clamp(n.stimulation+(a.type==='visit_building'?.4:a.type==='explore'?.3:a.type==='play'?.25:.12)*h*(a.data.novelty??.6),0,1);
      if(a.type==='observe')n.comfort=clamp(n.comfort+.02*h,0,1);
      if(now>=a.until){
        if(a.type==='visit_building'){const b=ctx.world.registry.get(a.targetId);if(!travel(p,a,ctx,{kind:'point',...ctx.navigator.doorStep(b)}))return{status:'failed',valence:-.2};a.phase='leaving';return{status:'running'};}
        const v=a.type==='explore'?.15+.35*a.data.novelty*p.personality.curiosity:a.type==='play'?.3:.05;return{status:'done',valence:v};
      }
      return{status:'running'};
    case'leaving':{const res=a.mover.advance(p,minutes,ctx.speed(p),op=>ctx.applyOp(p,op));if(res.done)return{status:'done',valence:.2+.4*a.data.novelty*p.personality.curiosity};return{status:'running'};}
    case'settle':if(now>=a.until)return{status:'done',valence:.15+(1-n.comfort)*.2};return{status:'running'};
    case'caring':{
      if(!other||!(other.location.carriedBy===p.id||ctx.distance(p,other)<3))return{status:'failed',valence:-.1};
      other.needs.care=clamp(other.needs.care+.6*h,0,1);other.needs.social=clamp(other.needs.social+.25*h,0,1);n.social=clamp(n.social+.06*h,0,1);
      if(now>=a.until||other.needs.care>.97){
        getRel(other,p.id,now).affection=clamp(getRel(other,p.id,now).affection+.02,0,1);getRel(other,p.id,now).trust=clamp(getRel(other,p.id,now).trust+.02,0,1);
        other.memory.remember({type:'cuidado',text:p.name+' cuidou de mim.',importance:.3,valence:.5,people:[p.id]},now);ctx.develop(other,'care',.5);
        return{status:'done',valence:.35};
      }
      return{status:'running'};}
  }
  return{status:'done',valence:0};
}

function arrive(p,a,ctx){
  const now=ctx.now,other=a.targetId?ctx.get(a.targetId):null;
  switch(a.type){
    case'rest':a.phase='resting';return{status:'running'};
    case'go_home':a.phase='settle';a.until=now+30+Math.round(p.personality.introversion*40);return{status:'running'};
    case'explore':look(a,ctx,15+Math.round(p.personality.curiosity*20));return{status:'running'};
    case'visit_building':{p.learning.buildings[a.targetId]=(p.learning.buildings[a.targetId]||0)+1;p.stats.visits++;look(a,ctx,20+Math.round(p.personality.curiosity*25));return{status:'running'};}
    case'play':look(a,ctx,15);return{status:'running'};
    case'seek_company':{
      const found=other&&ctx.sameSpace(p,other)&&ctx.distance(p,other)<SOCIAL_CONFIG.perceptionOutside;
      if(!found){p.memory.remember({type:'busca',text:'Procurei '+(other?other.name:'alguém')+' mas não encontrei.',importance:.3,valence:-.15,people:other?[other.id]:[]},now);p.brain.cooldowns['seek:'+a.targetId]=now+4*60;return{status:'done',valence:-.15};}
      return{status:'done',valence:.1};}
    case'approach':case'talk':{
      if(!other)return{status:'failed',valence:-.1};
      const res=ctx.social.invite(p,other);
      if(res.accepted)return{status:'replaced'};
      ctx.develop(p,'rejection',-.4);return{status:'failed',valence:-.35,reason:res.reason};}
    case'follow_caregiver':return{status:'done',valence:.15};
    case'care_child':a.phase='caring';a.until=now+40;return{status:'running'};
    case'avoid':return{status:'done',valence:.05};
  }
  return{status:'done',valence:0};
}
