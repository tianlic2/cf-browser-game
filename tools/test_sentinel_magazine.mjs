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

// A deterministic shot drives the same actor and solver used in a match.
function poseForShot(yaw=0){
  actor.colliders=[];actor.navigation=null;actor.bounds={hw:20,hl:20};
  actor.reset(0,0);actor.seed=.7;actor.group.rotation.y=yaw;
  actor.rig.animate(.2,{aim:1});actor.group.updateMatrixWorld(true);
}
const incoming={x:0,z:-1};
function hitResponse(x,y,dir=incoming){
  poseForShot();
  assert.equal(actor.takeDamage(35,false,dir,{point:{x,y,z:0}}),false);
  actor.rig.animate(.06,{aim:1});
  const impulse={...actor.rig.response};
  actor.rig.animate(.42,{aim:1});
  assert.ok(Object.values(actor.rig.response).every(v=>v===0));
  return impulse;
}
assert.ok(hitResponse(.18,1.32).turn*hitResponse(-.18,1.32).turn<0);
assert.ok(hitResponse(0,.6).sink>hitResponse(0,1.2).sink*2);
assert.ok(hitResponse(0,1.3,{x:1,z:0}).roll<0);
const floor={x:0,z:0,hx:14,hz:14,y0:-3,h:0};
function clearance(surface){
  let low=Infinity;
  actor.group.updateMatrixWorld(true);
  for(const m of actor.rig.meshes)if(m.visible){
    for(let j=0;j<m.geometry.attributes.position.count;j++){
      m.getVertexPosition(j,a).applyMatrix4(m.matrixWorld);
      low=Math.min(low,surface(a));
    }
  }
  return low;
}
function fall({head=false,sniper=false,solids=[floor],fps=60,y=0,dir=incoming,count=1}={}){
  poseForShot();
  actor.colliders=solids;
  actor.navigation={floorY:-3,heightAt:()=>y};
  actor.group.position.y=y;
  actor.group.updateMatrixWorld(true);
  const initial=actor.rig.head.getWorldPosition(new T.Vector3());
  assert.ok(actor.takeDamage(160,head,dir,{sniper}));
  const r=actor.ragdoll;
  assert.equal(r.parts.length,15);
  assert.equal(r.parts.filter(b=>b.parent).length,14);
  assert.ok(!r.asleep&&!r.landed);
  if(head)assert.ok(r.head.vel.dot(a.set(dir.x,0,dir.z))>r.hips.vel.dot(a)+3);
  actor.updateCorpse(0);
  assert.ok(actor.rig.head.getWorldPosition(a).distanceTo(initial)<.008,'pose handoff');
  let sounds=0,landAt=0,slideStart=0;
  actor.onFallContact=e=>{landAt=e.corpseT;sounds++;slideStart=-e.group.position.z};
  for(let i=1;i<=Math.round(fps*1.5);i++){
    actor.updateCorpse(1/fps,count);
    for(const b of r.parts)assert.ok(Number.isFinite(b.p.lengthSq())&&Math.abs(b.q.lengthSq()-1)<1e-5);
  }
  assert.equal(sounds,1);
  assert.ok(landAt>.14&&landAt<1.36);
  assert.equal(actor.rig.deathTime,.7);
  assert.equal(actor.corpseDone,false);
  const {x,z}=actor.group.position;
  return {travel:-z,x,slide:-z-slideStart,land:r.firstContact,wall:r.wall,dy:r.hips.p.y-r.head.p.y,
    min:clearance(v=>v.y),asleep:r.asleep};
}
const cache=actor.ragdoll;
const standard=fall(),head=fall({head:true}),heavy=fall({sniper:true});
console.log({standard,head,heavy});
assert.ok(standard.travel>.12&&head.travel>standard.travel&&heavy.travel>head.travel+.6);
assert.ok(heavy.slide>.18&&heavy.travel<3.8);
assert.ok(heavy.asleep||standard.asleep);
for(const options of [{head:true},{sniper:true},{head:true,sniper:true}]){
  const slow=fall({...options,fps:30}),fast=fall({...options,fps:144});
  assert.ok(Math.abs(slow.travel-fast.travel)<.002&&slow.land===fast.land);
  assert.ok(slow.min>-.05&&slow.min<.035);
}
for(const z of [-.63,-2.57]){
  const hit=fall({head:true,sniper:true,solids:[floor,{x:0,z,hx:3,hz:.025,h:3}]});
  const gap=clearance(p=>p.z-z-.025);
  console.log('wall',z,hit,gap);
  assert.ok(hit.wall&&gap>-.065&&hit.travel<-z);
}
const steps=Array.from({length:6},(_,i)=>({x:0,z:-i*.39,hx:4,hz:.195,h:.16*(6-i)}));
const stairs=fall({solids:[floor,...steps],y:.96,head:true});
console.log('stairs',stairs);
assert.ok(stairs.dy>.09&&stairs.min>-.05);
const k=.26,n=1/Math.hypot(1,k);
const incline={...floor,h:3,planes:[[0,n,-k*n,0],[0,-1,0,3],[0,0,1,9],[0,0,-1,9],[1,0,0,14],[-1,0,0,14]]};
const ramp=fall({solids:[incline],count:8});
const gap=clearance(p=>(p.y-k*p.z)*n);
console.log('incline',ramp,gap);
assert.ok(gap>-.065&&gap<.045&&ramp.dy>.075);
const side=fall({sniper:true,dir:{x:.6,z:-.8}});
assert.ok(side.travel>1&&side.x>.8);
assert.equal(actor.ragdoll,cache);
poseForShot();
assert.equal(actor.helmetDrop,null);
assert.equal(actor.onFallContact,null);
assert.ok(!actor.rig.dying&&actor.rig.mount.visible);
console.log('PASS: physical falls, direction, contact, stairs, ramp, walls, reuse and 30/60/144 Hz invariance.');

