"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Camera, Footprints, Globe2, MapPin, Mountain, Pause, Plane, Play, RotateCcw, Satellite, Sprout, TriangleAlert, Wind } from "lucide-react";
import { ACESFilmicToneMapping, BackSide, Color, DirectionalLight, PCFSoftShadowMap, Vector3, type ShaderMaterial } from "three";
import { CITY_DEPTH, CITY_WIDTH, WORLD_METERS_PER_UNIT, alignLandmarks, cityLandmarks, cityLocation, citySoil, citySurface, countryDestination, isCityPlantingLand, landmarkSpawn, loadCityData, nearestStreet, type CityData, type CityLandmark } from "@/lib/city-geography";
import { phaseLabel, plantStress, SCENARIO_SECONDS, smooth, type Point, type ScenarioStatus } from "@/lib/model";
import type { TreeSpecies } from "@/lib/recovery";
import { waterPercent } from "@/lib/aral";
import { cityWeather, stormAt, stormVisibility, type CityWeather } from "@/lib/city-storm";
import type { ExploreInput, ExplorePosition } from "@/lib/scene-types";
import { daylightAt } from "@/lib/city-clock";
import { assetUrl } from "@/lib/deployment";
import ExplorePlayer from "./ExplorePlayer";
import GeoWorld, { makeCityBasemap } from "./GeoWorld";
import CityTraffic from "./CityTraffic";
import CityStorm from "./CityStorm";
import Nursery from "./Nursery";
import RecoveryPanel, { type RecoveryControls } from "./RecoveryPanel";
import { CitySaplings, CountryPlanting } from "./CountryPlanting";
import CityCourtyards from "./CityCourtyards";
import { cityCourtyardAt, cityCourtyards, courtyardHasSoil, courtyardWidth, courtyardDepth } from "@/lib/courtyards";

type Props={progress:number;status:ScenarioStatus;direction:number;speed:number;cityTime:number;onScenario:()=>void;onReset:()=>void;onLab:()=>void;recovery:RecoveryControls;selectedSpecies:TreeSpecies|null;onSpecies:(kind:TreeSpecies|null)=>void;onPlantTree:(p:Point,site:{suitable:boolean;urban:boolean;courtyard:boolean})=>boolean};
const defaultLandmark=cityLandmarks[0];
const noBarriers:never[]=[];
const simpleInput=():ExploreInput=>({forward:false,back:false,left:false,right:false,up:false,down:false,reset:0});
const noAction=()=>{};
const cityX=(x:number)=>x/CITY_WIDTH*100+50;
const cityZ=(z:number)=>z/CITY_DEPTH*100+50;
const courtDestinations:CityLandmark[]=cityCourtyards.map(court=>({...countryDestination,...court,id:`court-${court.id}`,shape:"court",name:`${court.name} · Аула`,short:`${court.name} · Аула`,foot:[courtyardWidth,courtyardDepth]}));

