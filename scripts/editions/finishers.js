import {finishMaterial,strokeBatch} from './finish_geometry.js';

const {sin,cos,exp,PI}=Math,tau=PI*2;
const white=0xfff6da,blue=0x318cff,ice=0x8afaff,gold=0xffb53c,red=0xff350a,
  pink=0xff63bb,violet=0x8147ff;
const unit=x=>Math.min(1,Math.max(0,x));
const out=x=>1-(1-unit(x))**3;
const beat=(t,at,rate)=>out((t-at+.04)*25)*exp(-rate*Math.max(0,t-at));
const path=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n));
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const polar=(r,a,y)=>[r*cos(a),y,r*sin(a)];
const around=(n,point)=>path(n,f=>point(tau*f));
function burst(b,p,w,color,k){
  b.spot(p,w,color,k*.54);
  b.spot(p,w*.44,white,k,3);
  b.spot(p,w*1.38,color,k*.7,2,.034);
}
function spray(b,count,color,reach,lift,gravity){
  const {t,random}=b;
  for(let i=0;i<count*b.detail;i++){
    const j=i*4,u=t-random[j]*.24;
    if(u<=0)continue;
    const a=random[j+1]*tau,v=random[j+2],r=reach*(.3+.7*v);
    const energy=(1-unit(u/(.42+random[j+3]*.72)))*(.7+.4*sin(34*u+i));
    const at=s=>polar(r*(1-exp(-3.9*s)),a,.96+s*(lift*(.36+random[j+3])-gravity*s));
    const p=at(u);
    if(p[1]<.02||energy<.01)continue;
    b.stroke([at(u*.81),p],.019,color,energy);
    b.spot(p,.025+.036*v,i%3?color:white,1.6*energy);
  }
}

// Fast descending cuts over a staggered eruption of brittle ice.
function frost(b){
  const {t,random}=b;
  const hit=beat(t,.108,10);
  for(let i=0;i<17;i++){
    const a=i*2.4,u=unit((t-.017*(i%5))/.88),r=.18+random[i]*.68;
    const h=out(u*5)*(1-unit((u-.54)*2.2)**2);
    const foot=polar(r,a,.01),tip=polar(r+h*(.46+.62*random[i+22]),a,h*(.76+random[i+42]*1.51));
    const edge=mix(foot,tip,.38);edge[0]+=.17*h;
    b.shard(foot,tip,.21*h,i%2?0x37caff:0xa9eaff,.91);
    b.stroke([foot,edge,tip],.023,ice,.83*h);
    if(i%3===1)b.spot(tip,.17,white,h,3);
  }
  for(let i=-1;i<=1;i++){
    const u=t-.05*(i+1),cut=out(u*5.9),tail=unit((u-.24)*2.45);
    if(cut<=tail)continue;
    const claw=path(21,k=>{
      const f=tail+(cut-tail)*k;
      return [1.52+i*.38-3.06*f-.22*sin(PI*f),3.34-3.14*f-i*.19,.74+.28*sin(f*PI)];
    });
    b.stroke(claw,.29,blue,.72,.96);
    b.stroke(claw,.095,ice,1.53,.93);
    b.stroke(claw,.031,white,1.42,.92);
    b.spot(claw.at(-1),.44,ice,1-cut,3);
  }
  burst(b,[0,.36,.3],1.91,ice,hit);
  spray(b,68,ice,2.5,3.6,5.7);
}

