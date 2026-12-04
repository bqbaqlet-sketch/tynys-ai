import { buildings, random, riverWidth, riverX, WALL_HEIGHT, WALL_LENGTH, zones, type Barrier, type Building } from "./model";
import { pointsOfInterest } from "./city-atlas";
import { saxaulStems } from "./saxaul";

export type Form = "box" | "round" | "roof" | "crown" | "light" | "leaf" | "dome" | "spire";
export type Finish = "stone"|"brick"|"roof"|"glass"|"bark"|"leaf"|"metal"|"track"|"timber"|"rail";
export type Piece = { form: Form; x: number; y: number; z: number; w: number; h: number; d: number; color: string; rx: number; ry: number; rz: number; finish?:Finish };
export type Tree = { x: number; z: number; size: number; type: number };
export type Solid = { x:number; z:number; w:number; d:number; h:number };
export const museumFootprint:Solid={x:-19.3,z:10.6,w:6.4,d:5.04,h:3.66};
export const bridge = { z:-10.5, start:riverX(-10.5)-riverWidth(-10.5)-3, end:-17.5, halfWidth:1.54, deck:.93 };
const p = (form: Form, x: number, y: number, z: number, w: number, h: number, d: number, color: string, ry=0, rx=0, rz=0, finish?:Finish): Piece =>
  ({ form,x,y,z,w,h,d,color,rx,ry,rz,finish });
