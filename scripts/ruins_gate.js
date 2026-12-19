import { scree, slipped, snapped } from './ruins_wreckage.js?v=palace-1';
// Three open passages. Worn lacquer, dislodged rafter tails and the surviving
// door leaves follow the same mortises as the intact parts of the gate.
const S=[-1,1],pi=Math.PI;
const old=['red',0xbb9a89],grey=['stone',0xb7b49b],clay=['ridge',0xa59883];
export function post(k,x,y,z,h,r){
  const segment=(a,b,r0,r1,mat,n=12)=>k.pipe([x,y+a,z],[x,y+b,z],r0*r,mat,n,r1*r);
  k.hit(x,y+h/2,z,3.12*r,h,3.12*r).walkable=false;
  segment(0,.14,1.77,1.77,grey,8);
  segment(.14,.23,1.69,1.54,'stone');
  segment(.23,.39,1.35,1.6,'stone');
  segment(.39,.48,1.6,1.22,grey);
  segment(.48,.54,1.23,1.23,'stone');
  segment(.54,h,1,.9,'red',16);
  for(const a of [.55,.69,h-.56])segment(a,a+.066,1.025,1.024,'bronze');
  for(let i=0;i<12;i++){
    const t=i*pi/6,dx=Math.cos(t)*r,dz=Math.sin(t)*r;
    k.pipe([x+1.37*dx,y+.26,z+1.37*dz],[x+1.5*dx,y+.376,z+1.5*dz],.044,grey,5,.064);
  }
}

// Curved pan tiles. The rising eave, closed verge, board underside, rafters
// and ridge end caps are sampled on the same roof profile. u is the ridge.
export function canopy(k,x,z,y,w,d,rise,turn=false,damage=0){
  const at=(u,h,v)=>turn?[x+v,y+h,z+u]:[x+u,y+h,z+v];
  const n=Math.ceil(w/.298),m=8;
  const point=(s,i,j,dy=0)=>{
    const u=i/n,f=j/m;
    const lift=Math.pow(Math.max(0,(Math.abs(u)-.69)/.31),2)*.22*d;
    return at(u*w,dy+lift*(.13+.87*f*f)+rise*(1-f)*(1-f*.51),s*d*f);
  };
  // One failed truss, different failure planes on its two slopes. The
  // ridge ends on the surviving pair of rafters. The lost corner is open.
  const failed=damage?(turn?1:-1):0;
  const tear=(s,i,j)=>{
    if(!failed)return false;
    const end=(i+.5)*failed/n, slope=s===-failed;
    // Damage advances from the free edge toward the ridge. A board
    // cannot regain tiles past a gap, even on the shallower roof face.
    const limit=(turn?.54:.72)-(slope?.43:.12)*j/m;
    return end>limit+.028*Math.sin(i*1.8+s)+.012*Math.sin(j*1.07);
  };
  const lost=(s,i,j)=>tear(s,i,j)||(damage && s===1 && i>n*.32 && i<n*.64 &&
    j>=m-damage+Math.floor(1.84*Math.sin(i*.62)**2));
  const put=(a,b,w,h,mat)=>k.beam(a,b,w,h,mat);
  for(const s of S){
    for(let i=-n;i<n;i++){
      for(let j=0;j<m;j++){
        const a=(t,h=0)=>point(s,i,t,h),b=(t,h=0)=>point(s,i+1,t,h);
        if(lost(s,i,j)){
          if(j&&i%2===0&&!lost(s,i,j-1))
            snapped(k,a(j-.16,-.17),a(j+.5+.48*Math.sin(i*47)**2,-.29),.104,.128,'wood');
          continue;
        }
        k.face([a(j),b(j),b(j+1),a(j+1)],i%7?'roof':['roof',0xbfb4a2]);
        k.face([a(j,-.123),b(j,-.123),b(j+1,-.123),a(j+1,-.123)],'wood');
        // Folded caps finish each valley. Full profile only at the eaves.
        const l=a(j,.056),r=a(j+1,.056);
        for(const sign of S)k.face([a(j),l,r,a(j+1)].map((p,v)=>{
          if(v===0||v===3)p[turn?2:0]+=.061*sign;
          return p;
        }),'ridge');
        if(!((i+n)%2))put(a(j,-.17),a(j+1,-.17),.105,.122,'wood');
        if(j===m-1||lost(s,i,j+1)){
          k.face([a(j+1),b(j+1),b(j+1,-.13),a(j+1,-.13)],'ridge');
          if(j===m-1){
            put(a(j+1,-.16),b(j+1,-.16),.151,.154,old);
            k.pipe(a(j+.94,-.019),a(j+1.15,-.053),.084,clay,8);
          }
        }
        for(const delta of [0,1])if(i+delta===(delta?n:-n)||lost(s,i+(delta?1:-1),j)){
          const edge=delta?b:a;
          if(i+delta===n||i+delta===-n)put(edge(j,-.064),edge(j+1,-.064),.164,.29,'ridge');
          else k.face([edge(j),edge(j+1),edge(j+1,-.126),edge(j,-.126)],'wood');
        }
      }
    }
    // Return gables with a timber fret and a support at each ridge end.
    for(const side of S)if(side!==failed)for(let j=0;j<m;j++){
      const a=point(s,n*side,j,-.13),b=point(s,n*side,j+1,-.13);
      const g=a.slice(),h=b.slice();g[1]=h[1]=y-.17;
      k.face([a,b,h,g],'wood');
      if(j%2===0)put(a,g,.126,.145,'red');
    }
    if(s===failed){
      snapped(k,at(0,rise+.075,0),at(s*w*(turn?.53:.728),rise+.075,0),.33,.27,'ridge');
      continue;
    }
    put(at(0,rise+.075,0),at(s*(w+.13),rise+.075,0),.33,.27,'ridge');
    let prev=at(s*(w-.68),rise+.14,0);
    for(let j=1;j<=6;j++){
      const next=at(s*(w-.68+j*.155),rise+.14+j*j*.019,0);
      k.pipe(prev,next,.205-j*.017,clay,8,.188-j*.017);prev=next;
    }
  }
  if(!failed)k.hit(x,y-.05,z,turn?d*2:w*2,.46,turn?w*2:d*2).walkable=false;
  else for(const s of S){
    const half=w*(s===-failed?(turn?.65:.74):turn?.74:.83);
    k.hit(...at(-failed*(w-half),-.05,s*d/2),turn?d:half*2,.46,turn?half*2:d).walkable=false;
  }
}