// A rising firebird. The outer primaries trail the wing root. The inner
// feathers fold back up first as the tail and sparks break away.
function firebird(b){
  const {t}=b;
  const open=out(t*3.62),fold=unit((t-.52)*1.86)**2;
  const h=.62+.96*open+.83*fold;
  const breast=[0,h,.18];
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const f=i/10,w=out((t-f*.071)*4.1);
      const x=s*(2.67-1.48*f)*w*(1-fold*(.68-.38*f));
      const y=h+w*(1.49-2.56*f+.55*cos(t*6.-f*.55))+.94*fold;
      const end=[x,y,-.46+f*.59];
      const root=[s*(.14+.25*(1-f)),h-.35*f,.09];
      const elbow=[x*.42,h+(1.17-.74*f)*w,.23+f*.21];
      const curve=path(13,g=>{
        const v=mix(mix(root,elbow,g),mix(elbow,end,g),g);
        v[1]+=.24*w*sin(g*tau)*(1-f);
        return v;
      });
      for(let j=1;j<curve.length;j++){
        const a=curve[j-1],c=curve[j],d=sin(PI*j/13)*(.25-.084*f)*w;
        b.quad(a,c,[c[0]-.09*s,c[1]-d,c[2]],[a[0]-.09*s,a[1]-d,a[2]],i%2?0xea2304:0xff5504,.86,.53);
      }
      b.stroke(curve,.163,red,.91,.92);
      b.stroke(curve,.041,gold,1.16,.86);
      b.spot(end,.13,gold,.66,3);
    }
    for(let i=0;i<4;i++){
      const tail=path(17,f=>[s*(.13+i*.19)*f*(1+.36*sin(t*8+6*f+i)),h-1.48*f+.28*f*i,-f*.21]);
      b.stroke(tail,.23,red,.95,.91);
      b.stroke(tail,.035,gold,1.26,.96);
    }
    b.shard([0,h-.39,.2],[s*.15,h+.41,.27],.14,gold,1);
  }
  b.stroke([[0,h-.26,.19],[.04,h+.33,.26],[-.116,h+.5,.27],[-.28,h+.4,.23]],.117,gold,1.2);
  for(let i=0;i<3;i++)b.stroke([[-.12,h+.45,.24],[.06,h+.58,.23],[.18+i*.08,h+.89-i*.12,0]],.052,red,1.4,.82);
  burst(b,breast,1.13,red,.84+beat(t,.17,8));
  spray(b,88,gold,2.74,2.71,1.42);
}

// Three offset whorls. Each petal has a curved keel and paired translucent
// facets, with earlier outer whorls flattening as the inner ones rise.
function lotus(b){
  const {t}=b;
  for(let layer=0;layer<3;layer++){
    const n=12-layer*2,g=out((t-layer*.074)*3.27);
    if(!g)continue;
    for(let i=0;i<n;i++){
      const a=tau*i/n+layer*.84+.34*t;
      const rim=s=>path(9,u=>{
        const w=.58*sin(PI*u)**.72*(1-layer*.17);
        const r=(.19+u*(2.03-layer*.59)*g+.23*sin(PI*u))*g;
        const y=.17+g*((.98+.53*layer)*u+.43*u**4+.65*w*(1-Math.abs(s))+.5*unit(t-.6));
        return [r*cos(a)-s*w*sin(a)*g,y,r*sin(a)+s*w*cos(a)*g];
      });
      const vein=rim(0);
      for(const s of [-1,1]){
        const edge=rim(s);
        for(let j=1;j<edge.length;j++){
          const hue=s>0?[blue,violet,0xd048ef][layer]:[ice,0x84aaff,pink][layer];
          b.quad(vein[j-1],vein[j],edge[j],edge[j-1],hue,(.23+.24*j/9)*g,.47);
        }
        b.stroke(edge,.036,layer===2?pink:ice,.84*g,.36);
      }
      b.stroke(vein,.05,0xffd7ff,.62*g,.94);
      b.spot(vein[9],.24,white,.83*g,3);
    }
  }
  const cy=.55+out(t*2.2)*1.1+unit(t-.62)*1.5;
  burst(b,[0,cy,.03],.84,pink,.67+beat(t,.36,7));
  for(let i=0;i<38*b.detail;i++){
    const u=unit((t-.1-b.random[i]*.28)*1.47);
    const p=polar(.6+1.5*b.random[i+40],i*2.4+t,.44+u*(1+b.random[i+90]*1.72));
    b.spot(p,.05+.09*sin(u*PI),i%3?ice:pink,1.37*sin(u*PI),3);
  }
}

