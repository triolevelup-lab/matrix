// tests.js · MATRIX 0.3.0-modular · schema 3
import{CITY_SIZE,DISTRICT_GRID,CHUNKS_SIDE,WATER_Z,DEFAULT_SEED,assert,sleepFrame}from'./core.js';
import{createWorld,isRoadPoint}from'./world.js';
import{CollisionWorld}from'./collision.js';
import{selectTestHouse,createInteriorPlan}from'./interiors.js';

function runCase(name,fn){const start=performance.now();try{const detail=fn();return{name,ok:true,detail:detail||'OK',ms:performance.now()-start};}catch(error){return{name,ok:false,detail:error.message,ms:performance.now()-start};}}
const caseNumber=r=>Number((/^I(\d+)/.exec(r.name)||[0,0])[1]);
const fmt=p=>'('+p.x.toFixed(1)+', '+p.y.toFixed(1)+', '+p.z.toFixed(1)+')';

export class MatrixTests{
  constructor({world,nav,interior=null,renderer=null,clock=null,collision=null,controls=null}){this.world=world;this.nav=nav;this.interior=interior;this.renderer=renderer;this.clock=clock;this.collision=collision;this.controls=controls;this.last=[];}
  _report(group,results){this.last=results;return{group,passed:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results};}
  // Síncrono: G, F e a parte lógica de I (sem tocar na câmera ou na cena).
  run(group){
    const groups=group==='ALL'?['G','F','I']:[group];const results=[];
    for(const id of groups){if(id==='G')results.push(...this.testG());else if(id==='F')results.push(...this.testF());else if(id==='I')results.push(...this.testIStatic());else results.push({name:'Grupo '+id,ok:false,detail:'Ainda não implementado neste marco',ms:0});}
    return this._report(group,results);
  }
  // Assíncrono: inclui a parte ao vivo de I, que entra e sai da casa no navegador.
  async runAsync(group){
    const groups=group==='ALL'?['G','F','I']:[group];const results=[];
    for(const id of groups){
      if(id==='G')results.push(...this.testG());
      else if(id==='F')results.push(...this.testF());
      else if(id==='I'){const interior=[...this.testIStatic(),...await this.testILive()];interior.sort((a,b)=>caseNumber(a)-caseNumber(b));results.push(...interior);}
      else results.push({name:'Grupo '+id,ok:false,detail:'Ainda não implementado neste marco',ms:0});
    }
    return this._report(group,results);
  }
  testG(){return[
    runCase('G1 · dimensões e bairros',()=>{assert(CITY_SIZE===3072,'CITY_SIZE divergente');assert(DISTRICT_GRID===6,'Grade divergente');assert(CHUNKS_SIDE===48,'Chunks divergentes');assert(this.world.districts.length===36,'Esperados 36 bairros');return'36 bairros, cidade 3072 m';}),
    runCase('G2 · cotas de zonas',()=>{const counts={};for(const d of this.world.districts)counts[d.zone]=(counts[d.zone]||0)+1;assert(counts.central===4,'Central != 4');assert(counts.coastal===6,'Costeira != 6');assert(counts.industrial===5,'Industrial != 5');assert(counts.institutional===4,'Institucional != 4');assert(counts.highres===4,'Alta densidade != 4');assert(counts.leisure===5,'Lazer != 5');assert(counts.transport===2,'Transporte != 2');return JSON.stringify(counts);}),
    runCase('G3 · IDs únicos',()=>{const ids=new Set();for(const e of[...this.world.districts,...this.world.buildings,...this.world.trees]){assert(!ids.has(e.id),'ID duplicado '+e.id);ids.add(e.id);}return ids.size+' entidades únicas';}),
    runCase('G4 · ocupação válida',()=>{for(const b of this.world.buildings){assert(b.bounds.maxZ<WATER_Z,'Prédio na água '+b.id);assert(!isRoadPoint(b.x,b.z,1),'Centro de prédio na via '+b.id);}for(const t of this.world.trees){assert(t.z<WATER_Z,'Árvore na água '+t.id);assert(!isRoadPoint(t.x,t.z,1),'Árvore na via '+t.id);for(const b of this.world.query.getBuildingsNear(t.x,t.z,70))assert(!(t.x>=b.bounds.minX-3.4&&t.x<=b.bounds.maxX+3.4&&t.z>=b.bounds.minZ-3.4&&t.z<=b.bounds.maxZ+3.4),'Árvore em prédio '+t.id);}return this.world.buildings.length+' prédios, '+this.world.trees.length+' árvores válidos';}),
    runCase('G5 · determinismo local',()=>{const second=createWorld(DEFAULT_SEED);const signature=w=>w.buildings.slice(0,20).map(b=>[b.id,b.type,b.x.toFixed(3),b.z.toFixed(3),b.floors].join(':')).join('|')+'#'+w.trees.slice(0,20).map(t=>[t.id,t.type,t.x.toFixed(3),t.z.toFixed(3)].join(':')).join('|');assert(signature(this.world)===signature(second),'Assinaturas divergentes');return'Primeiros 20 prédios e 20 árvores reproduzidos';})
  ];}
  testF(){return[
    runCase('F1 · grafo de navegação',()=>{const s=this.nav.stats();assert(s.nodes>500,'Poucos nós');assert(s.connections>500,'Poucas conexões');assert(s.buildingEntries===this.world.buildings.length,'Entradas incompletas');return s.nodes+' nós, '+s.connections+' conexões';}),
    runCase('F2 · A* entre bairros',()=>{const start={x:-1400,z:-1400},end={x:1200,z:1100};const path=this.nav.findPath(start,end);assert(path.found,'A* não encontrou caminho');assert(path.nodes.length>2,'Caminho curto inválido');return path.nodes.length+' nós, '+Math.round(path.distance)+' m, '+path.visited+' visitados';}),
    runCase('F3 · entradas de edifícios',()=>{const a=this.world.buildings[0],b=this.world.buildings[Math.min(100,this.world.buildings.length-1)];const path=this.nav.findPath(a.id,b.id);assert(path.found,'Entradas não conectadas');assert(path.nodes[0].buildingId===a.id,'Origem incorreta');assert(path.nodes.at(-1).buildingId===b.id,'Destino incorreto');return a.id+' → '+b.id+' em '+Math.round(path.distance)+' m';})
  ];}
  _plan(){if(this.interior&&this.interior.plan)return this.interior.plan;const house=selectTestHouse(this.world);assert(house,'Nenhuma casa disponível');return createInteriorPlan(house);}
  // Caminhada em passos de 10 cm usando o CollisionWorld real (resolve → resolveInternalSwept → resolveInternal).
  _walk(collision,start,target,maxSteps=500){let cur={x:start.x,y:start.y,z:start.z};for(let i=0;i<maxSteps;i++){const dx=target.x-cur.x,dz=target.z-cur.z,d=Math.hypot(dx,dz);if(d<.05)break;const k=Math.min(.1,d)/d;cur=collision.resolve(cur,{x:cur.x+dx*k,y:cur.y,z:cur.z+dz*k});}return cur;}
  _internalCollision(plan){const collision=new CollisionWorld(this.world);collision.setInternalColliders(plan.colliders);collision.setMode('internal');return collision;}
  testIStatic(){return[
    runCase('I1 · casa de teste identificada',()=>{const plan=this._plan(),b=this.world.registry.get(plan.buildingId);assert(b&&b.kind==='building','Edifício inexistente');assert(b.type==='casa','Tipo '+b.type+' não é casa');const again=selectTestHouse(createWorld(this.world.seed));assert(again&&again.id===b.id,'Seleção não determinística');const r=plan.bounds;assert(r.minX>=b.bounds.minX-.1&&r.maxX<=b.bounds.maxX+.1&&r.minZ>=b.bounds.minZ-.1&&r.maxZ<=b.bounds.maxZ+.1,'Interior excede o lote');return b.id+' · '+b.districtId+' · interior '+plan.width+' × '+plan.depth+' m';}),
    runCase('I2 · entrada reconhecida',()=>{const plan=this._plan(),p=plan.probes;assert(this.nav.buildingEntries.has(plan.buildingId),'Entrada fora do grafo de navegação');assert(plan.canEnterFrom(plan.approach),'Aproximação pela porta recusada');assert(!plan.canEnterFrom(p.insideBuilding),'Aceitou entrada através da parede');assert(!plan.canEnterFrom(p.behindBuilding),'Aceitou entrada pelos fundos');assert(!plan.canEnterFrom({...plan.approach,y:50}),'Aceitou entrada em voo alto');return'porta '+plan.side+' em ('+plan.entrance.x.toFixed(1)+', '+plan.entrance.z.toFixed(1)+')';}),
    runCase('I6 · paredes bloqueiam a câmera',()=>{const plan=this._plan(),p=plan.probes,c=this._internalCollision(plan);
      const outer=[['fundos',p.corridorDeep,p.beyondBack],['porta fechada',p.corridorLeft,p.beyondFront],['parede esquerda',p.sala,p.beyondLeft],['parede direita',p.quarto,p.beyondRight]];
      for(const[name,start,target]of outer){const end=this._walk(c,start,target);assert(plan.isInside(end.x,end.z),'Atravessou '+name);}
      const endA=this._walk(c,p.corridorDeep,p.salaThroughWall),endB=this._walk(c,p.corridorLeft,p.quartoThroughWall);
      assert(plan.toLocal(endA.x,endA.z).u>-.9,'Atravessou parede corredor/sala');
      assert(plan.toLocal(endB.x,endB.z).u<.9,'Atravessou parede corredor/quarto');
      const jump=c.resolve(plan.spawn,{x:p.beyondBack.x,y:plan.spawn.y,z:p.beyondBack.z});assert(plan.isInside(jump.x,jump.z),'Salto longo atravessou a parede');
      return'6 paredes testadas + salto de '+plan.depth+' m em um quadro';}),
    runCase('I7 · passagens atravessáveis',()=>{const plan=this._plan(),p=plan.probes,c=this._internalCollision(plan);
      const toSala=this._walk(c,p.corridorLeft,p.sala),toQuarto=this._walk(c,p.corridorRight,p.quarto),back=this._walk(c,p.sala,p.corridorLeft),fromSpawn=this._walk(c,plan.spawn,p.corridorRight);
      const room=e=>(plan.roomAt(e.x,e.z)||{}).id;
      assert(room(toSala)==='sala','Não alcançou a sala ('+room(toSala)+')');assert(room(toQuarto)==='quarto','Não alcançou o quarto ('+room(toQuarto)+')');assert(room(back)==='corredor','Não voltou ao corredor');assert(room(fromSpawn)==='corredor','Entrada → corredor bloqueada');
      return'corredor ↔ sala, corredor ↔ quarto';})
  ];}
  async testILive(){
    const{interior,renderer,clock,controls,collision}=this;
    if(!interior||!interior.plan||!renderer||!clock||!controls||!collision)return[{name:'I3 · testes ao vivo',ok:false,detail:'Controlador de interior indisponível',ms:0}];
    const results=[],userPose=controls.getPose();if(interior.active)interior.exit();
    const worldBefore={seed:this.world.seed,buildings:this.world.buildings.length,registry:this.world.registry.size};
    try{
      interior.goToEntrance();await sleepFrame();interior.update();
      const before={chunks:[...renderer.loaded.keys()].sort().join(';'),minutes:clock.minutes,pose:controls.getPose()};
      results.push(runCase('I3 · observador entra pela porta',()=>{assert(interior.nearEntrance,'Indicação de entrada não ativada');assert(interior.enter(),'enter() recusado');assert(interior.active,'Estado não ativo');assert(collision.mode==='internal','Colisão não está em modo interno');const p=renderer.camera.position;assert(interior.plan.isInside(p.x,p.z),'Câmera fora da planta');return'câmera em '+fmt(p);}));
      controls.keys.add('KeyW');for(let i=0;i<45;i++)await sleepFrame();controls.keys.delete('KeyW');
      results.push(runCase('I4 · exterior deixa de ser renderizado',()=>{assert(renderer.externalGroup.visible===false,'Grupo externo visível');assert(!renderer.sun.visible&&!renderer.ambient.visible,'Luzes externas ativas');assert(renderer.scene.fog===null,'Neblina externa ativa');const now=[...renderer.loaded.keys()].sort().join(';');assert(now===before.chunks,'Chunks externos alterados enquanto dentro');return renderer.loaded.size+' chunks preservados, sem carga ou descarga';}));
      results.push(runCase('I5 · interior aparece',()=>{const g=renderer.interiorGroup;assert(g&&g.parent===renderer.scene&&g.visible,'Grupo interior ausente');const meshes=g.children.filter(o=>o.isMesh).length;assert(meshes>=20,'Poucos elementos: '+meshes);const p=renderer.camera.position;assert(interior.plan.isInside(p.x,p.z),'Câmera saiu da planta ao andar');return meshes+' elementos · cômodo '+((interior.currentRoom()||{}).name||'?');}));
      results.push(runCase('I8 · relógio continua avançando',()=>{const delta=(clock.minutes-before.minutes+1440)%1440;assert(delta>0,'Relógio parado');return'+'+delta.toFixed(2)+' min simulados durante o teste';}));
      results.push(runCase('I9 · observador sai',()=>{assert(interior.exit(),'exit() recusado');assert(!interior.active,'Ainda ativo');const p=renderer.camera.position,d=Math.hypot(p.x-before.pose.x,p.y-before.pose.y,p.z-before.pose.z);assert(d<.01,'Posição não restaurada ('+d.toFixed(3)+' m)');assert(Math.abs(controls.yaw-before.pose.yaw)<1e-6,'Orientação não restaurada');return'câmera de volta à porta '+fmt(p);}));
      results.push(runCase('I10 · exterior volta a aparecer',()=>{assert(renderer.externalGroup.visible===true,'Grupo externo oculto');assert(renderer.interiorGroup===null,'Interior não liberado');assert(collision.mode==='external'&&collision.internal.length===0,'Colisão interna não liberada');assert(this.world.seed===worldBefore.seed&&this.world.buildings.length===worldBefore.buildings&&this.world.registry.size===worldBefore.registry,'Dados do mundo alterados');return'cidade visível · semente '+this.world.seed+' · '+worldBefore.registry+' entidades intactas';}));
    }finally{controls.keys.delete('KeyW');if(interior.active)interior.exit();controls.setPose(userPose);}
    return results;
  }
  format(report){return report.results.map(r=>(r.ok?'✔ ':'✘ ')+r.name+' · '+r.detail+' ('+r.ms.toFixed(1)+' ms)').join('\n')+'\n\n'+report.passed+' passou/passaram · '+report.failed+' falhou/falharam';}
}
