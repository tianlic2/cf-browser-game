import * as THREE from 'three';
import {galleryY as level, deckY as deck} from './transport_refit_layout.js';

// A short, walk-through pair of deck lockers on a common service platform.
// The ends are inset from the old stack so a player can turn onto either stair.
const center=13.98, half=1.46;
const count=20, rise=(level-deck)/count, run=5.44/count;
const first=.12, last=23.45;
const start=first+run*count, end=last-run*count;
const portalLength=3.91;
const left=center-half, right=center+half;
const frame=0x485660, dark=0x27333a, edge=0x77818a, gold=0xd59a32;

// Full-size folded metal profile, including the shadow side of each rib.
// Keep the steel sheet continuous through its pressed bends.
function corrugation(x,z0,z1,side) {
  const p=[],uv=[];
  const y0=level+.04,y1=level+2.76;
  const folds=[[0,0],[.14,0],[.32,.034],[.68,.034],[.86,0],[1,0]];
  const vertex=(z,y,depth)=>{
    p.push(x+side*depth,y,z);
    uv.push((z-z0)/2,(y-y0)/2);
  };
  const ribs=17;
  for(let i=0;i<ribs;i++)for(let j=0;j<folds.length-1;j++){
    const [u,d]=folds[j],[v,e]=folds[j+1];
    const a=z0+(z1-z0)*(i+u)/ribs,b=z0+(z1-z0)*(i+v)/ribs;
    vertex(a,y0,d);vertex(a,y1,d);vertex(b,y0,e);
    vertex(b,y0,e);vertex(a,y1,d);vertex(b,y1,e);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

// One mip-filtered perforated surface across both stair flights. Opaque steel
// backing is recessed, so the web stands proud without shimmer on distant steps.
function treads(group) {
  const n=64,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const d=Math.min(x,y,n-1-x,n-1-y);
    const v=d<3 ? 137 : d<5 ? 211 : d<7 ? 98 : 0;
    data.set([v,v,v,v ? 255:0],(y*n+x)*4);
  }
  const map=new THREE.DataTexture(data,n,n);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  const p=[],uv=[];
  for(const [bottom,direction] of [[first,1],[last,-1]])for(let i=0;i<count;i++) {
    const z=bottom+(i+.5)*direction*run,y=deck+rise*(i+1);
    for(const [a,b] of [[0,0],[0,1],[1,0],[0,1],[1,1],[1,0]]){
      p.push(left+.066+a*(half*2-.132),y,z+(b-.5)*(run-.012));
      uv.push(48*a,5*b);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({
    map,roughness:.48,metalness:.44,alphaTest:.26,alphaToCoverage:true,
  }));
  mesh.name='transport-gallery-antislip-grating';
  mesh.receiveShadow=true;
  mesh.userData.decorative=true;
  group.add(mesh);
}

// The triangular volume under each flight houses the vent trunks. Flanged
// steel inspection panels follow the stringer rather than the stepped treads.
function stairCasing(kit,x,side,bottom,direction) {
  const {box,pipe}=kit;
  const at=u=>bottom+direction*u,out=d=>x+side*d;
  const toe=deck+.106, lip=u=>deck+rise/run*u-.178;
  const seams=[.64,1.60,2.56,3.52,4.48,5.38];
  const bolt=(u,y,d=.043)=>pipe([out(d),y,at(u)],[out(d+.013),y,at(u)],.022,0x929183,'steel',6);
  const paints=[0x67747a,0x647179,0x68757b,0x707c80,0x69797e];
  for(let j=0;j<seams.length-1;j++) {
    const a=seams[j]+.016,b=seams[j+1]-.016;
    const p=[],uv=[];
    for(const [u,y] of [[a,toe],[a,lip(a)],[b,lip(b)],[b,lip(b)],[b,toe],[a,toe]]){
      p.push(out(.012),y,at(u));uv.push(u/1.5,y/1.5);
    }
    const panel=new THREE.BufferGeometry();
    panel.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    panel.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    panel.computeVertexNormals();kit.add(panel,paints[j]);
    const h=lip(b)-toe;
    box(out(.024),toe+h*.5,at(seams[j+1]),.046,h,.079,frame);
    for(let y=toe+.095;y<lip(b)-.05;y+=.51)bolt(seams[j+1],y);
  }
  box(out(.024),deck+.068,at(2.95),.047,.126,4.98,0x36464e);
  box(out(.038),deck+.129,at(2.95),.025,.02,4.98,0x828789);
  // Edge flanges and the two staggered rows of fasteners catch the sunlight.
  const beamLength=Math.hypot(level-deck,run*count);
  for(const dy of [-.134,.054]){
    const flange=new THREE.BoxGeometry(.094,.023,beamLength-.08);
    flange.rotateX(-direction*Math.atan(rise/run));
    kit.add(flange.translate(out(.025),(level+deck)/2+dy,at(run*count/2)),frame);
  }
  for(let i=1;i<count;i++)bolt((i+.5)*run,deck+(i+.5)*rise-.045,.038);
  // Shadow recess and pitched louvres form a real depth profile in side light.
  const y=deck+.635;
  for(const u of [3.04,4,4.93]){
    box(out(.025),y,at(u),.035,.826,.729,frame);
    box(out(.045),y,at(u),.017,.738,.641,0x192228);
    for(let j=0;j<7;j++){
      const blade=new THREE.BoxGeometry(.022,.101,.632).rotateZ(side*.44);
      kit.add(blade.translate(out(.068),y-.29+.098*j,at(u)),0x58626a);
    }
    for(const a of [-1,1])box(out(.076),y,at(u+a*.327),.067,.806,.038,0x758082);
  }
  box(out(.039),deck+1.52,at(4.39),.06,.523,1.62,0x394843);
  for(const s of [-1,1])for(const t of [-1,1])bolt(4.39+t*.772,deck+1.52+s*.22,.069);
}

function flight(kit,bottom,direction) {
  const {box,rail,collide}=kit;
  const top=bottom+direction*run*count;
  for(let i=0;i<count;i++) {
    const z=bottom+direction*run*(i+.5),y=deck+(i+1)*rise;
    const front=z-direction*(run*.5-.012);
    // Keep a continuous steel riser and a flat tread at each true height.
    collide(left,right,deck,y,z-run*.5,z+run*.5);
    box(center,(deck+y-.019)/2,z,half*2-.1,y-deck-.019,run,dark);
    box(center,y-rise*.53,front,half*2-.13,rise-.02,.022,frame);
    box(center,y-.007,front,half*2-.1,.027,.035,i===0||i===count-1?gold:edge);
    for(const side of [-1,1]){
      const x=center+side*(half-.04);
      box(x,(deck+y)/2,z,.082,y-deck,run,frame);
      box(x-side*.102,y-.003,front,.126,.02,.036,gold);
    }
  }
  for(const side of [-1,1]){
    const x=center+side*(half-.04);
    const length=Math.hypot(level-deck,top-bottom);
    const slope=-direction*Math.atan(rise/run);
    const beam=new THREE.BoxGeometry(.088,.205,length).rotateX(slope);
    beam.translate(x+side*.036,(deck+level)*.5-.04,(bottom+top)*.5);
    kit.add(beam,edge);
    stairCasing(kit,x+side*.04,side,bottom,direction);
    rail([x,deck+rise,bottom+.06*direction],[x,level,top],1.04,gold);
  }
}

function portal(kit,z0,z1,paint) {
  const {box,block,pipe,collide}=kit,mid=(z0+z1)/2,len=z1-z0;
  const roof=level+2.80;
  block(left,right,level-.16,level,z0,z1,0x99a2a9,true,'deck');
  block(left,right,roof-.075,roof,z0,z1,paint);
  // Flush traffic strips and visible stiffeners beneath the roof.
  for(let i=0;i<=6;i++){
    const z=z0+.08+(len-.16)*i/6;
    box(center,roof-.104,z,2*half-.17,.06,.084,frame);
    box(center,level+.002,z,2*half-.17,.007,.035,edge);
  }
  for(const side of [-1,1]){
    const x=center+side*(half-.074);
    // A 6 cm sheet channel carries the corrugation, with recessed frame ends.
    collide(x-.07,x+.07,level,roof,z0,z1,false,paint);
    kit.add(corrugation(x,z0+.075,z1-.075,side),paint);
    for(const y of [level+.076,roof-.062]){
      box(x,y,mid,.15,.134,len,paint);
      box(x-side*.079,y-.036,mid,.012,.021,len-.17,edge);
    }
    box(x-side*.201,level+.004,mid,.041,.009,len-.17,0xc49139);
    for(let j=0;j<5;j++){
      const z=z0+.28+(len-.56)*j/4;
      box(x-side*.154,level+.007,z,.041,.013,.17,0xc49139);
    }
    for(const dir of [-1,1]){
      const z=mid+dir*(len/2-.08);
      box(x,level+1.39,z,.156,2.78,.15,paint);
      box(x-side*.08,level+1.39,z,.014,2.55,.11,dark);
      // Recessed ISO lifting sockets in both short faces.
      for(const y of [roof-.069,level-.058]){
        box(x,y,z,.173,.143,.173,edge);
        box(x,y,z+dir*.088,.089,.050,.006,dark);
        box(x+side*.088,y,z,.006,.049,.094,dark);
      }
      // Short leaves lashed back flush on the outside, leaving both ends open.
      const leaf=x+side*.116,zc=z-dir*.74;
      box(leaf,level+1.39,zc,.06,2.54,1.29,paint);
      for(let j=0;j<5;j++)box(leaf+side*.039,level+.435+j*.476,zc,.046,.112,1.21,paint);
      for(const k of [-1,1])box(leaf+side*.039,level+1.39,zc+k*.61,.041,2.53,.067,0x364f5d);
      for(const offset of [-.46,.43]){
        const rod=leaf+side*.088,rz=zc+offset;
        pipe([rod,level+.15,rz],[rod,roof-.15,rz],.019,edge);
        for(const y of [.29,1.48,2.48])box(rod,level+y,rz,.057,.082,.108,frame);
        box(rod+side*.019,level+1.02,rz-dir*.135,.04,.041,.324,edge);
      }
      for(const y of [.24,1.22,2.37]){
        const pin=x+side*.102;
        pipe([pin,level+y,z],[pin,level+y+.143,z],.035,edge);
        box(pin,level+y+.07,z-dir*.113,.05,.065,.23,frame);
      }
    }
  }
  for(const d of [-1,1]){
    const z=mid+d*(len*.5-.07);
    box(center,roof-.12,z,half*2-.18,.13,.155,paint);
    box(center,roof-.253,z,.812,.157,.158,dark);
    box(center,roof-.252,z+d*.085,.742,.091,.032,0xffe4a6,false,'glow');
    box(center+.917*d,roof-.175,z,.59,.268,.18,frame);
    for(const offset of [-.34,0,.34])box(center+offset,roof-.25,z+d*.105,.018,.131,.02,frame);
    // The four flanged feet transfer the load to the original working deck.
    for(const side of [-1,1]){
      const x=center+side*(half-.14),height=level-.16-deck;
      box(x,deck+height/2,z,.216,height,.22,frame,true);
      for(const offset of [-.11,.11])box(x+offset,deck+height/2,z,.03,height,.288,edge);
      for(const y of [deck+.044,level-.198]){
        box(x,y,z,.37,.09,.37,edge);
        for(const dx of [-.14,.14])for(const dz of [-.14,.14])
          box(x+dx,y+.056,z+dz,.036,.029,.036,dark);
      }
      box(x,deck+.81,z,.255,.177,.295,gold);
    }
  }
}

// A single atlas keeps the painted wayfinding signs in the same visual
// language as the ship's original deck numbers and cargo stencils.
function signs(group) {
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  for(let j=0;j<2;j++){
    c.save();
    c.translate(0,160*j);
    c.fillStyle='#3c534f';c.fillRect(0,0,512,160);
    c.strokeStyle='#bcbda5';c.lineWidth=3;c.strokeRect(7,7,498,146);
    c.fillStyle='#d3af5b';c.fillRect(23,27,6,105);
    c.fillStyle='#e1debf';
    c.font='bold 50px sans-serif';c.fillText('DECK 02',49,79);
    c.font='bold 25px monospace';c.fillText('UPPER WALK',51,117);
    c.translate(397,81);c.scale(j?-1:1,1);
    c.fillStyle='#e2bd63';
    c.beginPath();c.moveTo(-66,32);c.lineTo(19,-27);c.lineTo(-23,-27);
    c.lineTo(-23,-47);c.lineTo(58,-47);c.lineTo(58,29);c.lineTo(37,29);
    c.lineTo(37,-9);c.lineTo(-50,50);c.fill();
    c.restore();
  }
  c.fillStyle='#384742';c.fillRect(544,0,448,214);
  c.strokeStyle='#c9c9ad';c.lineWidth=4;c.strokeRect(556,12,424,190);
  c.font='bold 86px sans-serif';c.fillStyle='#dedabc';c.fillText('DECK',576,137);
  c.fillStyle='#deb35b';c.fillText('02',846,137);
  c.fillStyle='#3a4d57';c.fillRect(0,350,512,160);
  c.fillStyle='#d2cdb8';c.font='bold 64px sans-serif';c.fillText('SEAWAY',31,431);
  c.fillRect(33,449,441,3);c.font='bold 24px monospace';c.fillText('INTERMODAL     SBU 0427',32,488);
  let state=723;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  c.fillStyle='rgba(45,38,23,.22)';
  for(let i=0;i<6300;i++)c.fillRect(rnd()*1024,rnd()*512,1+rnd()*6,1+rnd()*3);
  const map=new THREE.CanvasTexture(canvas);
  map.name='transport-gallery-stencils';map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const p=[],uv=[];
  function plate(x,y,z,nx,nz,w,h,u,v,a,b) {
    for(const [s,t] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      p.push(x+nz*(s-.5)*w,y+(t-.5)*h,z-nx*(s-.5)*w);
      uv.push((u+s*a)/1024,1-(v+(1-t)*b)/512);
    }
  }
  for(const [bottom,dir] of [[first,1],[last,-1]])for(const side of [-1,1]){
    plate(center+side*(half+.073),deck+1.52,bottom+dir*4.39,side,0,1.56,.484,
      2,side*dir>0?162:2,508,156);
  }
  for(const mid of [start+portalLength/2,end-portalLength/2])for(const d of [-1,1]){
    const z=mid+d*(portalLength*.5-.07);
    plate(center+.917*d,level+2.625,z+d*.093,0,d,.563,.247,547,3,442,208);
    plate(center+d*(half+.075),level+2.149,z-d*.75,d,0,.801,.241,3,352,506,155);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map,roughness:.66,metalness:.11}));
  m.name='transport-gallery-signs';
  m.receiveShadow=true;m.userData.decorative=true;
  group.add(m);
}

