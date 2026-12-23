// Offline invariants for the browser's light volumes, survey chart and visual trim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {streetLight}=await import('../scripts/quarter_finishes.js');
const {makeKit}=await import('../scripts/foundry_kit.js');
const {buildDetails}=await import('../scripts/old_quarter.js');
const raw=name=>gunzipSync(readFileSync(new URL('../assets/ui/field/quarter-'+name+'.u8',import.meta.url)));
const town=JSON.parse(raw('survey')),sky=raw('sky'),atlas=raw('contact');
const light=streetLight(sky,[-73,49,38]);
assert.throws(()=>streetLight(sky,[1,2,3]));
assert.throws(()=>streetLight(sky.subarray(0,-1),[-73,49,38]));
assert.equal(light.format,T.RGBAFormat);
assert.equal(light.minFilter,T.LinearFilter);
const {data,width,height,depth}=light.image;
assert.equal(data.length,width*height*depth*4);
const bands=Array.from({length:4},()=>[255,0]);
for(let i=0;i<data.length;i++){
  const r=bands[i%4];r[0]=Math.min(r[0],data[i]);r[1]=Math.max(r[1],data[i]);
}
assert(bands.every(([lo,hi])=>hi-lo>60));
const offset=4+atlas.readUInt32LE(0);
const [w,h,layout]=JSON.parse(atlas.subarray(4,offset));
assert.equal(atlas.length-offset,w*h);
assert.equal(layout.length,town.profiles.length);
for(const [index,[kind,,,,,,rings]] of town.profiles.entries()){
  const chart=layout[index];
  if(kind==='water'||kind==='grid'){assert.equal(chart,null);continue;}
  const [x,y,turn,rate,u,v]=chart;
  for(const ring of rings)for(let k=0;k<ring.length;k+=2){
    const a=(ring[k]/1e4-u)*rate,b=(ring[k+1]/1e4-v)*rate;
    assert(a>=-.0001&&b>=-.0001&&x>=0&&y>=0&&x+4+(turn?b:a)<w&&y+4+(turn?a:b)<h);
  }
}
const colliders=[],obstacles=[],topdown=[];
const kit=makeKit(new T.Group(),new Proxy({},{get:()=>new T.MeshBasicMaterial()}),colliders,obstacles,topdown);
buildDetails(town,kit);
const meshes=kit.flush('detail',false).children;
assert.deepEqual([colliders,obstacles,topdown],[[],[],[]]);
let triangles=0;
for(const {geometry:g} of meshes){
  const {position,uv,normal,color}=g.attributes;
  assert.equal(position.count%3,0);
  for(const attr of [position,uv,normal,color]){
    assert.equal(attr.count,position.count);
    assert(attr.array.every(Number.isFinite));
  }
  triangles+=position.count/3;
}
console.log({light:[width,height,depth],bands,charts:layout.filter(Boolean).length,triangles,batches:meshes.length});

// An indexed trim batch can be clipped during the world draw. The
// non-indexed shell, openings, transparent surfaces and ray data survive.
const {outdoorBatches}=await import('../scripts/ruins_outdoors.js');
const {indexMasonry}=await import('../scripts/ruins_geometry.js?v=palace-2');
const {facadePanels}=await import('../scripts/quarter_masonry.js');
const root=new T.Group(),walls=new T.Group(),street=new T.Group();
root.name='old-quarter';walls.name='foundry-district';street.name='foundry-streets';
root.add(walls,street);
const ring=[[-6,0],[-1,0],[-1,2.4],[0,3],[1,2.4],[1,0],[6,0],[6,5],[-6,5]];
const vertices=ring.map(([x,y])=>[x,y,-2]);
const faces=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[]);
const shell=new T.BufferGeometry().setFromPoints(faces.flatMap(f=>f.map(i=>new T.Vector3(...vertices[i]))));
const panels=shell.userData.facades=[];
facadePanels({axis:2,N:[0,0,1],vertices,triangles:faces},panels);
assert(panels.length>=2);
for(const p of panels)assert(p.r<=-1||p.l>=1||p.bottom>=2.4,'solid bands cannot span an opening');
const wall=new T.Mesh(shell,new T.MeshStandardMaterial({side:T.DoubleSide}));
wall.name='district-lime';walls.add(wall);
function marker(x,name,transparent=false){
  const mesh=new T.Mesh(new T.PlaneGeometry(.25,.25).translate(x,1.6,-9),
    new T.MeshBasicMaterial({transparent}));
  mesh.name='streets-'+name;street.add(mesh);
  return mesh;
}
const covered=marker(-10,'trim'),door=marker(0,'jamb'),water=marker(-10,'water',true);
const steel=meshes.find(m=>m.name==='detail-steel');
indexMasonry(steel.geometry);
steel.name='streets-steel';street.add(steel);
const original=steel.geometry,mat=steel.material;
root.updateMatrixWorld(true);
const pass=outdoorBatches(root),cam=new T.PerspectiveCamera(80,2,.05,150),renderer={shadowMap:{}};
cam.position.set(0,1.6,0);
let clipped=0,stable;
for(let i=0;i<24;i++){
  cam.rotation.y=i*Math.PI/12;
  pass.begin(renderer,cam,[]);
  try{
    if(!i)assert(!covered.visible&&door.visible&&water.visible);
    assert.equal(wall.geometry,shell);
    if(!steel.visible)continue;
    const g=steel.geometry;
    stable??=g.index;
    assert.equal(g.index,stable);
    assert.equal(g.index.version,0);
    assert.equal(g.attributes.position,original.attributes.position);
    if(g.drawRange.count<original.index.count)clipped++;
  }finally{pass.restore();}
  assert(covered.visible&&door.visible&&steel.visible);
  assert.equal(steel.geometry,original);assert.equal(steel.material,mat);
}
assert(clipped>0);
cam.rotation.y=0;wall.visible=false;
pass.begin(renderer,cam);assert(covered.visible);pass.restore();
wall.visible=true;renderer.shadowMap.needsUpdate=true;
pass.begin(renderer,cam);assert(covered.visible&&steel.geometry===original);pass.restore();
console.log('Quarter apertures, immutable street ranges and full shadow geometry passed',clipped);
