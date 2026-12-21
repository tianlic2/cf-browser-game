import {BufferGeometry,Float32BufferAttribute} from 'three';
// West treasury, with cut-stone fretwork and four suspended lamps.
import {squareDing} from './ruins_regalia.js?v=palace-2';
const x=-21.8,z=13.19,floor=-16.2;
const {sin,cos,PI}=Math,turn=2*PI,step=PI/4;
const brass=['gold',0xc09064],gold=['gold',0xffefc8],ink=['teal',0x48636e],
  bronze=['bronze',0x91805f],stone=['stone',0xada7a4],
  soot=['stone',0x4a5253];
const place=(a,r,h)=>[x+r*sin(a),floor+h,z+r*cos(a)];
const corner=(i,r,h)=>place((i+.5)*step,r,h);
const sides=[-1,1],celadon=['stone',0x8ebcab],old=['bronze',0xb58252],
  patina=['bronze',0x518c82],lacquer=['teal',0x743329],lapis=['stone',0x355355],
  ochre=['gold',0xd7a56b],rim=['gold',0xffedbf];

function turning(k,p,n,rows){
  let previous;
  for(const [h,r,m] of rows){
    const ring=Array.from({length:n},(_,i)=>p(h,r*sin(i*turn/n),r*cos(i*turn/n)));
    if(previous)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      k.face([previous[i],previous[j],ring[j],ring[i]],m);
    }
    previous=ring;
  }
}

function bay(k,X,Z,nx,nz){
  const p=(u,h,d)=>[X-nz*u+nx*d,floor+h,Z+nx*u+nz*d];
  const box=(u,h,d,w,b,t,m)=>k.box(...p(u,h,d),nx?t:w,b,nx?w:t,m);
  function surround(y,w,h,rows){
    let last;
    for(const [inset,d,m] of rows){
      const a=w*.5-inset,b=h*.5-inset;
      const ring=[p(-a,y-b,d),p(a,y-b,d),p(a,y+b,d),p(-a,y+b,d)];
      if(last)for(let i=0;i<4;i++){
        const j=(i+1)%4;
        k.face([last[i],last[j],ring[j],ring[i]],m);
      }
      last=ring;
    }
  }
  return {p,box,surround};
}

// The west chamber is a court collection. Keep the deep structure of
// the nine bays, but give each side its own use and silhouette.
// All mounts use the panel frame: u to the left, h up, d into the room.
const cinnamon=['stone',0xb45c39],night=['stone',0x263c48],paper=['stone',0xffe3aa];
const gilt=['gold',0xf7d79e],verdigris=['bronze',0x74b9a8],bronzed=['bronze',0x644539];

// The west wall has deep stone reveals. Keep the door-side piers and
// the sill in the old wall plane, with all heavy castings above the bed.
const recess=.84;
function niche({box,surround},y,w){
  box(0,y,-recess-.046,w-.48,3.66,.092,['stone',0x53716c]);
  surround(y,w-.121,4.073,[[.238,.061],[.27,-.035,stone],[.304,-.114,bronze],
    [.313,-.14,brass],[.316,-.166,patina],[.316,-.74,stone],[.372,-recess,soot]]);
  box(0,1.029,-.293,w-.615,.114,.985,stone);
  box(0,1.049,.204,w-.55,.063,.055,bronze);
  box(0,1.089,-.28,w-.61,.028,.956,celadon);
}

