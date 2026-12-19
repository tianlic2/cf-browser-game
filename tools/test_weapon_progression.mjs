import assert from 'node:assert/strict';
import {createProgress,key,ids,level,stats,stage,thresholds,packFor,grades} from '../scripts/progression.js';
const db=new Map();
const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
const p=createProgress(storage);
const seed=(values={})=>JSON.stringify({version:1,xp:{ak:0,cfv_m4a1:0,cfv_deagle:0,barrett:0,...values}});
const packs=()=>Array.from({length:8},(_,i)=>i+1).filter(i=>p.packOpen(i-1));
assert.equal(grades.length,7);
assert.deepEqual(packs(),[1,2,3]);
for(const [i,x] of thresholds.entries()){
  assert.equal(level(x),i+1);
  if(i)assert.equal(level(x-1),i);
}
assert.deepEqual(ids.map(k=>stats(k,1).mag),[40,30,15,7]);
assert.deepEqual(ids.map(k=>stats(k,7).mag),[60,50,20,18]);
assert.deepEqual(stats('cfv_m4a1',5),{mag:40,handling:8,movement:5});
assert.equal(p.kill('grenade',false,false,1),null);
p.importSave(seed({cfv_m4a1:6900}));
assert.equal(p.choose('cfv_m4a1','aurora',5),false);
assert.equal(p.allowed('knife','thunder'),false);
assert.deepEqual(packs(),[1,2,3]);
p.kill('cfv_m4a1',false,false,1);
assert.equal(p.life('cfv_m4a1'),4);
assert.equal(p.rank('cfv_m4a1'),5);
assert.deepEqual(packs(),[1,2,3,4,6,7]);
assert.deepEqual(['imperial','aurora','thunder'].map(s=>packFor('cfv_m4a1',s)),[3,5,6]);
assert.ok(p.allowed('knife','thunder'));
assert.ok(p.allowed('cfv_deagle','aurora'));
assert.equal(p.look('cfv_deagle','aurora'),5);
assert.equal(p.rank('cfv_deagle'),1);
assert.equal(p.allowed('barrett','imperial'),false);
p.spawn();assert.equal(p.life('cfv_m4a1'),5);
assert.equal(createProgress(storage).rank('cfv_m4a1'),5);
p.importSave(seed({barrett:7000,ak:7000}));
assert.deepEqual(packs(),[1,2,3,5,8]);
p.importSave(seed());
for(let n=1;n<=10;n++){
  const event=p.kill('ak',n===1,n===1,n);
  assert.equal(event.stage,stage(n));
  assert.equal(event.changed,[3,5,8,10].includes(n));
}
assert.equal(p.xp('ak'),1450);
p.death();assert.equal(p.stage(),0);
p.begin();p.shot('barrett');p.shot('ak');p.kill('ak',false,false,1);
const rewards=p.finish(true,'cfv_m4a1');
assert.deepEqual(rewards.map(r=>r.bonus),[477,23]);
assert.deepEqual(p.finish(true,'ak'),[]);
assert.equal(p.kill('ak',true,true,1),null);
p.begin();assert.equal(p.finish(false,'barrett')[0].earned,200);
p.importSave(seed({ak:19999}));
assert.ok(p.choose('ak','eclipse',5));
assert.equal(p.kill('ak',true,true,2).xp,1);
assert.equal(p.look('ak','eclipse'),5);
assert.ok(p.choose('ak','eclipse',null));
assert.equal(p.look('ak','eclipse'),7);
assert.equal(p.look('ak','classic'),4);
p.setFX(0);assert.equal(createProgress(storage).fx,0);
const saved=db.get(key);
for(const bad of ['{','{}',seed({ak:20001}),seed({ak:-1}),seed({ak:1.3}),
 JSON.stringify({...JSON.parse(seed()),looks:{'ak/eclipse':5}})]){
  assert.throws(()=>p.importSave(bad));assert.equal(saved,db.get(key));assert.equal(p.xp('ak'),20000);
}
const offline=createProgress({getItem(){throw Error()},setItem(){throw Error()}});
offline.kill('barrett',false,false,1);
assert.equal(offline.saved,false);
assert.equal(JSON.parse(offline.exportSave()).xp.barrett,100);
console.log('PASS weapon progression, shared paths, stage resets, rewards and save validation');
