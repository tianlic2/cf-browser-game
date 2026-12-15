import * as THREE from 'three';
import {endDecks,gates} from './transport_refit_layout.js';

// Single baked sheet for legible wayfinding. Draw the signs only on the
// outward face of the plate. Reversing a portal's normal must not mirror type.
export function stationSigns(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=1024;
  const c=canvas.getContext('2d');
  const rows=[
    ['01','FLIGHT DECK','#365969'],['02','DIVE DECK','#22625f'],
    ['04','CARGO DECK','#3d534f'],['02','MOON POOL','#225257'],
    ['01','AIR OPERATIONS','#365969'],['02','DIVE CONTROL','#22625f'],
    ['04','CARGO HOLD','#3d534f'],['01','RESCUE BAY','#365969']
  ];
  let seed=427;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<rows.length;i++){
    const [station,title,ink]=rows[i];c.save();c.translate(0,i*128);
    c.fillStyle='#16282e';c.fillRect(0,0,1024,128);
    c.fillStyle=ink;c.fillRect(6,6,1012,116);
    c.strokeStyle='#b9c8c3';c.lineWidth=2;c.strokeRect(10,10,1004,108);
    c.fillStyle='#e5b45b';c.fillRect(24,20,119,88);
    c.font='bold 76px monospace';c.textAlign='center';c.fillStyle='#192d34';c.fillText(station,83,92);
    c.fillStyle='#f0edda';c.font='bold 76px Arial';c.fillText(title,546,91,733);
    c.beginPath();c.moveTo(960,26);c.lineTo(925,62);c.lineTo(945,62);
    c.lineTo(945,98);c.lineTo(975,98);c.lineTo(975,62);c.lineTo(995,62);c.closePath();c.fill();
    for(let j=0;j<490;j++){
      c.fillStyle=random()>.5?'#070f141f':'#e4e8df22';
      c.fillRect(random()*1024,random()*126,random()*9,random()*2+.6);
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);map.anisotropy=8;map.colorSpace=THREE.SRGBColorSpace;
  const positions=[],uv=[];
  function sign(id,x,y,z,nx,nz,w,h){
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      positions.push(x+nz*w*(u-.5),y+h*(v-.5),z-nx*w*(u-.5));
      uv.push(.002+.996*u,1-(id+.988-.976*v)/8);
    }
  }
  for(const {sign:s,room,wall} of endDecks){
    for(const x of gates){
      sign(s>0?1:0,x,2.893,s*(room-.179),0,-s,2.78,.409);
      sign(2,x,2.893,s*(wall+.35),0,s,2.78,.409);
    }
    sign(s>0?5:4,s*18.18,5.55,s*(s<0?52.495:53.308),0,-s,3.61,.504);
    sign(s>0?5:7,-s*18.66,3.28,s*51.091,0,-s,3.42,.36);
  }
  sign(3,-11.324,-3.034,11.815,1,0,1.877,.235);
  sign(6,-11.562,-3.034,11.815,-1,0,1.877,.235);
  sign(3,-20.105,.812,11.816,0,-1,2.49,.317);
  sign(3,-20.105,.812,11.984,0,1,2.49,.317);
  sign(3,-18.426,.797,16.37,1,0,2.49,.317);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map,toneMapped:false,color:0xe7e7e7}));
  mesh.name='transport-station-enamel';mesh.userData.decorative=true;
  return mesh;
}
