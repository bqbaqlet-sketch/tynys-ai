import signals from "../public/geo/signals.json";
import { CITY_DEPTH, CITY_WIDTH, alignLandmarks, isOpenLandmark, projectCity, roadWidths, type CityData } from "./city-geography";

export type RoadNode={x:number;z:number;edges:RoadEdge[];signal?:Junction};
export type RoadEdge={from:RoadNode;to:RoadNode;length:number;dx:number;dz:number;kind:number;bridge:number;axis:0|1};
export type Junction={node:RoadNode;offset:number;approaches:RoadEdge[];mapped:boolean};
type Walkway={dx:number;dz:number;x:number;z:number;length:number;plaza?:boolean};
const cellSize=65;
const key=(x:number,z:number)=>`${Math.floor(x/cellSize)},${Math.floor(z/cellSize)}`;
const inside=(x:number,z:number)=>Math.abs(x)<CITY_WIDTH/2&&Math.abs(z)<CITY_DEPTH/2;
const width=(edge:RoadEdge)=>roadWidths[edge.kind];
export const laneOffset=(edge:RoadEdge)=>width(edge)*.23;
export const signalStop=(edge:RoadEdge)=>Math.min(edge.length*.8,Math.max(1.6,width(edge)*.57));

function insert<T>(grid:Map<string,T[]>,x:number,z:number,value:T){
  const id=key(x,z),items=grid.get(id);
  if(items)items.push(value);else grid.set(id,[value]);
}
function nearby<T>(grid:Map<string,T[]>,x:number,z:number,radius:number){
  const items:T[]=[];
  for(let a=Math.floor((x-radius)/cellSize);a<=Math.floor((x+radius)/cellSize);a++)for(let b=Math.floor((z-radius)/cellSize);b<=Math.floor((z+radius)/cellSize);b++){
    const cell=grid.get(`${a},${b}`);
    if(cell)items.push(...cell);
  }
  return items;
}

export function signalColor(signal:Junction,axis:0|1,time:number){
  const phase=(time+signal.offset+(axis===1?13:0))%26;
  return phase<9.5?"green":phase<11.5?"amber":"red";
}

