// The archive is a shortcut under the maples. The through route below the
// bridge remains open, including the old steps into the eastern hall door.
import * as T from 'three';
import {canopy,post} from './ruins_gate.js?v=palace-1';
import {snapped,scree} from './ruins_wreckage.js?v=palace-1';

const ends=[-1,1], oak=['wood',0xd5af80], char=['wood',0x6e625b],
  clay=['red',0xb79b88], brass=['gold',0xb59668], paper=['plaster',0xf3d699];
const rand=i=>Math.abs(Math.sin(i*463.1+6.2)*47951.82)%1;
const barrier=(k,...bounds)=>{k.hit(...bounds).walkable=false;};

// Keep the top face continuous under the joints. Ray hits read timber on
// the narrow sides and underside just as they do on an individual board.
function boards(k,x0,x1,z0,z1,y,across=false){
  const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
  k.box(x,y-.112,z,w,.092,d,char);
  const n=Math.ceil((across?w:d)/.263),s=(across?w:d)/n;
  for(let i=0;i<n;i++){
    const p=(i+.5-n/2)*s,tint=rand(i*17+x0-z0);
    k.box(x+(across?p:0),y-.034,z+(across?0:p),across?s-.009:w,.068,across?d:s-.009,
      tint<.11?oak:tint>.86?['wood',0xb4a18b]:'wood');
  }
  k.hit(x,y-.079,z,w,.158,d);
}
function rail(k,x,z,endX,endZ,y,endY=y,broken=false){
  const dx=endX-x,dz=endZ-z,dy=endY-y,L=Math.abs(dx||dz),n=Math.ceil(L/1.53);
  const p=(t,h)=>[x+dx*t,y+dy*t+h,z+dz*t];
  const section=(a,b,w,h,mat)=>k.beam(a,b,w,h,mat);
  for(let i=0;i<=n;i++){
    const t=i/n;
    k.box(...p(t,.411),.116,.872,.116,'red');
    k.box(...p(t,.11),.145,.177,.145,char);
    k.box(...p(t,.779),.161,.101,.161,'teal');
    k.pipe(p(t,.849),p(t,.914),.079,'bronze',8,.047);
    if(!i)continue;
    const a=(i-1)/n,b=t,loss=broken&&i===n;
    if(loss){
      snapped(k,p(a,.729),p(a+.58/n,.667),.118,.095,'red');
      snapped(k,p(b,.729),p(b-.168/n,.727),.118,.095,'red');
    }else section(p(a,.735),p(b,.735),.114,.091,clay);
    section(p(a,.257),p(b,.257),.082,.11,'wood');
    if(!loss&&L/n>.68){
      section(p(a,.62),p(b,.62),.051,.049,oak);
      for(const s of ends){
        const q=(a+b)*.5+s*.208/n;
        section(p(q,.308),p(q,.62),.076,.063,'red');
        section(p((a+b)*.5,.31),p(q,.606),.049,.039,'teal');
      }
    }
    const c=p((a+b)/2,.34);
    barrier(k,...c,Math.abs(dx)/n||.127,.82+Math.abs(dy/n),Math.abs(dz)/n||.127);
  }
}

