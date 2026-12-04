import type { CSSProperties } from "react";
import { SlidersHorizontal, Wind, Navigation, Layers3, Sprout, Plus, Trash2, Tornado, Check, ShieldCheck, BrickWall } from "lucide-react";
import { aralAlignment, windName, type BarrierKind } from "@/lib/model";
type Props={
  speed:number;direction:number;salinity:boolean;mode:BarrierKind|null;count:number;walls:number;
  onSpeed:(v:number)=>void;onDirection:(v:number)=>void;onSalinity:()=>void;onMode:(kind:BarrierKind)=>void;onClear:()=>void;onStorm:()=>void;
};
function Slider({id,label,value,unit,max,icon,minLabel,maxLabel,onChange}:{id:string;label:string;value:number;unit:string;max:number;icon:React.ReactNode;minLabel:string;maxLabel:string;onChange:(v:number)=>void}){
  return <div className="slider-block"><div className="slider-label"><label htmlFor={id}>{icon}{label}</label><output htmlFor={id}>{value}<small>{unit}</small></output></div>
    <input id={id} type="range" min="0" max={max} step="1" value={value} onChange={e=>onChange(Number(e.target.value))}
      style={{"--fill":(100*value/max)+"%"} as CSSProperties}/>
    <div className="range-limits"><span>{minLabel}</span><span>{maxLabel}</span></div>
  </div>;
}
export default function Controls(p:Props){
  return <aside className="panel controls" aria-labelledby="controls-heading">
    <div className="section-head"><SlidersHorizontal size={17} className="aqua-ink"/><h2 id="controls-heading">Басқару панелі</h2></div>
    <div className="control-content">
      <div className="control-group">
        <h3>Аэродинамика</h3>
        <Slider id="wind-speed" label="Жел жылдамдығы" icon={<Wind size={15}/>} value={p.speed} unit="м/с" max={30} minLabel="0 м/с" maxLabel="30 м/с" onChange={p.onSpeed}/>
        <Slider id="wind-direction" label="Жел бағыты" icon={<Navigation size={15}/>} value={p.direction} unit="°" max={360} minLabel="0°" maxLabel="360°" onChange={p.onDirection}/>
        <div className="wind-origin"><Navigation size={12} style={{transform:"rotate("+(p.direction-45)+"deg)"}}/>{windName(p.direction)}{aralAlignment(p.direction)>.78?" · Арал жақтан":""}</div>
      </div>
      <div className="control-group layer-group">
        <div className="switch-row"><label htmlFor="salinity"><Layers3 size={16}/>Тұздану картасы</label>
          <button type="button" id="salinity" role="switch" aria-label="Топырақтың тұздану картасы" aria-checked={p.salinity} onClick={p.onSalinity} className={"switch "+(p.salinity?"on":"")}><i/></button>
        </div>
        {p.salinity&&<div className="salt-key"><i/><span>Төмен</span><span>Жоғары NDSI</span></div>}
      </div>
      <div className="control-group garden-group">
        <h3><ShieldCheck size={14}/>Қорғаныс орнату</h3>
        <button type="button" className={"plant-button tool-choice "+(p.mode==="trees"?"planting":"")} aria-pressed={p.mode==="trees"} onClick={()=>p.onMode("trees")} title="Сексеуіл белдеуін отырғызу">
          <Sprout size={16}/><span>Жасыл белдеу <small>Ағаштар</small></span>{p.mode==="trees"?<Check size={15}/>:<Plus size={15}/>}</button>
        <button type="button" className={"plant-button wall-choice tool-choice "+(p.mode==="wall"?"planting":"")} aria-pressed={p.mode==="wall"} onClick={()=>p.onMode("wall")} title="Желді жоғары бағыттайтын экран орнату">
          <BrickWall size={16}/><span>Қорғаныс дуалы <small>Жел экраны</small></span>{p.mode==="wall"?<Check size={15}/>:<Plus size={15}/>}</button>
        <div className="tree-count"><span>{p.count} ағаш · {p.walls} дуал</span><button type="button" onClick={p.onClear} disabled={!p.count&&!p.walls}><Trash2 size={12}/>Тазалау</button></div>
      </div>
      <button type="button" className="storm-button" onClick={p.onStorm}><span className="storm-icon"><Tornado size={23}/></span><span><b>Арал дауылы</b><small>Төтенше режим · 25 м/с</small></span></button>
    </div>
  </aside>;
}
