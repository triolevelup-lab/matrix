// tests.js · MATRIX 0.3.0-modular · schema 3
import{CITY_SIZE,DISTRICT_GRID,CHUNKS_SIDE,WATER_Z,DEFAULT_SEED,FLOOR_H,assert,sleepFrame}from'./core.js';
import{createWorld,isRoadPoint}from'./world.js';
import{CollisionWorld}from'./collision.js';
import{selectTestHouse,selectTestBuildings,createBuildingInterior,modelIdFor,findNearbyEntrance,entranceSide,INTERIOR_MODELS,PLANNED_MODELS}from'./interiors.js';
import{NpcTestSuite}from'./npc_tests.js';

function runCase(name,fn){const start=performance.now();try{const detail=fn();return{name,ok:true,detail:detail||'OK',ms:performance.now()-start};}catch(error){return{name,ok:false,detail:error.message,ms:performance.now()-start};}}
const caseNumber=r=>Number((/^I(\d+)/.exec(r.name)||[0,0])[1]);
const fmt=p=>'('+p.x.toFixed(1)+', '+p.y.toFixed(1)+', '+p.z.toFixed(1)+')';
const EPS=.1;
const within=(r,bounds)=>r.minX>=bounds.minX-EPS&&r.maxX<=bounds.maxX+EPS&&r.minZ>=bounds.minZ-EPS&&r.maxZ<=bounds.maxZ+EPS;

