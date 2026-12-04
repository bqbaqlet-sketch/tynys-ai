// Package the prerendered Next page and the same analysis handler for Sites.
// Vercel serves the ordinary Next build directly.
import { readdir, readFile, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const assets={};
const media={".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2",".woff":"font/woff",".png":"image/png",".wasm":"application/wasm"};
async function add(key,file,type,binary=false){
  assets[key]={type,binary,body:await readFile(file,binary?"base64":"utf8")};
}
async function visit(dir,prefix){
  for(const item of await readdir(dir,{withFileTypes:true})){
    const file=path.join(dir,item.name),key=prefix+"/"+item.name;
    if(item.isDirectory())await visit(file,key);
    else if(media[path.extname(file)])await add(key,file,media[path.extname(file)],/\.(woff2?|png|wasm)$/.test(file));
  }
}
await visit(".next/static","/_next/static");
await add("/",".next/server/app/index.html","text/html; charset=utf-8");
await add("/__rsc",".next/server/app/index.rsc","text/x-component; charset=utf-8");
await add("/icon.svg","app/icon.svg","image/svg+xml");
await add("/models/hero.glb","public/models/hero.glb","model/gltf-binary",true);
await add("/models/corona.glb","public/models/corona.glb","model/gltf-binary",true);
for(const file of await readdir("public/models/kenney"))if(file.endsWith(".glb"))await add("/models/kenney/"+file,"public/models/kenney/"+file,"model/gltf-binary",true);
await add("/geo/qyzylorda.json","public/geo/qyzylorda.json","application/json; charset=utf-8");
await add("/geo/sentinel-2025.jpg","public/geo/sentinel-2025.jpg","image/jpeg",true);
await mkdir("dist/server",{recursive:true});
await mkdir("dist/.openai",{recursive:true});
await copyFile(".openai/hosting.json","dist/.openai/hosting.json");
await build({
  entryPoints:["scripts/site-worker.ts"],outfile:"dist/server/index.js",bundle:true,minify:true,
  platform:"browser",format:"esm",target:"es2022",logLevel:"warning",
  plugins:[{name:"next-assets",setup(b){
    b.onResolve({filter:/^qumshield:assets$/},()=>({path:"assets",namespace:"qumshield"}));
    b.onLoad({filter:/.*/,namespace:"qumshield"},()=>({contents:JSON.stringify(assets),loader:"json"}));
  }}],
});
console.log("Sites Worker and "+Object.keys(assets).length+" local assets are ready.");
