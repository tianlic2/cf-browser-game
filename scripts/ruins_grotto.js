// A flooded rock gallery under the bell court. Measurements in metres.
// South steps descend towards -Z. The return to the pine court sits east
// of the open light well so that the rock wall is revealed across the pool.
import * as T from 'three';

export const courtThickness=.30;
const floor=-3.24,water=-3.105,wet=['stone',0x7b9596],chalk=['stone',0xc4c6af],
  slate=['stone',0x9caba6],vein=['rock',0xa4b6b3],soil=['rock',0x676e62],
  moss=['moss',0xaabda4],bark=['rock',0x987856];
const signs=[-1,1];
const stone=[chalk,slate,['stone',0xa8b3b8],'stone',slate];
function fixed(k,...args){k.hit(...args).walkable=false;}

// A sawn or fractured ashlar with independently spalled corners and a
// narrow upper arris. Adjacent blocks share the same nominal course.
export function ashlar(k,x,y,z,w,h,d,mat,r,wear=.025){
  const a=w*.5,b=d*.5,edge=Math.min(wear,w*.2,d*.2,h*.26);
  const cut=()=>edge*r(.68,1.78);
  const corners=[[-a+cut(),-b],[-a,-b+cut()],[-a,b-cut()],[-a+cut(),b],
    [a-cut(),b],[a,b-cut()],[a,-b+cut()],[a-cut(),-b]];
  const ring=(dy,inset)=>corners.map(([u,v])=>[x+u*(1-inset/a),dy,z+v*(1-inset/b)]);
  let last=ring(y,0);
  for(const next of [ring(y+h-edge,0),ring(y+h,edge*.77)]){
    for(let i=0;i<8;i++)k.face([last[i],last[(i+1)%8],next[(i+1)%8],next[i]],mat);
    last=next;
  }
  k.face(last,mat);
}

function flight(k,cx,end,dir,r){
  const tread=.35,rise=.18,width=2.2;
  const along=i=>end+dir*tread*i;
  // The court supplies the horizontal surface and the solid slab. Close
  // its exposed edge down past the first tread, facing into this flight.
  const rim=(side,y)=>[cx+side*dir*width/2,y,end];
  k.face([rim(-1,-courtThickness),rim(1,-courtThickness),rim(1,0),rim(-1,0)],slate);
  for(let i=0;i<18;i++){
    const z=along(i+.5),top=-rise*(i+1);
    k.hit(cx,(top+floor-.2)/2,z,width,top-floor+.2,tread);
    // Continuous fill encloses the broken joints and the submerged risers.
    k.box(cx,(top+floor-.224)/2,z,width,top-floor+.176,tread,vein);
    const seam=cx+r(-.48,.48);
    for(const s of signs){
      const edge=cx+s*width/2;
      ashlar(k,(seam+edge)*.5,top-.19,z,Math.abs(edge-seam)-.008,.19,tread-.005,
        i>14?wet:stone[Math.floor(r(0,5))],r,r(.009,.027));
    }
  }
  // Splayed openings reveal the feet on the way in and the face on
  // the way out. The stone sill drops with the treads below each.
  for(const s of signs){
    const x=cx+s*1.25;
    const open=s<0,length=open?3.15:s*dir>0?6.3:5.95;
    fixed(k,x,floor/2,end+dir*length/2,.3,-floor,length);
    k.box(x,floor/2,end+dir*length/2,.233,-floor,length,soil);
    for(let i=0;i<9;i++){
      const y=-.36*(i+1),segments=i%2===0?6:7;
      const pitch=length/segments;
      for(let j=0;j<segments;j++){
        if((j+1)*pitch<.7*i-.07)continue;
        ashlar(k,x,y,end+dir*pitch*(j+.5),r(.29,.335),.353,pitch-.013,
          i>6?wet:stone[(i*7+j)%5],r,r(.017,.043));
      }
    }
    if(open){
      for(let j=9;j<18;j++){
        const top=-rise*(j+1)+.155,z=along(j+.5);
        k.hit(x,(top+floor)/2,z,.301,top-floor,tread);
        ashlar(k,x,floor,z,.301,top-floor,tread-.007,j%2?slate:wet,r);
      }
      // Chiselled corbel where the lower wall meets the lintel.
      for(let j=0;j<4;j++){
        const len=.38+j*.236;
        ashlar(k,x,-1.01+j*.17,along(9)+dir*(len*.5-.015),.34,.167,len,slate,r);
      }
      ashlar(k,x,-.476,along(13.5),.377,.318,3.152,vein,r);
      fixed(k,x,-.305,along(13.5),.377,.332,3.152);
    }
    parapet(k,x,end,x,along(18),r);
  }
  if(dir>0)return;
  // Stone arch keyed into the bell vault. Radius and spring
  // leave >2.05 m clearance across both regular foot paths.
  const z=along(18);
  for(const s of signs){
    const x=cx+s*1.22;
    fixed(k,x,-2.32,z,.295,1.84,.53);
    for(let i=0;i<4;i++)ashlar(k,x,floor+i*.418,z,.302,.412,.452,i?slate:wet,r);
    ashlar(k,x,-1.573,z,.396,.148,.536,chalk,r);
  }
  for(let i=0;i<13;i++){
    const p=(j,ro,d)=>[cx+Math.cos(j*Math.PI/13)*(1.07+ro),
      -1.429+Math.sin(j*Math.PI/13)*(.884+ro),z+d];
    const a=i+.011,b=i+.989,m=stone[(i*7)%5],outer=i===6?.328:.286;
    for(const s of signs){
      const d=s*(i===6?.297:.24);
      k.face([p(a,0,d),p(a,outer,d),p(b,outer,d),p(b,0,d)],m);
    }
    k.face([p(a,0,-.24),p(b,0,-.24),p(b,0,.24),p(a,0,.24)],vein);
    k.face([p(a,outer,-.24),p(b,outer,-.24),p(b,outer,.24),p(a,outer,.24)],slate);
  }
}

