// Decode the shipped carving in the same Three.js version as the game.
// Camera LOD changes must never replace the stationary hit surface.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const vendor=new URL('../vendor/three/',import.meta.url);
const hooks=registerHooks({resolve(id,context,next){
  if(id==='three')return {url:new URL('build/three.module.js',vendor).href,shortCircuit:true};
  if(id.startsWith('three/addons/'))return {url:new URL(id.replace('three/addons/','examples/jsm/'),vendor).href,shortCircuit:true};
  return next(id,context);
}});
const T=await import('three');
const {reclining}=await import('../scripts/ruins_reclining.js');
const {makeGLTFLoader}=await import('../scripts/gltf.js');
hooks.deregister();
const bytes=readFileSync(new URL('../assets/lingyin/hall-preview/ruins-nirvana.glb',import.meta.url));
const asset=await makeGLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const levels=['Near','Middle','Far'].map(name=>asset.scene.getObjectByName(name).geometry);
for(const g of levels){
  const {position,normal,_carving,_visibility}=g.attributes;
  assert(g.index.array.every(i=>i<position.count));
  for(const attr of [position,normal,_carving,_visibility]){
    assert.equal(attr.count,position.count);
    assert(attr.array.every(Number.isFinite));
  }
  for(const a of [_visibility,_carving])assert(a.normalized&&a.itemSize===4);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert(min.x>=-22.086&&max.x<=-19.106&&min.z>=-17.76&&max.z<=-6.3);
  assert(min.y>=-3.03&&min.y< -2.98&&max.y<-.457);
}
const root=new T.Group(),targets=[],camera=new T.PerspectiveCamera(75,16/9);
const update=reclining(root,targets,{}, {levels});
const [mesh]=targets;
assert.equal(targets.length,1);
root.updateMatrixWorld(true);
const samples=Array.from({length:32},(_,i)=>new T.Raycaster(
  new T.Vector3(-15,-1.95,-16.6+.3*i),new T.Vector3(-1,0,0),0,9));
const probe=()=>samples.map(ray=>{
  const h=ray.intersectObject(mesh,false)[0];
  assert(h&&h.object===mesh&&h.distance>4.1&&h.distance<7.1);
  return h.distance;
});
const reference=probe();
for(const [d,zoom,lod] of [[5,1,0],[7,1,0],[9,1,1],[7,1,1],[18,1,2],[15,1,2],[13,1,1],[22,4,0],[22,1,2]]){
  camera.position.set(-19.26+d,-1.6,-12);
  camera.zoom=zoom;
  camera.updateProjectionMatrix();
  update(camera);
  assert.equal(mesh.geometry===levels[lod],true,`distance ${d}, zoom ${zoom}`);
  assert.deepEqual(probe(),reference);
}
console.log('PASS nirvana',levels.map(g=>g.index.count/3),'triangles,',samples.length,'fixed ray hits across 9 camera/zoom states');