function bracket(k,x,z,s){
  for(const dir of S){
    // Three corbel arms flare out below a continuous purlin.
    for(let j=0;j<3;j++){
      const h=4.57+j*.266,v=z+s*(.27+j*.289),extent=.42+.27*j;
      k.beam([x,h,v],[x+dir*extent,h+.135,v],.194,.195,j===1?'teal':old);
      k.box(x+dir*(extent-.102),h+.212,v,.216,.17,.243,'wood');
      k.beam([x+.14*dir,h-.085,v-.31*s],[x+.14*dir,h+.091,v+.31*s],.138,.166,'red');
    }
  }
}

function doors(k,x,s){
  // One intact leaf, one split along a vertical joint. The shorter leaf
  // allows a turn from the east passage without clipping the timber.
  const z=24,axis=x+.017*s;
  const first=s>0?7:0,length=(10-first)*.351,middle=z+first*.351/2;
  k.hit(axis,2.37,middle,.225,3.78,length).walkable=false;
  for(let j=first;j<10;j++){
    const start=j<3?.63+j*.019:j===6?.947:j===7&&s>0?1.18:.587;
    k.box(axis,(start+4.12)*.5,z+(j-4.5)*.351,.154,4.12-start,.342,j%3?old:'red');
    for(const h of [.94,2.46,3.83]){
      const v=z+(j-4.5)*.351;
      if(j===6&&h<1)continue;
      k.pipe([axis-s*.073,h,v],[axis-s*.119,h,v],.047,'bronze',8,.026);
    }
  }
  for(const h of [.79,2.28,3.92])k.box(axis+s*.09,h,middle,.095,.153,length+.07,'wood');
  if(s>0){
    for(const y of [1.42,2.99,3.77])k.beam([x,y,25.09],[x+.019,y+.086,24.88],.066,.048,'wood');
    return;
  }
  k.box(axis-s*.094,1.98,z-1.3,.044,.359,.27,'bronze');
  k.pipe([axis-s*.1,2,z-1.3],[axis-s*.21,2,z-1.3],.076,'gold',8,.046);
  k.ring(axis-s*.189,1.86,z-1.3,.149,.018,'bronze','x',14);
}

