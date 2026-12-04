import type { RefObject } from "react";
import type { Barrier, CameraMove, Point } from "./model";
import type { Sapling, TreeSpecies } from "./recovery";

export type ExplorePosition = Point & { y:number; yaw:number };
export type ExploreInput = {
  forward:boolean;back:boolean;left:boolean;right:boolean;up:boolean;down:boolean;reset:number;
};
export type ExploreSession = {
  flying:boolean;
  input:RefObject<ExploreInput>;
  toggleFlight:()=>void;
  onPosition:(position:ExplorePosition)=>void;
  openNursery:()=>void;
};
export type SceneProps = {
  cameraMove: CameraMove; progress: number; speed: number; direction: number;
  cityTime: number;
  barriers: Barrier[]; salinity: boolean; planting: boolean; paused: boolean;
  probe: {pm10:number;baseline:number;position:Point;zone:number}|null;
  onPlace: (point: Point) => void;
  trees:readonly Sapling[];
  selectedTree:number|null;
  selectedSpecies:TreeSpecies|null;
  onPlantTree:(point:Point)=>void;
  year:number;
  showRisk:boolean;
  explore?: ExploreSession;
};
