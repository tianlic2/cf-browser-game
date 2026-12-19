import assert from 'node:assert/strict';
import { MultiplayerClient } from '../scripts/multiplayer.js';
import { publicWeaponId, roomWeaponId } from '../scripts/online_weapon_ids.js';

const cases=[['cfv_m4a1','m4'],['cfv_deagle','deagle'],['ak','ak'],['barrett','barrett']];
class Recorder extends EventTarget {
  static OPEN=1;
  readyState=1;
  sent=[];
  send(raw){ this.sent.push(JSON.parse(raw)); }
  receive(data){ this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)})); }
}
globalThis.WebSocket=Recorder;
globalThis.localStorage={setItem(){}};
const c=new MultiplayerClient();
const connected=c.connect({url:'ws://room.invalid/ws',action:'create',name:'alpha'});
const wire=c.ws;
wire.dispatchEvent(new Event('open'));
assert.equal(wire.sent.shift().version,1);
wire.receive({type:'welcome',id:'a',team:'a'});
await connected;
wire.receive({type:'match-start'});
let time=100,count=0;
for(const [local,id] of cases){
  assert.equal(roomWeaponId(id),id);
  assert.equal(publicWeaponId(local),local);
  const state={weapon:local,pos:[1,2,3],crouching:true};
  c.sendState(state,time);
  c.shoot([0,1,2],[0,0,-1],local,34.7);
  assert.equal(state.weapon,local);
  const [pose,shot]=wire.sent.splice(0);
  assert.equal(pose.weapon,id);
  assert.equal(shot.weapon,id);
  assert.equal(shot.maxDistance,34.7);
  assert.equal(shot.seq,pose.seq+1);
  for(const type of ['snapshot','peer-shot','kill']){
    for(const weapon of new Set([local,id])){
      let received;
      c.addEventListener(type,e=>{ received=e.detail; },{once:true});
      wire.receive({type,weapon,targetDistance:3.5});
      assert.deepEqual(received,{type,weapon:local,targetDistance:3.5});
      count++;
    }
  }
  time+=51;
}
console.log('PASS: '+cases.length+' outbound state/shot pairs, '+count+' inbound weapon events.');
