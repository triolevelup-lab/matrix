// interiors.js · MATRIX 0.3.0-modular · schema 3
// Biblioteca de modelos de interior reutilizáveis. Cada edifício compatível recebe uma instância
// leve do modelo do seu tipo (dimensões, orientação, pavimentos e variações vêm do edifício) e
// a planta de um pavimento só é gerada quando necessária. Não importa render.js nem input.js:
// as instâncias desses sistemas chegam ao InteriorController por injeção (sem ciclos).
import{EYE_H,WALL_T,FLOOR_H,CHUNKS_SIDE,clamp,distance2D,makeRng,worldToChunk}from'./core.js';

export const TEST_HOUSE_ORIGIN={x:0,z:420};
export const INTERIOR_HEIGHT=2.7;
export const ENTRY_RADIUS=3.2,ENTRY_MAX_Y=6,ENTRY_LATERAL=2.2;

const DOOR_HALF=.55,DOOR_H=2.15,PASSAGE_H=2.15,FREE_STRIP=1.0;
const MOVE_LIMITS={speed:4.2,verticalSpeed:1.6};
const NORMALS={north:{x:0,z:-1},south:{x:0,z:1},west:{x:-1,z:0},east:{x:1,z:0}};
const WALL_COLORS=[0xd9d2c3,0xcfd8d3,0xe0d4c0,0xc9ccd6,0xd8c8c0,0xe3dccf];
const WOOD_COLORS=[0x8a6242,0x9c7b58,0x7a5a3e,0xa5835e,0x6f5038];
const TILE_COLORS=[0xa9aca6,0xb7b2a6,0x9fa7aa,0xc2bdb2];
const SOFA_COLORS=[0x4e6a78,0x6b5a7a,0x5d7a5a,0x7a4e4e,0x7a6a4e];
const RUG_COLORS=[0x7d3f3a,0x3f5a7d,0x5a6b3f,0x6b4f7d];
const ACCENT_COLORS=[0x65a3b5,0xb58f65,0x7fb565,0xb56577,0x8f7fb5,0xb5a865];

const roundHalf=v=>Math.round(v*2)/2;
const yawFacing=d=>Math.atan2(-d.x,-d.z);
const yawToward=(from,to)=>Math.atan2(-(to.x-from.x),-(to.z-from.z));

export const TYPE_LABELS={casa:'Casa',apartamento:'Apartamento',torre_residencial:'Torre residencial',escritorio:'Escritório',loja:'Loja',comercio:'Comércio',quiosque:'Quiosque',galpao:'Galpão',instituicao:'Instituição',terminal:'Terminal'};

// Modelos ativos. `build(instance, floor)` devolve a planta lógica de um pavimento.
export const INTERIOR_MODELS={
  house_basic:{id:'house_basic',label:'Casa básica',types:['casa'],dimensions:houseDimensions,build:buildHouseFloor},
  residential_multifloor:{id:'residential_multifloor',label:'Residencial multiandar',types:['apartamento','torre_residencial'],dimensions:residentialDimensions,build:buildResidentialFloor}
};
// Modelos previstos (sem interior nesta etapa). Tipos listados aqui não recebem o modelo residencial.
export const PLANNED_MODELS={commercial_shop:['loja','comercio','quiosque'],office_building:['escritorio'],industrial_hall:['galpao'],public_institution:['instituicao'],transport_terminal:['terminal']};
const TYPE_TO_MODEL=Object.fromEntries(Object.values(INTERIOR_MODELS).flatMap(model=>model.types.map(type=>[type,model.id])));

export function modelIdFor(building){return building&&TYPE_TO_MODEL[building.type]||null;}

export function entranceSide(building){
  const b=building;
  return b.entrance.z<b.z?'north':b.entrance.z>b.z?'south':b.entrance.x<b.x?'west':'east';
}

function entranceAccepts(building,p){
  if(!p||p.y>ENTRY_MAX_Y)return false;
  const n=NORMALS[entranceSide(building)],fx=building.entrance.x-n.x*.6,fz=building.entrance.z-n.z*.6,dx=p.x-fx,dz=p.z-fz;
  const outward=dx*n.x+dz*n.z,lateral=Math.abs(dx*n.z-dz*n.x);
  return outward>=.25&&lateral<=ENTRY_LATERAL&&distance2D(p.x,p.z,building.entrance.x,building.entrance.z)<=ENTRY_RADIUS;
}

// Referencial local do edifício: u lateral (espelhável), v profundidade a partir da fachada da porta.
// Entradas cardeais => toda rotação é múltipla de 90° e os retângulos ficam alinhados aos eixos.
export function buildingFrame(building,mirror=1){
  const side=entranceSide(building),n=NORMALS[side],f={x:-n.x,z:-n.z},r={x:-f.z,z:f.x};
  const alongX=side==='north'||side==='south';
  const facadeLen=alongX?building.width:building.depth,depthLen=alongX?building.depth:building.width;
  const facade={x:building.entrance.x+f.x*.6,z:building.entrance.z+f.z*.6};
  const toWorld=(u,v)=>({x:facade.x+r.x*u*mirror+f.x*v,z:facade.z+r.z*u*mirror+f.z*v});
  const toLocal=(x,z)=>{const dx=x-facade.x,dz=z-facade.z;return{u:(dx*r.x+dz*r.z)*mirror,v:dx*f.x+dz*f.z};};
  const rect=(u0,u1,v0,v1,y0,y1)=>{const a=toWorld(u0,v0),b=toWorld(u1,v1);return{minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z),minY:y0,maxY:y1};};
  const approach={x:building.entrance.x+n.x*1.4,y:EYE_H+.2,z:building.entrance.z+n.z*1.4,yaw:yawFacing(f),pitch:-.05};
  return{side,n,f,r,mirror,facadeLen,depthLen,facade,toWorld,toLocal,rect,approach,entrance:{x:building.entrance.x,z:building.entrance.z},canEnterFrom:p=>entranceAccepts(building,p)};
}

