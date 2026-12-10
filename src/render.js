// render.js · MATRIX 0.3.0-modular · schema 3
import*as THREE from'three';
import{CITY_SIZE,CITY_HALF,CHUNK_SIZE,CHUNKS_SIDE,WATER_Z,QUALITY,clamp,chunkKey,worldToChunk}from'./core.js';

const COLOR={skyDay:0x85b7ca,skyNight:0x07111d,fogDay:0x91b7bd,fogNight:0x07111d,ground:0x657d5b,road:0x26313a,roadLine:0xc4b868,water:0x2d7992,sidewalk:0x84908c};

export class MatrixRenderer{
  constructor({canvas,world,clock,bus,quality='med'}){
    this.canvas=canvas;this.world=world;this.clock=clock;this.bus=bus;this.quality=QUALITY[quality]?quality:'med';
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(COLOR.skyDay);this.scene.fog=new THREE.FogExp2(COLOR.fogDay,.00032);
    this.camera=new THREE.PerspectiveCamera(62,1,.1,3600);this.camera.rotation.order='YXZ';this.camera.position.set(0,55,420);this.camera.rotation.set(-.18,0,0);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.02;
    this.externalGroup=new THREE.Group();this.externalGroup.name='EXTERNAL_WORLD';this.scene.add(this.externalGroup);
    this.chunkGroup=new THREE.Group();this.chunkGroup.name='STREAMED_CHUNKS';this.externalGroup.add(this.chunkGroup);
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
    group.add(door);group.position.set(building.x,0,building.z);return group;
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
    this.updateEnvironment();if(now-this.lastChunkUpdate>260){this.updateChunks(this.camera.position,QUALITY[this.quality].radius,5);this.lastChunkUpdate=now;}
  }
  render(){
    this.renderer.render(this.scene,this.camera);this.frames++;
    const now=performance.now();if(now-this.fpsTime>=1000){this.fps=Math.round(this.frames*1000/(now-this.fpsTime));this.frames=0;this.fpsTime=now;}
    if(!this.firstFrame){this.firstFrame=true;this.bus.emit('render:first-frame',{});}
  }
  resize(){const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  getStats(){return{fps:this.fps,chunks:this.loaded.size,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,quality:this.quality.toUpperCase()};}
  dispose(){removeEventListener('resize',this._onResize);for(const key of[...this.loaded.keys()])this.unloadChunk(key);for(const geometry of Object.values(this.shared))geometry.dispose();for(const material of this.materials.values())material.dispose();this.renderer.dispose();}
}

export function createMatrixRenderer(options){return new MatrixRenderer(options);}
