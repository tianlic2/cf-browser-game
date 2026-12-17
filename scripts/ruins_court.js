// The east walk has lost the middle roof bays. Its southern gable
// came down outwards when the column at the garden end split.
import {post,canopy} from './ruins_gate.js';
import {scree,slipped,snapped} from './ruins_wreckage.js';
const signs=[-1,1],pi=Math.PI;
const ash=['wood',0xbdb5a4],grey=['stone',0xbcb8a5],green=['bronze',0x91b59a];
const fixed=(k,...args)=>{const b=k.hit(...args);b.walkable=false;return b;};

export function cloister(k){
  const west=16.72,east=22.28;
  k.solid(19.5,.068,.3,6.64,.136,26.2,'paving');
  for(const z of [-12.3,-8.1,-3.9,.3,4.5,8.7,12.9]){
    const wreck=z===.3;
    for(const x of [west,east]){
      const sign=x===west?-1:1;
      if((wreck||z===12.9)&&x===west){
        const top=wreck?1.27:.82;
        post(k,x,.136,z,top,.204);
        snapped(k,[x,top,z],[x+.035,top+.32,z+.049],.241,.246,'wood');
        continue;
      }
      post(k,x,.136,z,3.09,.204);
      for(const s of signs){
        k.beam([x,2.54,z],[x,3.17,z+s*.854],.13,.145,'wood');
        k.beam([x,2.74,z],[x+sign*.67,3.24,z+s*.08],.158,.18,'teal');
        k.box(x+sign*.42,3.22,z+s*.18,.74,.153,.22,'red');
      }
    }
    if(wreck||z===12.9)continue;
    k.box(19.5,3.37,z,6.66,.229,.252,'wood');
    k.box(19.5,4.14,z,.174,1.51,.174,'wood');
    for(const s of signs){
      k.beam([19.5+s*2.28,3.38,z],[19.5,4.97,z],.124,.19,'wood');
      k.box(19.5+s*1.61,3.8,z,.158,.92,.171,'red');
    }
  }
  for(const [z,w,damage] of [[-8.1,4.68,0],[8.7,4.72,4]]){
    canopy(k,19.5,z,3.69,w,3.75,1.65,true,damage);
    for(const d of signs){
      const cut=damage?(d<0?4.63:1.54):0;
      k.box(19.5+d*2.78,3.11,z-cut*.5,.24,.235,2*w-cut,'teal');
      k.box(19.5+d*3.26,3.37,z-cut*.5,.162,.178,2*w-cut,'wood');
      k.box(19.5+d*1.62,4.24,z-cut*.5,.138,.146,2*w-cut,ash);
    }
    const cut=damage?2.37:0;
    k.box(19.5,5.13,z-cut*.5,.232,.223,w*2-cut,'wood');
  }
  brokenBay(k);
  k.beam([east,3.12,-3.91],[east,3.12,4.54],.235,.255,'wood');
  k.beam([east,3.1,.32],[21.06,.24,2.36],.207,.186,ash);
  fixed(k,21.56,1.22,1.41,1.11,2.36,1.8);
  // Rear screens split into their stone apron and the remaining muntins.
  for(let i=0;i<6;i++){
    if(i===1||i===3||i===4)continue;
    const z=i*4.2-10.2;
    k.box(east,.52,z,.32,.77,4.21,'brick');
    k.box(east,.94,z,.46,.109,4.2,'stone');
    fixed(k,east,1.55,z,.369,2.88,4.2);
    for(let j=-6;j<=6;j++){
      const y=(j===-2||j===-3)&&i!==5?1.45+j*.17:2.94;
      k.box(east,(.984+y)/2,z+j*.286,.069,y-.984,.063,'wood');
      if(j%2||y<2.5)continue;
      for(const s of signs){
        k.beam([east,2.44,z+j*.286],[east,1.98,z+j*.286+s*.267],.044,.048,'red');
        k.beam([east,1.52,z+j*.286],[east,1.98,z+j*.286+s*.267],.044,.048,'red');
      }
    }
    for(const h of [1.11,1.5,2.44,2.91])k.box(east,h,z,.104,.097,4.09,'wood');
  }
  // The centre bay sheared at the mortises. Two short ends remain above
  // the break. The separated purlin is wedged against the low post.
  snapped(k,[16.39,3.38,-3.91],[16.62,.23,-.96],.158,.191,ash);
  snapped(k,[16.74,3.42,-3.91],[16.91,2.35,-3.06],.13,.136);
  snapped(k,[17.12,3.43,-3.91],[16.61,1.58,.18],.185,.174,'red');
  snapped(k,[17.46,3.37,-3.91],[18.21,.32,-1.42],.12,.14,ash);
  snapped(k,[17.78,3.43,-3.91],[17.62,2.6,-3.29],.106,.149);
  snapped(k,[18.12,3.43,-3.91],[17.43,.35,-.66],.112,.148);
  k.beam([16.39,.21,-1.62],[17.72,.387,-.57],.142,.152,'teal');
  fixed(k,17.32,1.25,-2.32,1.86,2.31,3.13);
  scree(k,17.44,-.97,.97,.92,.34,54,.136);
  // A surviving wooden bench locks into two wall bays.
  for(const z of [-10.2]){
    for(const a of [-1.46,1.46]){
      k.box(17.1,.417,z+a,.55,.56,.144,'wood');
      k.beam([17.12,.21,z+a],[17.12,.622,z+a-Math.sign(a)*.65],.08,.116,'wood');
    }
    for(let j=-1;j<=1;j++)k.box(17.1+.224*j,.736,z,.209,.104,3.89,ash);
    fixed(k,17.1,.455,z,.661,.66,3.79);
  }
}

