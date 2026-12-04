"use client";
import { useState } from "react";
import { Layers3, MapPin, Navigation2 } from "lucide-react";
import { atlasArrivalHours, displayExtent, regionalDistricts, riskStyles, riverLine, type AtlasRow } from "@/lib/city-atlas";
import { aralAlignment, dustStage, windVector } from "@/lib/model";

const width=540,height=332;
const project=(lat:number,lon:number)=>[(lon-displayExtent.left)/(displayExtent.right-displayExtent.left)*width,(displayExtent.top-lat)/(displayExtent.top-displayExtent.bottom)*height] as const;
const river=riverLine.map(([lat,lon])=>project(lat,lon).join(",")).join(" ");
const ringRoad="M98 35Q154 56 161 112T226 205Q269 230 324 224T451 242 M163 143Q207 123 290 123T503 108 M189 209Q256 191 354 188T470 159 M244 81Q255 154 264 224T306 306 M382 67Q367 138 375 205T433 297 M118 191Q202 179 268 172T510 161 M102 89Q168 103 226 92T440 90";

export default function AtlasPanel({rows,speed,heading,progress}:{rows:AtlasRow[];speed:number;heading:number;progress:number}){
  const [selected,setSelected]=useState("left");
  const active=rows.find(row=>row.id===selected)??rows[0];
  const wind=windVector(heading),aligned=aralAlignment(heading)>.78;
  const arrival=atlasArrivalHours(speed);
  const [anchorX,anchorY]=project(active.lat,active.lon);
  const stage=dustStage(progress);
  const risk=riskStyles[active.risk];
  const labelDigits=(number:number)=>number.toFixed(2).replace(".",",");
  return <section id="atlas" className="panel atlas-panel" aria-labelledby="atlas-title">
    <div className="district-heading"><div className="section-head"><Layers3 className="aqua-ink" size={18}/><h2 id="atlas-title">Қаланың шаң қаупі картасы</h2></div><span className="district-summary">{rows.length} шағын аудан</span></div>
    <div className="atlas-body">
      <div className="atlas-map">
        <svg viewBox={"0 0 "+width+" "+height} role="img" aria-label="Қызылорда шағын аудандары мен Сырдарияның сызбалық картасы">
          <defs><pattern id="atlas-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#527076" strokeOpacity=".25" strokeWidth="1"/></pattern>
            <linearGradient id="atlas-bg" x2="1" y2="1"><stop stopColor="#233f42"/><stop offset="1" stopColor="#101e28"/></linearGradient>
            <radialGradient id="atlas-plume"><stop stopColor="#d3aa73" stopOpacity=".36"/><stop offset="1" stopColor="#d3aa73" stopOpacity="0"/></radialGradient>
          </defs>
          <rect width={width} height={height} fill="url(#atlas-bg)"/><rect width={width} height={height} fill="url(#atlas-grid)"/>
          <path d="M88 18L297 30 506 65 514 168 470 278 380 322 243 298 137 230 91 137Z" fill="#65827d" fillOpacity=".10" stroke="#819894" strokeOpacity=".35" strokeDasharray="4 5"/>
          <path d={ringRoad} fill="none" stroke="#9eaf9e" strokeOpacity=".27" strokeWidth="3"/>
          <polyline points={river} fill="none" stroke="#0d5f70" strokeWidth="12"/>
          <polyline points={river} fill="none" stroke="#63c7c0" strokeOpacity=".70" strokeWidth="2.5"/>
          {stage>.12&&aligned&&<ellipse cx="165" cy="126" rx="280" ry="83" transform={"rotate("+Math.atan2(wind.z,wind.x)*180/Math.PI+" 165 126)"} fill="url(#atlas-plume)" opacity={stage}/>}
          <text x="27" y="304" className="atlas-river-label">Сырдария</text>
          <text x="501" y="23" fill="#c5d9d4" fontSize="12">С ↑</text>
          <line x1={width-120} x2={width-70} y1={height-18} y2={height-18} stroke="#9cb9b5" strokeWidth="2"/><text x={width-66} y={height-14} fill="#adcbc5" fontSize="10">1 км</text>
          {rows.map(row=>{const [x,y]=project(row.lat,row.lon);const style=riskStyles[row.risk];return <g key={row.id}>
            <circle cx={x} cy={y} r={row.id===active.id?22:15} fill={style.color} fillOpacity=".18" stroke={style.color} strokeOpacity=".66" strokeWidth={row.id===active.id?2:1}/>
            <circle cx={x} cy={y} r={row.id===active.id?6:4} fill={style.color}/>
            <text x={x+(x>width-75?-10:10)} y={y-11} textAnchor={x>width-75?"end":"start"} className="atlas-map-label">{row.name}</text>
          </g>;})}
          <circle cx={anchorX} cy={anchorY} r="2" fill="#fff"/>
        </svg>
        <div className="atlas-legend">{Object.entries(riskStyles).map(([key,style])=><span key={key}><i style={{background:style.color}}/>{style.label}</span>)}</div>
      </div>
      <div className="atlas-readings">
        <div className="atlas-detail"><div><MapPin size={15}/><b>{active.name}</b></div><p><strong style={{color:risk.color}}>{labelDigits(active.index)}</strong><span>{risk.label}{active.reduction>=.005?" · көшет −"+Math.round(active.reduction*100)+"%":""}</span></p></div>
        <div className="atlas-rows" aria-label="Шағын аудандардың шаң индексі">{rows.map(row=><button type="button" key={row.id} aria-pressed={row.id===selected} onClick={()=>setSelected(row.id)}>
          <i style={{background:riskStyles[row.risk].color}}/><span>{row.name}</span><b>{labelDigits(row.index)}</b></button>)}</div>
      </div>
    </div>
    <div className="atlas-notes"><p><Navigation2 size={14}/>{arrival===null?<>Жел жоқ · шаң тасымалы есептелмейді</>:aligned?<>Аралқұмнан ~400 км · {speed} м/с кезінде ~{arrival.toFixed(1).replace(".",",")} сағат</>:<>Бұл желде Аралқұм шлейфі қалаға бағытталмаған</>}</p>
      <p>Шартты шаң индексі. Жасыл — осы сценарийде шлейфтен тыс. Орташа әсер 0,30-дан, жоғары қауіп 0,60-тан басталады. Аудандардың шекарасы сызбалық.</p>
      <details><summary>Дереккөздер · облыста {regionalDistricts.length} аудан</summary><p>{regionalDistricts.join(" · ")}. Қызылорда — облыс орталығы. Картада қаланың {rows.length} таңдалған шағын ауданы көрсетілген.</p>
      <div><a href="https://www.gov.kz/org/kyzylorda?lang=ru" target="_blank" rel="noreferrer">Облыс әкімдігі</a><a href="https://atau.kz/ru/search?oblast=10&page=39&search=" target="_blank" rel="noreferrer">Атау тізілімі</a><a href="https://www.kazhydromet.kz/uploads/files_calendar/4830/file/6682aadd82581kyzylorda-aprel-rus.pdf#page=16" target="_blank" rel="noreferrer">Қазгидромет картасы</a><a href="https://doi.org/10.1029/2022JD036618" target="_blank" rel="noreferrer">Аралқұм зерттеуі</a></div></details>
    </div>
  </section>;
}