// A profile of the casting swept about its horizontal axle. Depth is
// measured from the original wall face, positive towards the aisle.
function instruments(k,{p,box}){
  const H=2.79,pt=(u,v,d)=>p(u,H+v,d);
  const at=(r,a,d)=>pt(r*sin(a),r*cos(a),d);
  function sweep(path,n=72,point=at){
    let last;
    for(const [r,d,m] of path){
      const loop=Array.from({length:n},(_,i)=>point(r,i*turn/n,d));
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        k.face([last[i],last[j],loop[j],loop[i]],m);
      }
      last=loop;
    }
  }
  // Two trunnion bearings, a rear axle and splayed feet carry the rim.
  box(0,1.161,-.113,3.964,.116,.529,bronzed);
  box(0,1.226,-.113,3.891,.036,.487,old);
  k.pipe(pt(0,0,-.85),pt(0,0,.241),.097,bronze,16);
  for(const s of sides){
    const X=s*1.72;
    const post=(h,u,v)=>p(X+u,h,-.089+v);
    turning(k,post,12,[[1.237,.164],[1.317,.164,bronze],[1.369,.111,gilt],
      [1.527,.091,patina],[2.509,.065,old],[2.56,.102,brass],[2.663,.115,bronze]]);
    for(const t of sides)
      k.beam(p(X-s*.46,1.228,-.089+t*.146),p(X,2.39,-.089+t*.036),.064,.064,patina);
    k.pipe(pt(s*1.488,0,-.089),pt(s*1.92,0,-.089),.078,old,12);
    k.pipe(pt(s*1.625,0,-.089),pt(s*1.816,0,-.089),.164,patina,16);
    k.pipe(pt(s*1.816,0,-.089),pt(s*1.86,0,-.089),.162,gilt,16,.109);
    k.pipe(pt(X,0,-.017),pt(X,0,.095),.085,brass,10,.052);
  }
  const depth=r=>-.572+.203*r*r;
  const enamel=['stone',0x305472];
  const dish=Array.from({length:13},(_,i)=>[i*.108,depth(i*.108),enamel]);
  sweep(dish);
  sweep([[1.283,-.24],[1.357,-.297,bronzed],[1.511,-.241,old],[1.546,-.178,brass],
    [1.546,-.058,patina],[1.573,-.019,brass],[1.568,.022,gilt],[1.524,.057,old],
    [1.499,.065,rim],[1.337,.065,bronze],[1.312,.074,gilt],[1.281,.033,old],
    [1.281,-.074,patina],[1.319,-.108,brass],[1.305,-.184,bronzed],[1.268,-.245,ochre]]);
  for(const r of [.466,.854,1.197])sweep([[r,depth(r)+.009],[r+.011,depth(r+.011)+.009,brass]]);
  for(let i=0;i<96;i++){
    const a=i*turn/96,major=i%8===0,b=major?.013:.0045,inner=major?1.373:i%2?1.444:1.411;
    k.face([at(inner,a-b,.068),at(1.49,a-b,.068),at(1.49,a+b,.068),at(inner,a+b,.068)],major?rim:gilt);
    if(major){
      k.pipe(at(1.36,a,.063),at(1.36,a,.095),.039,brass,8,.026);
      k.pipe(at(1.36,a,.094),at(1.36,a,.108),.026,verdigris,8,.017);
    }
  }
  for(let i=0;i<112;i++){
    const a=i*2.39996,r=.167+1.059*Math.sqrt((i+.2)/112),d=depth(r)+.006;
    const u=r*sin(a),v=r*cos(a),b=.005+.009*(.5+.5*sin(i*372.15));
    k.face([pt(u-b,v,d),pt(u,v+1.6*b,d),pt(u+b,v,d),pt(u,v-b,d)],paper);
  }
  const stars=[[[.98,.417],[.827,.236],[.646,.282],[.481,.154],[.37,.407],[.072,.561],[.167,.814],[.37,.407]],
    [[-.37,-.849],[-.702,-.639],[-.714,-.398],[-1.088,-.246]],
    [[-.864,.716],[-.626,.648],[-.57,.308],[-.338,.451],[-.203,.282]],
    [[.798,-.651],[.554,-.548],[.381,-.698],[.214,-.552],[.101,-.971]]];
  for(const group of stars)for(let i=0;i<group.length;i++){
    const [u,v]=group[i],d=depth(Math.hypot(u,v)),r=i%3?.026:.045;
    const a=pt(u,v,d+.027);
    if(i){
      const [x,y]=group[i-1];
      k.beam(a,pt(x,y,depth(Math.hypot(x,y))+.027),.013,.013,brass);
    }
    k.pipe(pt(u,v,d-.026),a,r,brass,8);
    k.pipe(a,pt(u,v,d+.056),r,rim,8,r*.38);
  }
  // A pierced rete in front of the bowl. The offset ecliptic circle
  // rises out of the face, pinned at both ends to the annular carrier.
  sweep([[1.164,-.106],[1.215,-.106,old],[1.215,-.016,patina],
    [1.195,.009,gilt],[1.167,-.008,brass],[1.164,-.106,bronzed]]);
  for(let j=0;j<4;j++){
    const a=j*PI/2;
    k.pipe(at(1.177,a,-.056),at(1.299,a,-.056),.049,old,10);
    k.pipe(at(1.19,a,-.023),at(1.19,a,.031),.042,gold,8,.024);
  }
  const orbit=(r,a,d)=>pt(.919*r*sin(a)-.295*r*cos(a),-.394*r*sin(a)-.688*r*cos(a),d+.174*cos(a));
  sweep([[1.105,-.102],[1.174,-.102,bronze],[1.174,-.046,old],[1.149,-.027,gilt],
    [1.111,-.027,verdigris],[1.105,-.102,brass]],64,orbit);
  for(let j=0;j<16;j++){
    const a=turn*j/16;
    k.pipe(orbit(1.141,a,-.03),orbit(1.141,a,-.003),.022,rim,6,.015);
  }
  for(const s of sides){
    k.pipe(orbit(1.123,s*PI/2,-.066),orbit(1.193,s*PI/2,-.066),.049,brass,12);
    k.pipe(orbit(1.172,s*PI/2,-.058),orbit(1.172,s*PI/2,.021),.042,gilt,10,.027);
  }
  // Split sight rule, front jewel and counterweight on the axle.
  const rule=(u,v,d)=>pt(.814*u-.581*v,.581*u+.814*v,d);
  for(const s of sides){
    for(const t of sides){
      const end=s>0?1.146:1.011;
      k.beam(rule(.133*s,.076*t,.191),rule(end*s,.022*t,.191),.032,.048,gilt);
    }
    k.pipe(rule(.827*s,0,.158),rule(.827*s,0,.232),.059,old,10,.048);
    k.pipe(rule(.827*s,0,.232),rule(.827*s,0,.252),.038,gold,8,.023);
  }
  k.pipe(rule(1.088,0,.191),rule(1.472,0,.191),.078,gold,6,.004);
  k.ring(...rule(-1.104,0,.191),.127,.036,brass,'x',20);
  k.pipe(rule(-1.228,0,.191),rule(-1.398,0,.191),.073,patina,8,.047);
  sweep([[.098,-.574],[.201,-.539,bronze],[.224,-.492,gilt],[.196,-.449,old],
    [.133,-.423,patina],[.118,-.389,brass],[.124,.028,old],[.222,.089,bronze],[.222,.147,gilt],
    [.183,.172,patina],[.19,.226,brass],[.151,.264,gold],[.104,.26,bronzed],
    [.093,.274,verdigris],[.058,.304,celadon],[0,.319,verdigris]],24);
}


