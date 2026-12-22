// Offline invariants for the browser's light volumes, survey chart and visual trim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {streetLight}=await import('../scripts/quarter_finishes.js');
const {makeKit}=await import('../scripts/foundry_kit.js');
const {buildDetails}=await import('../scripts/old_quarter.js');
const raw=name=>gunzipSync(readFileSync(new URL('../assets/ui/field/quarter-'+name+'.u8',import.meta.url)));
const town=JSON.parse(raw('survey')),sky=raw('sky'),atlas=raw('contact');
const light=streetLight(sky,[-73,49,38]);
assert.throws(()=>streetLight(sky,[1,2,3]));
assert.throws(()=>streetLight(sky.subarray(0,-1),[-73,49,38]));
assert.equal(light.format,T.RGBAFormat);
assert.equal(light.minFilter,T.LinearFilter);
const {data,width,height,depth}=light.image;
assert.equal(data.length,width*height*depth*4);
const bands=Array.from({length:4},()=>[255,0]);
for(let i=0;i<data.length;i++){
  const r=bands[i%4];r[0]=Math.min(r[0],data[i]);r[1]=Math.max(r[1],data[i]);
}
assert(bands.every(([lo,hi])=>hi-lo>60));
const offset=4+atlas.readUInt32LE(0);
const [w,h,layout]=JSON.parse(atlas.subarray(4,offset));
assert.equal(atlas.length-offset,w*h);
assert.equal(layout.length,town.profiles.length);
for(const [index,[kind,,,,,,rings]] of town.profiles.entries()){
  const chart=layout[index];
  if(kind==='water'||kind==='grid'){assert.equal(chart,null);continue;}
  const [x,y,turn,rate,u,v]=chart;
  for(const ring of rings)for(let k=0;k<ring.length;k+=2){
    const a=(ring[k]/1e4-u)*rate,b=(ring[k+1]/1e4-v)*rate;
    assert(a>=-.0001&&b>=-.0001&&x>=0&&y>=0&&x+4+(turn?b:a)<w&&y+4+(turn?a:b)<h);
  }
}
const colliders=[],obstacles=[],topdown=[];
const kit=makeKit(new T.Group(),new Proxy({},{get:()=>new T.MeshBasicMaterial()}),colliders,obstacles,topdown);
buildDetails(town,kit);
const meshes=kit.flush('detail',false).children;
assert.deepEqual([colliders,obstacles,topdown],[[],[],[]]);
let triangles=0;
for(const {geometry:g} of meshes){
  const {position,uv,normal,color}=g.attributes;
  assert.equal(position.count%3,0);
  for(const attr of [position,uv,normal,color]){
    assert.equal(attr.count,position.count);
    assert(attr.array.every(Number.isFinite));
  }
  triangles+=position.count/3;
}
console.log({light:[width,height,depth],bands,charts:layout.filter(Boolean).length,triangles,batches:meshes.length});
