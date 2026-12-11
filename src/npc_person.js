// npc_person.js · MATRIX 0.3.0-modular · schema 3
// Estrutura universal do indivíduo: identidade, fases da vida, personalidade, genética e aparência.
// Adão, Eva e qualquer pessoa nascida na simulação são criados pela mesma função createPerson().
import{clamp,lerp,makeRng}from'./core.js';
import{MIN_PER_YEAR,ageYears}from'./npc_time.js';
import{NpcMemory}from'./npc_memory.js';

export const TRAITS=['sociability','curiosity','empathy','patience','aggressiveness','extroversion','introversion','confidence','independence','impulsivity','riskTolerance','creativity','relationshipInterest','familyDesire'];
export const TRAIT_LABELS={sociability:'Sociabilidade',curiosity:'Curiosidade',empathy:'Empatia',patience:'Paciência',aggressiveness:'Agressividade',extroversion:'Extroversão',introversion:'Introversão',confidence:'Confiança',independence:'Independência',impulsivity:'Impulsividade',riskTolerance:'Tolerância ao risco',creativity:'Criatividade',relationshipInterest:'Interesse por relacionamentos',familyDesire:'Desejo de formar família'};
export const ADULT_AGE=18;
export const LIFE_PHASES=[
  {id:'recem_nascido',label:'Recém-nascido',min:0},{id:'bebe',label:'Bebê',min:1/12},{id:'crianca',label:'Criança',min:2},
  {id:'adolescente',label:'Adolescente',min:12},{id:'adulto',label:'Adulto',min:ADULT_AGE},{id:'idoso',label:'Idoso',min:65}
];
export const SEX_LABELS={M:'Masculino',F:'Feminino'};
export const EYE_DOMINANCE={castanho:4,mel:3,verde:2,azul:1,cinza:1};
export const HAIR_DOMINANCE={preto:4,castanho:3,loiro:2,ruivo:1};
export const HAIR_HEX={preto:0x1c1613,castanho:0x4a3020,loiro:0xc9a45a,ruivo:0x8e3b1e};
export const EYE_HEX={castanho:0x4b2e1a,mel:0x8a6326,verde:0x3f7a4a,azul:0x3f6fa8,cinza:0x7d8890};
const CLOTHING_COLORS=[0x3d6b8c,0x7a3b3b,0x4f7a4a,0x8c6d3d,0x5b4f7a,0x2f4f4f,0xb07a4a,0x6a6f76,0x9c4f6b,0x3f8a86];
const PANTS_COLORS=[0x2c3440,0x3b3328,0x4a4f57,0x1f2a36,0x5a4a3a];

export const ageOf=(person,now)=>Math.max(0,ageYears(person.birthMinute,now));
export function phaseOf(person,now){const age=ageOf(person,now);let phase=LIFE_PHASES[0];for(const p of LIFE_PHASES)if(age>=p.min)phase=p;return phase;}
export const isAdult=(person,now)=>ageOf(person,now)>=ADULT_AGE;
export const isDependent=(person,now)=>ageOf(person,now)<2;
export const formatId=serial=>'NPC-'+String(serial).padStart(6,'0');
export const serialOf=id=>Number(String(id).replace(/^NPC-/,''))||0;

// Aproximação de N(0,1) determinística a partir do RNG da simulação.
export const gaussian=rng=>(rng.next()+rng.next()+rng.next()-1.5)/.5;
export function expressAllele(alleles,dominance){const[a,b]=alleles;return(dominance[b]||0)>(dominance[a]||0)?b:a;}

// Fração da altura adulta por idade (curva de crescimento simplificada).
const GROWTH=[[0,.29],[1,.43],[2,.5],[6,.66],[12,.85],[15,.95],[18,1]];
export function growthFactor(age){
  if(age>=18)return 1;
  for(let i=1;i<GROWTH.length;i++){const[a0,g0]=GROWTH[i-1],[a1,g1]=GROWTH[i];if(age<=a1)return lerp(g0,g1,(age-a0)/(a1-a0));}
  return 1;
}
export const currentHeight=(person,now)=>person.genome.heightPotential*growthFactor(ageOf(person,now));