// Cast bells on a braced rack. The two cusps of the lip sit lower
// than the striking faces. The cavity continues up behind the sound bow.
function chimes(k,{p,box}){
  const timber=['wood',0xcf7953],dark=['bronze',0x43362b],wire=['gold',0xe3b782];
  const railDepth=-.073;
  for(const s of sides){
    const x=s*2.008;
    box(x,2.691,railDepth,.151,3.155,.187,timber);
    box(x,1.19,railDepth,.32,.183,.616,bronze);
    box(x,1.306,railDepth,.244,.065,.332,brass);
    for(const h of [1.385,2.642,4.149]){
      box(x,h,railDepth,.196,.136,.229,patina);
      box(x,h+.052,railDepth,.213,.031,.251,brass);
    }
    k.beam(p(x,1.982,railDepth),p(x,1.232,-.364),.071,.082,bronzed);
    k.beam(p(x,3.847,railDepth),p(s*1.722,4.261,railDepth),.065,.092,old);
  }
  function bell(u,beam,r,h,index){
    const top=beam-.264,d=railDepth,half=r*.734;
    const anchor=(v,z)=>p(u,top+v,d+z);
    // A strap embraces the rail. The pin runs through the crown loop.
    box(u,beam,d,.077,.213,.205,old);
    k.pipe(p(u,beam,d+.091),p(u,beam,d+.13),.029,gilt,8,.021);
    for(const s of sides)box(u,top+.137,d+s*.038,.041,.099,.025,patina);
    k.pipe(anchor(.103,-.062),anchor(.103,.062),.019,gold,8);
    k.ring(...anchor(.067,0),.061,.017,brass,'x',12);
    k.pipe(anchor(-.046,0),anchor(.035,0),r*.322,old,10,.045);
    // Rounded shoulders blending into a lenticular cross section.
    const body=[['bronze',0xc89254],['bronze',0x87ae90],['bronze',0xb78f66]][index%3];
    const rows=[[0,0],[.006,.39,old],[.055,.697,body],[.087,.773,wire],
      [.133,.81,bronze],[.163,.817,brass],[.204,.813,body],[.54,.856,body],
      [.572,.867,bronzed],[.598,.885,wire],[.642,.9,patina],
      [.687,.901,bronze],[.852,.942,body],[.885,.966,brass],
      [.92,.963,bronzed],[.966,1.015,old],[1,1,gilt],[.991,.892,old],
      [.948,.877,bronze],[.804,.83,dark],[.355,.752,dark],[.143,.51,dark],[.142,0,soot]];
    function shell(v,b,a){
      const x=sin(a),z=cos(a);
      const lift=Math.max(0,(v-.56)/.44)**1.45;
      return p(u+r*b*x,top-v*h+r*.435*z*z*lift,d+half*b*z*(1-.237*x*x));
    }
    const count=20;
    // Smooth along the bell, never across a moulding. Unwrap each
    // pair of opposite faces separately using the existing bronze
    // scroll and key borders. Other surfaces retain metric stone UVs.
    function band(v0,r0,v1,r1,m,range){
      const pos=[],uv=[],ids=[];
      for(let i=0;i<=count;i++){
        const a=turn*(i/count-.25);
        pos.push(...shell(v0,r0,a),...shell(v1,r1,a));
        const t=1-Math.abs(i*2/count-1);
        uv.push(t,range[1],t,range[0]);
        if(i){const j=i*2;ids.push(j-2,j,j+1,j-2,j+1,j-1);}
      }
      const g=new BufferGeometry();
      g.setAttribute('position',new Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new Float32BufferAttribute(uv,2));
      g.setIndex(ids);g.computeVertexNormals();
      g.userData.localUV=true;
      k.add(g,m);
    }
    let prev;
    for(let j=0;j<rows.length;j++){
      const [v,b,m]=rows[j];
      const loop=Array.from({length:count},(_,i)=>shell(v,b,i*turn/count));
      const tooling=v===.54?[.49,.99]:v===.852?[.114,.379]:v===.133||v===.642?[.016,.098]:null;
      if(tooling)band(rows[j-1][0],rows[j-1][1],v,b,m,tooling);
      else if(prev)for(let i=0;i<count;i++){
        const next=(i+1)%count;
        k.face([prev[i],prev[next],loop[next],loop[i]],m);
      }
      prev=loop;
    }
    // Paired fields of raised bosses. Their tapered roots follow
    // the local radius; leave a smooth patch below for the mallet.
    const radius=v=>.813+.043*(v-.204)/.336;
    for(const sign of sides){
      for(const v of [.254,.368,.482])for(const arc of [.302,.611,.92]){
        const a=sign*arc,R=radius(v);
        // No buried end caps. Small conical bosses catch the moving
        // highlight, while the wider roots stay dark against the cast.
        const stud=(t,base)=>{
          const size=base?.097:.058;
          return shell(v+size*sin(t)*r/h,R+(base?-.062:.103),a+size*cos(t)/R);
        };
        const tip=shell(v,R+.145,a);
        for(let j=0;j<6;j++){
          const t=j*turn/6,b=(j+1)*turn/6;
          k.face([stud(t,true),stud(b,true),stud(b,false),stud(t,false)],old);
          k.face([stud(t,false),stud(b,false),tip],wire);
        }
      }
      k.beam(shell(.164,.823,sign*.112),shell(.552,.867,sign*.112),r*.046,.013,brass);
      k.beam(shell(.144,.785,sign*PI/2),shell(.918,.962,sign*PI/2),.019,.025,old);
    }
    const strike=shell(.752,.923,0);
    k.ring(...strike,r*.136,r*.024,brass,'x',12);
    k.pipe(shell(.75,.87,0),shell(.75,.956,0),r*.091,patina,10,r*.068);
  }
  for(const [h,count] of [[4.285,7],[2.767,5]]){
    box(0,h,railDepth,4.317,.166,.17,timber);
    box(0,h+.079,railDepth,4.365,.035,.192,brass);
    for(const s of sides){
      box(s*2.147,h,railDepth,.112,.211,.223,old);
      k.pipe(p(s*2.001,h,.021),p(s*2.001,h,.064),.048,gilt,8,.029);
    }
    const dx=3.734/count;
    for(let i=0;i<count;i++){
      const t=i/(count-1);
      bell((i-(count-1)/2)*dx,h,dx*(.459-.116*t),(count===7?1.05:1.334)*(.99-.274*t),i+count);
    }
  }
}