// Acumulador de um pavimento: visuais (caixas), colisores, cômodos e pontos.
function floorBuilder(frame,base,H){
  const ht=WALL_T/2,visuals=[],colliders=[],rooms=[];
  const rect=(u0,u1,v0,v1,y0=0,y1=H)=>frame.rect(u0,u1,v0,v1,base+y0,base+y1);
  const vis=(id,kind,material,box,color=null)=>{visuals.push({id,kind,material,color,rect:box});};
  const block=(id,kind,box)=>{colliders.push({id,kind,minX:box.minX,maxX:box.maxX,minZ:box.minZ,maxZ:box.maxZ,minY:base,maxY:base+H,open:false});};
  const solid=(id,kind,material,box,color=null)=>{vis(id,kind,material,box,color);block(id,kind,box);};
  const segments=(a0,a1,gaps)=>{const out=[];let s=a0;for(const g of[...gaps].sort((x,y)=>x.c-y.c)){if(g.c-g.half-s>.02)out.push([s,g.c-g.half]);s=g.c+g.half;}if(a1-s>.02)out.push([s,a1]);return out;};
  const wallU=(id,u,v0,v1,gaps,color)=>{segments(v0,v1,gaps).forEach(([s,e],i)=>solid(id+'-'+i,'wall','wall',rect(u-ht,u+ht,s,e),color));for(const g of gaps)vis(id+'-verga-'+g.c.toFixed(2),'wall',g.lintel||'wall',rect(u-ht,u+ht,g.c-g.half,g.c+g.half,PASSAGE_H,H),g.lintel?null:color);};
  const wallV=(id,v,u0,u1,gaps,color)=>{segments(u0,u1,gaps).forEach(([s,e],i)=>solid(id+'-'+i,'wall','wall',rect(s,e,v-ht,v+ht),color));for(const g of gaps)vis(id+'-verga-'+g.c.toFixed(2),'wall',g.lintel||'wall',rect(g.c-g.half,g.c+g.half,v-ht,v+ht,PASSAGE_H,H),g.lintel?null:color);};
  const room=(id,name,u0,u1,v0,v1,extra={})=>{rooms.push({id,name,u0,u1,v0,v1,...rect(u0,u1,v0,v1),...extra});};
  const at=(u,v)=>({...frame.toWorld(u,v),y:base+EYE_H});
  // Zona de um cômodo em coordenadas (a, w): a cresce a partir da parede de acesso, w a partir de uma borda.
  const zone=(uInner,dirU,vRef,dirV)=>({
    box:(a0,a1,w0,w1,y0,y1)=>{const ua=uInner+dirU*a0,ub=uInner+dirU*a1,va=vRef+dirV*w0,vb=vRef+dirV*w1;return rect(Math.min(ua,ub),Math.max(ua,ub),Math.min(va,vb),Math.max(va,vb),y0,y1);},
    point:(a,w)=>at(uInner+dirU*a,vRef+dirV*w),
    local:(a,w)=>({u:uInner+dirU*a,v:vRef+dirV*w})
  });
  return{ht,rect,vis,block,solid,wallU,wallV,room,at,zone,visuals,colliders,rooms};
}

// Peças de mobiliário: [id, material, a0, a1, w0, w1, altura, cor, sólido].
function placeAll(b,z,prefix,items){
  for(const[id,material,a0,a1,w0,w1,h,color,solid=true]of items){
    const y0=Array.isArray(h)?h[0]:0,y1=Array.isArray(h)?h[1]:h,box=z.box(a0,a1,w0,w1,y0,y1);
    if(solid)b.solid(prefix+'-'+id,'furniture',material,box,color);else b.vis(prefix+'-'+id,'furniture',material,box,color);
  }
}
function stairItems(Rw,Dv,H,color){
  const items=[],L=Dv-.2,n=8;
  for(let k=0;k<n;k++)items.push(['degrau-'+k,'steps',Rw-1.15,Rw-.05,.1+k*L/n,.1+(k+1)*L/n,(k+1)*H/n*.92,color,false]);
  items.push(['corrimao','metal',Rw-1.2,Rw-1.15,.1,Dv-.1,[.9,1.0],null,false]);
  return items;
}
function lamp(b,id,c,y){b.vis(id,'lamp','lamp',b.rect(c.u-.25,c.u+.25,c.v-.25,c.v+.25,y-.05,y));}
function routePoints(plan,hub,points){return[plan.spawn,...(plan.hubEntry?[plan.hubEntry]:[]),hub,...points];}

