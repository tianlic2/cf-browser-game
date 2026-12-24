import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {createOriginalView}=await import('../scripts/original_armory.js');
const {evolutionRig,evolutionMotion}=await import('../scripts/evolution.js');
const {isForged}=await import('../scripts/editions/catalog.js');
const {stage}=await import('../scripts/progression.js');

const id='cfv_m4a1',skin='thunder';
assert.ok(isForged(id,skin,7));
for(const tuple of [['cfv_deagle',skin,7],[id,skin,6],[id,'aurora',7]])assert.ok(!isForged(...tuple));
const view=createOriginalView(id);
const originals=view.parts.map(p=>p.geometry);
const apply=evolutionRig(view,{value:new T.Matrix3()});
view.sample('idle_0',0);
apply(skin,7,0,0,2);
const mag=view.body.getObjectByName('magazine');
const glow=view.body.getObjectByName('zeus-corona');
assert.equal(view.body.getObjectByName('m4-thunder-magazine').parent,mag);
const optic=view.body.getObjectByName('zeus-sight');
assert.deepEqual(optic.position.toArray(),[0,172,-43]);
assert.equal(optic.position.z,view.body.getObjectByName('zeus-pinion-L0').position.z);
const bounds=new T.Box3().setFromBufferAttribute(optic.geometry.attributes.position);
assert.ok(bounds.max.x>19 && bounds.max.y<13);
for(const [i,mesh] of view.parts.entries()){
  assert.notEqual(originals[i],mesh.geometry);
  assert.equal(mesh.geometry.name,'zeus-'+mesh.name);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
}
const weather=glow.material.uniforms.zeusWeather.value;
const positions=new Set();
for(const kills of [0,3,5,8,10]){
  const ports=apply(skin,7,kills+1,stage(kills),2);
  positions.add(ports.vanes[0].contact.y.toFixed(4));
}
assert.equal(positions.size,5);
view.zeusShade=1;view.zeusDisplay=1;
apply(skin,7,12,4,2);
assert.equal(weather.y,1);assert.ok(glow.visible);
view.zeusAim=1;apply(skin,7,12.1,4,2);assert.ok(!glow.visible);
// No opaque part should cross the optic axis, even when fully charged.
view.body.updateWorldMatrix(true,true);
const axis=optic.getWorldPosition(new T.Vector3());
const dir=new T.Vector3(0,0,-1).transformDirection(view.body.matrixWorld);
const ray=new T.Raycaster(axis.addScaledVector(dir,-.2),dir,0,.9);
const solids=[];
view.body.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)solids.push(o)});
assert.equal(ray.intersectObjects(solids,false).length,0);
view.zeusAim=0;apply(skin,7,12.2,4,0);
assert.deepEqual(weather.toArray(),[0,0,0,0]);assert.ok(!glow.visible);
view.zeusDisplay=0;
for(const clip of ['reload','select']){
  for(let i=0;i<=100;i++){
    view.sample(clip,i*.01*view.duration(clip),{empty:true});
    evolutionMotion(view,skin,7);
    apply(skin,7,13+i*.016,2,2);
    const grip=view.anchors.mag;
    if(clip==='reload')assert.ok(grip.quaternion.angleTo(mag.quaternion)<1e-6);
    view.body.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
}
apply('aurora',7,18,1,2);
assert.equal(view.gun.geometry.drawRange.count,view.gun.userData.flatTopCount);
apply('stock',1,19,0,0);
for(const [i,m] of view.parts.entries())assert.equal(originals[i],m.geometry);
assert.equal(view.gun.geometry.drawRange.count,Infinity);
console.log('PASS forged identity, geometry, 5 stages, shade, sight, FX suppression, 202 action samples and restoration');