function brokenBay(k){
  // Left of the clear aisle, a tied patch of tiles rode down with the
  // shoulder beam. The failed truss leans against the remaining cross tie.
  const pin=[16.72,3.21,8.7], foot=[16.47,1.036,12.97];
  snapped(k,pin,foot,.27,.259,'teal');
  snapped(k,[16.22,3.38,8.7],[15.65,.296,13.19],.184,.181,'wood');
  snapped(k,[17.88,4.16,8.7],[16.58,1.26,12.77],.149,.162,ash);
  snapped(k,[19.51,5.09,10.64],[17.19,.373,13.9],.213,.19,'wood');
  k.beam([16.77,2.73,9.57],[19.5,5.13,10.76],.193,.219,'red');
  k.beam([16.46,1.03,12.86],[19.48,4.96,10.62],.094,.147,'red');
  // A plate pulled out of its socket on the intact side. Old tie holes
  // and two short cantilevers indicate the original span.
  snapped(k,[22.28,3.14,12.9],[20.42,2.65,13.01],.192,.191,'red');
  snapped(k,[22.28,3.15,12.9],[22.29,3.15,11.49],.217,.224,'teal');
  k.beam([22.28,2.34,12.9],[21.24,2.86,12.96],.158,.135,'wood');
  slipped(k,[14.84,.21,12.54],[16.77,3.31,9.01],2.96,23);
  scree(k,15.47,12.16,1.66,2.02,.63,33);
  scree(k,17.09,13.21,1.2,1.64,.74,61,.073);
  // Stepped proxies follow the supports. Keep the high diagonal above the
  // visitor at the passage centre, without putting a wall across the path.
  for(let j=0;j<5;j++){
    const t=(j+.5)/5,h=3.29-2.61*t;
    fixed(k,16.78-1.56*t,h/2+.12,8.86+3.79*t,2.33,h,.771);
  }
  for(let j=0;j<5;j++){
    const t=(j+.5)/5;
    fixed(k,17.19+t*2.32,.497+4.72*t,13.9-3.26*t,.49,1.01,.664);
  }
  k.beam([15.16,.26,13.86],[17.46,1.04,12.35],.15,.168,ash);
  k.beam([17.41,.21,10.04],[17.26,.89,13.67],.196,.138,'wood');
}
const fract=x=>Math.abs(Math.sin(x*1.02457)*273.019)%1;