// The rifle retains the high-voltage channel and ceiling query. Follow its
// three return strokes with ground leaders and a travelling blast front.
function thunderfall(b){
  const {t,random}=b;
  const power=beat(t,.064,11)+beat(t,.114,17)+beat(t,.211,8);
  // The channel above the victim lives in thunder_strike. Ground leaders
  // propagate outwards from its root, throwing short side-streamers.
  if(t<.052)return;
  for(let i=0;i<12*b.detail;i++){
    const u=t-.052-random[i]*.068;
    if(u<=0)continue;
    const a=i*2.39996+random[20+i]*.6;
    const spread=out(u*(3.7+random[40+i]*3));
    const r=(.85+1.72*random[60+i])*spread;
    const pathTo=f=>polar(r*f,a+(random[80+i*12+Math.round(f*12)]-.5)*.32,.037+.041*sin(f*PI));
    const line=path(12,pathTo);
    const k=(.8*power+.88*exp(-u*4.1))*(.6+.4*random[42+i]);
    b.stroke(line,.078,0x235aff,k*.82,.8);
    b.stroke(line,.023,ice,k*1.54,.66);
    const tip=line[12];
    b.spot(tip,.105,ice,k*.78);
    const fork=path(7,f=>polar((.54+.39*f)*r,a+(i%2?-1:1)*(.33*f+.12*random[223+i+Math.round(f*7)]),
      .043+(.14+.35*random[252+i])*sin(f*PI)*exp(-3*u)));
    fork[0]=line[6];
    b.stroke(fork,.025,0x83baff,k,.82);
  }
  // Lift dust at the foot of the strike. The low blue flash cools first,
  // leaving drifting pinpoints of hot ejecta with gravity-curved tails.
  for(let i=0;i<32*b.detail;i++){
    const u=t-.066-.15*random[i];
    if(u<=0)continue;
    const a=i*2.4,r=.24+random[i+128]*1.85;
    const at=v=>polar(r*(1-exp(-4*v)),a,.025+v*(.91+3.38*random[i+190]-5.8*v));
    const p=at(u);
    if(p[1]<.025)continue;
    const fade=1-unit(u*1.55),tint=i%3?0xffa352:0xffe5bd;
    b.stroke([at(Math.max(0,u-.032)),p],.012,tint,fade,.14);
    b.spot(p,.047,tint,1.52*fade,3);
    if(i<9){
      const dust=polar(.16+r*(1-exp(-u*3.1)),a,.07+.46*u);
      b.spot(dust,.38+.82*u,0x8294ac,.11*fade+.14*power,2,.58);
    }
  }
  b.spot([0,.28,0],1.51,0x3679ff,power*.54,2,.44);
  b.spot([0,.13,0],.65,white,power*.93,2,.57);
}

// A brass astronomical instrument snaps into alignment and releases a
// horizontal shock front, with the equatorial ring peeling outwards.
function nova(b){
  const {t}=b;
  const g=out(t*5),blast=out((t-.29)*2.1),flash=beat(t,.33,6);
  const center=[0,1.51,0];
  for(let j=0;j<3;j++){
    const angle=j*PI/3+.25+t*(1-j*.71);
    const orbit=a=>{
      const u=(1.31+.16*j+.53*blast)*cos(a)*g,v=sin(a)*(.24+.31*j)*(1-.81*blast)*g;
      return [u*cos(angle)-v*sin(angle),1.51+v*cos(angle)+u*sin(angle),sin(a)*.84*g];
    };
    b.stroke(around(64,orbit),.037,j===2?white:gold,.98*(1-.91*blast));
    for(let k=0;k<12;k++){
      const a=k*PI/6;
      b.stroke([orbit(a),mix(orbit(a),center,.042)],.022,gold,.91*(1-blast));
    }
    b.spot(orbit(7*t+j),.24,ice,1.3*(1-blast),3);
  }
  if(blast>0){
    b.stroke(around(72,a=>polar(blast*3.41,a,1.48+.3*sin(a))),.127,0x4a9eff,.93*(1-blast));
    b.stroke(around(72,a=>polar(blast*3.3,a,1.48+.3*sin(a))),.045,white,1.55*(1-blast));
  }
  for(let i=0;i<16;i++){
    const a=i*PI/8+.33*(1-g);
    const size=(i%4===0?1.24:i%2?.44:.73)*g*(1+.46*flash);
    b.shard(center,[size*cos(a),1.51+size*sin(a),0],.077,i%2?ice:gold,1-blast);
  }
  burst(b,center,1.14+flash*1.81,0x4a87ff,.75*g+flash);
  b.spot(center,3.51,white,flash*1.67,2,.028);
  b.spot(center,.16,white,.57*g+flash,2,12);
  spray(b,68,white,2.51,1.55,1.58);
}

