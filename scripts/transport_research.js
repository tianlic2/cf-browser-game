import * as THREE from 'three';
import {deckY} from './transport_refit_layout.js';

// A deep-ocean survey launch, seen head-on from the centre service lane.
// All dimensions and the matching solid brushes are in ship coordinates.
const Y=deckY, Z=61, CY=4.36;
const ochre=0xe7a737, amber=0xffc455, oxide=0x9a5924, trim=0x394b56,
  zinc=0x929b99, rope=0x282f33, rubber=0x17232b, pearl=0xf5f4df,
  enamel=0xe85c21, blue=0x22465b, chrome=0xbfc9c4;
const pair=[-1,1], turn=2*Math.PI;
const point=a=>new THREE.Vector3(...a);

function details(kit) {
  const {add,box,pipe}=kit;
  function beam(a,b,w,d,color){
    const v=point(b).sub(point(a));
    const g=new THREE.BoxGeometry(w,v.length(),d);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    add(g.translate(...point(a).lerp(point(b),.5).toArray()),color);
  }
  function hose(path,r,color=rope,n=11){
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(point)),n,r,6,false),color);
  }
  function ring(x,y,z,r,gauge,color,axis='z',n=24){
    const g=new THREE.TorusGeometry(r,gauge,5,n);
    if(axis==='y')g.rotateX(Math.PI/2);
    if(axis==='x')g.rotateY(Math.PI/2);
    add(g.translate(x,y,z),color);
  }
  // Surface of revolution along the pressure hull. A separate strip for
  // each finish keeps metal rings sharp and the faired caps smooth.
  function shell(x,y,stations,color,finish='steel',n=32){
    const profile=stations.map(([z,r])=>new THREE.Vector2(r,z));
    const g=new THREE.LatheGeometry(profile,n).rotateX(Math.PI/2);
    add(g.translate(x,y,0),color,finish);
  }
  function pin(x,y,z,r,length,color,sides=10){
    pipe([x-length/2,y,z],[x+length/2,y,z],r,color,'steel',sides);
  }
  return {...kit,beam,hose,ring,shell,pin};
}

