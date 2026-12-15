import * as THREE from 'three';
import {deckY} from './transport_refit_layout.js';

// Civil maritime rescue aircraft. Coordinates are metres relative to the
// rotor mast, with the nose along local +Z. Bake the whole parked airframe
// into the ship's static material batches, including the curved glazing.
const yaw=.431, cs=Math.cos(yaw),sn=Math.sin(yaw), tau=2*Math.PI;
const orange=0xff591c, red=0xc93811, white=0xf7f3db, blue=0x124963;
const seam=0x414d4d, charcoal=0x202727, metal=0x889493, silver=0xcfcec5;
const rubber=0x171d20, gold=0xf1af31, sea=0x56dac0;
const air=(x,y,z)=>[cs*x+sn*z,deckY+y,-60+cs*z-sn*x];
const V=([x,y,z])=>new THREE.Vector3(x,y,z);
const turn=new THREE.Matrix4().makeRotationY(yaw).setPosition(0,deckY,-60);

// Cross-sections give half-width, forward overhang and afterbody runout
// at each waterline. All window surrounds follow this same loft.
const stations=[
  [.57,.04,.12,.13],[.62,.61,1.03,.72],[.71,.9,1.45,1.03],
  [.87,1.13,1.88,1.35],[1.02,1.225,2.08,1.53],[1.11,1.259,2.17,1.63],
  [1.27,1.302,2.285,1.81],[1.33,1.314,2.316,1.89],[1.51,1.343,2.358,2.11],
  [1.7,1.358,2.337,2.31],[1.87,1.371,2.271,2.46],[2.06,1.383,2.129,2.63],
  [2.28,1.388,1.92,2.75],[2.58,1.374,1.596,2.8],[2.82,1.34,1.29,2.75],
  [3.05,1.283,.967,2.6],[3.19,1.188,.757,2.42],[3.26,1.092,.641,2.3],
  [3.35,.82,.456,2.03],[3.405,.265,.17,1.49],[3.414,.006,.02,.02]
];
function section(y) {
  let i=1;
  while(i<stations.length-1 && y>stations[i][0])i++;
  const a=stations[i-1],b=stations[i],t=(y-a[0])/(b[0]-a[0]);
  return a.map((v,k)=>v+(b[k]-v)*t);
}
function nose(s,y,a,d=0) {
  const [,w,r]=section(y);
  return [s*(w+d)*Math.sin(a),y,2+(r+d)*Math.cos(a)];
}
function flank(s,y,z,d=0) {
  const [,w,,r]=section(y);
  const c=Math.max(0,(-1.38-z)/r);
  return [s*(w*Math.sqrt(Math.max(0,1-c*c))+d),y,z];
}

