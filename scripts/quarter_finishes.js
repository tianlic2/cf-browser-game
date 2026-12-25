import * as T from 'three';
import {packedDetail} from './ruins_finish.js?v=palace-3';

// The survey is in X, Z, elevation order. Build a single trilinear sampler
// for the coarse sky field and one-bounce lighting. Static scene only.
export function streetLight(bytes,sun){
  const view=new DataView(bytes.buffer,bytes.byteOffset,12);
  const [w,h,d,...axis]=Array.from({length:6},(_,i)=>view.getInt16(i*2,true));
  const n=w*h*d;
  if(w<=0||h<=0||d<=0||bytes.length!==12+4*n||axis.some((a,i)=>a!==sun[i]))
    throw Error('街区光照数据与场景不匹配');
  const values=new Uint8Array(n*4);
  for(let c=0;c<4;c++){
    const block=bytes.subarray(12+c*n,12+(c+1)*n);
    for(let i=0;i<n;i++)values[i*4+c]=Math.round(block[i]*255/63);
  }
  const volume=new T.Data3DTexture(values,w,h,d);
  volume.format=T.RGBAFormat;volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.needsUpdate=true;
  return volume;
}

const surface=`
  vec2 wallUV=abs(streetN.z)>.68?vec2(streetP.x,streetP.y):vec2(-streetP.z,streetP.y);
  vec2 planeUV=abs(streetN.y)>.68?streetP.xz:wallUV;
  vec4 grit=texture2D(wear,planeUV*.202);
  vec4 seep=texture2D(wear,planeUV*.067+vec2(.17,.62));
  float joint=shadeUV.x>0.?texture2D(shadowChart,shadeUV).r:1.;
  float crease=1.-joint;
  vec3 V=normalize(cameraPosition-streetP);
  vec3 receiver=streetP+streetN*.43;
  vec4 field=texture(air,(receiver.xzy+vec3(68.,68.,5.))/vec3(136.,136.,24.));
  float aperture=clamp(field.r+dot(streetN.xz,field.ba-.5)*.88,0.,1.);
  float sky=smoothstep(.025,.96,aperture);
  float bounce=field.g;
  #ifdef COBBLES
    // The flagstone roughness scan resolves the recessed sand joints.
    // Use it as a relief proxy only at walking distance and offset all
    // three maps together. Gradually remove parallax at grazing angles.
    vec2 slope=vec2(V.x,-V.z)/max(.32,abs(V.y));
    float relief=(1.-smoothstep(4.,13.,length(vViewPosition)))*smoothstep(.075,.27,abs(V.y));
    #ifdef STREET_DETAIL
      float depth=smoothstep(.55,.79,texture2D(normalMap,vMapUv).a);
    #else
      float depth=smoothstep(.55,.79,texture2D(roughnessMap,vMapUv).g);
    #endif
    vec2 stoneUV=vMapUv-.0039*relief*slope*depth;
  #endif
  #include <map_fragment>
  #if defined(WHITEWASH) || defined(RENDER) || defined(MORTAR)
    float damp=smoothstep(.17,.62,crease*.7+.42*seep.g+.34*(grit.g-.5))*
      (1.-smoothstep(.08,1.16,wallSpan.x+.27*(grit.r-.45)));
    float run=smoothstep(.48,.83,grit.b*.58+seep.b*.25+grit.r*.17)*
      max(1.-smoothstep(.12,2.3,wallSpan.y),smoothstep(.04,.4,crease));
    float bloom=smoothstep(.46,.72,.62*seep.g+.38*grit.r);
  #endif
  #ifdef WHITEWASH
    // A patch of lost render exposes the same running bond used in the plinth.
    // Weight the failure by the surveyed foot of each wall, cap and recesses.
    vec2 bondUV=wallUV/3.12;
    vec3 brick=texture2D(bond,bondUV).rgb;
    // Blend two scales of the same plaster scan to break up the repeat.
    // Mix normals with the same weight so repairs do not move under light.
    vec2 patchUV=vMapUv*1.314+vec2(.357,.172);
    float repairWeight=smoothstep(.315,.68,.68*seep.g+.32*grit.g);
    vec3 lime=diffuse*mix(sampledDiffuseColor.rgb,texture2D(map,patchUV).rgb,repairWeight);
    float chips=.24*grit.r+.36*grit.g+.33*seep.g+.07*grit.a;
    float spall=smoothstep(.704,.783,chips+.182*damp+.075*crease+.045*run-.1*abs(streetN.y));
    vec3 plaster=lime*vec3(1.55,1.71,1.80)+vec3(.056,.052,.044);
    plaster=mix(plaster,vec3(.55,.53,.468)*(.69+.62*grit.r),.105+.26*bloom);
    plaster*=1.15-.25*run-.24*damp;
    vec3 exposed=brick*vec3(1.38,1.39,1.3)+vec3(.07,.055,.036);
    diffuseColor.rgb=mix(plaster,exposed,spall*.92);
    diffuseColor.rgb*=1.-.54*spall*(1.-spall);
  #endif
  #ifdef RENDER
    diffuseColor.rgb*=vec3(1.04,1.06,1.11)*(1.05-.23*damp-.23*run);
    diffuseColor.rgb+=vec3(.044,.041,.033)*bloom;
  #endif
  #ifdef ASHLAR
    // Coursed retaining walls only. Door frames, caps, horizontal steps
    // and the small cast concrete trim keep their continuous surfaces.
    vec2 bevel=vec2(0.);
    float aa=max(.001,min(.04,.55*max(fwidth(wallUV.x),fwidth(wallUV.y))));
    if(shadeUV.x>0. && abs(streetN.y)<.1 && wallSpan.x+wallSpan.y>.84){
      vec2 stone=vec2(wallUV.x,wallSpan.x);
      float row=floor(stone.y/.437);
      float lengthM=1.035+.125*sin(row*4.8);
      vec2 size=vec2(lengthM,.437);
      vec2 block=stone/size+vec2(.485*row,0.);
      vec2 side=.5-fract(block);
      vec2 dist=(.5-abs(side))*size;
      float edge=min(dist.x,dist.y)+.011*(grit.r-.5);
      float bed=1.-smoothstep(.002-aa,.006+aa,edge);
      float lip=1.-smoothstep(.007-aa,.019+aa,edge);
      float fade=1.-smoothstep(.013,.042,aa);
      vec2 cell=floor(block);
      float variation=fract(52.982*fract(.06711*cell.x+.005837*cell.y));
      diffuseColor.rgb*=.79+.34*variation;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.081,.078,.063)*(.36+grit.r),fade*bed*.76);
      bevel=-sign(side)*step(dist,dist.yx)*lip*(1.-bed)*fade*.41;
    }
  #endif
  #ifdef MORTAR
    vec3 brick=diffuseColor.rgb;
    float chalk=smoothstep(.11,.28,brick.g)*.39+.11+.28*bloom;
    diffuseColor.rgb=mix(brick*vec3(1.06,1.27,1.44),vec3(.314,.233,.16)*(.46+grit.r),chalk)
      *(1.12-.21*run-.25*damp);
  #endif
  #ifdef PANES
    float rim=0.;
    if(shadeUV.x<0. && shadeUV.y<.01){
      // Keep irregular remnants along the glazing rebate only.
      vec2 p=abs(wallSpan-.5);
      float tooth=fract(dot(floor(streetP*3.),vec3(.153,.731,.497)));
      float jag=.072*abs(fract(dot(wallSpan,vec2(6.2,4.3))+tooth)-.5);
      float edge=max(p.x,p.y)-.468+jag+.085*p.x*p.y;
      if(edge<0.)discard;
      rim=1.-smoothstep(0.,.011,edge);
    }
    // Each pane sees a narrow bright sky over a much darker opposite roof.
    vec3 ray=reflect(-V,streetN);
    float lintel=.02+.19*(1.-sky)+.045*(seep.g-.5);
    float horizon=smoothstep(lintel-.055,lintel+.045,ray.y);
    float wash=.45+.43*grit.b+.2*seep.r;
    diffuseColor.rgb=mix(vec3(.044,.079,.096),vec3(.172,.255,.317),horizon)*wash;
    if(shadeUV.x<0.)diffuseColor.rgb*=max(.88,shadeUV.y);
    diffuseColor.rgb+=rim*vec3(.51,.65,.69);
  #endif
  #ifdef BEAMS
    float drying=smoothstep(.18,.72,.43*grit.g+.27*grit.r+.30*seep.g);
    diffuseColor.rgb=diffuseColor.rgb*vec3(1.07,1.27,1.57)+vec3(.056,.042,.029)*drying;
  #endif
  #ifdef CARGO
    float grain=texture2D(wear,vec2(vMapUv.x*1.75,vMapUv.y*.27)).b;
    float dry=smoothstep(.35,.77,grit.r*.28+seep.g*.43+grain*.29);
    diffuseColor.rgb*=vec3(1.41,1.375,1.255)*(.81+.34*grain);
    diffuseColor.rgb+=vec3(.043,.043,.038)*dry;
  #endif
  #ifdef METAL_TRIM
    float oxide=smoothstep(.59,.78,.34*grit.r+.42*grit.g+.24*seep.r);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.128,.058,.028),oxide*.55);
    diffuseColor.rgb*=.78+.45*grit.r;
  #endif
  #ifdef PAVEMENT
    float channel=clamp(.62*seep.g+.25*grit.g+.13*grit.r+.32*crease,0.,1.);
    float moisture=smoothstep(.48,.712,channel);
    diffuseColor.rgb*=mix(vec3(.89,.925,.94),vec3(.455,.49,.532),moisture);
    float silt=smoothstep(.55,.812,.39*seep.g+.61*grit.g+.25*crease);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.165,.13,.096)*(.34+grit.r),.34*silt);
  #endif
  diffuseColor.rgb*=.705+.403*grit.r+.206*seep.g;
`;