// Long walls alternate rendered panels, exposed masonry and open losses in
// the capping. The playable boundary always ends on solid stone.
export function walls(k){
  function run(x,z,len,turn,seed,internal=false){
    const bays=Math.ceil(len/4.68),size=len/bays;
    const at=(u,y,d=0)=>turn?[x+d,y,z+u]:[x+u,y,z+d];
    function put(u,y,d,w,h,t,m){ k.box(...at(u,y,d),turn?t:w,h,turn?w:t,m); }
    for(let i=0;i<bays;i++){
      if(turn&&x>0&&(i===5||i===11))continue; // two gates out to the cliff
      const u=-len/2+(i+.5)*size;
      const split=(seed+i)%6===2;
      const H=internal?2.69:2.82+.22*Math.cos(i*1.29+seed);
      const lo=split?1.74:H;
      fixed(k,...at(u,lo/2),turn?.57:size,lo,turn?size:.57);
      put(u,lo/2,0,size,lo,.454,'brick');
      put(u,.262,0,size,.524,.608,'rock');
      put(u,.539,0,size,.103,.671,grey);
      // Render detaches in islands around wet joints. Vary both the depth
      // and the origin of the loss on the two exposures of each panel.
      for(const s of signs){
        const key=seed*97+i*37+23*s,center=.12+.76*fract(key);
        const extent=.13+.42*fract(key+1),rise=.17+.79*fract(key+2);
        const p=(j,upper)=>{
          const t=j/32,detached=Math.max(0,1-Math.abs(t-center)/extent);
          const line=.525+.12*fract(key+j*37)+.128*fract(key+Math.floor(j/3)*23)+
            rise*detached*(.59+.65*fract(key+j*49));
          return at(u+(t-.5)*size,upper?lo-.04:Math.min(lo-.14,line),.237*s);
        };
        for(let j=0;j<32;j++)k.face([p(j,false),p(j,true),p(j+1,true),p(j+1,false)],'plaster');
      }
      if(split){
        // Only bonded ends of successive brick courses survive. The
        // ragged coping stones rest on the undamaged returns at the piers.
        for(const s of signs){
          const key=seed+i*13+s,rows=5+Math.floor(2*fract(key)),bay=size/13;
          let reach=(s===1?5:6)+fract(key);
          for(let row=0;row<rows;row++){
            const end=Math.max(1,Math.floor(reach-(row%2)*.5)+(row%2)*.5);
            for(let t=0;t<end;){
              const length=Math.min(end-t,!t&&row%2?.5:1);
              put(u+s*(size*.5-(t+length*.5)*bay),lo+.154*(row+.5),0,
                length*bay-.009,.153,.44+.023*fract(key+row*7+t),row%3?'brick':grey);
              t+=length;
            }
            reach=Math.max(1,end-.17-fract(key+row*71)*.87);
          }
        }
      }else{
        for(const s of signs)k.face([at(u-size/2,H-.05,s*.48),at(u+size/2,H-.05,s*.48),
          at(u+size/2,H+.289),at(u-size/2,H+.289)],'roof');
        put(u,H+.28,0,size,.116,.16,'ridge');
        put(u,H-.11,0,size,.138,.76,'ridge');
        for(let j=0;j<16;j++){
          const a=u+((j+.5)/16-.5)*size;
          for(const s of signs)k.pipe(at(a,H-.027,s*.482),at(a,H+.257),.049,'ridge',5);
        }
      }
      for(const s of signs)if(s===1||!i){
        const a=u+s*(size/2-.13);
        put(a,H*.51,0,.36,1.02*H,.622,'brick');
        put(a,H+.09,0,.447,.15,.681,'ridge');
        put(a,H+.192,0,.474,.09,.76,'stone');
      }
    }
  }
  for(const s of signs){
    run(27.68*s,0,78,true,s+2);
    run(0,38.69*s,55.05,false,s+6);
    run(8.65*s,24,3.72,false,s+3,true);
    run(20.72*s,24,13.92,false,s+7,true);
  }
}

// The old approach is marked by unlit votive lanterns. On each surviving
// lantern the roof bears on four small posts, leaving genuine openings.
function lantern(k,x,z,ruined){
  const part=(a,b,r,t,mat,n=8)=>k.pipe([x,a,z],[x,b,z],r,mat,n,t);
  part(0,.124,.483,.483,'rock');
  part(.124,.262,.436,.279,'stone');
  part(.262,.322,.272,.272,grey);
  part(.322,.398,.243,.174,'stone');
  part(.398,.996,.158,.132,grey);
  part(.996,1.104,.14,.266,'stone');
  part(1.104,1.183,.331,.361,'stone');
  part(1.183,1.231,.377,.377,grey);
  for(const a of signs)for(const b of signs){
    if(ruined&&a+b>0)continue;
    const h=ruined?.163+.04*(a+b):.436;
    k.box(x+a*.192,1.231+h*.5,z+b*.192,.074,h,.074,'stone');
  }
  part(1.234,1.268,.174,.174,'bronze');
  if(!ruined){
    part(1.666,1.738,.334,.382,'stone');
    part(1.736,1.812,.49,.466,'ridge');
    part(1.812,1.932,.469,.218,'ridge');
    part(1.932,2.036,.218,.121,'ridge');
    part(2.036,2.092,.139,.139,grey);
    part(2.092,2.219,.083,.132,'stone');
    part(2.219,2.369,.132,.016,'stone');
  }
  const h=ruined?1.41:2.32;
  fixed(k,x,h/2,z,.663,h,.663);
}