function parapet(k,x,z,a,b,r){
  const span=Math.hypot(a-x,b-z),n=Math.ceil(span/1.13),len=span/n,turn=a===x;
  fixed(k,(x+a)/2,.42,(z+b)/2,turn?.28:span,.84,turn?span:.28);
  for(let i=0;i<n;i++){
    const px=x+(a-x)*(i+.5)/n,pz=z+(b-z)*(i+.5)/n;
    const block=(y,w,h,d,m)=>ashlar(k,px,y,pz,turn?d:w,h,turn?w:d,m,r);
    block(-.048,len-.007,.215,.331,slate);
    block(.163,len-.011,.09,.299,stone[i%5]);
    if(i%3===0||i===n-1){
      block(.249,.274,.52,.279,'stone');
      block(.76,.339,.113,.339,slate);
      k.pipe([px,.869,pz],[px,.949,pz],.153,slate,8,.123);
      k.pipe([px,.94,pz],[px,1.019,pz],.134,chalk,8,.066);
    }else block(.25,.13,.469,.149,vein);
    block(.661,len-.012,.141,.185,i%3===1?chalk:slate);
  }
}

function vault(k,r){
  // Top floor and its underside end at the same stone edges as the
  // physical slabs. The lower pool and both flights have open skies.
  const cover=(x0,x1,z0,z1)=>{
    const x=(x0+x1)*.5,z=(z0+z1)*.5,w=x1-x0,d=z1-z0;
    k.hit(x,-.175,z,w,.35,d);
    k.box(x,-.179,z,w,.342,d,vein);
    k.face([[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0]],'court');
    // A deeply jointed soffit, laid across the span.
    const n=Math.ceil(d/.813);
    for(let i=0;i<n;i++){
      const zc=z0+(i+.5)*d/n,h=r(.04,.095);
      k.box(x,-.34-h*.5,zc,w,h,d/n-.016,i%3?vein:slate);
    }
  };
  cover(-22.5,-19.1,-9.8,-3.5);
  cover(-16.9,-13.5,-9.8,-3.5);
  cover(-17.8,-13.5,-13.2,-9.8);
  cover(-22.5,-21.93,-17.72,-9.8);
  cover(-17.8,-16.77,-17.72,-13.2);
  cover(-22.5,-16.77,-19.5,-17.72);
  cover(-14.57,-13.5,-19.5,-13.2);
  // The mouths of the stairs face the belfry and pine court respectively.
  flight(k,-18,-3.5,-1,r);
  flight(k,-15.67,-19.5,1,r);
  parapet(k,-21.99,-9.65,-19.36,-9.65,r);
  parapet(k,-17.69,-9.96,-16.86,-9.96,r);
  parapet(k,-16.78,-13.04,-14.55,-13.04,r);
  parapet(k,-22.11,-17.77,-22.11,-9.8,r);
  parapet(k,-21.99,-17.87,-17.64,-17.87,r);
  parapet(k,-17.65,-17.73,-17.65,-9.79,r);
  // A single uninterrupted bed supports the submerged paving.
  k.hit(-18,floor-.09,-11.5,9,.18,16);
  k.box(-18,floor-.147,-11.5,9,.146,16,soil);
  for(let i=0;i<8;i++)for(let j=0;j<13;j++){
    const x=-19.125+(i+.5)*.7,z=-18.77+(j+.5)*.86;
    ashlar(k,x,floor-.088,z,.69,.088,.849,j%3?wet:vein,r,.017);
  }
}

