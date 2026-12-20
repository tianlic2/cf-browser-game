import * as T from 'three';
import {engraving, proportions} from './engraving.js';

// Body, recessed lacquer, raised metal, diamond cut, cabochon and its light.
// Specify these in sRGB. All mixing and the specular lobe are in linear space.
const palette={
  imperial:[0xe0962e,0x170f0e,0xffb434,0xffecb0,0xb42c12,0xffb32b],
  eclipse: [0x32264e,0x100c22,0xd6a471,0xe4ddff,0x7135c6,0xb564ff],
  aurora:  [0x80bad8,0x14314b,0x659cc0,0xeeffff,0x1e93be,0x60f6ff],
  thunder: [0x2153a3,0x0b1736,0xf1ad49,0xe3f4ff,0x156ad4,0x3acfff]
};
// Preserve the engraved fifth-tier pattern. Higher tiers keep that crest,
// but exchange the entire substrate, accent metal, cabochons and enamel.
const grades={
  imperial:[
    [0xaa111c,0x300b15,0xc83724,0xffcf76,0xff5125,0xffb137],
    [0xfff3da,0x882118,0xffb224,0xfff5b5,0xe51912,0xff5822]],
  solar:[
    [0x181a2b,0x2d0c18,0xe45523,0xffbf56,0xff420c,0xff7e16],
    [0xffe2aa,0x541411,0xff940d,0xfff2c8,0xfe4411,0xffcf55]],
  eclipse:[
    [0x231333,0x10092c,0x9c3bff,0xe67cff,0x6900ef,0xff33ee],
    [0x9a75df,0x180d37,0xdac5ff,0xffdfbc,0x8929ff,0xff78de]],
  aurora:[
    [0x381392,0x130c48,0x9846ff,0xeacfff,0xf533ff,0x66eeff],
    [0x19cabd,0x163674,0xa8fff5,0xfff4db,0xd92eff,0x43ffff]],
  thunder:[
    [0x13202c,0x181225,0xff9027,0xffdf84,0xffa117,0x36cfff],
    [0xd7eaff,0x132869,0x2286ff,0xffea81,0x145aff,0x68faff]]
};
const orbit={
  ak:[.584,.180,.029], cfv_deagle:[.353,.176,.045], knife:[.153,.268,.048]
};
// A shared band-limited finish. No screen-space noise on moving guns.
let satin;
function brush(){
  if(satin)return satin;
  let state=5827;
  const bits=new Uint8Array(256*256);
  for(let i=0;i<bits.length;i++){
    state=state*16807%2147483647;
    bits[i]=state&255;
  }
  satin=new T.DataTexture(bits,256,256,T.RedFormat);
  satin.wrapS=satin.wrapT=T.RepeatWrapping;
  satin.minFilter=T.LinearMipmapLinearFilter;satin.magFilter=T.LinearFilter;
  satin.generateMipmaps=true;satin.needsUpdate=true;
  return satin;
}
const header=`
  varying vec3 vLivery;
  uniform sampler2D stamp,brushMap;
  uniform vec3 body, lacquer, gold, cut, gem, plasma, medallion;
  uniform float forgeRank;
  uniform vec2 scaleYZ, tide;
  uniform float chronos, laurel;
  uniform mat3 royalBasis;
  #ifdef SCENE_GLASS
    uniform sampler2D crystalFrame;
    uniform vec2 crystalSize;
  #endif
  float fillet(float d,float w){
    float a=max(.0004,.65*fwidth(d));
    return 1.-smoothstep(w-a,w+a,abs(d));
  }`;

