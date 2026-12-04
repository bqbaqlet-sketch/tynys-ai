import { aralAlignment, clamp, dustStage, shelterAt, windVector, type Barrier, type Point } from "./model";
import { combinedTreeReductionAt, treeFilters, type Sapling } from "./recovery";
import { cityWeather, stormAt, type CityWeather } from "./city-storm";
import { projectCity } from "./city-geography";

export const regionalDistricts = ["Арал","Қазалы","Қармақшы","Жалағаш","Сырдария","Шиелі","Жаңақорған"];
type District = { id:string; name:string; lat:number; lon:number; roughness:number };
export const neighborhoods:District[] = [
  {id:"aqmesh",name:"Ақмешіт",lat:44.854,lon:65.469,roughness:.13},
  {id:"merey",name:"Мерей",lat:44.848,lon:65.469,roughness:.18},
  {id:"left",name:"Сол жағалау",lat:44.827,lon:65.485,roughness:.36},
  {id:"shugyla",name:"Шұғыла",lat:44.836,lon:65.534,roughness:.25},
  {id:"saulet",name:"Сәулет",lat:44.820,lon:65.526,roughness:.36},
  {id:"arai",name:"Арай",lat:44.803,lon:65.512,roughness:.49},
  {id:"sayakhat",name:"Саяхат",lat:44.802,lon:65.552,roughness:.55},
  {id:"baiterek",name:"Бәйтерек",lat:44.862,lon:65.573,roughness:.12},
];
export const riskStyles={
  low:{label:"Шаң шлейфінен тыс",color:"#58d59f",threshold:"< 0,30"},
  moderate:{label:"Орташа әсер",color:"#f2cc69",threshold:"0,30–0,59"},
  high:{label:"Жоғары қауіп",color:"#f8786c",threshold:"≥ 0,60"},
} as const;
export type Risk = keyof typeof riskStyles;
export const riskOf=(value:number):Risk=>{
  const rounded=Math.round(value*100);
  return rounded>=60?"high":rounded>=30?"moderate":"low";
};
export const geoToKm=(lat:number,lon:number):Point=>({x:(lon-65.505)*79,z:(44.837-lat)*111.2});
export const geoToScene=(lat:number,lon:number):Point=>{
  const p=geoToKm(lat,lon);
  return {x:p.x*16-2,z:p.z*15+4};
};
export const displayExtent={left:65.441,right:65.578,top:44.883,bottom:44.793};
export const riverLine:[number,number][]=[
  [44.883,65.443],[44.872,65.450],[44.860,65.453],[44.851,65.452],[44.842,65.449],
  [44.834,65.455],[44.832,65.466],[44.835,65.477],[44.837,65.490],[44.832,65.504],
  [44.824,65.508],[44.816,65.502],[44.808,65.491],[44.798,65.496],[44.793,65.506],
];

export const pointsOfInterest = [
  {id:"theatre",name:"Нартай Бекежанов театры",caption:"Әйтеке би көшесі, 44А",x:33,z:-15,side:2.5},
  {id:"mosque",name:"Айтбай мешіті",caption:"Сәтбаев көшесі, 18",x:34,z:13,side:1.75},
  {id:"station",name:"Теміржол вокзалы",caption:"Қызылорда станциясы",x:-52,z:-22,side:2.7},
  {id:"museum",name:"Қала тарихы музейі",caption:"Сол жағалау, 5А",x:-19.3,z:10.6,side:2.2},
] as const;

function exposure(geo:Point,roughness:number,speed:number,direction:number,progress:number,weather:CityWeather) {
  if(speed===0)return 0;
  const wind=windVector(direction),alignment=aralAlignment(direction);
  const fetch=roughness*.42;
  const cross=geo.z-wind.z*geo.x*.42;
  const fromWest=Math.exp(-(((cross+1.9)/(3.8+speed*.055))**2));
  const along=clamp((geo.x*wind.x+geo.z*wind.z+4.2)/12);
  const path=.30+.72*fromWest-.11*along-fetch;
  const fromCenter=projectCity(44.837,65.505);
  const local=stormAt(weather,geo.x*300+fromCenter.x,geo.z*300+fromCenter.z);
  const arrival=weather.strength?local/weather.strength:0;
  const sea=alignment**3.8*dustStage(progress)*arrival;
  return clamp((speed/25)*(.12+.91*sea)*Math.max(.07,path));
}

export function atlasReport(speed:number,direction:number,progress:number,barriers:readonly Barrier[],trees:readonly Sapling[],year:number) {
  const wind=windVector(direction);
  const weather=cityWeather(progress,speed,direction);
  const filters=treeFilters(trees.filter(tree=>tree.map!=="city"),year);
  const geographicFilters=treeFilters(trees.filter(tree=>tree.map==="city"),year);
  return neighborhoods.map(d=>{
    const geo=geoToKm(d.lat,d.lon),point=geoToScene(d.lat,d.lon),mapPoint=projectCity(d.lat,d.lon);
    let dust=0,base=0,effect=0;
    for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++) {
      const sx=point.x+col*3.5,sz=point.z+row*3.5;
      const level=exposure({x:geo.x+col*.21875,z:geo.z+row*.23333},d.roughness,speed,direction,progress,weather);
      const localCut=combinedTreeReductionAt(mapPoint.x+col*5,mapPoint.z+row*5,geographicFilters,wind);
      const treeCut=1-(1-localCut)*(1-combinedTreeReductionAt(sx,sz,filters,wind));
      const filtered=level*(1-.65*shelterAt(sx,sz,barriers,wind));
      base+=filtered;dust+=filtered*(1-treeCut);effect+=filtered*treeCut;
    }
    const index=dust/25;
    return {...d,point,index,risk:riskOf(index),reduction:base?effect/base:0};
  });
}
export type AtlasRow=ReturnType<typeof atlasReport>[number];

export function atlasArrivalHours(speed:number) {
  return speed>0?Math.round(399/(speed*3.6)*10)/10:null;
}