export function normalizePersonality(values){
  const out={};for(const t of TRAITS)out[t]=clamp(Number(values[t]??.5),0,1);
  out.introversion=clamp(1-out.extroversion,0,1);
  return out;
}

// Herança: um alelo de cada genitor para olhos e cabelo; traços contínuos pela média com pequena variação.
export function inheritGenome(mother,father,sex,rng){
  const pick=list=>list[rng.int(0,1)];
  const predispositions={};
  for(const t of TRAITS)if(t!=='introversion')predispositions[t]=clamp((mother.predispositions[t]+father.predispositions[t])/2+gaussian(rng)*.08,.03,.97);
  return{
    eyes:[pick(mother.eyes),pick(father.eyes)],hair:[pick(mother.hair),pick(father.hair)],
    heightPotential:clamp((mother.heightPotential+father.heightPotential)/2+(sex==='M'?.065:-.065)+gaussian(rng)*.035,1.45,2.05),
    skinTone:clamp((mother.skinTone+father.skinTone)/2+gaussian(rng)*.04,0,1),
    build:clamp((mother.build+father.build)/2+gaussian(rng)*.06,0,1),
    hairTexture:clamp((mother.hairTexture+father.hairTexture)/2+gaussian(rng)*.1,0,1),
    predispositions,inheritedFrom:{mother:mother.ownerId||null,father:father.ownerId||null}
  };
}

// Aparência: deriva do genoma (cores, altura, compleição) e de escolhas individuais (corte, roupas).
export function buildAppearance(genome,sex,personality,rng,overrides={}){
  const hairColor=expressAllele(genome.hair,HAIR_DOMINANCE),eyeColor=expressAllele(genome.eyes,EYE_DOMINANCE);
  const curly=genome.hairTexture>.7;
  const styles=sex==='F'?(curly?['cacheado','longo','coque']:['longo','coque','medio','curto']):(curly?['cacheado','curto']:['curto','medio','raspado']);
  const style=overrides.hairStyle||styles[Math.floor(personality.creativity*.999*styles.length)%styles.length];
  const clothingStyle=overrides.clothingStyle||(sex==='F'?(rng.bool(.5)?'vestido':'calca'):(rng.bool(.25)?'bermuda':'calca'));
  return{
    hairStyle:style,hairColor,eyeColor,skinTone:genome.skinTone,build:genome.build,
    beard:overrides.beard??(sex==='M'&&rng.bool(.45)),
    clothing:{style:clothingStyle,top:overrides.top??rng.pick(CLOTHING_COLORS),bottom:overrides.bottom??rng.pick(PANTS_COLORS),shoes:overrides.shoes??0x2a2522}
  };
}

export function createNeeds(){return{energy:.85,social:.6,stimulation:.6,comfort:.75,safety:.9,health:1,care:1};}

export function createPerson(spec){
  const rng=makeRng(spec.seed||'MATRIX','person',spec.id);
  const personality=normalizePersonality(spec.personality||spec.genome.predispositions);
  const genome={...spec.genome,ownerId:spec.id};
  return{
    kind:'npc',id:spec.id,name:spec.name,sex:spec.sex,generation:spec.generation||0,birthMinute:spec.birthMinute,
    parents:{mother:spec.mother||null,father:spec.father||null},children:[],namedBy:spec.namedBy||null,
    genome,appearance:spec.appearance||buildAppearance(genome,spec.sex,personality,rng),personality,
    needs:createNeeds(),emotion:{valence:.2,stress:.1,arousal:.45,label:'tranquilo'},
    location:{mode:'outside',x:spec.x??0,z:spec.z??0,y:0,districtId:null,buildingId:null,floor:0,roomId:null,carriedBy:null},
    heading:spec.heading??0,home:spec.home||null,
    action:null,intent:'',goal:'',
    brain:{nextDecisionAt:0,decisions:0,lastDecision:null,log:[],cooldowns:{}},
    learning:{bias:{},places:{},buildings:{}},
    relationships:{},memory:new NpcMemory(),life:[],
    pregnancy:null,reproduction:{births:0,lastBirthAt:null},caregiverId:spec.caregiverId||null,
    stats:{conversations:0,refusals:0,explorations:0,visits:0}
  };
}

