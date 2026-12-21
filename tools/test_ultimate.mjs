import assert from 'node:assert/strict';
import {weapons} from '../scripts/progression.js';
import {signature,present,renderSignature,cueRate,awardSignature,clearSignatures} from '../scripts/ultimate.js';

const ids=new Set(),draws=new Set(),sounds=new Set();
const pose=(form,p)=>{
  const body={position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0}};
  present(body,form,p);
  return [...Object.values(body.position),...Object.values(body.rotation)];
};
for(const [id,gun] of Object.entries(weapons)){
  for(const [skin,path] of Object.entries(gun.paths)){
    for(let i=1;i<7;i++)assert.equal(signature(id,skin,i),undefined);
    const form=signature(id,skin,7);
    assert.equal(form.name,path[2]);
    ids.add(form.id);
    const motion=Array.from({length:121},(_,i)=>pose(form,i/120));
    assert.ok(motion.flat().every(Number.isFinite));
    assert.ok([motion[0],motion.at(-1)].flat().every(x=>x===0));
    assert.ok(motion.every((v,i)=>!i||v.every((x,k)=>Math.abs(x-motion[i-1][k])<(k<3?.011:.083))));
    draws.add(JSON.stringify(motion));
    const [l,r]=renderSignature(form);
    assert.equal(l.length,r.length);
    assert.ok(l.length>=.5*cueRate&&l.length<=cueRate);
    assert.notDeepEqual(l,r);
    for(const channel of [l,r]){
      assert.ok(channel.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
      assert.ok(Math.abs(channel.at(-1))<.001);
      const rms=Math.sqrt(channel.reduce((n,x)=>n+x*x,0)/channel.length);
      assert.ok(rms>.035&&rms<.45);
    }
    sounds.add(l.subarray(0,4800).toString());
  }
}
assert.deepEqual([...ids].sort(),[1,2,3,4,5,6,7,8,9]);
assert.equal(draws.size,9);
assert.equal(sounds.size,9);
assert.equal(signature('knife','imperial',7),undefined);
assert.equal(signature('ak','constructor',7),undefined);

const nodes=[],clips=[],form=signature('ak','eclipse',7);
const ctx={currentTime:0,state:'running',
  createBuffer(){const b={copyToChannel(){}};clips.push(b);return b},
  createBufferSource(){return {connect(){},start(){nodes.push(this)},stop(){this.stopped=true},disconnect(){}}},
  createGain(){return {gain:{setTargetAtTime(){}},disconnect(){}}}};
const sfx={enabled:true,muted:true,ctx,master:{},send(){}};
awardSignature(sfx,form);assert.equal(nodes.length,0);
sfx.muted=false;
for(const t of [0,.01,.1,.2,.3]){ctx.currentTime=t;awardSignature(sfx,form,false,t>.05)}
assert.equal(nodes.length,4);
assert.equal(clips.length,1);
assert.ok(nodes[0].stopped&&!nodes[1].stopped);
clearSignatures(sfx);
assert.ok(nodes.every(n=>n.stopped));
nodes.forEach(n=>n.onended());
console.log('PASS 9 unique ultimate paths, motion continuity, stereo levels, mute, buffer reuse and voice limits');

import {register} from 'node:module';
register('./three_test_loader.mjs',import.meta.url);
const T=await import('three');
const {impactDust}=await import('../scripts/impact_dust.js');
const scene=new T.Scene(),camera=new T.PerspectiveCamera();
const powder=impactDust(scene,camera),mesh=scene.getObjectByName('impact-powder');
assert.equal(scene.children.length,1);
const p=new T.Vector3(0,0,-5),n=new T.Vector3(0,0,1),dir=new T.Vector3(.98,0,-.2).normalize();
const {centre,shape}=mesh.geometry.attributes;
for(const [distance,wood,count] of [[4,true,4],[6,false,5],[34,false,2],[60,false,0]]){
  p.z=-distance;
  powder.spray(p,n,dir,wood);powder.update(.04);
  assert.equal(powder.count(),count);
  if(count){
    assert.equal(centre.getW(0),Number(wood));
    assert.ok(centre.getZ(0)>p.z&&centre.getX(0)>0&&shape.getW(0)>0);
  }
  powder.clear();assert.ok(!mesh.visible);
}
p.z=-4;
for(let i=0;i<200;i++){powder.spray(p,n,dir,false);powder.update(.001)}
assert.equal(powder.count(),72);
assert.ok(centre.array.every(Number.isFinite)&&shape.array.every(Number.isFinite));
powder.update(1.3);
assert.equal(powder.count(),0);assert.ok(!mesh.visible);
console.log('PASS dust direction, material, LOD, 200 hits, 72 slots and cleanup');
