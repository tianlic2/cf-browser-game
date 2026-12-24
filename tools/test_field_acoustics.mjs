import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fieldAcoustics, roomResponse } from '../scripts/field_acoustics.js';
import { indexStaticBrushes } from '../scripts/brush_collision.js?v=ruins-1';
import { buildWalkSurfaces } from '../scripts/goldsrc_surface.js';
import { SFX } from '../scripts/audio.js';
import { SAMPLES } from '../scripts/original_audio_bank.js';

const wall={x:1.55,z:0,hx:.018,hz:2,y0:0,h:2.4};
const ceiling={x:-7,z:-7,hx:3,hz:3,y0:4,h:4.5};
const boxes=[wall,ceiling];
indexStaticBrushes(boxes,{hw:20,hl:20});
const field=fieldAcoustics({source:'ruins'},boxes);
const ear={x:5,y:1.6,z:0};
assert.equal(field.blocked(ear,-3,1.5,0,8),true);
assert.equal(field.blocked(ear,1.54,1.5,0,3.46),false,'impact on the near face');
assert.equal(field.blocked(ear,-3,1.5,6,10),false,'opening');
assert.equal(field.blocked(ear,0,4,0,5.55),false,'clear above wall');
const thin=field.cover(ear,-3,1.5,0,8);
wall.hx=.45;
const dense=field.cover(ear,-3,1.5,0,8);
assert(thin>0&&thin<dense&&dense===1,'thin partition vs thick masonry');
assert.equal(field.cover(ear,4,1.5,0,1),0);
wall.hx=.018;
const taps=field.reflections(ear);
assert.equal(taps.length,1);
assert.equal(taps[0].x,-1);
assert(Math.abs(taps[0].delay-2*(5-1.568)/343)<1e-6);
assert.deepEqual(field.reflections({...ear,y:3}),[]);
wall.active=false;
assert.deepEqual(field.reflections(ear),[]);
assert.equal(field.blocked(ear,-3,1.5,0,8),false);
wall.active=true;
const covered={x:-7,z:-7,y:1.6};
assert.equal(field.room(covered),.76);
assert.equal(field.room(ear),0);
assert.equal(field.room({...ear,y:-14}),1);
assert.equal(fieldAcoustics({source:'quarter'},boxes).room({...ear,y:-14}),0);
assert.equal(field.blocked(covered,-7,6,-7,4.4),true,'different storeys');
const wedge={...wall,x:0,hx:2,planes:[[1,0,1,0]]};
const sloped=fieldAcoustics({},[wedge]);
assert(!sloped.blocked({x:3,y:1,z:1.8},-.1,1,1.8,3.1));
assert(sloped.blocked({x:3,y:1,z:-1.8},-.1,1,-1.8,3.1));

const floors=buildWalkSurfaces([0,-1,0, 2,-1,0, 0,-1,2, 0,2,0, 2,3,0, 0,2,2],['metal','wood']);
assert.deepEqual(floors.surfacesAt(.5,.5),[-1,2.25]);
assert.equal(floors.footMaterialAt(.5,-1,.5),'metal');
assert.equal(floors.footMaterialAt(.5,2.25,.5),'wood');
assert.equal(floors.footMaterialAt(.5,0,.5),'stone');
assert.equal(floors.footMaterialAt(1.99,2.99,1.99),'stone','outside both triangles');
for(const sampleRate of [44100,48000]){
  const response=roomResponse({sampleRate,createBuffer(count,n){
    const data=Array.from({length:count},()=>new Float32Array(n));
    return {getChannelData:i=>data[i]};
  }});
  const l=response.getChannelData(0),r=response.getChannelData(1);
  assert(Math.abs(l.findIndex(v=>v!==0)/sampleRate-.012)<.0001);
  assert(Math.abs(r.findIndex(v=>v!==0)/sampleRate-.016)<.0001);
  for(const arr of [l,r]){
    assert(Math.abs(arr.reduce((a,x)=>a+x*x,0)-1)<1e-5);
    assert(arr.slice(-1000).every(v=>Math.abs(v)<.001));
  }
}

const events=[];
const s=Object.assign(Object.create(SFX.prototype),{
  enabled:true,_lpos:ear,ctx:{currentTime:0},maxVoices:64,_voices:0,
  _sample:(id,o)=>{events.push({id,...o});return {dur:.2}}
});
s.setField({source:'ruins'},boxes);
s.footstep(-3,.14,0,'wood',3);
s.enemyShoot(-3,1.6,0,'ak');
wall.active=false;
s.footstep(-3,.14,0,'wood',3);
s.enemyShoot(-3,1.6,0,'ak');
for(const i of [0,1]){
  const quiet=events[i],clear=events[i+2];
  assert(clear.hrtf && clear.delay>0 && clear.delay===quiet.delay);
  assert(clear.vol>quiet.vol*1.8 && quiet.lowpass<clear.lowpass*.2);
}
assert.equal(events[0].id,'step_wood');
s.enemyDeath(3,-4,false,-15.6);
assert.equal(events.at(-1).y,-15.4);
assert(events.at(-1).delay>.265);
events.length=0;
s.footstep(50,0,0);
assert.equal(events.length,0);
s.footstep();s.footstep();
assert.equal(events[0].pan,-events[1].pan);
s.land(.8,'water');
assert.equal(events.at(-1).id,'step_water');
for(const surface of ['metal','wood','stone']){
  events.length=0;
  s.impact({x:3,y:.7,z:2},surface);
  assert.equal(events[0].id,surface==='stone'?'impact_wall':'impact_'+surface);
}

