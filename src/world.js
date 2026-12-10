// world.js · MATRIX 0.3.0-modular · schema 3
import{CITY_SIZE,CITY_HALF,DISTRICT_GRID,DISTRICT_SIZE,CHUNK_SIZE,CHUNKS_SIDE,WATER_Z,FLOOR_H,DEFAULT_SEED,clamp,mod,makeRng,districtId,chunkKey,worldToChunk,rectContains,distance2D}from'./core.js';

const ZONE_QUOTAS=[['industrial',5],['institutional',4],['highres',4],['leisure',5],['transport',2]];
const ZONE_LABELS={central:'CENTRAL',coastal:'COSTEIRA',industrial:'INDUSTRIAL',institutional:'INSTITUCIONAL',highres:'ALTA DENSIDADE',leisure:'LAZER',transport:'TRANSPORTE',residential:'RESIDENCIAL'};
const TREE_DENSITY={central:2,coastal:5,industrial:1,institutional:4,highres:3,leisure:9,transport:1,residential:5};
const BUILDING_DENSITY={central:4,coastal:2,industrial:2,institutional:2,highres:3,leisure:1,transport:2,residential:3};
const BUILDING_PALETTES={
  central:['#7594a6','#a08d7b','#687986','#9ca2a1','#55798c','#a56f61'],
  coastal:['#e1c99b','#b8d7d5','#d99f7e','#8fb9c4','#e4d9bd'],
  industrial:['#6d7777','#7b6f65','#697079','#877b69'],
  institutional:['#b1a78e','#80929e','#9c8777','#c2b8a0'],
  highres:['#7b91a8','#8b817e','#6f8592','#9a9ea2'],
  leisure:['#bf9f6b','#98ad77','#c77f68','#78a6a1'],
  transport:['#687982','#8d8173','#59666d'],
  residential:['#c59c7d','#d0b78f','#8fa7a0','#a98578','#b6aa94','#8097a3']
};

function zoneForDistrict(seed,gx,gz,assignment){
  if((gx===2||gx===3)&&(gz===2||gz===3))return'central';
  if(gz===5)return'coastal';
  return assignment.get(gx+','+gz)||'residential';
}

function makeZoneAssignment(seed){
  const available=[];
  for(let gz=0;gz<DISTRICT_GRID;gz++)for(let gx=0;gx<DISTRICT_GRID;gx++){
    if((gx===2||gx===3)&&(gz===2||gz===3))continue;
    if(gz===5)continue;
    available.push([gx,gz]);
  }
  const shuffled=makeRng(seed,'zone-assignment').shuffle(available);
  const map=new Map();let cursor=0;
  for(const[zone,count]of ZONE_QUOTAS)for(let i=0;i<count;i++){
    const cell=shuffled[cursor++];map.set(cell[0]+','+cell[1],zone);
  }
  return map;
}

function nearestRoadDistance(value){
  const shifted=value+CITY_HALF;
  const local=mod(shifted,128);
  return Math.min(local,128-local);
}

export function roadHalfWidthAt(x,z){
  const sx=x+CITY_HALF,sz=z+CITY_HALF;
  const dx=Math.min(mod(sx,128),128-mod(sx,128));
  const dz=Math.min(mod(sz,128),128-mod(sz,128));
  const districtX=Math.min(mod(sx,DISTRICT_SIZE),DISTRICT_SIZE-mod(sx,DISTRICT_SIZE));
  const districtZ=Math.min(mod(sz,DISTRICT_SIZE),DISTRICT_SIZE-mod(sz,DISTRICT_SIZE));
  if(districtX<=6||districtZ<=6)return 6;
  if(dx<=3||dz<=3)return 3;
  return 0;
}

export function isRoadPoint(x,z,margin=0){
  if(Math.abs(x)>CITY_HALF||Math.abs(z)>CITY_HALF)return false;
  const sx=x+CITY_HALF,sz=z+CITY_HALF;
  const dx=Math.min(mod(sx,128),128-mod(sx,128));
  const dz=Math.min(mod(sz,128),128-mod(sz,128));
  const districtX=Math.min(mod(sx,DISTRICT_SIZE),DISTRICT_SIZE-mod(sx,DISTRICT_SIZE));
  const districtZ=Math.min(mod(sz,DISTRICT_SIZE),DISTRICT_SIZE-mod(sz,DISTRICT_SIZE));
  return districtX<=6+margin||districtZ<=6+margin||dx<=3+margin||dz<=3+margin;
}

function typeAndFloors(zone,rng){
  let type='casa',floors=1;
  if(zone==='central'){
    floors=rng.int(4,24);type=floors*FLOOR_H>30?'escritorio':'loja';
  }else if(zone==='highres'){
    floors=rng.int(10,30);type='torre_residencial';
  }else if(zone==='industrial'){
    floors=rng.int(1,3);type='galpao';
  }else if(zone==='institutional'){
    floors=rng.int(2,8);type='instituicao';
  }else if(zone==='transport'){
    floors=rng.int(1,5);type='terminal';
  }else if(zone==='coastal'){
    floors=rng.int(1,8);type=rng.bool(.62)?'comercio':'casa';
  }else if(zone==='leisure'){
    floors=rng.int(1,2);type='quiosque';
  }else{
    floors=rng.int(1,8);type=floors<=2?'casa':'apartamento';
  }
  return{type,floors};
}

