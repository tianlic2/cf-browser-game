// Run on the standalone public tree with node tools/test_sentinel_rig.mjs.
import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {createOriginalWorld}=await import('../scripts/original_armory.js');
const {FoxSoldierRig,loadFoxSoldier}=await import('../scripts/fox_soldier.js');
const {setEnemyMuzzleTexture}=await import('../scripts/enemy_model.js');
const {isHeadshotIntersection}=await import('../scripts/head_hit.js');
await loadFoxSoldier();
setEnemyMuzzleTexture(new T.Texture());
const rig=new FoxSoldierRig(),other=new FoxSoldierRig();
const a=new T.Vector3(),b=new T.Vector3();
const log={triangles:0,frames:0,maxGrip:0,maxMuzzle:0,low:1,rests:{}};
for(const [k,m] of rig.meshes.entries()){
  const g=m.geometry;
  assert.equal(other.meshes[k].geometry,g);
  assert.notEqual(other.meshes[k].material,m.material);
  assert.notEqual(other.meshes[k].skeleton,m.skeleton);
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  for(let i=0;i<g.attributes.position.count;i++){
    const w=g.attributes.skinWeight;
    assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-5);
  }
  log.triangles+=g.index.count/3;
}
function bounds(){
  let low=Infinity,high=-Infinity;
  rig.root.updateMatrixWorld(true);
  for(const m of rig.meshes){
    if(!m.visible)continue;
    for(let i=0;i<m.geometry.attributes.position.count;i++){
      const {y}=m.getVertexPosition(i,a);
      low=Math.min(low,y);high=Math.max(high,y);
    }
  }
  assert.ok(Number.isFinite(low+high));
  return {low,high};
}
const stand=bounds();
assert.ok(Math.abs(stand.low)<.001);
assert.ok(Math.abs(stand.high-1.848)<.01);
log.standing=stand.high;
const survey=(y,expected)=>{
  const ray=new T.Raycaster(new T.Vector3(0,y,3),new T.Vector3(0,0,-1));
  const hit=ray.intersectObjects(rig.meshes,false)[0];
  assert.ok(hit);
  assert.equal(isHeadshotIntersection(hit),expected);
};
survey(1.698,true);survey(1.23,false);
for(const id of ['ak','cfv_m4a1','barrett']){
  const world=createOriginalWorld(id);
  rig.setRifle(world,id);
  rig.reset();
  rig.root.position.set(8,1.3,-12);rig.root.rotation.y=1.21;
  for(let i=0;i<192;i++){
    const speed=i<36?0:i<64?1.38:i<138?5.2:1.25;
    const state={aim:i>33?1:0,aimPitch:.2*Math.sin(i*.061),speed,moved:speed/60,
      moveSide:Math.sin(i*.062),moveForward:Math.cos(i*.062),crouching:i<27||i>152,
      airborne:i>=91&&i<116,jumpPhase:(i-91)/25};
    rig.animate(1/60,state);
    if(i%30===23){const phase=rig.phase;rig.recoil();assert.equal(rig.phase,phase,'recoil changes gait phase');}
    rig.root.updateMatrixWorld(true);
    for(const arm of rig.arms){
      arm.hd.getWorldPosition(a);
      b.fromArray(world.userData.originalAnchors[arm.side===1?'left':'right']);
      rig.rifle.localToWorld(b);
      log.maxGrip=Math.max(log.maxGrip,a.distanceTo(b));
    }
    b.fromArray(world.userData.originalAnchors.muzzle);
    rig.rifle.localToWorld(b);
    rig.root.localToWorld(rig.muzzleBody(a));
    log.maxMuzzle=Math.max(log.maxMuzzle,a.distanceTo(b),a.distanceTo(rig.muzzleFlash.getWorldPosition(b)));
    if(i%6===0)log.low=Math.min(log.low,bounds().low);
    log.frames++;
  }
  const start=new T.Vector3(),pouch=new T.Vector3();
  for(let i=0;i<100;i++){
    rig.animate(1/60,{reload:i/100,crouching:true});
    if(i===0)start.copy(rig.armL.hd.getWorldPosition(a));
    if(i===50)pouch.copy(rig.armL.hd.getWorldPosition(a));
    if(i===99)assert.ok(pouch.distanceTo(rig.armL.hd.getWorldPosition(a))>.19);
  }
  assert.ok(pouch.distanceTo(start)>.2);
}
rig.root.rotation.y=0;rig.root.position.set(0,0,0);
rig.reset();
for(let i=0;i<45;i++)rig.animate(1/60,{crouching:true,aim:1});
const crouch=bounds();
assert.ok(Math.abs(crouch.low)<.001&&crouch.high<1.51);
log.crouching=crouch.high;
survey(1.27,true);
for(const direction of ['left','right','forward','back']){
  rig.reset();
  for(let i=0;i<42;i++){
    rig.animate(1/60,{dead:true,deathDirection:direction});
    if(i%4===3)log.low=Math.min(log.low,bounds().low);
  }
  log.rests[direction]=bounds();
  rig.animate(.4,{dead:true,deathDirection:direction});
  assert.deepEqual(bounds(),log.rests[direction]);
  assert.ok(Math.abs(log.rests[direction].low)<.006);
  assert.ok(log.rests[direction].high<.6);
}
rig.reset();
const drop=rig.detachHelmet();
assert.ok(drop.group.children.length&&drop.radius>.03);
assert.equal(rig.helmetMeshes[0].visible,false);
rig.reset();assert.equal(rig.helmetMeshes[0].visible,true);
console.log(JSON.stringify(log,null,2));
assert.ok(log.maxMuzzle<1e-6,'emitter alignment');
assert.ok(log.maxGrip<.002,'grip alignment');
assert.ok(log.low>-.003,'ground clearance');

