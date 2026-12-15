import * as THREE from 'three';
import {deckY as Y, endDecks, gates, gateRadius, outerEnd, shipEdge, wingEnd} from './transport_refit_layout.js';

const steel=0x445660, ivory=0xd8dcd1, zinc=0x8e9b9d, dark=0x283841, yellow=0xd3a442;
const orange=0xc34d27, glass=0x1d414e, signal=0xffecbd;
const safety=['tools/toolsplayerclip'];

// The weather rail, steel sheer and outboard limit all follow one hull polygon.
// An inclined segment has a thin oriented collision strip, not a solid wedge.
function gunwale(k,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const midX=(ax+bx)/2,midZ=(az+bz)/2;
  const run=(y,w,h,tint)=>{
    const g=new THREE.BoxGeometry(len+.03,h,w);
    g.rotateY(-Math.atan2(dz,dx)).translate(midX,y,midZ);k.add(g,tint);
  };
  run(-1.98,.245,4.32,0x354e59);run(.14,.27,.25,0x69777c);
  run(-.21,.27,.108,0xb7b9a8);run(-2.84,.26,.19,0x883f2c);
  for(const h of [.65,1.23])k.pipe([ax,h,az],[bx,h,bz],h>1?.038:.022,h>1?yellow:ivory);
  const n=Math.ceil(len/1.7);
  for(let i=0;i<n;i++){
    const t=i/n,x=ax+dx*t,z=az+dz*t;
    k.pipe([x,.23,z],[x,1.24,z],.034,ivory,'steel',7);
    k.box(x,.286,z,.148,.075,.146,steel);
    if(i%4===1){
      k.pipe([x,1.2,z],[x,1.32,z],.065,dark);
      k.pipe([x,1.32,z],[x,1.389,z],.05,signal,'glow');
    }
  }
  const c=k.collide(Math.min(ax,bx)-.073,Math.max(ax,bx)+.073,Y,12,Math.min(az,bz)-.073,Math.max(az,bz)+.073,false);
  c.textures=safety;
  if(dx&&dz){
    const d=nx*ax+nz*az;
    c.roundedFootprint=false;c.preciseEscape=true;
    c.planes.push([nx,0,nz,d+.073],[-nx,0,-nz,-d+.073]);
  }
}

