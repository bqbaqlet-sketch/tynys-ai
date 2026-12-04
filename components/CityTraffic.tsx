import { Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { AnimationMixer, Box3, BoxGeometry, Color, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { citySurface, type CityData } from "@/lib/city-geography";
import { buildCityTraffic, laneOffset, nextRoad, signalColor, signalStop, type CityTraffic as StreetNetwork, type Junction, type PedestrianRoute, type RoadEdge } from "@/lib/city-traffic";
import { random } from "@/lib/model";
import { stormAt, streetCrowd, type CityWeather } from "@/lib/city-storm";
import { assetUrl } from "@/lib/deployment";

const cars=["sedan","suv","taxi","van","delivery"].map(name=>assetUrl(`/models/kenney/${name}.glb`));
const people=["female-a","female-c","male-a","male-c"].map(name=>assetUrl(`/models/kenney/character-${name}.glb`));
const WALK_RANGE=58,CAR_RANGE=160,SIGNAL_RANGE=250,CAR_COUNT=32,WALK_COUNT=24;
const lampColors={red:"#ff2a29",amber:"#ffa42b",green:"#47ff8a"};

function makeModel(asset:Group,size:number,person:boolean){
  const model=person?clone(asset):asset.clone(true);
  const box=new Box3().setFromObject(model),center=box.getCenter(new Vector3()),span=box.getSize(new Vector3());
  const scale=size/(person?span.y:Math.max(span.x,span.z));
  const orient=new Group();
  orient.add(model);
  model.position.x-=center.x;model.position.y-=box.min.y;model.position.z-=center.z;
  orient.scale.setScalar(scale);
  if(!person&&span.x>span.z)orient.rotation.y=Math.PI/2;
  const root=new Group();root.add(orient);root.visible=false;
  return {root,model};
}

type Car={root:Group;headlights:Mesh;edge?:RoadEdge;at:number;speed:number;yaw:number};
type Walker={root:Group;protection:Group;mixer:AnimationMixer;action?:import("three").AnimationAction;clipOffset:number;route?:PedestrianRoute;phase:number;pace:number;poseTime:number};

function protectiveWear(){
  const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new BoxGeometry(w,h,d).translate(x,y,z);
  const combine=(parts:BoxGeometry[])=>{
    const merged=mergeGeometries(parts)!;
    parts.forEach(part=>part.dispose());
    return merged;
  };
  const fabric=combine([box(.25,.094,.065,0,.051,.154),box(.19,.051,.027,0,.042,.202),box(.33,.018,.16,0,.067,.085)]);
  const rim=combine([box(.329,.107,.03,0,.145,.168),box(.361,.023,.222,0,.152,.077)]);
  const lenses=combine([box(.127,.070,.022,-.078,.148,.193),box(.127,.070,.022,.078,.148,.193)]);
  const parts=[
    [fabric,new MeshStandardMaterial({color:"#e8dfca",roughness:.85})],
    [rim,new MeshStandardMaterial({color:"#18272a",roughness:.57})],
    [lenses,new MeshStandardMaterial({color:"#5a9aba",metalness:.24,roughness:.32})],
  ] as const;
  return {parts,dispose(){for(const [geometry,material] of parts){geometry.dispose();material.dispose();}}};
}

function ActorLayer({network,data,weather}:{network:StreetNetwork;data:CityData;weather:CityWeather}){
  const vehicles=useGLTF(cars,false,false),citizens=useGLTF(people,false,false);
  const pool=useMemo(()=>{
    const rng=random(41083);
    const wear=protectiveWear();
    const lampGeometry=new BoxGeometry(.112,.053,.020);
    const lamps=[lampGeometry.clone().translate(-.22,.245,0),lampGeometry.clone().translate(.22,.245,0)];
    const pair=mergeGeometries(lamps)!;
    const lampMaterial=new MeshBasicMaterial({color:"#fff0cb",toneMapped:false});
    lamps.forEach(lamp=>lamp.dispose());lampGeometry.dispose();
    const carPool:Car[]=Array.from({length:CAR_COUNT},(_,i)=>{
      const length=i%5===4?1.9:1.33;
      const {root}=makeModel(vehicles[i%vehicles.length].scene,length,false);
      const headlights=new Mesh(pair,lampMaterial);headlights.visible=false;headlights.position.z=length*.505;
      root.add(headlights);
      return {root,headlights,at:0,speed:0,yaw:0};
    });
    const walkerPool:Walker[]=Array.from({length:WALK_COUNT},(_,i)=>{
      const source=citizens[i%citizens.length],person=makeModel(source.scene,(.51+rng()*.08),true);
      const mixer=new AnimationMixer(person.model),walking=source.animations.find(clip=>clip.name==="walk");
      const protection=new Group();protection.visible=false;
      for(const [geometry,material] of wear.parts)protection.add(new Mesh(geometry,material));
      person.model.getObjectByName("head")?.add(protection);
      return {root:person.root,protection,mixer,action:walking?mixer.clipAction(walking):undefined,clipOffset:(walking?.duration??0)*rng(),phase:rng()*10,pace:.32+rng()*.15,poseTime:0};
    });
    return {cars:carPool,walkers:walkerPool,rng,wear,pair,lampMaterial,last:-Infinity,density:-1};
  },[vehicles,citizens]);
  useEffect(()=>{
    for(const {action,clipOffset} of pool.walkers)if(action){action.play();action.time=clipOffset;}
    return ()=>{pool.walkers.forEach(walker=>walker.mixer.stopAllAction());pool.wear.dispose();pool.pair.dispose();pool.lampMaterial.dispose();};
  },[pool]);

  useFrame(({camera,clock},delta)=>{
    const {x,y,z}=camera.position,t=clock.elapsedTime,dt=Math.min(delta,.075);
    const dust=stormAt(weather,x,z),density=streetCrowd(dust);
    const active=y<115,walk=y<42,walkRange=density.protected?40:WALK_RANGE,carRange=density.protected?87:CAR_RANGE;
    if(t-pool.last>.48||pool.density!==density.walkers){
      pool.last=t;pool.density=density.walkers;
      const localRoads=active?network.roadsNear(x,z,carRange).filter(edge=>{
        const mx=(edge.from.x+edge.to.x)*.5,mz=(edge.from.z+edge.to.z)*.5;
        return Math.hypot(mx-x,mz-z)<carRange-7;
      }):[];
      for(const [index,car] of pool.cars.entries()){
        if(car.edge&&Math.hypot(car.root.position.x-x,car.root.position.z-z)>carRange)car.edge=undefined;
        if(!active||index>=density.cars){car.edge=undefined;continue;}
        if(car.edge||!localRoads.length)continue;
        const physical=localRoads[Math.floor(pool.rng()*localRoads.length)];
        const edge=pool.rng()>.5?physical:physical.to.edges.find(next=>next.to===physical.from)!;
        const at=edge.length*(.16+pool.rng()*.68);
        if(pool.cars.some(other=>other.edge===edge&&Math.abs(other.at-at)<4))continue;
        car.edge=edge;car.at=at;car.speed=3;car.yaw=Math.atan2(edge.dx,edge.dz);
        car.root.position.set(edge.from.x+edge.dx*at,.09,edge.from.z+edge.dz*at);
      }
      const localPaths=walk?network.pathsNear(x,z,walkRange+10).filter(route=>Math.hypot(route.x-x,route.z-z)<walkRange&&route.length>=5):[];
      const publicPaths=localPaths.filter(path=>path.plaza&&Math.hypot(path.x-x,path.z-z)<33);
      for(const [index,walker] of pool.walkers.entries()){
        if(walker.route&&Math.hypot(walker.root.position.x-x,walker.root.position.z-z)>walkRange+8)walker.route=undefined;
        if(!walk||index>=density.walkers){walker.route=undefined;continue;}
        if(walker.route||!localPaths.length)continue;
        for(let attempt=0;attempt<5;attempt++){
          const paths=attempt===0&&publicPaths.length&&(density.protected||pool.rng()<.52)?publicPaths:localPaths;
          const route=paths[Math.floor(pool.rng()*paths.length)];
          if(pool.walkers.filter(other=>other.route===route).length>=(route.plaza?2:1))continue;
          const {dx,dz,length}=route;
          if(![-.42,-.22,0,.22,.42].every(q=>citySurface(data,route.x+dx*q*length,route.z+dz*q*length)===0))continue;
          walker.route=route;walker.phase=pool.rng()*length;break;
        }
      }
    }
    for(const car of pool.cars){
      let edge=car.edge;
      car.root.visible=Boolean(active&&edge);
      if(!active||!edge)continue;
      let max=Infinity;
      const stop=edge.to.signal;
      if(stop&&car.at<edge.length-signalStop(edge)+.04&&signalColor(stop,edge.axis,t)!=="green")max=edge.length-signalStop(edge);
      for(const other of pool.cars)if(other!==car&&other.edge===edge&&other.at>car.at)max=Math.min(max,other.at-2.4);
      const pace=(edge.kind===0?5.5:edge.kind===1?4.6:3.6)*(1-.48*dust);
      car.speed=MathUtils.damp(car.speed,Math.min(pace,Math.max(0,max-car.at)*2.1),6,dt);
      car.at+=Math.max(0,Math.min(car.speed*dt,max-car.at));
      if(car.at>=edge.length){
        const rest=car.at-edge.length;
        edge=nextRoad(edge,pool.rng());car.edge=edge;car.at=Math.min(rest,edge.length*.9);
      }
      const turn=Math.atan2(edge.dx,edge.dz),diff=Math.atan2(Math.sin(turn-car.yaw),Math.cos(turn-car.yaw));
      car.yaw+=diff*(1-Math.exp(-dt*15));
      const offset=laneOffset(edge);
      car.root.position.set(edge.from.x+edge.dx*car.at-edge.dz*offset,edge.bridge?.111:.085,edge.from.z+edge.dz*car.at+edge.dx*offset);
      car.root.rotation.y=car.yaw;
      car.headlights.visible=stormAt(weather,car.root.position.x,car.root.position.z)>.2;
    }
    for(const walker of pool.walkers){
      const route=walker.route;
      walker.root.visible=Boolean(walk&&route);
      if(!walk||!route)continue;
      const {dx,dz,length}=route;
      walker.phase=(walker.phase+dt*walker.pace)%(length*2);
      const direction=walker.phase<length?1:-1;
      const at=(direction>0?walker.phase:2*length-walker.phase)-length/2;
      walker.root.position.set(route.x+dx*at,.080,route.z+dz*at);
      const distance=Math.hypot(walker.root.position.x-x,walker.root.position.z-z);
      walker.root.visible=distance<walkRange;
      if(!walker.root.visible){walker.poseTime=0;continue;}
      walker.protection.visible=density.protected||stormAt(weather,walker.root.position.x,walker.root.position.z)>=.13;
      walker.root.rotation.y=Math.atan2(dx*direction,dz*direction);
      walker.poseTime+=dt;
      if(distance<16||walker.poseTime>=.082){walker.mixer.update(walker.poseTime*walker.pace/.38);walker.poseTime=0;}
    }
  });
  return <group name="Қала көліктері мен жаяу жүргіншілер" dispose={null}>
    {pool.cars.map((car,i)=><primitive key={i} object={car.root}/>)}
    {pool.walkers.map((walker,i)=><primitive key={i} object={walker.root}/>)}
  </group>;
}

function Signals({network,weather}:{network:StreetNetwork;weather:CityWeather}){
  const meshes=useMemo(()=>{
    const capacity=network.junctionSignals.reduce((n,s)=>n+s.approaches.length,0);
    const object=new Object3D();
    let visible:Junction[]=[],last=-Infinity;
    return {capacity,object,update(x:number,z:number,y:number,time:number,range:number){
      if(time-last<.18)return null;
      visible=y<190?network.signalsNear(x,z,range).filter(s=>Math.hypot(s.node.x-x,s.node.z-z)<range):[];last=time;
      return visible;
    }};
  },[network]);
  const refs=useMemo(()=>({pole:null as import("three").InstancedMesh|null,case:null as import("three").InstancedMesh|null,light:null as import("three").InstancedMesh|null,marks:null as import("three").InstancedMesh|null,color:new Color()}),[]);
  useFrame(({camera,clock})=>{
    const {pole,case:body,light,marks,color}=refs;
    if(!pole||!body||!light||!marks)return;
    const {x,y,z}=camera.position,time=clock.elapsedTime,shape=meshes.object;
    const visible=meshes.update(x,z,y,time,stormAt(weather,x,z)>.46?93:SIGNAL_RANGE);
    if(!visible)return;
    let index=0;
    for(const {node,approaches} of visible)for(const edge of approaches){
      const incoming=edge.to.edges.find(option=>option.to===node)!;
      const colorNow=signalColor(node.signal!,incoming.axis,time);
      const stop=Math.min(edge.length*.80,signalStop(incoming));
      const side=laneOffset(edge)*2.6+.25;
      const px=node.x+edge.dx*stop+edge.dz*side,pz=node.z+edge.dz*stop-edge.dx*side;
      shape.rotation.set(0,Math.atan2(edge.dx,edge.dz),0);
      shape.position.set(px,.71,pz);shape.scale.set(1,1,1);shape.updateMatrix();pole.setMatrixAt(index,shape.matrix);
      shape.position.y=1.43;shape.updateMatrix();body.setMatrixAt(index,shape.matrix);
      for(const [lamp,key] of (["red","amber","green"] as const).entries()){
        shape.position.set(px+edge.dx*.084,1.57-lamp*.125,pz+edge.dz*.084);shape.updateMatrix();light.setMatrixAt(index*3+lamp,shape.matrix);
        light.setColorAt(index*3+lamp,color.set(colorNow===key?lampColors[key]:"#242b34").multiplyScalar(colorNow===key?1.9:.7));
      }
      const off=laneOffset(edge);
      shape.position.set(node.x+edge.dx*stop+edge.dz*off,.087,node.z+edge.dz*stop-edge.dx*off);
      shape.scale.set(off*2.05,1,1);shape.updateMatrix();marks.setMatrixAt(index,shape.matrix);
      index++;
    }
    for(const object of [pole,body,marks,light]){object.count=object===light?index*3:index;object.instanceMatrix.needsUpdate=true;}
    if(light.instanceColor)light.instanceColor.needsUpdate=true;
  });
  return <group name="Бағдаршамдар">
    <instancedMesh ref={node=>{refs.pole=node;}} args={[undefined,undefined,meshes.capacity]} frustumCulled={false} count={0}><cylinderGeometry args={[.045,.062,1.42,7]}/><meshStandardMaterial color="#6e7e80" metalness={.45} roughness={.62}/></instancedMesh>
    <instancedMesh ref={node=>{refs.case=node;}} args={[undefined,undefined,meshes.capacity]} frustumCulled={false} count={0}><boxGeometry args={[.19,.41,.16]}/><meshStandardMaterial color="#1e292d" roughness={.7}/></instancedMesh>
    <instancedMesh ref={node=>{refs.light=node;}} args={[undefined,undefined,meshes.capacity*3]} frustumCulled={false} count={0}><circleGeometry args={[.061,12]}/><meshBasicMaterial toneMapped={false}/></instancedMesh>
    <instancedMesh ref={node=>{refs.marks=node;}} args={[undefined,undefined,meshes.capacity]} frustumCulled={false} count={0}><boxGeometry args={[1,.006,.13]}/><meshStandardMaterial color="#ebeadf" roughness={.92}/></instancedMesh>
  </group>;
}

export default function CityTraffic({data,weather}:{data:CityData;weather:CityWeather}){
  const network=useMemo(()=>buildCityTraffic(data),[data]);
  return <><Signals network={network} weather={weather}/><Suspense fallback={null}><ActorLayer network={network} data={data} weather={weather}/></Suspense></>;
}
