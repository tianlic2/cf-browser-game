import * as THREE from 'three';
import {extraPlates,outerEnd,sheerAt,bays, boatZ, deckY as Y, hatch, shipEdge as edge, wingEnd as end} from './transport_refit_layout.js?v=xuanhai-theatre-glass-1';
import {createRefitKit} from './transport_refit_kit.js';
import {createLifeboat} from './transport_lifeboat.js';
import {buildGallery} from './transport_gallery.js';
import {createPalace} from './transport_palace.js';
import {buildCoaming} from './transport_palace_access.js';
import {buildHold} from './transport_hold.js?v=xuanhai-theatre-glass-1';
import {buildSAR} from './transport_sar.js';
import {buildResearch} from './transport_research.js';
import {buildMoonpool} from './transport_moonpool.js?v=xuanhai-theatre-glass-1';
import {stationSigns} from './transport_station_signs.js?v=xuanhai-theatre-glass-1';
import {buildCape} from './transport_capes.js';

const primer=0x384952, zinc=0x9a9d92, gold=0xc29645, railPaint=0xbbb9a6;

// One short raised landing, with access both along the side and from the
// open end of the adjacent cargo bay. The main deck stays on its old datum.
function boatLanding(k) {
  const x0=-22.85,x1=-19.15,a=-13.9,b=-6.9,y=Y+1.08;
  k.block(x0,x1,Y,y,a,b,0x637782);
  k.block(x0,x1,y-.025,y+.003,a,b,0xc6cbcb,false,'deck');
  k.rail([x0,y,a],[x0,y,b],1.02,railPaint);
  k.rail([x1,y,a],[x1,y,b],1.02);
  for(const s of [-1,1]){
    const z=s>0?b:a;
    for(let i=0;i<6;i++){
      const cy=y-i*.18,cz=z+s*(i+.5)*.36;
      k.box((x0+x1)/2,(Y+cy)/2,cz,x1-x0,cy-Y,.36,0x54636a,true);
      k.box((x0+x1)/2,cy-.009,cz+s*.153,x1-x0,.023,.045,gold);
    }
    for(const x of [x0,x1])k.rail([x,y,z],[x,Y,z+s*2.16],1.02);
  }
}

function pallet(k,x,z,w,d,h,tint,wood=false,y=Y){
  const skin=wood?'wood':'canvas';
  k.box(x,y+h*.5,z,w,h,d,tint,true,skin);
  const band=wood?0x8a7250:0x383c34;
  for(const sign of [-1,1]){
    const px=x+sign*(w*.5-.13),pz=z+sign*(d*.5-.13);
    k.box(px,y+h*.5,z,.062,h+.012,d+.02,band);
    k.box(x,y+h*.5,pz,w+.02,h+.02,.055,band);
    for(const t of [-1,1]){
      k.box(px,y+.43*h,z+t*(d*.5+.016),.104,.155,.024,zinc);
      k.box(px,y+.43*h,z+t*(d*.5+.031),.074,.11,.011,band);
    }
    k.box(x,y+.074,pz,w+.03,.145,.135,primer);
    if(wood){
      k.box(x,y+h-.075,pz,w+.03,.13,.13,band);
      const brace=new THREE.BoxGeometry(.145,Math.hypot(w-.21,h-.16),.055);
      brace.rotateZ(sign*Math.atan2(w-.21,h-.16)).translate(x,y+h/2,z+sign*(d*.5+.034));
      k.add(brace,0x947d5e);
    }
  }
}
function bitts(k,x,z) {
  k.box(x,Y+.065,z,.84,.13,1.72,primer,true);
  for(const offset of [-.43,.43]){
    const p=z+offset;
    for(const [r,lo,hi,color] of [[.28,0,.21,primer],[.206,.21,.64,0x2a3639],[.28,.64,.71,0x3f4643],[.24,.71,.74,0x65583f]])
      k.pipe([x,Y+lo,p],[x,Y+hi,p],r,color,'steel',20);
    k.collide(x-.22,x+.22,Y,Y+.74,p-.22,p+.22);
    for(const t of [-1,1])for(const u of [-1,1])
      k.pipe([x+t*.27,Y+.13,p+u*.24],[x+t*.27,Y+.176,p+u*.24],.04,zinc,'steel',6);
  }
  for(let i=0;i<5;i++){
    const r=.27+i*.044;
    const loop=new THREE.TorusGeometry(r,.025,6,36).rotateX(Math.PI/2);
    k.add(loop.translate(x,Y+.032,z+1.52),i%2?0x9e8d6a:0x847153);
  }
}

