import assert from 'node:assert/strict';
import {createProgress,ids,level,stats,stage,thresholds,packFor,cards,catalog,combat,goal,collection,axeCards} from '../scripts/progression.js';
const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
const old=(values={},looks={})=>JSON.stringify({version:1,xp:{ak:0,cfv_m4a1:0,cfv_deagle:0,barrett:0,...values},looks});
let rng=.99;
const p=createProgress(storage,()=>rng);
const packs=()=>Array.from({length:8},(_,i)=>i+1).filter(i=>p.packOpen(i-1));
assert.deepEqual(packs(),[1,2,3]);
assert.equal(cards.length,34);
assert.equal(cards.filter(p.owned).length,4);
for(const [i,x] of thresholds.entries()){
  assert.equal(level(x),i+1);
  if(i)assert.equal(level(x-1),i);
}
assert.deepEqual(ids.map(k=>stats(k,1).mag),[40,30,15,7]);
assert.deepEqual(['imperial','aurora','thunder'].map(s=>packFor('cfv_m4a1',s)),[3,5,6]);
p.importSave(old({cfv_m4a1:7000,cfv_deagle:3500}));
assert.deepEqual(packs(),[1,2,3,4,6,7]);
assert.ok(!p.allowed('knife','thunder'));
assert.ok(p.allowed('cfv_deagle','aurora'));
assert.equal(p.look('cfv_deagle','aurora'),5);
assert.equal(p.allowed('barrett','imperial'),false);
p.importSave(old({ak:20000},{'ak/eclipse':5}));
assert.equal(p.look('ak','eclipse'),5);
assert.ok(p.choose('ak','eclipse',null));
assert.equal(p.look('ak','eclipse'),7);
assert.equal(p.look('ak','classic'),4);
assert.equal(p.entry(catalog['ak.eclipse.6']).star,5);
p.importSave(old());
const snapshot=()=>JSON.parse(p.exportSave());
function seed(props){p.importSave(JSON.stringify({...snapshot(),...props}))}
assert.equal(p.draw('myth',1),null);
assert.equal(p.draw('focus',10,'invalid'),null);
assert.equal(p.draw('standard',-1),null);
assert.equal(p.price('standard',10).free,10);
const a=p.draw('standard',10);
assert.equal(a[9].c.tier,4);
assert.equal(a[0].isNew,false);
assert.equal(a[9].isNew,true);
assert.equal(p.vault.free,290);
assert.deepEqual(createProgress(storage).vault,p.vault);
p.draw('focus',10,'ak');
assert.equal(p.draw('standard',10)[9].c.tier,5);
assert.equal(p.vault.free,270);
const firstThirty=snapshot();
for(let i=0;i<27;i++)assert.equal(p.draw('standard',10).length,10);
assert.equal(p.vault.free,0);
assert.equal(p.vault.coins,0);
assert.equal(p.vault.total,300);
assert.equal(p.vault.tickets,6);
assert.equal(p.draw('standard',1),null);
assert.equal(createProgress(storage).vault.free,0);
p.importSave(JSON.stringify({...firstThirty,free:0}));
assert.equal(p.vault.total,30);
assert.deepEqual(p.vault.pity,[0,0,30]);
seed({coins:10000});
p.draw('standard',10);p.draw('standard',10);
assert.equal(p.vault.coins,8200);
assert.equal(p.vault.tickets,1);
const pity=p.vault.pity.slice();
assert.equal(p.draw('myth',1)[0].c.tier,4);
assert.deepEqual(pity,p.vault.pity);
assert.equal(p.vault.total,50);
const wish='cfv_m4a1.thunder.6';
assert.ok(p.wish(wish));
p.draw('standard',10);p.draw('standard',10);
const first=p.draw('standard',10)[9];
assert.equal(first.c.tier,6);assert.notEqual(first.c.key,wish);
assert.equal(p.vault.owed,true);
assert.deepEqual(p.vault.pity,[0,0,0]);
rng=0;
assert.equal(p.draw('focus',1,'ak')[0].c.key,wish);
assert.equal(p.vault.wish,null);
assert.equal(p.vault.owed,false);
assert.equal(p.wish(wish),false);
assert.equal(p.packOpen(6),true);
assert.ok(!p.allowed('cfv_m4a1','imperial'));
assert.ok(!p.allowed('cfv_deagle','aurora'));
assert.ok(!p.choose('cfv_m4a1','thunder',5));
assert.ok(p.choose('cfv_m4a1','thunder',6));
assert.ok(!p.choose('cfv_m4a1','thunder',7));
const unique=new Set();
for(let i=0;i<18;i++){
  const r=p.draw('standard',1)[0];
  if(i%2&&unique.size<7)assert.ok(r.isNew);
  unique.add(r.c.key);
}
assert.equal(cards.filter(c=>c.tier===6&&p.owned(c)).length,9);
const ak=catalog['ak.eclipse.6'];
assert.ok(p.entry(ak).cores>=5);
for(let i=0;i<5;i++)assert.ok(p.awaken(ak));
assert.equal(p.awaken(ak),false);
assert.ok(p.draw('standard',1)[0].universal);
assert.ok(p.awaken(catalog[wish]));
assert.equal(combat(catalog[wish],1).mag,50);
assert.equal(combat(ak,4).recoil,23);
p.importSave(old());rng=.99;
for(let n=1;n<=10;n++){
  const e=p.kill('ak',n===1,n===1,n);
  assert.equal(e.stage,stage(n));
  assert.equal(e.changed,[3,5,8,10].includes(n));
}
assert.equal(p.xp('ak'),1450);
assert.equal(p.entry(catalog['ak.classic.1']).combat,1450-goal(0));
assert.equal(p.vault.coins,610);
p.death();assert.equal(p.stage(),0);
p.begin();p.shot('barrett');p.shot('ak');p.kill('ak',false,false,1);
const rewards=p.finish(true,'cfv_m4a1');
assert.deepEqual(rewards.map(r=>r.bonus),[477,23]);
assert.equal(rewards.cash,715);
assert.deepEqual(p.finish(true,'ak'),[]);
assert.equal(p.kill('ak',true,true,1),null);
p.begin();assert.equal(p.finish(false,'barrett')[0].earned,200);
p.begin();const squadWin=p.finish(true,'ak',false);assert.equal(squadWin.cash,500);assert.equal(squadWin.mvp,false);
p.setFX(0);assert.equal(createProgress(storage).fx,0);
const saved=p.exportSave();
for(const bad of ['{','{}',old({ak:20001}),old({ak:-1}),old({ak:1.3}),old({},{'ak/eclipse':5}),
 ...[{pity:[10,1,1]},{coins:-2},{free:301},{looks:{'ak/eclipse':7}},{history:['bad']},{owned:{}}].map(props=>JSON.stringify({...snapshot(),...props}))]){
  assert.throws(()=>p.importSave(bad));assert.equal(saved,p.exportSave());
}
const offline=createProgress({getItem(){throw Error()},setItem(){throw Error()}});
offline.kill('barrett',false,false,1);
assert.equal(offline.saved,false);
assert.equal(JSON.parse(offline.exportSave()).xp.barrett,100);
console.log('PASS 34 cards, costs, shared and independent pity, wish, duplicate protection, cores, settlement and save migration');

