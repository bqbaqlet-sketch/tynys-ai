"use client";
import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Sparkles, LoaderCircle, ScanLine, Trees, TrendingDown } from "lucide-react";
import { localReport, sectionNames, validReport, type AnalysisInput } from "@/lib/report";
import type { Report } from "@/lib/model";
import { apiUrl } from "@/lib/deployment";

export default function Inspector({snapshot}:{snapshot:AnalysisInput}) {
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<{report:Report;source:string;snapshot:string}|null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function run() {
    if(active.current)return;
    const controller=new AbortController();active.current=controller;setBusy(true);
    const saved=snapshot,signature=JSON.stringify(saved);
    const timer=window.setTimeout(()=>controller.abort(),12000);
    try{
      const endpoint=apiUrl("/api/analyze");
      if(!endpoint){
        setResult({report:localReport(saved),source:"Жергілікті модель",snapshot:signature});
        return;
      }
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:signature,signal:controller.signal});
      if(!response.ok)throw Error();
      const data=await response.json();if(!validReport(data.report))throw Error();
      setResult({report:data.report,source:data.source==="gemini"?"Gemini":"Жергілікті модель",snapshot:signature});
    }catch{
      if(active.current===controller)setResult({report:localReport(saved),source:"Жергілікті модель",snapshot:signature});
    }finally{clearTimeout(timer);if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const stale=result&&result.snapshot!==JSON.stringify(snapshot);
  const icons=[ScanLine,Trees,TrendingDown];
  return <section className="panel inspector" id="inspector" aria-labelledby="inspector-title">
    <div className="section-head"><span className="head-symbol cyan"><BrainCircuit size={19}/></span><h2 id="inspector-title">AI инспекторы</h2></div>
    {!result?<p className="inspector-intro">Жел мен топырақ көрсеткіштері бойынша аулаларға лайық жасыл белдеуді таңдаңыз.</p>:
      <div className="report" aria-live="polite">
        <div className="report-source"><i/>{result.source}{stale&&<span>Параметрлер өзгерді</span>}</div>
        {(["risk","species","benefit"] as const).map((key,i)=>{const Icon=icons[i];return <div className="report-part" key={key}><h3><Icon size={15}/>{sectionNames[i]}</h3><p>{result.report[key]}</p></div>;})}
      </div>}
    <button type="button" className="analysis-button" onClick={run} disabled={busy}>{busy?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} {busy?"Талдау жасалып жатыр…":result?"Талдауды жаңарту":"AI талдау жасау"}</button>
  </section>;
}
