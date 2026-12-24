import assert from "node:assert/strict";
import { SFX } from '../scripts/audio.js';
import { readFileSync } from "node:fs";
const main = readFileSync(new URL("../scripts/main.js", import.meta.url), "utf8");

const sfx = Object.create(SFX.prototype);
sfx.ready = () => true;
sfx.cancelled = [];
sfx.cancelScheduled = (...args) => sfx.cancelled.push(args);
sfx.played = [];
sfx._playMapped = (method, options) => sfx.played.push({ method, options });
sfx._killSynth = () => { throw new Error("sample path should be selected in this test"); };

sfx.kill(false, false);
sfx.kill(false, true);
sfx.kill(true, true);

assert.equal(sfx.played.length, 3, "every kill must start its own confirmation sound");
assert.deepEqual(sfx.played.map(({ options }) => options.id), [
  "kill_confirm", "kill_confirm", "kill_confirm",
]);
assert.deepEqual(sfx.played.map(({ options }) => options.kind), [
  "normal", "streak", "head",
]);
assert.ok(sfx.played.every(({ method, options }) =>
  method === "kill" && !options.schedule),
"kill confirmations must not enter a cancellable schedule");
assert.deepEqual(sfx.cancelled, [], "new kills must not cancel an earlier confirmation");

const voiceGate = Object.create(SFX.prototype);
voiceGate.maxVoices = 64;
voiceGate._voices = 64;
voiceGate._note = (_method, _options, reason) => { voiceGate.reason = reason; };
voiceGate._sample = () => ({ dur: 1 });
let fallbackCount = 0;
assert.equal(voiceGate._playMapped("impact", { id: "impact" }, () => fallbackCount++), false,
  "ordinary effects still respect the global voice safety cap");
assert.equal(voiceGate.reason, "capped");
assert.equal(voiceGate._playMapped("kill", { id: "kill_confirm" }, () => fallbackCount++), true,
  "kill confirmation gets priority voices after ordinary polyphony is full");
voiceGate._voices = 80;
assert.equal(voiceGate._playMapped("kill", { id: "kill_confirm" }, () => fallbackCount++), false,
  "the dedicated kill reserve remains bounded");
assert.equal(voiceGate.reason, "capped");
assert.equal(fallbackCount, 0);

const onKill = main.slice(main.indexOf("function onKill("), main.indexOf("function refillEnemies()"));
assert.match(onKill, /sfx\.kill\(!!headshot, streakCount >= 2 && streakCount <= 8\);/,
  "onKill must request a confirmation for every kill, including non-streak kills");
const beginDeath = main.slice(main.indexOf("function beginDeath("), main.indexOf("function cancelDeath()"));
assert.doesNotMatch(beginDeath, /sfx\.cancelStreak\(/,
  "being killed must not cancel an already playing kill or streak sound");
assert.match(beginDeath, /streakCount = 0;[\s\S]*lastKillAt = -Infinity;/,
  "death must still reset the streak state");

console.log("kill audio: 64 normal voices + 16 reserved kill voices; confirmations remain independent");

// Check the actual 48 kHz mono samples. A lower, slowed copy once
// overtook the resonant strike in the second half of higher streaks.
let lastPeak=0;
for(let count=2;count<=8;count++){
  const wav=readFileSync(new URL('../audio/original/radio/'+count+'.wav',import.meta.url));
  assert.equal(wav.readUInt32LE(24),48000);
  assert.equal(wav.readUInt16LE(22),1);
  const start=wav.indexOf('data')+8+48000; // 500 ms into 16-bit PCM
  let peak=0,max=0;
  for(let hz=300;hz<=2500;hz+=5){
    const coeff=2*Math.cos(2*Math.PI*hz/48000);
    let x=0,y=0;
    for(let i=start;i<start+19200;i+=2){
      const z=coeff*x-y+wav.readInt16LE(i);
      y=x;x=z;
    }
    const energy=x*x+y*y-coeff*x*y;
    if(energy>max){peak=hz;max=energy;}
  }
  assert.ok(peak>lastPeak,'streak tail should rise at tier '+count);
  lastPeak=peak;
}
