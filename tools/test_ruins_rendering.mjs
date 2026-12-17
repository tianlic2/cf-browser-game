// Lossless static batches, ray surfaces and the two doors to the reliquary.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three/build/three.module.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){
  if(id==='three')return {url:three,shortCircuit:true};
  return next(id,ctx);
}});
const T=await import('three');
const {indexMasonry}=await import('../scripts/ruins_geometry.js');
const {palaceVisibility}=await import('../scripts/ruins_palace_visibility.js');
const {makeKit}=await import('../scripts/foundry_kit.js');
hooks.deregister();

function batches(prepare){
  const hits=[];
  const k=makeKit(new T.Group(),{stone:new T.MeshBasicMaterial({side:T.DoubleSide})},[],hits,[]);
  for(let i=0;i<48;i++)k.box(i,1,0,1,2,1,['stone',i%2?0xe5ce91:0xb4cfcd]);
  k.flush('masonry',true,prepare);
  return hits[0];
}
const full=batches(),small=batches(indexMasonry);
const g=small.geometry;
assert.equal(g.index.count,full.geometry.attributes.position.count);
assert(g.attributes.position.count<.75*g.index.count);
for(const [key,source] of Object.entries(full.geometry.attributes)){
  const packed=g.attributes[key];
  for(let i=0;i<source.count;i++)for(let j=0;j<source.itemSize;j++)
    assert.equal(source.getComponent(i,j),packed.getComponent(g.index.getX(i),j),key);
}
small.visible=false;
for(let x=0;x<48;x++){
  const ray=new T.Raycaster(new T.Vector3(x+.1,.72,4),new T.Vector3(0,0,-1));
  const hits=m=>ray.intersectObject(m,false).map(h=>[h.distance,h.faceIndex,h.uv.toArray()]);
  assert(hits(full).length>0);
  assert.deepEqual(hits(full),hits(small));
}

const group=new T.Group(),eye=new T.PerspectiveCamera(75,16/9,.02,180);
function add(name,x,y,z){
  const part=new T.Group();part.name='ruins-'+name;group.add(part);
  const mesh=new T.Mesh(new T.BoxGeometry(1,1,1));mesh.position.set(x,y,z);
  part.add(mesh);return mesh;
}
const chamber=add('reliquary',-21.8,-13,13.19);
const nave=add('processional-hall',2,-14,10);
const wheel=add('sutra-wheel',2,-14,37.36);
group.updateMatrixWorld(true);
const cull=palaceVisibility(group);
function look(x,y,z,target){
  eye.position.set(x,y,z);eye.lookAt(target.position);eye.updateMatrixWorld(true);cull(eye);
  assert(target.visible,target.parent.name);
}
look(-25.4,-11.34,-3.56,chamber);
assert(!nave.visible);
look(-22,-14,10,nave);
look(-12,-14,9,chamber);
look(1.79,-14.58,34.43,wheel);
assert(!nave.visible);
look(2,-14,36,nave);
look(-21.8,-14,10,chamber);
assert(!nave.visible);
const reflected=new T.Mesh();reflected.visible=false;
eye.position.set(-16.7,-17.82,9);eye.lookAt(nave.position);eye.updateMatrixWorld(true);
cull(eye,new Map([[nave,reflected]]));
assert(reflected.visible&&!nave.visible);
console.log('PASS ruins static batches, 48 rays, portal and reflected views');
