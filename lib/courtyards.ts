import type { Point } from "./model";

// Demonstration landscaping placed in open spaces in the OpenStreetMap geometry.
export const cityCourtyards = [
  {id:"aqmesh",name:"Ақмешіт",x:-837.2,z:-946.8},
  {id:"merey",name:"Мерей",x:-873.2,z:-702.6},
  {id:"left",name:"Сол жағалау",x:-422,z:-30},
  {id:"shugyla",name:"Шұғыла",x:659.3,z:-426.3},
  {id:"saulet",name:"Сәулет",x:505.7,z:207.5},
  {id:"arai",name:"Арай",x:161.9,z:758.6},
  {id:"sayakhat",name:"Саяхат",x:1049.9,z:776},
  {id:"baiterek",name:"Бәйтерек",x:1551.6,z:-1233.6},
] as const;
export const courtyardWidth=10;
export const courtyardDepth=8;

export function cityCourtyardAt({x,z}:Point){
  return cityCourtyards.find(court=>Math.abs(x-court.x)<=courtyardWidth/2&&Math.abs(z-court.z)<=courtyardDepth/2);
}

export function courtyardHasSoil({x,z}:Point){
  const court=cityCourtyardAt({x,z});
  if(!court)return true;
  const side=Math.abs(x-court.x),depth=z-court.z;
  return side> .6 && Math.abs(depth)>.52 && !(side<2.3&&depth>1&&depth<3.6);
}
