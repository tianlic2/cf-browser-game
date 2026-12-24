import fs from 'node:fs';
import assert from 'node:assert/strict';

function wav(path){
  const b=fs.readFileSync(path);
  assert.equal(b.toString('ascii',0,4),'RIFF');
  assert.equal(b.toString('ascii',8,12),'WAVE');
  let at=12,rate=0,channels=0,bits=0,data=null;
  while(at+8<=b.length){
    const id=b.toString('ascii',at,at+4),size=b.readUInt32LE(at+4),start=at+8;
    if(id==='fmt '){channels=b.readUInt16LE(start+2);rate=b.readUInt32LE(start+4);bits=b.readUInt16LE(start+14);}
    if(id==='data'){data=b.subarray(start,start+size);break;}
    at=start+size+(size&1);
  }
  assert(data,'missing data chunk');
  const samples=[];for(let i=0;i<data.length;i+=2)samples.push(data.readInt16LE(i));
  return {rate,channels,bits,samples};
}

const manifest=JSON.parse(fs.readFileSync(new URL('../audio/original/manifest.json',import.meta.url)));
const takes=[];
for(const key of ['zoom','unzoom']){
  const clip=wav(new URL('../audio/original/interface/'+key+'.wav',import.meta.url));
  const entry=manifest['interface/'+key+'.wav'];
  assert.equal(clip.rate,48000);assert.equal(clip.channels,1);assert.equal(clip.bits,16);
  assert.equal(entry.recipe,'optic');
  assert(entry.sound.reels.includes('ocular'));
  assert.equal(entry.slots,key==='zoom'?4:2);
  assert.equal(clip.samples.length,12000*entry.slots);
  for(let i=0;i<entry.slots;i++){
    const take=clip.samples.slice(i*12000,i*12000+12000);
    const peak=Math.max(...take.map(Math.abs))/32768;
    assert(peak>.26&&peak<.75);
    assert(take.slice(0,192).every(x=>!x)&&take.slice(-700).every(x=>!x));
    if(key==='zoom'&&i>1)assert(take.slice(9120).every(x=>!x),'ring tail cropped');
    for(const previous of takes){
      const delta=take.reduce((a,v,j)=>a+(v-previous[j])**2,0);
      assert(delta>take.reduce((a,v)=>a+v*v,0)*.35,'duplicate optic gesture');
    }
    takes.push(take);
  }
}
import {SFX} from '../scripts/audio.js';
const s=Object.create(SFX.prototype),events=[];
s.ready=()=>true;
s.cancelScheduled=lane=>assert.equal(lane,'optic');
s._playMapped=(method,o)=>events.push(o);
for(let i=0;i<2;i++){
  s.scopeIn('barrett',1);s.scopeIn('barrett',2);s.scopeOut('barrett');
}
assert.deepEqual(events.map(e=>e.offset),[0,.5,0,.25,.75,.25]);
assert.deepEqual(events.map(e=>e.id),Array(2).fill(['sw_scope_in','sw_scope_in','sw_scope_out']).flat());
for(const e of events)assert(e.window*e.rate<=.235&&e.schedule==='optic'&&e.rateJitter===0);
s.muted=true;s.scopeOut('barrett');assert.equal(events.length,6);
console.log('PASS scope handling, six physical takes, isolated offsets, motion cancellation and mute');