const base=`
  // Keep the original bevels, recesses and machining, without recolouring
  // skin, gloves or the original lettering. Derivatives use physical units.
  float patina=clamp(dot(sqrt(max(diffuseColor.rgb,vec3(0.))),vec3(.26,.61,.13)),0.,1.);
  vec3 coord=vLivery*vec3(1.,scaleYZ);
  vec3 face=abs(cross(dFdx(coord),dFdy(coord)));
  face/=max(length(face),1.e-14);
  float side=smoothstep(.34,.78,face.z);
  vec4 mask=texture2D(stamp,clamp(vLivery.xy,vec2(.0002),vec2(.9998)));
  float x=vLivery.x, z=abs(vLivery.z);
  float across=coord.y+coord.z*.66;
  float grain=texture2D(brushMap,vec2(x*.62,across*8.)).r-.5;
  float hairline=texture2D(brushMap,vec2(x*.19,across*2.2)).r-.5;
  // The exposed top rib has its own inlaid double track with centre spine.
  // Wrap barrel bands around the cylindrical surfaces. Stop end grain streaks.
  float rib=face.y*(1.-side);
  float lineA=fillet(z-.245,.012);
  float lineB=fillet(z-.185,.022);
  float track=fillet(z-.086,.009);
  float spine=fillet(z,.049);
  float reveal=mix(.42,1.,1.-smoothstep(.002,.014,fwidth(x)));
  float wrap=mix(.12+.38*face.y,1.,side);
  #ifdef TELESCOPE
    float optical=step(.515,x)*(1.-step(.19,vLivery.y));
    float turret=step(.649,x)*(1.-step(.681,x));
    float angle=atan(coord.z-.0003,.027-coord.y);
    float tube=optical*(1.-turret);
    wrap=mix(wrap,1.,optical);rib*=1.-optical;
  #endif
  vec3 channels=mask.rgb;
  float plate=clamp(channels.r+channels.b,0.,1.);
  float jewel=smoothstep(.02,.39,channels.g);
  float arc=smoothstep(.45,.91,channels.g);
  vec3 paint=mix(lacquer,gold*mix(.25,1.,smoothstep(.46,.94,channels.r)),smoothstep(.0,.46,channels.r));
  paint=mix(paint,cut,channels.b);
  paint=mix(paint,gem*mix(.46,1.55,smoothstep(.37,.72,channels.g)),jewel);
  paint=mix(paint,plasma,arc);
  float applied=wrap*mask.a;
  vec3 finish=mix(body,paint,applied);
  finish=mix(finish,lacquer,rib*.83*(1.-spine));
  finish=mix(finish,gold,rib*lineB);
  finish=mix(finish,cut,rib*lineA);
  float energy=max(arc*applied,track*rib*.78);
  float gleam=max(plate*applied,rib*max(lineA,lineB));
  float flow=chronos*.49;
  float wave=.5+.5*sin(17.*x-5.*flow+vLivery.y*1.6);
  float surge=tide.y*(1.-smoothstep(0.,.155,abs(x-(1.16-1.3*tide.x))));
  vec3 inlayLight=plasma*energy*(1.45+1.78*wave+6.*surge+2.5*laurel);
  inlayLight+=plasma*jewel*applied*(.12+.24*wave);
  #ifdef ORRERY
    vec2 p=(coord.xy-medallion.xy*vec2(1.,scaleYZ.x))/medallion.z;
    float dist=length(p),azimuth=atan(p.y,p.x+.00001);
    float ray=cos(azimuth*2.+chronos*2.7+dist*5.);
    float eventRim=exp(-23.*abs(dist-.62));
    float disc=exp(-5.2*abs(dist-.68))*smoothstep(.28,.56,dist);
    float corona=pow(.5+.5*cos(3.*azimuth-chronos*3.+dist*4.),6.);
    float shadowCore=1.-.98*(1.-smoothstep(.38,.59,dist))*side;
    finish*=shadowCore;inlayLight*=shadowCore;
    inlayLight+=vec3(.37,.11,.76)*corona*exp(-7.*abs(dist-.87))*side;
    inlayLight+=side*(eventRim*vec3(1.6,1.,2.3)+plasma*disc*(1.22+.83*ray))*(1.+tide.y);
    inlayLight+=plasma*energy*pow(wave,6.)*2.;
  #endif
  #ifdef STORM
    inlayLight+=vec3(.52,.72,1.)*energy*pow(.5+.5*sin(62.*x-22.*chronos),8.)*3.;
  #endif
  float polished=clamp(.58+.4*gleam-.47*jewel*applied-.24*applied*(1.-plate),.06,1.);
  float relief=(plate+.34*channels.b-.45*jewel)*applied+rib*(lineB+spine)+patina*.24;
  float tooling=grain*.23+hairline*.19;
  diffuseColor.rgb=finish*(.49+1.43*patina+tooling)*diffuse;
`;
const emboss=`
  // Height gradients in screen space stay attached to the skinned surface.
  vec2 slope=vec2(dFdx(relief),dFdy(relief));
  slope+=vec2(.026,.087)*grain;
  normal=normalize(normal-vec3(slope,0.)*(.25*reveal));`;
