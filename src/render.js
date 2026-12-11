// render.js · MATRIX 0.3.0-modular · schema 3
import*as THREE from'three';
import{CITY_SIZE,CITY_HALF,CHUNK_SIZE,CHUNKS_SIDE,WATER_Z,QUALITY,clamp,chunkKey,worldToChunk}from'./core.js';

const COLOR={skyDay:0x85b7ca,skyNight:0x07111d,fogDay:0x91b7bd,fogNight:0x07111d,ground:0x657d5b,road:0x26313a,roadLine:0xc4b868,water:0x2d7992,sidewalk:0x84908c,marker:0x65dfff};
const INTERIOR_BACKGROUND=0x07090c;
// Especificações base dos materiais de interior. A cor de cada peça pode variar (variações determinísticas);
// cada combinação material+cor é criada uma vez e guardada no cache compartilhado this.materials.
const INTERIOR_MATERIALS={wall:{color:0xd9d2c3,roughness:.92},ceiling:{color:0xf1ede4,roughness:.95},wood:{color:0x8a6242,roughness:.8},tile:{color:0xa9aca6,roughness:.7},door:{color:0x5a3f2c,roughness:.75},sofa:{color:0x4e6a78,roughness:.95},fabric:{color:0xc9b48f,roughness:.95},bed:{color:0xe6e1d6,roughness:.95},rug:{color:0x7d3f3a,roughness:1},counter:{color:0xbcb6aa,roughness:.6},appliance:{color:0xeceae4,roughness:.4},metal:{color:0x9aa3a8,roughness:.35,metalness:.6},metalDoor:{color:0xb8c0c4,roughness:.3,metalness:.7},steps:{color:0x8f8a80,roughness:.85},plant:{color:0x4f7d45,roughness:.95},dark:{color:0x1d2125,roughness:.4},accent:{color:0x65a3b5,roughness:.8},glass:{color:0xa9d4e6,basic:true},lamp:{color:0xfff3d6,basic:true},exit:{color:COLOR.marker,basic:true}};

