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
  resolve(from,to){return this.mode==='internal'?this.resolveInternal(from,to):this.resolveExternal(to);}
  getGroundHeight(x,z){return z>=WATER_Z?.05:.12;}
}