// Each flight starts at the first riser. A closed stair has storage below
// its stringers. The short flight over the aisle is completely open below.
function stairs(k,x,z,toX,toZ,low,high,w,n,base){
  const dx=toX-x,dz=toZ-z,dh=(high-low)/n,run=Math.abs(dx||dz)/n;
  const p=(i,a,h)=>[x+dx*i/n+(!dx?a:0),low+i*dh+h,z+dz*i/n+(!dz?a:0)];
  const m=(i,a,h,b,t,d,mat)=>k.box(...p(i,a,h),dx?d:b,t,dx?b:d,mat);
  for(let i=0;i<n;i++){
    const top=low+dh*(i+1),bottom=base??(top-.225);
    k.hit(...p(i+.5,0,(dh+bottom-top)/2),dx?run:w,top-bottom,dx?w:run);
    m(i+.5,0,dh*.5-.044,w,.088,run-.005,i%4?'wood':oak);
    m(i+.88,0,-dh*.38,w-.05,.159,.048,char);
    // Chamfer worn into each nosing.
    const tip=(s,a,h)=>p(i+a,s*w/2,dh*(1-a)+h);
    k.face([tip(-1,.014,-.004),tip(1,.014,-.004),tip(1,-.027,-.023),tip(-1,-.027,-.023)],oak);
    if(base!=null){
      const h=top-base-.093;
      m(i+.5,0,(dh-h)*.5-.093,w-.133,h,run,char);
    }
  }
  for(const s of ends){
    const a=s*(w*.5-.072);
    k.beam(p(0,a,-.074),p(n,a,-.074),.137,.205,clay);
    rail(k,x+(dx?0:a),z+(dz?0:a),toX+(dx?0:a),toZ+(dz?0:a),low,high);
    if(base==null)continue;
    // The stringers sit on a closed apron. Door pairs are cut into the
    // taller bays to use the wedge beneath the stair for storage.
    const edge=s*(w*.5-.058),bays=Math.ceil(n/4);
    k.beam(p(0,edge,-.177),p(n,edge,-.177),.092,.104,oak);
    for(let j=0;j<bays;j++){
      const i=n*j/bays,H=low-base+dh*i-.264,L=run*n/bays;
      if(H<.22)continue;
      const place=(v,h,width,height,d,depth,m)=>{
        const u=i+(v+L/2)/run;
        k.box(...p(u,edge+s*d,base+h-low-dh*u),depth,height,width,m);
      };
      place(-L*.5,H*.5,.088,H+.17,.002,.113,'wood');
      place(0,.076,L,.151,.006,.09,'wood');
      if(H<.69)continue;
      for(const hand of ends){
        place(hand*L*.24,H*.5+.071,L*.47-.031,H-.169,.016,.047,clay);
        place(hand*L*.24,H*.5+.071,L*.47-.147,H-.3,.037,.027,'wood');
        place(hand*.102,Math.min(1.02,H*.53),.084,.134,.058,.038,'bronze');
      }
    }
  }
}