// Contact regression in world metres. Sample the actual skinned rig joints
// while moving the group through a known trajectory, not just the IK inputs.
assert.ok(log.triangles<50000);
for(const fps of [30,60,144]){
  const dt=1/fps;
  for(const [vx,vz,turn] of [[0,5.5],[3.2,0],[-3.2,0],[0,-3],[2.4,-2.4],[0,0,3.1]]){
    rig.root.position.set(0,0,0);rig.root.rotation.y=0;
    rig.reset();const prev=[null,null],speed=Math.hypot(vx,vz);
    let n=0,slip=0,plants=0;
    for(let i=0;i<fps*3;i++){
      const yaw=rig.root.rotation.y+=(turn||0)*dt;
      rig.root.position.x+=dt*(vx*Math.cos(yaw)+vz*Math.sin(yaw));
      rig.root.position.z+=dt*(vz*Math.cos(yaw)-vx*Math.sin(yaw));
      rig.animate(dt,{speed,moved:speed*dt,turnRate:turn,aim:.7,
        moveSide:vx/(speed||1),moveForward:vz/(speed||1)});
      rig.root.updateMatrixWorld(true);
      if(i<.6*fps)continue;
      for(const [j,leg] of rig.legs.entries()){
        const pos=leg.ankle.getWorldPosition(new T.Vector3());
        if(pos.y<.10005){
          if(prev[j]?.y<.10005){slip+=prev[j].distanceTo(pos);n++}
          else plants++;
        }
        prev[j]=pos;
      }
      assert.ok(prev[0].distanceTo(prev[1])>.14,'no intersecting ankles');
    }
    assert.ok(n>fps*.38&&plants>=4,'heel strikes and sustained contact');
    assert.ok(slip*fps/n<.08,'no skating on flat ground '+[fps,vx,vz,slip*fps/n]);
    for(let j=0;j<fps;j++)rig.animate(dt,{});
    assert.ok(rig.legs.every(l=>l.down&&l.raise===0),'settle on both feet');
  }
}
rig.reset();
rig.root.position.set(0,0,0);rig.root.rotation.y=0;
rig.animate(1/60,{ground:{heightAt:x=>x>0?.146:0},origin:rig.root.position,yawCos:1,yawSin:0});
assert.ok(Math.abs(rig.legL.ankle.getWorldPosition(a).y-.246)<1e-6);
assert.ok(Math.abs(rig.legR.ankle.getWorldPosition(a).y-.10)<1e-6);
rig.setFriendly(true);rig.reset();
assert.equal(rig.band.value.getHexString(),'cb4922','clear friendly dye on reuse');
console.log('PASS: stance, sprint, strafe, backpedal, pivot, stop and step heights.');

// Draw-only detail reduction must never change head or body raycasts.
const camera=new T.PerspectiveCamera(60,16/9,.01,200);
for(const mesh of rig.meshes){
  const g=mesh.geometry,original=g.drawRange.count;
  const [full,mid,far]=g.userData.ranges;
  assert.ok(full===g.index.count&&full>mid&&mid>far);
  for(const [z,fov,count] of [[2,60,full],[6,60,mid],[17,60,far],[17,10,full]]){
    camera.position.z=z;camera.fov=fov;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    mesh.onBeforeRender(null,null,camera,g);
    assert.equal(g.drawRange.count,count);
    mesh.onAfterRender(null,null,camera,g);
    assert.equal(g.drawRange.count,original);
  }
}
console.log('PASS: detail ranges, scope and draw state.');
