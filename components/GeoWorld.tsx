import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MeshLambertMaterial, MeshStandardMaterial, Object3D, ShapeUtils, SRGBColorSpace, Vector2, type InstancedMesh, type Mesh } from "three";
import { CITY_DEPTH, CITY_WIDTH, alignLandmarks, boundsOf, pointInRing, roadWidths, type CityData, type Ring } from "@/lib/city-geography";
import { stormAt, type CityWeather } from "@/lib/city-storm";
import { random } from "@/lib/model";
import { assetUrl } from "@/lib/deployment";
import GeoLandmarks from "./GeoLandmarks";
import GeoSurfaces from "./GeoSurfaces";
import TexturedMaterial from "./TexturedMaterial";
import { facadeMaterial, surfaceMaterial } from "./geo-materials";

let basemap:HTMLCanvasElement|undefined;
export function makeCityBasemap(data:CityData,imagery?:HTMLImageElement){
  if(basemap&&!imagery)return basemap;
  const canvas=document.createElement("canvas");canvas.width=3072;canvas.height=3360;
  const c=canvas.getContext("2d")!;
  c.fillStyle="#9b9075";c.fillRect(0,0,canvas.width,canvas.height);
  if(imagery){
    c.globalAlpha=.82;c.drawImage(imagery,0,0,canvas.width,canvas.height);c.globalAlpha=1;
    return canvas;
  }
  c.setTransform(canvas.width/CITY_WIDTH,0,0,canvas.height/CITY_DEPTH,canvas.width/2,canvas.height/2);
  function draw(points:Ring){
    c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  }
  const areas=(sets:Ring[][],color:string)=>{
    c.fillStyle=color;
    for(const rings of sets){c.beginPath();for(const ring of rings){draw(ring);c.closePath();}c.fill("evenodd");}
  };
  areas(data.green,"#567d5099");
  c.lineCap="round";c.lineJoin="round";
  c.strokeStyle="#487a83";
  for(const [kind,points] of data.streams){c.beginPath();draw(points);c.lineWidth=kind===0?8:2;c.stroke();}
  areas(data.water,"#327a8c");
  c.strokeStyle="#777068";c.lineWidth=2.7;
  for(const line of data.rail){c.beginPath();draw(line);c.stroke();}
  for(const kind of [4,3,2,1,0]){
    for(const width of [roadWidths[kind]+1.35,roadWidths[kind]]){
      c.beginPath();for(const [type,bridge,,points] of data.roads)if(type===kind&&!bridge)draw(points);
      c.strokeStyle=width>roadWidths[kind]?"#b7b5a3":kind<2?"#525b5b":kind===4?"#bcb29a":"#606664";c.lineWidth=width;c.stroke();
    }
  }
  for(const [type,bridge,,points] of data.roads)if(bridge){c.beginPath();draw(points);c.strokeStyle="#525c5d";c.lineWidth=roadWidths[type]+1.2;c.stroke();}
  c.strokeStyle="#ddc991";c.lineWidth=.35;c.setLineDash([1.3,1.2]);
  c.beginPath();for(const [type,,,points] of data.roads)if(type<=1)draw(points);c.stroke();c.setLineDash([]);
  c.fillStyle="#bec195";
  for(const [, ,ring] of data.buildings){c.beginPath();draw(ring);c.closePath();c.fill();}
  if(!imagery)basemap=canvas;
  return canvas;
}

