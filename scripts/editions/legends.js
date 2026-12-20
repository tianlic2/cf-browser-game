import {chaseFinish,enamelGlow} from './intaglio.js';
import * as T from 'three';
import {rolled,chase,lustre,luminousWire} from './relief.js';

// Five-star finishes. Coordinates are in the grip frame (mm), with station = -Z.
export function legend(view,id,skin,assembly){
  const group=new T.Group(),badge=new T.Group();
  group.name='evolution-'+skin+'-7';badge.name=id+'-inlaid-magazine';
  group.scale.setScalar(.001);badge.scale.setScalar(.001);
  const f=assembly(group),m=assembly(badge);
  const gold=lustre(0xe19739,.226),pale=lustre(0xffdf92,.216),black=lustre(0x101525,.32);
  const iron=lustre(0x354254,.277),silver=lustre(0xb8cfe0,.222),white=lustre(0xe6f4ff,.26);
  const red=lustre(0x861321,.24),blue=lustre(0x102d75,.24);
  const fire=luminousWire(id==='ak'?0x008aff:id==='barrett'?0x1179ff:0xff2107);
  const glint=luminousWire(id==='ak'?0x05eaff:id==='barrett'?0x67eaff:0xffae39);
  function panel(mat,x,path,d=3,b=.58,dst=f){
    const g=rolled(path,d,b,Math.min(4,d));
    for(const s of x?[-1,1]:[0])dst.add(g.clone(),mat,s*x-d/2,0,0);
  }
  const line=(mat,x,path,d=2)=>chase(f,mat,x,path,d);
  const inset=(mat,x,path,d=2)=>chase(m,mat,x,path,d);
  function ring(mat,a,b,y,r1,r2=r1){
    f.add(new T.CylinderGeometry(r2,r1,b-a,32),mat,0,y,-(a+b)/2,-Math.PI/2);
  }
  // Sweep the shingle over the actual barrel axis. Break the surface at
  // the polished lip so the bevel catches a separate highlight in play.
  function shingle(mat,start,length,cy,rx,ry,rake,arc,profile){
    const n=28,positions=[],indices=[],uv=[];
    for(const [j,[u,lift]] of profile.entries()){
      for(let i=0;i<=n;i++){
        const theta=arc*(2*i/n-1),t=Math.abs(2*i/n-1);
        const a=start+length*u+rake*(t*t*(2-t))*(1.1-.16*u);
        positions.push((rx+lift)*Math.sin(theta),cy+(ry+lift)*Math.cos(theta),-a);
        uv.push(i/n,u);
        const k=positions.length/3-1;
        if(j&&i)indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    f.add(geometry,mat,0,0,0);
  }
  function fastener(x,a,y,r,trim){
    for(const sign of [-1,1]){
      const pin=(mat,radius,at,d,n)=>f.add(new T.CylinderGeometry(radius,radius,d,n),mat,sign*at,y,-a,0,0,Math.PI/2);
      pin(black,r+1.25,x,1.8,18);pin(trim,r,x+1,1.24,18);pin(iron,r*.64,x+1.6,.8,6);pin(black,r*.34,x+2,.28,6);
    }
  }
  function ember(){
    // Recessed bridge between the receiver and the first shell, and a
    // stepped ferrule under the front post. Seat each rib in a dark shoe.
    panel(black,29,[137,98,160,108,190,103,209,78,189,55,167,51,130,63],8);
    panel(gold,33,[148,99,168,106,193,99,178,96,159,94,175,63,186,57,170,56],3);
    panel(red,34,[162,93,189,96,199,84,181,64],3);
    line(fire,36,[[169,92,.1],[183,84,2.8],[180,69,.1]],1.8);
    line(pale,35,[[143,103,.15],[161,107,1.9],[186,104,.1]]);
    fastener(35,166,94,3.5,gold);
    panel(black,30,[333,110,359,102,374,88,361,62,339,55,328,73],7);
    panel(gold,34,[338,105,353,99,364,86,353,66,340,62,357,85],2.6);
    panel(iron,23,[-51,99,-27,108,-5,95,-18,65,-40,72],5);
    line(black,26,[[-45,97,.1],[-36,89,5.3],[-26,73,.2]],2.2);
    fastener(27,-34,88,3.3,gold);
    line(gold,28,[[-53,99,.1],[-37,103,3],[-24,81,3.4],[-13,67,.1]]);
    panel(black,17,[-21,140,-19,154,15,157,50,151,132,150,140,139,76,142,23,138],3.1);
    panel(red,19,[-11,149,13,154,43,149,109,147,119,142,40,145,11,141],2.1);
    line(pale,20,[[-15,144,.1],[5,155,1.5],[46,151,1.1],[132,147,.1]]);
    for(let i=0;i<5;i++){
      const u=28+i*17;
      panel(i%2?gold:iron,20,[u,149,u+13,148,u+6,143,u-4,144],1.1,.32);
    }
    // Blackened overlapping scales, hot enamel showing only in the reveals.
    for(let i=0;i<6;i++){
      const a=176+i*27;
      const wrap=(mat,profile)=>shingle(mat,a,27,82,32,28,21,2.26,profile);
      wrap(black,[[0,-2],[.06,1],[.32,1.7],[.8,4],[1,1.1]]);
      wrap(i%3===1?pale:gold,[[.65,3.5],[.78,4.4],[.85,4.6],[.9,3.1]]);
      wrap(red,[[.9,3.1],[.99,1.3],[1.07,-1]]);
      const q=a+10;
      panel(iron,33,[q-7,62,q+5,58,q+21,69,q+32,98,q+23,106,q+14,82],3.6,.52);
      line(gold,36,[[q-10,58,.2],[q+7,63,2.4],[q+27,92,1.5],[q+32,101,.1]],1.75);
      line(red,34,[[q-10,57,.12],[q+6,68,6],[q+22,89,7],[q+23,100,.1]],3.1);
      line(fire,38,[[q-5,61,.1],[q+10,72,2.5],[q+20,88,.2]],1.45);
      line(glint,39,[[q+2,67,.1],[q+10,72,.88],[q+16,80,.1]],.6);
    }
    line(gold,34,[[165,71,.1],[195,57,3],[280,53,1.65],[345,62,4],[367,86,.1]],2.7);
    line(pale,34,[[172,99,.2],[197,83,3.5],[272,79,1],[343,88,.1]]);
    for(const [a,r] of [[414,15],[507,13],[542,14]]){
      ring(black,a-4,a+14,85,r,r-1.1);ring(gold,a,a+3,85,r+.6,r+.8);ring(red,a+5,a+9,85,r,r);
    }
    // Rolled, darkened insets on the ribs keep the coloured edges distinct.
    for(let j=0;j<6;j++){
      const a=182+j*27;
      line(black,37,[[a-2,58,.1],[a+13,69,2.1],[a+25,86,.1]],1.2);
      line(pale,37,[[a,61,.15],[a+10,68,.73],[a+22,82,.1]],.66);
    }
    // Two swept cheeks fold around the long marquise eye, under the handle.
    panel(black,24,[-31,105,51,99,96,108,166,95,184,78,140,47,98,40,24,63,-22,61],6);
    panel(iron,27,[-24,104,19,108,106,105,140,97,85,96,55,88,-11,90],3.5);
    line(red,29,[[-29,107,.2],[14,103,4],[60,100,3],[117,105,.2]],2);
    line(pale,30,[[-32,110,.1],[34,107,1.7],[90,106,.1]],1.4);
    for(let i=0;i<4;i++){
      const a=57+i*20;
      panel(iron,28,[a-5,72,a+12,77,a+30,73,a+14,62,a,64],2.2);
      line(gold,30,[[a-5,71,.12],[a+10,66,2.1],[a+27,73,.1]],1.6);
    }
    line(gold,27,[[-38,109,.1],[-8,94,6],[62,89,8],[106,102,4],[155,99,2],[179,85,.1]],4);
    line(pale,30,[[-28,103,.1],[10,96,1.4],[58,95,2],[95,102,.1]],1.25);
    line(red,28,[[-23,85,.1],[37,76,8],[92,84,8],[146,92,.1]],3.2);
    line(fire,31,[[65,78,.2],[106,83,4.5],[128,83,2],[145,89,.1]],1.3);
    line(glint,32,[[89,81,.1],[108,83,1.4],[119,84,.1]],.65);
    line(gold,28,[[-30,62,.1],[30,61,3],[89,68,4],[122,54,6],[159,73,2],[180,81,.1]],3);
    line(pale,31,[[34,62,.1],[86,68,1.4],[123,55,.1]],1);
    for(let i=0;i<4;i++){
      const a=60+i*22;
      line(i%2?red:gold,25,[[a-13,64,.1],[a,47,4],[a+18,41,.1]],2.6);
    }
    panel(red,25,[76,49,104,38,137,48,155,49,146,14,89,6],3,.4);
    line(gold,27,[[76,50,.1],[90,15,2.4],[137,21,2],[155,53,.1]],1.55);
    line(black,28,[[88,47,.1],[107,25,4.8],[126,34,4.2],[141,48,.1]],2);
    line(gold,29,[[91,47,.1],[107,29,2],[124,39,2.3],[130,48,.1]],1.65);
    line(pale,29,[[73,79,.1],[101,90,1.3],[154,95,.1]],1.2);
    for(let j=0;j<5;j++){
      const a=-8+j*12;
      line(j===0?gold:iron,29,[[a-8,83,.1],[a,74,2.6],[a+14,68,.15]],1.6);
      line(gold,30,[[a-3,81,.1],[a+2,75,.85],[a+10,70,.1]],.6);
    }
    for(const [a,h,r] of [[-14,90,4],[151,82,3.8],[112,44,3.3],[-201,61,3.8]])fastener(a< -100?27:30,a,h,r,gold);
    line(black,16,[[-14,147,3],[6,148,8],[95,146,6],[134,140,4]],2);
    line(gold,18,[[-19,143,.1],[8,151,3],[109,149,1.4],[135,141,.1]]);
    line(fire,18,[[0,145,.1],[22,145,1.2],[112,145,.1]],.85);
    panel(black,24,[-244,106,-176,109,-96,104,-79,77,-133,60,-226,2,-242,-2],5);
    line(gold,27,[[-239,4,.1],[-221,41,5],[-185,62,5],[-95,84,1.2],[-65,99,.1]],3.8);
    line(red,27,[[-237,95,.3],[-201,83,8],[-143,94,5],[-82,90,.1]],3.5);
    line(pale,29,[[-240,104,.1],[-190,96,2.6],[-117,101,.1]]);
    line(gold,26,[[-232,18,.2],[-236,83,2.6],[-232,104,.1]]);
    line(gold,27,[[-235,55,.1],[-222,79,2.3],[-175,75,1.3],[-134,91,.1]],1.9);
    line(iron,28,[[-227,47,.1],[-207,69,4],[-166,77,.1]],2.8);
    line(pale,26,[[-206,23,.1],[-166,52,1.5],[-108,68,.2]],1.7);
    panel(black,18,[75,17,144,19,149,-35,163,-97,93,-113,80,-39],3,.5,m);
    for(let i=0;i<3;i++){
      const a=75+32*i;
      inset(i===1?red:gold,20,[[a,11,.3],[a+3,-37,i===1?9:2.5],[a+17,-99,.2]],2.6);
    }
    for(let i=0;i<4;i++){
      const y=-7-i*23,a=80+i*3;
      inset(i%2?gold:red,22,[[a,y-15,.2],[a+27,y-2,3.6],[a+56,y+5,.1]],2);
      inset(fire,23,[[a+10,y-15,.1],[a+27,y-8,1.2],[a+52,y,.1]],.9);
    }
    panel(gold,0,[88,-103,162,-89,166,-101,91,-117],42,.8,m);
    panel(black,0,[91,-111,165,-97,165,-106,92,-121],43,.7,m);
  }
  function frost(){
    // Socket under the swept relief and a continuous segmented spine.
    panel(iron,22,[-63,96,-53,107,56,107,139,94,199,66,153,50,48,57,-39,66],5.8);
    line(silver,25,[[-62,96,.2],[-37,104,3],[20,101,3.7],[97,90,.3]],2.6);
    line(fire,27,[[-49,97,.1],[-15,98,1.6],[59,95,.2]],1.35);
    for(let j=0;j<4;j++){
      const a=-53+43*j;
      shingle(iron,a,44,90,22,23,-16,1.31,[[0,-.7],[.16,1.5],[.84,.25],[1,-1.3]]);
      shingle(silver,a,44,90,22,23,-16,1.31,[[.02,.3],[.07,1.4],[.13,1.7],[.16,1.32]]);
      shingle(fire,a,44,90,22,23,-16,1.31,[[.16,1.5],[.192,1.75],[.201,1.58]]);
      shingle(black,a,44,90,22,23,-16,1.31,[[.24,1.56],[.31,1.55],[.35,1.34]]);
    }
    panel(black,27,[56,95,127,104,218,94,245,57,164,47,112,58],6);
    panel(iron,31,[82,95,127,100,178,89,203,65,157,64,116,72],3.6);
    for(let i=0;i<3;i++){
      const a=58+i*27;
      panel(iron,32,[a-8,93,a+10,96,a+44,75,a+34,61,a+9,68],3);
      line(silver,34,[[a-4,96,.1],[a+3,84,3.5],[a+17,74,4],[a+39,72,.2]],2.35);
      line(fire,36,[[a-6,89,.1],[a+4,77,1.6],[a+20,69,1],[a+33,69,.1]],1.12);
    }
    line(black,30,[[-57,63,.1],[-16,62,5],[36,61,4],[83,52,.1]],1.75);
    line(silver,31,[[-67,59,.1],[-26,56,2.25],[21,58,1.6],[79,51,.1]],1.3);
    fastener(29,-31,76,4.6,silver);
    line(fire,34,[[83,96,.1],[126,93,2],[150,86,1],[190,84,.1]],1.2);
    // Long cheekbone and hollow lower jaw, with three planes to each flank.
    panel(iron,23,[119,100,226,105,305,116,333,108,352,93,397,85,415,65,371,54,317,58,276,40,208,59],7);
    panel(black,28,[208,89,271,112,323,99,365,79,402,75,374,54,330,59,279,47,252,67],4);
    for(let i=0;i<4;i++){
      const a=207+i*36;
      shingle(i===3?silver:iron,a,38,84,27,32,-27,1.66,[[0,-4],[.17,1],[.34,4],[.91,1],[1,-4]]);
      shingle(silver,a,38,84,27,32,-27,1.66,[[.14,1.4],[.24,3.2],[.32,4.2],[.39,4]]);
    }
    for(let i=0;i<3;i++){
      const a=91+i*31,y=108-20*i;
      line(black,28,[[a-25,y-8,.1],[a+42,y-5,9],[a+88,y-12,11],[276,94-i*11,3]],4);
      line(i===1?white:silver,32,[[a-16,y+6,.1],[a+35,y-3,6],[a+95,y-15,8],[278,92-i*11,.1]],4.5);
      line(iron,35,[[a+5,y+1,.1],[a+47,y-7,3],[a+97,y-15,.3]],1.8);
      line(fire,32,[[a+11,y-11,.1],[a+58,y-18,1.4],[a+101,y-22,.1]],1.1);
    }
    line(silver,31,[[200,109,.2],[245,109,7],[287,111,10],[326,100,7],[351,95,.1]],5);
    line(white,35,[[235,115,.1],[280,117,2.6],[320,107,.2]],1.5);
    panel(black,35,[249,109,287,103,332,105,320,90,287,85,266,88],3.1);
    line(iron,36,[[246,110,.1],[283,103,4],[321,103,3],[348,90,.1]],2.6);
    line(silver,38,[[246,111,.1],[272,107,2.1],[312,104,1.55],[335,101,.1]],1.8);
    line(fire,37,[[260,102,.2],[298,93,6],[315,92,3.8],[328,96,.15]],3);
    line(glint,40,[[284,98,.1],[302,93,2],[318,93,.1]],1.3);
    line(silver,31,[[235,64,.1],[267,72,6],[297,81,4],[329,82,9],[367,86,6],[404,77,8],[406,65,.2]],4.1);
    line(iron,35,[[306,82,.1],[336,80,3.2],[384,80,2],[398,75,.1]],2.1);
    line(black,36,[[370,79,.1],[388,81,3.2],[400,76,.2]]);
    line(silver,30,[[204,66,.1],[247,48,6],[279,42,9],[311,55,5],[344,56,1],[386,59,.1]],4);
    line(fire,34,[[253,42,.1],[281,40,1.45],[323,52,.1]],.9);
    for(let i=0;i<4;i++){
      const a=334+17*i;
      panel(i===3?white:silver,32,[a,75,a+11,75,a+7,64-(i===3?12:i===0?5:0)],3,.3);
    }
    for(let j=0;j<4;j++){
      const a=173+j*20;
      line(iron,36,[[a-21,102,.1],[a,87,3.3],[a+3,69,3.1],[a+17,60,.1]],2.8);
      line(silver,38,[[a-9,96,.1],[a+1,83,1.25],[a+8,65,.1]],1.1);
      line(fire,36,[[a-14,91,.1],[a-6,82,1.65],[a-2,71,.2]],.85);
    }
    line(iron,36,[[235,112,.2],[261,104,4],[276,91,3],[257,70,.1]],2);
    line(silver,38,[[241,113,.2],[258,105,1.2],[269,90,1.65],[260,79,.2]],1);
    line(black,35,[[219,83,.1],[269,66,6],[301,70,4],[327,79,.1]],2.3);
    line(fire,37,[[228,84,.1],[270,66,2.4],[303,71,.1]],1.6);
    line(iron,33,[[310,90,.1],[325,94,2.6],[339,91,.1]],1.7);
    for(const [a,y,r] of [[246,86,4.1],[348,81,2.45],[52,65,3.1],[-230,57,3.5]])fastener(a>200?38:28,a,y,r,silver);
    line(iron,19,[[368,61,.5],[413,60,8],[486,59,6],[572,67,.1]],4);
    line(silver,22,[[374,56,.5],[416,54,3.6],[503,56,2],[574,67,.1]]);
    line(fire,23,[[402,61,.2],[461,60,1.7],[563,66,.1]],1.2);
    for(const a of [420,500,560]){
      ring(iron,a-4,a+7,86,14,14);ring(silver,a-3,a,86,14.6);ring(fire,a+2,a+4,86,14.4);
    }
    // Join the lower blade to the barrel with inlaid clamp saddles.
    for(const a of [420,500]){
      panel(iron,14,[a-12,91,a+4,93,a+9,74,a+24,62,a-5,56,a-12,62,a-4,71],7);
      line(silver,18,[[a-9,94,.2],[a+3,77,3.1],[a+20,61,.2]],2.2);
    }
    for(let i=0;i<3;i++){
      const a=328+i*22;
      line(silver,35,[[a-7,88,.1],[a+5,93-i*2,2.65],[a+20,83,.12]],2.1);
    }
    // Nested swept-back shoulder under light-catching graphite folds.
    panel(black,22,[-272,85,-233,93,-107,76,-58,90,-57,52,-128,41,-270,-18],5);
    line(silver,25,[[-270,-15,.1],[-245,34,7],[-213,49,5],[-138,52,2],[-65,78,.1]],4);
    line(iron,25,[[-268,82,.1],[-223,72,8],[-124,65,6],[-60,86,.1]],4);
    line(fire,29,[[-265,77,.1],[-220,68,1.7],[-131,63,.2]],1);
    line(silver,25,[[-271,86,.1],[-244,84,3],[-148,78,.2]]);
    panel(black,23,[-63,100,21,96,136,79,175,51,80,46,-51,56],4);
    line(silver,26,[[-60,102,.1],[-25,79,8],[18,76,4],[55,87,5],[143,73,.2]],4);
    line(fire,28,[[-56,94,.1],[-27,70,2.4],[20,68,1.3],[66,81,.3]],1.4);
    line(iron,26,[[-31,51,.1],[20,59,4],[68,71,5],[139,64,.1]],3);
    line(iron,27,[[-36,88,.1],[17,88,4.9],[61,97,5],[98,87,.1]],3.1);
    line(fire,30,[[-14,90,.1],[34,91,1.3],[58,97,.1]],1);
    for(let i=0;i<5;i++){
      const a=50+i*15;
      line(i%2===0?iron:silver,28,[[a-16,55,.2],[a,62,3.8],[a+11,80,.1]],2);
      line(fire,30,[[a-7,56,.1],[a+3,64,1.15],[a+10,76,.1]],.9);
    }
    for(let i=0;i<3;i++){
      const a=101+i*25;
      inset(black,19,[[a,32,5],[a+7,-21,9],[a+28,-65,9],[a+70,-110+i*9,6]],3);
      inset(fire,23,[[a,25,1.5],[a+7,-21,3.45],[a+28,-65,3.25],[a+68,-108+i*9,1.3]],2.1);
      inset(silver,22,[[a-7,21,.2],[a,-17,1.3],[a+21,-64,1.6],[a+61,-111+i*9,.1]],1);
    }
    panel(iron,0,[167,-110,213,-77,230,-88,179,-130],44,.7,m);
    panel(silver,0,[172,-122,225,-85,230,-89,177,-131],46,.7,m);
  }
  function star(){
    // Lens seat, scalloped collar, and the transition into the zoom drum.
    for(const a of [-103,-63,-31,227,288,310]){
      const r=a<0?30.9:35.7;
      ring(black,a-2,a+2,175,r+.2);
      ring(gold,a-1.35,a+.25,175,r+.6,r+1.2);
      ring(pale,a+.25,a+1.3,175,r+1.2,r+.34);
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      const y=175+31.1*Math.cos(a),x=31.1*Math.sin(a);
      const g=rolled([-114,-1.7,-112,-2.35,-106,-2.35,-104,0,-106,2.35,-112,2.35,-114,1.7],1.5,.31,1.05);
      f.add(g,j%4?gold:glint,x,y,0,0,0,Math.PI/2-a);
    }
    for(const [a,x] of [[-78,30],[263,35]]){
      panel(blue,x,[a-26,175,a-8,188,a+9,184,a+26,175,a+7,164,a-9,163],2.6);
      for(let j=0;j<4;j++){
        const turn=j*Math.PI/2;
        atStar(turn,a,x+1.85);
      }
      fastener(x+2.6,a,175,4.3,pale);
      for(const sign of [-1,1])f.add(new T.CylinderGeometry(2.46,2.85,1.2,8),glint,sign*(x+5.05),175,-a,0,0,Math.PI/2);
    }
    function atStar(turn,a,x){
      const point=(u,v,w)=>[a+u*Math.cos(turn)-v*Math.sin(turn),175+u*Math.sin(turn)+v*Math.cos(turn),w];
      const r=turn%Math.PI===0?25:14;
      line(gold,x,[point(0,0,1.4),point(7,-2,2.8),point(r,0,.1)],1.85);
      line(pale,x+1.7,[point(1,0,.1),point(7,-2,.7),point(r*.8,0,.1)],.6);
    }
    // Porcelain optical housings and gold bearing faces frame the blue lens.
    for(const [a,b,r,s,mat] of [
      [-117,-111,30,31,gold],[-111,-107,31,31,pale],[-107,-101,30,30,blue],
      [-101,-63,30,30,white],[-63,-53,30,29,gold],[-53,-30,29,29,blue],
      [-30,-26,29,29,silver],[-25,-18,28,22,white],[-16,-11,22,22,gold],
      [8,48,20,20,blue],[110,162,20,20,white],[164,169,21,21,gold],
      [177,228,21,32,blue],[228,240,33,35,gold],[240,288,35,35,white],
      [288,307,35,35,blue],[308,315,35,36,pale],[315,319,36,35,gold]]){
      ring(mat,a,b,175,r,s);
    }
    for(const [a,r] of [[-106,31],[-44,30],[173,22],[295,36]])ring(fire,a,a+2.4,175,r);

    line(gold,35,[[224,167,.1],[252,179,5],[274,175,2],[296,182,.1]],2.8);
    line(blue,36,[[235,164,.1],[254,171,3],[278,170,.1]]);
    panel(blue,34,[-282,112,-212,114,-107,107,-53,111,169,113,255,108,311,95,275,64,97,67,-68,76,-276,85],4);
    line(white,36,[[-281,112,1],[-246,103,7],[-162,99,5],[-112,104,9],[31,95,3],[93,101,.1]],3);
    line(gold,37,[[-278,92,.3],[-228,94,2.5],[-174,89,2],[-114,95,3],[-5,86,.1]]);
    line(white,36,[[-94,81,.1],[3,88,3],[68,78,8],[119,78,4],[172,93,4],[226,89,.1]],3);
    line(gold,37,[[-26,80,.1],[44,75,2],[72,68,2.5],[116,68,3],[173,86,.1]]);
    line(fire,37,[[-69,94,.1],[-8,92,2],[52,86,.15]],1.2);
    line(white,37,[[98,104,.2],[143,108,6],[202,102,5],[254,109,9],[314,104,.2]],4);
    line(gold,37,[[146,72,.1],[195,86,4],[220,82,6],[270,92,3],[305,86,.1]],3);
    line(fire,39,[[166,72,.1],[202,77,2.4],[260,72,.1]],1);
    for(const a of [-87,264]){
      for(let i=-2;i<=2;i++){
        const x=a+4.9*i;
        if(Math.abs(i)>1)ring(iron,x,x+.8,175,a<0?30.45:35.55);
      }
    }
    for(const [a,y,r] of [[-230,101,3.2],[83,88,4.2],[230,84,3.3],[306,93,3.5],[617,94,3.4]])fastener(39,a,y,r,gold);
    line(gold,38,[[35,99,.1],[72,103,2.4],[92,100,3],[125,86,.1]],2.2);
    line(blue,38,[[41,93,.1],[70,97,4.2],[94,94,5],[125,88,.1]],2);
    line(fire,40,[[45,93,.1],[70,98,1.2],[91,95,.1]],.8);
    panel(blue,36,[205,98,251,114,303,110,330,92,306,65,235,62,214,72],4);
    panel(white,38,[222,100,252,112,311,105,288,92,307,73,266,64,222,75,256,84],3.2);
    line(gold,40,[[214,101,.1],[259,99,3.65],[279,89,3],[315,75,.1]],2.8);
    line(blue,40,[[228,75,.1],[258,79,4.4],[277,89,4],[308,104,.1]],2.6);
    line(fire,42,[[231,78,.1],[260,81,1.6],[298,99,.1]],1.5);
    fastener(42,271,87,4.2,gold);
    // Alternating chamfers, recessed glazing and a thin inner caustic.
    panel(blue,35,[291,105,313,116,601,116,626,99,619,69,584,61,314,61,292,76],4);
    for(let i=0;i<8;i++){
      const a=325+39*i;
      panel(black,37,[a-20,92,a,110,a+20,92,a,72],2,.46);
      panel(fire,38,[a-16,92,a,105,a+16,92,a,78],2,.28);
      panel(glint,39,[a-14,92,a,103,a+9,92,a-2,88],1,.17);
      panel(blue,39,[a-12,89,a,82,a+13,92,a+2,85],1,.14);
      line(pale,39,[[a-20,88,.1],[a-3,73,1.38],[a+18,87,.2]],1.3);
      line(silver,39,[[a-18,99,.1],[a,110,2],[a+18,95,.1]],1.6);
      line(i%2?gold:white,39,[[a-22,112,.1],[a-8,104,2.4],[a+12,82,2],[a+21,76,.1]],1.7);
    }
    line(white,37,[[277,92,.1],[315,113,6],[375,114,4],[511,114,3],[590,112,6],[629,98,.1]],3);
    line(gold,37,[[286,86,.1],[313,67,5],[388,64,2.5],[519,64,2],[597,67,4],[627,84,.1]],3);
    line(white,36,[[297,68,.5],[338,58,5],[566,57,5],[613,68,.1]],3);
    for(const [a,b,r,s,mat] of [[626,650,26,24,gold],[650,665,24,20,white],[665,761,20,18,blue],[762,770,19,19,pale],
      [782,857,18,18,white],[861,937,18,18,blue],[937,944,19,19,gold],[945,972,18,18,blue],[972,986,19,21,white]]){
      ring(mat,a,b,92,r,s);
    }
    for(const a of [672,740,868,960])ring(fire,a,a+3,92,20);
    panel(blue,28,[86,37,214,20,216,-78,84,-62],3,.54,m);
    inset(white,30,[[85,26,2],[101,8,9],[107,-36,5],[131,-66,.1]],4);
    inset(gold,31,[[95,32,.1],[117,6,4],[119,-24,2],[139,-54,.1]],2.2);
    inset(white,30,[[217,14,.2],[197,-6,7],[193,-40,4],[176,-73,.1]],4);
    panel(gold,30,[128,-16,151,14,175,-16,151,-53],3,.6,m);
    panel(fire,32,[134,-16,151,6,168,-16,151,-43],2,.3,m);
    panel(glint,33,[144,-16,151,4,155,-16,151,-34],1,.2,m);
    panel(white,0,[82,-58,218,-73,219,-84,81,-69],62,.8,m);
    panel(gold,0,[81,-67,219,-82,219,-86,81,-71],63,.5,m);
  }
  if(id==='ak')frost();else if(id==='barrett')star();else ember();
  const halo=enamelGlow(f,id);
  f.finish();m.finish();view.body.add(group);view.body.getObjectByName('magazine').add(badge);
  const step=chaseFinish(id,[gold,pale,black,iron,silver,white,red,blue,fire,glint,halo],fire,glint,view);
  return {group,badge,step};
}
