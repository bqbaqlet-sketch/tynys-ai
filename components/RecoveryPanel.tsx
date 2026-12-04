"use client";
import { FastForward, Pause, Sprout, TimerReset, TreeDeciduous } from "lucide-react";
import { canGrow, isCourtyardPlant, isUrbanPlant, recoveryReadout, species, type Sapling } from "@/lib/recovery";
import { windVector } from "@/lib/model";

export type RecoveryControls = {
  tree:Sapling|null;trees:readonly Sapling[];year:number;end:number;playing:boolean;direction:number;notice:string;
  onYear:(year:number)=>void;onPlay:()=>void;onClear:()=>void;onSelect:(id:number)=>void;
};

export default function RecoveryPanel({controls,variant="card",compact=false}:{controls:RecoveryControls;variant?:"card"|"map";compact?:boolean}){
  const {tree,trees,year,end,playing,direction,onYear,onPlay,onClear,onSelect}=controls;
  const reading=tree&&recoveryReadout(tree,year,windVector(direction));
  const percent=(n:number)=>Math.round(n*100)+"%";
  const instance=compact?"roam":variant;
  return <section className={compact?"roam-recovery":variant==="map"?"map-recovery":"panel recovery-panel"} id={instance==="card"?"recovery":undefined} aria-label="Қалпына келу уақыты">
    <div className="recovery-head"><div><Sprout size={18}/><h2>Қалпына келу</h2></div><strong>{year.toFixed(1).replace(".",",")} жыл</strong></div>
    {tree&&<div className="recovery-target">
      <label htmlFor={instance+"-tree"}>Өсімдік</label>
      <select id={instance+"-tree"} value={tree.id} onChange={e=>onSelect(Number(e.currentTarget.value))}>
        {trees.map(item=><option key={item.id} value={item.id}>{species[item.species].name} №{item.id} · {!isUrbanPlant(item)?"қала сырты":isCourtyardPlant(item)?"аула":"қала іші"}</option>)}
      </select>
    </div>}
    <div className="recovery-time"><label htmlFor={instance+"-years"}>Өткен жылдар</label>
      <input id={instance+"-years"} type="range" min="0" max={end} step=".1" value={year} onChange={e=>onYear(Number(e.currentTarget.value))}/>
    </div>
    {reading?<div className="recovery-stats">
      <span><TreeDeciduous size={14}/>Өсуі <b>{percent(reading.growth)}</b></span>
      <span>Ық жағында <b>−{percent(reading.local)}</b></span>
      <span>Алысырақ <b>−{percent(reading.far)}</b></span>
    </div>:<p className="recovery-help">Көшетті таңдап, картадағы бос жерді басыңыз.</p>}
    {tree&&!canGrow(tree)&&<p className="recovery-help recovery-ungrown">Көшет бұл жерде өспейді. Қолайлы жер: {species[tree.species].where.toLocaleLowerCase("kk")}. Шаңды азайту әсері 0%.</p>}
    <div className="recovery-actions">
      <button type="button" disabled={!tree||(!playing&&year>=end)} onClick={onPlay}>{playing?<Pause size={15}/>:<FastForward size={15}/>} {playing?"Кідірту":"Уақытты жеделдету"}</button>
      {tree&&<button type="button" onClick={onClear} title="Көшетті алып тастау" aria-label="Көшетті алып тастау"><TimerReset size={15}/></button>}
    </div>
    {instance==="card"&&<p className="recovery-help">Сексеуіл барлық жерде, жиде қалада да өседі. Қарағашты аулаға немесе қала сыртына отырғызыңыз. Ақ терек қала сыртында өседі.</p>}
  </section>;
}
