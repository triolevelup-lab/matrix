// interiors.js · MATRIX 0.3.0-modular · schema 3
// Casa de teste: identificação determinística, planta lógica (cômodos, passagens, colisores)
// e controle de entrada/saída. Não importa render.js nem input.js: as instâncias chegam por
// injeção no construtor do InteriorController, o que evita dependências circulares.
import{EYE_H,WALL_T,clamp,distance2D}from'./core.js';

export const TEST_HOUSE_ORIGIN={x:0,z:420};
export const INTERIOR_HEIGHT=2.7;

const DOOR_HALF=.55,DOOR_H=2.15,CORRIDOR_HALF=.9,PASSAGE_HALF=.6,PASSAGE_H=2.15;
const ENTRY_RADIUS=3.2,ENTRY_MAX_Y=6,ENTRY_LATERAL=2.2;
const INTERIOR_LIMITS={minY:.9,maxY:2.0,speed:4.2,verticalSpeed:1.6};
const NORMALS={north:{x:0,z:-1},south:{x:0,z:1},west:{x:-1,z:0},east:{x:1,z:0}};

const roundHalf=v=>Math.round(v*2)/2;
const yawFacing=d=>Math.atan2(-d.x,-d.z);

export function entranceSide(building){
  const b=building;
  return b.entrance.z<b.z?'north':b.entrance.z>b.z?'south':b.entrance.x<b.x?'west':'east';
}

// Casa térrea, planta compacta (proporção >= 0,8, lado <= 40 m), mais próxima da origem da câmera.
// Desempate pelo id. Mesma semente => mesma casa.
export function selectTestHouse(world,origin=TEST_HOUSE_ORIGIN){
  const compact=world.buildings.filter(b=>b.type==='casa'&&b.floors===1&&Math.min(b.width,b.depth)/Math.max(b.width,b.depth)>=.8&&Math.max(b.width,b.depth)<=40);
  const pool=compact.length?compact:world.buildings.filter(b=>b.type==='casa');
  if(!pool.length)return null;
  return pool.map(b=>({b,d:distance2D(origin.x,origin.z,b.x,b.z)})).sort((a,c)=>a.d-c.d||(a.b.id<c.b.id?-1:1))[0].b;
}