function overpass(k){
  // The aisle and the high passage use the same east door. The old
  // headpiece sits on post extensions, above the upper opening.
  boards(k,8.81,15.5,-15.12,-12.88,3.6,true);
  for(const s of ends){
    k.box(10.6,5.584,-14+s*2.05,.392,.74,.386,clay);
    k.box(10.6,5.696,-14+s*2.05,.49,.108,.479,'teal');
    k.beam([10.6,5.495,-14+s*2.05],[10.6,5.889,-14+s*1.56],.131,.182,oak);
    const z=-14+s*1.03;
    k.box(12.925,3.344,z,5.424,.236,.166,'red');
    k.box(12.925,3.242,z,5.451,.054,.186,'teal');
    k.beam([15.5,2.21,-14+s*1.36],[14.27,3.267,z],.194,.221,'wood');
    k.beam([10.57,3.291,-14+s*2.05],[10.57,3.287,z],.219,.27,clay);
    rail(k,s<0?10.29:8.81,z,15.5,z,3.6,3.6,s>0);
  }
  k.box(10.6,5.934,-14,.347,.207,4.36,'red');
  k.box(10.6,5.825,-14,.301,.096,3.921,'teal');

  stairs(k,8.81,-14,7.37,-14,3.6,4.08,2.24,3);
  boards(k,2.42,7.37,-15.12,-12.88,4.08,true);
  // A pair of cantilevers and shoulders pegged into the original posts.
  for(const z of [-15.03,-12.97]){
    k.box(4.93,3.813,z,5.23,.224,.19,'red');
    k.box(4.91,3.694,z,5.128,.072,.15,'teal');
    for(const x of [4.44,7.85]){
      const at=z< -14?-17.34:-10.66;
      k.beam([x,3.74,at],[x,3.74,z],.24,.245,'wood');
      k.beam([x,2.64,at],[x,3.654,z+(at-z)*.16],.168,.177,clay);
      k.box(x,3.859,z,.301,.226,.275,'teal');
    }
  }
  rail(k,2.52,-12.97,7.37,-12.97,4.08,4.08,true);
  rail(k,2.52,-15.03,5.23,-15.03,4.08);
  rail(k,2.52,-15.03,2.52,-12.97,4.08,4.08,true);
  // Return stair at the north wall. There is no invisible ramp under the
  // open end. The last ballusters line up with the landing and posts.
  stairs(k,9.55,-18.24,9.55,-15.12,2.44,3.6,1.56,7,1.28);
  boards(k,5.23,10.33,-19.82,-18.24,2.44);
  stairs(k,6.15,-15.12,6.15,-18.24,1.28,2.44,1.84,7,1.28);
  rail(k,5.33,-19.77,5.33,-18.24,2.44);
  rail(k,7,-18.31,8.84,-18.31,2.44);
  rail(k,5.23,-15.03,7.37,-15.03,4.08,4.08,true);
  // The last bay against the post is only shoulder wide behind the
  // stair. Continue the under-stair cabinetry into this recess.
  barrier(k,4.797,1.84,-19.03,.865,1.12,1.55);
  k.box(4.797,1.839,-19.03,.861,1.118,1.51,'wood');
  k.box(4.797,2.408,-19.03,.913,.073,1.566,oak);
  for(let row=0;row<3;row++){
    const y=1.521+row*.318;
    k.box(4.352,y,-19.03,.054,.292,1.32,clay);
    for(const dz of [-.36,.36])k.pipe([4.335,y,-19.03+dz],[4.283,y,-19.03+dz],.042,brass,8,.032);
  }
  k.box(7.78,1.803,-19.03,4.955,1.046,1.483,char);
  barrier(k,7.78,1.802,-19.03,5.1,1.044,1.58);
  for(let i=0;i<7;i++){
    const x=5.644+i*.71;
    k.box(x,1.8,-18.261,.674,.783,.077,clay);
    k.box(x,1.804,-18.217,.544,.647,.028,'wood');
    k.box(x+.145,1.93,-18.193,.063,.113,.032,'bronze');
  }
}

// The window paper has pulled back from the open joints. Split each strip
// into a ragged slope and intact islands along the surviving mullions.
function windowBay(k,x,z,x1,z1,y,seed){
  const L=Math.abs(x1-x||z1-z),n=Math.ceil(L/.245),step=L/n;
  const at=(t,h,u=0)=>[x+(x===x1?u:t),y+h,z+(z===z1?u:t)];
  const plank=(t,h,w,a,d,m)=>k.box(...at(t,h),x===x1?d:w,a,x===x1?w:d,m);
  barrier(k,...at(L*.5,1.574),x===x1?.194:L,3.148,x===x1?L:.194);
  for(let i=0;i<n;i++){
    const t=(i+.5)*step;
    plank(t,.491,step-.009,.941,.078,i%3?clay:'wood');
    plank(t-step/2,1.987,.041,2.11,.064,'wood');
    const tear=rand(i+seed)*1.36;
    for(let j=0;j<4;j++){
      const a=t+step*(j*.25-.5),b=a+step*.25;
      const edge=q=>1.15+tear+.29*rand(q*39+seed)+.23*Math.sin(q*13);
      if(tear<.94)k.face([at(a,edge(a)),at(b,edge(b)),at(b,3.003),at(a,3.003)],paper);
      if(tear>.81)k.face([at(a,1.07),at(b,1.07),at(b,edge(b)-.9),at(a,edge(a)-.9)],['plaster',0xdcbb8d]);
    }
  }
  for(const [h,a,m] of [[.14,.194,char],[.925,.135,clay],[1.05,.051,oak],[1.425,.043,'wood'],
    [2.03,.056,'wood'],[2.65,.052,'wood'],[3.006,.183,clay]])plank(L/2,h,L,a,a>.1?.166:.086,m);
  for(let i=0;i<n;i+=4)plank(i*step,1.56,.099,2.99,.108,clay);
}