function makeBuildingBatches(data:CityData){
  const {replaced}=alignLandmarks(data);
  const batches=new Map<string,{vertices:number[];colors:number[];details:number[]}>();
  const roof=new Color(),wall=new Color(),triangles:Vector2[]=[];
  const roofs=["#a7644c","#526168","#aaa188","#68796e","#77858e","#c8996a","#56545b","#888b84","#a6a4a0"];
  const walls=[
    ["#b89b83","#d4c6a5","#899799","#bd9d84","#bdbaa9","#b18c71","#a3a58d","#b7a091","#9eaaad"],
    ["#aead9d","#cca583","#bcb7ab","#aaa99e","#a2aaa3","#c2bdb0","#a5988f","#c3a486","#a1adb0"],
    ["#b49e89","#a6aaa9","#c6bbb1","#ae9982","#9fa5a3","#b8a086","#919d9a","#c1b5a0","#a4a192"],
  ];
  for(const [height,kind,ring] of data.buildings){
    const {minX,minZ,maxX,maxZ}=boundsOf(ring),x=(minX+maxX)/2,z=(minZ+maxZ)/2;
    if(Math.abs(x)>CITY_WIDTH/2||Math.abs(z)>CITY_DEPTH/2||replaced.has(ring))continue;
    const key=Math.floor(x/410)+","+Math.floor(z/410);
    let batch=batches.get(key);
    if(!batch){batch={vertices:[],colors:[],details:[]};batches.set(key,batch);}
    const variation=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0;
    roof.set(roofs[variation%roofs.length]);
    wall.set(walls[kind][(variation>>>6)%roofs.length]);
    triangles.length=0;
    for(let i=0;i<ring.length;i+=2)triangles.push(new Vector2(ring[i],ring[i+1]));
    const vertex=(px:number,y:number,pz:number,shade:Color,u:number,v:number,hasDetails:number)=>{
      batch.vertices.push(px,y,pz);batch.colors.push(shade.r,shade.g,shade.b);batch.details.push(u,v,hasDetails);
    };
    const orientation=ShapeUtils.area(triangles)>0;
    for(let i=0;i<triangles.length;i++){
      const a=triangles[i],b=triangles[(i+1)%triangles.length],u=orientation?a:b,v=orientation?b:a;
      const length=u.distanceTo(v);
      const finish=length>.90&&height>.85?(kind===0||(variation&3)===0?2:3):1;
      const columns=Math.max(1,Math.round(length/(kind===1?1.05:1.18)));
      const floors=Math.max(1,Math.round(height/.95));
      const offset=(variation%67)*3+i*19;
      vertex(u.x,0,u.y,wall,offset,0,finish);vertex(v.x,height,v.y,wall,offset+columns,floors,finish);vertex(v.x,0,v.y,wall,offset+columns,0,finish);
      vertex(u.x,0,u.y,wall,offset,0,finish);vertex(u.x,height,u.y,wall,offset,floors,finish);vertex(v.x,height,v.y,wall,offset+columns,floors,finish);
    }
    for(const [a,b,c] of ShapeUtils.triangulateShape(triangles,[])){
      const i=triangles[a],j=triangles[b],k=triangles[c];
      const [u,v]=(j.x-i.x)*(k.y-i.y)-(j.y-i.y)*(k.x-i.x)>0?[k,j]:[j,k];
      vertex(i.x,height,i.y,roof,0,0,0);vertex(u.x,height,u.y,roof,0,0,0);vertex(v.x,height,v.y,roof,0,0,0);
    }
  }
  return [...batches.entries()].map(([key,batch])=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(batch.vertices,3));
    geometry.setAttribute("color",new Float32BufferAttribute(batch.colors,3));
    geometry.setAttribute("facadeUV",new Float32BufferAttribute(batch.details,3));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    return {key,geometry};
  });
}

