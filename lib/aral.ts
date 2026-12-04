import { clamp, drynessAt } from "./model";

// Local basin coordinates. The northern basin, western trough and shallow eastern
// shelf share one height field in both the regional view and the live inset.
export const SEA_WIDTH = 84;
export const SEA_DEPTH = 76;
export function basinDepth(x: number, z: number) {
  const a = x / 30, b = z / 31;
  const ellipse = (cx: number, cz: number, rx: number, rz: number, peak: number) =>
    peak - ((a - cx) / rx) ** 2 - ((b - cz) / rz) ** 2;
  const north = ellipse(0.11, -0.67, 0.53, 0.31, 1.12);
  const gulf = ellipse(0.44, -0.78, 0.39, 0.17, 0.74);
  const west = ellipse(-0.41 + 0.095 * Math.sin(b * 6), 0.14, 0.32, 0.86, 0.99);
  const east = ellipse(0.09 + 0.10 * Math.cos(b * 4), 0.23, 0.67, 0.76, 0.72);
  const neck = ellipse(-0.02, -0.4, 0.23, 0.35, 0.66);
  const island = 0.34 * Math.exp(-(((a + 0.13) / 0.13) ** 2 + ((b - 0.08) / 0.25) ** 2));
  const inlets = 0.041 * Math.sin(a * 21 + b * 13) + 0.033 * Math.sin(b * 26 - a * 8) + 0.017 * Math.cos(a * 41 + b * 27);
  return Math.max(north, west, gulf, east, neck) + inlets - island;
}
export function waterThreshold(progress: number) { return 0.075 + 0.86 * drynessAt(progress); }
const depthSamples: number[] = [];
for (let z = -34; z <= 33; z += 0.6) {
  for (let x = -33; x <= 32; x += 0.6) {
    const d = basinDepth(x, z);
    if (d >= waterThreshold(0)) depthSamples.push(d);
  }
}
depthSamples.sort((a,b) => a-b);
export function waterPercent(progress: number) {
  const level = waterThreshold(progress);
  let lo = 0, hi = depthSamples.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (depthSamples[mid] < level) lo = mid + 1;
    else hi = mid;
  }
  return Math.round((1 - lo / depthSamples.length) * 100);
}
export function basinFloor(x: number, z: number, depth: number) {
  if (depth > -0.04) return 1.3 - depth * 4.3;
  const ridges = Math.sin(x * 0.32 + Math.sin(z * 0.23)) + 0.53 * Math.sin(z * 0.41 - x * 0.21);
  return 1.47 + Math.min(2.0, (-depth - 0.04) * 1.2) * (0.83 + 0.48 * ridges);
}
export function basinRGB(d: number, threshold: number, x: number, z: number, withWater = true): [number, number, number] {
  const grain = Math.sin(x * 3.8 - z * 2.6) * 2 + Math.sin(z * 1.1 + x * 0.7) * 3;
  if (withWater && d >= threshold) {
    const deep = clamp((d - threshold) * 1.8);
    return [39 - 21 * deep + grain, 154 - 66 * deep + grain, 158 - 40 * deep + grain];
  }
  if (Math.abs(d - threshold) < 0.025) return [151 + grain, 203 + grain, 183 + grain];
  if (d > 0.055) {
    const band = Math.cos(d * 65 + x * 0.04) * 6;
    return [192 + grain + band, 180 + grain + band, 147 + grain + band];
  }
  const line = Math.cos(Math.sqrt(Math.abs(d)) * 30 + Math.sin(z * 0.17)) > 0.963 ? 12 : 0;
  const relief = Math.sin(z * 0.26 + x * 0.19) * 9 + Math.cos(x * 0.37 - z * 0.24) * 5;
  return [67 + relief + grain + line, 81 + relief + grain + line, 80 + relief + grain + line];
}
export function drawSeaInset(ctx: CanvasRenderingContext2D, width: number, height: number, progress: number) {
  const pixels = ctx.createImageData(width, height), threshold = waterThreshold(progress);
  const span = 72 / height;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = (col - width / 2) * span, z = (row - height / 2) * span;
      const d = basinDepth(x, z);
      const rgb = basinRGB(d, threshold, x, z);
      const i = (row * width + col) * 4;
      pixels.data[i] = rgb[0]; pixels.data[i+1] = rgb[1]; pixels.data[i+2] = rgb[2]; pixels.data[i+3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}
