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
