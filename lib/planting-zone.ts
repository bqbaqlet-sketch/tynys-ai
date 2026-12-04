import type { Point } from "./model";

// Development footprint of the playable model, in scene coordinates.
export const cityBoundary:readonly Point[] = [
  {x:-70,z:-48},{x:-43,z:-52},{x:34,z:-56},{x:59,z:-39},
  {x:60,z:27},{x:43,z:47},{x:-23,z:49},{x:-52,z:52},{x:-69,z:35},
];
export function isUrban(point:Point) {
  let inside=false;
  for(let i=0,j=cityBoundary.length-1;i<cityBoundary.length;j=i++){
    const a=cityBoundary[i],b=cityBoundary[j];
    if((a.z>point.z)!==(b.z>point.z)&&point.x<(b.x-a.x)*(point.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
  }
  return inside;
}

export function isLabCourtyard({x,z}:Point){
  return [-6,17].some(center=>Math.abs(x-center)<5)&&[-21,0,21].some(center=>Math.abs(z-center)<4.5);
}
