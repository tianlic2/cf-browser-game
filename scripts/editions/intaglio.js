import * as T from 'three';
import {lustre} from './relief.js';

// Local elevation atlas, in millimetres. Red is the ground of each cut,
// green its burnished edge and blue its inlaid metal. Never project from
// screen space: the same design stays on a moving magazine and both flanks.
const maps=new Map();
function die(id){
  if(maps.has(id))return maps.get(id);
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=2048;c.height=704;
  const g=c.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  g.setTransform(2,0,0,-2,600,432);g.lineJoin='round';g.lineCap='round';
  function cut(d,w=.9,inlay=false){
    const p=new Path2D(d);
    g.strokeStyle='#402000';g.lineWidth=w+1.4;g.stroke(p);
    g.save();g.translate(.12,-.33);g.strokeStyle='#00ce18';g.lineWidth=w+.62;g.stroke(p);g.restore();
    g.strokeStyle=inlay?'#6200ff':'#ff0000';g.lineWidth=w;g.stroke(p);
  }
  function at(x,y,angle,scale,fn){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);fn();g.restore();
  }
  function scroll(){
    cut('M-31 -6 Q-20 5 -6 4 C11 2 11 -10 2 -9 C-6 -8 -2 0 2 -3 M-22 -2 Q-12 9 2 8 Q13 6 24 14',1.25);
    cut('M-28 -7 Q-13 -3 -7 1 Q-8 -4 -17 -7 Q-25 -9 -28 -7 M6 4 Q14 0 18 6 L30 10 Q22 2 13 1',.92,true);
    cut('M-12 9 Q-2 15 12 11 M10 -6 Q15 -3 22 -3 Q29 -3 34 3',.74);
  }
  function cartouche(x,y,r,n){
    at(x,y,0,r/12,()=>{
      for(let i=0;i<n;i++){
        g.rotate(Math.PI*2/n);
        cut('M3 0 L8 1.6 L12 0 L8 -1.6 Z',.74,i%2===0);
      }
    });
  }
  if(id==='zeus-m4'){
    // Put the meander on the enamel margins only. A hollow section
    // inside each feather leaves the crest free to catch a highlight.
    const fret=(x,y,a,n,scale)=>at(x,y,a,scale,()=>{
      for(let j=0;j<n;j++)at(12*j,0,0,1,()=>{
        cut('M-6 -3 H-3 V3 H4 V-1 H0 V1 M4 -3 H6',.71,true);
      });
    });
    fret(-228,99,.028,6,.91);
    fret(-244,41,1.495,4,.89);
    fret(-16,97,.045,4,.8);
    fret(12,145,.02,8,.68);
    fret(119,-112,.198,4,.9);
    for(const [x,y,angle,count] of [[-211,85,.06,7],[-206,71,.13,6],[2,77,.085,5],
      [28,64,.37,4],[89,-18,-1.23,4],[135,-19,-1.69,5]]){
      at(x,y,angle,1,()=>{
        for(let j=0;j<count;j++)
          at(j*5,0,0,1,()=>cut('M-3 -2.7 L2 .1 L-2 3',.56));
      });
    }
    cut('M-218 93 Q-187 97 -146 94 M-215 76 Q-188 82 -138 81',.88);
    cut('M-218 62 Q-177 78 -139 77 M-223 58 Q-181 76 -138 76',.72,true);
    cut('M-28 91 Q13 101 49 91 M18 58 Q50 67 76 78 M40 79 L68 83 M69 57 Q84 63 93 73',.67);
    cut('M59 89 Q91 103 110 93 M37 68 L61 75 M34 88 L52 88',.7,true);
    cut('M124 85 L132 82 M146 91 L147 80 M93 49 L125 60',.62);
    cut('M96 -2 L96 -14 L111 -52 M132 -5 L132 -26 L126 -48 M97 -69 L130 -98 L143 -72',.95,true);
    cut('M90 -60 Q98 -91 128 -102 M147 -52 Q149 -83 135 -99',.65);
  }else if(id==='zeus'){
    for(const [x,y,r] of [[-202,63,19],[70,76,24],[316,84,12],[114,-45,13]])cartouche(x,y,r,12);
    for(const [x,y,angle,n] of [[-224,88,.045,6],[1,93,0,6],[11,149,-.05,6],[183,82,0,8],[104,-5,-1.42,5]]){
      at(x,y,angle,1,()=>{
        for(let j=0;j<n;j++)at(18*j,0,0,1,()=>{
          cut('M-9 -3 L-5 -3 V3 H6 V-1 H0 V1 M6 -3 H9',.86,true);
          cut('M-9 5 H9 M-9 -5 H9',.68);
        });
      });
    }
    for(let i=0;i<5;i++)at(196+i*31,84,0,1,()=>{
      cut('M-8 16 L7 11 L3 9 L15 0 L3 -9 L7 -11 L-8 -17 M1 5 L7 0 L1 -5',1);
    });
  }else if(id==='genesis'||id==='genesis-m4'){
    // The pistol retains its original die and star centre. Cache the
    // carbine's smaller receiver setting independently of inventory order.
    const settings=id==='genesis-m4'
      ? [[-161,78,19],[47,139,11],[67,80,16],[116,-53,29]]
      : [[-161,78,44],[67,79,29],[261,89,40],[116,-53,29]];
    for(const [x,y,r] of settings){
      at(x,y,0,r/36,()=>{
        for(let i=0;i<48;i++){
          g.rotate(Math.PI/24);
          cut(i%4?'M32 0 H35':'M26 0 L31 1.5 L36 0 L31 -1.5 Z',.85,i%4===0);
        }
      });
    }
    const sky=id==='genesis-m4'
      ? [[-221,115,.06],[-163,109,-.24],[-204,27,.21]]
      : [[-202,71,.33],[29,148,-.03],[90,145,-.06]];
    for(const [x,y,a] of [...sky,[6,81,.08],[115,75,.12],[191,88,.03],[323,85,.09],[112,-78,.38]]){
      at(x,y,a,.84,()=>{
        cut('M-29 3 L-13 -3 L-1 1 L6 -4 L23 4 L29 3 M-1 1 L-5 7',.74,true);
        for(const [u,v] of [[-13,-3],[-1,1],[6,-4],[23,4]])cartouche(u,v,3.3,4);
      });
    }
  }else if(id==='cfv_m4a1'){
    cut('M-235 35 Q-202 65 -172 62 T-93 89 M-234 39 Q-202 69 -172 66 T-93 93',1.3);
    // Chased lines on the comb, brow and lower return of the dragon head.
    at(-207,116,-.05,.77,scroll);at(-173,42,.33,.56,scroll);
    at(449,100,.06,.53,scroll);at(499,83,.09,.48,scroll);
    cut('M428 87 Q448 76 469 76 L483 80 M465 58 Q494 67 513 69',.78,true);
    at(-184,79,.12,1.15,scroll);at(-222,58,.55,.66,scroll);
    for(const [x,y,a,s] of [[10,94,-.18,.87],[59,93,.06,.8],[124,98,-.06,.84],[107,40,.39,.92],[45,64,.11,.69],[32,147,0,.56],[99,146,0,.48]])at(x,y,a,s,scroll);
    cut('M-23 87 Q23 65 75 77 Q131 94 162 86 M-22 85 Q24 63 75 75',.78,true);
    for(let j=0;j<6;j++)at(198+j*27,80,-.54,.9,()=>{
      cut('M-9 -22 Q6 -9 6 12 L1 19 L-1 5 Q2 -9 -9 -22 M-1 -9 L-1 5',1.15);
      cut('M6 -9 Q11 1 8 10',.85,true);
    });
    for(let i=0;i<4;i++)at(111+i*3,-9-i*23,.29,.68,scroll);
    for(const [x,y] of [[12,89],[151,82],[112,44],[-201,61]])cartouche(x,y,11,12);
  }else if(id==='ak'){
    for(const [x,y,a] of [[-205,66,.22],[-40,78,.06],[40,84,.1],[129,89,-.11],[180,74,-.19],[246,88,.17],[312,82,-.04]]){
      at(x,y,a,1,()=>{
        for(let j=0;j<2;j++)at(-9*j,-10*j,-.03*j,.76,()=>{
          cut('M-26 10 L-5 3 L6 3 L30 -7 L9 -5 L3 -1 L-6 -1 Z',1.25);
          cut('M-16 9 L5 6 L30 -4 M-12 -1 L-7 -4 L4 -4',.76,true);
        });
      });
    }
    for(let i=0;i<3;i++)at(107+i*24,15,0,1,()=>{
      cut('M0 10 Q0 -46 67 -105 M4 9 Q5 -44 72 -104',1.05);
      for(let j=0;j<7;j++)at(1.18*j*j,-j*15,.147*j,1,()=>cut('M-6 0 L0 -6 L6 0',.95));
    });
    cartouche(246,86,12,8);cartouche(52,65,10,6);
  }else{
    for(const [x,y,r] of [[-81,176,16],[269,176,16],[83,88,24],[227,88,24],[152,-16,32],[-206,96,15]]){
      at(x,y,0,r/24,()=>{
        for(let i=0;i<16;i++){
          g.rotate(Math.PI/8);
          cut(i%4===3?'M1 0 L14 3 L26 0 L14 -3 Z':'M7 0 L17 1.7 L21 0 L17 -1.7 Z',.86,i%4===3);
        }
        for(const b of [14,21.5])cut('M'+b+' 0 A'+b+' '+b+' 0 1 1 '+(-b)+' 0 A'+b+' '+b+' 0 1 1 '+b+' 0',.73);
      });
    }
    for(let i=0;i<8;i++)at(325+39*i,92,0,1,()=>cut('M-22 2 L0 22 L22 2 M-22 -2 L0 -22 L22 -2',1,true));
    for(const a of [-209,-47,123,270])at(a,88,0,1,()=>{
      cut('M-54 13 L-33 13 L-19 4 L6 4 L21 14 L55 14 M-53 9 L-34 9 L-19 0 L7 0 L22 10 L58 10',.97);
      cut('M-48 -7 L-21 -9 L-3 -3 L18 -7 L38 -5',1,true);
    });
  }
  const map=new T.CanvasTexture(c);map.name='intaglio-'+id;map.anisotropy=4;
  maps.set(id,map);return map;
}

