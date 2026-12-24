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

// The fractional part carries local age per strip so several victims can
// share one material and still run independent clocks.
const brush=(b,k)=>k+.1+.4*b.t;
function field(b,p,w,aspect,c,energy,opacity,type=5){
  const [x,y,z]=p,h=w*aspect;
  b.quad([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],
    c,energy,opacity,brush(b,type));
}
// Curved, two-sided strips. s = -1 and +1 trace the two moving edges.
// U stays continuous across joints for the specular wave and etched ribs.
function vane(b,n,at,c,power,cover,type=8){
  let a=at(0,-1),d=at(0,1);
  for(let i=1;i<=n;i++){
    const l=at(i/n,-1),r=at(i/n,1);
    b.quad(a,l,r,d,c,power,cover,brush(b,type),(i-1)/n,i/n);
    a=l;d=r;
  }
}
function glint(b,p,s,c,k){
  b.spot(p,s,c,k*.63);
  b.spot(p,s*1.32,white,k,3);
}
function shock(b,r,c,power,offset=0){
  const wave=around(b.detail===1?56:30,a=>polar(r,a,.052+offset));
  b.stroke(wave,.122,c,.49*power);
  b.stroke(wave,.033,white,.74*power);
  b.spot([0,.08+offset,0],r*1.2,c,.39*power,2,.17);
}

