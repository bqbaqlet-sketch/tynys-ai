import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FogExp2, Vector2, Vector3, type ShaderMaterial } from "three";
import { CITY_DEPTH, CITY_WIDTH, WORLD_METERS_PER_UNIT } from "@/lib/city-geography";
import { stormAt, stormVisibility, type CityWeather } from "@/lib/city-storm";
import { random, smooth } from "@/lib/model";

const airborneCount=780;
const noise=`
  float band(vec2 p){return .50+.19*sin(p.x*1.26+sin(p.y*.94)*2.12)+.12*sin(p.y*2.17-p.x*.79)+.10*sin(p.x*3.46+p.y*1.73);}
`;
const grainVertex=`
  uniform vec3 eye;
  uniform vec2 wind;
  uniform float elapsed;
  uniform float gust;
  uniform float front;
  uniform float strength;
  uniform float pixelRatio;
  varying float opacity;
  varying float salt;
  varying float kind;
  varying vec2 screenWind;
  void main(){
    // Wrap in wind coordinates around the camera so particles keep world-space parallax.
    vec2 side=vec2(-wind.y,wind.x);
    vec2 origin=vec2(dot(eye.xz,wind),dot(eye.xz,side));
    vec2 start=(position.xz-.5)*67.;
    float phase=elapsed*(.62+position.z*.28)+position.x*53.;
    start += vec2(elapsed*(gust*.68+1.6)*(1.+position.y*.63),sin(phase)*2.4);
    vec2 wrapped=mod(start-origin+33.5,67.)-33.5;
    vec2 xz=eye.xz+wrapped.x*wind+wrapped.y*side;
    kind=step(.84,position.y);
    float base=max(0.,eye.y-6.);
    float y=base+.22+pow(position.y,2.4)*16.+abs(sin(phase))*.55;
    y=mix(y,base+.26+position.x*5.+sin(phase)*.23,kind);
    vec3 point=vec3(xz.x,y,xz.y);
    vec4 view=modelViewMatrix*vec4(point,1.);
    gl_Position=projectionMatrix*view;
    float depth=-view.z;
    float arrival=smoothstep(-85.,210.,front-dot(xz,wind));
    float range=1.-smoothstep(23.,32.,max(abs(wrapped.x),abs(wrapped.y)));
    salt=step(.55,position.z);
    opacity=strength*arrival*range*smoothstep(.7,3.,depth)*(1.-smoothstep(36.,77.,depth))*(1.-smoothstep(26.,105.,eye.y));
    vec3 windView=(viewMatrix*vec4(wind.x,.025,wind.y,0.)).xyz;
    vec2 projected=windView.xy+view.xy/max(depth,1.)*windView.z;
    screenWind=normalize(projected+vec2(.001,0.));
    float size=mix(.32+position.x*.38,6.+position.z*6.,kind);
    gl_PointSize=clamp(pixelRatio*size*400./max(3.,depth),1.,mix(20.,108.,kind));
  }
`;
const grainFragment=`
  uniform float night;
  varying float opacity;
  varying float salt;
  varying float kind;
  varying vec2 screenWind;
  ${noise}
  void main(){
    vec2 center=gl_PointCoord-.5;
    center.y=-center.y;
    vec2 p=vec2(dot(center,screenWind),dot(center,vec2(-screenWind.y,screenWind.x)));
    float grain=1.-smoothstep(.04,.96,length(p*vec2(2.02,7.2)));
    float haze=(1.-smoothstep(.17,1.,length(p*vec2(2.15,3.8))+.33*band(p*6.)));
    float alpha=opacity*mix(grain*.82,haze*.24,kind);
    if(alpha<.006)discard;
    vec3 shade=mix(vec3(.52,.25,.082),vec3(.87,.78,.61),salt);
    shade=mix(shade,vec3(.23,.13,.071),night*.78);
    gl_FragColor=vec4(shade,alpha);
    #include <colorspace_fragment>
  }
`;

const aerialVertex=`
  uniform vec2 wind;
  uniform float front;
  uniform float curtain;
  varying vec3 worldPoint;
  void main(){
    vec2 side=vec2(-wind.y,wind.x);
    vec2 xz=wind*front+side*(position.x*6500.);
    worldPoint=mix((modelMatrix*vec4(position,1.)).xyz,vec3(xz.x,position.y+103.,xz.y),curtain);
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
  }
`;
const aerialFragment=`
  uniform vec2 wind;
  uniform vec2 citySize;
  uniform float front;
  uniform float strength;
  uniform float elapsed;
  uniform float aerial;
  uniform float night;
  uniform float curtain;
  varying vec3 worldPoint;
  ${noise}
  void main(){
    vec2 side=vec2(-wind.y,wind.x);
    vec2 p=vec2(dot(worldPoint.xz,wind),dot(worldPoint.xz,side));
    float margin=1.-max(smoothstep(citySize.x-65.,citySize.x+170.,abs(worldPoint.x)),smoothstep(citySize.y-65.,citySize.y+170.,abs(worldPoint.z)));
    float billow=band(vec2(p.x*.006-elapsed*.16,p.y*.011));
    float streak=band(vec2(p.x*.009-elapsed*.22,p.y*.045));
    float lead=front-p.x+(band(vec2(p.y*.017,elapsed*.53))-.5)*150.;
    float cover=smoothstep(-80.,200.,lead);
    float edge=exp(-abs(lead)*.009);
    float height=1.-smoothstep(2.,130.+billow*101.,worldPoint.y);
    float alpha=mix(aerial*margin*cover*(.37+.24*billow+.13*streak+.10*edge),margin*height*edge*(.15+.70*billow),curtain)*strength;
    if(alpha<.009)discard;
    vec3 shade=mix(vec3(.48,.24,.081),vec3(.78,.65,.47),.22+.75*streak);
    shade=mix(shade,vec3(.19,.102,.052),night*.75);
    gl_FragColor=vec4(shade,alpha);
    #include <colorspace_fragment>
  }
`;