const roughness=`
  #include <roughnessmap_fragment>
  #ifdef COBBLES
    float sand=smoothstep(.6,.755,texelRoughness.g);
    diffuseColor.rgb*=1.-.16*sand;
    roughnessFactor=clamp(.261+.68*texelRoughness.g-.231*moisture+.135*sand,.314,.925);
  #elif defined(PAVEMENT)
    roughnessFactor=clamp(.26+.6*roughnessFactor-.27*moisture,.36,.89);
  #elif defined(CARGO)
    roughnessFactor=clamp(roughnessFactor+.052+.15*dry+.17*(grain-.5),.41,.82);
  #elif defined(METAL_TRIM)
    roughnessFactor=clamp(roughnessFactor+.29*oxide+.18*(grit.r-.57),.32,.88);
  #elif defined(PANES)
    roughnessFactor=.215+.18*grit.r;
  #endif
`;
const response=`
  #include <aomap_fragment>
  // Light returned by sunlit neighbours is warmer than exposed sky. The
  // near contact term remains independent of the long-range sky signal.
  vec3 ambient=mix(vec3(.475,.56,.69),vec3(1.025,1.05,1.105),sqrt(sky));
  vec3 secondary=vec3(.321,.202,.112)*bounce*(1.-.50*sky);
  reflectedLight.indirectDiffuse=(reflectedLight.indirectDiffuse*ambient+diffuseColor.rgb*secondary)*joint;
  reflectedLight.indirectSpecular*=(.295+.795*sqrt(sky))*joint;
  reflectedLight.directDiffuse*=1.-.155*crease;
  reflectedLight.directSpecular*=joint;
  #ifdef PAVEMENT
    // Broken, broad grazing reflection, attenuated under the arcades.
    reflectedLight.directSpecular*=.71;
    float graze=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    reflectedLight.indirectSpecular+=vec3(.209,.287,.39)*moisture*graze*graze*sky*joint*(1.-roughnessFactor);
  #endif
`;

