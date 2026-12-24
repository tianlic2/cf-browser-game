import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {finishers}=await import('../scripts/editions/finishers.js');
const scene=new T.Scene(),camera=new T.PerspectiveCamera();
camera.position.set(4,1.65,12);
const feet=new T.Vector3(4,0,4);
let ceiling=Infinity;
const fx=finishers(scene,()=>({floor:0,ceiling}));
const visible=()=>scene.children.filter(o=>o.visible);
const counts=new Set();
assert.equal(scene.children.length,4);
assert.equal(new Set(scene.children.map(o=>o.material)).size,1);
fx.play(1,feet,0,false,0,0);
fx.update(.1,camera);assert.equal(visible().length,0);
for(const detail of [1,2])for(let id=1;id<=10;id++){
  const base=3*id;
  fx.play(id,feet,base,true,4,detail);
  fx.update(base+.08,camera);
  const mesh=visible()[0];
  assert.equal(mesh.name,'finisher-'+id);
  assert.ok(mesh.position.equals(feet));
  assert.ok(mesh.material.depthTest&&!mesh.material.depthWrite);
  const yaw=mesh.rotation.y;
  let peak=0;
  for(let i=5;i<=104;i++){
    camera.position.x+=.03;
    fx.update(base+i/60,camera);
    if(!mesh.visible)break;
    assert.equal(mesh.rotation.y,yaw);
    assert.ok(mesh.position.equals(feet));
    const geo=mesh.geometry,n=geo.drawRange.count;
    assert.ok(n<geo.index.count);
    peak=Math.max(peak,n/6);
    const floats=geo.attributes.position.data.array;
    assert.ok(floats.subarray(0,n/6*40).every(Number.isFinite));
  }
  camera.position.x=4;
  assert.equal(visible().length,0);
  if(detail===2)counts.add(peak);
  console.log({id,detail,peak});
}
assert.equal(counts.size,10);
ceiling=2.2;
for(let i=1;i<=10;i++){
  fx.play(i,feet,i*.01,false,0,2);
  fx.update(i*.01,camera);
}
assert.equal(visible().length,4);
assert.ok(visible().every(o=>o.scale.x<.65));
fx.clear();fx.update(.15,camera);
assert.equal(visible().length,0);
console.log('PASS ten distinct topologies, full and reduced, finite data, camera motion, low ceilings, pool and cleanup');
