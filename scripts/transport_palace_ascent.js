import {ceilingRose,treadLip} from './transport_palace_joinery.js';
import * as THREE from 'three';

const ink=0x112f39,walnut=0x6a3c29,brass=0xd8af6a,ivory=0xe1d7be,lamp=0xffce83;
const PI=Math.PI;

// Original enamel mural. A common field extends through the five physical
// frames. Heading upstairs, the first sight above the landing is the sunrise.
function crossing(k){
  const canvas=document.createElement('canvas');
  canvas.width=1920;canvas.height=512;
  const c=canvas.getContext('2d');
  const sky=c.createLinearGradient(0,0,0,510);
  for(const [y,color] of [[0,'#102638'],[.59,'#317580'],[.65,'#86a797'],[1,'#0d2b37']])sky.addColorStop(y,color);
  c.fillStyle=sky;c.fillRect(0,0,1920,512);
  const sunX=960,sunY=301;
  function shape(fill,stroke,points){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.stroke();}
  }
  function ring(x,y,r,color,width=0){
    c.beginPath();c.arc(x,y,r,0,PI*2);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
    else{c.fillStyle=color;c.fill();}
  }
  for(let j=0;j<80;j++){
    const a=j*PI/80;
    const pt=(angle,r)=>[sunX+Math.cos(angle)*r,sunY-Math.sin(angle)*r];
    shape(j%4?'#ddb46453':'#fbc67490',null,[pt(a-.002,107),pt(a+.002,107),pt(a+.003,1040),pt(a-.003,1040)]);
  }
  for(const r of [224,229,165,137,126,121])ring(sunX,sunY,r,'#edc880',r===126?6:2);
  ring(sunX,sunY,108,'#fce3a1');
  for(const side of [-1,1]){
    for(let layer=0;layer<4;layer++){
      const points=[[sunX+side*1030,399]];
      for(let j=0;j<=44;j++){
        const x=j/44;
        points.push([sunX+side*(1001-x*(772-layer*127)),155+42*layer+x*129+Math.sin(x*19+layer)*28+Math.cos(j*1.3)*10]);
      }
      points.push([points.at(-1)[0],399]);
      shape(['#46757b','#285560','#183a4a','#132d3b'][layer],'#cbac71',points);
    }
  }
  for(let j=0;j<20;j++){
    const points=[];
    for(let i=0;i<=160;i++){
      const x=i*12;
      points.push([x,330+10*j+Math.sin(x*.019+.6*j)*6+Math.cos(x*.031+j)*3]);
    }
    c.lineWidth=j%3?1.2:3;
    shape(['#38767a','#1f5765','#224758','#133645'][Math.floor(j/5)],'#d9b574',[...points,[1920,540],[0,540]]);
  }
  // Layered hull, spars and individually cut sails in gold leaf.
  const gold='#fff0c2';
  c.lineWidth=3;
  shape('#0f2334',gold,[[767,316],[879,328],[1025,327],[1158,308],[1112,356],[822,356]]);
  for(let i=0;i<3;i++){
    const x=873+91*i,y=i===1?44:i===0?127:114;
    c.fillStyle=gold;c.fillRect(x,y,4,330-y);
    shape('#db8746',gold,[[x,y],[x-66,y+16],[x,y+24]]);
    for(let j=0;j<3;j++){
      const h=(290-y)/3,top=y+27+j*h;
      shape(i===1?'#ffe4a5':'#cf9252','#fff0c2',[[x+5,top],[x+57+6*j,top-6],[x+49+6*j,top+h*.52],
        [x+61+6*j,top+h-12],[x+6,top+h-5]]);
    }
  }
  shape('#bf874c',gold,[[866,183],[792,305],[859,305]]);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const painting=new THREE.Mesh(new THREE.PlaneGeometry(7.5,2),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
  painting.name='xuanhai-dawn-crossing';painting.userData.decorative=true;
  painting.rotation.y=-PI/2;painting.position.set(21.898,9.22,0);k.group.add(painting);
  for(const side of [-1,1]){
    for(const u of [.75,2.25,3.76])k.box(21.876,9.22,side*u,.055,2.04,u>3?.064:.022,brass,false,'gold');
    k.box(21.872,9.22+side*1.011,0,.084,.05,7.59,brass,false,'gold');
    k.box(21.93,9.22+side*1.087,0,.07,.014,7.47,lamp,false,'glow');
  }
}