export default function CityStorm({weather,paused,night}:{weather:CityWeather;paused:boolean;night:number}){
  const scene=useThree(state=>state.scene);
  const layers=useRef<(ShaderMaterial|null)[]>([]);
  const fog=useMemo(()=>new FogExp2("#bc9872",.006),[]);
  const geometry=useMemo(()=>{
    const rng=random(25147),points=new BufferGeometry();
    points.setAttribute("position",new Float32BufferAttribute(Array.from({length:airborneCount*3},rng),3));
    return points;
  },[]);
  const uniforms=useMemo(()=>({
    eye:{value:new Vector3()},wind:{value:new Vector2()},elapsed:{value:0},gust:{value:0},front:{value:0},strength:{value:0},
    pixelRatio:{value:1},night:{value:0},aerial:{value:0},citySize:{value:new Vector2(CITY_WIDTH/2,CITY_DEPTH/2)},
  }),[]);
  const groundUniforms=useMemo(()=>({...uniforms,curtain:{value:0}}),[uniforms]);
  const frontUniforms=useMemo(()=>({...uniforms,curtain:{value:1}}),[uniforms]);
  const palette=useMemo(()=>({clear:new Color(),dust:new Color(),day:new Color("#b4c8c9"),dark:new Color("#19233e"),sepia:new Color("#a3662f"),chalk:new Color("#c4a27b"),dustNight:new Color("#563421")}),[]);
  useEffect(()=>{
    const original=scene.fog;scene.fog=fog;
    return ()=>{scene.fog=original;};
  },[fog,scene]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);

  useFrame(({camera,gl},dt)=>{
    const {x,y,z}=camera.position;
    const aerial=smooth(65,480,y),local=stormAt(weather,x,z);
    const intensity=local*(1-aerial);
    palette.clear.copy(palette.day).lerp(palette.dark,night);
    palette.dust.copy(palette.chalk).lerp(palette.sepia,local*.89).lerp(palette.dustNight,night*.82);
    fog.color.copy(palette.clear).lerp(palette.dust,smooth(.025,.60,intensity));
    const visibility=stormVisibility(intensity)/WORLD_METERS_PER_UNIT;
    fog.density=(.00023+1.22/visibility)*(1-aerial);
    if(!paused)uniforms.elapsed.value+=Math.min(dt,.065);
    uniforms.eye.value.copy(camera.position);
    uniforms.wind.value.set(weather.wind.x,weather.wind.z);
    uniforms.gust.value=weather.speed;
    uniforms.front.value=weather.front;
    uniforms.strength.value=weather.strength;
    uniforms.night.value=night;
    uniforms.aerial.value=aerial;
    uniforms.pixelRatio.value=gl.getPixelRatio();
    // React Three Fiber copies scalar uniforms when attaching a material.
    for(const material of layers.current)if(material){
      const values=material.uniforms;
      for(const name of ["elapsed","gust","front","strength","night","aerial","pixelRatio"] as const){
        if(values[name])values[name].value=uniforms[name].value;
      }
    }
    const close=y<105;
    geometry.setDrawRange(0,close?(gl.getPixelRatio()>1.1?airborneCount:Math.round(airborneCount*.61)):0);
  });

  return weather.strength>.008?<>
    <mesh renderOrder={6} frustumCulled={false} rotation-x={-Math.PI/2} position-y={14}>
      <planeGeometry args={[CITY_WIDTH+360,CITY_DEPTH+360]}/>
      <shaderMaterial ref={node=>{layers.current[0]=node;}} vertexShader={aerialVertex} fragmentShader={aerialFragment} uniforms={groundUniforms} transparent depthWrite={false} toneMapped={false}/>
    </mesh>
    <mesh renderOrder={4} frustumCulled={false}>
      <planeGeometry args={[1,206]}/>
      <shaderMaterial ref={node=>{layers.current[1]=node;}} vertexShader={aerialVertex} fragmentShader={aerialFragment} uniforms={frontUniforms} side={DoubleSide} forceSinglePass transparent depthWrite={false} toneMapped={false}/>
    </mesh>
    <points geometry={geometry} frustumCulled={false} renderOrder={8}>
      <shaderMaterial ref={node=>{layers.current[2]=node;}} vertexShader={grainVertex} fragmentShader={grainFragment} uniforms={uniforms} transparent depthWrite={false} toneMapped={false}/>
    </points>
  </>:null;
}
