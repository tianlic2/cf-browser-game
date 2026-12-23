// No browser or sound device. Inspect the actual SFX scheduling options and
// the energy maxima in the mechanically generated 48 kHz PCM waveforms.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SFX } from '../scripts/audio.js';
import { SAMPLES, weaponSpec } from '../scripts/original_audio_bank.js';
import { FIELD_TIMING } from '../scripts/field_timing.js';
import { WEAPON_TUNING } from '../scripts/weapon_tuning.js';

const guns = {
  ak:         ['ak',   .855,       .152,.514,.701,.385,.089,.181,.082],
  cfv_m4a1:   ['m4',   .96666667,  .148,.525,.722,.405,.074,.151,.068],
  cfv_deagle: ['side', 1.08571429, .180,.516,.725,.353,.057,.102,.060],
  barrett:    ['heavy',1.371429,   .158,.538,.761,.535,.125,.243,.110],
};
function near(actual, expected, what, tolerance=1e-8) {
  assert.ok(Math.abs(actual-expected)<=tolerance,what+' '+actual+' vs '+expected);
}

function pcm(file) {
  const bytes=readFileSync(new URL('../audio/original/'+file,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WAVE');
  assert.equal(bytes.readUInt16LE(20),1);
  assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(bytes.readUInt16LE(34),16);
  const sampleRate=bytes.readUInt32LE(24);
  assert.equal(sampleRate,48000);
  const start=bytes.indexOf('data',36)+8;
  assert.ok(start>=44);
  const length=bytes.readUInt32LE(start-4)/2;
  const sample=i=>bytes.readInt16LE(start+i*2)/32768;
  return {sampleRate,length,sample};
}

// Check the final PCM in the same window for each take. A short crack
// can be just as loud as a heavy report. Check its spectral balance too.
assert.equal(SAMPLES.barrett_fire.length,3);
for (const file of SAMPLES.barrett_fire) {
  const {sampleRate,length,sample}=pcm(file);
  const gain=1-Math.exp(-2*Math.PI*210/sampleRate);
  let lp=0,body=0,attack=0,lead=0,peak=0,tail=0;
  for(let i=0;i<length;i++){
    const x=sample(i),t=i/sampleRate;
    peak=Math.max(peak,Math.abs(x));
    if(t<.002)lead=Math.max(lead,Math.abs(x));
    if(t<.16){
      lp+=gain*(x-lp);
      body+=lp*lp;
      attack+=x*x;
    }
    if(t>=.416&&t<.75)tail+=x*x;
  }
  assert(lead>.04&&peak<.95,file+' onset and peak headroom');
  assert(body/attack>.42&&body/attack<.8,file+' bass and crack balance');
  assert(tail>0&&tail/attack<.16,file+' decay under the action sound');
}

function impulse(file) {
  const {sampleRate,length,sample}=pcm(file);
  let onset=0;
  while(onset<length && Math.abs(sample(onset))<.015) onset++;
  assert.ok(onset/sampleRate<.0002,file+' leading silence');
  // A 3 ms RMS window rejects isolated spikes while preserving individual stops.
  const width=Math.round(.003*sampleRate);
  const power=new Float64Array(length+1);
  for(let i=0; i<length; i++) power[i+1]=power[i]+sample(i)**2;
  return (min=0,max=length/sampleRate)=>{
    let peak=0,index=-1;
    for(let i=width;i<=length;i++){
      const t=(i-width/2)/sampleRate;
      if(t<min || t>max) continue;
      const energy=power[i]-power[i-width];
      if(energy>peak){peak=energy;index=i;}
    }
    assert.ok(peak/width>.001,file+' has no contact in window');
    return (index-width/2)/sampleRate;
  };
}

let take=0;
const calls=[];
const s=Object.assign(Object.create(SFX.prototype),{
  ctx:{currentTime:8.75},enabled:true,maxVoices:64,_voices:0,
  _sample(id,opts){
    assert.equal(opts.rate,1);
    assert.equal(opts.rateJitter,0);
    assert.equal(opts.volJitter,0);
    assert.equal(SAMPLES[id]?.length,2,'two synchronized takes for '+id);
    calls.push({id,file:SAMPLES[id][take],...opts});
    return {dur:.5};
  },
});
const getCalls=()=>calls.splice(0);
for(take=0;take<2;take++)for(const [id,[family,drawDuration,out,seat,rack,select,back,close,impact]] of Object.entries(guns)) {
  const suffix=take?'_b.wav':'.wav';
  const spec=weaponSpec(id);
  assert.deepEqual(FIELD_TIMING[id],{out,seat,rack,select,back,close,impact});
  const duration=WEAPON_TUNING[id]?.stats.reload ?? spec.reloadDuration;
  const side=family==='side';
  const actions=side?['release','seat','open','close']:['release','seat','rack'];
  const peak=actions.map(action=>impulse('arms/'+family+'_'+action+suffix));
  const type=side?'pistol':id==='barrett'?'sniper':'rifle';
  for(const speed of [.72,1,1.32]){
    const selectDur=drawDuration/speed, dur=duration/speed;
    s.deploy(type,{weaponId:id,selectDur});
    const draw=getCalls();
    assert.equal(draw.length,1,id+' deploy once');
    assert.equal(draw[0].file,'arms/'+family+'_rack'+suffix);
    const selectPeak=impulse(draw[0].file);
    near(selectPeak(back-.018,back+.018),back,id+' draw rear stop',.002);
    near(selectPeak(),close,id+' draw closure',.001);
    assert.equal(draw[0].schedule,'deploy');
    near(draw[0].delay,selectDur*select,id+' draw');
    s.reload({id,dur});
    const events=getCalls();
    assert.deepEqual(events.map(e=>e.file),actions.map(a=>'arms/'+family+'_'+a+suffix));
    assert.ok(events.every(e=>e.emittedAt===8.75&&e.schedule==='reload'));
    near(events[0].delay,dur*out,id+' release');
    near(events[1].delay,dur*seat-impact,id+' seat lead');
    near(events[1].delay+peak[1](),dur*seat,id+' actual magazine stop',.001);
    near(events[2].delay,dur*rack,id+' rack');
    const pullPeak=side?peak[2]():peak[2](back-.018,back+.018);
    near(pullPeak,back,id+' rear stop',.002);
    const closeAt=side?events[3].delay+peak[3]():events[2].delay+peak[2]();
    near(closeAt,dur*rack+close,id+' physical closure',.001);
    if(spec&&speed===1){
      near(spec.selectEvents[0].time,draw[0].delay,id+' nominal draw');
      assert.equal(spec.reloadEvents.length,events.length);
      spec.reloadEvents.forEach((e,i)=>near(e.time,events[i].delay,id+' nominal '+e.audio));
    }
    if(speed===1)console.log(id,'draw / release / seat sound / seat impact / rack / closure (s)',
      [draw[0].delay,events[0].delay,events[1].delay,events[1].delay+peak[1](),events[2].delay,closeAt]
      .map(t=>t.toFixed(4)).join(' / '));
  }
  if(!spec){
    const override=id==='ak'?'akSelectAt':'selectBoltAt';
    for(const delay of [0,.233]){
      s.deploy(type,{weaponId:id,selectDur:2.5,[override]:delay});
      const events=getCalls();
      assert.equal(events.length,1);
      assert.equal(events[0].delay,delay,id+' explicit draw cue');
    }
  }
}
s.bolt('barrett',{delay:.407});
const [bolt]=getCalls();
assert.equal(bolt.delay,.407);
assert.equal(bolt.id,'barrett_bolt');
assert.equal(bolt.vol,.68);
const cancelled=[];
s._scheduled=new Set(['reload','bolt','deploy'].map(method=>({
  method, at:s.ctx.currentTime+.003,
  cancelPending(){cancelled.push(method);},
  stop(){throw Error('future '+method+' must never start');},
})));
s.cancelReload();
s.cancelBolt();
s.cancelPendingDeploy();
assert.deepEqual(cancelled,['reload','bolt','deploy']);
console.log('PASS four weapons, two takes, three speeds, measured PCM contacts and cancellation');
