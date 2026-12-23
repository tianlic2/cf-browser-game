// Field finishes (ranks II–IV). No time / FX input. A cut is tagged by
// the forge before welding, so no paint crosses from a flat into a vent,
// screw, moving latch or live round. Coordinates remain local to the part.
import * as T from 'three';
import {inlay} from './service_art.js';
import {fittings} from './service_fittings.js';

// Eight base finishes in zone order, then the three recessed pigments.
// Measurements are roughness on a flat. The original bevel, oil, brushed
// grain, tangent normal and finger-contact terms are retained separately.
const recipes={
  ak:[
    ['344457 455768 4c2c1f 5d351e 9b8770 324152 452722 000000','201719 bfa67a 788999',[.37,.26,.41,.39,.31,.43,.48,.4]],
    ['512c2b 862921 8a2316 a62e19 c18549 552b26 652419 000000','45161b ffc17c e94c19',[.4,.32,.32,.36,.31,.42,.44,.4]],
    ['38344f 534976 29263e 413857 a7a2b4 373347 231e2a 000000','17152b e3dfe5 9984c4',[.33,.25,.36,.34,.26,.36,.48,.4]]
  ],
  cfv_m4a1:[
    ['ae926b ceaf81 48484b bca57f 74604b 686358 000000 000000','484139 e1c699 a1805c',[.32,.29,.54,.35,.29,.44,.45,.4]],
    ['49708a dbe6e1 486581 b5ccca e58a39 30516c 000000 000000','172f48 e8f4f2 8eb6c7',[.48,.39,.56,.42,.38,.47,.45,.4]],
    ['174954 277982 223642 30747c b1c9c6 214650 000000 000000','0a222f 73e4da 8cb9bd',[.32,.34,.49,.36,.25,.4,.45,.4]]
  ],
  barrett:[
    ['60613e 85825b 514e36 777851 978962 4b513c 000000 4c523e','303326 e0c16c a9a57e',[.52,.47,.6,.52,.36,.49,.5,.43]],
    ['99734b dbb47e 825537 c9a06a b47c42 b68c5b 000000 65513f','5e3c30 ffe0a4 b36839',[.49,.44,.6,.48,.4,.48,.5,.46]],
    ['433835 60443a 332e2b 674037 cc7438 413637 000000 473432','231f22 fdb761 c15828',[.37,.32,.51,.34,.28,.38,.5,.36]]
  ],
  cfv_deagle:[
    ['515962 b2c4cc 000000 aabec9 879aa7 424d57 292e35 000000','3c505e e9ece7 80939d',[.36,.21,.45,.22,.25,.39,.59,.4]],
    ['4b3831 b56540 000000 c8784c a06044 66524b 65311f 000000','572f29 ffcd92 8b4528',[.35,.29,.45,.28,.28,.38,.43,.4]],
    ['68312f a42c27 000000 95221e c5894b 502525 312325 000000','3a1d26 ffda92 eb8547',[.33,.26,.45,.29,.26,.41,.48,.4]]
  ]
};
function recipe(id,lv){
  const [paints,inks,finish]=recipes[id][lv-2];
  const color=hex=>new T.Color('#'+hex);
  const cuts=paints.split(' ').map((hex,i)=>new T.Vector4(...color(hex).toArray(),finish[i]));
  return {
    serviceCuts:{value:[new T.Vector4(),...cuts]},
    serviceInk:{value:inks.split(' ').map(color)},
    serviceLevel:{value:lv}
  };
}

