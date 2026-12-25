import assert from "node:assert/strict";
import {register} from 'node:module';
register(new URL('../tools/three_test_loader.mjs',import.meta.url),import.meta.url);
const T=await import('three');
const {FieldHands}=await import('../scripts/field_hands.js');
const {createOriginalView,originalWeaponIds}=await import('../scripts/original_armory.js');
const start=performance.now();
const hands=new FieldHands(new T.Scene());
console.log('build',performance.now()-start);
for(const id of originalWeaponIds){
 const view=createOriginalView(id),isGun=!!view.body.getObjectByName('magazine');
 const clips=isGun?['select','reload','fire']:id==='knife'?['select','combo_1','combo_2','bigshot']:['select','prefire','fire'];
 let locks=0,grab=0,locked,charge;
 let maxStep=0,maxRoll=0,f=0,ts=0,minLen=1,maxLen=0;
 for(const clip of clips){
  const n=Math.ceil(view.duration(clip)*60),prior=new Map();
  for(let j=0;j<=n;j++){
   view.sample(clip,j/n*view.duration(clip));
   const t=performance.now();hands.sample(view);ts+=performance.now()-t;f++;
   if(isGun&&clip==='reload'){
    if(view.pose.leftGrip===1&&view.pose.leftOpen===0){
     const m=view.body.getObjectByName('magazine').matrixWorld.clone().invert().multiply(hands.armL.grp.children[0].matrixWorld);
     if(locked)assert(m.elements.every((x,i)=>Math.abs(x-locked.elements[i])<1e-6));
     locked=m;locks++;
    }
    const left=id.startsWith('cfv');
    if((left?view.pose.leftRack:view.pose.rightRack)===1&&!(left?view.pose.leftOpen:view.pose.rightOpen)){
     const m=view.body.getObjectByName('action').matrixWorld.clone().invert().multiply((left?hands.armL:hands.armR).grp.children[0].matrixWorld);
     if(charge)assert(m.elements.every((x,i)=>Math.abs(x-charge.elements[i])<1e-6));
     charge=m;grab++;
    }
   }
   for(const arm of [hands.armL,hands.armR]){
    const g=arm.grp.children[0],p=g.geometry.attributes.position;
    assert(g.matrixWorld.elements.every(Number.isFinite));
    const wrist=new T.Vector3().setFromMatrixPosition(g.matrixWorld),q=g.getWorldQuaternion(new T.Quaternion());
    assert(wrist.distanceTo(arm.wrist)<.000001);
    const old=prior.get(arm);
    if(old){
     if(q.angleTo(old.q)>.55||wrist.distanceTo(old.wrist)>.15)console.log("fast",id,clip,j,n,wrist.toArray().map(x=>+x.toFixed(3)),arm===hands.armL?"L":"R");
     maxStep=Math.max(maxStep,wrist.distanceTo(old.wrist));
     maxRoll=Math.max(maxRoll,q.angleTo(old.q));
    }
    prior.set(arm,{wrist,q});
    for(let k=0;k<p.count;k+=37){
      const v=new T.Vector3().fromBufferAttribute(p,k);
      assert(Number.isFinite(v.length())&&v.length()<.21);
    }
    // Central metacarpal length in the wrist frame
    const c=new T.Vector3().fromBufferAttribute(p,36*33).length();
    minLen=Math.min(minLen,c);maxLen=Math.max(maxLen,c);
   }
  }
 }
 if(isGun){
   assert(locks>5&&grab>=2,id+' locks '+locks+' '+grab);
   assert(maxStep<.085&&maxRoll<.38,id+' continuous wrist trajectory');
 }
 console.log(id,f,'mag/rack',locks,grab, 'ms',+(ts/f).toFixed(3),'maxStep',+maxStep.toFixed(3),'maxRoll',+maxRoll.toFixed(3),'len',+minLen.toFixed(3),+maxLen.toFixed(3));
 assert(minLen>.060&&maxLen<.13);
}

// The free hand used to rise through the returning axe. Check every
// vertex against conservative head and haft bounds in the grip frame.
{
 const {KNIFE}=await import('../scripts/melee.js');
 const view=createOriginalView('knife'),local=new T.Matrix4(),point=new T.Vector3();
 const head=new T.Box3(new T.Vector3(-.024,.132,-.114),new T.Vector3(.024,.385,.102));
 const haft=new T.Box3(new T.Vector3(-.021,-.112,-.021),new T.Vector3(.021,.14,.021));
 const hand=hands.armL.grp.children[0],verts=hand.geometry.attributes.position;
 let closest=Infinity;
 for(const [kind,clip] of [['light','combo_1'],['thrust','combo_2'],['heavy','bigshot']]){
   const {hitStart,interval}=KNIFE[kind];
   for(const surface of [null,'wall','body'])for(const held of kind==='heavy'?[false]:[false,true]){
     for(let i=0;i<=interval*120;i++){
       const t=i/120,attack={t,kind,contact:t>=hitStart?surface:null};
       const latch=t>=interval*(kind==='light'?.61:.70);
       const linkFrom=latch?kind:kind==='light'?'thrust':'light';
       const rollTime=latch?t-interval:t+1/60;
       view.sample(clip,t,held?{attack,linkFrom,rollTime}:{attack});
       hands.sample(view);
       local.copy(view.body.matrixWorld).invert().multiply(hand.matrixWorld);
       for(let j=0;j<verts.count;j++){
         point.fromBufferAttribute(verts,j).applyMatrix4(local);
         closest=Math.min(closest,head.distanceToPoint(point),haft.distanceToPoint(point));
       }
     }
   }
 }
 assert(closest>.008,'axe crowds the free hand '+closest);
 console.log('PASS axe clearance (mm)',(closest*1000).toFixed(1));
}

