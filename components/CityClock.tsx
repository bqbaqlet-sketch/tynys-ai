"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, Clock3, FastForward, Moon, Sun } from "lucide-react";
import { daylightAt, type CityTimeStep } from "@/lib/city-clock";

const clockFormat=new Intl.DateTimeFormat("kk-KZ",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"UTC"});
const dateFormat=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"});
const steps=[["hour","+1 сағат",Clock3],["day","+1 күн",Sun],["year","+1 жыл",CalendarDays]] as const;

export default function CityClock({time,onStep}:{time:number;onStep:(step:CityTimeStep)=>void}){
  const [open,setOpen]=useState(false);
  const handle=useRef<HTMLButtonElement>(null),first=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),previous=useRef<HTMLElement|null>(null);
  const id=useId();
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      const target=event.target;
      if(event.code!=="KeyT"||event.repeat||event.altKey||event.ctrlKey||event.metaKey||target instanceof HTMLElement&&target.closest("input,textarea,select,[contenteditable=true]"))return;
      event.preventDefault();
      if(open){setOpen(false);previous.current?.focus({preventScroll:true});}
      else{previous.current=target instanceof HTMLElement?target:null;setOpen(true);}
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[open]);
  useEffect(()=>{
    if(!open)return;
    first.current?.focus({preventScroll:true});
    const close=(event:PointerEvent)=>{if(event.target instanceof Node&&!panel.current?.contains(event.target)&&!handle.current?.contains(event.target))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=="Escape")return;
      event.preventDefault();event.stopImmediatePropagation();setOpen(false);previous.current?.focus({preventScroll:true});
    };
    document.addEventListener("pointerdown",close);
    window.addEventListener("keydown",escape,true);
    return ()=>{document.removeEventListener("pointerdown",close);window.removeEventListener("keydown",escape,true);};
  },[open]);
  const Icon=daylightAt(time).day>.55?Sun:Moon;
  return <div className="city-clock">
    <button type="button" ref={handle} className="city-clock-trigger" title="Қала уақыты · T" aria-expanded={open} aria-controls={id} onClick={()=>{previous.current=handle.current;setOpen(value=>!value);}}><Icon size={16}/><time dateTime={new Date(time).toISOString().slice(0,16)}>{clockFormat.format(time)}</time><kbd>T</kbd></button>
    {open&&<div className="city-clock-panel" id={id} ref={panel} aria-label="Қала уақытын өзгерту">
      <strong><FastForward size={16}/> Қала уақыты</strong><time aria-live="polite">{dateFormat.format(time).replaceAll("/",".")} · {clockFormat.format(time)}</time>
      <div>{steps.map(([step,label,Symbol],index)=><button type="button" key={step} ref={index===0?first:undefined} onClick={()=>onStep(step)}><Symbol size={15}/>{label}</button>)}</div>
    </div>}
  </div>;
}
