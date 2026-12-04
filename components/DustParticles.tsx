"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DustField, dustDensity } from "@/lib/dust";
import type { Barrier } from "@/lib/model";
import { treeFilters, type Sapling } from "@/lib/recovery";

export default function DustParticles({speed,direction,progress,barriers,paused,trees,year}:{
  speed:number;direction:number;progress:number;barriers:Barrier[];paused:boolean;trees:readonly Sapling[];year:number;
}) {
  const {gl}=useThree();
  const field=useMemo(()=>new DustField(),[]);
  const filters=useMemo(()=>treeFilters(trees,year),[trees,year]);
  const {geometry,material}=useMemo(()=>{
    const geometry=new THREE.BufferGeometry();
    const attributes={position:[field.positions,3],aWarm:[field.warmth,1],aFilter:[field.visibility,1],aRank:[field.ranks,1]} as const;
    for(const [key,[arr,size]] of Object.entries(attributes))geometry.setAttribute(key,new THREE.BufferAttribute(arr,size).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.ShaderMaterial({
      uniforms:{uDensity:{value:0},uDpr:{value:1}},
      vertexShader:`
        attribute float aWarm; attribute float aFilter; attribute float aRank;
        uniform float uDensity; uniform float uDpr;
        varying float vWarm; varying float vOpacity;
        void main() {
          vWarm=aWarm; vOpacity=aFilter*smoothstep(aRank-0.025,aRank+0.025,uDensity);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=(1.05+2.6*fract(aRank*31.71)+vWarm)*uDpr;
        }`,
      fragmentShader:`
        varying float vWarm; varying float vOpacity;
        void main(){
          float r=length(gl_PointCoord-.5)*2.;
          if(r>1. || vOpacity<.01)discard;
          vec3 color=mix(vec3(.88,.75,.52),vec3(1.,.38,.12),vWarm);
          gl_FragColor=vec4(color,(1.-smoothstep(.13,1.,r))*.63*vOpacity);
        }`,
      transparent:true,depthWrite:false,
    });
    return {geometry,material};
  },[field]);
  useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
  useFrame((_,delta)=>{
    if(!paused)field.tick(delta,speed,direction,progress,barriers,filters);
    material.uniforms.uDensity.value=dustDensity(speed,progress,direction);
    material.uniforms.uDpr.value=gl.getPixelRatio();
    for(const name of ["position","aWarm","aFilter","aRank"])geometry.attributes[name].needsUpdate=true;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={4}/>;
}