function finishPlan(inst,floor,base,W,D,H,b,extra){
  const{frame}=inst,hw=W/2;
  const isInside=(x,z)=>{const l=frame.toLocal(x,z);return l.v>0&&l.v<D&&Math.abs(l.u)<hw;};
  const roomAt=(x,z)=>{if(!isInside(x,z))return null;const l=frame.toLocal(x,z);return b.rooms.find(r=>l.u>=r.u0&&l.u<=r.u1&&l.v>=r.v0&&l.v<=r.v1)||null;};
  return{
    buildingId:inst.buildingId,modelId:inst.modelId,type:inst.building.type,districtId:inst.building.districtId,
    floor,floors:inst.floors,base,width:W,depth:D,height:H,side:frame.side,mirror:frame.mirror,
    entrance:{...frame.entrance,facade:frame.facade,doorWidth:DOOR_HALF*2,doorHeight:DOOR_H,onFloor:floor===0},
    center:{...frame.toWorld(0,D/2),y:base},bounds:frame.rect(-hw,hw,0,D,base,base+H),
    limits:{minY:base+.9,maxY:base+2.0,...MOVE_LIMITS},
    rooms:b.rooms,visuals:b.visuals,colliders:b.colliders,
    approach:frame.approach,toWorld:frame.toWorld,toLocal:frame.toLocal,canEnterFrom:frame.canEnterFrom,isInside,roomAt,
    ...extra
  };
}

// ── house_basic ────────────────────────────────────────────────────────────────────────────────
// Corredor central a partir da porta; sala e quarto na frente; cozinha e banheiro (ou escada, em
// casas de vários pavimentos) nos fundos quando a profundidade permite. Pavimentos superiores
// repetem a estrutura com quartos e banheiro.
function houseDimensions(frame,building){
  const multi=building.floors>1;
  return{W:roundHalf(clamp(frame.facadeLen*.4,10,Math.min(14,frame.facadeLen-1))),D:roundHalf(clamp(frame.depthLen*.35,multi?10:8,Math.min(11,frame.depthLen-1)))};
}

