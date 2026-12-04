import type { MeshStandardMaterial } from "three";

const worldPosition=`
  varying vec3 surfacePoint;
  varying vec3 localPoint;
`;
const surfaceVertex=`
  localPoint = position;
  vec4 surfaceVertex = vec4(position, 1.);
  #ifdef USE_INSTANCING
    surfaceVertex = instanceMatrix * surfaceVertex;
  #endif
  surfacePoint = (modelMatrix * surfaceVertex).xyz;
`;
const grain=`
  float grainHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float surfaceNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grainHash(cell), grainHash(cell + vec2(1.,0.)),f.x),
               mix(grainHash(cell + vec2(0.,1.)),grainHash(cell+1.),f.x), f.y);
  }
  float filteredNoise(vec2 p) {
    return (surfaceNoise(p) - .5) * (1. - smoothstep(.16, .90, length(fwidth(p))));
  }
  float seam(vec2 coord, float width) {
    vec2 aa = min(fwidth(coord), vec2(.22));
    vec2 edge = abs(fract(coord) - .5);
    vec2 cut = smoothstep(vec2(.5-width)-aa, vec2(.5-width)+aa+.001,edge);
    return max(cut.x,cut.y)*(1.-smoothstep(.17,.42,max(aa.x,aa.y)));
  }
  vec3 surfaceNormal(vec3 viewPoint, vec3 base, float height) {
    vec3 dx=dFdx(viewPoint),dy=dFdy(viewPoint);
    vec3 x=cross(dy,base),y=cross(base,dx);
    float det=dot(dx,x);
    if(abs(det)<.00000001) return base;
    vec3 slope=(dFdx(height)*x+dFdy(height)*y)/det;
    return normalize(base-slope*min(1.,.28/max(.001,length(slope))));
  }
`;

export type SurfaceStyle="terrain"|"streets"|"track"|"sleepers"|"timber"|"rail"|"grass"|"water"|"paving"|"stone"|"brick"|"roof"|"bark"|"leaf"|"soil"|"metal"|"glass"|"rubber"|"fabric"|"aral"|"model-ground";
const surfaceDetail=`
      vec2 at = surfacePoint.xz;
      float cameraRange = length(cameraPosition - surfacePoint);
      float detail = 1. - smoothstep(25., 145., cameraRange);
      float broad = surfaceNoise(at * .59) - .5;
      float grit = filteredNoise(at * 24.);
      float relief = 0.;
      float roughShift = 0.;
    `;
