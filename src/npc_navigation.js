// npc_navigation.js · MATRIX 0.3.0-modular · schema 3
// Navegação lógica dos agentes, independente da câmera e do InteriorController.
// Externa: saída do lote por busca em grade (desvia dos edifícios da quadra) → faixa lateral da rua →
// A* do grafo viário existente (nav.js) → chegada ao lote de destino pelo caminho inverso.
// Interna: grafo construído a partir das rotas validadas das plantas (interiors.js), com escadas e
// elevadores representados como operações de troca de pavimento.
import{CITY_HALF,DISTRICT_SIZE,WATER_Z,FLOOR_H,clamp,distance2D,rectContains}from'./core.js';
import{isRoadPoint}from'./world.js';
import{createBuildingInterior,entranceSide}from'./interiors.js';

export const NAV_CONFIG={cell:1.5,blockPad:7,buildingMargin:.6,roadBand:3,laneInset:1.2,doorStep:.9,walkMpsAt1x:2.2,stairMinutesPerFloor:.6,elevatorBaseMinutes:1.2,elevatorMinutesPerFloor:.12};
const SPACING=128,MAX_I=24,MAX_IZ=Math.floor((WATER_Z+CITY_HALF)/SPACING);
const lineCoord=i=>-CITY_HALF+i*SPACING;
const halfWidth=i=>i%4===0?6:3;
const NORMALS={north:{x:0,z:-1},south:{x:0,z:1},west:{x:-1,z:0},east:{x:1,z:0}};
const nodeId=(ix,iz)=>'N'+ix+'_'+iz;

class LRU{constructor(max){this.max=max;this.map=new Map();}get(k){const v=this.map.get(k);if(v!==undefined){this.map.delete(k);this.map.set(k,v);}return v;}set(k,v){this.map.set(k,v);while(this.map.size>this.max)this.map.delete(this.map.keys().next().value);return v;}}

export function buildFloorGraph(plan){
  const nodes=[],index=new Map(),adj=[];
  const key=p=>p.x.toFixed(2)+','+p.z.toFixed(2);
  const add=p=>{const k=key(p);if(index.has(k))return index.get(k);const i=nodes.length;nodes.push({x:p.x,z:p.z,local:plan.toLocal(p.x,p.z)});adj.push(new Set());index.set(k,i);return i;};
  const link=(a,b)=>{if(a!==b){adj[a].add(b);adj[b].add(a);}};
  for(const route of plan.routes){let prev=null;for(const p of route.points){const i=add(p);if(prev!==null)link(prev,i);prev=i;}}
  for(const p of[plan.spawn,plan.arrival,plan.hubEntry])if(p)add(p);
  // Espinha: pontos sobre o eixo central do corredor/hall (u≈0), livres por construção, ligados em ordem.
  const spine=nodes.map((n,i)=>({i,n})).filter(e=>Math.abs(e.n.local.u)<.05&&e.n.local.v>0).sort((a,b)=>a.n.local.v-b.n.local.v);
  for(let k=1;k<spine.length;k++)link(spine[k-1].i,spine[k].i);
  const nearest=p=>{let best=-1,bd=Infinity;nodes.forEach((n,i)=>{const d=distance2D(p.x,p.z,n.x,n.z);if(d<bd){bd=d;best=i;}});return best;};
  const path=(from,to)=>{
    const dist=new Array(nodes.length).fill(Infinity),prev=new Array(nodes.length).fill(-1),done=new Set();dist[from]=0;
    while(done.size<nodes.length){let u=-1,ud=Infinity;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&dist[i]<ud){ud=dist[i];u=i;}if(u<0||u===to)break;done.add(u);for(const v of adj[u]){const d=ud+distance2D(nodes[u].x,nodes[u].z,nodes[v].x,nodes[v].z);if(d<dist[v]){dist[v]=d;prev[v]=u;}}}
    if(dist[to]===Infinity)return null;const out=[];for(let c=to;c>=0;c=prev[c])out.push(nodes[c]);return out.reverse();
  };
  const edges=[];adj.forEach((set,a)=>{for(const b of set)if(a<b)edges.push([nodes[a],nodes[b]]);});
  return{nodes,adj,edges,nearest,path};
}

