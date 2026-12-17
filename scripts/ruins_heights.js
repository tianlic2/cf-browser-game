// The high eastern footway hangs on trestles mortised into the living rock.
// The western burial court keeps the path centred on the old pine clear.
import * as T from 'three';

const pi=Math.PI, sides=[-1,1];
const ash=['stone',0xd2d2c9], grey=['stone',0xa6ada4], shade=['stone',0x717974];
const wash=['stone',0x879672], slate=['rock',0x86919a], iron=['bronze',0x898773];
const cedar=['wood',0xd7c8b7], oak=['wood',0xac9f8d], umber=['wood',0x877970];

function block(k,x,y,z,w,h,d){
  const b=k.hit(x,y,z,w,h,d);
  b.walkable=false;
  return b;
}

// Eight carved sides. The roof arrises turn up at their tips. Even on the
// leaning towers the niches, dripstones and pinnacles share one axis.
function tower(k,x,z,scale,n,lean,twist,broken=false){
  const S=scale;
  const frame=new T.Matrix4().makeRotationFromEuler(new T.Euler(.029,twist,lean,'YXZ'));
  const vector=new T.Vector3();
  function pos(a,r,y){
    const p=vector.set(r*Math.sin(a),y,r*Math.cos(a)).multiplyScalar(S).applyMatrix4(frame);
    return [x+p.x,p.y,z+p.z];
  }
  const step=pi/4;
  const edge=(i,y,r,h=0)=>pos(i*step,r,y+h);
  const tint=twist>0?ash:grey;
  function band(y,a,top,b,mat){
    for(let i=0;i<8;i++)
      k.face([edge(i,y,a),edge(i+1,y,a),edge(i+1,top,b),edge(i,top,b)],mat);
  }
  function profile(rows){
    for(let j=1;j<rows.length;j++){
      const [u,a]=rows[j-1],[v,b,mat]=rows[j];
      band(u,a,v,b,mat);
    }
  }
  profile([[-.23,1.02],[.17,1.02,shade],[.21,.97,ash],[.22,.88,grey],
    [.39,.88,tint],[.42,.84,ash],[.44,.71,grey],[.56,.60,grey],[.76,.60,tint],
    [.81,.67,shade],[.91,.75,tint],[.91,.87,shade],[1,.87,grey],[1.03,.82,ash],[1.03,.61,grey]]);
  for(let i=0;i<8;i++){
    const t=(i+.5)*step;
    const petal=[pos(t,.565,.581),pos(t+.29,.589,.75),pos(t,.639,.882),pos(t-.29,.589,.75)];
    for(let j=0;j<4;j++)k.face([petal[j],petal[(j+1)%4],pos(t,.689,.764)],j?grey:ash);
  }
  // Recess the votive panels in each drum. The small fillet continues up
  // the doorjambs and around the arch beneath the eaves.
  function cell(i,y,h,r){
    const a=(i+.5)*step;
    const point=(u,v,w=0)=>{
      const dim=r*Math.cos(step/2)+w;
      return pos(a+Math.atan2(u,dim),Math.hypot(u,dim),y+v);
    };
    const half=r*Math.sin(step/2),crown=half*.55;
    const spring=h*.76-crown*.5;
    const arc=(j,d=0)=>{
      const t=pi*j/6;
      return point((crown+d)*Math.cos(t),spring+(crown+d)*Math.sin(t),.016+d*.66);
    };
    k.face([point(-half,.086),point(half,.086),point(half,h),point(-half,h)],['rock',0x48494a]);
    k.face([point(-half,-.001,.017),point(half,-.001,.017),point(half,.129,.017),point(-half,.129,.017)],grey);
    const edgeWidth=.031;
    for(const s of sides){
      const j=s>0?0:6;
      k.face([point(half*s,0,.015),point(half*s,h,.015),point(crown*s,h,.015),point(crown*s,0,.015)],tint);
      k.face([point(s*crown,.121,.016),point(s*(crown+edgeWidth),.121,.036),arc(j,edgeWidth),arc(j)],ash);
    }
    for(let j=0;j<6;j++){
      const up=m=>point(crown*Math.cos(pi*m/6),h,.016);
      k.face([arc(j),arc(j+1),up(j+1),up(j)],tint);
      k.face([arc(j),arc(j,edgeWidth),arc(j+1,edgeWidth),arc(j+1)],grey);
    }
  }
  let y=1.03;
  for(let j=0;j<n;j++){
    const r=(.589-.033*j),h=j?.559:.951;
    band(y-.004,r-.01,y+h,r-.01,tint);
    for(let i=0;i<8;i++)if(!(i%2)||!j)cell(i,y,h,r);
    y+=h;
    const roof=(r+.349-.026*j);
    profile([[y,r+.012],[y+.043,r+.057,grey],[y+.084,r+.061,ash],
      [y+.115,roof*.78,shade],[y+.156,roof*.797,grey]]);
    // Each octagonal slab has a dished upper surface, a narrow drip groove
    // and a separately shaded underside. A few corners have sheared away.
    for(let i=0;i<8;i++){
      const ring=(l,d,height,bow=0)=>{
        const u=l*.5,f=Math.floor(u),v=u-f;
        const chip=(f+3*j===6&&broken&&v===0&&d>.8);
        const a=pos(f*step,d*roof,height+y),b=pos((f+1)*step,d*roof,height+y);
        if(chip)return pos(f*step,.81*roof,height+y+.041);
        return a.map((value,c)=>value+(b[c]-value)*v+(c===1&&v===0?bow*S:0));
      };
      for(let t=i*2;t<i*2+2;t++){
        const face=(a,b,m)=>k.face([ring(t,...a),ring(t+1,...a),ring(t+1,...b),ring(t,...b)],m);
        face([.78,.146],[1,.164,.084],shade);
        face([1,.164,.084],[1,.243,.088],grey);
        face([1,.243,.088],[.962,.268,.083],tint);
        face([.962,.268,.083],[.72,.312,.022],(i+j)%3?wash:grey);
        face([.72,.312,.022],[.51,.412],t%4?grey:shade);
        face([.51,.412],[0,.412],shade);
      }
    }
    y+=.381;
  }
  if(broken){
    const cut=i=>pos(i*step,.384,y+.04+.168*(1+Math.cos(step*i*3)));
    for(let i=0;i<8;i++){
      k.face([cut(i),cut(i+1),edge(i+1,y,.38),edge(i,y,.38)],tint);
      k.face([cut(i),cut(i+1),pos(0,0,y+.074)],i%3?grey:wash);
    }
  }else{
    profile([[y,.41],[y+.104,.41,tint],[y+.236,.225,ash],[y+.29,.194,grey],
      [y+.353,.251,shade],[y+.42,.242,ash],[y+.474,.135,tint],[y+.554,.178,grey],
      [y+.618,.144,ash],[y+.675,.093,grey],[y+.74,.127,tint],[y+.964,0,grey]]);
  }
  const top=y+(broken?.36:.94);
  // Segment the proxy about the sloping centreline so stairs, eaves and
  // cracked tips don't inherit a single broad, stationary bounding box.
  const count=Math.ceil(top);
  for(let i=0;i<count;i++){
    const [cx,cy,cz]=pos(0,0,(i+.5)*top/count);
    const w=(i===0?1.76:i===count-1&&!broken?.65:1.336-.034*i)*S;
    block(k,cx,cy,cz,w,top*S/count+.018,w);
  }
}

