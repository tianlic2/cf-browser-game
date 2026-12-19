// A workshop of profile extrusions, turned sections, fasteners and milled ribs.
// Coordinates (forward,height,offset) in mm from the grasping hand.
import * as T from 'three';
import {machineFinish} from './original_grain.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const steel=0x64707e, iron=0x44505b, black=0x252d33, edge=0x92a2ac,
  bright=0xc9d0cf, deep=0x0c1115, brass=0xcd9847, wood=0xc57642, rubber=0x393937, lacquer=0x384148;
const layouts={ // front station, length, upper datum, total elevation, width
  ak:[615,900,136,262,50],cfv_m4a1:[592,835,159,272,66],
  cfv_deagle:[211,267,98,172,40],barrett:[1080,1390,212,385,114],knife:[385,497,103,215,40],
};
const cache=new Map();
function build(id,hi,splitMagazine) {
  const root=new T.Group(), batches=new Map();
  let zone='receiver',emptyCount;
  function emit(g,col){
    const key=hi||(splitMagazine&&zone==='magazine')?zone:'receiver';
    if(!batches.has(key))batches.set(key,[]);
    const c=new T.Color(col),p=g.attributes.position,n=g.attributes.normal;
    const rgb=new Float32Array(p.count*3),uv=new Float32Array(p.count*2),v=new Float32Array(p.count*3);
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
      const satin=hi&&id==='cfv_deagle'&&(col===steel||col===edge);
      if(satin)rgb.set([c.r*light*1.43,c.g*light*1.25,c.b*light*1.11],3*i);
      else rgb.set([c.r*light,c.g*light,c.b*light],3*i);
      const tex=col===wood?[a/292+x/128,(432+plane*.93-50)/1024]:
        col===rubber?[tangent/390,(680+(plane-55)*.8)/1024]:
        col===lacquer?[(a+x)/300,(914+plane*.28)/1024]:
        [(a+x*.61)/338,(159+(plane-73)*.56)/1024];
      if(hi&&col===wood)tex[1]=(427+(h-58)*.87+x*.65)/1024;
      if(hi&&col===0x4e7e8c)tex[1]=.985; // optic coating
      uv.set(tex,2*i);v.set([u,t,x/width],3*i);
    }
    g.scale(.001,.001,.001);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('atelierPos',new T.BufferAttribute(v,3));
    batches.get(key).push(g.index?g.toNonIndexed():g);
  }
  function plate(col,w,xy,b=1.4,x=0){
    const shape=new T.Shape();
    shape.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)shape.lineTo(xy[i],xy[i+1]);
    b=hi?Math.min(w*.39,b):0;
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*b,bevelEnabled:b>0,
      bevelSize:b,bevelThickness:b,bevelSegments:1,curveSegments:1});
    g.rotateY(Math.PI/2);g.translate(x-w*.5+b,0,0);emit(g,col);
  }
  function block(col,w,a,h,l,d,b=1,x=0) {
    const r=Math.min(hi?b:0,d*.24,l*.24,w*.24);
    const i=l/2-r,j=d/2-r;
    plate(col,w,[a-i,h+j,a+i,h+j,a+i,h-j,a-i,h-j],r,x);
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
  function screws(w,list,r=3){
    for(const [a,h] of list){
      pin(black,r+1.1,a,h,0,w);
      if(hi){
        pin(edge,r,a,h,0,w+1.3);
        pin(deep,r*.60,a,h,0,w+1.5,6);
      }
    }
  }
  // Stencil cut from an original, narrow shop alphabet. Strokes are geometry
  // on the actual part, with no billboards, font files or secondary passes.
  const alphabet={
    A:'0005162520 0222',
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
    stamp(text,size,col,(du,dv)=>[x,h+dv,-a+du]);
  }
  // Recessed channels and raised shoulders cradling the first visible round.
  // All additions go into the movable magazine, in receiver coordinates.
  // The ammunition is a terminal vertex range so an empty mag can be shown
  // without switching materials or detaching a mesh during a reload.
  function mouth(a,h,length,width,d,slim=false){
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
  function brake(m,h){
    collar(m-61,14,13,h);
    ring(black,13,m-48,m-.45,h);
    for(let i=0;i<7;i++){
      const ang=i*Math.PI*2/7;
      ring(steel,3.6,m-43,m-9,h+12*Math.cos(ang),12*Math.sin(ang));
    }
    collar(m-11,10,16,h);
    ring(edge,14,m-1,m-.31,h);
    ring(deep,9.7,m-.2,m,h);
  }
  // A rounded laminated blank with oval cross-sections and pinched ends.
  // The end rings disappear into their retaining bands.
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
    plate(wood,43,[-274,-21,-271,80,-248,85,-181,85,-137,89,-104,95,-74,90,-55,70,-64,49,
      -108,47,-145,32,-232,-10],4.6);
    plate(iron,47,[-285,-24,-281,83,-271,84,-274,-22],1.5);
    plate(steel,45,[-92,92,-52,92,-50,50,-81,49],1.9);
    if(hi){
      plate(0x7a3e20,45,[-229,64,-174,69,-124,75,-129,67,-221,54],1);
      plate(black,46,[-260,29,-233,31,-233,40,-260,38],1.6);
      screws(48,[[-277,73],[-277,-9],[-84,66]],3);
    }
    handle(0x723c2a,black);fingerBow(11,75,45,6);
    // Receiver folds, centred cover, stepped rails and recoil spring catch.
    plate(iron,43,[-73,80,-70,96,217,96,225,72,213,42,10,41,-20,32,-55,40],2.2);
    block(steel,46,68,76,282,7,1.2);
    block(black,45,68,73.3,281,2.6,.6);
    ring(iron,20.5,-62,175,92);
    block(black,42,52,86,232,10,1.5);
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
      walnut([[212,70,17,12],[220,69,21,16],[232,67,23,18],[242,66,24.4,19],
        [265,66,22.7,19],[308,67,21,17.7],[337,68,22.4,17],[353,68,22,16],
        [365,71,20,15],[376,72,18,11]]);
      walnut([[222,105,16,11],[230,106,19.5,14],[243,109,21,14],[257,109,21,14.2],
        [285,108,20.4,13.8],[329,107,19.6,13.3],[346,106,19,12],[357,105,15,10]]);
      for(const a of [229,351]){
        block(iron,42,a,104,9,21,2);
        tube(iron,18.1,a-5,105,a+5,105,0,18);
      }
    }else{
      plate(wood,47,[211,82,219,52,246,47,354,52,379,64,382,82],3.6);
      plate(wood,42,[222,97,227,118,254,122,330,119,359,113,361,95],3.5);
    }
    block(iron,49,219,72,13,42,2);
    block(black,48,374,74,14,37,1.2);
    for(const a of [230,353])collar(a,10,18,104);
    if(hi){
      for(const s of [-1,1]){
        plate(0x783819,4,[247,64,256,62,324,65,342,69,321,70,252,71],.45,s*20.55);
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
      for(let j=0;j<3;j++)ring(steel,.85,-52,156,111.6,-4+j*4);
      ring(black,8,-78,-70,96);
      ring(steel,5.25,-78.4,-76,96);
      ring(black,3,-78.8,-78.4,96);
      // Polished catch wrapped around the rear spring guide.
      annular(steel,-65,92,18.4,1.9,32);
    }
    // Arced pressed-steel magazine. Every channel follows the same bend.
    zone='magazine';
    plate(black,32,[97,46,161,46,164,7,174,-24,192,-51,226,-83,180,-127,147,-96,127,-67,110,-31,99,4],2);
    plate(iron,33.8,[100,39,157,39,159,6,171,-25,188,-54,220,-83,180,-121,
      151,-94,131,-65,114,-30,103,3],1.2);
    for(const d of [0,1,2,3]){
      const a=107+d*13;
      plate(steel,35,[a,32,a+5,32,a+9,-3,a+21,-38,a+42,-69+d*7,189+d*9,-107+d*9,
        185+d*9,-111+d*9,a+38,-73+d*7,a+16,-39,a+4,-6],.65);
    }
    plate(steel,37,[175,-124,223,-79,230,-87,182,-132],.9);
    block(iron,38,127,33,71,9,1.3);
    if(hi){
      // Crimped spine and inspection dimples run down the arch.
      plate(iron,12,[97,41,99,-5,108,-32,125,-69,146,-99,178,-128,180,-124,
        151,-94,130,-66,114,-30,103,2,101,42],1);
      for(const [a,h] of [[130,-40],[143,-68],[161,-89]])screws(34.8,[[a,h]],1.8);
      mouth(129,48,65,32,11.9);
    }
    zone='action';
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
  function carbine(){
    handle(); fingerBow(12,68,39,4);
    // Adjustable heel, buffer threads and its angled latch.
    ring(iron,18,-224,-14);
    plate(lacquer,51,[-234,-6,-234,98,-219,106,-121,104,-87,94,-80,76,-87,66,-120,63,-151,51,-206,-5],2.5);
    plate(black,54,[-242,-8,-242,99,-235,102,-231,-6],1.1);
    plate(rubber,53,[-229,79,-221,99,-123,98,-96,85,-106,69,-190,67],1.3);
    plate(iron,37,[-201,17,-152,48,-85,56,-77,49,-133,35,-161,33],1.5);
    if(hi){
      // A fitted cheek pad with a moulded perimeter and two retaining
      // screws. The player sees the upper face when pulling the rear latch.
      plate(black,43,[-228,104,-211,108,-126,106,-107,101,-127,100,-220,100],1.6);
      plate(rubber,39,[-222,105,-211,109,-126,107,-115,102,-124,101,-222,101],1.1);
      for(const side of [-1,1]){
        plate(black,2.4,[-211,104,-126,102,-114,98,-132,96,-205,98],.5,24*side);
        for(const a of [-205,-132]){
          const h=100-(a+205)*.022;
          pin(iron,2.9,a,h,25.3*side,1.75);
          pin(deep,1.45,a,h,26.21*side,.26,6);
        }
      }
      for(let j=0;j<16;j++){
        const a=-197+3.86*j;
        const h=109-(a+211)*2/85+1.09;
        block(0x282b2b,31,a,h,1.28,.53,.119);
      }
      for(let i=0;i<15;i++)block(black,53,-240,90-i*6,5,3,.55);
      for(let i=0;i<8;i++)ring(i%2?steel:black,18.7,-77+i*3,-75+i*3);
      screws(55,[[-221,89],[-122,86],[-166,41]]);
    }
    collar(-57,14,20);collar(-43,12,23);
    // Forged lower, flared mag well and stepped upper.
    plate(iron,43,[-34,96,159,96,166,74,154,58,149,12,72,12,65,43,28,42,-14,28,-35,49],2);
    block(black,45,58,76,194,9,1);
    block(steel,45,57,79.6,192,2.5,.55);
    ring(iron,21,-33,164,91);
    block(iron,43,61,91,188,24,2);
    plate(steel,49,[64,53,68,18,74,8,151,8,151,50,158,61,148,65,76,61],1.8);
    block(black,53,111,10,85,8,1.1);
    for(const x of [-1,1]){
      plate(iron,2.5,[77,19,78,57,132,57,144,48,143,18],.8,25*x);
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
    plate(iron,31,[-32,109,-32,147,-15,151,8,150,148,135,154,113,137,112,132,127,
      19,137,9,135,7,112],1.6);
    plate(steel,28,[-16,148,5,148,148,134,148,137,9,153,-16,153],1);
    for(const sign of [-1,1])plate(iron,6,[-36,137,-33,157,-21,159,15,153,17,141],.9,sign*14);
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
      for(let i=0;i<6;i++)block(black,29,8+17*i,111,10,6,.52);
      for(const x of [-1,1]){
        plate(steel,2,[-8,142,107,131,118,133,8,146],.38,x*15.6);
        plate(black,2,[-8,141,107,130,116,131,8,144],.35,x*16.2);
        plate(black,2,[-26,98,3,98,6,103,-26,103],.43,x*21);
      }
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
      for(let i=0;i<7;i++)block(black,26,25+14*i,149-1.4*i,8,2,.5);
    }
    // Two-piece ribbed handguard over tapered inner tube.
    tube(lacquer,32,166,85,359,85,0,24);
    collar(149,24,32);collar(173,12,33);
    collar(348,13,26);
    for(let i=0;i<12;i++){
      const a=187+i*13;
      tube(black,33-i*.54,a,85,a+6,85,0,33-i*.54);
      if(hi){
        tube(lacquer,33.7-i*.54,a+1,85,a+5,85,0,33.7-i*.54);
        tube(deep,3,a+9,111.2-i*.54,a+9,116.6-i*.54,0,3,8);
      }
    }
    for(const sign of [-1,1])plate(iron,3,[183,79,184,90,338,89,339,79],.6,sign*28);
    ring(iron,11,354,563);
    frontSight(392,85,true);
    collar(422,11,13);collar(473,7,12);brake(592,85);
    // Curved box, reinforcing ribs and base shoe.
    zone='magazine';
    plate(iron,30,[75,27,142,27,146,-39,157,-97,91,-112,78,-47],1.8);
    for(let i=0;i<4;i++){
      const a=84+14*i;
      plate(steel,33,[a,17,a+5,17,a+9,-43,a+18,-106+i*3,a+13,-107+i*3,a+4,-46],.7);
    }
    plate(black,35,[87,-103,158,-91,160,-99,89,-114],.8);
    if(hi){
      plate(steel,34,[74,13,77,21,83,21,86,14],.65);
      block(black,31,110,20,18,6,.78);
      plate(iron,34,[91,-101,155,-90,155,-94,90,-106],.6);
      mark('30',130,-84,-15.11,5.7);
      mouth(108.5,28.8,66,29,10.2);
    }
    zone='action';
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
    plate(steel,30,[-36,-56,-15,16,-14,34,-36,42,-45,52,-44,57,153,57,
      158,47,142,35,55,35,37,31,24,20,2,-62],1.6);
    plate(black,33,[-41,-58,-21,14,-20,29,24,28,21,8,2,-61],1.6);
    plate(rubber,37,[-35,-54,-17,13,-15,21,18,19,14,7,-2,-55],2);
    plate(iron,39,[-25,-47,-12,8,9,10,-4,-47],1);
    pin(brass,8,-8,-19,0,40,hi?24:12);pin(iron,6.5,-8,-19,0,40.5,8);
    pin(brass,3.5,-8,-19,0,41,5);
    screws(39,[[-6,14],[-17,-48]],3);
    fingerBow(22,80,37,4,steel);
    // Barrel shroud with stepped vent rib, blade sight and gas plug.
    ring(black,13,47,210.8,72);
    plate(edge,34,[59,84,69,88,200,88,210,83,210,60,198,52,71,52,56,57],2);
    plate(iron,35.2,[71,59,80,57,199,57,207,62,207,74,201,80,83,80,73,76],.9);
    plate(steel,36,[75,62,84,60,199,60,203,64,203,75,198,77,83,77,75,75],.5);
    block(black,15,132,89,148,5,1.1);
    if(hi)for(let i=0;i<17;i++)block(steel,15,68+i*8,91,5,1.9,.4);
    plate(black,6,[186,89,186,98,190,98,201,91],.8);
    block(0xf07033,3.1,185,95,1.4,4,.25);
    ring(steel,12,208.2,210.6,72);ring(deep,8.4,210.65,211,72);
    ring(iron,6,148,202,53);
    if(hi){
      block(black,29,108,42,24,8,1);
      screws(34,[[103,43],[116,43]],1.8);
      // Machine the existing shoulder, leaving a continuous step along the
      // barrel. The slide can move without dragging this engraving with it.
      mark('50 AE',142,69,-18.08,6.9,0x24282a);
      mark('DE-07',97,69,-18.08,4.6,0x353c3e);
      for(const s of [-1,1]){
        plate(black,.7,[76,55,197,55,202,57,198,58,77,58],.22,s*17.3);
        plate(edge,.8,[71,81,197,81,203,83,198,84,70,84],.19,s*16.5);
        block(iron,3.1,137,89.4,132,2.5,.68,s*8);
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
    zone='action';
    plate(steel,37,[-39,56,-42,80,-30,88,58,88,65,80,65,59,54,54],2.1);
    block(black,21,7,89,93,5,.65);
    block(iron,28,-22,91,13,7,1.1);
    for(const sign of [-1,1]){
      block(black,8,-22,94,15,8,.65,sign*10);
      ring(0xe1ebd3,1.75,-30.2,-29,95,sign*9.5);
      plate(iron,2,[-33,61,-29,74,-17,75,-4,69,-5,63],1,sign*19);
    }
    for(let i=0;i<9;i++){
      const a=1+i*5;
      plate(black,39,[a,58,a+1.5,58,a+6.3,85,a+5,85],.27);
    }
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
      for(let j=0;j<6;j++)block(iron,25,-42.4,60+3.2*j,2,1.24,.36);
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
      for(let i=0;i<9;i++){
        const a=1+i*5;
        plate(steel,39.34,[a,58,a+.31,58,a+5.4,84,a+5.1,84],.09);
      }
    }
    zone='magazine';
    plate(iron,20,[-35,-66,-5,25,17,25,-8,-67],1.5);
    plate(black,40,[-44,-68,-43,-61,3,-59,4,-70,-34,-73],1.25);
    block(steel,39,-19,-69,45,3,.7);
    if(hi){
      for(let j=0;j<4;j++){
        const a=-5-j*4.9,h=4-j*16.5;
        pin(black,2.55,a,h,0,20.3,12);
        pin(deep,1.86,a,h,0,20.6,12);
      }
      plate(steel,21,[-30,-58,-6,19,-4,19,-28,-58],.4);
      plate(iron,21,[-22,-57,2,16,5,16,-19,-58],.4);
      block(rubber,33,-19,-71.5,32,4,.92);
      mouth(6,26.5,24,18,10.4,true);
    }
  }
  function antiMateriel(){
    handle();fingerBow(6,72,41,4);
    // Back pad, cheek weld, angular folded chassis and extended vented shroud.
    plate(iron,65,[-298,116,-270,123,-29,121,137,127,309,119,368,121,628,110,630,58,
      568,50,277,47,215,34,29,37,-11,47,-62,69,-226,68,-286,8],3);
    plate(rubber,69,[-310,9,-308,113,-301,118,-290,118,-290,17,-299,8],3);
    block(lacquer,70,-162,120,181,12,3);
    block(black,67,162,66,888,12,2);
    block(steel,68,158,74,899,5,1);
    block(iron,70,2,96,451,33,2);
    plate(black,72,[241,83,258,107,589,105,604,84,587,77,262,77],1.2);
    for(let i=0;i<13;i++){
      const a=265+i*26;
      plate(iron,74,[a,78,a+10,78,a+22,107,a+12,107],.8);
    }
    screws(72,[[-246,101],[-96,93],[-56,92],[54,92],[182,92],[208,91],[249,90],[602,92]],4);
    block(black,67,151,34,175,22,2);
    block(steel,69,151,25,179,7,.9);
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
    ring(iron,19,-6,251,175);
    tube(iron,27,-32,175,6,175,0,19);
    ring(iron,28,-103,-31,175);
    tube(black,19,195,175,244,175,0,33);
    ring(iron,33,244,317,175);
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
      for(let j=0;j<7;j++){
        const a=275+39*j;
        const shoulder=a<368?121:121-(a-368)*.042;
        block(iron,41,a,shoulder+1,28,4,.67);
        block(black,33,a,shoulder+3,23,2,.6);
      }
      block(black,2.5,99,93,211,19,.76,35.24);
      block(iron,2.1,93,92,195,12,.61,35.7);
      block(black,74,183,40,47,18,2.6);
      screws(76,[[193,40]],3.6);
    }
    // Thick fluted barrel, two-port baffle and folded telescopic legs.
    ring(steel,17,612,995,92);
    for(const a of [614,631,927,951])collar(a,15,21,92);
    for(let i=0;i<8;i++)ring(iron,3,661,918,92+16*Math.cos(i*Math.PI/4),16*Math.sin(i*Math.PI/4));
    plate(black,61,[970,74,998,65,1078,64,1078,120,998,119,970,112],1.5);
    for(const sign of [-1,1]){
      plate(iron,6,[967,74,980,72,1010,117,992,119,968,110],1.5,sign*32);
      for(let i=0;i<2;i++){
        const t=994+36*i;
        plate(steel,6,[t,68,t+15,67,t+42,116,t+26,116],1,sign*32);
      }
    }
    block(iron,74,1033,119,91,7,1);
    block(iron,74,1033,64,91,7,1);
    ring(deep,13,1079.5,1080,92);
    pin(black,21,528,49,0,94);
    for(const s of [-1,1]){
      const x=s*43;
      tube(iron,13,530,39,701,10,x);
      tube(black,10,700,10,847,-15,x);
      tube(rubber,17,833,-13,858,-17,x);
      if(hi)for(let j=0;j<13;j++)tube(steel,14,576+j*8,31-j*1.35,579+j*8,30.5-j*1.35,x,14,10);
    }
    zone='magazine';
    plate(iron,51,[82,42,217,42,211,-79,91,-64],2.4);
    plate(black,56,[84,-64,218,-80,217,-87,82,-72],1);
    for(let j=0;j<4;j++)block(steel,55,103+29*j,-20,8,77,1.2);
    if(hi){
      plate(steel,56,[86,-60,216,-76,216,-80,86,-65],.48);
      block(black,55,149,19,132,3,.76);
      mouth(149.5,44.4,132,49,17.6);
    }
    zone='action';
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
  if(id==='ak')ak();
  else if(id==='cfv_m4a1')carbine();
  else if(id==='barrett')antiMateriel();
  else if(id==='cfv_deagle')pistol();
  else if(id==='knife')axe();
  else ordnance();
  for(const [name,list] of batches){
    const geo=mergeGeometries(list);
    const mesh=new T.Mesh(geo,machineFinish(hi));
    mesh.name=name;mesh.userData.matName=id+'-forge';
    if(name==='magazine'&&hi&&emptyCount)mesh.userData.emptyCount=emptyCount;
    if(hi)mesh.frustumCulled=false;
    mesh.userData.keepMap=true;
    root.add(mesh);
  }
  return root;
}
export function forge(id,hi,splitMagazine=false) {
  const key=id+(hi?'-view':splitMagazine?'-separate':'-world');
  if(!cache.has(key))cache.set(key,build(id,hi,splitMagazine));
  const inst=cache.get(key).clone();
  for(const m of inst.children)m.material=m.material.clone();
  return inst;
}