function buildHouseFloor(inst,floor){
  const{frame,dims:{W,D},palette:pal}=inst,H=INTERIOR_HEIGHT,base=floor*FLOOR_H,b=floorBuilder(frame,base,H),ht=b.ht;
  const rng=makeRng(inst.seed,inst.buildingId,'interior',floor);
  const hw=W/2,CH=.9,PH=.6,multi=inst.floors>1,ground=floor===0;
  const back=multi||D>=10,kv=back?D-3:D,pL=2.4,pR=roundHalf(kv*.6),pB=kv+1.5;
  const wallColor=ground?pal.wall:rng.pick(WALL_COLORS),woodA=ground?pal.woodA:rng.pick(WOOD_COLORS),woodB=ground?pal.woodB:rng.pick(WOOD_COLORS);
  const Rw=hw-CH-WALL_T,frontDv=kv-WALL_T,backDv=D-kv-WALL_T;

  // Pisos, teto, tapete.
  b.vis('piso-corredor','floor','tile',b.rect(-CH,CH,0,D,-.06,0),pal.tile);
  b.vis('piso-esq','floor','wood',b.rect(-hw,-CH,0,kv,-.06,0),woodA);
  b.vis('piso-dir','floor','wood',b.rect(CH,hw,0,kv,-.06,0),woodB);
  if(back){b.vis('piso-fundos-esq','floor','tile',b.rect(-hw,-CH,kv,D,-.06,0),pal.tile2);b.vis('piso-fundos-dir','floor','tile',b.rect(CH,hw,kv,D,-.06,0),pal.tile2);}
  b.vis('teto','ceiling','ceiling',b.rect(-hw-ht,hw+ht,-ht,D+ht,H,H+.06));
  b.vis('tapete-corredor','decor','rug',b.rect(-CH+.2,CH-.2,.8,kv-.8,0,.012),pal.rug);

  // Perímetro. No térreo, a parede da frente é um único colisor: a porta fica fechada e a saída é por F.
  if(ground){
    b.vis('parede-frente-esq','wall','wall',b.rect(-hw-ht,-DOOR_HALF,-ht,ht),wallColor);
    b.vis('parede-frente-dir','wall','wall',b.rect(DOOR_HALF,hw+ht,-ht,ht),wallColor);
    b.vis('verga-entrada','wall','wall',b.rect(-DOOR_HALF,DOOR_HALF,-ht,ht,DOOR_H,H),wallColor);
    b.vis('porta-entrada','door','door',b.rect(-DOOR_HALF,DOOR_HALF,-ht,ht+.03,0,DOOR_H));
    b.vis('sinal-saida','sign','exit',b.rect(-.32,.32,ht+.03,ht+.07,DOOR_H+.12,DOOR_H+.3));
    b.block('parede-frente','wall',b.rect(-hw-ht,hw+ht,-ht,ht));
  }else{
    b.solid('parede-frente','wall','wall',b.rect(-hw-ht,hw+ht,-ht,ht),wallColor);
    b.vis('janela-frente','window','glass',b.rect(-.6,.6,ht,ht+.02,1.0,2.0));
  }
  b.solid('parede-fundos','wall','wall',b.rect(-hw-ht,hw+ht,D-ht,D+ht),wallColor);
  b.solid('parede-esquerda','wall','wall',b.rect(-hw-ht,-hw+ht,ht,D-ht),wallColor);
  b.solid('parede-direita','wall','wall',b.rect(hw-ht,hw+ht,ht,D-ht),wallColor);
  b.vis('janela-esq','window','glass',b.rect(-hw+ht,-hw+ht+.02,kv/2-.7,kv/2+.7,1.0,2.0));
  b.vis('janela-dir','window','glass',b.rect(hw-ht-.02,hw-ht,kv/2-.7,kv/2+.7,1.0,2.0));

  // Corredor: uma passagem para cada cômodo.
  const leftGaps=[{c:pL,half:PH}],rightGaps=[{c:pR,half:PH}];
  if(back){leftGaps.push({c:pB,half:PH});rightGaps.push({c:pB,half:PH});}
  b.wallU('parede-corredor-esq',-CH,ht,D-ht,leftGaps,wallColor);
  b.wallU('parede-corredor-dir',CH,ht,D-ht,rightGaps,wallColor);
  if(back){b.wallV('divisoria-esq',kv,-hw+ht,-CH-ht,[],wallColor);b.wallV('divisoria-dir',kv,CH+ht,hw-ht,[],wallColor);}

  const names=ground?{L:['sala','Sala'],R:['quarto','Quarto'],BL:['cozinha','Cozinha'],BR:multi?['escada','Escada']:['banheiro','Banheiro']}
    :{L:['quarto-a','Quarto'],R:['quarto-b','Quarto'],BL:['banheiro','Banheiro'],BR:['escada','Escada']};
  b.room('corredor','Corredor',-CH,CH,0,D,{passages:[]});
  const zL=b.zone(-CH-ht,-1,ht,1),zR=b.zone(CH+ht,1,ht,1),zBL=b.zone(-CH-ht,-1,kv+ht,1),zBR=b.zone(CH+ht,1,kv+ht,1);
  const slots=[
    {key:'L',z:zL,p:pL,Dv:frontDv,u0:-hw,u1:-CH,v0:0,v1:kv},
    {key:'R',z:zR,p:pR,Dv:frontDv,u0:CH,u1:hw,v0:0,v1:kv}
  ];
  if(back)slots.push({key:'BL',z:zBL,p:pB,Dv:backDv,u0:-hw,u1:-CH,v0:kv,v1:D},{key:'BR',z:zBR,p:pB,Dv:backDv,u0:CH,u1:hw,v0:kv,v1:D});
  else slots.length=2;

  const furnish={
    sala:(z,Dv,id)=>{const sw=Dv*.45,variant=rng.int(0,1);placeAll(b,z,id,[
      ['sofa','sofa',Rw-.95,Rw-.05,sw,sw+2.1,.8,pal.sofa],['encosto','sofa',Rw-.32,Rw-.05,sw,sw+2.1,[.8,1.08],pal.sofa,false],
      ...(variant===0?[['mesa','wood',Rw-2.4,Rw-1.6,sw+.5,sw+1.6,.42],['estante','wood',Rw-2.2,Rw-.4,Dv-.45,Dv-.05,1.8]]
        :[['rack','wood',Rw-2.2,Rw-.4,Dv-.45,Dv-.05,.55],['tv','dark',Rw-1.9,Rw-.7,Dv-.2,Dv-.12,[.55,1.25],null,false],['planta','plant',Rw-.5,Rw-.1,.1,.5,.9]])]);},
    quarto:(z,Dv,id)=>{const bedBack=rng.bool(),bw=bedBack?Dv-1.6:.1,desk=rng.bool();placeAll(b,z,id,[
      ['cama','bed',Rw-2.05,Rw-.05,bw,bw+1.5,.55],['travesseiro','fabric',Rw-.45,Rw-.1,bw+.1,bw+1.4,[.55,.68],null,false],
      ['criado-mudo','wood',Rw-.5,Rw-.05,bedBack?bw-.5:bw+1.55,bedBack?bw-.05:bw+2.0,.5],
      ['guarda-roupa','wood',Rw-1.9,Rw-.05,bedBack?.05:Dv-.65,bedBack?.65:Dv-.05,2.0],
      ...(desk?[['escrivaninha','wood',Rw-.6,Rw-.05,Dv/2-.6,Dv/2+.6,.75]]:[])]);},
    cozinha:(z,Dv,id)=>placeAll(b,z,id,[
      ['bancada-lateral','counter',Rw-.6,Rw-.05,.05,Dv-.05,.9],['bancada-fundos','counter',1.4,Rw-.6,Dv-.6,Dv-.05,.9],['geladeira','appliance',1.4,2.05,.05,.7,1.8],
      ...(rng.bool()?[['mesa','wood',Rw-1.7,Rw-1.0,.9,1.6,.75]]:[])]),
    banheiro:(z,Dv,id)=>placeAll(b,z,id,[
      ['vaso','appliance',Rw-.7,Rw-.05,Dv-.95,Dv-.5,.45],['pia','appliance',Rw-.5,Rw-.05,.2,.8,.85],['box','tile',1.5,2.5,Dv-1.05,Dv-.05,.05,pal.tile,false],['vidro-box','glass',1.5,2.5,Dv-1.08,Dv-1.05,[.05,2.0],null,false]]),
    escada:(z,Dv,id)=>{placeAll(b,z,id,stairItems(Rw,Dv,H,woodA));b.block(id+'-escada','stairs',z.box(Rw-1.15,Rw-.05,.1,Dv-.1));}
  };
  const kindOf=name=>name.startsWith('quarto')?'quarto':name;
  const spawnGround={...b.at(0,1.2),yaw:yawFacing(frame.f),pitch:-.05};
  const stairSlot=slots.find(s=>names[s.key][0]==='escada');
  let arrival=spawnGround;
  if(stairSlot){const p=stairSlot.z.point(FREE_STRIP,stairSlot.p-(stairSlot.v0+ht)),hub=b.at(0,stairSlot.p);arrival={...p,yaw:yawToward(p,hub),pitch:-.05};}
  const spawn=ground?spawnGround:arrival;
  const hubEntry=ground?null:b.at(0,pB);
  const plan={spawn,arrival,hubEntry};
  const routes=[];
  for(const s of slots){
    const[id,name]=names[s.key],w=s.p-(s.v0+ht);
    b.room(id,name,s.u0,s.u1,s.v0,s.v1,{passage:b.at(s.key==='L'||s.key==='BL'?-CH:CH,s.p)});
    furnish[kindOf(id)](s.z,s.Dv,id);
    lamp(b,'luminaria-'+id,{u:(s.u0+s.u1)/2,v:(s.v0+s.v1)/2},H);
    routes.push({room:id,points:routePoints(plan,b.at(0,s.p),[s.z.point(FREE_STRIP,w)])});
  }
  lamp(b,'luminaria-corredor',{u:0,v:kv/2},H);
  if(stairSlot&&!ground)routes.push({room:'corredor',points:[arrival,b.at(0,pB)]});

  const vMid=(pL+PH+kv)/2,salaPt=zL.point(FREE_STRIP,pL-ht),quartoPt=zR.point(FREE_STRIP,pR-ht);
  const probes={
    corridorLeft:b.at(0,pL),corridorRight:b.at(0,pR),corridorMid:b.at(0,vMid),corridorFront:b.at(0,1.0),corridorDeep:b.at(0,D-1),
    sala:salaPt,quarto:quartoPt,beyondBack:b.at(0,D+3),beyondFront:b.at(0,-3),beyondLeft:b.at(-hw-3,pL),beyondRight:b.at(hw+3,pR),
    salaThroughWall:b.at(-CH-2,vMid),quartoThroughWall:b.at(CH+2,1.0),
    insideBuilding:{...frame.toWorld(0,2),y:EYE_H},behindBuilding:{x:inst.building.x-frame.n.x*(frame.depthLen/2+1),y:EYE_H,z:inst.building.z-frame.n.z*(frame.depthLen/2+1)}
  };
  const wallChecks=[
    {name:'parede dos fundos',from:probes.corridorDeep,to:probes.beyondBack},
    {name:ground?'porta fechada':'parede da frente',from:probes.corridorFront,to:probes.beyondFront},
    {name:'parede externa esquerda',from:salaPt,to:probes.beyondLeft},
    {name:'parede externa direita',from:quartoPt,to:probes.beyondRight},
    {name:'corredor × cômodo esquerdo',from:probes.corridorMid,to:probes.salaThroughWall},
    {name:'corredor × cômodo direito',from:probes.corridorFront,to:probes.quartoThroughWall}
  ];
  if(back)wallChecks.push({name:'divisória dos fundos',from:zL.point(FREE_STRIP,frontDv-.8),to:zBL.point(FREE_STRIP,1.2)});
  return finishPlan(inst,floor,base,W,D,H,b,{spawn,arrival,hubEntry,routes,wallChecks,probes,
    stairs:stairSlot?{room:'escada',kind:'escada'}:null,elevator:null,layout:{back,kv,pL,pR,pB,corridorHalf:CH}});
}

