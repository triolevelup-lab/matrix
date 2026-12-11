// nav.js · MATRIX 0.3.0-modular · schema 3
import{CITY_HALF,CITY_SIZE,WATER_Z,clamp,distance2D}from'./core.js';

class MinHeap{
  constructor(){this.items=[];}
  push(node,priority){const item={node,priority};this.items.push(item);let i=this.items.length-1;while(i>0){const p=(i-1)>>1;if(this.items[p].priority<=priority)break;this.items[i]=this.items[p];i=p;this.items[i]=item;}}
  pop(){if(!this.items.length)return null;const root=this.items[0],last=this.items.pop();if(this.items.length){this.items[0]=last;let i=0;for(;;){let a=i*2+1,b=a+1,s=i;if(a<this.items.length&&this.items[a].priority<this.items[s].priority)s=a;if(b<this.items.length&&this.items[b].priority<this.items[s].priority)s=b;if(s===i)break;[this.items[i],this.items[s]]=[this.items[s],this.items[i]];i=s;}}return root.node;}
  get size(){return this.items.length;}
}

export class NavigationGraph{
  constructor(world){this.world=world;this.nodes=new Map();this.edges=new Map();this.buildingEntries=new Map();this._build();}
  addNode(node){if(!this.nodes.has(node.id)){this.nodes.set(node.id,node);this.edges.set(node.id,[]);}return this.nodes.get(node.id);}
  connect(a,b,cost,type='street',available=true){if(!this.nodes.has(a)||!this.nodes.has(b))return;const id=a+'>'+b;this.edges.get(a).push({id,from:a,to:b,cost,type,available});this.edges.get(b).push({id:b+'>'+a,from:b,to:a,cost,type,available});}
  _build(){
    const grid=Math.round(CITY_SIZE/128),maxZ=clamp(Math.floor((WATER_Z+CITY_HALF)/128),0,grid);
    for(let iz=0;iz<=maxZ;iz++)for(let ix=0;ix<=grid;ix++){
      const x=-CITY_HALF+ix*128,z=-CITY_HALF+iz*128,id='N'+ix+'_'+iz;
      this.addNode({id,kind:'intersection',x,z,ix,iz,districtX:clamp(Math.floor(ix/4),0,5),districtZ:clamp(Math.floor(iz/4),0,5)});
    }
    for(let iz=0;iz<=maxZ;iz++)for(let ix=0;ix<=grid;ix++){
      const id='N'+ix+'_'+iz;
      if(ix<grid)this.connect(id,'N'+(ix+1)+'_'+iz,128,(ix%4===0||iz%4===0)?'avenue':'local');
      if(iz<maxZ)this.connect(id,'N'+ix+'_'+(iz+1),128,(ix%4===0||iz%4===0)?'avenue':'local');
    }
    for(const building of this.world.buildings){
      const entryId='E:'+building.id;
      this.addNode({id:entryId,kind:'building-entry',buildingId:building.id,x:building.entrance.x,z:building.entrance.z});
      const nearest=this.nearestIntersection(building.entrance.x,building.entrance.z);
      if(nearest){this.connect(entryId,nearest.id,distance2D(building.entrance.x,building.entrance.z,nearest.x,nearest.z),'entrance');this.buildingEntries.set(building.id,entryId);}
    }
  }
  nearestIntersection(x,z){
    const grid=Math.round(CITY_SIZE/128),maxZ=clamp(Math.floor((WATER_Z+CITY_HALF)/128),0,grid);
    const ix=clamp(Math.round((x+CITY_HALF)/128),0,grid),iz=clamp(Math.round((z+CITY_HALF)/128),0,maxZ);
    return this.nodes.get('N'+ix+'_'+iz)||null;
  }
  resolveNode(value){
    if(!value)return null;
    if(typeof value==='string')return this.nodes.get(value)||this.nodes.get(this.buildingEntries.get(value))||null;
    if(typeof value==='object'&&value.id){return this.nodes.get(value.id)||this.nodes.get(this.buildingEntries.get(value.id))||null;}
    if(typeof value==='object'&&Number.isFinite(value.x)&&Number.isFinite(value.z))return this.nearestIntersection(value.x,value.z);
    return null;
  }
  setConnectionAvailable(edgeId,available){for(const edges of this.edges.values())for(const edge of edges)if(edge.id===edgeId)edge.available=available;}
  findPath(startValue,endValue){
    const start=this.resolveNode(startValue),goal=this.resolveNode(endValue);
    if(!start||!goal)return{found:false,reason:'Nó de origem ou destino inexistente',nodes:[],distance:Infinity,visited:0};
    if(start.id===goal.id)return{found:true,nodes:[start],distance:0,visited:1};
    const open=new MinHeap(),came=new Map(),gScore=new Map([[start.id,0]]),closed=new Set();let visited=0;
    open.push(start.id,0);
    while(open.size){
      const currentId=open.pop();if(closed.has(currentId))continue;closed.add(currentId);visited++;
      if(currentId===goal.id){
        const ids=[currentId];let cursor=currentId;while(came.has(cursor)){cursor=came.get(cursor);ids.push(cursor);}ids.reverse();
        return{found:true,nodes:ids.map(id=>this.nodes.get(id)),distance:gScore.get(currentId),visited};
      }
      for(const edge of this.edges.get(currentId)||[]){
        if(!edge.available||closed.has(edge.to))continue;
        const tentative=gScore.get(currentId)+edge.cost;
        if(tentative<(gScore.get(edge.to)??Infinity)){
          came.set(edge.to,currentId);gScore.set(edge.to,tentative);
          const node=this.nodes.get(edge.to),h=distance2D(node.x,node.z,goal.x,goal.z);
          open.push(edge.to,tentative+h);
        }
      }
    }
    return{found:false,reason:'Nenhum caminho disponível',nodes:[],distance:Infinity,visited};
  }
  stats(){let connections=0;for(const list of this.edges.values())connections+=list.length;return{nodes:this.nodes.size,connections:connections/2,buildingEntries:this.buildingEntries.size};}
}

export function createNavigation(world){return new NavigationGraph(world);}
