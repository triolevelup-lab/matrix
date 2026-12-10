// tests.js · MATRIX 0.3.0-modular · schema 3
import{CITY_SIZE,DISTRICT_GRID,CHUNKS_SIDE,WATER_Z,DEFAULT_SEED,assert}from'./core.js';
import{createWorld,isRoadPoint}from'./world.js';

function runCase(name,fn){const start=performance.now();try{const detail=fn();return{name,ok:true,detail:detail||'OK',ms:performance.now()-start};}catch(error){return{name,ok:false,detail:error.message,ms:performance.now()-start};}}

export class MatrixTests{
  constructor({world,nav}){this.world=world;this.nav=nav;this.last=[];}
  run(group){
    const groups=group==='ALL'?['G','F']:[group];const results=[];
    for(const id of groups){if(id==='G')results.push(...this.testG());else if(id==='F')results.push(...this.testF());else results.push({name:'Grupo '+id,ok:false,detail:'Ainda não implementado neste marco',ms:0});}
    this.last=results;return{group,passed:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,results};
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
  format(report){return report.results.map(r=>(r.ok?'✔ ':'✘ ')+r.name+' · '+r.detail+' ('+r.ms.toFixed(1)+' ms)').join('\n')+'\n\n'+report.passed+' passou/passaram · '+report.failed+' falhou/falharam';}
}