// Project the points, bezel, jewels and arches of a crown onto a cylinder.
// It drops as a rigid object before the gold filaments rise through it.
function sovereign(b){
  const {t}=b;
  const drop=unit(t/.24),bounce=beat(t,.263,10);
  const h=.71+1.26*(1-drop*drop)+.13*bounce+.51*unit(t-.4);
  const r=.91*out(t*7)+bounce*.15;
  const at=(a,y,radius=1)=>polar(r*radius,a+t*.87-.25,h+y);
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    const peak=at(a,.94+.27*(i%2),1.27);
    const jewel=at(a,.39,1.08);
    for(const s of [-1,1]){
      const foot=at(a+s*PI/10,.18),p=at(a,.25);
      const notch=at(a+s*PI/10,.57,1.1);
      b.quad(foot,p,peak,notch,i%2?0x9a3912:0xb56112,s===1?.79:.54,.79);
      b.stroke([notch,at(a+s*.124,.613,1.16),peak],.066,gold,1.22);
      b.stroke([foot,at(a+s*.043,.53,1.06),peak],.026,white,.89);
    }
    b.shard(jewel,peak,.105,gold,1.09);
    b.spot(peak,.181,white,1.18,3);
    b.spot(jewel,.147,red,1.39);
    const f=at(a,.275,1.025);
    b.shard(f,at(a,.56,1.085),.103,0xff1604,.94);
    b.spot(f,.084,gold,.87);
    if(t>.215){
      const lower=polar(r*1.16,a,.07);
      const tip=polar(r*1.32,a,.14+(1.52+b.random[i]*1.7)*out((t-.215)*4.8));
      b.stroke([lower,mix(lower,tip,.37),tip],.044,gold,bounce+.19,1);
    }
  }
  for(const y of [0,.085,.23])b.stroke(around(56,a=>at(a,y)),y===.085?.094:.049,y===0?white:gold,1.17);
  burst(b,[0,h,.05],1.37,gold,.47+bounce);
  spray(b,62,gold,1.67,2.06,2.06);
}

// A dark occluding horizon. Draw the back half of the disc first and
// lens it up over the shadow, leaving the near half across the silhouette.
function singularity(b){
  const {t,random}=b;
  const collapse=unit((t-.64)*2.11)**2;
  const r=out(t*4.6)*(1-collapse),h=1.42;
  const centre=[0,h,0];
  b.spot(centre,1.99*r,violet,.56);
  for(let j=0;j<46*b.detail;j++){
    const f=(random[j+103]+t*.79)%1,a=5.4*f+j*2.4;
    const stone=u=>{
      const d=r*(2.54-2.12*u);
      return [d*cos(a+2.9*(u-f)),h+sin(a+2.9*(u-f))*d*.73,d*.34*cos(a)];
    };
    b.shard(stone(f-.058),stone(f),.054*r,j%2?pink:violet,1.26*sin(PI*f));
  }
  for(let half=0;half<2;half++){
    if(half===1)b.spot(centre,1.05*r,0xbe6bff,1.62,4);
    for(let j=0;j<14*b.detail;j++){
      const radius=(.97+random[j]*1.11)*r;
      const phase=t*(2+j*.18)+j*3;
      const stream=path(28,f=>{
        const a=(f-half)*PI;
        const x=cos(a)*radius,y=sin(a)*radius*.19;
        const lift=half?0:.95*r*Math.exp(-3.34*x*x)*sin(a);
        return [x,h+x*.265-y+lift,sin(a)*radius];
      });
      b.stroke(stream,.032+random[63+j]*.05,j%4?violet:pink,.27+.22*sin(phase));
    }
    for(let j=0;j<18*b.detail;j++){
      const u=(j*.61+t*.78)%1,angle=PI*(j*.615+t*.58+u*u*.7)%PI-half*PI;
      const spiral=path(9,f=>{
        const a=angle-.31*f,dist=(.65+1.98*(1-u)+f*.32)*r;
        return [cos(a)*dist,h+cos(a)*dist*.267-sin(a)*dist*(.18+.52*(1-u)),dist*sin(a)];
      });
      b.stroke(spiral,.034,j%3?0x955aff:white,.91*sin(PI*u),.89);
      b.spot(spiral[0],.078,pink,sin(PI*u));
    }
  }
  burst(b,centre,1.87,0xc46cff,beat(t,1.07,24));
}

