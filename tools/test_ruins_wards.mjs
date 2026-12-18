// Combat tests for the analytic shields. Exercise both the real shot selector
// and the same swept grenade path as the in-game simulation.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {RUINS_WARDS} from '../scripts/ruins_ward_layout.js';
const hooks=registerHooks({resolve(id,ctx,next){
  return id==='three'?{url:new URL('../vendor/three/build/three.module.js',import.meta.url).href,
    shortCircuit:true}:next(id,ctx);
}});
const {Vector3:V,Raycaster,Group}=await import('three');
const {createWardBarrier,templeWards}=await import('../scripts/ruins_wards.js');
const {sweepGrenade,advanceGrenade,GRENADE}=await import('../scripts/grenades.js');
hooks.deregister();

const wards=createWardBarrier(RUINS_WARDS);
const ray=new Raycaster();
for(const {id,center,radii} of RUINS_WARDS){
  const c=new V(...center);
  // Cast inwards at all six extremities, starting just outside the skin.
  for(const a of [0,1,2])for(const sign of [-1,1]){
    const d=new V().setComponent(a,sign);
    const start=c.clone().addScaledVector(d,radii[a]+.001);
    ray.set(start,d.negate());
    const h=ray.intersectObject(wards.obstacle,false)[0];
    assert.equal(h.wardId,id);
    assert(Math.abs(h.distance-.001)<1e-5);
    assert(h.normal.dot(d)<-.999);
    assert(wards.blocks(start,c));
  }
}
const unit=createWardBarrier([{id:'test',center:[0,0,0],radii:[1,2,.3]}]);
const from=new V(0,0,4),dir=new V(0,0,-1),to=new V(0,0,-4);
ray.set(from,dir);
const hit=ray.intersectObject(unit.obstacle)[0];
assert(Math.abs(hit.distance-3.7)<1e-9);
ray.far=3.699;
assert.equal(ray.intersectObject(unit.obstacle).length,0);
assert(unit.blocks(from,to)&&unit.blocks(to,from));
assert(!unit.blocks(new V(1.01,0,4),new V(1.01,0,-4)));
assert(unit.blocks(new V(),new V()));
assert(unit.blocks(new V(0,0,.301),new V(0,0,.299)));
ray.set(new V(),dir);
assert.equal(ray.intersectObject(unit.obstacle)[0].distance,0);
ray.near=.02;
assert.equal(ray.intersectObject(unit.obstacle)[0].distance,.02);

const source=readFileSync(new URL('../scripts/main.js',import.meta.url),'utf8');
const begin=source.indexOf('function bulletImpactSequence('),end=source.indexOf('// 不开镜狙击枪',begin);
assert(begin>0&&end>begin);
const select=vm.runInNewContext('('+source.slice(begin,end).trim()+')');
const front={userData:{enemy:{}}},wood={userData:{bulletMaterial:'wood'}},behind={userData:{enemy:{}}};
for(const penetratesEnemies of [false,true]){
  const shots=select([{object:wood,distance:1},{object:front,distance:2},hit,
    {object:behind,distance:5}],{penetratesEnemies,woodDamageMultiplier:.8});
  assert.equal(shots.at(-1).object,penetratesEnemies?unit.obstacle:front);
  assert(!shots.some(h=>h.object===behind));
}

const contact=sweepGrenade(from,to,[],GRENADE.radius,-22,unit);
assert.equal(contact.wardId,'test');
assert(Math.abs(contact.t-(3.7-GRENADE.radius)/8)<1e-9);
const wall={x:0,z:2,hx:1,hz:.04,y0:-1,h:1};
assert(!sweepGrenade(from,to,[wall],GRENADE.radius,-22,unit).wardId);
let pulses=0;
const g={mesh:{position:new V(0,0,.47),rotation:new V()},t:0,fuse:2,vel:new V(0,0,-19)};
advanceGrenade(g,.03,[],()=>assert.fail('ordinary impact on shield'),-22,
  {...unit,impact:()=>pulses++});
assert(g.vel.z>0&&g.mesh.position.z>.38&&pulses===1);

const grounds=new Group(),palace=new Group();
const system=templeWards(grounds,palace,()=>{});
function shells(){
  const result={};
  for(const mesh of [...grounds.children,...palace.children]){
    assert.equal(mesh.visible,mesh.count>0);
    for(let i=0;i<mesh.count;i++){
      const {wardNumber,wardOpacity}=mesh.geometry.attributes;
      const id=RUINS_WARDS[wardNumber.getX(i)].id;
      assert(!(id in result));
      result[id]=wardOpacity.getX(i);
    }
  }
  return result;
}
assert.deepEqual(shells(),{});
system.update(42);
assert.deepEqual(shells(),{});
ray.set(new V(0,4.33,-14),dir);
ray.near=0;
for(let i=0;i<150;i++){
  const h=ray.intersectObject(system.obstacle)[0];
  assert.equal(h.wardId,'sanctum');
  system.impact(h,'bullet');
}
assert.equal(system.stats().active,4);
assert.equal(system.stats().hits,150);
assert.deepEqual(shells(),{sanctum:1});
system.update(43);
assert.equal(system.stats().active,0);
assert.deepEqual(shells(),{sanctum:1});
system.update(43.6);
assert.deepEqual(shells(),{sanctum:.5});
system.impact(ray.intersectObject(system.obstacle)[0],'bullet');
assert.deepEqual(shells(),{sanctum:1});
system.update(44.1);
assert.deepEqual(shells(),{sanctum:1});
system.update(45.6);
assert.deepEqual(shells(),{});
assert.equal(ray.intersectObject(system.obstacle)[0].wardId,'sanctum');

// Five separate wall images outlive the four-slot ripple pool. Refresh
// just one as they fade and check compaction preserves the right image.
const votives=RUINS_WARDS.filter(w=>w.id.startsWith('wall-1-')).slice(0,5);
function strike({id,center,radii}){
  ray.set(new V(...center).add(new V(-radii[0]-.01,0,0)),new V(1,0,0));
  const hit=ray.intersectObject(system.obstacle)[0];
  assert.equal(hit.wardId,id);
  system.impact(hit,'melee');
}
system.update(46);
votives.forEach(strike);
assert.deepEqual(shells(),Object.fromEntries(votives.map(w=>[w.id,1])));
system.update(47.6);
strike(votives[3]);
assert.deepEqual(shells(),Object.fromEntries(votives.map((w,i)=>[w.id,i===3?1:.5])));
system.update(48);
assert.deepEqual(shells(),{[votives[3].id]:1});
system.reset();
assert.equal(system.stats().last,null);
assert.deepEqual(shells(),{});
system.update(48.1);
assert.deepEqual(shells(),{});
console.log('PASS 522 ward rays, penetration, grenade sweep, idle, fade, independent refresh and reset');