// Seaward face of a deckhouse. The imported BSP originally terminated here,
// so its rear wall had no outside material. Trim returns into the actual cut.
function quarters(k,{sign:s,room,wall},tint){
  const {box,pipe}=k;
  const back=wall+.09;
  for(const [a,b] of [[-15.9,gates[0]-gateRadius],[gates[0]+gateRadius,gates[1]-gateRadius],[gates[1]+gateRadius,15.9]]){
    box((a+b)/2,2.67,s*back,b-a,5.36,.17,0xd7deda,true,'wall');
    for(const [h,t,c] of [[.45,.86,tint],[1.03,.082,zinc],[2.89,.119,steel],[5.18,.2,steel]])
      box((a+b)/2,h,s*(back+.10),b-a,t,.081,c);
    const count=Math.floor((b-a)/1.7);
    for(let j=0;j<=count;j++){
      const x=a+.07+(b-a-.14)*j/count;
      box(x,1.449,s*(back+.146),.094,2.91,.117,zinc);
      box(x,.50,s*(back+.215),.112,.152,.04,steel);
      box(x,2.53,s*(back+.215),.112,.17,.04,steel);
    }
  }
  for(const x of gates){
    box(x,4.05,s*back,3.05,2.60,.17,0xdbdfd8,true,'wall');
    for(const d of [-1,1]){
      const jamb=x+d*(gateRadius-.003);
      box(jamb,1.396,s*(back+room)/2,.11,2.78,back-room+.31,steel);
      for(const z of [room-.055,back+.22]){
        box(jamb,1.386,s*z,.176,2.773,.095,0x658184);
        box(jamb,.622,s*(z+(z<room?-.054:.054)),.119,.59,.018,yellow);
        for(const y of [.22,1.28,2.53])box(jamb,y,s*z,.224,.116,.12,zinc);
      }
    }
    box(x,2.72,s*(room+back)/2,3.19,.16,back-room+.48,dark);
    box(x,2.603,s*(room-.153),1.12,.052,.082,signal,false,'glow');
    box(x,.042,s*(room+back)/2,3.013,.037,back-room+.48,steel);
    for(let i=-5;i<=5;i++)box(x+i*.25,.063,s*back,.125,.006,.22,yellow);
    for(const f of [-1,1]){
      const z=f<0?room-.14:back+.222;
      box(x,2.89,s*z,2.85,.49,.069,dark);
      box(x,2.59,s*z,1.64,.055,.15,signal,false,'glow');
    }
  }
  // Glazed clerestory and water-cooled louvers framed in zinc.
  box(0,3.92,s*(back+.092),31.86,1.65,.08,0xa7b6b9);
  for(let j=-8;j<=8;j++){
    const x=j*1.79;
    box(x,3.98,s*(back+.155),1.706,1.18,.106,steel);
    box(x,3.98,s*(back+.217),1.55,.989,.046,glass);
    box(x,4.338,s*(back+.247),1.499,.116,.01,0x597886);
    box(x,3.39,s*(back+.223),1.78,.067,.24,ivory);
  }
  for(const x of [-13.17,-4.84,4.84,13.17]){
    box(x,1.873,s*(back+.20),1.58,1.21,.192,dark);
    for(let i=0;i<9;i++)box(x,1.35+i*.124,s*(back+.31),1.468,.066,.102,zinc);
  }
  for(const side of [-1,1]){
    const x=side*15.87;
    box(x,1.71,s*(wall+wingEnd)/2,.162,3.48,wall-wingEnd,0xb0bec0,true,'wall');
    box(x,4.22,s*(wall+36.2)/2,.17,2.22,wall-36.2,0xc7cecb,true,'wall');
    for(let i=0;i<9;i++){
      const z=s*(wingEnd+.096+i*(wall-wingEnd-.192)/8);
      box(x+side*.138,1.71,z,.158,3.44,.112,steel);
      box(x+side*.214,1.10,z,.027,.224,.151,yellow);
    }
    box(x+side*.09,.376,s*(wall+wingEnd)/2,.052,.713,wall-wingEnd,tint);
    for(const y of [2.58,2.89])pipe([x+side*.218,y,s*(wingEnd+.18)],[x+side*.218,y,s*wall],.074,y>2.6?zinc:0x964136);
    const e=side>0?15.1:-14.68;
    box((x+e)/2,1.75,s*wingEnd,Math.abs(x-e),3.52,.146,steel,true);
    for(const z of [34.7,40.4,44.5]){
      box(x+side*.43,3.21,s*z,.79,.24,.46,dark);
      box(x+side*.43,3.075,s*z,.61,.05,.323,signal,false,'glow');
    }
  }
}

