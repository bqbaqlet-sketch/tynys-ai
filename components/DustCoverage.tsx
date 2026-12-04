"use client";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { shelterAt, cityStormStage, sampleExposure, windVector, zones, type Barrier } from "@/lib/model";
import { riskOf, riskStyles } from "@/lib/city-atlas";
import { combinedTreeReductionAt, treeFilters, type Sapling } from "@/lib/recovery";

// The tinted cells use the same sample points and threshold as the area table.
export default function DustCoverage({speed,direction,progress,barriers,trees,year}:{speed:number;direction:number;progress:number;barriers:Barrier[];trees:readonly Sapling[];year:number}) {
  const ref=useRef<THREE.InstancedMesh>(null);
  const strength=(speed/25)*(.30+.77*cityStormStage(progress,direction));
  useLayoutEffect(()=>{
    const mesh=ref.current;if(!mesh)return;
    const filters=treeFilters(trees,year);
    const transform=new THREE.Object3D(),wind=windVector(direction),color=new THREE.Color();
    let count=0;
    for(const z of zones)for(let row=-5;row<=5;row++)for(let col=-5;col<=5;col++){
      const x=z.x+col*.99,zz=z.z+row*.96,shade=shelterAt(x,zz,barriers,wind);
      const exposure=sampleExposure(x,zz,z,wind,strength,0)*(1-.74*shade)*(1-combinedTreeReductionAt(x,zz,filters,wind));
      transform.position.set(x,.044,zz);transform.rotation.x=-Math.PI/2;transform.updateMatrix();
      mesh.setMatrixAt(count,transform.matrix);color.set(riskStyles[riskOf(exposure)].color);mesh.setColorAt(count,color);count++;
    }
    mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    if(count)mesh.computeBoundingSphere();
  },[strength,direction,barriers,trees,year]);
  return <instancedMesh ref={ref} args={[undefined,undefined,zones.length*121]} renderOrder={1} frustumCulled={false}>
    <planeGeometry args={[1,.97]}/><meshBasicMaterial transparent opacity={.42} depthWrite={false}/>
  </instancedMesh>;
}