// Density-limited detail. At inventory icon size fine cuts integrate into
// their base tone instead of flickering as the preview turns.
const shader=`
  vec2 mm=vec2(-stock.z,stock.y)*1000.;
  float region=serviceSide.x;
  float coated=step(.5,region)*(1.-coatedGlass);
  float facing=smoothstep(.27,.82,serviceSide.y);
  float fitting=1.-step(.5,abs(region-5.));
  float stockGrip=1.-step(.5,abs(region-7.));
  float comb=1.-step(.5,abs(region-3.));
  float fore=1.-step(.5,abs(region-4.));
  vec2 platePos=mm;
  #if FINISH == 2
    // The upper dust cover and the gas tube are the most visible faces
    // in play. Give each a separate top projection in unused plate space.
    float lid=(1.-step(.5,abs(region-2.)))*step(92.,mm.y);
    float tubeTop=fore*step(109.,mm.y);
    platePos=mix(platePos,vec2(mm.x-168.,-85.-stock.x*1000.),lid);
    platePos=mix(platePos,vec2(mm.x-460.,-38.-stock.x*1000.),tubeTop);
    facing=mix(facing,max(step(110.,mm.y)*lid,smoothstep(.16,.62,serviceSide.z)),max(lid,tubeTop));
  #endif
  vec3 plateInk=texture2D(servicePlate,(platePos-serviceBounds.xy)*serviceBounds.zw).rgb;
  float density=length(fwidth(platePos));
  float relief=0.;
  vec3 coat=serviceColor.rgb;
  float polish=serviceColor.a;
  float alloy=mix(.38,.77,metal);
  float hard=step(.5,metal);
  float wood=0.;
  float hatch=1.-smoothstep(.52,2.3,density);
  #if FINISH == 2
    wood=(1.-step(3.5,serviceLevel))*max(fore,max(comb,stockGrip));
    if(serviceLevel>3.5){
      // Layered, folded steel on the dust cover and fore-end only.
      float q=mm.y+stock.x*294.+3.4*sin(mm.x*.082)+2.6*sin(mm.y*.17+mm.x*.061);
      float vein=.5+.5*sin(1.58*q+.9*sin(mm.x*.33)+4.*rub.r);
      float flow=(1.-smoothstep(.45,2.1,fwidth(q)))*vein*vein;
      float damask=max(fore,1.-step(.5,abs(region-2.)));
      coat+=vec3(.054,.044,.078)*flow*damask;
      polish-=.072*flow*damask;
    }
  #elif FINISH == 1
    wood=stockGrip*(1.-step(.5,abs(serviceLevel-3.)));
    float checker=stockGrip*facing;
    // The broad sloping flats face both the sky and the key light in
    // the close camera. Frost them, retaining buffed lands below.
    float shoulder=fore*smoothstep(74.6,75.8,mm.y);
    polish+=shoulder*.17;
    coat*=1.-shoulder*.35;
    polish+=slide*.048;
    // A buffed edge and a cooler, vertically lapped slide face.
    if(serviceLevel<2.5){
      float chrome=max(fore,slide);
      coat*=1.+chrome*(.11*sin(mm.y*.33)+.09*millGrain);
      alloy=mix(alloy,.89,chrome);
    }
  #elif FINISH == 3
    alloy=mix(.38,.75,step(3.5,serviceLevel));
    if(serviceLevel>3.5)coat*=1.+.21*sin(.057*mm.x+.16*mm.y)+.13*millGrain;
    // Protect the darker optic tube against glare.
    if(region>7.5){alloy=.52;polish+=.082;}
  #else
    if(serviceLevel>2.5&&serviceLevel<3.5)alloy=.33;
    if(serviceLevel>3.5)alloy=.66;
  #endif
  #if FINISH == 2 || FINISH == 1
    vec2 board=mix(mm,vec2(mm.y,mm.x-.23*mm.y),stockGrip);
    float knot=length((board-vec2(-171.,40.))*vec2(.24,.86));
    float curl=board.y+.093*board.x+3.3*sin(board.x*.039+board.y*.074)+
      4.*exp(-knot*.075)+.43*sin(board.y*.27)+.35*millGrain;
    float figure=.24*sin(curl*.61)+.14*sin(curl*2.38)*hatch+.26*millGrain;
    coat*=1.+wood*(figure-.12);
    polish+=.095*wood*figure;
    alloy=mix(alloy,.045,wood);
    #if FINISH == 1
      vec2 cut=vec2(mm.x-.23*mm.y,mm.y)*2.54;
      float grid=min(sin(cut.x+cut.y),sin(cut.x-cut.y));
      relief=checker*hatch*(grid*.44);
      coat*=1.+relief*.84;
    #endif
  #endif
  alloy=mix(alloy,.85,fitting);
  vec3 inks=plateInk*facing*(1.-fitting);
  float uptake=min(1.,dot(inks,vec3(1.)));
  float gilt=inks.g;
  coat=coat*(1.-uptake)+serviceInk[0]*inks.r+serviceInk[1]*inks.g+serviceInk[2]*inks.b;
  coat*=wear*(.89+.16*grade+.25*millGrain+.28*(rub.g-.433));
  coat=mix(coat,vec3(.55,.54,.52),bright*(.29+.54*grade));
  polish+=max(inks.r*.14,inks.b*.058);
  alloy*=1.-inks.r*.39;
  float rubThrough=clamp(.10*lip+.15*scratch,0.,.22);
  diffuseColor.rgb=mix(diffuseColor.rgb,coat,coated*(1.-rubThrough));
  roughnessFactor=mix(roughnessFactor,clamp(polish+.19*millGrain+.31*(rub.g-.43)
    -.076*lip-.11*gilt+.063*inks.r-.058*scratch,.17,.69),coated);
  metalnessFactor=mix(metalnessFactor,mix(alloy*(.37+.63*hard),.82,gilt),coated);
  float serviceHeight=coated*(relief+.44*gilt-.49*inks.r-.22*inks.b);
`;

function enamel(source,id,lv,uniforms){
  const mat=source.clone(),forge=mat.onBeforeCompile;
  const key=mat.customProgramCacheKey();
  mat.name='service-'+id+'-'+lv;
  mat.customProgramCacheKey=()=>key+'-service-v1';
  mat.onBeforeCompile=function(s,r){
    forge.call(this,s,r);
    const {texture,bounds}=inlay(id,lv);
    Object.assign(s.uniforms,uniforms,{servicePlate:{value:texture},serviceBounds:{value:bounds}});
    s.vertexShader=`
      attribute float serviceZone;
      uniform vec4 serviceCuts[9];
      varying vec4 serviceColor;
      varying vec3 serviceSide;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      serviceColor=serviceCuts[int(serviceZone+.5)];
      serviceSide=vec3(serviceZone,abs(normal.x),normal.y);
    `);
    s.fragmentShader=`
      varying vec4 serviceColor;
      varying vec3 serviceSide;
      uniform vec3 serviceInk[3];
      uniform vec4 serviceBounds;
      uniform float serviceLevel;
      uniform sampler2D servicePlate;
    `+s.fragmentShader.replace('#include <normal_fragment_begin>',shader+'\n#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 chisel=vec2(dFdx(serviceHeight),dFdy(serviceHeight));
        normal=normalize(normal-vec3(chisel*min(.64,.16/max(.22,density)),0.));
      `);
  };
  return mat;
}

export function serviceKit(view,lv){
  const {id}=view,uniforms=recipe(id,lv);
  const mats=view.parts.map(m=>enamel(m.material,id,lv,uniforms));
  const {group,badge}=fittings(id,lv);
  view.body.add(group);
  view.body.getObjectByName('magazine').add(badge);
  return {group,badge,mats,step(){}};
}
