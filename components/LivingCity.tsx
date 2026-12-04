"use client";
import { Component, Suspense, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Box3, Group, Vector3, type BufferGeometry, type Material, Mesh, MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { riverX, riverWidth } from "@/lib/model";
import { assetUrl } from "@/lib/deployment";
import TexturedMaterial, { vehicleMaterial } from "./TexturedMaterial";

type VehiclePart={geometry:BufferGeometry;material:Material};
const vehicleCache=new WeakMap<Group,{parts:VehiclePart[];length:number;width:number}>();
class VehicleBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}
function Toyota(){
  const {scene}=useGLTF(assetUrl("/models/corona.glb"),false,false);
  const parts=useMemo(()=>{
    const cached=vehicleCache.get(scene);
    if(cached)return cached;
    scene.updateMatrixWorld(true);
    const size=new Box3().setFromObject(scene),center=size.getCenter(new Vector3()),scale=1.27/Math.max(size.max.z-size.min.z,size.max.x-size.min.x);
    const groups=new Map<Material,BufferGeometry[]>();
    scene.traverse(node=>{
      if(!(node instanceof Mesh)||Array.isArray(node.material))return;
      const geometry=node.geometry.clone().applyMatrix4(node.matrixWorld).translate(-center.x,-size.min.y,-center.z).scale(scale,scale,scale);
      const group=groups.get(node.material)??[];group.push(geometry);groups.set(node.material,group);
    });
    const merged:VehiclePart[]=[];
    for(const [material,meshes] of groups){
      const geometry=mergeGeometries(meshes);
      if(geometry)merged.push({geometry,material:material instanceof MeshStandardMaterial?vehicleMaterial(material):material});
      meshes.forEach(mesh=>mesh.dispose());
    }
    const result={parts:merged,length:(size.max.z-size.min.z)*scale,width:(size.max.x-size.min.x)*scale};
    vehicleCache.set(scene,result);
    return result;
  },[scene]);
  return <group rotation-y={parts.width>parts.length?Math.PI/2:Math.PI} name="Toyota Corona MK5">
    {parts.parts.map(({geometry,material},i)=><mesh key={i} geometry={geometry} material={material} dispose={null}/>)}
  </group>;
}
function CompactCar({color}:{color:string}){
  return <>
    <mesh position-y={.15}><boxGeometry args={[.58,.23,1.20]}/><TexturedMaterial style="metal" color={color} roughness={.40} metalness={.25}/></mesh>
    <mesh position={[0,.31,-.03]}><boxGeometry args={[.44,.16,.63]}/><TexturedMaterial style="glass" color="#354d54" roughness={.27}/></mesh>
    {[-1,1].flatMap(side=>[-1,1].map(end=><group key={side+"/"+end} position={[side*.28,.10,end*.38]} rotation-z={Math.PI/2}>
      <mesh><cylinderGeometry args={[.095,.095,.08,12]}/><TexturedMaterial style="rubber" color="#22262a" roughness={.9}/></mesh>
      <mesh position-y={-side*.044}><cylinderGeometry args={[.048,.048,.012,10]}/><TexturedMaterial style="metal" color="#899697" metalness={.5} roughness={.39}/></mesh>
    </group>))}
    <mesh position={[0,.16,.606]}><boxGeometry args={[.43,.042,.026]}/><meshStandardMaterial color="#ffd992" emissive="#fbd49e" emissiveIntensity={.57}/></mesh>
  </>;
}
function Traffic({detailed}:{detailed:boolean}){
  const refs=useRef<(Group|null)[]>([]);
  useFrame(({clock})=>{
    const time=clock.elapsedTime;
    refs.current.forEach((car,i)=>{
      if(!car)return;
      const forward=i%2===0;
      const travel=(time*(2.5+i*.12)+i*15.1+41)%88-44;
      car.position.set(i<5?5.45+(forward?.70:-.70):28.5+(forward?.50:-.50),.04,forward?travel:-travel);
      car.rotation.y=forward?0:Math.PI;
    });
  });
  return <>{["#d2a675","#4f7775","#b2b3a0","#bd7460","#718caa","#8b7761","#a5bab4"].map((color,i)=><group key={i} ref={node=>{refs.current[i]=node;}}>
    {i===0&&detailed?<VehicleBoundary fallback={<CompactCar color={color}/>}><Suspense fallback={<CompactCar color={color}/>}><Toyota/></Suspense></VehicleBoundary>:<CompactCar color={color}/>}
  </group>)}</>;
}
function RiverGlints(){
  const strips=useRef<(Group|null)[]>([]);
  const lines=useMemo(()=>Array.from({length:15},(_,i)=>({z:-69+i*9.8,phase:i*.917})),[]);
  useFrame(({clock})=>{
    const t=clock.elapsedTime;
    lines.forEach(({z,phase},i)=>{
      const node=strips.current[i];if(!node)return;
      const zz=z+1.35*Math.sin(t*.4+phase);
      node.position.set(riverX(zz)+Math.sin(phase)*riverWidth(zz)*.6,.022,zz);
      node.scale.set(.7+.3*Math.sin(t*.84+i),1,1.15+.30*Math.cos(t*.6+i));
    });
  });
  return <>{lines.map((l,i)=><group key={l.z} ref={node=>{strips.current[i]=node;}}>
    <mesh rotation-x={-Math.PI/2}><planeGeometry args={[.062,2.25]}/><meshBasicMaterial color="#8dd7d8" transparent opacity={.46} depthWrite={false}/></mesh>
  </group>)}</>;
}
export default function LivingCity({detailed,storm}:{detailed:boolean;storm:number}){
  return <><Traffic detailed={detailed}/>{storm<.8&&<RiverGlints/>}</>;
}
