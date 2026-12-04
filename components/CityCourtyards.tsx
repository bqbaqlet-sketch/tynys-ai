import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { cityCourtyards, courtyardDepth, courtyardWidth } from "@/lib/courtyards";
import TexturedMaterial from "./TexturedMaterial";
import type { SurfaceStyle } from "./geo-materials";

type Position=[number,number,number];
function Piece({at,size,color,style="metal"}:{at:Position;size:Position;color:string;style?:SurfaceStyle}){
  return <mesh position={at} receiveShadow><boxGeometry args={size}/><TexturedMaterial style={style} color={color} roughness={style==="metal"?.57:.89}/></mesh>;
}

function Court({index,night}:{index:number;night:number}){
  const ref=useRef<Group>(null),place=cityCourtyards[index];
  const grass=["#72845a","#627e5d","#688753","#6c8256"][index%4],rubber=["#688d9c","#a67559","#788d72","#9c8168"][index%4];
  useFrame(({camera})=>{
    if(ref.current)ref.current.visible=Math.hypot(camera.position.x-place.x,.7*camera.position.y,camera.position.z-place.z)<180;
  });
  return <group ref={ref} position={[place.x,0,place.z]} name={`${place.name} · Аула`}>
    <Piece at={[0,.02,0]} size={[courtyardWidth,.04,courtyardDepth]} color={grass} style="grass"/>
    <Piece at={[0,.045,0]} size={[courtyardWidth,.025,1.04]} color="#b8afa2" style="paving"/>
    <Piece at={[0,.045,0]} size={[1.20,.025,courtyardDepth]} color="#b8afa2" style="paving"/>
    <Piece at={[0,.064,2.3]} size={[4.60,.034,2.6]} color={rubber} style="rubber"/>
    {[-1,1].map(side=><group key={side}>
      <Piece at={[side*2.4,.31,-.91]} size={[1.65,.085,.42]} color="#825738" style="timber"/>
      <Piece at={[side*2.4,.52,-1.08]} size={[1.65,.19,.057]} color="#946749" style="timber"/>
      {[1.82,2.95].map(x=><Piece key={x} at={[side*x,.16,-.91]} size={[.093,.31,.34]} color="#334a4b"/>)}
      <Piece at={[side*4.05,.63,-.05]} size={[.064,1.25,.064]} color="#456266"/>
      <mesh position={[side*4.05,1.28,-.05]}><boxGeometry args={[.20,.10,.17]}/><meshStandardMaterial color="#ccd3b4" emissive="#fff0b5" emissiveIntensity={night*1.85}/></mesh>
      <Piece at={[side*1.82,.61,2.33]} size={[.065,1.18,.065]} color="#bd8d44"/>
    </group>)}
    <Piece at={[0,1.2,2.33]} size={[3.7,.072,.064]} color="#bd8d44"/>
    {[-.57,.57].map(x=><group key={x}>
      {[-.25,.25].map(side=><Piece key={side} at={[x+side,.82,2.33]} size={[.019,.70,.021]} color="#415052"/>)}
      <Piece at={[x,.44,2.33]} size={[.57,.05,.24]} color="#314650" style="rubber"/>
    </group>)}
  </group>;
}

export default function CityCourtyards({night}:{night:number}){
  return <>{cityCourtyards.map((place,index)=><Court key={place.id} index={index} night={night}/>)}</>;
}