const finishes:Record<SurfaceStyle,string>={
      terrain:`
        float localColor = 1. - smoothstep(80., 420., cameraRange);
        vec3 loam = mix(vec3(.255,.200,.137),vec3(.327,.278,.187),surfaceNoise(at*.07));
        vec3 earth = mix(loam, vec3(.193,.218,.115), smoothstep(.32,.70,surfaceNoise(at*.19))*.55);
        diffuseColor.rgb = mix(diffuseColor.rgb,earth,localColor*.90);
        float gravel = filteredNoise(at*9.);
        diffuseColor.rgb *= 1. + (broad*.21 + gravel*.23 + grit*.29) * detail;
        relief = (gravel*.019+grit*.009)*detail;
      `,
      "model-ground":`
        float damp = .58 + diffuseColor.r*.8;
        diffuseColor.rgb *= 1. + (broad*.075 + grit*.29)*detail*damp;
        relief = grit*.008*detail;
      `,
      streets:`
        float aggregate = filteredNoise(at*11.);
        float faded = surfaceNoise(at*.34 + vec2(19.,3.));
        diffuseColor.rgb *= .95 + faded*.09 + (aggregate*.28 + grit*.43)*detail;
        relief = (aggregate*.014 + grit*.009)*detail;
        roughShift = aggregate*.11*detail;
      `,
      track:`
        float ballast = filteredNoise(at*14.);
        diffuseColor.rgb *= .96 + (ballast*.55+grit*.44)*detail + broad*.13;
        relief = ballast*.021*detail;
      `,
      sleepers:`
        float ballast=filteredNoise(at*14.);
        float tie = railCoord.x / .205;
        float aa = min(fwidth(tie),.22)+.004;
        float plank = (1.-smoothstep(.223-aa,.223+aa,abs(fract(tie)-.5)));
        float edge = abs(railCoord.y);
        plank *= (1.-smoothstep(.363,.383,edge))*(1.-smoothstep(.19,.55,fwidth(tie)));
        float woodGrain=filteredNoise(vec2(railCoord.y*12.,railCoord.x*55.));
        vec3 timber=vec3(.107,.067,.047)*(.87+.25*grainHash(vec2(floor(tie),7.))+woodGrain*.43);
        diffuseColor.rgb = mix(diffuseColor.rgb*(.97+(ballast*.51+grit*.43)*detail),timber,plank*.91);
        relief = (ballast*.021*(1.-plank)+plank*(.016+.009*woodGrain))*detail;
      `,
      timber:`
        vec2 woodUV=vec2(surfacePoint.x+surfacePoint.z*.61,surfacePoint.y+surfacePoint.z*.42);
        float fiber=filteredNoise(woodUV*vec2(57.,3.8));
        float knots=surfaceNoise(woodUV*vec2(7.4,1.8));
        diffuseColor.rgb *= .77 + knots*.46 + fiber*.37*detail;
        relief = (fiber*.009+knots*.012)*detail;
      `,
      rail:`
        float wear=surfaceNoise(at*13.);
        diffuseColor.rgb *= .93+wear*.13;
        roughShift=(wear-.52)*.20;
      `,
      grass:`
        float blades = filteredNoise(at * vec2(29.,12.));
        float clumps = filteredNoise(at*5.8);
        diffuseColor.rgb *= 1. + broad*.20 + (clumps*.31 + blades*.43) * detail;
        diffuseColor.rgb += vec3(.032,.015,.001)*smoothstep(.60,.83,surfaceNoise(at*1.6));
        relief = (clumps*.039+blades*.012)*detail;
      `,
      water:`
        vec2 waveUV = vec2(dot(at,vec2(.72,.69)),dot(at,vec2(-.69,.72)));
        float wave = sin(waveUV.x*3.3 + sin(waveUV.y*1.10)*1.8 + surfaceNoise(at*1.19)*1.8);
        float ripple = wave * (.46+surfaceNoise(waveUV*vec2(1.,3.4))*.49);
        float wetDetail = 1.-smoothstep(.07,.62,length(fwidth(waveUV*3.3)));
        diffuseColor.rgb *= .89 + surfaceNoise(at*.075)*.23 + ripple*.14*wetDetail;
        diffuseColor.rgb += vec3(.024,.062,.062)*pow(max(0.,ripple),5.)*wetDetail;
        relief = ripple*.029*wetDetail;
        roughShift = -.11*pow(max(0.,ripple),3.)*wetDetail;
      `,
      paving:`
        vec2 tileUV = at * vec2(2.4,3.2);
        tileUV.x += .5 * mod(floor(tileUV.y),2.);
        float joint = seam(tileUV,.035)*detail;
        diffuseColor.rgb *= .92 + grainHash(floor(tileUV))*.18 - joint*.31 + grit*.25*detail;
        relief = (grit*.011-joint*.024)*detail;
      `,
      stone:`
        vec2 plane = abs(dFdx(surfacePoint.x))+abs(dFdy(surfacePoint.x)) > abs(dFdx(surfacePoint.z))+abs(dFdy(surfacePoint.z)) ? surfacePoint.xy : surfacePoint.zy;
        float powder = filteredNoise(plane*26.);
        float pores = filteredNoise(plane*8.2);
        diffuseColor.rgb *= .96 + surfaceNoise(plane*.83)*.09 + (powder*.22+pores*.18)*detail;
        relief = (pores*.016+powder*.008)*detail;
      `,
      brick:`
        vec2 wallUV = (abs(dFdx(surfacePoint.x))+abs(dFdy(surfacePoint.x)) > abs(dFdx(surfacePoint.z))+abs(dFdy(surfacePoint.z)) ? surfacePoint.xy : surfacePoint.zy) * vec2(9.0,19.5);
        wallUV.x += .5*mod(floor(wallUV.y),2.);
        float mortar = seam(wallUV,.062)*detail;
        float tone=grainHash(floor(wallUV));
        diffuseColor.rgb *= .80 + tone*.31 + filteredNoise(wallUV*4.)*.20*detail;
        diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*.51+vec3(.115,.109,.092),mortar*.75);
        relief = -.015*mortar + filteredNoise(wallUV*4.)*.006*detail;
      `,
      roof:`
        vec2 roofUV = at*vec2(5.8,3.6);
        float rib = pow(.5+.5*cos(roofUV.x*6.283),8.)*(1.-smoothstep(.15,.6,fwidth(roofUV.x)));
        float patina=surfaceNoise(at*.88);
        diffuseColor.rgb *= .88 + patina*.18 - rib*.19*detail + grit*.15*detail;
        relief = rib*.015*detail;
        roughShift = patina*.13-.04;
      `,
      bark:`
        float angle = atan(localPoint.z,localPoint.x);
        vec2 barkUV = vec2(angle*4.0, surfacePoint.y*3.3);
        float furrow = surfaceNoise(barkUV+vec2(surfaceNoise(barkUV*.24)*1.7,0.));
        float ridge = filteredNoise(barkUV*vec2(2.8,.67));
        float barkDetail = 1.-smoothstep(9.,65.,cameraRange);
        diffuseColor.rgb *= .79 + furrow*.39 + ridge*.40*barkDetail;
        relief = (furrow*.021 + ridge*.009)*barkDetail;
      `,
      leaf:`
        vec2 leafUV=surfacePoint.xz+surfacePoint.y*vec2(.61,.83);
        float canopy = surfaceNoise(leafUV*3.8);
        float flecks = filteredNoise(leafUV*37.);
        float stipple = (.50-abs(filteredNoise(leafUV*14.)))*2.;
        float tip = mix(.87,1.08,smoothstep(-.48,.54,localPoint.y));
        diffuseColor.rgb *= tip*(.83 + canopy*.33 + (flecks*.52-stipple*.12)*detail);
        diffuseColor.rgb += diffuseColor.rgb*vec3(.22,.16,-.08)*smoothstep(.68,.90,canopy);
        relief = (flecks*.018 + canopy*.029)*detail;
        roughShift = canopy*.17-.086;
      `,
      soil:`
        float pebbles = filteredNoise(at*14.);
        diffuseColor.rgb *= .86 + broad*.25 + (pebbles*.67+grit*.34)*detail;
        relief = (pebbles*.028+grit*.014)*detail;
      `,
      metal:`
        float brush = filteredNoise(vec2(localPoint.x*93.+localPoint.z*61.,localPoint.y*4.));
        float patina = surfaceNoise(surfacePoint.xz*2.5 + surfacePoint.y*.28);
        diffuseColor.rgb *= .92 + patina*.16 + brush*.26*detail;
        roughShift = (patina-.50)*.21;
        relief = brush*.005*detail;
      `,
      glass:`
        vec3 toward = normalize(cameraPosition - surfacePoint);
        float skyBand = clamp(.62-localPoint.y*.36+toward.y*.35,0.,1.);
        diffuseColor.rgb = mix(diffuseColor.rgb*.59,diffuseColor.rgb*1.12+vec3(.040,.067,.077),skyBand*.81);
        roughShift = -.07*skyBand;
      `,
      rubber:`
        float angle=atan(localPoint.y,localPoint.x);
        float grooves=seam(vec2(angle*6.,localPoint.z*46.),.06)*detail;
        diffuseColor.rgb *= 1.+grit*.23-grooves*.36;
        relief=-.006*grooves;
      `,
      fabric:`
        float cloth=(1.-smoothstep(1.38,1.59,localPoint.y))*smoothstep(.075,.15,localPoint.y);
        cloth *= 1.-smoothstep(.30,.52,abs(localPoint.x))*smoothstep(.94,1.19,localPoint.y);
        vec2 threads=vec2(length(localPoint.xz),localPoint.y-localPoint.z*.27)*690.;
        float weave=filteredNoise(threads)*cloth;
        diffuseColor.rgb *= 1.+weave*.37;
        roughShift=.095*cloth;
        relief=weave*.004;
      `,
      aral:`
        float flooded=smoothstep(.24,.48,diffuseColor.b/(diffuseColor.r+.055)-.47)*smoothstep(.02,.18,diffuseColor.g);
        vec2 wind=vec2(dot(at,vec2(.91,.40)),dot(at,vec2(-.40,.91)));
        float wave=sin(wind.x*3.3+sin(wind.y*.45)*1.5)*sin(wind.y*1.1);
        float foam=pow(max(0.,wave),12.)*(1.-smoothstep(.09,.57,length(fwidth(wind*3.3))));
        float salt=filteredNoise(at*3.7)+.45*filteredNoise(at*14.);
        diffuseColor.rgb *= mix(1.+broad*.15+salt*.37,1.+wave*.07,flooded);
        diffuseColor.rgb += vec3(.014,.032,.035)*foam*flooded;
        relief = mix(salt*.031,wave*.021,flooded)*detail;
        roughShift = -.38*flooded;
      `,
};