// Suspended octagonal prism. Eight faces separate along their normals,
// sending a refracted fan through the opening rather than an expanding ring.
function refraction(b){
  const {t}=b;
  const g=out(t*6),split=out((t-.25)*2.12);
  const h=1.36+.31*g;
  const face=(i,a,r,y)=>polar(r*g+.91*split,i*PI/4+t*1.36+a,h+y*g+.42*split*cos(i*3.1));
  for(let i=0;i<8;i++){
    const tip=face(i,0,.07,1.59),bottom=face(i,0,.04,-1.37);
    const l=face(i,-.39,.68,.35),r=face(i,.39,.68,.35);
    const lo=face(i,-.39,.56,-.33),ro=face(i,.39,.56,-.33);
    const col=[0x126aff,0x3af5ff,0xb569ff,0xff6adc][i%4];
    b.quad(l,tip,r,r,col,.63,.56);b.quad(lo,ro,bottom,bottom,col,.45,.64);
    b.quad(l,lo,r,r,ice,.58,.44);b.quad(r,lo,ro,ro,col,.3,.58);
    b.stroke([tip,l,lo,bottom,ro,r,tip],.031,ice,.94);
    b.stroke([lo,r,l],.02,pink,.9);
    b.spot(tip,.237,white,1.21,3);
    if(split>0){
      const x=(i%2?1:-1)*split*(1.88+.69*cos(i*3.1));
      const p=[x,h+(Math.floor(i/2)-1.5)*1.06*split,.7*sin(i)];
      b.shard(mix(p,[0,h,0],.42),p,.112,col,1.28);
      b.stroke([[0,h,0],p],.045,col,1.14*(1-split));
    }
  }
  const power=beat(t,.31,5);
  for(let i=-2;i<=2;i++)
    b.stroke([[0,h,.71],[3,h+i*.32-.23,.46]],.059,[red,gold,ice,blue,pink][i+2],power*1.22);
  b.stroke([[-2.7,h+.24,.44],[0,h,.71]],.076,white,power);
  burst(b,[0,h,.74],1.06,ice,.38+1.16*power);
}

function arc(b,a,c,key,w){
  const shift=Math.floor(b.t*24);
  const pts=path(14,u=>{
    const p=mix(a,c,u),j=(key*17+shift*7+Math.round(u*14))%175;
    p[0]+=(b.random[j]-.5)*.41*sin(u*PI);
    p[1]+=(b.random[j+13]-.5)*.41*sin(u*PI);
    return p;
  });
  b.stroke(pts,w*3,blue,.81);
  b.stroke(pts,w,white,1.43);
}

