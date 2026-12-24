// Run separately per viewport. Example from the public tree:
// node tools/test_touch_controls_browser.mjs . out 844,390,3 quarter
// Use 1280,800,0 ruins mock for headless desktop with only the browser lock simulated.
// Touch events are dispatched through Chromium. No emulated lock on touch devices.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||process.env.PLAYWRIGHT_CORE||'playwright-core');
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'artifacts/touch');
const [w,h,dpr]=((process.argv[4]||'1180,820,2')).split(',').map(Number);
const mode=process.argv[5]||'ruins', desktop=dpr===0;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await browser.newPage({viewport:{width:w,height:h},isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:dpr||1}),errors=[];
 p.setDefaultTimeout(10000);
 const report=(s)=>{errors.push(s);if(errors.length<10)console.log(s.slice(-450))};
 p.on('pageerror',e=>report(String(e.stack)));
 p.on('console',m=>{if(m.type()==='error')report(m.text())});
 p.on('response',r=>{if(r.status()>=400)report(r.url())});
 const shot=async name=>p.screenshot({path:out+'/'+name+'.png',scale:'css',timeout:15000});
 const rect=async s=>p.locator(s).first().boundingBox();
 const hit=async s=>desktop?p.click(s):p.tap(s);
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname);const file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 if(desktop && process.argv[6]==='mock')await p.addInitScript(()=>{
    let owner=null;
    Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
    HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
    document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 if(desktop)await p.addInitScript(()=>localStorage.setItem('tactical.nickname','触控验收'));
 await p.goto('http://127.0.0.1:8050/?debug=1',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:70000});
 if(await p.locator('#nicknameGate').isVisible()){await shot('nickname');await p.locator('#nicknameInput').fill('触控测试');await hit('#nicknameEnter');}
 await p.waitForTimeout(450);
 console.log(w,h,'start',await rect('#startBtn'),'battle',await rect('[data-battle='+mode+']'));
 await shot('lobby');
 assert.deepEqual(await p.locator('#lobbyTabs button').evaluateAll(bs=>bs.map(b=>b.textContent.trim())),['游戏大厅','我的仓库','军械库']);
 if(!desktop){
   for(const tab of ['storage','play']){
     await hit('#lobbyTabs [data-tab='+tab+']');await p.waitForTimeout(140);
     if(tab!=='play')await shot(tab);
   }
   await hit('#openForge');await p.waitForTimeout(290);await shot('forge');await hit('#fwClose');
 }
 await hit('button[data-battle="'+mode+'"]');
 await hit('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing'||(!mapLoadEnter.hidden&&!mapLoadScreen.classList.contains('hidden')),null,{timeout:46000});
 if(desktop && await p.locator('#mapLoadEnter').isVisible()){
   console.log('lock pending',await p.evaluate(()=>[__tactical.gameMenuState(),mapLoadStatus.innerText,mapLoadDetail.innerText,!!document.pointerLockElement]));
   await shot('entry');await hit('#mapLoadEnter');await p.waitForTimeout(1200);
   console.log('second try',await p.evaluate(()=>[__tactical.gameMenuState(),mapLoadDetail.innerText]));
   if(!await p.evaluate(()=>!!document.pointerLockElement))throw Error('no lock in headless mode');
 }
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);t.player.invuln=500});
 await p.waitForFunction(()=>!__tactical.switchState().active);await p.waitForTimeout(320);
 const state=()=>p.evaluate(()=>{const t=__tactical;return {...t.gameMenuState(),map:t.mapState().id,ground:!!t.scene.getObjectByName('ruins-grounds'),y:t.player.pos.y,x:t.player.pos.x,z:t.player.pos.z,yaw:t.player.yaw,pitch:t.player.pitch,ammo:t.WEAPON_STATE?.mag,gun:t.curId(),ads:t.isScoped(),fov:t.fov(),canvas:[t.renderer.domElement.width,t.renderer.domElement.height],touch:document.querySelector('#touchPad')?.hidden,errors:t.loopErrors()}});
 assert.deepEqual(await p.evaluate(()=>[0,.5,1].map(r=>__tactical.headshotDamage('cfv_deagle',r))),[108,120,132]);
 console.log('game',await state());
 await shot('game');
 const control=id=>'[data-control="'+id+'"]';
 const tap=id=>hit(control(id));
 const c=await p.context().newCDPSession(p);
 const input=async(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
 const point=async(name,id)=>{
   const box=await rect(control(name));
   assert(box,'missing '+name);return {x:box.x+box.width/2,y:box.y+box.height/2,id};
 };
 const tick=async n=>p.evaluate(n=>{for(let i=0;i<n;i++)__tactical.simulationStep(.025)},n);
 const result={w,h,dpr,mode};
 assert.equal((await state()).map,mode);
 assert(await p.evaluate(m=>{const t=__tactical;return !!(m==='ruins'?t.scene.getObjectByName('ruins-grounds'):m==='canal'?t.scene.getObjectByName('canal-jars'):t.demolitionActors())},mode));
 if(desktop){
   await p.waitForFunction(()=>!!document.pointerLockElement);
   assert.equal(await p.locator('#touchPad').count(),0);
   assert(!await p.evaluate(()=>performance.getEntriesByType('resource').some(v=>/touch_controls|touch\.css/.test(v.name))));
   await p.waitForFunction(()=>!__tactical.switchState().active);
   const start=await state();
   await p.keyboard.down('w');await p.waitForTimeout(550);await p.keyboard.up('w');
   await p.mouse.down();await p.waitForTimeout(430);await p.mouse.up();
   const end=await state();
   console.log({start,end});assert(end.ammo<start.ammo);assert(Math.hypot(end.x-start.x,end.z-start.z)>.05);
   await p.keyboard.press('r');await p.waitForFunction(()=>__tactical.WEAPON_STATE.reloading);
   assert.equal(errors.length,0);
   console.log('DESKTOP PASS');
 }else{
   assert.equal((await state()).locked,false);
   await tap('menu');await p.waitForFunction(()=>__tactical.gameMenuState().paused);
   await shot('menu');
   await hit('#gameMenuSettingsOpen');await shot('settings');
   for(const name of ['visuals','audio']){
     const selector='#killSettings [data-kill-feedback="'+name+'"]';
     assert.equal(await p.getAttribute(selector,'aria-pressed'),'true');
     await hit(selector);
     assert.equal(await p.getAttribute(selector,'aria-pressed'),'false');
     assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem('undertow.kill-feedback.v1'))[k],name),false);
     await hit(selector);
     assert.equal(await p.getAttribute(selector,'aria-pressed'),'true');
   }
   console.log('PASS touch kill settings');
   await hit('#tcEdit');await shot('layout');
   const b=await point('fire',1);
   await input('Start',b);await input('Move',{...b,x:b.x-45});await input('End');
   await hit('#tcSave');
   assert(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('undertow.touch.'+(innerHeight<600?'phone':'tablet')+'.v1')).layout.fire));
   await hit('#gameMenuSettingsBack');await hit('#gameMenuResume');
   await p.waitForSelector('#touchPad:visible');
   assert(Math.abs((await point('fire',1)).x-b.x+45)<3,'layout drag not applied');
   await tap('bag');await p.waitForSelector('#tcCloseBag:visible');await shot('bag');
   await hit('#tcCloseBag');await p.waitForSelector('#touchPad:visible');
   await p.evaluate(()=>__tactical.pause());await tick(90);
   const start=await state();
   const a=await point('stick',1),look={id:2,x:w*.63,y:h*.41},fire=await point('left',3),jump=await point('jump',4);
   await input('Start',a,look,fire,jump);
   await input('Move',{...a,y:a.y-h*.115},{...look,x:look.x+65,y:look.y+14},fire,jump);
   await tick(12);
   const multi=await state();
   console.log('multi',multi);
   assert(Math.hypot(multi.x-start.x,multi.z-start.z)>.02,'move');
   assert(Math.abs(multi.yaw-start.yaw)>.05,'turn');
   assert(multi.ammo<start.ammo,'fire');
   assert(multi.y>start.y+.1,'jump');
   await input('End');await tick(50);
   const after=await state();await tick(10);assert.equal((await state()).ammo,after.ammo);
   await tap('duck');await tick(10);assert(await p.evaluate(()=>__tactical.isCrouching()));
   await tap('duck');await tick(10);assert(!await p.evaluate(()=>__tactical.isCrouching()));
   await tap('aim');await tick(12);assert((await state()).fov<start.fov-4);
   await tap('reload');await tick(1);assert(await p.evaluate(()=>__tactical.WEAPON_STATE.reloading));
   await tick(155);assert.equal((await state()).ammo,start.ammo);
   await tap('secondary');await tick(45);assert.equal((await state()).gun,'cfv_deagle');
   await tap('knife');await tick(45);assert.equal((await state()).gun,'knife');
   await tap('primary');await tick(45);assert.equal((await state()).gun,start.gun);
   const rf=await point('fire',1);
   await input('Start',rf);await input('Move',{...rf,x:rf.x-35});await tick(9);
   await input('Cancel');await tick(4);const cancel=await state();await tick(20);
   assert(cancel.ammo<start.ammo&&Math.abs(cancel.yaw-multi.yaw)>.01);
   assert.equal((await state()).ammo,cancel.ammo,'cancel must stop shooting');
   await p.evaluate(()=>__tactical.resume());
   await tap('menu');await hit('#gameMenuEnd');
   await p.waitForSelector('#startBtn:visible');await hit('#startBtn');
   await p.waitForSelector('#touchPad:visible');
   assert(!(await state()).paused);
   await p.waitForFunction(()=>!__tactical.switchState().active);
   await shot('return');
   await p.waitForSelector('#touchPad:visible');
   // Let continuous fire use wall-clock cooldowns as well as real input.
   await p.evaluate(()=>{__tactical.freezeEnemies(true);__tactical.player.invuln=500});
   await tap('bag');await hit('#bpList [data-bp="2"]');
   await p.waitForFunction(()=>__tactical.curId()==='barrett'&&!__tactical.switchState().active);
   for(const stage of [1,2,0]){
     await tap('aim');await p.waitForFunction(n=>__tactical.scopeStage()===n,stage);
     if(stage===1)await shot('scope');
   }
   await tap('bag');await hit('#bpList [data-bp="0"]');
   await p.waitForFunction(()=>__tactical.curId()==='ak'&&!__tactical.switchState().active);
   const old=await state();
   assert(old.canvas[0]*old.canvas[1]<=(h<600?940000:1450000),'scene budget');
   assert(await p.evaluate(()=>!document.pointerLockElement&&!document.querySelector('#tcRotate').getClientRects().length));
   const rt=await point('fire',1),lt=await point('left',2);
   await input('Start',rt,lt);
   await p.waitForFunction(n=>__tactical.WEAPON_STATE.mag<=n-3,old.ammo);
   await input('End');
   const released=await state();
   await p.waitForTimeout(380);assert.equal((await state()).ammo,released.ammo);
   result.burst=old.ammo-released.ammo;
   if(mode==='quarter'){
     await p.evaluate(()=>{const t=__tactical,site=t.demolitionActors().sites[0];t.pause();
       t.player.pos.set(site.x,site.y,site.z);t.player.vel.set(0,0,0)});
     await tick(6);assert(await p.isVisible(control('use')));
     const hand=await point('use',1);
     await input('Start',hand);await tick(172);await input('End');
     assert(await p.evaluate(()=>!!__tactical.demolitionState().planted),'hold to plant');
     result.planted=true;await p.evaluate(()=>__tactical.resume());
   }
   await p.setViewportSize({width:h,height:w});
   await p.waitForSelector('#tcRotate:visible');
   await p.waitForFunction(()=>__tactical.gameMenuState().paused);
   await p.setViewportSize({width:w,height:h});
   await hit('#gameMenuResume');
   await p.waitForSelector('#touchPad:visible');
   await p.evaluate(()=>__tactical.endTDM('win'));
   await p.waitForSelector('#goLobbyBtn:visible');await p.waitForTimeout(190);
   await shot('result');await hit('#goLobbyBtn');await p.waitForSelector('#startBtn:visible');
   assert(await p.isHidden('#touchPad'));

   Object.assign(result,{start,multi,cancel,errors});
   await writeFile(out+'/result.json',JSON.stringify(result,null,2));
   assert.deepEqual(errors,[]);assert.equal((await state()).errors,0);
   console.log('TOUCH PASS',mode,w,h);
 }

}catch(e){
 const tab=browser.contexts()[0]?.pages()[0];
 if(tab)await tab.screenshot({path:out+'/failure.png',scale:'css',timeout:5000}).catch(()=>{});
 throw e;
}finally{await browser.close()}
