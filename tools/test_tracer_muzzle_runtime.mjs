import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/build/three.module.js';
import {TRACER_MUZZLE_CALIBRATION,applyTracerLaunchCorrection,tracerMuzzleKey} from '../scripts/tracer_muzzle.js';

const expected={ak:[3.7,2.6],m4:[1.3,.6],ironbeast:[.6,.5],barrett:[4.1,1.4],deagle:[.9,1]};
for(const [key,[yaw,pitch]] of Object.entries(expected)){
  const p=TRACER_MUZZLE_CALIBRATION[key];assert.equal(p.yawDeg,yaw);assert.equal(p.pitchDeg,pitch);
  assert.deepEqual(p.offset,{x:0,y:0,z:0});
  const source=new THREE.Vector3(.013,-.007,-1).normalize();
  const d=applyTracerLaunchCorrection(source,p,new THREE.Vector3());
  const reference=source.clone().applyEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(p.pitchDeg),THREE.MathUtils.degToRad(p.yawDeg),0,'YXZ'));
  assert(Math.abs(d.length()-1)<1e-9);
  assert(d.distanceTo(reference)<1e-12,'calibration rotation must match Three.js YXZ');
}
assert.equal(tracerMuzzleKey('m4','classic'),'m4');
assert.equal(tracerMuzzleKey('m4','ironbeastgold'),'ironbeast');
const main=fs.readFileSync(new URL('../scripts/main.js',import.meta.url),'utf8');
// Legacy preview calibration stays isolated from live hit detection.
assert.doesNotMatch(main,/tracer_muzzle\.js|applyTracerLaunchCorrection|cachePlayerMuzzle/);
assert.match(main,/view\.muzzle\(traceMuzzle\)[\s\S]*?impactVfx\.tracer\(traceMuzzle, end, "player"/);
const impact=fs.readFileSync(new URL('../scripts/impact_vfx.js',import.meta.url),'utf8');
assert.doesNotMatch(impact,/launchDirection|pathPoints|tracerControl/);
for(const part of ['head','tail'])
  assert(impact.includes('.copy(tracer.start).addScaledVector(tracer.dir,'+part+')'));
console.log('PASS player tracer runs straight from the visible muzzle to the resolved hit');
