// A workshop of profile extrusions, turned sections, fasteners and milled ribs.
// Coordinates (forward,height,offset) in mm from the grasping hand.
import {carveDragon,dragonAlloy} from './editions/zhulong.js';
import * as T from 'three';
import {machineFinish,viewFinish} from './original_grain.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const zoneId=Object.freeze({bare:0,frame:1,cover:2,rear:3,fore:4,trim:5,mag:6,grip:7,optic:8});
const steel=0x64707e, iron=0x44505b, black=0x252d33, edge=0x92a2ac,
  bright=0xc9d0cf, deep=0x0c1115, brass=0xcd9847, wood=0xc57642, rubber=0x393937, lacquer=0x384148;
const layouts={ // front station, length, upper datum, total elevation, width
  ak:[615,900,136,262,50],cfv_m4a1:[592,835,159,272,66],
  cfv_deagle:[211,267,98,172,40],barrett:[1080,1390,212,385,114],knife:[385,497,103,215,40],
};
const cache=new Map();
function build(id,hi,splitMagazine,forged=false) {
  const root=new T.Group(), batches=new Map();
  const firearm=hi&&['ak','cfv_m4a1','barrett','cfv_deagle'].includes(id);
  const satin=id==='cfv_deagle',precision=satin||id==='cfv_m4a1'||id==='barrett';
  const metals=satin?
    new Map([[steel,0xaaa9a4],[edge,0xe2e0d6],[iron,0x656561],[black,0x222326],
      [rubber,0x242426],[lacquer,0x303032]]):
    new Map([[steel,0x606773],[edge,0x919599],[iron,id==='barrett'?0x3d4550:0x3b4047],
      [black,0x1e2124],[rubber,0x232528],[lacquer,0x30343a]]);
  let zone='receiver',emptyCount;
  // One tag per cut, before the parts are batched. Shared positions, UVs,
  // magazine ranges and contact geometry stay identical for every finish.
  let surface=zoneId.bare;
  function emit(g,col){
    const key=hi||(splitMagazine&&zone==='magazine')?zone:'receiver';
    if(!batches.has(key))batches.set(key,[]);
    const c=new T.Color(precision?(metals.get(col)??col):col),p=g.attributes.position,n=g.attributes.normal;
    const rgb=new Float32Array(p.count*3),uv=new Float32Array(p.count*2),v=new Float32Array(p.count*3);
    // Separate actual shoulder facets from the rolled parts. A brushed
    // cylinder should not acquire a pair of white stripes at 45 degrees.
    const finish=firearm?new Uint8Array(p.count*3):null;
    const dielectric=col===rubber||col===lacquer||col===wood||col===0x723c2a||col===0x783819||col===0x4e7e8c;
    const grade=dielectric?0:col===deep?22:col===black?64:col===iron?116:col===steel?176:col===brass?225:232;
    const [front,len,top,height,width]=layouts[id]||[35,70,90,180,70];
    for(let i=0;i<p.count;i++){
      const a=-p.getZ(i),h=p.getY(i),x=p.getX(i);
      const u=id==='knife'?(front-h)/len:(front-a)/len;
      const t=id==='knife'?(a+top)/height:(top-h)/height;
      const normal=Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)));
      // Rolled surfaces use their actual smooth normals. Brightening their
      // 45 degree points like milled chamfers leaves stripes on the optics.
      const bevel=hi&&g.type!=='ExtrudeGeometry'?0:(1-normal)*1.86;
      const burnish=col===wood||col===lacquer||col===rubber?.39:1.22;
      const age=1+(hi?.034:.053)*Math.sin(a*1.31+h*.965+x*.613);
      const light=(.90+.10*n.getY(i))*(1+bevel*burnish)*age;
      const tangent=a+x*.52+2.3*h, plane=h+.51*x;
      if(finish){
        const side=Math.abs(n.getX(i));
        const shoulder=g.type==='ExtrudeGeometry'?4*side*(1-side):0;
        finish[3*i]=grade;
        finish[3*i+1]=Math.round(255*shoulder);
        finish[3*i+2]=zone==='magazine'?255:zone==='action'?128:0;
      }
      const gain=firearm&&grade?(.91+.09*n.getY(i))*(.72+.28*age):precision?(.84+.16*n.getY(i))*(1+bevel*.62)*(.65+.35*age):light;
      rgb.set([c.r*gain,c.g*gain,c.b*gain],3*i);
      const tex=col===wood?[a/292+x/128,(432+plane*.93-50)/1024]:
        col===rubber?[tangent/390,(680+(plane-55)*.8)/1024]:
        col===lacquer?[(a+x)/300,(914+plane*.28)/1024]:
        [(a+x*.61)/338,(159+(plane-73)*.56)/1024];
      // Keep longitudinal brush marks on the long flats. Wrap onto
      // upper planes and end caps without pulling dots into vertical bars.
      if(precision&&col!==rubber&&col!==lacquer){
        tex[0]=(a+.48*x)/188;
        tex[1]=(157+114*Math.sin((h-65+x*.71)/94))/1024;
      }
      if(satin&&col===rubber){
        tex[0]=(a+.66*x)/134;
        tex[1]=(680+(h+22)*2.4+x*.32)/1024;
      }
      if(hi&&col===wood)tex[1]=(427+(h-58)*.87+x*.65)/1024;
      if(col===0x4e7e8c)tex[1]=.985; // optic coating
      uv.set(tex,2*i);v.set([u,t,x/width],3*i);
    }
    if(forged&&id==='ak')g.setAttribute('alloy',new T.BufferAttribute(new Uint8Array(p.count).fill(dragonAlloy(col)),1));
    g.scale(.001,.001,.001);
    if(finish){
      g.setAttribute('forgeProfile',new T.BufferAttribute(finish,3,true));
      const part=col===deep||col===brass||col===0x4e7e8c?zoneId.bare:surface;
      g.setAttribute('serviceZone',new T.BufferAttribute(new Uint8Array(p.count).fill(part),1));
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('atelierPos',new T.BufferAttribute(v,3));
    batches.get(key).push(g.index?g.toNonIndexed():g);
  }
  // Extrude the wall and its apertures together, including the inner
  // returns. Through-holes stay open in the low-detail world silhouette.
  function pierced(col,w,xy,slots,b=.65,x=0){
    const shape=new T.Shape();
    for(let i=0;i<xy.length;i+=2)shape[i?'lineTo':'moveTo'](xy[i],xy[i+1]);
    shape.closePath();
    for(const [a,y,l,h,r=Math.min(l,h)*.46] of slots){
      const hole=new T.Path(),u=a-l/2,v=y-h/2;
      hole.moveTo(u+r,v);hole.lineTo(u+l-r,v);hole.quadraticCurveTo(u+l,v,u+l,v+r);
      hole.lineTo(u+l,v+h-r);hole.quadraticCurveTo(u+l,v+h,u+l-r,v+h);
      hole.lineTo(u+r,v+h);hole.quadraticCurveTo(u,v+h,u,v+h-r);
      hole.lineTo(u,v+r);hole.quadraticCurveTo(u,v,u+r,v);hole.closePath();
      shape.holes.push(hole);
    }
    const k=hi?b:0;
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*k,bevelEnabled:hi,bevelSize:k,
      bevelThickness:k,bevelSegments:1,curveSegments:hi?3:1});
    g.rotateY(Math.PI/2);g.translate(x-w*.5+k,0,0);emit(g,col);
  }
  function plate(col,w,xy,b=1.4,x=0,round=false){
    const shape=new T.Shape();
    shape.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)shape.lineTo(xy[i],xy[i+1]);
    b=hi?Math.min(w*.39,b):0;
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*b,bevelEnabled:b>0,
      bevelSize:b,bevelThickness:b,
      bevelSegments:firearm&&round?3:1,curveSegments:1});
    g.rotateY(Math.PI/2);g.translate(x-w*.5+b,0,0);emit(g,col);
  }
  function block(col,w,a,h,l,d,b=1,x=0,round=false) {
    const r=Math.min(hi?b:0,d*.24,l*.24,w*.24);
    const i=l/2-r,j=d/2-r;
    plate(col,w,[a-i,h+j,a+i,h+j,a+i,h-j,a-i,h-j],r,x,round);
  }
  function tube(col,r,a,h,a2,h2,x=0,r2=r,n=hi?24:10){
    const g=new T.CylinderGeometry(r2,r,Math.hypot(a2-a,h2-h),n);
    g.rotateX(Math.atan2(a-a2,h2-h));g.translate(x,(h+h2)/2,-(a+a2)/2);emit(g,col);
  }
  function ring(col,r,a,b,h=85,x=0){tube(col,r,a,h,b,h,x)}
  function pin(col,r,a,h,x,w,n=hi?14:6){
    const g=new T.CylinderGeometry(r,r,w,n);
    g.rotateZ(Math.PI*.5);g.translate(x,h,-a);emit(g,col);
  }
  // Counterbored socket heads. A narrow turned shoulder leads to a
  // hexagonal drive with six real inner faces, down to the black seat.
  function screws(w,list,r=3){
    const saved=surface;surface=zoneId.bare;
    for(const [a,h] of list){
      pin(black,r+1.1,a,h,0,w,firearm?9:hi?14:6);
      if(!hi)continue;
      if(!firearm){
        pin(edge,r,a,h,0,w+1.3);pin(deep,r*.60,a,h,0,w+1.5,6);continue;
      }
      const shoulder=[],face=[],socket=[];
      for(const sign of [-1,1]){
        function point(i,depth,rad){
          const phi=sign*(i*Math.PI/6+.07*(a+h));
          return [sign*(w*.5+depth),h+rad*Math.cos(phi),-a+rad*Math.sin(phi)];
        }
        const rim=i=>point(i,.87,r*.84),hole=i=>point(i,.87,r*.49);
        for(let i=0;i<12;i++){
          const p=point(i,-.08,r),q=point(i+1,-.08,r);
          shoulder.push(...p,...q,...rim(i),...rim(i),...q,...rim(i+1));
          if(i%2)continue;
          const u=hole(i),v=hole(i+2),s=point(i,-.04,r*.49),t=point(i+2,-.04,r*.49);
          face.push(...rim(i),...rim(i+1),...u,...u,...rim(i+1),...v,...v,...rim(i+1),...rim(i+2));
          socket.push(...u,...v,...s,...s,...v,...t);
        }
      }
      for(const [points,tone] of [[shoulder,edge],[face,steel],[socket,black]]){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
        emit(g,tone);
      }
    }
    surface=saved;
  }
  // Stencil cut from an original, narrow shop alphabet. Strokes are geometry
  // on the actual part, with no billboards, font files or secondary passes.
  const alphabet={
    A:'0005162520 0222',D:'00061625211000',G:'260600202313',L:'060020',
    T:'0626 1610',
    M:'0006132620',F:'000626 0323',K:'0006 260320',E:'26060020 0323',
    S:'26060503232000',R:'0006262303 0320',
    '0':'0006262000','1':'05161610','2':'062623030020','3':'06262000 0323',
    '4':'060323 2620','5':'260603232000','6':'260600202303',
    '7':'062610','8':'0006262000 0323','9':'0323260603 232000','-':'0323',
    '/':'0026','.':'1011'
  };
  function stamp(text,size,col,place){
    const vertices=[];
    function face(a,b,c){vertices.push(...a,...b,...c)}
    for(let i=0;i<text.length;i++){
      const strokes=alphabet[text[i]];
      if(!strokes)continue;
      for(const path of strokes.split(' ')){
        for(let j=2;j<path.length;j+=2){
          const u=(i-(text.length-1)/2)*4.45;
          const x=u+1.47*(+path[j-2]-1),y=path[j-1]-3;
          const dx=1.47*(path[j]-path[j-2]),dy=path[j+1]-path[j-1];
          const k=.375/Math.max(.01,Math.hypot(dx,dy));
          const point=(f,side)=>place((x+dx*f-dy*k*side)*size/6,(y+dy*f+dx*k*side)*size/6);
          const a=point(-k,-1),b=point(1+k,-1),c=point(1+k,1),d=point(-k,1);
          face(a,b,c);face(a,c,d);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();emit(g,col);
  }
  function mark(text,a,h,x,size,col=0xa8ab9f){
    const saved=surface;surface=zoneId.bare;
    stamp(text,size,col,(du,dv)=>[x,h+dv,-a-Math.sign(x)*du]);
    surface=saved;
  }
  // Recessed channels and raised shoulders cradling the first visible round.
  // All additions go into the movable magazine, in receiver coordinates.
  // The ammunition is a terminal vertex range so an empty mag can be shown
  // without switching materials or detaching a mesh during a reload.
  function mouth(a,h,length,width,d,slim=false){
    surface=zoneId.bare;
    const r=d*.5, half=width*.5, rear=a-length*.5, front=a+length*.5;
    const wall=Math.min(2.25,width*.1);
    block(deep,width-1,a,h+1,length-1,2,.35);
    for(const s of [-1,1]){
      const x=s*(half-wall*.5);
      plate(steel,wall,[rear,h-1,rear,h+d*.97,rear+length*.38,h+d*.93,
        rear+length*.53,h+d*.61,front-1,h+.37*d,front,h-1],.39,x);
      block(iron,wall+.6,a,h-2,length-2,3.1,.64,x);
      const inside=slim?3.8:r*1.24;
      block(iron,half-inside,rear+length*.22,h+d*.935,length*.44,wall,.53,s*(half+inside)*.5);
      tube(edge,.68,rear,h+d*.94,rear+length*.43,h+d*.94,s*inside,.59,8);
    }
    block(iron,width-1,rear,h+1.5,wall,5.7,.54);
    block(steel,width-1,front,h+1,wall,4.5,.39);
    // Narrow contact reveal between feed opening and upper cover.
    block(black,width+.42,a,h-4,length-.54,1.65,.34);
    emptyCount=batches.get(zone).reduce((sum,g)=>sum+g.attributes.position.count,0);
    function round(x,y,back,radius,n){
      const end=front-1.5, span=end-back, shoulder=back+span*(slim?.64:.56);
      const jacket=0xd88855,caseTone=0xdfad65,neck=slim?r*.98:r*.72;
      const turn=(c,start,stop,u,v=u)=>tube(c,u,start,y,stop,y,x,v,n);
      turn(brass,back,back+1.25,radius);
      turn(0x785233,back+1.25,back+2.1,radius*.83);
      turn(caseTone,back+2.1,shoulder,radius,radius*.96);
      turn(brass,shoulder,shoulder+span*.09,radius*.96,neck);
      const seal=shoulder+span*.16;
      turn(caseTone,shoulder+span*.09,seal,neck);
      turn(0xad6942,seal,seal+.4,neck*.93);
      turn(jacket,seal+.4,seal+(end-seal)*.61,neck*.92,neck*(slim?.79:.65));
      turn(0xbe774c,seal+(end-seal)*.61,end,neck*(slim?.79:.65),neck*(slim?.42:.1));
    }
    if(!slim)round(r*.92,h+.27*d,rear+2.7,r*.97,10);
    round(slim?0:-r*.91,h+d*.59,rear+1.68,r,16);
  }
  function handle(col=rubber,trim=iron){
    plate(col,33,[-35,-55,-23,-14,-18,22,-30,44,20,50,24,37,15,15,11,-5,7,-51],3);
    plate(trim,37,[-39,-57,-37,-49,9,-45,10,-52,1,-58],1);
    if(hi){
      plate(black,34,[-31,-43,-20,-10,-14,25,13,27,2,-42],1);
      plate(col,36,[-28,-39,-18,-6,-10,20,9,21,-2,-37],1);
      screws(37,[[-11,-30]],3);
      for(let i=0;i<4;i++)block(iron,34,-4-i*1.5,12-i*12,30,1.15,.4);
    }
  }
  function fingerBow(start,end,top,base,col=black){
    plate(col,12,[start,top,start+5,top,start+5,base+10,start+12,base+5,
      end-5,base+5,end-3,base+9,end-3,top,end+2,top,end+2,base+5,end-2,base,start+6,base,start,base+7],1);
    plate(steel,9,[start+13,top+1,start+24,top+2,start+18,top-15,start+21,base+11,start+27,base+6,
      start+19,base+7,start+13,top-15],.7);
  }
  function collar(a,span,r,h=85){
    tube(black,r-2,a,h,a+2,h,0,r);
    ring(iron,r,a+2,a+span-2,h);
    tube(steel,r,a+span-2,h,a+span,h,0,r-1.4);
  }
  function annular(col,a,h,r,s,segments=24,x=0){
    const g=new T.TorusGeometry(r,s,hi?8:4,hi?segments:12);
    g.translate(x,h,-a);emit(g,col);
  }
  function frontSight(a,h,broad){
    plate(iron,15,[a-38,h+1,a-12,h+46,a-5,h+48,a-24,h+1],1);
    plate(iron,18,[a-8,h-5,a-8,h+44,a+6,h+44,a+12,h-5],1.5);
    block(black,24,a,h+44,21,6);
    for(const sign of [-1,1]){
      plate(iron,4,[a-12,h+46,a+8,h+46,a+4,h+61,a-6,h+61],1,sign*9);
    }
    block(edge,3,a-2,h+52,6,12,.35);
    if(hi)block(bright,2.9,a-2,h+58,6.2,2,.22);
    collar(a-20,37,broad?17:15,h);
    screws(35,[[a-11,h],[a+8,h]],2.7);
  }
  function walnut(stations){
    const p=[],idx=[],N=24,shape=v=>Math.sign(v)*Math.pow(Math.abs(v),.69);
    for(let j=0;j<stations.length;j++){
      const [a,h,w,d]=stations[j];
      for(let i=0;i<N;i++){
        const t=i*Math.PI*2/N;
        p.push(shape(Math.sin(t))*w,h+shape(Math.cos(t))*d,-a);
        if(!j)continue;
        const u=(j-1)*N+i,b=(j-1)*N+(i+1)%N;
        idx.push(u,b,u+N,b,b+N,u+N);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(idx);g.computeVertexNormals();emit(g,wood);
  }
  function ak(){
    // Splayed comb, dark steel butt-plate and a tapered walnut chase.
    surface=zoneId.rear;
    plate(wood,43,[-274,-21,-271,80,-248,85,-181,85,-137,89,-104,95,-74,90,-55,70,-64,49,
      -108,47,-145,32,-232,-10],4.6);
    surface=zoneId.bare;
    plate(iron,47,[-285,-24,-281,83,-271,84,-274,-22],1.5);
    plate(steel,45,[-92,92,-52,92,-50,50,-81,49],1.9);
    if(hi){
      surface=zoneId.rear;
      plate(0x7a3e20,45,[-229,64,-174,69,-124,75,-129,67,-221,54],1);
      surface=zoneId.bare;
      plate(black,46,[-260,29,-233,31,-233,40,-260,38],1.6);
      screws(48,[[-277,73],[-277,-9],[-84,66]],3);
    }
    surface=zoneId.grip;
    handle(0x723c2a,black);
    surface=zoneId.bare;
    fingerBow(11,75,45,6);
    // Receiver folds, centred cover, stepped rails and recoil spring catch.
    surface=zoneId.frame;
    plate(iron,43,[-73,80,-70,96,217,96,225,72,213,42,10,41,-20,32,-55,40],2.2,0,true);
    block(steel,46,68,76,282,7,1.2,0,true);
    block(black,45,68,73.3,281,2.6,.6);
    surface=zoneId.cover;
    ring(iron,20.5,-62,175,92);
    block(black,42,52,86,232,10,1.5);
    surface=zoneId.bare;
    block(steel,26,-63,94,10,23,2);
    block(black,18,-69,96,11,14,1.5);
    for(const a of [-40,43,117]){
      collar(a,6.4,21.5,92);
    }
    if(hi){
      plate(black,1.4,[19,55,14,65,17,69,140,69,140,63,97,55],.6,-21.7);
      plate(steel,2.6,[21,58,16,65,23,66,136,66,97,58],.5,-22.5);
      plate(steel,2,[99,52,155,53,155,58,101,59],.35,-22.6);
      plate(black,2,[-56,80,115,81,139,94,-50,94],.35,21.6);
      block(steel,46,116,68,48,1.3,.25);
      for(let j=0;j<10;j++)block(edge,8,-69,90+1.1*j,11.5,.44,.12);
    }
    screws(46,[[-51,54],[-28,68],[0,58],[12,51],[54,64],[177,63],[196,67],[185,54]],3.5);
    // Leaf tangent sight. The stepped notch leaves a real central gap.
    plate(black,38,[137,87,157,120,196,120,222,108,224,84],2);
    plate(steel,26,[140,120,198,116,207,121,141,126],.7);
    block(iron,33,175,122,19,11);
    for(const sign of [-1,1]) block(black,12,139,126,12,10,.8,sign*9);
    if(hi)for(let i=0;i<6;i++)block(bright,i%2?8:13,149+4*i,126-i*.31,1,1,.15);
    // Fore-end halves enclosing gas piston tube, ferrules, cooling scallops.
    ring(black,10,193,589);
    tube(iron,12,200,107,424,105);
    if(hi){
      surface=zoneId.fore;
      walnut([[212,70,17,12],[220,69,21,16],[232,67,23,18],[242,66,24.4,19],
        [265,66,22.7,19],[308,67,21,17.7],[337,68,22.4,17],[353,68,22,16],
        [365,71,20,15],[376,72,18,11]]);
      walnut([[222,105,16,11],[230,106,19.5,14],[243,109,21,14],[257,109,21,14.2],
        [285,108,20.4,13.8],[329,107,19.6,13.3],[346,106,19,12],[357,105,15,10]]);
      surface=zoneId.trim;
      for(const a of [229,351]){
        block(iron,42,a,104,9,21,2);
        tube(iron,18.1,a-5,105,a+5,105,0,18);
      }
    }else{
      plate(wood,47,[211,82,219,52,246,47,354,52,379,64,382,82],3.6);
      plate(wood,42,[222,97,227,118,254,122,330,119,359,113,361,95],3.5);
    }
    surface=zoneId.bare;
    block(iron,49,219,72,13,42,2);
    block(black,48,374,74,14,37,1.2);
    for(const a of [230,353])collar(a,10,18,104);
    if(hi){
      for(const s of [-1,1]){
        surface=zoneId.fore;
        plate(0x783819,4,[247,64,256,62,324,65,342,69,321,70,252,71],.45,s*20.55);
        surface=zoneId.bare;
        for(let i=0;i<4;i++)block(black,3,260+i*25,93,15,5,1,s*16.5);
      }
      // Spring latch at the fore-stock and a machined ramp on the sight.
      screws(49,[[375,73],[217,72]],3.2);
      pin(steel,8,165,108,0,40,20);
      pin(iron,6.5,165,108,0,42,20);
      pin(black,3.8,165,108,0,43,6);
      block(iron,34,174,128,16,3,1);
      for(let j=0;j<6;j++)block(steel,32,168+j*2.4,129.8,1.1,1.3,.32);
      // Left receiver reinforcement rib and inspection stamp.
      plate(black,1,[7,83,17,82,109,82,119,86,108,92,9,92],.6,-21.74);
      plate(iron,1,[11,85,24,84,106,84,114,86,105,90,14,90],.37,-22.2);
      mark('AK-47',63,87,-22.78,4.3);
      mark('74-036',149,64,-21.61,4.7);
      plate(steel,3,[69,33,71,23,79,14,86,17,81,36,85,43,69,43],.75,-9);
      pin(iron,5,77,38,0,27);
      pin(edge,3.35,77,38,0,28,10);
      block(black,14,83,17,8,10,1.4);
      for(let j=0;j<3;j++)block(steel,16,84,14+j*3,9,1,.33);
    }
    block(steel,31,406,96,31,40);
    tube(black,11,413,107,448,85);
    ring(steel,4,369,570,61);
    collar(441,18,14);frontSight(554,85,false);
    collar(571,21,13);ring(iron,12,591,614.7);ring(deep,8,614.8,615);
    if(hi){
      for(const sign of [-1,1]){
        ring(0xccb895,1.68,132.7,135,126,sign*8.6);
        // Fold and shadow line on each side of the top cover.
        ring(steel,1.3,-53,158,104,sign*16.4);
        ring(black,1.4,-53,158,102,sign*17.5);
        plate(iron,3,[-64,58,-54,69,-34,70,-33,60,-40,52,-58,52],.5,sign*22.5);
        plate(steel,1,[-15,56,1,57,10,65,-11,66],.2,sign*22.1);
      }
      surface=zoneId.cover;
      for(let j=0;j<3;j++)ring(steel,.85,-52,156,111.6,-4+j*4);
      surface=zoneId.bare;
      ring(black,8,-78,-70,96);
      ring(steel,5.25,-78.4,-76,96);
      ring(black,3,-78.8,-78.4,96);
      // Polished catch wrapped around the rear spring guide.
      annular(steel,-65,92,18.4,1.9,32);
    }
    // Arced pressed-steel magazine. Every channel follows the same bend.
    zone='magazine';surface=zoneId.mag;
    plate(black,32,[97,46,161,46,164,7,174,-24,192,-51,226,-83,180,-127,147,-96,127,-67,110,-31,99,4],2);
    plate(iron,33.8,[100,39,157,39,159,6,171,-25,188,-54,220,-83,180,-121,
      151,-94,131,-65,114,-30,103,3],1.2);
    for(const d of [0,1,2,3]){
      const a=107+d*13;
      plate(steel,35,[a,32,a+5,32,a+9,-3,a+21,-38,a+42,-69+d*7,189+d*9,-107+d*9,
        185+d*9,-111+d*9,a+38,-73+d*7,a+16,-39,a+4,-6],.65);
    }
    surface=zoneId.trim;
    plate(steel,37,[175,-124,223,-79,230,-87,182,-132],.9);
    surface=zoneId.bare;
    block(iron,38,127,33,71,9,1.3);
    if(hi){
      // Crimped spine and inspection dimples run down the arch.
      plate(iron,12,[97,41,99,-5,108,-32,125,-69,146,-99,178,-128,180,-124,
        151,-94,130,-66,114,-30,103,2,101,42],1);
      for(const [a,h] of [[130,-40],[143,-68],[161,-89]])screws(34.8,[[a,h]],1.8);
      mouth(129,48,65,32,11.9);
    }
    zone='action';surface=zoneId.bare;
    block(steel,6,103,92,102,17,1.3,20);
    pin(iron,5,112,96,32,24);
    block(iron,16,111,96,24,10,1.8,42);
    if(hi){
      plate(black,25,[60,85,74,82,125,82,133,86,133,94,59,94],1,15.4);
      pin(iron,7.5,112,96,26,11,18);
      pin(steel,4.8,112,96,50,2,12);
      pin(black,2.6,112,96,51.4,.9,6);
    }
    if(hi)for(let i=0;i<5;i++)block(black,16.7,106+i*3,95,1.5,10.6,.35,42);
  }
  // Zeus uses its own three moving assemblies. Mounting datums are shared
  // with the field rig so no second arm skeleton or gameplay offsets are needed.
  function olympian(){
    const gilt=0xeab563,carbon=0x192644,titanium=0x94a4c5;
    handle(rubber,gilt);fingerBow(12,68,39,4,carbon);
    surface=zoneId.rear;
    // Forked butt with an open heel, cheek rest and a compressible recoil pad.
    ring(black,15,-217,-10);
    plate(carbon,42,[-233,99,-213,110,-139,110,-76,97,-76,70,-131,51,-218,43,-234,51],2.2,0,true);
    plate(iron,46,[-232,103,-207,111,-139,111,-84,101,-110,98,-213,99],1.1);
    pierced(black,35,[-237,8,-237,81,-213,73,-206,24,-127,54,-91,58,-108,42,-197,6],
      [[-207,16,16,6,2]],.84);
    plate(rubber,48,[-246,14,-245,95,-240,106,-231,104,-230,8,-240,6],2);
    for(let i=0;i<14;i++)block(iron,45,-245,15+6*i,2.6,2,.48);
    for(const s of [-1,1]){
      plate(gilt,2.1,[-219,19,-199,16,-123,48,-105,48,-119,41,-199,10,-219,13],.45,18*s);
      pin(black,6,-223,28,s*18,5);pin(gilt,2.6,-223,28,s*21,1,8);
    }
    for(let i=0;i<4;i++)ring(i===0?gilt:steel,17,-74+5*i,-71+5*i);
    collar(-55,24,21);
    surface=zoneId.frame;
    plate(carbon,43,[-36,97,-15,106,150,102,163,86,151,44,95,31,74,16,61,38,20,41,-23,30,-36,57],2,0,true);
    plate(iron,50,[63,57,78,66,154,64,151,17,142,9,73,9,69,34],1.8,0,true);
    plate(gilt,53,[68,16,149,16,152,10,145,7,70,7],.65);
    block(black,52,110,6,87,4,.8);
    ring(steel,21,-33,160,90);
    block(carbon,44,62,99,193,18,2.5);
    screws(48,[[-25,54],[11,59],[49,63],[145,72]],3);
    for(const s of [-1,1]){
      plate(black,2.3,[15,94,22,101,118,100,129,92,116,80,17,80],.68,22*s);
      block(titanium,2,70,91,93,8,.66,23*s);
      ring(gilt,1.4,18,124,78,23*s);
      for(let i=0;i<3;i++)pin(i===1?gilt:steel,2.2,81+27*i,27,25*s,2,8);
    }
    // Raised optical bridge, clear bore and sapphire dial mount.
    surface=zoneId.cover;
    pierced(carbon,31,[-36,104,-33,154,-20,158,126,151,152,144,155,104],
      [[77,125,120,21,7]],1.05);
    block(iron,35,62,109,190,9,1);
    plate(carbon,28,[-38,114,-42,126,-39,141,-34,156,-16,151,-15,115],1.4,0,true);
    for(const s of [-1,1]){
      tube(gilt,1.2,-42,130,-37,157,s*13,1.9,10);
      tube(iron,1.65,-37,154,-19,157,s*14,1.45,10);
    }
    pin(steel,11,-12,128,0,37);
    // The reflex saddle sits in the bridge directly above the wing shaft.
    plate(carbon,33,[6,153,18,158,63,158,92,151,81,148,16,149],.86);
    for(const s of [-1,1]){
      plate(iron,3,[14,152,27,159,54,159,68,154,57,151],.52,17*s);
      pin(black,2.5,34,155,18*s,3,12);
    }
    // Twin open-work carriers around a fluted floating barrel. No muzzle cage.
    surface=zoneId.fore;
    ring(black,10,152,552);collar(153,22,27);collar(347,12,24);
    block(black,28,259,109,175,7,1);
    block(steel,25,259,62,175,8,.7);
    for(const sign of [-1,1]){
      const vents=Array.from({length:7},(_,i)=>[190+i*23,92,16,12,3]);
      pierced(carbon,7,[173,65,174,108,344,108,347,67,324,62,200,62],vents,1,20*sign);
      for(let i=0;i<7;i++){
        const a=177+23*i;
        plate(steel,3,[a,104,a+4,104,a+13,72,a+9,69],.6,25*sign);
        plate(gilt,2,[a+5,85,a+8,83,a+13,70,a+10,71],.45,27*sign);
        pin(black,2.38,a+3,101,27*sign,2,8);
      }
      ring(gilt,1.4,178,342,65,23*sign);
      ring(steel,1.1,178,342,105,23*sign);
    }
    for(let i=0;i<13;i++)block(i%4===0?steel:iron,27,181+13*i,114,7,4,.5);
    block(carbon,36,286,53,49,12,1.4);
    pin(gilt,4,286,51,0,39,10);
    tube(iron,19,286,48,286,34,0,15);
    tube(rubber,15,286,34,286,-52,0,14);
    for(let i=0;i<12;i++)tube(black,15.2,286,25-i*6,286,22-i*6,0,15.1);
    tube(gilt,15,286,-48,286,-51);tube(black,15,286,-51,286,-56,0,12);
    surface=zoneId.bare;
    collar(359,23,16);frontSight(396,85,false);
    ring(carbon,11,402,536);
    for(const a of [405,423,509,533,544])ring(a===423||a===533?gilt:steel,12,a,a+4);
    pierced(iron,24,[551,73,584,73,591,78,591,92,584,97,551,97],[[570,85,21,6,2]]);
    ring(black,11,588,591.7);ring(deep,7,591.7,592);
    zone='magazine';surface=zoneId.mag;
    plate(carbon,30,[75,27,142,27,145,-32,157,-96,93,-112,79,-49],1.65);
    for(const sign of [-1,1]){
      plate(iron,2.25,[76,6,84,6,89,-47,99,-105,93,-109,81,-48],.46,sign*15);
      plate(gilt,2,[137,4,142,3,146,-41,156,-94,152,-95,141,-40],.31,sign*15);
    }
    plate(steel,36,[88,-102,157,-90,160,-98,91,-114],.86);
    mouth(108.5,28.8,66,29,10.2);
    zone='action';surface=zoneId.bare;
    block(black,18,3,114,94,6,.81);
    block(steel,44,-46,113,10,8,1.45);
    for(const sign of [-1,1]){
      plate(carbon,12,[-54,108,-42,106,-27,115,-32,120,-54,118],.72,sign*22);
      pin(gilt,3,-44,114,sign*28,1.1,8);
      for(let j=0;j<5;j++)block(iron,12,-50+j*3.5,114,1.25,9,.26,sign*22);
    }
  }
  function carbine(){
    handle(); fingerBow(12,68,39,4);
    // Telescoping stock, hollow sling loop, release lever and heel pad.
    zone='furniture';
    ring(iron,17,-220,-15);
    surface=zoneId.rear;
    tube(lacquer,25,-226,85,-77,85,0,23,hi?36:10);
    plate(lacquer,38,[-228,84,-75,84,-76,38,-121,38,-182,12,-189,13,-189,35,-226,13],1.6);
    surface=zoneId.bare;
    pierced(black,48,[-242,8,-242,102,-236,111,-206,111,-198,101,-218,93,-228,6],
      [[-221,105,24,5,1.8]],.65);
    plate(rubber,51,[-244,6,-245,98,-242,107,-237,108,-235,12,-238,5],1);
    plate(iron,40,[-194,12,-184,9,-129,39,-87,39,-87,52,-151,50],1);
    for(const side of [-1,1]){
      block(black,3,-208,54,36,6,.8,side*19);
      block(iron,2,-208,54,31,3,.5,side*20);
      if(hi){
        block(black,2,-155,72,142,2,.3,side*24);
        block(iron,2,-155,74,142,1,.2,side*24);
        for(const t of [-213,-89])block(black,2,t,63,3,15,.6,side*20);
      }
    }
    if(hi){
      for(let i=0;i<15;i++)block(black,49,-245,95-i*6,3,3,.45);
      for(let i=0;i<5;i++)ring(i%2?iron:black,18.7,-73+i*3,-71+i*3);
      tube(black,5,-129,42,-129,24);tube(iron,8,-129,25,-129,20);
      pin(black,5,-128,45,0,44);pin(steel,2.6,-128,45,0,45);
      mark('M4A1',-117,80,-25.2,4.4,0x787a77);
    }
    zone='receiver';
    collar(-57,14,20);collar(-43,12,23);
    // Forged lower, flared mag well and stepped upper.
    surface=zoneId.frame;
    plate(iron,43,[-34,96,159,96,166,74,154,58,149,12,72,12,65,43,28,42,-14,28,-35,49],2,0,true);
    block(black,45,58,76,194,9,1);
    block(steel,45,57,79.6,192,2.5,.55);
    surface=zoneId.cover;
    ring(iron,21,-33,164,91);
    block(iron,43,61,91,188,24,2,0,true);
    surface=zoneId.frame;
    plate(steel,49,[64,53,68,18,74,8,151,8,151,50,158,61,148,65,76,61],1.8,0,true);
    block(black,53,111,10,85,8,1.1);
    for(const x of [-1,1]){
      surface=zoneId.frame;
      plate(iron,2.5,[77,19,78,57,132,57,144,48,143,18],.8,25*x);
      surface=zoneId.bare;
      block(steel,3,62,58,9,28,1.15,x*22);
      pin(black,7,14,58,x*23,4);
      plate(steel,3.2,[12,62,17,61,36,48,31,45,11,53],.8,25*x);
    }
    screws(48,[[-24,56],[13,58],[40,53],[49,70],[146,68]],3.5);
    plate(black,3,[-16,96,7,102,87,102,97,96,89,87,-13,87],.6,-21);
    plate(steel,2,[-7,97,4,99,85,99,88,94,81,90,-7,90],.35,-22);
    block(black,5,129,92,25,23,2,-21);
    if(hi){
      for(let j=0;j<8;j++)block(edge,5.8,129,84+j*2.1,15,.48,.1,-21);
      for(let j=0;j<8;j++)block(edge,49,59+j,69,1,14,.12);
      pin(0x963d22,2,17,68,-22,1);
      pin(bright,1.35,3,58,-22,1);
      // Receiver legend and assembly number cut into the magwell.
      mark('M4A1',111,43,-26.34,7.3,0xadb3b0);
      mark('41-8356',111,33,-26.34,4.1,0x89949d);
      mark('S',-4,59,-21.62,3.8);mark('F',9,68,-21.62,3.9,0xb8624d);
      // Original bolt paddle, pinned hinge, and two recessed clamp screws.
      plate(black,3.3,[66,54,73,54,77,74,83,87,77,89,68,75],.65,-24);
      plate(iron,4.8,[69,59,74,60,80,78,77,84,71,77],.63,-25);
      pin(steel,5,72,68,-26,5,18);
      pin(black,2.8,72,68,-28.5,1.1,6);
      block(black,4.8,76,82,13,9,1.6,-26);
      for(let j=0;j<3;j++)block(steel,5.3,76,79.5+j*2.6,10,1,.21,-26);
      for(const a of [14,137]){
        pin(black,9,a,109,-21,8,24);
        pin(iron,7.4,a,109,-25,4.6,12);
        pin(steel,6.2,a,109,-27.5,1.5,18);
        pin(deep,3.4,a,109,-28.4,.7,6);
      }
      // A fine reveal between the dark bolt face and its milled rail.
      plate(black,1.5,[3,96,16,97,58,97,63,95,58,92,11,92],.28,-22.77);
      block(iron,1.4,36,94.8,51,2.8,.31,-23.1);
    }
    // Carry handle with true tunnel, drum sight and two protective ears.
    block(black,38,64,111,189,9,1.7);
    zone='furniture';
    surface=zoneId.cover;
    pierced(iron,30,[-32,110,-32,148,-17,158,133,150,146,146,152,137,152,110],
      [[78,126,128,23,7]],1);
    plate(steel,28,[-19,155,-9,159,134,151,142,148,130,148,-18,155],.55);
    surface=zoneId.trim;
    for(const sign of [-1,1])plate(iron,6,[-36,137,-33,157,-21,159,12,155,14,141],.9,sign*14);
    surface=zoneId.bare;
    // Rear aperture supported by paired ears, with actual clear centre.
    block(black,31,-36,124,9,22,2);
    block(iron,28,-41,124,7,17,1);
    annular(black,-37,149,7.5,2.8);
    if(hi){
      const hole=new T.Shape();
      hole.absarc(0,0,9.5,0,2*Math.PI,false);
      const bore=new T.Path();
      bore.absarc(0,0,4.8,0,2*Math.PI,true);
      hole.holes.push(bore);
      const aperture=new T.ExtrudeGeometry(hole,{depth:8,curveSegments:16,
        bevelEnabled:true,bevelSize:.48,bevelThickness:.61,bevelSegments:1});
      aperture.translate(0,149,27.75);emit(aperture,black);
    }else{
      ring(iron,9.5,-36,-27,149);
      ring(deep,5.25,-40,-36.5,149);
    }
    if(hi){
      annular(steel,-40.2,149,6.4,.69);
      ring(steel,6.5,-45.5,-43,126);
      ring(deep,4.8,-45.8,-45,126);
      annular(black,-45.8,126,5.6,.82);
      // Notched rear elevation adjuster with a central screwdriver recess.
      for(let k=0;k<12;k++){
        const t=k*Math.PI/6;
        tube(steel,.61,-46.48,126+5.52*Math.sin(t),-45.8,126+5.52*Math.sin(t),5.52*Math.cos(t),.61,6);
      }
      block(iron,7.5,-46.16,126,.61,1.14,.14);
      for(const side of [-1,1])block(steel,4,-44.68,126,.58,1.08,.11,side*10);
      for(const x of [-14,14]){
        ring(black,2.2,-37.8,-32,151,x);
        ring(0xadb5a8,1.3,-38,-37.8,151,x);
      }
      surface=zoneId.cover;
      for(const x of [-1,1])plate(steel,2,[7,149,133,143,135,145,7,153],.38,x*15.3);
      surface=zoneId.bare;
    }
    pin(steel,12,-12,128,0,34);
    pin(black,10,-12,128,0,37);
    if(hi){
      for(let i=0;i<16;i++)pin(steel,1.65,-12+10*Math.sin(i*Math.PI/8),128+10*Math.cos(i*Math.PI/8),0,38,5);
      pin(iron,7,-12,128,0,39);
      screws(40,[[-12,128]],2.5);
      for(let j=0;j<8;j++){
        const t=j*Math.PI/4;
        pin(j===0?brass:edge,.76,-12+8.25*Math.sin(t),128+8.25*Math.cos(t),-18.6,.85,6);
      }
      mark('3',-12,134,-19.62,2.55);
    }
    zone='receiver';
    if(hi){
      for(let i=0;i<6;i++)block(black,29,8+17*i,111,10,6,.52);
      for(const x of [-1,1])plate(black,2,[-26,98,3,98,6,103,-26,103],.43,x*21);
      mark('M4A1',110,44,26.39,5.5,0x999b93);
      mark('41-8356',110,36,26.39,3.8,0x8d9190);
      mark('S',2,55,21.65,4.8,0x9e9d93);
      mark('F',21,67,21.65,4.4,0xa2523a);
      block(black,3.6,49,59,14,11,1.15,23);
      for(let i=0;i<5;i++)block(iron,1,44+i*2.5,59,1.25,8,.26,25);
      // Right-hand ejection door, hinge, case deflector and spring latch.
      plate(black,3,[14,79,18,99,126,99,132,92,130,76,19,76],.7,22);
      block(iron,3,75,88,102,17,1,24);
      block(steel,2,75,89,102,13,.6,26);
      block(black,2,75,89,25,11,.6,27);
      block(iron,1.8,75,89,22,9,.5,28);
      block(edge,1,75,84,19,1,.2,29);
      ring(steel,2.4,20,129,76,24);
      for(const a of [28,58,91,116])ring(black,2.7,a,a+6,76,24);
      plate(iron,12,[-4,82,-1,101,11,103,17,79,3,76],1.4,23);
      for(let i=0;i<7;i++)block(iron,31,20+i*17,114,10,3,.5);
    }
    // A ventilated quad rail. Keep the hollow space above the barrel.
    ring(deep,7,150,350);
    ring(black,9,350,551);
    collar(154,23,29);collar(345,14,26);
    const vents=Array.from({length:8},(_,i)=>[189+i*20,96,14,9,2.6]);
    surface=zoneId.fore;
    pierced(iron,45,[175,66,175,105,345,105,345,66],vents);
    surface=zoneId.bare;
    if(hi)for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const a=189+i*20;
        block(black,1.4,a,99.7,12,1.5,.28,s*22.4);
        block(steel,1.4,a,91,14,1,.21,s*22.4);
      }
      for(const a of [178,342])block(iron,3,a,86,4,36,.66,s*23);
    }
    block(black,29,260,107,168,5,.6);
    block(black,29,260,62,168,8,.6);
    for(const side of [-1,1]){
      block(black,5,260,81,167,13,.8,24*side);
      if(hi){
        for(const y of [70,101])block(steel,2.5,260,y,167,1.25,.2,23*side);
        for(let i=0;i<12;i++){
          const a=183+i*14;
          block(black,7,a,80,8,20,.84,27*side);
          surface=zoneId.fore;
          block(iron,3,a,81,6.8,15,.48,30*side);
          surface=zoneId.bare;
          if(i%3===1){
            pin(steel,2.6,a,81,side*31.6,1.5,10);
            pin(deep,1.65,a,81,side*32.5,.5,6);
          }
        }
      }
    }
    surface=zoneId.fore;
    for(let i=0;i<13;i++){
      const a=181+i*13;
      block(iron,23,a,112,7,5,.7);
      if(hi)block(iron,22,a,56,7,5,.65);
    }
    surface=zoneId.bare;
    // Vertical support and ribbed cap.
    block(black,36,286,51,45,13,2);
    pin(iron,4,286,51,0,39,8);
    tube(black,19,286,46,286,34,0,15);
    tube(lacquer,15,286,34,286,-47,0,14);
    tube(black,15,286,-47,286,-55,0,12);
    if(hi){
      for(let j=0;j<7;j++)tube(black,14.95,286,-13-5.1*j,286,-15.9-5.1*j,0,14.95,20);
      pin(deep,2.5,286,51,0,40,6);
      tube(iron,10,286,-54,286,-56);
      ring(iron,10,409,463);ring(black,9.2,463,478);ring(iron,10,478,533);
      for(let i=0;i<3;i++)ring(steel,11,534+5*i,537+5*i);
      pierced(black,8,[365,70,397,70,396,53,387,47,369,49],[[381,58,19,10,3]]);
    }
    plate(iron,14,[352,93,390,150,399,149,363,93],.7);
    plate(iron,17,[390,95,392,149,403,150,405,97],.9);
    block(iron,20,381,100,48,7,1);
    collar(360,45,16);
    for(const sign of [-1,1])plate(black,4,[387,145,390,157,402,157,406,145],.5,sign*8);
    if(hi){
      block(steel,3,396,150,4,11,.3);
      screws(34,[[369,84],[397,84]],2.3);
    }
    ring(black,12,535,554);
    pierced(iron,24,[551,73,584,73,591,78,591,92,584,97,551,97],[[570,85,21,6,2]]);
    ring(black,11,588,591.7);ring(deep,7,591.7,592);
    // Curved box, reinforcing ribs and base shoe.
    zone='magazine';surface=zoneId.mag;
    plate(iron,30,[75,27,142,27,146,-39,157,-97,91,-112,78,-47],1.8);
    for(let i=0;i<4;i++){
      const a=84+14*i;
      if(hi)plate(black,31,[a-1,17,a+7,17,a+11,-43,a+20,-106+i*3,a+12,-107+i*3,a+3,-46],.42);
      plate(iron,33,[a,17,a+5,17,a+9,-43,a+18,-106+i*3,a+13,-107+i*3,a+4,-46],.7);
    }
    plate(black,35,[87,-103,158,-91,160,-99,89,-114],.8);
    if(hi){
      plate(steel,34,[74,13,77,21,83,21,86,14],.65);
      block(black,31,110,20,18,6,.78);
      surface=zoneId.trim;
      plate(iron,34,[91,-101,155,-90,155,-94,90,-106],.6);
      mark('30',130,-84,-15.11,5.7);
      mouth(108.5,28.8,66,29,10.2);
    }
    zone='action';surface=zoneId.bare;
    block(black,19,3,116,93,6,.8);
    block(black,37,-47,114,10,9,1.7);
    for(const sign of [-1,1]){
      tube(iron,6,-46,110,-46,119,sign*17,7,12);
      tube(black,6,-44,109,-44,120,sign*23,6,12);
      block(iron,12,-39,114,19,9,2,sign*23);
      if(hi){
        for(let j=0;j<4;j++)block(black,13,-32-3.6*j,114,1.4,9.7,.25,sign*23);
        tube(steel,3,-44,119,-44,121,sign*23,3,8);
        tube(black,1.7,-44,121,-44,121.3,sign*23,1.6,6);
      }
    }
    if(hi){
      plate(iron,7,[-55,109,-43,109,-37,115,-25,115,-26,119,-43,121,-55,117],.65,-27.3);
      pin(black,3,-44,115,-31,.8,10);
      pin(edge,1.53,-44,115,-31.4,.7,6);
      block(iron,29,-52,114,2.5,6.9,.6);
      for(let j=0;j<8;j++)block(black,1,-53.3,114,1.2,5,.2,-12+j*3.45);
    }
  }
  function pistol(){
    // Exposed frame, recurved guard, backstrap and individually fastened
    // composite side scales. The magazine travels inside this frame.
    surface=zoneId.frame;
    plate(steel,30,[-36,-56,-15,16,-14,34,-36,42,-45,52,-44,57,153,57,
      158,47,142,35,55,35,37,31,24,20,2,-62],1.6,0,true);
    plate(black,33,[-41,-58,-21,14,-20,29,19,28,15,8,-3,-61],1.6);
    surface=zoneId.grip;
    plate(rubber,37,[-35,-54,-17,13,-15,21,18,19,14,7,-2,-55],2);
    // Black moulded grip with a fine stippled field and flush medallion.
    plate(rubber,39,[-31,-49,-14,12,12,14,13,8,-3,-51,-24,-51],.85);
    surface=zoneId.bare;
    pin(black,8,-8,-19,0,40,hi?24:12);pin(lacquer,6.5,-8,-19,0,40.5,hi?24:10);
    pin(black,3.5,-8,-19,0,41,5);
    if(hi)for(const s of [-1,1]){
      surface=zoneId.grip;
      plate(lacquer,.6,[-31,-48,-14,11,11,12,10,5,-2,-8,-17,-14],.15,s*19.5);
      plate(rubber,.65,[-29,-44,-13,9,10,10,-2,-6,-17,-12],.12,s*19.84);
    }
    screws(39,[[-6,14],[-17,-48]],3);
    surface=zoneId.frame;
    plate(steel,12,[22,37,27,37,27,19,29,14,34,10,40,9,64,9,71,11,75,16,
      76,37,82,37,82,13,79,8,73,5,63,4,38,4,31,6,26,9,22,15],.95);
    surface=zoneId.bare;
    plate(iron,9,[37,38,48,38,42,30,41,23,44,16,51,10,45,11,39,16,35,24],.55);
    // Barrel shroud with stepped vent rib, blade sight and gas plug.
    // Recess the barrel face in a turned crown. The long upper planes
    // have different normals from the brushed sides and catch a moving edge.
    const cross=new T.Shape();
    const profile=[[-17,54],[-17,75],[-11,86],[-7,88],[7,88],[11,86],
      [17,75],[17,54],[12,49],[-12,49]];
    cross.moveTo(...profile[0]);
    for(const [x,y] of profile.slice(1))cross.lineTo(x,y);
    cross.closePath();
    const bore=new T.Path();
    bore.absarc(0,72,8.2,0,2*Math.PI,true);cross.holes.push(bore);
    const jacket=new T.ExtrudeGeometry(cross,{depth:145,bevelEnabled:hi,
      bevelThickness:.85,bevelSize:.62,bevelSegments:2,curveSegments:hi?8:3});
    surface=zoneId.fore;
    jacket.translate(0,0,-209.6);emit(jacket,steel);
    surface=zoneId.bare;
    ring(black,9.4,49,198,72);ring(deep,8.4,198,206,72);
    annular(edge,210.4,72,9.8,.65);
    ring(iron,6,148,202,53);
    block(black,15,132,89,148,4,1);
    if(hi){
      mark('DESERT EAGLE',122,68,18.32,4.05,0x33322f);
      mark('50 AE',122,63,18.32,2.9,0x434541);
      mark('44-072959',-8,47,15.09,3.3,0x33312e);
      mark('DE-07',186,66,18.32,3.6,0x353c3e);
      for(const x of [-1,1]){
        plate(black,2.1,[37,45,47,50,66,50,70,47,60,43,44,43],.42,16*x);
        for(let j=0;j<5;j++)block(iron,1.6,46+j*3.4,46.5,1.65,5,.19,17.2*x);
      }
    }
    plate(black,6,[186,89,186,98,190,98,201,91],.65);
    block(0xdacba5,2.6,185,95,1.4,3.5,.25);
    for(const side of [-1,1]){
      surface=zoneId.fore;
      plate(iron,1.3,[69,61,76,58,199,58,204,62,204,74,193,75,78,75,69,73],.35,17.25*side);
      plate(steel,1.15,[70,62,76,59,198,59,203,62,203,73,76,73],.28,17.65*side);
      if(hi){
        plate(edge,.8,[72,72,199,72,203,73,76,74],.18,18.1*side);
        surface=zoneId.bare;
        plate(black,.77,[67,55,197,55,202,56,197,57,68,57],.17,17.7*side);
        for(let i=0;i<4;i++){
          const a=173+7.6*i;
          // Dark port insets wrap down the sloping shoulder into the side.
          const slot=new T.CapsuleGeometry(2.12,10,3,10);
          slot.scale(.52,1,1).rotateZ(side*.491).rotateX(-.21);
          slot.translate(14.4*side,81,-a);emit(slot,deep);
        }
      }
    }
    if(hi){
      for(let j=0;j<15;j++)block(iron,16,72+j*8,91,5,3,.5);
      tube(iron,12.1,49,74,71,74,0,12.1,32);
      block(black,29,108,42,24,8,1);
      screws(34,[[103,43],[116,43]],1.8);
      // Machine the existing shoulder, leaving a continuous step along the
      // barrel. The slide can move without dragging this engraving with it.
      mark('50 AE',137,67,-18.26,4.8,0x373534);
      mark('DE-07',92,67,-18.26,3.6,0x353c3e);
      mark('44-072959',14,46,-17.54,3.2,0x3c3b38);
      for(const side of [-1,1]){
        block(iron,3.1,137,89.4,132,2.5,.68,side*8);
        plate(edge,1.3,[76,38,135,38,147,41,140,42,75,42],.38,15.1*side);
      }
      // Undercut dust cover and recoil spring clearance.
      ring(iron,8.8,140,195,48);ring(black,6.5,194,200,48);
      ring(steel,5.1,200,200.8,48);
      for(const a of [98,106,114,122,130])block(black,25,a,35.8,3,3,.52);
      // A shadow gap separates the stationary frame from the moving slide.
      plate(black,34,[-38,54,-34,52,59,52,66,54,58,55,-38,55],.34);
      pin(steel,4.7,33,25,0,32,18);
      pin(black,3.3,33,25,0,33,14);
      for(let j=-1;j<2;j++)block(iron,33.6,33+j*1.52,25,.82,4.1,.17);
      for(let j=0;j<4;j++)block(black,12,66+j*3.8,2,1.3,4,.16);
    }
    // Take-down pin, slide catch and a skeleton hammer.
    screws(35,[[84,46],[15,44],[26,26]],3.8);
    plate(black,2,[9,43,39,43,55,49,48,52,7,50],.5,-17.5);
    if(hi)for(let j=0;j<4;j++)block(edge,2.1,20,44+j*1.5,19,.65,.22,-18.5);
    if(hi){
      // Lower hammer spur clears the slide as it travels rearward.
      plate(black,13,[-35,41,-51,46,-55,52,-52,55,-44,53,-35,51,-27,52,-29,45],.9);
      pin(steel,6.9,-48,49.7,0,14,18);
      pin(black,4.65,-48,49.7,0,14.7,16);
      pin(iron,3,-48,49.7,0,15.2,12);
      for(let j=0;j<5;j++)block(iron,11,-55.3+j*1.5,53.3+j*.41,1.1,2.4,.24);
    }else{
      plate(iron,13,[-36,48,-55,66,-47,78,-38,73,-37,60,-29,55],1);
      pin(black,4,-47,70,0,14);
    }
    // Separate slide, extractor and rear notch.
    zone='action';surface=zoneId.cover;
    plate(steel,37,[-39,56,-42,80,-30,88,44,88,47,84,47,68,54,64,65,64,65,59,54,54],2,0,true);
    surface=zoneId.bare;
    ring(black,13,46,65,74);
    ring(iron,12.5,47,64,75);
    if(hi)for(const x of [-1,1]){
      plate(iron,1,[45,85,46,69,50,65,66,65,66,68,50,68,48,85],.25,x*18.4);
      plate(edge,1,[43,82,44,70,45,69,45,82],.21,x*18.7);
    }
    block(black,21,7,89,93,5,.65);
    block(iron,28,-22,91,13,7,1.1);
    for(const sign of [-1,1]){
      block(black,8,-22,94,15,8,.65,sign*10);
      ring(0xe1ebd3,1.75,-30.2,-29,95,sign*9.5);
      plate(black,2,[-33,61,-29,74,-17,75,-4,69,-5,63],1,sign*19);
    }
    for(let i=0;i<8;i++){
      const a=1+i*5;
      plate(deep,39,[a,58,a+2.6,58,a+7.3,85,a+4.7,85],.23);
      surface=zoneId.cover;
      if(hi)plate(iron,39.2,[a+.9,58,a+2.7,58,a+7.4,85,a+5.6,85],.26);
    }
    surface=zoneId.bare;
    pin(black,7,-23,68,0,42);pin(edge,5.3,-23,68,0,43);
    for(const sign of [-1,1])plate(iron,4,[-23,71,-11,70,-4,64,-23,65],.7,sign*22);
    if(hi){
      for(let j=0;j<5;j++)block(steel,48,-20+2*j,67,1.1,4,.35);
      pin(0xb64132,1.5,-21,78,0,38);
      block(black,22,51,90,14,3,.7);
      for(const side of [-1,1]){
        plate(black,2,[-31,80,-29,84,-3,84,-4,80],.5,18.55*side);
        block(iron,4.4,-41,69,5,15,1.2,12*side);
      }
      for(let j=0;j<7;j++)block(black,32,4+j*5,89,2,3,.4);
      surface=zoneId.trim;
      for(let j=0;j<6;j++)block(iron,25,-42.4,60+3.2*j,2,1.24,.36);
      surface=zoneId.bare;
      ring(steel,7,-44,-40,69);
      ring(black,5.5,-44.4,-42,69);
      annular(iron,-44.5,69,5.5,.7,20);
      ring(steel,3.11,-45.1,-44.1,69);
      ring(black,1.48,-45.36,-45.02,69);
      // Beaded sight inserts, extractor pivot and windage witness.
      for(const sign of [-1,1]){
        block(iron,8.8,-26,92.2,10.1,3.9,.83,sign*9.7);
        annular(steel,-30.38,95,2.14,.46,18,sign*9.5);
        ring(0xe1e8cb,1.62,-30.67,-30.2,95,sign*9.5);
        plate(iron,2.8,[-40,57,-38,56,-33,56,-34,80,-38,84,-42,79],.44,sign*15.5);
        block(black,5.6,-38.8,65,7.4,15,1.6,sign*12.9);
        for(let j=0;j<3;j++)block(iron,5.2,-43.6,63+j*2.3,1.1,1.1,.27,sign*12.9);
      }
      for(let j=0;j<5;j++)block(j===2?bright:steel,.8,-30.97+j*.03,91.7,.55,1.63,.16,-4+2*j);
      pin(edge,2.31,-6,83,0,38.4,12);
      pin(black,1.27,-6,83,0,39,8);
      block(iron,11,49,91,13,2,.54);
      block(steel,7,49,92.14,9,.87,.34);
      block(black,15,5,91.7,44,1.04,.31);
      for(const x of [-5,-2.5,0,2.5,5])block(iron,1.21,5,92.29,39,.56,.13,x);
      // Safety index stripe and the moving cocking grooves.
      pin(0xe7694e,1.77,-23,77.4,0,39.2);
      for(let i=0;i<8;i++){
        const a=1+i*5;
        plate(edge,39.34,[a,58,a+.31,58,a+5.4,84,a+5.1,84],.09);
      }
    }
    zone='magazine';surface=zoneId.mag;
    plate(iron,20,[-35,-66,-5,25,17,25,-8,-67],1.5);
    surface=zoneId.trim;
    plate(steel,40,[-44,-68,-43,-61,3,-59,4,-70,-34,-73],1.25);
    surface=zoneId.bare;
    block(iron,39,-19,-69,45,3,.7);
    if(hi){
      for(let j=0;j<4;j++){
        const a=-5-j*4.9,h=4-j*16.5;
        pin(black,2.55,a,h,0,20.3,12);
        pin(deep,1.86,a,h,0,20.6,12);
      }
      surface=zoneId.mag;
      plate(steel,21,[-30,-58,-6,19,-4,19,-28,-58],.4);
      plate(iron,21,[-22,-57,2,16,5,16,-19,-58],.4);
      surface=zoneId.bare;
      block(rubber,33,-19,-71.5,32,4,.92);
      mouth(6,26.5,24,18,10.4,true);
    }
  }
  function antiMateriel(){
    handle();fingerBow(6,72,41,4);
    // Folded sheet receiver with an open heel and a separate return strap.
    surface=zoneId.frame;
    plate(iron,65,[-297,116,-279,122,-29,121,137,126,299,119,311,110,
      311,55,277,47,215,34,29,37,-11,47,-62,69,-272,69,-292,54],2.4,0,true);
    surface=zoneId.bare;
    plate(rubber,69,[-310,5,-308,113,-301,118,-290,118,-284,17,-293,5],2);
    plate(iron,50,[-297,9,-161,9,-153,16,-142,71,-153,71,-164,29,-282,29,-288,52],1.8);
    block(black,67,-154,71,275,6,1);
    surface=zoneId.rear;
    block(lacquer,68,-172,120,190,9,2);
    surface=zoneId.bare;
    block(black,67,130,66,339,11,1.5);
    block(steel,68,14,74,548,3.5,.9);
    surface=zoneId.cover;
    block(iron,70,2,96,451,33,2,0,true);
    // The shroud is a pair of pierced walls with a barrel between them.
    // Its lower lip retains the original support-hand contact surface.
    const vents=Array.from({length:8},(_,i)=>[325+39*i,92,29,15,6]);
    const wall=[296,55,296,114,312,119,607,119,626,111,626,55];
    if(hi){
      for(const side of [-1,1]){
        surface=zoneId.fore;
        pierced(iron,4,wall,vents,.85,side*31.45);
        surface=zoneId.trim;
        block(steel,2,459,68,316,2.1,.43,side*32.48);
        surface=zoneId.bare;
        block(black,2,459,65,316,1.75,.27,side*32.48);
        for(const a of [308,611]){
          pin(black,5.3,a,78,side*33.5,2,12);
          pin(steel,3.2,a,78,side*34.5,1,8);
        }
      }
      ring(deep,10,293,629,83);
      mark('M82 A1',-63,94,35.17,8.2,0x929899);
      mark('82-3014',-63,84,35.17,4.7,0x8a9091);
      for(let j=0;j<8;j++){
        const a=321+j*39;
        block(black,15,a,120,23,1.8,.65);
        block(iron,12,a,120.7,19,1.1,.35);
      }
    }else pierced(iron,69,wall,vents);
    surface=zoneId.fore;
    block(iron,66,457,115,330,9,1.8);
    surface=zoneId.bare;
    block(black,67,459,54,329,12,1.6);
    block(steel,67,459,61,326,2.6,.8);
    block(iron,72,298,87,13,74,1.8);
    block(iron,71,621,85,12,68,1.5);
    screws(72,[[-246,101],[-96,93],[-56,92],[54,92],[182,92],[208,91],[249,90]],4);
    surface=zoneId.frame;
    plate(iron,67,[63,51,240,51,232,22,70,16],1);
    surface=zoneId.bare;
    block(black,69,151,25,179,6,.9);
    if(hi){
      // Fold-down carry loop and the small stowed iron sights.
      plate(iron,10,[273,107,284,108,291,0,308,-8,308,-16,281,-10],1,-38);
      tube(black,9,208,-11,304,-11,-38);
      for(let j=0;j<7;j++)ring(lacquer,9.5,219+j*11,226+j*11,-11,-38);
      pin(black,9,280,102,-36,15);
      pin(steel,5,280,102,-44,2,8);
      for(const a of [-121,579]){
        block(iron,28,a,128,38,8,1);
        plate(black,15,[a-16,130,a-10,145,a+14,134,a+16,129],1);
        screws(30,[[a-9,133]],2.6);
      }
    }
    // Sight base and real cross-slots.
    block(iron,39,97,126,430,10,1.2);
    if(hi)for(let i=0;i<32;i++){
      block(iron,42,-108+i*13,133,8,6,.9);
      block(black,23,-108+i*13,136,6,1.3,.38);
    }
    for(const a of [13,172]){
      block(steel,50,a,138,32,16,2);
      block(black,44,a,151,31,24,2);
      collar(a-13,26,25,175);
      pin(black,8,a,141,0,55,8);
      screws(57,[[a,141]],5);
      if(hi)for(const sign of [-1,1]){
        block(iron,11,a,179,26,8,1,sign*22);
        tube(steel,3,a,182,a,185,sign*22,3,6);
      }
    }
    // Multi-section optic, focus rings, lens, lock ring and click turrets.
    const glass=0x4e7e8c;
    surface=zoneId.optic;
    ring(iron,19,-6,251,175);
    tube(iron,27,-32,175,6,175,0,19);
    ring(iron,28,-103,-31,175);
    tube(black,19,195,175,244,175,0,33);
    ring(iron,33,244,317,175);
    surface=zoneId.bare;
    for(const a of [249,292,310])collar(a,8,34.5,175);
    for(const a of [-100,-91,-58,-48])collar(a,8,29,175);
    if(hi)for(let j=0;j<32;j++){
      const o=Math.sin(j*Math.PI/16),k=Math.cos(j*Math.PI/16);
      tube(steel,1.22,-79,175+28*o,-62,175+28*o,28*k,1.22,10);
      tube(black,1.18,261,175+33*o,285,175+33*o,33*k,1.18,8);
    }
    ring(black,31,-115,-100,175);
    ring(steel,27,-116,-114,175);
    ring(deep,25,-116.5,-116,175);
    if(hi){
      // A shallow convex meniscus picks up a moving reflection rather than
      // painting bright discs into the glass as if it were a flat sticker.
      const lens=new T.SphereGeometry(22.8,32,8,0,Math.PI*2,0,Math.PI/2);
      lens.scale(1,.15,1);lens.rotateX(Math.PI/2);
      lens.translate(0,175,116.56);emit(lens,glass);
    }else{
      ring(glass,22,-117,-116.6,175);
      ring(deep,19,-117.5,-117.1,175);
      ring(glass,7,-117.9,-117.6,187,-5);
      ring(bright,2.8,-118.1,-118,190,-12);
    }
    tube(iron,19,97,167,97,211);
    tube(steel,20,97,201,97,208);
    pin(black,20,97,175,0,60);
    pin(steel,18,97,175,0,68);
    pin(iron,16,97,175,0,71);
    if(hi)for(let j=0;j<24;j++){
      const a=Math.sin(j*Math.PI/12),b=Math.cos(j*Math.PI/12);
      pin(black,1.1,97+17*a,175+17*b,0,69,6);
      tube(j%6===0?bright:iron,.85,97+20*a,201,97+20*a,208,20*b,.85,5);
    }
    if(hi){
      for(const a of [-115,-104,-96,-84,-55,-33,265,271,277]){
        annular(a===-84?brass:steel,a,175,a<0?28.7:33.4,.62,36);
      }
      for(let j=0;j<44;j++){
        const a=Math.sin(j*Math.PI/22),b=Math.cos(j*Math.PI/22),d=j%4===0?8:4;
        tube(j%4===0?0xd7c6a4:edge,.49,97+19.2*a,200-d,97+19.2*a,199,19.2*b,.49,4);
        tube(j%4===0?0xd7c6a4:edge,.48,-57-d,175+28.7*a,-56,175+28.7*a,28.7*b,.48,6);
      }
      pin(black,12,97,175,0,72);
      pin(steel,10,97,175,0,73,8);
      pin(iron,6.25,97,175,0,74,6);
      tube(black,17,97,210,97,212);
      tube(steel,13,97,212,97,213);
      tube(iron,11,97,213,97,213.4);
      // White witness marks are flush with the curved power selector. The
      // world-space orientation stays stable through pitching and recoil.
      const dial=(number,a,theta,r,size,colour)=>{
        stamp(number,size,colour,(du,dv)=>{
          const t=theta+dv/r;
          return [-r*Math.cos(t),175+r*Math.sin(t),-a+du];
        });
      };
      // Half-millimetre reveal keeps the markings out of the selector teeth.
      for(let j=0;j<5;j++){
        const a=-.48+.41*j;
        dial(['3','6','8','10','12'][j],-90,a,29.45,6.3,j===2?0xe7c896:0xb4b5ab);
        tube(j===2?brass:edge,.51,-96,175+29*Math.sin(a),-93.9,175+29*Math.sin(a),-29*Math.cos(a),.51,5);
      }
      // Lens cell, eye relief lock, stops and elevation registration.
      annular(iron,-116.7,175,28.7,.9,32);
      annular(steel,-117.4,175,23.3,.42,24);
      tube(black,2.6,-102,183.6,-97.5,183.6,-28,2.6,14);
      pin(steel,2.1,-99.8,183.6,-30.4,1.75,10);
      pin(deep,1.1,-99.8,183.6,-31.2,1,6);
      mark('0',97,184,-36.7,3.25,0xbfc0b0);
      for(let j=0;j<12;j++){
        const q=j*Math.PI/6;
        pin(j===0?brass:edge,.71,97+13*Math.sin(q),175+13*Math.cos(q),-35.75,.85,6);
      }
      for(const a of [13,172]){
        for(const x of [-22,22]){
          tube(black,4.1,a,185,a,186,x,4.1,10);
          tube(steel,2.7,a,186,a,186.8,x,2.7,10);
          tube(deep,1.39,a,186.8,a,187,x,1.39,6);
        }
        block(iron,6.8,a,144,34,6,1.2,-23);
        pin(steel,7,a,140,-27,4,12);
        pin(black,4,a,140,-29.4,1.4,6);
      }
      // Left receiver stamping, takedown lever, front and rear keyways.
      mark('M82 A1',111,97,-35.1,8.8,0xc1c1b5);
      mark('82-3014',111,86,-35.1,4.41);
      mark('12.7',254,64,-33.63,5.4);
      plate(black,2.4,[-77,87,-67,84,28,84,40,95,29,107,-69,107],.64,-35.37);
      plate(iron,2.3,[-69,89,28,89,35,96,27,102,-68,102],.54,-36.5);
      pin(steel,7.4,21,95,-37.6,2.8,18);
      pin(deep,4.5,21,95,-39.1,1.3,8);
      plate(steel,2.8,[-28,90,19,94,21,99,-27,98,-36,95],.47,-39.7);
      for(let i=0;i<5;i++)block(black,2.91,-28+3.5*i,94,1.5,7,.41,-39.9);
      block(black,70,166,116,249,3.5,.84);
      block(steel,71,166,117.5,236,1.3,.41);
      block(black,2.5,99,93,211,19,.76,35.24);
      block(iron,2.1,93,92,195,12,.61,35.7);
      block(black,74,183,40,47,18,2.6);
      screws(76,[[193,40]],3.6);
    }
    // Long fluted barrel with an open two-port brake, not painted stripes.
    ring(iron,14,614,999,92);
    for(const a of [621,962])collar(a,14,17,92);
    if(hi)for(let i=0;i<10;i++){
      const t=i*Math.PI/5;
      tube(steel,2.1,650,92+13*Math.cos(t),949,92+13*Math.cos(t),13*Math.sin(t),2.1,6);
    }
    pierced(iron,64,[985,78,998,71,1069,71,1079,79,1079,105,1069,113,998,113,985,106],
      [[1014,92,22,30,3],[1049,92,23,30,3]],1.4);
    ring(deep,12,1079.1,1080,92);
    if(hi){
      for(const a of [1000,1031,1064])block(black,67,a,92,4,36,.95);
      annular(steel,1079,92,12.5,.9,18);
      // Front glass recessed inside the objective housing.
      ring(black,32,316,321,175);ring(glass,27.5,321,321.5,175);
      annular(iron,321,175,30,2,24);
    }
    // Splayed telescopic bipod. Leg perforations and the sliding runners
    // remain separate so that the holes show the scene from oblique angles.
    pin(black,17,521,48,0,93);
    for(const s of [-1,1]){
      const x=s*43;
      const leg=new T.Shape();
      leg.moveTo(-12,0);leg.lineTo(-12,-180);leg.lineTo(12,-180);leg.lineTo(12,0);leg.closePath();
      for(let i=0;i<(hi?11:6);i++){
        const hole=new T.Path();
        hole.absarc(0,-22-i*(hi?14:27),hi?4.6:5.4,0,Math.PI*2,true);
        leg.holes.push(hole);
      }
      const g=new T.ExtrudeGeometry(leg,{depth:9,bevelEnabled:hi,bevelThickness:.55,
        bevelSize:.5,bevelSegments:1,curveSegments:hi?4:2});
      const tilt=.10*s,angle=.12+s*.063;
      function legPart(g,col){
        g.rotateZ(tilt);g.rotateX(angle);g.translate(x,41,-521);emit(g,col);
      }
      legPart(g.translate(0,0,-4.5).rotateY(Math.PI/2),iron);
      const post=(col,r,start,end,z=0)=>{
        const p=new T.CylinderGeometry(r,r,end-start,hi?12:6);
        legPart(p.translate(0,-(start+end)*.5,z),col);
      };
      post(black,11,0,17);post(iron,8.4,175,239);
      post(black,12,172,185);post(steel,10,222,231);
      post(rubber,12,235,246);
      legPart(new T.BoxGeometry(30,6,43).translate(0,-246,0),iron);
      if(hi){
        for(const z of [-11,11])post(steel,1.65,17,172,z);
        post(black,9.2,208,213);post(iron,12,17,23);
        pin(steel,10,521,48,s*49,6,12);
        pin(deep,5.4,521,48,s*52,2,6);
      }
    }
    zone='magazine';surface=zoneId.mag;
    plate(black,51,[82,42,217,42,211,-79,91,-64],2.4);
    plate(black,56,[84,-64,218,-80,217,-87,82,-72],1);
    for(let j=0;j<4;j++)block(iron,55,103+29*j,-20,8,77,1.2);
    if(hi){
      surface=zoneId.trim;
      plate(iron,56,[86,-60,216,-76,216,-80,86,-65],.48);
      surface=zoneId.bare;
      block(black,55,149,19,132,3,.76);
      mouth(149.5,44.4,132,49,17.6);
    }
    zone='action';surface=zoneId.bare;
    block(iron,4,145,93,134,19,1.3,36);
    pin(steel,5,147,94,48,25);
    block(black,19,144,94,36,14,2.4,59);
    if(hi){
      pin(iron,9.1,147,94,49,5,12);
      pin(edge,4.7,144,94,68,1.9,12);
      pin(deep,2.9,144,94,69.5,1.1,6);
      for(let j=0;j<7;j++)block(iron,19.7,131+j*4,94,2.2,14.5,.41,59);
    }
  }
  function axe(){
    // A single full tang through the grip. Forged neck forks into a heel
    // and a flared cutting cheek. Edge bevels are separate planes.
    tube(iron,14,0,-106,0,335);
    tube(rubber,17,0,-91,0,136);
    tube(steel,17,0,-110,0,-96,0,21);
    for(let j=0;j<12;j++){
      const h=-81+j*18;
      tube(black,18.1,0,h,0,h+4);
    }
    for(const h of [-98,-91,115,128,139,244,255]){
      tube(brass,h===128?20:18,0,h,0,h+4);
      tube(black,19,0,h+4,0,h+7);
    }
    plate(iron,31,[-19,142,-29,196,-37,241,-41,308,9,315,18,242,17,148],3);
    plate(black,33,[-13,151,-24,225,-27,267,5,257,12,166],1);
    for(let i=0;i<5;i++){
      const h=159+i*18;
      plate(steel,36,[-19-i*2,h+4,-19-i*2,h+14,11-i,h+1,11-i,h-6],.6);
    }
    plate(iron,30,[-99,321,-48,347,-13,353,7,372,44,380,72,367,101,333,
      95,285,88,249,90,190,76,179,45,219,51,240,32,265,-7,266,-29,255,-55,271,-60,294,-99,296],2);
    plate(black,33,[-89,317,-38,339,10,351,42,367,65,358,90,331,80,299,69,221,
      55,235,51,256,29,280,-8,282,-36,274,-55,300,-89,303],1.25);
    plate(steel,36,[-82,316,-31,331,-1,336,17,325,6,290,-43,288,-49,307,-82,309],.9);
    plate(iron,35,[25,360,46,361,62,348,47,312,35,291,4,292,22,324],1.2);
    // Sharpen from a thick shoulder to a narrow, curved edge.
    const path=[[42,381],[77,367],[104,337],[112,310],[111,276],[106,231],[92,182],[73,165]];
    for(let i=1;i<path.length;i++){
      const [a,h]=path[i-1],[b,k]=path[i],dx=i<3?8:19;
      const pts=[a,h,b,k,b-dx,k-2,a-dx,h-2];
      plate(bright,4,pts,.57);
      plate(edge,17,[a-5,h-2,b-5,k-2,b-dx-8,k-6,a-dx-8,h-6],2.2);
    }
    pin(black,22,0,311,0,40,24);
    pin(brass,17,0,311,0,42,12);
    pin(iron,14,0,311,0,44,12);
    pin(brass,8,0,311,0,45,6);
    screws(38,[[-72,313],[-25,313],[38,327],[52,294],[1,144]],4);
  }
  function ordnance(){
    const frag=id==='frag',smoke=id==='smoke';
    const colour=frag?0x728050:smoke?0x465969:0xb6babd;
    const paint=smoke?0x70beea:frag?0xffc047:0xe9772b;
    if(frag){
      tube(colour,24,0,-49,0,-32,0,36);
      tube(colour,36,0,-32,0,19,0,37);
      tube(colour,37,0,19,0,39,0,26);
      for(let i=0;i<12;i++){
        const theta=i*Math.PI/6;
        for(let j=0;j<3;j++){
          const x=Math.cos(theta)*35,a=Math.sin(theta)*35;
          const g=new T.BoxGeometry(15.2,14.6,6);
          g.rotateY(-Math.PI/2+theta);g.translate(x,-23+17*j,-a);
          emit(g,0x8b945f);
        }
      }
      tube(paint,35,0,25,0,30,0,32);
    }else{
      tube(smoke?colour:deep,32,0,-72,0,43);
      if(smoke){
        tube(paint,32.8,0,-27,0,10);
        for(const h of [-56,-49,17,27])tube(bright,33,0,h,0,h+2);
        for(let j=0;j<7;j++)block(iron,3,-33,0+j%2,3,22-3*(j%3),.6,6*j-18);
      }else{
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5;
          tube(colour,5,30*Math.cos(a),-62,30*Math.cos(a),32,30*Math.sin(a));
        }
        for(const h of [-64,-38,-13,11,31])tube(steel,36,0,h,0,h+7);
      }
      tube(iron,35,0,-73,0,-65);tube(iron,35,0,39,0,47);
      tube(paint,36,0,35,0,40);
    }
    tube(iron,26,0,38,0,51);
    tube(steel,18,0,50,0,63);
    block(black,31,7,62,50,18,2);
    plate(edge,21,[28,73,31,67,-18,67,-40,39,-39,-18,-46,-18,-46,43,-21,73],1.2);
    pin(steel,6,19,65,0,37);
    screws(38,[[19,65]],3);
    if(hi){
      zone='action';
      pin(brass,2.8,0,62,-6,48);
      const loop=new T.TorusGeometry(17,1.7,8,28);
      loop.rotateY(.46);loop.translate(-36,57,14);emit(loop,bright);
    }
  }
  if(id==='ak'&&forged)carveDragon({emit,plate,block,pin,ring,tube,handle,fingerBow,screws,mouth,section:name=>zone=name});
  else if(id==='ak')ak();
  else if(id==='cfv_m4a1')forged?olympian():carbine();
  else if(id==='barrett')antiMateriel();
  else if(id==='cfv_deagle')pistol();
  else if(id==='knife')axe();
  else ordnance();
  // Batch the factory stock and carry handle last. A flat-top variant
  // can replace both without rebuilding buffers or adding a draw to a
  // standard M4. The charging handle and the sight rail remain independent.
  let flatTopCount;
  if(batches.has('furniture')){
    const carrier=batches.get('receiver');
    flatTopCount=carrier.reduce((n,g)=>n+g.attributes.position.count,0);
    carrier.push(...batches.get('furniture'));
    batches.delete('furniture');
  }
  for(const [name,list] of batches){
    const geo=mergeGeometries(list);
    const mesh=new T.Mesh(geo,firearm?viewFinish(id):machineFinish(hi,precision,satin));
    mesh.name=name;mesh.userData.matName=id+'-forge';
    if(name==='receiver'&&flatTopCount)mesh.userData.flatTopCount=flatTopCount;
    if(name==='magazine'&&hi&&emptyCount)mesh.userData.emptyCount=emptyCount;
    if(hi)mesh.frustumCulled=false;
    mesh.userData.keepMap=true;
    root.add(mesh);
  }
  return root;
}
// Share only immutable vertex streams. Each rig keeps its own empty-magazine range.
export function dragonFrame(){
  if(!cache.has('zhulong'))cache.set('zhulong',build('ak',true,true,true));
  return cache.get('zhulong');
}
export function forgedFrame(parts,dragon=false){
  const key='olympian';
  if(!dragon&&!cache.has(key))cache.set(key,build('cfv_m4a1',true,true,true));
  const stock=dragon?dragonFrame():cache.get(key);
  return parts.map(mesh=>{
    const source=stock.getObjectByName(mesh.name);
    const frame=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(source.geometry.attributes))frame.setAttribute(name,attr);
    frame.name=(dragon?'zhulong-':'zeus-')+mesh.name;
    const base=mesh.geometry,count=mesh.userData.emptyCount;
    return enabled=>{
      mesh.geometry=enabled?frame:base;
      if(count)mesh.userData.emptyCount=enabled?source.userData.emptyCount:count;
    };
  });
}
export function forge(id,hi,splitMagazine=false) {
  const key=id+(hi?'-view':splitMagazine?'-separate':'-world');
  if(!cache.has(key))cache.set(key,build(id,hi,splitMagazine));
  const inst=cache.get(key).clone();
  for(const m of inst.children)m.material=m.material.clone();
  return inst;
}
