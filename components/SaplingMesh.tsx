"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canGrow, maturityAt, type Sapling } from "@/lib/recovery";
import { random, windVector } from "@/lib/model";
import { saxaulStems } from "@/lib/saxaul";
import TexturedMaterial from "./TexturedMaterial";

const saxaulGeometry=(()=>{
  const up=new Vector3(0,1,0),rotation=new Quaternion(),matrix=new Matrix4(),color=new Color();
  const branches:BufferGeometry[]=[],shoots:BufferGeometry[]=[];
  for(const {start,end,radius,color:shade} of saxaulStems(5826)){
    const from=new Vector3(...start),to=new Vector3(...end),axis=to.clone().sub(from);
    const geometry=new CylinderGeometry(radius*.45,radius,axis.length(),5,1);
    matrix.compose(from.add(to).multiplyScalar(.5),rotation.setFromUnitVectors(up,axis.normalize()),new Vector3(1,1,1));
    geometry.applyMatrix4(matrix);
    color.set(shade);
    const vertexColors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<vertexColors.length;i+=3){vertexColors[i]=color.r;vertexColors[i+1]=color.g;vertexColors[i+2]=color.b;}
    geometry.setAttribute("color",new Float32BufferAttribute(vertexColors,3));
    (radius>.007?branches:shoots).push(geometry);
  }
  return [branches,shoots].map(pieces=>{
    const merged=mergeGeometries(pieces)!;
    pieces.forEach(geometry=>geometry.dispose());
    return merged;
  });
})();

const jidaGeometry=(()=>{
  const randomLeaf=random(1948),up=new Vector3(0,1,0);
  const branches:BufferGeometry[]=[],leaves:BufferGeometry[]=[],fruit:BufferGeometry[]=[];
  const shaded=(geometry:BufferGeometry,tint:string)=>{
    const {r,g,b}=new Color(tint),colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)colors.set([r,g,b],i);
    geometry.setAttribute("color",new Float32BufferAttribute(colors,3));return geometry;
  };
  const branch=(from:Vector3,to:Vector3,base:number,tip:number)=>{
    const axis=to.clone().sub(from);
    const geometry=new CylinderGeometry(tip,base,axis.length(),7);
    geometry.applyQuaternion(new Quaternion().setFromUnitVectors(up,axis.normalize())).translate(...from.clone().lerp(to,.5).toArray());
    branches.push(shaded(geometry,"#786b58"));
  };
  branch(new Vector3(),new Vector3(.06,1.7,-.02),.095,.029);
  for(let i=0;i<9;i++){
    const angle=i*2.399,reach=i===8?.22:.49+randomLeaf()*.43;
    const end=new Vector3(Math.cos(angle)*reach,1.65+randomLeaf()*.73,Math.sin(angle)*reach);
    const joint=new Vector3(.045,.76+i*.10,0).lerp(end,.36);
    branch(new Vector3(.045,.76+i*.10,0),joint,.033,.02);branch(joint,end,.02,.007);
    for(let leaf=0;leaf<22;leaf++){
      const pos=joint.clone().lerp(end,.32+randomLeaf()*.84);
      pos.add(new Vector3((randomLeaf()-.5)*.64,(randomLeaf()-.5)*.58,(randomLeaf()-.5)*.64));
      const blade=new IcosahedronGeometry(1,0).scale(.025,.009,.108+randomLeaf()*.045).rotateX(randomLeaf()-.5).rotateY(randomLeaf()*Math.PI).translate(...pos.toArray());
      leaves.push(shaded(blade,["#94a680","#c0c9ac","#7f986d","#bcc5a8"][leaf%4]));
      if(leaf%6===0)fruit.push(shaded(new IcosahedronGeometry(1,0).scale(.032,.044,.032).translate(pos.x,pos.y-.025,pos.z),"#c5a767"));
    }
  }
  return [branches,leaves,fruit].map(parts=>{
    const result=mergeGeometries(parts)!;parts.forEach(part=>part.dispose());return result;
  });
})();