// Bronze tripod in the east apron. Hollow bowl with turned rim, ash,
// pierced handles and a corroded belly. Keep the axis to the altar open.
function vessel(k,x,z){
  const a=(r,t,h)=>[x+r*Math.cos(t),h,z+r*Math.sin(t)];
  const plate=(h,t,r,R,m)=>k.pipe([x,h,z],[x,t,z],r,m,16,R);
  plate(0,.104,1.313,1.31,grey);plate(.104,.223,1.28,1.208,'stone');
  for(let i=0;i<3;i++){
    const t=i*2*pi/3+.51;
    k.pipe(a(.789,t,.223),a(.783,t,.33),.179,'bronze',10,.158);
    k.pipe(a(.783,t,.33),a(.671,t,.858),.127,'bronze',10,.18);
    k.pipe(a(.671,t,.813),a(.577,t,1.01),.216,green,10,.223);
  }
  plate(.773,.97,.601,1.02,'bronze');plate(.97,1.279,1.02,1.096,'bronze');
  plate(1.279,1.486,1.096,.961,green);plate(1.486,1.597,.961,.934,'bronze');
  plate(1.594,1.607,.927,.927,['rock',0x736a5c]);
  for(let i=0;i<32;i++){
    const t=i*pi/16,b=t+pi/16;
    k.face([a(.93,t,1.596),a(.998,t,1.736),a(.998,b,1.736),a(.93,b,1.596)],'bronze');
    const u=a(1.04,t,1.13),v=a(1.094,t,1.13);
    k.pipe(u,v,.059,i%5?'bronze':green,6,.042);
    if(i%3!==1){
      const f=.18+.58*fract(i*3);
      k.pipe(a(f,t,1.60),a(f+.043,t,1.66+.121*fract(i*14)),.008,'dark',5);
    }
  }
  for(const [h,r,t] of [[.975,1.012,.041],[1.274,1.091,.037],[1.475,.954,.036],[1.734,1.01,.071]])
    k.ring(x,h,z,r,t,'bronze','y',26);
  for(const s of signs){
    const cx=x+s*1.19;
    const points=[[.982,1.267],[1.34,1.594],[1.416,1.99],[1.324,2.219],[1.144,2.22],[1.077,2.064],[1.16,1.929]];
    for(let i=0;i+1<points.length;i++){
      const end=([r,h])=>[x+r*s,h,z];
      k.beam(end(points[i]),end(points[i+1]),.182,.124,i%2?green:'bronze');
    }
    k.pipe([cx,2.21,z-.105],[cx,2.21,z+.105],.08,green,8);
  }
  fixed(k,x,.906,z,2.05,1.686,2.05);
}

function scatter(k,cx,cz,n,span){
  for(let i=1;i<=n;i++){
    const a=fract(i*31+cz)*pi*2,f=span*(.05+fract(i*12+cx)**1.6);
    const x=cx+Math.cos(a)*f,z=cz+Math.sin(a)*f*.64;
    const size=.03+.19*fract(i*93.2)**2;
    const at=(t,h,r)=>[x+Math.sin(t)*size*r,h,z+Math.cos(t)*size*r];
    const m=i%6===0?'brick':i%3?'ridge':grey;
    const top=at(a,size*.49,.21);
    for(let j=0;j<5;j++)k.face([at(j*pi*.4,-.004,1),at((j+1)*pi*.4,-.004,1),top],m);
  }
}

export function relics(k){
  for(const s of signs){
    lantern(k,s*5.92,30.21,s<0);
    lantern(k,s*3.92,13.52,s>0);
    lantern(k,s*5.16,-2.37,false);
    for(const [x,z] of [[7.54,22.46],[6.34,27.74],[6.54,-6.51],[4.0,13.56],[24.11,24.52],[9.2,-21.66]])
      scatter(k,s*x,z,23,1.17);
  }
  vessel(k,5.56,5.87);
  for(const [x,z] of [[-9.47,3.72],[9.34,6.03],[22.69,-.25],[13.77,21.13],[-15.14,29.1]]){
    // Isolated ends of fallen purlins lie in the remains of their tile bed.
    scatter(k,x,z,56,2.5);
    for(let i=0;i<3;i++){
      const angle=(i-1)*.394+.17,length=1.52-.24*i;
      k.beam([x-length*Math.cos(angle),.067,z+Math.sin(angle)*length],
        [x+length*Math.cos(angle),.093+.042*i,z-Math.sin(angle)*length],.117,.13,i?'wood':'dark');
    }
  }
}