export class MatrixRenderer{
  constructor({canvas,world,clock,bus,quality='med'}){
    this.canvas=canvas;this.world=world;this.clock=clock;this.bus=bus;this.quality=QUALITY[quality]?quality:'med';
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(COLOR.skyDay);this.scene.fog=new THREE.FogExp2(COLOR.fogDay,.00032);
    this.camera=new THREE.PerspectiveCamera(62,1,.1,3600);this.camera.rotation.order='YXZ';this.camera.position.set(0,55,420);this.camera.rotation.set(-.18,0,0);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.02;
    this.externalGroup=new THREE.Group();this.externalGroup.name='EXTERNAL_WORLD';this.scene.add(this.externalGroup);
    this.chunkGroup=new THREE.Group();this.chunkGroup.name='STREAMED_CHUNKS';this.externalGroup.add(this.chunkGroup);
    this.markedIds=new Set();this.interior=null;this.interiorLights=null;this.interiorStats={built:0,disposed:0};this._matrix=new THREE.Matrix4();
    this.loaded=new Map();this.loadQueue=[];this.lastChunkUpdate=-Infinity;this.frames=0;this.fps=0;this.fpsTime=performance.now();this.firstFrame=false;
    this.materials=new Map();this.shared=this._createSharedGeometry();this._createLights();this._createStaticWorld();this.resize();
    this._onResize=()=>this.resize();addEventListener('resize',this._onResize,{passive:true});
  }
  _createSharedGeometry(){return{
    box:new THREE.BoxGeometry(1,1,1),
    roof:new THREE.ConeGeometry(.72,.34,4),
    roofFlat:new THREE.CylinderGeometry(.66,.74,.16,6),
    trunk:new THREE.CylinderGeometry(.14,.2,1,5),
    crown:new THREE.ConeGeometry(.82,1.5,6),
    crownRound:new THREE.DodecahedronGeometry(.72,0),
    door:new THREE.BoxGeometry(1,1,.08)
  };}
  _mat(key,color,roughness=.86,metalness=.02){if(!this.materials.has(key))this.materials.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));return this.materials.get(key);}
  _basicMat(key,color){if(!this.materials.has(key))this.materials.set(key,new THREE.MeshBasicMaterial({color}));return this.materials.get(key);}
  _createLights(){
    this.ambient=new THREE.HemisphereLight(0xbfe8ff,0x31422c,1.5);this.scene.add(this.ambient);
    this.sun=new THREE.DirectionalLight(0xffefd0,2.25);this.sun.position.set(-550,900,-420);this.scene.add(this.sun);
  }
  _createStaticWorld(){
    const landDepth=WATER_Z+CITY_HALF,landCenterZ=-CITY_HALF+landDepth/2;
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(CITY_SIZE,landDepth),this._mat('ground',COLOR.ground));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.04,landCenterZ);ground.name='LAND';this.externalGroup.add(ground);
    const waterDepth=CITY_HALF-WATER_Z;
    const waterMat=new THREE.MeshStandardMaterial({color:COLOR.water,roughness:.28,metalness:.08,transparent:true,opacity:.88});this.materials.set('water',waterMat);
    const water=new THREE.Mesh(new THREE.PlaneGeometry(CITY_SIZE,waterDepth),waterMat);water.rotation.x=-Math.PI/2;water.position.set(0,-.12,WATER_Z+waterDepth/2);water.name='WATER';this.externalGroup.add(water);
    const roadMat=this._mat('road',COLOR.road,.95,0),lineMat=this._mat('road-line',COLOR.roadLine,.8,0);
    for(let i=0;i<=24;i++){
      const pos=-CITY_HALF+i*128,width=i%4===0?12:6;
      const v=new THREE.Mesh(this.shared.box,roadMat);v.scale.set(width,.09,landDepth);v.position.set(pos,.015,landCenterZ);this.externalGroup.add(v);
      if(i>0&&i<24){const vl=new THREE.Mesh(this.shared.box,lineMat);vl.scale.set(.14,.1,landDepth);vl.position.set(pos,.07,landCenterZ);this.externalGroup.add(vl);}
      if(pos<=WATER_Z){const h=new THREE.Mesh(this.shared.box,roadMat);h.scale.set(CITY_SIZE,.09,width);h.position.set(0,.02,pos);this.externalGroup.add(h);if(i>0&&i<24){const hl=new THREE.Mesh(this.shared.box,lineMat);hl.scale.set(CITY_SIZE,.1,.14);hl.position.set(0,.075,pos);this.externalGroup.add(hl);}}
    }
    const coast=new THREE.Mesh(this.shared.box,this._mat('coast',0xb9a87b));coast.scale.set(CITY_SIZE,.12,5);coast.position.set(0,.01,WATER_Z-2.5);this.externalGroup.add(coast);
  }
  _buildingVisual(building){
    const group=new THREE.Group();group.name=building.id;group.userData={entityId:building.id,kind:'building'};
    const body=new THREE.Mesh(this.shared.box,this._mat('building:'+building.color,building.color,.78,.03));body.scale.set(building.width,building.height,building.depth);body.position.y=building.height/2;group.add(body);
    const roof=building.roof===0?null:new THREE.Mesh(building.roof===1?this.shared.roof:this.shared.roofFlat,this._mat('roof:'+building.zone,building.zone==='industrial'?0x4d5558:0x4d3f3c,.9,.02));
    if(roof){roof.scale.set(building.width*.66,Math.max(1.2,Math.min(3.2,building.height*.08)),building.depth*.66);roof.position.y=building.height+.6;roof.rotation.y=building.rotation;group.add(roof);}
    const door=new THREE.Mesh(this.shared.door,this._mat('doors',0x403128,.82,.05));door.scale.set(Math.min(1.8,building.width*.14),2.45,1);
    const side=building.entrance.z<building.z?'north':building.entrance.z>building.z?'south':building.entrance.x<building.x?'west':'east';
    if(side==='north'||side==='south'){door.position.set(0,1.23,(side==='north'?-1:1)*(building.depth/2+.045));if(side==='north')door.rotation.y=Math.PI;}else{door.position.set((side==='west'?-1:1)*(building.width/2+.045),1.23,0);door.rotation.y=Math.PI/2;}
    group.add(door);if(this.markedIds.has(building.id))group.add(this._testHouseMarker(building,side));group.position.set(building.x,0,building.z);return group;
  }
  // Marcação discreta da casa de teste: faixa luminosa sobre a porta e um poste fino ao lado da entrada.
  _testHouseMarker(building,side){
    const mat=this._basicMat('test-house-marker',COLOR.marker),marker=new THREE.Group();marker.name='TEST_HOUSE_MARKER';
    const ex=building.entrance.x-building.x,ez=building.entrance.z-building.z,alongX=side==='north'||side==='south';
    const nx=side==='west'?-1:side==='east'?1:0,nz=side==='north'?-1:side==='south'?1:0;
    const lateral=alongX?{x:1.7,z:0}:{x:0,z:1.7};
    const pole=new THREE.Mesh(this.shared.box,mat);pole.scale.set(.12,14,.12);pole.position.set(ex+lateral.x,7,ez+lateral.z);marker.add(pole);
    const cap=new THREE.Mesh(this.shared.box,mat);cap.scale.set(.6,.6,.6);cap.position.set(ex+lateral.x,14.3,ez+lateral.z);marker.add(cap);
    const strip=new THREE.Mesh(this.shared.box,mat);strip.scale.set(alongX?1.3:.06,.16,alongX?.06:1.3);strip.position.set(ex-nx*.52,2.85,ez-nz*.52);marker.add(strip);
    return marker;
  }
  // Edifícios de teste marcados discretamente no exterior (somente visual; dados intactos).
  setMarkedBuildings(ids){
    this.markedIds=new Set((ids||[]).filter(Boolean));
    for(const id of this.markedIds){const building=this.world.registry.get(id);if(!building)continue;const key=chunkKey(building.chunk.cx,building.chunk.cz);if(this.loaded.has(key)){this.unloadChunk(key);this.loadChunk(building.chunk.cx,building.chunk.cz);}}
  }
  _treeVisual(tree){
    const group=new THREE.Group();group.name=tree.id;group.userData={entityId:tree.id,kind:'tree'};
    const trunkH=tree.height*.42,trunk=new THREE.Mesh(this.shared.trunk,this._mat('tree-trunk',0x5d4730,.96,0));trunk.scale.set(tree.height*.26,trunkH,tree.height*.26);trunk.position.y=trunkH/2;group.add(trunk);
    const coastal=tree.type==='palmeira',crown=new THREE.Mesh(coastal||tree.variation%2===0?this.shared.crown:this.shared.crownRound,this._mat('foliage:'+tree.variation,[0x416e42,0x537f43,0x376947,0x6f8845,0x3e7659][tree.variation%5],.98,0));
    crown.scale.set(tree.height*.36,tree.height*.43,tree.height*.36);crown.position.y=trunkH+tree.height*.2;group.add(crown);group.position.set(tree.x,0,tree.z);group.rotation.y=(tree.variation/5)*Math.PI*2;return group;
  }
  loadChunk(cx,cz){
    const key=chunkKey(cx,cz);if(this.loaded.has(key)||cx<0||cz<0||cx>=CHUNKS_SIDE||cz>=CHUNKS_SIDE)return false;
    const data=this.world.getChunk(cx,cz),group=new THREE.Group();group.name='CHUNK_'+key;group.userData={cx,cz};
    for(const building of data.buildings)group.add(this._buildingVisual(building));
    for(const tree of data.trees)group.add(this._treeVisual(tree));
    this.chunkGroup.add(group);this.loaded.set(key,group);return true;
  }
  unloadChunk(key){const group=this.loaded.get(key);if(!group)return false;this.chunkGroup.remove(group);group.clear();this.loaded.delete(key);return true;}
  desiredChunks(position,radius=QUALITY[this.quality].radius){
    const ccx=worldToChunk(position.x),ccz=worldToChunk(position.z),out=[];
    for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
      const cx=ccx+dx,cz=ccz+dz;if(cx>=0&&cz>=0&&cx<CHUNKS_SIDE&&cz<CHUNKS_SIDE)out.push({cx,cz,key:chunkKey(cx,cz),distance:Math.abs(dx)+Math.abs(dz)});
    }
    return out.sort((a,b)=>a.distance-b.distance);
  }
  updateChunks(position,radius=QUALITY[this.quality].radius,budget=8){
    const desired=this.desiredChunks(position,radius),keep=new Set(desired.map(c=>c.key));let unloaded=0,loaded=0;
    for(const key of[...this.loaded.keys()])if(!keep.has(key)){this.unloadChunk(key);unloaded++;}
    for(const chunk of desired){if(loaded>=budget)break;if(!this.loaded.has(chunk.key)&&this.loadChunk(chunk.cx,chunk.cz))loaded++;}
    return{loaded,unloaded,total:this.loaded.size,target:desired.length};
  }
  async preloadInitial(position,frames=8){
    const desired=this.desiredChunks(position),perFrame=Math.ceil(desired.length/frames);
    for(let frame=0;frame<frames;frame++){
      for(const chunk of desired.slice(frame*perFrame,(frame+1)*perFrame))this.loadChunk(chunk.cx,chunk.cz);
      this.bus.emit('boot:chunk-progress',{frame:frame+1,frames,total:this.loaded.size,target:desired.length});
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  }
  setQuality(quality){if(!QUALITY[quality])return;this.quality=quality;this.updateChunks(this.camera.position,QUALITY[quality].radius,99);}
  updateEnvironment(){
    const angle=(this.clock.dayFactor-.25)*Math.PI*2,sunHeight=Math.sin(angle),day=clamp((sunHeight+.18)*1.55,0,1);
    this.sun.position.set(Math.cos(angle)*900,Math.max(-120,sunHeight*900),Math.sin(angle)*650);this.sun.intensity=.08+day*2.25;this.ambient.intensity=.2+day*1.35;
    this.scene.background.set(COLOR.skyNight).lerp(new THREE.Color(COLOR.skyDay),day);this.scene.fog.color.set(COLOR.fogNight).lerp(new THREE.Color(COLOR.fogDay),day);this.renderer.toneMappingExposure=.55+day*.55;
  }
  update(dt,now){
    if(this.interior)return;
    this.updateEnvironment();if(now-this.lastChunkUpdate>260){this.updateChunks(this.camera.position,QUALITY[this.quality].radius,5);this.lastChunkUpdate=now;}
  }
  // Interior: o grupo externo é apenas ocultado (visible=false). Chunks, materiais e dados continuam
  // na memória; nada é descarregado nem reconstruído. Só um pavimento visual existe por vez.
  _interiorMaterial(key,color){
    const spec=INTERIOR_MATERIALS[key]||INTERIOR_MATERIALS.wall,c=color??spec.color,id='interior:'+key+':'+c.toString(16);
    if(!this.materials.has(id))this.materials.set(id,spec.basic?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshStandardMaterial({color:c,roughness:spec.roughness??.85,metalness:spec.metalness??0}));
    return this.materials.get(id);
  }
  // Agrupa as caixas do pavimento por material: uma InstancedMesh (geometria de cubo compartilhada)
  // por material. As InstancedMesh são o único recurso exclusivo do pavimento e são liberadas na troca.
  _buildInteriorFloor(plan){
    const group=new THREE.Group(),buckets=new Map(),m=this._matrix;let instances=0;
    group.name='INTERIOR_'+plan.buildingId+'_F'+plan.floor;
    for(const item of plan.visuals){const mat=this._interiorMaterial(item.material,item.color);let list=buckets.get(mat);if(!list)buckets.set(mat,list=[]);list.push(item.rect);}
    for(const[mat,rects]of buckets){
      const mesh=new THREE.InstancedMesh(this.shared.box,mat,rects.length);mesh.frustumCulled=false;
      rects.forEach((r,i)=>{m.makeScale(Math.max(.001,r.maxX-r.minX),Math.max(.001,r.maxY-r.minY),Math.max(.001,r.maxZ-r.minZ));m.setPosition((r.minX+r.maxX)/2,(r.minY+r.maxY)/2,(r.minZ+r.maxZ)/2);mesh.setMatrixAt(i,m);});
      mesh.instanceMatrix.needsUpdate=true;group.add(mesh);instances+=rects.length;
    }
    group.userData={kind:'interior',buildingId:plan.buildingId,floor:plan.floor,instances,meshes:buckets.size};
    return group;
  }
  _placeInteriorLights(plan){
    if(!this.interiorLights){const hemi=new THREE.HemisphereLight(0xfff3e2,0x4a4038,1.7),key=new THREE.DirectionalLight(0xffe6c4,.9);this.interiorLights={hemi,key};}
    const{key}=this.interiorLights,c=plan.center;key.position.set(c.x+3,c.y+6,c.z+2);key.target.position.set(c.x,c.y,c.z);key.target.updateMatrixWorld();
  }
  _disposeInteriorFloor(){
    const group=this.interior&&this.interior.group;if(!group)return;
    this.scene.remove(group);for(const child of group.children)if(child.isInstancedMesh)child.dispose();group.clear();
    this.interior.group=null;this.interiorStats.disposed++;
  }
  enterInterior(plan){
    if(!this.interior){
      this.interior={plan:null,group:null,saved:{background:this.scene.background.clone(),fog:this.scene.fog}};
      this.externalGroup.visible=false;this.ambient.visible=false;this.sun.visible=false;
      this.scene.background.set(INTERIOR_BACKGROUND);this.scene.fog=null;this.renderer.toneMappingExposure=1;
      this._placeInteriorLights(plan);const{hemi,key}=this.interiorLights;this.scene.add(hemi,key,key.target);
    }
    return this.setInteriorFloor(plan);
  }
  setInteriorFloor(plan){
    if(!this.interior)return this.enterInterior(plan);
    this._disposeInteriorFloor();
    const group=this._buildInteriorFloor(plan);this.scene.add(group);this.interior.group=group;this.interior.plan=plan;
    this._placeInteriorLights(plan);this.interiorStats.built++;
    return group;
  }
  exitInterior(){
    if(!this.interior)return false;
    this._disposeInteriorFloor();
    const{hemi,key}=this.interiorLights,saved=this.interior.saved;this.scene.remove(hemi,key,key.target);
    this.scene.fog=saved.fog;this.scene.background.copy(saved.background);
    this.externalGroup.visible=true;this.ambient.visible=true;this.sun.visible=true;
    this.interior=null;this.lastChunkUpdate=-Infinity;this.updateEnvironment();
    return true;
  }
  get interiorGroup(){return this.interior?this.interior.group:null;}
  get isInteriorActive(){return!!this.interior;}
  render(){
    this.renderer.render(this.scene,this.camera);this.frames++;
    const now=performance.now();if(now-this.fpsTime>=1000){this.fps=Math.round(this.frames*1000/(now-this.fpsTime));this.frames=0;this.fpsTime=now;}
    if(!this.firstFrame){this.firstFrame=true;this.bus.emit('render:first-frame',{});}
  }
  resize(){const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  getStats(){return{fps:this.fps,chunks:this.loaded.size,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,quality:this.quality.toUpperCase(),interior:this.interior&&this.interior.group?{...this.interior.group.userData}:null};}
  dispose(){this.exitInterior();removeEventListener('resize',this._onResize);for(const key of[...this.loaded.keys()])this.unloadChunk(key);for(const geometry of Object.values(this.shared))geometry.dispose();for(const material of this.materials.values())material.dispose();if(this.interiorLights){this.interiorLights.hemi.dispose();this.interiorLights.key.dispose();}this.renderer.dispose();}
}

export function createMatrixRenderer(options){return new MatrixRenderer(options);}