function rolls(k,{p,box},w){
  const half=w/2-.413;
  // The high compartment holds rolled maps. Lower shelves store flat
  // document cases in two sizes with real bronze hinge straps.
  for(const h of [1.162,1.713,2.375,4.273])
    box(0,h,.18,half*2,.086,.269,old);
  for(const s of sides)box(s*(half-.03),2.716,.116,.074,3.08,.116,cinnamon);
  for(let i=0;i<7;i++){
    const u=(i-3)*.267,h=2.415;
    const end=h+[1.586,1.325,1.425,1.686,1.159,1.468,1.259][i],r=[.106,.089,.119][i%3];
    const a=p(u,h,.205),b=p(u+.031*sin(i*3.76),end,.205);
    const at=t=>a.map((v,j)=>v+(b[j]-v)*t);
    k.pipe(a,b,r,[paper,verdigris,['stone',0xba9563],patina][i%4],9);
    k.pipe(b,at(1.046),r*.483,bronze,8,.036);
    k.pipe(at(1.039),at(1.051),.048,gold,8,.04);
    for(const v of [.127,.656,.925])k.pipe(at(v),at(v+.033),r+.004,v===.656?bronzed:brass,9);
    const cord=u+.031*sin(i*3.76)*.661;
    k.beam(p(cord,h+(end-h)*.661,.205+r),p(cord-.038,h+.493,.21+r),.016,.016,old);
  }
  for(const [h,u,b] of [[1.404,.058,1.817],[1.955,-.375,.983],[1.955,.597,.82]]){
    box(u,h,.167,b,.399,.222,cinnamon);
    box(u,h+.154,.169,b+.03,.051,.252,bronze);
    for(const s of sides)box(u+s*b*.352,h,.278,.061,.379,.023,old);
    box(u,h+.047,.291,.144,.148,.032,brass);
    k.pipe(p(u,h+.061,.301),p(u,h+.061,.335),.036,bronzed,7,.028);
    for(const s of sides){
      k.beam(p(u+s*.04,h+.055,.333),p(u+s*.04,h-.012,.335),.013,.017,gilt);
      k.beam(p(u+s*.04,h-.012,.335),p(u,h-.033,.335),.013,.017,gilt);
    }
  }
}

