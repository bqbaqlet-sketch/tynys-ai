"use client";
import React, { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { CityGeometry, AralGeometry } from "./MapGeometry";
import DustParticles from "./DustParticles";
import DustCoverage from "./DustCoverage";
import PlanCanvas from "./PlanCanvas";
import ExplorePlayer from "./ExplorePlayer";
import LivingCity from "./LivingCity";
import SaplingMesh from "./SaplingMesh";
import { pointsOfInterest } from "@/lib/city-atlas";
import { cityBoundary } from "@/lib/planting-zone";
import { canGrow } from "@/lib/recovery";
import { suitableSoil } from "@/lib/explore";
import { daylightAt } from "@/lib/city-clock";
import { Line } from "@react-three/drei";
import { cityStormStage, zones, type CameraMove } from "@/lib/model";
import type { SceneProps } from "@/lib/scene-types";

class GraphicsBoundary extends React.Component<{children:React.ReactNode;fallback:React.ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(error:Error){console.warn("City graphics fallback:",error.message);}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}
function Camera({move,planting,onBearing}:{move:CameraMove;planting:boolean;onBearing:(a:number)=>void}){
  const controls=useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const {camera,size}=useThree(),cam=camera as THREE.OrthographicCamera;
  const destination=useRef({position:new THREE.Vector3(),target:new THREE.Vector3(),zoom:1,active:false});
  const initial=useRef(true);
  const zoomPrevious=useRef(move.zoom);
  useLayoutEffect(()=>{
    const view=move.view,zone=zones[move.zone]??zones[2];
    const target=view==="court"?new THREE.Vector3(zone.x,.6,zone.z):view==="salt"?new THREE.Vector3(-3,0,-8):view==="outskirts"?new THREE.Vector3(65,0,-24):new THREE.Vector3(view==="aral"?0:-1,0,0);
    const offset=view==="court"?[18,13,23]:view==="salt"?[7,100,28]:view==="outskirts"?[21,54,32]:view==="aral"?[18,81,56]:[57,66,81];
    const span=view==="court"?[29,18]:view==="outskirts"?[55,38]:view==="aral"?[90,63]:view==="salt"?[85,72]:[91,54];
    const z=Math.min(size.width/span[0],size.height/span[1]);
    destination.current={target,position:target.clone().add(new THREE.Vector3(...offset)),zoom:z,active:true};
    zoomPrevious.current=1;
    if(initial.current&&controls.current){
      cam.position.copy(destination.current.position);controls.current.target.copy(target);cam.zoom=z;
      cam.lookAt(target);cam.updateProjectionMatrix();controls.current.update();initial.current=false;
    }
  },[move.view,move.serial,move.zone,cam,size.width,size.height]);
  useEffect(()=>{
    if(move.zoom===zoomPrevious.current)return;
    const factor=move.zoom/zoomPrevious.current;zoomPrevious.current=move.zoom;
    destination.current.active=false;cam.zoom=THREE.MathUtils.clamp(cam.zoom*factor,2,86);cam.updateProjectionMatrix();
  },[move.zoom,cam]);
  useFrame((_,dt)=>{
    const c=controls.current,d=destination.current;if(!c)return;
    if(d.active){
      const t=1-Math.exp(-7.6*Math.min(dt,.09));
      c.target.lerp(d.target,t);cam.position.lerp(d.position,t);cam.zoom=THREE.MathUtils.lerp(cam.zoom,d.zoom,t);
      cam.updateProjectionMatrix();c.update();
      if(Math.abs(cam.zoom-d.zoom)<.006&&cam.position.distanceTo(d.position)<.03)d.active=false;
    }
    onBearing(c.getAzimuthalAngle()*180/Math.PI);
  });
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.10} minZoom={2} maxZoom={86}
    minPolarAngle={.09} maxPolarAngle={Math.PI*.46} enablePan={!planting} enabled
    onStart={()=>{destination.current.active=false;}}/>;
}
type Pin={id:string;at:[number,number,number];text:string;kind:string};
function mapPins(p:SceneProps):Pin[]{
  if(p.explore)return [];
  if(p.cameraMove.view==="aral"){
    const list:Pin[]=[{id:"north",at:[5,2.1,-22],text:"Кіші Арал",kind:"aqua"},{id:"basin",at:[-14,1.1,10],text:"Батыс алап",kind:"aqua"}];
    if(p.progress>.29)list.push({id:"bed",at:[8,2.1,10],text:"Тұзды табан",kind:"amber"});
    return list;
  }
  const zone=zones[p.cameraMove.zone]??zones[2];
  const list:Pin[]=p.cameraMove.view==="court"?[{id:"court",at:[zone.x,1.7,zone.z],text:zone.short,kind:""}]:[
    {id:"river",at:[-29,1.1,18],text:"Сырдария",kind:"aqua"},{id:"bank",at:[12,8.5,-14],text:"Сол жағалау",kind:""}];
  if(p.progress>.56&&p.cameraMove.view!=="court")list.push({id:"trap",at:[zones[0].x,2,zones[0].z],text:"Шаң қақпаны",kind:"amber"});
  if(p.probe)list.push({id:"sensor",at:[p.probe.position.x,2.85,p.probe.position.z],text:"PM10 · "+p.probe.pm10,kind:p.probe.pm10<=45?"probe":"amber"});
  if(p.cameraMove.view==="city")for(const poi of pointsOfInterest)if(poi.id!=="museum")list.push({id:poi.id,at:[poi.x,poi.id==="mosque"?5.4:3.9,poi.z],text:poi.name,kind:""});
  return list;
}
function ProjectPins({pins,nodes}:{pins:Pin[];nodes:Map<string,HTMLDivElement>}){
  const v=useRef(new THREE.Vector3());
  useFrame(({camera,size})=>{
    for(const pin of pins){
      const node=nodes.get(pin.id);if(!node)continue;
      const screen=v.current.fromArray(pin.at).project(camera);
      const x=(screen.x+1)*size.width/2,y=(1-screen.y)*size.height/2;
      node.style.visibility=Math.abs(screen.x)<.96&&Math.abs(screen.y)<.91&&Math.abs(screen.z)<1?"visible":"hidden";
      node.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0) translate(-50%,-100%)";
    }
  });
  return null;
}
function World({props,onBearing,pins,nodes}:{props:SceneProps;onBearing:(a:number)=>void;pins:Pin[];nodes:Map<string,HTMLDivElement>}){
  const aral=props.cameraMove.view==="aral";
  const light=aral?1:daylightAt(props.cityTime).day;
  const roaming=Boolean(props.explore);
  const dust=props.speed/30*cityStormStage(props.progress,props.direction);
  const gl=useThree(s=>s.gl);
  const marker=useRef<THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>>(null);
  const soilPlane=useRef(new THREE.Plane(new THREE.Vector3(0,1,0),0));
  const hitPoint=useRef(new THREE.Vector3());
  const cityLine=useRef([...cityBoundary,cityBoundary[0]].map(({x,z})=>[x,.08,z] as [number,number,number]));
  useEffect(()=>{gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true;},[gl,aral]);
  const skyColor=useRef([new THREE.Color("#77949a"),new THREE.Color("#baa17e"),new THREE.Color(),new THREE.Color("#121c37"),new THREE.Color("#263840")]);
  const [clear,storm,blend,night,overview]=skyColor.current;
  const background=roaming?blend.copy(clear).lerp(storm,dust).lerp(night,1-light):blend.copy(overview).lerp(night,1-light);
  const place=(event:ThreeEvent<MouseEvent>)=>{
    if(aral||event.delta>5||(!props.selectedSpecies&&(roaming||!props.planting)))return;
    const point=event.ray.intersectPlane(soilPlane.current,hitPoint.current);
    if(!point)return;
    event.stopPropagation();
    if(props.selectedSpecies)props.onPlantTree({x:point.x,z:point.z});
    else props.onPlace({x:point.x,z:point.z});
  };
  function preview(event:ThreeEvent<PointerEvent>){
    if(!props.selectedSpecies||!marker.current)return;
    const point=event.ray.intersectPlane(soilPlane.current,hitPoint.current);
    if(!point){marker.current.visible=false;return;}
    const soil={x:point.x,z:point.z};
    const valid=suitableSoil(soil,props.barriers)&&
      !props.trees.some(tree=>Math.hypot(tree.x-soil.x,tree.z-soil.z)<1.35);
    marker.current.position.set(point.x,.085,point.z);
    marker.current.material.color.set(!valid?"#ff766b":canGrow({...soil,species:props.selectedSpecies})?"#ccf58c":"#ffd275");
    marker.current.visible=true;
  }
  return <>
    <color attach="background" args={[background]}/>
    <fog attach="fog" args={[roaming?background:new THREE.Color("#35454a").lerp(night,1-light),roaming?17-12*dust:126,roaming?126-77*dust:231]}/>
    <hemisphereLight args={[new THREE.Color("#91b5ff").lerp(new THREE.Color("#dbeef2"),light),"#8e8570",.43+1.02*light]}/><ambientLight intensity={.07+.23*light}/>
    <directionalLight position={[-37,55,-23]} intensity={.16+(2.11-dust*.55)*light} color={light>.5?"#ffe0b4":"#94aedf"} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
      shadow-camera-left={-59} shadow-camera-right={59} shadow-camera-top={55} shadow-camera-bottom={-55} shadow-camera-far={165} shadow-normalBias={.033} shadow-bias={-.00022}/>
    <group>
      {aral?<AralGeometry progress={props.progress}/>:<CityGeometry salinity={props.salinity} progress={props.progress} barriers={props.barriers} angle={props.direction} night={1-light}/>}
    </group>
    {!aral&&<>
      {(props.selectedSpecies||(!roaming&&props.planting))&&<mesh rotation-x={-Math.PI/2} onClick={place} onPointerMove={preview}
        onPointerOut={()=>{if(marker.current)marker.current.visible=false;}}>
        <planeGeometry args={[180,180]}/><meshBasicMaterial visible={false}/>
      </mesh>}
      {props.selectedSpecies&&<mesh ref={marker} visible={false} rotation-x={-Math.PI/2} renderOrder={4}>
        <ringGeometry args={[.30,.41,32]}/><meshBasicMaterial toneMapped={false} depthWrite={false}/>
      </mesh>}
      {(props.cameraMove.view==="outskirts"||props.selectedSpecies)&&<Line points={cityLine.current} color="#c8da96" dashed dashSize={1.1} gapSize={.7} transparent opacity={.85} lineWidth={1.5}/>}
      {props.showRisk&&<DustCoverage speed={props.speed} direction={props.direction} progress={props.progress} barriers={props.barriers} trees={props.trees} year={props.year}/>}
      {props.trees.filter(tree=>tree.plantedAt<=props.year).map(tree=><SaplingMesh key={tree.id} tree={tree} year={props.year} speed={props.speed} direction={props.direction}
        showFootprint={tree.id===props.selectedTree&&(props.showRisk||roaming||!!props.selectedSpecies)}/>)}
      <Suspense fallback={null}><LivingCity detailed={roaming} storm={dust}/></Suspense>
      <DustParticles speed={props.speed} direction={props.direction} progress={props.progress} barriers={props.barriers} paused={props.paused} trees={props.trees} year={props.year}/>
    </>}
    {props.explore?<ExplorePlayer session={props.explore} barriers={props.barriers} onBearing={onBearing}/>:<Camera move={props.cameraMove} planting={props.planting||!!props.selectedSpecies} onBearing={onBearing}/>}
    <ProjectPins pins={pins} nodes={nodes}/>
  </>;
}
export default function CityScene(props:SceneProps){
  const ref=useRef<HTMLDivElement>(null);
  const nodes=useRef(new Map<string,HTMLDivElement>()),pins=mapPins(props);
  const setBearing=useCallback((angle:number)=>{ref.current?.style.setProperty("--north-angle",angle.toFixed(1)+"deg");},[]);
  const [contextLost,setContextLost]=useState(false);
  const fallback=props.explore?<div className="explore-unavailable">Серуен режимі үшін WebGL 2 қажет. Картаға оралуға болады.</div>:<PlanCanvas {...props} onBearing={setBearing}/>;
  return <div ref={ref} className={"scene-canvas"+(props.explore?" is-roaming":"")+(props.planting||props.selectedSpecies?" is-planting":"")}>
    {contextLost?fallback:<GraphicsBoundary fallback={fallback}>
      <Canvas orthographic shadows={{type:THREE.PCFSoftShadowMap}}
        camera={{near:.15,far:310,position:[57,66,81],zoom:7}}
        dpr={[1,1.5]} gl={{antialias:true,alpha:false,powerPreference:"high-performance",toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.04}}
        fallback="Қызылорданың үшөлшемді картасы" onCreated={({gl})=>{gl.domElement.addEventListener("webglcontextlost",(event)=>{event.preventDefault();setContextLost(true);},{once:true});}}>
        <World props={props} onBearing={setBearing} pins={pins} nodes={nodes.current}/>
      </Canvas>
    </GraphicsBoundary>}
    {!contextLost&&pins.map(pin=><div className="projected-pin" key={pin.id} ref={node=>{if(node)nodes.current.set(pin.id,node);else nodes.current.delete(pin.id);}}>
      <span className={"geo-label "+pin.kind}><i/>{pin.text}</span>
    </div>)}
    <div className="map-compass" aria-hidden="true"><b>С</b><i/><span/></div>
  </div>;
}