const skyVertex=`varying vec3 skyDirection;
  void main() { skyDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const skyFragment=`varying vec3 skyDirection;
  uniform vec3 horizonColor;
  uniform vec3 zenithColor;
  uniform float night;
  uniform float dusk;
  uniform float sunHeight;
  void main(){
    vec3 direction=normalize(skyDirection);
    float up=direction.y;
    vec3 color=mix(horizonColor,zenithColor,smoothstep(-.05,.65,up));
    vec3 sun=normalize(vec3(-.64,max(.01,sunHeight)*.76,.40));
    float light=max(0.,dot(direction,sun));
    color+=vec3(.25,.10,.029)*pow(light,12.)*dusk+vec3(.12,.09,.063)*pow(light,27.)*(1.-night);
    vec2 sphere=vec2(atan(direction.z,direction.x)*266.,up*328.);
    vec2 cell=floor(sphere);
    float value=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
    float star=(1.-smoothstep(.015,.19+length(fwidth(sphere))*.20,length(fract(sphere)-.5)))*step(.992,value);
    color+=vec3(.44,.59,.79)*star*night*smoothstep(.05,.38,up);
    float moon=dot(direction,normalize(vec3(.36,.52,-.72)));
    color+=vec3(.97,.91,.71)*night*(.72*smoothstep(.99946,.99958,moon)+.14*pow(max(0.,moon),120.));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

function CitySky({weather,time}:{weather:CityWeather;time:ReturnType<typeof daylightAt>}){
  const sky=useRef<import("three").Mesh>(null);
  const material=useRef<ShaderMaterial>(null);
  const colors=useMemo(()=>({horizonColor:{value:new Color()},zenithColor:{value:new Color()},night:{value:0},dusk:{value:0},sunHeight:{value:0}}),[]);
  const base=useMemo(()=>({
    horizon:new Color("#243451").lerp(new Color("#d9e9e6"),time.day).lerp(new Color("#b67162"),time.dusk*.36),
    zenith:new Color("#081126").lerp(new Color("#649bd2"),time.day),
    dustHorizon:new Color("#5f3c29").lerp(new Color("#ad733d"),time.day),
    dustZenith:new Color("#432a24").lerp(new Color("#9a5929"),time.day),
  }),[time]);
  useFrame(({camera})=>{
    sky.current?.position.copy(camera.position);
    const dust=smooth(0,.78,stormAt(weather,camera.position.x,camera.position.z))*(1-smooth(70,280,camera.position.y));
    colors.horizonColor.value.copy(base.horizon).lerp(base.dustHorizon,dust);
    colors.zenithColor.value.copy(base.zenith).lerp(base.dustZenith,dust);
    if(material.current){
      material.current.uniforms.night.value=time.night*(1-dust);
      material.current.uniforms.dusk.value=time.dusk*(1-dust*.85);
      material.current.uniforms.sunHeight.value=time.sun;
    }
  });
  return <mesh ref={sky} frustumCulled={false} renderOrder={-100}><sphereGeometry args={[920,24,16]}/><shaderMaterial ref={material} side={BackSide} depthWrite={false} fog={false} uniforms={colors} vertexShader={skyVertex} fragmentShader={skyFragment}/></mesh>;
}

function CityLighting({weather,time}:{weather:CityWeather;time:ReturnType<typeof daylightAt>}){
  const sun=useRef<DirectionalLight>(null),previous=useRef([Infinity,Infinity,Infinity]);
  const gl=useThree(state=>state.gl);
  useEffect(()=>{
    const original=gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate=false;
    return ()=>{gl.shadowMap.autoUpdate=original;};
  },[gl]);
  useFrame(({camera,controls})=>{
    const light=sun.current;if(!light)return;
    const target=controls && "target" in controls?controls.target as Vector3:camera.position;
    const dust=stormAt(weather,target.x,target.z)*(1-smooth(65,240,camera.position.y));
    light.intensity=.24+2.29*time.day*(1-.81*dust);
    const shadows=camera.position.y<115&&dust<.63;
    if(light.castShadow!==shadows){light.castShadow=shadows;previous.current[0]=Infinity;}
    if(!shadows)return;
    const x=Math.round(target.x/20)*20,z=Math.round(target.z/20)*20;
    if(previous.current[0]===x&&previous.current[1]===z&&previous.current[2]===time.hour)return;
    previous.current=[x,z,time.hour];
    light.target.position.set(x,0,z);light.target.updateMatrixWorld();
    const angle=(time.hour-12)*Math.PI/12;
    light.position.set(x+Math.sin(angle)*65-23,Math.max(34,28+time.sun*61),z+49);
    gl.shadowMap.needsUpdate=true;
  });
  return <>
    <hemisphereLight args={[new Color("#98b6f2").lerp(new Color("#c1e2ff"),time.day),new Color("#45435d").lerp(new Color("#8a735d"),time.day),.42+time.day*.93]}/>
    <directionalLight ref={sun} color={new Color("#9eb7ed").lerp(new Color("#fff1d6").lerp(new Color("#eeae79"),time.dusk*.80),time.day)} position={[-66,84,44]} castShadow
      shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-95} shadow-camera-right={95}
      shadow-camera-top={95} shadow-camera-bottom={-95} shadow-camera-near={12} shadow-camera-far={275}
      shadow-normalBias={.075} shadow-bias={-.00024}/>
  </>;
}

