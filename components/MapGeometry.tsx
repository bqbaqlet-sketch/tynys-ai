"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { nativeTrees, treePieces, wallPieces, type Form, type Piece } from "@/lib/architecture";
import { worldArchitecture } from "@/lib/explore";
import { shelterAt, beltTrees, plantStress, windVector, type Barrier } from "@/lib/model";
import { basinDepth, basinFloor, basinRGB, SEA_DEPTH, SEA_WIDTH, waterThreshold } from "@/lib/aral";
import { GROUND_SIZE, groundMap } from "@/lib/terrain";
import { isUrban } from "@/lib/planting-zone";
import TexturedMaterial from "./TexturedMaterial";
import type { SurfaceStyle } from "./geo-materials";

const streets = worldArchitecture, vegetation = treePieces(nativeTrees());
function Batch({form,finish,pieces,stress,barriers,angle,night,lit}:{form:Form;finish:SurfaceStyle;pieces:Piece[];stress:number;barriers:Barrier[];angle:number;night:number;lit:boolean}) {
  const mesh=useRef<THREE.InstancedMesh>(null);
  const gl=useThree(s=>s.gl);
  useLayoutEffect(()=>{
    if(!mesh.current)return;
    const transform=new THREE.Object3D(),color=new THREE.Color(),dryColor=new THREE.Color("#907d5c"),wind=windVector(angle);
    for(let i=0;i<pieces.length;i++){
      const a=pieces[i];
      let factor=1;
      color.set(a.color);
      if(form==="leaf"&&stress>0){
        const shelter=shelterAt(a.x,a.z,barriers,wind);
        const urban=isUrban(a),susceptibility=urban?1:.29;
        const damage=Math.min(1,stress*susceptibility*(urban?1:1-.36*shelter)*(1.13+.12*Math.abs(Math.sin(a.x*.87+a.z*.42))));
        color.lerp(dryColor,damage*.97);factor=1-(urban?.97:.79)*damage;
      }
      transform.position.set(a.x,a.y,a.z);transform.rotation.set(a.rx,a.ry,a.rz);
      transform.scale.set(a.w*factor,a.h*factor,a.d*factor);transform.updateMatrix();
      mesh.current.setMatrixAt(i,transform.matrix);mesh.current.setColorAt(i,color);
    }
    mesh.current.instanceMatrix.needsUpdate=true;
    if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true;
    mesh.current.computeBoundingSphere();gl.shadowMap.needsUpdate=true;
  },[pieces,form,stress,barriers,angle,gl]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,pieces.length]} castShadow={form!=="light"} receiveShadow={form!=="light"}>
    {(form==="box"||form==="light")&&<boxGeometry args={[1,1,1]}/>}
    {form==="round"&&<cylinderGeometry args={[.5,.5,1,7]}/>}
    {form==="roof"&&<coneGeometry args={[Math.SQRT1_2,1,4,1,false,Math.PI/4]}/>}
    {form==="dome"&&<sphereGeometry args={[.5,14,7,0,Math.PI*2,0,Math.PI/2]}/>}
    {form==="spire"&&<coneGeometry args={[.5,1,12]}/>}
    {(form==="leaf"||form==="crown")&&<icosahedronGeometry args={[.56,1]}/>}
    {form==="light"?<meshBasicMaterial color="#fff1cc"/>:<TexturedMaterial style={finish} emissive={lit?"#f6b961":"#000000"} emissiveIntensity={lit?night*.94:0} roughness={finish==="glass"?.27:finish==="metal"||finish==="rail"?.42:form==="leaf"?.92:.86} metalness={finish==="metal"||finish==="rail"?.32:form==="roof"?.18:.045} flatShading={form!=="leaf"&&form!=="crown"}/>}
  </instancedMesh>;
}
const noBelts:Barrier[]=[];
function Blocks({items,stress=0,barriers=noBelts,angle=0,night=0}:{items:Piece[];stress?:number;barriers?:Barrier[];angle?:number;night?:number}){
  const groups=useMemo(()=>{
    const defaults:Record<Form,SurfaceStyle>={box:"stone",round:"metal",roof:"roof",crown:"leaf",light:"stone",leaf:"leaf",dome:"roof",spire:"roof"};
    const map=new Map<string,{key:string;form:Form;finish:SurfaceStyle;pieces:Piece[];lit:boolean}>();
    for(const item of items){
      const {form}=item,finish=item.finish??defaults[form];
      const lit=finish==="glass"&&Math.sin(item.x*33.18+item.z*51.22+item.y*21.7)>.57;
      const key=form+"/"+finish+(lit?"/lit":"");
      let batch=map.get(key);
      if(!batch){batch={key,form,finish,pieces:[],lit};map.set(key,batch);}
      batch.pieces.push(item);
    }
    return [...map.values()];
  },[items]);
  return <>{groups.map(({key,form,finish,pieces,lit})=><Batch key={key} form={form} finish={finish} pieces={pieces} stress={form==="leaf"?stress:0} barriers={form==="leaf"?barriers:noBelts} angle={form==="leaf"?angle:0} night={night} lit={lit}/>)}</>;
}
export function CityGeometry({salinity,progress,barriers,angle,night}:{salinity:boolean;progress:number;barriers:Barrier[];angle:number;night:number}){
  const textures=useMemo(()=>{
    const make=(flag:boolean)=>{const t=new THREE.CanvasTexture(groundMap(flag));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t;};
    return [make(false),make(true)];
  },[]);
  useEffect(()=>()=>textures.forEach(t=>t.dispose()),[textures]);
  const stress=Math.round(plantStress(progress)*24)/24;
  const added=useMemo(()=>treePieces(barriers.filter(b=>b.kind==="trees").flatMap(beltTrees),true),[barriers]);
  const screens=useMemo(()=>wallPieces(barriers.filter(b=>b.kind==="wall")),[barriers]);
  return <>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[GROUND_SIZE,GROUND_SIZE]}/><TexturedMaterial style="model-ground" map={textures[salinity?1:0]} roughness={.97}/></mesh>
    <Blocks items={streets} night={night}/><Blocks items={vegetation} stress={stress} barriers={barriers} angle={angle}/>
    {added.length>0&&<Blocks items={added} stress={stress*.19} barriers={barriers} angle={angle}/>}
    {screens.length>0&&<Blocks items={screens}/>}
    {barriers.filter(b=>b.kind==="trees").map(b=><mesh key={b.id} position={[b.x,.065,b.z]} rotation={[-Math.PI/2,0,-b.angle]}>
      <planeGeometry args={[7.2,2.55]}/><meshBasicMaterial color="#90d97a" transparent opacity={.32} depthWrite={false}/>
    </mesh>)}
  </>;
}
export function AralGeometry({progress}:{progress:number}){
  const geometry=useMemo(()=>{
    const g=new THREE.PlaneGeometry(SEA_WIDTH,SEA_DEPTH,188,168);g.rotateX(-Math.PI/2);
    g.setAttribute("color",new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3));return g;
  },[]);
  const field=useMemo(()=>{
    const pos=geometry.attributes.position, floor=new Float32Array(pos.count),depth=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);depth[i]=basinDepth(x,z);floor[i]=basinFloor(x,z,depth[i]);}
    return {depth,floor};
  },[geometry]);
  const level=Math.round(waterThreshold(progress)*110)/110;
  useLayoutEffect(()=>{
    const pos=geometry.attributes.position,colors=geometry.attributes.color, c=new THREE.Color();
    const seaY=1.3-level*4.3;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),d=field.depth[i],rgb=basinRGB(d,level,x,z);
      pos.setY(i,Math.max(field.floor[i],seaY));
      c.setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace);colors.setXYZ(i,c.r,c.g,c.b);
    }
    pos.needsUpdate=true;colors.needsUpdate=true;geometry.computeVertexNormals();
  },[geometry,level,field]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} receiveShadow><TexturedMaterial style="aral" vertexColors roughness={.87}/></mesh>;
}