// Beaded steel sheets close the exposed ends of former shared BSP faces.
// Folded edges, pressed ribs and stepped ends keep their structural scale.
function closeStacks(k){
  for(const [x,z,s,base,top,tint] of [
    [-13.10,3.83,1,3.04,6.086,0x728688],
    [13.31,-2.55,1,Y,3.078,0x546c79],
    [13.31,26.065,-1,Y,3.10,0x6b7b76]
  ]){
    const y=(base+top)/2,h=top-base;
    k.box(x,y,z,3.16,h,.071,tint,true);
    for(let i=-8;i<=8;i++)k.box(x+i*.17,y,z+s*.052,.089,h-.159,.045,tint);
    for(const side of [-1,1]){
      k.box(x+side*1.53,y,z+s*.065,.112,h,.14,primer);
      k.box(x,y+side*(h/2-.062),z+s*.063,3.13,.125,.135,primer);
      for(let j=0;j<4;j++)k.box(x+side*1.53,base+.22+j*.86,z+s*.138,.033,.033,.014,zinc);
    }
  }
  // Boards and fasteners on the original cases were modelled separately.
  // Restore just their missing end faces, inside the original binding strips.
  for(const [x,y,z,w,h,s] of [
    [13.715,4.045,-2.548,2.377,1.996,1],
    [-14.022,.508,8.64,1.32,1.016,-1],
    [-12.702,.508,8.64,1.32,1.016,-1],
    [-14.022,1.524,8.64,1.32,1.016,-1]
  ]){
    const face=z+.032*s;
    k.box(x,y,z,w,h,.03,0xb5b4a2,false,'wood');
    for(const t of [-1,1]){
      k.box(x+t*(w/2-.05),y,face,.096,h,.044,0x826343);
      k.box(x,y+t*(h/2-.05),face,w-.192,.096,.044,0x826343);
    }
    const brace=new THREE.BoxGeometry(.092,Math.hypot(w-.21,h-.22),.038);
    k.add(brace.rotateZ(s*Math.atan2(w-.21,h-.22)).translate(x,y,face),0x9c805e);
  }
  // The old cargo and safety boards now have a visible seaward side.
  for(const [s,z] of [[-1,11.627],[1,-12.742]]){
    const x=s<0?-14.94:15.235;
    k.box(x,4.67,z,.15,3.28,10.87,0x717f80,true,'wall');
    for(let i=0;i<7;i++){
      const zz=z+(i-3)*1.79;
      k.box(x+s*.115,4.64,zz,.099,3.41,.082,primer);
      for(const y of [3.27,5.98])k.box(x+s*.176,y,zz,.045,.19,.19,zinc);
    }
    for(const y of [3.11,6.24])k.box(x+s*.097,y,z,.165,.16,10.93,primer);
    // The board projects beyond the stack at the port hatch.
    if(s<0)k.box(x,1.53,z-5.36,.17,3,.119,primer,true);
  }
}