function pendant(k,{p,box}){
  // A pierced jade bi and its hanging cords, visible from the stair.
  const h=3.173;
  for(const s of sides){
    k.pipe(p(s*.477,4.256,.046),p(s*.477,4.256,.284),.039,old,10);
    k.pipe(p(s*.477,4.256,.259),p(s*.477,4.256,.302),.056,brass,10,.037);
  }
  const at=(i,r,d)=>p(r*cos(i*turn/36),h+r*sin(i*turn/36),d+.102);
  const ring=[[.224,.09],[.25,.168,gilt],[.327,.167,bronze],[.396,.192,verdigris],
    [.681,.168,celadon],[.737,.148,patina],[.772,.135,gilt],[.772,.097,bronze],[.224,.09,patina]];
  for(let i=0;i<36;i++)for(let j=1;j<ring.length;j++){
    const [a,b]=ring[j-1],[r,d,m]=ring[j];
    k.face([at(i,a,b),at(i,r,d),at(i+1,r,d),at(i+1,a,b)],m);
  }
  box(0,4.256,.226,1.16,.065,.103,old);
  for(const s of sides)k.beam(p(s*.304,4.28,.231),p(s*.111,h+.725,.268),.033,.03,brass);
  for(let j=-2;j<=2;j++){
    const u=j*.224,y=h-Math.sqrt(.733**2-u*u),end=1.23+Math.abs(j)*.177;
    k.pipe(p(u,y,.253),p(u,end,.253),.014,brass,6);
    for(const [t,r,m] of [[end,.041,old],[end+.114,.069,celadon],[y-.097,.04,gilt]])
      k.pipe(p(u,t-.049,.253),p(u,t+.049,.253),r,m,8,r*.82);
    k.pipe(p(u,end,.253),p(u,end-.148,.253),.03,cinnamon,8,.073);
  }
}

function guardRack(k,{p,box},bows){
  const ash=['stone',0x879795];
  for(const h of [1.352,3.174]){
    box(0,h,.119,1.82,.108,.14,cinnamon);
    for(const side of sides)box(side*.829,h,.082,.136,.204,.074,bronzed);
    for(const s of sides)box(s*.83,h,.161,.122,.194,.116,bronze);
  }
  if(bows){
    // Recurved limbs with bound grips on two hooks. The line between
    // the tips is under tension, distinct from the curve of the wood.
    for(const s of sides){
      const u=s*.393,pt=(a,v,d=.277)=>p(u+s*a,2.741+v,d);
      for(const t of sides){
        const limb=[[0,.178,.04],[.106,.457,.038],[.16,.721,.031],
          [.129,1.028,.027],[-.029,1.278,.024],[-.192,1.367,.022],[-.211,1.501,.017]];
        for(let i=1;i<limb.length;i++){
          const [x,y,r]=limb[i-1],[a,b,c]=limb[i];
          k.pipe(pt(x,y*t),pt(a,b*t),r,i>4?gilt:old,6,c);
        }
        k.pipe(pt(0,.206*t),pt(0,.143*t),.051,ochre,7);
      }
      k.pipe(pt(0,-.158),pt(0,.158),.042,patina,7);
      k.pipe(pt(-.211,-1.501),pt(-.211,1.501),.007,paper,4);
      for(const [h,a] of [[1.352,-.158],[3.174,.128]]){
        const x=u+s*a;
        k.pipe(p(x,h,.137),p(x,h,.333),.034,brass,8);
        k.pipe(p(x,h-.018,.326),p(x,h+.083,.326),.023,old,8,.032);
      }
    }
  }else{
    for(let i=-1;i<=1;i++){
      const u=.467*i,h=i?3.498:3.71;
      const pt=(a,y,d=.265)=>p(u+a,y,d);
      k.pipe(pt(0,1.084),pt(0,h),.036,cinnamon,8);
      for(const t of [1.165,1.352,3.174,h-.12,h])k.pipe(pt(0,t-.033),pt(0,t+.033),.051,brass,7);
      k.pipe(pt(0,h-.297),pt(0,h-.052),.097,patina,8,.051);
      for(const s of sides){
        const foot=pt(0,h),shoulder=pt(s*.117,h+.162),tip=pt(0,h+.644);
        for(const t of sides){
          const ridge=pt(0,h+.178,.265+t*.047);
          k.face([foot,shoulder,ridge],old);k.face([ridge,shoulder,tip],i?ash:gilt);
        }
      }
      for(const t of [1.352,3.174])box(u,t,.248,.126,.066,.168,bronze);
    }
  }
}

