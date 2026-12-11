// ui.js · MATRIX 0.3.0-modular · schema 3
import{CITY_HALF,CITY_SIZE,DISTRICT_GRID,formatNumber}from'./core.js';

const ZONE_COLORS={central:'#d7b36c',coastal:'#6ec5e2',industrial:'#767a83',institutional:'#b3a1cb',highres:'#94c177',leisure:'#78d6b4',transport:'#dd8974',residential:'#5f7b8a'};
const GOTO_LABELS={house:'CASA',sobrado:'SOBRADO',apartment:'APTO',tower:'TORRE'};

export class MatrixUI{
  constructor({world,clock,renderer,controls,tests,bus,interior=null}){
    this.world=world;this.clock=clock;this.renderer=renderer;this.controls=controls;this.tests=tests;this.bus=bus;this.interior=interior;
    this.minimap=document.getElementById('minimap');this.minimapContext=this.minimap.getContext('2d');
    this.statusData=document.getElementById('status-data');this.clockElement=document.getElementById('clock');this.locationElement=document.getElementById('location');this.perfElement=document.getElementById('perf');this.testOutput=document.getElementById('test-output');this.toast=document.getElementById('toast');this.lastUpdate=0;
    this.interactButton=document.getElementById('interact');this.interiorPanel=document.getElementById('interior-panel');this.interiorTitle=document.getElementById('interior-title');this.interiorFloor=document.getElementById('interior-floor');
    this.floorUp=document.getElementById('floor-up');this.floorDown=document.getElementById('floor-down');this.exitButton=document.getElementById('interior-exit');
    this.interactKey=null;this.panelKey=null;this._testsRunning=false;
    this._bindPanels();this._bindMinimap();this._bindTests();this._bindInterior();this.drawMinimap();
  }
  _bindPanels(){document.querySelectorAll('.panel-head[data-panel]').forEach(button=>button.addEventListener('click',()=>{const panel=document.getElementById(button.dataset.panel);const isCollapsed=panel.classList.toggle('collapsed');button.querySelector('b').textContent=isCollapsed?'+':'−';}));}
  _bindMinimap(){const resolve=event=>{if(this.interior&&this.interior.active){this.showToast('Saia do edifício (F) antes de teleportar');return;}const r=this.minimap.getBoundingClientRect(),touch=event.touches?event.touches[0]:event,x=touch.clientX-r.left,y=touch.clientY-r.top,gx=Math.floor(x/r.width*DISTRICT_GRID),gz=Math.floor(y/r.height*DISTRICT_GRID);this.controls.teleportDistrict(Math.max(0,Math.min(5,gx)),Math.max(0,Math.min(5,gz)));this.showToast('Teleporte para '+('D'+String(gz*6+gx).padStart(2,'0')));};this.minimap.addEventListener('click',resolve);this.minimap.addEventListener('touchstart',e=>{e.preventDefault();resolve(e);},{passive:false});}
  _bindTests(){document.querySelectorAll('[data-test]').forEach(button=>button.addEventListener('click',async()=>{
    if(this._testsRunning)return;this._testsRunning=true;const group=button.dataset.test;this.testOutput.textContent='Executando '+group+'…';
    try{const report=await this.tests.runAsync(group);this.testOutput.textContent=this.tests.format(report);this.showToast('Testes '+group+': '+report.passed+' OK, '+report.failed+' falhas');}
    catch(error){this.testOutput.textContent='Erro ao executar '+group+': '+error.message;}
    finally{this._testsRunning=false;}
  }));}
  _bindInterior(){
    const gotoButtons=document.querySelectorAll('[data-goto]');
    if(!this.interior){gotoButtons.forEach(b=>b.hidden=true);return;}
    const stop=e=>e.stopPropagation();
    for(const el of[this.interactButton,this.floorUp,this.floorDown,this.exitButton])el.addEventListener('pointerdown',stop);
    this.interactButton.addEventListener('click',e=>{e.preventDefault();this.bus.emit('input:interact',{source:'button'});});
    this.exitButton.addEventListener('click',e=>{e.preventDefault();this.bus.emit('input:interact',{source:'button'});});
    this.floorUp.addEventListener('click',e=>{e.preventDefault();this.bus.emit('input:floor',{delta:1,source:'button'});});
    this.floorDown.addEventListener('click',e=>{e.preventDefault();this.bus.emit('input:floor',{delta:-1,source:'button'});});
    gotoButtons.forEach(button=>{
      const key=button.dataset.goto,building=this.interior.testBuildings[key];
      if(!building){button.hidden=true;return;}
      button.textContent=(key==='house'?'CASA DE TESTE · ':GOTO_LABELS[key]+' ')+building.id;button.title=building.id+' · '+building.type+' · '+building.floors+(building.floors>1?' andares':' andar');
      button.addEventListener('click',()=>{if(this.interior.active){this.showToast('Saia do edifício antes (F)');return;}this.interior.goTo(building);this.showToast('Diante da porta de '+building.id+' · F ou ENTRAR');});
    });
    const where=d=>d.buildingId+' · '+d.typeLabel.toUpperCase()+' · '+d.districtId;
    this.bus.on('interior:enter',d=>this.showToast(where(d)+' · ANDAR '+(d.floor+1)+'/'+d.floors,3000));
    this.bus.on('interior:floor',d=>this.showToast('ANDAR '+(d.floor+1)+' / '+d.floors));
    this.bus.on('interior:floor-limit',d=>this.showToast(d.floors>1?(d.floor===0?'Já está no térreo':'Último andar ('+d.floors+')'):'Edifício de um pavimento'));
    this.bus.on('interior:exit',()=>this.showToast('De volta à cidade'));
    this.bus.on('interior:denied',()=>this.showToast('Aproxime-se da porta de uma casa ou prédio residencial (até 3 m, perto do chão)'));
  }
  _updateInterior(){
    if(!this.interior)return;
    const it=this.interior,inside=it.active;
    const near=!inside&&it.candidate?it.candidate:null,interactKey=near?near.buildingId:null;
    if(interactKey!==this.interactKey){
      this.interactKey=interactKey;this.interactButton.hidden=!near;
      if(near)this.interactButton.innerHTML='ENTRAR · F<small>'+near.typeLabel.toUpperCase()+' · '+near.buildingId+' · '+near.districtId+(near.floors>1?' · '+near.floors+' ANDARES':'')+'</small>';
    }
    const d=inside?it.describe():null,panelKey=d?d.buildingId+'|'+d.floor+'|'+(d.room||''):null;
    if(panelKey!==this.panelKey){
      this.panelKey=panelKey;this.interiorPanel.hidden=!d;
      if(d){
        this.interiorTitle.textContent=d.buildingId+' · '+d.typeLabel.toUpperCase()+' · '+d.districtId;
        this.interiorFloor.textContent='ANDAR '+(d.floor+1)+' / '+d.floors+(d.room?' · '+d.room.toUpperCase():'');
        this.floorDown.disabled=d.floor<=0;this.floorUp.disabled=d.floor>=d.floors-1;
      }
    }
  }
  drawMinimap(){const ctx=this.minimapContext,size=this.minimap.width,cell=size/DISTRICT_GRID;ctx.clearRect(0,0,size,size);for(const d of this.world.districts){ctx.fillStyle=ZONE_COLORS[d.zone]||'#45566a';ctx.fillRect(d.gx*cell,d.gz*cell,cell-1,cell-1);}ctx.strokeStyle='rgba(255,255,255,.08)';for(let i=1;i<DISTRICT_GRID;i++){ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,size);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(size,i*cell);ctx.stroke();}
    const marks=this.interior?Object.values(this.interior.testBuildings).filter(Boolean):[];
    for(const b of marks){const hx=(b.x+CITY_HALF)/CITY_SIZE*size,hz=(b.z+CITY_HALF)/CITY_SIZE*size;ctx.strokeStyle='#65dfff';ctx.lineWidth=1.5;ctx.strokeRect(hx-3.5,hz-3.5,7,7);ctx.fillStyle='rgba(101,223,255,.55)';ctx.fillRect(hx-1.5,hz-1.5,3,3);}
    this._cachedMinimap=ctx.getImageData(0,0,size,size);}
  renderMinimapCamera(){if(!this._cachedMinimap)return;const ctx=this.minimapContext,size=this.minimap.width;ctx.putImageData(this._cachedMinimap,0,0);const px=(this.renderer.camera.position.x+CITY_HALF)/CITY_SIZE*size,pz=(this.renderer.camera.position.z+CITY_HALF)/CITY_SIZE*size;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,pz,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#65dfff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px,pz);ctx.lineTo(px-Math.sin(this.renderer.camera.rotation.y)*10,pz-Math.cos(this.renderer.camera.rotation.y)*10);ctx.stroke();}
  update(now){this._updateInterior();if(now-this.lastUpdate<200)return;this.lastUpdate=now;const stats=this.renderer.getStats(),it=this.interior,d=it&&it.active?it.describe():null;const district=this.world.query.getDistrictAt(this.renderer.camera.position.x,this.renderer.camera.position.z);
    this.clockElement.textContent=this.clock.format();
    this.locationElement.textContent=d?d.buildingId+' · ANDAR '+(d.floor+1)+(d.room?' · '+d.room.toUpperCase():''):district?district.id+' · '+district.label:'FORA DO MAPA';
    const near=it&&!d&&it.candidate?it.candidate.buildingId+' · '+it.candidate.typeLabel:'—';
    this.statusData.innerHTML='<dt>Semente</dt><dd>'+this.world.seed+'</dd><dt>Bairros</dt><dd>'+formatNumber(this.world.stats.districts)+'</dd><dt>Edifícios</dt><dd>'+formatNumber(this.world.stats.buildings)+'</dd><dt>Árvores</dt><dd>'+formatNumber(this.world.stats.trees)+'</dd><dt>Chunks ativos</dt><dd>'+stats.chunks+' / '+(DISTRICT_GRID*DISTRICT_GRID*4)+'</dd><dt>FPS</dt><dd>'+stats.fps+'</dd><dt>Qualidade</dt><dd>'+stats.quality+'</dd><dt>Ambiente</dt><dd>'+(d?'INTERIOR · '+it.current.modelId:'EXTERIOR')+'</dd>'+(d?'<dt>Andar</dt><dd>'+(d.floor+1)+' / '+d.floors+'</dd><dt>Caixas no andar</dt><dd>'+(stats.interior?stats.interior.instances+' em '+stats.interior.meshes+' malhas':'—')+'</dd>':'<dt>Entrada próxima</dt><dd>'+near+'</dd>');
    this.perfElement.textContent=(d?'INTERIOR · ':'')+'FPS '+stats.fps+' · CHUNKS '+stats.chunks+' · DRAW '+stats.drawCalls+' · TRI '+formatNumber(stats.triangles);
    this.renderMinimapCamera();}
  showToast(message,ttl=2200){this.toast.textContent=message;this.toast.classList.add('show');clearTimeout(this._toastTimer);this._toastTimer=setTimeout(()=>this.toast.classList.remove('show'),ttl);}
}
