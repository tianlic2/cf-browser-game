// Wall linings in the lower palace. A right-handed local frame runs
// along each wall (u), up from the gallery (v) and into the room (d).
// The structural walls, portals and collision are in the palace shell.
import * as T from 'three';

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

// Embossed bronze. Horizontal chisel cuts describe the crossed legs,
// folded lap, shoulders, throat and diadem. The raised sections are
// rounded, with a slight hollow at the waist and a crest over each knee.
const cuts=[
  [.103,.24,.43],[.137,.336,.7],[.182,.372,.94],[.217,.34,.97],
  [.262,.211,.81],[.294,.208,.59],[.336,.199,.69],[.462,.227,.86],
  [.531,.21,.92],[.563,.164,.76],[.593,.074,.54],[.629,.066,.59],
  [.648,.083,.74],[.71,.105,.9],[.772,.113,.83],[.823,.103,.64],
  [.861,.077,.49],[.876,.043,.42],[.899,.041,.38],[.916,.02,.29],[.919,0,0]
];
export function votive(w,x,y,s,large,tone){
  const {k,p}=w;
  const at=(u,v,d)=>p(x+u*s,y+v*s,d);
  const skin=tone>.3?rim:ochre;
  // A deep channel separates the inner jamb from the gilded arch.
  // The splayed footing and the cusp are carved from the same profile.
  const arch=[[.387,.049],[.398,.396],[.345,.614],[.288,.738],[.198,.807],
    [.083,.884],[0,1]];
  for(const side of sides){
    const mould=[[0,.032],[.023,.154,umber],[.043,.174,skin],[.070,.119,'bronze']];
    let prev,last;
    for(const [a,b] of arch){
      const edge=mould.map(([offset,d])=>at(side*(a+offset*Math.min(1,a*13)),
        b+offset*(b-.049),d));
      if(prev){
        for(let i=1;i<edge.length;i++){
          const pts=[prev[i-1],prev[i],edge[i],edge[i-1]];
          k.face(side>0?pts:pts.reverse(),mould[i][2]);
        }
        const pts=[at(0,last,.032),prev[0],edge[0],at(0,b,.032)];
        k.face(side>0?pts:pts.reverse(),soot);
      }
      prev=edge;last=b;
    }
  }
  // Overlapping circular nimbus and the tips of the carved lotus seat.
  const n=large?36:12;
  const halo=(j,r,d)=>at(r*Math.sin(2*pi*j/n),.739+r*Math.cos(2*pi*j/n),d);
  for(let i=0;i<n;i++){
    k.face([at(0,.739,.044),halo(i+1,.172,.044),halo(i,.172,.044)],tone>.6?clay:jade);
    k.face([halo(i,.177,.05),halo(i+1,.177,.05),halo(i+1,.165,.058),halo(i,.165,.058)],'gold');
  }
  // Projecting foot moulding supports both rows of petals.
  const count=large?13:7;
  const section=[[0,.387,.119],[.028,.389,.191,umber],[.041,.32,.191,skin],
    [.067,.315,.168,'bronze'],[.105,.346,.174,ochre],[.143,.33,.123,'gold']];
  let foot;
  for(const [v,a,d,m] of section){
    const next=[at(-a,v,d),at(a,v,d)];
    if(foot)k.face([...foot,next[1],next[0]],m);
    foot=next;
  }
  for(let i=0;i<count;i++){
    const u=.67*((i+.5)/count-.5),a=.334/count;
    const pt=(x,v,d)=>at(u+x*a,v+.2*u*u,d);
    const l=pt(-1,.071,.187),r=pt(1,.071,.187),tip=pt(.0,.141,.203),foot=pt(0,.042,.174);
    const ridge=pt(0,.088,.264);
    k.face([l,ridge,tip],rim);k.face([ridge,r,tip],ochre);
    k.face([foot,ridge,l],'bronze');k.face([foot,r,ridge],umber);
  }
  const cols=large?16:5,points=[],indices=[],cap=[];
  for(let j=0;j<cuts.length;j++){
    const [v,a,t]=cuts[j];
    for(let i=0;i<=cols;i++){
      const angle=(i/cols-.5)*pi;
      const e=Math.sin(angle),h=Math.cos(angle);
      const r=v<.265?.55+.45*Math.sin(e*pi)**2:1;
      const d=.038+.235*t*h*r;
      const id=points.length/3;
      points.push(...at(e*a,v,d));
      if(i&&j)(large&&j>=15?cap:indices).push(id-cols-2,id-cols-1,id,id-cols-2,id,id-1);
    }
  }
  const relief=new T.BufferGeometry();
  relief.setAttribute('position',new T.Float32BufferAttribute(points,3));
  relief.setIndex(indices);relief.computeVertexNormals();
  k.add(relief,skin);
  if(large){
    relief.setIndex(cap);relief.computeVertexNormals();
    k.add(relief,'bronze');
  }
  relief.dispose();
  // Deep-cut sleeves meet in a folded pair of hands at the lap.
  function fold(rows,mat){
    let prev;
    for(const [u,v,d,a] of rows){
      const r=[at(u-a,v,d-.038),at(u,v,d),at(u+a,v,d-.035)];
      if(prev)for(let j=0;j<2;j++)
        k.face([prev[j],prev[j+1],r[j+1],r[j]],j?mat:ochre);
      prev=r;
    }
  }
  for(const h of sides)fold([[0,.234,.224,.049],[.127*h,.258,.245,.059],
    [.181*h,.291,.199,.049],[.185*h,.329,.195,.054],[.172*h,.501,.181,.04],[.14*h,.562,.144,.034]],skin);
  if(!large)return;
  // Lay the gilded detail along the changing curvature of the relief.
  // The edges of the damascene work sink back into the bronze casting.
  const surface=(u,v)=>{
    const j=cuts.findIndex(c=>c[0]>=v),[v0,a0,t0]=cuts[j-1],[v1,a1,t1]=cuts[j];
    const m=(v-v0)/(v1-v0),e=u/(a0+(a1-a0)*m),t=t0+(t1-t0)*m;
    return .038+.235*t*Math.sqrt(Math.max(0,1-e*e));
  };
  function line(h,a,b,height,span,d,mat,n=6){
    let prev;
    for(let i=0;i<=n;i++){
      const t=i/n,u=(a+(b-a)*t)*h,v=height(t),f=Math.sin(pi*t)**.64;
      const pos=(r,q)=>at(u,v+r,surface(u,v+r)+q);
      const next=[pos(-span*f,.001),pos(0,d*(.4+.6*f)),pos(span*f,.001)];
      if(prev)for(let j=0;j<2;j++){
        const pts=[prev[j],next[j],next[j+1],prev[j+1]];
        k.face(h>0?pts:pts.reverse(),mat);
      }
      prev=next;
    }
  }
  // Low brows and closed eyelids taper softly at the temples.
  for(const h of sides){
    const q=(u,v,d)=>at(h*u,v,d);
    const facet=(row,m)=>k.face(h>0?row:row.reverse(),m);
    line(h,.006,.081,t=>.742+.011*Math.sin(t*pi),.003,.009,umber);
    line(h,.014,.068,t=>.728-.005*Math.sin(t*pi),.003,.006,'bronze');
    line(h,0,.031,t=>.68+.003*t*t,.003,.006,umber,4);
    facet([q(.079,.649,.149),q(.111,.656,.094),q(.121,.739,.105),q(.086,.705,.18)],skin);
    facet([q(0,.704,.291),q(.017,.698,.247),q(.003,.745,.252)],skin);
    line(h,0,.096,t=>.792-.011*t*t,.004,.011,ochre);
    line(h,.017,.162,t=>.25+.036*t*t,.016,.033,skin);
  }
  for(let i=0;i<4;i++){
    const a=.035*i;
    line(1,-.149,.128,t=>.307+a+.027*t+.12*t*t,.015,.024,i?'gold':ochre,10);
  }
}