export function surfaceMaterial(material:MeshStandardMaterial,style:SurfaceStyle) {
  material.customProgramCacheKey=()=>`city-surface-${style}`;
  material.onBeforeCompile=shader=>{
    const trackVarying=style==="sleepers"?"varying vec2 railCoord;":"";
    const trackVertex=style==="sleepers"?"attribute vec2 trackUV;":"";
    const trackAssign=style==="sleepers"?"railCoord = trackUV;":"";
    shader.vertexShader=shader.vertexShader.replace("#include <common>",`#include <common>\n${worldPosition}\n${trackVarying}\n${trackVertex}`)
      .replace("#include <begin_vertex>",`#include <begin_vertex>\n${surfaceVertex}\n${trackAssign}`);
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>",`#include <common>\n${worldPosition}\n${grain}\n${trackVarying}`)
      .replace("#include <color_fragment>",`#include <color_fragment>\n${surfaceDetail}\n${finishes[style]}`)
      .replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + roughShift,.12,1.);")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\nnormal = surfaceNormal(-vViewPosition,normal,relief);");
  };
}

export function facadeMaterial(material:MeshStandardMaterial,night={value:0}){
  material.customProgramCacheKey=()=>"city-facade";
  material.onBeforeCompile=shader=>{
    shader.uniforms.cityNight=night;
    shader.vertexShader=shader.vertexShader.replace("#include <common>",`#include <common>
      attribute vec3 facadeUV;
      varying vec3 facadeCoord;
      ${worldPosition}
    `).replace("#include <begin_vertex>",`#include <begin_vertex>
      facadeCoord = facadeUV;
      ${surfaceVertex}
    `);
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>",`#include <common>
      varying vec3 facadeCoord;
      uniform float cityNight;
      ${worldPosition}
      ${grain}
    `).replace("#include <color_fragment>",`#include <color_fragment>
      float distanceToFace = length(cameraPosition - surfacePoint);
      float detail = 1. - smoothstep(64., 200., distanceToFace);
      vec2 cell = abs(fract(facadeCoord.xy) - .5);
      vec2 aa = clamp(fwidth(facadeCoord.xy), .006, .22);
      vec2 border = 1. - smoothstep(vec2(.34,.31)-aa,vec2(.34,.31)+aa,cell);
      vec2 pane = 1. - smoothstep(vec2(.29,.26)-aa,vec2(.29,.26)+aa,cell);
      float hasWindows = step(1.5,facadeCoord.z);
      float frame = border.x * border.y * detail * hasWindows;
      float window = pane.x * pane.y * detail * hasWindows;
      float variation = grainHash(floor(facadeCoord.xy) + floor(surfacePoint.xz*.012) * 19.);
      float foundation = mix(.72,1.,smoothstep(.02,.66,surfacePoint.y));
      float wallMask = min(1.,facadeCoord.z);
      float brickMask = step(1.5,facadeCoord.z)*(1.-step(2.5,facadeCoord.z));
      vec2 brickUV = facadeCoord.xy * vec2(9.,18.);
      brickUV.x += .5*mod(floor(brickUV.y),2.);
      float mortar = seam(brickUV,.065)*brickMask*detail;
      float brickShade = mix(1.,.83+grainHash(floor(brickUV))*.36,brickMask*detail);
      float cladding = .94 + surfaceNoise(surfacePoint.xz*.7+surfacePoint.y*.42)*.13;
      float roofRidge = pow(.5+.5*cos((surfacePoint.x+surfacePoint.z*.34)*24.),9.);
      roofRidge *= (1.-smoothstep(.07,.38,fwidth(surfacePoint.x+surfacePoint.z*.34))) * (1.-wallMask) * detail;
      float weather = mix(1.,.89+surfaceNoise(surfacePoint.xz*.82)*.24,1.-wallMask);
      float fine = filteredNoise(surfacePoint.xz*16.+surfacePoint.y*vec2(21.,12.))*detail;
      float relief = (fine*.014+roofRidge*.041-mortar*.022)*(1.-window);
      diffuseColor.rgb *= mix(1.,foundation,wallMask)*cladding*brickShade*weather*(1.+fine*.30-roofRidge*.18);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*.51+vec3(.112,.105,.089),mortar*.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.42 + vec3(.07,.081,.077),frame*.92);
      vec3 glass = mix(vec3(.035,.080,.105),vec3(.14,.24,.27), variation);
      glass = mix(glass,vec3(.40,.33,.19),step(.94,variation)*.66);
      float mullion=1.-smoothstep(.014,.028+aa.x,cell.x);
      glass *= (.62 + (1.-cell.y)*.32) * (1.-mullion*.49);
      diffuseColor.rgb = mix(diffuseColor.rgb, glass, window*.95);
    `).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
      float litWindow=step(.72,variation)*pane.x*pane.y*hasWindows*(1.-smoothstep(130.,580.,distanceToFace));
      totalEmissiveRadiance += mix(vec3(1.0,.48,.12),vec3(1.,.75,.42),variation)*cityNight*litWindow*(.44+.72*(1.-cell.y))*(1.-mullion*.52);
    `).replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,.26,window*.81);")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\nnormal = surfaceNormal(-vViewPosition,normal,relief);");
  };
}
