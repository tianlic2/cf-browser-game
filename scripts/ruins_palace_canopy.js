// The crypt has no daylight. The deeper reveals in the gilded carpentry
// expose the dark core of the timber, including behind the open lotus.
const pi=Math.PI,tau=2*pi,sides=[-1,1];
const floor=-16.2,axis=2,well=10,posts=[-4,4,12,20,28];
const gilt=['gold',0xffedcd],leaf=['gold',0xd6ad79],recess=['bronze',0x83664d];
const lacquer=['red',0xf1b5a0],oxblood=['red',0xa26c64],pine=['wood',0xc58852];
const malachite=['teal',0xc0f6ea],indigo=['teal',0x649094],ink=['dark',0x696572];
const marble=['stone',0xfff2dd],ash=['stone',0xb4aea2];

// Profiles have both inward and outward cuts. The final component can
// raise the lip between adjacent petals without cutting a second ring.
function lathe(k,x,z,n,profile){
  const ring=([y,r,,flute=0])=>Array.from({length:n},(_,i)=>{
    const a=tau*i/n;
    return [x+r*Math.cos(a),y+flute*(i%2),z+r*Math.sin(a)];
  });
  let prev=ring(profile[0]);
  for(let j=1;j<profile.length;j++){
    const next=ring(profile[j]);
    for(let i=0;i<n;i++){
      const b=(i+1)%n;
      k.face([prev[i],next[i],next[b],prev[b]],profile[j][2]);
    }
    prev=next;
  }
}

// Pointed leaves, relieved on both flanks of the midrib. The heel and
// tip sink into the profile of the shoe or the timber under its collar.
function lappets(k,x,z,count,base,tip,r,depth,phase,metal,heelR,tipR){
  const pitch=tau/count;
  for(let i=0;i<count;i++){
    const pos=(t,w,d=0)=>{
      const a=pitch*(i+phase+w),radius=r+d*depth;
      return [x+Math.cos(a)*radius,base+t*(tip-base),z+Math.sin(a)*radius];
    };
    const heel=pos(0,0,(heelR-r)/depth),crest=pos(.45,0,1),point=pos(1,0,(tipR-r)/depth);
    for(const s of sides){
      const a=pos(.16,s*.46,.25),b=pos(.56,s*.31,.42),c=pos(.71,s*.14,.27);
      k.face([heel,crest,a],s<0?metal:leaf);
      k.face([a,crest,b],metal);
      k.face([b,crest,point,c],s<0?leaf:metal);
      k.face([a,b,c,pos(.38,s*.48,-.37)],'bronze');
      k.face([point,c,pos(.78,s*.15,-.22)],leaf);
    }
  }
}

function pillar(k,x,z){
  // A rounded shoe is wider than the shaft. Two footprints preserve
  // clearance above it and follow the facets of the actual drum.
  const shoe=.798,shaft=.566;
  function drum(lo,hi,r){
    const b=k.hit(x,(lo+hi)/2,z,r*2,hi-lo,r*2);
    b.walkable=false;b.roundedFootprint=false;b.preciseEscape=true;
    b.planes=[[0,1,0,hi],[0,-1,0,-lo]];
    for(let i=0;i<24;i++){
      const t=(i+.5)*tau/24,c=Math.cos(t),s=Math.sin(t);
      b.planes.push([c,0,s,x*c+z*s+r*Math.cos(pi/24)]);
    }
  }
  drum(floor,-15.378,shoe);
  drum(-15.378,-4.64,shaft+.024);
  lathe(k,x,z,24,[
    [floor,.768],[-16.15,shoe,ash],[-16.03,shoe,marble],[-15.99,.754,marble],
    [-15.957,.748,ash],[-15.927,.721,marble],[-15.877,.746,marble],
    [-15.81,.757,ash],[-15.695,.712,ash],[-15.621,.646,marble],
    [-15.593,.66,recess],[-15.54,.712,'bronze'],[-15.488,.716,leaf],
    [-15.459,.661,'bronze'],[-15.403,.626,recess],[-15.378,.589,'bronze'],
    [-15.318,.589,leaf],[-15.273,shaft,'bronze'],[-15.196,shaft,recess],
    [-15.152,.585,gilt],[-15.118,.585,leaf],[-15.096,shaft,'bronze']
  ]);
  lappets(k,x,z,12,-15.62,-15.974,.682,.115,.5,marble,.636,.721);
  k.pipe([x,-15.097,z],[x,-6.77,z],shaft,'red',24,.516);
  lappets(k,x,z,12,-15.152,-14.695,.562,.039,0,leaf,.561,.559);
  // The reverse lotus at the head of the post opens onto the first dou.
  lathe(k,x,z,24,[
    [-6.794,.514],[-6.758,.547,'bronze'],[-6.696,.552,gilt],[-6.653,.532,'bronze'],
    [-6.522,.532,indigo],[-6.492,.55,leaf],[-6.434,.564,'bronze'],
    [-6.228,.688,malachite],[-6.166,.714,leaf],[-6.096,.704,'bronze'],[-6.082,.532,recess]
  ]);
  lappets(k,x,z,12,-6.173,-6.571,.568,.123,.5,gilt,.682,.522);
  lappets(k,x,z,8,-6.732,-7.623,.515,.044,.5,leaf,.531,.51);
}

