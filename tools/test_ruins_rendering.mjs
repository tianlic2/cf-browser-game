// Lossless static batches, ray surfaces and the two doors to the treasury.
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
const {rasterField}=await import("../scripts/ruins_hall_occlusion.js");
const {firstBounce}=await import("../scripts/ruins_palace_light.js");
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
const chamber=add('treasury',-21.8,-13,13.19);
const nave=add('processional-hall',2,-14,10);
const wheel=add('archive-drum',2,-14,37.36);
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

// A lamp faces +X away from a red screen. A second partition must
// prevent the return from reaching the other room or changing the AO.
{
  const panel=new T.Mesh(new T.BoxGeometry(.1,1.9,1.9).translate(.12,1,1));
  panel.material.name='red';
  const field=rasterField([panel],[16,4,4],2,[0,0,0],'test-screen');
  assert.equal(field.image.data[0],251);
  const nx=8,nz=2,ny=2,n=nx*nz*ny,ao=new Uint8Array(n).fill(177);
  const lamps=new Float32Array(n*4);
  lamps[4]=1;lamps[7]=1;
  const sample=()=>firstBounce(field,lamps,ao,nx,nz,ny);
  const open=sample();
  assert(open[4]>open[5]&&open[5]>open[6]&&open[6]>0);
  assert(open[24]>0);
  field.image.data[8]=255;
  const blocked=sample();
  assert.equal(blocked[24],0);
  assert(blocked.every((v,i)=>i%4!==3||v===177));
  lamps[4]=-1;
  assert.equal(sample()[4],0);
  field.dispose();panel.geometry.dispose();panel.material.dispose();
}
console.log('PASS static light field, coloured return, back face and occlusion');
