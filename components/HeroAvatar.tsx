"use client";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Mesh, MeshStandardMaterial } from "three";
import { rigHero } from "@/lib/hero-rig";
import { assetUrl } from "@/lib/deployment";
import { tuneImportedMaps } from "./TexturedMaterial";
import { surfaceMaterial } from "./geo-materials";

export type Motion = { pace:number; flying:boolean; lift:number };
export default function HeroAvatar({motion}:{motion:RefObject<Motion>}) {
  const {scene}=useGLTF(assetUrl("/models/hero.glb"),false,false);
  const rig=useMemo(()=>{
    const model=scene.getObjectByProperty("isMesh",true);
    if(!(model instanceof Mesh)||Array.isArray(model.material))throw new Error("Hero model has no supported mesh");
    const avatar=rigHero(model);
    if(avatar.mesh.material instanceof MeshStandardMaterial){
      tuneImportedMaps(avatar.mesh.material);
      surfaceMaterial(avatar.mesh.material,"fabric");
    }
    return avatar;
  },[scene]);
  const stride=useRef(0),weight=useRef(0),air=useRef(0);
  useEffect(()=>()=>rig.dispose(),[rig]);
  useFrame((state,dt)=>{
    const {pace,flying,lift}=motion.current;
    const t=1-Math.exp(-dt*12);
    weight.current+=(Math.min(1,pace)-weight.current)*t;
    air.current+=((flying?1:0)-air.current)*t;
    const blend=air.current,gait=weight.current*(1-blend);
    const running=Math.max(0,Math.min(1,pace-1));
    stride.current+=Math.min(dt,.05)*(6.8+running*4)*Math.max(.15,weight.current);
    const cycle=stride.current,freq=state.clock.elapsedTime;
    rig.pelvis.position.y=.90+gait*.032*Math.abs(Math.cos(cycle))+Math.sin(freq*2.4)*.009;
    rig.spine.rotation.set(gait*.10+running*gait*.16+blend*(.28+lift*.10),gait*Math.sin(cycle)*.06,gait*Math.cos(cycle)*.035);
    rig.head.rotation.x=-blend*.22;
    for(const {side,thigh,calf,foot,arm,elbow} of rig.limbs){
      const step=Math.sin(cycle)*side;
      thigh.rotation.x=step*gait*(.51+running*.28)-blend*.14;
      calf.rotation.x=Math.max(0,-step)*gait*(.24+running*.49)+blend*(.08+(.05*side));
      foot.rotation.x=-Math.max(0,step)*gait*.14;
      arm.rotation.set(-step*gait*(.33+running*.25)-blend*.19,0,-side*(.44-.20*blend));
      elbow.rotation.x=-gait*(.09+.47*running)-blend*.15;
    }
  });
  return <primitive object={rig.mesh} />;
}