// A frozen wolf breaks out of an ice shelf. The mask is assembled in depth
// from the ears through the cheeks, nose and fangs, then flies apart.
function frost(b){
  const {t,random}=b;
  const rise=out(t*4.5),breakup=unit((t-.54)*1.77),split=breakup*breakup;
  const h=1.02+rise*.58+.10*sin(t*6),size=rise*(1+.08*beat(t,.2,6))*(1-.61*split);
  const hit=beat(t,.17,9)+beat(t,.64,8);
  field(b,[0,1.44,-.42],2.22,.92,0x218cff,1.26*rise,.7);
  shock(b,2.24*out(t*2),ice,rise*(1-unit(t)));
  for(let i=0;i<18*b.detail;i++){
    const a=i*2.4,p=out((t-random[i]*.138)*4.8),v=random[30+i],r=.4+p*(.76+v);
    const tip=polar(r,a,.12+p*(.38+v*1.87)*(1-.62*split));
    const root=polar(.25+v*.42,a,.02);
    b.shard(root,tip,.19*p,i%2?0x1783d5:0x3cdfff,.75);
    b.stroke([root,tip],.042,ice,p*.83,.55);
    glint(b,tip,.16,ice,p*(.51+hit));
  }
  for(const s of [-1,1]){
    const at=(x,y,z=0)=>[s*(x*size+split*x*1.31),h+y*size+split*(y-.13),z*size+.35];
    const facet=(a,d,e,c,k)=>b.quad(at(...a),at(...d),at(...e),at(...e),c,k,.94);
    const top=[0,.83],brow=[.52,.55,.1],temple=[.76,.24],outer=[.81,-.19,.08];
    const nose=[0,-.56,.62],bridge=[0,.16,.39],cheek=[.57,-.44,.22],lip=[.27,-.66,.52];
    const ear=[.78,1.17,-.15],tip=[.31,-.98,.37];
    facet([.32,.58],ear,temple,0x3573ad,.87);
    facet(brow,[.74,1.01],temple,0x030f23,.91);
    facet([0,1.04],brow,bridge,0x2367b1,.88);
    facet(top,temple,bridge,0x1a63ae,.93);facet(brow,top,bridge,0x3368af,.49);
    facet(bridge,temple,cheek,0x02132c,1);facet(temple,cheek,outer,blue,.98);
    facet(bridge,cheek,nose,0x3191cb,.94);facet(nose,cheek,lip,ice,.67);
    facet(bridge,nose,[.17,-.39,.58],ice,.53);
    facet([0,-.41,.63],[.16,-.43,.61],nose,0x020914,1);
    facet(nose,lip,[0,-1.02,.37],0x04112e,1);
    facet(lip,tip,[0,-1.02,.37],0x187db5,.66);
    // Overlap the tufts, keeping the socket in shadow under a swept brow.
    for(let i=0;i<(b.detail===1?15:9);i++){
      const f=i/(b.detail===1?14:8);
      const root=at(.39+.06*sin(i),.52-.78*f,.22);
      const end=at(.78+.39*sin(f*PI)+.16*random[i],.69-1.59*f+.11*sin(i*7),-.24);
      const lock=(u,v)=>{
        const p=mix(root,end,u),w=v*.106*sin(u*PI);
        return [p[0]+s*(.11*sin(u*PI)+w*.56),p[1]+w-.12*sin(u*PI),p[2]+.17*sin(u*PI)];
      };
      vane(b,8,lock,i%2?0x196cc8:0x399abf,.72,.82);
    }
    for(let i=0;i<8;i++){
      const a=at(.033*i,.16+.041*i,.37),c=at(.09+.068*i,.94-.061*i+.046*sin(7*i),.17);
      vane(b,9,(u,v)=>{
        const p=mix(a,c,u);
        return [p[0]+s*(.074*v-.073)*sin(u*PI),p[1],p[2]+.14*sin(u*PI)];
      },i%2?0x367ec4:0x1068b2,.61,.84);
    }
    facet([.17,-.22,.5],[.56,.1,.37],[.32,-.4,.48],0x10355b,.89);
    facet([.08,.04,.43],[.59,.31,.23],[.25,-.093,.44],0x001034,1);
    b.shard(at(.072,.154,.42),at(.76,.42,.27),.09*size,0x538bb3,1.16);
    b.stroke([at(.096,.143,.47),at(.39,.31,.34),at(.78,.41,.19)],.029,ice,1.42,.69);
    for(let i=0;i<3;i++){
      const fang=at(.21-.067*i,-.59,.66);
      b.shard(fang,at(.16-.061*i,-.82+.061*i,.6),.041*size,ice,1.1);
    }
    for(let i=0;i<5;i++){
      const end=at(.83+.12*cos(i)-.057*i,.16-i*.21,-.1);
      const from=at(.38,.39-i*.12,.08);
      b.shard(from,end,.146*size,i%2?0x26bbff:blue,.89);
      b.stroke([from,end],.021,ice,1,.65);
    }
    b.stroke([at(...ear),at(...temple),at(...outer),at(...tip)],.045,ice,1.06,.25);
    b.stroke([at(...ear),at(...brow),at(...bridge),at(...nose)],.031,ice,1.12,.28);
    b.shard(at(.26,-.52,.47),at(.18,-.96,.61),.087*size,white,1.62);
    const eye=at(.29,.062,.45);
    b.stroke([at(.105,-.017,.42),eye,at(.59,.22,.22)],.061,ice,1.88,.94);
    glint(b,eye,.17,ice,1.13+hit);
  }
  for(let i=0;i<3;i++){
    const p=out((t-.39-.045*i)*5.3),q=unit((t-.62-i*.035)*2.7);
    if(p<=q)continue;
    const slash=path(18,u=>{
      const f=q+(p-q)*u;
      return [2.06-3.24*f-.43*sin(PI*f)-i*.35,3.13-2.93*f+i*.12,1.04];
    });
    b.stroke(slash,.27,blue,.87,.98);b.stroke(slash,.057,ice,1.82,.92);
  }
  if(t>.54){
    for(let i=0;i<57*b.detail;i++){
      const u=unit((t-.54-.14*random[i])*1.6);
      if(u<=0||u>=1)continue;
      const a=i*2.4,r=.37+u*(1.21+random[i+52]);
      const p=[r*cos(a),h+.78*r*sin(a)-u*u,.48+u*random[i+113]];
      b.shard(p,[p[0]-.37*cos(a),p[1]-.28*sin(a),p[2]-.23],.066,ice,sin(PI*u));
    }
  }
  burst(b,[0,1.24,.87],1.78,ice,hit);
  spray(b,69,ice,2.1,3.6,5.1);
}


