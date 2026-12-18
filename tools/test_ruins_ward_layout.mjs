// Exercise the actual placements before mesh batching, without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {RUINS_WARDS} from '../scripts/ruins_ward_layout.js';

const vendor=new URL('../vendor/three/',import.meta.url);
const hooks=registerHooks({resolve(id,context,next){
  if(id==='three')return {url:new URL('build/three.module.js',vendor).href,shortCircuit:true};
  if(id.startsWith('three/addons/'))return {url:new URL(id.replace('three/addons/','examples/jsm/'),vendor).href,shortCircuit:true};
  return next(id,context);
}});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {buildSanctum}=await import('../scripts/ruins_sanctum.js');
const {reclining,loadCarving}=await import('../scripts/ruins_reclining.js');
const {palaceIcon,loadPalaceCarving}=await import('../scripts/ruins_palace_icon.js');
const {palaceWalls,votive}=await import('../scripts/ruins_palace_walls.js');
const {palaceRelic}=await import('../scripts/ruins_palace_relic.js');
hooks.deregister();

const unused=new Set(RUINS_WARDS);
assert.equal(RUINS_WARDS.length,87);
assert.equal(new Set(RUINS_WARDS.map(w=>w.id)).size,87);
assert.equal(RUINS_WARDS.filter(w=>w.zone==='grounds').length,2);
const point=new T.Vector3();
let tested=0,furthest=0;
function distance(w,p){
  const [x,y,z]=w.center,[rx,ry,rz]=w.radii;
  return Math.hypot((p.x-x)/rx,(p.y-y)/ry,(p.z-z)/rz);
}
function check(w,p){
  const d=distance(w,p);
  if(!(d<.999))assert.fail(w.id+' misses '+p.toArray()+' (normalized distance '+d+')');
  tested++;
  furthest=Math.max(furthest,d);
}
function claim(prefix,p){
  const matches=[...unused].filter(w=>w.id.startsWith(prefix)&&distance(w,p)<1);
  assert.equal(matches.length,1,'expected one '+prefix+' ward around '+p.toArray());
  const [w]=matches;
  assert.equal(w.yaw,0);
  assert(w.radii.every(r=>Number.isFinite(r)&&r>0));
  unused.delete(w);
  return w;
}
function vertices(w,position,matrix){
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    if(matrix)point.applyMatrix4(matrix);
    check(w,point);
  }
}

// The two small castings in the mandorla are built out of individual quads.
// Their halo rings separate the thirteen 12-sided courses below from the
// sleeve strips and seven paired lotus petals immediately following them.
const kit={hit:()=>({}),box(){},pipe(){},beam(){},ring(){},face(){},add(){}};
const faces=[],halos=[];
const castingKit={...kit,
  face(points){faces.push(points);},
  ring(x,y,z,r,t,mat,axis,segments){
    if(axis==='z'&&r===.202)halos.push({x,y,z,r,t,segments,index:faces.length});
  }
};
const root=new T.Group(),targets=[];
const load=GLTFLoader.prototype.loadAsync,texture=T.TextureLoader.prototype.loadAsync;
try{
  // Only replace the network and image loaders. Decode all production GLBs.
  GLTFLoader.prototype.loadAsync=function(url){
    const bytes=readFileSync(new URL(url));
    return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  };
  T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
  const hall=await buildSanctum(kit,root,targets);
  const grotto=await loadCarving(),levels=await loadPalaceCarving();
  reclining(root,targets,{},grotto);
  await palaceIcon(castingKit,root,targets,{levels,leaf:null},{});
  root.updateMatrixWorld(true);
  const mural=new T.Box3().setFromObject(root.getObjectByName('ruins-shrine-paint'));
  const sanctuary=RUINS_WARDS.find(w=>w.id==='sanctum');
  assert(sanctuary.center[2]-sanctuary.radii[2]>mural.min.z,'shield shows through the reverse mural');
  for(const [i,[name,geometries]] of [
    ['sanctum',hall.carving.levels],['grotto',grotto.levels],['palace',levels]
  ].entries()){
    const mesh=targets[i];
    const w=claim(name,new T.Box3().setFromObject(mesh).getCenter(point));
    assert.equal(w.zone,i===2?'palace':'grounds');
    assert.equal(geometries.length,3);
    for(const g of geometries)vertices(w,g.attributes.position,mesh.matrixWorld);
  }
}finally{
  GLTFLoader.prototype.loadAsync=load;
  T.TextureLoader.prototype.loadAsync=texture;
}
assert.equal(halos.length,2);
for(const {x,y,z,r,t,segments,index} of halos){
  const w=claim('arch-',point.set(x,y,z));
  const ring=new T.TorusGeometry(r,t,5,segments);
  vertices(w,ring.attributes.position,new T.Matrix4().makeTranslation(x,y,z));
  for(const face of faces.slice(index-13*12,index+2*7*2+7*2)){
    for(const p of face)check(w,point.fromArray(p));
  }
}

// Record how many sleeve and facial detail faces follow each votive body.
// The outer arch, shelf and lanterns are masonry rather than part of a figure.
const profiles=new Map();
for(const large of [false,true]){
  let profile;
  const k={add(g){profile={count:g.attributes.position.count,details:0};},
    face(){if(profile)profile.details++;}};
  votive({k,p:(x,y,z)=>[x,y,z]},0,0,1,large,.5);
  profiles.set(profile.count,profile.details);
}
for(const [builder,prefix,count] of [[palaceWalls,'wall-',78],[palaceRelic,'relic-',4]]){
  let last,w,details=0,found=0;
  builder({...kit,
    add(g){
      const pos=g.attributes.position;
      // Large castings submit the same vertices twice with different indices.
      if(!profiles.has(pos.count)||pos===last)return;
      last=pos;
      assert.equal(details,0);
      g.computeBoundingBox();
      w=claim(prefix,g.boundingBox.getCenter(point));
      assert.equal(w.zone,'palace');
      vertices(w,pos);
      details=profiles.get(pos.count);
      found++;
    },
    face(points){
      if(!details)return;
      for(const p of points)check(w,point.fromArray(p));
      details--;
    }
  });
  assert.equal(details,0);
  assert.equal(found,count);
}
assert.equal(unused.size,0);
console.log('PASS',RUINS_WARDS.length,'wards,',tested,'points, maximum normalized distance',furthest.toFixed(5));