function lotLayout(count){
  if(count===1)return[{ox:0,oz:0,sx:.76,sz:.74}];
  if(count===2)return[{ox:-.25,oz:0,sx:.38,sz:.74},{ox:.25,oz:0,sx:.38,sz:.74}];
  if(count===3)return[{ox:-.26,oz:-.25,sx:.38,sz:.38},{ox:.26,oz:-.25,sx:.38,sz:.38},{ox:0,oz:.27,sx:.78,sz:.34}];
  return[{ox:-.25,oz:-.25,sx:.39,sz:.39},{ox:.25,oz:-.25,sx:.39,sz:.39},{ox:-.25,oz:.25,sx:.39,sz:.39},{ox:.25,oz:.25,sx:.39,sz:.39}];
}

function chooseTreeKind(zone,rng){
  const kinds=zone==='coastal'?['palmeira','arbore_costeira','arbusto']:zone==='leisure'?['arvore_parque','florifera','arbusto']:zone==='industrial'?['arvore_resistente','arbusto']:['arvore_urbana','florifera','arbusto'];
  return rng.pick(kinds);
}

export class EntityRegistry{
  constructor(){this.entities=new Map();}
  add(entity){if(this.entities.has(entity.id))throw new Error('ID duplicado: '+entity.id);this.entities.set(entity.id,entity);return entity;}
  get(id){return this.entities.get(id)||null;}
  has(id){return this.entities.has(id);}
  byKind(kind){return[...this.entities.values()].filter(entity=>entity.kind===kind);}
  clear(){this.entities.clear();}
  get size(){return this.entities.size;}
}