// A hot updraft lifts a phoenix. Secondary feathers open from the wrist;
// the barbs burn away before the long tail curls unravel.
function firebird(b){
  const {t,random}=b,open=out(t*3.17),lift=out(t*1.84),fold=unit((t-.65)*1.63);
  const h=.51+lift*.94+fold*.38,beatWing=cos(7*t-.16);
  const fire=beat(t,.205,8)+beat(t,.77,6);
  field(b,[0,h,-.64],2.24,.78,0xff2604,1.21*open,.68);
  shock(b,2.37*out(t*1.84),red,open*(1-unit(t)));
  for(const s of [-1,1]){
    field(b,[1.28*s*open,h+.41,-.52],1.61,.77,0xff4204,.84*open,.62);
    for(let i=0;i<(b.detail===1?16:9);i++){
      const row=i>=10,f=(i%10)/(row?5:b.detail===1?9:8),w=out((t-.107*f)*4.36);
      const span=(row?1.53:2.18)*(1-.51*f+.05*sin(5*i))*(1-.37*fold)*w;
      const trail=unit((t-.76-.13*f)*2.73);
      const at=(u,v)=>{
        const q=u*(1-.32*trail),a=q*PI;
        const width=.154*Math.pow(Math.max(0,sin(u*PI)),.7)*v*w;
        const x=.037+span*q+width*(.58-f);
        const y=h+.34*sin(a)+.17*w+(.36+beatWing*.23)*sin(PI*q*.79)
          +(row?.72:1.17)*q*q*(1-1.74*f)+q*(.13*beatWing+fold*.32+.11*sin(i*8.9))+width;
        return [x*s,y,(row?.31:.07)+.31*sin(a)-.42*q*(1-f)+.11*v*sin(a)];
      };
      const k=(1-.74*trail)*w;
      vane(b,b.detail===1?14:10,at,row?0xfc7411:i%2?0xc32303:0xff5304,k*.76,.74,7);
      if(!row){
        const tip=at(1,0);
        // Fire flows along the vane before detaching at the feather tip.
        const flame=(u,v)=>{
          const p=at(.61+.39*u,v*.64);
          p[0]+=s*u*u*(.26+.17*random[i]);
          p[1]+=.21*v*sin(PI*u)+u*u*(.2-f*.28+.096*sin(t*11+i+6*u));
          return p;
        };
        vane(b,13,flame,0xff3803,k*.64,.23,9);
        glint(b,tip,.13,gold,k*(.44+.31*cos(i*5+9*t)));
      }
    }
    for(let i=0;i<5;i++){
      const tail=(u,v)=>[s*open*(.08+(.28+i*.23)*u*(.76+.47*sin(5*u+t*7+i*.81))+.117*v*sin(PI*u)),
        h+.1-u*(1.22-.13*i)+u*u*(.135*i-.31)+.08*v*sin(PI*u),.52-.5*u];
      vane(b,17,tail,i%2?0xd82a04:0xff7c0f,open*.89,.6,i%2?9:7);
    }
    b.shard([0,h-.62,.42],[s*.19,h+.23,.53],.21*open,0xff5c0a,1.13);
    b.stroke(path(21,u=>[s*(.19+1.71*u)*open,h+.21+.7*sin(u*PI*.8)+.04*sin(t*9+u*5),.42]),.064,gold,open,.94);
  }
  const head=(x,y)=>[x*open,h+y*open,.62];
  vane(b,16,(u,v)=>head(-.16*u+.089*sin(u*4.7)+v*(.145-.092*u),-.39+1.07*u),gold,open,.78,7);
  b.shard(head(-.39,.53),head(-.081,.61),.149*open,0xc12205,1.24);
  b.stroke([head(-.41,.55),head(-.27,.66),head(-.078,.68),head(.34,.97)],.041,gold,1.63,.51);
  b.shard(head(-.28,.57),head(-.53,.47),.056*open,0xffbe43,1.24);
  for(let i=0;i<4;i++)b.stroke(path(11,u=>head(-.19+u*(.32+i*.13),.62+u*(.58-i*.12)+.065*sin(6*u+8*t))),.053,i%2?gold:red,open,.89);
  glint(b,head(-.27,.58),.09,white,1.35);
  burst(b,[0,h,.64],.79,red,.27*open+fire);
  for(let i=0;i<52*b.detail;i++){
    const u=(t*.74+random[i])%1,x=(random[56+i]-.5)*(1+3.71*u);
    const p=[x+.23*sin(i+6*u),.16+u*2.87,random[112+i]];
    glint(b,p,.045+random[168+i]*.09,i%2?red:gold,open*sin(u*PI));
  }
}

