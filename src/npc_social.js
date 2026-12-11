// npc_social.js · MATRIX 0.3.0-modular · schema 3
// Relações individuais (várias dimensões por par, vistas por cada um) e sistema de conversa:
// convite → aceitação ou recusa (decidida pelo convidado) → turnos alternados com assunto escolhido
// por quem fala → reação de quem ouve → efeitos nas relações e memórias de cada um → encerramento.
import{clamp,makeRng,hashParts}from'./core.js';
import{generateLine,TOPIC_LABELS,ACTIVITY_PHRASES,feelingWord}from'./npc_dialogue.js';
import{MIN_PER_DAY}from'./npc_time.js';

export const REL_DIMS=['knowledge','familiarity','trust','friendship','affinity','affection','romance','respect','rivalry','resentment'];
export const REL_LABELS={knowledge:'Conhecimento',familiarity:'Familiaridade',trust:'Confiança',friendship:'Amizade',affinity:'Afinidade',affection:'Afeto',romance:'Atração romântica',respect:'Respeito',rivalry:'Rivalidade',resentment:'Ressentimento'};
export const SOCIAL_CONFIG={talkRange:2.4,turnMinutes:18,refusalCooldown:180,romanceCooldownDays:30,familyConsentDays:60,perceptionOutside:40};

export function newRelationship(id,now){
  return{id,knowledge:0,familiarity:0,trust:.35,friendship:0,affinity:.3,affection:0,romance:0,respect:.4,rivalry:0,resentment:0,
    knowsName:false,firstSeen:now,lastSeen:now,lastSeenAt:null,knownHome:null,knownPreferences:{},
    interactions:0,positive:0,negative:0,conflicts:0,refusals:0,lastInteraction:null,partner:false,partnerSince:null,
    family:null,familyConsentAt:null,declinedAt:null,history:[]};
}
export function getRel(person,otherId,now,create=true){
  let rel=person.relationships[otherId];
  if(!rel&&create)rel=person.relationships[otherId]=newRelationship(otherId,now);
  return rel||null;
}
export function relScore(rel){
  if(!rel)return 0;
  return clamp(.25*rel.familiarity+.3*rel.affinity+.25*(rel.trust-.35)+.35*rel.friendship+.3*rel.affection-.6*rel.resentment-.4*rel.rivalry,-1,1);
}
export function relationshipLabel(rel){
  if(!rel)return'Desconhecido';
  if(rel.family)return rel.family;
  if(rel.partner)return'Relacionamento';
  if(rel.rivalry>.5)return'Rivalidade';
  if(rel.resentment>.55)return'Ressentimento';
  if(rel.friendship>.6)return'Amizade próxima';
  if(rel.friendship>.35)return'Amizade';
  if(rel.familiarity>.2||rel.knowsName)return'Conhecido';
  return rel.knowledge>0?'Avistado':'Desconhecido';
}
// Ganhos positivos têm retorno decrescente (quanto mais alto, mais difícil subir); perdas são lineares.
// Ganhos positivos se aproximam de um teto próprio do par (compatibilidade e química); perdas são lineares.
export function adjust(rel,delta,ceil={}){for(const[k,v]of Object.entries(delta))if(REL_DIMS.includes(k)&&v){const c=ceil[k]??1;rel[k]=clamp(rel[k]+(v>0?v*Math.max(0,c-rel[k]):v),0,1);}}
const COMPAT_TRAITS=['sociability','curiosity','empathy','patience','extroversion','creativity','aggressiveness'];
// Compatibilidade de personalidade (0 a 1), vista do mesmo modo pelos dois.
export function compatibility(a,b){let d=0;for(const t of COMPAT_TRAITS)d+=Math.abs(a.personality[t]-b.personality[t]);return clamp(1-d/COMPAT_TRAITS.length*1.6-Math.max(0,(a.personality.aggressiveness+b.personality.aggressiveness)/2-.4)*.5,0,1);}
// Tetos de cada dimensão para quem sente (p) em relação ao outro (o).
export function relationshipCeilings(p,o,rel,seed){
  const comp=compatibility(p,o),chem=chemistry(seed,p.id,o.id),history=Math.min(.3,(rel.positive||0)*.0004);
  return{friendship:.3+.7*comp,affinity:.35+.65*comp,affection:clamp(.25+.6*comp+.15*chem,0,1),romance:clamp(chem*(.45+.55*p.personality.relationshipInterest)+history,0,1),trust:clamp(.55+.45*comp,0,1)};
}
// Relações esfriam sem contato (chamado uma vez por dia simulado).
export function coolDown(rel,now){const idle=(now-(rel.lastInteraction??rel.firstSeen))/MIN_PER_DAY;if(idle<3)return;adjust(rel,{friendship:-.003,affection:-.003,romance:rel.partner?-.002:-.004,familiarity:-.001,resentment:-.004,rivalry:-.003});}
// Química do par: simétrica e determinística (não define o desfecho, só modula a atração).
export const chemistry=(seed,a,b)=>.35+.65*((hashParts(seed,'chem',...[a,b].sort())%1000)/1000);