// ── residential_multifloor ─────────────────────────────────────────────────────────────────────
// Hall central com núcleo de escada (e elevador, quando o edifício tem) nos fundos e quatro
// apartamentos (sala + quarto) por pavimento. O mesmo pavimento-tipo se repete em todos os andares.
function residentialDimensions(frame){
  return{W:roundHalf(clamp(frame.facadeLen*.5,Math.min(16,frame.facadeLen-1),Math.min(24,frame.facadeLen-1))),D:roundHalf(clamp(frame.depthLen*.5,Math.min(14,frame.depthLen-1),Math.min(20,frame.depthLen-1)))};
}

function buildResidentialFloor(inst,floor){
  const{frame,dims:{W,D},palette:pal,building}=inst,H=INTERIOR_HEIGHT,base=floor*FLOOR_H,b=floorBuilder(frame,base,H),ht=b.ht;
  const rng=makeRng(inst.seed,inst.buildingId,'interior',floor),ground=floor===0;
  const hw=W/2,HC=1.4,Dm=roundHalf(D/2),coreV=D-3.1,Aw=hw-HC-WALL_T,half=Aw/2;
  const wallColor=rng.pick(WALL_COLORS),accent=ACCENT_COLORS[(floor+inst.variantSeed)%ACCENT_COLORS.length],hallTile=rng.pick(TILE_COLORS);
  const doorFront=Dm-1.6,doorBack=Dm+1.6;

  b.vis('piso-hall','floor','tile',b.rect(-HC,HC,0,D,-.06,0),hallTile);
  b.vis('teto','ceiling','ceiling',b.rect(-hw-ht,hw+ht,-ht,D+ht,H,H+.06));
  b.vis('faixa-andar','decor','accent',b.rect(-HC+ht,HC-ht,D-ht-.03,D-ht,2.25,2.6),accent);
  for(const v of[D*.25,D*.55])lamp(b,'luminaria-hall-'+v.toFixed(1),{u:0,v},H);

  if(ground){
    b.vis('parede-frente-esq','wall','wall',b.rect(-hw-ht,-DOOR_HALF,-ht,ht),wallColor);
    b.vis('parede-frente-dir','wall','wall',b.rect(DOOR_HALF,hw+ht,-ht,ht),wallColor);
    b.vis('verga-entrada','wall','wall',b.rect(-DOOR_HALF,DOOR_HALF,-ht,ht,DOOR_H,H),wallColor);
    b.vis('porta-entrada','door','door',b.rect(-DOOR_HALF,DOOR_HALF,-ht,ht+.03,0,DOOR_H));
    b.vis('sinal-saida','sign','exit',b.rect(-.32,.32,ht+.03,ht+.07,DOOR_H+.12,DOOR_H+.3));
    b.block('parede-frente','wall',b.rect(-hw-ht,hw+ht,-ht,ht));
  }else{
    b.solid('parede-frente','wall','wall',b.rect(-hw-ht,hw+ht,-ht,ht),wallColor);
    b.vis('janela-hall','window','glass',b.rect(-.7,.7,ht,ht+.02,1.0,2.0));
  }
  b.solid('parede-fundos','wall','wall',b.rect(-hw-ht,hw+ht,D-ht,D+ht),wallColor);
  b.solid('parede-esquerda','wall','wall',b.rect(-hw-ht,-hw+ht,ht,D-ht),wallColor);
  b.solid('parede-direita','wall','wall',b.rect(hw-ht,hw+ht,ht,D-ht),wallColor);

  const doorGaps=[{c:doorFront,half:.6,lintel:'door'},{c:doorBack,half:.6,lintel:'door'}];
  b.wallU('parede-hall-esq',-HC,ht,D-ht,doorGaps,wallColor);
  b.wallU('parede-hall-dir',HC,ht,D-ht,doorGaps,wallColor);
  b.wallV('divisa-esq',Dm,-hw+ht,-HC-ht,[],wallColor);
  b.wallV('divisa-dir',Dm,HC+ht,hw-ht,[],wallColor);

  // Núcleo vertical: escada sempre; elevador quando o edifício o possui.
  const stairColor=0x8f8a80;
  for(let k=0;k<8;k++){const L=D-ht-.02-coreV,v0=coreV+k*L/8;b.vis('degrau-'+k,'steps','steps',b.rect(.05,HC-ht-.02,v0,v0+L/8,0,(k+1)*H/8*.92),stairColor);}
  b.vis('corrimao-escada','stairs','metal',b.rect(.02,.05,coreV,D-ht,.9,1.0));
  b.block('escada','stairs',b.rect(.05,HC-ht-.02,coreV,D-ht-.02));
  let elevator=null;
  if(building.elevator){
    b.solid('elevador','elevator','metal',b.rect(-HC+ht+.02,-.15,D-1.7,D-ht-.02));
    b.vis('porta-elevador','elevator','metalDoor',b.rect(-HC+ht+.15,-.3,D-1.73,D-1.7,0,2.1));
    b.vis('indicador-elevador','elevator','exit',b.rect(-.85,-.6,D-1.74,D-1.73,2.2,2.32));
    elevator={room:'hall'};
  }

  const spawnGround={...b.at(0,1.2),yaw:yawFacing(frame.f),pitch:-.05};
  const arrivalPt=b.at(0,coreV-.8),arrival={...arrivalPt,yaw:yawFacing(frame.n),pitch:-.05};
  const spawn=ground?spawnGround:arrival;
  const plan={spawn,arrival,hubEntry:null};
  b.room('hall','Hall',-HC,HC,0,D);

  const routes=[],wallChecks=[],apartments=[];
  const units=[{s:-1,front:true},{s:-1,front:false},{s:1,front:true},{s:1,front:false}];
  units.forEach((unit,k)=>{
    const number=(floor+1)+String(k+1).padStart(2,'0'),label='Apto '+number,id='apto-'+number;
    const Ad=unit.front?Dm-WALL_T:D-Dm-WALL_T,dirV=unit.front?-1:1,vRef=unit.front?Dm-ht:Dm+ht;
    const z=b.zone(unit.s*(HC+ht),unit.s,vRef,dirV),doorV=unit.front?doorFront:doorBack,wd=Math.abs(doorV-vRef),wc=Ad/2;
    const uPart=unit.s*(HC+ht+half);
    const vA=unit.front?0:Dm,vB=unit.front?Dm:D;
    b.wallU(id+'-divisoria',uPart,Math.min(vA,vB)+ht,Math.max(vA,vB)-ht,[{c:(vA+vB)/2,half:.55}],wallColor);
    const uIn=unit.s*HC,uMid=uPart,uOut=unit.s*hw;
    b.room(id+'-sala',label+' · Sala',Math.min(uIn,uMid),Math.max(uIn,uMid),vA,vB,{apartment:number});
    b.room(id+'-quarto',label+' · Quarto',Math.min(uMid,uOut),Math.max(uMid,uOut),vA,vB,{apartment:number});
    b.vis(id+'-piso-sala','floor','wood',z.box(0,half,0,Ad,-.06,0),rng.pick(WOOD_COLORS));
    b.vis(id+'-piso-quarto','floor','wood',z.box(half,Aw,0,Ad,-.06,0),rng.pick(WOOD_COLORS));
    const sofa=rng.pick(SOFA_COLORS),extras=rng.int(0,2);
    placeAll(b,z,id,[
      ['bancada','counter',1.4,Math.min(2.9,half-.3),.05,.6,.9],
      ['sofa','sofa',.6,Math.min(2.6,half-.4),Ad-.95,Ad-.05,.8,sofa],
      ...(extras!==1?[['mesa','wood',1.2,2.0,Ad-2.2,Ad-1.4,.45]]:[]),
      ...(extras!==0?[['planta','plant',.1,.5,Ad-.5,Ad-.1,.9]]:[]),
      ['cama','bed',Aw-2.05,Aw-.05,Ad-1.6,Ad-.1,.55],['travesseiro','fabric',Aw-.45,Aw-.1,Ad-1.5,Ad-.2,[.55,.68],null,false],
      ['criado-mudo','wood',Aw-.5,Aw-.05,Ad-2.15,Ad-1.7,.5],['guarda-roupa','wood',Aw-.65,Aw-.05,.1,1.9,2.0],
      ...(rng.bool()?[['escrivaninha','wood',Aw-.6,Aw-.05,wc-.6,wc+.6,.75]]:[])
    ]);
    lamp(b,id+'-luz-sala',z.local(half/2,Ad/2),H);lamp(b,id+'-luz-quarto',z.local(half+half/2,Ad/2),H);
    const hub=b.at(0,doorV),entry=z.point(.9,wd),living=z.point(half-.9,wc),bedroom=z.point(half+.9,wc);
    routes.push({room:id+'-sala',points:routePoints(plan,hub,[entry,living])});
    routes.push({room:id+'-quarto',points:routePoints(plan,hub,[entry,living,bedroom])});
    wallChecks.push({name:label+' · parede externa',from:bedroom,to:z.point(Aw+3,wc)});
    wallChecks.push({name:label+' · divisória sala/quarto',from:z.point(half-.9,1.0),to:z.point(half+.9,1.0)});
    apartments.push({number,label,rooms:[id+'-sala',id+'-quarto'],door:hub});
  });
  wallChecks.push(
    {name:'hall × apartamento esquerdo',from:b.at(0,Dm),to:b.at(-HC-2,Dm)},
    {name:'hall × apartamento direito',from:b.at(0,Dm),to:b.at(HC+2,Dm)},
    {name:ground?'porta fechada':'parede da frente',from:b.at(0,1.0),to:b.at(0,-3)},
    {name:'núcleo / parede dos fundos',from:arrivalPt,to:b.at(0,D+3)},
    {name:'divisa entre apartamentos',from:b.zone(-(HC+ht),-1,Dm-ht,-1).point(.9,1.0),to:b.zone(-(HC+ht),-1,Dm+ht,1).point(.9,1.0)}
  );
  routes.push({room:'hall',points:[arrival,b.at(0,Dm)]});
  return finishPlan(inst,floor,base,W,D,H,b,{spawn,arrival,hubEntry:null,routes,wallChecks,apartments,
    probes:{hallFront:b.at(0,1.0),hallMid:b.at(0,Dm),insideBuilding:{...frame.toWorld(0,2),y:EYE_H}},
    stairs:{room:'hall',kind:'escada'},elevator,layout:{hallHalf:HC,divide:Dm,coreV}});
}

