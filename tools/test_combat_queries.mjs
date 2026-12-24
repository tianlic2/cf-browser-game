// Check the optimized paths against full, uncached gameplay queries.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {indexTransportMesh,occludedByMeshes}=await import('../scripts/transport_geometry_index.js');
const {indexStaticBrushes,brushSupportIsExposed,canMoveThroughBrushes}=await import('../scripts/brush_collision.js?v=ruins-1');
const {silhouettes}=await import('../scripts/combat_silhouettes.js');
const {cards,axeCards}=await import('../scripts/progression.js');
let seed=0x9cc4;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

const survey=JSON.parse(gunzipSync(readFileSync(new URL('../assets/ui/field/quarter-survey.u8',import.meta.url))));
const full=survey.cells.map(([v,p])=>{
  const [x0,y0,z0,x1,h,z1]=v.map(n=>n/1e5),planes=[];
  for(let i=0;i<p.length;i+=4)planes.push(p.slice(i,i+4));
  return {x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y0,h,planes,localStep:true};
});
const spatial=full.slice();
indexStaticBrushes(spatial,survey.bounds);
let samples=0;
for(const c of full){
  for(const f of [0,1,random()]){
    const x=c.x+f*c.hx,z=c.z-f*c.hz;
    const surface=[c,x,z,c.h];
    assert.equal(brushSupportIsExposed(spatial,...surface),brushSupportIsExposed(full,...surface));
    const segment=[x-.36,z+.32,x+.08,z-.07,c.h-.24,samples%10===0?.6:.45];
    assert.equal(canMoveThroughBrushes(spatial,...segment),canMoveThroughBrushes(full,...segment));
    samples++;
  }
}
for(const x of [0,6,0]){
  spatial[full.length]={x,z:0,hx:.5,hz:.5,h:60,y0:55};
  assert.equal(brushSupportIsExposed(spatial,null,0,0,58),x!==0);
  assert.equal(canMoveThroughBrushes(spatial,1.2,0,.8,0,56),x!==0);
}
console.log('Town supports and movement agree:',samples,'pairs and live cover swaps');

const ray=new T.Raycaster(),observer={};
const objects=[
  new T.Mesh(new T.BoxGeometry(4,5,.6,6,5,3),new T.MeshBasicMaterial()),
  new T.Mesh(new T.SphereGeometry(1.4,18,16).toNonIndexed(),new T.MeshBasicMaterial({side:T.DoubleSide})),
  new T.Mesh(new T.BoxGeometry(1,2,1),new T.MeshBasicMaterial())
];
objects[1].position.set(-.6,.2,-4);
objects[1].scale.set(1.3,.7,2);
objects[2].position.set(2,0,1);
for(const obj of objects){obj.updateMatrixWorld();indexTransportMesh(obj)}
const raw=objects.map(obj=>obj.clone());
function compare(){
  const expected=ray.intersectObjects(raw,false);
  assert.equal(occludedByMeshes(ray,objects,observer),!!expected.length);
  assert.equal(occludedByMeshes(ray,objects),!!expected.length);
  const hits=ray.intersectObjects(objects,false);
  assert.deepEqual(hits.map(h=>[objects.indexOf(h.object),h.faceIndex,h.distance]),
    expected.map(h=>[raw.indexOf(h.object),h.faceIndex,h.distance]));
}
for(let i=0;i<2000;i++){
  for(const mesh of [objects[0],raw[0]]){
    mesh.rotation.y=i*.002;
    mesh.layers.set(i%13===0?1:0);
    mesh.visible=i%2===0;
    mesh.updateMatrixWorld();
  }
  objects[0].geometry.setDrawRange(i%4===0?18:0,i%7===0?39:Infinity);
  if(i===1800)objects[0].geometry.attributes.position.needsUpdate=true;
  if(i%35===0){objects.reverse();raw.reverse()}
  ray.set(new T.Vector3(random()*6-3,random()*3-1.5,3),
          new T.Vector3(i%3===0?0:random()-.5,0,-1).normalize());
  ray.far=i%2===0?Infinity:random()*11;
  ray.near=i%5===0?3:0;
  compare();
}
console.log('Visibility and full ordered ray hits agree: 2000 rays, changing layers, transforms, draw ranges and geometry');
const list=[...cards,...cards.filter(c=>c.tier===6).map(c=>({...c,tier:7})),...axeCards,{id:'ak',skin:'eclipse',tier:8},
  {id:'knife',skin:'stock',tier:1},...['frag','smoke','flash'].map(id=>({id,skin:'default',tier:1}))];
for(const {id,skin,tier} of list)assert.match(silhouettes[[id,skin,tier].join('.')],/^data:image\/webp;base64,UklG/);
console.log('Baked combat silhouettes:',list.length);
