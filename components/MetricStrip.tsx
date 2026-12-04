import { Activity, Layers3, ShieldCheck, Wind } from "lucide-react";
import type { metricsFor } from "@/lib/model";
type Metrics=ReturnType<typeof metricsFor>;
export default function MetricStrip({m,speed}:{m:Metrics;speed:number}){
  const frac=speed/30,hot=m.covered>0;
  return <section className="metrics" aria-label="Модель көрсеткіштері">
    <article className={"metric "+(m.sensor&&m.sensor.pm10<=45?"sensor-green":"")}>
      <div className="metric-label"><Activity size={15} className="aqua-ink"/>{m.sensor?"Ық жақтағы датчик":"Ауладағы шаң"} <span>PM10</span></div>
      <div className="metric-body"><div><strong>{m.sensor?.pm10??m.pm10}</strong><small>мкг/м³</small></div>
        {m.sensor?<span className="sensor-compare" title={"Қорғаныссыз осы нүктеде "+m.sensor.baseline+" мкг/м³"}>Аудан орт.<b>{m.pm10}</b></span>:<svg className="spark-chart" viewBox="0 0 82 31" role="img" aria-label="Жел күшейгендегі шаң деңгейінің модельдік өзгерісі">
          <path d="M2 28H80" stroke="#33434b" strokeDasharray="2 4"/>
          <path d="M2 26L79 5L79 28L2 28Z" fill="#345a59" opacity=".40"/>
          <path d="M2 26L79 5" stroke="#78cdb9" strokeWidth="1.65" fill="none"/>
          <circle cx={2+77*frac} cy={26-21*frac} r="3.2" fill="#a9eee0"/>
        </svg>}
      </div>
    </article>
    <article className="metric">
      <div className="metric-label"><Layers3 size={15} className="gold-ink"/>Топырақтың тұздануы</div>
      <div className="metric-body"><div><strong>{m.salinityIndex.toFixed(2).replace(".",",")}</strong><small>NDSI</small></div><span className="level-chip">{m.salinityIndex>.64?"Жоғары":"Орташа"}</span></div>
    </article>
    <article className="metric">
      <div className="metric-label"><ShieldCheck size={15} className="lime-ink"/>Қорғалған аулалар</div>
      <div className="metric-body"><div><strong>{m.protection}</strong><small>%</small></div>
        <div className="yard-slots" aria-label={m.protectedCount+" қорғалған аула тобы"}>{m.districts.map(d=><i key={d.id} className={d.shielding>=.095?"filled":""}/>)}</div>
      </div>
    </article>
    <article className="metric">
      <div className="metric-label"><Wind size={15} className="coral-ink"/>Шаң басқан аумақ</div>
      <div className="metric-body"><div><strong>{m.covered}</strong><small>%</small></div><span className={"clear-readout"+(hot?" exposed":"")}><i/>{m.clear}% таза</span></div>
    </article>
  </section>;
}
