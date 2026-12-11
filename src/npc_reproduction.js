// npc_reproduction.js · MATRIX 0.3.0-modular · schema 3
// Condições individuais e do par, consentimento mútuo, concepção, gestação pelo calendário simulado,
// nascimento (novo indivíduo pela mesma createPerson), herança genética e escolha do nome pelos pais.
// A concepção é tratada de forma abstrata: só ocorre entre adultos em um relacionamento, sem
// parentesco próximo, quando ambos, cada um pela própria avaliação, querem formar família.
import{clamp,makeRng}from'./core.js';
import{MIN_PER_DAY}from'./npc_time.js';
import{createPerson,inheritGenome,ADULT_AGE}from'./npc_person.js';
import{getRel}from'./npc_social.js';

export const REPRO_CONFIG={gestationDays:270,dailyConceptionChance:.06,consentValidDays:60,postpartumDays:180,femaleFertileUntil:45,maleFertileUntil:65,minHealth:.5,maxDistance:4};

export function fertility(p,age){
  if(age<ADULT_AGE)return 0;
  if(p.sex==='F')return age<=32?1:age>=REPRO_CONFIG.femaleFertileUntil?0:1-(age-32)/(REPRO_CONFIG.femaleFertileUntil-32);
  return age<=45?1:age>=REPRO_CONFIG.maleFertileUntil?0:1-(age-45)/(REPRO_CONFIG.maleFertileUntil-45)*.7;
}

// Intenção individual de ter um filho com o parceiro: depende só do estado e da memória de quem avalia.
export function familyIntention(p,partner,ctx){
  const now=ctx.now,rel=getRel(p,partner.id,now,false),per=p.personality,f=[],add=(name,v)=>{f.push({name,value:+v.toFixed(3)});return v;};
  if(!ctx.isAdult(p)||!ctx.isAdult(partner))return{wants:false,score:0,factors:[{name:'menor de idade',value:-1}]};
  if(ctx.closeKin(p,partner))return{wants:false,score:0,factors:[{name:'parentesco próximo',value:-1}]};
  if(!rel||!rel.partner)return{wants:false,score:0,factors:[{name:'sem relacionamento',value:-1}]};
  add('desejo de formar família',per.familyDesire*.45);add('afeto',rel.affection*.25);add('confiança',rel.trust*.15);add('atração',rel.romance*.15);
  add('tempo de relacionamento',Math.min(1,(now-(rel.partnerSince??now))/(300*MIN_PER_DAY))*.35-.25);
  add('humor',p.emotion.valence*.08);add('saúde',(p.needs.health-.7)*.3);
  const kids=ctx.childrenOf(p),young=kids.filter(k=>ctx.ageOf(k)<1.5).length;
  add('filhos pequenos',-young*.35);add('número de filhos',-Math.max(0,kids.length-Math.round(per.familyDesire*4))*.15);
  const score=f.reduce((s,x)=>s+x.value,0);
  return{wants:score>=.6,score:+score.toFixed(3),factors:f.sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))};
}

// Verifica todas as condições de um par para uma tentativa de concepção. Devolve os motivos de bloqueio.
export function conceptionCheck(a,b,ctx){
  const now=ctx.now,reasons=[];
  const female=a.sex==='F'?a:b.sex==='F'?b:null,male=a.sex==='M'?a:b.sex==='M'?b:null;
  if(!female||!male)reasons.push('perfis reprodutivos incompatíveis');
  for(const p of[a,b]){const age=ctx.ageOf(p);if(age<ADULT_AGE)reasons.push(p.name+' não é adulto');if(p.needs.health<REPRO_CONFIG.minHealth)reasons.push(p.name+' sem saúde suficiente');}
  if(ctx.closeKin(a,b))reasons.push('parentesco próximo');
  const ra=getRel(a,b.id,now,false),rb=getRel(b,a.id,now,false);
  if(!ra||!rb||!ra.partner||!rb.partner)reasons.push('sem relacionamento');
  const valid=r=>r&&r.familyConsentAt&&now-r.familyConsentAt<=REPRO_CONFIG.consentValidDays*MIN_PER_DAY;
  if(!valid(ra)||!valid(rb))reasons.push('sem consentimento mútuo registrado');
  if(female){
    if(female.pregnancy)reasons.push(female.name+' já está grávida');
    if(female.reproduction.lastBirthAt&&now-female.reproduction.lastBirthAt<REPRO_CONFIG.postpartumDays*MIN_PER_DAY)reasons.push('intervalo após parto');
  }
  // O consentimento é reavaliado agora: cada um pode ter mudado de ideia.
  if(!reasons.length){for(const[p,o]of[[a,b],[b,a]])if(!familyIntention(p,o,ctx).wants)reasons.push(p.name+' não quer mais');}
  if(!reasons.length&&!(ctx.sameSpace(a,b)&&ctx.distance(a,b)<=REPRO_CONFIG.maxDistance))reasons.push('não estão juntos');
  const chance=!reasons.length?REPRO_CONFIG.dailyConceptionChance*fertility(female,ctx.ageOf(female))*fertility(male,ctx.ageOf(male)):0;
  return{ok:!reasons.length,reasons,chance,female,male};
}