function libraryFrame(k){
  // The ragged west gable opens up around the maple, including the loft
  // and the lower beams. The north end is open under a surviving corner.
  canopy(k,19.61,-18.91,7.36,5.24,6.49,2.33,false,4);
  const south=-12.98,mid=-18.67,north=-24.58;
  for(const x of [15.52,20.99,23.89]){
    for(const z of [south,mid,north]){
      if(x<16&&z===north)continue;
      if(x===20.99&&z===mid)continue;
      post(k,x,0,z,6.98,.183);
      k.box(x,6.844,z,.497,.206,.499,'teal');
      for(const d of ends){
        k.beam([x,6.52,z],[x+d*.697,7.062,z],.129,.171,'wood');
        k.box(x+d*.337,7.05,z,.969,.15,.22,clay);
      }
    }
  }
  post(k,15.52,0,-15.34,6.82,.174);
  for(const z of [south,mid,north]){
    const left=z===north?17.63:15.12;
    k.box((left+24.26)/2,6.775,z,24.26-left,.251,.254,'red');
    k.box((left+24.26)/2,6.96,z,24.26-left,.111,.288,'teal');
  }
  for(const x of [15.52,21,23.89]){
    const end=x<16?mid:north;
    k.box(x,6.898,(south+end)*.5,.226,.248,south-end,'wood');
    k.box(x,7.26,mid,.211,1.11,.219,clay);
    if(x>16){
      k.beam([x,7.118,south],[x,9.425,-18.91],.158,.2,'wood');
      k.beam([x,7.118,north],[x,9.425,-18.91],.158,.2,'wood');
      k.box(x,8.171,-18.91,.255,2.565,.252,'red');
    }
  }
  for(const y of [0,3.6]){
    windowBay(k,23.89,north,23.89,mid,y,9+y);
    windowBay(k,23.89,mid,23.89,south,y,42+y);
    windowBay(k,21,north,23.89,north,y,51+y);
    windowBay(k,15.52,mid,15.52,-15.34,y,62+y);
  }
  windowBay(k,15.52,south,20.99,south,3.6,71);
  windowBay(k,20.99,south,23.89,south,3.6,83);
  // The timber archive floor is cut back for the stair well and tree.
  boards(k,15.5,23.9,-15,-12.96,3.6);
  boards(k,18.53,21.19,-22.56,-15,3.6);
  boards(k,18.53,23.9,-24.64,-22.56,3.6);
  boards(k,15.5,18.53,-18.86,-15,3.6);
  for(const z of [-13.04,-15.075,-18.74,-22.63,-24.52]){
    const x=z< -21?18.53:15.48,end=z< -22||z> -15.1?23.92:21.165;
    k.box((x+end)/2,3.33,z,end-x,.24,.232,'wood');
    k.box((x+end)/2,3.217,z,end-x,.087,.161,'teal');
  }
  for(const x of [18.62,21.079]){
    k.box(x,3.28,-18.875,.193,.325,11.412,clay);
    for(const z of [-18.74,-22.63]){
      post(k,x,0,z,3.157,.144);
      for(const d of ends)k.beam([x,2.615,z],[x,3.18,z+d*.686],.139,.156,'wood');
    }
  }
  stairs(k,22.42,-15,22.42,-22.56,0,3.6,2.36,21,0);
  rail(k,18.64,-24.49,18.64,-18.81,3.6,3.6,true);
  rail(k,18.64,-24.49,21,-24.49,3.6);
  rail(k,15.59,-18.76,18.64,-18.76,3.6,3.6,true);
  rail(k,21.11,-22.55,21.11,-15.06,3.6);
  rail(k,21.11,-15.06,23.83,-15.06,3.6,3.6,true);
  snapped(k,[15.53,6.746,mid],[15.51,5.782,-20.798],.22,.239,clay);
  snapped(k,[18.76,3.365,-21.74],[17.87,3.165,-21.786],.14,.157,'wood');
  scree(k,16.14,-19.6,1.46,1.15,.138,33);
}

