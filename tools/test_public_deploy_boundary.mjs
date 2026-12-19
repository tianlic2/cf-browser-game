// Validate the public tree itself, including dormant assets that were never requested.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const raw=path=>readFileSync(join(root,path));
const source=path=>raw(path).toString();
const main=source('scripts/main.js');
assert.match(main,/const PUBLIC_DEPLOY = true;/);
assert.match(main,/const PRIMARY_IDS = PUBLIC_DEPLOY\s*\? \["ak", "cfv_m4a1", "barrett"\]/);
assert.match(main,/\.\.\.\(!PUBLIC_DEPLOY \? \{\s*bio:/);
assert.match(main,/button\.hidden = !MAP_META\[button\.dataset\.map\]/);
assert.match(main,/createOriginalView\(id\)/);
const media=JSON.parse(source('tools/field_media.json'));
const bank=JSON.parse(source('audio/original/manifest.json'));
let sounds=0,cards=0;
for(const [path,hash] of Object.entries(media)){
  assert.equal(createHash('sha256').update(raw(path)).digest('hex'),hash,path);
  assert.match(path,/^(?:assets\/(?:ui\/(?:room-[\w-]+\.svg|field\/)|hud\/Field(?:Mono|Nine)\.woff|impact-marks\/|edition-cards\/|classic\/(?:CREDITS.md|transport\/|blacktown\/)|lingyin\/|transport-materials\/|map-posters\/)|audio\/original\/)/,path);
  assert.doesNotMatch(path,/\/(?:view-hands|fox(?:-uniform)?|local|bio)\//);
  if(/\.(?:mp3|wav)$/.test(path)){
    assert.equal(bank[path.slice('audio/original/'.length)]?.sha256,hash,path);
    sounds++;
  }
  if(path.startsWith('assets/edition-cards/'))cards++;
}
assert.equal(sounds,101);assert.equal(Object.keys(bank).length,sounds);assert.equal(cards,13);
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
console.log('PASS',Object.keys(media).length,'media and records,',sounds,'original cues,',cards,'cards. Map and engine exceptions are retained.');