export function graveyard(k){
  tower(k,-22.14,-23.5,1.08,4,.072,.11);
  tower(k,-25.56,-22.16,.83,1,.226,-.14,true);
  tower(k,-24.87,-29.24,1.19,5,-.063,-.08);
  tower(k,-21.23,-29.23,.88,2,.12,.18,true);
  tower(k,-17.42,-29.6,1.07,3,.046,-.21);
  tower(k,-13.3,-29.74,.73,1,-.156,.21,true);
  tower(k,-13.97,-24.16,.94,3,-.104,.23);
  tower(k,-17.5,-22.92,.75,1,-.216,.17,true);
  // Two fallen spires among angular, lichen-covered fragments.
  for(const [x,z] of [[-25.4,-23.64],[-20.7,-28.16]]){
    const axis=t=>[x+.4*t,.21-.12*t,z-.92*t];
    k.pipe(axis(0),axis(.346),.274,grey,8,.176);
    k.pipe(axis(.345),axis(.45),.228,wash,8,.218);
    k.pipe(axis(.445),axis(.607),.168,grey,8,.122);
    k.pipe(axis(.594),axis(.691),.135,ash,8,.164);
    k.pipe(axis(.684),axis(.97),.13,grey,8,.014);
    for(let i=0;i<17;i++){
      const f=(.4+.87*Math.abs(Math.cos(71*i))),a=2.4*i,r=.04+.166*Math.sin(i*14)**2;
      const p=(q,h)=>[x+Math.sin(a)*f+r*Math.sin(q),h,z+Math.cos(a)*f+r*Math.cos(q)];
      for(let j=0;j<5;j++)k.face([p(a+j*pi*.4,-.02),p(a+(j+1)*pi*.4,-.02),p(a,.87*r)],i%3?ash:wash);
    }
  }
}

