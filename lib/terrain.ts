import { clamp, random, riverWidth, riverX, salinityAt, zones } from "./model";

export const GROUND_SIZE = 180;
const texSize = 2304;
const scale = texSize / GROUND_SIZE;
let baseMap: HTMLCanvasElement | undefined;
let saltMap: HTMLCanvasElement | undefined;
function road(ctx: CanvasRenderingContext2D, path: Path2D, width: number, dashed = true) {
  ctx.lineCap = "round";
  for (const [extra, color] of [[0.86, "#758181"], [0.44, "#a1a7a1"], [0.13, "#4c5b66"], [0, "#354450"]] as const) {
    ctx.strokeStyle = color; ctx.lineWidth = width + extra; ctx.stroke(path);
  }
  if (dashed) {
    ctx.setLineDash([0.70, 1.20]); ctx.strokeStyle = "#a5aaa1"; ctx.lineWidth = 0.075; ctx.stroke(path); ctx.setLineDash([]);
  }
}
function riverPath(offset: number) {
  const p = new Path2D();
  for (let z = -92; z <= 92; z += 0.5) {
    const x = riverX(z) + offset * riverWidth(z);
    if (z === -92) p.moveTo(x, z); else p.lineTo(x, z);
  }
  return p;
}
function line(a: number, b: number, c: number, d: number) {
  const p = new Path2D(); p.moveTo(a,b); p.lineTo(c,d); return p;
}
export function groundMap(showSalt: boolean) {
  if (showSalt && saltMap) return saltMap;
  if (!showSalt && baseMap) return baseMap;
  const c = document.createElement("canvas");
  c.width = texSize; c.height = texSize;
  const ctx = c.getContext("2d")!;
  const low = document.createElement("canvas"); low.width = 720; low.height = 720;
  const lc = low.getContext("2d")!, data = lc.createImageData(low.width, low.height);
  const rng = random(233); const ca = new Float32Array(low.width);
  for (let col = 0; col < low.width; col++) ca[col] = (col / low.width - 0.5) * GROUND_SIZE;
  for (let row = 0; row < low.height; row++) {
    const z = (row / low.height - 0.5) * GROUND_SIZE;
    const rx = riverX(z), rw = riverWidth(z);
    for (let col = 0; col < low.width; col++) {
      const x = ca[col], offset = Math.abs(x - rx) / rw;
      const geo = 0.7 * Math.sin(x * 0.11 + 1.6 * Math.sin(z * 0.085)) + 0.55 * Math.sin(z * 0.15 + x * 0.075) + 0.24 * Math.cos(x * 0.285 - z * 0.145);
      const contour = Math.abs((geo + 4) * 7 % 1 - 0.5) > 0.46 ? 6 : 0;
      const relief = 6.3 * geo + (rng()-0.5) * 9 + contour;
      let r = 68 + relief, g = 82 + relief, b = 81 + relief;
      if (showSalt && offset > 1) {
        const s = clamp((salinityAt(x,z) - 0.19) * 1.65);
        r = 22 + 197 * s + relief; g = 84 + 68 * Math.sin(s * 3.2) - 44*s + relief; b = 94 - 65*s + relief;
      }
      if (offset > 0.93 && offset < 1.19) {
        const t = (offset - 0.93) / 0.26;
        r = 148 - t * 42 + relief; g = 151 - t * 36 + relief; b = 127 - t * 34 + relief;
      }
      if (offset < 0.96) {
        const deep = clamp(1 - Math.pow(offset, 2.9));
        const current = Math.sin(z * 0.34 + (x-rx) * 2) * 3;
        r = 48 - 28 * deep + current; g = 146 - 47 * deep + current; b = 150 - 32 * deep + current;
      }
      const i=(row*low.width+col)*4;
      data.data[i]=r; data.data[i+1]=g; data.data[i+2]=b; data.data[i+3]=255;
    }
  }
  lc.putImageData(data, 0, 0); ctx.drawImage(low,0,0,texSize,texSize);
  ctx.setTransform(scale,0,0,scale,texSize/2,texSize/2);
  ctx.strokeStyle="rgba(166,194,190,.11)"; ctx.lineWidth=0.052;
  for(let t=-90;t<90;t+=7) { ctx.stroke(line(t,-90,t,90)); ctx.stroke(line(-90,t,90,t)); }
  for(let j=0;j<160;j++) {
    const z=rng()*175-87, k=rng()*1.7-0.85, len=1+rng()*5;
    const p=new Path2D();
    for(let s=0;s<len;s+=0.25){const zz=z+s,xx=riverX(zz)+k*riverWidth(zz)+0.07*Math.sin(zz); if(s===0)p.moveTo(xx,zz); else p.lineTo(xx,zz);}
    ctx.strokeStyle=j%5===0?"rgba(166,221,211,.46)":"rgba(122,202,196,.20)";ctx.lineWidth=j%5===0?0.10:0.06;ctx.stroke(p);
  }
  for (const s of [-1,1]) {ctx.strokeStyle="#90b8ac";ctx.lineWidth=0.13;ctx.stroke(riverPath(s*0.97));}
  const promenade=riverPath(1.40); road(ctx,promenade,0.66,false);
  for(const x of [-17.4,5.45,28.5,42]) road(ctx,line(x,-83,x,83),x===5.45?2.8:1.60);
  for(const z of [-31.4,-10.5,10.35,31.4,45,-44]) road(ctx,line(riverX(z)+riverWidth(z)*1.30,z,72,z),z===-10.5?2.55:1.53);
  for(const x of [-50,-64]) road(ctx,line(x,-82,x,76),1.25);
  for(const z of [-48,-27,-10.5,13,33,51]) road(ctx,line(-85,z,riverX(z)-riverWidth(z)*1.2,z),z===-10.5?2.55:1.15);
  ctx.lineWidth=.052;
  ctx.strokeStyle="rgba(238,226,190,.60)";
  for(const x of [4.18,6.72])ctx.stroke(line(x,-41,x,40));
  ctx.strokeStyle="rgba(30,49,48,.32)";
  for(let z=-46;z<=45;z+=.44) {
    ctx.stroke(line(3.58,z,4.00,z));
    ctx.stroke(line(6.90,z,7.31,z));
  }
  // Fine aggregate remains visible near the character at walking height.
  for(let k=0;k<4300;k++){
    const x=(rng()-.5)*120,z=(rng()-.5)*119;
    if(Math.abs(x-riverX(z))<riverWidth(z)+.15)continue;
    ctx.fillStyle=k%2?"rgba(224,222,185,.10)":"rgba(26,37,37,.13)";
    ctx.fillRect(x,z,.038+rng()*.069,.025+rng()*.055);
  }
  for(const zone of zones) {
    ctx.fillStyle=showSalt?"rgba(48,70,69,.24)":"#849188";ctx.fillRect(zone.x-9.8,zone.z-8.95,19.6,17.9);
    ctx.fillStyle=showSalt?"rgba(20,52,55,.22)":"#587169";ctx.fillRect(zone.x-8.9,zone.z-8.05,17.8,16.05);
    ctx.strokeStyle=showSalt?"#7d9074":"#acb0a0";ctx.lineWidth=0.77;
    const path=new Path2D();path.moveTo(zone.x-7.8,zone.z+5.5);path.quadraticCurveTo(zone.x+2,zone.z+2,zone.x+5.6,zone.z-5.5);ctx.stroke(path);
    ctx.lineWidth=0.42;ctx.stroke(line(zone.x-4,zone.z-5.5,zone.x+4.3,zone.z+4.6));
    for(let i=0;i<18;i++){ctx.fillStyle=i%3?"#87938a":"#748d78";ctx.fillRect(zone.x+(rng()-.5)*16,zone.z+(rng()-.5)*13,0.15,0.19);}
    // Asphalt parking bays with individual space lines.
    ctx.fillStyle="#43535a";ctx.fillRect(zone.x-4.9,zone.z+3.95,7.6,1.75);
    ctx.lineWidth=.065;ctx.strokeStyle="#b6b5a3";
    for(let j=0;j<9;j++)ctx.stroke(line(zone.x-4.9+j*.9,zone.z+4.15,zone.x-4.9+j*.9,zone.z+5.65));
  }
  for(const x of [-17.4,5.45,28.5]) for(const z of [-31.4,-10.5,10.35,31.4]) {
    ctx.fillStyle="#c9c9b4";
    for(let i=-3;i<=3;i++) {
      ctx.fillRect(x+i*.22,z-2.35,.115,.78);ctx.fillRect(x+i*.22,z+1.6,.115,.78);
      ctx.fillRect(x+1.86,z+i*.20,.65,.10);
    }
  }
  // Sports ground on the east side, across the boulevard.
  ctx.fillStyle="#436e70";ctx.fillRect(33.0,-8.6,5.6,10.6);
  ctx.strokeStyle="#b5c5b0";ctx.lineWidth=.09;ctx.strokeRect(33.3,-8.25,5,9.9);
  ctx.stroke(line(33.3,-3.3,38.3,-3.3));ctx.beginPath();ctx.arc(35.8,-3.3,.9,0,Math.PI*2);ctx.stroke();
  if(showSalt) saltMap=c;else baseMap=c;
  return c;
}
