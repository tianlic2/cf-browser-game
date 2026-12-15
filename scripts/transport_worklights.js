import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The housing, glare and beam use the same optical plane on each swivel head.
const lensWidth = .294, lensHeight = .142;
const tilt = .66, splay = .21;
const heads = [-1, 1].map(side => new THREE.Matrix4().compose(
  new THREE.Vector3(side * .205, 0, .143),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, side * splay, 0, 'YXZ')),
  new THREE.Vector3(1, 1, 1)
));
const lensDepth = .052;

function worklightPlacement({x, z}) {
  const facing = Math.sign(z);
  return new THREE.Matrix4().makeRotationY(facing > 0 ? 0 : Math.PI)
    .setPosition(x - facing * .48, 3.045, z);
}

export function worklightOptics(exits) {
  return exits.flatMap(exit => heads.map(head => {
    const pose = worklightPlacement(exit).multiply(head)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, lensDepth));
    return { pose, w:lensWidth, h:lensHeight };
  }));
}

// Stamped reflectors have a recessed emitter and a flared, eight-facet lip.
function reflectorCup() {
  const cup = new THREE.RingGeometry(.19,.5,8,1,Math.PI/8);
  const points = cup.attributes.position;
  const rgb = new Float32Array(points.count*3);
  const tint = new THREE.Color();
  for (let i=0;i<points.count;i++) {
    const x=points.getX(i), y=points.getY(i);
    const rim=Math.hypot(x,y)>.35;
    points.setZ(i,rim ? .007 : -.008);
    tint.setHex(rim ? 0xd7bf94 : 0x9f8c70);
    tint.multiplyScalar(.86+.36*y-.24*x).toArray(rgb,3*i);
  }
  cup.computeVertexNormals();
  cup.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  return cup;
}

export function createWorklights(exits) {
  const shells = [], lenses = [];
  const cube = new THREE.BoxGeometry();
  const bolt = new THREE.CylinderGeometry(.5, .5, 1, 8);
  const forwardBolt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI/2);
  const cup = reflectorCup(), diode = new THREE.CircleGeometry(.5,8);
  const identity = new THREE.Matrix4();
  function piece(parts, shape, parent, xyz, size, tint, rotation = new THREE.Quaternion()) {
    const matrix = parent.clone().multiply(new THREE.Matrix4().compose(
      new THREE.Vector3(...xyz), rotation, new THREE.Vector3(...size)));
    const geo = shape.clone().applyMatrix4(matrix);
    if (!shape.attributes.color) {
      const colors = new Float32Array(geo.attributes.position.count * 3);
      const col = new THREE.Color(tint);
      for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    parts.push(geo);
  }
  // Rolled wall bracket and the pivots that hold the two cast housings.
  piece(shells, cube, identity, [0,0,.023], [.84,.177,.046], 0x62675b);
  for (const side of [-1,1]) {
    piece(shells, bolt, identity, [side*.385,0,.051], [.033,.016,.033], 0xb7b3a0, forwardBolt);
    piece(shells, cube, identity, [side*.205,0,.086], [.075,.088,.107], 0x7c7767);
  }
  for (const head of heads) {
    const body = (x,y,z,w,h,d,tint) => piece(shells,cube,head,[x,y,z],[w,h,d],tint);
    body(0,0,-.025,.29,.15,.105,0x59605b);
    for (const x of [-.12,-.08,-.04,0,.04,.08,.12])
      body(x,0,-.046,.012,.186,.089,0x889084);
    body(0,0,.011,.345,.194,.057,0xbc914b);
    body(0,0,.035,.319,.166,.012,0x383d39);
    // Opaque backing and narrow gaps separate six reflector cups per head.
    body(0,0,lensDepth-.015,lensWidth,lensHeight,.008,0x726e5e);
    for (const x of [-.095,0,.095]) for (const y of [-.035,.035]) {
      piece(lenses,cup,head,[x,y,lensDepth],[.093,.069,1]);
      piece(lenses,diode,head,[x,y,lensDepth-.004],[.039,.027,1],0xfff5d6);
    }
    body(0,.098,.031,.358,.015,.107,0x9e854e);
    for (const side of [-1,1])
      piece(shells,bolt,head,[side*.16,-.079,.044],[.014,.009,.014],0xc4beaa,forwardBolt);
  }
  const root = new THREE.Group();
  const matrices = exits.map(worklightPlacement);
  for (const [parts, material, name] of [
    [shells,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.32}),'transport-worklight-housings'],
    [lenses,new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(1.7,1.58,1.42)}),'transport-bulkhead-lamps']
  ]) {
    const mesh = new THREE.InstancedMesh(mergeGeometries(parts), material, matrices.length);
    mesh.name = name;
    mesh.receiveShadow = parts === shells;
    matrices.forEach((matrix,i) => mesh.setMatrixAt(i,matrix));
    mesh.computeBoundingSphere();
    root.add(mesh);
    for (const part of parts) part.dispose();
  }
  cube.dispose();bolt.dispose();cup.dispose();diode.dispose();
  return root;
}