const gateZ=78/17*3, end=gateZ+78/34;
function doors(k){
  // Only the stone door shoes, the jambs and their tiled rain cap survive.
  for(const side of sides){
    const z=side*gateZ,x=27.68;
    for(const s of sides){
      const u=z+s*2.038;
      block(k,x,1.349,u,.689,2.698,.533);
      k.box(x,.34,u,.767,.68,.536,grey);
      k.box(x,.713,u,.799,.098,.582,ash);
      k.box(x,1.632,u,.564,1.746,.414,'red');
      k.box(x,2.535,u,.646,.153,.471,cedar);
      k.box(x,2.661,u,.71,.11,.769,'red');
      for(const d of sides){
        k.beam([x+.263*d,2.26,u],[x+.28*d,2.635,u-.418*s],.144,.127,oak);
        k.pipe([x+.26*d,1.402,u],[x+.309*d,1.402,u],.065,iron,8);
      }
    }
    k.box(x,.032,z,.718,.066,3.681,ash);
    k.hit(x,.032,z,.718,.066,3.681);
    k.box(x,2.803,z,.558,.227,4.594,'red');
    block(k,x,2.944,z,.712,.509,4.594);
    k.box(x,2.945,z,1.017,.112,4.633,oak);
    k.box(x,3.262,z,.188,.123,4.687,grey);
    for(const s of sides){
      const p=(u,t)=>[x+s*t*.613,3.241-.277*t+.075*(u/2.32)**6,z+u];
      for(let i=0;i<18;i++){
        const a=(i/9-1)*2.32,b=((i+1)/9-1)*2.32;
        k.face([p(a,0),p(a,1),p(b,1),p(b,0)],slate);
        k.pipe(p(a,.043),p(a,1.041),.046,grey,6,.059);
        k.beam(p(a,1),p(b,1),.096,.077,slate);
      }
    }
  }
}

