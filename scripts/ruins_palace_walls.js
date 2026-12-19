// Wall linings in the lower palace. A right-handed local frame runs
// along each wall (u), up from the gallery (v) and into the room (d).
// The structural walls, portals and collision are in the palace shell.


const sides=[-1,1],pi=Math.PI;
const shadow=['dark',0x625957],soot=['bronze',0x514238],lapis=['stone',0x405960];
const jade=['stone',0x64958c],clay=['red',0xc68468];
const ochre=['gold',0xe6bd82],rim=['gold',0xffe7b1],umber=['bronze',0xaa8461];
const noise=i=>{const v=Math.sin(417*i+3.4)*43323.82;return v-Math.floor(v);};

function bay(k,side,centre,base,width){
  const p=(u,v,d)=>side?[2+side*(18-d),base+v,centre+side*u]:[centre-u,base+v,33-d];
  const box=(u,v,d,w,h,t,m)=>k.box(...p(u,v,d),side?t:w,h,side?w:t,m);
  const panel=(x,y,w,h,d,m)=>k.face([p(x-w/2,y-h/2,d),p(x+w/2,y-h/2,d),
    p(x+w/2,y+h/2,d),p(x-w/2,y+h/2,d)],m);
  // Rebate profile from the outer arris to the painted centre panel.
  function border(x,y,w,h,rows){
    let prev;
    for(const [inset,depth,m] of rows){
      const a=w*.5-inset,b=h*.5-inset;
      const r=[p(x-a,y-b,depth),p(x+a,y-b,depth),p(x+a,y+b,depth),p(x-a,y+b,depth)];
      if(prev)for(let j=0;j<4;j++){
        const i=(j+1)%4;
        k.face([prev[j],prev[i],r[i],r[j]],m);
      }
      prev=r;
    }
  }
  return {k,p,box,panel,border,width};
}

