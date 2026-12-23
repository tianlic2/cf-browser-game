// Check physical apertures and silhouettes without a camera, shader, or FX.
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {createOriginalView,weaponAnchors}=await import('../scripts/original_armory.js');
const {evolutionRig,evolutionMotion}=await import('../scripts/evolution.js');
const id='cfv_m4a1',held=createOriginalView(id),card=createOriginalView(id);
const stock=createOriginalView(id);
const equip=evolutionRig(held),preview=evolutionRig(card);
const carrier=held.gun.geometry,mag=held.body.getObjectByName('magazine');
assert.notEqual(carrier,card.gun.geometry);
assert.equal(carrier.attributes.position,card.gun.geometry.attributes.position);
const flat=held.gun.userData.flatTopCount;
assert.ok(flat>0&&flat<carrier.attributes.position.count&&flat%3===0);
const {muzzle,left,bolt}=weaponAnchors(id);
function profile(view){
  view.sample('idle_0',0);
  view.body.position.set(0,0,0);
  view.body.rotation.set(0,0,0);
  view.root.updateMatrixWorld(true);
  const parts=[];
  view.body.traverseVisible(m=>{
    if(m.isMesh&&m.material.visible&&!m.material.transparent)parts.push(m);
  });
  const ray=new T.Raycaster();
  function solid(a,h){
    ray.set(new T.Vector3(.15,h*.001,-a*.001),new T.Vector3(-1,0,0));
    return ray.intersectObjects(parts,false).length>0;
  }
  assert.ok(solid(286,-31)&&solid(584,85)&&!solid(572,85),'foregrip and muzzle');
  for(const [key,anchor] of Object.entries({muzzle,left,bolt}))
    assert.deepEqual(view.anchors[key].position.toArray(),anchor);
  // Shoulder opening, carry bridge, prism hood, armoured fore-end.
  return [solid(-229,62),solid(94,144),solid(36,172),solid(461,64)];
}
const genesis=[false,false,true,false],ember=[true,true,false,true];
preview('aurora',7,0,0,0);
assert.deepEqual(profile(card),genesis);
const hood=card.body.getObjectByName('evolution-aurora-7');
for(const x of [-.01,0,.01]){
  const line=new T.Raycaster(new T.Vector3(x,.149,.01),new T.Vector3(0,0,-1),0,.12);
  assert.equal(line.intersectObject(hood,true).length,0,'clear aperture');
}
for(const [skin,lv] of [['imperial',7],['aurora',7],['imperial',7],['aurora',7],
                        ['aurora',6],['aurora',7],['aurora',5],['aurora',7],['stock',1]]){
  equip(skin,lv,0,0,0);
  const active=skin==='aurora'&&lv===7;
  assert.equal(carrier.drawRange.count,active?flat:Infinity);
  assert.equal(card.gun.geometry.drawRange.count,flat);
  if(lv<7)continue;
  assert.deepEqual(profile(held),active?genesis:ember);
  const badges=mag.children.filter(c=>c.visible);
  assert.equal(badges.length,1);
  const badge=badges[0],offset=badge.matrix.clone();
  let travel=0;
  for(let i=0;i<=40;i++){
    const t=i/40*held.duration('reload');
    stock.sample('reload',t);
    held.sample('reload',t);
    evolutionMotion(held,skin,lv);
    equip(skin,lv,t,1,1);
    held.root.updateMatrixWorld(true);
    travel=Math.max(travel,mag.position.length());
    assert.ok(badge.visible&&badge.matrixWorld.equals(mag.matrixWorld.clone().multiply(offset)));
    assert.deepEqual(held.anchors.muzzle.position.toArray(),muzzle);
    for(const k of ['left','mag','bolt'])
      assert.ok(held.anchors[k].position.equals(stock.anchors[k].position),k+' follows the original animation');
  }
  assert.ok(travel>.07,'magazine moves during reload');
}
assert.deepEqual(profile(held),[true,true,false,false]);
assert.deepEqual(profile(card),genesis);
console.log('PASS M4 profiles, clear prism aperture, grip anchors, separate receivers and reload attachments');