function saddle(k,x,z,y,h,w,d){
  const ring=(t,q)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>[x+u*w*q,y+t*h,z+v*d*q]);
  let last=ring(0,.32);
  k.face(last,ink);
  for(const [t,q,m] of [[.46,.5,pine],[.59,.5,leaf],[1,.47,oxblood]]){
    const next=ring(t,q);
    for(let i=0;i<4;i++)k.face([last[i],last[(i+1)%4],next[(i+1)%4],next[i]],m);
    last=next;
  }
  k.face(last,'dark');
}

// A swept cantilever, rising in three carved steps. The metallic reveal
// is an actual bevel on the underside, visible from both gallery levels.
function arm(k,at,y,height,length,width){
  const sweep=[[0,0],[.355,0],[.432,.07],[.51,.32],[.674,.42],[.731,.61],[.944,.69],[1,.82]];
  const cut=([u,v],t,h=0)=>at(u*length,y+(v+h)*height,t*width*.5);
  for(let i=1;i<sweep.length;i++){
    const a=sweep[i-1],b=sweep[i];
    k.face([cut(a,-.8),cut(b,-.8),cut(b,.8),cut(a,.8)],indigo);
    for(const s of sides){
      k.face([cut(a,.8*s),cut(a,s,.078),cut(b,s,.078),cut(b,.8*s)],leaf);
      k.face([cut(a,s,.078),at(a[0]*length,y+height,s*width*.5),
        at(b[0]*length,y+height,s*width*.5),cut(b,s,.078)],malachite);
    }
  }
  const p=sweep.at(-1);
  k.face([cut(p,-.8),cut(p,-1,.078),at(length,y+height,-width*.5),
    at(length,y+height,width*.5),cut(p,1,.078),cut(p,.8)],pine);
  k.face([at(0,y+height,-width*.5),at(length,y+height,-width*.5),
    at(length,y+height,width*.5),at(0,y+height,width*.5)],ink);
}

function bracket(k,x,z){
  saddle(k,x,z,-6.105,.39,1.24,1.24);
  for(const s of sides){
    const cross=(u,h,d)=>[x+s*u,h,z+d],long=(u,h,d)=>[x+d,h,z+s*u];
    for(const at of [cross,long]){
      const offset=at===cross?0:.046;
      arm(k,at,-5.729+offset,.348,1.252,.395);
      arm(k,at,-5.186+offset,.342,2.29,.28);
      // The short, crossing bearing timbers at the tips carry the next arm.
      for(const [reach,y,h,w] of [[1.053,-5.387,.244,.473],[2.049,-4.851,.248,.41]]){
        const [a,,b]=at(reach,0,0);
        saddle(k,a,b,y+offset,h,w,w);
      }
      k.beam(at(.529,-5.58,0),at(1.94,-4.92,0),.151,.177,lacquer);
      k.beam(at(.565,-5.627,0),at(1.95,-4.967,0),.104,.097,leaf);
    }
    for(const t of sides){
      // Cruciform return. The short upper and lower arms cross at the
      // bearing blocks rather than ending with their tenons in mid-air.
      const a=x+s*1.04,b=z+t*1.04;
      k.beam([x,-5.216,b],[a,-5.216,b],.217,.222,oxblood);
      k.beam([a,-5.191,z],[a,-5.191,b],.201,.215,oxblood);
      saddle(k,a,b,-5.097,.282,.388,.388);
      k.beam([x,-4.73,b],[a,-4.73,b],.257,.22,'teal');
      k.beam([a,-4.698,z],[a,-4.698,b],.239,.218,'teal');
    }
  }
  saddle(k,x,z,-5.385,.261,.71,.71);
  saddle(k,x,z,-4.856,.297,.87,.87);
}