export function buildCityTraffic(data:CityData){
  const nodes=new Map<string,RoadNode>(),physical:RoadEdge[]=[];
  const get=(x:number,z:number)=>{
    const id=`${x},${z}`;
    let existing=nodes.get(id);
    if(!existing){existing={x,z,edges:[]};nodes.set(id,existing);}
    return existing;
  };
  const make=(from:RoadNode,to:RoadNode,kind:number,bridge:number)=>{
    const rx=to.x-from.x,rz=to.z-from.z,length=Math.hypot(rx,rz);
    const edge:RoadEdge={from,to,length,dx:rx/length,dz:rz/length,kind,bridge,axis:0};
    return edge;
  };
  for(const [kind,bridge,,points] of data.roads)for(let i=2;i<points.length;i+=2){
    const ax=points[i-2],az=points[i-1],bx=points[i],bz=points[i+1];
    if(!inside(ax,az)||!inside(bx,bz)||Math.hypot(bx-ax,bz-az)<.08)continue;
    if(kind===4){physical.push(make({x:ax,z:az,edges:[]},{x:bx,z:bz,edges:[]},kind,bridge));continue;}
    if(kind>2)continue;
    const from=get(ax,az),to=get(bx,bz);
    if(from.edges.some(edge=>edge.to===to))continue;
    const edge=make(from,to,kind,bridge);
    from.edges.push(edge);to.edges.push(make(to,from,kind,bridge));physical.push(edge);
  }
  const junctionGrid=new Map<string,RoadNode[]>(),signalGrid=new Map<string,Junction[]>(),carGrid=new Map<string,RoadEdge[]>(),walkGrid=new Map<string,Walkway[]>();
  const junctions=[...nodes.values()].filter(node=>node.edges.length>=3&&node.edges.every(edge=>!edge.bridge));
  junctions.forEach(node=>insert(junctionGrid,node.x,node.z,node));
  const junctionSignals:Junction[]=[];
  function addSignal(node:RoadNode,mapped:boolean){
    if(node.signal)return;
    const major=node.edges.reduce((a,b)=>a.kind<b.kind?a:b);
    for(const outbound of node.edges){
      const approach=outbound.to.edges.find(edge=>edge.to===node)!;
      approach.axis=Math.abs(major.dx*approach.dx+major.dz*approach.dz)>=.72?0:1;
    }
    const signal={node,approaches:node.edges,offset:Math.abs(node.x*1.29+node.z*.58)%26,mapped};
    node.signal=signal;junctionSignals.push(signal);insert(signalGrid,node.x,node.z,signal);
  }
  for(const [lat,lon] of signals){
    const {x,z}=projectCity(lat,lon);
    let distance=16,closest:RoadNode|undefined;
    for(const node of nearby(junctionGrid,x,z,16)){
      const measure=Math.hypot(node.x-x,node.z-z);
      if(measure<distance){distance=measure;closest=node;}
    }
    if(closest&&!nearby(signalGrid,closest.x,closest.z,9).some(s=>Math.hypot(s.node.x-closest!.x,s.node.z-closest!.z)<7))addSignal(closest,true);
  }
  const majorJunctions=junctions.filter(n=>n.edges.length>=4&&n.edges.every(e=>e.kind<2)&&n.edges.some(a=>n.edges.some(b=>Math.abs(a.dx*b.dx+a.dz*b.dz)<.5)));
  for(const node of majorJunctions)if(!nearby(signalGrid,node.x,node.z,90).some(s=>Math.hypot(s.node.x-node.x,s.node.z-node.z)<90))addSignal(node,false);
  for(const edge of physical){
    const x=(edge.from.x+edge.to.x)*.5,z=(edge.from.z+edge.to.z)*.5;
    if(edge.kind<3&&edge.length>=10)insert(carGrid,x,z,edge);
    if(edge.bridge||edge.length<4.5)continue;
    const length=Math.min(edge.length,52);
    for(const side of edge.kind===4?[0]:[-1,1]){
      const offset=(width(edge)*.5+.44)*side;
      insert(walkGrid,x-edge.dz*offset,z+edge.dx*offset,{dx:edge.dx,dz:edge.dz,x:x-edge.dz*offset,z:z+edge.dx*offset,length});
    }
  }
  for(const place of alignLandmarks(data).places){
    const dx=Math.cos(place.angle),dz=-Math.sin(place.angle);
    const depth=isOpenLandmark(place)?place.foot[1]/2:place.foot[1]/2+5.5;
    for(const lane of isOpenLandmark(place)?[-depth+.65,depth-.65]:[depth-2,depth+2]){
      const x=place.x-dz*lane,z=place.z+dx*lane;
      insert(walkGrid,x,z,{dx,dz,x,z,length:place.foot[0]*.82,plaza:true});
    }
  }
  return {junctionSignals,
    signalsNear:(x:number,z:number,r:number)=>nearby(signalGrid,x,z,r),
    roadsNear:(x:number,z:number,r:number)=>nearby(carGrid,x,z,r),
    pathsNear:(x:number,z:number,r:number)=>nearby(walkGrid,x,z,r),
  };
}

export type CityTraffic=ReturnType<typeof buildCityTraffic>;
export type PedestrianRoute=ReturnType<CityTraffic["pathsNear"]>[number];

export function nextRoad(edge:RoadEdge,roll:number){
  const choices=edge.to.edges.filter(next=>next.to!==edge.from);
  const forward=choices.filter(next=>next.dx*edge.dx+next.dz*edge.dz>.76);
  const options=forward.length&&roll<.82?forward:choices;
  return options[Math.floor(roll*options.length)]??edge.to.edges.find(next=>next.to===edge.from)!;
}
