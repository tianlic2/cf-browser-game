// Check actual geometry and grenade sweeps at the redesigned cover.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const hooks=registerHooks({resolve(id,ctx,next){
  if(id==='three')return {url:new URL('vendor/three/build/three.module.js',root).href,shortCircuit:true};
  return next(id,ctx);
}});
const T=await import('three');
const {makeKit}=await import('../scripts/foundry_kit.js');
const {throne,squareDing}=await import('../scripts/ruins_regalia.js');
const {ramparts}=await import('../scripts/ruins_heights.js');
const {sweepGrenade}=await import('../scripts/grenades.js');
hooks.deregister();
const palette=Object.fromEntries(['stone','wood','dark','teal','dragon','red','bronze','gold'].map(k=>
  [k,new T.MeshBasicMaterial({name:k,side:T.DoubleSide})]));
const brushes=[],targets=[],scene=new T.Group();
const k=makeKit(scene,palette,brushes,targets,[]);
squareDing(k,5.56,0,5.87,1);
squareDing(k,-21.8,-16.2,13.19,1.32);
throne(k,{lamp(){}});
ramparts(k);
k.flush('props');scene.updateMatrixWorld(true);
function trace(a,b,expected){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),direction=end.clone().sub(start);
  const ray=new T.Raycaster(start,direction.clone().normalize(),0,direction.length());
  const hit=ray.intersectObjects(targets,false)[0];
  const grenade=sweepGrenade(start,end,brushes,.085,-21);
  assert.equal(hit?.object.material.name,expected,JSON.stringify(a));
  assert.equal(!!grenade,!!expected,JSON.stringify(a));
  if(hit)assert(Math.abs(hit.distance-grenade.t*direction.length())<.18);
}
trace([2,-11.7,18],[2,-11.7,27],'dragon');
trace([2,-12.4,19],[2,-12.4,24.8]); // open air in front of the backrest
trace([5.56,1.3,10],[5.56,1.3,5.87],'bronze');
trace([5.56,.51,10],[5.56,.51,4]); // between the four feet
trace([-21.8,-14.5,10],[-21.8,-14.5,13.19],'bronze');
trace([-24,.64,-19],[-24,.64,-26.8]);
trace([-24,1.68,-19],[-24,1.68,-26.8]);
trace([-22.14,1.7,-26.8],[-22.14,1.7,-23.5],'stone');
// The outer court keeps eight individual towers. Probe the high masonry
// above the former low piers as well as the open crossing under the pine.
trace([-22.4,3.6,-26.8],[-22.4,3.6,-23.5],'stone');
trace([-24.6,5.21,-26.8],[-24.6,5.21,-29.24],'stone');
trace([-23,1.65,-26.8],[-12,1.65,-26.8]);
const files=['index.html','scripts/main.js','scripts/operations.js','scripts/ruins_map.js','scripts/grenades.js',
  'scripts/ruins_palace.js','tools/field_files.txt'];
for(const file of files){
  const source=readFileSync(new URL(file,root),'utf8');
  assert.doesNotMatch(source,/霜林荒寺|FROSTFALL TEMPLE|佛像|舍利塔|hall-preview|lotus-mural|wardId|\.wards\b|ruins_(?:ward|icon|lotus|reclining|palace_icon|palace_relic)/);
}
console.log('PASS palace cover, clear lanes, grenade sweeps and release references');
