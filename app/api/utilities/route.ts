import { handleUtilityAdvice } from "@/lib/utilities-server";

export const runtime="nodejs";
export function POST(request:Request){
  return handleUtilityAdvice(request,process.env.GEMINI_API_KEY);
}