// A raised weather station has a fly-through bay below it. Cross the work
// deck under its shade or take either set of stairs to the observation level.
function watch(k,s,radar,tint){
  const {box,rail,pipe}=k;
  const x=s*18.18,t=3.19,half=2.04,n=18,d=.303;
  const z0=51.02,z1=s<0?58.42:60.04;
  const mid=s*(z0+z1)/2;
  box(x,t-.096,mid,half*2,.192,z1-z0,0x9ba7a8,true,'deck');
  radar.push({x,z:mid,hx:half,hz:(z1-z0)/2,kind:'bridge'});
  for(const end of [-1,1]){
    const z=end<0?z0:z1;
    radar.push({x,z:s*(z+end*n*d*.5),hx:1.29,hz:n*d*.5,kind:'stairs'});
    for(let j=0;j<n;j++){
      const h=t-(t-Y)*j/n,p=s*(z+end*d*(j+.5));
      box(x,(h+Y)/2,p,2.64,h-Y,d,steel,true);
      box(x,h-.009,p+s*end*(d/2-.024),2.65,.023,.05,j%6===5?yellow:zinc);
      box(x,h-.06,p+s*end*(d/2+.009),2.54,.041,.018,dark);
    }
    for(const sign of [-1,1]){
      const px=x+sign*(half-.152);
      box(px,1.505,s*(z-end*.174),.209,3.011,.239,steel,true);
      box(px,.601,s*(z-end*.174),.227,.281,.255,yellow);
      rail([x+sign*1.291,t,s*z],[x+sign*1.291,Y,s*(z+end*n*d)],1);
      rail([x+sign*1.291,t,s*z],[x+sign*(half-.062),t,s*z],1);
    }
  }
  for(const sign of [-1,1]){
    const px=x+sign*(half-.062);
    box(px,t-.105,mid,.168,.301,z1-z0,steel);
    rail([px,t,s*z0],[px,t,s*z1],1.04,sign===s?ivory:yellow);
    for(const a of [-1,1]){
      box(px,t+1.175,mid+a*1.79,.099,2.35,.126,ivory,true);
      pipe([px,t+1.8,mid+a*1.79],[px,t+2.295,mid+a*1.25],.047,steel);
    }
    for(const a of [-(z1-z0)*.35,(z1-z0)*.35]){
      box(px,t+.462,mid+a,.086,.79,1.37,tint);
      box(px,t+.927,mid+a,.139,.081,1.44,ivory);
    }
  }
  for(let i=0;i<9;i++){
    const z=s*(z0+.27+i*(z1-z0-.54)/8);
    box(x,t-.224,z,4,.144,.11,dark);
    box(x,t-.309,z,2.65,.034,.084,i%3?steel:signal,false,i%3?'steel':'glow');
  }
  box(x,t+2.42,mid,4.36,.182,4.19,tint,true);
  for(const a of [-1,1]){
    box(x,t+2.364,mid+a*2.06,4.36,.21,.135,ivory);
    box(x,t+2.287,mid+a*1.72,1.9,.067,.097,signal,false,'glow');
  }
  box(x,t+2.36,mid-2.149*s,3.694,.56,.113,dark);
  // Anemometer mast, protective hoop, small white service dome.
  const px=x+s*1.45;
  pipe([px,t+2.43,mid],[px,t+4.16,mid],.069,zinc);
  for(const a of [-1,1])pipe([px-s*.85,t+2.49,mid+a*.79],[px,t+3.17,mid],.032,steel);
  pipe([px,t+4.08,mid],[px,t+4.24,mid],.115,orange);
  pipe([px,t+4.24,mid],[px,t+4.36,mid],.073,signal,'glow');
  const cx=x-s*.83;
  pipe([cx,t+2.51,mid],[cx,t+2.91,mid],.529,steel,'steel',18);
  const dome=new THREE.SphereGeometry(.634,20,10).scale(1,1.21,1);
  k.add(dome.translate(cx,t+3.24,mid),ivory);
  pipe([cx,t+3.22,mid],[cx,t+3.257,mid],.64,zinc,'steel',22);
}