// Chestnut cases with a racked frame. The lean is transferred through the
// mortises, so bindings and spindle ends stay seated in the pigeonholes.
function archive(k,x,y,z,facing,lean,seed){
  const w=2.31,h=2.46,rows=5;
  const at=(u,v,d)=>[x+facing*d,y+v,z+u+v*lean];
  const slab=(u,v,d,width,height,depth,m)=>k.box(...at(u,v,d),depth,height,width,m);
  const bind=[clay,'teal',['plaster',0x976145],char,['plaster',0xc59b6c]];
  barrier(k,x,y+h/2,z+h*lean/2,.61,h,w+Math.abs(lean*h));
  for(let i=0;i<12;i++){
    const u=((i+.5)/12-.5)*w;
    k.beam(at(u,0,-.217),at(u,h,-.217),.062,w/12-.006,char);
  }
  for(const side of ends){
    k.beam(at(side*w*.5,0,0),at(side*w*.5,h,.0),.516,.09,clay);
    k.beam(at(side*w*.5,0,.245),at(side*w*.5,h,.245),.062,.102,'wood');
    slab(side*.99,.079,0,.214,.158,.515,'wood');
  }
  slab(0,2.484,0,w+.294,.094,.631,clay);
  slab(0,2.42,.007,w+.177,.051,.582,oak);
  for(let i=0;i<rows;i++){
    const base=.24+i*.442;
    slab(0,base-.034,0,w,.066,.525,'wood');
    for(const s of ends)k.beam(at(s*.39,base,0),at(s*.39,base+.393,0),.453,.041,clay);
    for(let j=-1;j<=1;j++){
      const u=j*.754,id=i*53+seed+j*11;
      if(rand(id)>.84)continue;
      if(rand(id+2)<.55){
        const n=3+Math.floor(2.89*rand(id+8));
        for(let l=0;l<n;l++){
          const col=(l%3-1)*.177+(l>2?.087:0),v=base+.086+Math.floor(l/3)*.149;
          const core=at(u+col,v,-.18),q=.216+.055*rand(id+l*14);
          k.pipe(core,at(u+col,v,q),.086,l%3===0?paper:bind[(i+l)%5],8);
          k.pipe(at(u+col,v,q),at(u+col,v,q+.011),.076,paper,8);
          k.pipe(at(u+col,v,q+.007),at(u+col,v,q+.056),.025,l%2?brass:'wood',6);
        }
      }else{
        const count=1+Math.floor(4*rand(id+12));
        for(let b=0;b<count;b++){
          const v=base+.042+b*.085,d=.028+.066*rand(id-b),r=.552+.084*rand(id+b);
          const q=u+.093*(rand(id+b*3)-.5);
          slab(q,v,d,r,.081,.376,bind[(i+seed+b)%5]);
          slab(q,v,d+.189,r-.021,.049,.009,paper);
          for(const s of ends)slab(q+s*.171,v,d+.194,.016,.084,.016,char);
          if(b===count-1)slab(q-.15,v+.042,d,.107,.004,.197,paper);
        }
      }
    }
  }
}

function folios(k,x,y,z,seed){
  for(let i=1;i<=27;i++){
    const u=x+(rand(i+seed)-.5)*1.31,v=z+(rand(17*i-seed)-.5)*1.98;
    const t=i*2.64,dx=Math.sin(t),dz=Math.cos(t);
    const point=(a,b)=>[u+dx*a+dz*b,y+.006+i*.0015+.711*b*b,v+dz*a-dx*b];
    for(const s of ends)k.face([point(-.142,0),point(-.142,s*.096),point(.142,s*.096),point(.142,0)],
      i%4===0?['plaster',0xdeb076]:paper);
    if(i%9===0)k.pipe(point(-.226,0),point(.226,.026),.043,'wood',9);
  }
}

