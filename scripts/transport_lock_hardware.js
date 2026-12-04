import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Local dimensions are millimetres. +Z faces the viewer. Separate faces for
// bent edges carry different finishes without textures or extra materials.
function stamping(outline,back,depth,bevel=2) {
  const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:1,steps:1}).translate(0,0,back);
}

function finish(geometry,face,rubbed) {
  const g=geometry.index?geometry.toNonIndexed():geometry;
  const n=g.attributes.normal, color=new THREE.Color(face), edge=new THREE.Color(rubbed), tint=new THREE.Color();
  const colors=new Float32Array(n.count*3);
  for(let i=0;i<n.count;i++){
    const z=n.getZ(i);
    // Exposed chamfers take handling wear. Protect the dark heel of each part.
    const wear=z>0.12&&z<.96?.88:0;
    tint.copy(color).lerp(edge,wear).multiplyScalar(z<-.1?.48:1);
    tint.toArray(colors,i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.deleteAttribute('uv');
  if(g!==geometry)geometry.dispose();
  return g;
}

function pin(x,y,z,r,height,sides=6) {
  return new THREE.CylinderGeometry(r,r,height,sides,1).rotateX(Math.PI/2).translate(x,y,z);
}

function combine(parts) {
  const g=mergeGeometries(parts,false).scale(.001,.001,.001);
  for(const part of parts)part.dispose();
  return g;
}

export function camAndKeeper() {
  // The keeper has an open throat. Its upper jaw overlaps the cam nose in
  // projection but sits further forward; the gaps remain visible obliquely.
  return combine([
    finish(stamping([[-104,-41],[-76,-55],[79,-55],[98,-34],[90,11],
      [56,21],[-87,15]],3,12),0x736e5b,0xaca58d),
    finish(stamping([[15,-42],[72,-45],[94,-21],[94,42],[79,48],[55,43],
      [54,24],[68,16],[68,-9],[43,-13],[26,8],[12,5]],19,46,4),0x858779,0xc2bfa8),
    finish(stamping([[-31,48],[25,48],[27,22],[48,7],[64,12],[70,2],[60,-6],
      [34,-13],[2,6],[-25,10]],27,35,4),0xaaa48c,0xe0d8bc),
    finish(pin(-66,-18,21,11,10),0xa29780,0xc3bca6)
  ]);
}

export function leverAndLatch() {
  // A two-bend drop lever has a real stand-off for the gloved grip. Its hook
  // passes behind a separate upright retainer, leaving visible air beneath.
  return combine([
    finish(stamping([[-39,-31],[-41,23],[-21,42],[21,42],[42,20],[39,-28]],7,32,4),
      0x646e67,0x9ca79b),
    finish(stamping([[160,-54],[164,-70],[254,-70],[266,-57],[263,6],[248,17],[168,11]],5,14),
      0x797766,0xb2ab91),
    finish(stamping([[-15,21],[12,23],[52,5],[87,-19],[124,-26],[267,-26],
      [278,-34],[275,-47],[260,-50],[111,-48],[75,-42],[37,-13],[-13,-5]],48,14,4),
      0xadae9e,0xe2dfc7),
    finish(stamping([[202,-59],[193,-48],[198,6],[207,19],[225,15],[224,-40],[219,-56]],35,40,2),
      0x7a8378,0xbdbdad),
    finish(pin(0,8,72,16,12,10),0xc0bba5,0xe4e0cc),
    finish(pin(211,6,79,8,8),0xad9874,0xd4c29f)
  ]);
}

export function hingeStrap() {
  // A tapered mounting strap terminates in a split knuckle on a continuous
  // pin. Bolt heads and bare knuckle ends use the same opaque instanced pass.
  const strap=stamping([[-20,-54],[23,-53],[68,-35],[185,-25],[200,-12],
    [199,14],[187,26],[62,34],[23,48],[-19,47]],3,15,3);
  const parts=[finish(strap,0x757f78,0xa9b6a8)];
  for(const y of [-51,51]){
    const knuckle=new THREE.CylinderGeometry(29,29,49,10,1).translate(0,y,35);
    parts.push(finish(knuckle,0x8e9688,0xc6c6ad));
  }
  parts.push(finish(new THREE.CylinderGeometry(18,18,162,10,1).translate(0,0,35),0xb6b39b,0xd5d3b8));
  for(const x of [67,165])parts.push(finish(pin(x,1,26,13,12),0xb5b09a,0xd1ccb6));
  return combine(parts);
}