function gantry(k,radar){
  const {box,pipe,beam,collide,pin}=k;
  for(const s of pair){
    const x=s*6.6;
    for(const f of pair){
      const z=Z+f*3.65;
      // Hinged foot with an inset bronze bush and a bolted sole plate.
      box(x,Y+.112,z,1.61,.224,1.84,trim);
      box(x,.398,z,1.33,.31,1.52,zinc);
      for(const t of pair){
        box(x+.49*t,.837,z,.175,.873,1.18,ochre);
        pin(x+.49*t,1.25,z,.59,.175,ochre,16);
        pin(x+.61*t,1.25,z,.335,.119,oxide,16);
        pin(x+.68*t,1.25,z,.24,.064,chrome,12);
        for(const d of pair)pipe([x+.67*t,.248,z+.756*d],[x+.67*t,.302,z+.756*d],.069,zinc,'steel',6);
      }
      collide(x-.721,x+.721,Y,1.69,z-.81,z+.81,false,ochre);
      radar.push({x,z,hx:.76,hz:.89,kind:'container'});
      // The two sloping legs meet at a shared trunnion. Keep their open
      // centre accessible on foot rather than filling in the whole triangle.
      const low=[x,1.25,z],high=[x,10.24,Z+f*.16];
      beam(low,high,.67,.58,ochre);
      for(const sign of pair){
        const dz=sign*.313,dy=f*sign*.122;
        beam([x,low[1]+dy,z+dz],[x,high[1]+dy,high[2]+dz],.783,.062,amber);
        for(const t of [.096,.45,.81]){
          const yy=1.25+t*8.99,zz=z-t*3.49*f;
          beam([x+sign*.346,yy-.053,zz+f*.02],[x+sign*.346,yy+.053,zz-f*.02],.046,.615,oxide);
        }
      }
      for(let i=0;i<5;i++){
        const a=1.25+8.99*i/5,b=a+8.99/5;
        const za=z-f*3.49*i/5,zb=za-f*3.49/5;
        collide(x-.35,x+.35,a,b,Math.min(za,zb)-.285,Math.max(za,zb)+.285,false,ochre);
      }
      const heel=[x+s*.45,1.15,z-f*.38],end=[x+s*.45,6.02,z-f*2.04];
      pipe(heel,end,.106,chrome,'steel',10);
      pipe(heel,[x+s*.45,4.14,z-f*1.40],.162,trim,'steel',10);
      pin(x+s*.45,6.02,z-f*2.04,.158,.34,oxide);
      beam([x,7.33,Z+f*1.22],[x-s*2.25,10.08,Z+f*.31],.28,.34,ochre);
    }
    // Guards, service ladder and the maintenance platform below the head.
    box(x,7.21,Z,.53,.36,2.84,ochre);
    box(x,10.12,Z,1.07,1.08,1.52,ochre);
    pin(x+s*.53,10.19,Z,.39,.167,trim,20);
    pin(x+s*.67,10.19,Z,.29,.156,chrome,20);
    box(x,10.858,Z,1.21,.14,1.62,trim);
    pipe([x,10.90,Z],[x,11.24,Z],.105,trim);
    pipe([x,11.24,Z],[x,11.51,Z],.122,0xff582a,'beacon',12);
    for(const f of pair){
      const z=t=>Z+f*(3.65-3.49*t);
      pipe([x+s*.411,1.3,z(.01)],[x+s*.411,9.82,z(.95)],.038,rope);
    }
    if(s>0){
      const rungZ=y=>Z-3.65+(y-1.25)*3.49/8.99-.52;
      for(const d of pair){
        const u=x+d*.278;
        pipe([u,1.57,rungZ(1.57)],[u,10.2,rungZ(10.2)],.034,zinc);
        for(const y of [2.1,4.21,6.32,8.43])box(u,y,rungZ(y)+.124,.062,.068,.308,oxide);
      }
      for(let i=0;i<26;i++){
        const y=1.74+i*.321;
        pin(x,y,rungZ(y),.023,.602,zinc,6);
      }
    }
  }
  for(const dir of pair){
    const z=Z+dir*.565;
    box(0,10.12,z,13.26,.87,.118,ochre);
    for(const side of pair)box(0,10.12+side*.441,z,13.54,.106,.26,amber);
    for(let i=-5;i<=5;i++){
      const x=i*1.06;
      box(x,10.12,z+dir*.078,.067,.78,.064,oxide);
      for(const y of [9.82,10.42])box(x,y,z+dir*.121,.042,.042,.029,zinc);
    }
    // A narrow walk along the crossbeam, with a continuous toe strip.
    box(0,10.644,z,12.94,.082,.39,trim);
    for(let i=-4;i<=4;i++)pipe([i*1.56,10.65,z],[i*1.56,11.45,z],.027,ochre);
    for(const y of [11.03,11.45])pipe([-6.24,y,z],[6.24,y,z],.029,amber);
  }
  collide(-6.79,6.79,9.65,10.69,Z-.68,Z+.68,false,ochre);
  // Upper sheaves, running falls, and a steel spreader between the slings.
  box(0,9.58,Z,3.08,.33,1.27,trim);
  box(0,7.65,Z,4.74,.273,.694,ochre);
  for(const s of pair){
    const x=1.03*s;
    pin(x,9.56,Z,.51,.32,oxide,20);
    for(const d of pair){
      const z=Z+.468*d;
      pipe([x,9.57,z],[x,7.73,z-.23*d],.041,rope);
      pin(x+.198*d,9.56,Z,.546,.069,ochre,20);
      pin(x+.25*d,9.56,Z,.136,.056,zinc);
      const top=[2.214*s,7.57,Z+.24*d],foot=[2.181*s,3.18,Z+1.78*d];
      pipe(top,foot,.039,rope);
      pipe(top,point(top).lerp(point(foot),.085).toArray(),.062,chrome);
      box(2.214*s,7.64,Z+.28*d,.284,.431,.148,trim);
    }
    box(x,7.88,Z,.36,.513,.701,trim);
  }
}

