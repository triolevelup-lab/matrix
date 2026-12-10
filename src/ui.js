// ui.js · MATRIX 0.3.0-modular · schema 3
import{CITY_HALF,CITY_SIZE,DISTRICT_SIZE,DISTRICT_GRID,formatNumber}from'./core.js';

const ZONE_COLORS={central:'#d7b36c',coastal:'#6ec5e2',industrial:'#767a83',institutional:'#b3a1cb',highres:'#94c177',leisure:'#78d6b4',transport:'#dd8974',residential:'#5f7b8a'};

export class MatrixUI{
  constructor({world,clock,renderer,controls,tests,bus}){
    this.world=world;this.clock=clock;this.renderer=renderer;this.controls=controls;this.tests=tests;this.bus=bus;
    this.minimap=document.getElementById('minimap');this.minimapContext=this.minimap.getContext('2d');
    this.statusData=document.getElementById('status-data');this.clockElement=document.getElementById('clock');this.locationElement=document.getElementById('location');this.perfElement=document.getElementById('perf');this.testOutput=document.getElementById('test-output');this.toast=document.getElementById('toast');this.lastUpdate=0;
    this._bindPanels();this._bindMinimap();this._bindTests();this.drawMinimap();
  }
  _bindPanels(){document.querySelectorAll('.panel-head[data-panel]').forEach(button=>button.addEventListener('click',()=>{const panel=document.getElementById(button.dataset.panel);const isCollapsed=panel.classList.toggle('collapsed');button.querySelector('b').textContent=isCollapsed?'+':'−';}));}
  _bindMinimap(){const resolve=event=>{const r=this.minimap.getBoundingClientRect(),touch=event.touches?event.touches[0]:event,x=touch.clientX-r.left,y=touch.clientY-r.top,gx=Math.floor(x/r.width*DISTRICT_GRID),gz=Math.floor(y/r.height*DISTRICT_GRID);this.controls.teleportDistrict(Math.max(0,Math.min(5,gx)),Math.max(0,Math.min(5,gz)));this.showToast('Teleporte para '+('D'+String(gz*6+gx).padStart(2,'0')));};this.minimap.addEventListener('click',resolve);this.minimap.addEventListener('touchstart',e=>{e.preventDefault();resolve(e);},{passive:false});}
  _bindTests(){document.querySelectorAll('[data-test]').forEach(button=>button.addEventListener('click',()=>{const report=this.tests.run(button.dataset.test);this.testOutput.textContent=this.tests.format(report);this.showToast('Testes '+button.dataset.test+': '+report.passed+' OK, '+report.failed+' falhas');}));}
  drawMinimap(){const ctx=this.minimapContext,size=this.minimap.width,cell=size/DISTRICT_GRID;ctx.clearRect(0,0,size,size);for(const d of this.world.districts){ctx.fillStyle=ZONE_COLORS[d.zone]||'#45566a';ctx.fillRect(d.gx*cell,d.gz*cell,cell-1,cell-1);}ctx.strokeStyle='rgba(255,255,255,.08)';for(let i=1;i<DISTRICT_GRID;i++){ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,size);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(size,i*cell);ctx.stroke();}this._cachedMinimap=ctx.getImageData(0,0,size,size);}
  renderMinimapCamera(){if(!this._cachedMinimap)return;const ctx=this.minimapContext,size=this.minimap.width;ctx.putImageData(this._cachedMinimap,0,0);const px=(this.renderer.camera.position.x+CITY_HALF)/CITY_SIZE*size,pz=(this.renderer.camera.position.z+CITY_HALF)/CITY_SIZE*size;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,pz,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#65dfff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px,pz);ctx.lineTo(px-Math.sin(this.renderer.camera.rotation.y)*10,pz-Math.cos(this.renderer.camera.rotation.y)*10);ctx.stroke();}
  update(now){if(now-this.lastUpdate<200)return;this.lastUpdate=now;const stats=this.renderer.getStats(),navStats=this.world.navStats||{};const district=this.world.query.getDistrictAt(this.renderer.camera.position.x,this.renderer.camera.position.z);
    this.clockElement.textContent=this.clock.format();
    this.locationElement.textContent=district?district.id+' · '+district.label:'FORA DO MAPA';
    this.statusData.innerHTML='<dt>Semente</dt><dd>'+this.world.seed+'</dd><dt>Bairros</dt><dd>'+formatNumber(this.world.stats.districts)+'</dd><dt>Edifícios</dt><dd>'+formatNumber(this.world.stats.buildings)+'</dd><dt>Árvores</dt><dd>'+formatNumber(this.world.stats.trees)+'</dd><dt>Chunks ativos</dt><dd>'+stats.chunks+' / '+(DISTRICT_GRID*DISTRICT_GRID*4)+'</dd><dt>FPS</dt><dd>'+stats.fps+'</dd><dt>Qualidade</dt><dd>'+stats.quality+'</dd>';
    this.perfElement.textContent='FPS '+stats.fps+' · CHUNKS '+stats.chunks+' · DRAW '+stats.drawCalls+' · TRI '+formatNumber(stats.triangles);
    this.renderMinimapCamera();}
  showToast(message,ttl=2200){this.toast.textContent=message;this.toast.classList.add('show');clearTimeout(this._toastTimer);this._toastTimer=setTimeout(()=>this.toast.classList.remove('show'),ttl);}
}