// Opposing contacts cage the target. Collapse to a point on the second
// discharge and peel away as a pair of horizontal discharge leaders.
function shortCircuit(b){
  const {t}=b;
  const collapse=out((t-.47)*4),r=out(t*7)*1.34*(1-collapse);
  const centre=[0,1.34,0],spark=beat(t,.081,15)+beat(t,.63,11);
  if(r>.017){
    for(let i=0;i<6;i++){
      const a=i*PI/3+t*3.16;
      const mid=polar(1.04*r,a,1.34+.17*sin(3*a));
      const top=[0,1.34+r,0],bottom=[0,1.34-r,0];
      for(let j=0;j<2;j++){
        const y=1.34+(j?-1:1)*r*.73;
        const elbow=polar(.79*r,a+.37,y);
        arc(b,j?bottom:top,elbow,i+j,.026);
        arc(b,elbow,mid,i+j+12,.024);
      }
      b.spot(mid,.24,ice,1.31,3);
      if(i%2)arc(b,mid,centre,i,.02);
    }
    b.spot(centre,r*1.23,0x1725ff,.69);
    for(let i=0;i<2;i++){
      const ring=around(45,a=>polar(1.06*r,a,1.34+.42*r*sin(a+t*6+i*PI)));
      b.stroke(ring,.093,0x2255ff,.92);
      b.stroke(ring,.027,ice,1.17);
    }
  }
  if(t>.58&&t<.84)for(const s of [-1,1]){
    const x=out((t-.58)*6)*s*2.55;
    arc(b,centre,[x,1.34+s*.59,0],s+4,.059*(1-unit((t-.65)*5)));
  }
  burst(b,centre,.66+spark*1.23,0x5a8aff,.71+spark);
  spray(b,47,ice,1.86,1.41,3.05);
}

// Draw the eclipse first, then the rising coils and the trailing whiskers.
// Positions stay in the same depth-tested, ceiling-limited victim frame.
function sunEater(b){
  const {t}=b,ascend=out(t*1.66),collapse=unit((t-.84)*2.76)**2;
  const radius=(1-collapse)*out(t*5.7),centre=[0,1.56,0];
  if(radius>0){
    b.spot(centre,1.61*radius,0xff3903,.94,4);
    b.spot(centre,1.21*radius,0x9d2411,.82);
    b.spot(centre,.91*radius,0xff5708,.36,2,.17);
    b.stroke(around(46,a=>polar(1.05*radius,a,0)).map(([x,,z])=>[x,1.56+z,0]),.062,gold,1.15);
  }
  const angle=1.6+ascend*9.54+collapse*3.2;
  function coil(u){
    const a=angle-8.5*u,r=(1.12+.26*Math.sin(u*5))*(1-collapse);
    return [r*cos(a),.24+2.34*ascend*(1-u)*(1-collapse)+collapse*1.18,.55+r*.27*sin(a)];
  }
  const length=unit(t*2.3);
  const back=path(72,u=>coil(u*length));
  b.stroke(back,.29,red,.72,.38);b.stroke(back,.064,gold,1.21,.54);
  for(const s of [-1,1]){
    const flank=path(57,u=>{
      const p=coil(u*length);
      return [p[0]+s*.124*cos(angle-u*length*8.5)*knot(u),p[1]+s*.119*knot(u),p[2]];
    });
    b.stroke(flank,.023,gold,.98,.65);
  }
  function knot(u){return (1-u)*(1-collapse)*length}
  for(let i=1;i<34;i++){
    const p=coil(i/34*length),q=coil((i+1)/34*length),s=(1-i/34)*(1-collapse);
    b.shard(p,[q[0]+p[0]*.18*s,q[1]+.14*s,q[2]],.072*s,i%2?gold:red,.89);
  }
  const h=coil(0),k=ascend*(1-collapse);
  const at=(x,y)=>[h[0]+x*k,h[1]+y*k,h[2]+.1];
  for(const s of [-1,1]){
    const side=(x,y)=>at(s*x,y);
    // Raised cheek, sweeping brow and lower jaw, in profile against the sun.
    b.quad(at(0,.27),side(.36,.22),side(.28,-.16),at(0,-.34),0x591709,1,.95);
    b.quad(at(0,.07),side(.14,-.02),side(.19,-.29),at(0,-.32),0x310904,1,.92);
    b.stroke([at(0,.11),side(.15,.22),side(.29,.22),side(.62,.41)],.047*k,gold,1.34,.67);
    b.stroke([side(.28,.04),side(.38,-.09),side(.23,-.22),side(.16,-.41),at(0,-.46)],.039*k,red,1.4,.43);
    b.stroke([at(0,-.21),side(.11,-.16),side(.18,-.25),side(.09,-.32),at(0,-.31)],.021*k,gold,1.34);
    b.shard(side(.13,-.29),side(.094,-.41),.039*k,white,1.);
    for(let j=0;j<6;j++)b.stroke(path(10,u=>side(.2+u*(.44+.16*sin(j*1.26)),.17-j*.058+.12*sin(6*u+j*.37+t*4)+(.26-j*.1)*u)),.033*k,j%2?red:gold,.98,.9);
    b.stroke([at(.13*s,.06),at(.39*s,.38),at(.37*s,.56),at(.65*s,.78)],.058*k,gold,1.2,.8);
    b.stroke([at(.37*s,.45),at(.69*s,.58)],.037*k,gold,1.3,.6);
    b.stroke([at(.04*s,0),at(.28*s,.13)],.057*k,white,2,.7);
    b.stroke(path(24,u=>at(s*(.07+u*1.28),-.16+.18*sin(u*6+t*5)*u-.28*u)),.032*k,gold,1.3,.74);
    b.spot(at(.145*s,.076),.14*k,gold,2,3);
  }
  burst(b,[0,1.48,.91],2.65,gold,beat(t,1.15,10));
  if(t>.83){b.t=t-.83;spray(b,72,gold,2.56,3.86,6.3);b.t=t}
}

