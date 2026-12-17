// Fallen tiled eaves and broken rafters, in the same units as the host timber
// frame. The low edge is bedded in a fan of tiles. The high edge must rest
// on a broken column, a wall shoe or a beam, not terminate in mid-air.
import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const hash=x=>Math.abs(Math.sin(x*127.1)*43758.5453)%1;
const ash=['wood',0xaf9479],tile=['ridge',0xb4ab98],core=['wood',0xe2c396];
const signs=[-1,1];

export function snapped(k,base,tip,b,h,mat='wood'){
  const start=V(...base),end=V(...tip),run=end.clone().sub(start).normalize();
  const x=V(-run.z,0,run.x);
  if(x.lengthSq()<1e-8)x.set(1,0,0);
  x.normalize();const y=x.clone().cross(run);
  const at=(dx,dy,t)=>end.clone().addScaledVector(x,dx*b).addScaledVector(y,dy*h)
    .addScaledVector(run,t).toArray();
  const depth=Math.min(.29,end.distanceTo(start)*.21);
  k.beam(base,at(0,0,-depth*.69),b,h,mat);
  // The break follows the grain, with a different tear on each lamina.
  const edge=(i,sign)=>at(i/5-.5,.46*sign,depth*(hash(i+end.x*3)*1.24-.49+sign*.13));
  for(let i=0;i<5;i++){
    k.face([edge(i,-1),edge(i,1),edge(i+1,1),edge(i+1,-1)],core);
    for(const s of signs)k.face([at(i/5-.5,s*.5,-depth),at((i+1)/5-.5,s*.5,-depth),
      edge(i+1,s),edge(i,s)],mat);
  }
  for(const i of [0,5])k.face([at(i/5-.5,-.5,-depth),at(i/5-.5,.5,-depth),edge(i,1),edge(i,-1)],ash);
}

// A separated raft of boards. Tile rows shorten at either edge and break
// away sooner than their rafters. The leading edges have real rolled lips.
export function slipped(k,low,high,width,seed){
  const a=V(...low),v=V(...high).sub(a);
  const u=V(v.z,0,-v.x).normalize(),N=u.clone().cross(v).normalize();
  if(N.y<0)N.negate();
  const n=Math.round(width/.254),pitch=width/n;
  const p=(i,t,h=0)=>a.clone().addScaledVector(u,pitch*(i-n*.5)).addScaledVector(v,t).addScaledVector(N,h).toArray();
  const rand=t=>hash(7.93*t+seed);
  for(let i=0;i<=n;i+=2)
    snapped(k,p(i,.025,-.081),p(i,.83+.17*rand(i),-.081),.112,.156,ash);
  k.beam(p(-.48,.102,-.159),p(n+.69,.102,-.159),.18,.226,'red');
  k.beam(p(-.17,.691,-.15),p(n+.056,.691,-.15),.094,.157,'wood');
  for(let i=0;i<n;i++){
    const end=.85-.18*rand(i),begin=.027*rand(i-2);
    k.face([p(i,begin),p(i+1,begin),p(i+1,end),p(i,end)],'wood');
    k.face([p(i,begin),p(i+1,begin),p(i+1,begin,-.085),p(i,begin,-.085)],ash);
    if(rand(i*17)<.14)continue;
    const limit=end-.04-.27*rand(2*i);
    for(let t=begin;t<limit-.025;t+=.119){
      const top=Math.min(limit,t+.13),h=.037+.018*rand(i+t);
      k.face([p(i,t,h),p(i+1,t,h),p(i+1,top,.023),p(i,top,.023)],'roof');
      k.face([p(i,t,h),p(i,t),p(i+1,t),p(i+1,t,h)],tile);
      k.pipe(p(i,t,h),p(i,top,.022),.046,'ridge',6,.055);
    }
  }
}

export function scree(k,x,z,rx,rz,height,seed,floor=0){
  // Low convex bed under overlapping stones. Chip surfaces are bevelled
  // prisms with different fractures, rather than axis-aligned boxes.
  const rand=i=>hash(seed+i*53.83),pi=Math.PI;
  const pt=(a,r,y)=>[x+rx*Math.cos(a)*r,y+floor,z+rz*Math.sin(a)*r];
  for(let i=0;i<13;i++){
    const t=i*2*pi/13,u=(i+1)*2*pi/13;
    k.face([pt(t,.99,-.03),pt(u,.99,-.03),pt(0,0,height)],'rock');
  }
  const count=Math.round(42+31*rx*rz);
  for(let i=0;i<count;i++){
    const a=i*2.399963,r=Math.sqrt(rand(i))*(i%4?1:1.35),d=rand(i+83)*pi;
    const [cx,y,cz]=pt(a,r,Math.max(0,1-r)*height);
    const b=(.069+.237*rand(i+73))*(1.26-r*.61),h=b*(.29+rand(i+24)*.68);
    const mat=i%9<3?'brick':i%9<6?tile:i%9<8?'rock':'stone';
    const ring=(j,t)=>{
      const q=j*pi*.4,s=b*(.63+.39*rand(i+j))*(t===1?.81:1);
      const dx=Math.cos(q)*s,dz=Math.sin(q)*s*.75;
      return [cx+dx*Math.cos(d)-dz*Math.sin(d),y+(t?h*(.58+.4*rand(i*6+j)):-.045-h*.24),cz+dx*Math.sin(d)+dz*Math.cos(d)];
    };
    for(let j=0;j<5;j++){
      const l=(j+1)%5;
      k.face([ring(j,0),ring(l,0),ring(l,1),ring(j,1)],mat);
      k.face([ring(j,1),ring(l,1),[cx,y+h,cz]],mat);
    }
  }
  // The mound falls away linearly. Keep the compact core solid and give
  // the lower shoulders an actual tread shared by players and navigation.
  if(height>.38)for(const i of [-1,0,1]){
    const w=2*rx*(i?.48:.63),h=height*(i?.40:1);
    const bed=k.hit(x,floor+h*.5,z+i*rz*.48,w,h,.48*rz);
    if(!i)bed.walkable=false;
    else{
      // Spread the toes out to the visible low chips. Two small changes
      // in height keep even the raised cloister within ground snap (.19 m).
      const toe=(floor+h)*.5;
      k.hit(x,toe*.5,z+i*rz*.59,1.18*rx,toe,.65*rz);
    }
  }
}