export class NpcNavigator{
  constructor({world,nav}){this.world=world;this.nav=nav;this.grids=new LRU(48);this.access=new LRU(96);this.instances=new LRU(32);this.plans=new LRU(24);this.graphs=new LRU(24);this.stats={routes:0,failures:0};}
  // ── externo ────────────────────────────────────────────────────────────────────────────────
  blockAt(x,z){
    if(Math.abs(x)>CITY_HALF||Math.abs(z)>CITY_HALF)return null;
    const gx=clamp(Math.floor((x+CITY_HALF)/DISTRICT_SIZE),0,5),gz=clamp(Math.floor((z+CITY_HALF)/DISTRICT_SIZE),0,5),d=this.world.districts[gz*6+gx];
    const bx=clamp(Math.floor((x-d.minX)/SPACING),0,3),bz=clamp(Math.floor((z-d.minZ)/SPACING),0,3);
    return d.blocks[bz*4+bx]||null;
  }
  _grid(block){
    let g=this.grids.get(block.id);if(g)return g;
    const{cell,blockPad:pad,buildingMargin:m}=NAV_CONFIG,minX=block.minX-pad,minZ=block.minZ-pad;
    const cols=Math.ceil((block.maxX-block.minX+pad*2)/cell),rows=Math.ceil((block.maxZ-block.minZ+pad*2)/cell),blocked=new Uint8Array(cols*rows);
    const buildings=block.buildingIds.map(id=>this.world.registry.get(id)).filter(Boolean);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=minX+(c+.5)*cell,z=minZ+(r+.5)*cell;if(z>=WATER_Z-1||buildings.some(b=>rectContains(b.bounds,x,z,m)))blocked[r*cols+c]=1;}
    return this.grids.set(block.id,{block,minX,minZ,cols,rows,cell,blocked,buildings});
  }
  _cellOf(g,p){return{c:clamp(Math.floor((p.x-g.minX)/g.cell),0,g.cols-1),r:clamp(Math.floor((p.z-g.minZ)/g.cell),0,g.rows-1)};}
  _center(g,c,r){return{x:g.minX+(c+.5)*g.cell,z:g.minZ+(r+.5)*g.cell};}
  _free(g,c,r){return c>=0&&r>=0&&c<g.cols&&r<g.rows&&!g.blocked[r*g.cols+c];}
  _nearestFree(g,c,r){if(this._free(g,c,r))return{c,r};for(let rad=1;rad<8;rad++)for(let dr=-rad;dr<=rad;dr++)for(let dc=-rad;dc<=rad;dc++)if(Math.max(Math.abs(dr),Math.abs(dc))===rad&&this._free(g,c+dc,r+dr))return{c:c+dc,r:r+dr};return null;}
  _bfs(g,start,isGoal){
    const s=this._nearestFree(g,start.c,start.r);if(!s)return null;
    const prev=new Int32Array(g.cols*g.rows).fill(-2),queue=[s.r*g.cols+s.c];prev[queue[0]]=-1;
    const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    for(let qi=0;qi<queue.length;qi++){
      const cur=queue[qi],c=cur%g.cols,r=(cur-c)/g.cols;
      if(isGoal(c,r)){const out=[];for(let k=cur;k>=0;k=prev[k])out.push(k);return out.reverse().map(k=>({c:k%g.cols,r:Math.floor(k/g.cols)}));}
      for(const[dc,dr]of dirs){const nc=c+dc,nr=r+dr;if(!this._free(g,nc,nr))continue;if(dc&&dr&&(!this._free(g,c+dc,r)||!this._free(g,c,r+dr)))continue;const k=nr*g.cols+nc;if(prev[k]!==-2)continue;prev[k]=cur;queue.push(k);}
    }
    return null;
  }
  _lineClear(g,a,b){const d=distance2D(a.x,a.z,b.x,b.z),n=Math.max(1,Math.ceil(d/(g.cell*.4)));for(let i=0;i<=n;i++){const t=i/n,cell=this._cellOf(g,{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});if(!this._free(g,cell.c,cell.r))return false;}return true;}
  _smooth(g,points){if(points.length<3)return points;const out=[points[0]];let anchor=0;for(let i=2;i<points.length;i++){if(!this._lineClear(g,points[anchor],points[i])){out.push(points[i-1]);anchor=i-1;}}out.push(points.at(-1));return out;}
  // Projeção na faixa lateral da rua mais próxima (lado do ponto) e os dois cruzamentos dessa rua.
  laneProjection(p){
    const ix=clamp(Math.round((p.x+CITY_HALF)/SPACING),0,MAX_I),iz=clamp(Math.round((p.z+CITY_HALF)/SPACING),0,MAX_IZ);
    const dx=Math.abs(p.x-lineCoord(ix)),dz=Math.abs(p.z-lineCoord(iz));
    if(dx<=dz||iz>MAX_IZ){
      const x0=lineCoord(ix),side=Math.sign(p.x-x0)||1,z=clamp(p.z,lineCoord(0),lineCoord(MAX_IZ)),k=clamp(Math.floor((z+CITY_HALF)/SPACING),0,MAX_IZ-1);
      return{point:{x:x0+side*(halfWidth(ix)-NAV_CONFIG.laneInset),z},nodes:[k,k+1].map(j=>({id:nodeId(ix,j),x:x0,z:lineCoord(j)}))};
    }
    const z0=lineCoord(iz),side=Math.sign(p.z-z0)||1,x=clamp(p.x,lineCoord(0),lineCoord(MAX_I)),k=clamp(Math.floor((x+CITY_HALF)/SPACING),0,MAX_I-1);
    return{point:{x,z:z0+side*(halfWidth(iz)-NAV_CONFIG.laneInset)},nodes:[k,k+1].map(j=>({id:nodeId(j,iz),x:lineCoord(j),z:z0}))};
  }
  accessFromPoint(p){
    if(isRoadPoint(p.x,p.z,.3))return{points:[{x:p.x,z:p.z}],lane:this.laneProjection(p),block:null};
    const block=this.blockAt(p.x,p.z);if(!block)return null;
    const g=this._grid(block),band=NAV_CONFIG.roadBand;
    const goal=(c,r)=>{const q=this._center(g,c,r);return Math.max(block.minX-q.x,q.x-block.maxX,block.minZ-q.z,q.z-block.maxZ)>=band&&q.z<WATER_Z-2;};
    const cells=this._bfs(g,this._cellOf(g,p),goal);if(!cells)return null;
    const pts=this._smooth(g,[{x:p.x,z:p.z},...cells.slice(1).map(k=>this._center(g,k.c,k.r))]),lane=this.laneProjection(pts.at(-1));
    return{points:[...pts,lane.point],lane,block};
  }
  accessForBuilding(building){
    const cached=this.access.get(building.id);if(cached)return cached;
    const door=this.doorStep(building),a=this.accessFromPoint(door);
    return a?this.access.set(building.id,a):null;
  }
  doorStep(building){const n=NORMALS[entranceSide(building)];return{x:building.entrance.x+n.x*NAV_CONFIG.doorStep,z:building.entrance.z+n.z*NAV_CONFIG.doorStep};}
  _laneWalk(startPoint,nodes,endPoint){
    const out=[startPoint];
    for(let i=0;i<nodes.length-1;i++){
      const a=nodes[i],b=nodes[i+1],len=distance2D(a.x,a.z,b.x,b.z)||1,dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
      const line=Math.abs(dx)>Math.abs(dz)?a.iz:a.ix,off=halfWidth(line)-NAV_CONFIG.laneInset,rx=-dz*off,rz=dx*off;
      out.push({x:a.x+rx,z:a.z+rz},{x:b.x+rx,z:b.z+rz});
    }
    if(nodes.length===1)out.push({x:nodes[0].x,z:nodes[0].z});
    out.push(endPoint);return out;
  }
  routeOutside(from,to){
    this.stats.routes++;
    const fail=reason=>{this.stats.failures++;return{ok:false,reason,points:[]};};
    const fromBlock=isRoadPoint(from.x,from.z,.3)?null:this.blockAt(from.x,from.z),toBlock=isRoadPoint(to.x,to.z,.3)?null:this.blockAt(to.x,to.z);
    if(fromBlock&&fromBlock===toBlock){
      const g=this._grid(fromBlock),target=this._cellOf(g,to),cells=this._bfs(g,this._cellOf(g,from),(c,r)=>Math.abs(c-target.c)<=1&&Math.abs(r-target.r)<=1);
      if(cells){const pts=this._smooth(g,[{x:from.x,z:from.z},...cells.slice(1,-1).map(k=>this._center(g,k.c,k.r)),{x:to.x,z:to.z}]);return{ok:true,points:pts,length:polylineLength(pts)};}
    }
    const a=this.accessFromPoint(from),b=this.accessFromPoint(to);
    if(!a||!b)return fail('Sem acesso à rua a partir de '+(!a?'origem':'destino'));
    let best=null;
    for(const s of a.lane.nodes)for(const e of b.lane.nodes){const est=distance2D(a.lane.point.x,a.lane.point.z,s.x,s.z)+Math.abs(s.x-e.x)+Math.abs(s.z-e.z)+distance2D(e.x,e.z,b.lane.point.x,b.lane.point.z);if(!best||est<best.est)best={s,e,est};}
    const path=this.nav.findPath(best.s.id,best.e.id);if(!path.found)return fail(path.reason||'A* sem caminho');
    const road=this._laneWalk(a.lane.point,path.nodes,b.lane.point);
    const pts=[...a.points,...road.slice(1,-1),...b.points.slice().reverse()];
    return{ok:true,points:dedupe(pts),length:polylineLength(pts),graphNodes:path.nodes.length};
  }
  // Verificação independente: um segmento externo não pode cruzar o retângulo de nenhum edifício.
  segmentHitsBuilding(a,b,margin=.2){
    const d=distance2D(a.x,a.z,b.x,b.z),n=Math.max(1,Math.ceil(d/.75));
    for(let i=0;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,ch=this.world.query.getChunkAt(x,z);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const bd of this.world.getChunk(ch.cx+dx,ch.cz+dz).buildings)if(rectContains(bd.bounds,x,z,-margin))return bd.id;}
    return null;
  }
  // ── interno ────────────────────────────────────────────────────────────────────────────────
  interior(buildingId){let inst=this.instances.get(buildingId);if(inst)return inst;const b=this.world.registry.get(buildingId);inst=b?createBuildingInterior(b,this.world.seed):null;return inst?this.instances.set(buildingId,inst):null;}
  floorPlan(buildingId,floor){const key=buildingId+':'+floor;let plan=this.plans.get(key);if(plan)return plan;const inst=this.interior(buildingId);if(!inst)return null;return this.plans.set(key,inst.getFloor(floor));}
  floorGraph(buildingId,floor){const key=buildingId+':'+floor;let g=this.graphs.get(key);if(g)return g;const plan=this.floorPlan(buildingId,floor);return plan?this.graphs.set(key,buildFloorGraph(plan)):null;}
  roomPoint(plan,roomId){const r=plan.routes.find(route=>route.room===roomId);return r?r.points.at(-1):null;}
  roomsMatching(plan,pattern){return plan.routes.filter(r=>pattern.test(r.room)).map(r=>({roomId:r.room,point:r.points.at(-1)}));}
  interiorPath(buildingId,floor,from,to){
    const g=this.floorGraph(buildingId,floor);if(!g)return null;
    const a=g.nearest(from),b=g.nearest(to),nodes=g.path(a,b);if(!nodes)return null;
    const pts=nodes.map(n=>({x:n.x,z:n.z}));if(distance2D(pts.at(-1).x,pts.at(-1).z,to.x,to.z)>.05)pts.push({x:to.x,z:to.z});
    return pts;
  }
  _interiorLeg(buildingId,f0,from,f1,target,steps){
    const inst=this.interior(buildingId);if(!inst)return'Edifício sem interior';
    let pos=from,floor=f0;
    if(f0!==f1){
      const plan=this.floorPlan(buildingId,f0),toCore=this.interiorPath(buildingId,f0,pos,plan.arrival);if(!toCore)return'Sem caminho até a escada';
      for(const p of toCore.slice(1))steps.push({type:'move',space:'inside',buildingId,floor:f0,x:p.x,z:p.z});
      const delta=Math.abs(f1-f0),via=plan.elevator&&delta>1?'elevador':'escada',arr=this.floorPlan(buildingId,f1).arrival;
      steps.push({type:'op',op:'floor',buildingId,from:f0,floor:f1,via,x:arr.x,z:arr.z,duration:via==='elevador'?NAV_CONFIG.elevatorBaseMinutes+delta*NAV_CONFIG.elevatorMinutesPerFloor:delta*NAV_CONFIG.stairMinutesPerFloor});
      pos=arr;floor=f1;
    }
    const plan=this.floorPlan(buildingId,floor);
    const dest=target.toSpawn?plan.spawn:target.point||(target.roomId&&this.roomPoint(plan,target.roomId))||plan.arrival;
    const path=this.interiorPath(buildingId,floor,pos,dest);if(!path)return'Sem caminho interno';
    for(const p of path.slice(1))steps.push({type:'move',space:'inside',buildingId,floor,x:p.x,z:p.z});
    return null;
  }
  // Viagem completa a partir de uma localização lógica: interior → saída → ruas → entrada → interior.
  planJourney(location,destination){
    const steps=[];let pos={x:location.x,z:location.z};
    if(location.mode==='inside'){
      const same=destination.kind==='building'&&destination.buildingId===location.buildingId;
      const err=this._interiorLeg(location.buildingId,location.floor,pos,same?(destination.floor||0):0,same?destination:{toSpawn:true},steps);
      if(err)return{ok:false,reason:err,steps:[]};
      if(same)return{ok:true,steps};
      const b=this.world.registry.get(location.buildingId),door=this.doorStep(b);
      steps.push({type:'op',op:'exit',buildingId:b.id,floor:0,x:door.x,z:door.z,duration:.4});pos=door;
    }
    const building=destination.kind==='building'?this.world.registry.get(destination.buildingId):null;
    const outsideTarget=building?this.doorStep(building):{x:destination.x,z:destination.z};
    const route=this.routeOutside(pos,outsideTarget);if(!route.ok)return{ok:false,reason:route.reason,steps:[]};
    for(const p of route.points.slice(1))steps.push({type:'move',space:'outside',x:p.x,z:p.z});
    if(building){
      const plan0=this.floorPlan(building.id,0);if(!plan0)return{ok:false,reason:'Edifício sem interior',steps:[]};
      steps.push({type:'op',op:'enter',buildingId:building.id,floor:0,x:plan0.spawn.x,z:plan0.spawn.z,duration:.4});
      const err=this._interiorLeg(building.id,0,plan0.spawn,clamp(destination.floor||0,0,plan0.floors-1),destination,steps);if(err)return{ok:false,reason:err,steps:[]};
    }
    return{ok:true,steps,length:route.length};
  }
}

