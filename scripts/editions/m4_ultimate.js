import * as T from 'three';
import {chaseFinish} from './intaglio.js';
import {rolled,chase,cutStone,lustre,luminousWire} from './relief.js';

// Stations follow the original M4 grip frame in millimetres: forward = -Z,
// height = Y. Keep the actual barrel exit (592,85) and both hand guides.
// Static details share one draw per finish. Each moving carrier has a pivot.
export const m4Forms={
  imperial:'红宝石镶座与贴身金丝嵌纹',
  aurora:'星核与双层行星轨道',
  thunder:'鎏金雷纹与内嵌电弧'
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
  function pivot(name,a,y,x=0){
    const node=new T.Group();node.name=name;group.add(node);node.position.set(x,y,-a);
    return {node,...assembly(node)};
  }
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
  function hoop(target,m,a,y,x,r,t,stretch=1,tilt=0,start=0,span=tau){
    // Spin in the side elevation. The near and far ornament have the same
    // sweep in model space, including when the gun is viewed from the left.
    const g=new T.TorusGeometry(r,t,6,64,span).rotateZ(start).scale(1,stretch,1)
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

  function genesis(){
    // A miniature armillary sphere. The outer track, eccentric meridian
    // and satellites turn on independent axes around a faceted star.
    // Slender crescent butt cap follows the same elliptical sweep as the dial.
    side(shell,[-261,-12,-267,17,-267,93,-249,117,-170,121,-99,98,-90,85,-205,85,-231,58,-244,3],0,51);
    chase(fixed,silver,28,[[-259,-7,.24],[-263,72,4],[-249,111,5],[-186,120,3.3],[-109,100,.16]],3);
    chase(fixed,gold,28,[[-252,3,.2],[-254,69,2],[-243,103,1.9],[-161,112,.2]],2);
    side(violet,[-235,18,-229,98,-203,112,-114,102,-77,84,-100,66,-181,53],28,4);
    chase(fixed,ice,31,[[-237,8,.3],[-228,87,5],[-200,110,6],[-155,107,4],[-84,82,.25]],3);
    chase(fixed,silver,31,[[-236,16,.25],[-215,45,3],[-183,57,2],[-103,69,.3]],2);
    chase(fixed,ice,33,[[-206,91,.3],[-190,105,2],[-151,110,2.5],[-110,99,.1]],1.3);
    hoop(fixed,silver,-161,78,33,54,3.3,.33,.24);
    hoop(fixed,plasma,-161,78,34,45,1.6,.24,-.44);
    hoop(fixed,silver,-161,78,36,13,1.25,1.16);
    stone(fixed,opal,-161,78,37,12,14,6);
    for(const [a,y,r] of [[-200,87,4],[-133,93,3],[-117,70,2],[-183,65,2]])disk(fixed,plasma,a,y,36,r,2);
    side(shell,[-17,82,12,104,131,102,175,85,131,64,21,60],25,5);
    side(silver,[-9,88,32,99,123,96,173,83,115,88,29,90],29,3);
    for(const a of [6,127]){
      disk(fixed,blue,a,78,29,6,3,8);
      stone(fixed,plasma,a,78,32,4,4,2);
    }
    side(ice,[-16,79,12,59,111,60,155,72,93,66,20,67],29);
    chase(fixed,gold,17,[[5,151,.1],[38,149,1.6],[99,146,1.1],[130,146,.15]],1.65);
    hoop(fixed,gold,67,79,31,24,1.85);
    hoop(fixed,plasma,67,79,31,19,.86,.6,-.54);
    for(const sign of both){
      const curl=(m,x,w)=>chase(fixed,m,x,[[8,78+sign*5,.1],[42,78+sign*13,w],[81,78+sign*18,w*.64],[152,78-sign*3,.16]],1.64);
      curl(silver,30,2.2);curl(gold,31,.86);
    }
    stone(fixed,opal,67,79,33,8,20,5);
    stone(fixed,silver,67,79,34,21,5,5);
    side(shell,[161,85,191,56,308,50,358,77,352,107,207,116],35,5);
    side(ice,[154,83,201,59,283,54,320,64,226,68],39,4);
    const centre=261,cy=89;
    disk(fixed,violet,centre,cy,39,46,8,48);
    disk(fixed,shell,centre,cy,44,42,4);
    for(const sign of both){
      const orb=new T.IcosahedronGeometry(1,2).scale(15,33,33);
      fixed.add(orb,core,sign*49,cy,-centre);
    }
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      const wind=(u,r,w)=>[centre+Math.cos(t+u)*r,cy+Math.sin(t+u)*r,w];
      chase(fixed,i%3?ice:gold,46,[wind(0,32,.12),wind(.29,41,2.7),wind(.58,44,1.5),wind(.78,46,.12)],2.6);
    }
    hoop(fixed,gold,centre,cy,48,40,1.5);
    hoop(fixed,plasma,centre,cy,58,34,1.6);
    stone(fixed,silver,centre,cy,65,4,25,2);
    stone(fixed,silver,centre,cy,65,22,4,2);
    stone(fixed,opal,centre,cy,68,8,8,3);
    const ecliptic=pivot('m4-ecliptic',centre,cy);
    hoop(ecliptic,gold,0,0,49,87,2.6,1,0,.23,2.6);
    hoop(ecliptic,ice,0,0,49,87,2.6,1,0,3.37,2.6);
    hoop(ecliptic,plasma,0,0,49,80,1.35);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      stone(ecliptic,i%3?plasma:silver,87*Math.cos(a),87*Math.sin(a),52,i%3?2:4,i%3?2:4,2);
    }
    for(const sign of both){
      disk(ecliptic,violet,87*sign,0,50,11,7,10);
      stone(ecliptic,opal,87*sign,0,56,7,9,4);
    }
    hoop(ecliptic,silver,0,0,50,74,1.15);
    hoop(ecliptic,violet,0,0,48,85,5);
    hoop(ecliptic,silver,0,0,50,90,1.45);
    ecliptic.finish();
    const orbit=pivot('m4-meridian',centre,cy);
    hoop(orbit,ice,0,0,68,108,3.5,.36);
    hoop(orbit,plasma,0,0,69,103,1.9,.32);
    disk(orbit,silver,102,1,70,9,5);
    disk(orbit,pink,-103,0,70,6,5);
    orbit.finish();
    // Separate, suspended transverse rings frame the exposed barrel.
    band(violet,423,553,16,12);
    for(const [a,r] of [[425,27],[459,35],[497,31],[533,24],[555,18]]){
      fixed.add(new T.TorusGeometry(r,3,6,40),silver,0,85,-a);
      fixed.add(new T.TorusGeometry(r-4,1.7,6,40),plasma,0,85,-a);
      for(const s of both)fixed.add(new T.OctahedronGeometry(5),pink,0,85+r*s,-a);
    }
    for(const sign of both)chase(fixed,ice,17,[[418,85,.1],[462,85+sign*20,2.4],[501,85+sign*18,2.1],[566,85,.1]],2);
    band(ice,551,563,19,14);band(silver,573,587,17,20);
    shoe(violet,[82,-3,135,-3,150,-92,116,-103,96,-88],18);
    hoop(mag,silver,116,-53,21,28,2.3);
    hoop(mag,plasma,116,-53,22,36,1.7,.35,.77);
    for(const s of both){
      chase(mag,silver,22,[[116+s*27,-13,.1],[116+s*11,-24,2],[116+s*9,-34,.2]],1.65);
      chase(mag,ice,23,[[116+s*27,-92,.1],[116+s*11,-82,2],[116+s*9,-72,.2]],1.65);
    }
    stone(mag,opal,116,-53,24,7,15,6);foot(violet,gold);
    return (t,wake,kick,reload,draw,fx)=>{
      ecliptic.node.rotation.x=fx*t*.44+.68*reload+.41*draw;
      orbit.node.rotation.x=.46+fx*.23*Math.sin(t*.94)+.49*wake+.21*kick;
      orbit.node.scale.setScalar(.87+.04*wake+.03*kick-.08*draw);
      ecliptic.node.scale.setScalar(.92+.045*wake+.035*reload+.02*kick);
      core.emissiveIntensity=.32+.14*fx*Math.sin(t*2.4)+.52*wake+.65*kick;
    };
  }

  function zeus(){
    const copper=metal(0xdeaa56,.215);
    // Flush, overlapping plates. The discharge runs along the milled seams.
    side(shell,[-277,-16,-269,97,-241,120,-125,110,-81,85,-96,58,-202,54,-239,33,-250,-18],0,56);
    side(blue,[-272,-17,-247,-23,-186,-7,-99,39,-87,67,-116,49,-200,6,-249,-7],0,44);
    side(blue,[-277,-16,-269,97,-244,113,-242,97,-256,-20],29,4);
    chase(fixed,copper,32,[[-266,-17,.3],[-267,19,2.7],[-257,95,3],[-221,113,.25]],2);
    chase(fixed,silver,24,[[-260,-19,.1],[-234,-16,2],[-189,-3,2],[-103,44,.1]],2);
    const line=(m,x,v,d=2)=>chase(fixed,m,x,v,d);
    line(silver,29,[[-244,-7,.1],[-243,93,4],[-223,111,5],[-131,107,3],[-79,84,.1]],3);
    line(copper,30,[[-247,21,.3],[-217,52,3],[-167,58,3],[-98,65,.1]]);
    line(blue,30,[[-240,15,.3],[-219,60,9],[-157,74,13],[-98,79,.1]],4);
    line(copper,33,[[-242,34,.1],[-211,63,2],[-150,82,2.8],[-94,80,.2]]);
    line(plasma,33,[[-219,48,.1],[-166,71,1.3],[-183,59,1],[-107,80,.12]],1);
    stone(fixed,core,-202,63,33,11,9,4);
    side(shell,[-24,69,7,104,128,103,158,84,132,55,55,44],25,5);
    line(silver,28,[[-24,69,.1],[4,101,4],[97,102,3],[152,88,.3]]);
    line(copper,28,[[-16,66,.1],[44,51,3],[108,56,3],[155,82,.2]]);
    line(copper,17,[[3,152,.1],[43,150,1.9],[107,146,1.4],[133,145,.2]],1.3);
    for(const sign of both){
      line(blue,29,[[70+sign*86,82,.1],[70+sign*51,79,9],[70+sign*20,72,6],[70,75,.12]],3);
      line(silver,31,[[70+sign*74,83,.1],[70+sign*39,86,2.3],[70+sign*16,92,.3]]);
      line(plasma,32,[[70+sign*70,81,.1],[70+sign*34,78,1.2],[70+sign*43,72,.8],[70,76,.18]],1);
    }
    disk(fixed,shell,70,76,30,24,6,12);
    hoop(fixed,copper,70,76,33,22,1.7);
    stone(fixed,core,70,76,34,18,19,4);
    side(copper,[55,73,76,97,83,97,71,80,86,80,59,52,69,73],39,2);
    side(plasma,[61,75,78,94,68,78,81,78,64,60,73,75],40,1);
    side(shell,[154,83,195,116,290,118,359,93,336,53,277,33,223,35,175,55],34,6);
    for(const sign of both){
      const ridge=(m,x,o,w)=>line(m,x,[[154,84,.16],[201,81+sign*(29+o),w],
        [266,80+sign*(39+o),w*.74],[321,81+sign*(28+o),w],[362,87,.2]],3);
      ridge(blue,37,0,7);ridge(silver,39,1,3.7);ridge(copper,41,-3,1.27);
    }
    for(let i=0;i<5;i++){
      const a=169+i*31,h=25-2.5*Math.abs(i-2);
      side(i%2?blue:shell,[a,84+h,a+39,84+h-3,a+59,83,a+25,81-h,a-2,80-h,a+30,83],38,4);
      for(const sign of both){
        line(copper,41,[[a+1,83+sign*h,.14],[a+23,83+sign*(h-6),2.6],[a+39,84+sign*5,1.6],[a+46,84,.18]]);
        line(plasma,41,[[a+9,83+sign*(h-7),.1],[a+25,84+sign*8,1.3],[a+33,84,.1]],1);
      }
    }
    stone(fixed,core,318,84,41,18,10,4);
    stone(fixed,plasma,318,84,45,10,3,1.4);
    // Retain the original muzzle and front sight. No moving barrel shrouds.
    band(blue,411,429,15,12,32);band(copper,411,414,15,15,32);
    band(silver,520,534,12,14,32);band(copper,534,537,14,14,32);
    shoe(shell,[76,1,144,1,158,-101,92,-113],18,4);
    for(const s of both){
      chase(mag,silver,21,[[116+s*35,0,.2],[116+s*31,-30,2],[116+s*30,-86,1.6],[116+s*19,-105,.13]],1.4);
    }
    for(let i=0;i<3;i++){
      const y=-22-i*25,x=85+i*3;
      chase(mag,i===0?copper:silver,21,[[x-3,y+4,.3],[x+18,y-6,4.5],[x+36,y+1,4],[x+52,y+8,.25]],2.7);
      chase(mag,blue,22,[[x,y-4,.3],[x+16,y-13,2],[x+47,y,.35]],1.8);
    }
    shoe(plasma,[141,-6,146,-6,155,-94,150,-94],23,2);
    side(blue,[160,81,185,57,239,35,304,36,349,64,333,45,300,25,251,20,192,34],0,49);
    line(copper,26,[[165,75,.1],[197,37,2],[258,24,3],[303,29,2],[337,48,.1]]);
    shoe(shell,[84,-96,160,-84,173,-99,176,-133,163,-145,103,-154,87,-142],0,45);
    shoe(blue,[87,-110,164,-96,174,-124,162,-139,106,-148,91,-140],24,3);
    chase(mag,copper,26,[[88,-113,.3],[107,-120,3],[153,-111,3],[169,-101,.1]],2);
    chase(mag,silver,26,[[90,-132,.3],[109,-146,3],[161,-137,3],[175,-126,.2]],2);
    chase(mag,plasma,26,[[96,-127,.1],[119,-134,1.5],[160,-126,.1]],1.2);
    return (t,wake,kick,reload,draw,fx)=>{
      plasma.emissiveIntensity=.37+fx*.12*Math.sin(11*t)+.37*wake+1.1*kick;
    };
  }

  const animate=skin==='imperial'?royal():skin==='aurora'?genesis():zeus();
  fixed.finish();mag.finish();
  const materials=new Set();
  for(const part of [group,badge])part.traverse(o=>{if(o.isMesh)materials.add(o.material)});
  const polish=skin==='imperial'?null:chaseFinish(skin==='thunder'?'zeus':'genesis',materials,plasma,pink,view);
  view.body.add(group);view.body.getObjectByName('magazine').add(badge);
  let charge=0,lastTime;
  return {group,badge,step(time,stage,fx){
    // Ease through live streak changes. A cold equip or a new life must
    // never replay a previously cached awakening.
    polish?.(time,stage,fx);
    const dt=time-lastTime;
    lastTime=time;
    const target=stage*.25;
    charge=dt>=0&&dt<.5&&stage>0?T.MathUtils.damp(charge,target,10,dt):target;
    const clip=view.clip,phase=T.MathUtils.clamp(view.seconds/view.duration(clip),0,1);
    const kick=clip.startsWith('fire')?Math.exp(-view.seconds*16):0;
    animate(time,charge,kick,clip==='reload'?Math.sin(Math.PI*phase):0,
      clip==='select'?(1-phase)**2:0,fx*.5);
  }};
}
