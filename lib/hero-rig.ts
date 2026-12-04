import {
  Bone, BufferGeometry, Float32BufferAttribute, Mesh, Skeleton, SkinnedMesh,
  Uint16BufferAttribute, type Material,
} from "three";

const smooth = (lo:number,hi:number,v:number) => {
  const t=Math.min(1, Math.max(0,(v-lo)/(hi-lo)));
  return t*t*(3-2*t);
};
function joint(parent:Bone,name:string,x:number,y:number,z:number) {
  const bone=new Bone();
  bone.name=name;bone.position.set(x,y,z);parent.add(bone);
  return bone;
}

export function rigHero(original:Mesh<BufferGeometry,Material>) {
  const geometry=original.geometry.clone();
  const pelvis=new Bone();pelvis.name="hips";pelvis.position.set(0,.9,-.04);
  const spine=joint(pelvis,"spine",0,.20,0);
  const head=joint(spine,"head",0,.43,-.015);
  const limbs=[-1,1].map(side=>{
    const thigh=joint(pelvis,"thigh",side*.101,-.06,-.005);
    const calf=joint(thigh,"calf",side*.006,-.36,.012);
    const foot=joint(calf,"foot",side*.008,-.382,-.017);
    const arm=joint(spine,"arm",side*.219,.254,-.009);
    const elbow=joint(arm,"elbow",side*.17,-.24,.004);
    return {side,thigh,calf,foot,arm,elbow};
  });
  const bones=[pelvis,spine,head,...limbs.flatMap(({thigh,calf,foot,arm,elbow})=>[thigh,calf,foot,arm,elbow])];
  const positions=geometry.getAttribute("position");
  const indices=new Uint16Array(positions.count*4),weights=new Float32Array(indices.length);
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),y=positions.getY(i),absX=Math.abs(x),side=x<0?0:1,offset=3+side*5;
    let influences:[number,number][];
    if(y<1.01&&absX<.28) {
      const thigh=smooth(.69,.99,y),ankle=1-smooth(.085,.24,y),knee=1-smooth(.39,.57,y);
      influences=[[0,thigh],[offset,(1-thigh)*(1-knee)],[offset+1,(1-ankle)*knee],[offset+2,ankle]];
    } else {
      const edge=.225+Math.max(0,1.39-y)*.10;
      const arm=smooth(edge,edge+.106,absX)*(1-smooth(1.42,1.54,y));
      const elbow=smooth(.30,.48,absX);
      const neck=smooth(1.51,1.66,y);
      influences=[[1,(1-arm)*(1-neck)],[2,(1-arm)*neck],[offset+3,arm*(1-elbow)],[offset+4,arm*elbow]];
    }
    const total=influences.reduce((sum,[,weight])=>sum+weight,0);
    for(let k=0;k<4;k++){indices[i*4+k]=influences[k][0];weights[i*4+k]=influences[k][1]/total;}
  }
  geometry.setAttribute("skinIndex",new Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new Float32BufferAttribute(weights,4));
  const material=original.material.clone(),skeleton=new Skeleton(bones);
  const mesh=new SkinnedMesh(geometry,material);
  mesh.add(pelvis);mesh.bind(skeleton);
  mesh.frustumCulled=false;
  return {mesh,pelvis,spine,head,limbs,dispose:()=>{geometry.dispose();material.dispose();skeleton.dispose();}};
}
