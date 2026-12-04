import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { WEAPON_TUNING } from '../scripts/weapon_tuning.js';
import { movementSpreadTangent, sampleShotOffset, shotSpreadTangent, bloomAfterShot, recoverShotBloom } from '../scripts/shot_spread.js';

function makeDef(id, jumpInitial) {
  const {stats, inacc} = WEAPON_TUNING[id];
  return {stats, inacc: {...inacc, jumpInitial, recoverStand: inacc.recover}};
}
const ak = makeDef('ak', .10094), m4 = makeDef('cfv_m4a1', .09286);
const scopedRifle = makeDef('cfv_awp', .17286);
const still = { onGround:true, crouching:false, sneaking:false,
  horizontalSpeed:0, verticalSpeed:0, runSpeed:8, jumpVelocity:7.5 };
const spread = changes => movementSpreadTangent(ak.inacc, {...still, ...changes});
assert.equal(spread({}), 0);
assert.equal(spread({horizontalSpeed:.03}), 0, 'controller noise remains centred');
const walking=spread({horizontalSpeed:4}), running=spread({horizontalSpeed:8});
assert(walking>0 && running>walking);
assert(spread({horizontalSpeed:4, crouching:true})<walking);
assert(spread({horizontalSpeed:4, sneaking:true})<walking);
assert.equal(spread({horizontalSpeed:20}), running);
const jump=spread({onGround:false,verticalSpeed:7.5});
assert(jump>running && spread({onGround:false,verticalSpeed:0})>0);
assert(spread({onGround:false,verticalSpeed:7.5,horizontalSpeed:8})>jump);
assert(spread({landingImpact:1})>spread({landingImpact:.4}) && spread({landingImpact:.4})>0);

function burst(def, n, interval=def.stats.interval) {
  const radii=[];
  let bloom=0;
  for(let i=0;i<n;i++) {
    radii.push(shotSpreadTangent(def,0,bloom));
    bloom=recoverShotBloom(def,bloomAfterShot(def,bloom),0,interval);
  }
  return radii;
}
const rifleBurst=burst(m4,12), akBurst=burst(ak,12);
assert.equal(rifleBurst[0],0);
assert(rifleBurst[1]>0 && rifleBurst[4]>rifleBurst[1]);
assert(akBurst[1]>0 && akBurst[1]<rifleBurst[1]);
assert(rifleBurst.every((r,i)=>r<.09 && (!i || r>=rifleBurst[i-1])));
assert(burst(m4,4,1).every(r=>r===0),'paced fire regains the exact first shot');
assert(burst(scopedRifle,4).every(r=>r===0),'scoped bolt action settles before the bolt finishes');
const hot=bloomAfterShot(m4,rifleBurst.at(-1));
assert(shotSpreadTangent(m4,0,hot,true)<shotSpreadTangent(m4,0,hot,false));
assert.equal(shotSpreadTangent(m4,walking,hot,true,.4),shotSpreadTangent(m4,walking,hot,true)*.4);
const shotgun={...m4,pellets:8};
assert.equal(shotSpreadTangent(shotgun,0,0),Math.tan(2.4*Math.PI/180));

for (const fps of [30,60,144]) {
  let t=0, bloom=hot;
  while(t<.213){const dt=Math.min(1/fps,.213-t);bloom=recoverShotBloom(m4,bloom,t,dt);t+=dt;}
  assert(Math.abs(bloom-recoverShotBloom(m4,hot,0,.213))<1e-12,'hold and recovery are frame-rate independent');
  assert.equal(recoverShotBloom(m4,bloom,t,1),0);
}

assert.deepEqual(sampleShotOffset(0,0,0,()=>assert.fail('rested shot consumed a random sample')), {x:0,y:0});
let seed=19027;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
let near=0, x=0, y=0;
for(let i=0;i<12000;i++) {
  const shot=sampleShotOffset(running,0,0,random);
  const r=Math.hypot(shot.x,shot.y)/running;
  assert(r<=1);if(r<.5)near++;x+=shot.x/running;y+=shot.y/running;
  const hip=sampleShotOffset(running,.045,.12,random);
  const ring=Math.hypot(hip.x,hip.y);
  assert(ring>=.045 && ring<=.12+running);
}
assert(Math.abs(x/12000)<.02 && Math.abs(y/12000)<.02,'no sideways or vertical bias');
assert(near/12000>.48 && near/12000<.55,'half the ordinary impacts lie inside half of the cone');
const main=readFileSync(new URL('../scripts/main.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.match(main,/pattern: AK_LIVE_PATTERN/);
assert.match(main,/pattern: M4_LIVE_PATTERN/);
assert.match(main,/const AK_LIVE_PATTERN = tunedPattern\(akPattern\(\), 'ak'\)/);
assert.match(main,/const M4_LIVE_PATTERN = tunedPattern\(M4_PATTERN, 'm4'\)/);
assert.match(main,/return nextShotSpread\(def\) \+ hipRing/,'HUD includes the same cone and sniper ring');
assert.match(main,/const spreadRadius = nextShotSpread\(def, skillCombat\)/);
assert.match(main,/sampleShotOffset\(spreadRadius,/);
assert.match(main,/new THREE\.Vector3\(offset\.x, offset\.y, -1\)\.normalize\(\)/);
const fire=main.slice(main.indexOf('function fire('),main.indexOf('applyShotRecoil(WEAPON_STATE'));
assert(fire.indexOf('bulletImpactSequence(hits')>=0 &&
  fire.indexOf('bloomAfterShot(def')>fire.indexOf('bulletImpactSequence(hits'),
  'the current shot is resolved before the next shot receives bloom and recoil');
assert.match(html,/main\.js\?v=[a-z0-9-]+/);
console.log('PASS spread: rested shots, stance, landing, sustained fire, exact recovery, scoped rifles, pellet floor, bounded centred disk and sniper annulus.');
