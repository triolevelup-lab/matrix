// input.js · MATRIX 0.3.0-modular · schema 3
import*as THREE from'three';
import{CITY_HALF,DISTRICT_SIZE,EYE_H,LOOK_SENSITIVITY,clamp}from'./core.js';

export class ObserverControls{
  constructor({camera,canvas,collision,bus}){
    this.camera=camera;this.canvas=canvas;this.collision=collision;this.bus=bus;
    this.yaw=camera.rotation.y;this.pitch=camera.rotation.x;this.lookDeltaX=0;this.lookDeltaY=0;this.sensitivity=LOOK_SENSITIVITY;
    this.horizontalSpeed=24;this.verticalSpeed=20;this.speedMultiplier=1;this.moveX=0;this.moveY=0;this.vertical=0;this.keys=new Set();
    this.joystickPointer=null;this.joystickOrigin={x:0,y:0};this.lookPointers=new Map();this.primaryLook=null;this.pinchDistance=0;this.enabled=true;this.interiorMode=null;
    this._forward=new THREE.Vector3();this._right=new THREE.Vector3();this._movement=new THREE.Vector3();this._from=new THREE.Vector3();
    this._bind();
  }
  _bind(){
    const joystick=document.getElementById('joystick'),stick=document.getElementById('stick');this.joystick=joystick;this.stick=stick;
    joystick.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.joystickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);const r=joystick.getBoundingClientRect();this.joystickOrigin={x:r.left+r.width/2,y:r.top+r.height/2,radius:r.width*.36};this._updateJoystick(e);});
    joystick.addEventListener('pointermove',e=>{if(e.pointerId===this.joystickPointer)this._updateJoystick(e);});
    const endJoystick=e=>{if(e.pointerId!==this.joystickPointer)return;this.joystickPointer=null;this.moveX=0;this.moveY=0;stick.style.transform='translate(0px,0px)';};joystick.addEventListener('pointerup',endJoystick);joystick.addEventListener('pointercancel',endJoystick);
    this.canvas.addEventListener('pointerdown',e=>{if(!this.enabled)return;this.canvas.setPointerCapture(e.pointerId);this.lookPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.primaryLook===null)this.primaryLook=e.pointerId;this._refreshPinch();});
    this.canvas.addEventListener('pointermove',e=>this._lookMove(e));
    const endLook=e=>{this.lookPointers.delete(e.pointerId);if(this.primaryLook===e.pointerId)this.primaryLook=this.lookPointers.size?[...this.lookPointers.keys()][0]:null;this._refreshPinch();};this.canvas.addEventListener('pointerup',endLook);this.canvas.addEventListener('pointercancel',endLook);
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.camera.fov=clamp(this.camera.fov+Math.sign(e.deltaY)*3,35,82);this.camera.updateProjectionMatrix();},{passive:false});
    addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();this.keys.add(e.code);}});
    addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat){e.preventDefault();this.bus.emit('input:interact',{source:'keyboard'});}});
    const FLOOR_KEYS={PageUp:1,PageDown:-1,NumpadAdd:1,NumpadSubtract:-1,Equal:1,Minus:-1};
    addEventListener('keydown',e=>{const delta=FLOOR_KEYS[e.code];if(delta&&!e.repeat){e.preventDefault();this.bus.emit('input:floor',{delta,source:'keyboard'});}});
    addEventListener('keyup',e=>this.keys.delete(e.code));
    const verticalButton=(id,direction)=>{const el=document.getElementById(id);const begin=e=>{e.preventDefault();e.stopPropagation();el.setPointerCapture(e.pointerId);this.vertical=direction;};const end=e=>{e.preventDefault();if(this.vertical===direction)this.vertical=0;};el.addEventListener('pointerdown',begin);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);};verticalButton('up',1);verticalButton('down',-1);
    document.querySelectorAll('[data-speed]').forEach(button=>button.addEventListener('click',()=>{this.setSpeedMultiplier(Number(button.dataset.speed));document.querySelectorAll('[data-speed]').forEach(b=>b.classList.toggle('active',b===button));}));
  }
  _updateJoystick(e){const dx=e.clientX-this.joystickOrigin.x,dy=e.clientY-this.joystickOrigin.y,r=this.joystickOrigin.radius,len=Math.hypot(dx,dy),scale=len>r?r/len:1,x=dx*scale,y=dy*scale;this.moveX=clamp(x/r,-1,1);this.moveY=clamp(-y/r,-1,1);this.stick.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';}
  _refreshPinch(){if(this.lookPointers.size===2){const[a,b]=[...this.lookPointers.values()];this.pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);}else this.pinchDistance=0;}
  _lookMove(e){
    const previous=this.lookPointers.get(e.pointerId);if(!previous)return;const current={x:e.clientX,y:e.clientY};this.lookPointers.set(e.pointerId,current);
    if(this.lookPointers.size===2){const[a,b]=[...this.lookPointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);if(this.pinchDistance>0){this.camera.fov=clamp(this.camera.fov+(this.pinchDistance-distance)*.06,35,82);this.camera.updateProjectionMatrix();}this.pinchDistance=distance;return;}
    if(e.pointerId===this.primaryLook){this.lookDeltaX+=current.x-previous.x;this.lookDeltaY+=current.y-previous.y;}
  }
  setSensitivity(value){this.sensitivity=clamp(Number(value)||LOOK_SENSITIVITY,.0001,.1);}
  setSpeedMultiplier(value){this.speedMultiplier=clamp(Number(value)||1,.25,4);this.bus.emit('input:speed',{value:this.speedMultiplier});}
  getPose(){const p=this.camera.position;return{x:p.x,y:p.y,z:p.z,yaw:this.yaw,pitch:this.pitch,fov:this.camera.fov};}
  setPose(pose){
    if(!pose)return;this.camera.position.set(pose.x,pose.y,pose.z);this.yaw=pose.yaw??this.yaw;this.pitch=pose.pitch??this.pitch;this.lookDeltaX=0;this.lookDeltaY=0;this.camera.rotation.set(this.pitch,this.yaw,0);
    if(Number.isFinite(pose.fov)&&pose.fov!==this.camera.fov){this.camera.fov=pose.fov;this.camera.updateProjectionMatrix();}
  }
  setInteriorMode(limits){this.interiorMode={speed:4.2,verticalSpeed:1.6,minY:.9,maxY:2,...limits};}
  clearInteriorMode(){this.interiorMode=null;}
  teleportDistrict(gx,gz){const x=-CITY_HALF+gx*DISTRICT_SIZE+DISTRICT_SIZE/2,z=-CITY_HALF+gz*DISTRICT_SIZE+DISTRICT_SIZE/2;this.camera.position.set(x,45,z+110);this.yaw=0;this.pitch=-.2;this.camera.rotation.set(this.pitch,this.yaw,0);this.bus.emit('observer:teleport',{gx,gz,x,z});}
  update(dt){
    if(!this.enabled)return;
    this.yaw-=this.lookDeltaX*this.sensitivity;this.pitch-=this.lookDeltaY*this.sensitivity;this.lookDeltaX=0;this.lookDeltaY=0;this.pitch=clamp(this.pitch,-Math.PI*.48,Math.PI*.48);this.camera.rotation.set(this.pitch,this.yaw,0);
    let x=this.moveX+(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0),y=this.moveY+(this.keys.has('KeyW')?1:0)-(this.keys.has('KeyS')?1:0),vertical=this.vertical+(this.keys.has('KeyE')?1:0)-(this.keys.has('KeyQ')?1:0);
    const len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}
    const interior=this.interiorMode,boost=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')?2:1,speed=(interior?interior.speed:this.horizontalSpeed)*this.speedMultiplier*boost;
    this._forward.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw));this._right.set(Math.cos(this.yaw),0,-Math.sin(this.yaw));
    this._movement.set(0,0,0).addScaledVector(this._right,x*speed*dt).addScaledVector(this._forward,y*speed*dt);this._movement.y=vertical*(interior?interior.verticalSpeed:this.verticalSpeed)*this.speedMultiplier*dt;
    if(this._movement.lengthSq()>0){this._from.copy(this.camera.position);const target=this.camera.position.clone().add(this._movement),resolved=this.collision.resolve(this._from,target);this.camera.position.copy(resolved);if(interior)this.camera.position.y=clamp(this.camera.position.y,interior.minY,interior.maxY);}
  }
}

export function createObserverControls(options){return new ObserverControls(options);}
