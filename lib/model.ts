import { combinedTreeReductionAt, treeFilters, type Sapling } from "./recovery";

export type Point = { x: number; z: number };
export type BarrierKind = "trees" | "wall";
export type Barrier = Point & { id: number; angle: number; kind: BarrierKind };
export const WALL_HEIGHT = 3.85;
export const WALL_LENGTH = 7.6;
export type View = "city" | "court" | "salt" | "aral" | "outskirts";
export type CameraMove = { view: View; serial: number; zone: number; zoom: number };
export type ScenarioStatus = "idle" | "running" | "paused" | "done";
export type Zone = Point & { id: number; name: string; short: string; code: string };
export type Building = Point & { w: number; d: number; floors: number; h: number; style: number; zone: number };
export type Wind = { windSpeed: number; windDirection: number };
export type Reading = Wind & { treeCount: number; pm10: number; salinityIndex: number };
export type Report = { risk: string; species: string; benefit: string };
export type ZoneReport = { id: number; covered: number; shielding: number; index:number };
export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export function smooth(low: number, high: number, x: number) {
  const t = clamp((x - low) / (high - low));
  return t * t * (3 - 2 * t);
}
export function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export const zones: Zone[] = [
  { id: 0, x: -6, z: -21, name: "Солтүстік-батыс аулалар", short: "Солтүстік-батыс", code: "A1" },
  { id: 1, x: 17, z: -21, name: "Солтүстік-шығыс аулалар", short: "Солтүстік-шығыс", code: "A2" },
  { id: 2, x: -6, z: 0, name: "Жағалау аулалары", short: "Жағалау", code: "B1" },
  { id: 3, x: 17, z: 0, name: "Орталық аулалар", short: "Орталық", code: "B2" },
  { id: 4, x: -6, z: 21, name: "Оңтүстік-батыс аулалар", short: "Оңтүстік-батыс", code: "C1" },
  { id: 5, x: 17, z: 21, name: "Оңтүстік-шығыс аулалар", short: "Оңтүстік-шығыс", code: "C2" },
];
const layoutRandom = random(9132);
export const buildings: Building[] = zones.flatMap((zone) => {
  const wings = [
    [-1.8, -6.4, 10.8, 3.1], [6.8, -1.2, 3.15, 9.6],
    [1.5, 6.7, 9.8, 3.2], [-7.1, 1.1, 3.3, 8.4],
  ];
  return wings.map(([dx, dz, w, d], k) => {
    const floors = 4 + Math.floor(layoutRandom() * 6) + (zone.id === 3 && k === 0 ? 2 : 0);
    return { x: zone.x + dx, z: zone.z + dz, w, d, h: floors * 0.63 + 0.45, floors, style: (zone.id + k) % 5, zone: zone.id };
  });
});
export const TREE_COUNT = 9;
export const SCENARIO_SECONDS = 32;
export const ARAL_WIND = 272;
export function drynessAt(progress: number) { return smooth(0, 0.64, progress); }
export function plantStress(progress: number) { return smooth(0.19, 0.86, progress); }
export function dustStage(progress: number) { return smooth(0.28, 0.96, progress); }
export function phaseLabel(progress: number) {
  if (progress >= 1) return "Дауылдың қорытындысы";
  if (progress >= 0.57) return "Шаң қалаға жетті";
  if (progress >= 0.29) return "Өсімдіктер солып жатыр";
  if (progress > 0) return "Арал суы тартылып жатыр";
  return "Бастапқы күй";
}
export function windVector(degrees: number) {
  const a = degrees * Math.PI / 180;
  return { x: -Math.sin(a), z: Math.cos(a) };
}
export function aralAlignment(direction:number) {
  const wind=windVector(direction),bearing=windVector(ARAL_WIND);
  return clamp(wind.x*bearing.x+wind.z*bearing.z);
}
export function cityStormStage(progress:number,direction:number) {
  return dustStage(progress)*(.18+.82*aralAlignment(direction)**3.8);
}
export function windName(degrees: number) {
  return ["Солтүстіктен", "Солтүстік-шығыстан", "Шығыстан", "Оңтүстік-шығыстан", "Оңтүстіктен", "Оңтүстік-батыстан", "Батыстан", "Солтүстік-батыстан"][Math.round(degrees / 45) % 8];
}
export function riverX(z: number) { return -30 + 4.5 * Math.sin(z * 0.069 + 0.7) + 2.2 * Math.sin(z * 0.115 - 0.5); }
export function riverWidth(z: number) { return 4.4 + 0.75 * Math.sin(z * 0.095 + 1.2); }
export function salinityAt(x: number, z: number) {
  const patch = (cx: number, cz: number, spread: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / spread);
  return clamp(0.2 + 0.59 * patch(-13, -21, 180) + 0.40 * patch(20, 12, 140) + 0.24 * patch(-10, 30, 130) + 0.08 * Math.sin(x * 0.22 + z * 0.13));
}
export function insideBuilding(x: number, z: number, b: Building, pad = 0) {
  return Math.abs(x - b.x) <= b.w / 2 + pad && Math.abs(z - b.z) <= b.d / 2 + pad;
}
export function plantable(x: number, z: number) {
  if (Math.abs(x) > 72 || Math.abs(z) > 63 || Math.abs(x - riverX(z)) < riverWidth(z) + 0.4) return false;
  if (Math.abs(x + 19.3) < 2.95 && Math.abs(z - 10.6) < 2.35) return false;
  return !buildings.some(b => insideBuilding(x, z, b, 0.18));
}
export function shelterAt(x: number, z: number, barriers: readonly Barrier[], wind: Point) {
  let shade = 0;
  for (const b of barriers) {
    const dx = x - b.x, dz = z - b.z;
    const along = dx * wind.x + dz * wind.z;
    const cross = dx * wind.z - dz * wind.x;
    if (along < -3.2 || along > 26 || Math.abs(cross) > 11) continue;
    const alignment = Math.abs(Math.cos(b.angle) * wind.z - Math.sin(b.angle) * wind.x);
    const screen = b.kind === "wall";
    const width = 3.2 + (screen ? 3.4 : 2.6) * alignment + Math.max(0, along) * 0.11;
    const effect = Math.exp(-((cross / width) ** 2)) * Math.exp(-Math.max(0, along) / (screen ? 20 : 16)) * clamp(1 + along / 3.2) * (0.40 + 0.60 * alignment);
    shade = Math.max(shade, effect);
  }
  return shade;
}
export function particlesNearBelt(x: number, z: number, barriers: readonly Barrier[]) {
  for (const b of barriers) {
    if (b.kind !== "trees") continue;
    const dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    if (Math.abs(dx * c + dz * s) < 4.5 && Math.abs(-dx * s + dz * c) < 2.5) return true;
  }
  return false;
}
export function sensorPosition(b:Barrier):Point {
  return {x:b.x+2.05*Math.sin(b.angle),z:b.z-2.05*Math.cos(b.angle)};
}
export function nearestZone(point:Point) {
  return zones.reduce((best,z)=>Math.hypot(z.x-point.x,z.z-point.z)<Math.hypot(best.x-point.x,best.z-point.z)?z:best);
}
export function sampleExposure(x: number, z: number, zone: Zone, wind: Point, strength: number, shade: number) {
  const incoming = clamp(0.53 - ((x - 6) * wind.x + z * wind.z) / 63);
  const eddy = 0.5 + 0.5 * Math.cos((x - zone.x) * 0.37 - wind.x) * Math.cos((z - zone.z) * 0.34 - wind.z);
  const leeward=(x-6)*wind.x+z*wind.z;
  const streetShelter=.12*smooth(9,22,leeward);
  const field = 0.13 + 0.53 * incoming + 0.25 * eddy + 0.22 * salinityAt(x, z) - streetShelter;
  return clamp(strength * field * (1 - 0.74 * shade));
}
export function metricsFor(windSpeed: number, windDirection: number, progress: number, barriers: readonly Barrier[], trees:readonly Sapling[]=[], year=0) {
  const wind = windVector(windDirection);
  const strength = (windSpeed / 25) * (0.30 + 0.77 * cityStormStage(progress,windDirection));
  const filters=treeFilters(trees,year);
  let totalLoad = 0, unfilteredLoad = 0;
  const districts: ZoneReport[] = zones.map(zone => {
    let hit = 0, shadeSum = 0, zoneLoad=0;
    const n = 11;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const x = zone.x + (col - 5) * 0.99, z = zone.z + (row - 5) * 0.96;
        const shade = shelterAt(x, z, barriers, wind);
        const exposure = sampleExposure(x, z, zone, wind, strength, 0);
        const load = exposure * (1 - 0.74 * shade) * (1-combinedTreeReductionAt(x,z,filters,wind));
        if (load >= 0.56) hit++;
        shadeSum += shade;
        totalLoad += load;
        zoneLoad += load;
        unfilteredLoad += exposure;
      }
    }
    return { id: zone.id, covered: Math.round(100 * hit / (n * n)), shielding: shadeSum / (n * n), index:zoneLoad/(n*n) };
  });
  const samples = districts.length * 121;
  const covered = Math.round(districts.reduce((sum, d) => sum + d.covered, 0) / districts.length);
  const pm10 = Math.round(16 + windSpeed * 0.83 + (totalLoad / samples) * 225);
  const protectedCount = districts.filter(d => d.shielding >= 0.095).length;
  // A probe is installed two model units downwind with each new barrier.
  // Its position stays fixed when the wind turns. The city mean still uses all 726 cells.
  const lastBarrier=barriers[barriers.length-1];
  let sensor:{pm10:number;baseline:number;zone:number;position:Point}|null=null;
  if(lastBarrier){
    const position=sensorPosition(lastBarrier),zone=nearestZone(position);
    const baseline=Math.round(16+windSpeed*.83+225*sampleExposure(position.x,position.z,zone,wind,strength,0));
    const facing=clamp(wind.x*Math.sin(lastBarrier.angle)-wind.z*Math.cos(lastBarrier.angle));
    const capture=(lastBarrier.kind==="wall"?.93:.895)*facing;
    sensor={pm10:Math.round(12+(baseline-12)*(1-capture)*(1-combinedTreeReductionAt(position.x,position.z,filters,wind))),baseline,zone:zone.id,position};
  }
  return {
    districts, covered, clear: 100 - covered, pm10, sensor, protectedCount,
    protection: Math.round(100 * protectedCount / districts.length),
    salinityIndex: Math.round((0.38 + 0.40 * drynessAt(progress)) * 100) / 100,
    reduction: Math.round(100 * (unfilteredLoad - totalLoad) / Math.max(unfilteredLoad, 0.001)),
  };
}
export function beltTrees(belt: Barrier) {
  const treeRandom = random(932 + belt.id);
  const c = Math.cos(belt.angle), s = Math.sin(belt.angle);
  return Array.from({ length: TREE_COUNT }, (_, i) => {
    const along = (i % 5 - 2) * 1.27 + (i >= 5 ? 0.5 : 0), across = i < 5 ? -0.65 : 0.65;
    return { x: belt.x + along * c - across * s, z: belt.z + along * s + across * c, size: 0.85 + treeRandom() * 0.38, type: i % 2 };
  });
}