// A carved, hexagonal pendant. The glowing core is recessed behind the
// overlapping cast leaves. Three stays meet the runner under the arch.
function lantern(k,x,z,y){
  const at=(i,h,r)=>[x+Math.cos(i*pi/3)*r,y+h,z+Math.sin(i*pi/3)*r];
  const head=[x,-5.413,z];
  k.pipe([x,-4.93,z],head,.051,'bronze',8,.033);
  k.pipe(head,[x,-5.55,z],.116,leaf,8,.07);
  lathe(k,x,z,12,[
    [y-.808,.012],[y-.671,.105,leaf],[y-.503,.06,'bronze'],
    [y-.449,.201,gilt],[y-.311,.371,'bronze'],[y-.201,.507,leaf,.041],
    [y-.144,.513,recess,.042],[y-.119,.402,'gold'],
    [y-.055,.406,['lamp',0xd87731]],[y+.204,.415,['lamp',0xffdd91]],
    [y+.267,.41,['lamp',0xf4a256]],[y+.298,.402,['lamp',0xc36028]],
    [y+.36,.46,leaf],[y+.412,.443,'bronze'],[y+.551,.261,malachite],[y+.603,.131,leaf],
    [y+.631,0,recess]
  ]);
  for(let i=0;i<6;i++){
    const tip=at(i,.116,.575),keel=at(i,-.2,.579),base=at(i,-.438,.208);
    for(const s of sides){
      const shoulder=at(i+s*.41,-.186,.512);
      k.face([base,keel,shoulder],leaf);
      k.face([keel,tip,shoulder],s<0?gilt:'bronze');
      k.face([shoulder,tip,at(i,.065,.38)],'bronze');
    }
    k.pipe(at(i+.5,-.188,.417),at(i+.5,.397,.417),.027,'bronze',5);
    // Fretted shoulders wrap each translucent panel. The eyes of the
    // leaves are cut out, leaving a window to the flame.
    const apex=at(i,.229,.435);
    for(const s of sides){
      const foot=at(i+s*.48,-.026,.428),fold=at(i+s*.237,.131,.464);
      k.face([tip,foot,fold],s<0?recess:leaf);
      k.face([apex,fold,at(i+s*.25,.188,.45)],gilt);
      k.pipe(at(i,.264,.424),at(i+s*.5,.246,.428),.014,leaf,4);
    }
    if(i%2===0){
      k.pipe(at(i,.401,.427),[x,-5.5,z],.017,leaf,5);
      const tail=at(i,-.93,.473);
      k.pipe(at(i,-.199,.473),tail,.013,leaf,5);
      k.pipe(tail,at(i,-.999,.473),.048,gilt,6,.038);
      k.pipe(at(i,-.989,.473),at(i,-1.305,.473),.035,lacquer,6,.069);
    }
  }
}

