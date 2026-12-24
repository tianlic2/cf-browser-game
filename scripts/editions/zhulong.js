// Units are millimetres along the grip frame. The cheek, brow and mag
// inlays are cut along their contours rather than projected from the side.
import * as T from 'three';
import {vapour} from './aegis.js';
import {dragonOptic} from './catalog.js';
import {satinGLSL,satinMap} from './metal.js';

const ink=0x393538,jade=0x312d31,brass=0xb88050,lip=0xd69b5d,
  red=0x971620,black=0x19171a,leather=0x281e1d,steel=0x897b71,hot=0xff6309,eye=0xebad38,
  carved=0xb37a4d,bronze=0x845235,scale=0x811521;
export const dragonAlloy=c=>c===red?1:c===hot?2:c===eye?3:c===leather?4:c===jade?5:
  c===brass||c===lip||c===bronze?6:c===carved?7:c===scale?8:0;
export function carveDragon({emit,plate,block,pin,ring,tube,fingerBow,screws,mouth,section}){
  const both=fn=>{for(const s of [-1,1])fn(s)};
  function casting(shape,w,c,b,x=0){
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*b,curveSegments:8,bevelSegments:2,bevelThickness:b,bevelSize:b});
    g.rotateY(Math.PI/2);g.translate(x-w/2+b,0,0);emit(g,c);
  }
  // The forging batch consumes non-indexed surfaces. Keep the longitudinal
  // coordinate for the die-cut borders and the transverse one for seat wear.
  function surface(c,points,faces,coords){
    const g=new T.BufferGeometry();
    g.setIndex(faces);g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.computeVertexNormals();
    const part=g.toNonIndexed();
    emit(part,c);
    const uv=part.attributes.uv;
    for(let i=0;i<faces.length;i++)uv.setXY(i,coords[2*faces[i]],coords[2*faces[i]+1]);
  }
  // Ridge of the relief, given as [station, height, half-width, seat].
  // Side walls sink into the parent casting. The brow has its own returned
  // back face so the silhouette holds up at grazing angles and in reload.
  function relief(s,c,seat,rise,knots,closed=false){
    const rail=new T.CatmullRomCurve3(knots.map(([a,h,w])=>new T.Vector3(a,h,w)));
    const depth=new T.CatmullRomCurve3(knots.map(([a,h,w,x])=>new T.Vector3(a,h,x??seat)));
    const profile=[[-1,-.36],[-.87,.44],[-.63,.67],[.19,1],[.76,.74],[1,-.36]];
    if(closed)profile.push([0,-.8]);
    const n=3*(knots.length-1),m=profile.length,pts=[],ix=[],uv=[];
    let length=0,last;
    for(let i=0;i<=n;i++){
      const p=rail.getPoint(i/n),v=rail.getTangent(i/n),x=depth.getPoint(i/n).z;
      const w=Math.max(.04,p.z),k=w/Math.hypot(v.x,v.y);
      if(i)length+=p.distanceTo(last);
      last=p;
      for(let j=0;j<m;j++){
        const [r,f]=profile[j];
        pts.push(s*(x+f*Math.min(rise,1.1*w)),p.y+v.x*k*r,-p.x+v.y*k*r);
        uv.push(length,r);
        if(i&&(closed||j<m-1)){
          const a=(i-1)*m+j,b=(i-1)*m+(j+1)%m;
          ix.push(a,a+m,b,b,a+m,b+m);
        }
      }
    }
    if(s<0)ix.reverse();
    surface(c,pts,ix,uv);
  }
  const comb=new T.Shape();
  comb.moveTo(-279,69);comb.bezierCurveTo(-234,108,-166,58,-103,101);
  comb.lineTo(-48,98);comb.lineTo(-50,43);comb.bezierCurveTo(-148,41,-179,-18,-275,-28);comb.closePath();
  const cut=new T.Path();
  cut.moveTo(-248,1);cut.bezierCurveTo(-265,4,-251,48,-227,47);
  cut.bezierCurveTo(-198,45,-154,53,-119,67);
  cut.bezierCurveTo(-145,41,-217,7,-248,1);cut.closePath();comb.holes.push(cut);
  casting(comb,39,jade,2.8);
  plate(leather,46,[-286,-24,-285,66,-277,74,-268,69,-269,-27],2.5);
  block(bronze,44,-267,22,5,96,1.1);
  for(let j=0;j<10;j++)block(black,46,-282,-13+j*7.7,10,2.8,.75);
  const saddle=new T.Shape();
  saddle.moveTo(-264,71);saddle.bezierCurveTo(-222,118,-166,72,-107,101);
  saddle.bezierCurveTo(-146,69,-178,58,-213,67);
  saddle.lineTo(-264,71);saddle.closePath();
  casting(saddle,43,red,1.45);
  both(s=>{
    const trim=(base,h,...path)=>relief(s,carved,base,h,path);
    trim(19.5,2.2,[-267,-19,3],[-243,-13,6],[-209,0,4],[-169,21,3],[-132,43,5],[-108,65,.15]);
    trim(19.7,2.3,[-266,60,5],[-248,67,2.5],[-221,65,4,21.4],[-183,63,2.6,21],[-139,82,.1,21.4]);
    trim(20,2.4,[-250,66,.2],[-236,69,5,21.7],[-229,81,2,21.4],[-221,85,.1,21]);
    trim(20,2,[-267,16,.1],[-259,39,5],[-247,53,3],[-237,54,2],[-238,51,.12]);
    trim(20,2.5,[-159,27,.1],[-124,47,2],[-100,75,4],[-90,96,5],[-77,101,.2]);
    trim(20,2.5,[-113,49,.1],[-95,54,3],[-87,66,5],[-96,72,3],[-101,67,1.7],[-97,65,.2]);
    relief(s,steel,19.6,1.35,[[-253,-5,.1],[-223,1,1.6],[-169,26,1.45],[-139,45,.1]]);
    plate(ink,3.6,[-115,91,-81,99,-74,92,-77,78,-88,84,-100,82],.95,20*s);
  });
  block(ink,47,-65,74,21,54,3);block(brass,48,-73,74,3,51);
  // A continuous leather wrap on a tapered palm core. The cross section
  // rolls under the next turn, including the backstrap visible in reload.
  plate(leather,31,[-35,-55,-18,22,-30,44,20,50,24,37,15,15,7,-51],2.45);
  fingerBow(11,75,45,6,bronze);
  {
    const pts=[],ix=[],uv=[];
    const band=[[0,-1],[.4,.36],[1.2,1],[5,.66],[7.2,.33],[7.8,-.72]];
    for(let j=0;j<=264;j++){
      const t=j*Math.PI/12;
      for(const [dh,r] of band){
        const h=34-7.55*j/24-dh;
        const u=Math.cos(t),v=Math.sin(t),palm=1.5*Math.cos((h+11)*.081);
        pts.push((17.5+palm*.24+r)*u*(1+.39*v*v),h,-((h-16)*.212+v*(21+palm+r)*(1+.36*u*u)));
        uv.push(t,h);
      }
      if(j)for(let l=0;l<5;l++){
        const k=(j-1)*6+l;
        ix.push(k,k+1,k+6,k+6,k+1,k+7);
      }
    }
    surface(leather,pts,ix,uv);
  }
  plate(bronze,39,[-41,-55,-39,-47,7,-46,9,-54,5,-58,-36,-59],1.85);
  plate(bronze,42,[-27,29,17,29,19,39,-27,39],1.51);
  both(s=>{
    relief(s,carved,20.9,1.1,[[-26,35,2],[-16,34,4],[4,34,4],[16,34,2]]);
    relief(s,carved,19.5,1.1,[[-39,-53,2],[-28,-53,4],[-7,-52,4],[7,-51,2]]);
  });
  plate(ink,44,[-63,97,202,98,223,76,211,42,15,42,-23,34,-56,41],2,0,true);
  ring(jade,21,-62,210,94);block(black,43,70,91,257,17,2);
  block(black,46,43,50,197,4,1);
  // Low stepped sight saddle and a dovetail clamp, above the action.
  plate(jade,38,[24,108,30,116,58,120,93,123,114,115,120,108],1.4);
  block(ink,43,74,119,62,5,.95);block(bronze,44,75,122,43,2,.44);
  for(const a of [44,105])pin(steel,3.3,a,115,0,42);
  both(s=>{
    plate(jade,5,[47,115,60,121,72,136,81,142,89,136,99,118,92,115],1.15,21*s);
    relief(s,carved,23.35,1.1,[[47,116,.1],[62,120,2],[73,132,1.45],[78,136,.1]]);
    // Splayed side supports clear the glass and enclose the windage dial.
    plate(ink,3.5,[46,119,59,128,66,138,74,138,83,132,93,118],.84,23.3*s);
    pin(black,5.1,73,131,25*s,2.5);
    pin(bronze,4.15,73,131,26*s,1.5);
    pin(ink,3.05,73,131,26.9*s,1,10);
    block(black,1,73,131,4,1,.25,27.2*s);
    plate(ink,4,[-55,61,-44,63,26,62,59,77,89,76,81,65,35,55,-50,54],.86,22*s);
    plate(steel,3.8,[-11,67,-7,75,26,85,60,85,70,80,26,79,0,66],.75,24*s);
    relief(s,carved,22.2,1.65,[[-52,46,3.6],[-30,45,4.2],[2,49,3.5],[33,48,2.6],[61,48,.1]]);
    relief(s,carved,22.15,1.65,[[85,46,.1],[109,48,3.1],[143,48,2.7],[173,54,.1]]);
  });
  screws(47,[[-39,68],[31,54],[83,54]],3.4);
  screws(53,[[-4,71]],4.5);
  // Heel ferrule with a recessed latch, exposed when aiming down sights.
  ring(ink,20.5,-81,-59,94);
  ring(brass,21.05,-80,-77,94);ring(steel,21.25,-62,-59,94);
  ring(bronze,17,-82,-80,94);ring(jade,15.8,-83,-82,94);
  ring(steel,10,-84,-83,94);ring(black,9,-84.4,-84,94);
  ring(red,7,-85,-84.5,94);
  const gem=new T.OctahedronGeometry(1);gem.scale(4.8,7,1.25);gem.translate(0,94,85.4);emit(gem,hot);
  for(let i=0;i<24;i++){
    const g=new T.BoxGeometry(i%3?.54:1.3,i%3?2.2:3.9,1);
    g.translate(0,13,0);g.rotateZ(i*Math.PI/12);g.translate(0,94,83.2);emit(g,brass);
  }
  // Hammered cover with rolled shoulders and worn, stepped returns.
  plate(ink,41,[-61,88,-57,100,-41,102,9,102,28,100,29,92],2.3);
  // Curved dust cover. The outer straps, bead and latch share one radius
  // with the cover so they read as seated even when viewed along the bore.
  function cover(c,a,b,r,bead){
    const pts=[],ix=[],uv=[];
    const profile=[[a,r-3],[a,r-.8],[a+.85,r],[b-.85,r+bead],[b,r+bead-.75],[b,r-3]];
    for(let j=0;j<=24;j++){
      const t=(j-12)*.105;
      for(const [station,radius] of profile){
        pts.push(radius*Math.sin(t),94+radius*Math.cos(t),-station);
        uv.push(t*radius,2*(station-a)/(b-a)-1);
      }
      if(j)for(let k=0;k<5;k++){
        const i=(j-1)*6+k;
        ix.push(i,i+6,i+1,i+6,i+7,i+1);
      }
    }
    surface(c,pts,ix,uv);
  }
  cover(jade,-57,31,22.7,.35);
  cover(carved,-57,-49,23.6,.42);
  cover(bronze,-47,-44,23.55,0);
  cover(ink,17,29,23.8,.36);
  cover(brass,17,19,24.3,0);
  plate(black,15,[-46,112,-39,117,-13,118,1,116,13,116,14,111],1.15);
  plate(ink,11,[-42,115,-34,118,-23,118,-17,117,-12,115],.85);
  for(const a of [-34,-30,-26,-22])block(bronze,10,a,118.6,1.85,1.95,.46);
  for(const s of [-1,1]){
    plate(steel,3,[-48,107,-43,113,16,113,22,110,6,109,-39,109],.64,13*s);
  }
  both(s=>{
    const ridge=(c,x,r,...p)=>relief(s,c,x,r,p,true);
    ridge(brass,24,1.1,[-38,59,.1],[-19,59,.96],[6,59,.15]);
    plate(jade,5,[-60,89,-55,97,22,96,68,107,98,98,64,89,-38,84],1.2,21*s);
    ridge(carved,22.9,1.9,[-58,91,1.8],[-48,97,4.6],[-21,97,3.6],[17,99,3.7],[50,109,.1]);
    ridge(brass,22,1.8,[-54,83,.1],[-47,87,1.7],[-15,90,1.1],[31,92,.1]);
    plate(jade,7,[43,99,86,110,154,112,205,100,237,69,206,69,180,62,134,60,107,79,70,82],1.9,22*s);
    plate(black,3.4,[125,95,163,94,186,89,214,73,185,74,171,72,138,82],.75,26*s);
    // Amber undercut behind the cheek bone. The rim overlaps the lens.
    const iris=new T.SphereGeometry(1,24,12);
    iris.scale(3.65,6.9,19);iris.rotateX(-.28);iris.translate(s*27.5,83,-171);emit(iris,eye);
    ridge(ink,25,5,[35,95,.1],[80,101,7.7],[123,104,11],[164,99,9,27],[200,88,8,27],[229,71,.15,26]);
    ridge(jade,28,4.8,[93,115,.1,22],[124,106,7,24],[161,106,8,25],[185,102,9],[204,88,7],[225,81,.18,23]);
    ridge(carved,30.6,2.5,[103,99,.12,27],[138,96,2.9],[160,92,2.5],[178,87,2.2],[192,80,1.35],[211,73,.1,28]);
    ridge(ink,26,4.9,[70,63,.1,24],[99,77,6],[124,71,8],[149,75,6],[178,74,3],[205,79,.1,28]);
    ridge(brass,30,1.4,[118,68,.1,28],[144,79,1.3],[162,76,1.8],[176,75,1.4],[194,78,.1,29]);
    ridge(steel,26,2.1,[60,80,.15,23],[92,89,3],[115,83,4],[150,80,.15]);
    ridge(jade,25,3.8,[94,54,.1,23],[122,65,6],[151,61,6],[177,65,.1]);
    ridge(carved,26,3,[140,50,.1,23],[156,57,3],[183,66,4.2],[200,64,3],[203,58,2.5],[198,56,1.5],[196,59,.1]);
    ridge(carved,23,2,[181,44,.1],[202,49,4],[215,63,4,25],[219,72,.1,26]);
    // The two swept horns share a broad root with the upper lid.
    ridge(bronze,24,5,[-58,116,.1,16],[-30,116,3.4,21],[5,106,6],[43,105,6.3],[91,112,8,26],[133,106,9,28],[165,97,.1,29]);
    ridge(carved,27.5,2.9,[-58,116,.1,16],[-30,116,3,23],[5,106,4.6],[43,105,4.25],[91,112,4.75,29],[133,106,4.9,31],[165,97,.1,30]);
    ridge(lip,27,2.1,[-49,107,.1,20],[-26,108,2,22],[7,103,.1]);
    ridge(carved,26,3.2,[7,121,.1,19],[20,115,3.8,23],[42,107,4.6],[74,111,.1]);
    ridge(steel,25,3.6,[60,124,.1,19],[81,117,4.5],[103,110,5.3,27],[141,104,.1,29]);
  });
  // Five independent armour leaves over a stationary, dark piston housing.
  ring(black,10,195,596,86);ring(steel,10.8,205,465,107);
  tube(ink,10.5,462,107,489,88);ring(jade,20,206,432,70);
  ring(ink,21,204,413,100);
  plate(jade,40,[205,99,408,94,430,78,425,62,404,53,213,53],1.7);
  ring(ink,22.7,192,213,100);ring(bronze,23,201,204,100);
  for(let i=0;i<5;i++){
    const a=206+37*i;
    section('scale'+i);
    // Roll each leading edge under the next one. The shoulder runs forward
    // in an S curve while the crown stays below the sight path.
    function shell(c,profile){
      const pts=[],ix=[],uv=[],n=28,m=profile.length;
      for(let j=0;j<=n;j++){
        const t=(j/n-.5)*4.29,v=Math.cos(t),u=Math.sin(t),bend=1-v;
        const offset=5*bend+30*T.MathUtils.smoothstep(bend,.26,1.22);
        const x=(1+.31*v*v)*u,y=(1+.23*u*u)*v;
        for(const [f,k] of profile){
          pts.push(x*(25.8+k-i*.36),90+y*(34+k-i*.65),-a-offset-f);
          uv.push(t*29,f/37);
        }
        if(j)for(let l=0;l<m-1;l++){
          const b=(j-1)*m+l;
          ix.push(b,b+m,b+1,b+m,b+m+1,b+1);
        }
      }
      surface(c,pts,ix,uv);
    }
    shell(scale,[[0,-5],[0,0],[1.2,1.5],[3,1.8],[18,1],[31,-.65],[34,-1.9],[34,-5],[0,-5]]);
    shell(bronze,[[-1,-3],[-.9,.4],[.1,1],[1.1,1.1]]);
    // A luminous return, recessed just under the raised back edge.
    if(i>0)shell(hot,[[-2.1,-2.5],[-1.15,.06],[-.78,.06]]);
    shell(hot,[[32,-3.4],[35,-3.4]]);
    section('receiver');
    both(s=>{
      const b=a+38;
      plate(jade,3.4,[b-9,73,b+26,73,b+28,62,b+15,54,b-16,54,b-7,63],.95,20.35*s);
      relief(s,steel,22.2,1.5,[[b-14,55,.12],[b+3,58,2],[b+14,63,2.8],[b+19,70,.1]]);
      relief(s,carved,22,1.85,[[b-8,55,.12],[b+11,57,2.1],[b+22,62,3.35],[b+25,69,2.4],[b+25,73,.1]]);
    });
  }
  // Retaining collet, gas block, hooded front post and ported brake.
  for(const a of [426,455,487,548,566]){
    const h=a<480?106:86;
    tube(ink,14.5,a,h,a+9,h,0,13,16);tube(a===455?steel:brass,14.7,a,h,a+2,h,0,14.7,16);
  }
  plate(jade,36,[411,100,417,115,426,113,438,90,436,73,428,64,420,64],1.55);
  plate(ink,23,[478,86,492,97,514,101,518,116,525,119,530,101,544,96,543,80],1.2);
  ring(ink,13.4,516,537,86);screws(24,[[522,104]],2.65);
  both(s=>plate(steel,4,[514,108,516,126,520,129,524,125,529,108],.88,8*s));
  block(brass,3,520,119,4,10,.72);
  ring(bronze,15.2,571,577,86);ring(jade,12.8,575,610,86);
  for(let j=0;j<6;j++){
    const shape=new T.Shape();
    shape.moveTo(575,10);shape.lineTo(581,16);shape.lineTo(610,16);shape.lineTo(614,12);
    shape.lineTo(607,11);shape.lineTo(601,13);shape.lineTo(589,13);shape.lineTo(584,10);shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:9,bevelSize:.7,bevelThickness:.7,bevelSegments:1});
    g.rotateY(Math.PI/2);g.translate(-4.5,0,0);g.rotateZ(j*Math.PI/3);g.translate(0,86,0);emit(g,ink);
  }
  ring(steel,13,609,612,86);ring(black,10.7,612,612.6,86);
  section('magazine');
  const spine=[[129,40],[130,10],[137,-18],[148,-45],[164,-69],[184,-90],[202,-107]];
  plate(ink,33,[97,46,161,46,164,7,174,-24,192,-51,226,-83,180,-127,147,-96,127,-67,110,-31,99,4],2);
  plate(black,34,[102,39,156,39,159,6,171,-25,188,-54,220,-83,180,-121,151,-94,131,-65,114,-30,103,3],1.4);
  both(s=>{
    // Flared lacquer cheek plates follow the magazine's bend. A revealed
    // strip of dark steel between each pair catches the contact shadow.
    const at=(i,u,v)=>{
      const [a,h]=spine[i],t=[.036,.16,.31,.49,.69,.82,.82][i];
      return [a+u*Math.cos(t)+v*Math.sin(t),h+u*Math.sin(t)-v*Math.cos(t)];
    };
    for(let i=0;i<6;i++){
      const a=(u,v)=>at(i,u,v),b=(u,v)=>at(i+1,u,v);
      const hem=i===5?-5:0;
      plate(red,2.6,[...a(-23,1),...a(-14,6),...a(5,5),...a(23,-3),
        ...b(23,-6+hem),...b(4,2+hem),...b(-14,3+hem),...b(-22,-1+hem)],.66,s*17.85);
      relief(s,bronze,19.05,.96,[[...b(-21,-2+hem),.05],[...b(-13,1.4+hem),1],[...b(2,.4+hem),.78],[...b(22,-6+hem),.06]]);
    }
    relief(s,carved,19.2,2.3,spine.map(([a,h],i)=>[a,h,i===6?.15:4.5-i*.4]));
    for(let i=1;i<6;i++)for(const k of [-1,1]){
      relief(s,brass,19.1,2.1,[[...at(i,19*k,-13),.08],[...at(i,7*k,-1),1.75],[...at(i,0,11),.12]]);
    }
    for(const k of [-1,1])relief(s,bronze,16.8,1.1,spine.map((_,i)=>[...at(i,k*26,i===6?-5:0),1.22]));
  });
  plate(bronze,39,[174,-122,222,-77,230,-87,182,-132],1.3);
  plate(black,39.3,[178,-128,226,-83,230,-87,182,-132],.65);
  block(ink,39,127,36,71,9,1.3);
  mouth(129,48,65,32,11.9);
  section('action');
  block(steel,6,103,92,102,17,1.3,20);
  pin(ink,5,112,89,32,24);pin(ink,6.7,112,89,41,18);
  for(let i=0;i<5;i++)pin(bronze,6.9,112,89,34+3*i,1.3);
  pin(black,4.9,112,89,50,2);pin(bronze,2.8,112,89,51,1,12);
}
// Orthographic relief depth in the rigid parts' own frame. Exclude the
// moving handle and armour. Both sides share the symmetric casting. The
// filtered height estimates the surrounding lip at two footprint sizes.
let depthMap;
function reliefMap(source){
  if(depthMap)return depthMap;
  const w=1024,h=512,depth=new Uint8Array(w*h);
  for(const part of ['receiver','magazine']){
    const p=source.getObjectByName(part).geometry.attributes.position.array;
    for(let i=0;i<p.length;i+=9){
      if(p[i]+p[i+3]+p[i+6]<=0)continue;
      const x=480-p[i+2]*1500,y=240+p[i+1]*1500;
      const ax=(p[i+2]-p[i+5])*1500,ay=(p[i+4]-p[i+1])*1500;
      const bx=(p[i+2]-p[i+8])*1500,by=(p[i+7]-p[i+1])*1500;
      const det=ax*by-bx*ay;
      if(det<.001)continue;
      const l=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),r=Math.min(w-1,x+Math.max(0,ax,bx));
      const b=Math.max(0,Math.ceil(y+Math.min(0,ay,by))),t=Math.min(h-1,y+Math.max(0,ay,by));
      for(let v=b;v<=t;v++)for(let u=l;u<=r;u++){
        const a=((u-x)*by-(v-y)*bx)/det,c=((v-y)*ax-(u-x)*ay)/det;
        if(a<0||c<0||a+c>1)continue;
        const z=7000*(p[i]*(1-a-c)+a*p[i+3]+c*p[i+6]);
        depth[v*w+u]=Math.min(255,Math.max(depth[v*w+u],Math.round(z)));
      }
    }
  }
  depthMap=new T.DataTexture(depth,w,h,T.RedFormat);
  depthMap.generateMipmaps=true;depthMap.minFilter=T.LinearMipmapLinearFilter;
  depthMap.magFilter=T.LinearFilter;depthMap.needsUpdate=true;
  return depthMap;
}
function coating(phase,source){
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.83,roughness:.34,envMapIntensity:1.07});
  mat.customProgramCacheKey=()=>'zhulong-repousse-2';
  mat.onBeforeCompile=s=>{
    s.uniforms.seatDepth={value:reliefMap(source)};
    s.uniforms.breath=phase;s.uniforms.vein={value:vapour()};s.uniforms.brushedAlloy={value:satinMap()};
    const vary='varying vec4 dragon; varying vec2 dieUV;\n';
    s.vertexShader='attribute float alloy; '+vary+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n dragon=vec4(position*1000.,alloy); dieUV=uv;');
    s.fragmentShader=vary+satinGLSL+'uniform vec4 breath; uniform sampler2D vein,seatDepth;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float zone=dragon.w,t=breath.x,night=breath.y,power=breath.z;
        vec2 uvD=vec2(-dragon.z+.49*dragon.x,dragon.y+.61*dragon.x);
        vec3 satin=brushing(dragon.xyz);
        float grain=texture2D(vein,uvD*vec2(.009,.055)).r;
        float ridge=texture2D(vein,uvD*.014+grain*.039).r;
        float wave=pow(.5+.5*cos(uvD.x*.027+uvD.y*.037-3.7*t+ridge),6.);
        float fissure=abs(ridge-.53+.067*satin.b);
        float veinD=1.-smoothstep(.001,.009+min(.034,fwidth(fissure)),fissure);
        bool armour=zone>7.5, enamel=(zone>.5&&zone<1.5)||armour;
        bool hide=zone>3.5&&zone<4.5, copper=zone>5.5&&!armour;
        float scratch=max(0.,satin.g);
        float finish=.91+.36*satin.r+.33*satin.b+.52*(grain-.5)+.5*scratch;
        float patina=smoothstep(.43,.94,ridge-.24*satin.b);
        float reliefD=0.;
        if(enamel){
          vec3 lacquer=mix(vec3(.028,.0013,.003),vec3(.157,.005,.008),smoothstep(.12,.90,ridge+.27*satin.b));
          float seat=armour?1.-.77*smoothstep(.5,.98,dieUV.y):.91;
          diffuseColor.rgb=(lacquer+vec3(.077,.021,.007)*veinD)*seat*finish*(1.-night*.51);
        }else if(hide){
          float weave=sin(uvD.x*6.2+uvD.y*7.)*sin(uvD.x*6.2-uvD.y*7.);
          diffuseColor.rgb*=finish*(1.+weave*.36);
        }else{
          diffuseColor.rgb*=finish*(1.-patina*(copper?.51:.26));
          diffuseColor.rgb+=vec3(.027,.021,.015)*scratch;
          if(zone>6.5){
            // Alternating returned scrolls with a fine polished lip. Fade
            // the recessed lines when the die is smaller than a pixel.
            float u=dieUV.x*.73,v=dieUV.y;
            float scroll=abs(v-.31*sin(u)-.075*sin(u*3.));
            float petal=abs(length(vec2((fract(u/3.14159)-.5)*1.46,v+.24*sin(u)))-.26);
            float groove=min(min(scroll,petal),abs(abs(v)-.62));
            float pixel=max(fwidth(v),.45*fwidth(u));
            reliefD=(1.-smoothstep(.018,.056+min(.125,pixel),groove))*(1.-smoothstep(.1,.58,pixel));
            diffuseColor.rgb*=mix(.83,1.47,smoothstep(.64,.84,abs(v)))*(1.-.77*reliefD);
          }
        }
      `)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(
        (hide?.77:enamel?.235:copper?.315:.37)+satin.b*.105+satin.r*.156-scratch*.12+
        .13*reliefD+(enamel?.025:.11)*patina,.17,.84);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=hide?.07:enamel?.34:copper?.87:.77;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float surfaceHeight=.044*satin.r+.08*scratch+.13*reliefD+.06*grain;
        vec3 dp=dFdx(vViewPosition),dq=dFdy(vViewPosition);
        dp/=max(length(dp),1e-8);dq/=max(length(dq),1e-8);
        normal=normalize(normal+(dp*dFdx(surfaceHeight)+dq*dFdy(surfaceHeight))*(enamel?.45:1.));
      `)
      .replace('#include <opaque_fragment>',`
        vec3 fire=mix(vec3(1.,.085,.008),vec3(1.,.39,.043),wave);
        // Roll the broad studio highlights off before the view pass. Leave
        // the emissive channels out of this shoulder so the iris stays clear.
        float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
        float shoulder=copper?.64:(enamel?.47:.105);
        vec2 seatUV=(vec2(480.5,240.5)+vec2(-dragon.z,dragon.y)*1.5)/vec2(1024.,512.);
        float closeD=textureLod(seatDepth,seatUV,1.65).r*(255./7.);
        float farD=textureLod(seatDepth,seatUV,3.35).r*(255./7.);
        float flank=smoothstep(12.,18.,abs(dragon.x))*(1.-smoothstep(295.,345.,-dragon.z));
        float contact=flank*(.46*smoothstep(.14,1.78,closeD-abs(dragon.x))+.32*smoothstep(.55,3.6,farD-abs(dragon.x)));
        float excess=max(0.,peak-shoulder);
        float compressed=min(peak,shoulder)+excess/(1.+excess*(copper?1.2:enamel?1.75:7.7));
        outgoingLight*=compressed/max(peak,.00001)*(1.-contact);
        if(copper)outgoingLight*=.87-.36*reliefD-.22*patina;
        else if(!enamel)outgoingLight*=.82-.17*patina;
        if(enamel){
          outgoingLight*=vec3(.97,.74,.71);
          float wake=smoothstep(.13,.62,power-.0011*max(0.,-dragon.z-210.));
          float edge=armour?pow(smoothstep(.53,.94,dieUV.y),3.):0.;
          outgoingLight+=fire*((.009+.155*night+.17*wake)*veinD*(.15+wave)+edge*(.034+.55*wake+.26*night));
        }else if(zone>1.5&&zone<2.5){
          outgoingLight=fire*(.48+power*2.5+night+wave*.55)*breath.w;
        }else if(zone>2.5&&zone<3.5){
          vec2 p=vec2((-dragon.z-171.)/19.,(dragon.y-83.-.28*(dragon.z+171.))/6.55);
          float slit=smoothstep(.1,.153,abs(p.x)+.12*p.y*p.y);
          float lids=1.-smoothstep(breath.w-.33,breath.w,abs(p.y)+.62*p.x*p.x);
          vec3 iris=mix(vec3(2.5,.87,.042),vec3(.46,.04,.003),smoothstep(.02,.92,length(p)));
          float rays=sin(atan(p.y,p.x+.00001)*31.+ridge*4.);
          outgoingLight=outgoingLight*.16+iris*slit*lids*(.86+power)*(.68+.44*grain+.13*rays);
        }
        #include <opaque_fragment>`);
  };
  return mat;
}
function lens(group){
  const shape=(s,p=0)=>{
    s.moveTo(-21-p,-13-p);s.lineTo(-21-p,2);
    s.lineTo(-14-p,14+p);s.lineTo(14+p,14+p);s.lineTo(21+p,2);
    s.lineTo(21+p,-13-p);s.closePath();return s;
  };
  const {height,station}=dragonOptic;
  function place(g,m,z,name){
    const mesh=new T.Mesh(g,m);mesh.name=name;
    mesh.position.set(0,height,-station+z);group.add(mesh);
  }
  for(const [outside,inside,depth,z,color] of [[3.4,.35,16,-8,ink],[2.25,.95,.58,8.36,bronze]]){
    const frame=shape(new T.Shape(),outside);frame.holes.push(shape(new T.Path(),inside));
    place(new T.ExtrudeGeometry(frame,{depth,bevelSize:.33,bevelThickness:.34,bevelSegments:2}),
      new T.MeshStandardMaterial({color,metalness:.88,roughness:.57,envMapIntensity:.29}),z,'dragon-brow');
  }
  const aim={value:0};
  const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{aim},
    vertexShader:`varying vec2 xy; void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float aim; varying vec2 xy;
      void main(){
        float r=length(xy),arc=(1.-smoothstep(.095,.31,abs(r-5.))) * smoothstep(.7,2.,abs(xy.x)) * smoothstep(.15,1.,xy.y+4.5);
        float dotD=1.-smoothstep(.24,.55,r);
        float f=(arc+dotD)*aim;
        gl_FragColor=vec4(mix(mix(vec3(.29,.075,.016),vec3(.96,.44,.09),smoothstep(-14.,14.,xy.x*.3-xy.y)),vec3(1.,.84,.33),f),.044+.33*(1.-aim)+.17*smoothstep(9.,19.,r)+.91*f);
        #include <colorspace_fragment>
      }`});
  place(new T.ShapeGeometry(shape(new T.Shape())),glass,0,'dragon-sight');
  return aim;
}
export function dragonRig(view,source){
  const group=new T.Group(),badge=new T.Group();
  group.name='zhulong';group.scale.setScalar(.001);view.body.add(group);
  view.body.getObjectByName('magazine').add(badge);
  const aim=lens(group),phase={value:new T.Vector4()},m=coating(phase,source);
  const scales=[];
  for(let i=0;i<5;i++){
    const mesh=new T.Mesh(source.getObjectByName('scale'+i).geometry,m);
    mesh.name='dragon-scale-'+i;mesh.scale.setScalar(1000);scales.push(mesh);group.add(mesh);
  }
  let last=-1,shade=0,level=0;
  return {group,badge,mats:view.parts.map(()=>m),step(t,stage,fx){
    const dt=last<0?1:Math.min(.1,Math.max(0,t-last));last=t;
    const ramp=T.MathUtils.smoothstep,clip=view.clip;
    const p=clip?view.seconds/view.duration(clip):0;
    const draw=clip==='select',rack=clip==='reload',survey=view.zeusDisplay||0;
    const pulse=clip?.startsWith('fire')?Math.exp(-7*p):0;
    const open=draw?ramp(p,.24,.53):rack?1-.82*ramp(p,.1,.23)*(1-ramp(p,.48,.56)):1;
    shade=T.MathUtils.damp(shade,view.zeusShade||0,5,dt);
    level=T.MathUtils.damp(level,stage*.25,7,dt);
    aim.value=ramp(view.zeusAim||0,.58,.98);
    const power=(level*.95+.64*survey+pulse*.51)*(1-.92*aim.value);
    phase.value.set(fx?t:0,fx?shade:0,fx?power:0,fx?open:1);
    scales.forEach((mesh,i)=>{
      const lead=i*.067;
      const unlock=draw?ramp(p,.32+lead,.45+lead):rack?ramp(p,.49+lead*.38,.55+lead*.38):1;
      const awake=ramp(level,.165+.177*i,.25+.18*i);
      const charge=fx?unlock*(.37+awake*3.5+level*1.45+survey*2.5+pulse*1.14+.37*Math.sin(3*t-i*.87))*(1-aim.value):0;
      mesh.position.y=charge*(.8+i*.07);
      mesh.position.z=charge*.13*(2-i);
      // Flare outwards at the free edge and hinge at the base of each scale.
      mesh.rotation.x=charge*.008;
      mesh.position.y-=Math.sin(mesh.rotation.x)*(206+37*i);
      mesh.position.z-=Math.sin(mesh.rotation.x)*90;
    });
  }};
}
