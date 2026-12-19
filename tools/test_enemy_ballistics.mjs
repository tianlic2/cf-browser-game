import assert from 'node:assert/strict';
import {closestBulletPass,enemyRoundProfile,enemyExposure} from '../scripts/enemy_ballistics.js';
const p=(x,y=0,z=0)=>({x,y,z});
const near=closestBulletPass(p(0),p(80),p(40,.5),800);
assert(Math.abs(near.along-40)<1e-9&&near.distance===.5);
assert(Math.abs(near.delay-(.05+.5/343))<1e-9);
assert(near.before<=near.along&&near.after<=40);
const cone=.5/Math.sqrt((800/343)**2-1);
assert(Math.abs(near.shock.x-(40-cone))<1e-9);
assert(Math.abs(near.shock.delay-(near.shock.x/800+near.shock.distance/343))<1e-9);
assert(near.shock.delay<near.delay&&near.delay<Math.hypot(40,.5)/343);
assert.equal(closestBulletPass(p(0),p(20),p(10,.5),330).shock,null,'no crack for subsonic rounds');
assert.equal(closestBulletPass(p(0),p(20),p(10,.5),343).shock,null);
assert.equal(closestBulletPass(p(0),p(20),p(1.01,2.45),715).shock,null,'never invent a source behind the muzzle');
assert.equal(closestBulletPass(p(0),p(30),p(10,.5),0),null);
assert.equal(closestBulletPass(p(0),p(30),p(10,.5),NaN),null);
assert.equal(closestBulletPass(p(0),p(30),p(15,4)),null,'distant miss is silent');
assert.equal(closestBulletPass(p(0),p(30),p(15,0)),null,'direct hit is not a flypast');
assert.equal(closestBulletPass(p(0),p(4),p(5,.4)),null,'wall before listener suppresses near-pass');
assert.equal(closestBulletPass(p(0),p(30),p(-2,.5)),null,'shot travelling away is silent');
const stopped=closestBulletPass(p(0),p(5.2),p(5,.4),800);
assert(stopped.after<.201,'moving sound never travels past the resolved impact');
const rotated=closestBulletPass(p(0),p(0,0,80),p(.5,0,40),800);
assert.equal(rotated.shock.z,near.shock.x);assert.equal(rotated.shock.delay,near.shock.delay);
assert.equal(rotated.distance,near.distance);assert.equal(rotated.delay,near.delay);
for(const id of ['ak','cfv_m4a1','barrett','deagle']){
 const r=enemyRoundProfile(id);assert(r.speed>=330&&r.speed<=900);assert(r.segment<5&&r.radius<.006);
}
assert.equal(enemyRoundProfile('m4').speed,enemyRoundProfile('cfv_m4a1').speed);
// Verify the shutter samples a point that the projectile actually traversed
// during this frame. No speed change, no rewind and no shooting past cover.
const camera={position:p(0),matrixWorld:{elements:[0,0,0,0,0,0,0,0,0,0,1,0]}};
for(const speed of [330,715,820,880])for(const hz of [30,60,90,120,144]){
  const step=speed/hz;
  for(const offset of [0,.35,1.1,2.4]){
    const shot={start:p(offset,0,-8),dir:p(0,0,1),distance:offset?35:8};
    let close=false;
    for(let prev=.42;prev<shot.distance;prev+=step){
      const now=prev+step,sample=enemyExposure(shot,camera,prev,now);
      assert(sample>=prev&&sample<=now&&sample<=shot.distance);
      if(sample>=8-Math.max(.94,offset*1.52)-1e-6&&sample<8)close=true;
    }
    assert(close,'lost incoming exposure '+[hz,speed,offset]);
  }
}
const wall={start:p(0,0,-8),dir:p(0,0,1),distance:5};
assert.equal(enemyExposure(wall,camera,.42,13),5);
assert.equal(enemyExposure({...wall,distance:8},camera,8.1,9),9,'tail keeps fading after arrival');
const crossing={start:p(-8,0,-2),dir:p(1,0,0),distance:20};
assert.equal(enemyExposure(crossing,camera,.42,12),12,'do not delay sideways shots');
console.log('PASS: clipped near passes, audio timing, hit rejection, wall contact and 30-144 Hz exposure.');