// ── instâncias ─────────────────────────────────────────────────────────────────────────────────
// Instância lógica de um edifício: leve, determinística (semente + id), sem visuais. Pavimentos
// são construídos sob demanda por getFloor(i).
export function createBuildingInterior(building,seed){
  const modelId=modelIdFor(building);if(!modelId)return null;
  const model=INTERIOR_MODELS[modelId],vr=makeRng(seed,building.id,'interior-variant');
  const mirror=vr.bool(.5)?-1:1,frame=buildingFrame(building,mirror),dims=model.dimensions(frame,building);
  const palette={wall:vr.pick(WALL_COLORS),woodA:vr.pick(WOOD_COLORS),woodB:vr.pick(WOOD_COLORS),tile:vr.pick(TILE_COLORS),tile2:vr.pick(TILE_COLORS),sofa:vr.pick(SOFA_COLORS),rug:vr.pick(RUG_COLORS)};
  const inst={
    building,buildingId:building.id,districtId:building.districtId,type:building.type,typeLabel:TYPE_LABELS[building.type]||building.type,
    modelId,modelLabel:model.label,floors:Math.max(1,building.floors|0),seed:String(seed),frame,dims,palette,mirror,variantSeed:vr.int(0,ACCENT_COLORS.length-1),
    side:frame.side,entrance:frame.entrance,approach:frame.approach,canEnterFrom:frame.canEnterFrom,
    getFloor(index){return model.build(inst,clamp(Math.round(index)||0,0,inst.floors-1));}
  };
  return inst;
}

