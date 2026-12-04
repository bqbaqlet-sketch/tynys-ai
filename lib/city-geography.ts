import type { Point } from "./model";
import { assetUrl } from "./deployment";

export type Ring = number[];
export type CityData = {
  roads:[kind:number, bridge:number, name:string, points:Ring][];
  rail:Ring[];
  water:Ring[][];
  streams:[kind:number, points:Ring][];
  green:Ring[][];
  buildings:[height:number, kind:number, points:Ring][];
  districts:[name:string, points:Ring][];
};

export const CITY_EXTENT={west:65.426,east:65.584,south:44.764,north:44.887};
export const CITY_WIDTH=(CITY_EXTENT.east-CITY_EXTENT.west)*23700;
export const CITY_DEPTH=(CITY_EXTENT.north-CITY_EXTENT.south)*33360;
export const WORLD_METERS_PER_UNIT=1/.3;
export const projectCity=(lat:number,lon:number):Point=>({x:(lon-65.505)*23700,z:(44.8255-lat)*33360});
export const roadWidths=[5.2,3.75,2.15,1.35,.56];

type LandmarkInfo = {id:string; name:string; short:string; address:string; lat:number; lon:number; url:string; shape:string; angle:number; foot:[number,number]};
const places:LandmarkInfo[] = [
  {id:"youth",name:"Облыстық жастар ресурстық орталығы",short:"Жастар орталығы",address:"Ғафур Мұхамеджанов көшесі, 15А",lat:44.8253426,lon:65.488846,url:"https://2gis.kz/kk/kyzylorda/gallery/firm/70000001064780396/photoId/30258560097218292?m=65.488582%2C44.825149%2F16",shape:"youth",angle:3.04,foot:[18,17]},
  {id:"culture",name:"А. Тоқмағамбетов атындағы мәдениет үйі",short:"Тоқмағамбетов мәдениет үйі",address:"Қазыбек би көшесі, 21",lat:44.841541,lon:65.490746,url:"https://2gis.kz/kyzylorda/firm/70000001062427831",shape:"culture",angle:0,foot:[14,10]},
  {id:"station",name:"Қызылорда теміржол вокзалы",short:"Теміржол вокзалы",address:"Орынбай Жанәділов көшесі, 18А",lat:44.854504,lon:65.495215,url:"https://2gis.kz/kyzylorda/firm/70000001063266677",shape:"station",angle:.6,foot:[25,8]},
  {id:"baybars",name:"Өнер орталығы",short:"Өнер орталығы",address:"Сұлтан Бейбарыс көшесі, 10А",lat:44.786478,lon:65.52332,url:"https://2gis.kz/kyzylorda/geo/70030076852297552",shape:"baybars",angle:-.6,foot:[17,13]},
  {id:"mosque",name:"Айтбай мешіті",short:"Айтбай мешіті",address:"Сәтбаев көшесі, 18",lat:44.8392889,lon:65.4935972,url:"https://kzvesti.kz/wp-content/uploads/2026/02/26-20.099.pdf#page=3",shape:"mosque",angle:0,foot:[7.4,5.8]},
  {id:"theatre",name:"Нартай Бекежанов атындағы драма театры",short:"Нартай Бекежанов театры",address:"Әйтеке би көшесі, 44А",lat:44.8427778,lon:65.5055556,url:"https://gov.kz/org/kyzylorda/press/article/details/762",shape:"theatre",angle:.15,foot:[25,16]},
  {id:"park",name:"Орталық мәдениет және демалыс саябағы",short:"Орталық саябақ",address:"Қонаев пен Қазыбек би көшелері",lat:44.845043,lon:65.490701,url:"https://www.gov.kz/org/kyzylorda-kzo/activities/327?lang=ru",shape:"park",angle:0,foot:[18,18]},
  {id:"syr-ana",name:"Сыр Ана монументі",short:"Сыр Ана",address:"Сырдария жағалауы",lat:44.782565,lon:65.512684,url:"https://tourismkaz.kz/ru/object_detail/10/204/",shape:"monument",angle:0,foot:[4.8,4.8]},
  {id:"university",name:"Қорқыт Ата атындағы Қызылорда университеті",short:"Қорқыт Ата университеті",address:"Әйтеке би көшесі, 29А",lat:44.843573,lon:65.504638,url:"https://korkyt.edu.kz/ru/matbase/2",shape:"university",angle:-.15,foot:[16,11]},
  {id:"square",name:"Қызылорданың орталық алаңы",short:"Орталық алаң",address:"Әйтеке би көшесі",lat:44.842474,lon:65.503480,url:"https://yandex.kz/maps/ru/21050/kyzylorda/geo/ortalyq_alang/1520641453/",shape:"square",angle:.1,foot:[19,15]},
  {id:"cathedral",name:"Қазан Құдайана иконасы шіркеуі",short:"Қазан шіркеуі",address:"Тоқтыбаев тұйық көшесі, 5",lat:44.842965,lon:65.487062,url:"https://sobory.ru/article/?object=24383",shape:"cathedral",angle:-.10,foot:[8.6,10.6]},
  {id:"museum",name:"Қызылорда қаласының тарихы музейі",short:"Қала тарихы музейі",address:"Сол жағалау, 5А",lat:44.8266091,lon:65.4895949,url:"https://yandex.kz/maps/ru/org/qyzylorda_qalalyq_murazhayy/47003640710/",shape:"museum",angle:3.065,foot:[17,4]},
];
export type CityLandmark=LandmarkInfo&Point&{outline?:Ring};
export const cityLandmarks:CityLandmark[]=places.map(place=>({...place,...projectCity(place.lat,place.lon)}));
export const isOpenLandmark=(place:CityLandmark)=>place.shape==="square"||place.shape==="park";
export const countrySite={...projectCity(44.804,65.452),width:37,depth:34};
export const countryDestination:CityLandmark={id:"outskirts",shape:"outskirts",name:"Қала сыртындағы көшет алқабы",short:"Көшет алқабы",address:"Қызылорданың оңтүстік-батысы",lat:44.804,lon:65.452,url:"",angle:0,foot:[37,34],...countrySite};

