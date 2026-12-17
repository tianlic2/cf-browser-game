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
const {palaceIcon}=await import('../scripts/ruins_palace_icon.js');
const {makeKit}=await import('../scripts/foundry_kit.js');
const {makeGLTFLoader}=await import('../scripts/gltf.js');
hooks.deregister();
const bytes=readFileSync(new URL('../assets/lingyin/hall-preview/ruins-palace.glb',import.meta.url));
const asset=await makeGLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const levels=['Near','Middle','Far'].map(name=>asset.scene.getObjectByName(name).geometry);
for(const [i,g] of levels.entries()){
  const {position,normal,_finish}=g.attributes;
  for(const attr of [position,normal,_finish]){
    assert.equal(attr.count,position.count);assert(attr.array.every(Number.isFinite));
  }
  assert(_finish.normalized&&_finish.itemSize===4);
  assert(g.index.array.every(n=>n<position.count));
  assert(g.index.count/3<=[136000,44800,12200][i]);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert(Math.abs(min.y)<.1&&Math.abs(max.y-8.4)<.03);
  assert(min.z> -1.36&&max.z<3.49&&max.z-min.z>4.47);
  assert(max.x<4.075&&min.x> -4.075);
}
const scene=new T.Group(),camera=new T.PerspectiveCamera(75,16/9);
const colliders=[],targets=[],materials={};
for(const key of ['stone','red','teal','wood','dark','gold','bronze','lamp','jade']){
  materials[key]=new T.MeshBasicMaterial({name:key,side:T.DoubleSide});
}
const k=makeKit(scene,materials,colliders,targets,[]);
const update=await palaceIcon(k,scene,targets,{levels,leaf:null},{});
assert.equal(targets.length,1);
const [statue]=targets;
assert.equal(statue.name,'ruins-palace-gilt-image');
assert.equal(statue.userData.impactSurface,'metal');
const altar=k.flush('great-lotus',false);
assert(colliders.every(b=>b.walkable===false));
assert.equal(colliders.length,9);
scene.updateMatrixWorld(true);
const origin=statue.position;
const front=(x,y)=>new T.Raycaster(new T.Vector3(origin.x-x,origin.y+y,origin.z-6),new T.Vector3(0,0,1),0,7);
// Probe forehead, eyes, chest, lifted palm, resting hand and both knees.
// Confirm that the hands actually project beyond the folded stole.
const sites=[[0,7.16],[.29,6.95],[0,4.4],[-1.764,3.31],[.49,1.511],[3.26,.72],[-3.26,.72]];
function sample(m){
  return sites.map(([x,y])=>{
    const h=front(x,y).intersectObject(m,false)[0];
    assert(h&&h.object===m,'miss at '+[x,y]);
    return origin.z-h.point.z;
  });
}
const reference=sample(statue);
assert(reference[3]>2.73&&reference[4]>2.48);
// Compare hits along the same lines from the stair and the ambulatory.
// A deep projecting hem alone must not satisfy the profile checks.
// The outer knee turns forward above a wider fold pressed onto the
// lotus. Probe the turn separately from the volume of each thigh.
const profiles=[
  [0,.72,4.16,4.58],[-2.85,.72,3.16,3.57],[2.85,.72,3.16,3.57],
  [-3.59,.72,1.17,1.78],[3.59,.72,1.17,1.78],
  [-3.46,.146,1.69,2.08],[3.46,.146,1.69,2.08],
  [0,2.55,2.83,3.26],[0,4.08,2.77,3.16],[-1.54,4.83,1.86,2.37],[1.54,4.83,1.86,2.37],
  [0,5.61,1.36,1.69],[0,7.14,1.91,2.25]
];
function depth(m){
  return profiles.map(([x,y,lo,hi])=>{
    const rear=new T.Raycaster(new T.Vector3(origin.x-x,origin.y+y,origin.z+4),new T.Vector3(0,0,-1),0,7);
    const a=front(x,y).intersectObject(m,false)[0],b=rear.intersectObject(m,false)[0];
    assert(a&&b,'missing front or back at '+[x,y]);
    const d=b.point.z-a.point.z;
    assert(d>lo&&d<hi,'depth at '+[x,y]+': '+d);
    if(Math.abs(x)===3.59)assert(origin.z-b.point.z>.77,'knee did not turn forward');
    return d;
  });
}
const spans=depth(statue);
// On the open palm the underside faces the lap. Read both windings and
// separate skin from cloth with the same two finish bits as the shader.
const palmSamples=[[.5,2.41],[.75,2.36],[1.12,2.50],[.22,2.667]];
const bilateral=new T.MeshBasicMaterial({side:T.DoubleSide});
const palmGaps=[];
for(const level of levels){
  const visible=new T.Mesh(level,statue.material);
  visible.matrixWorld.copy(statue.matrixWorld);
  const hits=sample(visible);
  hits.forEach((d,i)=>assert(Math.abs(d-reference[i])<.11,'LOD divergence at '+sites[i]));
  depth(visible).forEach((d,i)=>assert(Math.abs(d-spans[i])<.12,'LOD profile at '+profiles[i]));
  const local=new T.Mesh(level,bilateral);
  const finish=level.attributes._finish.array;
  const kind=hit=>finish[hit.face.a*4+3]>>6;
  palmGaps.push(palmSamples.map(([x,z])=>{
    const ray=new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0),0,1.2);
    const intersections=ray.intersectObject(local,false);
    const palm=intersections.findLast(hit=>kind(hit)===1);
    const fabric=intersections.find(hit=>kind(hit)===0);
    assert(palm&&fabric,'missing palm or cloth at '+[x,z]);
    const gap=palm.point.y-fabric.point.y;
    assert(Math.abs(gap)<.035,'resting palm at '+[x,z]+': '+gap);
    return +gap.toFixed(4);
  }));
}
bilateral.dispose();
for(const [z,zoom,lod] of [[16,1,0],[9,1,0],[5,1,1],[-25,1,2],[-20,1,2],[-10,1,1],[4,4,0],[4,1,1]]){
  camera.position.set(2,-9.04,z);camera.zoom=zoom;camera.updateProjectionMatrix();
  update(camera);
  assert.equal(statue.geometry===levels[lod],true,'LOD at '+[z,zoom]);
  assert.deepEqual(sample(statue),reference);
}
const box=new T.Box3().setFromObject(altar);
assert(box.max.y< -1.45&&box.min.y>=-15.121&&box.max.x<9&&box.min.x> -5);
console.log('PASS palace',levels.map(g=>g.index.count/3),'triangles',colliders.length,'brushes, 7 contact points across 8 camera states',reference);
console.log('Profile spans in metres, all three LODs checked',spans);
console.log('Signed palm to robe gaps, metres per LOD',palmGaps);