function bridge(kit,z0,z1) {
  const {box,rail,collide}=kit,length=z1-z0,mid=(z0+z1)/2;
  collide(left,right,level-.195,level,z0,z1);
  for(const s of [-1,1]){
    const x=center+s*(half-.05);
    box(x,level-.085,mid,.11,.206,length,frame);
    box(x,level+.058,mid,.082,.101,length,edge);
    rail([x,level,z0],[x,level,z1],1.04,gold);
  }
  // This span is open to daylight. Model the actual bars so sun through the
  // grid moves across the lower deck in perspective, with no transparent pass.
  for(let i=0;i<42;i++) {
    const x=left+.116+(2*half-.232)*i/41;
    box(x,level-.024,mid,.015,.048,length,0x697884);
  }
  for(let i=0;i<=64;i++){
    const z=z0+(i+.5)*length/65;
    box(center,level-.011,z,half*2-.18,.018,.013,edge);
    if(i%16===0){
      box(center,level-.118,z,half*2-.16,.142,.083,frame);
      box(center,level+.003,z,half*2-.18,.011,.078,edge);
    }
  }
}

export function buildGallery(kit) {
  flight(kit,first,1);
  flight(kit,last,-1);
  treads(kit.group);
  portal(kit,start,start+portalLength,0x496d85);
  portal(kit,end-portalLength,end,0x526f88);
  bridge(kit,start+portalLength,end-portalLength);
  signs(kit.group);
}