const sequences=[null,frost,firebird,lotus,thunderfall,nova,sovereign,singularity,refraction,shortCircuit,sunEater];
const lifetime=[0,.97,1.12,1.23,.86,1.09,1.04,1.24,1.02,.93,1.52];

export function finishers(scene,contact){
  const material=finishMaterial();
  const pool=Array.from({length:4},()=>{
    const batch=strokeBatch(material);
    batch.random=new Float32Array(4*88);
    scene.add(batch.mesh);
    return batch;
  });
  let serial=0;
  function play(id,pos,time,head,stage,intensity){
    if(!intensity||!pos||!sequences[id]||!Number.isFinite(time+pos.x+pos.y+pos.z))return;
    const b=pool[serial++%pool.length],mesh=b.mesh;
    b.id=id;b.start=time;b.detail=intensity===1?.5:1;
    b.strength=intensity===1?.72:1;
    let seed=serial*1031+id;
    for(let i=0;i<b.random.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      b.random[i]=seed/4294967296;
    }
    // Keep airborne kills at the victim's height. Scale down uniformly
    // below low ceilings, preserving the proportions of the entire figure.
    const hit=contact?.(pos);
    const available=Number.isFinite(hit?.ceiling)?hit.ceiling-pos.y:Infinity;
    const radius=1+(head?.07:0)+Math.min(4,stage||0)*.022;
    mesh.position.copy(pos);
    mesh.scale.setScalar(Math.max(.24,Math.min(radius,(available-.07)/3.63)));
    mesh.name='finisher-'+id;
    mesh.visible=false;b.orient=true;b.active=true;
  }
  function update(time,camera){
    for(const b of pool){
      if(!b.active)continue;
      const t=time-b.start,d=lifetime[b.id];
      if(t<0||t>=d){b.active=b.mesh.visible=false;continue}
      if(b.orient){
        const p=b.mesh.position,c=camera.position;
        b.mesh.rotation.y=Math.atan2(c.x-p.x,c.z-p.z);
        b.orient=false;
      }
      b.t=t;b.begin(b.strength*out((d-t)/(.37*d)));
      sequences[b.id](b);
      b.commit();
    }
  }
  function clear(){for(const b of pool)b.active=b.mesh.visible=false}
  return {play,update,clear};
}