// Thinly bedded limestone above a submerged rubble course. The exposed
// edge is split by water entering the bedding planes, most at the joints.
function stoneBed(k,r){
  const joints=[-17.76,-16.94,-15.73,-14.66,-13.36,-12.61,-11.69,
    -10.45,-9.52,-8.17,-7.33,-6.30];
  const top=-2.98;
  // The submerged footing extends to the water mesh and fills the joints.
  k.box(-20.61,water-.101,-12.03,3.012,.182,11.46,soil);
  for(let i=1;i<joints.length;i++){
    const a=joints[i-1]+.004,b=joints[i]-.004,span=b-a;
    const n=Math.ceil(span/.076),lip=r(-19.102,-19.088);
    const tint=i%4===0?chalk:i%3?['stone',0xe3dbc6]:['stone',0xc5c4b3];
    const loss=r(.06,.93),shale=r(.032,.086);
    let last;
    for(let j=0;j<=n;j++){
      const t=j/n,z=a+t*span;
      const fracture=Math.max(0,1-Math.abs(t-loss)*span/shale);
      const wear=.01+.066*fracture+.048*Math.abs(t*2-1)**12;
      const chip=r(.42,1.18)*wear;
      const edge=lip-.41*chip,fall=.008+.019*fracture;
      const side=j===0?.009:j===n?-.009:0;
      const section=[
        [-22.092,top,z+side],[-19.36,top,z+side],
        [edge-.023-chip,top-fall*.44,z+side],
        [edge-.009-.43*chip,top-fall-.008,z],
        [edge,top-.048-.27*chip,z],
        [edge-.012,top-.066-.35*chip,z],
        [edge-.029,top-.084-.2*chip,z],
        [-19.108,top-.144,z]
      ];
      if(last){
        for(let m=0;m<section.length-1;m++)
          k.face([last[m],section[m],section[m+1],last[m+1]],m>4?slate:tint);
      }
      if(!j||j===n){
        const foot=[-19.62,top-.141,z];
        k.face([foot,[-22.092,top-.141,z],...section],vein);
      }
      last=section;
    }
  }
  // Small ferns follow wet joints, leaving the flat bearing faces free.
  for(const i of [1,2,5,7,8,10]){
    const x=r(-19.37,-19.25),z=joints[i];
    for(let f=0;f<6;f++){
      const angle=f*2.4+i,reach=r(.043,.162),rise=r(.048,.145);
      const p=(t,w=0,h=0)=>[x+reach*Math.cos(angle)*t-w*Math.sin(angle),
        top-.009+rise*t*(2.27-1.87*t)+h,z+reach*Math.sin(angle)*t+w*Math.cos(angle)];
      for(let j=0;j<5;j++){
        const q=j*.2;
        k.face([p(q,-.002),p(q+.2,-.001),p(q+.2,.001),p(q,.002)],moss);
        for(const d of signs){
          const w=(1-q*.62)*reach*.172;
          k.face([p(q+.08),p(q+.16,w*d,-.003),p(q+.28,w*.83*d,-.007),p(q+.19)],'moss');
        }
      }
    }
  }
}