// Tenoned crosswalk. The short span in the middle carries a wider lookout.
const railX=31.16, pointX=33.38, landing=2.18;
function walk(k,r){
  const planks=[oak,cedar,['wood',0xe9ded1],['wood',0xb9aca1],'wood'];
  function span(z0,z1,outer){
    const lo=27.986,hi=outer+.136,boards=Math.round((z1-z0)/.312);
    const center=(lo+hi)/2,len=hi-lo;
    k.hit((28+hi)/2,-.061,(z1+z0)/2,hi-28,.122,z1-z0);
    // Board ends are slightly ragged. The exposed edge of each board has a
    // bevel and its own dark end grain. Pegs land only above a stringer.
    for(let i=0;i<boards;i++){
      const t=j=>z0+(z1-z0)/boards*j;
      const a=t(i)+r(.003,.011),b=t(i+1)-.004;
      const u=hi+r(-.035,.047),d=.013,h=.122;
      const m=planks[Math.floor(r(0,planks.length))];
      const section=[[a,-h],[a,-d],[a+d,0],[b-d,0],[b,-d],[b,-h]];
      const point=(j,x)=>[x,section[j][1],section[j][0]];
      for(let j=0;j<6;j++){
        const next=(j+1)%6;
        k.face([point(j,lo),point(j,u),point(next,u),point(next,lo)],j===0||j>=4?umber:m);
      }
      k.face(section.map((_,j)=>point(j,u)),oak);
      for(const pos of [28.326,outer-.262]){
        const z=(a+b)/2+r(-.04,.04);
        k.pipe([pos,-.003,z],[pos,.007,z],.022,iron,6,.019);
      }
      if(i%5===2){
        const v=a+.4*(b-a);
        k.face([[u,.001,v-.006],[u-r(.14,.37),.001,v+.023],[u,.001,v+.005]],umber);
      }
    }
    for(const x of [28.326,center,outer-.262])
      k.box(x,-.229,(z1+z0)/2,.19,.226,z1-z0,umber);
    k.box(center,-.075,z0+.027,len-.13,.076,.059,umber);
  }
  span(-end,-landing,railX);
  span(-landing,landing,pointX);
  span(landing,end,railX);

  const joints=new Set();
  function upright(x,z,principal){
    const key=x.toFixed(2)+'/'+z.toFixed(2);
    if(joints.has(key))return;
    joints.add(key);
    const h=principal?1.629:1.484+r(-.029,.054);
    const w=principal?.217:.161;
    k.box(x,(h-.324)/2,z,w,h+.324,w,principal?'red':oak);
    k.box(x,.104,z,w+.048,.203,w+.048,umber);
    k.box(x,.246,z,w+.031,.089,w+.031,iron);
    k.box(x,h-.039,z,w+.021,.089,w+.021,iron);
    const v=(a,b)=>[x+w*.55*a,h+.005,z+w*.55*b];
    const top=[x,h+.087,z];
    for(const d of sides){
      k.face([v(d,-1),v(d,1),top],iron);k.face([v(-1,d),v(1,d),top],iron);
    }
    if(principal){
      k.pipe([x,h+.055,z],[x,h+.125,z],.051,iron,8,.073);
      k.pipe([x,h+.125,z],[x,h+.214,z],.073,iron,8,.009);
    }
  }
  function rail(a,b,c,d,n){
    const dx=(c-a)/n,dz=(d-b)/n;
    const pt=(i,y)=>[a+dx*i,y,b+dz*i];
    const peg=(i,y)=>{
      const offset=t=>[a+i*dx+Math.sign(dz)*t,y,b+i*dz+Math.sign(dx)*t];
      k.pipe(offset(-.128),offset(.128),.031,iron,8);
    };
    const long=dx===0;
    const cap=long&&a===pointX;
    block(k,(a+c)/2,.715,(b+d)/2,Math.abs(a-c)+.181,1.43,Math.abs(b-d)+.181);
    for(let i=0;i<=n;i++){
      upright(a+i*dx,b+i*dz,cap||!i||i===n);
      peg(i,1.357);
      if(i===n)continue;
      k.beam(pt(i,1.359),pt(i+1,1.359),.139,.121,cap?'red':cedar);
      k.beam(pt(i,.327),pt(i+1,.327),.107,.119,oak);
      const middle=r(.677,.824);
      if(cap||i!==1){
        k.beam(pt(i,middle),pt(i+1,middle),.084,.081,cap?'red':oak);
        peg(i,middle);
      }
      if(cap){
        const rows=6;
        for(let j=0;j<rows;j++){
          const p=i+j/rows;
          for(const s of sides){
            const end=p+(s+1)*.5/rows;
            k.beam(pt(end,.393),pt(p+.5/rows,middle),.061,.057,cedar);
            k.beam(pt(end,1.314),pt(p+.5/rows,middle),.061,.057,cedar);
          }
        }
      }else{
        // Diagonal knees return into both the cap and the supporting post.
        k.beam(pt(i,1.024),pt(i+.211,1.351),.089,.081,oak);
        if(i%3!==1)k.beam(pt(i+1,1.016),pt(i+.794,1.352),.089,.081,oak);
      }
      // One supporting trestle directly below each transverse bent.
      if(long){
        const x=a+.174,z=b+i*dz,deep=cap?-4.48:-3.1;
        k.box((x+27.38)/2,-.481,z,x-27.38,.284,.261,oak);
        k.box(28.043,deep*.51,z,.37,-deep,.32,umber);
        k.beam([28.129,deep,z],[x-.294,-.484,z],.219,.246,oak);
        k.beam([28.15,deep*.67,z],[x-1.213,-.441,z],.132,.169,umber);
        k.box(x-.066,-.488,z,.092,.289,.274,iron);
      }
    }
  }
  for(const s of sides){
    rail(27.988,s*end,railX,s*end,2);
    rail(railX,s*end,railX,s*landing,7);
    rail(railX,s*landing,pointX,s*landing,1);
  }
  rail(pointX,-landing,pointX,landing,2);
}

