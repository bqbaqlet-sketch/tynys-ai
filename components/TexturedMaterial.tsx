import { type ThreeElements } from "@react-three/fiber";
import { MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { surfaceMaterial, type SurfaceStyle } from "./geo-materials";

export default function TexturedMaterial({style,...props}:ThreeElements["meshStandardMaterial"]&{style:SurfaceStyle}){
  return <meshStandardMaterial {...props} onUpdate={(material:MeshStandardMaterial)=>{
    if(material.userData.surfaceStyle===style)return;
    material.userData.surfaceStyle=style;
    surfaceMaterial(material,style);
    material.needsUpdate=true;
  }}/>;
}

export function tuneImportedMaps(material:MeshStandardMaterial){
  for(const texture of new Set([material.map,material.normalMap,material.roughnessMap,material.metalnessMap])){
    if(!texture||texture.anisotropy>=8)continue;
    texture.anisotropy=8;
    texture.needsUpdate=true;
  }
}

export function vehicleMaterial(original:MeshStandardMaterial){
  const name=original.name.toLowerCase();
  if(name.includes("glass")){
    const material=original.clone();
    material.roughness=.24;
    surfaceMaterial(material,"glass");
    return material;
  }
  if(name.includes("body")||name.includes("paint")){
    const material=new MeshPhysicalMaterial();
    MeshStandardMaterial.prototype.copy.call(material,original);
    material.clearcoat=.68;
    material.clearcoatRoughness=.23;
    material.roughness=.41;
    surfaceMaterial(material,"metal");
    return material;
  }
  const material=original.clone();
  if(name.includes("rubber")||name.includes("tire"))surfaceMaterial(material,"rubber");
  else if(name.includes("metal")||name.includes("chrome"))surfaceMaterial(material,"metal");
  tuneImportedMaps(material);
  return material;
}
