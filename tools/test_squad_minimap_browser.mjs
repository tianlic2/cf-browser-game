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

 await p.goto('http://127.0.0.1:8050/?debug=1&debugNoEnemies=0',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:90000});
 await p.locator('#nicknameInput').fill('试飞员');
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
 const quarter=()=>p.click('button[data-battle=quarter]');
 const exit=()=>p.evaluate(()=>{const t=window.__tactical;t.quitMatchToLobby();t.resume()});
 const start=async()=>{
   await p.click('#startBtn');
   await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:90000});
   await p.evaluate(()=>window.__tactical.freezeEnemies(true));
   assert.ok(await p.locator('#mmCanvas').isVisible());
 };
 const step=(n,action)=>p.evaluate(([n,action])=>{
   const t=window.__tactical;t.pause();
   const actors=t.demolitionActors();
   if(actors){
     const {blue,red,sites}=actors;
     const place=(p,s)=>p.set(s.x,s.y,s.z);
     if(action==='A')place(t.player.pos,sites[0]);
     if(action==='die')t.killSelf();
     if(action==='casualty'){
       place(blue[0].group.position,sites[0]);blue[0].takeDamage(2000);
       place(blue[1].group.position,sites[1]);
     }
     if(action==='recover')blue[1].group.position.fromArray(t.demolitionState().loose);
     if(action==='wipe')blue[1].takeDamage(2000);
     if(action==='carrierDown'){
       const bot=red.find(a=>a.name===t.demolitionState().carrier);
       place(bot.group.position,sites[1]);bot.takeDamage(2000);
     }
   }
   for(let i=0;i<n;i++)t.simulationStep(.05);
   t.minimapStep(.05);
   const map=t.minimapState();
   return {map,radar:map.squad,b:actors&&t.demolitionState(),sites:actors?.sites,
     status:document.getElementById('mmStatus').textContent};
 },[n,action]);
 const show=async label=>{
   await p.evaluate(()=>window.__tactical.resume());await shot(label);
   await p.evaluate(()=>window.__tactical.pause());
 };
 const checkMap=v=>{
   console.log('map',v.map.items,v.map.sites,v.status);
   assert.ok(v.map.ok&&v.map.baked&&v.map.items>200);
   assert.ok(v.map.w>100&&v.map.h>100);
   assert.equal(v.map.range,18);assert.equal(v.map.headingUp,true);
 };
 const checkDrop=({radar,b,status})=>{
   assert.equal(radar.objective.kind,'dropped');
   assert.deepEqual([radar.objective.x,radar.objective.z],[b.loose[0],b.loose[2]]);
   assert.match(status,/掉落/);
 };
 assert.deepEqual(await p.locator('button[data-battle]').evaluateAll(bs=>bs.map(b=>b.dataset.battle)),['ruins','quarter']);
 await quarter();
 assert.equal(await p.textContent('#allyCount'),'4');
 for(let i=0;i<4;i++)await p.click('#allyMinus');
 assert.ok(await p.locator('#allyMinus').isDisabled());
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:90000});
 await quarter();
 assert.equal(await p.textContent('#squadSize'),'1 对 5');
 await shot('solo-lobby');await start();
 const solo=await step(2);checkMap(solo);
 assert.deepEqual([solo.b.blueLive,solo.b.redLive,solo.radar.friends.length,solo.map.sites],[1,5,0,2]);
 assert.equal(solo.radar.objective.owner,'你');await show('solo');
 assert.equal(await p.locator('#bombMarkers span:not([hidden])').count(),0);
 const frame=await p.evaluate(()=>{
   const t=window.__tactical,old=t.player.yaw;
   t.player.yaw+=Math.PI/2;t.minimapStep(.15);
   const c=t.minimapPlayer(),m=t.minimapState(),near=t.minimapSample(c.x,c.z);
   const far=t.minimapSample(c.x+19,c.z);
   t.player.yaw=old;t.minimapStep(.15);
   return {c,m,near,far};
 });
 assert.equal(frame.m.bakeCount,solo.map.bakeCount);
 assert.equal(frame.c.sx,frame.m.w/2);assert.equal(frame.c.sy,frame.m.h/2);
 assert.equal(frame.far,null);assert(frame.near.a===255&&frame.near.g>frame.near.r);
 assert.equal((await step(1,'die')).b.reason,'进攻方全灭');
 assert.equal((await step(73)).b.round,2);
 await step(7,'A');await p.keyboard.down('e');const armed=await step(71);await p.keyboard.up('e');
 assert.equal(armed.radar.objective.kind,'planted');
 assert.equal(await p.locator('#bombMarkers span:not([hidden]):not(.partner)').count(),0);
 assert.equal((await step(2,'die')).b.phase,'armed');
 assert.equal((await step(801)).b.reason,'装置引爆');
 await step(74);await step(1,'die');const defense=await step(75);
 assert.equal(defense.b.attacking,false);
 assert.equal(defense.radar.objective,null);
 checkDrop(await step(2,'carrierDown'));
 await show('dropped');await exit();await quarter();
 for(let i=0;i<2;i++)await p.click('#allyPlus');
 assert.equal(await p.textContent('#squadSize'),'3 对 5');await start();
 const group=await step(4);assert.equal(group.radar.friends.length,2);
 const hit=await step(45,'casualty');
 assert.equal(hit.radar.friends.length,1);assert.equal(hit.radar.fallen.length,1);
 assert.equal(hit.radar.fallen[0].x,hit.sites[0].x);await show('fallen');
 const drop=await step(3,'die');checkDrop(drop);await show('spectate-drop');
 const observer=await p.evaluate(()=>{
   const t=window.__tactical;t.minimapStep(.15);
   const a=t.demolitionActors().blue.find(x=>!x.dead);
   return {frame:t.minimapPlayer(),p:a.group.position.toArray(),foes:t.minimapEnemies()};
 });
 assert.equal(observer.frame.x,observer.p[0]);assert.equal(observer.frame.z,observer.p[2]);
 assert.deepEqual(observer.foes,[]);
 const recovered=await step(2,'recover');assert.equal(recovered.radar.objective.owner,'青禾');
 assert.deepEqual(recovered.radar.fallen,hit.radar.fallen);
 await step(2,'wipe');
 const fresh=await step(72);assert.equal(fresh.radar.round,2);assert.deepEqual(fresh.radar.fallen,[]);
 await exit();await p.click('#allyPlus');await p.click('#allyPlus');
 assert.ok(await p.locator('#allyPlus').isDisabled());
 await p.click('button[data-battle=ruins]');assert.ok(await p.locator('#squadFormat').isHidden());
 await start();const ruins=await step(4);checkMap(ruins);
 assert.equal(ruins.radar,null);assert.equal(ruins.map.sites,0);
 assert.ok(await p.locator('#mmStatus').isHidden());await show('ruins');
 assert.equal(ruins.map.underground,false);
 const thrown=await p.evaluate(()=>{
   const t=window.__tactical,a=t.sfx,events=[],sample=a._sample.bind(a);
   t.player.pos.set(0,0,9);t.player.yaw=.38;t.clearSwitch();
   a.updateListener({x:0,y:1.62,z:9},t.player.yaw);
   const ammo=t.getAmmo();
   a._sample=(id,o)=>{events.push(id);return sample(id,o)};
   try{
     if(!t.dropWeapon())throw Error('drop');
     const frames=[0,.26,.26,.04,1,3].map(dt=>{
       t.stepGroundItems(dt);const gun=t.groundItems().find(v=>!v.enemyDrop);
       return {...gun,hits:events.filter(id=>id==='rifle_land').length};
     });
     const last=frames.at(-1);
     t.player.pos.set(last.x,last.deckY,last.z);t.stepGroundItems(.01);
     return {ammo,frames,events,picked:t.getAmmo(),empty:t.emptySlotState()};
   }finally{a._sample=sample}
 });
 assert(!thrown.events.includes('sw_dryfire'));
 assert.deepEqual(thrown.frames.map(v=>v.hits),[0,0,1,1,1,1]);
 for(const f of thrown.frames)assert.deepEqual(f.rotation,[0,.38,0]);
 assert.deepEqual(thrown.frames[2].worldPosition,thrown.frames.at(-1).worldPosition);
 assert.deepEqual(thrown.ammo,thrown.picked);assert(!thrown.empty.primary);
 const vault=await p.evaluate(()=>{
   const t=window.__tactical;t.player.pos.set(2,-16.2,10);t.minimapStep(.05);return t.minimapState();
 });
 assert.equal(vault.underground,true);assert.equal(vault.bakeCount,ruins.map.bakeCount);await show('vault');
 assert.deepEqual(errors,[]);
 console.log('PASS solo, team, casualty, dropped and recovered device, swap, both minimaps');
}finally{await browser.close()}