export class SocialSystem{
  constructor(ctx){this.ctx=ctx;this.conversations=new Map();this.serial=0;}
  inConversation(p){return!!(p.action&&p.action.type==='converse');}
  canTalkWith(a,b){
    const c=this.ctx;
    return a!==b&&!this.inConversation(b)&&c.ageOf(b)>=2&&c.ageOf(a)>=2&&!b.location.carriedBy&&c.sameSpace(a,b);
  }
  // Decisão do convidado, calculada com o estado e a memória dele próprio.
  evaluateInvitation(target,initiator){
    const c=this.ctx,now=c.now,per=target.personality,n=target.needs,rel=getRel(target,initiator.id,now,false),factors=[];
    const add=(name,value)=>{factors.push({name,value});return value;};
    add('necessidade social',(1-n.social)*.6);
    add('sociabilidade',per.sociability*.35);
    add('introversão',-per.introversion*.15);
    if(!rel||rel.familiarity<.05)add('curiosidade por alguém novo',per.curiosity*.25*(.5+per.confidence));
    else{add('relação',relScore(rel)*.5);add('lembranças',target.memory.sentimentAbout(initiator.id,now)*.35);add('ressentimento',-rel.resentment*.6);}
    if(c.kinship(target,initiator))add('família',.25);
    add('cansaço',-(1-n.energy)*.5);
    add('humor',target.emotion.valence*.15);
    const act=target.action;
    if(act){
      if(act.type==='avoid'&&act.targetId===initiator.id)add('está evitando',-1);
      else if(act.type==='rest'&&act.phase==='resting')add('descansando',-.45);
      else add('interromper '+act.type,-(c.commitment(act.type)||.1)*.6);
    }
    if(rel&&rel.lastConflictAt&&now-rel.lastConflictAt<MIN_PER_DAY)add('conflito recente',-.2);
    add('variação',(makeRng(c.seed,target.id,'invite',now|0).next()-.5)*.1);
    const score=factors.reduce((s,f)=>s+f.value,0);
    return{accept:score>.3,score,factors:factors.sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))};
  }
  invite(initiator,target){
    const c=this.ctx,now=c.now;
    if(!this.canTalkWith(initiator,target))return{accepted:false,reason:'indisponível'};
    const result=this.evaluateInvitation(target,initiator);
    target.brain.lastInvitation={from:initiator.id,at:now,accept:result.accept,score:result.score,factors:result.factors.slice(0,6)};
    if(!result.accept){
      const rel=getRel(initiator,target.id,now);adjust(rel,{trust:-.02,affinity:-.02,resentment:.03*(1-initiator.personality.patience)});rel.refusals++;
      initiator.memory.remember({type:'recusa',text:target.name+' não quis conversar comigo.',importance:.4,valence:-.35,people:[target.id]},now);
      target.memory.remember({type:'recusa',text:'Preferi não conversar com '+initiator.name+'.',importance:.2,valence:-.05,people:[initiator.id]},now);
      getRel(target,initiator.id,now).familiarity=clamp(getRel(target,initiator.id,now).familiarity+.005,0,1);
      initiator.brain.cooldowns['talk:'+target.id]=now+SOCIAL_CONFIG.refusalCooldown;initiator.stats.refusals++;
      c.logEvent('conversation_refused',c.displayName(target,initiator)+' recusou conversar com '+c.displayName(initiator,target)+'.',[target.id,initiator.id]);
      return{accepted:false,reason:'recusou',result};
    }
    return{accepted:true,conversation:this.start(initiator,target),result};
  }
  start(a,b){
    const c=this.ctx,now=c.now,id='C'+(++this.serial)+'-'+(now|0);
    const conv={id,participants:[a.id,b.id],initiator:a.id,turnOf:a.id,startedAt:now,timer:2,turns:[],topics:[],feel:{[a.id]:[],[b.id]:[]},maxTurns:3+Math.round((a.personality.sociability+b.personality.sociability)*3),rng:makeRng(c.seed,'conv',a.id,b.id,now|0),ended:false};
    this.conversations.set(id,conv);
    c.beginConversation(a,conv,b);c.beginConversation(b,conv,a);
    c.logEvent('conversation_started',c.displayName(a,b)+' iniciou uma conversa com '+c.displayName(b,a)+'.',[a.id,b.id]);
    return conv;
  }
  update(minutes){
    for(const conv of[...this.conversations.values()]){
      const[a,b]=conv.participants.map(id=>this.ctx.get(id));
      if(!a||!b||!this.ctx.sameSpace(a,b)||a.action?.conversationId!==conv.id||b.action?.conversationId!==conv.id){this.end(conv,'interrompida');continue;}
      conv.timer-=minutes;
      let guard=0;while(conv.timer<=0&&!conv.ended&&guard++<8){this.turn(conv);conv.timer+=SOCIAL_CONFIG.turnMinutes;}
    }
  }
  _activity(p){return ACTIVITY_PHRASES[this.ctx.favoriteActivity(p)]||'conversar';}
  chooseTopic(speaker,listener,conv){
    const c=this.ctx,now=c.now,per=speaker.personality,rel=getRel(speaker,listener.id,now),lrel=getRel(listener,speaker.id,now);
    if(!rel.knowsName&&c.ageOf(listener)>=4)return{topic:'apresentacao'};
    const options=[];const opt=(topic,w,data)=>{if(w>0)options.push({topic,w:w*(conv.topics.slice(-2).includes(topic)?.3:1),data});};
    const adults=c.isAdult(speaker)&&c.isAdult(listener),kin=c.closeKin(speaker,listener);
    if(c.isChildOf(listener,speaker)&&c.ageOf(listener)<12)opt('cuidado',.9);
    if(adults&&!kin&&!rel.partner&&rel.romance>=.55&&rel.affection>=.5&&rel.trust>=.5&&rel.friendship>=.45&&(!rel.declinedAt||now-rel.declinedAt>SOCIAL_CONFIG.romanceCooldownDays*MIN_PER_DAY))opt('romance',.5+per.relationshipInterest*.6);
    if(adults&&rel.partner&&!speaker.pregnancy&&!listener.pregnancy&&(!rel.familyConsentAt||now-rel.familyConsentAt>SOCIAL_CONFIG.familyConsentDays*MIN_PER_DAY)&&(!rel.familyDeclinedAt||now-rel.familyDeclinedAt>SOCIAL_CONFIG.romanceCooldownDays*MIN_PER_DAY)){const intent=c.familyIntention(speaker,listener);if(intent.wants)opt('familia',.8,{intent});}
    const news=speaker.memory.shareableFor(listener.id,now);if(news.length)opt('acontecimentos',.35+.3*per.extroversion,{memory:news[0]});
    if(!rel.knownHome&&listener.home)opt('curiosidade',.25+.3*per.curiosity);
    if(!rel.knownPreferences.activity)opt('pergunta',.25+.25*per.curiosity+.2*per.empathy);
    opt('preferencias',.15+.2*per.extroversion);
    opt('sentimentos',.1+.3*per.empathy+.25*rel.affection+.15*Math.abs(speaker.emotion.valence));
    opt('ambiente',.25);
    if(rel.familiarity>.15)opt('discordancia',(per.aggressiveness*.5+(1-per.patience)*.3)*(.25+rel.resentment+Math.max(0,-speaker.memory.sentimentAbout(listener.id,now)))*.4);
    let total=options.reduce((s,o)=>s+o.w,0),roll=conv.rng.next()*total;
    for(const o of options){roll-=o.w;if(roll<=0)return o;}
    return options.at(-1)||{topic:'ambiente'};
  }
  // Reação de quem ouve (−1 a 1), a partir da personalidade, das necessidades e da memória dele.
  react(listener,speaker,topic,data,conv){
    const c=this.ctx,now=c.now,per=listener.personality,rel=getRel(listener,speaker.id,now);let r=0,accept=null;
    switch(topic){
      case'apresentacao':r=.25+.25*per.sociability+.15*per.curiosity-.15*per.introversion;break;
      case'ambiente':r=.1+.2*per.curiosity+.1*per.patience;break;
      case'acontecimentos':r=listener.memory.hasKey(data.memory&&data.memory.key)?-.05:.2+.35*per.curiosity;break;
      case'pergunta':r=.15+.3*per.sociability-.15*per.introversion+.1*(rel.trust-.35);break;
      case'preferencias':r=(c.favoriteActivity(listener)===c.favoriteActivity(speaker)?.35:-.05)+.12*per.empathy;break;
      case'sentimentos':r=.1+.45*per.empathy+.2*rel.affection-.15*per.aggressiveness;break;
      case'discordancia':r=-.25-.3*per.aggressiveness+.35*per.patience;break;
      case'curiosidade':r=.15+.2*per.sociability-.25*(1-rel.trust);break;
      case'cuidado':r=.5+listener.emotion.valence*.2;break;
      case'romance':{const blocked=!c.isAdult(listener)||c.closeKin(listener,speaker);const score=blocked?0:.35*rel.romance+.25*rel.affection+.2*rel.trust+.1*per.relationshipInterest+.1*chemistry(c.seed,listener.id,speaker.id);accept=score>=.55;r=accept?.8:-.1;break;}
      case'familia':{const intent=c.familyIntention(listener,speaker);accept=intent.wants;r=accept?.7:-.05;listener.brain.lastFamilyIntention=intent;break;}
    }
    if(accept===null){
      r+=listener.emotion.valence*.15-(1-listener.needs.energy)*.2+listener.memory.sentimentAbout(speaker.id,now)*.25-rel.resentment*.3;
      r+=(conv.rng.next()-.5)*.16;
    }
    return{reaction:clamp(r,-1,1),accept};
  }
  _context(speaker,listener,topic,data){
    const c=this.ctx;
    return{speaker,listener,rng:this._lineRng,hour:c.hour,place:c.describePlace(speaker),district:c.districtLabel(speaker),
      memory:data&&data.memory?data.memory.text:null,activity:this._activity(topic==='pergunta'?listener:speaker),
      feeling:feelingWord(speaker.emotion.label,speaker.sex),thing:ACTIVITY_PHRASES[c.favoriteActivity(listener)]||'isso',
      home:c.homeDescription(listener),affection:topic==='sentimentos'&&getRel(speaker,listener.id,c.now).affection>.5};
  }
  turn(conv){
    const c=this.ctx,now=c.now,speaker=c.get(conv.turnOf),listener=c.get(conv.participants.find(id=>id!==conv.turnOf));
    const choice=this.chooseTopic(speaker,listener,conv),topic=choice.topic,data=choice.data||{};
    this._lineRng=conv.rng;
    const line1=generateLine(topic,'open',this._context(speaker,listener,topic,data));
    const{reaction,accept}=this.react(listener,speaker,topic,data,conv);
    const replyIntent=accept===null?(reaction>=0?'pos':'neg'):(accept?'pos':'neg');
    const line2=generateLine(topic,replyIntent,{...this._context(listener,speaker,topic,data),activity:this._activity(listener)});
    this._effects(conv,speaker,listener,topic,data,reaction,accept);
    conv.turns.push({at:now,speaker:speaker.id,listener:listener.id,topic,lines:[line1,line2],reaction});
    conv.topics.push(topic);conv.feel[listener.id].push(reaction);conv.feel[speaker.id].push(reaction*.6);
    const half=SOCIAL_CONFIG.turnMinutes/2;
    speaker.speech={text:line1,from:now,until:now+half};listener.speech={text:line2,from:now+half,until:now+SOCIAL_CONFIG.turnMinutes};
    speaker.memory.remember({type:'fala',text:'Falei com '+listener.name+' sobre '+TOPIC_LABELS[topic]+'.',importance:.15,valence:reaction*.5,people:[listener.id]},now);
    listener.memory.remember({type:'fala',text:speaker.name+' falou comigo sobre '+TOPIC_LABELS[topic]+'.',importance:.15,valence:reaction*.6,people:[speaker.id]},now);
    conv.turnOf=listener.id;
    if(this._shouldEnd(conv,speaker,listener))this.end(conv,'natural');
  }
  _effects(conv,speaker,listener,topic,data,r,accept){
    const c=this.ctx,now=c.now,ls=getRel(listener,speaker.id,now),sl=getRel(speaker,listener.id,now),lp=listener.personality,sp=speaker.personality;
    const adults=c.isAdult(speaker)&&c.isAdult(listener),kin=c.closeKin(speaker,listener),chem=chemistry(c.seed,speaker.id,listener.id);
    const pos=Math.max(0,r),neg=Math.min(0,r);
    const lc=relationshipCeilings(listener,speaker,ls,c.seed),sc=relationshipCeilings(speaker,listener,sl,c.seed);
    adjust(ls,{knowledge:.03,familiarity:.02,affinity:r*.035*(r>0?.7+.6*lp.empathy:1),trust:r>0?.008:-.02,friendship:r*.02*(ls.familiarity>.15?1:.4),affection:pos*.012*(ls.friendship>.25?1:.3)+neg*.01,respect:(sp.confidence-.5)*.01+(topic==='discordancia'&&r>0?.02:0),resentment:neg<0?-neg*.06*(1.2-lp.patience):-.004,rivalry:topic==='discordancia'&&r<-.2?.04*(.5+lp.aggressiveness):-.002},lc);
    adjust(sl,{knowledge:.03,familiarity:.02,affinity:r*.03,trust:r>0?.007:-.015,friendship:r*.018*(sl.familiarity>.15?1:.4),affection:pos*.01*(sl.friendship>.25?1:.3),resentment:r<-.3?.03*(1.2-sp.patience):-.003,rivalry:topic==='discordancia'&&r<-.2?.03*(.5+sp.aggressiveness):-.002},sc);
    if(adults&&!kin&&r>0){
      if(ls.affection>.35&&ls.friendship>.3&&ls.familiarity>.35)adjust(ls,{romance:r*.012*chem*(.5+lp.relationshipInterest)},lc);
      if(sl.affection>.35&&sl.friendship>.3&&sl.familiarity>.35)adjust(sl,{romance:r*.01*chem*(.5+sp.relationshipInterest)},sc);
    }
    if(!adults||kin){ls.romance=0;sl.romance=0;}
    if(topic==='discordancia'&&r<-.2){ls.conflicts++;sl.conflicts++;ls.lastConflictAt=now;sl.lastConflictAt=now;
      listener.memory.remember({type:'conflito',text:'Discuti com '+speaker.name+'.',importance:.55,valence:-.5,people:[speaker.id]},now);
      speaker.memory.remember({type:'conflito',text:'Discordei de '+listener.name+' e a conversa esquentou.',importance:.5,valence:-.35,people:[listener.id]},now);
      c.logEvent('conflict',c.displayName(speaker,listener)+' e '+c.displayName(listener,speaker)+' discordaram.',[speaker.id,listener.id]);}
    listener.needs.social=clamp(listener.needs.social+.07*(.6+pos),0,1);speaker.needs.social=clamp(speaker.needs.social+.07*(.6+pos*.6),0,1);
    if(['acontecimentos','pergunta','preferencias','curiosidade','ambiente'].includes(topic))listener.needs.stimulation=clamp(listener.needs.stimulation+.03*lp.curiosity*(.5+pos),0,1);
    switch(topic){
      case'apresentacao':
        if(!ls.knowsName||!sl.knowsName){ls.knowsName=true;sl.knowsName=true;
          for(const[p,o]of[[speaker,listener],[listener,speaker]])p.memory.remember({type:'encontro',text:'Conheci '+o.name+'.',importance:.8,valence:.35,people:[o.id],pinned:true,shareable:true,key:'conheceu:'+[p.id,o.id].sort().join('-')},now);
          c.logEvent('met',speaker.name+' conheceu '+listener.name+'.',[speaker.id,listener.id]);}
        break;
      case'acontecimentos':if(data.memory){data.memory.sharedWith.push(listener.id);if(!listener.memory.hasKey(data.memory.key))listener.memory.remember({type:'noticia',text:speaker.name+' me contou: '+data.memory.text,importance:Math.max(.36,data.memory.importance*.75),valence:data.memory.valence*.5,people:data.memory.people.filter(id=>id!==listener.id).concat(speaker.id),source:'ouvido',from:speaker.id,key:data.memory.key,shareable:false},now);}break;
      case'curiosidade':if(r>=0&&listener.home)sl.knownHome=listener.home.buildingId;break;
      case'pergunta':if(r>=0)sl.knownPreferences.activity=c.favoriteActivity(listener);break;
      case'preferencias':ls.knownPreferences.activity=c.favoriteActivity(speaker);break;
      case'romance':
        if(accept){ls.partner=sl.partner=true;ls.partnerSince=sl.partnerSince=now;
          for(const[p,o]of[[speaker,listener],[listener,speaker]]){p.memory.remember({type:'relacionamento',text:'Comecei um relacionamento com '+o.name+'.',importance:.95,valence:.8,people:[o.id],pinned:true,shareable:true,key:'relacao:'+[p.id,o.id].sort().join('-')},now);p.life.push({at:now,text:'Iniciou um relacionamento com '+o.name}); }
          c.logEvent('relationship_started',speaker.name+' e '+listener.name+' iniciaram um relacionamento.',[speaker.id,listener.id]);
        }else{sl.declinedAt=now;speaker.memory.remember({type:'rejeicao',text:listener.name+' disse que não sente o mesmo por mim.',importance:.6,valence:-.4,people:[listener.id]},now);
          c.logEvent('romance_declined',listener.name+' não aceitou o pedido de relacionamento de '+speaker.name+'.',[listener.id,speaker.id]);}
        break;
      case'familia':
        if(accept){ls.familyConsentAt=sl.familyConsentAt=now;
          for(const[p,o]of[[speaker,listener],[listener,speaker]])p.memory.remember({type:'familia',text:'Decidimos, eu e '+o.name+', tentar formar uma família.',importance:.85,valence:.6,people:[o.id],pinned:true},now);
          c.logEvent('family_consent',speaker.name+' e '+listener.name+' decidiram, de comum acordo, tentar formar uma família.',[speaker.id,listener.id]);
        }else{sl.familyConsentAt=null;sl.familyDeclinedAt=now;speaker.memory.remember({type:'familia',text:listener.name+' ainda não quer formar uma família.',importance:.45,valence:-.15,people:[listener.id]},now);
          c.logEvent('family_declined',listener.name+' preferiu ainda não formar uma família com '+speaker.name+'.',[listener.id,speaker.id]);}
        break;
      case'cuidado':listener.needs.care=clamp(listener.needs.care+.2,0,1);break;
    }
  }
  _desire(p,conv){
    const feel=conv.feel[p.id],avg=feel.length?feel.reduce((s,v)=>s+v,0)/feel.length:0;
    return.35+(1-p.needs.social)*.5+avg*.4+p.personality.sociability*.2-conv.turns.length*.06-(1-p.needs.energy)*.45;
  }
  _shouldEnd(conv,a,b){return conv.turns.length>=conv.maxTurns||this._desire(a,conv)<.2||this._desire(b,conv)<.12;}
  end(conv,reason){
    if(conv.ended)return;conv.ended=true;this.conversations.delete(conv.id);
    const c=this.ctx,now=c.now,[a,b]=conv.participants.map(id=>c.get(id));
    if(a&&b&&conv.turns.length){
      const closer=c.get(conv.turnOf)||a,other=closer===a?b:a;
      closer.speech={text:generateLine('despedida','open',{speaker:closer,listener:other,rng:conv.rng,hour:c.hour}),from:now,until:now+SOCIAL_CONFIG.turnMinutes/2};
    }
    const topics=[...new Set(conv.topics)].map(t=>TOPIC_LABELS[t]);
    for(const[p,o]of[[a,b],[b,a]]){
      if(!p)continue;
      const feel=conv.feel[p.id],valence=feel.length?clamp(feel.reduce((s,v)=>s+v,0)/feel.length,-1,1):0;
      if(o&&conv.turns.length){
        const rel=getRel(p,o.id,now),before=relationshipLabel(rel),first=rel.interactions===0;
        rel.interactions++;if(valence>=0)rel.positive++;else rel.negative++;rel.lastInteraction=now;
        rel.history.push({at:now,type:'conversa',valence:+valence.toFixed(2),turns:conv.turns.length});if(rel.history.length>12)rel.history.shift();
        p.memory.remember({type:'conversa',text:(first?'Primeira conversa com ':'Conversei com ')+o.name+(topics.length?' sobre '+topics.slice(0,3).join(', '):'')+'.',importance:clamp(.3+Math.abs(valence)*.4+(first?.3:0),0,1),valence,people:[o.id],shareable:first,key:first?'primeira-conversa:'+[p.id,o.id].sort().join('-'):null},now);
        p.stats.conversations++;
        const after=relationshipLabel(rel);
        if(after!==before&&!['Avistado','Desconhecido'].includes(after))c.logEvent('relationship_change',p.name+' agora vê '+o.name+' como: '+after.toLowerCase()+'.',[p.id,o.id]);
        c.develop(p,'social',valence);
      }
      c.finishConversation(p,conv,valence,reason);
    }
    if(a&&b&&conv.turns.length)c.logEvent('conversation_ended',a.name+' e '+b.name+' conversaram ('+conv.turns.length*2+' falas'+(topics.length?'; assuntos: '+topics.join(', '):'')+').',[a.id,b.id]);
  }
}