export class MatrixTests{
  constructor({world,nav,interior=null,renderer=null,clock=null,collision=null,controls=null,population=null,npcRender=null,time=null}){this.world=world;this.nav=nav;this.interior=interior;this.renderer=renderer;this.clock=clock;this.collision=collision;this.controls=controls;this.population=population;this.npcRender=npcRender;this.time=time;this.npc=new NpcTestSuite({world,nav});this.last=[];}
  _report(group,results){this.last=results;return{group,passed:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results};}
  // Síncrono: G, F e a parte lógica de I (não toca câmera nem cena).
  run(group){
    const groups=group==='ALL'?['G','F','I','N']:[group];const results=[];
    for(const id of groups){if(id==='G')results.push(...this.testG());else if(id==='F')results.push(...this.testF());else if(id==='I')results.push(...this.testIStatic());else if(id==='N')results.push(...this.npc.runStatic());else results.push({name:'Grupo '+id,ok:false,detail:'Ainda não implementado neste marco',ms:0});}
    return this._report(group,results);
  }
  // Assíncrono: inclui a parte ao vivo de I, que entra e sai de edifícios no navegador.
  async runAsync(group){
    const groups=group==='ALL'?['G','F','I','N']:[group];const results=[];
    for(const id of groups){
      if(id==='N'){results.push(...this.npc.runStatic(),...await this.npc.runLive({population:this.population,npcRender:this.npcRender,renderer:this.renderer,controls:this.controls,interior:this.interior,time:this.time}));continue;}
      if(id==='G')results.push(...this.testG());
      else if(id==='F')results.push(...this.testF());
      else if(id==='I'){const list=[...this.testIStatic(),...await this.testILive()];list.sort((a,b)=>caseNumber(a)-caseNumber(b));results.push(...list);}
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

  // ── utilitários do grupo I ───────────────────────────────────────────────────────────────────
  _inst(building){assert(building,'Edifício ausente');const inst=createBuildingInterior(building,this.world.seed);assert(inst,'Sem modelo para '+building.id+' ('+building.type+')');return inst;}
  _house(){const house=selectTestHouse(this.world);assert(house,'Nenhuma casa disponível');return this._inst(house).getFloor(0);}
  _collision(plan){const c=new CollisionWorld(this.world);c.setInternalColliders(plan.colliders);c.setMode('internal');return c;}
  // Caminhada em passos de 10 cm com o CollisionWorld real (resolve → resolveInternalSwept → resolveInternal).
  _walk(c,start,target,maxSteps=900){let cur={x:start.x,y:start.y,z:start.z};for(let i=0;i<maxSteps;i++){const dx=target.x-cur.x,dz=target.z-cur.z,d=Math.hypot(dx,dz);if(d<.05)break;const k=Math.min(.1,d)/d;cur=c.resolve(cur,{x:cur.x+dx*k,y:cur.y,z:cur.z+dz*k});}return cur;}
  _walkRoute(c,points){let cur=points[0];for(let i=1;i<points.length;i++)cur=this._walk(c,cur,points[i]);return cur;}
  // Validação estrutural de um pavimento: tudo dentro do lote, pontos de partida livres, cômodos únicos.
  _validateStructure(inst,plan){
    const b=inst.building,tag=b.id+' andar '+(plan.floor+1);
    assert(within(plan.bounds,b.bounds),tag+': interior excede o lote');
    for(const v of plan.visuals)assert(within(v.rect,b.bounds),tag+': '+v.id+' fora das paredes do edifício');
    for(const c of plan.colliders){assert(within(c,b.bounds),tag+': colisor '+c.id+' fora do lote');assert(Math.abs(c.minY-plan.base)<1e-9,tag+': colisor fora da altura do pavimento');}
    const c=this._collision(plan);
    for(const key of['spawn','arrival']){const p=plan[key];assert(plan.isInside(p.x,p.z),tag+': '+key+' fora da planta');assert(!c.isBlocked(p),tag+': '+key+' começa dentro de um colisor');assert(p.y>=plan.limits.minY&&p.y<=plan.limits.maxY,tag+': '+key+' fora da faixa de altura');}
    const ids=new Set();for(const r of plan.rooms){assert(!ids.has(r.id),tag+': cômodo duplicado '+r.id);ids.add(r.id);}
    if(plan.floor===0)assert(plan.entrance.onFloor,tag+': térreo sem porta');
    return c;
  }
  // Validação de circulação: cada cômodo alcançável a partir do ponto de chegada; paredes seguram.
  _validateCirculation(inst,plan,c=this._collision(plan)){
    const tag=inst.buildingId+' andar '+(plan.floor+1);
    for(const route of plan.routes){const end=this._walkRoute(c,route.points),room=plan.roomAt(end.x,end.z);assert(room&&room.id===route.room,tag+': '+route.room+' inalcançável (parou em '+(room?room.id:'fora')+')');}
    for(const check of plan.wallChecks){const start=plan.roomAt(check.from.x,check.from.z),end=this._walk(c,check.from,check.to),room=plan.roomAt(end.x,end.z);assert(start&&room&&room.id===start.id,tag+': atravessou '+check.name);}
    return plan.routes.length+' rotas, '+plan.wallChecks.length+' paredes';
  }
  _validateFloors(inst,full=true){
    const floors=[...new Set([0,Math.floor((inst.floors-1)/2),inst.floors-1])];
    for(const f of floors){const plan=inst.getFloor(f);assert(plan.floor===f&&Math.abs(plan.base-f*FLOOR_H)<1e-9,inst.buildingId+': pavimento '+f+' com base errada');const c=this._validateStructure(inst,plan);if(full)this._validateCirculation(inst,plan,c);}
    return floors.length;
  }
  _signature(plan){return plan.visuals.map(v=>v.id+':'+v.material+':'+(v.color??'')+':'+[v.rect.minX,v.rect.maxX,v.rect.minZ,v.rect.maxZ,v.rect.minY,v.rect.maxY].map(n=>n.toFixed(3)).join(',')).join('|');}

  testIStatic(){
    const tb=selectTestBuildings(this.world);
    return[
    // Casa de referência B00966 (Fase 4a), agora gerada pelo modelo house_basic.
    runCase('I1 · casa de teste identificada',()=>{const plan=this._house(),b=this.world.registry.get(plan.buildingId);assert(b&&b.type==='casa','Não é casa');assert(plan.modelId==='house_basic','Modelo '+plan.modelId);const again=selectTestHouse(createWorld(this.world.seed));assert(again&&again.id===b.id,'Seleção não determinística');assert(within(plan.bounds,b.bounds),'Interior excede o lote');return b.id+' · '+b.districtId+' · house_basic '+plan.width+' × '+plan.depth+' m';}),
    runCase('I2 · entrada reconhecida',()=>{const plan=this._house(),p=plan.probes;assert(this.nav.buildingEntries.has(plan.buildingId),'Entrada fora do grafo de navegação');assert(plan.canEnterFrom(plan.approach),'Aproximação pela porta recusada');assert(!plan.canEnterFrom(p.insideBuilding),'Aceitou entrada através da parede');assert(!plan.canEnterFrom(p.behindBuilding),'Aceitou entrada pelos fundos');assert(!plan.canEnterFrom({...plan.approach,y:50}),'Aceitou entrada em voo alto');return'porta '+plan.side+' em ('+plan.entrance.x.toFixed(1)+', '+plan.entrance.z.toFixed(1)+')';}),
    runCase('I6 · paredes bloqueiam a câmera (B00966)',()=>{const plan=this._house(),c=this._collision(plan);for(const check of plan.wallChecks){const end=this._walk(c,check.from,check.to);assert(plan.isInside(end.x,end.z)&&plan.roomAt(end.x,end.z).id===plan.roomAt(check.from.x,check.from.z).id,'Atravessou '+check.name);}const jump=c.resolve(plan.spawn,{x:plan.probes.beyondBack.x,y:plan.spawn.y,z:plan.probes.beyondBack.z});assert(plan.isInside(jump.x,jump.z),'Salto longo atravessou a parede');return plan.wallChecks.length+' paredes + salto de '+plan.depth+' m em um quadro';}),
    runCase('I7 · passagens atravessáveis (B00966)',()=>{const plan=this._house();this._validateCirculation(this._inst(this.world.registry.get(plan.buildingId)),plan);return plan.rooms.filter(r=>r.id!=='corredor').map(r=>r.name).join(', ')+' alcançáveis';}),
    // Biblioteca de modelos.
    runCase('I11 · modelo correto por tipo',()=>{const counts={};for(const b of this.world.buildings){const m=modelIdFor(b);counts[b.type]=counts[b.type]||{};counts[b.type][m||'nenhum']=(counts[b.type][m||'nenhum']||0)+1;}
      assert(!counts.casa.nenhum&&counts.casa.house_basic,'Casas sem house_basic');for(const t of['apartamento','torre_residencial'])assert(!counts[t].nenhum&&counts[t].residential_multifloor,t+' sem residential_multifloor');
      for(const types of Object.values(PLANNED_MODELS))for(const t of types)assert(!counts[t]||counts[t].nenhum===Object.values(counts[t]).reduce((a,b)=>a+b,0),t+' recebeu modelo residencial indevidamente');
      return Object.keys(INTERIOR_MODELS).join(', ')+' · casa '+counts.casa.house_basic+', apto '+counts.apartamento.residential_multifloor+', torre '+counts.torre_residencial.residential_multifloor+' · demais tipos sem interior';}),
    runCase('I12 · house_basic aplicado a todas as casas',()=>{const casas=this.world.buildings.filter(b=>b.type==='casa');let floors=0;casas.forEach((b,i)=>{floors+=this._validateFloors(this._inst(b),i<40||b===tb.house||b===tb.sobrado);});return casas.length+' casas · '+floors+' pavimentos validados (circulação completa em 40+)';}),
    runCase('I13 · adaptação a dimensões diferentes',()=>{const casas=this.world.buildings.filter(b=>b.type==='casa').sort((a,b)=>a.width*a.depth-b.width*b.depth);const small=this._inst(casas[0]).getFloor(0),large=this._inst(casas.at(-1)).getFloor(0);assert(small.width*small.depth<large.width*large.depth,'Plantas não acompanham o lote');for(const[inst,plan]of[[this._inst(casas[0]),small],[this._inst(casas.at(-1)),large]])this._validateCirculation(inst,plan,this._validateStructure(inst,plan));return casas[0].id+' '+small.width+'×'+small.depth+' m · '+casas.at(-1).id+' '+large.width+'×'+large.depth+' m';}),
    runCase('I14 · quatro orientações de entrada',()=>{const out=[];for(const side of['north','south','east','west']){for(const type of['casa','apartamento']){const b=this.world.buildings.find(x=>x.type===type&&entranceSide(x)===side);assert(b,'Sem '+type+' com entrada '+side);const inst=this._inst(b),plan=inst.getFloor(0);this._validateCirculation(inst,plan,this._validateStructure(inst,plan));assert(plan.canEnterFrom(inst.approach),'Entrada '+side+' recusada');}out.push(side);}return out.join(', ')+' · casa e apartamento';}),
    runCase('I15 · consistência e variações determinísticas',()=>{const other=createWorld(this.world.seed),sample=this.world.buildings.filter(b=>modelIdFor(b)).slice(0,30),variants=new Set();for(const b of sample){const a=this._inst(b),c=createBuildingInterior(other.registry.get(b.id),other.seed);assert(this._signature(a.getFloor(0))===this._signature(c.getFloor(0)),b.id+' muda entre gerações');assert(this._signature(a.getFloor(a.floors-1))===this._signature(c.getFloor(c.floors-1)),b.id+' andar superior muda');if(a.modelId==='house_basic')variants.add(a.mirror+':'+a.palette.wall+':'+a.palette.woodA);}assert(variants.size>=3,'Pouca variação entre casas');return sample.length+' edifícios idênticos em 2 gerações · '+variants.size+' variações de casa';}),
    runCase('I16 · casa com vários pavimentos',()=>{const b=tb.sobrado;assert(b,'Sem sobrado');const inst=this._inst(b);assert(inst.modelId==='house_basic'&&inst.floors===b.floors&&b.floors>1,'Pavimentos divergentes');for(let f=0;f<inst.floors;f++){const plan=inst.getFloor(f);assert(plan.stairs,'Andar '+(f+1)+' sem escada');assert(plan.rooms.some(r=>r.id==='escada'),'Sem cômodo de escada');assert(f===0||!plan.entrance.onFloor,'Porta externa em andar superior');}this._validateFloors(inst);return b.id+' · '+inst.floors+' andares · escada em todos';}),
    runCase('I17 · apartamento multiandar',()=>{const b=tb.apartment;const inst=this._inst(b);assert(inst.modelId==='residential_multifloor','Modelo '+inst.modelId);assert(inst.floors===b.floors&&b.floors>1,'Pavimentos divergentes');const plan=inst.getFloor(1);assert(plan.apartments.length===4,'Esperados 4 apartamentos');assert(!!plan.elevator===!!b.elevator,'Elevador incoerente');this._validateFloors(inst);let n=0;for(const x of this.world.buildings.filter(x=>x.type==='apartamento')){this._validateFloors(this._inst(x),false);n++;}return b.id+' · '+inst.floors+' andares · elevador '+(b.elevator?'sim':'não')+' · '+n+' apartamentos validados';}),
    runCase('I18 · torre residencial',()=>{const b=tb.tower;const inst=this._inst(b);assert(inst.modelId==='residential_multifloor','Modelo '+inst.modelId);assert(inst.floors===b.floors&&b.floors>=10,'Pavimentos divergentes');assert(inst.getFloor(inst.floors-1).elevator,'Torre sem elevador');this._validateFloors(inst);let n=0;for(const x of this.world.buildings.filter(x=>x.type==='torre_residencial')){this._validateFloors(this._inst(x),false);n++;}return b.id+' · '+inst.floors+' andares · '+n+' torres validadas';}),
    runCase('I19 · colisões em pavimentos diferentes',()=>{const inst=this._inst(tb.tower),f=Math.min(5,inst.floors-1),low=inst.getFloor(0),high=inst.getFloor(f);const wall=high.colliders.find(c=>c.kind==='wall'),pt={x:(wall.minX+wall.maxX)/2,z:(wall.minZ+wall.maxZ)/2};const cLow=this._collision(low),cHigh=this._collision(high);assert(cHigh.isBlocked({...pt,y:high.base+1.6}),'Parede do andar '+(f+1)+' não bloqueia');assert(!cLow.isBlocked({...pt,y:high.base+1.6})||low.colliders.some(c=>c.maxY>=high.base),'Colisor do térreo vaza para cima');assert(!cHigh.isBlocked({...pt,y:low.base+1.6}),'Colisor do andar '+(f+1)+' vaza para baixo');this._validateCirculation(inst,high,cHigh);return'andar '+(f+1)+' em y '+high.base.toFixed(1)+' m · colisores separados por pavimento';}),
    runCase('I20 · identificação dinâmica por busca local',()=>{const list=[...Object.values(tb).filter(Boolean),...this.world.buildings.filter(b=>modelIdFor(b)).filter((b,i)=>i%25===0)];let maxExamined=0;for(const b of list){const inst=this._inst(b),r=findNearbyEntrance(this.world,inst.approach);maxExamined=Math.max(maxExamined,r.examined);assert(r.building&&r.building.id===b.id,'Diante de '+b.id+' encontrou '+(r.building?r.building.id:'nada'));}const far=findNearbyEntrance(this.world,{...this._inst(tb.house).approach,y:40});assert(!far.building,'Encontrou edifício em voo alto');const g=this.world.buildings.find(b=>b.type==='galpao'),gp=createBuildingInterior(g,this.world.seed);assert(!gp,'Galpão recebeu interior');assert(maxExamined<this.world.buildings.length/10,'Busca não é local ('+maxExamined+')');return list.length+' entradas reconhecidas · no máximo '+maxExamined+' de '+this.world.buildings.length+' edifícios examinados';})
  ];}

  async testILive(){
    const{interior,renderer,clock,controls,collision}=this;
    if(!interior||!interior.building||!renderer||!clock||!controls||!collision)return[{name:'I3 · testes ao vivo',ok:false,detail:'Controlador de interior indisponível',ms:0}];
    const results=[],userPose=controls.getPose();if(interior.active)interior.exit();
    const worldBefore={seed:this.world.seed,buildings:this.world.buildings.length,registry:this.world.registry.size};
    const groupsInScene=()=>renderer.scene.children.filter(o=>o.userData&&o.userData.kind==='interior').length;
    try{
      // Casa de referência B00966.
      interior.goToEntrance();await sleepFrame();
      const before={chunks:[...renderer.loaded.keys()].sort().join(';'),minutes:clock.minutes,pose:controls.getPose()};
      results.push(runCase('I3 · observador entra pela porta',()=>{assert(interior.nearEntrance&&interior.candidate&&interior.candidate.buildingId===interior.testHouseId,'Entrada da casa de teste não reconhecida');assert(interior.enter(),'enter() recusado');assert(collision.mode==='internal','Colisão não está em modo interno');const p=renderer.camera.position;assert(interior.plan.isInside(p.x,p.z),'Câmera fora da planta');return'câmera em '+fmt(p);}));
      controls.keys.add('KeyW');for(let i=0;i<45;i++)await sleepFrame();controls.keys.delete('KeyW');
      results.push(runCase('I4 · exterior deixa de ser renderizado',()=>{assert(renderer.externalGroup.visible===false,'Grupo externo visível');assert(!renderer.sun.visible&&!renderer.ambient.visible,'Luzes externas ativas');assert(renderer.scene.fog===null,'Neblina externa ativa');assert([...renderer.loaded.keys()].sort().join(';')===before.chunks,'Chunks externos alterados enquanto dentro');return renderer.loaded.size+' chunks preservados, sem carga ou descarga';}));
      results.push(runCase('I5 · interior aparece',()=>{const g=renderer.interiorGroup;assert(g&&g.parent===renderer.scene&&g.visible,'Grupo interior ausente');assert(groupsInScene()===1,'Mais de um pavimento na cena');const inst=g.userData.instances;assert(inst>=20,'Poucos elementos: '+inst);const p=renderer.camera.position;assert(interior.plan.isInside(p.x,p.z),'Câmera saiu da planta ao andar');return inst+' caixas em '+g.children.length+' malhas instanciadas · '+((interior.currentRoom()||{}).name||'?');}));
      results.push(runCase('I8 · relógio continua avançando',()=>{const delta=(clock.minutes-before.minutes+1440)%1440;assert(delta>0,'Relógio parado');return'+'+delta.toFixed(2)+' min simulados durante o teste';}));
      results.push(runCase('I9 · observador sai',()=>{assert(interior.exit(),'exit() recusado');const p=renderer.camera.position,d=Math.hypot(p.x-before.pose.x,p.y-before.pose.y,p.z-before.pose.z);assert(d<.01,'Posição não restaurada ('+d.toFixed(3)+' m)');assert(Math.abs(controls.yaw-before.pose.yaw)<1e-6,'Orientação não restaurada');return'câmera de volta à porta '+fmt(p);}));
      results.push(runCase('I10 · exterior volta a aparecer',()=>{assert(renderer.externalGroup.visible===true,'Grupo externo oculto');assert(renderer.interiorGroup===null&&groupsInScene()===0,'Interior não liberado');assert(collision.mode==='external'&&collision.internal.length===0,'Colisão interna não liberada');assert(this.world.seed===worldBefore.seed&&this.world.buildings.length===worldBefore.buildings&&this.world.registry.size===worldBefore.registry,'Dados do mundo alterados');return'cidade visível · semente '+this.world.seed+' · '+worldBefore.registry+' entidades intactas';}));

      // Torre: troca de pavimentos com um único pavimento visual.
      const tower=interior.testBuildings.tower;interior.goTo(tower);await sleepFrame();
      const towerPose=controls.getPose();
      let floorLog='';
      results.push(runCase('I21 · troca de pavimento na torre',()=>{assert(interior.enter(),'Não entrou em '+tower.id);assert(renderer.externalGroup.visible===false,'Exterior visível na torre');assert(interior.floor===0&&interior.current.floors===tower.floors,'Pavimentos divergentes');
        for(const delta of[1,1,1]){assert(interior.changeFloor(delta),'changeFloor('+delta+') recusado');const plan=interior.plan,p=renderer.camera.position;assert(renderer.interiorGroup.userData.floor===interior.floor,'Visual não corresponde ao andar');assert(groupsInScene()===1,'Mais de um pavimento renderizado');assert(Math.abs(collision.internal[0].minY-plan.base)<1e-9,'Colisores não acompanham o andar');assert(p.y>=plan.limits.minY&&p.y<=plan.limits.maxY,'Câmera fora da altura do andar');assert(!collision.isBlocked(p),'Câmera dentro de colisor após troca');}
        assert(interior.changeFloor(-1),'Descer recusado');assert(!interior.setFloor(99)||interior.floor===tower.floors-1,'Limite superior ignorado');interior.setFloor(2);floorLog='andares 1→4→3, topo '+tower.floors;return tower.id+' · '+floorLog+' · 1 pavimento na cena';}));
      controls.keys.add('KeyW');for(let i=0;i<20;i++)await sleepFrame();controls.keys.delete('KeyW');
      results.push(runCase('I22 · saída por pavimento superior',()=>{const plan=interior.plan,p=renderer.camera.position;assert(plan.isInside(p.x,p.z)&&p.y>=plan.limits.minY-1e-6,'Câmera escapou do andar '+(interior.floor+1));assert(interior.exit(),'exit() recusado no andar '+(interior.floor+1));const q=renderer.camera.position,d=Math.hypot(q.x-towerPose.x,q.y-towerPose.y,q.z-towerPose.z);assert(d<.01,'Não voltou à entrada externa ('+d.toFixed(2)+' m)');assert(renderer.externalGroup.visible&&interior.floor===0&&!interior.active,'Exterior não restaurado');return'saiu do andar 3 direto para a porta '+fmt(q);}));
      // Segunda casa (dimensão diferente) para confirmar isolamento e reutilização de materiais.
      const other=interior.testBuildings.sobrado;interior.goTo(other);await sleepFrame();
      const materialsBefore=renderer.materials.size,statsBefore={...renderer.interiorStats};
      results.push(runCase('I23 · isolamento e liberação de recursos',()=>{assert(interior.enter(),'Não entrou em '+other.id);assert(renderer.externalGroup.visible===false&&renderer.interiorGroup.userData.buildingId===other.id,'Isolamento falhou em '+other.id);interior.changeFloor(1);assert(groupsInScene()===1,'Mais de um pavimento');interior.exit();
        const s=renderer.interiorStats;assert(groupsInScene()===0&&renderer.interiorGroup===null,'Grupo interior não removido');assert(s.built-statsBefore.built===s.disposed-statsBefore.disposed,'Pavimentos construídos ≠ liberados');const grew=renderer.materials.size-materialsBefore;interior.goTo(other);interior.enter();interior.exit();assert(renderer.materials.size-materialsBefore===grew,'Materiais duplicados na reentrada');
        return other.id+' isolada · '+(s.built-statsBefore.built)+' pavimentos montados e liberados · materiais compartilhados (+'+grew+' na 1ª visita, +0 na reentrada)';}));
    }finally{controls.keys.delete('KeyW');if(interior.active)interior.exit();controls.setPose(userPose);}
    return results;
  }
  format(report){return report.results.map(r=>(r.ok?'✔ ':'✘ ')+r.name+' · '+r.detail+' ('+r.ms.toFixed(1)+' ms)').join('\n')+'\n\n'+report.passed+' passou/passaram · '+report.failed+' falhou/falharam';}
}
