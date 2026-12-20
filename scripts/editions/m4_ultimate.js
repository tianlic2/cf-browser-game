import * as T from 'three';
import {rolled,chase,cutStone,lustre} from './relief.js';

// Stations follow the original M4 grip frame in millimetres: forward = -Z,
// height = Y. Keep the actual barrel exit (592,85) and both hand guides.
// Static details share one draw per finish. Each moving carrier has a pivot.
export const m4Forms={
  imperial:'红宝石王冠与展开式白金羽翼',
  aurora:'星核与双层行星轨道',
  thunder:'分离式电磁双轨与脉冲线圈'
};

export function m4Ultimate(view,skin,assembly){
  const group=new T.Group(),badge=new T.Group();
  group.name='evolution-'+skin+'-7';
  badge.name='m4-'+skin+'-magazine';
  group.scale.setScalar(.001);badge.scale.setScalar(.001);
  const fixed=assembly(group),mag=assembly(badge);
  const metal=lustre;
  const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const gold=metal(0xe7a23b,.24),ivory=metal(0xffe8bc),wine=metal(0x4a0a18);
  const shell=metal(0x101b39),silver=metal(0xb4d3e7,.25),blue=metal(0x15346b);
  const violet=metal(0x56348e),ice=metal(0x4aded7);
  const gleam=light(0xffd478),plasma=light(0x6ffaff),pink=light(0xff83fb);
  const jewel=color=>lustre(color,.155,true);
  const ruby=jewel(0xae0718),core=jewel(0x1472be),opal=jewel(0xbb43ed);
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
    // A fluted gold crown perched on the carry handle, with a garnet
    // cabochon in a sunburst setting and ivory enamel along the comb.
    side(wine,[-235,8,-232,98,-210,108,-110,101,-78,76,-110,56,-170,48],27,4);
    const scroll=(m,x,pts,d=3)=>chase(fixed,m,x,pts,d);
    scroll(gold,30,[[-237,6,.2],[-231,82,6],[-211,107,8],[-152,109,5],[-82,86,.2]]);
    scroll(ivory,31,[[-226,32,.3],[-208,74,6],[-168,91,8],[-95,79,.3]]);
    scroll(gold,31,[[-222,18,.1],[-184,55,3],[-143,63,4],[-74,76,.3]]);
    for(let i=0;i<5;i++){
      const x=-211+17*i,y=63+5*i;
      scroll(gold,34,[[x,y,.1],[x+7,y+14,3.6],[x+2,y+31-i*4,.1]],1.5);
    }
    stone(fixed,ruby,-160,81,35,12,9,4);
    // A freestanding coronet. Separate swept arches leave real openings
    // between the prongs, with a continuous circlet on the carry handle.
    side(wine,[-19,138,-14,151,40,154,62,161,80,155,132,151,143,137],0,28);
    scroll(gold,16,[[-21,143,1],[21,147,4],[62,152,6],[103,147,4],[145,143,1]],3);
    scroll(ivory,16,[[-20,139,.3],[41,140,1.9],[75,141,2.1],[145,139,.4]],1.5);
    for(const sign of both){
      const mirrored=pts=>pts.map(([x,y,w])=>[62+sign*x,y,w]);
      scroll(gold,15,mirrored([[0,155,3],[16,170,5],[10,190,4],[0,208,.35]]));
      scroll(ivory,16,mirrored([[8,153,1],[28,165,4.5],[41,186,.4]]));
      scroll(gold,15,mirrored([[20,150,.3],[44,157,4],[45,174,3],[41,186,.2]]));
      scroll(gold,14,mirrored([[42,149,.5],[69,157,5],[85,178,.4]]));
      scroll(gold,14,mirrored([[76,145,2],[75,160,3],[85,178,.4]]));
      stone(fixed,ruby,62+sign*41,166,16,6,10,4);
      for(let j=0;j<5;j++)stone(fixed,gleam,62+sign*(13+13*j),148-j,19,1.6,2.4,1.6);
    }
    stone(fixed,gold,62,176,16,11,24,7);stone(fixed,ruby,62,176,22,8.4,19,6);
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
    side(wine,[165,89,197,61,306,55,360,77,343,107,224,112],33,5);
    scroll(gold,37,[[161,85,.2],[214,64,5],[288,62,6],[355,85,.2]]);
    scroll(ivory,38,[[174,97,.1],[204,83,5],[259,76,8],[321,84,.2]]);
    for(let j=0;j<6;j++){
      const a=194+j*18;
      scroll(gold,39,[[a,69,.15],[a+12,79,3.1],[a+23,82,.3]],1.4);
    }
    const fans=[];
    for(const sign of both){
      const fan=pivot('m4-seraph-fan',345,88,sign*41);
      for(let j=0;j<6;j++){
        const length=216-14*j,angle=.29+.174*j,offset=j*3;
        const vein=(mat,x,pts,depth)=>chase(fan,mat,offset+x,
          pts.map(([u,v,r])=>[-length*u*Math.cos(angle)+v*Math.sin(angle),length*u*Math.sin(angle)+v*Math.cos(angle),r]),depth,[sign]);
        vein(gold,0,[[0,0,2],[.23,6,12],[.56,5,14],[.81,-1,8],[1,5,.14]],4.2);
        vein(ivory,3.4,[[.08,2,.3],[.3,7,10],[.55,6,12.4],[.81,.5,5],[.98,4,.15]],3);
        vein(gold,6.3,[[.05,1,.1],[.37,4,1.6],[.79,0,.9],[.93,2,.1]],1);
        for(let i=0;i<3;i++){
          const u=.24+i*.12;
          vein(gold,6,[[u,4,.1],[u+.08,8,.85],[u+.17,13,.1]],.6);
        }
      }
      fan.finish();fans.push({fan,sign});
    }
    disk(fixed,wine,343,88,46,23,17,32);
    hoop(fixed,gold,343,88,56,21,2.7);
    stone(fixed,ruby,343,88,56,17,21,8);
    band(wine,422,550,20,23);band(gold,421,441,24,21,28);
    for(let i=0;i<5;i++)band(i%2?gold:ivory,447+i*18,459+i*18,25,24,12);
    band(gold,534,564,25,32,28);band(wine,564,570,31);band(gold,570,574,34);
    scroll(gold,24,[[424,84,.2],[462,99,5],[506,94,7],[567,81,.15]]);
    scroll(wine,25,[[447,77,.2],[485,86,4],[517,83,5],[550,71,.25]]);
    shoe(wine,[79,2,141,2,150,-89,120,-102,91,-99],18,3);
    shoe(gold,[84,-1,94,1,107,-74,120,-90,139,-70,134,0,141,-2,148,-78,120,-100,99,-84],21,3);
    hoop(mag,gold,116,-44,22,18,2,1.66);
    stone(mag,ruby,116,-44,23,12,24,5);
    for(const sign of both)chase(mag,ivory,24,[[116,-92,.2],[116+sign*18,-73,3],[116+sign*21,-46,.1]],1.5);
    foot(gold,ivory);
    return (t,wake,kick,reload,draw)=>{
      for(const {fan,sign} of fans){
        fan.node.rotation.x=.085*wake+.047*kick-.12*reload-.19*draw;
        fan.node.rotation.y=-sign*(.112-.035*wake);
        fan.node.rotation.z=-sign*(.17+.16*wake+.09*kick+.13*reload);
      }
      ruby.emissiveIntensity=.14+.31*wake+.58*kick;
    };
  }

  function genesis(){
    // A miniature armillary sphere. The outer track, eccentric meridian
    // and satellites turn on independent axes around a faceted star.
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
    hoop(fixed,plasma,67,79,31,27,2.5);
    stone(fixed,opal,67,79,33,8,20,5);
    stone(fixed,silver,67,79,34,21,5,5);
    side(shell,[161,85,191,56,308,50,358,77,352,107,207,116],35,5);
    side(ice,[154,83,201,59,283,54,320,64,226,68],39,4);
    const centre=261,cy=89;
    disk(fixed,violet,centre,cy,39,47,8,32);
    disk(fixed,shell,centre,cy,44,42,4);
    for(const sign of both){
      const orb=new T.IcosahedronGeometry(1,2).scale(15,33,33);
      fixed.add(orb,core,sign*49,cy,-centre);
    }
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      const wind=(u,r,w)=>[centre+Math.cos(t+u)*r,cy+Math.sin(t+u)*r,w];
      chase(fixed,i%3?ice:silver,46,[wind(0,33,.12),wind(.29,45,3),wind(.34,55,1.9),wind(.25,63,.12)],2.6);
    }
    hoop(fixed,silver,centre,cy,50,40,2);
    hoop(fixed,plasma,centre,cy,58,34,1.6);
    stone(fixed,silver,centre,cy,65,4,25,2);
    stone(fixed,silver,centre,cy,65,22,4,2);
    stone(fixed,opal,centre,cy,68,8,8,3);
    const ecliptic=pivot('m4-ecliptic',centre,cy);
    hoop(ecliptic,silver,0,0,49,87,3.6,1,0,.23,2.6);
    hoop(ecliptic,ice,0,0,49,87,3.6,1,0,3.37,2.6);
    hoop(ecliptic,plasma,0,0,49,80,1.35);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      stone(ecliptic,i%3?plasma:silver,87*Math.cos(a),87*Math.sin(a),52,i%3?2:4,i%3?2:4,2);
    }
    for(const sign of both){
      disk(ecliptic,violet,87*sign,0,50,11,7,10);
      stone(ecliptic,opal,87*sign,0,56,7,9,4);
    }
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
    stone(mag,opal,116,-53,24,7,15,6);foot(ice,plasma);
    return (t,wake,kick,reload,draw,fx)=>{
      ecliptic.node.rotation.x=fx*t*.44+.68*reload+.41*draw;
      orbit.node.rotation.x=.46+fx*.23*Math.sin(t*.94)+.49*wake+.21*kick;
      orbit.node.scale.setScalar(1+.08*wake+.04*kick-.13*draw);
      ecliptic.node.scale.setScalar(1+.10*wake+.09*reload+.05*kick);
      core.emissiveIntensity=.32+.14*fx*Math.sin(t*2.4)+.52*wake+.65*kick;
    };
  }

  function zeus(){
    const copper=metal(0xe28b44,.22);
    // Suspended conductors travel through an open split shell. The return
    // paths follow the comb before folding back at the heel.
    side(shell,[-239,12,-242,96,-218,117,-134,109,-81,85,-114,59,-190,45],27,5);
    chase(fixed,silver,31,[[-242,7,.3],[-234,90,6],[-203,117,8],[-135,109,5],[-83,81,.4]],4);
    chase(fixed,blue,32,[[-235,22,.2],[-205,48,7],[-142,58,6],[-85,78,.3]],4);
    for(let j=0;j<5;j++){
      const x=-217+j*20,y=51+j*3;
      chase(fixed,copper,32,[[x,y,.3],[x+11,y+13,4],[x+10,89,4],[x+18,104-j*1.5,.25]],3);
      chase(fixed,plasma,35,[[x+4,y+4,.1],[x+12,y+15,1.6],[x+12,87,1.4],[x+15,96,.1]],1);
    }
    side(shell,[-18,68,8,102,120,99,154,83,129,58,56,44],25,5);
    chase(fixed,silver,28,[[-25,69,.1],[4,101,5],[97,102,5],[146,90,.3]]);
    chase(fixed,blue,27,[[-13,68,.2],[44,52,6],[118,57,5],[151,82,.3]]);
    hoop(fixed,copper,70,76,31,32,2.6,1,0,.18,2.58);
    hoop(fixed,copper,70,76,31,32,2.6,1,0,3.32,2.58);
    disk(fixed,blue,70,76,29,25,5);
    for(let j=0;j<12;j++){
      const t=j*tau/12;
      disk(fixed,j%3?copper:plasma,70+27*Math.cos(t),76+27*Math.sin(t),33,1.7,2,8);
    }
    side(copper,[38,64,76,108,94,108,72,82,104,82,50,35,67,66],35,3);
    side(plasma,[48,68,78,103,84,103,65,79,94,79,60,47,75,69],37,1.3);
    side(blue,[156,87,201,117,302,116,354,93,323,54,208,48],35,5);
    for(let i=0;i<7;i++){
      const x=184+i*21,rise=12*Math.sin(i*.52);
      chase(fixed,copper,39,[[x,58-rise,.2],[x+11,74,5],[x+9,96,6],[x+18,115+rise,.3]],4);
      chase(fixed,plasma,43,[[x+7,65-rise,.1],[x+12,76,1.9],[x+11,98,2],[x+16,110+rise,.2]],1.3);
    }
    for(const sign of both){
      const rail=(m,x,o,w)=>chase(fixed,m,x,[[148,86,.25],[208,85+sign*(33+o),w],
        [261,85+sign*(42+o),w*.87],[320,85+sign*(32+o),w],[368,86,.2]],3.2);
      rail(shell,40,0,8.5);rail(silver,43,1,5.5);rail(blue,46,2,2.4);
    }
    band(shell,409,557,20);band(copper,412,433,29);band(copper,536,559,26);
    for(let j=0;j<7;j++){
      const a=431+j*15;
      band(j%2?blue:plasma,a,a+7,23,23,12);
    }
    const sliders=[];
    for(const sign of both){
      const rail=pivot(sign>0?'m4-upper-rail':'m4-lower-rail',0,85);
      // Reflect the enclosure about the bore, leaving the discharge gap open.
      const jaw=(mat,profile,x,d)=>panel(rail,mat,profile.map((v,i)=>i%2?v*sign:v),x,d);
      jaw(shell,[309,18,358,54,412,61,493,45,552,59,582,38,564,27,473,26,378,27,343,13],25,20);
      const spar=(m,x,points,d)=>chase(rail,m,x,points.map(([a,h,w])=>[a,sign*h,w]),d);
      spar(silver,36,[[312,23,.2],[365,57,7],[411,61,8],[482,49,6],[552,57,7],[578,37,.2]],4);
      spar(blue,39,[[329,25,.3],[380,49,6],[437,47,7],[496,40,4],[571,36,.2]],4);
      spar(plasma,41,[[351,25,.25],[387,33,2.7],[491,31,1.8],[540,33,3],[574,41,.1]],1.6);
      spar(copper,42,[[490,40,.2],[532,49,3],[557,56,5],[581,38,.2]],3);
      for(let i=0;i<5;i++){
        const x=371+i*15;
        jaw(shell,[x,42,x+6,53,x+12,53,x+6,42],43,2);
      }
      for(const a of [361,459,550]){
        const h=(a===459?40:44)*sign;
        disk(rail,shell,a,h,43,6,3,16);
        disk(rail,copper,a,h,45,4.5,2,16);
        disk(rail,blue,a,h,46,2.7,2,6);
      }
      rail.finish();sliders.push({rail,sign});
    }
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
    foot(blue,copper);
    return (t,wake,kick,reload,draw,fx)=>{
      for(const {rail,sign} of sliders){
        rail.node.position.y=85+sign*(wake*11+kick*5+reload*4);
        rail.node.position.z=draw*26+kick*19+reload*13-wake*6;
      }
      plasma.color.setHex(0x6ffaff).multiplyScalar(.85+fx*.14*Math.sin(11*t)+.46*wake+1.1*kick);
    };
  }

  const animate=skin==='imperial'?royal():skin==='aurora'?genesis():zeus();
  fixed.finish();mag.finish();
  view.body.add(group);view.body.getObjectByName('magazine').add(badge);
  let charge=0,lastTime;
  return {group,badge,step(time,stage,fx){
    // Ease through live streak changes. A cold equip or a new life must
    // never replay a previously cached awakening.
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