// One eroded limestone face. The ridge rises into the dry vault at each
// end. In between, outcrops and gullies follow the same beds down to the
// water. Each cross section supplies both the silhouette and solid bounds.
// Leave room for a player between the cliff and the bell stair's west
// cheek, which projects farther onto the terrace than the water's edge.
const recess=z=>.32+.66*T.MathUtils.smoothstep(z,-12.75,-10.55);
function westBank(k,fern){
  const bed=-2.98,back=-22.14;
  // Z along the water, front edge at the foot, height above the terrace.
  const ridge=[
    [-17.76,-20.74,2.56],[-17.19,-20.3,2.37],[-16.47,-20.01,1.94],
    [-16.08,-20.16,1.44],[-15.58,-20.62,1.1],[-15.22,-20.72,1.36],
    [-14.84,-20.42,1.58],[-14.31,-20.14,2.24],[-13.89,-19.95,2.38],
    [-13.41,-19.88,2.17],[-12.95,-19.99,1.89],[-12.59,-20.24,1.47],
    [-12.27,-20.64,1.41],[-11.91,-20.72,1.66],[-11.62,-20.6,1.54],
    [-11.08,-20.15,1.96],[-10.32,-20.2,2.18],[-9.64,-20.43,2.34],
    [-9.03,-20.65,2.21],[-8.51,-20.2,2.04],[-7.61,-19.92,2.43],
    [-6.3,-20.32,2.55]];
  const {sin,cos}=Math;
  const fracture=z=>Math.pow(.5+.5*cos(5.74*z+.79*sin(z*3.6)),13);
  function slice(z,x,h){
    const row=[];
    // Fractures cut obliquely across the beds and interrupt their edges.
    const joint=v=>fracture(z-.298*v+.046*sin(z*3+v*5));
    const u=(v)=>x-.105*v+.07*cos(9*z+3*v)+.039*sin(19*z-7*v)
      +.091*sin(z*2.4+5*v)-.29*joint(v)+.055*cos(14*z+v*4);
    const crown=h-.28*joint(h)+.061*sin(11*z)+.047*cos(17*z);
    row.push([u(0)-.04,bed-.065,z,.44]);
    // Clip each bed to the local crest instead of bending the strata
    // up and over every summit. All slices keep matching vertex counts.
    for(const [j,t] of [.23,.59,.84,1.33,1.54,1.91,2.36].entries()){
      const level=t+.11*sin(1.92*z+t*.64)+.047*cos(z*4.61)+.03*sin(z*9+2*t)+.083*sin(3.4*z+j*.73);
      const y=Math.min(level,crown-.1),front=u(y);
      const weather=T.MathUtils.smoothstep(cos(2.91*z+j*4.11)+.43*sin(z*7.1),-.5,.66);
      const dark=.84-.62*joint(y);
      const size=(j%2?.105:.066)*(.08+.92*weather)*(.83+.28*cos(z*6.2));
      for(const [dx,dy,c] of [[-.54,-.042,dark*.8],[-.77,-.015,dark*.42],
          [1,.012,dark*.76],[.62,.042,.99]]){
        const v=Math.min(level+dy,crown-.1);
        row.push([front+dx*size*Math.min(1,Math.max(0,(crown-.1-v)*11)),bed+v,z,T.MathUtils.lerp(dark,c,weather)]);
      }
    }
    const lip=Math.max(back+.18,u(crown)-.047);
    row.push([lip,bed+crown-.078,z,.86],[lip-.144,bed+crown,z,.94],
      [Math.max(back+.035,lip-.51),bed+crown+.079*cos(z*3),z,.83],[back,bed+crown-.12,z,.59]);
    return row;
  }
  let last;
  const tint=new T.Color();
  const plants=new Map([[3,.29],[5,.48],[9,.21],[12,.4],[14,.32],[17,.38]]);
  for(let i=1;i<ridge.length;i++){
    const [a,x0,h0]=ridge[i-1],[b,x1,h1]=ridge[i],n=Math.ceil((b-a)/.137);
    for(let j=last?1:0;j<=n;j++){
      const t=j/n,z=a+(b-a)*t;
      const row=slice(z,x0+(x1-x0)*t-recess(z),h0+(h1-h0)*t);
      if(j===n&&plants.has(i)){
        const [px,py,pz]=row.at(-3);
        // Roots sit inside the lip, including when a fracture lowers it.
        fern(px,py-.027,pz,plants.get(i));
      }
      if(last){
        for(let m=1;m<row.length;m++){
          const v=row[m],shade=(v[3]+last[m][3])*.5;
          tint.set(0xb8b1a1).multiplyScalar(shade*(.92+.09*sin(z*3.2+m*.17)));
          const mat=['stone',tint.getHex()];
          k.face([last[m-1],last[m],v,row[m-1]],mat);
        }
        // Match the broad toe and the recessed upper face independently.
        const mid=(z+last[0][2])/2,d=z-last[0][2],top=(row.at(-3)[1]+last.at(-3)[1])/2;
        const split=bed+.46*(top-bed);
        for(const [lo,hi] of [[bed,split],[split,top]]){
          const outer=section=>section.reduce((max,[x,y])=>
            y>=lo-.09&&y<=hi+.09?Math.max(max,x):max,back);
          const front=(outer(row)+outer(last))/2;
          fixed(k,(back+front)/2,(lo+hi)/2,mid,front-back,hi-lo,d);
        }
      }
      if(!last||i===ridge.length-1&&j===n){
        const foot=[back,bed-.063,z];
        for(let m=1;m<row.length;m++)k.face([foot,row[m-1],row[m]],vein);
      }
      last=row;
    }
  }
}

