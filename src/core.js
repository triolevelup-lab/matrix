// core.js · MATRIX 0.3.0-modular · schema 3
export const APP_VERSION='MATRIX SIMULATION 0.3.0-modular';
export const SCHEMA=3;
export const CITY_SIZE=3072;
export const CITY_HALF=CITY_SIZE/2;
export const DISTRICT_GRID=6;
export const DISTRICT_SIZE=512;
export const CHUNK_SIZE=64;
export const CHUNKS_SIDE=48;
export const WATER_Z=CITY_HALF-100;
export const FLOOR_H=3.1;
export const WALL_T=0.16;
export const EYE_H=1.6;
export const CAM_R=0.32;
export const DEFAULT_SEED='MATRIX-0001';
export const DEFAULT_QUALITY='med';
export const LOOK_SENSITIVITY=0.0045;
export const QUALITY={low:{radius:2,label:'LOW'},med:{radius:3,label:'MED'},high:{radius:4,label:'HIGH'}};
export const DB_NAME='matrix_simulation_030';
export const DB_STORE='worlds';
export const DB_ID='main';

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const mod=(n,m)=>((n%m)+m)%m;
export const sleepFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
export const distance2D=(ax,az,bx,bz)=>Math.hypot(bx-ax,bz-az);
export const chunkKey=(cx,cz)=>cx+','+cz;
export const worldToChunk=(v)=>clamp(Math.floor((v+CITY_HALF)/CHUNK_SIZE),0,CHUNKS_SIDE-1);
export const districtId=(gx,gz)=>'D'+String(gz*DISTRICT_GRID+gx).padStart(2,'0');
export const rectContains=(r,x,z,margin=0)=>x>=r.minX-margin&&x<=r.maxX+margin&&z>=r.minZ-margin&&z<=r.maxZ+margin;
export const rectsOverlap=(a,b,margin=0)=>!(a.maxX+margin<=b.minX||a.minX-margin>=b.maxX||a.maxZ+margin<=b.minZ||a.minZ-margin>=b.maxZ);

export function hashString(value){
  let h=2166136261>>>0;
  const s=String(value);
  for(let i=0;i<s.length;i++){
    h^=s.charCodeAt(i);
    h=Math.imul(h,16777619);
  }
  h+=h<<13;h^=h>>>7;h+=h<<3;h^=h>>>17;h+=h<<5;
  return h>>>0;
}

export function hashParts(...parts){return hashString(parts.join('|'));}

export class RNG{
  constructor(seed=DEFAULT_SEED){this.state=typeof seed==='number'?seed>>>0:hashString(seed);if(!this.state)this.state=0x6d2b79f5;}
  next(){let t=this.state+=0x6d2b79f5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
  float(min=0,max=1){return min+(max-min)*this.next();}
  int(min,max){return Math.floor(this.float(min,max+1));}
  bool(probability=.5){return this.next()<probability;}
  pick(list){return list[Math.min(list.length-1,Math.floor(this.next()*list.length))];}
  shuffle(list){const out=list.slice();for(let i=out.length-1;i>0;i--){const j=this.int(0,i);[out[i],out[j]]=[out[j],out[i]];}return out;}
}

export function makeRng(...parts){return new RNG(hashParts(...parts));}
export function stableId(prefix,...parts){return prefix+hashParts(...parts).toString(36).toUpperCase().padStart(7,'0').slice(-7);}

export class EventBus{
  constructor(){this.listeners=new Map();}
  on(type,handler){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(handler);return()=>this.off(type,handler);}
  off(type,handler){const set=this.listeners.get(type);if(set){set.delete(handler);if(!set.size)this.listeners.delete(type);}}
  emit(type,payload){const set=this.listeners.get(type);if(!set)return;for(const handler of [...set]){try{handler(payload);}catch(error){console.error('[EventBus]',type,error);}}}
  clear(){this.listeners.clear();}
}

export class MatrixClock{
  constructor(minutes=8*60,speed=6){this.minutes=minutes;this.speed=speed;}
  update(dt){this.minutes=(this.minutes+dt*this.speed)%1440;}
  get hour(){return Math.floor(this.minutes/60);}
  get minute(){return Math.floor(this.minutes%60);}
  get dayFactor(){return this.minutes/1440;}
  format(){return String(this.hour).padStart(2,'0')+':'+String(this.minute).padStart(2,'0');}
  serialize(){return{minutes:this.minutes,speed:this.speed};}
}

export function assert(condition,message){if(!condition)throw new Error(message);}

export function detectWebGL(){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:false})||canvas.getContext('webgl',{failIfMajorPerformanceCaveat:false})||canvas.getContext('experimental-webgl');
  if(!gl)throw new Error('WebGL indisponível neste navegador.');
  return gl instanceof WebGL2RenderingContext?'WebGL2':'WebGL1';
}

export function formatNumber(value){return new Intl.NumberFormat('pt-BR').format(value);}
