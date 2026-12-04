"use client";
import { useEffect, useRef } from "react";
import { type Building, beltTrees, buildings, clamp, cityStormStage, plantStress, sampleExposure, shelterAt, WALL_HEIGHT, WALL_LENGTH, windVector, zones } from "@/lib/model";
import { pointsOfInterest, riskOf, riskStyles } from "@/lib/city-atlas";
import { combinedTreeReductionAt, maturityAt, treeFilters } from "@/lib/recovery";
import { cityBoundary, isUrban } from "@/lib/planting-zone";
import { saxaulStems } from "@/lib/saxaul";
import { nativeTrees, type Tree } from "@/lib/architecture";
import { drawSeaInset } from "@/lib/aral";
import { DustField, dustDensity } from "@/lib/dust";
import { groundMap, GROUND_SIZE } from "@/lib/terrain";
import type { SceneProps } from "@/lib/scene-types";

// A software-rendered isometric view keeps the same model and controls usable
// when the browser cannot allocate a WebGL context.
export default function PlanCanvas(props:SceneProps & {onBearing:(angle:number)=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null),latest=useRef(props);
  latest.current=props;
  const control=useRef({a:.62,zoom:1,tilt:.58});
  const revision=useRef(0);
  useEffect(()=>{revision.current++;},[props.cameraMove,props.salinity,props.barriers,props.direction,props.speed,props.showRisk,props.trees,props.selectedSpecies,Math.round(props.year*5),Math.round(props.progress*25)]);
  useEffect(()=>{
    const el=canvas.current,ctx=el?.getContext("2d");if(!el||!ctx)return;
    const base=document.createElement("canvas"),bc=base.getContext("2d")!;
    const field=new DustField(),trees=nativeTrees();let frame=0,last=0,oldKey="",w=1,h=1,drag=false,dx=0,dy=0,ox=0,oy=0;
    let lastSerial=-1,prevZoom=1,previousYear=-1,previousTrees=latest.current.trees,filters=treeFilters(previousTrees,0);
    const observer=new ResizeObserver(([entry])=>{w=Math.max(1,Math.round(entry.contentRect.width));h=Math.max(1,Math.round(entry.contentRect.height));el.width=base.width=w;el.height=base.height=h;oldKey="";});
    observer.observe(el);
    const project=(x:number,y:number,z:number)=>{
      const s=latest.current,ctrl=control.current,court=s.cameraMove.view==="court",zone=zones[s.cameraMove.zone];
      const outskirts=s.cameraMove.view==="outskirts";
      const xx=x-(court?zone.x:outskirts?65:-1),zz=z-(court?zone.z:outskirts?-24:0),scale=Math.min(w/(court?29:outskirts?55:91),h/(court?18:outskirts?38:54))*ctrl.zoom;
      const c=Math.cos(ctrl.a),a=Math.sin(ctrl.a);
      return [w*.5+(c*xx-a*zz)*scale,h*.52+((a*xx+c*zz)*ctrl.tilt-y*Math.sqrt(1-ctrl.tilt**2))*scale];
    };
    function polygon(points:number[][],color:string){
      bc.beginPath();points.forEach(([x,y],i)=>i?bc.lineTo(x,y):bc.moveTo(x,y));bc.closePath();bc.fillStyle=color;bc.fill();
    }
    function building(b:Building){
      const c=[b.x-b.w/2,b.x+b.w/2],z=[b.z-b.d/2,b.z+b.d/2];
      const foot=[[c[0],z[0]],[c[1],z[0]],[c[1],z[1]],[c[0],z[1]]];
      const walls=["#c5b8a0","#a0a89e","#c2b49a","#a5b1a7","#c1b098"];
      const edgeOrder=foot.map((f,i)=>({i,n:(i+1)%4,key:Math.sin(control.current.a)*(f[0]+foot[(i+1)%4][0])+Math.cos(control.current.a)*(f[1]+foot[(i+1)%4][1])})).sort((a,b)=>a.key-b.key);
      for(const {i,n} of edgeOrder){
        const [x1,z1]=foot[i],[x2,z2]=foot[n],top=b.h;
        polygon([project(x1,0,z1),project(x2,0,z2),project(x2,top,z2),project(x1,top,z1)],i%2?"#788b8d":walls[b.style]);
        const count=Math.max(3,Math.round(Math.hypot(x2-x1,z2-z1)/.86));
        for(let floor=0;floor<b.floors;floor++){
          const y=.44+floor*.63;
          for(let k=0;k<count;k++){
            const left=(k+.19)/count,right=(k+.80)/count;
            const a=x1+(x2-x1)*left,d=z1+(z2-z1)*left,bb=x1+(x2-x1)*right,e=z1+(z2-z1)*right;
            polygon([project(a,y,d),project(bb,y,e),project(bb,y+.32,e),project(a,y+.32,d)],(k+floor*2+i)%5===0?"#dabc87":i%2?"#4e6974":"#647b80");
          }
        }
      }
      polygon(foot.map(([x,z])=>project(x,b.h,z)),"#c7ccbc");
      polygon(foot.map(([x,z])=>project(b.x+(x-b.x)*.90,b.h+.02,b.z+(z-b.z)*.88)),"#8d9d9a");
      const f=project(b.x,b.h+.25,b.z);bc.fillStyle="#c1c3af";bc.fillRect(f[0]-2.8,f[1]-1.6,5.6,3.2);
    }
    function tree(t:Tree,protectedTree:boolean) {
      const s=latest.current,k=1-(protectedTree?.13:isUrban(t)?.96:.27)*plantStress(s.progress);
      const a=project(t.x,0,t.z),b=project(t.x,t.size*1.42,t.z);
      const size=Math.max(1.1,Math.abs(b[1]-a[1])*(t.type===1?.40:.56)*k);
      bc.strokeStyle="#776c54";bc.lineWidth=1;bc.beginPath();bc.moveTo(a[0],a[1]);bc.lineTo(b[0],b[1]);bc.stroke();
      bc.fillStyle=protectedTree?"#79a66a":k<.46?"#9b8969":t.type===1?"#66886d":"#799869";
      bc.beginPath();bc.ellipse(b[0],b[1],size,size*(t.type===1?1.55:1.02),-.12,0,Math.PI*2);bc.fill();
    }
    const saxaul=saxaulStems(5826,false);
    function drawSaxaul(x:number,z:number,size:number){
      for(const stem of saxaul){
        const [ax,ay]=project(x+stem.start[0]*size,stem.start[1]*size,z+stem.start[2]*size);
        const [bx,by]=project(x+stem.end[0]*size,stem.end[1]*size,z+stem.end[2]*size);
        bc.beginPath();bc.moveTo(ax,ay);bc.lineTo(bx,by);bc.strokeStyle=stem.color;bc.lineWidth=Math.max(.5,stem.radius*18*size);bc.stroke();
      }
    }
    function drawBase(){
      const s=latest.current;bc.fillStyle="#283c43";bc.fillRect(0,0,w,h);
      if(s.cameraMove.view==="aral"){drawSeaInset(bc,w,h,s.progress);return;}
      const a=project(-GROUND_SIZE/2,0,-GROUND_SIZE/2),b=project(GROUND_SIZE/2,0,-GROUND_SIZE/2),d=project(-GROUND_SIZE/2,0,GROUND_SIZE/2),ground=groundMap(s.salinity);
      bc.save();bc.setTransform((b[0]-a[0])/ground.width,(b[1]-a[1])/ground.width,(d[0]-a[0])/ground.height,(d[1]-a[1])/ground.height,a[0],a[1]);bc.drawImage(ground,0,0);bc.restore();
      if(s.showRisk){
        const wind=windVector(s.direction),strength=s.speed/25*(.30+.77*cityStormStage(s.progress,s.direction));
        bc.globalAlpha=.4;
        for(const z of zones)for(let row=-5;row<=5;row++)for(let col=-5;col<=5;col++){
          const x=z.x+col*.99,zz=z.z+row*.96;
          const value=sampleExposure(x,zz,z,wind,strength,0)*(1-.74*shelterAt(x,zz,s.barriers,wind))*(1-combinedTreeReductionAt(x,zz,filters,wind));
          polygon([[x-.50,zz-.485],[x+.50,zz-.485],[x+.50,zz+.485],[x-.50,zz+.485]].map(([xx,z])=>project(xx,.04,z)),riskStyles[riskOf(value)].color);
        }
        bc.globalAlpha=1;
      }
      if(s.selectedSpecies||s.cameraMove.view==="outskirts"){
        bc.save();bc.strokeStyle="#c8da96";bc.setLineDash([5,3]);bc.beginPath();
        cityBoundary.forEach(({x,z},i)=>{const [px,py]=project(x,.06,z);if(i)bc.lineTo(px,py);else bc.moveTo(px,py);});
        bc.closePath();bc.stroke();bc.restore();
      }
      type Drawable={x:number;z:number;draw:()=>void};
      const objects:Drawable[]=buildings.map(b=>({...b,draw:()=>building(b)}));
      for(const b of buildings)polygon([[b.x-b.w/2,b.z-b.d/2],[b.x+b.w/2,b.z-b.d/2],[b.x+b.w/2+b.h*.60,b.z+b.d/2+b.h*.39],[b.x-b.w/2+b.h*.60,b.z+b.d/2+b.h*.39]].map(([x,z])=>project(x,.02,z)),"rgba(24,40,42,.28)");
      const deck=[[-39,-12],[-17.4,-12],[-17.4,-9],[-39,-9]].map(([x,z])=>project(x,.7,z));
      polygon(deck,"#788888");
      for(const t of trees)objects.push({...t,draw:()=>tree(t,false)});
      for(const sapling of s.trees)if(sapling.plantedAt<=s.year){
        const seed={...sapling,type:sapling.species==="poplar"?1:sapling.species==="saxaul"?2:0,size:.25+maturityAt(sapling,s.year)*1.25};
        objects.push({...seed,draw:()=>sapling.species==="saxaul"?drawSaxaul(seed.x,seed.z,seed.size):tree(seed,true)});
      }
      for(const b of s.barriers){
        if(b.kind==="trees"){for(const t of beltTrees(b))objects.push({...t,draw:()=>drawSaxaul(t.x,t.z,t.size)});continue;}
        const c=Math.cos(b.angle)*WALL_LENGTH/2,sine=Math.sin(b.angle)*WALL_LENGTH/2;
        objects.push({...b,draw:()=>{
          polygon([project(b.x-c,0,b.z-sine),project(b.x+c,0,b.z+sine),project(b.x+c,WALL_HEIGHT,b.z+sine),project(b.x-c,WALL_HEIGHT,b.z-sine)],"#8fb3b0");
          bc.lineWidth=1;bc.strokeStyle="#526d71";
          for(let i=0;i<=4;i++){const t=i/2-1,lo=project(b.x+t*c,0,b.z+t*sine),hi=project(b.x+t*c,WALL_HEIGHT,b.z+t*sine);bc.beginPath();bc.moveTo(lo[0],lo[1]);bc.lineTo(hi[0],hi[1]);bc.stroke();}
          for(let j=1;j<8;j++){const yy=j*WALL_HEIGHT/8,lo=project(b.x-c,yy,b.z-sine),hi=project(b.x+c,yy,b.z+sine);bc.beginPath();bc.moveTo(lo[0],lo[1]);bc.lineTo(hi[0],hi[1]);bc.stroke();}
        }});
      }
      const c=Math.cos(control.current.a),a1=Math.sin(control.current.a);objects.sort((a,b)=>(a.x-b.x)*a1+(a.z-b.z)*c);objects.forEach(o=>o.draw());
      if(s.cameraMove.view==="city")for(const poi of pointsOfInterest){
        const [px,py]=project(poi.x,2.6,poi.z);
        bc.font="11px Segoe UI";const labelWidth=bc.measureText(poi.name).width;
        bc.fillStyle="#163034";bc.fillRect(px-4,py-13,labelWidth+8,18);bc.fillStyle="#e1ede8";bc.fillText(poi.name,px,py);
      }
      if(s.probe){const [px,py]=project(s.probe.position.x,3,s.probe.position.z);bc.fillStyle="#17382d";bc.fillRect(px-4,py-11,66,17);bc.font="11px Segoe UI";bc.fillStyle="#d1efad";bc.fillText("PM10 · "+s.probe.pm10,px,py+1);}
    }
    function update(t:number){
      const s=latest.current,move=s.cameraMove;
      if(previousYear!==s.year||previousTrees!==s.trees){previousYear=s.year;previousTrees=s.trees;filters=treeFilters(s.trees,s.year);}
      if(lastSerial!==move.serial){control.current={a:move.view==="salt"?.08:.62,zoom:1,tilt:move.view==="salt"?.90:.58};lastSerial=move.serial;prevZoom=1;}
      if(move.zoom!==prevZoom){control.current.zoom=clamp(control.current.zoom*move.zoom/prevZoom,.4,3.9);prevZoom=move.zoom;}
      const key=[revision.current,w,h,control.current.a,control.current.zoom,control.current.tilt].join("/");
      if(key!==oldKey){drawBase();oldKey=key;s.onBearing(control.current.a*180/Math.PI);}
      ctx!.drawImage(base,0,0);
      if(move.view!=="aral"){
        if(!s.paused)field.tick((t-last)/1000,s.speed,s.direction,s.progress,s.barriers,filters);
        const cutoff=dustDensity(s.speed,s.progress,s.direction);
        for(let i=0;i<field.ranks.length;i++){if(field.ranks[i]>cutoff)continue;const j=i*3,p=project(field.positions[j],field.positions[j+1],field.positions[j+2]);
          ctx!.fillStyle=field.warmth[i]>.5?"#dc9255":"#cbb998";ctx!.globalAlpha=.57*field.visibility[i];ctx!.fillRect(p[0],p[1],1.5,1.1);}
        ctx!.globalAlpha=1;
      }
      last=t;frame=requestAnimationFrame(update);
    }
    const down=(e:PointerEvent)=>{drag=true;dx=ox=e.clientX;dy=oy=e.clientY;el.setPointerCapture(e.pointerId);};
    const move=(e:PointerEvent)=>{if(!drag||latest.current.planting)return;control.current.a+=(e.clientX-dx)*.007;control.current.tilt=clamp(control.current.tilt+(e.clientY-dy)*.003,.2,.95);dx=e.clientX;dy=e.clientY;};
    const up=(e:PointerEvent)=>{
      drag=false;const s=latest.current;if((!s.planting&&!s.selectedSpecies)||s.cameraMove.view==="aral"||Math.hypot(e.clientX-ox,e.clientY-oy)>5)return;
      const r=el.getBoundingClientRect(),origin=project(0,0,0),ax=project(1,0,0),az=project(0,0,1);
      const X=e.clientX-r.left-origin[0],Y=e.clientY-r.top-origin[1],u=ax[0]-origin[0],v=az[0]-origin[0],m=ax[1]-origin[1],n=az[1]-origin[1];
      const place=s.selectedSpecies?s.onPlantTree:s.onPlace;
      place({x:(X*n-v*Y)/(u*n-v*m),z:(u*Y-m*X)/(u*n-v*m)});
    };
    const wheel=(e:WheelEvent)=>{e.preventDefault();control.current.zoom=clamp(control.current.zoom*Math.exp(-e.deltaY*.0013),.4,3.9);};
    el.addEventListener("pointerdown",down);el.addEventListener("pointermove",move);el.addEventListener("pointerup",up);el.addEventListener("wheel",wheel,{passive:false});
    frame=requestAnimationFrame(update);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);el.removeEventListener("pointerdown",down);el.removeEventListener("pointermove",move);el.removeEventListener("pointerup",up);el.removeEventListener("wheel",wheel);};
  },[]);
  return <canvas ref={canvas} className="plan-canvas" aria-label="Қызылорда мен Аралдың кеңістік моделі"/>;
}