export class MatrixWorld{
  constructor(seed=DEFAULT_SEED){
    this.seed=String(seed||DEFAULT_SEED);
    this.registry=new EntityRegistry();
    this.districts=[];this.buildings=[];this.trees=[];this.chunkIndex=new Map();
    this.stats={districts:0,buildings:0,trees:0,chunks:CHUNKS_SIDE*CHUNKS_SIDE};
    this.generate();
    this.query=new WorldQuery(this);
  }
  generate(){
    this.registry.clear();this.districts.length=0;this.buildings.length=0;this.trees.length=0;this.chunkIndex.clear();
    const assignment=makeZoneAssignment(this.seed);
    let buildingSerial=0,treeSerial=0;
    for(let gz=0;gz<DISTRICT_GRID;gz++)for(let gx=0;gx<DISTRICT_GRID;gx++){
      const zone=zoneForDistrict(this.seed,gx,gz,assignment);
      const id=districtId(gx,gz),minX=-CITY_HALF+gx*DISTRICT_SIZE,minZ=-CITY_HALF+gz*DISTRICT_SIZE;
      const district={kind:'district',id,gx,gz,zone,label:ZONE_LABELS[zone],minX,minZ,maxX:minX+DISTRICT_SIZE,maxZ:minZ+DISTRICT_SIZE,centerX:minX+256,centerZ:minZ+256,blocks:[]};
      this.districts.push(district);this.registry.add(district);
      for(let bz=0;bz<4;bz++)for(let bx=0;bx<4;bx++){
        const blockId=id+'-Q'+String(bz*4+bx).padStart(2,'0');
        const west=minX+bx*128,east=west+128,north=minZ+bz*128,south=north+128;
        const westRoad=bx===0?6:3,eastRoad=bx===3?6:3,northRoad=bz===0?6:3,southRoad=bz===3?6:3;
        const margin=4;
        const area={minX:west+westRoad+margin,maxX:east-eastRoad-margin,minZ:north+northRoad+margin,maxZ:south-southRoad-margin};
        area.width=area.maxX-area.minX;area.depth=area.maxZ-area.minZ;area.centerX=(area.minX+area.maxX)/2;area.centerZ=(area.minZ+area.maxZ)/2;
        const block={kind:'block',id:blockId,districtId:id,bx,bz,zone,...area,buildingIds:[],treeIds:[]};district.blocks.push(block);
        const rng=makeRng(this.seed,blockId,'lots');
        let count=BUILDING_DENSITY[zone];
        if(zone==='residential'&&rng.bool(.25))count=2;
        if(zone==='industrial'&&rng.bool(.5))count=1;
        if(zone==='leisure'&&rng.bool(.35))count=0;
        const blockBuildings=[];
        for(const[lotIndex,layout]of lotLayout(count).entries()){
          const lotRng=makeRng(this.seed,blockId,'lot',lotIndex);
          const lotW=area.width*layout.sx,lotD=area.depth*layout.sz;
          const cx=area.centerX+area.width*layout.ox,cz=area.centerZ+area.depth*layout.oz;
          const width=lotW*lotRng.float(.64,.88),depth=lotD*lotRng.float(.62,.86);
          if(cz+depth/2>=WATER_Z-4)continue;
          const tf=typeAndFloors(zone,lotRng);
          const bid='B'+String(++buildingSerial).padStart(5,'0');
          const entranceSide=lotRng.pick(['north','south','west','east']);
          const entrance=entranceSide==='north'?{x:cx,z:cz-depth/2-.6}:entranceSide==='south'?{x:cx,z:cz+depth/2+.6}:entranceSide==='west'?{x:cx-width/2-.6,z:cz}:{x:cx+width/2+.6,z:cz};
          const building={kind:'building',id:bid,districtId:id,blockId,type:tf.type,zone,x:cx,z:cz,width,depth,floors:tf.floors,logicalFloors:tf.floors,height:tf.floors*FLOOR_H,elevator:tf.floors>5,rotation:lotRng.bool(.5)?0:Math.PI/2,color:lotRng.pick(BUILDING_PALETTES[zone]),roof:lotRng.int(0,2),entrance,bounds:{minX:cx-width/2,maxX:cx+width/2,minZ:cz-depth/2,maxZ:cz+depth/2},chunk:{cx:worldToChunk(cx),cz:worldToChunk(cz)}};
          this.buildings.push(building);blockBuildings.push(building);block.buildingIds.push(bid);this.registry.add(building);this._index('buildings',building.chunk.cx,building.chunk.cz,building);
        }
        const target=TREE_DENSITY[zone]+rng.int(-1,2);let placed=0;
        for(let attempt=0;attempt<target*8&&placed<target;attempt++){
          const trng=makeRng(this.seed,blockId,'tree',attempt);
          const x=trng.float(area.minX,area.maxX),z=trng.float(area.minZ,area.maxZ);
          if(z>=WATER_Z-2||isRoadPoint(x,z,1.5))continue;
          if(blockBuildings.some(b=>rectContains(b.bounds,x,z,3.4)))continue;
          if(this.trees.slice(Math.max(0,this.trees.length-24)).some(t=>distance2D(x,z,t.x,t.z)<3.5))continue;
          const tid='T'+String(++treeSerial).padStart(5,'0');
          const tree={kind:'tree',id:tid,districtId:id,blockId,zone,region:zone==='leisure'?'parque':zone==='residential'?'jardim':zone==='coastal'?'area_costeira':'canteiro',type:chooseTreeKind(zone,trng),x,z,height:trng.float(3.2,8.8),variation:trng.int(0,4),chunk:{cx:worldToChunk(x),cz:worldToChunk(z)}};
          this.trees.push(tree);block.treeIds.push(tid);this.registry.add(tree);this._index('trees',tree.chunk.cx,tree.chunk.cz,tree);placed++;
        }
      }
    }
    this.stats={districts:this.districts.length,buildings:this.buildings.length,trees:this.trees.length,chunks:CHUNKS_SIDE*CHUNKS_SIDE};
  }
  _index(kind,cx,cz,entity){const key=chunkKey(cx,cz);if(!this.chunkIndex.has(key))this.chunkIndex.set(key,{buildings:[],trees:[]});this.chunkIndex.get(key)[kind].push(entity);}
  getChunk(cx,cz){return this.chunkIndex.get(chunkKey(cx,cz))||{buildings:[],trees:[]};}
  reset(seed){this.seed=String(seed||DEFAULT_SEED);this.generate();this.query=new WorldQuery(this);}
}

export class WorldQuery{
  constructor(world){this.world=world;}
  getDistrictAt(x,z){if(Math.abs(x)>CITY_HALF||Math.abs(z)>CITY_HALF)return null;const gx=clamp(Math.floor((x+CITY_HALF)/DISTRICT_SIZE),0,5),gz=clamp(Math.floor((z+CITY_HALF)/DISTRICT_SIZE),0,5);return this.world.districts[gz*6+gx]||null;}
  getChunkAt(x,z){const cx=worldToChunk(x),cz=worldToChunk(z);return{cx,cz,...this.world.getChunk(cx,cz)};}
  isRoad(x,z,margin=0){return isRoadPoint(x,z,margin);}
  isWater(x,z){return z>=WATER_Z||Math.abs(x)>CITY_HALF||z<-CITY_HALF;}
  getBuildingsNear(x,z,radius=100){const r2=radius*radius;return this.world.buildings.filter(b=>(b.x-x)**2+(b.z-z)**2<=r2);}
  getNearestBuilding(x,z,maxDistance=Infinity){let best=null,bestD=maxDistance;for(const b of this.world.buildings){const d=distance2D(x,z,b.x,b.z);if(d<bestD){best=b;bestD=d;}}return best?{building:best,distance:bestD}:null;}
  getEntity(id){return this.world.registry.get(id);}
  getStats(){return{...this.world.stats,seed:this.world.seed};}
}

export function createWorld(seed=DEFAULT_SEED){return new MatrixWorld(seed);}
