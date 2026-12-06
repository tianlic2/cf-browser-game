import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {brushSupport,hasCardinalBoxFootprint,intersectsBrush} from '../scripts/brush_collision.js';
const {colliders}=JSON.parse(await readFile(new URL('../assets/classic/transport/map.json',import.meta.url),'utf8'));
let checked=0;
for(const id of [139,140,141,144,145,169,173,236,340,341]){
 const c=structuredClone(colliders[id]);c.roundedFootprint=hasCardinalBoxFootprint(c);assert(c.roundedFootprint);
 for(const axis of ['x','z'])for(const side of [-1,1]){
  const half=axis==='x'?c.hx:c.hz;
  const x=c.x+(axis==='x'?side*(half+.21):0),z=c.z+(axis==='z'?side*(half+.21):0);
  assert.equal(brushSupport(c,x,z),-Infinity,'other maps keep the old centre support');
  assert(Math.abs(brushSupport(c,x,z,.22,[c])-c.h)<1e-8,'real top under the foot must support every edge');
  assert(intersectsBrush(c,x,z,.0254,.45,0,1.78,[c]),'the same box side still blocks below its top');
  const farX=c.x+(axis==='x'?side*(half+.23):0),farZ=c.z+(axis==='z'?side*(half+.23):0);
  assert.equal(brushSupport(c,farX,farZ,.22,[c]),-Infinity,'no support beyond the actual foot patch');checked++;
 }
 assert.equal(brushSupport(c,c.x+c.hx+.16,c.z+c.hz+.16,.22,[c]),-Infinity,'corner uses circular distance, not square expansion');
 assert(Math.abs(brushSupport(c,c.x+c.hx+.14,c.z+c.hz+.14,.22,[c])-c.h)<1e-8);
 const cover={x:c.x,z:c.z,h:c.h+.5,y0:c.h,hx:c.hx+.1,hz:c.hz+.1};
 assert.equal(brushSupport(c,c.x+c.hx+.21,c.z,.22,[c,cover]),-Infinity,'a hidden top inside a solid union is never a foot ledge');
}
console.log(`PASS: ${checked} real crate edges, circular corners, unchanged side collision and hidden-top rejection`);
