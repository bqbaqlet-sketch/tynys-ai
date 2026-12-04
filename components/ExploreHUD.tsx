"use client";
import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CloudSun, Footprints, MapPin, Plane, RotateCcw, Sprout, Wind } from "lucide-react";
import { SPAWN, locationLabel } from "@/lib/explore";
import { cityStormStage } from "@/lib/model";
import { GROUND_SIZE, groundMap } from "@/lib/terrain";
import type { ExploreInput, ExplorePosition } from "@/lib/scene-types";
import type { ScenarioStatus } from "@/lib/model";
import RecoveryPanel, { type RecoveryControls } from "./RecoveryPanel";

const pad = [
  {key:"forward",name:"Алға",icon:ArrowUp},
  {key:"left",name:"Солға",icon:ArrowLeft},
  {key:"back",name:"Артқа",icon:ArrowDown},
  {key:"right",name:"Оңға",icon:ArrowRight},
  {key:"up",name:"Биіктеу",icon:ArrowUp},
  {key:"down",name:"Төмендеу",icon:ArrowDown},
] as const;
type MoveKey=(typeof pad)[number]["key"];

export default function ExploreHUD({flying,progress,speed,direction,status,input,position,recovery,onFlight,onReset,onScenario,onPlant,nurseryOpen}:{
  flying:boolean;progress:number;speed:number;direction:number;status:ScenarioStatus;
  input:RefObject<ExploreInput>;position:RefObject<ExplorePosition>;recovery:RecoveryControls;onFlight:()=>void;onReset:()=>void;onScenario:()=>void;onPlant:()=>void;nurseryOpen:boolean;
}){
  const location=useRef<HTMLElement>(null),height=useRef<HTMLElement>(null);
  const minimap=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    if(!flying){input.current.up=false;input.current.down=false;}
  },[flying,input]);
  useEffect(()=>{
    const canvas=minimap.current,ctx=canvas?.getContext("2d");
    if(!canvas||!ctx)return;
    const map=groundMap(false);
    const update=()=>{
      const {x,y,z,yaw}=position.current;
      const label=locationLabel(x,z),altitude=Math.round(y*2.5)+" м";
      if(location.current&&location.current.textContent!==label)location.current.textContent=label;
      if(height.current&&height.current.textContent!==altitude)height.current.textContent=altitude;
      const size=canvas.width,mapScale=map.width/GROUND_SIZE,span=33;
      ctx.fillStyle="#253d40";ctx.fillRect(0,0,size,size);
      const extent=span*mapScale;
      ctx.drawImage(map,((x-span/2)/GROUND_SIZE+.5)*map.width,((z-span/2)/GROUND_SIZE+.5)*map.width,extent,extent,0,0,size,size);
      ctx.save();ctx.translate(size/2,size/2);ctx.rotate(yaw);
      ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath();
      ctx.fillStyle="#d4ff90";ctx.fill();ctx.lineWidth=1.7;ctx.strokeStyle="#17251f";ctx.stroke();
      ctx.restore();
    };
    update();
    const timer=window.setInterval(update,90);
    return()=>window.clearInterval(timer);
  },[position]);

  function press(e:PointerEvent<HTMLButtonElement>,key:MoveKey) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    input.current[key]=true;
  }
  const scenarioName=status==="running"?"Дауылды кідірту":status==="paused"?"Дауылды жалғастыру":status==="done"?"Дауылды қайта қосу":"Дауылды іске қосу";
  const storm=cityStormStage(progress,direction)*speed/25>.41;
  return <>
    <div className="roam-location">
      <MapPin size={19}/><div><span>Қызылорда</span><strong ref={location}>{locationLabel(SPAWN.x,SPAWN.z)}</strong></div>
    </div>
    <div className="roam-weather">
      {storm?<Wind size={17}/>:<CloudSun size={17}/>}
      <span>{storm?"Шаңды дауыл":"Жел"} <b>{speed} м/с</b></span>
    </div>
    <div className="roam-minimap" aria-label="Кейіпкердің картадағы орны"><canvas ref={minimap} width="180" height="180" aria-hidden="true"/><b>С</b></div>
    {recovery.tree&&!nurseryOpen&&<RecoveryPanel compact controls={recovery}/>}
    <div className="roam-actionbar">
      <button type="button" className={flying?"selected":""} onClick={onFlight} aria-pressed={flying} aria-label={flying?"Қону":"Ұшу"}>
        {flying?<Footprints size={17}/>:<Plane size={17}/>}<span>{flying?"Қону":"Ұшу"}</span><kbd>F</kbd>
      </button>
      <button type="button" onClick={onReset} aria-label="Бастапқы орын"><RotateCcw size={16}/><span>Бастапқы орын</span><kbd>R</kbd></button>
      <button type="button" onClick={onPlant} aria-expanded={nurseryOpen}><Sprout size={17}/><span>Көшеттер</span><kbd>E</kbd></button>
      <button type="button" onClick={onScenario} aria-label={scenarioName}><Wind size={17}/><span>{scenarioName}</span></button>
    </div>
    <div className="roam-hint"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Жүру</span><span><kbd>Shift</kbd> Жүгіру</span><span>Камераны тінтуірмен бұру</span>
      {flying&&<span><kbd>Space</kbd> Биіктеу <kbd>C</kbd> Төмендеу</span>}</div>
    <div className="roam-altitude" hidden={!flying}><span>Биіктік</span><strong ref={height}>0 м</strong></div>
    <div className="roam-pad" aria-label="Қозғалыс батырмалары">
      {pad.filter(b=>b.key!=="up"&&b.key!=="down"||flying).map(({key,name,icon:Icon})=><button key={key} type="button" className={"roam-pad-"+key} aria-label={name}
        onPointerDown={e=>press(e,key)} onPointerUp={()=>{input.current[key]=false;}} onPointerCancel={()=>{input.current[key]=false;}}
        onLostPointerCapture={()=>{input.current[key]=false;}}><Icon size={21}/></button>)}
    </div>
  </>;
}
