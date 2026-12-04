"use client";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, MathUtils, PerspectiveCamera, Quaternion, Vector3 } from "three";
import HeroAvatar, { type Motion } from "./HeroAvatar";
import { isBlocked, terrainHeight, roofHeight, FLIGHT_CEILING, HERO_HEIGHT, SPAWN } from "@/lib/explore";
import { clamp, type Barrier } from "@/lib/model";
import type { ExploreSession, ExplorePosition } from "@/lib/scene-types";

const movementKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowDown","ArrowRight","ShiftLeft","ShiftRight","Space","KeyC"]);
const up=new Vector3(0,1,0);

export default function ExplorePlayer({session,barriers,onBearing,world}:{session:ExploreSession;barriers:Barrier[];onBearing:(a:number)=>void;
  world?:{spawn:ExplorePosition;surface:(x:number,z:number)=>number};
}){
  const nurseryAction=useRef(session.openNursery);
  nurseryAction.current=session.openNursery;
  const gl=useThree(s=>s.gl);
  const set=useThree(s=>s.set),get=useThree(s=>s.get);
  const size=useThree(s=>s.size);
  const camera=useMemo(()=>new PerspectiveCamera(60,1,.06,world?1900:245),[!!world]);
  useLayoutEffect(()=>{
    const overviewCamera=get().camera;
    set({camera});
    return ()=>set({camera:overviewCamera});
  },[camera,get,set]);
  useLayoutEffect(()=>{
    camera.aspect=size.width/Math.max(1,size.height);
    camera.updateProjectionMatrix();
  },[camera,size.width,size.height]);
  const avatar=useRef<Group>(null),shadow=useRef<Group>(null);
  const current=useRef<ExplorePosition>({...world?.spawn??SPAWN});
  const pitch=useRef(.20),focusElapsed=useRef(.2);
  const motion=useRef<Motion>({pace:0,flying:false,lift:0});
  const pressed=useRef(new Set<string>());
  const scratch=useMemo(()=>({
    desired:new Vector3(), target:new Vector3(), anchor:new Vector3(), facing:new Quaternion(),
  }),[]);

  useEffect(()=>{
    const surface=gl.domElement,keys=pressed.current;
    let pointer:number|null=null;
    let lastX=0,lastY=0;
    const keyboardFocus=()=>document.activeElement===surface;
    const keyDown=(e:KeyboardEvent)=>{
      if(!keyboardFocus()||e.ctrlKey||e.metaKey||e.altKey)return;
      if(movementKeys.has(e.code)){e.preventDefault();keys.add(e.code);}
      if(e.repeat)return;
      if(e.code==="KeyF"){e.preventDefault();session.toggleFlight();}
      if(e.code==="KeyR"){e.preventDefault();session.input.current.reset++;}
      if(e.code==="KeyE"){e.preventDefault();nurseryAction.current();}
    };
    const keyUp=(e:KeyboardEvent)=>keys.delete(e.code);
    const clear=()=>keys.clear();
    const pointerDown=(e:PointerEvent)=>{
      if(e.button!==0||pointer!==null)return;
      surface.focus({preventScroll:true});
      lastX=e.clientX;lastY=e.clientY;pointer=e.pointerId;
      surface.setPointerCapture(e.pointerId);
    };
    const pointerMove=(e:PointerEvent)=>{
      if(pointer!==e.pointerId)return;
      const dx=e.clientX-lastX,dy=e.clientY-lastY;
      lastX=e.clientX;lastY=e.clientY;
      current.current.yaw+=dx*.008;
      pitch.current=clamp(pitch.current+dy*.006,-.24,1.03);
    };
    const end=(e:PointerEvent)=>{if(pointer===e.pointerId)pointer=null;};
    surface.tabIndex=0;
    surface.setAttribute("aria-label",world?"Кейіпкерді басқару. WASD — қозғалу, F — ұшу, R — бастапқы орын.":"Кейіпкерді басқару. WASD — қозғалу, E — көшеттер, F — ұшу, R — бастапқы орын.");
    surface.addEventListener("pointerdown",pointerDown);surface.addEventListener("pointermove",pointerMove);
    surface.addEventListener("pointerup",end);surface.addEventListener("pointercancel",end);surface.addEventListener("lostpointercapture",end);
    surface.addEventListener("blur",clear);
    window.addEventListener("keydown",keyDown);window.addEventListener("keyup",keyUp);window.addEventListener("blur",clear);
    surface.focus({preventScroll:true});
    return ()=>{
      clear();
      surface.removeEventListener("pointerdown",pointerDown);surface.removeEventListener("pointermove",pointerMove);
      surface.removeEventListener("pointerup",end);surface.removeEventListener("pointercancel",end);surface.removeEventListener("lostpointercapture",end);
      surface.removeEventListener("blur",clear);surface.removeAttribute("tabindex");surface.removeAttribute("aria-label");
      window.removeEventListener("keydown",keyDown);window.removeEventListener("keyup",keyUp);window.removeEventListener("blur",clear);
    };
  },[gl,session.input,session.toggleFlight,world]);

  const resetSeen=useRef(session.input.current.reset);
  const flightSeen=useRef(false);
  const firstFrame=useRef(true);
  useFrame((_, elapsed)=>{
    const dt=Math.min(.045,elapsed);
    const input=session.input.current,keys=pressed.current;
    const held=(...codes:string[])=>codes.some(code=>keys.has(code));
    const hasReset=resetSeen.current!==input.reset;
    if(hasReset){resetSeen.current=input.reset;current.current={...world?.spawn??SPAWN};pitch.current=.20;}
    const player=current.current;
    const flying=session.flying;
    const forward=Number(held("KeyW","ArrowUp")||input.forward)-Number(held("KeyS","ArrowDown")||input.back);
    const strafe=Number(held("KeyD","ArrowRight")||input.right)-Number(held("KeyA","ArrowLeft")||input.left);
    const lift=Number(held("Space")||input.up)-Number(held("KeyC")||input.down);
    const running=held("ShiftLeft","ShiftRight");
    const ground=world?()=>0:terrainHeight;
    const blocked=world?(x:number,y:number,z:number)=>y<world.surface(x,z):
      (x:number,y:number,z:number,radius?:number)=>isBlocked(x,y,z,barriers,radius);
    const walkSurface=ground(player.x,player.z);
    const support=world?world.surface(player.x,player.z):roofHeight(player.x,player.z,barriers);
    if(flying){
      if(!flightSeen.current&&!hasReset)player.y=Math.max(player.y,support+.9);
      const target=clamp(player.y+lift*(world?(running?28:14):(running?7:4.5))*dt,support,world?240:FLIGHT_CEILING);
      if(!blocked(player.x,target,player.z))player.y=target;
    }else if(!blocked(player.x,walkSurface,player.z)){
      player.y=Math.abs(player.y-walkSurface)<.006?walkSurface:MathUtils.damp(player.y,walkSurface,8,dt);
    }else if(flightSeen.current||player.y>walkSurface+.15) {
      player.y=MathUtils.damp(player.y,support,8,dt);
    }
    flightSeen.current=flying;
    const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
    const speed=flying?(world?(running?77:37):(running?16:10)):(running?4.9:2.7);
    const step=speed*dt/Math.max(1,Math.hypot(forward,strafe));
    const dx=(forward*sin+strafe*cos)*step,dz=(-forward*cos+strafe*sin)*step;
    const oldX=player.x,oldZ=player.z;
    const footAt=(x:number,z:number)=>flying?player.y:Math.max(player.y,ground(x,z));
    if(dx&&!blocked(player.x+dx,footAt(player.x+dx,player.z),player.z))player.x+=dx;
    if(dz&&!blocked(player.x,footAt(player.x,player.z+dz),player.z+dz))player.z+=dz;
    const moved=Math.hypot(player.x-oldX,player.z-oldZ)>.0001,airborne=flying||player.y>ground(player.x,player.z)+.30;
    motion.current={pace:moved?(running?2:1):0,flying:airborne,lift};
    if(avatar.current){
      const character=avatar.current;
      character.position.set(player.x,player.y+.025,player.z);
      if(moved||hasReset||firstFrame.current) {
        const angle=moved?Math.atan2(dx,dz):Math.PI-player.yaw;
        scratch.facing.setFromAxisAngle(up,angle);
        if(firstFrame.current||hasReset)character.quaternion.copy(scratch.facing);
        else character.quaternion.slerp(scratch.facing,1-Math.exp(-dt*15));
      }
    }
    if(shadow.current){
      shadow.current.position.set(player.x,ground(player.x,player.z)+(world?.112:.018),player.z);
      shadow.current.visible=player.y<ground(player.x,player.z)+2.5;
    }

    const cameraDistance=flying?4.15:2.05;
    const aimHeight=player.y+(flying?.55:.78);
    scratch.anchor.set(player.x,aimHeight,player.z);
    const distance=Math.cos(pitch.current)*cameraDistance;
    scratch.desired.set(player.x-sin*distance,Math.max(.37,aimHeight+Math.sin(pitch.current)*cameraDistance+.24),player.z+cos*distance);
    for(let k=1;k<=10;k++) {
      const point=scratch.target.copy(scratch.anchor).lerp(scratch.desired,k/10);
      if(blocked(point.x,point.y,point.z,.10)){
        scratch.desired.lerp(scratch.anchor,1-Math.max(.12,(k-1.4)/10));
        break;
      }
    }
    if(firstFrame.current||hasReset||blocked(camera.position.x,camera.position.y,camera.position.z,.10))camera.position.copy(scratch.desired);
    else camera.position.lerp(scratch.desired,1-Math.exp(-dt*15));
    scratch.target.set(player.x+sin*.90,player.y+.82,player.z-cos*.90);
    camera.lookAt(scratch.target);
    firstFrame.current=false;
    onBearing(-player.yaw*180/Math.PI);
    focusElapsed.current+=elapsed;
    if(focusElapsed.current>.08||hasReset){focusElapsed.current=0;session.onPosition(player);}
  },-1);

  return <>
    <group ref={shadow}><mesh rotation-x={-Math.PI/2} scale={[1.4,1,1]}><circleGeometry args={[.20,24]}/><meshBasicMaterial color="#132423" transparent opacity={.36} depthWrite={false}/></mesh></group>
    <group ref={avatar} scale={HERO_HEIGHT/1.89842}>
      <Suspense fallback={null}><HeroAvatar motion={motion}/></Suspense>
    </group>
  </>;
}