function wings(k,radar) {
  closeStacks(k);
  buildCoaming(k);
  extraPlates((a,b,c,d)=>k.collide(a,b,-.2,Y,c,d),(s,taper,tip)=>{
    const slope=(edge-tip)/(outerEnd-taper);
    const deck=k.collide(-edge,edge,-.2,Y,Math.min(s*taper,s*outerEnd),Math.max(s*taper,s*outerEnd));
    deck.roundedFootprint=false;
    for(const side of [-1,1])deck.planes.push([side,0,s*slope,edge+taper*slope]);
  });
  for(const s of [-1,1]){
    const x=s*(edge-.14);
    // Steel sheer strake, scuppers and bulwark. The collision-only outer
    // limit mirrors the original map's boundary above the visible railing.
    k.box(x,-1.98,0,.23,4.32,end*2,0x384e59);
    k.box(x,Y+.124,0,.26,.25,end*2,0x657579);
    k.rail([x,Y+.21,-end],[x,Y+.21,end],1.02,railPaint);
    k.pipe([x,Y+1.23,-end],[x,Y+1.23,end],.038,gold);
    const limit=k.collide(x-.07,x+.07,Y,12,-end,end,false);
    limit.textures=['tools/toolsplayerclip'];
    for(let j=-14;j<=14;j++) {
      const z=j*2;
      k.box(x-.14*s,Y+.115,z,.015,.089,.39,0x263238);
      k.box(x-.16*s,Y+.203,z,.18,.315,.085,zinc);
      k.box(x-s*1.14,Y+.004,z,.07,.006,1.56,gold);
      k.box(s*15.26,Y+.004,z,.065,.005,1.8,0xba9250);
    }
    for(const z of [-25,-2.8,22.55])bitts(k,x-.81*s,z);
  }
  // Close the backs of original cargo brushes. Their ocean-facing faces were
  // culled at BSP compile time, and become visible from the new promenades.
  for(const [x,runs] of [
    [-14.84,[[-end,-21.53,6.11],[-15.19,-5.68,6.09],[8.62,20.21,3.12],[26.54,end,3.12]]],
    [15.17,[[-end,-27.86,3.12],[-21.53,-2.535,3.11],[26.06,end,3.12]]]
  ]) for(const [a,b,h] of runs) {
    const s=Math.sign(x),z=(a+b)/2;
    k.box(x,(h+Y)/2,z,.14,h-Y,b-a,0x84969b,true,'wall');
    for(let i=0;i<=Math.ceil((b-a)/2.7);i++){
      const t=a+(b-a)*i/Math.ceil((b-a)/2.7);
      k.box(x+s*.083,h/2,t,.085,h,.115,primer);
    }
    for(const y of [.2,h-.072])k.box(x+s*.087,y,z,.08,.132,b-a,0x566269);
    k.pipe([x+s*.123,2.53,a],[x+s*.123,2.53,b],.047,0x984f38);
  }
  for(const [x0,x1,,,a,b] of bays){
    const port=x0<0,open=port?(a>3.8&&a<9):a> -3,lo=port?-14.92:x0,hi=port?x1:15.23;
    k.collide(lo,hi,-.10,Y,a,b);
    if(open)continue;
    const z=(a+b)/2,x=(lo+hi)/2;
    k.box(x,3.017,z,hi-lo,.112,b-a,0x4e616b,true);
    for(const px of [lo,hi]){
      k.box(px,2.96,z,.165,.205,b-a+.18,0x495f68);
      for(const pz of [a+.065,b-.065]){
        k.box(px,1.53,pz,.164,3,.154,primer,true);
        k.box(px,1.03,pz,.175,.42,.175,gold);
      }
      k.box(px,2.84,z,.21,.082,.88,primer);
      k.box(px,2.79,z,.18,.042,.76,0xffe2a0,false,'glow');
    }
    for(const pz of [a,b])k.box(x,1.53,pz,hi-lo,3.04,.082,0x677b84,true,'wall');
  }
  boatLanding(k);
  // Broken groupings leave a clear walking line on either side.
  for(const [x,z,w,d,h,col,timber] of [
    [-16.65,-24.4,2.7,3.45,2.68,0xb1bfc5],[-21,-19.4,2.25,2.38,1.79,0xdad3bf,true],
    [-16.58,-9.52,2.18,3.55,2.15,0xa9bcad],[-16.1,-6.88,1.57,1.46,1.45,0xecd6b7,true],
    [-16.52,4.1,1.86,2.1,1.57,0xa2b4a7],[-20.26,9.42,2.47,2.65,1.61,0xe4d9bc,true],
    [-16.52,16.85,2.83,4.06,2.67,0xbfc7bd],[-20.71,23.92,1.87,2.14,1.72,0xb4c3bd],
    [19.79,-22.36,3.7,2.47,2.87,0xa8b6bc],[16.88,-15.73,2.49,3.8,2.44,0xabb2a6],
    [19.92,-9.54,2.67,2.4,1.86,0xf4e3ca,true],[16.55,-5.51,2.41,2.9,2.24,0xd2c8b1],
    [20.29,3.73,2.62,3.44,1.89,0xb6bcb2],[20.89,8.72,2.74,2.27,2.63,0xb0bbb5],
    [20.3,23.32,1.83,2.07,1.55,0xe4d9c4,true]
  ]){
    pallet(k,x,z,w,d,h,col,timber);
    radar.push({x,z,hx:w/2,hz:d/2,kind:'crate'});
  }
  for(const z of [boatZ-3.25,boatZ+3.25])
    k.collide(-edge+.09,-edge+.92,Y,3.32,z-.34,z+.34,false,railPaint);
}