const dedupe=pts=>pts.filter((p,i)=>i===0||distance2D(p.x,p.z,pts[i-1].x,pts[i-1].z)>.05);
export const polylineLength=pts=>pts.reduce((s,p,i)=>i?s+distance2D(p.x,p.z,pts[i-1].x,pts[i-1].z):0,0);

// Executor de viagens de um agente. Estado transitório (não persistido): é recalculado ao carregar.
export class Mover{
  constructor(){this.steps=[];this.index=0;this.wait=null;this.stuck={x:0,z:0,elapsed:0};this.travelled=0;}
  set(steps){this.steps=steps||[];this.index=0;this.wait=null;this.travelled=0;this.stuck.elapsed=0;}
  get active(){return this.index<this.steps.length;}
  get remaining(){return this.steps.length-this.index;}
  // Avança pelo tempo simulado. applyOp(op) altera a localização lógica (entrar, sair, trocar de andar).
  advance(person,minutes,metersPerMinute,applyOp){
    let budget=minutes,moved=0;const loc=person.location;
    while(budget>1e-9&&this.index<this.steps.length){
      const s=this.steps[this.index];
      if(s.type==='op'){
        if(this.wait===null)this.wait=s.duration||0;
        const use=Math.min(budget,this.wait);this.wait-=use;budget-=use;
        if(this.wait<=1e-9){applyOp(s);this.wait=null;this.index++;}
        continue;
      }
      const dx=s.x-loc.x,dz=s.z-loc.z,d=Math.hypot(dx,dz),reach=budget*metersPerMinute;
      if(d>1e-6)person.heading=Math.atan2(dx,dz);
      if(d<=reach){loc.x=s.x;loc.z=s.z;budget-=d/metersPerMinute;moved+=d;this.index++;}
      else{loc.x+=dx/d*reach;loc.z+=dz/d*reach;moved+=reach;budget=0;}
    }
    this.travelled+=moved;
    return{moved,done:this.index>=this.steps.length};
  }
}

// ── veículos (etapa futura) ────────────────────────────────────────────────────────────────────
// Interface reservada para o futuro sistema veicular. Nenhum veículo existe nesta versão: todas as
// operações respondem explicitamente que o recurso ainda não foi implementado.
export const VEHICLE_INTERFACE={
  status:'futuro',
  identifyVehicle:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  reserveSeat:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  board:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  alight:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  transport:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  setDestination:()=>({ok:false,reason:'Sistema de veículos ainda não implementado'}),
  // Uma etapa {type:'vehicle'} poderá ser inserida em planJourney quando a navegação veicular existir.
  stepType:'vehicle'
};

export const metersPerSimMinute=clockSpeed=>NAV_CONFIG.walkMpsAt1x/(clockSpeed||6);
export const floorBase=floor=>floor*FLOOR_H;