// Same contact plane as the viewmodel. Check both sides of a combo and
// a downward chop independently of camera facing or victim heading.
const {axeImpactDirection}=await import('../scripts/original_armory.js');
const moves={light:'combo_1',thrust:'combo_2',heavy:'bigshot'};
function cut(axe,{hp=100,y=1.34,heading=0,look=0,solids=[floor],height=0}={}){
  poseForShot(heading);
  actor.health=hp;
  actor.group.position.y=height;
  actor.group.updateMatrixWorld(true);
  actor.colliders=solids;
  actor.navigation={floorY:-3,heightAt:()=>height};
  const dir=axeImpactDirection(moves[axe],look,-.214,new T.Vector3());
  const point={x:.04,y:y+height,z:.16};
  const damage=axe==='heavy'?150:60;
  assert.equal(actor.takeDamage(damage,y>1.5,dir,{axe,point}),hp<=damage);
  if(actor.dead)return;
  assert.equal(actor.flinch,0);
  actor.rig.animate(.10,{aim:1});
  const response={...actor.rig.response};
  actor.rig.animate(.32,{aim:1});
  assert.ok(Object.values(actor.rig.response).every(x=>x===0));
  return response;
}
const fore=cut('light'),back=cut('thrust'),chop=cut('heavy',{hp:200});
assert.ok(fore.roll>.22&&back.roll<-.22&&fore.turn*back.turn<0);
assert.ok(fore.nod>0&&back.nod<0&&chop.sink>fore.sink*1.42&&fore.sink>back.sink);
assert.ok(cut('light',{heading:Math.PI}).roll<0);
assert.ok(cut('light',{y:.6}).sink>fore.sink&&cut('light',{y:1.6}).nod>fore.nod);
assert.ok(Math.abs(cut('thrust',{heading:1.2,look:1.2}).roll-back.roll)<1e-6);
for(const pitch of [-1.5,1.5]){
  const d=new T.Vector3();
  assert.ok(axeImpactDirection('combo_2',0,pitch,d).y>0);
  assert.ok(axeImpactDirection('bigshot',0,pitch,d).y<-.4);
}
function cutFall(axe,fps=60,opts={}){
  cut(axe,{...opts,hp:45});
  const r=actor.ragdoll;
  const release=r.head.vel.clone();
  let contacts=0;
  actor.onFallContact=()=>contacts++;
  for(let i=0;i<Math.round(1.5*fps);i++)actor.updateCorpse(1/fps);
  assert.equal(contacts,1);
  assert.equal(r,cache);
  assert.ok(!actor.deathSniper&&r.parts.every(b=>Number.isFinite(b.p.lengthSq())));
  return {release,end:r.hips.p.clone(),land:r.firstContact,wall:r.wall};
}
const left=cutFall('light'),right=cutFall('thrust'),down=cutFall('heavy');
assert.ok(left.end.x<-.3&&right.end.x>.35&&down.end.z<-.3);
assert.ok(left.release.y<0&&right.release.y>0&&down.release.y<left.release.y-1);
assert.ok(down.land<left.land&&left.land<right.land);
for(const kind of Object.keys(moves)){
  const slow=cutFall(kind,30),fast=cutFall(kind,144);
  assert.ok(slow.end.distanceTo(fast.end)<.002&&slow.land===fast.land);
  assert.ok(clearance(p=>p.y)>-.065);
}
assert.ok(cutFall('light',60,{look:Math.PI/2}).end.z>.3);
assert.ok(cutFall('thrust',60,{y:1.61}).release.x>right.release.x);
assert.ok(cutFall('light',60,{y:.6}).release.x>left.release.x);
const block={x:-.68,z:0,hx:.025,hz:3,h:3};
assert.ok(cutFall('light',60,{solids:[floor,block]}).wall);
assert.ok(clearance(p=>p.x+.655)>-.065);
cutFall('heavy',60,{solids:[floor,...steps],height:.96});
cutFall('thrust',60,{solids:[incline]});
assert.ok(clearance(p=>(p.y-k*p.z)*n)>-.065);
assert.ok(Math.abs(fall().travel-standard.travel)<.002);
console.log('PASS: axe reactions, anatomical impulses, contact, reuse and frame rates.');
