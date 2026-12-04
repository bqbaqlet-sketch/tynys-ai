import { useEffect, useMemo, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { BufferGeometry, LineLoop, LineDashedMaterial, Mesh, Plane, Vector3 } from "three";
import { CITY_DEPTH, CITY_WIDTH, citySoil, countrySite, isCityPlantingLand, type CityData } from "@/lib/city-geography";
import { canGrow, type Sapling, type TreeSpecies } from "@/lib/recovery";
import { cityCourtyardAt, courtyardHasSoil } from "@/lib/courtyards";
import type { Point } from "@/lib/model";
import SaplingMesh from "./SaplingMesh";
import TexturedMaterial from "./TexturedMaterial";

export function CountryPlanting({visible}:{visible:boolean}){
  const {x,z,width,depth}=countrySite;
  const boundary=useMemo(()=>{
    const geometry=new BufferGeometry().setFromPoints([[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>new Vector3(u*width/2,.12,v*depth/2)));
    const line=new LineLoop(geometry,new LineDashedMaterial({color:"#b7e18c",dashSize:1.15,gapSize:.64}));
    line.computeLineDistances();return line;
  },[width,depth]);
  useEffect(()=>()=>{boundary.geometry.dispose();boundary.material.dispose();},[boundary]);
  return <group position={[x,0,z]}>
    {visible&&<primitive object={boundary}/>}
    <mesh rotation-x={-Math.PI/2} position-y={.027} receiveShadow><planeGeometry args={[width,depth]}/><TexturedMaterial style="soil" color="#907453" roughness={1}/></mesh>
    {[-13.5,-8.1,-2.7,2.7,8.1,13.5].map(row=><mesh key={row} rotation-x={-Math.PI/2} position={[0,.035,row]}><planeGeometry args={[width-2.1,3.28]}/><TexturedMaterial style="soil" color={row>0?"#77573b":"#806141"} roughness={1}/></mesh>)}
    {[-1,1].map(side=><group key={side} position={[side*(width/2+.55),0,0]}>
      {[-16,-10,-4,2,8,14].map(offset=><mesh key={offset} position={[0,.43,offset]} castShadow><boxGeometry args={[.14,.86,.14]}/><TexturedMaterial style="timber" color="#806b50"/></mesh>)}
      <mesh position={[0,.57,-1]}><boxGeometry args={[.073,.042,30]}/><TexturedMaterial style="timber" color="#99805f"/></mesh>
    </group>)}
  </group>;
}

export function CitySaplings({data,trees,year,speed,direction,species,selected,onPlace}:{data:CityData;trees:readonly Sapling[];year:number;speed:number;direction:number;species:TreeSpecies|null;selected:number|null;onPlace:(point:Point)=>void}){
  const floor=useMemo(()=>new Plane(new Vector3(0,1,0),0),[]);
  const point=useRef(new Vector3()),cursor=useRef<Mesh>(null);
  const camera=useThree(s=>s.camera);
  function target(event:ThreeEvent<MouseEvent>){
    const hit=event.ray.intersectPlane(floor,point.current);
    if(!hit)return null;
    // The shared full-map plane is clipped by the plot/map bounds in citySoil.
    if(camera.position.y<12&&hit.distanceToSquared(camera.position)>85**2)return null;
    return {x:hit.x,z:hit.z};
  }
  return <>
    {trees.map(tree=>tree.plantedAt<=year&&<SaplingMesh key={tree.id} tree={tree} year={year} speed={speed} direction={direction} showFootprint={selected===tree.id}/>)}
    {species&&<>
      <mesh rotation-x={-Math.PI/2} onClick={event=>{if(event.delta>5)return;const p=target(event);if(p){event.stopPropagation();onPlace(p);}}} onPointerMove={event=>{
        const p=target(event),mesh=cursor.current;if(!mesh)return;mesh.visible=!!p;if(!p)return;
        const valid=citySoil(data,p)&&courtyardHasSoil(p)&&!trees.some(tree=>Math.hypot(tree.x-p.x,tree.z-p.z)<1.35);
        const grows=canGrow({...p,species,urban:!isCityPlantingLand(p),courtyard:!!cityCourtyardAt(p)});
        mesh.position.set(p.x,.115,p.z);
        (mesh.material as import("three").MeshBasicMaterial).color.set(!valid?"#ff7768":grows?"#d6ff91":"#ffd275");
      }} onPointerOut={()=>{if(cursor.current)cursor.current.visible=false;}}>
        <planeGeometry args={[CITY_WIDTH,CITY_DEPTH]}/><meshBasicMaterial visible={false}/>
      </mesh>
      <mesh ref={cursor} visible={false} rotation-x={-Math.PI/2} renderOrder={8}>
        <ringGeometry args={[.48,.69,24]}/><meshBasicMaterial toneMapped={false} depthWrite={false}/>
      </mesh>
    </>}
  </>;
}