const metalwork=`
  vec2 engravingUV=vec2(300.-vChase.z,136.+vChase.y)/vec2(1024.,352.);
  vec3 etch=texture2D(dieMap,engravingUV).rgb;
  vec3 facing=abs(cross(dFdx(vChase),dFdy(vChase)));
  float sideCut=smoothstep(.21,.86,facing.x/max(length(facing),.000001));
  float nearCut=1.-smoothstep(1.25,4.,length(fwidth(vChase)));
  etch*=sideCut*nearCut;
  #ifdef FROST_VEIN
    etch*=.67*smoothstep(19.,24.,abs(vChase.x)+max(0.,40.-vChase.y));
  #endif
  #ifdef SKY_DIAL
    etch*=mix(.76,.57,step(140.,vChase.y));
  #endif
  float cavity=etch.r-.35*etch.g;
  vec2 slopeCut=vec2(dFdx(cavity),dFdy(cavity));
  normal=normalize(normal+vec3(slopeCut*.38,0.));
`;

// A short discharge travels along the inlay. A second history slot lets
// successive shots overlap without resetting the previous wave at the muzzle.
const finish=`
  float station=-vChase.z;
  float h=vChase.y;
  float clockwork=carveClock.x;
  float pathMm=station+min(h-47.,0.)*.81;
  float wrapBand=0.;
  #ifdef SKY_DIAL
    float theta=atan(vChase.x,h-175.+.0001);
    float within=step(141.,h)*step(-115.,station)*step(station,318.);
    float tick=abs(fract(theta*15.279+.5)-.5);
    float windowMm=min(abs(station+82.),abs(station-264.));
    float knurl=1.-smoothstep(.1,.14+min(.31,fwidth(tick)),tick);
    wrapBand=within*knurl*(1.-smoothstep(9.,10.,windowMm))*smoothstep(18.,21.,abs(h-175.));
    pathMm=within>.5?(station+116.)*.77:floor((station+7.)/39.)*39.;
    vec3 spill=vec3(.02,.26,1.);
    float focus=exp(-abs(h-92.)*.081)*smoothstep(260.,324.,station)+.41*within;
    float speed=2150.;
  #elif defined(ION_STORM)
    vec3 spill=vec3(.012,.23,1.);
    float focus=exp(-abs(h-83.-7.*sin(station*.07))*.135)*smoothstep(110.,185.,station)+.25*etch.b;
    float speed=2480.;
    #ifdef THUNDER_EAGLE
      // A wave runs from the quills into the eye. Keep the eye visible
      // at low intensity, without animating when effects are disabled.
      vec2 eyeOffset=vec2(station-97.,h-80.7);
      float iris=exp(-length(eyeOffset*vec2(.099,.22)));
      float caustic=dot(ray,vec3(.18,.89,-.36))+.0026*h-.0019*station;
      float bevelLight=1.-smoothstep(.01,.164,abs(caustic+.19));
      float bow=exp(-abs(h-85.-station*.03)*.16);
      focus=.62*iris+.15*bow+.24*etch.b;
      spill=vec3(.014,.37,1.);
      #ifdef EAGLE_SILVER
        vec3 platinum=vec3(.73,.865,1.);
        outgoingLight=outgoingLight*(.59+.22*bevelLight)+platinum*
          (.095+.14*bevelLight+.31*lip+.125*clamp(ray.y+.22,0.,1.));
      #elif defined(EAGLE_GOLD)
        vec3 electrum=vec3(1.,.497,.098);
        outgoingLight=outgoingLight*vec3(.98,.83,.66)+electrum*
          (.132+.32*bevelLight+.27*lip+.039*cos(24.*caustic))+
          vec3(.46,.39,.22)*pow(bevelLight,5.)*.49;
      #elif defined(CUT_STONE)
        float table=.5+.5*sin(12.*ray.y+5.*ray.z+clockwork*2.);
        outgoingLight=outgoingLight*.46+spill*(.31+.72*table)+iris*vec3(.16,.68,1.);
      #endif
    #endif
  #elif defined(STAR_FIELD)
    #ifdef RECEIVER_INSET
      vec2 orbitXY=vec2(station-67.,h-80.);
    #else
      vec2 orbitXY=vec2(station-261.,h-89.);
    #endif
    float orbitR=length(orbitXY);
    float angle=atan(orbitXY.y,orbitXY.x+.00001);
    float spiral=.5+.5*sin(3.*angle-.25*orbitR-clockwork*.62);
    vec3 spill=mix(vec3(.38,.055,.98),vec3(.026,.69,1.),spiral);
    float focus=exp(-orbitR*.044)+.28*etch.b;
    float speed=1310.;
    #ifdef CUT_STONE
      vec2 field=orbitXY+ray.xy*4.;
      vec2 cell=floor(field*.42);
      float starlight=step(.81,fract(sin(dot(cell,vec2(11.7,73.1)))*1851.4));
      float glint=exp(-35.*dot(fract(.42*field)-.5,fract(.42*field)-.5));
      outgoingLight+=spill*(.09+.47*spiral*spiral)+vec3(1.2)*starlight*glint;
    #endif
  #elif defined(FROST_VEIN)
    vec3 spill=vec3(.002,.55,1.);
    float focus=exp(-length((vec2(station,h)-vec2(300.,94.))*vec2(.033,.105)))+
      .31*exp(-abs(h-72.-8.*cos(station*.034))*.16);
    float speed=1630.;
  #else
    vec3 spill=vec3(1.,.047,.002);
    float focus=exp(-length((vec2(station,h)-vec2(112.,83.))*vec2(.029,.11)))+
      .66*exp(-abs(h-76.)*.116)*smoothstep(146.,190.,station)*step(station,358.);
    float speed=1420.;
  #endif
  vec2 front=carveClock.yz*speed-84.;
  vec2 widthMm=vec2(64.)+max(front,vec2(0.))*.042;
  vec2 offset=(vec2(pathMm)-front)/widthMm;
  vec2 rays=exp(-offset*offset)*step(vec2(0.),carveClock.yz);
  float wave=max(rays.x,rays.y);
  float breath=pow(.5+.5*cos(pathMm*.026-clockwork*2.65+h*.015),4.);
  float amount=carveClock.w;
  float flow=amount*(.29*breath+wave*1.65);
  #ifdef INLAY_HALO
    vec2 chip=2.*vChipUV-1.;
    float g=dot(chip,chip);
    float profile=max(0.,exp(-3.8*g)-.024)+.69*exp(-24.*g);
    outgoingLight=spill;
    diffuseColor.a=profile*amount*(.23+.19*breath+.65*wave);
  #elif defined(LIVE_WIRE)
    float hotEdge=pow(max(0.,dot(eyeDir,normal)),3.);
    outgoingLight=outgoingLight*.48+diffuse*(.53+flow*1.67)+
      mix(spill,vec3(1.),.46)*hotEdge*(.12+flow*.78)+spill*wave*amount*.49;
  #else
    #ifdef COBALT_MAG
      #ifdef THUNDER_EAGLE
      // Cobalt grand feu enamel. A softer second reflection carries the
      // sky at grazing angles without turning the entire plate white.
      float wash=.5+.5*cos(6.*caustic+.2);
      outgoingLight=outgoingLight*vec3(.53,.64,.86)+
        vec3(.003,.017,.129)*(.16+.6*wash)+vec3(.037,.124,.38)*(.36*bevelLight+.22*fres);
      #else
      float bandMm=station+.23*h-104.+36.*dot(ray,vec3(.48,.7,.23));
      float bevel=1.-smoothstep(1.1,5.5,abs(bandMm-20.));
      float highlight=exp(-bandMm*bandMm*.0028);
      outgoingLight*=.56+.39*highlight+.28*windowLight;
      outgoingLight+=vec3(.044,.11,.21)*highlight+vec3(.11,.145,.18)*bevel;
      #endif
    #endif
    vec3 cutMetal=mix(diffuse,edgeAlloy,.52);
    outgoingLight*=1.-.74*etch.r-.34*wrapBand;
    outgoingLight+=cutMetal*(.49*etch.g+.39*etch.b)*(.56+lip+windowLight);
    outgoingLight+=spill*focus*(.122+flow*.94)*(.62+fres+.34*windowLight);
    outgoingLight+=spill*flow*.096*etch.b;
    #ifdef THUNDER_EAGLE
      outgoingLight+=iris*spill*(.22+flow*.76);
      // Keep broad metal faces below the narrow polished highlights.
      float headroom=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight*=.94/(1.+.56*max(0.,headroom-.49));
    #endif
  #endif
`;
// Add the halo only around luminous inserts. A pair of outward-facing
// planes shares the skin's local axes, depth test and animation clock.
export function enamelGlow(dst,id){
  const mat=lustre(0xffffff);
  mat.transparent=true;mat.depthWrite=false;mat.blending=T.AdditiveBlending;
  mat.toneMapped=false;mat.defines.INLAY_HALO=1;
  const place=(x,a,y,w,h,roll=0)=>{
    for(const s of [-1,1]){
      const geo=new T.PlaneGeometry(w,h);
      geo.rotateZ(s*roll);geo.rotateY(s*Math.PI/2);
      dst.add(geo,mat,s*x,y,-a);
    }
  };
  if(id==='ak'){
    place(42,299,95,85,34,-.18);place(40,268,67,63,21,.04);
    place(34,94,74,107,31,.14);place(26,473,61,148,15);
  }else if(id==='barrett'){
    for(let i=0;i<8;i++)place(42,325+i*39,92,64,52);
    place(35,-81,175,48,46);place(43,271,88,85,43);
  }else{
    place(35,109,83,109,38,.11);place(39,181,83,51,46);
    for(let i=0;i<6;i++)place(41,197+i*27,75,47,28,.76);
  }
  return mat;
}
export function chaseFinish(id,materials,light,hot,view){
  const clock=new T.Vector4(0,-1,-1,0),map=die(id);
  const edge=new T.Color(id==='ak'?0x9ee1ff:0xffbf60);
  for(const mat of materials){
    const base=mat.onBeforeCompile;
    if(mat===light||mat===hot)mat.defines.LIVE_WIRE=1;
    if(id==='zeus'||id==='zeus-m4')mat.defines.ION_STORM=1;
    if(id==='zeus-m4')mat.defines.THUNDER_EAGLE=1;
    if(id==='genesis'||id==='genesis-m4')mat.defines.STAR_FIELD=1;
    if(id==='genesis-m4')mat.defines.RECEIVER_INSET=1;
    if(id==='ak')mat.defines.FROST_VEIN=1;
    if(id==='barrett')mat.defines.SKY_DIAL=1;
    mat.customProgramCacheKey=()=> 'intaglio-3';
    mat.onBeforeCompile=s=>{
      base.call(mat,s);
      if(mat.defines.INLAY_HALO){
        s.vertexShader='varying vec2 vChipUV;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvChipUV=uv;');
        s.fragmentShader='varying vec2 vChipUV;\n'+s.fragmentShader;
      }
      s.uniforms.carveClock={value:clock};s.uniforms.dieMap={value:map};s.uniforms.edgeAlloy={value:edge};
      s.fragmentShader='uniform vec4 carveClock; uniform sampler2D dieMap; uniform vec3 edgeAlloy;\n'+s.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n'+metalwork)
        .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
    };
  }
  let last=-10,prior=-10,previous=-10,elapsed=Infinity;
  return (t,stage,fx)=>{
    const firing=/^(fire|shoot)/.test(view.clip);
    if(t<previous||t-previous>.55||!fx||view.clip==='select'||view.clip==='reload')last=prior=-10;
    if(firing&&fx&&view.seconds<elapsed){
      prior=last;last=t-view.seconds;
    }
    previous=t;elapsed=firing?view.seconds:Infinity;
    clock.set(fx?t:0,t-last<.68?t-last:-1,t-prior<.68?t-prior:-1,fx*(.55+.036*stage));
  };
}