// Open lattice by the door, tall staves above the instruments, a
// stepped fret over the frieze. Use the same fascia height throughout.
function transom(k,{box,p,surround},w,kind){
  const h=6.886,span=w-.567;
  box(0,h,.019,w-.27,2.455,.076,kind==='frieze'?night:soot);
  surround(h,w-.137,2.504,[[0,.021],[.113,.174,old],[.15,.182,brass],[.217,.064,ink]]);
  if(kind==='frieze'){
    const count=Math.round(span/1.035),dx=span/count;
    for(let i=0;i<count;i++){
      const u=(i+.5-count/2)*dx;
      for(const s of sides){
        const q=(v,t)=>p(u+s*v*dx,h+s*t,.099);
        const points=[[-.49,.346],[.286,.346],[.286,.754],[-.276,.754],[-.276,1.058]];
        for(let j=1;j<points.length;j++)k.beam(q(...points[j-1]),q(...points[j]),.047,.046,old);
      }
      box(u,h,.103,.045,.697,.058,brass);
    }
  }else if(kind==='bells'||kind==='stars'){
    const dx=span/15;
    for(let i=-7;i<=7;i++)box(i*dx,h,.092,.048,2.075,.071,i%3?bronze:brass);
    for(const s of sides)box(0,h+s*.748,.116,span,.052,.064,old);
  }else{
    const count=Math.max(4,Math.round(span/.507));
    for(let i=0;i<count;i++){
      const t=span*((i+.5)/count-.5),half=span*.5/count;
      for(let j=0;j<3;j++)for(const s of sides){
        const y=h+(j-1)*.67,join=p(t+s*half,y,.106);
        k.beam(p(t,y-.339,.106),join,.044,.058,old);
        k.beam(join,p(t,y+.339,.106),.044,.058,old);
      }
    }
  }
}


// Across the wall behind the ding, the procession continues beyond
// the mullions. These aperture sizes also set the relief crop.
export const processionBays=[[-18.503,3.074],[-21.776,2.929],[-25.921,4.799]]
  .map(([center,width])=>({center,width,opening:width-.652}));

