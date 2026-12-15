import assert from 'node:assert/strict';
import {mkdir,writeFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
const root=process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const out=fileURLToPath(new URL('../artifacts/edge-stability',import.meta.url));await mkdir(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});const errors=[],missing=[],report={errors,missing,platformCoverage:'Chromium on Apple Metal; Windows Edge user-agent and Ctrl event semantics only. Not Windows driver validation.'};
try{
  const p=await b.newPage({viewport:{width:1280,height:720},userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'});
 const permission=await b.newBrowserCDPSession();const ids=await permission.send('Target.getBrowserContexts');await permission.send('Browser.grantPermissions',{origin:'https://tianlic2.github.io',browserContextId:ids.browserContextIds.at(-1),permissions:['keyboardLock','pointerLock','automaticFullscreen']});await permission.detach();
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 // This automation host denies native fullscreen even for a minimal page.
 // Opt-in shim covers application wiring; unit tests cover denied permission.
 // It must never be reported as Windows/native Keyboard Lock validation.
 if(process.env.CF_FULLSCREEN_SHIM==='1')await p.addInitScript(()=>{
  let full=null;Object.defineProperty(document,'fullscreenElement',{get:()=>full});
  Object.defineProperty(document,'fullscreenEnabled',{get:()=>true});
  Element.prototype.requestFullscreen=async function(){full=this;document.dispatchEvent(new Event('fullscreenchange'));};
  document.exitFullscreen=async()=>{full=null;document.dispatchEvent(new Event('fullscreenchange'));};
  Object.defineProperty(navigator,'keyboard',{value:{lock:async codes=>{window.lockedTestKeys=codes;},unlock:()=>{window.lockedTestKeys=[];}}});
 });
 report.keyboardAPICoverage=process.env.CF_FULLSCREEN_SHIM==='1'?'Fullscreen/Keyboard Lock API shim, not native browser approval':'Native API';
 await p.addInitScript(()=>{localStorage.setItem('tactical.nickname','Edge验收');let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));return Promise.resolve()};document.exitPointerLock=()=>{owner=null;queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')))};
 window.keyChecks=[];document.addEventListener('keydown',e=>window.keyChecks.push({code:e.code,ctrl:e.ctrlKey,prevented:e.defaultPrevented,target:e.target?.id}));});
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.woff2':'font/woff2','.wav':'audio/wav','.mp3':'audio/mpeg','.m4a':'audio/mp4','.ogg':'audio/ogg'};
 await p.route('**/*',async r=>{const u=new URL(r.request().url()),rel=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'');const f=resolve(root,rel||'index.html');if(u.hostname!=='tianlic2.github.io'||!f.startsWith(root+'/'))return r.abort();try{if(!(await stat(f)).isFile())throw Error();await r.fulfill({path:f,contentType:mime[extname(f)]||'application/octet-stream'});}catch{missing.push(u.pathname);await r.fulfill({status:404,body:'missing'});}});
 const boot=async()=>p.waitForSelector('#bootScreen',{state:'detached',timeout:150000});
 await p.addInitScript(()=>{window.fullscreenEvents=[];document.addEventListener('fullscreenchange',()=>window.fullscreenEvents.push({full:!!document.fullscreenElement,time:performance.now()}));});
 await p.goto('https://tianlic2.github.io/cf-browser-game/?debug=edge-stability');await boot();
 report.fullscreenBefore=await p.evaluate(()=>({enabled:document.fullscreenEnabled,activation:navigator.userActivation?.isActive}));await p.locator('#startBtn').click();await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing'&&__tactical.mapState().id==='transport' && __tactical.mapState().navNodes>0,null,{timeout:180000});
 console.log('map playing');report.keyboardLock=await p.evaluate(()=>({...__tactical.browserShortcuts().keyboardLock,fullscreen:!!document.fullscreenElement,enabled:document.fullscreenEnabled,events:window.fullscreenEvents}));console.log(JSON.stringify(report.keyboardLock));assert(report.keyboardLock.active,'application Keyboard Lock state is active in API fullscreen');
 await p.evaluate(()=>{const t=__tactical;t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);t.player.yaw=Math.PI;t.player.invuln=999;});
 await p.keyboard.down('ControlLeft');await p.waitForTimeout(200);const from=await p.evaluate(()=>__tactical.player.pos.x);
 await p.keyboard.down('d');await p.waitForTimeout(650);const held=await p.evaluate(()=>({x:__tactical.player.pos.x,crouch:__tactical.player.crouching}));await p.keyboard.up('d');await p.keyboard.up('ControlLeft');
 report.ctrlD=await p.evaluate(()=>window.keyChecks.filter(e=>e.code==='KeyD'&&e.ctrl));assert(report.ctrlD.length&&report.ctrlD.every(e=>e.prevented));assert(held.crouch&&Math.abs(held.x-from)>.15,'Ctrl+D still crouch-strafes');
 for(const key of ['w','s','r','f','1']){await p.keyboard.down('ControlLeft');await p.keyboard.press(key);await p.keyboard.up('ControlLeft');}
 report.commands=await p.evaluate(()=>window.keyChecks.filter(e=>e.ctrl&&['KeyW','KeyS','KeyR','KeyF','Digit1'].includes(e.code)));assert(report.commands.every(e=>e.prevented));
 await p.evaluate(()=>__tactical.chatOpen());await p.locator('#chatInput').fill('聊天输入测试');await p.keyboard.press('ControlLeft+a');await p.keyboard.press((process.platform==='darwin'?'Meta':'Control')+'+a');
 report.chat=await p.evaluate(()=>({keys:window.keyChecks.filter(e=>e.code==='KeyA'&&e.ctrl).at(-1),selected:document.querySelector('#chatInput').selectionEnd-document.querySelector('#chatInput').selectionStart}));assert(!report.chat.keys.prevented);assert(report.chat.selected>0);await p.keyboard.press('Escape');
 await p.evaluate(()=>__tactical.openGameMenu());await p.locator('#gameMenuSettingsOpen').click();for(const id of ['rayReflectionToggle','rayLightingToggle'])if(await p.locator('#'+id).getAttribute('aria-pressed')==='false')await p.locator('#'+id).click();await p.locator('#gameMenuSettingsBack').click();await p.locator('#gameMenuResume').click();
 await p.keyboard.press('1');await p.waitForTimeout(1600);await p.evaluate(()=>{__tactical.player.invuln=999;__tactical.renderStats();});
 report.samples=[];
 for(let i=0;i<Math.max(2,Number(process.env.CF_STABILITY_SAMPLES)||6);i++){
  await p.mouse.down();await p.waitForTimeout(1000);await p.mouse.up();await p.keyboard.press('r');await p.waitForTimeout(9000);
  const sample=await p.evaluate(()=>({render:__tactical.renderStats(),frames:__tactical.frames(),errors:__tactical.loopErrors(),reflection:__tactical.scene.getObjectByName('transport-wet-reflections').userData.stats()}));report.samples.push(sample);assert.equal(sample.errors,0);console.log('resource sample',i,sample.render.geometries,sample.render.textures,sample.render.programs);
 }
 const warm=report.samples[1].render,last=report.samples.at(-1).render;report.resourceDelta={geometries:last.geometries-warm.geometries,textures:last.textures-warm.textures,programs:last.programs-warm.programs};assert(report.resourceDelta.geometries<=8&&report.resourceDelta.textures<=8,'warmed pools/resources do not grow without bounds during this run');
 await p.screenshot({path:resolve(out,'active.png')});
 report.unload=await p.evaluate(()=>{const down=new KeyboardEvent('keydown',{code:'ControlLeft',ctrlKey:true,bubbles:true});window.dispatchEvent(down);const leaving=new Event('beforeunload',{cancelable:true});window.dispatchEvent(leaving);window.dispatchEvent(new KeyboardEvent('keyup',{code:'ControlLeft',bubbles:true}));return {prevented:leaving.defaultPrevented,stats:__tactical.browserShortcuts()};});assert(report.unload.prevented,'windowed reserved-close fallback is armed only for Ctrl gameplay');
 report.beforeLoss=await p.evaluate(()=>{const gl=__tactical.renderer.getContext();window.lossExtension=gl.getExtension('WEBGL_lose_context');window.lossExtension.loseContext();return {extension:!!window.lossExtension};});assert(report.beforeLoss.extension);
 await p.waitForFunction(()=>__tactical.graphicsState().lost);const frozen=await p.evaluate(()=>__tactical.frames());await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>__tactical.frames()),frozen);
 assert(await p.locator('#graphicsRecovery').isVisible());report.loss=await p.evaluate(()=>({state:__tactical.graphicsState(),diagnostic:JSON.parse(localStorage.getItem('cf.lastGraphicsFailure'))}));
 await p.waitForTimeout(1000);await p.evaluate(()=>window.lossExtension.restoreContext());await p.waitForFunction(()=>__tactical.graphicsState().restored,null,{timeout:30000});assert.equal(await p.evaluate(()=>__tactical.frames()),frozen,'restoration cannot reuse stale raw GPU handles');
 await p.screenshot({path:resolve(out,'recovery.png')});
 await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded'}),p.locator('#graphicsRecovery button').click()]);await boot();await p.waitForFunction(()=>window.__tactical?.ready());
 report.reload=await p.evaluate(()=>({graphics:__tactical.graphicsState(),budget:__tactical.renderStats().resolutionBudget,savedReflection:localStorage.getItem('cf.transportRayReflections'),savedLighting:localStorage.getItem('cf.transportRayLighting'),once:localStorage.getItem('cf.graphicsRecoveryOnce'),ray:[document.querySelector('#rayReflectionToggle').getAttribute('aria-pressed'),document.querySelector('#rayLightingToggle').getAttribute('aria-pressed')]}));
 assert(report.reload.graphics.recoveryBoot);assert(!report.reload.graphics.lost);assert.equal(report.reload.once,null);assert.equal(report.reload.savedReflection,'true');assert.deepEqual(report.reload.ray,['false','false']);assert(report.reload.budget.maxPixels===1800000);
 await p.locator('#startBtn').click();await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing',null,{timeout:150000});assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);report.passed=true;
 await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,ctrlD:report.ctrlD.length,resourceDelta:report.resourceDelta,reload:report.reload}));
}catch(e){report.failure=String(e);await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));throw e;}finally{await b.close()}