// A mineral-colour landscape in shallow relief. Three ranks of crags
// overlap the cloud banks, with a continuous panorama behind the throne.
function landscape(w,seed,upper=false){
  const {p,k,width,panel,box,border}=w;
  const frame=width-(upper?.08:.31),b=frame*.5-.187,y=upper?1.02:.812,h=upper?5.35:2.933;
  const dusk=upper||seed%3===1;
  const sky=dusk?['stone',0x50616d]:['stone',0xd9b57c];
  const sun=dusk?['stone',0xffedbb]:['stone',0xbd633a];
  const ink=['stone',0x2b4344],shade=['stone',0x325750];
  const dist=dusk?['stone',0x74888d]:['stone',0xc9a374];
  const paper=(u,v,d)=>p(u*b,y+v*h,d);
  panel(0,y+h*.5,frame-.16,h+.11,.034,sky);
  const rows=[[0,.014],[.042,.175,'red'],[.1,.213,'teal'],[.13,.185,ochre],[.184,.042,'bronze']];
  border(0,y+h*.5,frame,h+.36,rows);
  if(!upper){
    box(0,.482,.107,frame,.18,.207,'wood');
    for(let i=-1;i<=1;i++){
      const offset=(frame-.026)/3;
      border(i*offset,.282,offset-.011,.423,[[0,.009],[.049,.124,'red'],[.092,.082,'bronze']]);
      panel(i*offset,.282,offset-.144,.28,.076,lapis);
    }
  }
  const disc=(u,v,r)=>{
    const f=i=>paper(u+r*Math.cos(i*pi/12),v+r*b/h*Math.sin(i*pi/12),.046);
    for(let i=0;i<24;i++)k.face([paper(u,v,.046),f(i),f(i+1)],sun);
  };
  const left=noise(seed+.41)<.5;
  if(upper||seed%3!==0)disc(upper?0:left?-.438:.438,.761,upper?.052:.124);
  const strips=width>10?222:48;
  const peak=(u,j)=>{
    const a=(j*6.37+seed)*3.41+u*(width>10?17:2.66);
    const shape=.11*Math.sin(a)+.095*Math.abs(Math.cos(2.03*a))+.054*Math.sin(a*7.15);
    const spur=.19*Math.abs(Math.sin(a*.689))**8;
    return Math.max(.014,.424-.149*j+shape+spur);
  };
  const ridges=[[dist,dist,sky],[jade,shade,['stone',0xbfbb93]],[shade,ink,jade]];
  for(let j=0;j<3;j++){
    const depth=.054+.029*j;
    const [light,dark,edge]=ridges[j];
    let prev;
    for(let i=0;i<=strips;i++){
      const u=i/strips*2-1,v=peak(u,j);
      const shoulder=Math.min(.06,v*.35),fall=Math.cos(u*20+j)*.04;
      const f=Math.min(1-u,1+u,.24)*fall*3;
      const ridge=[paper(u,-.006,depth),paper(u+f,v*.48,depth+.005),paper(u+f*.24,v-shoulder,depth+.013),
        paper(u,v-.007,depth+.019),paper(u,v,depth+.016)];
      if(prev)for(let a=0;a<4;a++){
        const mat=a===3?edge:a===2?light:(prev[4][1]>ridge[4][1]?dark:light);
        k.face([prev[a],ridge[a],ridge[a+1],prev[a+1]],mat);
      }
      prev=ridge;
    }
  }
  // Inlaid brass cloud tails curl across the middle distance.
  for(let i=0;i<(upper?13:4);i++){
    const u=1.48*(noise(i*4+seed)-.5),v=.459+.424*noise(i*71+seed+.3);
    const x=(upper?.044:.145)*(.69+noise(i+seed*13));
    const f=(a,t)=>paper(u+a*x,v+t*x*b/h,i%2?.079:.082);
    const contour=[[-1,.0],[-.38,.045],[-.31,.14],[-.154,.15],[-.091,.271],[.015,.311],
      [.129,.28],[.22,.146],[.254,.073],[.61,.039],[1,.016],[.479,-.005],[-.21,-.023]];
    for(let j=1;j<contour.length;j++)
      k.face([f(0,.024),f(...contour[j]),f(...contour[j-1])],i%2?dist:ochre);
  }
  // A single mountain retreat helps the eye read the scale of the panel.
  if(seed%2||upper){
    const u=upper?.29:left?.255:-.255,v=peak(u,1)-.046;
    const size=upper?.66:.34;
    for(let j=-1;j<=1;j++){
      const at=(a,t,d)=>p(u*b+size*(a+j*.739),y+h*v+size*t,d);
      const a=.27,t=j===0?.18:0;
      k.face([at(-a,t,.085),at(a,t,.085),at(a,t+.51,.088),at(-a,t+.51,.088)],clay);
      for(const s of sides){
        const q=(f,b)=>at(f*a*s,t+b,b<.4?.094:.089);
        const e=[q(0,.709),q(1.58,.502),q(2.42,.544),q(1.78,.465),q(0,.433)];
        k.face(s>0?e.reverse():e,ink);
        k.face([q(.16,.067),q(.78,.067),q(.78,.39),q(.16,.39)],ochre);
      }
    }
  }
  // Bent pines in the nearest plane of the moonlit panels. The taper of
  // each bough continues to the needle pad and the root enters the cliff.
  if(dusk&&!upper){
    const s=left?-1:1,u=.74*s,v=Math.max(.065,peak(u,2)-.075);
    const size=.87+.29*noise(9*seed);
    const q=(x,t)=>p(u*b+s*x*size,y+h*v+size*t,.142);
    function brush(a,b,c,d,t,r){
      const n=Math.hypot(c-a,d-b),x=(d-b)/n,z=(a-c)/n;
      const quad=[q(a-x*t,b-z*t),q(a+x*t,b+z*t),q(c+x*r,d+z*r),q(c-x*r,d-z*r)];
      k.face(s>0?quad:quad.reverse(),ink);
    }
    const stem=[[.05,-.115,.052],[0,.218,.038],[-.144,.376,.025],[-.18,.653,.017],[-.318,.86,.009]];
    for(let i=1;i<stem.length;i++){
      const [a,b,t]=stem[i-1],[c,d,r]=stem[i];brush(a,b,c,d,t,r);
    }
    for(let j=0;j<4;j++){
      const [x,t,r]=stem[j+1];
      const sign=j%2?1:-1,mid=x+sign*.19;
      const end=mid+sign*(.17+.092*noise(seed+j));
      brush(x,t,mid,t+.105,r*.6,.009);brush(mid,t+.105,end,t+.135,.009,.002);
      for(let i=0;i<3;i++){
        const a=mid+(end-mid)*i*.5,b=t+.116+.062*noise(i+seed+j*5);
        const f=(u,v)=>q(a+u*.118,b+v*.09);
        k.face([f(-1,0),f(-.2,.86),f(.36,1),f(1,.13),f(.19,-.086)],ink);
      }
    }
  }
}

