import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { localReport, parseReading, validReport, type AnalysisInput } from "./report";
import { zones } from "./model";

const instructions = "Сен Қызылордадағы Сол жағалаудың қала аэродинамикасы мен топырақтану маманысың. Тек қазақша, табиғи тілмен жаз. Бұл оқу симуляциясы. Есепті нақты өлшем деп көрсетпе. Берілген сандарды дәл пайдалан. risk өрісінде шаң қақпанын және қай аулада жүктеме жоғары екенін сипатта. species өрісінде модельдің ережесін қолдан: сексеуіл мен жиде қалада және қала сыртында өседі, қарағаш аулада және қала сыртында өседі, ақ терек тек қала сыртында өседі. Қолайсыз жерге отырғызылған көшет өспейді. Желге көлденең сексеуіл белдеуін ұсын. benefit өрісінде нақты модельдік нәтижені немесе шартты болжамды ажырат. Үш бөлімнің жалпы көлемі 150 сөзден аспасын. Әр өріс бір қысқа абзац, маркер мен тақырыпсыз болсын.";
async function analyze(s:AnalysisInput,key?:string){
  const fallback=()=>({report:localReport(s),source:"model" as const});
  if(!key?.trim())return fallback();
  try{
    const model=new GoogleGenerativeAI(key).getGenerativeModel({
      model:"gemini-2.5-flash",systemInstruction:instructions,
      generationConfig:{temperature:.35,maxOutputTokens:1800,responseMimeType:"application/json",responseSchema:{
        type:SchemaType.OBJECT,properties:{risk:{type:SchemaType.STRING},species:{type:SchemaType.STRING},benefit:{type:SchemaType.STRING}},required:["risk","species","benefit"],
      }},
    },{timeout:9000});
    const data={...s,areas:s.areas?.map(a=>({name:zones[a.id].name,coveredPercent:a.covered}))};
    const result=await model.generateContent(JSON.stringify(data));
    const report:unknown=JSON.parse(result.response.text());
    if(validReport(report))return {report,source:"gemini" as const};
  }catch{/* Live demonstrations can continue with the same scenario snapshot. */}
  return fallback();
}
export async function handleAnalysis(req:Request,key?:string){
  let body:unknown;
  try{body=await req.json();}catch{return Response.json({error:"Сұрау пішімі дұрыс емес."},{status:400});}
  const s=parseReading(body);
  if(!s)return Response.json({error:"Модель параметрлерін тексеріңіз."},{status:400});
  return Response.json(await analyze(s,key),{headers:{"Cache-Control":"no-store"}});
}
