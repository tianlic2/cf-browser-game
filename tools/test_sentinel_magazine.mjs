// Exercise CPU geometry, movement and the actual NPC / pickup catalogue.
// Canvas drawing is stubbed here; the browser review checks the finishes.
import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {createOriginalWorld}=await import('../scripts/original_armory.js');
const {buildGunCatalog,enemyModel,worldModel}=await import('../scripts/guncatalog.js');
const {Enemy}=await import('../scripts/enemies.js');
const {FoxSoldierRig}=await import('../scripts/fox_soldier.js');
const {skinsFor}=await import('../scripts/skins.js');
const idList=['ak','cfv_m4a1','cfv_deagle','barrett'];
const rig=new FoxSoldierRig(),other=new FoxSoldierRig();
const pen=new Proxy({},{get:()=>()=>pen});
globalThis.document={createElement:()=>({getContext:()=>pen})};
globalThis.DOMMatrix=class {};
globalThis.Path2D=class {addPath(){}};
buildGunCatalog(Object.fromEntries(idList.map(id=>[id,createOriginalWorld(id)])));
const a=new T.Vector3(),b=new T.Vector3();
const actor=new Enemy(new T.Scene(),7,-2);
const report={variants:0,frames:0,maxError:0,minTravel:Infinity,maxMuzzleError:0};
for(const id of idList)for(const skin of skinsFor(id)){
  const held=enemyModel(id,skin.id),pickup=worldModel(id,skin.id);
  assert.equal(held.children.length,2);
  assert.equal(pickup.children.length,1);
  const sum=g=>g.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  assert.equal(sum(held),sum(pickup));
  const still=held.getObjectByName('magazine');
  assert.ok(still&&!pickup.getObjectByName('magazine'));
  rig.setRifle(held,id);other.setRifle(held,id);
  rig.reset();other.reset();
  const mag=rig.magazine;
  assert.equal(mag.geometry,still.geometry);
  assert.notEqual(mag,still);
  let travel=0;
  const clasp=held.userData.originalAnchors.mag;
  for(let i=0;i<=120;i++){
    const p=i/120;
    rig.animate(1/60,{speed:2,moved:2/60,crouching:i<75,reload:p,aim:.8,aimPitch:.12});
    rig.root.updateMatrixWorld(true);
    a.fromArray(clasp);
    rig.rifle.localToWorld(a);
    b.fromArray(clasp);
    mag.localToWorld(b);
    travel=Math.max(travel,a.distanceTo(b));
    if(p>=.205 && p<=.78){
      rig.armL.hd.getWorldPosition(a);
      report.maxError=Math.max(report.maxError,a.distanceTo(b));
    }
    rig.muzzleBody(a);
    b.fromArray(held.userData.originalAnchors.muzzle);
    rig.rifle.localToWorld(b);
    report.maxMuzzleError=Math.max(report.maxMuzzleError,a.distanceTo(b));
    assert.equal(other.magazine.position.length(),0);
    assert.equal(still.position.length(),0);
    report.frames++;
  }
  report.variants++;
  report.minTravel=Math.min(report.minTravel,travel);
  assert.equal(mag.position.length(),0);
  assert.equal(mag.quaternion.w,1);
  actor.reset(7,-2,{gunId:id,gunSkin:skin.id,rifle:held});
  actor.rig.animate(.2,{reload:.36});
  assert.ok(actor.rig.magazine.position.length()>.1);
  assert.ok(actor.takeDamage(110,false,{x:1,z:0}));
  assert.equal(actor.rig.mount.visible,false);
  assert.equal(worldModel(actor.gunId,actor.gunSkin),pickup);
  assert.equal(pickup.clone(true).children.length,1);
  rig.animate(.2,{reload:.36});
  const before=pickup.matrixWorld.clone();
  rig.animate(.016,{dead:true});
  assert.equal(rig.mount.visible,false);
  assert.ok(before.equals(worldModel(id,skin.id).matrixWorld));
  rig.reset();
  assert.equal(mag.position.length(),0);
  assert.equal(mag.quaternion.w,1);
}
assert.ok(report.maxError<1e-5);
assert.ok(report.maxMuzzleError<1e-5);
assert.ok(report.minTravel>.145);
console.log(JSON.stringify(report,null,2));

actor.reset(0,0);
assert.equal(actor.group.getObjectByName('enemy-yellow-outline'),undefined);
actor.takeDamage(100,false,{x:0,z:1});
assert.equal(actor.corpseLifetime,1.7);
actor.updateCorpse(.69);assert.ok(actor.rig.deathTime<.7);
actor.updateCorpse(.02);assert.equal(actor.rig.deathTime,.7);
actor.updateCorpse(.98);assert.ok(!actor.corpseDone);
actor.updateCorpse(.02);assert.ok(actor.corpseDone);
actor.reset(1,2);
assert.ok(!actor.rig.dying&&actor.rig.mount.visible&&actor.rig.helmetAnchor.visible);
console.log('PASS: death timing and reuse.');