// Sheltered service racks on the opposite side, with independent entrances
// at both short ends and a space between the two banks of gas bottles.
function service(k,s,radar,tint){
  const {box,pipe}=k,x=-s*18.66,z=s*56.84;
  box(x,3.288,z,5.85,.245,11.39,tint,true);
  box(x,3.28,z-5.698*s,3.523,.435,.091,steel);
  for(const sign of [-1,1]){
    const side=x+sign*2.81;
    box(side,3.145,z,.19,.28,11.34,ivory);
    for(const j of [-5.5,-1.51,1.51,5.5]){
      box(side,1.59,z+j,.181,3.16,.196,steel,true);
      box(side,.7,z+j,.21,.3,.22,yellow);
      box(side,.12,z+j,.235,.18,.248,dark);
    }
    const rz=z+sign*3.48;
    box(x,3.028,rz,5.654,.201,.207,dark);
    box(x,2.909,rz,2.069,.05,.123,signal,false,'glow');
    const rx=x+sign*2.16;
    box(rx,.15,rz,1.12,.25,3.68,steel);
    k.collide(rx-.57,rx+.57,Y,2.16,rz-1.85,rz+1.85,true,tint);
    radar.push({x:rx,z:rz,hx:.57,hz:1.85,kind:'crate'});
    for(let j=0;j<6;j++){
      const p=rz-1.427+j*.57,c=j%3===2?0xedc18c:0x557b80;
      pipe([rx,.263,p],[rx,1.799,p],.255,c,'steel',12);
      k.add(new THREE.SphereGeometry(.255,12,5,0,Math.PI*2,0,Math.PI/2).translate(rx,1.79,p),ivory);
      pipe([rx,2.02,p],[rx,2.157,p],.083,steel);
      pipe([rx-.107,2.127,p],[rx+.107,2.127,p],.041,orange);
      pipe([rx,1.322,p],[rx,1.482,p],.259,ivory,'steel',12);
    }
    for(const b of [-1,1]){
      for(const y of [.48,1.306,2.109])box(rx+b*.469,y,rz,.078,.106,3.698,y<1?yellow:steel);
      for(const a of [-1,1])box(rx+b*.469,1.141,rz+a*1.789,.083,2.082,.092,steel);
      box(x+sign*2.79,1.367,rz+b*.871,.071,2.357,1.74,0x99adb3,false,'wall');
    }
  }
}

export function buildCape(k,radar,sign,pallet) {
  const info=endDecks.find(e=>e.sign===sign),{sign:s,taper,tip}=info;
  const tint=s<0?0x33566d:0x387477;
  const edge=shipEdge-.14,lip=tip-.14;
  for(const side of [-1,1]){
    gunwale(k,edge*side,s*wingEnd,edge*side,s*taper);
    gunwale(k,edge*side,s*taper,lip*side,s*(outerEnd-.14));
    for(let i=30;i<taper-1;i+=2)
      k.box(side*(edge-1.09),Y+.004,s*i,.076,.006,1.51,yellow);
    for(let i=0;i<8;i++)k.box(side*17.35,Y+.005,s*(30.9+1.8*i),.059,.007,1.13,ivory);
  }
  gunwale(k,-lip,s*(outerEnd-.14),lip,s*(outerEnd-.14));
  quarters(k,info,tint);
  watch(k,s,radar,tint);
  service(k,s,radar,tint);
  const loads=[
    [-16.95,32.7,1.68,2.6,1.57,true],[20.86,34.64,2.39,3.24,2.09],
    [-21.29,39.8,2.14,3.25,2.28],[16.94,40.15,1.41,2.15,1.58,true],
    [-17.49,45.87,2.58,2.55,1.78],[20.81,50.28,1.52,1.87,1.6,true],
    // Keep the sightline and walking line through all four new doorways clear.
    [-13.85,50.35,1.50,3.29,1.83],[13.85,50.24,1.44,3.2,1.62,true],
    [1.8,49.56,2.43,1.7,1.26],[-14.55,65.25,1.92,2.48,1.39,true],
    [5.61,71.82,2.39,1.72,1.62],[-6.62,71.71,2.89,1.85,1.39,true]
  ];
  for(const [i,[a,b,w,d,h,timber]] of loads.entries()){
    const x=s*a,z=s*b;
    pallet(k,x,z,w,d,h,timber?0xf2dbb8:(i%3===0?0x99bcbb:0xc3c7b4),timber);
    radar.push({x,z,hx:w*.5,hz:d*.5,kind:'crate'});
  }
}
