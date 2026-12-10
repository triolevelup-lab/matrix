// ui.js · MATRIX 0.3.0-modular · schema 3
import{CITY_HALF,CITY_SIZE,DISTRICT_SIZE,DISTRICT_GRID,formatNumber}from'./core.js';

const ZONE_COLORS={central:'#d7b36c',coastal:'#6ec5e2',industrial:'#767a83',institutional:'#b3a1cb',highres:'#94c177',leisure:'#78d6b4',transport:'#dd8974',residential:'#5f7b8a'};

export class MatrixUI{
  constructor({world,clock,renderer,controls,tests,bus,interior=null}){
    this.world=world;this.clock=clock;this.renderer=renderer;this.controls=controls;this.tests=tests;this.bus=bus;this.interior=interior;
    this.minimap=document.getElementById('minimap');this.minimapContext=this.minimap.getContext('2d');
    this.statusData=document.getElementById('status-data');this.clockElement=document.getElementById('clock');this.locationElement=document.getElementById('location');this.perfElement=document.getElementById('perf');this.testOutput=document.getElementById('test-output');this.toast=document.getElementById('toast');this.lastUpdate=0;
    this.interactButton=document.getElementById('interact');this.gotoButton=document.getElementById('goto-house');this.interactMode=null;this._testsRunning=false;
    this._bindPanels();this._bindMinimap();this._bindTests();this._bindInterior();this.drawMinimap();
  }
  _bindPanels(){document.querySelectorAll('.panel-head[data-panel]').forEach(button=>button.addEventListener('click',()=>{const panel=document.getElementById(button.dataset.panel);const isCollapsed=panel.classList.toggle('collapsed');button.querySelector('b').textContent=isCollapsed?'+':'−';}));}
  _bindMinimap(){const resolve=event=>{if(this.interior&&this.interior.active){this.showToast('Saia da casa (F) antes de teleportar');return;}const r=this.minimap.getBoundingClientRect(),touch=event.touches?event.touches[0]:event,x=touch.clientX-r.left,y=touch.clientY-r.top,gx=Math.floor(x/r.width*DISTRICT_GRID),gz=Math.floor(y/r.height*DISTRICT_GRID);this.controls.teleportDistrict(Math.max(0,Math.min(5,gx)),Math.max(0,Math.min(5,gz)));this.showToast('Teleporte para '+('D'+String(gz*6+gx).padStart(2,'0')));};this.minimap.addEventListener('click',resolve);this.minimap.addEventListener('touchstart',e=>{e.preventDefault();resolve(e);},{passive:false});}
  _bindTests(){document.querySelectorAll('[data-test]').forEach(button=>button.addEventListener('click',async()=>{
    if(this._testsRunning)return;this._testsRunning=true;const group=button.dataset.test;this.testOutput.textContent='Executando '+group+'…';
    try{const report=await this.tests.runAsync(group);this.testOutput.textContent=this.tests.format(report);this.showToast('Testes '+group+': '+report.passed+' OK, '+report.failed+' falhas');}
    catch(error){this.testOutput.textContent='Erro ao executar '+group+': '+error.message;}
    finally{this._testsRunning=false;}
  }));}
  _bindInterior(){
    if(!this.interior||!this.interior.plan){if(this.gotoButton)this.gotoButton.hidden=true;return;}
    const id=this.interior.testHouseId;
    this.interactButton.addEventListener('pointerdown',e=>e.stopPropagation());
    this.interactButton.addEventListener('click',e=>{e.preventDefault();this.bus.emit('input:interact',{source:'button'});});
    this.gotoButton.textContent='IR À CASA DE TESTE · '+id;
    this.gotoButton.addEventListener('click',()=>{if(this.interior.active){this.showToast('Você já está dentro da casa de teste');return;}this.interior.goToEntrance();this.showToast('Diante da porta de '+id+' · F ou ENTRAR');});
    this.bus.on('interior:enter',e=>this.showToast('Dentro de '+e.buildingId+' · cidade suspensa · F para sair',3000));
    this.bus.on('interior:exit',()=>this.showToast('De volta à cidade'));
    this.bus.on('interior:denied',()=>this.showToast('Aproxime-se da porta da casa de teste '+id+' (até 3 m, perto do chão)'));
  }
  _updateInteract(){
    if(!this.interior||!this.interactButton)return;
    const mode=this.interior.active?'exit':this.interior.nearEntrance?'enter':null;
    if(mode===this.interactMode)return;this.interactMode=mode;
    this.interactButton.hidden=!mode;this.interactButton.classList.toggle('exit',mode==='exit');
    this.interactButton.textContent=mode==='exit'?'SAIR DA CASA · F':'ENTRAR NA CASA · F';
  }
  drawMinimap(){const ctx=this.minimapContext,size=this.minimap.width,cell=size/DISTRICT_GRID;ctx.clearRect(0,0,size,size);for(const d of this.world.districts){ctx.fillStyle=ZONE_COLORS[d.zone]||'#45566a';ctx.fillRect(d.gx*cell,d.gz*cell,cell-1,cell-1);}ctx.strokeStyle='rgba(255,255,255,.08)';for(let i=1;i<DISTRICT_GRID;i++){ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,size);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(size,i*cell);ctx.stroke();}
    const house=this.interior&&this.interior.building;if(house){const hx=(house.x+CITY_HALF)/CITY_SIZE*size,hz=(house.z+CITY_HALF)/CITY_SIZE*size;ctx.strokeStyle='#65dfff';ctx.lineWidth=1.5;ctx.strokeRect(hx-3.5,hz-3.5,7,7);ctx.fillStyle='rgba(101,223,255,.55)';ctx.fillRect(hx-1.5,hz-1.5,3,3);}
    this._cachedMinimap=ctx.getImageData(0,0,size,size);}
  renderMinimapCamera(){if(!this._cachedMinimap)return;const ctx=this.minimapContext,size=this.minimap.width;ctx.putImageData(this._cachedMinimap,0,0);const px=(this.renderer.camera.position.x+CITY_HALF)/CITY_SIZE*size,pz=(this.renderer.camera.position.z+CITY_HALF)/CITY_SIZE*size;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,pz,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#65dfff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px,pz);ctx.lineTo(px-Math.sin(this.renderer.camera.rotation.y)*10,pz-Math.cos(this.renderer.camera.rotation.y)*10);ctx.stroke();}
  update(now){this._updateInteract();if(now-this.lastUpdate<200)return;this.lastUpdate=now;const stats=this.renderer.getStats(),inside=!!(this.interior&&this.interior.active);const district=this.world.query.getDistrictAt(this.renderer.camera.position.x,this.renderer.camera.position.z);
    this.clockElement.textContent=this.clock.format();
    if(inside){const room=this.interior.currentRoom();this.locationElement.textContent=this.interior.testHouseId+' · '+(room?room.name.toUpperCase():'INTERIOR');}
    else this.locationElement.textContent=district?district.id+' · '+district.label:'FORA DO MAPA';
    const house=this.interior&&this.interior.building?this.interior.building.id+' · '+this.interior.building.districtId:'—';
    this.statusData.innerHTML='<dt>Semente</dt><dd>'+this.world.seed+'</dd><dt>Bairros</dt><dd>'+formatNumber(this.world.stats.districts)+'</dd><dt>Edifícios</dt><dd>'+formatNumber(this.world.stats.buildings)+'</dd><dt>Árvores</dt><dd>'+formatNumber(this.world.stats.trees)+'</dd><dt>Chunks ativos</dt><dd>'+stats.chunks+' / '+(DISTRICT_GRID*DISTRICT_GRID*4)+'</dd><dt>FPS</dt><dd>'+stats.fps+'</dd><dt>Qualidade</dt><dd>'+stats.quality+'</dd><dt>Ambiente</dt><dd>'+(inside?'INTERIOR':'EXTERIOR')+'</dd><dt>Casa de teste</dt><dd>'+house+'</dd>';
    this.perfElement.textContent=(inside?'INTERIOR · ':'')+'FPS '+stats.fps+' · CHUNKS '+stats.chunks+' · DRAW '+stats.drawCalls+' · TRI '+formatNumber(stats.triangles);
    this.renderMinimapCamera();}
  showToast(message,ttl=2200){this.toast.textContent=message;this.toast.classList.add('show');clearTimeout(this._toastTimer);this._toastTimer=setTimeout(()=>this.toast.classList.remove('show'),ttl);}
}
