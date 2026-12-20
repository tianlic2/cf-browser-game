// Isolated nickname, real lobby and renderer. Debug hooks drive deterministic combat events.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(process.argv[2]||'artifacts/field-lobby');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 const loaded=new Set(); p.on('request',r=>loaded.add(decodeURIComponent(new URL(r.url()).pathname).slice(1)));
 p.on('pageerror',e=>{errors.push(String(e));console.error(String(e))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1400))}});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
   HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
   document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname);const file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 await p.goto('http://127.0.0.1:8050/?debug=1&debugNoEnemies=1',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:90000});
 await p.locator('#nicknameInput').fill('试装员');
 await p.locator('#nicknameEnter').click();
 await p.waitForSelector('#menu:not(.hidden) #startBtn');
 assert.equal(await p.locator('#modeSelect,#mapSelect,#opsInvite').count(),0);
 const lobby=await p.evaluate(()=>({
   map:document.getElementById('lobbyMapName').textContent.trim(),
   mode:document.getElementById('lobbyMode').textContent.trim(),
 }));
 assert.deepEqual(lobby,{map:'霜林遗宫',mode:'团队竞技'});
 assert.match(await p.locator('#menu').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/palace-lobby\.webp/);
 const fonts=await p.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].map(x=>[x.family,x.status])});
 const shot=async label=>{await p.waitForTimeout(360);await p.screenshot({path:resolve(out,label+'.jpg'),quality:94})};
 await shot('lobby');
 await p.click('#openForge');
 await shot('initial');
 assert.ok(await p.isDisabled('#fwActions [data-action="4"]'));
 for(const [gun,skin,lv] of [['ak','classic',2],['ak','classic',4],['ak','eclipse',7],['barrett','imperial',7],['cfv_m4a1','imperial',6],['cfv_m4a1','imperial',7],['cfv_m4a1','aurora',7],['cfv_m4a1','thunder',7]]){
   await p.click('[data-gun="'+gun+'"]');
   if(lv>=5)await p.click('#fwSeries [data-path="'+skin+'"]');
   await p.click('#fwPath [data-level="'+lv+'"]');
   assert.ok(await p.isDisabled('#fwEquip'));
   if(lv===7)await p.click('[data-action="4"]');
   await shot(gun+skin+lv);
 }
 await p.click('[data-action="3"]');await shot('kill');
 await p.click('#fwClose');
 await p.click('[data-tab=storage]');await p.click('.inventory-pack-tab:nth-child(4)');await shot('locked');
 assert.equal(await p.locator('.inventory-item:enabled').count(),0);
 await p.click('[data-tab=play]');await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:110000});
 await p.waitForTimeout(1200);
 const fresh=await p.evaluate(()=>{
   const t=__tactical;
   const locked=t.switchBackpack(3);
   const before=t.weaponProgress();
   for(let i=0;i<6;i++)t.onKill(i===0,'test','AK',false,{sourceId:'ak',sourceSkin:'classic',penetratedWood:i===0});
   return {locked,before,after:t.weaponProgress(),mag:t.WEAPON_STATE.magSize};
 });
 console.log(fresh);
 assert.equal(fresh.locked,false);assert.equal(fresh.before.xp.ak,0);assert.equal(fresh.after.xp.ak,1050);
 assert.equal(fresh.mag,40);assert.equal(fresh.after.life,1);
 await shot('reward');
 await p.evaluate(()=>{__tactical.endTDM('win');__tactical.endTDM('win')});
 assert.equal(await p.evaluate(()=>__tactical.weaponProgress().xp.ak),1550);
 await shot('results');
 await p.click('#goLobbyBtn');await p.click('#openForge');await shot('earned');
 const backup=await Promise.all([p.waitForEvent('download'),p.click('#fwSave')]);
 const fs=await import('node:fs/promises');
 const original=JSON.parse(await fs.readFile(await backup[0].path(),'utf8'));
 assert.equal(original.xp.ak,1550);
 const save=structuredClone(original);
 for(const id in save.xp)save.xp[id]=20000;
 p.on('dialog',d=>d.accept());
 const restore=async data=>{
   await p.setInputFiles('#fwFile',{name:'progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await p.waitForFunction(()=>document.querySelector('#fwStatus').textContent.includes('已导入'));
 };
 await restore(save);
 await p.click('[data-gun="cfv_m4a1"]');
 await p.click('[data-path=thunder]');
 await p.click('#fwEquip');
 assert.match(await p.textContent('#fwStatus'),/已装备/);
 await p.click('#fwClose');
 await p.reload();await p.waitForSelector('#menu:not(.hidden) #startBtn');
 await p.click('[data-tab=storage]');
 await shot('max-storage');await p.click('[data-tab=play]');
 await p.click('#startBtn');
 await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing');
 await p.waitForTimeout(900);
 const max=await p.evaluate(()=>{
   const t=__tactical;t.clearSwitch();
   if(t.backpackState().curBp!==6)throw Error('Workshop selection not retained');
   const packs=[];
   for(const i of [0,1,2,3,4,5,6,7,6]){
     const ok=t.switchBackpack(i);t.animateWeapon(.016);
     packs.push([i,ok,t.curId(),t.WEAPON_STATE.magSize,t.weaponProgress().look,t.getReloadDur()]);
   }
   return packs;
 });
 console.log(max);
 for(const [i,ok,id,mag,look] of max){
   assert.ok(ok);assert.equal(mag,({ak:60,cfv_m4a1:50,barrett:20})[id]);assert.equal(look,i<3?4:7);
 }
 await p.evaluate(()=>{const t=__tactical;t.clearSwitch();for(let i=0;i<10;i++)t.onKill(false,'target','M4',false,{sourceId:'cfv_m4a1',sourceSkin:'thunder',position:new t.THREE.Vector3(0,0,0)})});
 await shot('awake');
 assert.equal(await p.evaluate(()=>__tactical.weaponProgress().stage),4);
 await p.mouse.click(640,400);await p.waitForTimeout(180);await p.keyboard.press('r');await p.waitForTimeout(180);
 const reload=await p.evaluate(()=>[__tactical.WEAPON_STATE.reloading,__tactical.getReloadDur()]);
 assert.ok(reload[0]);assert.ok(Math.abs(reload[1]-3.18518519/1.15)<1e-6);
 await shot('reload');
 await p.waitForFunction(()=>!__tactical.WEAPON_STATE.reloading);
 assert.equal(await p.evaluate(()=>__tactical.getAmmo().mag),50);
 await p.keyboard.press('2');await p.waitForFunction(()=>__tactical.curId()==='cfv_deagle'&&!__tactical.switchState().active);
 assert.equal(await p.evaluate(()=>__tactical.WEAPON_STATE.magSize),18);
 await shot('pistol');
 await p.evaluate(()=>{const t=__tactical;t.player.invuln=0;t.killSelf()});
 assert.equal(await p.evaluate(()=>__tactical.weaponProgress().stage),0);
 await p.waitForFunction(()=>__tactical.player.hp>0);
 for(const i of [3,4,5,7]){
   assert.ok(await p.evaluate(i=>__tactical.switchBackpack(i),i));
   await p.waitForFunction(()=>!__tactical.switchState().active);
   await shot('pack'+i);
 }
 await p.mouse.click(640,400,{button:'right'});await shot('solar-scope');
 assert.ok(await p.locator('#scope.sun-scope').count());
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 await p.evaluate(()=>__tactical.quitMatchToLobby());
 await p.click('#openForge');await p.click('[data-gun=ak]');await p.click('[data-level="1"]');await p.click('#fwEquip');
 await p.click('#fwClose');await p.click('#startBtn');
 await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing');
 assert.deepEqual(await p.evaluate(()=>[__tactical.weaponProgress().look,__tactical.getAmmo().mag]),[1,60]);
 await p.evaluate(()=>__tactical.quitMatchToLobby());await p.click('#openForge');
 await restore(original);await p.click('#fwClose');
 await p.reload();await p.waitForSelector('#menu:not(.hidden) #startBtn');
 await p.waitForFunction(()=>window.__tactical?.weaponProgress().xp.ak===1550);
 await p.click('#openForge');await p.click('[data-gun=ak]');await shot('restored');
 assert.equal(await p.evaluate(()=>__tactical.weaponProgress().xp.cfv_m4a1),0);
 assert.deepEqual(errors,[]);
 console.log('PASS save, import, shared M4 branches, reload, awakening, death and stock appearance');
 console.log('PASS new player, locked loadout, weapon preview, experience and settlement');
}finally{await browser.close()}
