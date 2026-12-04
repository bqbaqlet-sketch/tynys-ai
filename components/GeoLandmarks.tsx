import { useEffect, useMemo } from "react";
import { CanvasTexture, MeshStandardMaterial, Shape, SRGBColorSpace, Vector2 } from "three";
import { getLandmarkSite, youthCenterRoofHeight, type CityLandmark } from "@/lib/city-geography";
import { surfaceMaterial } from "./geo-materials";
import TexturedMaterial from "./TexturedMaterial";
import type { SurfaceStyle } from "./geo-materials";

function Block({at,size,color,finish="stone"}:{at:[number,number,number];size:[number,number,number];color:string;finish?:SurfaceStyle}){
  return <mesh position={at} castShadow receiveShadow><boxGeometry args={size}/><TexturedMaterial style={finish} color={color} roughness={finish==="metal"?.40:finish==="glass"?.27:.86} metalness={finish==="metal"?.30:.02}/></mesh>;
}
function Pillar({x,z,h,r=.25,color="#e9dcc1"}:{x:number;z:number;h:number;r?:number;color?:string}){
  return <mesh position={[x,h/2+.21,z]} castShadow receiveShadow><cylinderGeometry args={[r*.88,r,h,12]}/><TexturedMaterial style="stone" color={color} roughness={.88}/></mesh>;
}
let glazingTexture:CanvasTexture|undefined;
function makeGlazingTexture(){
    if(glazingTexture)return glazingTexture;
    const canvas=document.createElement("canvas");canvas.width=192;canvas.height=128;
    const c=canvas.getContext("2d")!;
    const gradient=c.createLinearGradient(0,0,0,128);
    gradient.addColorStop(0,"#d4e9eb");gradient.addColorStop(.43,"#89aab0");gradient.addColorStop(.59,"#3b6673");gradient.addColorStop(1,"#204451");
    c.fillStyle=gradient;c.fillRect(0,0,192,128);
    c.fillStyle="#d4e9e933";c.beginPath();c.moveTo(5,0);c.lineTo(50,0);c.lineTo(111,128);c.lineTo(65,128);c.closePath();c.fill();
    c.fillStyle="#16384555";c.fillRect(0,91,192,2);c.fillRect(0,114,192,2);
    glazingTexture=new CanvasTexture(canvas);glazingTexture.colorSpace=SRGBColorSpace;glazingTexture.anisotropy=8;return glazingTexture;
}
function Glazing({at,size,tint="#4c7480",night=0}:{at:[number,number,number];size:[number,number];tint?:string;night?:number}){
  const highlight=useMemo(makeGlazingTexture,[]);
  return <mesh position={at} receiveShadow><planeGeometry args={size}/><TexturedMaterial style="glass" map={highlight} color={tint} emissive="#ffb862" emissiveIntensity={night*.62} roughness={.30} metalness={.10}/></mesh>;
}
function ArchedWindow({x,y,z,width,height,night=0}:{x:number;y:number;z:number;width:number;height:number;night?:number}){
  const shape=useMemo(()=>{
    return [1,.75].map(scale=>{
      const r=width*.5*scale,base=-height*.18,top=height*.55;
      const outline=new Shape();
      outline.moveTo(-r,base+(1-scale)*.24);outline.lineTo(r,base+(1-scale)*.24);outline.lineTo(r,top);
      outline.absellipse(0,top,r,r*.67,0,Math.PI,false,0);
      outline.lineTo(-r,base+(1-scale)*.24);outline.closePath();
      return outline;
    });
  },[width,height]);
  return <group position={[x,y,z]}>
    <mesh position-z={.09}><shapeGeometry args={[shape[0],20]}/><TexturedMaterial style="stone" color="#e9d9bf"/></mesh>
    <mesh position-z={.112}><shapeGeometry args={[shape[1],20]}/><TexturedMaterial style="glass" color="#345764" emissive="#ffb769" emissiveIntensity={night*.93} roughness={.26}/></mesh>
    <Block at={[0,height*.255,.126]} size={[.055,height*.77,.032]} color="#b7b2a4"/>
    <Block at={[0,height*.36,.126]} size={[width*.73,.055,.042]} color="#b7b2a4"/>
  </group>;
}
function Gable({width,depth,y,rise,color}:{width:number;depth:number;y:number;rise:number;color:string}){
  const span=Math.hypot(depth/2,rise),tilt=Math.atan2(rise,depth/2);
  return <>{[-1,1].map(side=><group key={side} position={[0,y+rise/2,side*depth/4]} rotation-x={side*tilt}>
    <Block at={[0,0,0]} size={[width,.17,span+.11]} color={color} finish="roof"/>
  </group>)}<Block at={[0,y+rise,0]} size={[width,.16,.15]} color={color} finish="roof"/></>;
}
function Sign({label,y,z,width,dark=false,red=false}:{label:string;y:number;z:number;width:number;dark?:boolean;red?:boolean}){
  const texture=useMemo(()=>{
    const surface=document.createElement("canvas");surface.width=1024;surface.height=128;
    const ctx=surface.getContext("2d")!;
    ctx.fillStyle=red?"#202a34":dark?"#233637":"#e8d8b7";ctx.fillRect(0,0,1024,128);
    ctx.fillStyle=red?"#ff514d":dark?"#ffce6e":"#493e35";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 78px sans-serif";ctx.fillText(label,512,65,980);
    const result=new CanvasTexture(surface);result.colorSpace=SRGBColorSpace;result.anisotropy=8;return result;
  },[label,dark,red]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position={[0,y,z]}><planeGeometry args={[width,width*.122]}/><meshBasicMaterial map={texture}/></mesh>;
}

function LightTrim({at,size,night}:{at:[number,number,number];size:[number,number,number];night:number}){
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color="#afbdc5" emissive="#fff5e4" emissiveIntensity={night*2} roughness={.46}/></mesh>;
}

function Dome({x,y,z,r,color}:{x:number;y:number;z:number;r:number;color:string}){
  const profile=useMemo(()=>[[.78,0],[.91,.16],[1,.36],[.94,.61],[.67,.90],[.31,1.13],[.12,1.36],[.018,1.52]].map(([a,b])=>new Vector2(a*r,b*r)),[r]);
  return <mesh position={[x,y,z]} castShadow><latheGeometry args={[profile,24]}/><TexturedMaterial style="metal" color={color} roughness={.39} metalness={.40}/></mesh>;
}

type LandmarkSite=NonNullable<ReturnType<typeof getLandmarkSite>>;

function YouthFacade({width,windows,night}:{width:number;windows:number;night:number}){
  return <>
    <Block at={[0,.22,.037]} size={[width*.97,.30,.065]} color="#aebbc4"/>
    <Glazing at={[0,1.04,.035]} size={[width*.96,1.30]} tint="#92a8b7" night={night*.66}/>
    <Block at={[0,1.77,.058]} size={[width*.994,.19,.105]} color="#b7c1c8" finish="metal"/>
    <Glazing at={[0,2.46,.036]} size={[width*.96,1.13]} tint="#657785" night={night*.41}/>
    {Array.from({length:windows},(_,i)=><group key={i} position-x={(i/(windows-1)-.5)*width*.92}>
      <Block at={[0,1.04,.084]} size={[.045,1.30,.071]} color="#c2c9ce" finish="metal"/>
      <Block at={[0,2.46,.076]} size={[.044,1.13,.061]} color="#a3afb9" finish="metal"/>
    </group>)}
    {Array.from({length:7},(_,i)=><Block key={i} at={[0,1.99+i*.145,.106]} size={[width*.98,.058,.12]} color={i%3===0?"#d8b932":"#edc532"} finish="metal"/>)}
    <LightTrim at={[0,youthCenterRoofHeight-.09,.037]} size={[width*.99,.04,.06]} night={night}/>
  </>;
}

function ArtsFacade({width,night}:{width:number;night:number}){
  const columns=Math.max(3,Math.round(width/.92));
  return <>
    <Block at={[0,2.93,.045]} size={[width*.99,.23,.08]} color="#e3d2ad"/>
    <Glazing at={[0,2.18,.038]} size={[width*.94,1.06]} tint="#8da8b3" night={night*.61}/>
    {Array.from({length:columns},(_,i)=><Block key={i} at={[(i/(columns-1)-.5)*width*.92,2.18,.088]} size={[i%3===0?.18:.075,1.08,.09]} color={i%3===0?"#dfceaa":"#a1b7b9"}/>)}
  </>;
}

function SiteBuilding({place,site,night}:{place:CityLandmark;site:LandmarkSite;night:number}){
  const shape=useMemo(()=>new Shape(site.corners.map(({x,z})=>new Vector2(x,-z))),[site]);
  const youth=place.shape==="youth",station=place.shape==="station",arts=place.shape==="baybars";
  const roofHeight=youth?.26:station?.10:.24;
  const height=youth?youthCenterRoofHeight-roofHeight:station?2.50:arts?4.30:3.30;
  const wallColor=youth?"#56616c":station?"#dcc29d":arts?"#c9b995":"#d6b982";
  const roofColor=youth?"#3b4651":station?"#816b63":"#e5d8bd";
  const label=youth?"JASTAR ORTALYGY":station?"ҚЫЗЫЛОРДА ВОКЗАЛЫ":arts?"ӨНЕР ОРТАЛЫҒЫ":"А. ТОҚМАҒАМБЕТОВ";
  const [w,d]=place.foot;
  return <>
    <mesh rotation-x={-Math.PI/2} castShadow receiveShadow>
      <extrudeGeometry args={[shape,{depth:height,bevelEnabled:false}]}/>
      <TexturedMaterial style={station?"brick":"stone"} color={wallColor} roughness={.85}/>
    </mesh>
    <mesh position-y={height} rotation-x={-Math.PI/2} castShadow receiveShadow>
      <extrudeGeometry args={[shape,{depth:roofHeight,bevelEnabled:false}]}/>
      <TexturedMaterial style={youth?"metal":station?"roof":"stone"} color={roofColor} roughness={.73}/>
    </mesh>
    {station&&<><Gable width={w*.992} depth={d*.92} y={2.60} rise={.68} color={roofColor}/>
      <group position-z={.18}><Block at={[0,2.78,0]} size={[w*.33,.36,d*.74]} color="#e5d8bd"/>
        <Gable width={w*.34} depth={d*.76} y={2.97} rise={.71} color="#a57b67"/></group>
    </>}
    {site.facade.map(wall=>{
      const entry=wall.x===site.entrance?.x&&wall.z===site.entrance.z?site.entrance:undefined;
      const width=wall.width;
      const windows=Math.max(2,Math.round(width/(station?1.4:1.14)));
      return <group key={wall.x+"/"+wall.z} position={[wall.x,0,wall.z]} rotation-y={wall.angle}>
        {youth?<YouthFacade width={width} windows={windows} night={night}/>:arts?<ArtsFacade width={width} night={night}/>:Array.from({length:windows},(_,i)=>{
          const x=((i+.5)/windows-.5)*width;
          if(entry&&Math.abs(x)<(station?.75:width*.23))return null;
          return <ArchedWindow key={i} x={x} y={station?1.14:1.47} z={.006} width={station?.85:.68} height={station?1.35:1.59} night={i%3===0?night*.7:night*.2}/>;
        })}
        {entry&&<>
          <Block at={[0,.07,entry.depth/2]} size={[width*.68,.14,entry.depth]} color="#bfb5a4" finish="paving"/>
          <Block at={[0,.15,entry.depth*.325]} size={[width*.56,.14,entry.depth*.65]} color="#c9baa3"/>
          <Block at={[0,1.0,.12]} size={[youth?width*.29:station?width*.075:width*.30,1.66,.16]} color="#496675" finish="glass"/>
          {!youth&&<>
            {!station&&[-.25,-.13,.13,.25].map(x=><Pillar key={x} x={x*width} z={entry.depth*.68} h={arts?3.35:2.67} r={.20}/>)}
            <Block at={[0,station?2.20:arts?3.68:3.00,entry.depth*.43]} size={[width*(station?.26:.60),.21,entry.depth*.86]} color={station?"#8f7964":"#e5d8bd"}/>
          </>}
          <Sign label={label} y={youth?3.13:station?2.40:arts?3.92:3.16} z={.21} width={width*(arts?.29:station?.30:.49)} dark={station} red={youth}/>
        </>}
      </group>;
    })}
  </>;
}

function Landmark({place,night}:{place:CityLandmark;night:number}){
  const cream="#e5d8bd",stone="#bb9e79",glass="#345860";
  const [w,d]=place.foot;
  const site=getLandmarkSite(place);
  if(site)return <group position={[place.x,.04,place.z]} rotation-y={place.angle} name={place.name}>
    <SiteBuilding place={place} site={site} night={night}/>
  </group>;
  let architecture;
  switch(place.shape){
    case "mosque":
      architecture=<><Block at={[0,1.52,0]} size={[w,3.04,d]} color="#bd9672" finish="brick"/><Block at={[0,3.11,0]} size={[w+.18,.21,d+.21]} color={stone}/>
        <Dome x={0} y={3.22} z={0} r={1.54} color="#3787a5"/>
        <mesh position={[0,5.62,0]} rotation-z={-.25}><torusGeometry args={[.17,.031,7,16,Math.PI*1.55]}/><TexturedMaterial style="metal" color="#d4b35b"/></mesh>
        <Pillar x={2.86} z={-1.87} h={5.98} r={.45} color="#c5a781"/>
        <mesh position={[2.86,6.53,-1.87]} castShadow><coneGeometry args={[.57,1.07,18]}/><TexturedMaterial style="metal" color="#466f62" roughness={.53}/></mesh>
        <Block at={[0,.87,d/2+.07]} size={[1.1,1.74,.19]} color="#5c5147" finish="timber"/>
        <Block at={[0,2.23,d/2+.57]} size={[w*.77,.25,1.55]} color="#78513c" finish="timber"/>
        {[-2.38,-1.2,1.2,2.38].map(x=><mesh key={x} position={[x,1.19,d/2+1.03]} castShadow><cylinderGeometry args={[.088,.13,2.14,10]}/><TexturedMaterial style="timber" color="#82543a" roughness={.75}/></mesh>)}
        <Sign label="АЙТБАЙ МЕШІТІ" y={2.35} z={d/2+1.36} width={2.8} dark/>
      </>;
      break;
    case "theatre":
      architecture=<><Block at={[0,2.7,-.4]} size={[w,5.4,d-.8]} color="#c8b798"/><Block at={[0,4.1,-d*.14]} size={[w*.45,8.2,d*.60]} color="#aab3aa"/>
        <Block at={[0,2.12,d/2+.04]} size={[w*.78,4.24,.15]} color={glass}/><Block at={[0,4.31,d/2+.60]} size={[w*.85,.38,2.4]} color={cream}/>
        {Array.from({length:7},(_,i)=><ArchedWindow key={i} x={(i-3)*w*.105} y={1.55} z={d/2+.29} width={2.09} height={3.3} night={i%2?night*.6:night*.32}/>)}
        {Array.from({length:8},(_,i)=><Block key={i} at={[(i-3.5)*w*.105,2.13,d/2+.89]} size={[.34,4.11,.42]} color={cream}/>)}
        {[0,1,2].map(i=><Block key={i} at={[0,.09+i*.10,d/2+1.9-i*.23]} size={[w*.89-i*.28,.13,2.4-i*.33]} color="#bfb6a2"/>)}
        {[-.37,.37].map(x=><Block key={x} at={[x*w,3.59,d/2+.43]} size={[w*.093,.88,.22]} color="#e4d1a9"/>) }
        <Sign label="НАРТАЙ БЕКЕЖАНОВ ТЕАТРЫ" y={4.35} z={d/2+1.84} width={w*.42}/>
      </>;
      break;
    case "monument":
      architecture=<><Block at={[0,.16,0]} size={[9,.32,9]} color="#8d8580"/><Block at={[0,.65,0]} size={[5.4,.99,5.4]} color="#b6a292"/>
        {Array.from({length:10},(_,i)=>{const a=i*Math.PI/5;return <mesh key={i} position={[Math.sin(a)*.94,5.68,Math.cos(a)*.94]} rotation={[Math.cos(a)*.13,0,-Math.sin(a)*.13]} castShadow><cylinderGeometry args={[.12,.32,10.2,8]}/><TexturedMaterial style="stone" color={i%2===0?"#ded9c8":"#a5b0a2"} emissive="#d8a451" emissiveIntensity={night*.22}/></mesh>;})}
        <mesh position-y={10.8} rotation-x={Math.PI/2}><torusGeometry args={[1.55,.23,10,36]}/><TexturedMaterial style="metal" color="#c9ad70" metalness={.42} roughness={.38}/></mesh>
        <mesh position-y={11.15}><sphereGeometry args={[.59,16,9]}/><TexturedMaterial style="metal" color="#d9b86e" metalness={.44} roughness={.38}/></mesh>
        {[-1,1].map(side=><mesh key={side} position={[side*4.45,.31,3.95]} rotation-x={-Math.PI/2}><circleGeometry args={[.43,14]}/><meshStandardMaterial color="#cdaa6d" emissive="#ffcb75" emissiveIntensity={night*.8}/></mesh>)}
      </>;
      break;
    case "cathedral":
      architecture=<><Block at={[0,1.72,-.6]} size={[w,3.44,d-.95]} color="#c69a63" finish="brick"/>
        <Block at={[0,2.0,0]} size={[w*.62,4,d*.55]} color="#d4ac78" finish="brick"/>
        {[[-2.7,-2.3],[2.7,-2.3],[0,.3],[0,3.5]].map(([x,z],i)=><group key={i} position={[x,0,z]}>
          <Pillar x={0} z={0} h={i===2?5.5:4.17} r={i===2?1.33:.72} color="#d6af7f"/>
          <Dome x={0} y={i===2?5.55:4.24} z={0} r={i===2?1.49:.71} color="#d3aa52"/>
          <Block at={[0,i===2?7.88:5.57,0]} size={[.055,.62,.055]} color="#e2c06e" finish="metal"/>
          <Block at={[0,i===2?7.95:5.64,0]} size={[.31,.06,.055]} color="#e2c06e" finish="metal"/>
        </group>)}
        {[-2.7,0,2.7].map((x,i)=><ArchedWindow key={x} x={x} y={1.3} z={d/2-.09} width={1.1} height={1.62} night={i===1?night*.75:0}/>)}
      </>;
      break;
    case "university":
      architecture=<><Block at={[0,2.7,0]} size={[w,5.4,d]} color="#d4b68d"/>
        <Block at={[0,5.42,0]} size={[w+.25,.19,d+.13]} color="#e9deca"/>
        <Block at={[0,5.05,d/2+.10]} size={[w*.65,.55,.23]} color="#ecdfc2"/>
        {[.81,1.88,3.05].map((y,floor)=>[-.43,-.35,-.27,-.19,-.105,0,.105,.19,.27,.35,.43].map((x,i)=><Glazing key={x+"/"+y} at={[x*w,y,d/2+.015]} size={[w*.047,.68]} tint="#7c99a8" night={(i+floor)%4===0?night*.68:0}/>))}
        {[-.405,-.30,-.205,-.138,-.067,.067,.138,.205,.30,.405].map(x=><Block key={x} at={[x*w,2.72,d/2+.09]} size={[w*.014,4.55,.21]} color="#eee3cc"/>)}
        {[-.12,-.038,.038,.12].map(x=><Pillar key={x} x={x*w} z={d/2+.78} h={2.91} r={.27}/>)}
        <Block at={[0,3.32,d/2+.57]} size={[w*.33,.29,1.48]} color="#dec790"/>
        <Sign label="ҚОРҚЫТ АТА УНИВЕРСИТЕТІ" y={5.33} z={d/2+.27} width={w*.46}/>
      </>;
      break;
    case "museum":
      architecture=<><Block at={[0,1.08,0]} size={[w,2.16,d]} color="#bb765b" finish="brick"/>
        <Block at={[0,.27,0]} size={[w+.08,.48,d+.11]} color="#d7c5a7"/>
        <Block at={[0,2.17,0]} size={[w+.31,.14,d+.27]} color="#e3cbaa"/>
        <Gable width={w+.44} depth={d+.45} y={2.27} rise={.78} color="#486957"/>
        {[-.43,-.31,-.19,.19,.31,.43].map((x,i)=><ArchedWindow key={x} x={x*w} y={.91} z={d/2+.03} width={w*.056} height={1.23} night={i%2?night*.49:0}/>)}
        <Block at={[0,.78,d/2+.29]} size={[w*.13,1.56,.35]} color="#67483b" finish="timber"/>
        <Sign label="ҚАЛА ТАРИХЫ МУЗЕЙІ" y={1.91} z={d/2+.49} width={w*.24}/>
      </>;
      break;
    case "square":
      architecture=<><Block at={[0,.035,0]} size={[w,.07,d]} color="#bdb3a1" finish="paving"/>
        {[-1,1].flatMap(x=>[-1,1].map(z=><Block key={x+"/"+z} at={[x*6,.086,z*4]} size={[4.7,.15,3.4]} color="#688050" finish="leaf"/>))}
        <mesh position-y={.16}><cylinderGeometry args={[2.03,2.08,.23,36]}/><TexturedMaterial style="stone" color="#d9c7a8" roughness={.80}/></mesh>
        <mesh position-y={.29}><cylinderGeometry args={[1.81,1.81,.07,36]}/><TexturedMaterial style="water" color="#489ca3" roughness={.32}/></mesh>
        {[-.65,0,.65].map((x,i)=><mesh key={x} position={[x,.58+i%2*.19,0]}><cylinderGeometry args={[.025,.065,.63+i%2*.36,8]}/><TexturedMaterial style="water" color="#9ad7de" emissive="#5bc2d5" emissiveIntensity={night*.42}/></mesh>)}
        {[-5,0,5].map(z=><group key={z} position={[-w*.28,0,z]}>
          {[-1,1].map(side=><Block key={side} at={[side*1.45,1.1,0]} size={[.15,2.2,.22]} color="#936841" finish="timber"/>)}
          <Block at={[0,2.18,0]} size={[3,.16,.25]} color="#9e7049" finish="timber"/>
          <LightTrim at={[0,2.04,.03]} size={[1.4,.07,.10]} night={night}/>
        </group>)}
      </>;
      break;
    case "park":
      architecture=<><Block at={[0,.09,0]} size={[8,.16,8]} color="#a49d86"/>
        <mesh position-y={.29}><cylinderGeometry args={[2.9,2.9,.49,32]}/><TexturedMaterial style="stone" color="#c6baa2"/></mesh>
        <mesh position-y={.57}><cylinderGeometry args={[2.65,2.65,.10,32]}/><TexturedMaterial style="water" color="#489a9f" roughness={.32} metalness={.12}/></mesh>
        <mesh position-y={1.36}><cylinderGeometry args={[.055,.18,1.65,10]}/><TexturedMaterial style="water" color="#a4e1e1" roughness={.25} transparent opacity={.73}/></mesh>
        {[-1,1].map(side=><group key={side} position={[side*3.45,0,1.7]}>
          <Block at={[0,.37,0]} size={[.78,.12,1.78]} color="#886444" finish="timber"/>
          <Pillar x={side*.64} z={-.85} h={2.02} r={.07} color="#68736c"/>
          <LightTrim at={[side*.64,2.30,-.85]} size={[.14,.22,.14]} night={night}/>
        </group>)}
      </>;
  }
  return <group position={[place.x,.04,place.z]} rotation-y={place.angle} name={place.name}>
    {!['park','monument','square'].includes(place.shape)&&<><Plaza width={w} edge={d/2}/><Block at={[0,.09,d/2+.54]} size={[w+.44,.18,3]} color="#a89e88"/><Block at={[0,.18,d/2+.53]} size={[w*.72,.18,2.28]} color={stone}/></>}
    {architecture}
  </group>;
}

function Plaza({width,edge}:{width:number;edge:number}){
  const paving=useMemo(()=>{
    const material=new MeshStandardMaterial({color:"#b4ab9a",roughness:.94});
    surfaceMaterial(material,"paving");return material;
  },[]);
  useEffect(()=>()=>paving.dispose(),[paving]);
  return <group>
    <mesh position={[0,.056,edge+5.6]} rotation-x={-Math.PI/2} material={paving} receiveShadow><planeGeometry args={[width+3.5,10.4]}/></mesh>
    {[-1,1].map(side=><group key={side} position={[side*(width*.5-.75),0,edge+4.8]}>
      <Block at={[0,.225,0]} size={[1.40,.42,3.35]} color="#a49a86"/>
      <Block at={[0,.445,0]} size={[1.29,.035,3.21]} color="#695544"/>
      {[[-.31,-1.09],[.28,-.55],[-.29,0],[.29,.56],[-.27,1.10]].map(([x,z],i)=><mesh key={i} position={[x,.51+i%2*.055,z]} scale={[.37,.24,.40]} castShadow><icosahedronGeometry args={[1,2]}/><TexturedMaterial style="leaf" color={["#567253","#657d47","#627c58"][i%3]} roughness={.91}/></mesh>)}
    </group>)}
  </group>;
}

export default function GeoLandmarks({places,night}:{places:CityLandmark[];night:number}){return <>{places.map(place=><Landmark key={place.id} place={place} night={night}/>)}</>;}