// A round may stop at cover without passing the listener. No flyby required.
for(const kind of ['stone','wood','metal']){
  events.length=0;
  const point={x:3,y:1.6,z:0};
  s.impact(point,kind,null,true);
  assert.equal(events.length,1,'one close strike without a second ricochet');
  const [hit]=events;
  assert.equal(hit.id,kind==='stone'?'impact_wall':'impact_'+kind);
  assert(hit.hrtf && hit.incoming && hit.schedule==='contact');
  assert.deepEqual([hit.x,hit.y,hit.z],[3,1.6,0]);
  assert.equal(hit.delay,2/343);
  s.impact(point,kind);
  const own=events[1];
  assert(!own.incoming && !own.hrtf && own.vol===.75 && own.vol<hit.vol);
}
events.length=0;
s._lpos={x:2,y:1.6,z:0};
wall.active=true;
s.impact({x:1.1,y:1.6,z:0},'stone',null,true);
s.impact({x:1.57,y:1.6,z:0},'stone',null,true);
assert(events[0].vol<events[1].vol*.4 && events[0].lowpass<2000);
s._lpos=ear;wall.active=false;
s.impact({x:25,y:1.6,z:0},'stone',null,true);
assert(!events[2].incoming && !events[2].hrtf);
s._voices=55;
s.impact({x:25,y:1.6,z:0},'stone',null,true);
assert.equal(events.length,3,'leave capacity for nearby hits');
s.impact({x:4,y:1.6,z:0},'stone',null,true);
assert.equal(events.length,4);
assert(events[3].incoming && !events[3].hrtf);
s._voices=0;

events.length=0;
s.enemyReload('ak','release',-2,1,0);
s.enemyReload('ak','seat',-2,1,0);
s.enemyReload('ak','stow',-2,1,0);
s.enemyReload('ak','seat',25,1,0);
assert.deepEqual(events.map(e=>e.id),['cf_ak_out','cf_ak_in','sling']);
wall.active=true;
s.enemyReload('ak','release',-2,1,0);
assert(events[3].vol<events[0].vol*.3&&events[3].lowpass<1200);
s.weaponLand('cfv_deagle',5,0,1,'wood');
s.weaponLand('ak',5,0,1,'stone');
assert.deepEqual(events.slice(-2).map(e=>e.id),['pistol_land','rifle_land']);
assert(events.at(-2).lowpass<events.at(-1).lowpass);
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const {takes}=json('./field_recordings.json');
const manifest=json('../audio/original/manifest.json');
const masters=json('./sound_sources.json');
const reels=new Set();
assert.equal(Object.values(manifest).filter(m=>m.sound).length,170);
assert.deepEqual(Object.keys(manifest).filter(k=>manifest[k].sound?.reels.includes('strike')).sort(),[
  'impacts/flesh_1.wav','impacts/flesh_2.wav','impacts/flesh_3.wav',
  'interface/hit.wav','interface/marker.wav','interface/marker_b.wav'
]);
for(const [name,m] of Object.entries(manifest)){
  if(!m.sound){
    assert(name.startsWith('radio/')||name==='interface/heist_menu.mp3'||
      (/^arms[/](aegis|dragon|ravine|ravine_b|scales|tempest)[.]wav$/.test(name) && m.recipe && m.sha256.length===64));
    continue;
  }
  assert(m.sound.reels.length>0);
  for(const key of m.sound.reels){
    assert(masters[key].source==='OpenAI Sound'&&/^[a-f0-9]{64}$/.test(masters[key].sha256));
    reels.add(key);
  }
}
assert.deepEqual(reels,new Set(Object.keys(masters)));
const used=new Set();
for(const file of Object.values(SAMPLES).flat()){
  const meta=manifest[file];
  if(meta.recipe!=='field_mix')continue;
  assert(meta.takes.length>0,file);
  for(const key of meta.takes){
    const src=takes[key];
    assert(src.author&&src.source&&src.download&&/^[a-f0-9]{64}$/.test(src.sha256),key);
    used.add(key);
  }
}
assert.deepEqual(used,new Set(Object.keys(takes)));
console.log('PASS room, walls, floor height, shot/step attenuation, impacts and',used.size,'traceable inputs');