// Bound archive volumes in a chestnut carcass. The bronze locking leaves
// meet on the cabinet seam; open bays expose the tied folio edges.
function archive(w,seed){
  const {width,k,p,panel,box,border}=w;
  const b=width-.427,rows=5;
  const paper=['stone',0xf0d192],lining=['stone',0x977651];
  panel(0,1.905,b,3.55,.014,shadow);
  box(0,.165,.154,b+.132,.33,.29,'wood');
  box(0,.344,.176,b+.176,.065,.336,umber);
  box(0,3.595,.149,b+.147,.089,.281,'bronze');
  box(0,3.712,.19,b+.225,.158,.365,'red');
  const span=(b-.092)/4;
  for(let i=-2;i<=2;i++)box(i*span,1.93,.166,.092,3.317,.311,i%2?'wood':'red');
  for(let i=0;i<=rows;i++)box(0,.46+.609*i,.158,b-.13,.073,.274,'wood');
  const centre=seed%2===1;
  for(let i=0;i<4;i++){
    const x=(i-1.5)*span;
    if(centre===(i===1||i===2)){
      const door=span-.104;
      // Deep recessed panels and an interrupted bronze lintel.
      box(x,1.976,.291,door,3.121,.041,'red');
      for(let j=0;j<3;j++){
        const y=[.974,2.025,3.062][j];
        const trim=[[.0,.31],[.03,.341,'wood'],[.064,.35,umber],[.092,.318,'bronze']];
        border(x,y,door-.069,.91,trim);
        panel(x,y,door-.25,.751,.317,j===1?'teal':'red');
      }
      for(const s of sides)for(const h of [1,3])
        box(x+s*(door*.5-.064),h-.17,.321,.126,.091,.019,'bronze');
      const edge=i<2?1:-1;
      const u=x+edge*(door*.5-.11);
      k.pipe(p(u,1.995,.324),p(u,1.995,.36),.069,ochre,10,.045);
      box(u,1.877,.35,.044,.177,.026,umber);
      box(x,2.025,.332,.284,.284,.031,umber);
      box(x,2.025,.354,.198,.198,.016,ochre);
      box(x,2.025,.37,.095,.095,.02,'bronze');
      continue;
    }
    for(let j=0;j<rows;j++){
      const id=seed*73+i*12+j;
      if(noise(id)>.884)continue;
      const base=.5+j*.609,m=2+Math.floor(3*noise(id+4));
      for(let l=0;l<m;l++){
        const s=id*3+l*.4,dx=(noise(s)-.5)*.11;
        const len=span*(.65+noise(s+3)*.17),y=base+l*.112;
        const u=x+dx,d=.177+noise(s+4)*.079;
        const fabric=[lapis,clay,lining,'teal'][Math.floor(noise(s+6)*4)];
        box(u,y+.055,d*.5+.013,len,.11,d,fabric);
        panel(u,y+.054,len-.038,.071,d+.015,noise(s-.2)>.4?paper:lining);
        for(const side of sides)panel(u+side*len*.29,y+.055,.044,.108,d+.018,'bronze');
      }
    }
  }
}

// A campaign frieze in each upper bay. Bronze troops and standards
// stand in front of the mountains, with crenellations in the foreground.
function campaign(w,seed){
  landscape(w,seed,true);
  const {k,p,box}=w;
  const facing=seed%2?1:-1;
  const stone=['stone',0x778886];
  for(let i=-3;i<=3;i++){
    const x=i*.681,base=1.456+.075*Math.sin(seed+i);
    const pt=(u,v,d=.237)=>p(x+u*facing,base+v,d);
    const coat=(seed+i)%3?'bronze':clay;
    k.beam(pt(.213,.11),pt(.329,2.26),.034,.038,ochre);
    k.face([pt(.329,2.53),pt(.256,2.2),pt(.406,2.2)],rim);
    for(const sign of sides){
      k.beam(pt(sign*.151,.024),pt(sign*.072,.51),.103,.088,shadow);
      k.beam(pt(sign*.127,.97),pt(sign*.247,.736),.091,.093,coat);
    }
    k.beam(pt(.247,.736),pt(.262,.979),.081,.083,rim);
    k.face([pt(-.218,.413),pt(.218,.413),pt(.157,1.034),pt(-.157,1.034)],coat);
    k.pipe(pt(0,1.024),pt(0,1.267),.113,umber,8,.126);
    k.pipe(pt(0,1.237),pt(0,1.42),.176,ochre,8,.037);
    for(let j=0;j<5;j++)box(x,base+.507+j*.1,.262,.32-j*.017,.023,.068,ochre);
    if((i+seed)%3===0){
      const h=2.82+noise(i+seed)*.69;
      k.beam(pt(-.263,.09,.18),pt(-.263,h,.18),.056,.042,ochre);
      for(let j=0;j<8;j++){
        const flag=(t,v)=>pt(-.263+t*.983,h-.1+Math.sin(t*7)*.081-t*.146-v*(.558-.29*t),.183);
        k.face([flag(j/8,0),flag((j+1)/8,0),flag((j+1)/8,1),flag(j/8,1)],clay);
      }
    }
  }
  box(0,1.238,.224,5.411,.323,.166,stone);
  for(let j=-6;j<=6;j++)box(j*.422,1.459,.248,.279,.136,.172,stone);
}

export function palaceWalls(k){
  const lower=-16.2,upper=-11.52;
  // Keep 40 cm clear at the returns. The arch imposts project another
  // 45 cm along the wall on either side of the lower portals.
  function run(side,y,a,b,count,build){
    const span=(b-a)/count;
    for(let i=0;i<count;i++)build(bay(k,side,a+(i+.5)*span,y,span),i);
  }
  run(-1,lower,-8.6,7.55,3,(w,i)=>archive(w,i+2));
  run(-1,lower,12.45,32.6,4,(w,i)=>archive(w,i+6));
  run(1,lower,-8.6,32.6,7,(w,i)=>landscape(w,i+10));
  for(const side of sides){
    run(side,upper,-8.6,32.6,7,(w,i)=>campaign(w,i+28+side*8));
    const left=side===-1;
    run(0,lower,left?-15.6:4.45,left?-.45:19.6,3,(w,i)=>{
      if(i===(left?2:0))archive(w,left?23:24);
      else landscape(w,i+(left?26:33));
    });
  }
  landscape(bay(k,0,2,upper,35.15),38,true);
}