function ship(k,radar){
  const {box,pipe,collide,add,hose,ring,pin,shell}=k;
  // Ivory pressure vessel, spigot seals and an orange tapering afterbody.
  shell(0,CY,[[58.16,1.048],[58.22,1.15],[58.53,1.336],[59,1.445],
    [59.55,1.49],[61.77,1.47],[62.45,1.415],[63.22,1.216]],pearl,'enamel',40);
  shell(0,CY,[[63.18,1.232],[63.35,1.182],[63.92,.962],[64.72,.57],
    [65.02,.395],[65.07,.02]],enamel,'enamel',32);
  shell(0,CY,[[58.16,1.061],[58.23,1.18],[58.5,1.352],[58.69,1.399]],enamel,'enamel',40);
  for(const [z,r] of [[58.713,1.392],[59.49,1.477],[62.41,1.41],[63.226,1.206]])
    ring(0,CY,z,r,.027,trim,'z',40);
  // The external acrylic dome is a real curved cap, with a dark compressed
  // gasket, bright retaining collar, and 24 sunk fasteners around its rim.
  shell(0,CY,[[57.978,.913],[57.982,1.091],[58.027,1.143],[58.24,1.154]],trim);
  shell(0,CY,[[57.971,.903],[57.919,.93],[57.919,1.065],[57.98,1.095]],chrome,'steel',48);
  ring(0,CY,57.958,.896,.059,rubber,'z',48);
  const dome=new THREE.SphereGeometry(1,48,13,0,turn,0,Math.PI*.5);
  dome.scale(.914,.752,.914).rotateX(-Math.PI/2).translate(0,CY,57.99);
  add(dome,0x285263,'glazing');
  for(let i=0;i<24;i++){
    const a=turn*i/24,x=Math.sin(a)*.994,y=CY+Math.cos(a)*.994;
    pipe([x,y,57.898],[x,y,57.922],.036,trim,'steel',6);
  }
  // Satin orange escape trunk with three rings, hatch dogs and aerials.
  for(const [a,b,r,c] of [[5.49,5.79,.85,trim],[5.78,6.21,.702,enamel],[6.19,6.267,.81,chrome],
    [6.259,6.374,.741,enamel],[6.375,6.42,.524,trim]])
    pipe([0,a,60.47],[0,b,60.47],r,c,'enamel',24);
  for(let j=0;j<10;j++){
    const theta=turn*j/10,x=.757*Math.sin(theta),z=60.47+.757*Math.cos(theta);
    pipe([x,6.26,z],[x,6.33,z],.041,trim,'steel',6);
  }
  pipe([0,5.51,62.27],[0,6.89,62.27],.056,trim);
  pipe([0,6.67,62.27],[0,6.91,62.27],.088,amber);
  box(0,5.91,62.268,.161,.22,.223,enamel);
  for(const s of pair){
    const x=1.626*s;
    // Side ballast bottles and their two tension bands.
    shell(x,4.041,[[58.94,.012],[58.99,.199],[59.16,.354],[59.39,.41],
      [62.946,.41],[63.21,.381],[63.43,.244],[63.55,.025]],enamel,'enamel',20);
    for(const z of [59.8,62.62]){
      ring(x,4.041,z,.414,.045,trim,'z',20);
      box(s*2.062,4.041,z,.071,.167,.119,zinc);
      box(x,3.485,z,.234,.426,.189,trim);
    }
    // Welded tubular skid with upturned ends. The pickup straps terminate
    // at the same crossmembers as the actual sling fittings.
    hose([[s*1.34,3.31,58.27],[s*1.34,2.861,58.6],[s*1.34,2.78,59.47],
      [s*1.34,2.78,62.56],[s*1.34,2.861,64.12],[s*1.34,3.23,64.43]],.106,trim,20);
    for(const d of pair){
      const z=Z+1.78*d;
      box(s*1.32,3.153,z,.151,.754,.147,zinc);
      box(s*2.181,3.18,z,.175,.254,.226,ochre);
      if(s===1){
        box(0,3.147,z,4.46,.196,.164,trim);
        box(0,2.763,z,2.77,.166,.157,trim);
      }
    }
    // Independent floodlights on the forward roll cage.
    hose([[s*.783,5.42,59.65],[s*1.243,5.548,58.933],[s*1.401,5.197,58.516],
      [s*1.494,4.287,58.483],[s*1.322,3.244,58.659]],.057,trim);
    for(const [a,b,r,c,m] of [[58.104,58.626,.222,trim,'steel'],[58.056,58.157,.247,chrome,'steel'],
      [58.024,58.093,.203,rubber,'steel'],[58.013,58.049,.163,0xffefc1,'glow']])
      pipe([s*1.358,5.254,a],[s*1.358,5.254,b],r,c,m,16);
    // Tapered side observation windows and a padded hull rub rail.
    pin(s*1.423,4.91,59.86,.366,.178,trim,22);
    pin(s*1.527,4.91,59.86,.292,.059,chrome,22);
    pipe([s*1.545,4.91,59.86],[s*1.604,4.91,59.86],.248,0x285263,'glazing',20);
    ring(s*1.573,4.91,59.86,.256,.021,rubber,'x');
    hose([[s*1.38,4.607,59],[s*1.62,4.712,60.03],[s*1.62,4.712,62.39],
      [s*1.15,4.566,63.42]],.046,zinc);
    box(s*1.498,4.964,61.382,.065,.466,1.783,blue);
    for(const z of [60.614,62.154])box(s*1.353,4.964,z,.303,.14,.12,trim);
    // Ducted aft thrusters with their own vanes and circular cage.
    const tx=s*1.196,ty=4.641;
    box(s*.947,ty,63.91,.893,.209,1.15,trim);
    shell(tx,ty,[[63.729,.598],[63.788,.645],[64.464,.645],[64.517,.604],
      [64.517,.538],[63.729,.538],[63.729,.598]],pearl,'enamel',24);
    ring(tx,ty,64.502,.583,.043,trim);
    for(let i=0;i<5;i++){
      const blade=new THREE.BoxGeometry(.142,.466,.043);
      blade.rotateY(.44).translate(.015,.294,0).rotateZ(i*turn/5).translate(tx,ty,64.287);
      add(blade,0x576568);
    }
    pipe([tx,ty,64.16],[tx,ty,64.437],.129,trim,'steel',14);
    // Folded sample collectors with a pair of articulated tongs.
    const elbow=[s*1.899,3.399,58.127],wrist=[s*1.316,s>0?3.065:3.49,57.215];
    pipe([s*1.18,3.717,58.89],elbow,.116,ochre);
    pipe(elbow,wrist,.097,zinc);
    hose([[s*1.08,3.932,59.19],[s*1.639,3.878,58.388],[s*1.986,3.643,58.003],
      [s*1.528,wrist[1]+.134,57.343]],.031,rope);
    for(const [a,b,c] of [wrist,elbow]){
      pin(a,b,c,.167,.233,trim,12);
      pin(a+.121*s,b,c,.104,.055,ochre);
    }
    for(const d of pair){
      const tip=[wrist[0]+d*.116,wrist[1]-.077,56.961];
      pipe(wrist,tip,.043,trim);
      pipe(tip,[wrist[0]+d*.055,wrist[1]-.088,56.809],.036,zinc);
    }
  }
  for(const z of [59.85,60.281,60.71,61.142,61.576,62.008])box(0,2.856,z,1.34,.123,.256,blue);
  collide(-1.46,1.46,2.64,5.818,58.35,63.5,true,pearl);
  collide(-1.27,1.27,3.285,5.382,57.417,58.35,true,enamel);
  collide(-1.758,1.758,3.745,5.202,63.5,64.54,true,pearl);
  collide(-.688,.688,5.818,6.414,59.762,61.18,true,enamel);
  for(const s of pair)collide(s*1.711-.328,s*1.711+.328,3.57,4.48,59.13,63.36,true,enamel);
  radar.push({x:0,z:Z,hx:1.85,hz:3.74,kind:'bridge'});
}

