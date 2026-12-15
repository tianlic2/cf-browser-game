import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const out=root+'/artifacts/player-jump-feel';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto('http://127.0.0.1:8000/?debug&debugAutoStart=1&debugMap=transport&debugMode=training&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.pause();t.freezeEnemies(true);t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);t.player.onGround=true;t.player.coyote=t.player.jumpBuf=0;t.player.yaw=Math.PI;document.getElementById('viewport').requestPointerLock();});
 const step=seconds=>p.evaluate(seconds=>{
  const t=__tactical,frames=[];
  for(let i=0;i<Math.round(seconds*120);i++){
   t.simulationStep(1/120);
   frames.push({y:t.player.pos.y,vy:t.player.vel.y,ground:t.player.onGround,speed:Math.hypot(t.player.vel.x,t.player.vel.z),dip:t.player.landingView,step:t.player.stepLift});
  }return frames;
 },seconds);
 await p.keyboard.down('Space');const held=await step(1.8);await p.keyboard.up('Space');
 let takeoffs=0;let grounded=true;
 for(const f of held){if(grounded&&!f.ground)takeoffs++;grounded=f.ground;}
 assert.equal(takeoffs,1,'holding Space produces one jump');
 const maxHeight=Math.max(...held.map(f=>f.y))-.0254;
 console.log('measured free peak',maxHeight);assert(maxHeight>1.55&&maxHeight<1.56);assert(held.at(-1).ground);
 assert(held.every(f=>Math.abs(f.step)<1e-6),'a flat-ground jump never uses stair camera lag');
 assert(Math.min(...held.map(f=>f.dip))<-.005);assert(Math.min(...held.map(f=>f.dip))>-.05);
 await p.keyboard.down('Space');const again=await step(.1);await p.keyboard.up('Space');
 assert(again.some(f=>!f.ground),'releasing and pressing again jumps');
 await step(1);
 await p.keyboard.down('w');await step(.3);await p.keyboard.down('Space');await step(.04);
 await p.keyboard.up('Space');await p.keyboard.up('w');
 const drift=await step(.24);
 assert(drift[0].speed>2,'test uses a moving takeoff');
 assert(Math.abs(drift.at(-1).speed-drift[0].speed)<.02,'airborne release retains momentum');
 await p.keyboard.down('s');const reverse=await step(.1);await p.keyboard.up('s');
 assert(Math.abs(reverse.at(-1).speed-reverse[0].speed)<=.45,'air steering has bounded acceleration');
 await step(1);
 // The old staircase presentation mistakenly suppressed takeoff by up to
 // 18cm at 30Hz. Exercise a second timestep without changing jump physics.
 await p.evaluate(()=>{const a=__tactical.player;a.pos.set(7,.0254,-15);a.vel.set(0,0,0);a.onGround=true;a.coyote=a.jumpBuf=a.stepLift=0;});
 await p.keyboard.down('Space');
 const lowFps=await p.evaluate(()=>{const a=__tactical.player,out=[];for(let i=0;i<45;i++){__tactical.simulationStep(1/30);out.push({y:a.pos.y,step:a.stepLift,ground:a.onGround});}return out;});
 await p.keyboard.up('Space');
 assert(lowFps.some(f=>!f.ground));assert(lowFps.at(-1).ground);
 assert(lowFps.every(f=>Math.abs(f.step)<1e-6),'30Hz jump has no frame-dependent stair lag');
 const loop=await p.evaluate(()=>__tactical.loopErrors());
 assert.equal(loop,0);assert.deepEqual(errors,[]);
 const result={maxAirStep:Math.min(...held.filter(f=>!f.ground).map(f=>f.step)),lowFpsMaxStep:Math.min(...lowFps.map(f=>f.step)),takeoffs,maxHeight,landingDip:Math.min(...held.map(f=>f.dip)),driftStart:drift[0].speed,driftEnd:drift.at(-1).speed,reverseStart:reverse[0].speed,reverseEnd:reverse.at(-1).speed,loop};
 await writeFile(out+'/verification.json',JSON.stringify(result,null,2));console.log(result);
}finally{await browser.close()}
