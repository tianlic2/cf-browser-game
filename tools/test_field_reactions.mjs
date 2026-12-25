import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {ActiveBalance,suppressAlong}=await import('../scripts/active_balance.js');
const {Breakage,glazing,cloisterProps}=await import('../scripts/field_breakage.js');
const {Enemy}=await import('../scripts/enemies.js');
const V=(...args)=>new T.Vector3(...args);
const floor={x:0,z:0,hx:30,hz:30,y0:-1,h:0};
const scene=new T.Scene();
const pen=new Proxy({},{get:(_,k)=>k==="createImageData"?((w,h)=>({data:new Uint8ClampedArray(4*w*h)})):()=>pen});
globalThis.document={createElement:()=>({getContext:()=>pen})};
const e=new Enemy(scene,0,0);
const player={pos:V(0,0,8),eyeH:1.62};
function fresh(){
  e.reset(0,0);e.seed=.6;e.colliders=[floor];e.bounds={hw:18,hl:18};
  e.group.rotation.y=0;e.rig.animate(.15,{aim:1});e.group.updateMatrixWorld(true);
}
for(const hz of [30,60,120,144]){
  const drive=new ActiveBalance();
  drive.strike({leg:false,head:false,gain:.88,x:.3,z:-.91,y:0,torque:.68},.68,0);
  for(let j=0;j<hz/2;j++){
    drive.advance(1/hz);
    assert.ok(drive.q.every(v=>Number.isFinite(v)&&Math.abs(v)<.38));
  }
  assert.ok(!drive.ticks&&drive.q.every(x=>!x));
}
fresh();
const hit=(x,y,damage=38)=>e.takeDamage(damage,false,V(0,0,-1),{point:V(x,y,.18)});
hit(.24,1.38);
e.rig.animate(.066,{aim:1});
const r={...e.rig.response};
assert.ok(r.turn>.05&&r.stock>.04&&r.wrist>.04&&e.rig.balance.ticks>0);
fresh();hit(-.24,1.38);
e.rig.animate(.066,{aim:1});assert.ok(e.rig.response.wrist<-.04);
const liveHead=e.rig.head.getWorldPosition(V());
hit(.1,1.33,130);e.updateCorpse(0);
assert.ok(e.rig.head.getWorldPosition(V()).distanceTo(liveHead)<.01);
fresh();
assert.ok(!e.rig.balance.ticks&&!e.rig.balance.stepZ&&!e.rig.response.wrist);
hit(0,.56);assert.ok(e.rig.balance.instability>.55);
e.colliders.push({x:0,z:-.46,hx:2,hz:.04,h:2.6,y0:0});
for(let j=0;j<16;j++)e.update(1/60,player,null,true,true);
assert.ok(e.group.position.z>-.23);
fresh();
const shoot=(x=.26,end=-7,clear=()=>true,skip=null)=>{
  suppressAlong([e],V(x,1.42,6),V(x,1.42,end),.4,clear,skip);
};
shoot(.3,1);shoot(.3,-5,()=>false);shoot(1.61);shoot(.3,-5,()=>true,e);
suppressAlong([e],V(0,1.4,6),V(0,1.4,-6),.59,()=>true,null,[{object:{userData:{enemy:e}}}]);
assert.equal(e.pressure,0);
shoot();const single=e.pressure;shoot();assert.equal(e.pressure,single);
assert.ok(single>.2&&!e.braceT);
e.advancePressure(.09);shoot();assert.ok(e.braceT>.2&&e.pressure>.58);
e.colliders.push({x:2,z:2,h:2,y0:0,hx:.52,hz:.32});
e.update(1/60,player,null,true,true);
assert.ok(e.duck>0&&e.dodge<0&&!e.wantShoot&&e.pressureGoal);
for(let j=0;j<8;j++){e.advancePressure(.1);shoot()}
assert.ok(!e.braceT&&e.braceLock>0);
for(let j=0;j<240;j++)e.advancePressure(1/60);
assert.ok(!e.duck&&!e.pressure&&!e.pressureGoal);
fresh();shoot();fresh();assert.equal(e.pressure,0);
function duckPosition(side){
  fresh();shoot(side);
  for(let i=0;i<7;i++)e.update(1/60,player,null,false,false);
  return e.rig.head.getWorldPosition(V()).x;
}
assert.ok(duckPosition(.25)<duckPosition(-.25)-.01,'head moves away from a passing shot');
console.log('PASS: active joints, planted balance, wall, recovery, pose transfer, suppression bounds, occlusion, reacquisition, cover and reset');

const obstacles=[],bars=[{center:V(1,1.7,0),w:.07,h:.9,d:.07,kind:'wood'}];
const items=cloisterProps(scene,obstacles,{wood:{map:null},stone:{map:null}},bars);
const glass=glazing(scene,[{center:[0,1.55,-1.964],yaw:0,w:1.5,h:1.45,count:3}]);
const b=new Breakage(scene,null);
b.bind({fragile:items,colliders:[floor]});
scene.updateMatrixWorld(true);
const cast=()=>new T.Raycaster(V(1,1.7,2),V(0,0,-1)).intersectObjects(obstacles,false)[0];
const n=V(0,0,1),dir=V(0,0,-1);
assert.ok(cast());
b.hit(cast(),n,dir,'wood',1);assert.ok(cast());
b.hit(cast(),n,dir,'wood',1);assert.ok(!cast());
assert.equal(b.broken,1);
b.reset();assert.ok(cast());assert.equal(b.broken,0);
b.blast(V(1,1,1),()=>false);assert.equal(b.broken,0);
b.blast(V(1,1,1),()=>true);assert.equal(b.broken,1);
b.bind({glazing:glass,colliders:[floor]});
const face={object:new T.Object3D(),point:V(0,1.22,-2)};
assert.ok(glass.find(face.point,n));
assert.equal(b.hit(face,n,dir,'stone',1),-1);
assert.ok(!glass.find(face.point,n)&&b.broken===1);
assert.ok(glass.find(V(.5,1.22,-2),n));
b.reset();assert.ok(glass.find(face.point,n));
face.point.z=1;
for(let i=1;i<=80;i++)assert.equal(b.hit(face,n,dir,'stone',1),Math.min(i,6));
assert.equal(b.hit(face,dir,n,'stone',1),1);
for(let i=0;i<25;i++)b.spray(face.point,n,dir,'wood',15);
b.update(1/60);assert.equal(b.batch.count,72);
for(let i=0;i<210;i++){
  b.update(1/60);
  assert.ok(b.pool.every(b=>b.p.y>=0&&Number.isFinite(b.p.lengthSq())));
}
assert.ok(!b.live&&!b.batch.visible);
console.log('PASS: multi-hit fracture, real ray hole, blast occlusion, pane isolation, impacts, bounded debris, gravity and reset');