export function pointInRing(x:number,z:number,ring:Ring){
  let inside=false;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const a=ring[i+1],b=ring[j+1];
    if((a>z)!==(b>z)&&x<(ring[j]-ring[i])*(z-a)/(b-a)+ring[i])inside=!inside;
  }
  return inside;
}

export function boundsOf(ring:Ring){
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(let i=0;i<ring.length;i+=2){minX=Math.min(minX,ring[i]);minZ=Math.min(minZ,ring[i+1]);maxX=Math.max(maxX,ring[i]);maxZ=Math.max(maxZ,ring[i+1]);}
  return {minX,minZ,maxX,maxZ};
}

const siteAngles:Record<string,number>={youth:-1.674,culture:.475,station:-.209,baybars:1.749,mosque:-.041,theatre:.20,"syr-ana":0,university:.168,cathedral:-.318,museum:3.065};
const landmarkCache=new WeakMap<CityData,{places:CityLandmark[];replaced:Set<Ring>}>();
export function alignLandmarks(data:CityData){
  const previous=landmarkCache.get(data);if(previous)return previous;
  const replaced=new Set<Ring>();
  const places=cityLandmarks.map((place):CityLandmark=>{
    if(isOpenLandmark(place))return place;
    const outline=data.buildings.find(([, ,ring])=>pointInRing(place.x,place.z,ring))?.[2];
    if(!outline)return place;
    replaced.add(outline);
    const angle=siteAngles[place.id]??place.angle,c=Math.cos(angle),s=Math.sin(angle),local:Ring=[];
    for(let i=0;i<outline.length;i+=2)local.push(outline[i]*c-outline[i+1]*s,outline[i]*s+outline[i+1]*c);
    const b=boundsOf(local),x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;
    return {...place,x:x*c+z*s,z:-x*s+z*c,angle,foot:[b.maxX-b.minX,b.maxZ-b.minZ],outline};
  });
  const result={places,replaced};landmarkCache.set(data,result);return result;
}

const entranceDepths:Record<string,number>={youth:1.55,culture:.60,station:1.2,baybars:1.9};
export const youthCenterRoofHeight=3.48;
const landmarkSites=new WeakMap<CityLandmark,ReturnType<typeof makeLandmarkSite>>();

function makeLandmarkSite(place:CityLandmark,entranceDepth:number){
  const [width,depth]=place.foot;
  const c=Math.cos(place.angle),s=Math.sin(place.angle);
  const corners:Point[]=[];
  if(place.outline){
    for(let i=0;i<place.outline.length;i+=2){
      const x=place.outline[i]-place.x,z=place.outline[i+1]-place.z;
      corners.push({x:x*c-z*s,z:x*s+z*c});
    }
  }else{
    corners.push({x:-width/2,z:depth/2},{x:width/2,z:depth/2},{x:width/2,z:-depth/2},{x:-width/2,z:-depth/2});
  }
  const next=(i:number)=>corners[(i+1)%corners.length];
  if(corners.reduce((area,a,i)=>area+a.x*next(i).z-next(i).x*a.z,0)>0)corners.reverse();
  const facade=corners.flatMap((a,i)=>{
    const b=next(i);
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const front=dx>length*.97;
    return length>3&&(front||dz<-length*.97)?[{x:(a.x+b.x)/2,z:(a.z+b.z)/2,width:length,angle:Math.atan2(-dz,dx),front}]:[];
  });
  const front=facade.filter(wall=>wall.front).sort((a,b)=>b.width-a.width);
  const entrance=front[0]?{...front[0],depth:entranceDepth}:undefined;
  return {corners,facade,entrance};
}

