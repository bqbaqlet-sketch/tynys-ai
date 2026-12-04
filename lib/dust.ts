import { ARAL_WIND, buildings, clamp, cityStormStage, insideBuilding, particlesNearBelt, random, windVector, WALL_HEIGHT, WALL_LENGTH, zones, type Barrier, type Building } from "./model";
import { combinedTreeReductionAt, type TreeFilter } from "./recovery";
export const DUST_COUNT = 4000;
const cellSize = 6;
const grid = new Map<number, Building[]>();
const bucket = (ix: number, iz: number) => (ix + 40) * 100 + iz + 40;
for (const b of buildings) {
  for(let iz=Math.floor((b.z-b.d/2-1.1)/cellSize);iz<=Math.floor((b.z+b.d/2+1.1)/cellSize);iz++)
    for(let ix=Math.floor((b.x-b.w/2-1.1)/cellSize);ix<=Math.floor((b.x+b.w/2+1.1)/cellSize);ix++) {
      const key=bucket(ix,iz), list=grid.get(key)??[];list.push(b);grid.set(key,list);
    }
}
export class DustField {
  positions = new Float32Array(DUST_COUNT*3);
  warmth = new Float32Array(DUST_COUNT);
  visibility = new Float32Array(DUST_COUNT).fill(1);
  ranks = new Float32Array(DUST_COUNT);
  private residence = new Float32Array(DUST_COUNT);
  private jitter = new Float32Array(DUST_COUNT);
  private lift = new Float32Array(DUST_COUNT);
  private newestBarrier = 0;
  private rng = random(44197);
  time = 0;
  constructor() {
    for(let i=0;i<DUST_COUNT;i++) {
      this.positions.set([-45+this.rng()*91, .32+this.rng()**2*10.4,-41+this.rng()*82],i*3);
      this.ranks[i]=this.rng();this.jitter[i]=this.rng()*6.283;
    }
  }
  tick(elapsed:number,speed:number,degrees:number,progress:number,barriers:readonly Barrier[],filters:readonly TreeFilter[]=[]) {
    if(speed<=0 || elapsed<=0)return;
    const dt=Math.min(.065,elapsed),v=windVector(degrees), p=this.positions;
    const screens=barriers.filter(b=>b.kind==="wall").map(b=>({...b,c:Math.cos(b.angle),s:Math.sin(b.angle)}));
    const trees=barriers.filter(b=>b.kind==="trees");
    // Trace the incoming stream immediately at a newly instrumented protection site.
    for(const b of barriers)if(b.id>this.newestBarrier){
      for(let k=0;k<84;k++){
        const i=(b.id*97+k*13)%DUST_COUNT,j=i*3,edge=(this.rng()-.5)*7,upstream=.8+this.rng()*4;
        p[j]=b.x-v.x*upstream+v.z*edge;p[j+1]=.35+this.rng()*2.2;p[j+2]=b.z-v.z*upstream-v.x*edge;
        this.ranks[i]=this.rng()*.007;this.visibility[i]=1;this.residence[i]=0;this.lift[i]=0;
      }
      this.newestBarrier=b.id;
    }
    this.time+=dt;
    for(let i=0;i<DUST_COUNT;i++) {
      const j=i*3, x=p[j],y=p[j+1],z=p[j+2];
      const nearBelt=y<3.0&&particlesNearBelt(x,z,trees);
      const gust=.82+.18*Math.sin(z*.21+x*.13+this.time*.64+this.jitter[i]);
      const step=dt*speed*.34*gust*(nearBelt?.40:1);
      let nx=x+v.x*step,nz=z+v.z*step;
      let ny=y+.13*dt*Math.sin(this.jitter[i]+this.time+x*.45)+this.lift[i]*dt;
      this.lift[i]*=Math.exp(-1.15*dt);
      if(y>WALL_HEIGHT+1.5)ny-=dt*.17;
      const col=x<5.5?0:1,row=z<-10.5?0:z<10.5?1:2,zone=zones[row*2+col];
      const dx=x-zone.x,dz=z-zone.z,inCourt=Math.abs(dx)<5.20&&Math.abs(dz)<4.8&&y<3.5;
      if (inCourt && this.residence[i]<=0 && this.rng()<dt*.85) this.residence[i]=.7+this.rng()*2.3;
      if (this.residence[i]>0) {
        this.residence[i]-=dt;
        nx=x+v.x*step*.13-dz*step*.23; nz=z+v.z*step*.13+dx*step*.23;
        ny=Math.max(.3,ny-dt*.19);
      }
      for(const wall of screens){
        const ax=nx-wall.x,az=nz-wall.z;
        if(Math.abs(ax)>6.3||Math.abs(az)>6.3||ny>WALL_HEIGHT+.60)continue;
        const along=ax*wall.c+az*wall.s;
        if(Math.abs(along)>WALL_LENGTH*.5+.2)continue;
        const normalX=-wall.s,normalZ=wall.c,flux=v.x*normalX+v.z*normalZ;
        if(Math.abs(flux)<.06)continue;
        const side=Math.sign(flux),surface=(ax*normalX+az*normalZ)*side;
        if(surface< -1.45||surface>.34)continue;
        this.residence[i]=0;
        this.lift[i]=Math.max(this.lift[i],Math.abs(flux)*(1.6+speed*.30));
        if(surface>-.29&&ny<WALL_HEIGHT+.12){
          const bounce=surface+.29+step*.23;
          nx-=normalX*side*bounce;nz-=normalZ*side*bounce;
          nx+=wall.c*Math.sign(along)*step*.27;nz+=wall.s*Math.sign(along)*step*.27;
        }
      }
      const candidates=grid.get(bucket(Math.floor(nx/cellSize),Math.floor(nz/cellSize)));
      if(candidates) for(const b of candidates) {
        if(ny>b.h+.16 || !insideBuilding(nx,nz,b,.14))continue;
        const ox=nx-b.x,oz=nz-b.z,penX=b.w*.5+.15-Math.abs(ox),penZ=b.d*.5+.15-Math.abs(oz);
        if(penX<penZ){
          nx=b.x+(Math.sign(ox)||1)*(b.w*.5+.16);
          nz+=step*(Math.abs(v.z)>.15?Math.sign(v.z):(Math.sign(oz)||1))*.96;
        }else{
          nz=b.z+(Math.sign(oz)||1)*(b.d*.5+.16);
          nx+=step*(Math.abs(v.x)>.15?Math.sign(v.x):(Math.sign(ox)||1))*.96;
        }
        ny+=dt*.44;
      }
      const treeCut=y<3.4?combinedTreeReductionAt(x,z,filters,v):0;
      this.visibility[i]+=((nearBelt?.23:1-treeCut)-this.visibility[i])*Math.min(1,dt*(nearBelt||treeCut>0?6:.5));
      this.warmth[i]+=((inCourt||this.residence[i]>0?.95:.06)-this.warmth[i])*Math.min(1,dt*2);
      if(nx>46||nx< -45||nz>41||nz< -41){
        if(nx>46)nx=-44.95;else if(nx< -45)nx=45.95;
        if(nz>41)nz=-40.95;else if(nz< -41)nz=40.95;
        ny=.34+this.rng()**2*10.4;this.residence[i]=0;this.warmth[i]=0;this.visibility[i]=1;this.lift[i]=0;
      }
      p[j]=nx;p[j+1]=clamp(ny,.24,13.2);p[j+2]=nz;
    }
  }
}
export function dustDensity(speed:number, progress:number, direction=ARAL_WIND) {
  return clamp((speed/30)*(.036 + 1.24*cityStormStage(progress,direction)));
}