// Retain the precomputed centimetre margins on the original deck. Repaint
// only the changed strips at the same 8 texels per metre, including new roofs.
export function widenRainCover(tex,solids) {
  const canvas=document.createElement('canvas'),old=tex.image;
  const size=old.width/36;
  canvas.width=size*48;canvas.height=size*152;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#040000';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(old,6*size,27*size);
  const image=ctx.getImageData(0,0,canvas.width,canvas.height),a=image.data;
  for(let r=0;r<canvas.height;r++){
    const z=(r+.5)/size-76;
    if(Math.abs(z)>outerEnd)continue;
    const row=solids.filter(b=>Math.abs(z-b.z)<b.hz && !b.textures[0]?.startsWith('tools/'));
    for(let u=0;u<canvas.width;u++){
      const x=(u+.5)/size-24;
      if(Math.abs(x)>sheerAt(z))continue;
      if(Math.abs(z)<44.94 && x> -11.49&&x<11.71 && !(x>hatch[0]&&x<hatch[1]&&z>hatch[4]&&z<hatch[5]))continue;
      let top=-5.15,roof;
      for(const c of row)if(Math.abs(x-c.x)<=c.hx && c.h>top && (c.roundedFootprint || (c.h===Y && c.refit))){
        top=c.h;roof=c;
      }
      const i=(r*canvas.width+u)*4;
      a[i]=Math.round((top+4)*255/40);a[i+1]=255;
      const textile=roof?.finish==='canvas'||roof?.textures.includes('transportship/texture_81');
      a[i+2]=textile?255:roof&&roof.finish!=='wood'?128:0;
    }
  }
  ctx.putImageData(image,0,0);
  tex.image=canvas;tex.needsUpdate=true;
}