// Compatibilidade com a Fase 4a: planta do térreo de um edifício.
export function createInteriorPlan(building,seed='MATRIX-0001'){const inst=createBuildingInterior(building,seed);return inst?inst.getFloor(0):null;}

// Busca local: só os edifícios indexados nos 3 × 3 chunks ao redor da câmera.
export function findNearbyEntrance(world,position){
  const out={building:null,distance:Infinity,examined:0};
  if(!position||position.y>ENTRY_MAX_Y)return out;
  const cx=worldToChunk(position.x),cz=worldToChunk(position.z);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=CHUNKS_SIDE||z>=CHUNKS_SIDE)continue;
    for(const b of world.getChunk(x,z).buildings){
      out.examined++;if(!modelIdFor(b))continue;
      const d=distance2D(position.x,position.z,b.entrance.x,b.entrance.z);
      if(d<out.distance&&entranceAccepts(b,position)){out.building=b;out.distance=d;}
    }
  }
  return out;
}

const byDistance=(origin,list)=>list.map(b=>({b,d:distance2D(origin.x,origin.z,b.x,b.z)})).sort((a,c)=>a.d-c.d||(a.b.id<c.b.id?-1:1)).map(e=>e.b);

// Casa de referência da Fase 4a: térrea, compacta, a mais próxima da origem (B00966 com MATRIX-0001).
export function selectTestHouse(world,origin=TEST_HOUSE_ORIGIN){
  const compact=world.buildings.filter(b=>b.type==='casa'&&b.floors===1&&Math.min(b.width,b.depth)/Math.max(b.width,b.depth)>=.8&&Math.max(b.width,b.depth)<=40);
  return byDistance(origin,compact.length?compact:world.buildings.filter(b=>b.type==='casa'))[0]||null;
}
export function selectTestBuildings(world,origin=TEST_HOUSE_ORIGIN){
  const nearest=filter=>byDistance(origin,world.buildings.filter(filter))[0]||null;
  return{house:selectTestHouse(world,origin),sobrado:nearest(b=>b.type==='casa'&&b.floors>=2&&b.floors<=3),apartment:nearest(b=>b.type==='apartamento'),tower:nearest(b=>b.type==='torre_residencial')};
}