// No ladders or warps: one broad flight above the suite forks at the mural.
// Both upper returns connect to the conservatory and offer a view down it.
export function buildAscent(k){
  const y0=4.5,y1=7.95,x0=12.88,x1=19.08,b=2.11,far=22,edge=7.75,top=10.6;
  const n=20,rise=(y1-y0)/n,run=(x1-x0)/n;
  function solid(x,X,y,Y,z,Z,c,f,walk=false){
    k.box((x+X)/2,(y+Y)/2,(z+Z)/2,X-x,Y-y,Z-z,c,false,f);
    k.collide(x,X,y,Y,z,Z,walk,c);
  }
  solid(12,x0,y0-.035,y0,-b,b,ivory,'stone',true);
  solid(x1,far,y1-.28,y1,-edge,edge,ivory,'stone',true);
  solid(far,far+.13,y1-.28,top,-edge,edge,walnut,'wood');
  solid(12.17,far,top,top+.12,-edge,edge,ivory,'porcelain');
  for(let i=0;i<n;i++){
    const x=x0+i*run,y=y0+(i+1)*rise;
    solid(x,x+run,y0-.03,y,-b,b,ivory,'stone',true);
    k.box(x+run/2,y+.004,0,run,.008,2.61,0x185058,false,'rug');
    k.box(x-.003,y-rise/2,0,.008,rise,2.61,0x185058,false,'rug');
    treadLip(k,x,y+.009,0,2.61,false,0x185058,'rug',1.25);
    k.pipe([x-.014,y-rise+.022,-1.365],[x-.014,y-rise+.022,1.365],.014,brass,'gold',6);
    for(const s of [-1,1]){
      treadLip(k,x,y+.001,1.706*s,.78,false,ivory);
      k.pipe([x-.014,y-rise+.022,s*1.33],[x-.014,y-rise+.022,s*1.375],.025,brass,'gold');
    }
  }
  for(const s of [-1,1]){
    const ordered=(a,b)=>s>0?[a,b]:[-b,-a];
    solid(12,x1,y1-.26,y1,...ordered(b,edge),ivory,'stone',true);
    solid(12.17,far,y1-.28,top,...ordered(edge,edge+.12),ink,'wood');
    // The raised return wall continues into a clear upper balustrade.
    solid(12.17,x1,y0,y1-.26,...ordered(b,b+.146),walnut,'wood');
    k.box(15.62,8.443,s*(b+.046),6.91,.962,.049,0x829da6,false,'glass');
    k.collide(12.17,x1,y1,y1+1,...ordered(b,b+.103),false,brass);
    for(const [h,r,c,f] of [[8,.029,brass,'gold'],[8.885,.022,brass,'gold'],[8.946,.047,walnut,'wood']])
      k.pipe([12.17,h,s*(b+.046)],[x1,h,s*(b+.046)],r,c,f);
    for(let j=0;j<=8;j++)k.pipe([12.21+j*.855,y1,s*(b+.046)],[12.21+j*.855,8.95,s*(b+.046)],.029,brass,'gold');
    // The veneer panels follow the incline. Stop the stiles at the
    // stringer so they cannot protrude through the last few treads.
    const height=x=>y0+Math.max(0,x-x0)*rise/run;
    const point=(x,h,offset)=>[x,h,s*(b-offset)];
    for(let j=0;j<6;j++){
      const a=12.275+j*.98,B=a+.927,Z=7.59,lo=height(B)+.215;
      if(Z-lo<.25)break;
      const curve=new THREE.Shape();
      curve.moveTo(a,lo);curve.lineTo(B,lo);curve.lineTo(B,Z-.29);
      curve.bezierCurveTo(B,Z+.04,a,Z+.04,a,Z-.29);curve.closePath();
      k.add(new THREE.ExtrudeGeometry(curve,{depth:.012,curveSegments:8,bevelSize:.017,
        bevelThickness:.015,bevelSegments:2}).translate(0,0,s*b-(s>0?.029:-.017)),0x61301f,'wood');
      for(const px of [a+.055,B-.055])k.pipe(point(px,lo+.062,.048),point(px,Z-.289,.048),.009,brass,'gold',6);
      k.pipe(point(a+.055,lo+.062,.048),point(B-.055,lo+.062,.048),.009,brass,'gold',6);
      const arc=t=>point((a+B)/2+.409*Math.cos(t),Z-.289+.201*Math.sin(t),.048);
      for(let j=0;j<10;j++)k.pipe(arc(j*PI/10),arc((j+1)*PI/10),.009,brass,'gold',5);
    }
    k.pipe([x0,5.415,s*1.96],[x1,8.865,s*1.96],.044,walnut,'wood',14);
    k.pipe([x0,5.36,s*1.96],[x1,8.81,s*1.96],.012,brass,'gold',8);
    for(let i=0;i<=n;i+=2){
      const x=x0+run*i,y=y0+i*rise;
      k.pipe([x,y+.916,s*1.96],[x,y+.916,s*2.118],.022,brass,'gold');
    }
    k.box(17,7.955,s*5.61,9.92,.012,1.94,0x214d57,false,'rug');
    k.box(20.53,7.955,s*2.32,1.94,.012,4.64,0x214d57,false,'rug');
    for(const t of [-1,1]){
      k.pipe([16.31-4.275,7.963,s*(5.61+t*.874)],[16.31+4.275+t*.819,7.963,s*(5.61+t*.874)],.006,brass,'gold',5);
      k.pipe([20.53+t*.874,7.963,0],[20.53+t*.874,7.963,s*(5.61+t*.874)],.006,brass,'gold',5);
    }
    // Fluted outer wall, brass jambs and frosted light boxes.
    for(let j=0;j<7;j++){
      const x=12.91+j*1.395;
      k.box(x,9.23,s*7.698,1.35,2.31,.09,0x254451,false,'stone');
      for(const t of [-1,1])k.box(x+.604*t,9.23,s*7.64,.018,2.22,.046,brass,false,'gold');
      if(j%2===1){
        k.pipe([x,9.26,s*7.675],[x,9.26,s*7.54],.182,walnut,'wood',14);
        k.pipe([x,8.97,s*7.522],[x,9.55,s*7.522],.107,lamp,'glow',16);
        for(const t of [-1,1]){
          k.pipe([x,9.26+t*.279,s*7.522],[x,9.26+t*.319,s*7.522],.124,brass,'gold',16);
          k.add(new THREE.SphereGeometry(.112,12,6).scale(1,.76,1).translate(x,9.26+t*.307,s*7.522),brass,'gold');
        }
        for(let j=-2;j<=2;j++){
          const xx=x+.107*Math.sin(j*.65),zz=s*(7.522-.107*Math.cos(j*.65));
          k.pipe([xx,8.98,zz],[xx,9.54,zz],.007,brass,'gold',5);
        }
      }
    }
    for(const h of [8.08,10.46]){
      k.box(17.11,h,7.616*s,9.8,.059,.089,brass,false,'gold');
      k.box(21.954,h,5.745*s,.081,.07,3.971,brass,false,'gold');
    }
    for(const x of [14,17.5,20.66]){
      ceilingRose(k,x,top,s*5.6,.246);
      k.light(x,10.23,s*5.6,0xffdfad,3.21,1.33);
    }
  }
  for(const x of [13.84,16.95,20.06]){
    ceilingRose(k,x,top,0,.57,true);
    for(const r of [1.043,1.121]){
      const rim=new THREE.RingGeometry(r-.017,r,48).rotateX(Math.PI/2);
      k.add(rim.translate(x,top-.006,0),brass,'gold');
    }
    k.light(x,10.09,0,0xffe2c2,4.72,1.62);
  }
  crossing(k);
}
