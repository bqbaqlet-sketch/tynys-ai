"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Box, Grid2X2, BrainCircuit, MapPin, Play, RotateCcw, Pause, Map as MapIcon, Crosshair, Sprout, Shield, Radio, Globe2, Droplets } from "lucide-react";
import Controls from "./Controls";
import MapPanel from "./MapPanel";
import Inspector from "./Inspector";
import MetricStrip from "./MetricStrip";
import AtlasPanel from "./AtlasPanel";
import RecoveryPanel, { type RecoveryControls } from "./RecoveryPanel";
import UtilitiesPanel from "./UtilitiesPanel";
import CityClock from "./CityClock";
import { START_CITY_TIME, stepCityTime, type CityTimeStep } from "@/lib/city-clock";
import { atlasReport, riskOf, riskStyles } from "@/lib/city-atlas";
import { canGrow, isCourtyardPlant, isUrbanPlant, recoveryEnd, RECOVERY_SECONDS, RECOVERY_YEARS, species, type Sapling, type TreeSpecies } from "@/lib/recovery";
import { suitableSoil } from "@/lib/explore";
import { assetUrl } from "@/lib/deployment";
import { ARAL_WIND, TREE_COUNT, SCENARIO_SECONDS, clamp, metricsFor, plantable, windVector, zones, type Barrier, type BarrierKind, type CameraMove, type Point, type ScenarioStatus, type View } from "@/lib/model";