// Feed compact, colour-matched proxies into the same flat, X-reflected
// triangle source as the existing planar and ray-traced passes. Never send
// fine grating, hinges, bolts or the swinging boat mesh to the ray builder.
export function reflectRefit(proxies,colliders,light) {
  const cube=new THREE.BoxGeometry().toNonIndexed().attributes.position;
  const pos=[],uv=[],uv1=[],swatches=new Map();
  function append(x,y,z,w,h,d,paint){
    if(!swatches.has(paint))swatches.set(paint,swatches.size);
    const index=swatches.get(paint);
    for(let i=0;i<cube.count;i++){
      pos.push(-(x+cube.getX(i)*w),y+cube.getY(i)*h,z+cube.getZ(i)*d);
      uv.push((index%16+.5)/16,(Math.floor(index/16)+.5)/16);
      uv1.push(.227,.852);
    }
  }
  for(const c of colliders)if(c.refit && c.h>Y+.05 && c.hx>.044 && c.hz>.044 &&
    !c.textures[0].startsWith('tools/'))append(c.x,(c.h+c.y0)/2,c.z,c.hx*2,c.h-c.y0,c.hz*2,c.paint);
  append(-edge-1.65,2.28,boatZ,2.46,1.81,7.32,0xd86023);
  append(-edge-1.65,3.33,boatZ,1.72,.62,3.06,0xbd4519);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  for(const [paint,i] of swatches){
    ctx.fillStyle='#'+new THREE.Color(paint).getHexString();
    ctx.fillRect(i%16*8,Math.floor(i/16)*8,8,8);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const geometry=new THREE.BufferGeometry();
  for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['uv1',uv1,2]])
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,n));
  const proxy=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,lightMap:light,side:THREE.DoubleSide}));
  proxy.name='transport-refit-proxy';
  proxies.add(proxy);
}

// One small tile for painted metal. Rows of weathering run with the rolled
// stock; edge detail remains physical, with no extra pass or screen filter.
function steelPaint(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(512,512);
  let seed=58493;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let x=0;x<512;x++){
    const streak=rand()*6;
    for(let y=0;y<512;y++){
      const i=4*(x+y*512),grey=239+streak+rand()*13-(rand()<.026?rand()*51:0);
      pixels.data[i]=grey;pixels.data[i+1]=grey;pixels.data[i+2]=grey;pixels.data[i+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<740;i++){
    const x=rand()*512,y=rand()*512;
    ctx.fillStyle=rand()<.48?'rgba(133,86,54,.35)':'rgba(84,96,99,.32)';
    ctx.fillRect(x,y,.25+rand()*1.32,.7+Math.pow(rand(),4)*14);
    if(i%9===0){
      ctx.fillStyle='rgba(106,78,59,.15)';
      ctx.fillRect(x-1,y,3,2+rand()*6);
    }
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy=4;tex.name='transport-refit-steel';
  return tex;
}

export function createRefit(data,original,detail,palaceLight) {
  const source=id=>original.getObjectByName('transportship/texture_'+id).material;
  const materials={deck:source(95),wall:source(94),wood:source(234),canvas:source(83),steel:{map:steelPaint()},detail};
  const root=new THREE.Group();root.name='transport-refit';
  const start=data.colliders.length;
  const animate=[];
  for(const [name,build] of [['wings',wings],['gallery',buildGallery],['hold',buildHold],
    ['flight-deck',(k,r)=>buildCape(k,r,-1,pallet)],['science-deck',(k,r)=>buildCape(k,r,1,pallet)],
    ['sar',buildSAR],['research',buildResearch],['moonpool',buildMoonpool]]){
    const kit=createRefitKit(name,materials,data.colliders);
    const tick=build(kit,data.topdown);
    if(typeof tick==='function')animate.push(tick);
    root.add(kit.finish());
  }
  root.add(stationSigns());
  const boat=createLifeboat();
  boat.group.position.set(-edge,Y,boatZ);
  root.add(boat.group);
  const palace=createPalace(data,palaceLight);
  root.add(palace.root);
  root.updateMatrixWorld(true);
  const obstacles=[];
  root.traverse(m=>{
    if(m.isMesh&&!m.userData.decorative&&!m.material.transparent)obstacles.push(m);
  });
  root.userData.newBrushCount=data.colliders.length-start;
  return {root,obstacles,capture:palace.capture,update(t,camera){palace.update(t,camera);boat.update(t);for(const tick of animate)tick(t);}};
}