function lining(k){
  function pier(X,Z,nx,nz){
    const {p,box}=bay(k,X,Z,nx,nz);
    const shaft=(h,u,v)=>p(u,h,.024+v);
    turning(k,shaft,10,[[0,.218],[.159,.218,soot],[.21,.19,stone],[.343,.186,celadon],
      [.407,.212,bronze],[.475,.162,ochre],[.585,.146,old],[4.836,.128,lacquer],
      [4.918,.138,bronze],[4.959,.159,gold],[5.127,.196,patina],[5.225,.201,old],
      [5.36,.145,ochre],[8.07,.129,lacquer],[8.21,.171,gold],[8.49,.24,bronze]]);
    for(const level of [4.955,7.963]){
      for(const s of sides){
        k.beam(p(.062*s,level,.107),p(.53*s,level+.382,.244),.098,.133,old);
        k.beam(p(.033*s,level+.148,.181),p(.35*s,level+.455,.543),.108,.122,brass);
      }
      box(0,level+.339,.22,1.197,.134,.272,ink);
      box(0,level+.397,.352,.202,.146,.687,old);
      box(0,level+.499,.485,.837,.089,.174,gold);
    }
  }
  function screen(X,Z,nx,nz,w,kind){
    const frame=bay(k,X,Z,nx,nz),{box,surround}=frame;
    const y=2.744;
    if(kind==='bells'||kind==='stars')niche(frame,y,w);
    else box(0,y,.021,w-.22,3.906,.062,kind==='frieze'?bronzed:ink);
    surround(y,w-.121,4.073,[[0,.008],[.081,.079,old],[.116,.107,ochre],
      [.187,.094,bronze],[.215,.119,brass],[.241,.057,patina]]);
    if(kind==='frieze'){
      surround(y,w-.58,3.432,[[0,.054],[.041,.137,bronze],[.061,.157,gilt],[.077,.126,old]]);
    }else if(kind==='bells')chimes(k,frame);
    else if(kind==='stars')instruments(k,frame);
    else if(kind==='scrolls')rolls(k,frame,w);
    else if(kind==='jade')pendant(k,frame);
    else if(kind==='bows'||kind==='spears')guardRack(k,frame,kind==='bows');
    else throw new Error('Unknown treasury bay '+kind);
    transom(k,frame,w,kind);
  }
  // West aisle and the two returns framing the canopy.
  for(const q of [4.54,10,15.46])pier(-29,q,1,0);
  screen(-29,7.238,1,0,5.111,'stars');
  screen(-29,12.762,1,0,5.111,'bells');
  for(const q of [-28.49,-23.38,-20.17,-16.84])pier(q,16,0,-1);
  for(const {center,width} of processionBays)screen(center,16,0,-1,width,'frieze');
  for(const q of [-23.315,-19.983,-16.836])pier(q,4,0,1);
  screen(-21.657,4,0,1,3.019,'scrolls');
  screen(-18.405,4,0,1,2.846,'jade');
  for(const q of [4.526,7.447,12.553,15.474])pier(-16.34,q,-1,0);
  screen(-16.34,5.984,-1,0,2.726,'bows');
  screen(-16.34,14.016,-1,0,2.726,'spears');
  // Stepped sills, lintels and cornices. End the courses at the jambs.
  function cornice(frame,w,lintel=false){
    const {box}=frame;
    for(const [h,b,d,m] of [[.111,.222,.206,soot],[.283,.125,.186,stone],
      [.411,.132,.139,lapis],[.547,.128,.175,bronze],[.642,.05,.184,brass],
      [5.202,.164,.258,ink],[5.324,.065,.309,ochre],[5.492,.253,.406,lacquer],
      [5.638,.038,.433,gold],[8.373,.156,.342,old],[8.536,.155,.519,ink],
      [8.66,.085,.571,ochre],[8.997,.581,.73,lacquer],[9.37,.16,.809,brass],
      [9.688,.449,.928,ink]]){
      if(lintel&&h<4)continue;
      box(0,h,d/2-.016,w,b,d,m);
    }
  }
  cornice(bay(k,-29,10,1,0),11.956);
  cornice(bay(k,-22.67,16,0,-1),12.618);
  cornice(bay(k,-20.07,4,0,1),7.418);
  cornice(bay(k,-28.013,4,0,1),1.95);
  cornice(bay(k,-25.4,4,0,1),3.196,true);
  for(const a of [6,14])cornice(bay(k,-16.34,a,-1,0),3.946);
  cornice(bay(k,-16.34,10,-1,0),3.998,true);
  // Return the arch voussoirs onto the chamber face of each door.
  for(const [frame,r,h] of [[bay(k,-16.34,10,-1,0),2,3.9],[bay(k,-25.4,4,0,1),1.6,3.68]]){
    const {p,box}=frame,spring=h-r*.63;
    for(const s of sides){
      box(s*(r+.182),spring*.5-.006,.052,.361,spring-.012,.166,stone);
      box(s*(r+.051),spring*.5,.113,.077,spring,.129,old);
      box(s*(r+.201),spring-.173,.103,.439,.172,.196,ochre);
    }
    for(let j=0;j<24;j++){
      const a=PI*j/24,b=PI*(j+1)/24;
      const pt=(t,q,d)=>p((r+q)*cos(t),spring+(r*.63+q)*sin(t),d);
      for(const [v,w,d,m] of [[0,.096,.165,brass],[.096,.287,.134,j%2?stone:celadon],[.287,.364,.119,old]]){
        k.face([pt(a,v,d),pt(b,v,d),pt(b,w,d),pt(a,w,d)],m);
        k.face([pt(a,w,d),pt(b,w,d),pt(b,w,-.007),pt(a,w,-.007)],bronze);
      }
    }
  }
}