const initialWind=6;
const initialDirection=ARAL_WIND;
const GeoCity=dynamic(()=>import("./GeoCity"),{ssr:false,loading:()=> <div className="geo-loading" role="status">Қала картасы жүктеліп жатыр…</div>});
type Sim={status:ScenarioStatus;progress:number};
export default function DashboardHUD(){
  const [windSpeed,setSpeed]=useState(initialWind),[windDirection,setDirection]=useState(initialDirection);
  const [salinity,setSalinity]=useState(false),[mode,setMode]=useState<BarrierKind|null>(null);
  const planting=mode!==null;
  const [barriers,setBarriers]=useState<Barrier[]>([]),[sim,setSim]=useState<Sim>({status:"idle",progress:0});
  const [camera,setCamera]=useState<CameraMove>({view:"city",zone:2,zoom:1,serial:0});
  const [activeNav,setNav]=useState("model"),[notice,setNotice]=useState("");
  const [realCity,setRealCity]=useState(true);
  const [cityTime,setCityTime]=useState(START_CITY_TIME);
  const [recovery,setRecovery]=useState<{trees:Sapling[];year:number;playing:boolean;selected:number|null}>({trees:[],year:0,playing:false,selected:null});
  const [selectedSpecies,setSpecies]=useState<TreeSpecies|null>(null);
  const [recoveryNotice,setRecoveryNotice]=useState("");
  const nextBarrier=useRef(1),nextTree=useRef(1),noticeTimer=useRef<number|undefined>(undefined);
  const labTrees=useMemo(()=>recovery.trees.filter(tree=>tree.map!=="city"),[recovery.trees]);
  const m=useMemo(()=>metricsFor(windSpeed,windDirection,sim.progress,barriers,labTrees,recovery.year),[windSpeed,windDirection,sim.progress,barriers,labTrees,recovery.year]);
  const atlas=useMemo(()=>atlasReport(windSpeed,windDirection,sim.progress,barriers,recovery.trees,recovery.year),[windSpeed,windDirection,sim.progress,barriers,recovery.trees,recovery.year]);
  const wallCount=barriers.filter(b=>b.kind==="wall").length,treeCount=(barriers.length-wallCount)*TREE_COUNT+recovery.trees.length;
  const snapshot=useMemo(()=>({windSpeed,windDirection,pm10:m.sensor?.pm10??m.pm10,cityPm10:m.pm10,salinityIndex:m.salinityIndex,treeCount,wallCount,
    areas:m.districts.map(({id,covered})=>({id,covered})),reduction:m.reduction}),[windSpeed,windDirection,m,treeCount,wallCount]);
  useEffect(()=>{
    if(sim.status!=="running")return;
    let last=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now(),delta=(now-last)/1000;last=now;
      setSim(s=>{if(s.status!=="running")return s;const progress=Math.min(1,s.progress+delta/SCENARIO_SECONDS);return {progress,status:progress>=1?"done":"running"};});
    },160);
    return ()=>clearInterval(timer);
  },[sim.status]);
  useEffect(()=>{
    if(!recovery.playing)return;
    let frame=0,previous=performance.now();
    const tick=(now:number)=>{
      const elapsed=(now-previous)/1000;
      if(elapsed>=.045){
        previous=now;
        setRecovery(current=>{
          if(!current.playing)return current;
          const end=recoveryEnd(current.trees);
          const year=Math.min(end,current.year+elapsed*RECOVERY_YEARS/RECOVERY_SECONDS);
          return {...current,year,playing:year<end};
        });
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[recovery.playing]);
  useEffect(()=>()=>clearTimeout(noticeTimer.current),[]);
  useEffect(()=>{
    const timer=window.setInterval(()=>setCityTime(time=>time+60_000),12000);
    return ()=>window.clearInterval(timer);
  },[]);
  function advanceTime(step:CityTimeStep){
    setCityTime(time=>stepCityTime(time,step));
    if(step==="year")setRecovery(current=>({...current,playing:false,year:Math.min(recoveryEnd(current.trees),current.year+1)}));
  }
  const say=useCallback((message:string)=>{
    clearTimeout(noticeTimer.current);setNotice(message);noticeTimer.current=window.setTimeout(()=>setNotice(""),3400);
  },[]);
  const changeView=useCallback((view:View,zone?:number)=>{
    setRealCity(false);
    if(view==="aral"){setMode(null);setSpecies(null);}
    if(view==="salt")setSalinity(true);
    setCamera(c=>({view,zone:zone??c.zone,zoom:1,serial:c.serial+1}));
  },[]);
  function run(){
    if(sim.status==="running"){setSim(s=>({...s,status:"paused"}));return;}
    if(sim.status==="paused"){setSim(s=>({...s,status:"running"}));return;}
    setSpeed(25);setDirection(ARAL_WIND);setNotice("");setSim({status:"running",progress:0});
  }
  function reset(){
    setSim({progress:0,status:"idle"});setSpeed(initialWind);setDirection(initialDirection);setMode(null);setNotice("");
  }
  function emergency(){
    setSpeed(25);setDirection(ARAL_WIND);setSim({progress:1,status:"done"});setNotice("");
    if(!realCity)changeView("city");
  }
  function toggleTool(kind:BarrierKind){
    setRealCity(false);
    if(camera.view==="aral")changeView("city");
    setSpecies(null);setMode(m=>m===kind?null:kind);setNotice("");
  }
  const plant=useCallback((point:Point)=>{
    if(!mode)return;
    if(!plantable(point.x,point.z)){say("Өзен мен ғимараттан тыс ашық жерді таңдаңыз");return;}
    if(barriers.some(b=>Math.hypot(b.x-point.x,b.z-point.z)<2.2)){say("Бұл жерде қорғаныс орнатылған");return;}
    const wind=windVector(windDirection),angle=Math.atan2(wind.x,-wind.z);
    const newBarrier={...point,id:nextBarrier.current++,angle,kind:mode};
    setBarriers(prev=>[...prev,newBarrier]);say(mode==="trees"?"Сексеуіл белдеуі отырғызылды · 9 көшет":"Қорғаныс дуалы орнатылды");
  },[mode,barriers,windDirection,say]);
  const selectSpecies=useCallback((kind:TreeSpecies|null)=>{
    setSpecies(kind);setMode(null);setRecoveryNotice("");
    if(kind&&!realCity&&camera.view==="aral")changeView("city");
  },[camera.view,changeView,realCity]);
  const plantSapling=useCallback((point:Point,citySite?:{urban:boolean;courtyard:boolean;suitable:boolean})=>{
    if(!selectedSpecies)return false;
    const map=citySite?"city":"lab";
    const site={...point,map,urban:citySite?.urban,courtyard:citySite?.courtyard,species:selectedSpecies} as const;
    if(!(citySite?.suitable??suitableSoil(point,barriers))){setRecoveryNotice("Жолдан, судан және ғимараттан тыс ашық топырақты таңдаңыз.");return false;}
    if(recovery.trees.some(tree=>(tree.map??"lab")===map&&Math.hypot(tree.x-point.x,tree.z-point.z)<1.35)){setRecoveryNotice("Көшеттердің арасында орын қалдырыңыз.");return false;}
    const id=nextTree.current++;
    setRecovery(current=>({...current,playing:false,trees:[...current.trees,{...site,urban:isUrbanPlant(site),courtyard:isCourtyardPlant(site),id,plantedAt:current.year}],selected:id}));
    setSpecies(null);setRecoveryNotice(species[selectedSpecies].name+(canGrow(site)?" отырғызылды.":" отырғызылды, бірақ бұл жерде өспейді."));
    return true;
  },[selectedSpecies,barriers,recovery.trees]);
  const selectedTree=recovery.trees.find(tree=>tree.id===recovery.selected)??null;
  const recoveryControls:RecoveryControls={
    tree:selectedTree,trees:recovery.trees,year:recovery.year,playing:recovery.playing,direction:windDirection,notice:recoveryNotice,
    end:recoveryEnd(recovery.trees),
    onYear:year=>setRecovery(current=>({...current,year,playing:false})),
    onPlay:()=>setRecovery(current=>({...current,playing:current.trees.length>0&&current.year<recoveryEnd(current.trees)&&!current.playing})),
    onSelect:id=>setRecovery(current=>({...current,selected:id})),
    onClear:()=>{
      setRecovery(current=>{const trees=current.trees.filter(tree=>tree.id!==current.selected);return {...current,trees,year:trees.length?Math.min(current.year,recoveryEnd(trees)):0,selected:trees.at(-1)?.id??null,playing:false};});
      setRecoveryNotice("");
    },
  };
  function focusZone(id:number){
    changeView("court",id);setNav("model");
    document.getElementById("map-panel")?.scrollIntoView({behavior:"smooth",block:"center"});
  }
  const scenarioName=sim.status==="running"?"Кідірту":sim.status==="paused"?"Жалғастыру":sim.status==="done"?"Қайта іске қосу":"Сценарийді іске қосу";
  const storm=sim.progress>=.57;
  return <>
    <a className="skip-link" href="#model">Модельге өту</a>
    <header className="topbar"><div className="shell header-inner">
      <a className="brand" href="#model" aria-label="Tynys AI, басына оралу" onClick={()=>setNav("model")}><img src={assetUrl("/icon.svg")} width="35" height="35" alt=""/><span>Tynys<em>AI</em></span></a>
      <nav className="main-nav" aria-label="Негізгі бөлімдер">{[
        {id:"model",name:"3D модель",icon:Box},{id:"atlas",name:"Қауіп картасы",icon:Grid2X2},{id:"utilities",name:"Су мен электр",icon:Droplets},{id:"inspector",name:"AI инспекторы",icon:BrainCircuit},
      ].map(({id,name,icon:Icon})=><a key={id} href={"#"+id} onClick={()=>setNav(id)} aria-current={activeNav===id?"page":undefined} className={activeNav===id?"active":""}><Icon size={15}/>{name}</a>)}</nav>
      <span className="system-status"><i/>Жүйе белсенді</span>
    </div></header>
    <main className="shell main-shell" id="model">
      <div className="heading-row"><div><div className="location"><MapPin size={13}/>Қазақстан <span>/</span> Қызылорда облысы</div>
        <h1>Қызылорданың цифрлық егізі</h1><p className="subtitle">Аралдың тартылуы және Қызылордаға таралатын тұзды шаң</p>
      </div><div className="scenario-actions">
        {sim.status!=="idle"&&<button type="button" className="reset-button" onClick={reset} aria-label="Сценарийді бастапқы күйге қайтару" title="Сценарийді бастапқы күйге қайтару"><RotateCcw size={17}/></button>}
        <button type="button" className="launch" onClick={run}>{sim.status==="running"?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{scenarioName}</button>
      </div></div>
      <MetricStrip m={m} speed={windSpeed}/>
      <div className="workspace">
        <Controls speed={windSpeed} direction={windDirection} salinity={salinity} mode={mode} count={treeCount} walls={wallCount}
          onSpeed={setSpeed} onDirection={setDirection} onSalinity={()=>{if(!salinity&&camera.view==="aral")changeView("salt");setSalinity(!salinity);}}
          onMode={toggleTool} onClear={()=>{setBarriers([]);say("Орнатылған қорғаныс тазаланды");}} onStorm={emergency}/>
        <div className="model-view-switch"><div className="model-view-tabs" role="group" aria-label="Карта аумағы">
          <button type="button" aria-pressed={realCity} onClick={()=>setRealCity(true)}><Globe2 size={16}/> Бүкіл Қызылорда</button>
          <button type="button" aria-pressed={!realCity} onClick={()=>setRealCity(false)}><Box size={16}/> Сол жағалау · симуляция</button>
        </div>
        {realCity?<GeoCity progress={sim.progress} status={sim.status} direction={windDirection} speed={windSpeed} cityTime={cityTime} recovery={recoveryControls} selectedSpecies={selectedSpecies} onSpecies={selectSpecies} onPlantTree={plantSapling} onScenario={run} onReset={reset} onLab={()=>setRealCity(false)}/>:<MapPanel cameraMove={camera} progress={sim.progress} speed={windSpeed} direction={windDirection} cityTime={cityTime} barriers={barriers} salinity={salinity} planting={planting} mode={mode} probe={m.sensor}
          trees={labTrees} selectedTree={recovery.selected} selectedSpecies={selectedSpecies} onSpecies={selectSpecies}
          year={recovery.year} recovery={recoveryControls} onPlantTree={plantSapling}
          paused={sim.status==="paused"} onPlace={plant} status={sim.status} onView={changeView} onScenario={run} onZoom={factor=>setCamera(c=>({...c,zoom:clamp(c.zoom*factor,.32,5)}))} notice={notice}/>}
        </div>
      </div>
      <div className="atlas-layout"><AtlasPanel rows={atlas} speed={windSpeed} heading={windDirection} progress={sim.progress}/><RecoveryPanel controls={recoveryControls}/></div>
      <div className="analysis-layout">
        <section id="areas" className="panel districts" aria-labelledby="areas-title">
          <div className="district-heading"><div className="section-head"><MapIcon className="aqua-ink" size={18}/><h2 id="areas-title">Аумақтар бойынша шаң</h2></div><span className="district-summary">{zones.length} аула тобы</span></div>
          <table className="area-table"><thead><tr><th scope="col">Аумақ</th><th scope="col">Шаң басқан</th><th scope="col">Таза</th><th scope="col"><span className="sr-only">Картадан көру</span></th></tr></thead><tbody>
            {m.districts.map(d=><tr key={d.id} className={camera.view==="court"&&camera.zone===d.id?"focused":""}><th scope="row"><span className="area-code" title={riskStyles[riskOf(d.index)].label} style={{borderColor:sim.progress>=.55?riskStyles[riskOf(d.index)].color:undefined}}>{zones[d.id].code}</span>{zones[d.id].short}</th>
              <td><span className="dust-meter"><i style={{width:d.covered+"%"}}/></span><b className={d.covered?"dust-text":""}>{d.covered}%</b></td><td className="clean-text">{100-d.covered}%</td>
              <td>{planting?<button type="button" title="Осы аулаға орнату" aria-label={zones[d.id].name+(mode==="wall"?" аумағына дуал орнату":" аумағына белдеу отырғызу")} onClick={()=>plant(zones[d.id])}>{mode==="wall"?<Shield size={15}/>:<Sprout size={15}/>}</button>:<button type="button" aria-label={zones[d.id].name+" аумағын картадан көру"} title="Картадан көру" onClick={()=>focusZone(d.id)}><Crosshair size={15}/></button>}</td></tr>)}
          </tbody></table>
        </section>
        <div className="right-inspector"><Inspector snapshot={snapshot}/>
          <div className={"scenario-note "+(storm?"storm":"")}><Activity size={17}/><div><b>{sim.status==="paused"?"Сценарий кідіртілді":storm?"Шаңды дауыл":sim.status==="idle"?"Модель туралы":"Сценарий жүріп жатыр"}</b><p>{storm?"Аралдың ашылған табанынан көтерілген шаң желмен аулаларға жетеді. Жел жаққа ағаш отырғызып немесе дуал орнатып, нәтижесін салыстырыңыз.":"Су айдыны бастапқы күйге қатысты көрсетіледі. Аула көрсеткіштері желге, ағаштар мен дуалдардың орналасуына қарай есептеледі."}</p></div></div>
        </div>
      </div>
      <UtilitiesPanel/>
    </main>
    <CityClock time={cityTime} onStep={advanceTime}/>
    <footer><div className="shell footer-inner"><span><Shield size={14}/>Tynys AI</span><a className="vehicle-credit" href="https://sketchfab.com/3d-models/toyota-corona-mk5-afcd2bbbf0bf4126a005ab9c4efb0d25" target="_blank" rel="noreferrer">Toyota Corona MK5 · Nieve5677 · CC BY 4.0</a><a className="vehicle-credit" href="https://kenney.nl/assets/car-kit" target="_blank" rel="noreferrer">Көліктер · Kenney CC0</a><a className="vehicle-credit" href="https://kenney.nl/assets/mini-characters" target="_blank" rel="noreferrer">Жаяу жүргіншілер · Kenney CC0</a><span><Radio size={13}/>Оқу симуляциясы</span></div></footer>
  </>;
}
