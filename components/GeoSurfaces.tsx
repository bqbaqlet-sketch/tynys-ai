import { useEffect, useMemo } from "react";
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, ShapeUtils, Vector2 } from "three";
import { CITY_DEPTH, CITY_WIDTH, roadWidths, type CityData, type Ring } from "@/lib/city-geography";
import { surfaceMaterial } from "./geo-materials";

const streetColors=["#344350","#414e58","#4b555c","#777569","#a99d83"].map(value=>new Color(value));
const vergeColors=["#96958b","#a8a294","#aaa698","#9a937e","#939176"].map(value=>new Color(value));
const railBed=new Color("#71665d"),railTop=new Color("#b2bbc0"),railSide=new Color("#80665a"),bridgeTrim=new Color("#858e8a");
const edgeLine=new Color("#c5c7b9"),laneDash=new Color("#e4c889"),shoreline=new Color("#668376");
const waterColors=["#276772","#286a77","#346e74","#215e69"].map(value=>new Color(value));
const grassColors=["#5b7442","#607b4e","#506b45","#6a7d4a","#536842"].map(value=>new Color(value));
const chunkSize=370;

type MeshBatch={positions:number[];colors:number[];trackCoords:number[]};
type Layer="street"|"water"|"grass"|"track"|"rail";
type Vertex=[number,number];
type TrackCoords=(x:number,z:number)=>Vertex;
const limits=[[0,-CITY_WIDTH/2,1],[0,CITY_WIDTH/2,-1],[1,-CITY_DEPTH/2,1],[1,CITY_DEPTH/2,-1]] as const;

function clipToMap(outline:Vertex[]){
  for(const [axis,limit,side] of limits){
    if(!outline.length)return outline;
    const clipped:Vertex[]=[];
    let prev=outline.at(-1)!;
    for(const next of outline){
      const a=(prev[axis]-limit)*side,b=(next[axis]-limit)*side;
      if((a<0)!==(b<0)){
        const t=a/(a-b);
        clipped.push([prev[0]+(next[0]-prev[0])*t,prev[1]+(next[1]-prev[1])*t]);
      }
      if(b>=0)clipped.push(next);
      prev=next;
    }
    outline=clipped;
  }
  return outline;
}

