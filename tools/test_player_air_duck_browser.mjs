import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const publicQA=!!process.env.CF_PUBLIC_ROOT;
const out=fileURLToPath(new URL('../artifacts/player-air-duck',import.meta.url));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'/');let file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(process.argv.includes('--baseline')&&['/scripts/main.js','/scripts/classic_map.js','/scripts/player_jump_motion.js'].includes(u.pathname))file='/private/tmp/cf-edge-public-20261206'+u.pathname;
 if(!['127.0.0.1','tianlic2.github.io'].includes(u.hostname)||(!file.startsWith(root+'/')&&!file.startsWith('/private/tmp/cf-edge-public-20261206/')))return r.abort();
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto((publicQA?'https://tianlic2.github.io/cf-browser-game/':'http://127.0.0.1:8000/')+'?debug&debugAutoStart=1&debugMap=transport&debugMode=training&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.pause();t.freezeEnemies(true);t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);t.player.onGround=true;t.player.coyote=t.player.jumpBuf=0;t.player.yaw=Math.PI;document.getElementById('viewport').requestPointerLock();});

 const results=[];
 const setup=async(x=7,y=.0254,z=-15)=>{
  for(const key of ['w','Space','ControlLeft'])await p.keyboard.up(key);
  await p.evaluate(({x,y,z})=>{const a=__tactical.player;a.pos.set(x,y,z);a.vel.set(0,0,0);a.onGround=true;a.groundY=y;a.coyote=a.jumpBuf=a.stepLift=a.viewDip=a.landingView=a.landingViewVelocity=a.airDuckLift=0;a.crouching=false;a.eyeH=1.62;a.yaw=0;},{x,y,z});
 };
 const step=async(fps,count)=>p.evaluate(({fps,count})=>{const a=__tactical.player,out=[];for(let i=0;i<count;i++){__tactical.simulationStep(1/fps);out.push({y:a.pos.y,vy:a.vel.y,lift:a.airDuckLift,ground:a.onGround,crouching:a.crouching,eye:a.pos.y+a.eyeH});}return out;},{fps,count});
 for(const fps of [30,120,240]){
  await setup();await p.keyboard.down('Space');const first=await step(fps,Math.round(.12*fps));await p.keyboard.up('Space');
  const before=await p.evaluate(()=>{const a=__tactical.player;return {y:a.pos.y,vy:a.vel.y,eye:a.pos.y+a.eyeH,top:a.pos.y+1.78};});
  await p.keyboard.down('ControlLeft');
  const after=await p.evaluate(()=>{__tactical.movementStep(0);const a=__tactical.player;return {y:a.pos.y,vy:a.vel.y,eye:a.pos.y+a.eyeH,top:a.pos.y+1.12,lift:a.airDuckLift};});
  assert(Math.abs(after.eye-before.eye)<1e-10,'air duck has no camera teleport');
  assert(Math.abs(after.top-before.top)<1e-10,'air duck retracts inside the same occupied head boundary');
  assert.equal(after.vy,before.vy,'duck never adds a jump impulse');
  assert(Math.abs(after.y-before.y-.66)<1e-10);
  const frames=[...first];
  // Actual alternating key input, not a pose setter. Every inverse transition
  // must cancel the previous tuck, so no number of crouches raises the arc.
  for(let toggle=0;toggle<8;toggle++){
   frames.push(...await step(fps,Math.max(1,Math.round(.035*fps))));
   if(toggle%2===0)await p.keyboard.up('ControlLeft');else await p.keyboard.down('ControlLeft');
  }
  frames.push(...await step(fps,fps));await p.keyboard.up('ControlLeft');frames.push(...await step(fps,Math.round(.25*fps)));
  const profile=await p.evaluate(()=>__tactical.jumpProfile()),height=profile.velocity**2/(2*profile.gravity);
  const air=frames.filter(f=>!f.ground),peak=Math.max(...air.map(f=>f.y-f.lift))-.0254;
  assert(peak<=height+.001&&peak>height-.005,'spamming crouch cannot increase the ballistic arc');
  assert(frames.every(f=>Number.isFinite(f.y)&&f.y>=.0254-1e-6));
  assert(frames.at(-1).ground&&!frames.at(-1).crouching&&frames.at(-1).lift===0);
  results.push({fps,before,after,bodyPeak:peak,expectedHeight:height,end:frames.at(-1)});
 }
 // If a standing jump lands with the legs tucked, releasing Ctrl may not
 // expand those legs down through the real crate. First land, then stand up.
 await setup();
 const box=await p.evaluate(()=>{const c=__tactical.colliders().find(b=>b.sourceBrush===340),a=__tactical.player;a.pos.set(c.x,c.h+.12,c.z);a.vel.set(0,-1,0);a.onGround=false;a.crouching=true;a.airDuckLift=.66;a.eyeH=1.02;return {x:c.x,z:c.z,h:c.h};});
 const blocked=await p.evaluate(()=>{const a=__tactical.player,__before=a.pos.y;__tactical.movementStep(0);return {before:__before,y:a.pos.y,crouching:a.crouching,lift:a.airDuckLift};});
 assert(blocked.crouching&&blocked.lift>.65&&Math.abs(blocked.before-blocked.y)<1e-10);
 const landing=await step(120,60);
 assert(landing.every(f=>f.y>=box.h-1e-6));assert(landing.at(-1).ground&&!landing.at(-1).crouching&&landing.at(-1).lift===0);
 // A tucked head must still hit the authored overhead beam.
 await setup(6.584743271568993,.0254,40.22387464208178);await p.keyboard.down('Space');await step(120,14);await p.keyboard.down('ControlLeft');const beam=await step(120,120);await p.keyboard.up('Space');await p.keyboard.up('ControlLeft');
 assert(beam.every(f=>f.y+(f.crouching?1.12:1.78)<=3.2985+1e-5),'duck jump still hits the actual beam');
 // Finally run the actual animation loop: the view must recover to standing
 // after a real airborne crouch, rather than only passing a frozen physics test.
 await setup();
 await p.evaluate(()=>{const t=__tactical;t.camera.position.set(t.player.pos.x,t.player.pos.y+1.62,t.player.pos.z);window.__duckViewFrames=[];window.__duckViewCapture=true;const sample=()=>{if(!window.__duckViewCapture)return;const a=t.player;__duckViewFrames.push({cameraY:t.camera.position.y,y:a.pos.y,eyeH:a.eyeH,crouching:a.crouching,ground:a.onGround});requestAnimationFrame(sample);};t.resume();requestAnimationFrame(sample);});
 await p.waitForFunction(()=>__duckViewFrames.length>=3,null,{timeout:10000});
 await p.keyboard.down('Space');await p.waitForFunction(()=>!__tactical.player.onGround,null,{timeout:5000}).catch(async e=>{console.log('runtime diagnostic',await p.evaluate(()=>({frames:__duckViewFrames.slice(-5),count:__duckViewFrames.length,state:__tactical.gameMenuState(),graphics:__tactical.graphicsState(),player:{y:__tactical.player.pos.y,vy:__tactical.player.vel.y,buffer:__tactical.player.jumpBuf},loop:__tactical.loopErrors()})));throw e;});
 await p.waitForTimeout(100);await p.keyboard.down('ControlLeft');await p.waitForTimeout(180);
 await p.keyboard.up('ControlLeft');await p.keyboard.up('Space');
 await p.waitForFunction(()=>__tactical.player.onGround&&!__tactical.player.crouching&&Math.abs(__tactical.player.eyeH-1.62)<.005,null,{timeout:10000});
 const runtime=await p.evaluate(()=>{__tactical.pause();window.__duckViewCapture=false;return {frames:__duckViewFrames,finalEye:__tactical.player.eyeH};});
 assert(runtime.frames.some(f=>f.crouching&&!f.ground));
 runtime.maxViewRise=Math.max(...runtime.frames.map(f=>f.cameraY))-(.0254+1.62);
 assert(runtime.maxViewRise<1.64,'rendered view follows the ordinary arc, not the retracted feet');
 const report={publicQA,results,blocked,landing:landing.at(-1),runtime,beamMaxTop:Math.max(...beam.map(f=>f.y+(f.crouching?1.12:1.78))),map:await p.evaluate(()=>__tactical.mapState()),errors,loop:await p.evaluate(()=>__tactical.loopErrors())};
 assert.equal(report.map.colliders,2345);assert.equal(report.map.obstacles,102);assert.deepEqual(errors,[]);assert.equal(report.loop,0);
 await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,runtime:{...runtime,frames:runtime.frames.length},map:{id:report.map.id,colliders:report.map.colliders,obstacles:report.map.obstacles}}));
}finally{await browser.close()}
