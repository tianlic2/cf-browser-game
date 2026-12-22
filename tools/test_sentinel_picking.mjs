import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {FoxSoldierRig,loadFoxSoldier}=await import('../scripts/fox_soldier.js');
const {createOriginalWorld}=await import('../scripts/original_armory.js');
await loadFoxSoldier();
const rig=new FoxSoldierRig();
rig.setRifle(createOriginalWorld('ak'),'ak');rig.reset();
const r=new T.Raycaster(),v=new T.Vector3(),origin=new T.Vector3(),point=new T.Vector3();
let queries=0,intersections=0,plainMs=0,indexedMs=0;
for(let i=0;i<36;i++){
  const speed=i<8?0:4.3;
  rig.root.position.set(8.4,1.28,-12+i*.05);
  rig.root.rotation.y=i*.31;
  rig.animate(1/30,{speed,moved:speed/30,aim:1,aimPitch:.35*Math.sin(i*.28),
    crouching:i<11,airborne:i>20,jumpPhase:(i-20)/16,
    moveSide:Math.cos(i),moveForward:Math.sin(i)});
  rig.root.updateMatrixWorld(true);
  for(const mesh of rig.meshes){
    const g=mesh.geometry;
    assert.notEqual(mesh.raycast,T.SkinnedMesh.prototype.raycast);
    const id=g.index.getX((i*7133)%g.index.count);
    point.copy(mesh.getVertexPosition(id,v)).applyMatrix4(mesh.matrixWorld);
    origin.copy(point).add(v.set(4*Math.cos(i),.34,4*Math.sin(i)));
    if(i%6===0)point.x+=1;
    r.set(origin,v.subVectors(point,origin).normalize());
    r.near=i%7===0?3.9:0;r.far=i%5===1?3.2:150;
    if(i===35)g.setDrawRange(3,210);
    const prior={...g.drawRange},expected=[],actual=[];
    let t=performance.now();
    T.SkinnedMesh.prototype.raycast.call(mesh,r,expected);plainMs+=performance.now()-t;
    t=performance.now();mesh.raycast(r,actual);indexedMs+=performance.now()-t;
    assert.deepEqual(g.drawRange,prior);
    assert(actual.every(h=>h.object===mesh));
    const signature=h=>[h.faceIndex,h.distance,h.point.toArray(),h.uv?.toArray(),h.normal?.toArray()];
    assert.deepEqual(actual.map(signature),expected.map(signature));
    queries++;intersections+=actual.length;
    g.setDrawRange(0,Infinity);
  }
}
assert(intersections>40);
console.log('Patrol picking matches full skinned rays:',{queries,intersections,plainMs,indexedMs});