function ParkTrees({data,stress}:{data:CityData;stress:number}){
  const crowns=useRef<InstancedMesh>(null),trunks=useRef<InstancedMesh>(null);
  const trees=useMemo(()=>{
    const rng=random(60284),points:{x:number;z:number;size:number}[]=[];
    for(const ring of data.green.flat()){
      const {minX,minZ,maxX,maxZ}=boundsOf(ring);
      if(Math.abs(maxX-minX)>850||Math.abs(maxZ-minZ)>850)continue;
      const count=Math.min(70,Math.round((maxX-minX)*(maxZ-minZ)/96));
      for(let i=0;i<count;i++){
        const x=minX+rng()*(maxX-minX),z=minZ+rng()*(maxZ-minZ);
        if(Math.abs(x)<CITY_WIDTH/2-1&&Math.abs(z)<CITY_DEPTH/2-1&&pointInRing(x,z,ring))points.push({x,z,size:.75+rng()*.86});
      }
    }
    return points;
  },[data]);
  useLayoutEffect(()=>{
    const crown=crowns.current,trunk=trunks.current;if(!crown||!trunk)return;
    const shape=new Object3D(),color=new Color(),dry=new Color("#a28965");
    trees.forEach(({x,z,size},i)=>{
      shape.position.set(x,1.15*size,z);shape.scale.set(.14*size,2.3*size,.14*size);shape.updateMatrix();trunk.setMatrixAt(i,shape.matrix);
      const canopy=size*(1-.9*stress);
      for(let part=0;part<3;part++){
        const angle=i*2.399+part*2.094,spread=part===0?0:.53*canopy;
        shape.position.set(x+Math.sin(angle)*spread,(part===0?2.74:2.29)*size,z+Math.cos(angle)*spread);
        shape.scale.set((part===0?.85:.62)*canopy,(part===0?1.2:.75)*canopy,.67*canopy);shape.updateMatrix();
        const instance=i*3+part;
        crown.setMatrixAt(instance,shape.matrix);
        color.set(["#527447","#6f934e","#869657","#406b50","#5e825e"][(i+part)%5]).lerp(dry,stress);
        crown.setColorAt(instance,color);
      }
    });
    crown.instanceMatrix.needsUpdate=true;trunk.instanceMatrix.needsUpdate=true;
    if(crown.instanceColor)crown.instanceColor.needsUpdate=true;
    crown.computeBoundingSphere();trunk.computeBoundingSphere();
  },[trees,stress]);
  return <><instancedMesh ref={trunks} args={[undefined,undefined,trees.length]} castShadow><cylinderGeometry args={[.5,.64,1,8]}/><TexturedMaterial style="bark" color="#685344" roughness={.95}/></instancedMesh>
    <instancedMesh ref={crowns} args={[undefined,undefined,trees.length*3]} castShadow receiveShadow><icosahedronGeometry args={[1,1]}/><TexturedMaterial style="leaf" roughness={.86}/></instancedMesh></>;
}

export default function GeoWorld({data,stress,night,weather}:{data:CityData;stress:number;night:number;weather:CityWeather}){
  const windowLight=useMemo(()=>({value:0}),[]);
  windowLight.value=night;
  const batchMeshes=useRef<(Mesh|null)[]>([]),last=useRef(-Infinity);
  const texture=useMemo(()=>{const texture=new CanvasTexture(makeCityBasemap(data));texture.colorSpace=SRGBColorSpace;texture.anisotropy=16;return texture;},[data]);
  const batches=useMemo(()=>makeBuildingBatches(data),[data]);
  const materials=useMemo(()=>{
    const terrain=new MeshStandardMaterial({map:texture,roughness:.97});surfaceMaterial(terrain,"terrain");
    const facade=new MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.83});facadeMaterial(facade,windowLight);
    const distant=new MeshLambertMaterial({vertexColors:true});
    return {terrain,facade,distant};
  },[texture,windowLight]);
  useEffect(()=>{
    const image=new Image();
    image.onload=()=>{texture.image=makeCityBasemap(data,image);texture.needsUpdate=true;};
    image.src=assetUrl("/geo/sentinel-2025.jpg");
    return ()=>{image.onload=null;};
  },[data,texture]);
  useEffect(()=>()=>{texture.dispose();Object.values(materials).forEach(material=>material.dispose());batches.forEach(({geometry})=>geometry.dispose());},[texture,batches,materials]);
  useFrame(({camera,clock})=>{
    if(clock.elapsedTime-last.current<.15)return;
    last.current=clock.elapsedTime;
    const eye=camera.position;
    const inDenseDust=eye.y<60&&stormAt(weather,eye.x,eye.z)>.67;
    for(const [index,batch] of batches.entries()){
      const mesh=batchMeshes.current[index],region=batch.geometry.boundingSphere;
      if(!mesh||!region)continue;
      const distance=region.center.distanceTo(eye)-region.radius;
      mesh.visible=!inDenseDust||distance<155;
      const detail=distance<660;
      mesh.castShadow=detail&&eye.y<115;
      mesh.material=detail?materials.facade:materials.distant;
    }
  });
  return <>
    <mesh rotation-x={-Math.PI/2} material={materials.terrain} receiveShadow><planeGeometry args={[CITY_WIDTH,CITY_DEPTH]}/></mesh>
    <GeoSurfaces data={data}/>
    {batches.map(({key,geometry},i)=><mesh key={key} ref={node=>{batchMeshes.current[i]=node;}} geometry={geometry} material={materials.distant} receiveShadow dispose={null}/>)}
    <ParkTrees data={data} stress={Math.round(stress*15)/15}/>
    <GeoLandmarks places={alignLandmarks(data).places} night={night}/>
  </>;
}