// The grotto was chiselled backwards from the open niche. Each rock course
// has a rough front, a ledge and a darker return into the bedrock.
function rockwork(k,r){
  function mass(x,z,w,d){
    fixed(k,x,floor/2,z,w,-floor,d);
    k.box(x,-1.78,z,w,2.97,d,soil);
  }
  mass(-20.8,-4.83,3.4,2.66); mass(-15.2,-5.265,3.4,3.53);
  mass(-19.635,-19.118,5.73,.764); mass(-14.035,-19.118,1.07,.764);
  // Two jambs opposite the western cliffs. The dry threshold and
  // descending gallery continue from this actual opening in the rock.
  mass(-13.713,(-18.755-13.2)/2,.426,18.755-13.2);
  mass(-13.713,(-10.2-7.005)/2,.426,10.2-7.005);
  mass(-14.231,-16.13,.683,5.09);
  mass(-22.292,-12.88,.416,11.75);
  // Close the exposed bedding joint between the stair abutment and
  // the end of the west wall, behind the irregular outcrop.
  k.box(-22.297,-1.78,-6.56,.404,2.97,1.08,soil);
  const outcrop=(x,y,z,rx,ry,rz,m)=>{
    const n=rx<.28?5:7;
    const lip=Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n;
      return [Math.cos(a)*r(.72,1.12)*rx,Math.sin(a)*r(.72,1.12)*rz];
    });
    const ring=(h,s)=>lip.map(([u,v])=>[x+u*s+r(-.06,.06),y+(h+r(-.061,.061))*ry,z+v*s]);
    // Still consume the rock's random sequence to keep the other walls,
    // roots and drip positions stable on either side of the cut.
    const cut=x> -14.5&&Math.abs(z+11.7)<1.27+rz;
    let last=ring(-.9,.7);
    if(!cut)k.face(last,soil);
    for(const [h,s,l] of [[-.45,1,vein],[.63,1,m],[.94,.68,m]]){
      const next=ring(h,s);
      if(!cut)for(let i=0;i<n;i++)k.face([last[i],last[(i+1)%n],next[(i+1)%n],next[i]],l);
      last=next;
    }
    if(!cut)k.face(last,m);
  };
  for(const x of [-22.22,-13.875]){
    for(let i=0;i<17;i++){
      const z=-18.628+i*.708;
      for(let j=0;j<5;j++)
        outcrop(x,floor+j*.604+.28,z,r(.238,.412),r(.38,.77),r(.489,1.13),
          [vein,'rock',slate,wet,moss][Math.floor(r(0,4.5))]);
    }
  }
  for(const z of [-18.91,-6.985]){
    for(let i=0;i<10;i++){
      const x=-22+i*.78;
      if((z<-10&&x>-17)||(z>-10&&x>=-19.1&&x<=-16.9))continue;
      const face=x<-19.1&&z>-10?-6.164:z;
      for(let j=0;j<5;j++)outcrop(x,floor+.25+.58*j,face,.63,.455,.321,j%2?'rock':vein);
    }
  }
  // The terrace remains a continuous walkable strip next to the water.
  k.hit(-20.596,(floor-2.98)/2,-12.03,2.98,-2.98-floor,11.46);
  westBank(k,fern);
  // Separate the stream used for weathering from that of the wall roots.
  let seed=9017;
  const pick=(a,b)=>a+(b-a)*(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  stoneBed(k,pick);
  for(let i=0;i<87;i++){
    const d=i%2,s=r(.045,d?.168:.137),x=d?r(-19.109,-18.971):r(-14.234,-14.031);
    const z=r(-18.17,-7.67);
    if(!d||z< -16.92||z> -10.24||Math.abs(z+12.61)<.44)
      outcrop(x,floor+s*.37,z,s,s*.66,s*1.27,i%3?vein:slate);
  }
  for(let i=0;i<23;i++){
    const x=i%2?-21.986:-17.698,z=r(-17.59,-10.08);
    outcrop(x,-.223,z,r(.19,.355),r(.186,.384),r(.296,.648),i%4?vein:moss);
  }
  // Broken plates at the foot of the cliff, outside the flat walking strip.
  for(const [z,front,w,h] of [[-16.57,-19.98,.51,.57],[-15.36,-20.44,.45,.26],
    [-14.23,-20.13,.45,.77],[-12.97,-19.96,.49,.36],[-12.35,-20.31,.62,.6],
    [-11.71,-20.5,.44,.24],[-10.22,-20.04,.43,.51],[-9.21,-20.29,.57,.29]]){
    for(let i=0;i<5;i++){
      const s=i?pick(.14,.48):1;
      const x=front-recess(z)-.077+(i?pick(.03,.22):0),v=z+(i?pick(-w,w):0);
      outcrop(x,-2.99+h*s*.28,v,w*.51*s,h*s*.64,w*s,i%2?soil:vein);
    }
    fern(front-recess(z)+.12,-2.98,z+w*.74,pick(.23,.44));
  }
  // Parallel transport the bark around each bend. A horizontal cross
  // section would fold the root flat where it curls over the stone lip.
  function root(p,b,rad,depth,phase){
    const path=new T.CatmullRomCurve3(Array.from({length:6},(_,j)=>{
      const t=j*.2;
      return new T.Vector3(...p.map((v,i)=>v+(b[i]-v)*t+(i===1?0:
        Math.sin(Math.PI*t)*(.071+.43*rad)*Math.sin(phase+2*i+t*(i+1)*2.45))));
    }));
    const n=depth?16:7,ns=depth?7:4;
    const tube=new T.TubeGeometry(path,n,rad,ns,false);
    const pos=tube.attributes.position,v=new T.Vector3();
    for(let i=0;i<=n;i++){
      const t=i/n,c=path.getPointAt(t),radius=(1-.924*t)**1.28;
      for(let j=0;j<=ns;j++){
        const ix=i*(ns+1)+j;
        v.fromBufferAttribute(pos,ix).sub(c).multiplyScalar(radius).add(c);
        pos.setXYZ(ix,v.x,v.y,v.z);
      }
    }
    k.add(tube,bark);tube.dispose();
    if(!depth)return;
    for(let i=1;i<=3;i++){
      const c=path.getPointAt(i*.25).toArray();
      const end=[c[0]+r(-.23,.23),Math.max(-3.16,c[1]-r(.31,.79)),c[2]+r(-.46,.46)];
      root(c,end,rad*.29,depth-1,phase+1);
    }
    // Opposed sprays of ivy follow only the thinner, damp roots.
    if(rad<.077)for(let j=1;j<11;j++){
      const c=path.getPointAt(.084*j),angle=phase+j*2.42;
      const a=Math.cos(angle),b=Math.sin(angle),h=pick(.073,.114)+.054*Math.sin(j*.34);
      const vertex=(u,v,w)=>[c.x+h*(a*u+b*v),c.y+h*w,c.z+h*(b*u-a*v)];
      const tip=vertex(.82,0,pick(-.74,-.42)),rib=vertex(.48,0,-.084);
      const start=vertex(.21,0,-.062);
      k.face([vertex(0,-.026,0),vertex(0,.026,0),start],bark);
      for(const d of signs){
        const point=vertex(.57,d*.189,-.34),lobe=vertex(.12,d*.226,-.12);
        const corner=vertex(.414,d*pick(.334,.411),-.18);
        k.face([start,lobe,corner,rib],d>0?'moss':moss);
        k.face([rib,corner,point,tip],d>0?moss:'moss');
      }
    }
  }
  // Fern fronds growing specifically in the fissures at the light well.
  function fern(x,y,z,s){
    for(let f=0;f<5;f++){
      const angle=f*2.4,radius=s*r(.58,1.14);
      const along=(t,u=0,h=0)=>[x+Math.cos(angle)*radius*t-Math.sin(angle)*u,
        y+s*t*(1.8-1.74*t)+h,z+Math.sin(angle)*radius*t+Math.cos(angle)*u];
      for(let j=1;j<=9;j++){
        const t=j/9,leaf=s*(.167-.1*t*t);
        for(const d of signs)k.face([along(t-.13),along(t-.08,leaf*.64*d,-leaf*.21),
          along(t+.077,leaf*d,-leaf*.29),along(t)],d>0?moss:'moss');
      }
    }
  }
  for(let i=0;i<27;i++){
    const x=i%3?-21.902:-17.838,z=r(-17.61,-10.052);
    const end=i%3?r(-3,-1.33):r(-.88,-.36);
    root([x,-.086,z],[x+r(-.154,.154),end,z+r(-.54,.54)],r(.022,.109),1,i);
    fern(x,-.075,z,r(.326,.718));
  }
  for(let i=0;i<10;i++){
    const x=r(-21.77,-17.98);
    root([x,-.066,-17.698],[x+r(-.21,.21),r(-2.06,-.87),-17.51],r(.044,.119),1,i);
    fern(x,-.124,-17.713,r(.26,.734));
  }
  root([-17.72,-.094,-15.9],[-18.27,-.564,-15.91],.068,0,.6);
  root([-17.68,-.084,-10.8],[-17.86,-.564,-10.91],.052,0,.9);
}