const light=`
  vec3 rayLocal=reflect(-normalize(vViewPosition),normal);
  vec3 direction=royalBasis*rayLocal;
  float s=dot(direction,vec3(.29,.922,-.26));
  float strip=1.-smoothstep(.037,.17,abs(s-.52));
  float flash=1.-smoothstep(.006,.048,abs(s+.36));
  float edge=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),4.);
  vec3 shine=mix(finish,sqrt(finish),.32);
  // Long soft reflection and a sharper bevel highlight. Sample the dressing
  // along the surface in metres so it reads even on the flat side elevation.
  float ramp=dot(direction,vec3(.31,.55,.34))+coord.y*3.8+.44*x;
  float reflection=1.-smoothstep(.045,.29,abs(ramp-.92));
  float pin=1.-smoothstep(.004,.044,abs(ramp-.67));
  inlayLight+=shine*polished*(reflection*.66+pin*.47);
  #ifdef TELESCOPE
    // Cylindrical gloss & circumferential lathe lines on the objective
    // and ocular. Keep the bases, flat lens and adjustment drum separate.
    float land=angle+.33*s+.11*sin(angle*2.);
    float key=pow(max(0.,cos(land*2.-1.41)),12.);
    float lip=pow(max(0.,cos(land*3.+.41)),28.);
    float bands=texture2D(brushMap,vec2(x*5.,.24)).r-.5;
    float maskTube=tube*(1.-smoothstep(.72,.94,face.x));
    inlayLight+=(shine+vec3(.14,.12,.1))*maskTube*(.84*key+.74*lip+.055+bands*.11);
    inlayLight+=turret*optical*vec3(.32,.19,.06)*(.5+.5*cos(x*2250.));
  #endif
  inlayLight+=shine*(strip*.83+flash*1.28+edge*.33)*polished;
  inlayLight+=shine*(.025+.125*gleam+.73*surge+.26*laurel);
  inlayLight*=1.+tooling*.7;
  #ifdef PRISM
    // Long facets follow the barrel instead of a screen-space triangular grid.
    float prism=abs(fract(x*8.+coord.y*13.+coord.z*6.)-.5);
    float ridge=smoothstep(.16,.2,prism);
    vec3 glass=mix(vec3(.036,.27,.64),vec3(.7,.92,1.),ridge);
    glass+=vec3(.38,.14,.65)*pow(1.-prism,8.);
    #ifdef SCENE_GLASS
      if(crystalSize.x>0.){
        vec2 uv=gl_FragCoord.xy/crystalSize;
        vec2 offset=(normal.xy*vec2(.024,.019)+vec2(.003,-.005)*(ridge-.5));
        vec3 scene=vec3(texture2D(crystalFrame,uv+offset*.84).r,
          texture2D(crystalFrame,uv+offset).g,texture2D(crystalFrame,uv+offset*1.16).b);
        glass*=.3+1.06*scene*scene;
      }
    #endif
    if(forgeRank>5.5){
      float skyBand=.5+.5*sin(x*11.+across*21.+chronos*.66);
      vec2 stars=coord.xy*vec2(110.,140.);
      float seed=fract(sin(dot(floor(stars),vec2(46.7,17.2)))*6421.3);
      float star=step(.84,seed)*(1.-smoothstep(.026,.18,length(fract(stars)-.5)));
      vec3 nebula=mix(lacquer,body,skyBand)*(.48+ridge*.73);
      glass=mix(glass,nebula,.86)+star*vec3(2.1,1.77,2.7)+gem*pow(skyBand,8.)*.28;
    }
    float pane=clamp((1.-applied)+jewel*.58+plate*.32,.0,.83);
    inlayLight=inlayLight*(1.-.67*pane)+pane*(glass*.57+vec3(.26,.7,1.)*edge);
    inlayLight+=vec3(.64,.95,1.)*pow(wave,12.)*(.21*gleam+energy);
  #endif
  totalEmissiveRadiance+=inlayLight;`;

