"use client";
import { Leaf, Mountain, Sprout, TreeDeciduous, TreePine, X } from "lucide-react";
import { species, speciesIds, type TreeSpecies } from "@/lib/recovery";

const icons={saxaul:Sprout,elm:TreeDeciduous,poplar:TreePine,jida:Leaf};

export default function Nursery({selected,onSelect,onClose,onOutskirts}:{
  selected:TreeSpecies|null;onSelect:(id:TreeSpecies)=>void;onClose:()=>void;onOutskirts:()=>void;
}){
  return <section className="nursery" aria-label="Көшет түрлері">
    <div className="nursery-head"><span><Sprout size={16}/>Көшет түрлері</span><button type="button" onClick={onClose} aria-label="Көшет панелін жабу"><X size={17}/></button></div>
    <div className="nursery-slots">{speciesIds.map((id)=>{
      const item=species[id],Icon=icons[id];
      return <button key={id} type="button" aria-pressed={id===selected} onClick={()=>onSelect(id)} className="nursery-slot">
        <Icon size={23} style={{color:item.color}} aria-hidden="true"/>
        <strong>{item.name}</strong>
        <small>{item.where}</small>
        <span>{item.urban?`Қалада ${Math.round(item.urban*100)}%-ға дейін`:`${Math.round(item.capacity*100)}%-ға дейін`}</span>
      </button>;
    })}</div>
    <div className="nursery-foot"><span>{selected?"Топырақты басыңыз. Сары белгіде көшет өспейді.":"Көшетті таңдап алыңыз"}</span><button type="button" onClick={onOutskirts}><Mountain size={14}/>Қала сырты</button></div>
  </section>;
}