// Planta em coordenadas locais (u: lateral, v: profundidade a partir da fachada da entrada),
// convertida para retângulos alinhados aos eixos do mundo. Como as entradas são cardeais,
// toda rotação é múltipla de 90° e os retângulos continuam alinhados aos eixos.
export function createInteriorPlan(building){
  const side=entranceSide(building),n=NORMALS[side],f={x:-n.x,z:-n.z},r={x:-f.z,z:f.x};
  const alongX=side==='north'||side==='south';
  const facadeLen=alongX?building.width:building.depth,depthLen=alongX?building.depth:building.width;
  const W=roundHalf(clamp(facadeLen*.4,10,Math.min(14,facadeLen-1))),D=roundHalf(clamp(depthLen*.35,8,Math.min(11,depthLen-1)));
  const H=INTERIOR_HEIGHT,ht=WALL_T/2,hw=W/2,CH=CORRIDOR_HALF,PH=PASSAGE_HALF;
  const pL=2.4,pR=roundHalf(D*.6);
  const facade={x:building.entrance.x+f.x*.6,z:building.entrance.z+f.z*.6};
  const toWorld=(u,v)=>({x:facade.x+r.x*u+f.x*v,z:facade.z+r.z*u+f.z*v});
  const toLocal=(x,z)=>{const dx=x-facade.x,dz=z-facade.z;return{u:dx*r.x+dz*r.z,v:dx*f.x+dz*f.z};};
  const rect=(u0,u1,v0,v1,y0=0,y1=H)=>{const a=toWorld(u0,v0),b=toWorld(u1,v1);return{minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z),minY:y0,maxY:y1};};

  const visuals=[],colliders=[];
  const add=(id,kind,material,box,collide=false)=>{visuals.push({id,kind,material,rect:box});if(collide)colliders.push({id,kind,...box,open:false});};
  const collider=(id,kind,box)=>colliders.push({id,kind,...box,open:false});

  // Pisos, teto e luminárias.
  add('piso-sala','floor','floorWood',rect(-hw,-CH,0,D,-.06,0));
  add('piso-corredor','floor','floorTile',rect(-CH,CH,0,D,-.06,0));
  add('piso-quarto','floor','floorWood2',rect(CH,hw,0,D,-.06,0));
  add('tapete-corredor','decor','rug',rect(-CH+.2,CH-.2,.8,D-.8,0,.012));
  add('teto','ceiling','ceiling',rect(-hw-ht,hw+ht,-ht,D+ht,H,H+.06));
  const salaU=(-hw-CH)/2,quartoU=(CH+hw)/2;
  add('luminaria-sala','lamp','lamp',rect(salaU-.25,salaU+.25,D/2-.25,D/2+.25,H-.05,H));
  add('luminaria-corredor','lamp','lamp',rect(-.2,.2,D/2-.2,D/2+.2,H-.05,H));
  add('luminaria-quarto','lamp','lamp',rect(quartoU-.25,quartoU+.25,D/2-.25,D/2+.25,H-.05,H));

  // Perímetro. A parede da frente é um único colisor: a porta permanece fechada e a saída é pela tecla F.
  add('parede-frente-esq','wall','wall',rect(-hw-ht,-DOOR_HALF,-ht,ht));
  add('parede-frente-dir','wall','wall',rect(DOOR_HALF,hw+ht,-ht,ht));
  add('verga-entrada','wall','wall',rect(-DOOR_HALF,DOOR_HALF,-ht,ht,DOOR_H,H));
  add('porta-entrada','door','door',rect(-DOOR_HALF,DOOR_HALF,-ht,ht+.03,0,DOOR_H));
  add('sinal-saida','sign','exit',rect(-.32,.32,ht+.03,ht+.07,DOOR_H+.12,DOOR_H+.3));
  collider('parede-frente','wall',rect(-hw-ht,hw+ht,-ht,ht));
  add('parede-fundos','wall','wall',rect(-hw-ht,hw+ht,D-ht,D+ht),true);
  add('parede-esquerda','wall','wall',rect(-hw-ht,-hw+ht,ht,D-ht),true);
  add('parede-direita','wall','wall',rect(hw-ht,hw+ht,ht,D-ht),true);

  // Paredes do corredor com uma passagem cada. As vergas são apenas visuais.
  const corridorWall=(id,u,p)=>{
    add(id+'-a','wall','wall',rect(u-ht,u+ht,ht,p-PH),true);
    add(id+'-b','wall','wall',rect(u-ht,u+ht,p+PH,D-ht),true);
    add(id+'-verga','wall','wall',rect(u-ht,u+ht,p-PH,p+PH,PASSAGE_H,H));
  };
  corridorWall('parede-corredor-esq',-CH,pL);
  corridorWall('parede-corredor-dir',CH,pR);

  // Móveis simples junto às paredes externas, longe das passagens. Colisores com altura total.
  const ax0=-hw+ht,bx1=hw-ht,back=D-ht,sofaV=D*.42;
  const furniture=[
    ['sofa','sofa',rect(ax0+.05,ax0+.95,sofaV,sofaV+2.1,0,.8)],
    ['mesa-centro','wood',rect(ax0+1.6,ax0+2.4,sofaV+.5,sofaV+1.6,0,.42)],
    ['estante','wood',rect(ax0+.4,ax0+2.2,back-.45,back-.05,0,1.8)],
    ['cama','bed',rect(bx1-1.6,bx1-.05,back-2.1,back-.05,0,.55)],
    ['criado-mudo','wood',rect(bx1-2.15,bx1-1.7,back-.5,back-.05,0,.5)],
    ['guarda-roupa','wood',rect(bx1-1.9,bx1-.05,ht+.05,ht+.65,0,2.0)]
  ];
  for(const[id,material,box]of furniture){visuals.push({id,kind:'furniture',material,rect:box});colliders.push({id,kind:'furniture',...box,minY:0,maxY:H,open:false});}
  add('encosto-sofa','furniture','sofa',rect(ax0+.05,ax0+.32,sofaV,sofaV+2.1,.8,1.08));
  add('travesseiro','furniture','fabric',rect(bx1-1.5,bx1-.15,back-.45,back-.1,.55,.68));

  const rooms=[
    {id:'corredor',name:'Corredor',...rect(-CH,CH,0,D)},
    {id:'sala',name:'Sala',...rect(-hw,-CH,0,D)},
    {id:'quarto',name:'Quarto',...rect(CH,hw,0,D)}
  ];
  const passages=[
    {id:'P-sala',rooms:['corredor','sala'],center:toWorld(-CH,pL),width:PH*2,height:PASSAGE_H},
    {id:'P-quarto',rooms:['corredor','quarto'],center:toWorld(CH,pR),width:PH*2,height:PASSAGE_H}
  ];
  const isInside=(x,z)=>{const l=toLocal(x,z);return l.v>0&&l.v<D&&Math.abs(l.u)<hw;};
  const roomAt=(x,z)=>{if(!isInside(x,z))return null;const l=toLocal(x,z);return rooms.find(room=>room.id===(l.u<-CH?'sala':l.u>CH?'quarto':'corredor'))||null;};
  const canEnterFrom=p=>{
    if(!p||p.y>ENTRY_MAX_Y)return false;
    const dx=p.x-facade.x,dz=p.z-facade.z,outward=dx*n.x+dz*n.z,lateral=Math.abs(dx*r.x+dz*r.z);
    return outward>=.25&&lateral<=ENTRY_LATERAL&&distance2D(p.x,p.z,building.entrance.x,building.entrance.z)<=ENTRY_RADIUS;
  };
  const at=(u,v,y=EYE_H)=>({...toWorld(u,v),y});
  const spawnPoint=toWorld(0,1.2),approachPoint={x:building.entrance.x+n.x*1.4,z:building.entrance.z+n.z*1.4};

  return{
    buildingId:building.id,districtId:building.districtId,type:building.type,side,
    normal:n,forward:f,right:r,width:W,depth:D,height:H,
    entrance:{x:building.entrance.x,z:building.entrance.z,facade,doorWidth:DOOR_HALF*2,doorHeight:DOOR_H},
    center:toWorld(0,D/2),bounds:rect(-hw,hw,0,D),
    spawn:{x:spawnPoint.x,y:EYE_H,z:spawnPoint.z,yaw:yawFacing(f),pitch:-.05},
    approach:{x:approachPoint.x,y:EYE_H+.2,z:approachPoint.z,yaw:yawFacing(f),pitch:-.05},
    limits:{...INTERIOR_LIMITS},
    rooms,passages,visuals,colliders,
    probes:{
      corridorLeft:at(0,pL),corridorRight:at(0,pR),sala:at(salaU,pL),quarto:at(quartoU,pR),
      corridorDeep:at(0,D-1),beyondBack:at(0,D+3),beyondFront:at(0,-3),beyondLeft:at(-hw-3,pL),beyondRight:at(hw+3,pR),
      salaThroughWall:at(-CH-2,D-1),quartoThroughWall:at(CH+2,1.0),
      insideBuilding:at(0,2),behindBuilding:{x:building.x-n.x*(depthLen/2+1),y:EYE_H,z:building.z-n.z*(depthLen/2+1)}
    },
    toWorld,toLocal,isInside,roomAt,canEnterFrom
  };
}

