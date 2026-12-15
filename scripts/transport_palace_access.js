import {ceilingRose} from './transport_palace_joinery.js';
import {deckY,palaceStair} from './transport_refit_layout.js?v=xuanhai-theatre-glass-1';
import {palaceY,palaceZ} from './transport_palace_kit.js';

const brass=0xe1ab61,cream=0xe5d5bd,navy=0x183042,walnut=0x75412b;
const deck=deckY-palaceY,hold=-5.15-palaceY,turn=-6.55-palaceY;
// Deliberately plain coaming: the gilded reveal is down around the corner.
export function buildCoaming(k){
  const [a,b,c,d]=palaceStair;
  for(const x of [a,b]){
    k.rail([x,deckY,c],[x,deckY,d],1.02,0xe5ad44);
    k.box(x,deckY+.055,(c+d)/2,.115,.11,d-c,0x344951);
    k.box(x,deckY+.11,(c+d)/2,.065,.01,d-c,0xd1a048);
    for(let z=c;z<d;z+=1.32)k.box(x,deckY+.12,z,.088,.023,.16,0xffe4ac,false,'glow');
  }
  k.rail([a,deckY,d],[b,deckY,d],1.02,0xe5ad44);
}

// Service stairs, vestibules and lower foyer use the same metric step as
// the ship. No local gravity changes, portal triggers or moving platforms.
export function buildAccess(k){
  const z=worldZ=>worldZ-palaceZ;
  const {collide,box,pipe}=k;
  function landing(x0,x1,y,z0,z1){
    box((x0+x1)/2,y-.095,z((z0+z1)/2),x1-x0,.19,z1-z0,cream,true,'stone');
    for(const x of [x0+.16,x1-.16])box(x,y+.003,z((z0+z1)/2),.045,.006,z1-z0,brass,false,'gold');
  }
  // Flights use their travel axis for both the nosing and the tread brush.
  function flight(x0,z0,x1,z1,from,to,width,n,industrial=false){
    const across=x0!==x1,dx=(x1-x0)/n,dz=(z1-z0)/n,dy=(to-from)/n,run=Math.hypot(dx,dz);
    const place=(x,y,p,w,h,d,hex,solid=false,finish='metal')=>box(x,y,z(p),across?d:w,h,across?w:d,hex,solid,finish);
    for(let i=0;i<n;i++){
      const x=x0+dx*(i+.5),p=z0+dz*(i+.5),y=from+(i+1)*dy;
      const steel=industrial&&i<22;
      place(x,y-.13,p,width,.26,run,steel?0x61737a:cream,true,steel?'metal':'stone');
      place(x+dx*.42,y+.003,p+dz*.42,width-.009,.007,.041,steel?0xdaa84a:brass,false,'gold');
      if(!steel){
        place(x,y+.004,p,width*.56,.008,run,0x224051,false,'rug');
        // Return the bound fabric over the drop to the next step.
        if(i<n-1)place(x+dx*.508,y+dy*.5,p+dz*.508,width*.56,-dy,.008,navy,false,'rug');
      }
      if(steel&&i%4===1)place(x+dx*.504,y-.071,p+dz*.504,width*.68,.018,.011,0xffcf83,false,'glow');
    }
    for(const side of [-1,1]){
      const x=across?0:side*(width/2-.102),p=across?side*(width/2-.102):0;
      for(const [h,r,col,type] of [[.97,.046,walnut,'wood'],[.91,.018,brass,'gold'],[.23,.015,0x81502d,'gold']])
        pipe([x0+x,from+h,z(z0+p)],[x1+x,to+h,z(z1+p)],r,col,type,10);
      // Returned ends and a stepped bronze channel carry the illuminated rail.
      for(const t of [0,1]){
        const px=(t?x1:x0)+x,pz=z((t?z1:z0)+p),py=t?to:from;
        pipe([px,py+.97,pz],[px,py,pz],.036,brass,'gold',10);
      }
      for(let j=1;j<n;j+=3){
        const px=x0+dx*j+x,py=from+dy*j,pz=z(z0+dz*j+p);
        pipe([px,py+.9,pz],[px,py+.81,pz],.024,brass,'gold');
        pipe([px,py+.81,pz],[px+(across?0:.105*side),py+.81,pz+(across?.105*side:0)],.022,brass,'gold');
      }
    }
  }
  function wall(x0,x1,a,b,lo,hi,steel=false){
    const x=(x0+x1)/2,p=z((a+b)/2),w=x1-x0,d=b-a;
    const layer=(y,h,hex,offset,finish)=>box(x,y,p,w+(w<d?offset:0),h,d+(w<d?0:offset),hex,false,finish);
    layer((lo+hi)/2,hi-lo,steel?0x536871:walnut,0,steel?'metal':'wood');
    collide(x0,x1,lo,hi,z(a),z(b),false);
    layer(lo+.25,.49,navy,.03,'metal');
    layer(lo+.512,.043,brass,.038,'gold');
    layer(hi-.19,.24,navy,.025,'metal');layer(hi-.31,.023,brass,.03,'gold');
    layer(hi-.354,.018,0xc78b46,.036,'gold');
    const n=Math.ceil(Math.max(w,d)/1.46);
    for(let i=0;i<n;i++){
      const px=w>d?x0+w*(i+.5)/n:x,pz=w>d?p:z(a+d*(i+.5)/n);
      if(steel)box(px,(lo+hi-.4)/2,pz,w>d?.041:w+.03,hi-lo-.4,w>d?d+.03:.041,0x435261);
      else if(Math.max(w,d)>1.28){
        const span=Math.max(w,d)/n-.067;
        // Bookmatched recessed panels, divided into shorter fields beside
        // deep stairwells instead of running eight metres of vertical trim.
        const rows=Math.ceil((hi-lo-.87)/3.97);
        for(let j=0;j<rows;j++){
          const rise=(hi-lo-.87)/rows,h=lo+.52+(j+.5)*rise;
          for(const [inset,depth,c,finish] of [[0,.011,0x492415,'wood'],[.032,.021,0xb48350,'gold'],
            [.049,.029,0x492415,'wood'],[.076,.037,(i+j)%2?0x73402b:0x653220,'wood']]){
            const l=span-inset*2;
            box(px,h,pz,w>d?l:w+depth,rise-.066-inset*2,w>d?d+depth:l,c,false,finish);
          }
        }
      }
    }
  }
  function lid(x0,x1,a,b,h){
    const w=x1-x0,d=b-a,x=(x0+x1)*.5,p=z((a+b)*.5);
    box(x,h+.072,p,w,.144,d,cream,false,'stone');
    collide(x0,x1,h,h+.144,z(a),z(b),false);
    const n=Math.ceil(Math.max(w,d)/2.07);
    for(let i=0;i<n;i++){
      const px=w>d?x0+w*(i+.5)/n:x,pz=w>d?p:z(a+d*(i+.5)/n);
      ceilingRose(k,px,h,pz,.318);
    }
  }
  // Hold -> western landing -> central lower foyer, or straight to the gallery.
  landing(-11.35,-8.75,hold,13.8,15.30);
  flight(-10.05,15.30,-10.05,25.84,hold,4.5,2.6,34);
  for(const x of [-11.41,-8.69])wall(x-.06,x+.06,13.8,25.84,4.1,12.73);
  lid(-11.35,-8.75,13.8,25.84,12.73);
  landing(-11.75,-8.65,4.5,25.84,29);
  wall(-11.87,-11.75,25.72,29,4.2,8);
  wall(-11.75,-11.35,25.72,25.84,4.2,8);
  wall(-8.75,1.6,25.72,25.84,-.1,8);
  wall(1.60,1.72,25.84,29,-.1,8);
  lid(-11.75,1.6,25.84,29,8);
  wall(-11.35,-8.75,25.84,25.96,8,12.73);
  flight(-8.65,27.42,-1.11,27.42,4.5,0,3.16,26);
  landing(-1.11,1.6,0,25.84,29);
  // Starboard companionway. The deck is solid again above the lower treads.
  flight(20.75,13,20.75,24.47,deck,turn,2.6,37,true);
  for(const x of [19.39,22.11])wall(x-.06,x+.06,13,24.47,turn-.22,deck-.01,true);
  wall(19.45,22.05,12.88,13,turn-.22,deck-.01,true);
  lid(19.45,22.05,21.06,24.47,deck-.30);
  landing(19.45,22.05,turn,24.47,27.27);
  wall(22.05,22.17,24.47,27.27,turn-.2,turn+3.2);
  wall(11.39,22.17,27.27,27.39,4.25,turn+3.2);
  wall(8.58,19.45,24.35,24.47,4.25,turn+3.2);
  lid(8.58,22.05,24.47,27.27,turn+3.2);
  flight(19.45,25.87,11.39,25.87,turn,4.5,2.8,26);
  landing(8.58,11.39,4.5,24.47,29);
  wall(8.46,8.58,24.47,29,4.2,turn+3.2);
  wall(8.58,11.39,27.27,27.39,8,turn+3.2);
  wall(19.45,22.05,24.47,24.59,turn+3.2,deck-.3);
  wall(11.39,11.51,27.27,29,4.2,8);
  lid(8.58,11.39,27.27,29,8);
  for(const [x,h,p] of [[20.75,13.8,18.5],[20.75,11.4,25.8],[14.6,9.1,25.75],[9.6,7,26.1],
    [-10,11.7,15],[-10,9.8,20],[-10,6.9,27],[-5.2,4.47,27.5],[.2,2.8,27.56]])
    k.light(x,h,z(p),0xffcb82,4.3,1.68);
}
