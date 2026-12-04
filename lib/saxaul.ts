import { random } from "./model";

type Vector = [number,number,number];
export type Stem = { start:Vector; end:Vector; radius:number; color:string };
export function saxaulStems(seed:number,detailed=true) {
  const rng=random(seed),stems:Stem[]=[];
  const add=(start:Vector,end:Vector,radius:number,color:string)=>stems.push({start,end,radius,color});
  const root:Vector=[0,.04,0],fork:Vector=[.045,.52,-.028];
  add([0,0,0],root,.085,"#604b3e");add(root,fork,.069,"#65584b");
  for(let i=0;i<(detailed?6:4);i++){
    const theta=i*2.39+rng()*.33,c=Math.cos(theta),s=Math.sin(theta);
    const base:Vector=[fork[0]*.7,.23+i*.043,-.018];
    const bend:Vector=[c*(.19+rng()*.16),.74+rng()*.24,s*.27];
    const tip:Vector=[c*(.37+rng()*.23),1.16+rng()*.37,s*(.38+rng()*.20)];
    add(base,bend,.041,"#766b58");add(bend,tip,.026,"#8b8165");
    for(let j=0;j<(detailed?5:3);j++){
      const t=(j+2)/6.5,twig:Vector=[
        bend[0]+(tip[0]-bend[0])*t,bend[1]+(tip[1]-bend[1])*t,bend[2]+(tip[2]-bend[2])*t,
      ];
      const direction=theta+(j%2?-1:1)*(.55+rng()*.75);
      const tipLength=.17+rng()*.24,up=.18+rng()*.17;
      const elbow:Vector=[twig[0]+Math.cos(direction)*tipLength*.52,twig[1]+up,twig[2]+Math.sin(direction)*tipLength*.52];
      const end:Vector=[twig[0]+Math.cos(direction)*tipLength,elbow[1]+.04-rng()*.17,twig[2]+Math.sin(direction)*tipLength];
      add(twig,elbow,.012,"#8c855e");add(elbow,end,.0086,"#888d53");
      for(let k=0;k<(detailed?4:1);k++){
        const side=direction+(k%2?1:-1)*(.45+rng()*.90);
        const at=k/(detailed?4:2);
        const begin:Vector=[elbow[0]+(end[0]-elbow[0])*at,elbow[1]+(end[1]-elbow[1])*at,elbow[2]+(end[2]-elbow[2])*at];
        const length=.085+rng()*.12;
        const joint:Vector=[begin[0]+Math.cos(side)*length*.56,begin[1]+.07,begin[2]+Math.sin(side)*length*.56];
        const out:Vector=[begin[0]+Math.cos(side)*length,joint[1]-.06* rng(),begin[2]+Math.sin(side)*length];
        const green=["#a9ae6b","#859452","#738044","#b1ae72"][(i+j+k)%4];
        add(begin,joint,.0058,green);add(joint,out,.0044,green);
      }
    }
  }
  return stems;
}
