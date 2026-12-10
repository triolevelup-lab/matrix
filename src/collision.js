// collision.js · MATRIX 0.3.0-modular · schema 3
import{CITY_HALF,WATER_Z,CAM_R,clamp,rectContains}from'./core.js';

export class CollisionWorld{
  constructor(world){this.world=world;this.mode='external';this.internal=[];}
  setMode(mode){this.mode=mode;}
  setInternalColliders(colliders=[]){this.internal=colliders.slice();}
  clearInternal(){this.internal.length=0;}
  resolveExternal(position){
    position.x=clamp(position.x,-CITY_HALF+CAM_R,CITY_HALF-CAM_R);
    position.z=clamp(position.z,-CITY_HALF+CAM_R,CITY_HALF-CAM_R);
    position.y=clamp(position.y,.8,700);
    return position;
  }
  resolveInternal(from,to){
    const candidate={x:to.x,y:to.y,z:to.z};
    for(const collider of this.internal){
      if(collider.open)continue;
      if(candidate.y<(collider.minY??0)-CAM_R||candidate.y>(collider.maxY??4)+CAM_R)continue;
      if(rectContains(collider,candidate.x,candidate.z,CAM_R)){
        const tryX={x:candidate.x,z:from.z},tryZ={x:from.x,z:candidate.z};
        if(!rectContains(collider,tryX.x,tryX.z,CAM_R))candidate.z=from.z;
        else if(!rectContains(collider,tryZ.x,tryZ.z,CAM_R))candidate.x=from.x;
        else{candidate.x=from.x;candidate.z=from.z;}
      }
    }
    return candidate;
  }
  isBlocked(point){
    for(const collider of this.internal){
      if(collider.open)continue;
      if(point.y<(collider.minY??0)-CAM_R||point.y>(collider.maxY??4)+CAM_R)continue;
      if(rectContains(collider,point.x,point.z,CAM_R))return true;
    }
    return false;
  }
  // Divide o deslocamento em passos curtos e aplica resolveInternal em cada um, para que paredes
  // finas não sejam atravessadas em quadros longos. Um passo que termine dentro de um colisor é
  // descartado, o que mantém a câmera sempre numa posição válida (nunca presa).
  resolveInternalSwept(from,to,maxStep=.12){
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/maxStep));
    const startBlocked=this.isBlocked(from);
    let current={x:from.x,y:from.y,z:from.z};
    for(let i=0;i<steps;i++){
      const next=this.resolveInternal(current,{x:current.x+dx/steps,y:current.y+dy/steps,z:current.z+dz/steps});
      if(!startBlocked&&this.isBlocked(next))continue;
      current=next;
    }
    return current;
  }
  resolve(from,to){return this.mode==='internal'?this.resolveInternalSwept(from,to):this.resolveExternal(to);}
  getGroundHeight(x,z){return z>=WATER_Z?.05:.12;}
}