// Serialização apenas de dados lógicos (sem objetos de renderização ou caminhos transitórios).
export function serializePerson(p){
  const{memory,action,...rest}=p;
  return JSON.parse(JSON.stringify({...rest,memory:memory.serialize(),action:action?{type:action.type,target:action.target||null,startedAt:action.startedAt}:null}));
}
export function restorePerson(data){
  const p={...data,memory:new NpcMemory(data.memory||{}),action:null};
  p.personality=normalizePersonality(p.personality||{});
  p.needs={...createNeeds(),...(p.needs||{})};
  p.brain={nextDecisionAt:0,decisions:0,lastDecision:null,log:[],cooldowns:{},...(p.brain||{})};
  p.learning={bias:{},places:{},buildings:{},...(p.learning||{})};
  p.relationships=p.relationships||{};p.life=p.life||[];p.children=p.children||[];
  p.location={mode:'outside',x:0,z:0,y:0,districtId:null,buildingId:null,floor:0,roomId:null,carriedBy:null,...(p.location||{})};
  return p;
}

// ── fundadores ─────────────────────────────────────────────────────────────────────────────────
// Configuração inicial dos dois fundadores. Personalidades partem de bases distintas com pequena
// variação determinística a partir da semente do mundo. Nenhuma relação inicial é definida.
export const FOUNDER_CONFIG={
  adam:{id:formatId(1),name:'Adão',sex:'M',ageYears:24,
    personality:{sociability:.52,curiosity:.8,empathy:.48,patience:.42,aggressiveness:.34,extroversion:.5,confidence:.68,independence:.76,impulsivity:.5,riskTolerance:.7,creativity:.58,relationshipInterest:.55,familyDesire:.5},
    genome:{eyes:['castanho','verde'],hair:['castanho','loiro'],heightPotential:1.8,skinTone:.42,build:.62,hairTexture:.3},
    appearance:{hairStyle:'curto',beard:true,clothingStyle:'calca',top:0x4f7a4a,bottom:0x2c3440}},
  eve:{id:formatId(2),name:'Eva',sex:'F',ageYears:23,
    personality:{sociability:.7,curiosity:.62,empathy:.74,patience:.64,aggressiveness:.2,extroversion:.66,confidence:.57,independence:.6,impulsivity:.34,riskTolerance:.44,creativity:.72,relationshipInterest:.62,familyDesire:.6},
    genome:{eyes:['mel','azul'],hair:['preto','ruivo'],heightPotential:1.66,skinTone:.36,build:.4,hairTexture:.55},
    appearance:{hairStyle:'longo',beard:false,clothingStyle:'vestido',top:0x9c4f6b,bottom:0x3b3328}}
};

export function createFounder(config,{seed,now,home,x,z,heading}){
  const rng=makeRng(seed,'founder',config.id);
  const personality={};for(const[t,v]of Object.entries(config.personality))personality[t]=clamp(v+(rng.next()-.5)*.08,.03,.97);
  const predispositions={...personality};
  const genome={...config.genome,predispositions};
  const p=createPerson({id:config.id,name:config.name,sex:config.sex,seed,birthMinute:now-config.ageYears*MIN_PER_YEAR,genome,personality,home,x,z,heading,generation:0});
  p.appearance=buildAppearance(p.genome,p.sex,p.personality,rng,config.appearance);
  return p;
}