export function getLandmarkSite(place:CityLandmark){
  const depth=entranceDepths[place.shape];
  if(depth===undefined)return;
  let site=landmarkSites.get(place);
  if(!site){site=makeLandmarkSite(place,depth);landmarkSites.set(place,site);}
  return site;
}

export function isCityPlantingLand({x,z}:Point){
  return Math.abs(x-countrySite.x)<=countrySite.width/2&&Math.abs(z-countrySite.z)<=countrySite.depth/2;
}

export function cityLocation(data:CityData,x:number,z:number){
  let landmark:CityLandmark|undefined,distance=55;
  for(const place of alignLandmarks(data).places){
    const d=Math.hypot(place.x-x,place.z-z);
    if(d<distance){distance=d;landmark=place;}
  }
  if(landmark)return landmark.short;
  if(Math.hypot(x-countrySite.x,z-countrySite.z)<65)return countryDestination.short;
  return data.districts.find(([,ring])=>pointInRing(x,z,ring))?.[0]??"Қызылорда";
}

let pending:Promise<CityData>|undefined;
export function loadCityData(){
  pending??=fetch(assetUrl("/geo/qyzylorda.json")).then(r=>{if(!r.ok)throw new Error("City map unavailable");return r.json() as Promise<CityData>;}).catch(error=>{pending=undefined;throw error;});
  return pending;
}

const gridSize=45;
type LocalSolid={ring:Ring;height:number};
type LocalRoad={x:number;z:number;dx:number;dz:number;width:number};
type NamedRoad=LocalRoad&{name:string};
const solidCache=new WeakMap<CityData,ReturnType<typeof indexCity>>();
const cellId=(x:number,z:number)=>Math.floor(x/gridSize)+","+Math.floor(z/gridSize);

function indexCity(data:CityData){
  const solids=new Map<string,LocalSolid[]>(),bridges=new Map<string,LocalRoad[]>(),streets=new Map<string,NamedRoad[]>(),noDig=new Map<string,LocalRoad[]>(),water=new Map<string,Ring[][]>();
  const insert=<T,>(map:Map<string,T[]>,item:T,minX:number,minZ:number,maxX:number,maxZ:number)=>{
    for(let x=Math.floor(minX/gridSize);x<=Math.floor(maxX/gridSize);x++)for(let z=Math.floor(minZ/gridSize);z<=Math.floor(maxZ/gridSize);z++){
      const key=x+","+z;
      const group=map.get(key);
      if(group)group.push(item);else map.set(key,[item]);
    }
  };
  const alignment=alignLandmarks(data);
  for(const [height,,ring] of data.buildings){
    const {minX,minZ,maxX,maxZ}=boundsOf(ring);
    if(!alignment.replaced.has(ring))insert(solids,{ring,height},minX,minZ,maxX,maxZ);
  }
  for(const p of alignment.places){
    if(isOpenLandmark(p))continue;
    const w=p.foot[0]/2,d=p.foot[1]/2,c=Math.cos(p.angle),s=Math.sin(p.angle);
    const ring=p.outline??[[-w,-d],[w,-d],[w,d],[-w,d]].flatMap(([x,z])=>[p.x+x*c+z*s,p.z-x*s+z*c]);
    const {minX,minZ,maxX,maxZ}=boundsOf(ring);
    const height=p.shape==="monument"?14:p.shape==="youth"?youthCenterRoofHeight+.04:5.5;
    insert(solids,{ring,height},minX,minZ,maxX,maxZ);
  }
  for(const rings of data.water){const {minX,minZ,maxX,maxZ}=boundsOf(rings[0]);insert(water,rings,minX,minZ,maxX,maxZ);}
  for(const [kind,bridge,name,points] of [...data.roads,...data.rail.map(line=>[-1,0,"",line] as CityData["roads"][number])]){
    for(let i=2;i<points.length;i+=2){
      const x=points[i-2],z=points[i-1],dx=points[i]-x,dz=points[i+1]-z,width=kind<0?1.05:roadWidths[kind]/2+.55;
      const item={x,z,dx,dz,width};
      const l=Math.min(x,x+dx),t=Math.min(z,z+dz),r=Math.max(x,x+dx),b=Math.max(z,z+dz);
      if(bridge)insert(bridges,item,l-width,t-width,r+width,b+width);
      if(name)insert(streets,{...item,name},l-15,t-15,r+15,b+15);
      insert(noDig,item,l-width,t-width,r+width,b+width);
    }
  }
  return {solids,bridges,streets,noDig,water};
}

