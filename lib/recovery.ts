import { clamp, salinityAt, smooth, type Point } from "./model";
import { isLabCourtyard, isUrban } from "./planting-zone";

export const species = {
  saxaul:{name:"Қара сексеуіл",latin:"Haloxylon aphyllum",color:"#a9ad67",years:12,capacity:.16,urban:.12,where:"Барлық жерде"},
  elm:{name:"Қарағаш",latin:"Ulmus pumila",color:"#7eb16f",years:14,capacity:.20,urban:.14,where:"Аулада және қала сыртында"},
  poplar:{name:"Ақ терек",latin:"Populus alba",color:"#a4c689",years:9,capacity:.18,urban:0,where:"Қала сыртында"},
  jida:{name:"Жиде (джида)",latin:"Elaeagnus angustifolia",color:"#b5c5a0",years:10,capacity:.20,urban:.12,where:"Қалада және қала сыртында"},
} as const;
export type TreeSpecies = keyof typeof species;
export const speciesIds = Object.keys(species) as TreeSpecies[];
type PlantSite=Point&{map?:"city"|"lab";urban?:boolean;courtyard?:boolean};
export type Sapling = PlantSite & { id:number; species:TreeSpecies; plantedAt:number };
export const RECOVERY_YEARS = 20;
export const RECOVERY_SECONDS = 14;

type PlantedSpecies=PlantSite&{species:TreeSpecies};
export function isUrbanPlant(site:PlantSite){return site.urban??isUrban(site);}
export function isCourtyardPlant(site:PlantSite){return site.courtyard??(site.map!=="city"&&isLabCourtyard(site));}
export function canGrow(tree:PlantedSpecies) {
  if(!isUrbanPlant(tree)||tree.species==="saxaul"||tree.species==="jida")return true;
  return tree.species==="elm"&&isCourtyardPlant(tree);
}
export function maturityAt(tree:Sapling,year:number) {
  return canGrow(tree)?smooth(0,species[tree.species].years,year-tree.plantedAt):0;
}

export function treeCapacity(tree:PlantedSpecies) {
  if(!canGrow(tree))return 0;
  const kind=species[tree.species];
  return isUrbanPlant(tree)?kind.urban:kind.capacity;
}
export type TreeFilter = Point & { strength:number };
export function treeFilters(trees:readonly Sapling[],year:number):TreeFilter[] {
  return trees.flatMap(tree=>{
    const growth=maturityAt(tree,year);
    if(!growth)return [];
    const soil=tree.map==="city"?(isUrbanPlant(tree)?.82:1):1-.35*smooth(.23,.87,salinityAt(tree.x,tree.z));
    return [{x:tree.x,z:tree.z,strength:treeCapacity(tree)*growth*soil}];
  });
}

export function combinedTreeReductionAt(x:number,z:number,trees:readonly TreeFilter[],wind:Point) {
  let remaining=1;
  for(const tree of trees){
    const dx=x-tree.x,dz=z-tree.z;
    if(Math.abs(dx)>22||Math.abs(dz)>22)continue;
    const along=dx*wind.x+dz*wind.z,cross=dx*wind.z-dz*wind.x;
    if(along<-.85||along>20||Math.abs(cross)>9)continue;
    const dispersion=Math.exp(-Math.max(0,along-1.2)/5.4-(cross/(1.2+Math.max(0,along)*.17))**2);
    remaining*=1-tree.strength*smooth(-.85,.95,along)*dispersion;
  }
  return 1-remaining;
}

export function recoveryReadout(tree:Sapling,year:number,wind:Point) {
  const x=tree.x+wind.x*1.2,z=tree.z+wind.z*1.2,filters=treeFilters([tree],year);
  return {
    growth:maturityAt(tree,year),
    local:combinedTreeReductionAt(x,z,filters,wind),
    far:combinedTreeReductionAt(x+wind.x*7,z+wind.z*7,filters,wind),
  };
}

export function recoveryEnd(trees:readonly Sapling[]) {
  return Math.max(RECOVERY_YEARS,...trees.map(tree=>tree.plantedAt+RECOVERY_YEARS));
}