// Uma tentativa por par e por dia simulado. roll permite testes controlados.
export function attemptConception(a,b,ctx,roll=null){
  const check=conceptionCheck(a,b,ctx);if(!check.ok)return{conceived:false,...check};
  const r=roll??makeRng(ctx.seed,'conception',[a.id,b.id].sort().join('-'),Math.floor(ctx.now/MIN_PER_DAY)).next();
  if(r>=check.chance)return{conceived:false,...check,roll:r};
  const now=ctx.now,mother=check.female,father=check.male;
  mother.pregnancy={fatherId:father.id,conceivedAt:now,dueAt:now+REPRO_CONFIG.gestationDays*MIN_PER_DAY,gestationDays:REPRO_CONFIG.gestationDays};
  for(const[p,o]of[[mother,father],[father,mother]])p.memory.remember({type:'gravidez',text:mother.id===p.id?'Descobri que estou grávida de '+o.name+'.':mother.name+' está grávida. Seremos pais.',importance:.95,valence:.7,people:[o.id],pinned:true,shareable:true,key:'gravidez:'+mother.id+':'+(now|0)},now);
  mother.life.push({at:now,text:'Gravidez registrada (pai: '+father.name+')'});
  ctx.logEvent('pregnancy','Uma gravidez foi registrada: '+mother.name+' e '+father.name+'. Previsão: '+ctx.formatDate(mother.pregnancy.dueAt)+'.',[mother.id,father.id]);
  return{conceived:true,...check,roll:r};
}

export const pregnancyProgress=(p,now)=>p.pregnancy?clamp((now-p.pregnancy.conceivedAt)/(p.pregnancy.dueAt-p.pregnancy.conceivedAt),0,1):0;

// ── nomes ─────────────────────────────────────────────────────────────────────────────────────
// Cada nome tem um estilo; cada genitor tem gosto próprio por estilo (derivado da personalidade e da
// semente). A escolha combina os dois gostos (média geométrica: precisa agradar a ambos) e exclui
// qualquer nome já usado na população.
export const NAME_POOL={
  F:[['Lia','natureza'],['Flora','natureza'],['Iris','natureza'],['Maia','natureza'],['Aurora','natureza'],['Clara','classico'],['Helena','classico'],['Sofia','classico'],['Alice','classico'],['Beatriz','classico'],['Luna','moderno'],['Valentina','moderno'],['Yara','moderno'],['Nina','moderno'],['Ana','tradicional'],['Maria','tradicional'],['Rosa','tradicional'],['Teresa','tradicional'],['Cecília','classico'],['Jade','moderno'],['Marina','natureza'],['Lara','moderno'],['Joana','tradicional'],['Isadora','classico']],
  M:[['Caio','moderno'],['Theo','moderno'],['Enzo','moderno'],['Davi','moderno'],['Rio','natureza'],['Cedro','natureza'],['Bento','tradicional'],['João','tradicional'],['Pedro','tradicional'],['José','tradicional'],['Artur','classico'],['Heitor','classico'],['Lucas','classico'],['Rafael','classico'],['Gael','moderno'],['Iago','moderno'],['Tomás','tradicional'],['Otávio','classico'],['Martim','tradicional'],['Ravi','moderno'],['Elias','classico'],['Bruno','tradicional'],['Samuel','classico'],['Noah','moderno']]
};
const STYLES=['natureza','classico','moderno','tradicional'];
export function stylePreference(p,seed){
  const per=p.personality,rng=makeRng(seed,'name-style',p.id);
  return{natureza:.3+per.curiosity*.3+rng.next()*.3,classico:.3+per.patience*.3+rng.next()*.3,moderno:.3+per.creativity*.35+per.impulsivity*.1+rng.next()*.25,tradicional:.3+per.familyDesire*.25+(1-per.riskTolerance)*.15+rng.next()*.25};
}
export function chooseName(mother,father,sex,usedNames,ctx){
  const pm=stylePreference(mother,ctx.seed),pf=stylePreference(father,ctx.seed),rng=makeRng(ctx.seed,'name',mother.id,father.id,ctx.now|0);
  const honorPenalty=name=>[mother,father].some(par=>Object.values(par.relationships).some(r=>r.resentment>.5&&ctx.get(r.id)?.name===name))?.5:1;
  const scored=NAME_POOL[sex].filter(([n])=>!usedNames.has(n.toLowerCase())).map(([name,style])=>{const sm=pm[style]*(.9+rng.next()*.2),sf=pf[style]*(.9+rng.next()*.2);return{name,style,score:Math.sqrt(sm*sf)*honorPenalty(name),sm,sf};}).sort((a,b)=>b.score-a.score);
  if(scored.length){const c=scored[0];return{name:c.name,style:c.style,proposer:c.sm>=c.sf?mother:father,score:+c.score.toFixed(3),alternatives:scored.slice(1,4).map(s=>s.name)};}
  // Lista esgotada: combina com o nome de um genitor e um ordinal, garantindo unicidade.
  const base=(rng.bool()?mother:father).name;let k=2;while(usedNames.has((base+' '+roman(k)).toLowerCase()))k++;
  return{name:base+' '+roman(k),style:'homenagem',proposer:rng.bool()?mother:father,score:0,alternatives:[]};
}
const roman=n=>['','I','II','III','IV','V','VI','VII','VIII','IX','X'][n]||String(n);

