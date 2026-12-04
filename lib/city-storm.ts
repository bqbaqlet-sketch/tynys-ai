import { CITY_DEPTH, CITY_WIDTH } from "./city-geography";
import { cityStormStage, clamp, smooth, windVector } from "./model";

export function cityWeather(progress:number,speed:number,direction:number){
  const wind=windVector(direction);
  const reach=(Math.abs(wind.x)*CITY_WIDTH+Math.abs(wind.z)*CITY_DEPTH)*.5;
  const front=-reach-330+(2*reach+690)*smooth(.30,.93,progress);
  return {wind,front,strength:clamp(cityStormStage(progress,direction)*speed/25),speed};
}

export type CityWeather=ReturnType<typeof cityWeather>;

export function stormAt(weather:CityWeather,x:number,z:number){
  const {wind,front,strength}=weather;
  return strength*smooth(-85,210,front-x*wind.x-z*wind.z);
}

export function stormVisibility(intensity:number){
  return Math.round(2100/(1+33*intensity**1.8));
}

export function streetCrowd(intensity:number){
  if(intensity>=.46)return {walkers:3,cars:10,protected:true};
  if(intensity>=.25)return {walkers:6,cars:16,protected:true};
  if(intensity>=.13)return {walkers:13,cars:24,protected:true};
  return {walkers:24,cars:32,protected:false};
}