function winch(k,radar){
  const x=-8.278,h=1.28;
  const {box,pipe,pin,ring,collide,add}=k;
  box(x,.159,Z,2.653,.264,3.04,trim);
  pipe([x,h,Z-1.42],[x,h,Z+1.42],.271,trim,'steel',16);
  pipe([x,h,Z-.85],[x,h,Z+.85],.866,rope,'steel',24);
  for(let i=-9;i<=9;i++)ring(x,h,Z+i*.087,.873,.041,0x515b5b,'z',20);
  for(const d of pair){
    const z=Z+.945*d;
    pipe([x,h,z-.085],[x,h,z+.085],1.085,ochre,'steel',24);
    ring(x,h,z+.08*d,.996,.034,oxide);
    for(let i=0;i<8;i++){
      const g=new THREE.BoxGeometry(.124,.703,.053).translate(0,.602,.102*d);
      add(g.rotateZ(turn*i/8).translate(x,h,z),amber);
    }
    const zz=Z+1.27*d;
    box(x,.755,zz,.57,.978,.234,zinc);
    pipe([x,h,zz-.134],[x,h,zz+.134],.321,zinc,'steel',16);
    for(const s of pair)k.beam([x+.952*s,.294,zz],[x+.162*s,h,zz],.152,.177,trim);
    pipe([x,h,zz+.135*d],[x,h,zz+.184*d],.196,oxide,'steel',12);
  }
  pipe([x+.91,h,Z],[-7.172,10.197,Z],.035,rope);
  pin(-7.181,10.197,Z,.238,.105,trim);
  collide(x-1.156,x+1.156,Y,2.36,Z-1.379,Z+1.379,true,ochre);
  radar.push({x,z:Z,hx:1.17,hz:1.38,kind:'crate'});
}

