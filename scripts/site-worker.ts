import assets from "qumshield:assets";
import { handleAnalysis } from "../lib/analyze-server";
import { handleUtilityAdvice } from "../lib/utilities-server";

export default {
  async fetch(request:Request,env:{GEMINI_API_KEY?:string}):Promise<Response> {
    const url=new URL(request.url);
    if(url.pathname==="/api/analyze"){
      if(request.method!=="POST")return new Response(null,{status:405,headers:{Allow:"POST"}});
      return handleAnalysis(request,env.GEMINI_API_KEY);
    }
    if(url.pathname==="/api/utilities"){
      if(request.method!=="POST")return new Response(null,{status:405,headers:{Allow:"POST"}});
      return handleUtilityAdvice(request,env.GEMINI_API_KEY);
    }
    if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
    const key=url.pathname==="/"&&request.headers.get("rsc")==="1"?"/__rsc":url.pathname;
    if(!Object.hasOwn(assets,key))return new Response("Бет табылмады.",{status:404});
    const file=assets[key];
    const body=request.method==="HEAD"?null:file.binary?Uint8Array.from(atob(file.body),c=>c.charCodeAt(0)):file.body;
    return new Response(body,{headers:{
      "Content-Type":file.type,"Cache-Control":key.startsWith("/_next/static/")?"public,max-age=31536000,immutable":"no-cache",
      "Vary":"RSC","X-Content-Type-Options":"nosniff",
    }});
  },
};