// Generate a continuous surface from two parameter axes. The underlying
// metal paint uses metre-scale UVs so salt marks don't stretch on fairings.
function patch(nx,ny,at,reverse=false) {
  const p=[],indices=[],uv=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const [x,y,z]=at(i/nx,j/ny,i,j);
    p.push(x,y,z);uv.push(x*.54+z*.69,y*.72+z*.12-x*.09);
    if(i<nx&&j<ny){
      const a=j*(nx+1)+i,b=a+nx+1;
      if(reverse)indices.push(a,b,a+1,a+1,b,b+1);
      else indices.push(a,a+1,b,a+1,b+1,b);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export function buildSAR(kit,radar) {
  const put=(g,c,k='steel')=>kit.add(g,c,k,turn);
  const box=(x,y,z,w,h,l,c,k='steel',angle=0)=>put(new THREE.BoxGeometry(w,h,l)
    .rotateY(angle).translate(x,y,z),c,k);
  const rod=(a,b,r,c,n=6,k='steel')=>kit.pipe(air(...a),air(...b),r,c,k,n);
  const oval=(x,y,z,w,h,l,c,n=14,k='steel')=>put(new THREE.SphereGeometry(1,n,Math.ceil(n*.57))
    .scale(w,h,l).translate(x,y,z),c,k);
  const path=(points,r,c,n=5,k='steel')=>{
    const curve=new THREE.CatmullRomCurve3(points.map(V));
    put(new THREE.TubeGeometry(curve,n,r,5,false),c,k);
  };
  const wheel=(x,y,z,r,t,c,n=22,k='steel')=>put(new THREE.TorusGeometry(r,t,7,n)
    .rotateY(Math.PI/2).translate(x,y,z),c,k);
  const perimeter=(s,y,u,d=0)=>{
    if(u<1)return nose(s,y,u*Math.PI*.5,d);
    if(u<2)return flank(s,y,2-3.38*(u-1),d);
    const [,w,,r]=section(y),a=(u-2)*Math.PI*.5;
    return [s*(w+d)*Math.cos(a),y,-1.38-(r+d)*Math.sin(a)];
  };
  const sections=[[0,4,blue],[4,5,white],[5,6,orange],[6,7,white],[7,16,orange],[16,20,white]];
  for(const s of [-1,1]){
    for(const [start,end,c] of sections)put(patch(30,end-start,
      (u,v,i,j)=>perimeter(s,stations[j+start][0],u*3),s<0),c);
    for(const [a,b,c] of [[1.45,1.49,blue],[1.49,1.74,white],[1.74,1.77,blue]])
      put(patch(13,2,(u,v)=>perimeter(s,a+v*(b-a),.99+u*1.86,.01),s<0),c);
    // Compound cockpit windscreen, molded black seals and inset glass.
    // Narrow the edge rows to round the corners without flat floating panes.
    function windowPane(at,n,m,rx=.075,ry=.09){
      for(const seal of [true,false]){
        put(patch(n,m,(u,v,i,j)=>{
          const t=j===0?0:j===m?1:ry+(j-1)/(m-2)*(1-2*ry);
          const a=(j===0||j===m)?rx:0;
          const b=seal?0:.04;
          return at(b+(1-2*b)*(a+(1-2*a)*u),b+(1-2*b)*t,seal?.023:.044);
        },s<0),seal?rubber:0x17374a,seal?'trim':'glass');
      }
    }
    windowPane((u,v,d)=>nose(s,1.835+.17*u+v*(1.35-.183*u),.014+(.93-.02*v)*u,d),10,9,.044,.066);
    windowPane((u,v,d)=>nose(s,2.01+v*1.15,.969-.02*v+.576*u,d),6,8);
    windowPane((u,v,d)=>nose(s,.972+.13*u+v*(.61-.04*u),.12+u*.805,d),8,7);
    windowPane((u,v,d)=>nose(s,1.40+.13*u+v*(.57-.03*u),1.09+u*.439,d),4,5);
    const wp=(u,v)=>nose(s,1.835+.17*u+v*(1.35-.183*u),.014+(.93-.02*v)*u,.073);
    path([wp(.86,.041),wp(.64,.15),wp(.38,.27)],.013,metal,6);
    path([wp(.18,.16),wp(.36,.266),wp(.54,.39)],.018,charcoal,5,'trim');
    // Cockpit door, sliding cabin door and recessed lock rails.
    for(const [aft,fore] of [[.85,1.98],[-1.37,.785]]){
      for(const z of [aft,fore]){
        path([.91,1.33,2.25,2.84,3.17].map(y=>flank(s,y,z,.013)),.011,seam,10);
      }
      for(const y of [.92,3.164])rod(flank(s,y,aft,.014),flank(s,y,fore,.014),.011,seam);
      const x=s*1.392;
      box(x,1.83,aft+.205,.052,.078,.221,charcoal,'trim');
      rod([x+s*.04,1.846,aft+.122],[x+s*.04,1.846,aft+.292],.019,silver);
      for(const y of [1.29,2.7]){
        const [xx]=flank(s,y,fore,.009);
        box(xx,y,fore,.045,.117,.074,metal);
      }
    }
    for(const [a,b,lo] of [[1.96,.89,2.015],[.66,-.211,2.015],[-.31,-1.22,2.015],[-1.55,-2.29,2.08]])
      windowPane((u,v,d)=>flank(s,lo+v*(3.035-lo),a+(b-a)*u,d),4,7,.12,.13);
    for(const [h,z,l] of [[1.895,-1.51,2.2],[3.13,-.89,2.94]]){
      box(s*1.383,h,z,.063,.045,l,metal);
      box(s*1.412,h,z,.022,.021,l-.066,charcoal);
    }
    // A narrow perforated step, ruby cabin markers and lower sponsons.
    oval(s*1.207,.933,-1.03,.356,.343,1.424,orange);
    oval(s*1.204,.803,-1.025,.34,.249,1.28,blue);
    box(s*1.36,.582,1.09,.323,.055,1.31,metal);
    for(let j=0;j<12;j++)box(s*1.36,.615,.524+j*.104,.261,.016,.036,charcoal,'trim');
    for(const z of [.61,1.58]){
      rod([s*.84,.747,z],[s*1.36,.566,z],.041,metal);
      rod([s*.84,.747,z],[s*1.029,.678,z],.063,seam);
    }
    for(const z of [-.94,-.49,.06,.52,1.042,1.63]){
      const p=flank(s,1.38,z,.009);
      rod(p,[p[0]+s*.022,p[1],z],.017,silver);
    }
    // Paint on the skin, following its curvature. Reading direction switches
    // on the opposite side of the aircraft. Keep the hatch seams unobscured.
    const stencil=(z,strokes)=>{
      for(const [x,y,w,h] of strokes){
        put(patch(1,2,(u,v)=>flank(s,1.714-.04*(y+v*h),z-s*.04*(x+u*w),.02),s<0),blue);
      }
    };
    stencil(1.43+s*.14,[
      [0,0,3,1],[2,1,1,1],[0,2,3,1],[0,3,1,1],[0,4,3,1],
      [4,0,3,1],[6,1,1,1],[5,2,1,3]
    ]);
    stencil(-.24+s*.43,[
      [0,0,6,1],[0,1,1,1],[0,2,6,1],[5,3,1,1],[0,4,6,1],
      [8,0,6,1],[8,1,1,4],[13,1,1,4],[9,2,4,1],
      [16,0,1,5],[17,0,4,1],[21,1,1,1],[17,2,4,1],[20,3,1,1],[21,4,1,1]
    ]);
    // Ring-shaped rescue badge on the aft fairing, relief latch and
    // access markings around the fuel cap just forward of the tail.
    const emblem=(u,v,a,b)=>{
      const r=.23+.105*v;
      return flank(s,2.54+r*Math.sin(a+u*b),-2.924+r*Math.cos(a+u*b),.037);
    };
    put(patch(32,3,(u,v)=>emblem(u,v,0,tau),s>0),white);
    for(let j=0;j<4;j++)
      put(patch(3,2,(u,v)=>emblem(u,v,j*tau/4-.194,.388).map((q,i)=>i===0?q+s*.014:q),s>0),blue);
    const cap=flank(s,2.121,-2.511);
    rod(cap,[cap[0]+s*.053,cap[1],cap[2]],.124,seam,16);
    rod([cap[0]+s*.053,cap[1],cap[2]],[cap[0]+s*.061,cap[1],cap[2]],.085,silver,16);
    box(cap[0]+s*.067,cap[1],cap[2],.019,.03,.091,blue);
    for(const z of [-1.339,.741,.909,1.92]){
      for(const y of [1.008,1.394,1.868,2.123,2.609,2.977,3.076]){
        const p=flank(s,y,z,.011);
        rod(p,[p[0]+s*.011,y,z],.012,silver,5);
      }
    }
  }
  // Chin sensor blister, twin landing lenses and brow-mounted aerials.
  oval(0,.87,3.861,.315,.309,.333,white);
  oval(0,.834,4.096,.189,.165,.124,charcoal,12,'trim');
  oval(0,.837,4.18,.119,.102,.052,0x2b5a68,12,'glass');
  for(const s of [-1,1]){
    const pt=nose(s,1.773,.614,.029);
    oval(...pt,.128,.084,.113,charcoal,10);
    oval(pt[0]+s*.046,pt[1],pt[2]+.062,.096,.06,.08,0xf8ecc1,10,'glass');
    rod([s*.49,3.32,1.97],[s*.49,3.68,1.761],.019,metal);
  }

  // Paired tapered turboshaft cowls, slatted intakes, warm exhaust rings.
  for(const s of [-1,1]){
    const x=.708*s;
    oval(x,3.297,-.8,.602,.564,2.214,white,20);
    oval(x,3.462,.903,.457,.305,.425,blue,16);
    oval(x,3.518,1.128,.388,.21,.261,rubber,14,'trim');
    for(let i=-2;i<=2;i++){
      const p=x+i*.122;
      rod([p,3.36,1.325-.015*i*i],[p,3.658-.012*i*i,1.365-.015*i*i],.014,metal);
    }
    for(let i=0;i<9;i++){
      const z=-1.43+i*.145;
      box(s*(1.301-.012*((i-4)/2)**2),3.43,z,.06,.243,.075,charcoal,'trim');
    }
    const a=[x,3.377,-2.2],b=[1.028*s,3.623,-2.943];
    rod(a,b,.32,0x877563,18);
    rod([s*.944,3.551,-2.74],b,.351,seam,18);
    rod(b,[1.052*s,3.639,-2.991],.299,rubber,18,'trim');
    for(const z of [-1.71,.34])box(s*1.22,3.309,z,.117,.167,.052,red);
  }

  // Starboard winch. The line is stowed with its hook folded beneath.
  for(const z of [.52,1.01])rod([1.02,3.08,z],[1.737,3.222,z],.058,seam);
  rod([1.648,3.256,.35],[1.648,3.256,1.15],.173,orange,12);
  rod([1.648,3.256,1.011],[1.648,3.256,1.19],.19,white,12);
  rod([1.648,3.256,.626],[1.648,2.923,.626],.029,rubber);
  box(1.648,2.953,.626,.14,.118,.094,gold);
  path([[1.648,2.931,.626],[1.648,2.818,.626],[1.648,2.805,.73],[1.648,2.866,.763]],.022,silver,8);

  // Tapered boom and circular ducted tail rotor. The shroud is hollow,
  // allowing the blades and pitch hub to be seen from either walkway.
  const boom=[[-2.38,2.388,.86,.846],[-3.728,2.595,.549,.576],[-4.18,2.66,.501,.515],
    [-4.41,2.69,.492,.501],[-5.87,2.874,.386,.42],[-6.119,2.903,.369,.399],[-7.099,3.033,.272,.33]];
  for(let i=0;i<boom.length-1;i++){
    put(patch(18,1,(u,v)=>{
      const [z,y,w,h]=boom[i+v];
      return [Math.sin(tau*u)*w,y+Math.cos(tau*u)*h,z];
    }),[orange,orange,blue,white,blue,orange][i]);
  }
  const ty=3.248,tz=-7.961;
  wheel(0,ty,tz,.879,.173,orange,36);
  for(const s of [-1,1]){
    wheel(.138*s,ty,tz,.831,.042,white,32);
    wheel(.127*s,ty,tz,.764,.046,charcoal,32);
  }
  rod([-.201,ty,tz],[.201,ty,tz],.163,seam,14);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    put(new THREE.BoxGeometry(.061,.654,.1).rotateY(.4).translate(0,.424,0)
      .rotateX(a).translate(0,ty,tz),0x303a3b,'trim');
  }
  const fin=(points,x,width,c)=>{
    const shape=new THREE.Shape(points.map(([z,y])=>new THREE.Vector2(-z,y)));
    put(new THREE.ExtrudeGeometry(shape,{depth:width,bevelSegments:1,bevelSize:.025,bevelThickness:.025})
      .rotateY(Math.PI/2).translate(x-width/2,0,0),c);
  };
  fin([[-7.17,3.69],[-7.913,4.75],[-8.92,4.75],[-8.591,3.893],[-7.99,4.116]],0,.261,orange);
  fin([[-7.913,4.75],[-8.143,5.079],[-9.039,5.079],[-8.92,4.75]],0,.246,white);
  fin([[-7.52,2.449],[-7.95,1.81],[-8.36,1.81],[-8.282,2.509]],0,.164,blue);
  rod([0,4.99,-8.677],[0,5.127,-8.677],.099,seam);
  rod([0,5.127,-8.677],[0,5.217,-8.677],.072,0xff3812,10,'glow');
  for(const s of [-1,1]){
    box(1.148*s,2.895,-5.799,2.391,.124,.712,white,'steel',.092*s);
    fin([[-5.592,2.785],[-5.861,3.303],[-6.387,3.303],[-6.24,2.785]],2.32*s,.078,orange);
    oval(2.397*s,2.96,-5.71,.082,.065,.065,s>0?sea:0xd23e26,8,'glass');
  }
  // Five parked blades with separate pitch links, narrow worn leading
  // edges and upturned high visibility tips. No spinning collision volume.
  oval(0,3.446,0,.768,.482,1.32,blue);
  for(const [y,h,r,c] of [[3.56,.34,.482,seam],[3.9,.17,.281,metal],[4.07,.152,.411,seam],
    [4.22,.196,.214,silver],[4.414,.169,.388,metal],[4.582,.079,.182,charcoal]])
    rod([0,y,0],[0,y+h,0],r,c,16);
  for(let i=0;i<5;i++){
    const a=.32+tau*i/5;
    const point=(r,y,w=0)=>[r*Math.sin(a)+w*Math.cos(a),y,r*Math.cos(a)-w*Math.sin(a)];
    rod(point(.24,4.482),point(1.215,4.482),.114,metal,8);
    rod(point(.342,4.127),point(.789,4.448,.189),.035,silver);
    rod(point(.519,4.41),point(.519,4.643),.092,seam,8);
    rod(point(.789,4.448),point(.789,4.448,.189),.046,metal,6);
    const strip=(a0,a1,w0,y0,y1,c,offset=0)=>{
      const br=new THREE.BoxGeometry(w0,.067,Math.hypot(a1-a0,y1-y0));
      br.rotateX(-Math.atan2(y1-y0,a1-a0)).translate(offset,(y0+y1)/2,(a0+a1)/2).rotateY(a);
      put(br,c,'trim');
    };
    strip(.872,1.621,.279,4.479,4.454,charcoal);
    strip(1.621,6.872,.349,4.454,4.23,0x374144);
    strip(1.621,6.872,.035,4.454,4.23,metal,.191);
    strip(6.872,7.024,.38,4.23,4.26,white);
    strip(7.024,7.45,.38,4.26,4.34,orange);
  }

  // Shock struts, axle braces, rubber tyres and clipped-on wheel chocks.
  for(const s of [-1,1]){
    for(const noseGear of [true,false]){
      const x=s*(noseGear?.154:1.465), z=noseGear?2.781:-1.19;
      const r=noseGear?.269:.357,t=noseGear?.074:.1;
      const outer=x+s*(t+.003);
      rod([x*.72,.94,z-.29],[x,r,z],.073,metal,9);
      rod([x*.72,.94,z-.29],[x*.83,.7,z-.178],.101,seam,9);
      rod([x*.6,.66,z+.313],[x,r,z],.052,silver);
      wheel(x,r,z,r-t,t,rubber,22,'trim');
      rod([x-s*t,r,z],[outer,r,z],(r-t)*.93,seam,16);
      rod([outer,r,z],[outer+s*.017,r,z],(r-t)*.78,silver,14);
      rod([outer,r,z],[outer+s*.036,r,z],.071,charcoal,10);
      for(let i=0;i<6;i++){
        const a=i*tau/6;
        const y=r+.115*Math.sin(a),w=z+.115*Math.cos(a);
        rod([outer,y,w],[outer+s*.026,y,w],.019,seam,5);
      }
      for(const f of [-1,1])box(x,.075,z+f*(r-.021),t*2+.094,.15,.15,gold);
    }
  }

  // Approximate only the occupied volume. Forked access under the boom
  // remains open where it clears a standing actor, including in the navmesh.
  for(const [z0,z1,w,bottom,h,c] of [
    [-4,-3.1,.721,1.37,3.25,orange],[-3.1,-2.19,1.135,.685,3.39,orange],
    [-2.19,-1.23,1.413,0,3.62,orange],[-1.23,-.24,1.397,0,3.75,orange],
    [-.24,.72,1.346,0,3.76,orange],[.72,1.68,1.363,0,3.519,orange],
    [1.68,2.63,1.335,0,3.27,orange],[2.63,3.51,1.121,.577,2.916,blue],
    [3.51,4.209,.778,.741,2.41,blue],[-8.46,-7.81,.227,1.81,4.82,orange]
  ]){
    const center=(z0+z1)/2;
    const [mx,,mz]=air(0,0,center);
    const half=w/cs+.052, depth=.5*(z1-z0)*cs+.095;
    kit.collide(mx-half,mx+half,deckY+bottom,deckY+h,mz-depth,mz+depth,false,c);
  }
  radar.push({x:-.59,z:-61.03,hx:1.55,hz:1.94,kind:'crate'},
    {x:.866,z:-58.011,hx:1.51,hz:1.9,kind:'crate'});
  pad(kit);

  // Glass stays opaque to avoid sorting issues against the wet deck.
  kit.shade=(m,k)=>{
    if(k==='glass'){
      m.normalMap=null;m.roughness=.126;m.metalness=.55;m.envMapIntensity=1.14;
    } else if(k==='trim'){
      m.normalScale.setScalar(.079);m.roughness=.58;
    } else if(k==='paint'){
      m.roughness=.57;m.normalScale.setScalar(.17);
      m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;
    } else if(k==='steel'){
      m.roughness=.338;m.metalness=.216;m.normalScale.setScalar(.113);
    }
  };
  let beacon;
  return t=>{
    beacon??=kit.group.children.find(o=>o.name.endsWith('-glow'))?.material;
    if(beacon)beacon.color.setScalar(.44+Math.pow(Math.max(0,Math.sin(t*4.872)),20)*2.72);
  };
}

function pad(k){
  const y=deckY+.005;
  const bar=(x,z,w,d,c)=>k.box(x,y,z-60,w,.005,d,c,false,'paint');
  for(const s of [-1,1])bar(s*1.624,0,.515,5.47,white);
  bar(0,0,2.74,.51,white);
  for(const [r,w,c,n] of [[6.841,.251,white,112],[8.848,.124,gold,128]]){
    const g=new THREE.RingGeometry(r-w/2,r+w/2,n).rotateX(-Math.PI/2).translate(0,y,-60);
    k.add(g,c,'paint');
  }
  for(let i=0;i<24;i++){
    const a=tau*i/24,u=Math.sin(a),v=Math.cos(a);
    const dash=(r,w,h,c)=>k.add(new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2)
      .rotateY(a).translate(r*u,y,-60+r*v),c,'paint');
    dash(7.322,i%6===0?.39:.123,i%6===0?.69:.468,white);
    dash(8.483,.92,.068,gold);
    if(i%2===0){
      const x=9.264*u,z=-60+9.264*v;
      k.pipe([x,deckY,z],[x,y+.058,z],.203,seam,'steel',12);
      k.pipe([x,y+.058,z],[x,y+.085,z],.159,silver,'steel',12);
      k.pipe([x,y+.085,z],[x,y+.112,z],.104,sea,'glass',12);
    }
  }
}