export function districtShader(contact,light,grain,masonry){
  return function apply(s){
    Object.assign(s.uniforms,{shadowChart:{value:contact},air:{value:light},wear:{value:grain},
      bond:{value:masonry.map},bondNormal:{value:masonry.normalMap}});
    const shared='varying vec2 shadeUV,wallSpan; varying vec3 streetP,streetN;\n';
    s.vertexShader=shared+'attribute vec2 contactUV,reveal;\n'+s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       #if defined(PANES) && defined(USE_INSTANCING)
         shadeUV=vec2(-1.,instanceColor.r);
         wallSpan=uv;
         streetP=(instanceMatrix*vec4(position,1.)).xyz;
         streetN=normalize(mat3(instanceMatrix)*normal);
       #else
         shadeUV=contactUV;wallSpan=reveal;streetP=position;streetN=normal;
       #endif`);
    const align=(chunk,uv)=>s.defines.COBBLES?chunk.replaceAll(uv,'stoneUV'):chunk;
    // The initial relief lookup is unshifted. The colour, normal and
    // roughness then use the same displaced flagstone coordinate.
    const packed=s.defines.STREET_DETAIL;
    const lookup=packed?align(packedDetail.roughness,'vNormalMapUv'):
      align(T.ShaderChunk.roughnessmap_fragment,'vRoughnessMapUv');
    const finish=packed?roughness.replaceAll('texelRoughness.g','estateGrain.a'):roughness;
    let normal=packed?packedDetail.normal:align(T.ShaderChunk.normal_fragment_maps,'vNormalMapUv');
    if(s.defines.WHITEWASH)normal=normal.replace('mapN.xy *= normalScale;',`
      mapN=mix(mapN,texture2D(normalMap,patchUV).xyz*2.-1.,repairWeight);
      mapN=mix(mapN,texture2D(bondNormal,bondUV).xyz*2.-1.,spall);
      mapN.xy*=normalScale*(1.+.43*spall);`);
    if(s.defines.ASHLAR)normal=normal.replace('mapN.xy *= normalScale;', 'mapN.xy=mapN.xy*normalScale+bevel;');
    s.fragmentShader=shared+'uniform sampler2D shadowChart,wear,bond,bondNormal;uniform highp sampler3D air;\n'+s.fragmentShader
      .replace('#include <map_fragment>',surface.replace('#include <map_fragment>',align(T.ShaderChunk.map_fragment,'vMapUv')))
      .replace('#include <roughnessmap_fragment>',finish.replace('#include <roughnessmap_fragment>',lookup))
      .replace('#include <normal_fragment_maps>',normal)
      .replace('#include <aomap_fragment>',response);
  };
}
