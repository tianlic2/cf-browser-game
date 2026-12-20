import * as T from 'three';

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
  const metal=(color,roughness=.27)=>new T.MeshStandardMaterial({color,metalness:.64,roughness});
  const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const gold=metal(0xffba3e,.22),ivory=metal(0xfff3cf),wine=metal(0x710d20);
  const shell=metal(0x101b39),silver=metal(0xc5ebff,.22),blue=metal(0x2751a0);
  const violet=metal(0x56348e),ice=metal(0x4aded7);
  const gleam=light(0xffebaf),plasma=light(0x6ffaff),pink=light(0xff83fb);
  const jewel=(color)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.41,
    roughness:.14,metalness:.3,flatShading:true});
  const ruby=jewel(0xe81326),core=jewel(0x1faafc);
  const both=[-1,1],tau=2*Math.PI;
  function pivot(name,a,y,x=0){
    const node=new T.Group();node.name=name;group.add(node);node.position.set(x,y,-a);
    return {node,...assembly(node)};
  }
  // Side panels are bevelled extrusions. An offset of zero spans the centre.
  function panel(target,m,xy,x,depth=3,b=.65){
    const p=new T.Shape();
    p.moveTo(xy[0],xy[1]);
    for(let j=2;j<xy.length;j+=2)p.lineTo(xy[j],xy[j+1]);
    p.closePath();
    const g=new T.ExtrudeGeometry(p,{depth,bevelSize:b,bevelThickness:b,bevelSegments:1,curveSegments:1});
    g.rotateY(Math.PI/2);
    if(x===0)target.add(g,m,-depth/2,0,0);
    else for(const sign of both)target.add(g.clone(),m,sign*x-depth/2,0,0);
  }
  function disk(target,m,a,y,x,r,d,sides=32){
    for(const sign of both)target.add(new T.CylinderGeometry(r,r,d,sides),m,x*sign,y,-a,0,0,Math.PI/2);
  }
  function stone(target,m,a,y,x,r,h,thick){
    for(const sign of both)target.add(new T.OctahedronGeometry(1).scale(thick,h,r),m,sign*x,y,-a);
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
    side(wine,[-236,5,-232,100,-213,112,-113,108,-72,79,-98,61,-173,52],28,5);
    side(gold,[-238,0,-235,102,-215,121,-119,116,-79,91,-131,102,-216,97,-223,14],32);
    side(ivory,[-219,90,-119,94,-91,78,-154,75,-205,52,-219,32],33);
    for(let i=0;i<3;i++){
      const x=-214+i*19;
      side(gold,[x,74,x+38,83,x+27,74,x+3,63],36,2);
    }
    side(gold,[-19,141,-33,183,3,162,19,183,36,165,62,205,88,165,106,182,121,161,150,178,137,139],13,5);
    side(wine,[-13,147,-22,168,5,155,19,173,38,156,62,192,87,156,105,172,119,154,140,166,132,144],17,2);
    side(ivory,[-16,143,14,151,62,144,105,150,136,143,127,138,-11,139],19,3);
    // Link the two tiara faces across the top of the carry handle.
    side(gold,[-12,140,133,140,130,147,-10,147],0,30);
    for(const a of [19,105]){
      stone(fixed,gold,a,161,20,6,11,3);
      stone(fixed,gleam,a,161,23,2,6,2);
    }
    stone(fixed,gold,62,171,20,16,25,5);
    stone(fixed,ruby,62,171,24,11,20,6);
    stone(fixed,gleam,62,180,28,2,6,1);
    for(const a of [3,121])stone(fixed,gleam,a,150,22,5,7,3);
    disk(fixed,wine,66,74,26,34,7,12);
    disk(fixed,gold,66,74,31,29,5,12);
    disk(fixed,wine,66,74,35,24,4,12);
    stone(fixed,ruby,66,74,39,20,25,10);
    for(let j=0;j<12;j++){
      const theta=j*tau/12;
      stone(fixed,gleam,66+28*Math.cos(theta),74+28*Math.sin(theta),35,1.9,2.7,1.5);
    }
    side(wine,[162,89,189,58,313,53,362,78,350,110,194,113],34,6);
    for(let j=0;j<3;j++){
      const a=199+j*28;
      side(gold,[a,66,a+13,78,a+22,78,a+9,66],39,2);
    }
    side(gold,[163,86,193,62,303,58,367,82,308,75,224,81],38);
    side(ivory,[173,93,204,82,294,80,252,96,209,106],39);
    const fans=[];
    for(const sign of both){
      const fan=pivot('m4-seraph-fan',345,88,sign*41);
      for(let j=0;j<6;j++){
        const length=181-13*j,angle=.36+.155*j;
        const path=points=>points.flatMap(([u,v])=>[
          -length*u*Math.cos(angle)+v*Math.sin(angle),length*u*Math.sin(angle)+v*Math.cos(angle)]);
        const leaf=(m,pts,offset,d)=>{
          const shape=new T.Shape(),xy=path(pts);
          shape.moveTo(xy[0],xy[1]);
          for(let k=2;k<xy.length;k+=2)shape.lineTo(xy[k],xy[k+1]);
          shape.closePath();
          const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.7,bevelThickness:.7,bevelSegments:1})
            .rotateY(Math.PI/2);
          fan.add(g,m,sign*(j*3+offset)-d/2,0,0);
        };
        leaf(gold,[[0,-5],[.55,-14],[.86,-8],[1,0],[.51,14],[.13,10]],0,4);
        leaf(ivory,[[.1,-2],[.55,-10],[.94,0],[.46,10],[.14,7]],3,1.5);
        leaf(gold,[[.1,-2],[.82,0],[.28,2]],4.4,1);
      }
      fan.finish();fans.push({fan,sign});
    }
    disk(fixed,gold,343,88,46,23,17,10);
    stone(fixed,ruby,343,88,56,17,21,8);
    band(wine,422,550,20,23);band(gold,421,441,30,25,10);
    for(let i=0;i<5;i++)band(i%2?gold:ivory,447+i*18,459+i*18,25,24,12);
    band(gold,534,564,25,35,10);band(wine,564,570,31);band(gold,570,574,34);
    side(ivory,[439,92,516,109,555,100,527,90,463,80],22,5);
    side(gold,[448,85,523,98,556,89,525,80],26,2);
    shoe(wine,[79,2,141,2,150,-89,120,-102,91,-99],18,3);
    shoe(gold,[84,-1,94,1,107,-74,120,-90,139,-70,134,0,141,-2,148,-78,120,-100,99,-84],21,3);
    stone(mag,ruby,116,-44,23,14,29,5);foot(gold,ivory);
    return (t,wake,kick,reload,draw)=>{
      for(const {fan,sign} of fans){
        fan.node.rotation.x=.17*wake+.075*kick-.18*reload-.31*draw;
        fan.node.rotation.z=-sign*(.26+.43*wake+.14*kick+.23*reload);
      }
      ruby.emissiveIntensity=.36+.65*wake+kick;
    };
  }

  function genesis(){
    // A miniature armillary sphere. The outer track, eccentric meridian
    // and satellites turn on independent axes around a faceted star.
    side(violet,[-235,18,-229,98,-203,112,-114,102,-77,84,-100,66,-181,53],28,4);
    side(ice,[-235,6,-230,100,-202,119,-132,104,-197,105,-219,92,-219,24],31,3);
    hoop(fixed,silver,-161,78,33,54,3.3,.33,.24);
    hoop(fixed,plasma,-161,78,34,45,1.6,.24,-.44);
    stone(fixed,pink,-161,78,37,12,14,6);
    for(const [a,y,r] of [[-200,87,4],[-133,93,3],[-117,70,2],[-183,65,2]])disk(fixed,plasma,a,y,36,r,2);
    side(shell,[-17,82,12,104,131,102,175,85,131,64,21,60],25,5);
    side(silver,[-9,88,32,99,123,96,173,83,115,88,29,90],29,3);
    for(const a of [6,127]){
      disk(fixed,blue,a,78,29,6,3,8);
      stone(fixed,plasma,a,78,32,4,4,2);
    }
    side(ice,[-16,79,12,59,111,60,155,72,93,66,20,67],29);
    hoop(fixed,plasma,67,79,31,27,2.5);
    stone(fixed,pink,67,79,33,8,20,5);
    stone(fixed,plasma,67,79,34,21,5,5);
    side(shell,[161,85,191,56,308,50,358,77,352,107,207,116],35,5);
    side(ice,[154,83,201,59,283,54,320,64,226,68],39,4);
    const centre=261,cy=89;
    disk(fixed,violet,centre,cy,39,47,8,32);
    disk(fixed,shell,centre,cy,44,42,4);
    for(const sign of both){
      const orb=new T.IcosahedronGeometry(1,1).scale(15,33,33);
      fixed.add(orb,core,sign*49,cy,-centre);
    }
    hoop(fixed,silver,centre,cy,50,40,2);
    hoop(fixed,plasma,centre,cy,58,34,1.6);
    stone(fixed,plasma,centre,cy,65,4,25,2);
    stone(fixed,plasma,centre,cy,65,22,4,2);
    stone(fixed,pink,centre,cy,68,8,8,3);
    const ecliptic=pivot('m4-ecliptic',centre,cy);
    hoop(ecliptic,silver,0,0,49,77,3.3,1,0,.23,2.6);
    hoop(ecliptic,ice,0,0,49,77,3.3,1,0,3.37,2.6);
    hoop(ecliptic,plasma,0,0,49,70,1.25);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      stone(ecliptic,i%3?plasma:silver,77*Math.cos(a),77*Math.sin(a),52,i%3?2:4,i%3?2:4,2);
    }
    for(const sign of both){
      disk(ecliptic,violet,77*sign,0,50,11,7,10);
      stone(ecliptic,pink,77*sign,0,56,7,9,4);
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
    band(ice,551,563,19,14);band(silver,573,587,17,20);
    shoe(violet,[82,-3,135,-3,150,-92,116,-103,96,-88],18);
    hoop(mag,silver,116,-53,21,28,2.3);
    hoop(mag,plasma,116,-53,22,36,1.7,.35,.77);
    stone(mag,pink,116,-53,24,7,15,6);foot(ice,plasma);
    return (t,wake,kick,reload,draw,fx)=>{
      ecliptic.node.rotation.x=fx*t*.44+.68*reload+.41*draw;
      orbit.node.rotation.x=.46+fx*.23*Math.sin(t*.94)+.49*wake+.21*kick;
      orbit.node.scale.setScalar(1+.08*wake+.04*kick-.13*draw);
      ecliptic.node.scale.setScalar(1+.10*wake+.09*reload+.05*kick);
      core.emissiveIntensity=.65+.28*fx*Math.sin(t*2.4)+.86*wake+kick;
    };
  }

  function zeus(){
    // Squared rear battery, stepped ceramic insulators and long parallel
    // conductors. Both rails slide along the barrel without crossing its tip.
    const copper=metal(0xf29337,.21);
    side(shell,[-244,-6,-247,108,-227,130,-120,130,-76,92,-93,56,-198,35,-218,-8],28,6);
    side(silver,[-244,7,-244,106,-226,124,-123,124,-106,107,-220,106,-220,7],32,5);
    side(blue,[-211,51,-210,100,-116,100,-93,83,-110,60],33);
    for(let j=0;j<5;j++){
      const x=-205+j*18;
      side(copper,[x,59,x+7,98,x+17,98,x+10,59],36,4);
      side(plasma,[x+5,64,x+10,94,x+13,94,x+8,64],39,1.6);
    }
    side(shell,[-20,66,-10,105,119,105,156,90,144,49,44,46],26,5);
    side(silver,[-25,68,-4,110,124,110,148,94,12,94,4,68],30,4);
    side(copper,[15,57,63,105,110,105,75,83,129,82,49,31,71,63],34,4);
    for(const a of [-5,127]){
      disk(fixed,shell,a,102,33,5,4,8);
      disk(fixed,copper,a,102,35,2.5,3,6);
    }
    side(plasma,[31,61,69,99,91,99,61,77,108,77,61,43,79,68],37,1.6);
    side(blue,[151,100,186,127,309,127,357,105,354,56,325,37,201,37,158,54],35,9);
    side(shell,[163,84,192,116,322,116,358,91,333,54,191,54],41,6);
    for(let i=0;i<6;i++){
      const x=193+i*23;
      side(copper,[x,55,x+6,113,x+21,113,x+15,55],46,5);
      side(plasma,[x+5,62,x+10,108,x+15,108,x+10,62],50,2);
    }
    side(silver,[170,104,198,135,322,135,366,107,333,111,312,120,200,120],40,9);
    side(silver,[177,60,208,31,322,31,367,61,337,55,310,44,209,44],40,9);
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
      jaw(shell,[302,16,356,60,553,60,579,41,578,27,394,25,355,9],25,24);
      jaw(silver,[305,20,356,62,462,62,476,52,535,52,551,63,580,43,571,36,366,40,349,23],38,5);
      jaw(blue,[345,32,364,56,453,56,472,45,550,46,565,36,393,35],42,3);
      jaw(plasma,[362,32,388,39,550,39,561,33,532,29,388,29],44,2);
      jaw(copper,[537,51,553,64,580,44,580,29,563,29,561,44],42,5);
      for(let i=0;i<4;i++){
        const x=373+i*17;
        jaw(shell,[x,41,x+7,55,x+14,55,x+7,41],45,2);
      }
      for(const a of [359,461,545,572]){
        disk(rail,shell,a,(a===572?40:46)*sign,46,4,3,8);
        disk(rail,silver,a,(a===572?40:46)*sign,48,2,2,6);
      }
      rail.finish();sliders.push({rail,sign});
    }
    shoe(shell,[76,1,144,1,158,-101,92,-113],18,4);
    for(let i=0;i<3;i++){
      const y=-22-i*25,x=85+i*3;
      shoe(i===0?copper:silver,[x,y,x+48,y+8,x+48,y-4,x+2,y-11],21,3);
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
