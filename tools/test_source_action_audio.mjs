import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SAMPLES, eventKey, weaponSpec } from "../scripts/original_audio_bank.js";
import { FIELD_TIMING, reloadCueTimes } from "../scripts/field_timing.js";
import { SFX } from "../scripts/audio.js";

const source = readFileSync(new URL("../scripts/audio.js", import.meta.url), "utf8");

for (const removed of [
  "_reloadSynth", "_boltSynth", "_holsterSynth", "_deploySynth",
  "_knifeHolsterSynth", "_knifeDeploySynth", "_meleeSynth", "_clink",
]) {
  assert.doesNotMatch(source, new RegExp(`\\b${removed}\\b`),
    `${removed} must not remain as an action-audio fallback`);
}
for (const removedSlot of [
  "reload_1:", "reload_2:", "reload_3:",
  "sw_deploy:", "sw_holster:", "sw_deploy_pistol:", "sw_holster_pistol:",
  "sw_deploy_knife:", "sw_holster_knife:", "knife_swing:",
  "cf_deagle_out:", "cf_deagle_in:", "cf_deagle_deploy:",
]) {
  assert.ok(!source.includes(removedSlot), `${removedSlot} must not be preloaded or selected`);
}

const sfx = Object.create(SFX.prototype);
sfx.ready = () => true;
sfx.maxVoices = 64;
sfx._voices = 0;
sfx.ctx = { currentTime: 10 };
sfx.samples = [];
sfx.notes = [];
sfx._sample = (id, options) => {
  sfx.samples.push({ id, ...options });
  return false;
};
sfx._note = (method, options, reason) => sfx.notes.push({ method, options, reason });
sfx._click = () => { throw new Error("reload must not synthesize a replacement click"); };
sfx._shootSynth = () => {};
sfx.shellPing = () => {};

sfx.holster("rifle");
assert.equal(sfx.samples.length, 0, "holstering is silent without an authored source event");
assert.equal(sfx.notes.at(-1).reason, "silent");

sfx.deploy("rifle", { weaponId: "ak" });
assert.deepEqual(sfx.samples.splice(0).map(({ id }) => id), ["cf_ak_bolt"],
  "AK deploy uses its dedicated charging-handle cue");
assert.equal(sfx.notes.at(-1).reason, "missing");

sfx.deploy("rifle", { weaponId: "ak", selectDur: .855, akSelectAt: .855*FIELD_TIMING.ak.select });
const akSelect = sfx.samples.splice(0);
assert.deepEqual(akSelect.map(({ id }) => id), ["cf_ak_bolt"]);
assert.equal(akSelect[0].delay, .855*.385, "AK select sound follows the authored animation event");
assert.equal(akSelect[0].rate, 1, "AK select sound keeps its original pitch");
assert.equal(akSelect[0].rateJitter, 0, "AK select sound has no pitch randomization");
assert.equal(akSelect[0].volJitter, 0, "AK select sound has no volume randomization");
assert.equal(akSelect[0].wet,.2);
for(const id of ["cfv_m4a1","cfv_deagle"]){
  const spec=weaponSpec(id);
  const family=id==="cfv_m4a1" ? "m4" : "side";
  sfx.deploy(spec.type,{weaponId:id});
  const [draw]=sfx.samples.splice(0);
  assert.equal(draw.schedule,"deploy");
  assert.equal(draw.delay,spec.selectEvents[0].time);
  assert.deepEqual(SAMPLES[draw.id],["arms/"+family+"_rack.wav","arms/"+family+"_rack_b.wav"]);
  sfx.shoot(spec.type,id);
  const [report]=sfx.samples.splice(0);
  assert.equal(report.sample,eventKey(spec,spec.fireSound));
  assert.equal(report.rate,1);
  assert.equal(report.wet,0);
  assert.equal(SAMPLES[report.sample].length,family==="side"?5:3);
  sfx.reload({id,dur:2.20});
  const actions=sfx.samples.splice(0);
  const sequence=family==="m4" ? ["release","seat","rack"] : ["release","seat","open","close"];
  assert.deepEqual(actions.map(a=>SAMPLES[a.id][0]),sequence.map(a=>"arms/"+family+"_"+a+".wav"));
  assert.deepEqual(actions.map(a=>a.delay),reloadCueTimes(id,2.20));
  assert.ok(actions.every(a=>a.schedule==="reload"&&a.wet===0&&a.rate===1&&a.rateJitter===0&&a.volJitter===0));
}
sfx.reload({id:"ak",dur:2});
assert.deepEqual(sfx.samples.splice(0).map(a=>a.id),["cf_ak_out","cf_ak_in","cf_ak_bolt"]);
sfx.reload({id:"barrett",dur:3});
assert.deepEqual(sfx.samples.splice(0).map(a=>a.id),["barrett_clipout","barrett_clipin","barrett_bolt"]);
sfx.deploy("melee",{weaponId:"knife",axeSelectAt:.01});
assert.deepEqual(sfx.samples.splice(0).map(a=>a.id),["axe_festa_put_up"]);

const cancelled = [];
sfx.ctx = { currentTime: 10 };
sfx._scheduled = new Set([
  { method: "deploy", at: 10.8, cancelPending: () => cancelled.push("future-deploy") },
  { method: "deploy", at: 9.9, cancelPending: () => cancelled.push("started-deploy") },
  { method: "bolt", at: 10.8, cancelPending: () => cancelled.push("shot-bolt") },
]);
sfx.cancelPendingDeploy();
assert.deepEqual(cancelled, ["future-deploy"],
  "switching cancels only an unreached deploy event, while started audio and post-shot bolts remain");

sfx.melee("heavy");
assert.deepEqual(sfx.samples.splice(0).map(({ id }) => id), ["axe_festa_attack_3"],
  "the axe keeps its authored heavy-attack event");
assert.equal(sfx.notes.at(-1).reason, "missing",
  "a missing authored melee sample stays silent instead of synthesizing a whoosh");

sfx.bolt("barrett", { delay: .5 });
assert.deepEqual(sfx.samples.splice(0).map(({ id }) => id), ["barrett_bolt"],
  "the heavy rifle uses its own bolt");
assert.equal(sfx.notes.at(-1).reason, "missing",
  "a missing bolt sample stays silent instead of creating oscillator scratches");

sfx._sample=(id)=>{sfx.samples.push(id);return {dur:.2}};
sfx.throwGrenade();
assert.deepEqual(sfx.samples.splice(0),["grenade_release"]);
sfx.holster('rifle',.14);
assert.deepEqual(sfx.samples.splice(0),["sling"]);

console.log("weapon action audio passes with the original public bank");
