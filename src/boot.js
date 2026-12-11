// boot.js · MATRIX 0.3.0-modular · schema 3
import{APP_VERSION,DEFAULT_SEED,DEFAULT_QUALITY,EventBus,MatrixClock,detectWebGL}from'./core.js';
import{createWorld}from'./world.js';
import{createNavigation}from'./nav.js';
import{CollisionWorld}from'./collision.js';
import{createObserverControls}from'./input.js';
import{MatrixUI}from'./ui.js';
import{MatrixTests}from'./tests.js';
import{InteriorController}from'./interiors.js';
import{SimulationTime}from'./npc_time.js';
import{PopulationManager}from'./npcs.js';
import{createPopulationStorage}from'./npc_persistence.js';
import{PopulationUI}from'./npc_ui.js';

const STAGES=[['JavaScript','JavaScript (módulo) carregado'],['Three.js','Importando Three.js r160 via jsDelivr'],['WebGL','Verificando contexto WebGL'],['Mundo','Gerando cidade procedural'],['Navegação','Construindo grafo de ruas'],['População','Carregando ou criando habitantes'],['Chunks iniciais','Materializando ambiente próximo'],['Primeiro quadro','Aguardando primeiro quadro renderizado']];

function setStage(index,detail){const total=STAGES.length;window.__MATRIX_BOOT__.stage=STAGES[index][0];document.getElementById('loading-bar').style.width=((index+1)/total*100).toFixed(1)+'%';document.getElementById('loading-detail').textContent=STAGES.map((stage,i)=>(i<index?'✔ ':i===index?'→ ':'   ')+stage[0]+(i===index?' · '+(detail||stage[1]):'')).join('\n');}

async function boot(){
  try{
    setStage(0);
    setStage(1,'await import three');
    const THREE=await import('three');
    setStage(2,'detectWebGL');const webgl=detectWebGL();setStage(2,webgl+' disponível');
    setStage(3,'createWorld('+DEFAULT_SEED+')');const world=createWorld(DEFAULT_SEED);
    setStage(4,world.stats.buildings+' edifícios · '+world.stats.trees+' árvores');const nav=createNavigation(world);world.navStats=nav.stats();
    const clock=new MatrixClock(),bus=new EventBus(),canvas=document.getElementById('view');
    const{createMatrixRenderer}=await import('./render.js');
    const renderer=createMatrixRenderer({canvas,world,clock,bus,quality:DEFAULT_QUALITY});
    setStage(5,'Adão, Eva e descendentes');
    const time=new SimulationTime({clock,bus});
    const population=new PopulationManager({world,nav,clock,calendar:time.calendar,bus,storage:createPopulationStorage(world.seed)});
    const populationState=population.loadOrCreate();time.setTotal(population.simNow);
    const{NpcRenderer}=await import('./npc_render.js');const npcRender=new NpcRenderer({renderer,population});
    const collision=new CollisionWorld(world);
    const controls=createObserverControls({camera:renderer.camera,canvas,collision,bus});
    const interior=new InteriorController({world,renderer,collision,controls,bus});
    renderer.setMarkedBuildings(Object.values(interior.testBuildings).map(b=>b&&b.id));
    const tests=new MatrixTests({world,nav,interior,renderer,clock,collision,controls,population,npcRender,time});
    const ui=new MatrixUI({world,clock,renderer,controls,tests,bus,interior});
    const npcUI=new PopulationUI({population,time,controls,interior,renderer,npcRender,toast:(m,t)=>ui.showToast(m,t)});
    ui.showToast('Carregando ambiente próximo');
    setStage(6,'8 quadros cooperativos');
    renderer.camera.position.set(0,55,420);await renderer.preloadInitial(renderer.camera.position,8);
    setStage(7,'frame #1');
    const matrix={version:APP_VERSION,world,nav,clock,bus,renderer,collision,controls,interior,tests,ui,time,population,npcRender,npcUI};window.MATRIX=matrix;
    let last=performance.now();
    // O calendário de vida (npc_time.js) avança o relógio; 1× preserva a velocidade original do MatrixClock.
    function loop(now){const dt=Math.min(.12,(now-last)/1000);last=now;const simMinutes=time.update(dt);controls.update(dt);interior.update(now);population.observer=renderer.camera.position;population.update(simMinutes);renderer.update(dt,now);npcRender.update(dt);renderer.render();ui.update(now);npcUI.update(now);population.maybeSave(now);requestAnimationFrame(loop);}
    addEventListener('pagehide',()=>population.save());document.addEventListener('visibilitychange',()=>{if(document.hidden)population.save();});
    requestAnimationFrame(loop);
    bus.on('render:first-frame',()=>{window.__MATRIX_BOOT__.ready=true;clearTimeout(window.__MATRIX_BOOT__.timer);const loading=document.getElementById('loading');loading.classList.add('hidden');ui.showToast(APP_VERSION+' pronta · população '+(populationState==='carregada'?'carregada':'criada')+': '+population.people.size+' habitantes',3600);bus.emit('boot:done',{at:performance.now()});});
  }catch(error){window.matrixBootFailure(error.name||'Erro',error.message||'Falha desconhecida',error.stack||'');throw error;}
}

boot();