export class InteriorController{
  constructor({world,renderer,collision,controls,bus,origin=TEST_HOUSE_ORIGIN}){
    this.world=world;this.renderer=renderer;this.collision=collision;this.controls=controls;this.bus=bus;
    this.testBuildings=selectTestBuildings(world,origin);this.building=this.testBuildings.house;
    this.cache=new Map();this.current=null;this.floor=0;this.floorPlan=null;this.savedPose=null;
    this.candidate=null;this.nearEntrance=false;this.lastScan=-Infinity;this.lastExamined=0;
    this._off=[bus.on('input:interact',()=>this.toggle()),bus.on('input:floor',e=>this.changeFloor(e&&e.delta||0))];
  }
  get active(){return!!this.current;}
  get testHouseId(){return this.building?this.building.id:null;}
  get plan(){return this.floorPlan;}
  instanceFor(building){
    if(!building)return null;const id=building.id;let inst=this.cache.get(id);
    if(inst){this.cache.delete(id);this.cache.set(id,inst);return inst;}
    inst=createBuildingInterior(building,this.world.seed);if(!inst)return null;
    this.cache.set(id,inst);while(this.cache.size>8)this.cache.delete(this.cache.keys().next().value);
    return inst;
  }
  scan(){const r=findNearbyEntrance(this.world,this.renderer.camera.position);this.lastExamined=r.examined;this.candidate=r.building?this.instanceFor(r.building):null;this.nearEntrance=!!this.candidate;return this.candidate;}
  update(now=performance.now()){
    if(this.current){this.nearEntrance=false;this.candidate=null;return;}
    if(now-this.lastScan<150)return;this.lastScan=now;this.scan();
  }
  toggle(){if(this.current)return this.exit();if(this.enter())return true;this.bus.emit('interior:denied',{});return false;}
  enter(building=null){
    if(this.current)return false;
    const inst=building?this.instanceFor(building):this.scan();
    if(!inst||!inst.canEnterFrom(this.renderer.camera.position))return false;
    this.savedPose=this.controls.getPose();this.current=inst;this.floor=0;this.floorPlan=inst.getFloor(0);
    this.renderer.enterInterior(this.floorPlan);this._applyFloor();this.controls.setPose(this.floorPlan.spawn);
    this.nearEntrance=false;this.candidate=null;
    this.bus.emit('interior:enter',this.describe());
    return true;
  }
  _applyFloor(){this.collision.setInternalColliders(this.floorPlan.colliders);this.collision.setMode('internal');this.controls.setInteriorMode(this.floorPlan.limits);}
  setFloor(index){
    if(!this.current)return false;
    const target=clamp(Math.round(index),0,this.current.floors-1);if(target===this.floor)return false;
    this.floor=target;this.floorPlan=this.current.getFloor(target);
    this.renderer.setInteriorFloor(this.floorPlan);this._applyFloor();this.controls.setPose(this.floorPlan.arrival);
    this.bus.emit('interior:floor',this.describe());
    return true;
  }
  changeFloor(delta){
    if(!this.current||!delta)return false;
    const ok=this.setFloor(this.floor+Math.sign(delta));
    if(!ok)this.bus.emit('interior:floor-limit',this.describe());
    return ok;
  }
  exit(){
    if(!this.current)return false;const inst=this.current;
    this.renderer.exitInterior();this.collision.clearInternal();this.collision.setMode('external');this.controls.clearInteriorMode();
    this.controls.setPose(this.savedPose||inst.approach);
    this.savedPose=null;this.current=null;this.floor=0;this.floorPlan=null;this.lastScan=-Infinity;
    this.bus.emit('interior:exit',{buildingId:inst.buildingId});
    return true;
  }
  goTo(building){if(this.current||!building)return false;const inst=this.instanceFor(building);if(!inst)return false;this.controls.setPose(inst.approach);this.scan();return true;}
  goToEntrance(){return this.goTo(this.building);}
  currentRoom(){if(!this.floorPlan)return null;const p=this.renderer.camera.position;return this.floorPlan.roomAt(p.x,p.z);}
  describe(inst=this.current){
    if(!inst)return null;const inside=inst===this.current,room=inside?this.currentRoom():null;
    return{buildingId:inst.buildingId,type:inst.type,typeLabel:inst.typeLabel,districtId:inst.districtId,modelId:inst.modelId,floor:inside?this.floor:0,floors:inst.floors,room:room?room.name:null};
  }
  dispose(){if(this.current)this.exit();for(const off of this._off)off();}
}