function seepage(grotto){
  for(const mesh of grotto.children){
    const base=mesh.material;
    if(base.name!=='rock'&&base.name!=='stone')continue;
    const m=base.clone();
    m.customProgramCacheKey=()=>base.customProgramCacheKey()+'-well-limestone';
    m.onBeforeCompile=(shader,renderer)=>{
      base.onBeforeCompile(shader,renderer);
      shader.fragmentShader=shader.fragmentShader
        .replace('vec4 grit=texture2D',`
          // The exposed shelf weathers along its drainage paths, not in
          // vertical streaks projected from the adjoining wall.
          float shelf=step(loc.x,-19.052)*step(abs(loc.z+12.03),5.74)
            *step(abs(loc.y+3.05),.134);
          if(shelf>.5)surface=loc.xz*1.14;
          vec4 grit=texture2D`)
        .replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          float inWell=(1.-smoothstep(-.5,.03,loc.y))*smoothstep(-22.6,-20.1,loc.x);
          float fissure=sin(13.*loc.y+7.4*seep.g+3.3*grit.r+1.9*loc.z);
          vec3 schist=mix(vec3(.082,.076,.064),vec3(.395,.374,.31),.64*grit.r+.34*seep.g);
          schist*=.39+.53*grit.r+.093*fissure;
          diffuseColor.rgb=mix(diffuseColor.rgb,schist,inWell*.31);
          float growth=smoothstep(.54,.697,seep.g*.47+grit.r*.53);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.071,.024)*(.39+grit.a),growth*inWell*.27);
          float waterline=1.-smoothstep(-3.04,-2.56,loc.y+.23*(grit.g-.4)+.21*(seep.g-.48));
          float streak=smoothstep(.53,.71,grit.b*.66+seep.b*.34);
          float below=1.-smoothstep(-1.25,-.02,loc.y);
          float soaked=clamp(waterline+.57*streak*below,0.,1.);
          roughnessFactor=mix(roughnessFactor,.26+.16*grit.g,soaked);
          diffuseColor.rgb*=1.-.33*soaked;
          if(shelf>.5){
            // A broken calcite lip remains just above standing water.
            float edge=smoothstep(-19.23,-19.1,loc.x);
            float lime=(1.-smoothstep(.005,.033,abs(loc.y+3.068+.032*(grit.r-.45))))
              *edge*smoothstep(.4,.63,seep.g+.27*(grit.a-.5));
            diffuseColor.rgb=mix(diffuseColor.rgb*1.6,vec3(.29,.267,.194),lime*.82);
            roughnessFactor=mix(roughnessFactor,.72,lime);
          }
        `)
        .replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          vec3 wallN=inverseTransformDirection(normal,viewMatrix);
          float penumbra=smoothstep(-18.7,-15.,loc.z)*(1.-smoothstep(-10.26,-7.55,loc.z));
          float spill=penumbra*smoothstep(-21.53,-18.75,loc.x)*(1.-smoothstep(-18.,-14.2,loc.x));
          vec3 cool=vec3(.036,.173,.156)*max(0.,-wallN.y+.24)*waterline;
          reflectedLight.indirectSpecular*=1.-.69*below;
          reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(.48,.66,.79),vec3(.7,.74,.72),inWell),below);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*below*
            (cool+vec3(.149,.34,.32)*spill*max(0.,wallN.y-wallN.x*.54)
              +vec3(.45,.445,.388)*penumbra*smoothstep(-22.6,-20.1,loc.x)*(.4+.53*wallN.x+.29*wallN.y)
              +vec3(.18,.254,.304)*smoothstep(-3.2,-.6,loc.y));
          reflectedLight.directDiffuse*=mix(vec3(1.),vec3(.57,.73,.82),below);
        `);
    };
    mesh.material=m;
  }
}