export class InteriorController{
  constructor({world,renderer,collision,controls,bus,origin=TEST_HOUSE_ORIGIN}){
    this.world=world;this.renderer=renderer;this.collision=collision;this.controls=controls;this.bus=bus;
    this.building=selectTestHouse(world,origin);
    this.plan=this.building?createInteriorPlan(this.building):null;
    this.active=false;this.nearEntrance=false;this.savedPose=null;
    this._offInteract=bus.on('input:interact',()=>this.toggle());
  }
  get testHouseId(){return this.building?this.building.id:null;}
  update(){
    if(!this.plan||this.active){this.nearEntrance=false;return;}
    this.nearEntrance=this.plan.canEnterFrom(this.renderer.camera.position);
  }
  toggle(){
    if(this.active)return this.exit();
    if(this.enter())return true;
    this.bus.emit('interior:denied',{buildingId:this.testHouseId});
    return false;
  }
  enter(){
    if(!this.plan||this.active)return false;
    if(!this.plan.canEnterFrom(this.renderer.camera.position))return false;
    this.savedPose=this.controls.getPose();
    this.renderer.enterInterior(this.plan);
    this.collision.setInternalColliders(this.plan.colliders);
    this.collision.setMode('internal');
    this.controls.setInteriorMode(this.plan.limits);
    this.controls.setPose(this.plan.spawn);
    this.active=true;this.nearEntrance=false;
    this.bus.emit('interior:enter',{buildingId:this.plan.buildingId});
    return true;
  }
  exit(){
    if(!this.active)return false;
    this.renderer.exitInterior();
    this.collision.clearInternal();
    this.collision.setMode('external');
    this.controls.clearInteriorMode();
    this.controls.setPose(this.savedPose||this.plan.approach);
    this.savedPose=null;this.active=false;
    this.bus.emit('interior:exit',{buildingId:this.plan.buildingId});
    return true;
  }
  goToEntrance(){
    if(!this.plan||this.active)return false;
    this.controls.setPose(this.plan.approach);
    this.update();
    return true;
  }
  currentRoom(){
    if(!this.active)return null;
    const p=this.renderer.camera.position;
    return this.plan.roomAt(p.x,p.z);
  }
  dispose(){if(this.active)this.exit();if(this._offInteract)this._offInteract();}
}