function lanterns(k){
  for(const X of [-27.7,-17.64])for(const Z of [5.54,14.74]){
    const p=(h,u,v)=>[X+u,floor+h,Z+v];
    // Tall celadon glass for the stair end. The amber octagonal
    // lamps at the other end pick out the original bronze vessel.
    if(Z<10){
      turning(k,p,6,[[2.798,.004],[2.978,.062,brass],[3.086,.104,old],
        [3.184,.245,bronze],[3.233,.272,gold],[3.289,.213,patina],
        [3.403,.214,['jade',0x909d8e]],[4.257,.214,['jade',0xf6dcc3]],
        [4.373,.214,['jade',0xa59484]],[4.412,.267,bronze],[4.467,.284,ochre],
        [4.586,.109,patina],[4.649,.038,brass],[8.692,.017,bronze],[8.791,.148,brass]]);
      for(let i=0;i<6;i++){
        const a=i*turn/6,q=(h,r)=>p(h,r*sin(a),r*cos(a));
        k.pipe(q(3.224,.219),q(4.427,.219),.017,old,5);
        k.pipe(q(4.404,.244),q(4.64,.044),.019,brass,5);
      }
      for(const h of [3.38,4.249])turning(k,p,6,[[h,.224],[h+.031,.224,bronze]]);
      continue;
    }
    turning(k,p,8,[[3.002,.008],[3.163,.068,ochre],[3.246,.103,bronze],[3.312,.163,old],
      [3.363,.326,brass],[3.411,.317,rim],[3.446,.287,bronze],
      [3.521,.304,['lamp',0xc58b53]],[3.803,.361,['lamp',0xffdf91]],
      [4.149,.314,['lamp',0xffebc2]],[4.234,.277,['lamp',0xbd7e4a]],
      [4.273,.354,old],[4.326,.403,ochre],[4.478,.16,bronze],[4.559,.082,rim],
      [4.669,.036,old],[8.657,.023,bronze],[8.797,.177,brass]]);
    for(let i=0;i<8;i++){
      const a=i*step,q=(h,r)=>p(h,r*sin(a),r*cos(a));
      k.pipe(q(3.427,.303),q(3.801,.369),.024,old,5);
      k.pipe(q(3.801,.369),q(4.268,.303),.024,old,5);
      k.pipe(q(4.296,.374),q(4.581,.073),.027,brass,5);
    }
    for(const [h,r] of [[3.54,.313],[4.118,.326]])k.ring(X,floor+h,Z,r,.018,old,'y',8);
  }
}

function coffer(k){
  for(const X of [-27.7,-24.29,-19.31,-17.64]){
    k.box(X,floor+9.258,10,.346,.797,11.227,ink);
    k.box(X,floor+8.878,10,.387,.106,11.325,brass);
  }
  for(const Z of [5.54,8.012,10.68,15.6]){
    k.box(-22.67,floor+9.413,Z,11.56,.672,.351,lacquer);
    k.box(-22.67,floor+9.041,Z,11.76,.083,.295,gold);
  }
  // A single suspended rosette in the octagonal recess directly
  // above the ritual vessel, inset behind the outer bearing beams.
  const mount=(h,u,v)=>[x+u,floor+h,z+v];
  turning(k,mount,32,[[9.714,2.254],[9.522,2.254,bronze],[9.47,2.171,ochre],
    [9.47,2.024,old],[9.537,1.965,gilt],[9.626,1.824,patina],[9.626,0,night]]);
  for(let i=0;i<12;i++){
    const a=turn*i/12;
    const petal=(r,t,h)=>place(a+t,r,h);
    const heel=petal(.23,0,9.399),tip=petal(1.918,0,9.581),vein=petal(1.189,0,9.357);
    for(const side of sides){
      const b=petal(.91,side*.211,9.531),c=petal(1.49,side*.124,9.548);
      k.face([heel,vein,b],side>0?old:brass);
      k.face([b,vein,c],side>0?brass:verdigris);
      k.face([c,vein,tip],side>0?gold:old);
      k.beam(b,c,.038,.041,ochre);
      k.beam(tip,c,.037,.032,old);
    }
    k.pipe(petal(2.091,0,9.498),petal(2.091,0,9.418),.061,gilt,7,.037);
  }
  turning(k,mount,16,[[9.632,.287],[9.39,.433,old],[9.315,.417,gilt],
    [9.242,.302,patina],[9.185,.133,ochre],[9.114,0,gold]]);
  for(let i=0;i<8;i++){
    const a=corner(i,2.68,9.338),b=corner(i+1,2.68,9.338);
    k.beam(a,b,.30,.29,bronze);
    k.beam(corner(i,2.668,9.194),corner(i+1,2.668,9.194),.282,.081,brass);
    k.beam(corner(i,2.413,9.427),corner(i,2.097,9.741),.102,.113,old);
  }
}


export function treasury(k){
  lining(k);lanterns(k);coffer(k);
  squareDing(k,x,floor,z,1.32);
}