// Leaves gather against the carved bed and pillars. Use precisely the
// same ginkgo and maple cards as the surrounding woodland.
function floatingLeaves(root,r){
  const leaves=root.getObjectByName('ruins-leaf-drifts');
  if(!leaves)return null;
  const f=[],uv=[],colour=[],index=[],normal=[];
  for(const [x,z,w,d,n] of [[-18.82,-13.7,.16,1.63,27],[-18.66,-17.15,.31,.72,15],
      [-17.34,-13.26,.39,.33,12],[-16.6,-10.14,.32,.15,11],[-17.12,-11.51,1.34,1.21,18]]){
    for(let i=0;i<n;i++){
      const first=f.length*4,side=r(.042,.084),u=.003+.25*(i%3);
      f.push([x+w*r(-1,1),z+d*r(-1,1),r(0,6.28),side]);
      uv.push(u,.003,u+.244,.003,u+.244,.247,u,.247);
      const shade=r(.4,.92);
      for(let j=0;j<4;j++){
        colour.push(shade,shade*.84,shade*.68);
        normal.push(0,1,0);
      }
      index.push(first,first+1,first+2,first,first+2,first+3);
    }
  }
  const g=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(f.length*12),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  g.setIndex(index);
  g.boundingSphere=new T.Sphere(new T.Vector3(-17.5,water,-14),5);
  const drift=new T.Mesh(g,leaves.material);
  drift.name='ruins-water-leaves';drift.receiveShadow=true;root.add(drift);
  return (t,visible)=>{
    drift.visible=visible;
    if(!visible)return;
    for(let i=0;i<f.length;i++){
      const [px,pz,phase,half]=f[i],a=phase+.22*Math.sin(.77*t+phase);
      const x=px+.048*Math.sin(t*.51+phase),z=pz+.074*Math.cos(.68*t+phase);
      const y=water+.004+.002*Math.sin(t+phase),u=half*Math.cos(a),v=half*Math.sin(a);
      pos.setXYZ(i*4,x-u-v,y,z-v+u);
      pos.setXYZ(i*4+1,x+u-v,y,z+v+u);
      pos.setXYZ(i*4+2,x+u+v,y+.004,z+v-u);
      pos.setXYZ(i*4+3,x-u+v,y+.002,z-v-u);
    }
    pos.needsUpdate=true;
  };
}