// Interleaved layers bloom from an upright bud. Petals cup around a
// faceted keel, release from the outer layer and ride a spiral of pollen.
function lotus(b){
  const {t,random}=b;
  const rise=out(t*4.52),bloom=beat(t,.34,7),release=unit((t-.72)*1.57);
  field(b,[0,1.37,-.34],2.14,.84,violet,.91*rise,.68);
  for(let i=0;i<2;i++){
    const k=out((t-i*.175)*1.71);
    shock(b,k*2.35,ice,(1-k*.81)*rise,.07);
  }
  for(let row=0;row<3;row++){
    const n=(b.detail===1?12:8)-2*row,g=out((t-.07*row)*2.52);
    if(!g)continue;
    for(let i=0;i<n;i++){
      const a=tau*i/n+row*.86+t*.73+release*1.12,ca=cos(a),sa=sin(a);
      const breakOff=release*release*(1-row*.35),length=1.84-.32*row;
      const at=(u,v)=>{
        const w=sin(u*PI)**.78*(.52-.088*row)*v*g;
        const r=(.055+(length-.16*row)*u*g+.34*sin(u*PI))*(1+.39*breakOff);
        const y=.21+rise*(.92*row*.24+u*(2.35-1.74*g+row*.53)+.35*u**4-.21*sin(u*PI))
          +.46*Math.abs(w)+breakOff*(1.16+sin(i)*.62);
        return [ca*r-sa*w,y,sa*r+ca*w];
      };
      const c=[0x168fdd,0x6b4eea,0xee51af][row];
      vane(b,13,at,c,.62*g,.79);
      if(b.detail===1){
        for(const side of [-1,1]){
          const edge=path(10,u=>at(u,side*(.57+.14*sin(u*PI))));
          b.stroke(edge,.018,row?pink:ice,.91*g,.87);
        }
      }
      glint(b,at(1,0),.21,row===2?pink:ice,g*(.74+.22*cos(t*8+i)));
    }
  }
  const h=.57+1.22*rise+.44*release;
  for(let i=0;i<7;i++){
    const a=t*3+i*tau/7,at=u=>polar(.34*rise*sin(u*PI),a+u*.96,h+(u-.5)*1.06*rise);
    b.stroke(path(16,at),.038,i%2?ice:pink,rise,.84);
    glint(b,at(.5+.41*sin(i+t*4)),.094,white,rise);
  }
  burst(b,[0,h,.17],.83,pink,.43*rise+bloom);
  glint(b,[0,h+.54,.02],.35,ice,rise);
  for(let i=0;i<40*b.detail;i++){
    const u=unit((t-.14-random[i]*.36)*1.03),a=i*2.4+u*1.49;
    const p=polar(.44+u*(.71+random[i+65]*1.21),a,.36+u*(1.38+random[i+120]*1.87));
    if(i%3)glint(b,p,.111,ice,sin(u*PI));
    else vane(b,6,(v,w)=>[p[0]+.21*v*cos(a)+.085*w*sin(v*PI)*sin(a),p[1]+.245*v+.04*sin(v*PI),p[2]+.24*v*sin(a)+.1*w*sin(PI*v)],i%2?pink:ice,.75*sin(PI*u),.39);
  }
}