// Common cross section for the deep lattice of tie beams. Gilded arrises
// fold back onto a recessed red face, leaving a green field below.
function tie(k,x,z,u,v,y,width,depth){
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length;
  const pos=(t,h,w)=>[x+t*dx-w*dz*width,y+h*depth,z+t*dz+w*dx*width];
  for(const s of sides){
    const cut=[[0,0],[0,.31,indigo],[.065,.41,leaf],[.213,.5,malachite],
      [.26,.5,gilt],[.304,.453,oxblood],[.721,.453,lacquer],
      [.772,.5,leaf],[.94,.5,oxblood],[1,.424,pine],[1,0,'dark']];
    let row;
    for(const [h,w,m] of cut){
      const next=[pos(0,h,w*s),pos(length,h,w*s)];
      if(row)k.face([row[0],row[1],next[1],next[0]],m);
      row=next;
    }
    // A small gilded tenon shield at each end of a beam.
    for(const side of sides){
      const p=(i,t,r)=>pos((side>0?0:length)+side*i,.524+.19*t,s*r);
      const left=.74*width,right=left+depth*1.54;
      if(right>=length*.5)continue;
      const ridge=p(left+depth*.49,0,.532);
      for(const a of sides){
        k.face([p(left,0,.448),p(left+depth*.5,a,.456),ridge],leaf);
        k.face([ridge,p(left+depth*.5,a,.456),p(right,0,.448)],a<0?leaf:gilt);
      }
    }
  }
}

// Recessed ceiling fields. A mitred sloping edge leads to a smaller
// panel so there is no straight view of the flat roof slab between ties.
function panel(k,x,z,w,d,y,decorated=true){
  const ring=(inset,dy)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
    [x+a*(w*.5-inset),y+dy,z+b*(d*.5-inset)]);
  const frame=decorated?[[.079,0,oxblood],[.112,.036,leaf],[.144,.106,ink],
    [.27,.176,malachite],[.298,.172,leaf],[.453,.339,indigo]]:[[.094,.038,'wood'],[.181,.121,indigo]];
  let prev=ring(0,0);
  for(const [u,v,m] of frame){
    const next=ring(u,v);
    for(let i=0;i<4;i++){
      const b=(i+1)%4;
      k.face([prev[i],prev[b],next[b],next[i]],m);
    }
    prev=next;
  }
  k.face(prev,decorated?ink:'dark');
  if(!decorated)return;
  const point=(a,r,h)=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)];
  const reach=Math.min(w,d)*.272;
  for(let i=0;i<8;i++){
    const a=i*pi/4;
    const outer=point(a,reach,.341),crest=point(a,reach*.421,.159);
    for(const s of sides){
      const edge=point(a+s*.382,reach*.55,.341);
      k.face([edge,outer,crest],s<0?'bronze':leaf);
      k.face([edge,crest,point(a,0,.232)],malachite);
    }
  }
  k.pipe([x,y+.102,z],[x,y+.255,z],reach*.124,'gold',8,reach*.228);
}

