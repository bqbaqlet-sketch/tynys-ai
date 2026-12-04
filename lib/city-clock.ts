export const START_CITY_TIME=Date.UTC(2026,11,5,15);
export type CityTimeStep="hour"|"day"|"year";

export function stepCityTime(time:number,step:CityTimeStep){
  if(step!=="year")return time+3_600_000*(step==="day"?24:1);
  const date=new Date(time),month=date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear()+1);
  if(date.getUTCMonth()!==month)date.setUTCDate(0);
  return date.getTime();
}

export function daylightAt(time:number){
  const date=new Date(time),hour=date.getUTCHours()+date.getUTCMinutes()/60;
  const sun=Math.sin((hour-6)*Math.PI/12);
  const smooth=(lo:number,hi:number,value:number)=>{
    const x=Math.min(1,Math.max(0,(value-lo)/(hi-lo)));
    return x*x*(3-2*x);
  };
  return {hour,sun,day:smooth(-.18,.24,sun),dusk:1-smooth(.04,.34,Math.abs(sun)),night:1-smooth(-.23,.14,sun)};
}