// Weathered columns of gneiss. A shared irregular section runs from top
// to foot, interrupted by a displaced, sloping bedding plane.
function escarpment(k,r){
  const profile=[[-36,0],[-16,.07],[-11,-.04],[-7,.48],[-5,.07],[-1.89,.37],[-.26,0],[0,0]];
  const edge=(i,j)=>{
    const [y,v]=profile[j],z=i*.82,tilt=1+.142*Math.sin(i*2.48);
    return [28+v*tilt+Math.max(0,-y-6)*.295,
      y*tilt, z+.183*Math.sin(y*.79+.3*z)];
  };
  for(let i=-57;i<57;i++)for(let j=0;j<profile.length-1;j++){
    k.face([edge(i,j),edge(i,j+1),edge(i+1,j+1),edge(i+1,j)],j<2?['rock',0x515f70]:slate);
  }
  function crag(x,z,R,height,low){
    const n=11,offset=r(0,pi),points=[];
    const shadeSet=[['rock',0x798088],slate,['rock',0xb8b9b2],['stone',0x728070],['rock',0xabaca9]];
    for(let i=0;i<n;i++)points.push([i*pi*2/n+offset,r(.77,1.13),r(-.24,.06),shadeSet[Math.floor(r(0,5))]]);
    const profile=[[low,1.31,-.21],[height*.46+low*.54,1.12,.08],
      [height-1.611,.97,-.052],[height-1.29,.821,.03],[height-1.2,.937,.09],
      [height-.391,.864,0],[height,.59,.117]];
    function point(i,j){
      const [t,u,w]=points[i%n],[v,rad,skew]=profile[j];
      return [x+(Math.sin(t)*u*rad+skew)*R,v+w*Math.min(R,2),z+Math.cos(t)*u*R*rad*.83];
    }
    for(let i=0;i<n;i++){
      for(let j=0;j<profile.length-1;j++)
        k.face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],j===3?shade:points[i][3]);
      k.face([point(i,6),point(i+1,6),[x,height+.071,z]],i%3?wash:slate);
    }
  }
  for(const [x,z,rad,h] of [[34.4,4.6,2.62,-6.4],[33.2,-8,1.92,-5.9],[31.1,-20,3.58,-2.6],[31.9,22,3.84,-2.3]]){
    crag(x,z,rad,h,-33);
    crag(x-1.33,z+1.51,rad*.68,h-2.76,-34);
    crag(x+1.14,z-1.02,rad*.76,h-4.39,-36);
  }
  for(const s of sides)for(let i=0;i<7;i++)
    crag(29+r(0,1.6),s*(18.6+i*3.46),r(1.53,3.31),r(-1.9,2.53),-26);
  for(const [z,w,h] of [[-6.7,1.03,1.32],[1.09,1.37,2.12],[8.7,.946,.94]]){
    crag(27.948,z,w,h,-17);
    crag(28.23,z+w*.59,w*.61,h*.56,-16);
    block(k,28+w*.412,h*.48,z+.08*w,w*.916,.97*h,w*1.51);
  }
}

