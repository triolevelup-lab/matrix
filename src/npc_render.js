// npc_render.js · MATRIX 0.3.0-modular · schema 3
// Representação visual dos indivíduos: humanoides low-poly montados com geometrias compartilhadas e
// materiais em cache por cor; proporções por sexo, compleição e fase da vida (bebê não é adulto
// reduzido); animações dirigidas pelo estado real (andar, parar, virar, sentar/descansar, conversar,
// carregar bebê); nome acima da cabeça com teste de profundidade (não aparece através de paredes).
import*as THREE from'three';
import{clamp,lerp}from'./core.js';
import{HAIR_HEX,EYE_HEX,currentHeight,phaseOf}from'./npc_person.js';

export const NPC_RENDER_CONFIG={maxDistance:260,labelDistance:170,snapDistance:8};
const SKIN_LIGHT=0xf1d0b5,SKIN_DARK=0x7a4e33;
const TAU=Math.PI*2;
const angleLerp=(a,b,t)=>{let d=((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;return a+d*t;};

export class NpcRenderer{
  constructor({renderer,population}){
    this.mr=renderer;this.population=population;this.scene=renderer.scene;this.camera=renderer.camera;
    this.group=new THREE.Group();this.group.name='NPCS';this.scene.add(this.group);
    this.geo={box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(.5,10,8),cyl:new THREE.CylinderGeometry(.5,.5,1,8),cone:new THREE.ConeGeometry(.5,1,10)};
    this.mats=new Map();this.rigs=new Map();this.time=0;this.stats={visible:0,rigs:0,labels:0,context:'exterior'};
  }
  mat(hex){if(!this.mats.has(hex))this.mats.set(hex,new THREE.MeshStandardMaterial({color:hex,roughness:.85,metalness:0}));return this.mats.get(hex);}
  _part(parent,geo,hex,sx,sy,sz,x,y,z,name){const m=new THREE.Mesh(this.geo[geo],this.mat(hex));m.scale.set(sx,sy,sz);m.position.set(x,y,z);if(name)m.name=name;parent.add(m);return m;}
  _key(p,now){const ph=phaseOf(p,now).id;return ph+'|'+p.appearance.hairStyle+'|'+p.appearance.clothing.style+'|'+Math.round(currentHeight(p,now)*20);}
  _build(p,now){
    const ap=p.appearance,ph=phaseOf(p,now).id,H=currentHeight(p,now),skin=new THREE.Color(SKIN_LIGHT).lerp(new THREE.Color(SKIN_DARK),ap.skinTone).getHex();
    const hair=HAIR_HEX[ap.hairColor]||0x3a2a1e,top=ap.clothing.top,bottom=ap.clothing.bottom,shoes=ap.clothing.shoes,F=p.sex==='F';
    const root=new THREE.Group();root.name='NPC_'+p.id;root.userData={npcId:p.id};
    const body=new THREE.Group();root.add(body);
    const rig={id:p.id,root,body,key:this._key(p,now),phase:ph,height:H,parts:{},walk:0,amp:0,label:null,labelText:'',visual:null};
    if(ph==='recem_nascido'||ph==='bebe'){
      // Bebê: corpo enrolado em manta, cabeça grande, carregado no colo (sem caminhar).
      const s=H;this._part(body,'box',0xe9e2d0,s*.42,s*.55,s*.34,0,s*.32,0,'manta');
      const head=this._part(body,'sphere',skin,s*.34,s*.34,s*.32,0,s*.74,.01,'cabeca');rig.parts.head=head;
      this._part(body,'sphere',hair,s*.3,s*.12,s*.28,0,s*.88,-.01,'cabelo');
      rig.baby=true;rig.topY=s*.95;return rig;
    }
    const child=ph==='crianca',teen=ph==='adolescente';
    const headH=H*(child?.18:teen?.14:.13),legLen=H*(child?.41:teen?.46:.47),torsoLen=H*(child?.27:.3),neck=H*.03;
    const thick=H*(child?.07:.055)*(.85+ap.build*.35),shoulderW=H*(F?.22:.25)*(.85+ap.build*.3)*(child?.95:1),hipW=H*(F?.21:.18)*(.9+ap.build*.2);
    const hipY=legLen+H*.02,shoulderY=hipY+torsoLen*.95,headY=hipY+torsoLen+neck+headH/2,armLen=H*(child?.34:.37);
    // Pernas (pivô no quadril), com pé à frente.
    const legColor=ap.clothing.style==='bermuda'||ap.clothing.style==='vestido'?skin:bottom;
    for(const side of[-1,1]){
      const pivot=new THREE.Group();pivot.position.set(side*hipW*.28,hipY,0);body.add(pivot);
      if(ap.clothing.style==='bermuda'){this._part(pivot,'box',bottom,thick,legLen*.45,thick,0,-legLen*.225,0);this._part(pivot,'box',skin,thick*.92,legLen*.52,thick*.92,0,-legLen*.71,0);}
      else this._part(pivot,'box',legColor,thick,legLen*.97,thick,0,-legLen*.49,0);
      this._part(pivot,'box',shoes,thick*1.1,H*.03,thick*1.7,0,-legLen+H*.01,thick*.35);
      rig.parts[side<0?'legL':'legR']=pivot;
    }
    this._part(body,'box',ap.clothing.style==='vestido'?top:bottom,hipW,H*.07,H*.11,0,hipY,0,'pelve');
    if(ap.clothing.style==='vestido')this._part(body,'cone',top,hipW*1.55,legLen*.55,H*.17,0,hipY-legLen*.26,0,'saia');
    const torso=new THREE.Group();torso.position.y=hipY;body.add(torso);rig.parts.torso=torso;
    this._part(torso,'box',top,shoulderW,torsoLen,H*(F?.115:.125),0,torsoLen/2,0,'tronco');
    if(F&&!child)this._part(torso,'box',top,shoulderW*.85,torsoLen*.22,H*.03,0,torsoLen*.68,H*.065,'busto');
    this._part(body,'cyl',skin,thick*.8,neck,thick*.8,0,hipY+torsoLen+neck/2,0,'pescoco');
    // Cabeça, olhos, cabelo e barba.
    const head=new THREE.Group();head.position.set(0,headY,0);body.add(head);rig.parts.head=head;
    const hw=headH*.78,hd=headH*.86;
    this._part(head,'sphere',skin,hw,headH,hd,0,0,0,'rosto');
    for(const side of[-1,1])this._part(head,'box',EYE_HEX[ap.eyeColor]||0x3b2a1a,hw*.12,headH*.07,.01,side*hw*.2,headH*.05,hd*.48);
    const style=ap.hairStyle;
    if(style==='cacheado')this._part(head,'sphere',hair,hw*1.3,headH*.95,hd*1.25,0,headH*.2,-hd*.05,'cabelo');
    else{
      this._part(head,'box',hair,hw*1.06,headH*(style==='raspado'?.16:.34),hd*1.06,0,headH*(style==='raspado'?.42:.36),-hd*.04,'cabelo');
      if(style==='medio')this._part(head,'box',hair,hw*1.05,headH*.62,hd*.25,0,-headH*.02,-hd*.45);
      if(style==='longo'){this._part(head,'box',hair,hw*1.08,headH*1.35,hd*.22,0,-headH*.3,-hd*.47);for(const s of[-1,1])this._part(head,'box',hair,hw*.14,headH*.9,hd*.55,s*hw*.5,-headH*.12,-hd*.15);}
      if(style==='coque')this._part(head,'sphere',hair,hw*.46,headH*.42,hd*.42,0,headH*.35,-hd*.55);
    }
    if(ap.beard&&(ph==='adulto'||ph==='idoso'))this._part(head,'box',hair,hw*.78,headH*.3,hd*.2,0,-headH*.33,hd*.38,'barba');
    // Braços (pivô no ombro): manga + antebraço + mão.
    for(const side of[-1,1]){
      const pivot=new THREE.Group();pivot.position.set(side*(shoulderW/2+thick*.45),shoulderY,0);body.add(pivot);
      this._part(pivot,'box',top,thick*.95,armLen*.42,thick*.95,0,-armLen*.21,0);
      this._part(pivot,'box',skin,thick*.8,armLen*.5,thick*.8,0,-armLen*.66,0);
      this._part(pivot,'box',skin,thick*.95,armLen*.12,thick*.7,0,-armLen*.96,0,'mao');
      rig.parts[side<0?'armL':'armR']=pivot;
    }
    rig.legLen=legLen;rig.topY=headY+headH*.6;return rig;
  }
  _label(rig,p,text){
    if(rig.labelText===text&&rig.label)return;
    if(rig.label){rig.label.material.map.dispose();rig.label.material.dispose();rig.root.remove(rig.label);rig.label=null;}
    const lines=text.split('\n'),canvas=document.createElement('canvas'),speech=lines.length>1;
    canvas.width=512;canvas.height=speech?168:72;const g=canvas.getContext('2d');
    g.fillStyle='rgba(4,14,20,.78)';g.strokeStyle=p.sex==='F'?'rgba(255,150,190,.85)':'rgba(101,223,255,.85)';g.lineWidth=3;
    const r=14,w=canvas.width-6,h=canvas.height-6;g.beginPath();g.moveTo(3+r,3);g.arcTo(3+w,3,3+w,3+h,r);g.arcTo(3+w,3+h,3,3+h,r);g.arcTo(3,3+h,3,3,r);g.arcTo(3,3,3+w,3,r);g.closePath();g.fill();g.stroke();
    g.textAlign='center';g.fillStyle='#ffffff';g.font='bold 40px ui-monospace,Menlo,Consolas,monospace';g.fillText(lines[0],canvas.width/2,50);
    if(speech){g.font='28px ui-sans-serif,system-ui,sans-serif';g.fillStyle='#d8f3ff';lines.slice(1,3).forEach((l,i)=>g.fillText(l,canvas.width/2,96+i*36));}
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false}));
    sprite.center.set(.5,0);sprite.renderOrder=10;sprite.userData={aspect:canvas.width/canvas.height};sprite.name='LABEL_'+p.id;
    rig.root.add(sprite);rig.label=sprite;rig.labelText=text;
  }
  _dispose(rig){if(rig.label){rig.label.material.map.dispose();rig.label.material.dispose();}this.group.remove(rig.root);rig.root.clear();}
  _context(){const it=this.mr.interior&&this.mr.interior.plan;return it?{inside:true,buildingId:it.buildingId,floor:it.floor}:{inside:false};}
  isVisible(p,ctx=this._context()){
    const l=p.location;
    if(ctx.inside)return l.mode==='inside'&&l.buildingId===ctx.buildingId&&l.floor===ctx.floor;
    if(l.mode!=='outside')return false;
    const c=this.camera.position;return Math.hypot(l.x-c.x,l.z-c.z)<=NPC_RENDER_CONFIG.maxDistance;
  }
  update(dt){
    this.time+=dt;const pop=this.population,now=pop.now,ctx=this._context(),seen=new Set(),cam=this.camera.position;let visible=0,labels=0;
    this._carriers=new Set();for(const o of pop.people.values())if(o.location.carriedBy)this._carriers.add(o.location.carriedBy);
    for(const p of pop.people.values()){
      if(!this.isVisible(p,ctx))continue;seen.add(p.id);visible++;
      let rig=this.rigs.get(p.id);const key=this._key(p,now);
      if(rig&&rig.key!==key){this._dispose(rig);rig=null;}
      if(!rig){rig=this._build(p,now);this.rigs.set(p.id,rig);this.group.add(rig.root);rig.visual=null;}
      const l=p.location,target={x:l.x,y:l.y+(rig.baby?(this.population.get(l.carriedBy)?currentHeight(this.population.get(l.carriedBy),now)*.48:1):0),z:l.z};
      if(!rig.visual||Math.hypot(target.x-rig.visual.x,target.z-rig.visual.z)>NPC_RENDER_CONFIG.snapDistance||Math.abs(target.y-rig.visual.y)>1)rig.visual={...target};
      const k=Math.min(1,dt*14),px=rig.visual.x,pz=rig.visual.z;
      rig.visual.x=lerp(rig.visual.x,target.x,k);rig.visual.z=lerp(rig.visual.z,target.z,k);rig.visual.y=lerp(rig.visual.y,target.y,k);
      const moved=Math.hypot(rig.visual.x-px,rig.visual.z-pz);
      rig.root.position.set(rig.visual.x,rig.visual.y,rig.visual.z);rig.root.rotation.y=angleLerp(rig.root.rotation.y,p.heading||0,Math.min(1,dt*8));
      this._animate(rig,p,dt,moved,now);
      const dist=Math.hypot(cam.x-rig.visual.x,cam.y-rig.visual.y,cam.z-rig.visual.z);
      if(dist<=NPC_RENDER_CONFIG.labelDistance){
        const speaking=p.speech&&now>=p.speech.from&&now<p.speech.until;
        this._label(rig,p,p.name+(speaking?'\n'+wrap(p.speech.text,34).join('\n'):''));
        const hgt=clamp(dist*.03,.28,2.4)*(speaking?1.9:1);rig.label.scale.set(hgt*rig.label.userData.aspect,hgt,1);rig.label.position.set(0,rig.topY+.12,0);rig.label.visible=true;labels++;
      }else if(rig.label)rig.label.visible=false;
    }
    for(const[id,rig]of this.rigs)if(!seen.has(id)){this._dispose(rig);this.rigs.delete(id);}
    this.stats={visible,rigs:this.rigs.size,labels,context:ctx.inside?'interior '+ctx.buildingId+' andar '+(ctx.floor+1):'exterior'};
  }
  _animate(rig,p,dt,moved,now){
    const P=rig.parts,a=p.action,t=this.time;
    if(rig.baby){if(P.head)P.head.rotation.y=Math.sin(t*.7+p.id.length)*.25;return;}
    const walking=moved>.002,resting=a&&a.type==='rest'&&a.phase==='resting',talking=a&&a.type==='converse',speaking=p.speech&&now>=p.speech.from&&now<p.speech.until;
    const carrying=this._carriers.has(p.id);
    rig.amp=lerp(rig.amp,walking?.55:0,Math.min(1,dt*6));
    if(walking)rig.walk+=moved/(rig.legLen*1.25)*Math.PI;
    const swing=Math.sin(rig.walk)*rig.amp;
    rig.body.position.y=lerp(rig.body.position.y,resting?-rig.legLen*.48:Math.abs(Math.sin(rig.walk))*rig.amp*.04,Math.min(1,dt*6));
    const legX=resting?-1.45:swing;P.legL.rotation.x=lerp(P.legL.rotation.x,legX,Math.min(1,dt*10));P.legR.rotation.x=lerp(P.legR.rotation.x,resting?-1.45:-swing,Math.min(1,dt*10));
    let armL=-swing*.75,armR=swing*.75,armRz=0;
    if(carrying){armL=-.85;armR=-.85;}
    else if(speaking){armR=-.55+Math.sin(t*4)*.25;armRz=-.15;}
    else if(resting){armL=-.35;armR=-.35;}
    P.armL.rotation.x=lerp(P.armL.rotation.x,armL,Math.min(1,dt*8));P.armR.rotation.x=lerp(P.armR.rotation.x,armR,Math.min(1,dt*8));P.armR.rotation.z=lerp(P.armR.rotation.z,armRz,Math.min(1,dt*8));
    P.torso.scale.y=1+Math.sin(t*2.2+rig.root.id)*.012;
    const lookAround=a&&a.phase==='look'?Math.sin(t*.6)*.45:0;
    P.head.rotation.x=speaking?Math.sin(t*7)*.08:talking?.05:0;P.head.rotation.z=talking&&!speaking?.07:0;P.head.rotation.y=lerp(P.head.rotation.y,lookAround,Math.min(1,dt*3));
  }
  // Para a interface: posição visual atual de um indivíduo (ou a lógica, se não estiver visível).
  positionOf(p){const rig=this.rigs.get(p.id);return rig&&rig.visual?{...rig.visual}:{x:p.location.x,y:p.location.y,z:p.location.z};}
  dispose(){for(const rig of this.rigs.values())this._dispose(rig);this.rigs.clear();this.scene.remove(this.group);for(const g of Object.values(this.geo))g.dispose();for(const m of this.mats.values())m.dispose();}
}
function wrap(text,width){const words=String(text).split(' '),out=[];let line='';for(const w of words){if((line+' '+w).trim().length>width){if(line)out.push(line);line=w;}else line=(line+' '+w).trim();}if(line)out.push(line);if(out.length>2){out.length=2;out[1]=out[1].slice(0,width-1)+'…';}return out;}
