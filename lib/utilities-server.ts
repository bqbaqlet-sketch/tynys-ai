import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { calculateUtilities, parseUtilityInput, utilityAdvice } from "./utilities";

export async function handleUtilityAdvice(request:Request,key?:string){
  let body:unknown;
  try{body=await request.json();}catch{return Response.json({error:"Сұрау пішімі дұрыс емес."},{status:400});}
  const input=parseUtilityInput(body);
  if(!input)return Response.json({error:"Есептегіш мәндерін тексеріңіз."},{status:400});
  const tips=utilityAdvice(input);
  if(key?.trim())try{
    const model=new GoogleGenerativeAI(key).getGenerativeModel({
      model:"gemini-2.5-flash",
      systemInstruction:"Қызылорда тұрғынына қазақ тілінде су және электр үнемдеу туралы екі қысқа қосымша кеңес бер. Берілген есепті өзгертпе. Қосымша кеңесте ақша сомасы, өлшем және кепілдік жазба. Берілген кеңесті қайталама.",
      generationConfig:{temperature:.4,maxOutputTokens:900,responseMimeType:"application/json",responseSchema:{type:SchemaType.OBJECT,properties:{tips:{type:SchemaType.ARRAY,items:{type:SchemaType.STRING}}},required:["tips"]}},
    },{timeout:8500});
    const result=await model.generateContent(JSON.stringify({input,bill:calculateUtilities(input),tips}));
    const extra:unknown=JSON.parse(result.response.text()).tips;
    if(Array.isArray(extra)){
      const validated=extra.filter((tip):tip is string=>typeof tip==="string"&&tip.length>12&&tip.length<360&&!/[\d₸%]/u.test(tip)).slice(0,2);
      if(validated.length)return Response.json({tips:[...tips,...validated],source:"gemini"});
    }
  }catch{/* The calculation works without a provider. */}
  return Response.json({tips,source:"local"});
}