// A mineral-colour landscape in shallow relief. Three ranks of crags
// overlap the cloud banks, with a continuous panorama behind the icon.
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
  const strips=upper?222:40;
  const peak=(u,j)=>{
    const a=(j*6.37+seed)*3.41+u*(upper?17:2.66);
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
    const at=(a,t,d)=>p(u*b+size*a,y+h*v+size*t,d);
    for(let j=0;j<3;j++){
      const a=.27-.032*j,t=j*.529;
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

// Folded sutra cases in a chestnut carcass. The bronze locking leaves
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
      // Foil petals folded over an eight-leaf escutcheon.
      for(let j=0;j<8;j++){
        const pt=(t,r,d)=>p(x+r*Math.cos(pi*t/4),2.025+r*Math.sin(pi*t/4),d);
        const a=pt(j-.53,.113,.32),b=pt(j+.53,.113,.32);
        const tip=pt(j,j%2?.174:.216,.321),crease=pt(j,.1,.356);
        k.face([pt(j,.01,.328),a,crease],umber);
        k.face([a,tip,crease],ochre);
        k.face([crease,tip,b],'bronze');
        k.face([crease,b,pt(j,.01,.328)],rim);
      }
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

function shrines(w,main,seed){
  const {box,border,panel,width}=w;
  const h=6.39,b=width-.38;
  panel(0,3.39,b,h,.015,main?lapis:clay);
  border(0,3.39,b,h,[[0,.014],[.038,.16,'dark'],[.068,.182,'gold'],
    [.177,.162,'red'],[.218,.18,'bronze'],[.243,.162,rim],[.283,.014,'dark']]);
  if(main){
    votive(w,0,.598,5.23,true,noise(seed));
  }else{
    for(let j=0;j<3;j++){
      const y=.614+j*1.883;
      box(0,y+.037,.137,b-.57,.094,.257,'wood');
      for(let i=-1;i<=1;i++)votive(w,i*1.635,y+.08,1.61,false,noise(seed+i+6*j));
    }
  }
  // The deep ledge catches wax. A pair of stepped bronze cups only
  // flanks the principal icons, leaving the votive rows in half-light.
  box(0,.554,.189,b-.463,.091,.364,'red');
  box(0,.483,.136,b-.53,.057,.256,'bronze');
  if(main)for(const side of sides){
    const p=(v)=>w.p(1.88*side,v,.26);
    w.k.pipe(p(.601),p(.643),.104,'bronze',10,.073);
    w.k.pipe(p(.643),p(.772),.05,'gold',8,.035);
    w.k.pipe(p(.772),p(.844),.038,'bronze',10,.114);
    w.k.pipe(p(.84),p(.889),.093,'gold',10,.105);
    w.k.pipe(p(.886),p(.942),.019,'lamp',6,.029);
    w.k.pipe(p(.942),p(1.061),.029,'lamp',6,.001);
  }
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
    run(side,upper,-8.6,32.6,7,(w,i)=>shrines(w,i%2===1,i+28+side*8));
    const left=side===-1;
    run(0,lower,left?-15.6:4.45,left?-.45:19.6,3,(w,i)=>{
      if(i===(left?2:0))archive(w,left?23:24);
      else landscape(w,i+(left?26:33));
    });
  }
  landscape(bay(k,0,2,upper,35.15),38,true);
}