function Overview({selected,planting}:{selected:CityLandmark|null;planting:boolean}){
  const camera=useThree(s=>s.camera),size=useThree(s=>s.size);
  const view=useRef<React.ComponentRef<typeof OrbitControls>>(null);
  useEffect(()=>{
    const controls=view.current;
    if(!controls)return;
    if(selected){
      controls.target.set(selected.x,1.8,selected.z);
      const front=selected.angle+.5;
      const distance=selected.shape==="park"?80:selected.shape==="outskirts"?55:selected.shape==="court"?12:Math.max(20,Math.min(56,selected.foot[0]*1.42));
      camera.position.set(selected.x+Math.sin(front)*distance,distance*(selected.shape==="outskirts"||selected.shape==="court"?.80:.58),selected.z+Math.cos(front)*distance);
    }else{
      controls.target.set(0,0,0);
      const fit=Math.max(1,1.42*size.height/Math.max(1,size.width));
      camera.position.set(320*fit,5050*fit,2180*fit);
    }
    controls.update();
  },[camera,selected,size.width,size.height]);
  return <OrbitControls ref={view} makeDefault enableDamping enablePan={!planting} minDistance={12} maxDistance={9500} maxPolarAngle={Math.PI*.48} screenSpacePanning={false}/>;
}

function CityResolution({storm}:{storm:boolean}){
  const setDpr=useThree(state=>state.setDpr);
  useEffect(()=>{
    const cap=Math.min(window.devicePixelRatio||1,1.4);
    setDpr(storm?Math.min(1.05,cap):cap);
  },[setDpr,storm]);
  return null;
}

