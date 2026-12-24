import {stormEnamel} from './aegis.js';
import * as T from 'three';
import {thunderEagle,eagleCrown} from './zeus.js';
import {chaseFinish} from './intaglio.js';
import {rolled,chase,cutStone,lustre,luminousWire} from './relief.js';

// Stations follow the original M4 grip frame in millimetres: forward = -Z,
// height = Y. Keep the actual barrel exit (592,85) and both hand guides.
// Keep the receiver and the moving magazine in separate finish batches.
export const m4Forms={
  imperial:'叠鳞肩托与赤金龙首护套',
  aurora:'月弧镂空托与棱晶瞄具',
  thunder:'白金神鹰与鎏金霆纹'
};

export function m4Ultimate(view,skin,assembly){
  const group=new T.Group(),badge=new T.Group();
  group.name='evolution-'+skin+'-7';
  badge.name='m4-'+skin+'-magazine';
  group.scale.setScalar(.001);badge.scale.setScalar(.001);
  const fixed=assembly(group),mag=assembly(badge);
  const metal=lustre;
  const light=luminousWire;
  const gold=metal(0xe7a23b,.24),ivory=metal(0xffe8bc),wine=metal(0x4a0a18);
  const shell=metal(0x101b39),silver=metal(0xb4d3e7,.25),blue=metal(0x15346b);
  const violet=metal(0x38235f),ice=metal(0x75b3c9);
  const gleam=light(0xffd478),plasma=light(0x39befd),pink=light(0xff83fb);
  const jewel=color=>lustre(color,.155,true);
  const ruby=jewel(0xae0718),core=jewel(0x283f90),opal=jewel(0x9351df);
  const both=[-1,1],tau=2*Math.PI;
  // Side panels are bevelled extrusions. An offset of zero spans the centre.
  function panel(target,m,xy,x,depth=3,b=.65){
    const g=rolled(xy,depth,b,Math.min(9,3+depth));
    if(x===0)target.add(g,m,-depth/2,0,0);
    else for(const sign of both)target.add(g.clone(),m,sign*x-depth/2,0,0);
  }
  function disk(target,m,a,y,x,r,d,sides=32){
    for(const sign of both)target.add(new T.CylinderGeometry(r,r,d,sides),m,x*sign,y,-a,0,0,Math.PI/2);
  }
  function stone(target,m,a,y,x,r,h,thick){
    cutStone(target,m,x,a,y,r,h,thick);
  }
  function band(m,a,end,r,r2=r,sides=20){
    fixed.add(new T.CylinderGeometry(r2,r,end-a,sides),m,0,85,-(a+end)/2,-Math.PI/2);
  }
  function hoop(target,m,a,y,x,r,t,stretch=1,tilt=0,profile=1){
    // Spin in the side elevation. The near and far ornament have the same
    // sweep in model space, including when the gun is viewed from the left.
    const g=new T.TorusGeometry(r,t,6,64).scale(1,stretch,profile)
      .rotateY(Math.PI/2).rotateX(tilt);
    for(const sign of both)target.add(g.clone(),m,sign*x,y,-a);
  }
  const side=(...args)=>panel(fixed,...args);
  const shoe=(...args)=>panel(mag,...args);
  const foot=(base,edge)=>{
    shoe(base,[85,-104,157,-89,164,-93,165,-110,92,-126,84,-120],0,41);
    shoe(edge,[86,-112,164,-96,164,-101,89,-118],22,2);
  };

  function royal(){
    // A continuous curved butt plate and recessed enamel cheek panel.
    side(wine,[-251,-6,-251,103,-230,114,-117,109,-77,84,-86,38,-152,21,-212,-10,-240,-12],0,56);
    const scroll=(m,x,pts,d=3)=>chase(fixed,m,x,pts,d);
    scroll(gold,29,[[-245,-6,1],[-247,82,4],[-231,108,4],[-166,111,3],[-116,106,2],[-80,84,.2]]);
    scroll(gold,29,[[-246,-6,.5],[-216,-5,3],[-150,26,3],[-90,43,2],[-82,72,.2]]);
    scroll(ivory,29,[[-231,19,.2],[-203,55,3],[-158,69,3],[-95,78,.2]]);
    scroll(gold,29,[[-228,89,.25],[-198,83,2],[-158,69,2.4],[-109,54,.2]]);
    stone(fixed,ruby,-158,69,32,10,7,3);
    // Inlay follows the sloping handle wall, clear of the sight and tunnel.
    scroll(gold,16,[[8,151,.4],[40,150,1.6],[105,146,1.5],[134,144,.25]],1.1);
    disk(fixed,wine,66,74,26,30,7);
    hoop(fixed,gold,66,74,31,28,3.2);
    hoop(fixed,ivory,66,74,32,21,1.2);
    stone(fixed,ruby,66,74,34,17,20,8);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      stone(fixed,j%2?gleam:gold,66+24*Math.cos(a),74+24*Math.sin(a),33,1.5,2,1.3);
    }
    for(const sign of both){
      scroll(gold,27,[[66+sign*18,87,1],[66+sign*37,93,4],[66+sign*60,79,4],[66+sign*87,83,.2]]);
      scroll(wine,26,[[66+sign*19,54,.2],[66+sign*44,62,4],[66+sign*77,80,.3]]);
    }
    // A slim bezel on the handguard leaves the original top rail exposed.
    side(wine,[170,83,194,65,306,62,351,78,347,99,312,106,212,106,183,99],33,5);
    for(const sign of both){
      const line=(metal,x,pts,d)=>scroll(metal,x,pts.map(([a,v,w])=>[a,85+sign*v,w]),d);
      line(gold,36,[[172,0,.35],[205,17,2.3],[262,19,2],[319,16,2.2],[350,0,.35]],2);
      line(ivory,36,[[187,0,.2],[212,9,1.1],[260,13,1.2],[302,10,1.1],[332,0,.2]],1.2);
      line(gold,36,[[196,0,.15],[222,4,1.3],[252,0,.15]],1.1);
    }
    disk(fixed,wine,284,85,36,16,4);
    hoop(fixed,gold,284,85,38,15,1.8);
    stone(fixed,ruby,284,85,39,11,11,3.6);
    // Follow the barrel profile and keep the original muzzle slots open.
    band(gold,408,418,17,15,32);
    band(wine,418,435,14,12,32);
    band(wine,507,534,12,13,32);
    for(const a of [419,425,512,518])band(gold,a,a+3,15,15,32);
    band(ivory,533,541,14,15,32);
    band(gold,541,551,15,14,32);
    shoe(wine,[79,2,141,2,150,-89,120,-102,91,-99],18,3);
    shoe(gold,[84,-1,94,1,107,-74,120,-90,139,-70,134,0,141,-2,148,-78,120,-100,99,-84],21,3);
    hoop(mag,gold,116,-44,22,18,2,1.66);
    stone(mag,ruby,116,-44,23,12,24,5);
    for(const sign of both)chase(mag,ivory,24,[[116,-92,.2],[116+sign*18,-73,3],[116+sign*21,-46,.1]],1.5);
    shoe(wine,[79,-108,158,-91,167,-96,169,-114,98,-133,84,-130],0,41);
    shoe(gold,[79,-108,158,-91,166,-95,165,-101,85,-119],22,2);
    chase(mag,ivory,21,[[85,-122,.25],[100,-126,2.2],[146,-115,2],[166,-108,.3]],1.65);
    return (t,wake,kick,reload,draw)=>{
      gleam.emissiveIntensity=.35+.24*wake+.4*reload+.28*draw;
      ruby.emissiveIntensity=.14+.31*wake+.58*kick;
    };
  }

  // A forked stock braced between the comb, shoulder pad and buffer
  // socket. The lower bow is open all the way through. The star crystal
  // sits in a through-pin, not a pair of discs hovering over the cutout.
  function crescentStock(){
    const sweep=(m,x,knots,depth)=>chase(fixed,m,x,knots,depth);
    band(shell,-105,-31,17.8,17.8,32);
    for(const [a,b,r,m] of [[-99,-78,22,blue],[-78,-74,21,silver],[-72,-68,19,ice],[-65,-61,18.8,gold]])band(m,a,b,r,r,28);
    side(shell,[-275,94,-266,117,-237,129,-193,128,-138,112,-88,105,-76,90,-84,68,-113,62,-134,77,-182,96,-224,101,-253,94],0,40,1.85);
    side(violet,[-257,112,-237,124,-197,123,-147,109,-108,101,-125,94,-189,109,-224,110],20,3.6);
    sweep(silver,21,[[-269,100,.35],[-244,122,5],[-197,126,4],[-126,108,2.3],[-84,100,.12]],3);
    sweep(ice,22,[[-252,96,.24],[-217,106,3.2],[-166,99,3.8],[-108,78,1.7],[-83,83,.1]],2.1);
    sweep(plasma,23,[[-245,102,.1],[-217,111,1.1],[-189,109,1.05],[-121,89,.08]],.95);
    // The rubber heel follows the compound curve. Scallops terminate
    // below the upper bearing surface, well clear of the charging hand.
    side(shell,[-283,6,-274,52,-278,99,-270,116,-252,112,-247,91,-253,55,-266,15,-270,-6,-280,-13],0,47,1.65);
    side(blue,[-282,-11,-291,0,-284,50,-287,99,-280,108,-274,102,-272,52],0,43,1.6);
    sweep(silver,24,[[-280,-9,.4],[-273,33,4.6],[-272,83,5.2],[-268,110,3.6],[-242,125,.12]],3);
    sweep(gold,24,[[-271,9,.12],[-261,57,1.45],[-260,88,1.22],[-267,112,.11]],1);
    side(shell,[-282,-14,-266,15,-216,38,-152,45,-108,65,-94,80,-83,81,-81,60,-106,45,-153,31,-220,18,-258,-3],0,24,1.6);
    sweep(silver,13,[[-277,-8,.4],[-222,23,5.7],[-153,35,4.6],[-110,49,3],[-82,69,.28]],3.3);
    sweep(ice,13,[[-264,12,.13],[-214,36,2.2],[-151,44,1.9],[-104,63,.12]],1.82);
    sweep(pink,16,[[-241,19,.15],[-213,28,1.2],[-155,38,.88],[-120,51,.1]],.9);
    side(blue,[-118,49,-96,95,-87,102,-78,96,-78,66,-91,49,-124,41],18,8);
    disk(fixed,silver,-94,76,22.4,7,2.2,12);
    disk(fixed,shell,-94,76,23.9,4.8,1.4,8);
    stone(fixed,plasma,-94,76,24.7,2.8,2.8,.83);
    // Nested, raked arcs touch the comb and the keel on both sides.
    side(shell,[-182,103,-159,106,-138,92,-136,76,-153,58,-169,56,-185,77],0,31,1.2);
    disk(fixed,violet,-161,78,16.2,20,3.6,12);
    hoop(fixed,silver,-161,78,18,18.6,2.4);
    hoop(fixed,gold,-161,78,19.6,15.9,.94);
    stone(fixed,opal,-161,78,20.1,13,15.3,5.6);
    stone(fixed,plasma,-161,78,25.7,1.2,9,.55);
    stone(fixed,pink,-161,78,25.7,7,1.25,.57);
    sweep(silver,16.5,[[-216,101,.3],[-206,78,3.1],[-186,58,3.5],[-153,47,2.3],[-117,54,.12]],2.6);
    sweep(ice,15.4,[[-203,33,.1],[-167,41,3],[-132,69,3.4],[-124,95,2.2],[-147,109,.2]],2.55);
    sweep(plasma,18.8,[[-211,90,.1],[-199,69,1.33],[-172,51,.95],[-144,48,.06]],.8);
    for(const [a,y,r] of [[-203,73,3.4],[-178,55,2],[-134,67,2.5],[-143,107,1.92]]){
      disk(fixed,gold,a,y,17,r+1.1,3,12);disk(fixed,plasma,a,y,18.7,r,1.4,12);
    }
  }

  // A forward-mounted faceted aperture in place of the carrying handle.
  // Profiles are transverse (x,y). Extruding the opening keeps an actual
  // line of sight at 149 mm, even with the emissive channels disabled.
  function prismSight(){
    const hood=(m,start,end,outer,inner,bevel)=>{
      const loop=pts=>pts.map(([x,h])=>new T.Vector2(x,149+h));
      const shape=new T.Shape(loop(outer));
      shape.holes.push(new T.Path(loop(inner)));
      fixed.add(new T.ExtrudeGeometry(shape,{depth:end-start,bevelThickness:bevel,
        bevelSize:bevel,bevelSegments:2,curveSegments:2}),m,0,0,-end);
    };
    const facet=(w,h)=>[[-w*.58,-h],[w*.58,-h],[w,-h*.51],[w,h*.32],[w*.46,h],
      [-w*.46,h],[-w,h*.32],[-w,-h*.51]];
    side(shell,[3,113,12,121,34,123,58,126,90,120,115,115,109,111,4,110],0,41,1);
    side(silver,[9,112,18,117,38,118,76,117,107,113,90,111,23,110],21,2.2,.46);
    side(blue,[18,118,27,125,48,128,73,123,85,118,77,116],0,37,1.2);
    hood(shell,28,43,facet(25,26),facet(19.5,20),.8);
    hood(silver,23,29,facet(25.3,26.2),facet(18.5,18.5),.61);
    hood(violet,22.3,23,facet(23.7,24.8),facet(20,20.3),.32);
    hood(ice,43,47,facet(24.6,25.6),facet(19.8,20.2),.58);
    hood(gold,40,41,facet(25.4,26.4),facet(23,24),.26);
    hood(plasma,21.82,22.4,facet(21.1,21.6),facet(20,20.34),.16);
    // Four recessed fasteners and a split index on the eyepiece.
    for(const x of [-22.4,22.4])for(const y of [141,153]){
      fixed.add(new T.CylinderGeometry(1.94,1.94,.72,12),shell,x,y,-22,-Math.PI/2);
      fixed.add(new T.CylinderGeometry(1.23,1.23,.46,6),gold,x,y,-21.55,-Math.PI/2);
      fixed.add(new T.CylinderGeometry(.71,.71,.36,6),blue,x,y,-21.43,-Math.PI/2);
    }
    for(const x of both){
      for(let i=0;i<3;i++)fixed.add(new T.BoxGeometry(1,2.86-i*.66,.81),i?ice:gold,
        x*(2.4+3.54*i),172,-22.11);
    }
    // Paired mounting shoes and the flush windage dial. The swept
    // shoulders follow the hood without extending into the sight window.
    side(shell,[9,120,20,127,26,152,39,162,51,158,73,139,103,118,76,116,22,116],23,4.5,.75);
    side(blue,[14,119,27,133,31,151,42,156,53,152,70,136,96,119,59,126],25,3.2,.62);
    chase(fixed,silver,26,[[16,120,.15],[29,137,3.7],[33,151,3],[44,157,2.3],[61,149,.15]],2.05);
    chase(fixed,ice,26,[[29,119,.1],[52,124,3.5],[72,123,2.8],[96,118,.14]],2.3);
    chase(fixed,gold,26,[[43,153,.1],[59,148,1.7],[73,133,1.4],[101,118,.25]],1.7);
    disk(fixed,shell,47,139,26.6,12.8,3.2,16);
    disk(fixed,silver,47,139,28.6,10.8,2.1,12);
    disk(fixed,violet,47,139,30,8.91,1.2,12);
    hoop(fixed,gold,47,139,30.64,7.6,.64);
    stone(fixed,core,47,139,30.6,6.82,6.81,2.07);
    stone(fixed,plasma,47,139,32.7,4.3,1.16,.54);
    stone(fixed,pink,47,139,32.7,1.27,4.14,.54);
    for(const a of [16,80]){
      disk(fixed,shell,a,115,22.7,3.6,2.24,10);
      disk(fixed,gold,a,115,24,2.32,1.01,6);
    }
    for(let j=0;j<3;j++){
      const a=67+5.1*j,y=136-3.3*j;
      side(ice,[a,y,a+1,y-5.2,a+4,y-6,a+3,y-.8],27,1.56,.33);
    }
  }

  function genesis(){
    crescentStock();
    prismSight();
    side(shell,[-17,82,12,104,131,102,175,85,131,64,21,60],25,5);
    side(silver,[-9,88,32,99,123,96,173,83,115,88,29,90],29,3);
    for(const a of [6,127]){
      disk(fixed,blue,a,78,29,6,3,8);
      stone(fixed,plasma,a,78,32,4,4,2);
    }
    side(ice,[-16,79,12,59,111,60,155,72,93,66,20,67],29);
    // The receiver is exposed between the short mount and the barrel nut.
    chase(fixed,silver,22,[[76,104,.1],[107,108,2.4],[136,107,1.7],[153,98,.1]],1.86);
    chase(fixed,plasma,23,[[78,102,.1],[111,105,.77],[143,103,.04]],.64);
    // A low-profile star sapphire seated in the existing receiver plate.
    disk(fixed,violet,67,80,28,16.4,3.6,32);
    hoop(fixed,gold,67,80,30,15.2,1.24);
    hoop(fixed,silver,67,80,30,13.1,.86);
    stone(fixed,core,67,80,30,12,12,3.2);
    for(const a of [52,82])stone(fixed,plasma,a,80,30,2.5,1.65,1.3);
    for(const sign of both){
      const curl=(m,x,w)=>chase(fixed,m,x,[[8,78+sign*5,.1],[42,78+sign*13,w],[81,78+sign*18,w*.64],[152,78-sign*3,.16]],1.64);
      curl(silver,30,2.2);curl(gold,31,.86);
    }
    // Fine etched paths travel over the original M4 mesh (atelier.js).
    // The inset glint is local to the gem, with no independent orbit.
    stone(fixed,plasma,67,80,33,1.14,8.8,.58);
    stone(fixed,pink,67,80,33,7.6,1.18,.61);
    // Shallow channels through the gripping area. The bright rings
    // keep their full face width but sit nearly flush under the fingers.
    shoe(violet,[82,-3,135,-3,150,-92,116,-103,96,-88],16.4,1.8,.36);
    hoop(mag,silver,116,-53,17.83,28,2.3,1,0,.29);
    hoop(mag,plasma,116,-53,18.23,36,1.7,.35,.77,.33);
    for(const s of both){
      chase(mag,silver,17.74,[[116+s*27,-13,.1],[116+s*11,-24,2],[116+s*9,-34,.2]],.86);
      chase(mag,ice,17.75,[[116+s*27,-92,.1],[116+s*11,-82,2],[116+s*9,-72,.2]],.97);
    }
    stone(mag,opal,116,-53,17.83,7,15,1.44);
    shoe(shell,[87,-106,153,-93,162,-95,163,-102,139,-112,102,-118,90,-115],0,41);
    shoe(silver,[88,-108,110,-111,148,-98,162,-96,159,-103,115,-117,94,-117],21,2.2);
    chase(mag,ice,22,[[88,-106,.14],[109,-108,2.2],[154,-95,.11]],1.61);
    stone(mag,opal,121,-108,22,6.1,3.4,2);
    return (t,wake,kick,reload,draw,fx)=>{
      plasma.emissiveIntensity=.31+fx*(.11*Math.sin(5*t)+.39*wake+.77*kick+.17*draw);
      core.emissiveIntensity=.32+.14*fx*Math.sin(t*2.4)+.52*wake+.65*kick;
    };
  }

  const animate=skin==='imperial'?royal():skin==='aurora'?genesis():thunderEagle(fixed,mag,plasma);
  fixed.finish();mag.finish();
  const materials=new Set();
  for(const part of [group,badge])part.traverse(o=>{if(o.isMesh)materials.add(o.material)});
  const polish=skin==='imperial'?null:chaseFinish(skin==='thunder'?'zeus-m4':'genesis-m4',materials,plasma,pink,view);
  const front={value:new T.Vector4()};
  const crown=skin==='thunder'?eagleCrown(group,front):null;
  if(crown)stormEnamel(materials,front);
  view.body.add(group);view.body.getObjectByName('magazine').add(badge);
  let charge=0,lastTime;
  return {group,badge,contacts:crown?.contacts,step(time,stage,fx){
    // Ease through live streak changes. A cold equip or a new life must
    // never replay a previously cached awakening.
    polish?.(time,stage,fx);
    const dt=time-lastTime;
    lastTime=time;
    const target=stage*.25;
    charge=dt>=0&&dt<.5&&stage>0?T.MathUtils.damp(charge,target,10,dt):target;
    const clip=view.clip,phase=T.MathUtils.clamp(view.seconds/view.duration(clip),0,1);
    const kick=clip.startsWith('fire')?Math.exp(-view.seconds*16):0;
    if(crown){
      const display=view.zeusDisplay||0;
      const shade=fx?(view.zeusShade||0):0;
      const dusk=dt>=0&&dt<.5&&fx?T.MathUtils.damp(front.value.y,shade,6,dt):shade;
      front.value.set(fx?time:0,dusk,charge*fx*.5,0);
      crown.update(time,clip,phase,stage,charge,kick,fx*.5,display,view.zeusAim||0);
    }
    animate(time,charge,kick,clip==='reload'?Math.sin(Math.PI*phase):0,
      clip==='select'?(1-phase)**2:0,fx*.5);
  }};
}