// Where the outer forest used to obscure the foot of the mountains, carry
// the visible slope down to a silver-blue river of fog. Keep it out of
// both the shadow map and the bullet index.
function valley(root,r){
  const pos=[],rgb=[],idx=[],c=new T.Color(),air=new T.Color(0xbacdd6);
  function vertex(x,y,z,col,brightness=1){
    c.set(col).multiplyScalar(brightness);
    c.lerp(air,.96*(1-T.MathUtils.smoothstep(y,-22,3)));
    rgb.push(c.r,c.g,c.b);pos.push(x,y,z);return pos.length/3-1;
  }
  function quad(a,b,c,d){idx.push(a,b,c,a,c,d);}
  // The far bank wraps the north and south ends of the ravine.
  for(let i=-104;i<=104;i++){
    const z=i*.56,x=56-.0036*z*z;
    const h=2.1+1.32*Math.sin(.36*z)+r(0,.72);
    const v=vertex(x,h,z,0x486161,r(.92,1.27));
    vertex(x-7,-12,z,0x63767c);
    vertex(x-11,-27,z,air);vertex(27,-27,z,air);
    if(i!==-104)for(let j=0;j<3;j++)quad(v+j,v+j+1,v+j-3,v+j-4);
  }
  // Reuse the surrounding forest's atlas and wind-coloured pine sprays.
  // Keep foliage on thin ledges and the tops of the spurs.
  const leaves=[],uv=[],colors=[],order=[];
  function spray(x,y,z,w,a,h,shade){
    const id=leaves.length/3,u=r(0,1)<.5?.253:.503;
    const dx=Math.sin(a)*w*.5,dz=Math.cos(a)*w*.5;
    leaves.push(x-dx,y,z-dz, x+dx,y,z+dz, x+dx+h*.22,y+h,z+dz, x-dx+h*.22,y+h,z-dz);
    uv.push(u,.505,u+.245,.505,u+.245,.747,u,.747);
    for(let j=0;j<4;j++){
      const light=shade*(j<2?.54:1);
      colors.push(light*.956,light*1.27,light*1.37);
    }
    order.push(id,id+1,id+2,id,id+2,id+3);
  }
  function pine(x,y,z,h){
    const t=r(-.23,.23),trunk=vertex(x,y,z,0x414e4a);
    vertex(x,y,z+.043*h,0x555950);vertex(x+h*t,y+h,z,0x38474e);
    idx.push(trunk,trunk+1,trunk+2);
    for(let i=0;i<9;i++){
      const k=.29+i*.088,w=(1.28-k)*h*r(.19,.37),tip=2.4*i+h;
      const cx=x+h*t*k+w*Math.sin(tip),cy=y+h*k,cz=z+w*Math.cos(tip);
      const start=vertex(x+h*t*k,cy-.064*h,z,0x363d3a);
      vertex(x+h*t*k,cy-.093*h,z,0x363d3a);
      const v=vertex(cx,cy+.028*h,cz,0x597251);
      idx.push(start,start+1,v);
      for(let j=0;j<3;j++){
        const a=j*1.064+tip;
        spray(cx,cy-h*.046,cz,w*r(2,3.6),a,w*r(.91,1.23),r(.69,1.26));
      }
    }
  }
  for(let i=0;i<138;i++){
    const z=r(-43,43),x=56-.0036*z*z;
    pine(x-.28,.85+1.32*Math.sin(.36*z),z,r(2.05,6.2));
  }
  function pillar(x,z,w,h){
    const n=23,m=15,phase=r(0,18),top=vertex(x,h+.53,z,0x4d635d);
    for(let i=0;i<=n;i++){
      const a=i*pi*2/n,light=.8+.26*Math.cos(a-1.26)+.146*Math.sin(a*8+phase);
      for(let j=0;j<=m;j++){
        const t=j/m,spine=.144*Math.sin(a*7+phase)+.084*Math.cos(a*11+phase);
        const y=-24+(h+24)*t+Math.sin(a*3+phase)*.341+t*Math.sin(a+phase)*w*.17;
        const reach=w*(1.66-.97*t+spine+.136*Math.cos(21*t+phase+a)-(j===m?.203:0));
        const u=x+reach*Math.sin(a)+.11*w*Math.sin(t*6+phase);
        const v=z+reach*Math.cos(a)+.18*w*(t-.5);
        const col=j===m?0x465e55:j===m-1?0x485c5d:0x687980;
        const id=vertex(u,y,v,col,light+r(-.075,.076));
        if(j>m*.55&&(r(0,1)<.13||j>=m-1)){
          const size=r(.62,2.33);
          for(let l=0;l<4;l++)spray(u,y-.17,v,size*1.41,a+l*.91,size*r(.71,1.5),r(.77,1.44));
        }
        if(i&&j)quad(id-m-2,id-1,id,id-m-1);
        if(i&&j===m)idx.push(id-m-1,id,top);
      }
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,d=w*r(0,.3);
      pine(x+Math.sin(a)*d,h-.82,z+Math.cos(a)*d,r(1.8,4.9));
    }
  }
  for(const [x,z,w,h] of [[49,-30,6,8],[48,-17,3.9,6],[50,-13,5.3,14.7],
    [46.5,-11,2.7,8.3],[49,-9,3.5,2.7],[45,-1,2.8,-5],[50,5,3.7,1.9],
    [48,16,5.1,7.9],[45,21,2.8,3.2],[48,31,5.8,13.7],[42,37,4.1,5.6]])
    pillar(x,z,w,h);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeBoundingSphere();
  const bank=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  bank.name='ruins-ravine';root.add(bank);
  const canopy=new T.BufferGeometry();
  canopy.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  canopy.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  canopy.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  canopy.setIndex(order);canopy.computeBoundingSphere();
  const foliage=new T.Mesh(canopy,new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.36,vertexColors:true}));
  foliage.name='ruins-ravine-pines';foliage.visible=false;root.add(foliage);
  // One drifting layer of cool cloud vapor. The two scrolling noise
  // fields use different wavelengths and rates so billows change shape.
  const n=128,noise=new Uint8Array(n*n);
  for(let i=0;i<noise.length;i++)noise[i]=r(0,256);
  const texture=new T.DataTexture(noise,n,n,T.RedFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  const stone=root.getObjectByName('sanctum-stone')?.material.map||texture;
  bank.material.customProgramCacheKey=()=> 'ruins-ravine-bank';
  bank.material.onBeforeCompile=shader=>{
    shader.uniforms.mistAir={value:texture};shader.uniforms.cliffStone={value:stone};
    shader.vertexShader='varying vec3 ravinePos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nravinePos=position;');
    shader.fragmentShader='uniform sampler2D cliffStone;uniform sampler2D mistAir;varying vec3 ravinePos;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 slope=vec2(.81*ravinePos.x+ravinePos.z,ravinePos.y-.12*ravinePos.z);
        float wash=texture2D(mistAir,slope*vec2(.031,.0021)).r;
        float rock=texture2D(mistAir,slope*.014+.004*wash).r;
        float seam=texture2D(mistAir,slope*vec2(.017,.073)+.004*rock).r;
        float moss=smoothstep(.59,.77,.61*rock+.39*wash);
        float air=smoothstep(-18.,-2.,ravinePos.y);
        vec3 normalRock=normalize(cross(dFdx(ravinePos),dFdy(ravinePos)));
        vec3 axis=abs(normalRock);
        vec2 surface=axis.x>axis.z?ravinePos.zy:ravinePos.xy;
        vec3 crags=texture2D(cliffStone,surface*.24+.015*rock).rgb;
        vec3 stone=texture2D(cliffStone,surface*.073).rgb;
        float sun=max(.0,dot(normalRock,vec3(-.55,.72,.42)));
        float grain=dot(crags+stone,vec3(.34,.48,.18));
        float luminance=(.44+.56*sun)*(.46+grain*1.27);
        diffuseColor.rgb*=mix(1.,luminance,air);
        diffuseColor.rgb+=vec3(.015,.018,.019)*air;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.93,.68),moss*air);
        diffuseColor.rgb*=mix(1.,.47+.42*wash+.28*rock+.36*seam,air);`);
  };
  const clock={value:0};
  const cloud=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,color:0xdde9e7});
  cloud.customProgramCacheKey=()=> 'ruins-ravine-mist';
  cloud.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{mistTime:clock,mistAir:{value:texture}});
    shader.vertexShader='varying vec3 ravinePos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nravinePos=position;');
    shader.fragmentShader='uniform float mistTime;uniform sampler2D mistAir;varying vec3 ravinePos;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 q=ravinePos.xz*.0022;
        float v=texture2D(mistAir,q+vec2(.0,.00049*mistTime)).r;
        float f=texture2D(mistAir,q*2.53+vec2(.00014,.00146)*mistTime+v*.01).r;
        float d=texture2D(mistAir,q*6.7+vec2(.00081,.00343)*mistTime).r;
        float density=.56*v+.33*f+.11*d;
        float edge=1.-smoothstep(32.,49.,abs(ravinePos.z));
        diffuseColor.a*=edge*(.16+.69*smoothstep(.21,.82,density));`);
  };
  const sheet=new T.PlaneGeometry(31,100,12,30).rotateX(-pi/2).translate(42,-9.3,0);
  const at=sheet.attributes.position;
  for(let i=0;i<at.count;i++)at.setY(i,-9.3+1.7*Math.cos(at.getX(i)*.56+at.getZ(i)*.274)+r(-.34,.34));
  sheet.computeBoundingSphere();
  const mist=new T.Mesh(sheet,cloud);mist.name='ruins-ravine-mist';root.add(mist);
  return t=>{
    clock.value=t;
    if(!foliage.visible){
      const atlas=root.getObjectByName('ruins-canopy')?.material.map;
      if(atlas){
        foliage.material.map=atlas;foliage.material.needsUpdate=true;foliage.visible=true;
      }
    }
  };
}

export function buildHeights(k,root){
  let seed=7496209;
  const r=(a,b)=>a+(b-a)*(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  doors(k);walk(k,r);escarpment(k,r);
  return valley(root,r);
}