function frame(k){
  for(const s of sides){
    const x=axis+s*8,wall=axis+s*18;
    // The longitudinal ties rest on the twin ranks of pillars.
    tie(k,x,-9,x,33,-4.653,.594,.705);
    for(const z of posts){
      tie(k,x,z,wall,z,-4.61,.512,.611);
      // The continuous outer purlin is let into the wall brackets.
      k.beam([wall-s*1.92,-4.254,z],[wall-s*.258,-5.304,z],.266,.32,malachite);
      saddle(k,wall-s*.372,z,-5.452,.389,.731,.69);
      // The inward arm meets three different soffit heights. Keep a
      // shallow shoe at the octagon and raise a full brace at the altar.
      const seat=x-s*2.049;
      if(z===12)saddle(k,seat+s*.106,z,-4.627,.127,.522,.421);
      else if(z<12)saddle(k,seat,z===4?3.84:z,-4.632,.253,.531,z===4?.718:.528);
      else {
        saddle(k,seat,z,-4.623,.303,.561,.483);
        k.beam([seat,-4.342,z],[seat,-3.476,z],.287,.311,lacquer);
        arm(k,(u,y,d)=>[seat-s*u,y,z+d],-4.076,.611,1.649,.244);
        k.beam([seat+s*.36,-3.364,z],[seat-s*1.659,-3.364,z],.316,.207,oxblood);
        k.pipe([seat,-3.844,z-.183],[seat,-3.844,z+.183],.096,gilt,8);
      }
    }
    tie(k,wall-s*.58,-9,wall-s*.58,33,-4.367,.404,.592);
    // Twin aisles above the side galleries and a band of smaller
    // metopes between the caisson mouth and the longitudinal ties.
    for(let i=0;i<10;i++)for(const d of [10.5,15.5])
      panel(k,axis+s*d,-6.9+4.2*i,5,4.2,-3.941);
    for(let i=0;i<5;i++)panel(k,axis+s*7.193,4.91+2.546*i,1.614,2.546,-3.685,false);
  }
  // A higher tie over each altar bay keeps the aureole entirely clear.
  for(const z of [-4,3.635,16.365,20,28]){
    const high=z>17,y=high?-3.292:-4.461;
    tie(k,-6.19,z,10.19,z,y,.548,.688);
    if(high)for(const s of sides){
      const x=axis+s*8;
      saddle(k,x,z,-3.987,.728,.87,.824);
      k.beam([x-s*.31,-3.872,z],[x-s*1.75,-3.181,z],.361,.321,malachite);
    }
  }
  for(let i=0;i<4;i++){
    const x=-4+4*i;
    for(let j=0;j<3;j++)panel(k,x,-6.89+j*4.211,4,4.211,-3.639);
    for(let j=0;j<4;j++)panel(k,x,18.444375+j*4.15875,4,4.15875,-2.531);
  }
  // Diagonal struts carry the corners of the octagonal well.
  for(const s of sides)for(const t of sides){
    const x=axis+s*6.365,z=well+t*6.365;
    const a=[axis+s*2.637,-3.68,z],b=[x,-3.68,well+t*2.637];
    k.face([a,b,[x,-3.68,z]],indigo);
    tie(k,axis+s*2.146,z+t*.491,x+s*.49,well+t*2.147,-4.388,.52,.64);
    k.beam([x,-3.885,z],[axis+s*4.47,-3.775,well+t*4.47],.218,.237,lacquer);
  }
}

// The octagonal stages are dimensioned at the face, not the corner.
// The inclined pieces in each bay splay along a common set of radii.
function octagon(k,i){
  const angle=i*pi/4,c=Math.cos(angle),s=Math.sin(angle),half=Math.tan(pi/8);
  const at=(u,r,y)=>[axis+r*(c-s*u*half),y,well+r*(s+c*u*half)];
  const course=[
    [6.49,-3.502],[6.49,-4.482,oxblood],[6.374,-4.589,leaf],[6.089,-4.589,malachite],
    [6.013,-4.514,gilt],[6.013,-4.419,leaf],[6.068,-4.351,indigo],
    [6.068,-4.093,oxblood],[5.869,-4.07,ink],[5.159,-3.478,ink],
    [5.034,-3.522,malachite],[5.052,-3.698,indigo],[4.954,-3.77,leaf],
    [4.727,-3.77,lacquer],[4.669,-3.688,gilt],[4.708,-3.587,'bronze'],
    [4.708,-3.417,indigo],[4.04,-2.759,ink],[3.904,-2.834,malachite],
    [3.904,-2.984,indigo],[3.781,-3.063,gilt],[3.609,-3.028,lacquer],
    [3.561,-2.94,leaf],[3.599,-2.772,indigo],[3.503,-2.728,gilt],
    [3.422,-2.399,malachite],[3.143,-1.834,indigo],[3.012,-1.683,ink]
  ];
  let prev;
  for(const [r,y,m] of course){
    const next=[at(-1,r,y),at(1,r,y)];
    if(prev)k.face([prev[0],prev[1],next[1],next[0]],m);
    prev=next;
  }
  for(const [radius,height,width,slots] of [[6.047,-4.328,1.151,7],[4.713,-3.579,.923,6]]){
    for(let j=0;j<slots;j++){
      const u=(j+.5)*2/slots-1;
      const p=(depth,rise,offset=0)=>at(u+offset/slots,radius-width*depth,height+rise);
      // Paired sloping arms, connected by a saddle and a crosswise shoe.
      // The gap between them leaves the inked backing visible.
      for(const t of sides){
        k.beam(p(-.061,.015,.238*t),p(.899,.515,.238*t),.084,.144,lacquer);
        k.beam(p(.212,.097,.238*t),p(.858,.404,.238*t),.041,.072,leaf);
        k.beam(p(.347,.204),p(.571,.319,t*.886),.093,.159,malachite);
      }
      k.beam(p(.226,.093,-.597),p(.226,.093,.597),.206,.169,malachite);
      k.beam(p(.213,.018,-.419),p(.213,.018,.419),.123,.039,gilt);
      k.beam(p(.816,.509),p(.816,.696),.24,.277,pine);
      k.beam(p(.792,.386),p(1.083,.386),.324,.127,indigo);
      k.beam(p(.877,.326),p(1.049,.326),.192,.059,leaf);
    }
    k.beam(at(1,radius,height),at(1,radius-width,height+.614),.227,.244,'red');
  }
  // The last inclined staves make the transition to the round boss.
  for(let j=0;j<8;j++){
    const u=j/4-1;
    const angle2=angle+Math.atan(u*half);
    const foot=at(u,3.54,-2.732),head=[axis+3.06*Math.cos(angle2),-1.946,well+3.06*Math.sin(angle2)];
    k.beam(foot,head,j?.067:.146,j?.084:.18,j%2?leaf:lacquer);
  }
}