// The accretion flow crosses the shadow on its way in. Rock fragments
// stretch along the orbit, leaving only a short lens flare after collapse.
function singularity(b){
  const {t,random}=b;
  const h=1.49,centre=[0,h,0],open=out(t*4.2),collapse=unit((t-.73)*2.25)**2;
  const g=open*(1-collapse),flash=beat(t,1.17,12);
  const tilt=(x,y,z)=>[x*.96-y*.28,h+.28*x+y*.96,z];
  const debris=54*b.detail;
  if(g>0){
    field(b,[0,h,-.74],2.79,.66,0x4a18cb,g*1.17,.86);
    for(let j=0;j<2;j++){
      if(j===1)field(b,centre,2.31*g,1,0x7939ff,.94,1,6);
      for(let i=0;i<13*b.detail;i++){
        const weight=random[i+38],d=(.8+weight*1.78)*g;
        const phi=t*(3+weight*2)+i*2.918;
        const orbit=u=>{
          const a=PI*(u+j),x=d*cos(a),z=d*sin(a);
          const bend=j?.36:.74;
          const y=j?z*(.075+.022*weight)-bend*g*exp(-3*x*x/(g*g))*Math.abs(sin(a)):
            -z*.132+bend*g*exp(-4*x*x/(g*g))*sin(a);
          return tilt(x,y,-z*.51);
        };
        const band=path(b.detail===1?35:20,orbit);
        b.stroke(band,.018+.047*weight,i%3===0?pink:0x836aff,(.154+.135*cos(phi))*(1-weight*.63),.46);
        const k=(phi%PI)/PI;
        glint(b,orbit(k),.102,white,.62*sin(k*PI));
      }
      for(let i=0;i<debris;i++){
        const u=(random[i]+t*(.42+.33*random[i+71])+.42*collapse)%1;
        const theta=i*2.4+u*(2.38+3*u),d=(.61+2.02*(1-u))*g;
        // Back-project anything crossing the shadow behind the disc.
        const behind=sin(theta)>0||Math.abs(cos(theta))*d<.81*g;
        if(behind!==(j===0))continue;
        const at=v=>tilt((d+v*.27)*cos(theta-v),-(d+v*.27)*sin(theta-v)*(.157+.72*(1-u)**2),-d*sin(theta-v));
        const tint=i%5?0xb477ff:0xff9aca;
        b.shard(at(.089),at(0),.019+random[i+86]*.031,tint,sin(u*PI)*.95);
        if(i%2)b.stroke(path(9,v=>at(v*.42)),.025,tint,1.29*sin(PI*u),.95);
        glint(b,at(0),.08,tint,sin(PI*u)*1.15);
      }
    }
    for(const s of [-1,1]){
      const p=tilt(s*.81*g,0,.29);
      glint(b,p,.39,pink,.64+.18*sin(21*t+s));
    }
  }
  burst(b,centre,2.65,0xb291ff,flash);
  if(flash>0)shock(b,2.46*out((t-1.13)*4),violet,flash,h);
}