class Inlay extends T.MeshStandardMaterial{
  copy(other){super.copy(other);this.print=other.print;return this}
  customProgramCacheKey(){return 'public-inlay-1'}
  onBeforeCompile(shader){
    Object.assign(shader.uniforms,this.print);
    shader.vertexShader='attribute vec3 atelierPos; varying vec3 vLivery;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLivery=atelierPos;');
    const add=(chunk,code)=>{const token='#include <'+chunk+'>';
      shader.fragmentShader=shader.fragmentShader.replace(token,token+'\n'+code)};
    shader.fragmentShader=header+'\n'+shader.fragmentShader;
    add('color_fragment',base);
    add('roughnessmap_fragment','roughnessFactor=clamp(.39-.224*polished-.048*patina+tooling*.33,.135,.49);');
    add('metalnessmap_fragment','metalnessFactor=metalness*(.60+.40*polished);');
    add('normal_fragment_maps',emboss);
    add('emissivemap_fragment',light);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=.86+.14*patina;
      #ifdef ORRERY
        outgoingLight*=shadowCore;
      #endif
      #ifdef TELESCOPE
        outgoingLight*=mix(1.,.58+.48*key+.53*lip,maskTube);
      #endif
      #ifdef PRISM
        outgoingLight=mix(outgoingLight,glass*.96+inlayLight*.71,pane*.61);
      #endif
      // Roll off the broad enamel highlights, preserving the brighter
      // engraved lines and the brief discharge travelling along them.
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      float excess=max(0.,peak-.44);
      float shoulder=(.44+excess/(1.+1.48*excess))/max(.44,peak);
      outgoingLight*=mix(1.,shoulder,.85-.63*clamp(energy+surge,0.,1.));
      #include <opaque_fragment>`);
  }
}

export function makeFinish(id,skin,stock,uniforms=null,lv=5){
  const m=new Inlay({name:skin+'-atelier-'+id,vertexColors:stock.vertexColors,map:stock.map,side:T.DoubleSide,
    metalness:skin==='aurora'?.55:.95,roughness:.25,envMapIntensity:1.13});
  if(skin==='aurora'){
    m.defines.PRISM=1;
    if(uniforms?.crystalFrame)m.defines.SCENE_GLASS=1;
  }
  if(skin==='eclipse')m.defines.ORRERY=1;
  if(skin==='thunder')m.defines.STORM=1;
  if(id==='barrett')m.defines.TELESCOPE=1;
  const series=skin==='imperial'&&id==='barrett'?'solar':skin;
  const colors=grades[series]?.[lv-6]||palette[skin];
  const u=m.print={forgeRank:{value:lv},brushMap:{value:brush()},stamp:{value:engraving(id,skin)},scaleYZ:{value:new T.Vector2(...proportions[id])},
    medallion:{value:new T.Vector3(...(orbit[id]||[0,0,1]))},chronos:{value:1.4},
    royalBasis:{value:new T.Matrix3()},tide:{value:new T.Vector2()},laurel:{value:0},...uniforms};
  ['body','lacquer','gold','cut','gem','plasma'].forEach((k,i)=>u[k]={value:new T.Color(colors[i])});
  return m;
}