// Painted launch box. The central route is deliberately level and unobstructed.
function markings(k){
  const {box,add}=k;
  for(const s of pair){
    const y=Y+.007;
    box(5.03*s,y,Z,.079,.009,10.99,ochre);
    for(let i=-5;i<=5;i++)box(4.815*s,y,Z+i,.248,.009,.052,0xd9d9c8);
    for(const d of pair){
      box(s*3.707,y,Z+d*5.465,2.57,.009,.079,ochre);
      for(let i=0;i<6;i++){
        const stripe=new THREE.BoxGeometry(.116,.009,.384).rotateY(s*d*.602);
        add(stripe.translate(s*(2.721+.364*i),y,Z+d*5.764),0xd3b362);
      }
    }
  }
}

// The same enamel nameplate is visible both on the tank fairings and from
// across the afterdeck. Crop a single weathered atlas for all three sizes.
function stencils(k){
  for(const s of pair){
    k.box(0,10.12,Z+s*.716,4.341,.817,.065,trim);
    k.box(s*6.6,.842,Z-4.258,.804,.474,.051,trim);
  }
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#233d48';c.fillRect(0,0,1024,512);
  c.fillStyle='#f8ecc3';c.fillRect(16,15,990,3);c.fillRect(16,172,990,3);
  c.font='bold 97px sans-serif';c.fillText('DEEP SURVEY',128,130,645);
  c.fillStyle='#e4ab45';c.fillRect(806,25,183,141);
  c.fillStyle='#1b3440';c.font='bold 132px sans-serif';c.fillText('07',824,141,153);
  c.lineWidth=8;c.strokeStyle='#e4ab45';
  c.beginPath();c.arc(68,95,40,0,turn);c.stroke();
  for(const y of [87,103]){
    c.beginPath();c.moveTo(18,y);c.bezierCurveTo(73,y-29,61,y+29,116,y);c.stroke();
  }
  c.fillStyle='#efe6cc';c.font='bold 52px sans-serif';c.fillText('NEREID',28,267);
  c.font='bold 23px monospace';c.fillText('DEEP SEA   /   DSV 07',31,306);
  c.fillStyle='#ee7c37';c.fillRect(342,219,19,98);c.fillRect(375,219,11,98);
  c.fillStyle='#f1b345';c.fillRect(480,218,500,91);
  c.fillStyle='#203643';c.font='bold 59px sans-serif';c.fillText('CAUTION',585,283);
  c.font='bold 53px sans-serif';c.fillStyle='#d8dbcd';
  c.fillText('2.6 m',658,384);
  c.font='bold 37px monospace';c.fillText('HEAD CLEARANCE',575,442);
  let seed=2384;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  c.fillStyle='rgba(49,44,28,.23)';
  for(let i=0;i<5200;i++)c.fillRect(rand()*1024,rand()*512,rand()*7,rand()*4);
  const map=new THREE.CanvasTexture(canvas);
  map.name='transport-survey-enamel';map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const p=[],uv=[];
  function plate(x,y,z,nx,nz,w,h,u,v,a,b) {
    for(const [s,t] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      p.push(x+nz*(s-.5)*w,y+(t-.5)*h,z-nx*(s-.5)*w);
      uv.push((u+s*a)/1024,1-(v+(1-t)*b)/512);
    }
  }
  for(const s of pair){
    plate(0,10.12,Z+s*.756,0,s,4.296,.772,2,2,1018,185);
    plate(s*1.535,4.964,61.382,s,0,1.75,.434,2,208,414,114);
    plate(s*6.6,.842,Z-4.289,0,-1,.769,.44,484,221,493,258);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map,roughness:.48,metalness:.14}));
  mesh.name='transport-survey-placards';mesh.receiveShadow=true;mesh.userData.decorative=true;
  k.group.add(mesh);
}

export function buildResearch(kit,radar){
  const k=details(kit);
  let beacon;
  kit.shade=(m,key)=>{
    if(key==='glazing'){
      m.normalMap=null;m.roughness=.078;m.metalness=.39;m.envMapIntensity=1.69;
    }else if(key==='enamel'){
      m.roughness=.321;m.metalness=.219;m.envMapIntensity=.72;
      m.normalScale.setScalar(.136);
    }else if(key==='beacon'){
      m.normalMap=null;m.emissive.setHex(0xfd4917);beacon=m;
    }
  };
  gantry(k,radar);
  ship(k,radar);
  winch(k,radar);
  markings(k);
  stencils(k);
  return t=>{
    if(beacon)beacon.emissiveIntensity=.14+3.2*Math.pow(Math.max(0,Math.sin(t*3.77)),13);
  };
}
