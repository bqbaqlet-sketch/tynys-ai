"use client";

import { useRef, useState } from "react";
import { BrainCircuit, Droplets, Zap } from "lucide-react";
import { calculateUtilities, electricitySource, utilityAdvice, waterPriceSource, waterReport, type UtilityInput } from "@/lib/utilities";
import { apiUrl } from "@/lib/deployment";

const format=(n:number,d=0)=>n.toLocaleString("ru-RU",{maximumFractionDigits:d});
const defaultInput:UtilityInput={residents:2,water:7,power:180,electricStove:false,waterRate:69.42};
const fields=[
  ["residents","Тұрғын саны",1,30,1],
  ["water","Су · м³/ай",0,500,.1],
  ["power","Электр · кВт·сағ/ай",0,10000,1],
  ["waterRate","Су бағасы · ₸/м³",0,5000,.01],
] as const;

export default function UtilitiesPanel(){
  const [input,setInput]=useState(defaultInput);
  const [advice,setAdvice]=useState<{tips:string[];source:string}|null>(null);
  const [pending,setPending]=useState(false);
  const requestVersion=useRef(0);
  const bill=calculateUtilities(input);

  function update(change:Partial<UtilityInput>){
    requestVersion.current++;
    setInput(current=>({...current,...change}));
    setAdvice(null);setPending(false);
  }
  async function analyze(){
    const current=++requestVersion.current;
    setPending(true);
    const fallback={tips:utilityAdvice(input),source:"local"};
    let result=fallback;
    try{
      const endpoint=apiUrl("/api/utilities");
      const response=endpoint?await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.timeout(11000)}):null;
      if(response?.ok){
        const data=await response.json();
        if(Array.isArray(data.tips)&&data.tips.every((tip:unknown)=>typeof tip==="string"))result=data;
      }
    }catch{/* The same estimates are calculated locally. */}
    if(current!==requestVersion.current)return;
    setAdvice(result);setPending(false);
  }

  return <section id="utilities" className="panel utility-panel" aria-labelledby="utilities-title">
    <div className="section-head"><Droplets size={19} className="aqua-ink"/><h2 id="utilities-title">Су және электр шығыны</h2></div>
    <div className="utility-grid">
      <div className="utility-city">
        <h3>Қаладағы су тұтыну</h3>
        <p className="utility-period">2026 жылғы мамыр–маусым · Қызылорда Су Жүйесі</p>
        <dl><div><dt>Жеткізілген ауыз су</dt><dd>{format(waterReport.total)} м³</dd></div>
          <div><dt>Халық тұтынған су</dt><dd>{format(waterReport.residential)} м³</dd></div>
          <div><dt>Күніне орташа жеткізілген су</dt><dd>{format(waterReport.total/waterReport.days)} м³</dd></div></dl>
        <a href={waterReport.source} target="_blank" rel="noreferrer">Су жеткізушінің есебі ↗</a>
      </div>
      <div className="utility-home">
        <h3>Үйдің айлық есебі</h3>
        <div className="utility-fields">{fields.map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" min={min} max={max} step={step} value={input[key]} onChange={event=>{
          const number=event.target.valueAsNumber;
          update({[key]:Math.min(max,Math.max(min,Number.isFinite(number)?(key==="residents"?Math.trunc(number):number):min))});
        }}/></label>)}</div>
        <label className="utility-check"><input type="checkbox" checked={input.electricStove} onChange={e=>update({electricStove:e.target.checked})}/> Үйде электр плитасы бар</label>
        <div className="utility-results" aria-live="polite"><span><Droplets size={14}/> Су <b>{format(bill.waterBill,2)} ₸</b></span><span><Zap size={14}/> Электр <b>{format(bill.electricity,2)} ₸</b></span><span>Барлығы <b>{format(bill.total,2)} ₸</b></span></div>
        <p className="utility-period">{format(bill.litersPerDay)} л/адам/күн · 30 күндік болжам. Су бағасын түбіртек бойынша өзгертіңіз. Электр есебінде ҚҚС және адам санына сай тарифтік шектер бар.</p>
        <div className="utility-sources"><a href={electricitySource} target="_blank" rel="noreferrer">КРЭК · 25.10.2026 ↗</a><a href={waterPriceSource} target="_blank" rel="noreferrer">Су бағасының мысалы · 04.2026 ↗</a></div>
      </div>
    </div>
    <div className="utility-advice">
      <button className="launch" type="button" disabled={pending} onClick={analyze}><BrainCircuit size={16}/>{pending?"Кеңес дайындалып жатыр…":"Үнемдеу кеңесін алу"}</button>
      {advice&&<div role="status"><p className="utility-period">{advice.source==="gemini"?"Gemini · есепке негізделген кеңес":"Жергілікті есеп · болжам"}</p><ul>{advice.tips.map(tip=><li key={tip}>{tip}</li>)}</ul></div>}
    </div>
  </section>;
}
