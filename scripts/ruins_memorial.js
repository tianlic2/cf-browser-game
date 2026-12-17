// North retreat. A brick moon gate frames the back door of the sanctuary.
// Two adjacent garden screens end at the surviving, stepped brick bonds.
const Z=-28.21, sides=[-1,1], PI=Math.PI;
const lime=['plaster',0xe9dfc6],weather=['stone',0xa49e85],cap=['ridge',0xc7baa3];
const grey=['brick',0xb6b8ae],pale=['stone',0xf8edd3],lichen=['stone',0x869075];
function stop(k,x,y,z,w,h,d){
  const b=k.hit(x,y,z,w,h,d);b.walkable=false;
}
function coping(k,x,y,len,bow){
  const n=Math.ceil(len/.219),pitch=len/n;
  // Each rain cap returns over the two shoulders. Sag the middle with
  // the settling wall, leaving intact curved tips at the two ends.
  const at=(u,d,h=0)=>[x+len*u*.5,y+bow*u**6+.32*Math.max(0,1-Math.abs(d))**1.42+h,Z+d*.569];
  const run=(j)=>2*j/n-1;
  for(let j=0;j<n;j++){
    const a=run(j),b=run(j+1);
    k.beam(at(a,0,.078),at(b,0,.078),.235,.189,'ridge');
    for(const sign of sides){
      const lost=(j===n-4||j===2)&&sign===1;
      for(let r=0;r<2;r++){
        if(lost&&r===1)continue;
        const p=r*sign*.5,q=(r+1)*sign*.5;
        k.face([at(a,p),at(b,p),at(b,q),at(a,q)],'roof');
        for(const s of sides){
          const rim=(t,d)=>at(a+s*t*.34*pitch/len*2,d,.076*(1-t));
          k.face([rim(0,p),rim(0,q),rim(1,q),rim(1,p)],s===1?'ridge':cap);
        }
      }
      k.beam(at(a,.671*sign,-.131),at(b,.671*sign,-.131),.162,.26,'ridge');
      if(!lost){
        k.beam(at(a,sign,-.035),at(b,sign,-.035),.084,.085,grey);
        k.pipe(at(a,sign,.008),at(a,sign*1.09,.008),.083,cap,8,.089);
      }
    }
    for(const d of [.247,-.247])k.face([[x+len*a*.5,y-.149,Z+d],[x+len*b*.5,y-.149,Z+d],
      at(b,d/.569),at(a,d/.569)],grey);
  }
  for(const s of sides){
    const a=at(s,0,.061);
    k.pipe(a,[a[0]+s*.067,a[1]+.27,Z],.142,cap,8,.079);
    k.pipe([a[0]+s*.067,a[1]+.27,Z],[a[0]+s*.021,a[1]+.451,Z],.081,'ridge',7,.023);
    for(const d of sides){
      k.face([at(s,0),at(s,.5*d),at(s,d),at(s,d,-.12),at(s,0,-.391)],grey);
    }
  }
}
function moon(k){
  const r=2.43,h=1.39,rim=.344,wide=3.414;
  const radius=y=>Math.sqrt(Math.max(0,r*r-(h-y)**2));
  const doorHalf=radius(.064);
  k.box(0,.032,Z,doorHalf*2,.064,1.252,'paving');
  k.hit(0,.032,Z,doorHalf*2,.064,1.252);
  const courses=21;
  for(const s of sides){
    // Arc ends at the finished grade. Every block shares the same chord
    // with the next, with a real bevel into the opening and a deep return.
    const p=(u,t,d)=>{
      const rad=r+t,first=-Math.asin(h/rad),a=first+u*(PI*.5-first);
      return [s*rad*Math.cos(a),h+rad*Math.sin(a),Z+d];
    };
    for(let j=0;j<courses;j++){
      const a=j/courses,b=(j+1)/courses;
      const mat=[weather,'ridge',cap,'rock',cap,weather][(j+(s<0?1:0))%6];
      k.face([p(a,0,-.292),p(b,0,-.292),p(b,0,.292),p(a,0,.292)],mat);
      for(const q of sides){
        const depth=.378+.007*Math.sin(4.52*j+s);
        const arris=(i,t,d)=>p(i===0?a:b,t,q*d);
        const strip=(x,d,y,e,m)=>k.face([arris(0,x,d),arris(1,x,d),arris(1,y,e),arris(0,y,e)],m);
        strip(0,.292,.051,depth,cap);
        strip(.051,depth,.265,depth,mat);
        strip(.265,depth,.28,.341,'rock');
        strip(.28,.341,rim,.341,cap);
        strip(rim,.341,rim,.248,mat);
        for(const i of [0,1])k.face([arris(i,0,.292),arris(i,.051,depth),
          arris(i,.265,depth),arris(i,rim,.341),arris(i,rim,.248)],'ridge');
        // A full masonry spandrel, with no quad behind the opening.
        const A=p(a,rim,q*.248),B=p(b,rim,q*.248);
        k.face([A,B,[s*wide,B[1],B[2]],[s*wide,A[1],A[2]]],lime);
      }
    }
    const top=h+r+rim;
    k.box(s*wide/2,top+.072,Z,wide,.144,.496,lime);
    k.box(s*wide,2.15,Z,.313,4.3,.587,'brick');
    k.box(s*wide,.411,Z,.441,.822,.719,'rock');
    k.box(s*wide,.827,Z,.48,.103,.741,cap);
    for(const q of sides){
      const z=Z+q*.258;
      k.box(s*3.014,.312,z,.476,.623,.149,'rock');
      k.box(s*3.014,.655,z,.489,.08,.212,weather);
      for(let j=0;j<3;j++)k.box(s*(3.315-.331*j),3.963-j*.128,z,.258,.081,.062,'brick');
    }
    // Stepped convex spans follow the round jamb up to the keystone.
    const bands=[0,.185,.422,.738,1.003,1.75,2.299,2.657,3.025,3.35,3.64,3.78,3.82];
    for(let i=1;i<bands.length;i++){
      const lo=bands[i-1],hi=bands[i],u=radius((lo+hi)/2);
      stop(k,s*(wide+.16+u)*.5,(lo+hi)/2,Z,wide+.16-u,hi-lo,.699);
    }
  }
  stop(k,0,4.077,Z,7.148,.514,.664);
  coping(k,0,4.336,7.486,.315);
}
function screen(k,s){
  // Open grille between a stone sill and lintel, crossed brick lozenges
  // on the left, missing tracery on the sunken eastern bay.
  const x=s*5.566,y=1.618;
  const w=1.856,opening=1.202,h=s<0?3.148:2.764,left=3.563,right=7.569;
  const middle=(lo,hi)=>s*(lo+hi)/2;
  const make=(a,b,base,top,d,m)=>k.box(middle(a,b),(base+top)/2,Z,b-a,top-base,d,m);
  make(left,right,0,.31,.538,'rock');
  make(left,right,.31,.403,.612,weather);
  make(left,right,.403,y-opening/2,.414,'plaster');
  make(left,right,y+opening/2,h,.414,'plaster');
  make(left,5.566-w/2,y-opening/2,y+opening/2,.414,'plaster');
  make(5.566+w/2,right,y-opening/2,y+opening/2,.414,'plaster');
  stop(k,middle(left,right),h/2,Z,right-left,h,.466);
  for(const q of sides){
    k.box(x,y+q*opening*.5,Z,w+.443,q<0?.159:.119,.52,cap);
    k.box(x+q*w*.5,y,Z,.112,opening,.485,'ridge');
    for(const d of sides){
      k.box(x+q*(w*.5+.168),y,Z+d*.224,.053,opening+.369,.063,grey);
      k.box(x,y+q*(opening*.5+.171),Z+d*.224,w+.378,.047,.073,grey);
    }
  }
  const dx=(w-.101)/4,dy=(opening-.084)/2;
  const pt=(i,j)=>[x+(i-2)*dx,y+(j-1)*dy,Z];
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    if(s===1&&i===2&&j===1)continue;
    for(const d of sides){
      k.beam(pt(i+.5,j),pt(i+.5+d*.5,j+.5),.17,.053,'ridge');
      if(s<0||i!==1)k.beam(pt(i+.5,j+1),pt(i+.5+d*.5,j+.5),.17,.053,weather);
    }
  }
  const p=s*right;
  k.box(p,h/2,Z,.316,h,.511,'brick');
  stop(k,p,h/2,Z,.316,h,.511);
  // Exposed bond at a rain-washed edge, with tapering surviving plaster.
  for(const q of sides){
    const tile=(u,v,f)=>[s*u,v,Z+q*f];
    for(let i=0;i<9;i++){
      const count=1+Math.floor((8-i)*.341);
      for(let j=0;j<count;j++){
        const u=7.325-j*.313-(i%2)*.151,yy=.469+i*.114;
        k.box(s*u,yy,Z+q*.211,.299,.101,.047,(j+i)%3?'brick':grey);
      }
      const u=7.31-count*.313;
      k.face([tile(u-.057,.422+i*.114,.213),tile(u+.058,.464+i*.114,.243),
        tile(u+.123,.541+i*.114,.218)],lime);
    }
  }
  coping(k,x,h+.035,4.396,.107);
  const rows=s<0?14:9;
  for(let i=0;i<(s<0?8:5);i++){
    const n=Math.max(3,rows-i*2+(i%2)),u=7.727+(i+.5)*.422;
    stop(k,u*s,n*.079,Z,.422,n*.158,.442);
    for(let j=0;j<n;j++){
      const t=.006*Math.sin(j*81+i);
      k.box(s*u,(j+.5)*.158,Z+t,.419,.158,.436,j===n-1&&i%3===1?'moss':(i+j)%4?'brick':grey);
    }
    if(i===0)k.box(u*s,n*.158+.061,Z,.463,.126,.572,'stone');
  }
}
function lamp(k,x,z,broken){
  const stand=(a,b,r,d,m)=>k.pipe([x,a,z],[x,b,z],r,m,8,d);
  stand(0,.147,.519,.519,weather);stand(.147,.249,.511,.321,pale);
  stand(.249,.354,.328,.31,'stone');stand(.354,.467,.264,.172,weather);
  stand(.467,1.039,.167,.141,'stone');stand(1.039,1.117,.211,.248,'stone');
  stand(1.117,1.211,.226,.444,lichen);stand(1.211,1.296,.44,.44,pale);
  stop(k,x,.648,z,.715,1.296,.715);
  if(broken){
    k.box(x+.229,1.408,z-.197,.131,.224,.134,weather);
    return;
  }
  for(const a of sides)for(const b of sides)k.box(x+a*.213,1.565,z+b*.213,.091,.548,.091,weather);
  stand(1.296,1.338,.159,.15,'bronze');stand(1.821,1.904,.367,.518,weather);
  stand(1.904,1.995,.556,.531,'stone');stand(1.995,2.229,.518,.129,lichen);
  stand(2.229,2.317,.131,.175,weather);stand(2.317,2.443,.175,.031,'stone');
  stop(k,x,1.704,z,.526,.821,.526);
}
export function memorial(k){
  moon(k);
  screen(k,-1);screen(k,1);
  lamp(k,-4.5,Z+1.138,false);lamp(k,4.5,Z+1.138,true);
}