const facades=["#d4c4a1","#bec5bb","#b8b0a3","#b8c5c2","#d1b9a0"];
const accents=["#94785c","#66858b","#987363","#788880","#a08363"];
const panes=["#3b5e6c","#71949b","#dfb87e","#a3b6b3","#efc894","#5e7d88","#c5bb9a","#54717d"];
function apartment(b: Building, items: Piece[], rng: () => number) {
  const {x,z,w,d,h,floors,style}=b, wall=facades[style],accent=accents[style],base=.17;
  const box=(xx:number,yy:number,zz:number,ww:number,hh:number,dd:number,color:string,finish?:Finish) => items.push(p("box",xx,yy,zz,ww,hh,dd,color,0,0,0,finish));
  box(x,.10,z,w+.66,.20,d+.66,"#96a39d");
  box(x,(h+base)/2,z,w,h-base,d,wall,style===0||style===4?"brick":"stone");
  box(x,.40,z,w+.12,.48,d+.12,accent);
  for(let j=0;j<floors;j++) {
    const y=.58+j*.63;
    box(x,y+.34,z,w+.115,.077,d+.115,j===floors-1?"#e4dbc4":"#bebaa8");
    for(const isFront of [true,false]) {
      const len=isFront?w:d, depth=isFront?d:w, count=Math.max(2,Math.round(len/.83));
      for(const side of [-1,1]) {
        for(let idx=0;idx<count;idx++){
          const along= (idx+.5-count/2)*(len-.42)/count;
          const xx=isFront?x+along:x+side*(depth/2+.014);
          const zz=isFront?z+side*(depth/2+.014):z+along;
          const winW=(len-.42)/count*(idx%4===1?.74:.56);
          const glazing=panes[Math.floor(rng()*panes.length)];
          box(xx,y,zz,isFront?winW:.035,.315,isFront?.035:winW,glazing,"glass");
          if(len>5 && idx%4===1 && j>0) {
            const reach=side*.18;
            box(isFront?xx:xx+reach,y-.20,isFront?zz+reach:zz,isFront?winW+.21:.39,.10,isFront?.39:winW+.21,"#d4ccba");
            box(isFront?xx:xx+reach*1.9,y-.107,isFront?zz+reach*1.9:zz,isFront?winW+.14:.065,.115,isFront?.065:winW+.14,accent);
          }
        }
      }
    }
  }
  box(x,h+.06,z,w+.23,.14,d+.23,"#dad4be");
  box(x,h+.15,z,w-.25,.055,d-.22,"#778687","roof");
  for (const sign of [-1,1]){
    box(x+sign*(w/2-.01),h+.215,z,.11,.19,d,"#c7c8b6");
    box(x,h+.215,z+sign*(d/2-.01),w,.19,.11,"#c7c8b6");
  }
  const lengthwise=w>d;
  for(let j=0;j<2;j++){
    const offset=(j-.5)*(lengthwise?w:d)*.44;
    const xx=x+(lengthwise?offset:0),zz=z+(lengthwise?0:offset);
    box(xx,h+.30,zz,lengthwise?1.1:.83,.33,lengthwise?.83:1.12,"#98a4a1");
    box(xx,h+.49,zz,.69,.07,.67,"#506269");
    for(let k=-1;k<=1;k++)box(xx+k*.16,h+.532,zz,.057,.024,.53,"#b8c2b8");
  }
  if(style===1||style===3){
    box(x+(lengthwise?0:w/2+.05),h*.50,z+(lengthwise?d/2+.05:0),lengthwise?.78:.13,h*.83,lengthwise?.13:.78,"#638791");
    box(x,h+.56,z,1.19,.75,1.15,wall);
    box(x,h+.99,z,1.34,.12,1.24,"#879a98");
  }
  if(lengthwise) {
    box(x,.47,z+d/2+.03,.72,.65,.10,"#3e5057");
    box(x,.94,z+d/2+.29,1.18,.12,.65,accent);
  } else {
    box(x+w/2+.03,.47,z,.1,.65,.72,"#3e5057");
    box(x+w/2+.29,.94,z,.65,.12,1.18,accent);
  }
}
function car(items: Piece[], x:number,z:number,angle:number,color:string) {
  items.push(p("box",x,.21,z,.50,.24,1.05,color,angle),p("box",x,.395,z,.41,.17,.57,"#718b92",angle));
  const fx=Math.sin(angle),fz=Math.cos(angle);
  items.push(p("light",x+fx*.528,.24,z+fz*.528,.36,.045,.032,"#f4d7a0",angle));
}
function lamp(items: Piece[],x:number,z:number,angle:number,height=1.78, up=0) {
  items.push(p("round",x,up+height*.5,z,.074,height,.074,"#738381"));
  const dx=Math.cos(angle), dz=Math.sin(angle);
  items.push(p("box",x+dx*.20,up+height,z+dz*.20,.45,.062,.068,"#adb0a2",-angle));
  items.push(p("light",x+dx*.42,up+height-.045,z+dz*.42,.21,.065,.15,"#ffdf9d",-angle));
}
function museum(items:Piece[]) {
  const x=-19.3,z=10.6;
  items.push(p("box",x,.18,z,6.4,.36,5.04,"#bab6a4"));
  items.push(p("box",x,1.36,z,5.9,2.36,4.55,"#ddc7a0"));
  items.push(p("roof",x,3.05,z,6.35,1.15,5.05,"#5e8a8a"));
  items.push(p("box",x,2.48,z,6.15,.19,4.80,"#dfd8bd"));
  for(let i=-2;i<=2;i++){
    items.push(p("box",x+i*.94,1.50,z+2.29,.48,.95,.075,"#55717b"));
    items.push(p("round",x+i*.78,1.24,z+2.65,.19,2.02,.19,"#eee0c6"));
  }
  items.push(p("box",x,2.39,z+2.55,4,.18,1.14,"#dad1b9"),p("roof",x,2.81,z+2.49,4.48,.70,1.55,"#6b9793"));
  for(let i=0;i<3;i++)items.push(p("box",x,.32-i*.10,z+2.91+i*.22,4.18,.19,.62,"#b8b7a7"));
}
function landmarks(items:Piece[],solids?:Solid[]) {
  const cream="#ddcbaa",edge="#ac9778",glass="#365960";
  for(const spot of pointsOfInterest){
    if(spot.id==="museum")continue;
    const {x,z}=spot;
    const part=(form:Form,dx:number,y:number,dz:number,w:number,h:number,d:number,c:string,angle=0,finish?:Finish)=>items.push(p(form,x+dx,y,z+dz,w,h,d,c,angle,0,0,finish));
    if(spot.id==="theatre"){
      solids?.push({x,z,w:9,d:5.4,h:3.3});
      part("box",0,.08,0,12,.16,8,"#86928c");
      part("box",0,1.67,0,9,3.1,5.4,cream);
      part("box",0,3.29,0,9.35,.25,5.73,edge);
      part("box",0,2.2,2.73,7.9,1.3,.18,"#769297");
      part("box",0,2.94,3.03,8.4,.31,2.05,"#ead8b7");
      for(let k=-3;k<=3;k++){
        part("box",k*1.12,1.47,3.65,.16,2.84,.26,cream);
        part("box",k*1.12,.79,2.77,.56,1.31,.14,glass);
      }
      for(let k=0;k<3;k++)part("box",0,.07+k*.12,4.31-k*.29,8.7,.14,.43,edge);
    }else if(spot.id==="mosque"){
      solids?.push({x,z,w:5.7,d:4.6,h:3.2},{x:x+3.5,z:z+.9,w:.86,d:.86,h:5.3});
      part("box",0,.08,0,11,.16,7.6,"#a69f80");
      part("box",0,1.06,0,5.7,2.0,4.6,"#c69c74");
      part("box",0,2.13,0,5.92,.20,4.8,"#e3c7a1");
      part("round",0,2.33,-.38,2.53,.32,2.53,"#a4845e");
      part("dome",0,2.55,-.38,2.62,1.28,2.62,"#3f8979");
      part("round",0,3.85,-.38,.06,.48,.06,"#e2c284");
      part("round",3.5,2.23,.9,.86,4.24,.86,"#c49a6f");
      part("round",3.5,4.29,.9,1.20,.25,1.20,"#e1c8a6");
      part("spire",3.5,4.87,.9,.94,1.05,.94,"#518f79");
      for(let k=-2;k<=2;k++){
        part("box",k*.94,1.17,2.34,.52,1.25,.12,"#e5c49d");
        part("box",k*.94,1.11,2.42,.31,.91,.07,glass);
      }
    }else{
      solids?.push({x,z,w:10.3,d:4.7,h:3});
      part("box",0,.20,0,12,.37,6.2,"#a5a294");
      part("box",0,1.31,0,10.3,2.37,4.7,cream);
      part("box",0,2.59,0,10.64,.20,4.98,"#caac86");
      part("box",0,2.91,.82,4.18,.47,3.1,"#bc9c76");
      part("box",0,3.18,.82,4.5,.14,3.3,"#698c82");
      for(let k=-4;k<=4;k++){
        part("box",k*1.05,1.40,2.38,.67,1.05,.08,"#e9d7b8");
        part("box",k*1.05,1.40,2.44,.52,.82,.07,glass);
      }
      for(let i=-1;i<=1;i++){
        const track=4.5+i*1.8;
        part("box",0,.016,track,38,.032,1.05,"#78716a",0,"track");
        for(const side of [-1,1]){
          part("box",0,.051,track+side*.29,38,.054,.070,"#745a4b",0,"rail");
          part("box",0,.083,track+side*.29,38,.025,.044,"#aebdc2",0,"rail");
        }
        for(let k=-45;k<=45;k++)part("box",k*.42,.039,track,.13,.024,.79,"#614b40",0,"timber");
      }
      for(let k=-2;k<=1;k++){
        part("box",k*3.35,.56,6.25,3.11,.86,1.12,"#427c78");
        part("box",k*3.35,1.01,6.25,3.16,.13,1.19,"#88a09a");
        for(let i=-2;i<=2;i++)part("box",k*3.35+i*.48,.67,6.83,.34,.27,.04,glass);
      }
    }
  }
}
export function cityPieces(extraSolids?:Solid[]) {
  const rng=random(84),items:Piece[]=[];
  buildings.forEach(b=>apartment(b,items,rng));
  museum(items);
  extraSolids?.push(museumFootprint);
  landmarks(items,extraSolids);
  const carColors=["#bdc4bc","#9c6554","#496977","#d1c0a0","#72918c","#a2aba6"];
  for(const q of zones) {
    for(let i=0;i<7;i++)if(rng()>.15)car(items,q.x-4.42+i*.91,q.z+4.87,(rng()-.5)*.1,carColors[Math.floor(rng()*6)]);
    for(let i=0;i<3;i++){
      items.push(p("box",q.x+2.35,q.id%2?.36:.32,q.z-2.0+i*.87,.36,.13,.72,"#a58569"));
      items.push(p("box",q.x+2.19,.44,q.z-2+i*.87,.10,.31,.73,"#738787"));
    }
    if(q.id%2===0) {
      items.push(p("box",q.x+1,.83,q.z-1.4,.73,1.34,.72,"#b1865d"),p("roof",q.x+1,1.70,q.z-1.4,1.09,.45,1.1,"#87a6a1"));
      items.push(p("box",q.x+1,.60,q.z-.49,.42,.09,1.55,"#a0b667",0,-.57));
    }
  }
  // Bridge deck, concrete spans, parapets, rail posts and lamps.
  const {z:bridgeZ,start,end}=bridge;
  items.push(p("box",(start+end)/2,.63,bridgeZ,end-start,.46,3.32,"#87989a"));
  items.push(p("box",(start+end)/2,.886,bridgeZ,end-start,.08,2.84,"#485864"));
  for(let x=start+.5;x<end-.2;x+=1.65) {
    items.push(p("box",x,.938,bridgeZ,.79,.02,.072,"#d7caa1"));
    for(const side of [-1,1])items.push(p("box",x,1.17,bridgeZ+side*1.57,.07,.53,.07,"#a5b1a9"));
  }
  for(const side of [-1,1]) {
    items.push(p("box",(start+end)/2,1.44,bridgeZ+side*1.57,end-start,.07,.09,"#bdc4b6"));
    items.push(p("box",(start+end)/2,1.20,bridgeZ+side*1.57,end-start,.055,.065,"#859895"));
    for(let x=start+1;x<end;x+=4.25)lamp(items,x,bridgeZ+side*1.55,-side*Math.PI/2,1.48,.92);
  }
  for(let x=start+2;x<end;x+=4.9)items.push(p("round",x,.23,bridgeZ,.84,.75,1.95,"#909e99"));
  for(let z=-40;z<=40;z+=4.7){
    lamp(items,3.73,z,0);lamp(items,7.13,z+1.65,Math.PI);
    lamp(items,riverX(z)+riverWidth(z)*1.49,z,Math.PI,1.41);
  }
  for(let z=-35;z<37;z+=6.5){rng();rng();}
  for(let x=-42;x<42;x+=8.4) {
    if(x<end&&x>start) continue;
    car(items,x,bridgeZ+.61,Math.PI/2,carColors[Math.floor(rng()*6)]);
  }
  // Quieter, lower-rise fabric beyond the study courtyards.
  for(let i=0;i<158;i++){
    const row=Math.floor(i/13),col=i%13;
    let x=31.8+col*3.15+rng()*.62,z=-53+row*5.5+rng()*1.15;
    if(col>6){x=-44.5-(col-7)*4.9+rng();z=-40+row*7.6+rng();}
    if(Math.abs(x-riverX(z))<riverWidth(z)+1 || (x>30 && x<42 && z>-13 && z<14))continue;
    if(pointsOfInterest.some(spot=>Math.abs(spot.x-x)<10&&Math.abs(spot.z-z)<7))continue;
    if([5.45,28.5,42,-50,-64].some(v=>Math.abs(v-x)<1.7)||[-44,-31.4,-10.5,10.35,31.4,45].some(v=>Math.abs(v-z)<1.8))continue;
    const w=1.15+rng()*1.42,d=1.48+rng()*1.35,h=.75+rng()*.81;
    extraSolids?.push({x,z,w,d,h:h+.54});
    items.push(p("box",x,h/2+.03,z,w,h,d,["#a69b82","#92a29a","#9a9588"][i%3]));
    items.push(p("roof",x,h+.25,z,w+.16,.58,d+.16,["#718482","#8d7b6e","#687f85"][i%3]));
    items.push(p("box",x+.25,h*.56,z+d/2+.018,.36,.31,.05,"#a9babb"));
  }
  for(const z of [-8.9,2.35]) {
    items.push(p("round",35.8,.81,z,.09,1.62,.09,"#c5c8b7"),p("box",35.8,1.65,z,.74,.43,.08,"#c0c1ac"));
  }
  return items;
}
export function nativeTrees(): Tree[] {
  const out:Tree[]=[],rng=random(792);
  const add=(x:number,z:number,size:number,type:number)=>out.push({x,z,size,type});
  for(let z=-47;z<47;z+=1.42) {
    if(Math.abs(z+10.5)<2.4||Math.abs(z-10.6)<3)continue;
    add(riverX(z)+riverWidth(z)*1.29,z,.83+rng()*.34,1);
    if(Math.abs(z%6)<3.5)add(riverX(z)+riverWidth(z)*1.73,z,.67+rng()*.47,0);
  }
  for(const q of zones) {
    for(let i=0;i<13;i++){
      const ax=(rng()-.53)*8.55,az=(rng()-.50)*6.4;
      if(ax>1.5&&ax<3.1)continue;
      add(q.x+ax,q.z+az,.57+rng()*.73,i%3);
    }
    for(let i=0;i<8;i++) {
      add(q.x-9.43,q.z-7.10+i*2.03,.79+rng()*.39,i%3===0?0:1);
      if(i%2===0)add(q.x+9.47,q.z-6.9+i*2.02,.83,1);
    }
  }
  for(let i=0;i<140;i++) {
    const x=30+rng()*12,z=-30+rng()*65;
    if((x>32&&x<40&&z>-10&&z<3)||pointsOfInterest.some(spot=>Math.abs(spot.x-x)<7&&Math.abs(spot.z-z)<5))continue;
    if(Math.abs(z-10.35)<1.5||Math.abs(z+10.5)<1.7||Math.abs(z-31.4)<1.5)continue;
    add(x,z,.55+rng()*.87,i%3);
  }
  for(let i=0;i<75;i++) {
    const z=-52+rng()*99; if(Math.abs(z+10.5)<2)continue;
    add(riverX(z)-riverWidth(z)*(1.2+1.0*rng()),z,.48+rng()*.72,i%3);
  }
  return out;
}
export function treePieces(trees:Tree[],planted=false) {
  const items:Piece[]=[];
  const rng=random(planted?672:201);
  for (const tree of trees) {
    const {x,z,size:s,type}=tree,high=type===1, shrub=type===2;
    if(planted){
      for(const {start,end,radius,color} of saxaulStems(Math.floor((x+89)*541+(z+89)*137),false)){
        const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2],length=Math.hypot(dx,dy,dz);
        const pitch=Math.asin(dz/length),roll=-Math.atan2(dx,dy);
        items.push(p("round",x+(end[0]+start[0])*s/2,(end[1]+start[1])*s/2,z+(end[2]+start[2])*s/2,2*radius*s,length*s,2*radius*s,color,0,pitch,roll,radius>.007?"bark":"leaf"));
      }
      continue;
    }
    const h=s*(high?2.12:shrub?1.12:1.60),w=s*(high?.85:shrub?1.13:1.48);
    const shade=["#6d8d60","#87996a","#517a64","#678260","#93a67a","#567663"];
    const color=shade[Math.floor(rng()*shade.length)];
    items.push(p("round",x,h*.39,z,.12*s,h*.78,.12*s,"#806d57",0,0,0,"bark"));
    for(let j=0;j<3;j++){
      const a=rng()*6.28,dx=Math.cos(a)*w*.21,dz=Math.sin(a)*w*.21;
      items.push(p("round",x+dx*.45,h*(.50+j*.07),z+dz*.45,.060*s,h*.40,.060*s,"#82785e",0,dz*.70,-dx*.70,"bark"));
      items.push(p("leaf",x+dx,h*(.69+j*.105),z+dz,w*(.81+rng()*.15),h*(high?.64:.58),w*(.74+rng()*.18),color,a));
    }
  }
  return items;
}
export function wallPieces(walls:Barrier[]) {
  const items:Piece[]=[];
  for(const b of walls){
    const c=Math.cos(b.angle),s=Math.sin(b.angle);
    const part=(along:number,y:number,across:number,w:number,h:number,d:number,color:string,finish:Finish="stone")=>
      items.push(p("box",b.x+along*c-across*s,y,b.z+along*s+across*c,w,h,d,color,-b.angle,0,0,finish));
    part(0,.20,0,WALL_LENGTH+.44,.4,1.0,"#9caa9c");
    part(0,.52,0,WALL_LENGTH,.43,.47,"#adb6a7");
    for(let i=0;i<4;i++){
      const along=(i-1.5)*WALL_LENGTH/4;
      for(let slat=0;slat<8;slat++)part(along,.85+slat*.365,(slat%2)*.045,WALL_LENGTH/4-.12,.31,.23,slat%3===0?"#7caba7":"#9bbcb4","metal");
    }
    for(let i=0;i<=4;i++){
      const along=(i/4-.5)*WALL_LENGTH;
      part(along,WALL_HEIGHT/2,0,.21,WALL_HEIGHT,.39,"#657d7f","metal");
      part(along,.22,0,.48,.38,1.33,"#c0c8b6");
    }
    part(0,WALL_HEIGHT-.04,0,WALL_LENGTH+.18,.14,.45,"#d5ceb3");
  }
  return items;
}
