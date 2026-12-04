"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Building2, Waves, Maximize2, Minimize2, Plus, Minus, LocateFixed, Layers3, Scan, Focus, Mountain, Leaf, MousePointer2, LoaderCircle, MapPin, Footprints, Map, ShieldAlert, Sprout } from "lucide-react";
import { drawSeaInset, waterPercent } from "@/lib/aral";
import { phaseLabel, SCENARIO_SECONDS, zones, type BarrierKind, type CameraMove, type ScenarioStatus, type View } from "@/lib/model";
import type { ExploreInput, ExplorePosition, SceneProps } from "@/lib/scene-types";
import { SPAWN } from "@/lib/explore";
import ExploreHUD from "./ExploreHUD";
import RecoveryPanel, { type RecoveryControls } from "./RecoveryPanel";
import Nursery from "./Nursery";
import { species, type TreeSpecies } from "@/lib/recovery";
const CityScene=dynamic(()=>import("./CityScene"),{ssr:false,loading:()=> <div className="map-loading"><LoaderCircle className="spin" size={23}/>Кеңістік моделі жүктеліп жатыр…</div>});
function SeaInset({progress,onOpen}:{progress:number;onOpen:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null),step=Math.round(progress*65);
  useEffect(()=>{const c=ref.current,ctx=c?.getContext("2d");if(c&&ctx)drawSeaInset(ctx,c.width,c.height,step/65);},[step]);
  return <button type="button" className="sea-inset" onClick={onOpen} aria-label="Арал теңізінің аймақтық моделін ашу">
    <span className="inset-title"><Waves size={13}/>Арал теңізі<Maximize2 size={10}/></span>
    <canvas ref={ref} width="234" height="108" aria-hidden="true"/>
    <span className="inset-value"><i/>Су айдыны <b>{waterPercent(progress)}%</b></span>
  </button>;
}
type Props=Omit<SceneProps,"showRisk"|"onPlantTree">&{status:ScenarioStatus;mode:BarrierKind|null;onView:(v:View)=>void;onZoom:(f:number)=>void;onScenario:()=>void;notice:string;
  recovery:RecoveryControls;onSpecies:(species:TreeSpecies|null)=>void;onPlantTree:(...args:Parameters<SceneProps["onPlantTree"]>)=>boolean;
};
export default function MapPanel(p:Props){
  const [expanded,setExpanded]=useState(false);
  const [roaming,setRoaming]=useState(false),[flying,setFlying]=useState(false);
  const [nurseryOpen,setNurseryOpen]=useState(false);
  const [riskOverride,setRiskOverride]=useState<boolean|null>(null);
  const showRisk=riskOverride??p.progress>=.55;
  const fullButton=useRef<HTMLButtonElement>(null),roamButton=useRef<HTMLButtonElement>(null);
  const position=useRef<ExplorePosition>({...SPAWN});
  const input=useRef<ExploreInput>({forward:false,back:false,left:false,right:false,up:false,down:false,reset:0});
  const savePosition=useCallback((value:ExplorePosition)=>{position.current=value;},[]);
  const toggleFlight=useCallback(()=>setFlying(value=>!value),[]);
  const openNursery=()=>nurseryOpen?closeNursery():setNurseryOpen(true);
  function closeNursery(){setNurseryOpen(false);p.onSpecies(null);}
  function showOutskirts(){
    if(roaming){setRoaming(false);setFlying(false);}
    p.onView("outskirts");
  }
  function plantTree(point:Parameters<SceneProps["onPlantTree"]>[0]){
    if(p.onPlantTree(point))setNurseryOpen(false);
  }
  const exitRoam=useCallback(()=>{
    setRoaming(false);setFlying(false);
    input.current={forward:false,back:false,left:false,right:false,up:false,down:false,reset:0};
    roamButton.current?.focus();
  },[]);
  const fullscreen=roaming||expanded;
  useEffect(()=>{
    if(!fullscreen)return;
    const close=(e:KeyboardEvent)=>{
      if(e.key!=="Escape")return;
      if(roaming)exitRoam();
      else{setExpanded(false);fullButton.current?.focus();}
    };
    const overflow=document.body.style.overflow;document.body.style.overflow="hidden";document.addEventListener("keydown",close);
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",close);};
  },[fullscreen,roaming,exitRoam]);
  function toggleRoam(){
    if(roaming){exitRoam();return;}
    if(p.cameraMove.view!=="city")p.onView("city");
    setExpanded(false);setFlying(false);position.current={...SPAWN};setRoaming(true);
  }
  const view=p.cameraMove.view,aral=view==="aral",outskirts=view==="outskirts";
  const choosing=nurseryOpen&&!aral&&!!p.selectedSpecies;
  const home=useCallback(()=>p.onView(aral?"aral":"city"),[p.onView,aral]);
  const stage=p.status==="paused"?"Уақытша тоқтатылды":p.status==="running"&&p.progress===0?"Арал суы тартылып жатыр":phaseLabel(p.progress);
  const seconds=Math.round(p.progress*SCENARIO_SECONDS);
  const presets:{label:string;icon:typeof Scan;view:CameraMove["view"]}[]=[{label:"Жалпы көрініс",icon:Scan,view:"city"},{label:"Аула іші",icon:Focus,view:"court"},{label:"Тұзды аймақ",icon:Layers3,view:"salt"},{label:"Қала сырты",icon:Mountain,view:"outskirts"}];
  return <section id="map-panel" className={"panel map-panel "+(fullscreen?"expanded ":"")+(roaming?"roaming":"")} aria-labelledby="map-title">
    <div className="map-head"><div className="section-head"><Box size={18} className="aqua-ink"/><h2 id="map-title">{roaming?"Қызылордада серуен":"Кеңістік картасы"}</h2></div>
      <div className="map-head-tools">{!roaming&&!aral&&<button type="button" className="roam-entry nursery-trigger" onClick={openNursery} aria-label="Көшеттер" aria-expanded={nurseryOpen}><Sprout size={16}/><span>Көшеттер</span></button>}<button type="button" ref={roamButton} className="roam-entry" onClick={toggleRoam} aria-pressed={roaming}>
        {roaming?<Map size={16}/>:<Footprints size={16}/>}<span>{roaming?"Картаға оралу":"Қалада серуендеу"}</span>{roaming&&<kbd>Esc</kbd>}
      </button>{!roaming&&<><div className="segmented" aria-label="Карта аумағы">
        <button type="button" aria-pressed={!aral} className={!aral?"selected":""} onClick={()=>p.onView("city")}><Building2 size={14}/>Қала</button>
        <button type="button" aria-pressed={aral} className={aral?"selected":""} onClick={()=>p.onView("aral")}><Waves size={14}/>Арал</button>
      </div><button type="button" ref={fullButton} className="icon-button fullscreen" aria-label={expanded?"Жинау":"Картаны кеңейту"} title={expanded?"Жинау":"Картаны кеңейту"} onClick={()=>setExpanded(s=>!s)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button></>}</div>
    </div>
    <div className={"map-view "+(choosing||(p.planting&&!roaming)?"plant-mode":"")} tabIndex={roaming?undefined:0} aria-label={choosing?"Көшет отырғызу үшін картадан топырақты таңдаңыз.":roaming?"Қаланы зерттеу":p.planting?"Картадан жер таңдаңыз. Enter пернесі таңдалған аулаға қорғаныс орнатады.":"Үшөлшемді карта. Ракурс пен масштабты төмендегі батырмалармен өзгертіңіз."}
      onKeyDown={e=>{
        if(e.target!==e.currentTarget||e.key!=="Enter")return;
        if(choosing){e.preventDefault();plantTree(outskirts?{x:70,z:-23}:zones[p.cameraMove.zone]);}
        else if(p.planting){e.preventDefault();p.onPlace(zones[p.cameraMove.zone]);}
      }}>
      <CityScene cameraMove={p.cameraMove} speed={p.speed} direction={p.direction} progress={p.progress} cityTime={p.cityTime} salinity={p.salinity&&!roaming} barriers={p.barriers} planting={p.planting&&!roaming} paused={p.paused} onPlace={p.onPlace} probe={p.probe}
        trees={p.trees} year={p.year} selectedTree={p.selectedTree} selectedSpecies={choosing?p.selectedSpecies:null} onPlantTree={plantTree}
        showRisk={showRisk&&!roaming}
        explore={roaming?{flying,input,toggleFlight,onPosition:savePosition,openNursery}:undefined}/>
      <div className="map-vignette"/>
      {roaming?<ExploreHUD flying={flying} progress={p.progress} speed={p.speed} direction={p.direction} status={p.status} input={input} position={position} recovery={p.recovery}
        onFlight={()=>{toggleFlight();focusPlayer();}} onReset={()=>{input.current.reset++;focusPlayer();}}
        onScenario={()=>{p.onScenario();focusPlayer();}} onPlant={openNursery} nurseryOpen={nurseryOpen}/>:<>
      <div className={"map-state "+(p.progress>.55?"warning":"")} aria-live="polite"><i/>{outskirts?"Қала сыртындағы алқап":stage}</div>
      <div className="zoom-tools"><button type="button" aria-label="Жақындату" title="Жақындату" onClick={()=>p.onZoom(1.22)}><Plus size={17}/></button>
        <button type="button" aria-label="Алыстату" title="Алыстату" onClick={()=>p.onZoom(1/1.22)}><Minus size={17}/></button>
        <button type="button" aria-label="Көріністі ортаға келтіру" title="Көріністі ортаға келтіру" onClick={home}><LocateFixed size={16}/></button></div>
      {!aral&&!outskirts?<SeaInset progress={p.progress} onOpen={()=>p.onView("aral")}/>:<button type="button" className="back-city" onClick={()=>p.onView("city")}><MapPin size={14}/>Қызылордаға оралу</button>}
      {aral&&<div className="sea-readout"><Waves size={16}/><b>{waterPercent(p.progress)}%</b><span>су айдыны қалды</span></div>}
      {(p.planting||p.notice)&&<div className="map-notice" role="status">{p.mode==="trees"?<Leaf size={15}/>:<MapPin size={15}/>} {p.notice||(p.mode==="wall"?"Дуал орнату үшін жер таңдаңыз":"Отырғызу үшін картадан жер таңдаңыз")}</div>}
      {!p.planting&&!p.notice&&!aral&&<span className="map-scale" title="Модельдің шартты координаттары">44,85° с.е. &nbsp; 65,50° ш.б.</span>}
      {!aral&&<button type="button" className="risk-toggle" aria-pressed={showRisk} onClick={()=>setRiskOverride(!showRisk)}><ShieldAlert size={14}/>Шаң қаупі</button>}
      </>}
      {nurseryOpen&&!aral&&<Nursery selected={p.selectedSpecies} onSelect={p.onSpecies} onClose={closeNursery} onOutskirts={showOutskirts}/>}
      {!aral&&(choosing||p.recovery.notice)&&<div className="planting-message" role="status">
        <Sprout size={15}/>{p.recovery.notice||(p.selectedSpecies&&species[p.selectedSpecies].name+" · отырғызатын жерді басыңыз")}
      </div>}
      {p.status!=="idle"&&<div className="time-track" role="progressbar" aria-label="Сценарийдің орындалуы" aria-valuemin={0} aria-valuemax={32} aria-valuenow={seconds}><i style={{width:p.progress*100+"%"}}/></div>}
    </div>
    {!roaming&&<div className="map-bottom">{aral?<span className="regional-label"><Mountain size={15}/>Арал теңізі <i/> Аймақтық көрініс</span>:<div className="preset-group">{presets.map(({label,icon:Icon,view:v})=><button type="button" key={v} onClick={()=>p.onView(v)} aria-pressed={view===v} className={view===v?"active":""}><Icon size={14}/>{label}</button>)}</div>}
      <span className="map-gesture">{p.status==="idle"?<><MousePointer2 size={12}/>Бұру және масштабтау</>:<>{String(seconds).padStart(2,"0")} / {SCENARIO_SECONDS} с</>}</span>
    </div>}
    {!roaming&&!aral&&p.recovery.tree&&<RecoveryPanel controls={p.recovery} variant="map"/>}
  </section>;
}

function focusPlayer(){
  document.querySelector<HTMLCanvasElement>(".is-roaming canvas[tabindex]")?.focus({preventScroll:true});
}