function getIndex(data:CityData){
  let index=solidCache.get(data);
  if(!index){index=indexCity(data);solidCache.set(data,index);}
  return index;
}
function distanceToRoad(x:number,z:number,segment:LocalRoad){
  const {x:originX,z:originZ,dx,dz}=segment;
  const t=Math.max(0,Math.min(1,((x-originX)*dx+(z-originZ)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-originX-dx*t,z-originZ-dz*t);
}
export function nearestStreet(data:CityData,x:number,z:number){
  let name="",distance=15;
  for(const road of getIndex(data).streets.get(cellId(x,z))??[]){
    const d=distanceToRoad(x,z,road);
    if(d<distance){distance=d;name=road.name;}
  }
  return name;
}

export function citySurface(data:CityData,x:number,z:number){
  if(Math.abs(x)>CITY_WIDTH/2-4||Math.abs(z)>CITY_DEPTH/2-4)return Infinity;
  const index=getIndex(data);
  const key=cellId(x,z);
  let y=0;
  for(const {ring,height} of index.solids.get(key)??[])if(pointInRing(x,z,ring))y=Math.max(y,height+.12);
  if(y)return y;
  const overWater=(index.water.get(key)??[]).some(rings=>rings.reduce((inside,ring)=>pointInRing(x,z,ring)?!inside:inside,false));
  if(!overWater)return 0;
  for(const b of index.bridges.get(key)??[])if(distanceToRoad(x,z,b)<b.width)return 0;
  return .58;
}

export function citySoil(data:CityData,{x,z}:Point){
  const index=getIndex(data),key=cellId(x,z);
  if(citySurface(data,x,z)!==0||index.noDig.get(key)?.some(segment=>distanceToRoad(x,z,segment)<segment.width))return false;
  if(index.water.get(key)?.some(rings=>rings.reduce((inside,ring)=>pointInRing(x,z,ring)?!inside:inside,false)))return false;
  return !alignLandmarks(data).places.some(place=>{
    const dx=x-place.x,dz=z-place.z,c=Math.cos(place.angle),s=Math.sin(place.angle),side=dx*c-dz*s,front=dx*s+dz*c;
    const site=getLandmarkSite(place);
    if(site){
      const entry=site.entrance;
      if(!entry)return false;
      const x=side-entry.x,z=front-entry.z,cos=Math.cos(entry.angle),sin=Math.sin(entry.angle);
      const along=x*cos-z*sin,away=x*sin+z*cos;
      return Math.abs(along)<entry.width*.34&&away>0&&away<entry.depth;
    }
    return Math.abs(side)<place.foot[0]/2+.85&&front>0&&front<place.foot[1]/2+(isOpenLandmark(place)?0:7);
  });
}

export function landmarkSpawn(data:CityData,landmark:CityLandmark){
  const c=Math.cos(landmark.angle),s=Math.sin(landmark.angle);
  const entry=getLandmarkSite(landmark)?.entrance;
  if(entry){
    const angle=landmark.angle+entry.angle,sideX=Math.cos(angle),sideZ=-Math.sin(angle);
    const frontX=Math.sin(angle),frontZ=Math.cos(angle);
    const doorX=landmark.x+entry.x*c+entry.z*s,doorZ=landmark.z-entry.x*s+entry.z*c;
    for(const ahead of [.48,.65,1.15,1.8,2.5,3.5])for(const side of [0,.22,-.22]){
      const x=doorX+frontX*(entry.depth+ahead)+sideX*entry.width*side;
      const z=doorZ+frontZ*(entry.depth+ahead)+sideZ*entry.width*side;
      if(citySoil(data,{x,z}))return {x,y:0,z,yaw:-angle};
    }
  }
  for(const side of [1,-1])for(const step of [9,11,13,15,17,19,7,5,3]){
    const dist=(landmark.foot[1]/2+step)*side;
    const x=landmark.x+s*dist,z=landmark.z+c*dist;
    if(citySurface(data,x,z)===0)return {x,y:0,z,yaw:side===1?-landmark.angle:Math.PI-landmark.angle};
  }
  return {x:landmark.x,y:8,z:landmark.z+18,yaw:0};
}
