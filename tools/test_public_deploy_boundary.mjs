// Validate the public tree itself, including dormant assets that were never requested.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {SAMPLES,FIELD_LOOPS} from '../scripts/original_audio_bank.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const raw=path=>readFileSync(join(root,path));
const source=path=>raw(path).toString();
const main=source('scripts/main.js');
assert.match(main,/const PUBLIC_DEPLOY = true;/);
assert.match(main,/const PRIMARY_IDS = PUBLIC_DEPLOY\s*\? \["ak", "cfv_m4a1", "barrett"\]/);
const release=JSON.parse(source('public-release.json'));
assert.equal(release.edition,'field-studio');
assert.deepEqual(release.retainedMaps,['ruins','canal','quarter']);
assert.deepEqual(release.modes,['tdm','demolition']);
assert.match(main,/let MAP_ID\s*=\s*['"]ruins['"]/);
assert.match(main,/await import\('\.\/old_quarter\.js'\)/);
assert.ok(!source('tools/field_files.txt').split('\n').some(p=>/\.bsp$|assets\/classic\/blacktown\//i.test(p)));
assert.match(main,/buildRuinsMap\(/);
assert.doesNotMatch(source('index.html'),/\bid\s*=\s*['"](?:modeSelect|mapSelect|opsInvite)['"]/);
assert.doesNotMatch(main,/['"]\.\/(?:classic_map|blacktown_map|lingyin_map|zone13_map|bio_mode|browse_camera|browse_character|multiplayer)\.js/);
assert.match(main,/createOriginalView\(id\)/);
const media=JSON.parse(source('tools/field_media.json'));
const bank=JSON.parse(source('audio/original/manifest.json'));
let sounds=0,cards=0;
for(const [path,hash] of Object.entries(media)){
  assert.equal(createHash('sha256').update(raw(path)).digest('hex'),hash,path);
  assert.match(path,/^(?:assets\/(?:ui\/(?:room-[\w-]+\.svg|field\/)|hud\/Field(?:Mono|Nine)\.woff|impact-marks\/|edition-cards\/|classic\/CREDITS\.md$|lingyin\/|transport-materials\/sky\/[np][xyz]\.webp$|map-posters\/ruins\.jpg$)|audio\/original\/)/,path);
  assert.doesNotMatch(path,/\/(?:view-hands|fox(?:-uniform)?|local|bio)\/|\/ops-(?:transport|lingyin|blacktown)\./);
  if(/\.(?:mp3|wav)$/.test(path)){
    assert.equal(bank[path.slice('audio/original/'.length)]?.sha256,hash,path);
    sounds++;
  }
  if(path.startsWith('assets/edition-cards/'))cards++;
}
const cues=new Set(Object.values(SAMPLES).flat());
assert.equal(cues.size,175);
for(const {file} of Object.values(FIELD_LOOPS))cues.add(file);
assert.equal(cues.size,181);
assert.deepEqual(cues,new Set(Object.keys(bank)));
const feedback = ['interface/confirm.wav','interface/confirm_b.wav','interface/precision.wav'];
for(let n=2;n<=8;n++) {
  const file='radio/'+n+'.wav';
  assert.deepEqual(SAMPLES['cf_streak_'+n],[file]);
  feedback.push(file);
}
for(const file of feedback) {
  const clip=bank[file];
  assert.equal(clip.recipe,'impact_feedback');
  assert.deepEqual(clip.sound.reels,['shard']);
  const tier = file.startsWith('radio/') ? Number(file[6]) : 0;
  const expected = tier ? 1.05 + .07*(tier-2) : file.endsWith('precision.wav') ? .54 : .96;
  assert.ok(Math.abs(clip.duration-expected)<1/48000,file+' duration');
  // Verify the added sustain is audible PCM, not silence padding.
  const wave=raw('audio/original/'+file);
  const end=Math.round(48000*(expected-.16));
  let power=0;
  for(let i=end-4800;i<end;i++)power+=(wave.readInt16LE(44+2*i)/32768)**2;
  assert.ok(Math.sqrt(power/4800)>.002,file+' missing decay');
  assert.equal(clip.bytes,44+Math.round(clip.duration*48000)*2);
}
assert.equal(new Set(feedback.map(file=>bank[file].sha256)).size,feedback.length);
for(const file of cues)assert.ok(Object.hasOwn(bank,file),'Missing audio cue '+file);
assert.equal(Object.keys(bank).length,sounds);
assert.equal(cards,13);
for(const path of ['assets/lingyin/palace-polychrome.webp','assets/lingyin/palace-bronze.webp','assets/lingyin/palace-procession.webp',
    'assets/map-posters/ruins.jpg','assets/lingyin/palace-landscape.webp','assets/lingyin/palace-dragons.webp',
    ...['nx','ny','nz','px','py','pz'].map(face=>'assets/transport-materials/sky/'+face+'.webp')]){
  assert.ok(Object.hasOwn(media,path),'Missing ruins asset '+path);
}
function visit(dir=''){
  for(const ent of readdirSync(join(root,dir),{withFileTypes:true})){
    const path=dir+ent.name;
    if(['node_modules','artifacts','.git','__pycache__','.venv','.DS_Store','dist'].includes(ent.name))continue;
    if(ent.isDirectory()){visit(path+'/');continue}
    if(/^(?:models|assets|audio)\//.test(path)||/\.(?:glb|gltf|fbx|obj|smd|wav|ogg|m4a|mp3|jpg|png|webp|svg|woff2?|ttf|mp4|webm)$/i.test(path)){
      assert.ok(Object.hasOwn(media,path),'Unexpected media '+path);
    }
  }
}
visit();
for(const mod of ['field_gloves','field_hands','original_armory','original_grain','original_forging','sentinel_uniform','enemy_model','fox_soldier','npc_gait','original_audio_bank']){
  assert.doesNotMatch(source('scripts/'+mod+'.js'),/\b(?:FBXLoader|GLTFLoader|TextureLoader|AudioLoader|fetch)\s*\(|assets\/(?:local|classic|bio)\//,mod);
}
console.log('PASS',Object.keys(media).length,'media and records,',sounds,'original cues,',cards,'cards. Palace and Canal team deathmatch, Black Town demolition.');
