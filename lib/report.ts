import { clamp, windName, zones, type Reading, type Report } from "./model";
export type AnalysisInput = Reading & { areas?: { id: number; covered: number }[]; reduction?: number; wallCount?:number; cityPm10?:number };
export const sectionNames = ["Қауіп бағалауы", "Оңтайлы ағаш түрлері", "Экологиялық тиімділік"] as const;
export function localReport(s:AnalysisInput):Report {
  const ranked=s.areas?.slice().sort((a,b)=>b.covered-a.covered);
  const worst=ranked?.[0],clear=ranked?.[ranked.length-1];
  let risk="";
  if(worst && worst.covered>0){
    risk=zones[worst.id].name+" аумағының "+worst.covered+"%-ын шаң басты. ";
    if(clear && clear.id!==worst.id && clear.covered<worst.covered)risk+=zones[clear.id].short+" бөлігінде шаң басқан аумақ "+clear.covered+"%. ";
  }else if(worst){
    risk="Модельде әзірге шаң басқан аула жоқ. ";
  }else{
    risk=s.windSpeed>16?"Тұйық аулалардың ық жағында шаң жиналуы ықтимал. ":"Тығыз салынған аулалардың ық жағын бақылаңыз. ";
  }
  risk+=(s.windSpeed?windName(s.windDirection)+" соққан жел "+s.windSpeed+" м/с. ":"Қазір жел жоқ. ")+((s.wallCount||s.treeCount)?"Ық жақтағы":"Ауладағы")+" PM10 деңгейі "+s.pm10+" мкг/м³.";
  const alignment=(Math.round(s.windDirection)+90)%180;
  const plants="Сексеуілді";
  const species=plants+" жел өтіндегі шетке екі қатар егіңіз. Белдеуді желге көлденең, солтүстіктен "+alignment+"° азимутпен бағыттаңыз. Тұздану индексі "+s.salinityIndex.toFixed(2).replace(".",",")+".";
  let benefit:string;
  if(s.treeCount||s.wallCount){
    const projected=s.reduction??Math.min(55,Math.round(50*(1-Math.exp(-s.treeCount/70))));
    const devices=[s.treeCount?s.treeCount+" ағаш":"",s.wallCount?s.wallCount+" қорғаныс дуалы":""].filter(Boolean).join(", ");
    benefit="Орнатылған қорғаныс — "+devices+". "+(projected>0?"Модель бойынша аулалардағы шаң жүктемесі "+projected+"%-ға азайды.":"Бұл орналасуда аулалардағы орташа әсер 1%-дан төмен. Қорғанысты ауланың жел жақ шетіне жақындатыңыз.");
  } else {
    const hypothetical=Math.round(clamp(.10+s.windSpeed*.004,0,.28)*100);
    benefit="Қазір қорғаныш белдеуі жоқ. Жел жаққа екі қатар ағаш отырғызғанда, модельдік бағалау бойынша сол ауладағы шаң шамамен "+hypothetical+"%-ға азаюы мүмкін.";
  }
  return {risk,species,benefit};
}
const numericRanges:Record<keyof Reading,[number,number]>={windSpeed:[0,30],windDirection:[0,360],treeCount:[0,100000],pm10:[0,2000],salinityIndex:[0,1]};
export function parseReading(value:unknown):AnalysisInput|null{
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const v=value as Record<string,unknown>;
  for(const [name,[lo,hi]] of Object.entries(numericRanges)){
    const n=v[name];if(typeof n!=="number"||!Number.isFinite(n)||n<lo||n>hi)return null;
  }
  if(!Number.isInteger(v.treeCount))return null;
  const s=Object.fromEntries(Object.keys(numericRanges).map(k=>[k,v[k]])) as Reading;
  const out:AnalysisInput={...s};
  if(typeof v.wallCount==="number"&&Number.isInteger(v.wallCount)&&v.wallCount>=0&&v.wallCount<=10000)out.wallCount=v.wallCount;
  if(typeof v.cityPm10==="number"&&Number.isFinite(v.cityPm10)&&v.cityPm10>=0&&v.cityPm10<=2000)out.cityPm10=v.cityPm10;
  if(Array.isArray(v.areas)&&v.areas.length===zones.length){
    const verified=v.areas.every(a=>a&&Number.isInteger(a.id)&&zones[a.id]&&typeof a.covered==="number"&&Number.isFinite(a.covered)&&a.covered>=0&&a.covered<=100);
    if(verified&&new Set(v.areas.map(a=>a.id)).size===zones.length)out.areas=v.areas.map(a=>({id:a.id,covered:Math.round(a.covered)}));
  }
  if(typeof v.reduction==="number"&&Number.isFinite(v.reduction)&&v.reduction>=0&&v.reduction<=100)out.reduction=Math.round(v.reduction);
  return out;
}
export function validReport(value:unknown):value is Report{
  if(!value||typeof value!=="object")return false;
  const v=value as Record<string,unknown>, parts=[v.risk,v.species,v.benefit];
  const kazakh=parts.every(t=>{
    if(typeof t!=="string"||t.trim().length<5)return false;
    const cyrillic=t.match(/\p{Script=Cyrillic}/gu)?.length??0,letters=t.match(/\p{Letter}/gu)?.length??1;
    return cyrillic/letters>.70&&/[әғқңөұүіһ]/i.test(t);
  });
  return kazakh&&parts.join(" ").trim().split(/\s+/).length<=150;
}