function rosette(k){
  // The seed head is a pierced casting with a real aperture for a warm
  // lamp. Two outer rings of petals spring beneath the recessed field.
  lathe(k,axis,well,64,[
    [-1.623,3.32],[-1.84,3.18,ink],[-1.974,3.16,leaf],[-2.041,3.105,gilt],
    [-2.041,3.026,'bronze'],[-1.967,3.001,indigo],[-1.967,2.955,'lamp'],
    [-2.051,2.934,leaf],[-2.074,2.878,gilt],[-1.741,2.774,malachite],
    [-1.568,2.614,indigo],[-1.496,.482,ink]
  ]);
  // Arched, folded lotus leaves. All edges curl into the course above.
  const flower=(count,phase,extent,h,bow,pigment)=>{
    const pitch=tau/count;
    for(let i=0;i<count;i++){
      const leafPoint=(u,v)=>{
        const shell=Math.sin(pi*u),flute=Math.abs(v);
        const a=pitch*(i+phase+v*.59*shell**.63);
        const r=.387+extent*u;
        const rise=shell*(.273*flute*flute-.06*(1-flute)**7);
        const y=h+u*.417-bow*shell+.071*Math.sin(u*tau)+rise;
        return [axis+Math.cos(a)*r,y,well+Math.sin(a)*r];
      };
      for(let j=0;j<8;j++)for(let l=-3;l<3;l++){
        const u=j/8,v=l/3;
        const mat=l===-3||l===2?leaf:l===-1?gilt:pigment;
        k.face([leafPoint(u,v),leafPoint(u+.125,v),leafPoint(u+.125,v+1/3),leafPoint(u,v+1/3)],mat);
      }
    }
  };
  flower(16,.5,2.531,-2.274,.159,malachite);
  flower(16,0,2.161,-2.392,.283,'gold');
  flower(8,.5,1.344,-2.556,.337,lacquer);
  lathe(k,axis,well,32,[
    [-1.493,.496],[-2.32,.501,'bronze'],[-2.402,.615,leaf],[-2.562,.623,malachite,.057],
    [-2.611,.512,gilt],[-2.606,.395,'bronze'],[-2.709,.38,'lamp'],
    [-2.804,.332,'lamp'],[-2.918,.241,'lamp'],[-2.97,.091,'lamp'],[-2.98,0,gilt]
  ]);
}

export function palaceCanopy(k){
  for(const s of sides)for(const z of posts){
    const x=axis+s*8;
    pillar(k,x,z);
    bracket(k,x,z);
    if(z===-4||z===12||z===20)lantern(k,axis+s*5.95,z,z===12?-8.42:-7.88);
  }
  frame(k);
  for(let i=0;i<8;i++)octagon(k,i);
  rosette(k);
}