export default function SaplingMesh({tree,year,speed,direction,showFootprint}:{tree:Sapling;year:number;speed:number;direction:number;showFootprint:boolean}){
  const plant=useRef<Group>(null);
  const maturity=maturityAt(tree,year);
  const dormant=!canGrow(tree)&&year-tree.plantedAt>=.5;
  const isSaxaul=tree.species==="saxaul",isPoplar=tree.species==="poplar";
  const wind=windVector(direction);
  const growth=dormant?.13:.14+.86*maturity;
  const leaves=useMemo(()=>{
    const rng=random(385);
    return Array.from({length:19},(_,i)=>{
      const angle=i*2.399,spread=(.26+(i%5)*.095)*Math.sqrt(rng());
      return {x:Math.cos(angle)*spread,z:Math.sin(angle)*spread,y:1.4+(rng()*.78),size:.27+rng()*.23,color:["#80ab60","#649653","#4d8049","#9cba67"][i%4]};
    });
  },[]);
  useFrame((state,dt)=>{
    const object=plant.current;if(!object)return;
    const size=MathUtils.damp(object.scale.y,growth,10,dt);
    object.scale.setScalar(size);
    const bend=Math.sin(state.clock.elapsedTime*(1.9+speed*.055))*speed*.0018;
    object.rotation.z=-bend*wind.x;object.rotation.x=bend*wind.z;
  });
  return <group position={[tree.x,.045,tree.z]}>
    <mesh rotation-x={-Math.PI/2} receiveShadow><circleGeometry args={[.40+.3*maturity,24]}/><TexturedMaterial style="soil" color="#61452d" roughness={1}/></mesh>
    {showFootprint&&<mesh position={[wind.x*(.32+maturity*1.4),.015,wind.z*(.32+maturity*1.4)]} rotation={[-Math.PI/2,0,Math.atan2(wind.z,wind.x)]} scale={[.7+maturity*2.2,.44+maturity*.58,1]}>
      <ringGeometry args={[.79,.84,32]}/><meshBasicMaterial color={canGrow(tree)?"#a3e87a":"#f2bb64"} transparent opacity={.54} depthWrite={false}/>
    </mesh>}
    <group ref={plant} scale={.14}>{dormant?<group rotation-z={.34}>
      <mesh position-y={.67}><cylinderGeometry args={[.038,.093,1.34,7]}/><TexturedMaterial style="bark" color="#977447" roughness={.96}/></mesh>
      {[-1,1].map(side=><mesh key={side} position={[side*.19,.89,0]} rotation-z={-side*.68}><cylinderGeometry args={[.022,.063,.61,6]}/><TexturedMaterial style="bark" color="#a18053" roughness={.96}/></mesh>)}
    </group>:isSaxaul?<>
      <mesh geometry={saxaulGeometry[0]} dispose={null}><TexturedMaterial style="bark" vertexColors roughness={.92}/></mesh>
      <mesh geometry={saxaulGeometry[1]} dispose={null}><TexturedMaterial style="leaf" vertexColors roughness={.84}/></mesh>
    </>:tree.species==="jida"?<>
      <mesh geometry={jidaGeometry[0]} dispose={null}><TexturedMaterial style="bark" vertexColors roughness={.89}/></mesh>
      <mesh geometry={jidaGeometry[1]} dispose={null}><TexturedMaterial style="leaf" vertexColors roughness={.86}/></mesh>
      {maturity>.55&&<mesh geometry={jidaGeometry[2]} dispose={null}><TexturedMaterial style="leaf" vertexColors roughness={.72}/></mesh>}
    </>:<group scale={isPoplar?[.61,1.48,.61]:[1.15,1,1.15]}>
      <mesh position={[0,.92,0]}><cylinderGeometry args={[.034,.096,1.84,9]}/><TexturedMaterial style="bark" color={isPoplar?"#a2967f":"#654b37"} roughness={.92}/></mesh>
      {[-1,1].map(side=><mesh key={side} position={[side*.19,1.47,0]} rotation-z={-side*.54}><cylinderGeometry args={[.013,.036,.67,7]}/><TexturedMaterial style="bark" color={isPoplar?"#b0a797":"#73563b"} roughness={.92}/></mesh>)}
      {leaves.slice(0,Math.max(5,Math.ceil(19*maturity))).map((leaf,i)=><mesh key={i} position={[leaf.x,leaf.y,leaf.z]} scale={[leaf.size,leaf.size*.65,leaf.size*.9]}>
        <icosahedronGeometry args={[1,1]}/><TexturedMaterial style="leaf" color={leaf.color} roughness={.87}/>
      </mesh>)}
    </group>}</group>
  </group>;
}