export function gate(k){
  const z=24;
  k.solid(0,.24,z,14.6,.48,6,'paving');
  for(const s of S){
    for(let j=0;j<3;j++){
      const h=.16*(3-j),a=z+s*(3.2+j*.4);
      k.hit(0,h*.5,a,13.2,h,.4);
      for(let i=-5;i<=5;i++){
        const x=i*1.2;
        k.box(x,h*.5,a,1.191,h,.398,(j*51+i)%4?'stone':grey);
        k.box(x,h-.028,a+s*.2,1.19,.049,.031,grey);
      }
    }
    for(const x of [-6.46,-2.52,2.52,6.46]){
      const a=z+s*2.32;
      if(x===-6.46&&s>0)continue;
      post(k,x,.48,a,4.74,.323);bracket(k,x,a,s);
    }
    const edge=s>0?-2.52:-7.3;
    k.solid((7.3+edge)*.5,4.51,z+s*2.32,7.3-edge,.41,.384,'red').walkable=false;
    k.box((7.86+edge)*.5,5.41,z+s*3.22,7.86-edge,.228,.354,'teal');
    for(const x of [-4.49,0,4.49]){
      if(s===1&&x<0)continue;
      const width=x===0?4.53:3.44;
      k.box(x,4.08,z+s*2.32,width,.139,.19,'wood');
      for(let i=-3;i<=3;i++){
        const x0=x+i*width/7;
        for(const dir of S)k.beam([x0,4.13,z+s*2.32],[x0+dir*.214,4.348,z+s*2.32],.045,.076,'teal');
      }
    }
    doors(k,s*2.56,s);
    if(s<0)continue;
    k.solid(s*6.46,2.29,z,.44,3.62,4.61,'plaster').walkable=false;
    for(const a of S){
      k.box(s*6.46,.78,z+a*1.15,.607,.59,2.29,'brick');
      k.box(s*6.46,3.71,z+a*1.15,.53,.25,2.3,'wood');
    }
  }
  for(const x of [-2.52,2.52,6.46]){
    k.solid(x,5.1,z,.45,.4,6.58,'wood').walkable=false;
    k.box(x,6.48,z,.36,2.62,.36,'wood');
    for(const s of S)k.beam([x,5.2,z+s*2.35],[x,7.8,z],.28,.32,'red');
  }
  westPier(k);
  canopy(k,0,z,5.68,8.08,3.82,2.65,false,3);
}

function westPier(k){
  const x=-6.46;
  post(k,x,.48,26.32,1.76,.323);
  snapped(k,[x,2.18,26.32],[-6.39,2.56,26.41],.41,.405);
  // The west bay lintel is still pinned to the centre post. The far end
  // bears on the remains of the failed pier. Leave the side passage open.
  const latch=[-2.52,4.51,26.32],heel=[-6.52,2.48,26.45];
  snapped(k,latch,heel,.388,.414,old);
  for(let i=0;i<7;i++){
    const t=(i+.5)/7;
    k.hit(latch[0]-4*t,4.51-2.03*t,26.32+.13*t,.568,.46,.388).walkable=false;
  }
  snapped(k,[-2.52,5.4,27.22],[-5.13,4.13,27.13],.26,.22,'teal');
  k.beam([-3.18,4.21,26.32],[-4.07,4.65,27.07],.136,.142,'wood');
  k.beam([x,5.09,20.81],[x,4.26,23.91],.381,.324,'wood');
  snapped(k,[x,4.26,23.91],[-6.59,2.49,26.31],.364,.289,'wood');
  snapped(k,[x,4.53,21.7],[-5.74,8.18,24],.204,.247,old);
  k.beam([-5.7,8.08,24],[-2.52,5.1,24],.26,.221,'wood');
  // Staggered course ends expose the brick core where the render has gone.
  k.solid(x,2.255,22.66,.47,3.55,2.08,'plaster').walkable=false;
  const counts=[14,12,9,7,7,4,3,3];
  counts.forEach((rows,i)=>{
    const z=23.86+i*.32;
    for(let j=0;j<rows;j++){
      const offset=(j%2===0?.024:-.024)*(i?1:0);
      k.box(x,.578+j*.21,z+offset,.467,.202,.316,(i+j)%4?'brick':'rock');
    }
    k.hit(x,.48+rows*.105,z,.47,rows*.21,.32).walkable=false;
  });
  k.box(x,.686,24,.565,.397,4.58,grey);
  slipped(k,[-7.49,.18,28.87],[-6.51,2.58,26.31],2.29,71);
  scree(k,-7.35,28.12,1.69,1.1,.63,99);
  k.hit(-6.85,1.035,27.19,1.94,1.87,1.3).walkable=false;
  snapped(k,[-8.64,.14,29.65],[-6.39,1.27,27.29],.221,.244,'red');
}