// Forewings and two swallowtails hinge in depth about the thorax. Each
// refracting cell has its own curvature and a travelling band of light.
function refraction(b){
  const {t,random}=b;
  const open=out((t-.036)*4.08),escape=unit((t-.68)*1.63)**2;
  const wing=.08+.89*sin(t*7.6+.98)**2;
  const h=1.19+.33*open+.096*sin(t*8)+.61*escape;
  const strength=1-escape;
  const shimmer=beat(t,.22,7)+beat(t,.71,8);
  field(b,[0,h,-.72],2.14,.82,0x503aff,1.24*open,.45);
  for(const s of [-1,1]){
    const lift=s*.18*sin(6*t);
    const at=(x,y,z)=>[s*x*open*(1-.66*escape)*(.55+.45*wing),h+y*open+lift*x*.21,z+.34*x*(1-wing)+.27*sin(3*x+t*6)];
    for(let row=0;row<2;row++){
      const n=row?7:9;
      const point=(a,u,v)=>{
        const f=(a+v*.5)/n;
        const x=row?(.86+1.06*sin(f*PI))*(1-.52*f):1.79+.39*sin(PI*f)-.89*f*f;
        const y=row?.04-.94*f-.61*sin(f*PI):1.18*(1-f)**1.25+.12;
        const scallop=.96+.04*sin((v+1)*PI*.5);
        const bulge=sin(PI*u);
        return at(.04+x*u*scallop+.20*bulge*(row?-1:1),y*u*scallop+(row?-.28:.29)*bulge*(1-f),.14+.36*bulge-.29*f);
      };
      for(let i=0;i<n;i++){
        const cell=(u,v)=>point(i+.5,u,v);
        const c=[0x162ace,0x3e22ac,0x00d1ee,0x31a6ff,0x6644d6][(i+row*3)%5];
        vane(b,b.detail===1?13:7,cell,c,.76*strength,.83);
        const end=cell(1,0);
        b.stroke([cell(1,-1),end,cell(1,1)],.032,ice,.83);
        if(i%2===0){
          glint(b,end,.144,white,.87+shimmer);
          const eye=cell(.78,0);
          b.spot(eye,.135*open,0x0be1ff,.96);
          b.shard(cell(.64,0),cell(.91,0),.056*open,0x34135c,.89);
        }
      }
    }
    for(let j=0;j<3;j++){
      const tail=(u,v)=>at(.46+.57*u+.43*sin(u*PI+j*.24)+.066*v*sin(PI*u),-.33-.97*u+.18*j,.14*sin(u*6+t*9+j));
      vane(b,16,tail,j?blue:ice,.86,.48);
      glint(b,tail(1,0),.17,ice,.84);
    }
    b.stroke(path(12,u=>at(.13*u+.16*u*u,.19+.26*u+.03*sin(u*PI),.42)),.017,ice,open);
  }
  b.shard([0,h-.47*open,.49],[0,h+.29*open,.49],.11*open,ice,1.3);
  burst(b,[0,h,.5],.89,ice,.49+shimmer);
  for(let i=0;i<51*b.detail;i++){
    const u=unit((t-random[i]*.29)*1.15);
    const x=(i%2?1:-1)*(.28+random[i+57]*2.24)*out(u*1.64);
    const p=[x+sin(i+u*4)*.21,h+u*(random[107+i]-.51)*3.16,random[180+i]];
    if(i%3===0)b.shard(p,[p[0]-.084*sin(8*u+i),p[1]+.13,p[2]],.038,i%2?blue:ice,sin(u*PI));
    if(i%6===0){
      const q=.167*sin(PI*u);
      for(const side of [-1,1]){
        const wingTip=[p[0]+q*side*(.34+.85*Math.abs(sin(i+16*t))),p[1]+q,p[2]+q];
        b.shard(p,wingTip,.064,ice,1.06*sin(PI*u));
      }
    }
    glint(b,p,.062+random[i]*.068,i%2?ice:violet,sin(u*PI));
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
const lifetime=[0,1.24,1.38,1.48,.86,1.09,1.04,1.43,1.32,.93,1.52];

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
    b.large=id===1||id===2||id===3||id===7||id===8;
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
      // Preserve world scale. Ease the brightest layers off as the player
      // runs through the effect, without shrinking or reorienting the mesh.
      const near=b.large?unit((camera.position.distanceTo(b.mesh.position)-1.6)/3):1;
      b.t=t;b.begin(b.strength*out((d-t)/(.37*d))*(.32+.68*near));
      sequences[b.id](b);
      b.commit();
    }
  }
  function clear(){for(const b of pool)b.active=b.mesh.visible=false}
  return {play,update,clear};
}
