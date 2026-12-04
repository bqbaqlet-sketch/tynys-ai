import { bridge, cityPieces, type Solid } from "./architecture";
import { buildings, riverWidth, riverX, WALL_HEIGHT, WALL_LENGTH, zones, type Barrier, type Point } from "./model";
import { pointsOfInterest } from "./city-atlas";
import { isUrban } from "./planting-zone";

export const WORLD_EDGE = 83;
export const HERO_HEIGHT = .74;
export const FLIGHT_CEILING = 35;
export const SPAWN = { x:5.44, y:0, z:14.4, yaw:-.12 };
const radius = .20;
const extraSolids:Solid[]=[];
export const worldArchitecture = cityPieces(extraSolids);
const solids:Solid[] = [...buildings,...extraSolids];

function onBridge(x:number,z:number,margin=0) {
  return x>=bridge.start-margin&&x<=bridge.end+margin&&Math.abs(z-bridge.z)<=bridge.halfWidth+margin;
}
export function terrainHeight(x:number,z:number) {
  if(!onBridge(x,z))return 0;
  return bridge.deck;
}
export function roofHeight(x:number,z:number,barriers:readonly Barrier[]) {
  let surface=terrainHeight(x,z);
  if(!surface&&overWater(x,z,radius))surface=.38;
  for(const b of solids) {
    if(Math.abs(x-b.x)<b.w/2+radius&&Math.abs(z-b.z)<b.d/2+radius)surface=Math.max(surface,b.h+.18);
  }
  if(barriers.some(wall=>atWall(x,z,wall,radius)))surface=Math.max(surface,WALL_HEIGHT+.055);
  return surface;
}
function overWater(x:number,z:number,bodyRadius:number) {
  return Math.abs(x-riverX(z))<riverWidth(z)*.95+bodyRadius&&!onBridge(x,z,-bodyRadius);
}
function atWall(x:number,z:number,wall:Barrier,bodyRadius:number) {
  if(wall.kind!=="wall")return false;
  const dx=x-wall.x,dz=z-wall.z;
  if(Math.abs(dx)>WALL_LENGTH||Math.abs(dz)>WALL_LENGTH)return false;
  const c=Math.cos(wall.angle),s=Math.sin(wall.angle);
  return Math.abs(dx*c+dz*s)<WALL_LENGTH/2+bodyRadius&&Math.abs(-dx*s+dz*c)<.24+bodyRadius;
}
export function isBlocked(x:number,y:number,z:number,barriers:readonly Barrier[],bodyRadius=radius) {
  if(Math.abs(x)>WORLD_EDGE||Math.abs(z)>WORLD_EDGE)return true;
  if(y<.35&&overWater(x,z,bodyRadius))return true;
  if(x>bridge.start+.25&&x<bridge.end-.25&&Math.abs(Math.abs(z-bridge.z)-bridge.halfWidth)<bodyRadius+.055&&y>=bridge.deck-.08&&y<bridge.deck+.55)return true;
  for(const b of solids) {
    if(y>b.h+.15)continue;
    if(Math.abs(x-b.x)<b.w/2+bodyRadius&&Math.abs(z-b.z)<b.d/2+bodyRadius)return true;
  }
  return y<WALL_HEIGHT+.04&&barriers.some(wall=>atWall(x,z,wall,bodyRadius));
}
export function suitableSoil(point:Point,barriers:readonly Barrier[]) {
  const {x,z}=point;
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>WORLD_EDGE-1||Math.abs(z)>WORLD_EDGE-1||isBlocked(x,0,z,barriers,.47))return false;
  if(x>32.7&&x<39&&z> -9.1&&z<2.6)return false;
  const streetX=[[-17.4,1.08],[5.45,1.64],[28.5,1.08],[42,1.08],[-50,1.03],[-64,1.03]];
  const streetZ=[[-31.4,1.02],[-10.5,1.53],[10.35,1.02],[31.4,1.02],[45,1.02],[-44,1.02]];
  return !streetX.some(([line,w])=>Math.abs(x-line)<w)&&!streetZ.some(([line,w])=>Math.abs(z-line)<w);
}

export const destinations = [
  ...pointsOfInterest.filter(p=>p.id!=="museum").map(p=>({label:p.name,x:p.x,z:p.z,radius:8})),
  {label:"Сол жағалау",x:5.45,z:0,radius:13},
  {label:"Сырдария жағалауы",x:-23.6,z:16,radius:8.5},
  {label:"Қала тарихы музейі",x:-19.3,z:10.6,radius:5.7},
  {label:"Сырдария көпірі",x:(bridge.start+bridge.end)/2,z:bridge.z,radius:8.8},
  {label:"Спорт алаңы",x:35.8,z:-3.3,radius:7.7},
] as const;

export function locationLabel(x:number,z:number) {
  if(!isUrban({x,z}))return "Қала сыртындағы алқап";
  let label="Қызылорда", nearest=Infinity;
  for(const spot of destinations) {
    const distance=Math.hypot(x-spot.x,z-spot.z);
    if(distance<spot.radius&&distance<nearest){nearest=distance;label=spot.label;}
  }
  if(nearest<Infinity)return label;
  if(z>-30&&z<30&&x>-16&&x<28) {
    const row=z<-10.5?0:z<10.5?1:2;
    return zones[row*2+(x<5.5?0:1)].name;
  }
  return x<riverX(z)-riverWidth(z)?"Сырдарияның оң жағалауы":"Сол жағалау";
}