function pool(root,r){
  const wakes=Array.from({length:4},()=>new T.Vector3(-16,-11,-10));
  const uniforms={time:{value:0},wakes:{value:wakes}};
  // The bright opening in the vault shares coordinates with the deck
  // cut-out. Rays towards the far cheek return dark stone instead of sky.
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      uniform float time;
      uniform vec3 wakes[4];
      vec2 ripple(vec2 center,float t,float scale){
        vec2 d=p.xz-center;
        float l=length(d),u=l-t*scale,phase=u*49.;
        return d/(l+.02)*cos(phase)*exp(-u*u*36.)*(1.-smoothstep(.16,1.48,t))*smoothstep(0.,.054,t);
      }
      float openSky(vec2 q){
        vec2 dist=min(q-vec2(-21.93,-17.72),vec2(-17.8,-9.8)-q);
        return smoothstep(-.21,.36,min(dist.x,dist.y));
      }
      void main(){
        vec2 u=p.xz;
        vec2 tilt=.007*vec2(sin(9.05*u.x+13.6*u.y+.8*time)+sin(25.67*u.x-11.7*u.y-.51*time),
           cos(17.1*u.y-4.91*u.x-time)+.48*sin(52.*u.x+74.*u.y+.44*time));
        tilt+=.032*ripple(vec2(-18.27,-15.91),mod(time,2.67),.95);
        tilt+=.022*ripple(vec2(-17.86,-10.91),mod(time+.39,2.31),.86);
        for(int i=0;i<4;i++)tilt+=.059*ripple(wakes[i].xy,time-wakes[i].z,1.18);
        vec3 eye=normalize(cameraPosition-p),n=normalize(vec3(tilt.x,1.,tilt.y));
        vec3 ray=reflect(-eye,n);
        vec2 ceiling=u+ray.xz*2.755/max(.054,ray.y);
        float sky=openSky(ceiling);
        vec3 reflection=mix(vec3(.022,.05,.046),vec3(.361,.519,.59),sky);
        // The opposite outcrop interrupts the skylight along the west bank.
        float ledge=p.y+ray.y*max(.0,p.x+20.18)/max(.025,-ray.x);
        reflection=mix(reflection,vec3(.068,.118,.129),
          smoothstep(.06,.34,-ray.x)*(1.-smoothstep(-1.43,-.51,ledge)));
        float fresnel=.082+.835*pow(1.-clamp(dot(n,eye),0.,1.),3.7);
        float sun=pow(clamp(dot(ray,normalize(vec3(-53.,32.,-58.))),0.,1.),332.)*sky;
        vec3 bottom=mix(vec3(.012,.028,.026),vec3(.021,.078,.063),openSky(u+vec2(-2.2,1.58)));
        bottom*=.48+.52*smoothstep(-19.13,-18.21,u.x+tilt.y);
        float opacity=.58+.41*fresnel;
        gl_FragColor=vec4(mix(bottom,reflection,sqrt(fresnel))+sun*vec3(2.1,1.84,1.42),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const waterPlane=new T.Mesh(new T.PlaneGeometry(5.63,11.84).rotateX(-Math.PI/2),material);
  waterPlane.name='ruins-grotto-water';
  waterPlane.position.set(-16.315,water,-12.88);
  root.add(waterPlane);
  const drip=new T.InstancedMesh(new T.SphereGeometry(.013,5,4),
    new T.MeshBasicMaterial({color:0xc7e7e3,transparent:true,opacity:.47,depthWrite:false}),2);
  const drop=new T.Matrix4();
  drip.name='ruins-grotto-drips';
  drip.position.set(-18,0,-13);
  drip.boundingSphere=new T.Sphere(new T.Vector3(),5.2);
  root.add(drip);
  const last=new T.Vector2(),here=new T.Vector2();
  let index=0,near=false,finished=false,drift;
  return (t,dt,camera)=>{
    if(!camera)return;
    if(!finished){
      const grotto=root.getObjectByName('ruins-grotto');
      if(grotto){
        seepage(grotto);
        drift=floatingLeaves(root,r);
        finished=true;
      }
    }
    const {x,y,z}=camera.position;
    waterPlane.visible=drip.visible=y> -4.4&&(x+18)**2+(z+12)**2<625;
    drift?.(t,waterPlane.visible);
    if(!waterPlane.visible){near=false;return;}
    uniforms.time.value=t;
    const inPool=x<-13.87&&x>-19.13&&z<-7&&z>-18.74&&y<-.99&&y>water;
    if(inPool){
      here.set(x,z);
      if(!near||here.distanceToSquared(last)>1.32){
        last.copy(here);wakes[index].set(x,z,t);index=(index+1)%4;
      }
    }
    near=inPool;
    for(let i=0;i<2;i++){
      const period=i?2.31:2.67,fall=1+((t+(i?.39:0))%period-period)/.72;
      drop.makeScale(1,1+Math.max(fall,0)*2,1);
      drop.setPosition(i?.14:-.27,fall<0?-6:-.564-2.541*fall*fall,i?2.09:-2.91);
      drip.setMatrixAt(i,drop);
    }
    drip.instanceMatrix.needsUpdate=true;
  };
}

export function buildGrotto(k,root){
  let seed=68425;
  const r=(lo,hi)=>lo+(hi-lo)*(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  vault(k,r);rockwork(k,r);
  return pool(root,r);
}
