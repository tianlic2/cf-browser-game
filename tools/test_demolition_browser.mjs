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
 await p.click('button[data-battle=quarter]',{timeout:5000});
 await shot('lobby');
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:90000});
 console.log(await p.evaluate(()=>{const t=window.__tactical;t.freezeEnemies(true);return t.demolitionState()}));
 const markings=await p.evaluate(()=>{
   const {blue,red}=window.__tactical.demolitionActors();
   return [blue,red].map(team=>[...new Set(team.map(a=>a.group.getObjectByName('enemy-yellow-outline')?
     'shell':a.rig.band.value.getHexString()))]);
 });
 assert.deepEqual(markings,[['37c1ff'],['cb4922']]);
 await shot('home');
 const initial=await p.evaluate(()=>window.__tactical.player.pos.toArray());
 await p.keyboard.down('w');await p.waitForTimeout(540);await p.keyboard.up('w');
 assert.ok(await p.evaluate(([x,y,z])=>{const pos=window.__tactical.player.pos;return Math.hypot(pos.x-x,pos.z-z)>.15},initial));
 await p.mouse.click(635,403);
 assert.ok(await p.evaluate(()=>{const w=window.__tactical.WEAPON_STATE;return w.mag<w.magSize}));
 await p.keyboard.press('r');
 await p.evaluate(()=>{const t=window.__tactical;t.pause();for(let i=0;i<95;i++)t.simulationStep(.05);t.resume()});
 assert.ok(await p.evaluate(()=>{const w=window.__tactical.WEAPON_STATE;return w.mag===w.magSize}));
 const step=async(frames,action='')=>p.evaluate(([frames,action])=>{
   const t=window.__tactical;t.pause();
   const {blue,red,sites,nav}=t.demolitionActors(),player=t.player;
   if(action==='nav'){
     for(const s of sites){
       nav.update(s);
       for(const p of [player.pos,...[...red,...blue].map(a=>a.group.position),...sites]){
         const i=nav.nearest(p.x,p.z,p.y);
         if(i<0||nav.distance[i]<0)throw Error('Disconnected '+JSON.stringify(p)+' to '+s.id);
       }
     }
   }
   const atSite=(p,i)=>{const s=sites[i];p.set(s.x,s.y,s.z)};
   if(action==='A')atSite(player.pos,0);
   if(action==='drop')t.killSelf();
   if(action==='pickup')blue[0].group.position.fromArray(t.demolitionState().loose);
   if(action==='wipe'){for(const a of blue)a.takeDamage(2000);if(player.hp>0)t.killSelf()}
   if(action==='defuse')atSite(red[0].group.position,0);
   if(action==='win')for(const a of red)a.takeDamage(2000);
   if(action==='botPlant')atSite(red[0].group.position,1);
   if(action==='B')atSite(player.pos,1);
   if(action==='auto')t.freezeEnemies(false);
   if(action==='stop')t.freezeEnemies(true);
   const old=new Set(t.sfx._scheduled);
   for(let i=0;i<frames;i++)t.simulationStep(.05);
   const key=action==='defuse'?'ui_switch':frames===23&&t.demolitionState().task==='安装'?'ui_click':null;
   if(key){
     const sounds=[...t.sfx._scheduled].filter(h=>!old.has(h)&&h.method==='prop'&&h.panner&&
       t.sfx._buffers.get(key).includes(h.src.buffer));
     if(!sounds.length)throw Error('Missing spatial device sound '+key);
   }
   return {...t.demolitionState(),hp:player.hp,state:t.gameMenuState(),pos:player.pos.toArray(),
     bots:[...blue,...red].map(a=>[a.name,a.dead,...a.group.position.toArray().map(Math.round),a.mag])};
 },[frames,action]);
 const check=async(n,a)=>{const v=await step(n,a);console.log(a,n,v.round,v.phase,v.score,v.clock.toFixed(1),v.reason,v.task,v.hp,v.blueLive,v.redLive,v.state.state,v.carrier);return v};
 assert.equal((await check(1,'nav')).bots.length,9);
 await check(24,'A');await p.keyboard.down('e');
 assert.equal((await check(23)).task,'安装');await p.keyboard.up('e');
 assert.equal((await check(1)).work,0);
 await p.keyboard.down('e');assert.equal((await check(66)).phase,'armed');await p.keyboard.up('e');
 assert.equal((await check(3,'wipe')).phase,'armed');
 assert.equal((await check(102,'defuse')).reason,'装置已拆除');
 assert.equal((await check(70)).round,2);
 assert.ok((await check(82,'drop')).loose);
 await p.evaluate(()=>window.__tactical.resume());await shot('spectate');await p.keyboard.press('Space');
 assert.ok(await p.locator('#spectator').isVisible());
 assert.equal((await check(2,'pickup')).carrier,'隼');
 assert.equal((await check(2,'wipe')).reason,'进攻方全灭');
 await check(85);await check(5,'A');await p.keyboard.down('e');await check(70);await p.keyboard.up('e');
 assert.equal((await check(805,'wipe')).reason,'装置引爆');
 assert.equal((await check(70)).attacking,false);
 assert.equal((await check(70,'botPlant')).site,'B');await check(1,'B');
 await p.keyboard.down('e');assert.equal((await check(102)).reason,'装置已拆除');await p.keyboard.up('e');
 await check(70);await check(2,'win');await check(70);await check(2,'win');
 const final=await check(70);assert.equal(final.state.state,'over');assert.deepEqual(final.score,[4,2]);
 await p.evaluate(()=>window.__tactical.resume());await shot('result');
 await p.click('#goLobbyBtn');await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical.gameMenuState().state==='playing');
 const start=await check(2,'auto');
 const moving=await check(98);
 assert.ok(moving.bots.some((bot,i)=>Math.abs(bot[4]-start.bots[i][4])>5));
 await p.evaluate(()=>window.__tactical.resume());await shot('squad');
 await check(240);
 // Four opponents cleared, last one out of sight. A teammate must recover
 // the objective, navigate to a site and install it without scripted motion.
 await p.evaluate(()=>{
   const t=window.__tactical;t.quitMatchToLobby();t.resume();
 });
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical.gameMenuState().state==='playing');
 const autonomous=await p.evaluate(()=>{
   const t=window.__tactical;t.pause();
   const {blue,red}=t.demolitionActors();
   red.forEach((a,i)=>{if(i)a.takeDamage(1000);else{a.blindT=100;a.fireRange=0}});
   t.killSelf();
   for(let i=0;i<1680&&!t.demolitionState().planted;i++)t.simulationStep(.05);
   const result=t.demolitionState();
   return {result,positions:blue.map(a=>[a.name,...a.group.position.toArray()])};
 });
 console.log('Rescue',JSON.stringify(autonomous));assert.ok(autonomous.result.planted);
 await p.evaluate(()=>window.__tactical.resume());await shot('armed');
 const retake=await p.evaluate(()=>{
   const t=window.__tactical;t.pause();const {blue,red,sites}=t.demolitionActors();
   const s=sites.find(s=>s.id===t.demolitionState().site);
   blue.forEach(a=>a.takeDamage(2000));red[0].blindT=0;
   red[0].group.position.set(s.x,s.y,s.z);
   for(let i=0;i<820&&t.demolitionState().phase==='armed';i++)t.simulationStep(.05);
   return {reason:t.demolitionState().reason,position:red[0].group.position.toArray()};
 });
 console.log('Retake',retake);assert.equal(retake.reason,'装置已拆除');
 await p.evaluate(()=>{const t=window.__tactical;t.quitMatchToLobby();t.resume()});
 const switchTo=async id=>{
   await p.click('button[data-battle='+id+']');await p.click('#startBtn');
   await p.waitForFunction(()=>window.__tactical.gameMenuState().state==='playing',null,{timeout:90000});
   assert.equal(await p.evaluate(()=>window.__tactical.mapState().id),id);
   await shot('return-'+id);
 };
 await switchTo('ruins');assert.equal(await p.locator('#bombHud').isVisible(),false);
 await p.evaluate(()=>window.__tactical.quitMatchToLobby());
 await switchTo('quarter');assert.equal(await p.locator('#bombHud').isVisible(),true);
 assert.equal((await check(1,'stop')).round,1);
 await check(1960);
 assert.equal((await check(154,'auto')).reason,'守住两处目标');
 {
   await p.evaluate(()=>{const t=window.__tactical;t.quitMatchToLobby();t.resume()});
   await switchTo('quarter');
   const summary=await p.evaluate(()=>{const t=window.__tactical;t.freezeEnemies(true);return t.mapState()});
   assert.equal(summary.id,'quarter');assert.equal(summary.colliders,1541);
   assert.ok(summary.obstacles>10);
   await shot('town');
   const data=await p.evaluate(()=>window.__tactical.demolitionActors().sites);
   console.log('SITES',JSON.stringify(data));
   assert.deepEqual(data.map(s=>s.cells.length),[4,5]);
   await check(1,'nav');
   await p.evaluate(()=>window.__tactical.resume());
   const before=await p.evaluate(()=>window.__tactical.player.pos.toArray());
   await p.keyboard.down('w');const after=await check(8);await p.keyboard.up('w');
   assert.ok(Math.hypot(before[0]-after.pos[0],before[2]-after.pos[2])>.4);
   assert.ok(Math.abs(before[1]-after.pos[1])<.04);
   await p.evaluate(()=>window.__tactical.resume());
   for(const s of data){
     await p.evaluate(s=>{const t=window.__tactical;t.player.pos.set(s.x,s.y,s.z);t.player.yaw=s.id==='A'?2.75:-2.59;t.player.pitch=-.07},s);
     await shot('town'+s.id);
     await p.keyboard.down('e');assert.equal((await check(74)).site,s.id);await p.keyboard.up('e');
     await check(1,'win');await check(72);await p.evaluate(()=>window.__tactical.resume());
   }
   await p.evaluate(()=>window.__tactical.freezeEnemies(false));
   console.log('play',JSON.stringify(await check(240)));
   await p.evaluate(()=>window.__tactical.resume());await shot('play');
   await p.evaluate(()=>window.__tactical.quitMatchToLobby());
   assert.ok(!Array.from(loaded).some(path=>/\.bsp|assets\/classic\/blacktown/i.test(path)));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