// Same series, distinct owned tiers. Both forms of a fully awakened mythic
// must be selectable. XP follows the card equipped in this particular pack.
p.importSave(old({ak:20000,barrett:20000,cfv_m4a1:20000,cfv_deagle:20000}));
assert.equal(p.inventory().length,44);
for(const c of cards)assert.ok(p.ownsForm(c.id,c.skin,c.tier));
assert.equal(collection.length,38);
assert.equal(axeCards.length,4);
assert.ok(axeCards.every(c=>!p.allowed('knife',c.skin)));
assert.ok(p.allowed('knife','stock'));
p.importSave(old({cfv_m4a1:3500}));
assert.deepEqual(p.inventory().filter(c=>c.id==='cfv_m4a1').map(c=>c.lv),[1,2,3,4]);
p.kill('cfv_m4a1',false,false,1,'stock',false,2);
assert.equal(p.entry(catalog['cfv_m4a1.stock.2']).combat,850);
assert.equal(p.entry(catalog['cfv_m4a1.stock.4']).combat,750);
p.importSave(old());
const legends=collection.filter(c=>c.tier===5);
for(const c of axeCards){
  const rolls=[.02,(legends.indexOf(c)+.5)/legends.length];
  const q=createProgress({getItem:()=>p.exportSave(),setItem(){}},()=>rolls.shift());
  assert.equal(q.draw('standard',1)[0].c.key,c.key);
  assert.ok(q.allowed('knife',c.skin));
  assert.equal(q.vault.collections.length,0);
  assert.ok(!q.awaken(c));
  assert.ok(axeCards.every(a=>q.allowed('knife',a.skin)===(c===a)));
  rolls.push(.02,(legends.indexOf(c)+.5)/legends.length);
  assert.ok(q.draw('standard',1)[0].universal);
  assert.equal(q.vault.universal,1);
  const restored=createProgress({getItem:()=>q.exportSave()});
  assert.ok(restored.allowed('knife',c.skin));
  assert.equal(restored.vault.history[0],c.key);
}
console.log('PASS independent loadout forms, per-card combat and four draw-only axe skins');