// Static poses and interrupted sampling must not depend on the previous
// weapon. The wrist must still drive the cuff if its centre did not move.
const sleeve=hands.armL.sleeve;
const wrist=new T.Vector3(-.12,-.16,-.47);
const atlas=sleeve.mesh.material.map;
assert.equal(atlas,hands.armR.sleeve.mesh.material.map);
const glove=hands.armL.grp.children[0];
assert.equal(glove.material.length,4);
for(const m of [...glove.material,sleeve.mesh.material]){
  assert(m.isMeshStandardMaterial&&m.normalMap?.isDataTexture&&m.roughnessMap?.isDataTexture);
  assert.equal(m.map.image.width,m.normalMap.image.width);
  assert.equal(m.map.image.width,m.roughnessMap.image.width);
}
assert.notEqual(sleeve.mesh.material.normalMap,glove.material[0].normalMap);
const vertex=sleeve.mesh.geometry.attributes.position;
const rot=new T.Quaternion();
sleeve.update(wrist,rot);
const neutral=vertex.array.slice(),version=vertex.version;
sleeve.update(wrist,rot);
assert.equal(vertex.version,version);
sleeve.update(wrist,rot.setFromAxisAngle(new T.Vector3(0,0,1),1));
assert(vertex.array.some((x,i)=>Math.abs(x-neutral[i])>.005),'no cuff twist');
sleeve.update(wrist,rot.identity());
assert.deepEqual(vertex.array,neutral,'sleeve depends on history');
for(const id of ['ak','cfv_m4a1','barrett','cfv_deagle']){
  const view=createOriginalView(id);
  const rest=view.body.position.clone();
  for(const clip of ['select','reload']){
    const duration=view.duration(clip);
    for(const span of [duration,(duration-(clip==='select'?.157:0))*.84]){
      view.sample(clip,duration,{span});hands.sample(view);
      assert(view.body.position.distanceTo(rest)<.00001,id+' stock not settled');
      for(const side of ['left','right'])assert.equal(view.pose[side+'Rack'],0,id+' late release');
    }
  }
  // Check for a frozen weapon during the one-handed magazine exchange.
  const duration=view.duration('reload'),n=Math.round(duration*60),prev=rest.clone();
  let hold=0,longest=0;
  for(let j=0;j<=n;j++){
    view.sample('reload',j/n*duration);
    hold=view.body.position.distanceTo(prev)<.00005?hold+1:0;
    longest=Math.max(longest,hold);prev.copy(view.body.position);
  }
  assert(longest<6,id+' extended reload hold');
}
console.log('PASS sleeve twist and repeatability, stock recovery and reload motion');

// The wrist is already in the magazine frame when the distal pads finish
// closing. Test individual pad centres and the shadow proxies in part space.
const {FIELD_TIMING}=await import('../scripts/field_timing.js');
for(const [id,cue] of Object.entries(FIELD_TIMING)){
  const view=createOriginalView(id),mag=view.body.getObjectByName('magazine');
  const arm=hands.armL.grp.children[0], g=arm.geometry;
  const rings=g.userData.handContactRings.slice(-135);
  const pad=(f,j)=>{
    const p=g.attributes.position,i=rings[27*f+j].start;
    return new T.Vector3().fromBufferAttribute(p,i)
      .lerp(new T.Vector3().fromBufferAttribute(p,i+8),.5).applyMatrix4(arm.matrixWorld);
  };
  function at(phase){
    view.sample('reload',phase*view.duration('reload'));hands.sample(view);
    for(const part of view.parts){
      const probes=part.material.padCenters.value;
      for(let f=0;f<5;f++){
        const actual=probes[f].clone().applyMatrix4(part.matrixWorld);
        assert(actual.distanceTo(pad(f,f===4?18:15))<1e-6,id+' stale pad shadow');
      }
    }
    const inv=mag.matrixWorld.clone().invert();
    return Array.from({length:5},(_,f)=>pad(f,24).applyMatrix4(inv));
  }
  const ready=at(cue.out), approaching=at(cue.out-.023), rising=at(cue.seat-.089);
  const gap=approaching.map((p,i)=>p.distanceTo(ready[i])*1000);
  assert(gap.every(x=>x>1.5)&&Math.max(...gap)-Math.min(...gap)>1,id+' rigid grasp');
  assert(rising.every((p,i)=>p.distanceTo(ready[i])<1e-6),id+' pad slipped');
  assert(at(cue.out).every((p,i)=>p.distanceTo(ready[i])<1e-6),id+' dependent on previous pose');
  assert.notEqual(view.gun.material.padCenters,mag.material.padCenters);
  const attribute=view.gun.geometry.attributes.forgeProfile;
  assert(attribute.normalized&&attribute.count===view.gun.geometry.attributes.position.count);
  console.log('contact approach mm',id,gap.map(x=>+x.toFixed(2)));
}
console.log('PASS independent grasp, moving pad shadows and rigid carry');
