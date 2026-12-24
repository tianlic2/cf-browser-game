// Public-only bank. Paths below are the only sources decoded by SFX.
// The event keys from the animation catalogue are opaque identifiers, never URLs.
import { CF_VANILLA } from './cf_vanilla_catalog.js';

const pair = path => [path+'.wav',path+'_b.wav'];
const wav = path => [path+'.wav'];
const variants = (path, n=3) => Array.from({length:n}, (_, i) => path+'_'+(i+1)+'.wav');
export const eventKey = (spec, event) => spec.id+':'+event;
export const weaponSpec = id => (id==='cfv_m4a1'||id==='cfv_deagle')
  ? CF_VANILLA.find(spec => spec.id===id) : null;

// Decode the long beds only when the listener enters their neighbourhood.
export const FIELD_LOOPS = {
  rain:{file:'space/rain.mp3',seconds:17},
  ripples:{file:'space/ripples.mp3',seconds:11},
  canopy:{file:'space/canopy.mp3',seconds:27},
  district:{file:'space/district.mp3',seconds:25},
  grotto:{file:'space/grotto.mp3',seconds:19},
  vault:{file:'space/vault.mp3',seconds:29},
};

export const SAMPLES = {
  // Guarded banks for twenty mono contacts and nine stereo kill cues.
  details:['arms/details.mp3'],
  signatures:['interface/signatures.mp3'],
  bell:['impacts/bell.mp3'],
  cabinet:['impacts/cabinet.mp3'],
  pottery:['impacts/pottery.mp3'],
  rifle_land:variants('impacts/rifle_land',4),
  pistol_land:variants('impacts/pistol_land'),
  cf_ak_fire:variants('arms/ak_shot'),
  cf_ak_out:pair('arms/ak_release'),
  cf_ak_in:pair('arms/ak_seat'),
  cf_ak_bolt:pair('arms/ak_rack'),
  barrett_fire:variants('arms/heavy_shot'),
  barrett_bolt:pair('arms/heavy_rack'),
  barrett_clipin:pair('arms/heavy_seat'),
  barrett_clipout:pair('arms/heavy_release'),
  axe_festa_attack_1:wav('arms/axe_cut'),
  axe_festa_attack_2:wav('arms/axe_thrust'),
  axe_festa_attack_3:wav('arms/axe_heavy'),
  axe_festa_put_up:wav('arms/axe_draw'),
  cf_grenade_pin:wav('arms/pin'),
  grenade_release:wav('arms/release'),
  grenade_bounce:variants('impacts/bounce'),
  cf_grenade_explode:wav('arms/frag'),
  cf_grenade_flash:wav('arms/flash'),
  cf_grenade_smoke:wav('arms/smoke'),
  fireinthehole:wav('radio/throw'),
  hurt:variants('impacts/strike'),
  pain:['radio/pain.wav','radio/pain_2.wav','radio/pain_3.wav'],
  hit_marker:pair('interface/marker'),
  step:variants('steps/stone',6),
  step_wood:variants('steps/wood',4),
  step_grit:variants('steps/grit',4),
  step_water:variants('steps/water',4),
  step_metal:variants('steps/metal',4),
  lift:variants('steps/lift'),
  sling:variants('steps/sling'),
  impact_wood:variants('impacts/wood'),
  impact_metal:variants('impacts/metal'),
  impact_wall:variants('impacts/wall',6),
  impact_flesh:variants('impacts/flesh'),
  ricochet:variants('impacts/ricochet'),
  brass:variants('impacts/brass',5),
  knife_wall:variants('impacts/blade',2),
  knife_flesh:variants('impacts/slice'),
  bodyfall:variants('impacts/body',2),
  zeus_arc:wav('arms/zeus_arc'),
  dragon:wav('arms/dragon'),
  scales:wav('arms/scales'),
  ravine:pair('arms/ravine'),
  aegis:wav('arms/aegis'),
  tempest:wav('arms/tempest'),
  zeus_strike:wav('impacts/zeus'),
  whiz:variants('impacts/wake',7),
  distant_report:variants('arms/distant_shot',5),
  bullet_crack:variants('impacts/snap'),
  headshot:wav('interface/hit'),
  kill_confirm:pair('interface/confirm'),
  headshot_kill:wav('interface/precision'),
  sw_scope_in:wav('interface/zoom'),
  sw_scope_out:wav('interface/unzoom'),
  sw_dryfire:wav('interface/dry'),
  ui_click:wav('interface/click'),
  ui_switch:wav('interface/switch'),
  ui_open:wav('interface/open'),
  ui_close:wav('interface/close'),
  music:['interface/heist_menu.mp3'],
};
for (let n=2;n<=8;n++) SAMPLES['cf_streak_'+n]=wav('radio/'+n);
for (const [id, family, actions] of [
  ['cfv_m4a1','m4',['release','seat','rack']],
  ['cfv_deagle','side',['release','seat','open','close']],
]) {
  const spec = weaponSpec(id);
  SAMPLES[eventKey(spec,spec.fireSound)] = variants('arms/'+family+'_shot',family==='side' ? 5 : 3);
  for (const event of spec.selectEvents)
    SAMPLES[eventKey(spec,event.audio)] = pair('arms/'+family+'_rack');
  for (const [i, event] of spec.reloadEvents.entries())
    SAMPLES[eventKey(spec,event.audio)] = pair('arms/'+family+'_'+actions[i]);
}