function scrolls(k,root){
  // One continuous silk damask, worn through below the last tied stave.
  // Only the free lengths flex. No shadow casters or collision on cloth.
  const cloth=document.createElement('canvas');
  cloth.width=256;cloth.height=768;
  const c=cloth.getContext('2d');
  c.fillStyle='#97432b';c.fillRect(0,0,256,768);
  for(let i=0;i<36000;i++){
    c.fillStyle=i%2?'#ffe19a25':'#3b14112a';
    c.fillRect(256*rand(i),768*rand(i*71),1,rand(i+2)*18);
  }
  c.strokeStyle='#dfad66';c.lineWidth=3;
  for(const d of [9,18,29])c.strokeRect(d,d,256-d*2,768-d*2);
  for(let i=0;i<3;i++){
    c.save();c.translate(128,170+219*i);
    for(let j=0;j<4;j++){
      c.rotate(Math.PI/2);
      c.beginPath();c.moveTo(-75,-75);c.lineTo(75,-75);c.lineTo(75,-45);
      c.lineTo(16,-45);c.lineTo(16,-15);c.lineTo(46,-15);c.lineTo(46,-30);c.stroke();
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(cloth);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:1,vertexColors:true});
  const time={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.archivalWind=time;
    shader.vertexShader='uniform float archivalWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float r=1.-uv.y;
      float pulse=.64+.36*sin(archivalWind*.94);
      transformed.x+=.038*r*r*sin(archivalWind*2.17+position.z*1.8)*pulse;
      transformed.z+=r*r*(.1+.127*sin(archivalWind*1.6+position.x*3.-r*4.))*pulse;
    `);
  };
  const points=[],uv=[],index=[],colors=[];
  k.box(21.23,6.78,-22.68,.71,.103,.131,clay);
  for(const [x,y,z,w,h,s] of [[17.26,6.67,-18.53,.697,2.26,1],[16.41,6.67,-18.53,.698,1.72,2],
    [17.55,3.198,-13.025,.619,1.04,3],[18.31,3.198,-13.025,.509,.688,4],
    [21.28,6.52,-22.68,.57,2.03,5]]){
    k.pipe([x-w*.618,y,z],[x+w*.618,y,z],.037,oak,8);
    for(const d of ends)k.pipe([x+w*.41*d,y,z],[x+w*.41*d,y+.264,z],.012,'bronze',5);
    const start=points.length/3,n=16,m=18;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const t=j/m,u=i/n,v=t*(1-t**5*(rand(i+s*4)*.133+.061*Math.sin(7*u)));
      points.push(x+(u-.5)*w,y-v*h,z+.032*Math.sin(u*17+t*1.7)+.053*v*v);
      uv.push(u,1-v*.93);
      const tone=.46+.53*rand(s)+.093*rand(i*j+s);
      colors.push(tone,tone*.96,tone*.89);
      if(i&&j){
        const a=start+i*(m+1)+j;
        if(t<.61||rand(a)>.092)index.push(a-m-2,a-m-1,a,a-m-2,a,a-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.name='ruins-archive-damask';mesh.receiveShadow=true;root.add(mesh);
  return t=>{time.value=t;};
}

export function buildLibrary(k,root){
  overpass(k);
  libraryFrame(k);
  archive(k,16.08,0,-17.08,1,.064,8);
  archive(k,18.42,0,-16.75,1,-.112,17);
  archive(k,20.92,0,-20.72,-1,.044,39);
  archive(k,16.06,3.6,-16.92,1,-.052,11);
  archive(k,18.54,3.6,-16.83,1,.051,62);
  folios(k,17.87,3.6,-16.42,73);
  folios(k,18.98,0,-16.88,24);
  return scrolls(k,root);
}