// Nascimento: remove a gestação antes de criar o bebê (não há como gerar duplicatas) e cria o novo
// indivíduo com a mesma função usada pelos fundadores.
export function giveBirth(mother,ctx){
  const preg=mother.pregnancy;if(!preg)return null;
  const father=ctx.get(preg.fatherId);mother.pregnancy=null;
  const now=ctx.now,id=ctx.allocateId(),rng=makeRng(ctx.seed,'birth',id);
  const sex=rng.bool(.5)?'F':'M';
  const genome=inheritGenome(mother.genome,father?father.genome:mother.genome,sex,rng);
  const naming=chooseName(mother,father||mother,sex,ctx.usedNames(),ctx);
  const child=createPerson({id,name:naming.name,sex,seed:ctx.seed,birthMinute:now,genome,mother:mother.id,father:father?father.id:null,generation:Math.max(mother.generation,father?father.generation:0)+1,home:mother.home?{...mother.home}:null,x:mother.location.x,z:mother.location.z,caregiverId:mother.id,namedBy:{mother:mother.id,father:father?.id||null,proposer:naming.proposer.id,style:naming.style,alternatives:naming.alternatives}});
  child.location={...mother.location,carriedBy:mother.id};
  ctx.addPerson(child);
  mother.children.push(id);if(father)father.children.push(id);
  mother.reproduction.births++;mother.reproduction.lastBirthAt=now;
  const childLabel=sex==='F'?'filha':'filho';
  for(const parent of[mother,father].filter(Boolean)){
    const r=getRel(parent,id,now);Object.assign(r,{knowledge:1,familiarity:.6,trust:.7,affection:.8,knowsName:true,family:childLabel==='filha'?'Filha':'Filho'});
    const c=getRel(child,parent.id,now);Object.assign(c,{knowledge:.5,familiarity:.4,trust:.6,affection:.5,knowsName:true,family:parent.sex==='F'?'Mãe':'Pai'});
    const present=parent===mother||ctx.sameSpace(parent,mother)&&ctx.distance(parent,mother)<40;
    if(present)parent.memory.remember({type:'nascimento',text:'Nasceu '+(sex==='F'?'nossa filha':'nosso filho')+', '+naming.name+'.',importance:1,valence:.9,people:[id],pinned:true,shareable:true,key:'nascimento:'+id},now);
    parent.life.push({at:now,text:'Nascimento de '+naming.name+' ('+childLabel+')'});
  }
  child.memory.remember({type:'nascimento',text:'Nasci.',importance:1,valence:.2,people:[mother.id].concat(father?[father.id]:[]),pinned:true},now);
  child.life.push({at:now,text:'Nasceu (mãe: '+mother.name+(father?', pai: '+father.name:'')+')'});
  ctx.logEvent('birth','Uma criança nasceu: '+naming.name+' ('+childLabel+' de '+mother.name+(father?' e '+father.name:'')+').',[id,mother.id].concat(father?[father.id]:[]));
  ctx.logEvent('naming',(father?mother.name+' e '+father.name:mother.name)+' escolheram o nome '+naming.name+' (estilo '+naming.style+', proposto por '+naming.proposer.name+').',[id,mother.id].concat(father?[father.id]:[]));
  return child;
}