export default function GeoCity({progress,status,direction,speed,cityTime,onScenario,onReset,onLab,recovery,selectedSpecies,onSpecies,onPlantTree}:Props){
  const time=useMemo(()=>daylightAt(cityTime),[cityTime]);
  const [data,setData]=useState<CityData|null>(null),[failed,setFailed]=useState(false);
  const [layer,setLayer]=useState<"3d"|"satellite">("3d"),[destination,setDestination]=useState("");
  const [explore,setExplore]=useState(false),[flying,setFlying]=useState(false),[webgl,setWebgl]=useState(true),[districts,setDistricts]=useState(true);
  const [location,setLocation]=useState(""),[street,setStreet]=useState(""),[altitude,setAltitude]=useState(0);
  const [travelPosition,setTravelPosition]=useState<{x:number;z:number}|null>(null);
  const [imageMissing,setImageMissing]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [nursery,setNursery]=useState(false),[footprints,setFootprints]=useState(false);
  const input=useRef<ExploreInput>(simpleInput()),root=useRef<HTMLDivElement>(null),mini=useRef<HTMLCanvasElement>(null);
  const position=useRef<ExplorePosition|null>(null);
  useEffect(()=>{
    let active=true;
    loadCityData().then(value=>{if(active)setData(value);}).catch(()=>{if(active)setFailed(true);});
    const canvas=document.createElement("canvas");setWebgl(!!canvas.getContext("webgl2"));
    canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    return ()=>{active=false;};
  },[attempt]);
  const places=data?alignLandmarks(data).places:cityLandmarks;
  const selected=destination==="outskirts"?countryDestination:places.find(place=>place.id===destination)??courtDestinations.find(court=>court.id===destination)??null;
  const place=selected??places[0]??defaultLandmark;
  const trees=useMemo(()=>recovery.trees.filter(tree=>tree.map==="city"),[recovery.trees]);
  const planting=nursery&&selectedSpecies!==null;
  const outlines=useMemo(()=>{
    if(!data||!footprints)return "";
    const paths=[];
    for(const [,,ring] of data.buildings)paths.push(`M${ring.join(" ")}Z`);
    return paths.join("");
  },[data,footprints]);
  const world=useMemo(()=>data?{spawn:landmarkSpawn(data,place),surface:(x:number,z:number)=>citySurface(data,x,z)}:undefined,[data,place]);
  const weather=useMemo(()=>cityWeather(progress,speed,direction),[progress,speed,direction]);
  const observer=explore?(travelPosition??place):selected;
  const local=observer?stormAt(weather,observer.x,observer.z):0;
  const toggleFlight=useMemo(()=>()=>setFlying(value=>!value),[]);
  useEffect(()=>{
    if(!explore)return;
    const handler=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(nursery){setNursery(false);onSpecies(null);return;}setExplore(false);setFlying(false);}};
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    document.addEventListener("keydown",handler);
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",handler);};
  },[explore,nursery,onSpecies]);
  useEffect(()=>{
    if(!explore||!data)return;
    const canvas=mini.current,ctx=canvas?.getContext("2d");if(!canvas||!ctx)return;
    const map=makeCityBasemap(data),span=138;
    const update=()=>{
      const p=position.current;if(!p)return;
      setLocation(cityLocation(data,p.x,p.z));setStreet(nearestStreet(data,p.x,p.z));setAltitude(Math.max(0,Math.round(p.y*WORLD_METERS_PER_UNIT)));
      setTravelPosition(last=>last&&Math.abs(last.x-p.x)+Math.abs(last.z-p.z)<2?last:{x:p.x,z:p.z});
      const sx=map.width/CITY_WIDTH,sy=map.height/CITY_DEPTH;
      ctx.fillStyle="#394a46";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(map,(p.x-span/2+CITY_WIDTH/2)*sx,(p.z-span/2+CITY_DEPTH/2)*sy,span*sx,span*sy,0,0,canvas.width,canvas.height);
      ctx.save();ctx.translate(70,70);ctx.rotate(p.yaw);ctx.fillStyle="#dcff9b";ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,7);ctx.lineTo(0,3);ctx.lineTo(-7,7);ctx.closePath();ctx.fill();ctx.restore();
    };
    update();const timer=window.setInterval(update,125);return ()=>window.clearInterval(timer);
  },[explore,data]);

  function enter(){
    if(!world||!webgl)return;
    input.current=simpleInput();position.current=world.spawn;setTravelPosition(world.spawn);setFlying(world.spawn.y>0);setLayer("3d");setExplore(true);
  }
  function focusCharacter(){root.current?.querySelector<HTMLCanvasElement>("canvas[tabindex]")?.focus({preventScroll:true});}
  function changeLayer(next:typeof layer){setExplore(false);setFlying(false);setLayer(next);}
  function openNursery(){setLayer("3d");setNursery(true);}
  function closeNursery(){setNursery(false);onSpecies(null);focusCharacter();}
  function showOutskirts(){setExplore(false);setFlying(false);setLayer("3d");setDestination("outskirts");setNursery(true);}
  function placeTree(point:Point){if(data&&onPlantTree(point,{urban:!isCityPlantingLand(point),courtyard:!!cityCourtyardAt(point),suitable:citySoil(data,point)&&courtyardHasSoil(point)})){setNursery(false);focusCharacter();}}
  const satellite=layer==="satellite"||!webgl;
  const scenarioName=status==="running"?"Кідірту":status==="paused"?"Жалғастыру":status==="done"?"Қайта іске қосу":"Сценарийді іске қосу";
  const scenarioPhase=status==="paused"?"Сценарий кідіртілді":weather.strength>.12?(status==="done"?"Тұзды шаң · қала үстінде":"Тұзды шаң майданы"):phaseLabel(progress);
  return <div ref={root} className={"geo-city"+(explore?" geo-walking":"")}>
    <div className="geo-toolbar">
      <div className="geo-views" aria-label="Қала картасының режимі">
        <button type="button" aria-pressed={!satellite} disabled={!webgl} onClick={()=>changeLayer("3d")}><Globe2 size={15}/> 3D қала</button>
        <button type="button" aria-pressed={satellite} onClick={()=>changeLayer("satellite")}><Satellite size={15}/> Спутник</button>
        {satellite&&<button type="button" aria-pressed={districts} onClick={()=>setDistricts(value=>!value)}>Шағын аудандар</button>}
        {satellite&&<button type="button" aria-pressed={footprints} onClick={()=>setFootprints(value=>!value)}>Ғимарат контурлары</button>}
      </div>
      <div className="geo-actions"><button type="button" onClick={showOutskirts} disabled={!data||!webgl}><Mountain size={15}/>Қала сырты</button><button type="button" className="nursery-trigger" aria-expanded={nursery} onClick={nursery?closeNursery:openNursery} disabled={!data||!webgl}><Sprout size={15}/>Көшеттер</button><button type="button" className="geo-walk" onClick={explore?()=>{setExplore(false);setFlying(false);}:enter} disabled={!data||!webgl}>
        {explore?<Globe2 size={16}/>:<Footprints size={16}/>} {explore?"Картаға оралу":"Серуендеу"}
      </button>{explore&&<><button className="geo-storm-start" type="button" onClick={()=>{onScenario();focusCharacter();}}>{status==="running"?<Pause size={14}/>:<Play size={14}/>} {scenarioName}</button>
        {status!=="idle"&&<button type="button" aria-label="Сценарийді бастапқы күйге қайтару" title="Сценарийді бастапқы күйге қайтару" onClick={()=>{onReset();focusCharacter();}}><RotateCcw size={14}/></button>}</>}</div>
    </div>
    <div className={"geo-stage"+(explore?" geo-exploring":"")+(satellite?" geo-satellite":"")}>
      {satellite?<>
        <div className="geo-satellite-map" style={{aspectRatio:CITY_WIDTH/CITY_DEPTH}}>
          {!imageMissing&&<img src={assetUrl("/geo/sentinel-2025.jpg")} alt="Қызылорданың Sentinel-2 спутниктік көрінісі" onError={()=>setImageMissing(true)}/>}
          <svg viewBox={`0 0 ${CITY_WIDTH} ${CITY_DEPTH}`} role="img" aria-label="Қызылорданың көшелері, өзені және аудандары" preserveAspectRatio="none">
            <g transform={`translate(${CITY_WIDTH/2} ${CITY_DEPTH/2})`}>
              {outlines&&<path d={outlines} fill="#cce7b1" fillOpacity=".51" stroke="#141e1a" strokeWidth=".8"/>}
              {selected?.outline&&<path d={`M${selected.outline.join(" ")}Z`} fill="#e8ff9c" stroke="#e8ff9c" strokeWidth="9"/>}
              {imageMissing&&data?.water.map((rings,i)=><path key={i} d={rings.map(ring=>"M"+ring.join(" ")+"Z").join("")} fill="#367d87" fillRule="evenodd"/>)}
              {data?.roads.filter(([kind])=>kind<=2).map(([kind,,,points],i)=><polyline key={i} points={points.join(" ")} fill="none" stroke={kind===0?"#f3d58f":"#e5e2cb"} strokeWidth={[6.5,4,2.3][kind]} opacity={imageMissing?.9:kind<2?.62:.42}/>)}
              {districts&&data?.districts.map(([name,points],i)=>{
                const x=points.filter((_,k)=>k%2===0),z=points.filter((_,k)=>k%2===1),cx=x.reduce((sum,v)=>sum+v,0)/x.length,cz=z.reduce((sum,v)=>sum+v,0)/z.length;
                return <g key={i}><polygon points={points.join(" ")} fill="#9fddac" fillOpacity=".10" stroke="#b5f1bb" strokeWidth="6" strokeDasharray="15 8"/>
                  <text x={cx} y={cz} textAnchor="middle" fontSize="83" fill="#f4f6de" stroke="#161e24" strokeWidth="12" paintOrder="stroke">{name}</text></g>;
              })}
            </g>
          </svg>
          {places.map((p,i)=><button key={p.id} style={{left:cityX(p.x)+"%",top:cityZ(p.z)+"%"}} title={p.name} className="geo-pin" aria-label={p.name} aria-pressed={p.id===selected?.id} onClick={()=>setDestination(p.id)}>{i+1}</button>)}
        </div>
      </>:data?<Canvas aria-label="Қызылорданың географиялық 3D моделі" camera={{fov:47,near:2,far:13000,position:[420,4020,2490]}}
        shadows={{type:PCFSoftShadowMap}} dpr={[1,1.4]} gl={{antialias:true,powerPreference:"high-performance",toneMapping:ACESFilmicToneMapping,toneMappingExposure:1.00}} onCreated={({gl})=>{
        gl.domElement.addEventListener("webglcontextlost",event=>{
          if(!gl.domElement.isConnected)return;
          event.preventDefault();setWebgl(false);setExplore(false);
        },{once:true});
      }}>
        <color attach="background" args={[new Color("#151e38").lerp(new Color("#a7c6d6"),time.day)]}/>
        {(explore||selected)&&<CitySky weather={weather} time={time}/>}
        <CityResolution storm={weather.strength>.36}/>
        <CityLighting weather={weather} time={time}/>
        <GeoWorld data={data} stress={plantStress(progress)} night={time.night} weather={weather}/>
        <CityCourtyards night={time.night}/>
        <CountryPlanting visible={selected?.id==="outskirts"||planting}/>
        <CitySaplings data={data} trees={trees} year={recovery.year} speed={speed} direction={direction} selected={recovery.tree?.id??null} species={planting?selectedSpecies:null} onPlace={placeTree}/>
        <CityTraffic data={data} weather={weather}/>
        {explore&&world?<ExplorePlayer world={world} session={{flying,input,toggleFlight,onPosition:p=>{position.current=p;},openNursery}} barriers={noBarriers} onBearing={noAction}/>:<Overview selected={selected} planting={planting}/>}
        <CityStorm weather={weather} paused={status==="paused"} night={time.night}/>
      </Canvas>:<div className="geo-loading" role="status">{failed?<><TriangleAlert size={18}/> Карта жүктелмеді <button type="button" onClick={()=>{setFailed(false);setAttempt(value=>value+1);}}>Қайталау</button></>:"Қала геометриясы жүктеліп жатыр…"}</div>}
      {explore?<>
        <span className="geo-place-label"><MapPin size={16}/><span>{location||place.short}{street&&<small>{street}</small>}</span></span>
        <canvas ref={mini} width="140" height="140" className="geo-mini" aria-label="Кейіпкердің картадағы орны"/>
        <div className="geo-explore-tools">
          <button type="button" aria-pressed={flying} onClick={()=>{toggleFlight();focusCharacter();}}><Plane size={16}/>{flying?"Қону":"Ұшу"}<kbd>F</kbd></button>
          <button type="button" onClick={()=>{input.current.reset++;focusCharacter();}}><RotateCcw size={15}/>Бастапқы орын<kbd>R</kbd></button>
          {flying&&<span>{altitude} м</span>}
        </div>
        <div className="geo-shortcuts">WASD · жүру &nbsp; Shift · жүгіру {flying&&" · Space / C · биіктік"} &nbsp; E · көшеттер &nbsp; T · уақыт &nbsp; Esc · карта</div>
        <div className="geo-touch" aria-label="Қозғалу">
          {([["forward","↑"],["left","←"],["back","↓"],["right","→"],...(flying?[["up","＋"],["down","−"]]:[])] as ["forward"|"left"|"back"|"right"|"up"|"down",string][]).map(([key,text])=><button key={key} type="button" onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);input.current[key]=true;}} onLostPointerCapture={()=>{input.current[key]=false;}}>{text}</button>)}
        </div>
      </>:<span className="geo-place-label">{selected?<><Camera size={15}/>{selected.short}</>:<><MapPin size={15}/>Қызылорда · 12,5 × 13,7 км</>}</span>}
      {!satellite&&nursery&&<Nursery selected={selectedSpecies} onSelect={onSpecies} onClose={closeNursery} onOutskirts={showOutskirts}/>}
      {!satellite&&recovery.notice&&<span className="geo-plant-notice" role="status">{recovery.notice}</span>}
      {status!=="idle"&&<div className={"geo-storm-readout"+(weather.strength>.16?" storm-on":"")}>
        <b><Wind size={15}/>{scenarioPhase}</b>
        <span>Арал суы {waterPercent(progress)}% · {speed} м/с {observer&&local>.07&&` · Көріну ≈ ${stormVisibility(local)} м`}</span>
        <progress value={Math.round(progress*SCENARIO_SECONDS)} max={SCENARIO_SECONDS} aria-label="Сценарийдің орындалуы"/>
      </div>}
      <div className="geo-credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://cloudless.eox.at/" target="_blank" rel="noreferrer">EOxCloudless · modified Copernicus Sentinel data 2025</a></div>
    </div>
    <div className="geo-footer">
      <label htmlFor="geo-destination"><MapPin size={15}/> Көрікті жерлер</label>
      <select id="geo-destination" value={destination} onChange={e=>{setExplore(false);setFlying(false);setDestination(e.currentTarget.value);}}>
        <option value="">Бүкіл қала</option>{places.map((p,i)=><option key={p.id} value={p.id}>{i+1}. {p.short}</option>)}
        <optgroup label="Шағын аудан аулалары">{courtDestinations.map(court=><option key={court.id} value={court.id}>{court.short}</option>)}</optgroup>
        <option value="outskirts">Қала сыртындағы көшет алқабы</option>
      </select>
      {selected?.url&&<a href={selected.url} target="_blank" rel="noreferrer" className="geo-address">{selected.address} ↗</a>}
      <button type="button" className="geo-lab-link" onClick={onLab}>Шаң мен көшет сценарийі →</button>
    </div>
    {!satellite&&recovery.tree?.map==="city"&&<div className="geo-recovery"><RecoveryPanel controls={recovery} variant="map"/></div>}
  </div>;
}