function buildSurfaces(data:CityData){
  const batches=new Map<string,{layer:Layer;batch:MeshBatch}>();
  function batchAt(layer:Layer,x:number,z:number){
    const key=layer+"/"+Math.floor(x/chunkSize)+"/"+Math.floor(z/chunkSize);
    let entry=batches.get(key);
    if(!entry){entry={layer,batch:{positions:[],colors:[],trackCoords:[]}};batches.set(key,entry);}
    return entry.batch;
  }
  function point(batch:MeshBatch,x:number,y:number,z:number,color:Color,coords?:TrackCoords){
    batch.positions.push(x,y,z);batch.colors.push(color.r,color.g,color.b);
    if(coords)batch.trackCoords.push(...coords(x,z));
  }
  function face(layer:Layer,vertices:Vertex[],height:number,color:Color,coords?:TrackCoords){
    if(vertices.some(([x,z])=>Math.abs(x)>CITY_WIDTH/2||Math.abs(z)>CITY_DEPTH/2))vertices=clipToMap(vertices);
    if(vertices.length<3)return;
    const [x,z]=vertices[0],batch=batchAt(layer,x,z);
    for(let i=1;i<vertices.length-1;i++){
      point(batch,x,height,z,color,coords);
      point(batch,vertices[i][0],height,vertices[i][1],color,coords);
      point(batch,vertices[i+1][0],height,vertices[i+1][1],color,coords);
    }
  }
  function strip(layer:Layer,line:Ring,width:number,height:number,color:Color,offset=0){
    let ax=line[0],az=line[1],distance=0;
    for(let i=2;i<line.length;i+=2){
      const bx=line[i],bz=line[i+1],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      if(length<.02)continue;
      const nx=-dz/length,nz=dx/length,half=width*.5;
      const coords:TrackCoords|undefined=layer==="track"?(x,z)=>[distance+(x-ax)*nz-(z-az)*nx,(x-ax)*nx+(z-az)*nz]:undefined;
      const count=Math.ceil(length/120);
      for(let segment=0;segment<count;segment++){
        const start=segment/count,end=(segment+1)/count;
        const x1=ax+dx*start+nx*offset,z1=az+dz*start+nz*offset;
        const x2=ax+dx*end+nx*offset,z2=az+dz*end+nz*offset;
        face(layer,[[x1+nx*half,z1+nz*half],[x2+nx*half,z2+nz*half],
          [x2-nx*half,z2-nz*half],[x1-nx*half,z1-nz*half]],height,color,coords);
      }
      ax=bx;az=bz;distance+=length;
    }
  }
  function polygon(layer:Layer,rings:Ring[],height:number,color:Color){
    const outlines=rings.map(ring=>{
      const v=[];
      for(let i=0;i<ring.length;i+=2)v.push(new Vector2(ring[i],ring[i+1]));
      return v;
    });
    const outer=outlines[0],holes=outlines.slice(1);
    const points=[outer,...holes].flat();
    const triangles=ShapeUtils.triangulateShape(outer,holes);
    for(const [i,j,k] of triangles){
      const a=points[i],b=points[j],c=points[k];
      const winding=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      face(layer,(winding>0?[a,c,b]:[a,b,c]).map(p=>[p.x,p.y]),height,color);
    }
  }

  data.green.forEach((rings,i)=>{
    for(const ring of rings)polygon("grass",[ring],.012,grassColors[i%grassColors.length]);
  });
  for(const [kind,line] of data.streams)strip("water",line,kind===0?6.4:1.25,.020,waterColors[2]);
  data.water.forEach((rings,i)=>{
    for(const ring of rings)strip("grass",[...ring,ring[0],ring[1]],1.2,.014,shoreline);
    polygon("water",rings,.022,waterColors[i%waterColors.length]);
  });
  for(const line of data.rail){
    strip("track",line,1.08,.026,railBed);
    for(const side of [-1,1]){
      strip("rail",line,.072,.048,railSide,side*.222);
      strip("rail",line,.039,.054,railTop,side*.222);
    }
  }
  for(const [kind,bridge,,line] of data.roads){
    const width=roadWidths[kind],height=bridge?.090:.051+(4-kind)*.005;
    strip("street",line,width+(kind<3?.92:.33),height-.001,vergeColors[kind]);
    strip("street",line,width,height,streetColors[kind]);
    if(bridge)for(const side of [-1,1])strip("street",line,.15,height+.04,bridgeTrim,side*(width*.5+.24));
    if(kind>1)continue;
    for(const side of [-1,1])strip("street",line,.065,height+.006,edgeLine,side*(width*.5-.20));
    for(let i=2;i<line.length;i+=2){
      const ax=line[i-2],az=line[i-1],dx=line[i]-ax,dz=line[i+1]-az,length=Math.hypot(dx,dz);
      for(let t=.20;t+1<length;t+=3.2){
        const u=t/length,v=Math.min(length,t+1.30)/length;
        strip("street",[ax+dx*u,az+dz*u,ax+dx*v,az+dz*v],.09,height+.009,laneDash);
      }
    }
  }
  return [...batches].map(([key,{layer,batch}])=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(batch.positions,3));
    geometry.setAttribute("color",new Float32BufferAttribute(batch.colors,3));
    if(layer==="track")geometry.setAttribute("trackUV",new Float32BufferAttribute(batch.trackCoords,2));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    return {key,layer,geometry};
  });
}

export default function GeoSurfaces({data}:{data:CityData}){
  const batches=useMemo(()=>buildSurfaces(data),[data]);
  const materials=useMemo(()=>{
    const street=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.97});
    const water=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.38,metalness:.06});
    const grass=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.94});
    const track=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:1});
    const rail=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.32,metalness:.36});
    surfaceMaterial(street,"streets");surfaceMaterial(water,"water");surfaceMaterial(grass,"grass");surfaceMaterial(track,"sleepers");
    surfaceMaterial(rail,"rail");
    return {street,water,grass,track,rail};
  },[]);
  useEffect(()=>()=>{batches.forEach(({geometry})=>geometry.dispose());Object.values(materials).forEach(material=>material.dispose());},[batches,materials]);
  return <>{batches.map(({key,layer,geometry})=><mesh key={key} geometry={geometry} material={materials[layer]} receiveShadow dispose={null}/>)}</>;
}
