// Isolated nickname, real lobby and renderer. Debug hooks drive deterministic combat events.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(process.argv[2]||'artifacts/field-lobby');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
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
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('undertow.weapon-progress.v1')));
 const pause=ms=>p.waitForTimeout(ms);
 const restore=async data=>{
   await p.click('#vaSettings');
   await p.setInputFiles('#fwFile',{name:'progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await p.waitForFunction(()=>document.querySelector('#vaPanel').hidden&&document.querySelector('#fwStatus').textContent.includes('已导入'));
 };
 p.on('dialog',d=>d.accept());
 await p.click('#openForge');await shot('home');
 await p.click('[data-pool=focus]');await shot('focus');
 await p.click('[data-panel=wish]');await p.click('[data-wish="cfv_m4a1.thunder.6"]');
 const original=await read();
 assert.equal(original.free,300);
 assert.equal(Object.keys(original.owned).length,4);
 await p.click('[data-count="10"]');await shot('unlock');
 assert.equal((await read()).free,290);
 await p.click('#vaSkip');await pause(820);await shot('results');
 assert.equal(await p.locator('.va-card').count(),10);
 const beforeReplay=await read();
 const keys=()=>p.locator('.va-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.card));
 assert.deepEqual(await keys(),beforeReplay.history.slice(0,10).reverse());
 await p.click('#vaReplay');
 assert.match(await p.innerText('.va-seq'),/精彩回放/);
 await p.keyboard.press('Escape');
 assert.deepEqual(await read(),beforeReplay);
 assert.deepEqual(await keys(),beforeReplay.history.slice(0,10).reverse());
 await p.click('.va-card');await shot('inspect');await p.click('#vaBack');
 await p.click('[data-tab-v=history]');assert.equal(await p.locator('.va-card').count(),10);
 await p.click('[data-tab-v=book]');await p.click('[data-gun=cfv_m4a1]');await pause(900);await shot('book');
 await p.click('[data-card="cfv_m4a1.thunder.6"]');await p.click('#vaForm');await shot('final');
 // Production controls. Interrupt a reload with a draw before the first
 // contact, then check the actual Zeus award offset in the shared bank.
 const heard=await p.evaluate(()=>{
   const s=__tactical.sfx,seen=[];
   const orig=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
     for(const id of ['details','signatures','zeus_strike','zeus_arc','barrett_bolt','aegis','tempest'])
       if(s._buffers.get(id)?.includes(this.buffer))seen.push([id,args[1]||0]);
     return orig.apply(this,args);
   };
   try{
     const press=i=>document.querySelector('#fwActions [data-action="'+i+'"]').click();
     press(0);press(1);
     const prior=[...s._scheduled].filter(h=>h.method==='reload');
     press(2);
     const draw=[...s._scheduled].filter(h=>h.method==='deploy');
     press(3);
     const latch=h=>s._buffers.get('aegis').includes(h.src.buffer);
     return {played:seen,clamps:[prior.filter(latch).length,draw.filter(latch).length],
       reload:prior.filter(h=>!latch(h)).length,draw:draw.filter(h=>!latch(h)).length,stopped:prior.concat(draw).every(h=>h.stopped)};
   }finally{AudioBufferSourceNode.prototype.start=orig}
 });
 console.log('Armory',JSON.stringify(heard));
 assert(heard.stopped&&heard.draw===2&&heard.reload===3);
 assert.deepEqual(heard.clamps,[2,2]);
 assert.equal(heard.played.filter(([k])=>k==='tempest').length,1);
 assert(heard.played.some(([key,offset])=>key==='signatures'&&Math.abs(offset-3.672)<.001));
 for(const key of ['zeus_arc','zeus_strike','details'])assert(heard.played.some(([id])=>key===id));
 const gift={...original,owed:true,pity:[9,29,79]};
 await restore(gift);
 await p.evaluate(()=>{
   window.voices=0;
   const start=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...args){window.voices++;return start.apply(this,args)};
 });
 await p.click('[data-count="1"]');await pause(880);await shot('alert');
 await p.waitForSelector('#vaNext');await pause(680);await shot('myth');
 assert.ok(await p.evaluate(()=>window.voices>=12));
 assert.equal(await p.locator('#vaScenery.storm').count(),1);
 assert.ok(await p.locator('#vaScenery').evaluate(e=>Number(getComputedStyle(e).opacity)>.9));
 await p.click('#vaNext');await shot('single');
 assert.equal((await read()).history[0],'cfv_m4a1.thunder.6');
 const mythSave=await read();
 await p.click('#vaReplay');await p.waitForSelector('#vaNext');
 await p.waitForSelector('#vaReplay');
 assert.deepEqual(await read(),mythSave);
 await p.click('.va-card');await p.click('#fwEquip');await p.click('#fwClose');
 await p.reload();await p.waitForSelector('#menu:not(.hidden) #startBtn');
 assert.equal((await read()).free,299);
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:110000});
 await pause(1200);
 const fresh=await p.evaluate(()=>{
   const t=__tactical;t.clearSwitch();
   const before=t.weaponProgress();
   for(let i=0;i<6;i++)t.onKill(i===0,'test','M4',false,{sourceId:'cfv_m4a1',sourceSkin:'thunder',penetratedWood:i===0});
   return {pack:t.backpackState().curBp,before,after:t.weaponProgress(),mag:t.WEAPON_STATE.magSize};
 });
 console.log(fresh);
 assert.equal(await p.evaluate(()=>__tactical.BACKPACKS[6].secondarySkin),'stock');
 assert.equal(fresh.pack,6);assert.equal(fresh.before.look,6);assert.equal(fresh.after.xp.cfv_m4a1,1050);
 assert.equal(fresh.mag,45);
 await p.mouse.click(640,400);await pause(260);await p.keyboard.press('r');await pause(170);
 assert.ok(await p.evaluate(()=>__tactical.WEAPON_STATE.reloading));
 await p.waitForFunction(()=>!__tactical.WEAPON_STATE.reloading);
 await shot('game');
 await p.evaluate(()=>{__tactical.endTDM('win');__tactical.endTDM('win')});
 const won=await read();
 assert.equal(won.coins,950);assert.equal(won.owned['cfv_m4a1.thunder.6'].cores,1);
 await shot('settlement');
 await p.click('#goLobbyBtn');await p.click('#openForge');
 await p.click('[data-tab-v=book]');await p.click('[data-gun=cfv_m4a1]');
 await p.click('[data-card="cfv_m4a1.thunder.6"]');
 const stars=p.locator('.va-inspect > p');
 assert.equal(await stars.textContent(),'☆☆☆☆☆');
 await p.click('#vaAwake');
 assert.equal(await stars.textContent(),'★☆☆☆☆');
 assert.equal((await read()).owned['cfv_m4a1.thunder.6'].star,1);
 await shot('awake');
 await p.click('#vaSettings');
 const backup=await Promise.all([p.waitForEvent('download'),p.click('#fwSave')]);
 const fs=await import('node:fs/promises');
 const save=JSON.parse(await fs.readFile(await backup[0].path(),'utf8'));
 assert.deepEqual(save,await read());
 await p.click('#vaDismiss');
 await restore({version:1,xp:{ak:20000,cfv_m4a1:20000,cfv_deagle:20000,barrett:20000}});
 assert.equal(Object.keys((await read()).owned).length,34);
 assert.equal((await read()).free,300);
 // Importing ownership keeps the chosen initial form. Equip the newly available final form explicitly.
 await p.click('[data-tab-v=book]');await p.click('[data-gun=cfv_m4a1]');
 await p.click('[data-card="cfv_m4a1.thunder.6"]');
 await p.selectOption('#fwPack','1');await p.click('#vaForm');assert.equal(await p.inputValue('#fwPack'),'1');
 await p.click('#vaForm');await p.selectOption('#fwPack','6');await p.click('#fwEquip');await p.click('#vaBack');
 await p.click('[data-gun=cfv_deagle]');
 await p.click('[data-card="cfv_deagle.thunder.6"]');
 assert.equal(await stars.textContent(),'★★★★★');
 assert.ok(await p.locator('#vaAwake').isDisabled());
 await p.click('#fwEquip');
 await p.click('#fwClose');await p.click('#startBtn');
 await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing');
 await pause(1000);
 const packs=await p.evaluate(()=>{
   const t=__tactical;t.clearSwitch();
   return [0,1,2,3,4,5,6,7,6].map(i=>{
     const ok=t.switchBackpack(i);t.animateWeapon(.016);
     return [i,ok,t.curId(),t.WEAPON_STATE.magSize,t.weaponProgress().look];
   });
 });
 console.log(packs);
 for(const [i,ok,id,mag,look] of packs){
   assert.ok(ok);assert.equal(look,i<3?4:7);
   assert.equal(mag,i<3?({ak:55,cfv_m4a1:45,barrett:26})[id]:({ak:65,cfv_m4a1:55,barrett:28})[id]);
 }
 await p.waitForFunction(()=>!__tactical.switchState().active);
 await p.keyboard.press('f');await pause(360);await shot('inspect-game');
 await p.keyboard.press('2');await p.waitForFunction(()=>__tactical.curId()==='cfv_deagle'&&!__tactical.switchState().active);
 assert.equal(await p.evaluate(()=>__tactical.WEAPON_STATE.magSize),25);
 await p.evaluate(()=>{const t=__tactical;t.WEAPON_STATE.mag=5;t.onKill(true,'target','DE',false,{sourceId:'cfv_deagle',sourceSkin:'thunder'})});
 assert.equal(await p.evaluate(()=>__tactical.WEAPON_STATE.mag),25);
 await p.evaluate(()=>{const t=__tactical;t.pause();t.clearSwitch();t.player.invuln=120;
   for(let i=0;i<1190&&!t.scene.getObjectByName('field-supply');i++)t.simulationStep(.05);
   const crate=t.scene.getObjectByName('field-supply');
   if(!crate)throw Error('missing field supply '+JSON.stringify([t.player.pos,t.player.onGround,t.tdmScores(),t.gameMenuState()]));
   for(let i=0;i<21;i++)t.simulationStep(.05);
   t.player.pos.copy(crate.position);t.player.pos.y-=.19;t.simulationStep(.05);
   if(t.scene.getObjectByName('field-supply')||!t.backpackState().life.primary?.loan)throw Error('pickup failed '+JSON.stringify(t.backpackState()));
   t.resume();
 });
 await p.evaluate(()=>{const t=__tactical;t.player.invuln=0;t.killSelf()});
 await p.waitForFunction(()=>__tactical.player.hp>0);
 assert.ok(await p.evaluate(()=>__tactical.backpackState().life.primary?.loan));
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 await p.evaluate(()=>__tactical.quitMatchToLobby());
 await p.click('#openForge');await restore(save);
 await p.click('#fwClose');await p.reload();await p.waitForSelector('#menu:not(.hidden) #startBtn');
 assert.deepEqual(await read(),save);
 await p.waitForFunction(()=>!!window.__tactical);
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 assert.deepEqual(errors,[]);
 console.log('PASS supply, audio, wishes, history, cards, full match, cores, migration, eight packs, reload, respawn and save');
}finally{await browser.close()}
