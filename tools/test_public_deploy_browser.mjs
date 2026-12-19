// Start from the public tree. No debug flags, no live URL.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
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

 await p.goto('http://127.0.0.1:8050/',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:50000});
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
 await p.screenshot({path:resolve(out,'lobby.jpg'),quality:94});
 await p.locator('#startBtn').click();
 // Pointer lock can expose the HUD before map construction has finished.
 await p.waitForFunction(()=>{
   const screen=document.getElementById('mapLoadScreen');
   return screen.classList.contains('is-error') || (screen.dataset.map && screen.classList.contains('hidden') &&
     document.querySelector('#hud:not(.hidden) #roundTime') && document.querySelector('#menu.hidden'));
 },null,{polling:150,timeout:180000});
 const match=await p.evaluate(()=>{
   const text=id=>document.getElementById(id).textContent.trim();
   return {map:document.getElementById('mapLoadScreen').dataset.map,name:text('mapLoadName'),
     status:text('mapLoadStatus'),detail:text('mapLoadDetail'),clock:text('roundTime'),
     blue:text('teamScoreVal'),red:text('enemyScoreVal'),enemies:Number(text('enemyNumVal'))};
 });
 await p.screenshot({path:resolve(out,'match.jpg'),quality:94});
 await writeFile(resolve(out,'checks.json'),JSON.stringify({lobby,match,fonts,errors,loaded:[...loaded]},null,2));
 assert.deepEqual(errors,[]);
 assert.equal(match.map,'ruins');
 assert.match(await p.locator('#mapLoadScreen .boot-grid').evaluate(el=>getComputedStyle(el).backgroundImage),/palace-load\.webp/);
 assert.equal(match.name,lobby.map);
 assert.equal(match.status,'地图已就绪',match.detail);
 assert.match(match.clock,/^\d{1,2}:\d{2}$/);
 assert.match(match.blue,/^\d+$/);
 assert.match(match.red,/^\d+$/);
 assert.ok(match.enemies>0,'Missing TDM opponents');
 assert.deepEqual(await p.evaluate(()=>({
   mapVisible:!!document.querySelector('#minimap')?.getClientRects().length,
   hints:document.querySelectorAll('.match-hint,.match-keys').length,
   crests:document.querySelectorAll('.match-strip svg.rb-team').length,
   name:document.getElementById('combatName').textContent,
   hp:document.getElementById('hpFill').getAttribute('aria-valuenow'),
   pips:document.querySelectorAll('#magPips i:not(.off)').length,
 })),{mapVisible:false,hints:0,crests:2,name:'试装员',
      hp:await p.locator('#hpVal').textContent(),pips:Number(await p.locator('#ammoMag').textContent())});
 assert.ok(loaded.has('assets/ui/field/index-digits.woff'));
 assert(!fonts.some(x=>x[1]==='error'));
 assert.ok(loaded.has('scripts/ruins_map.js'));
 for(const id of ['landscape','dragons'])assert.ok(loaded.has('assets/lingyin/palace-'+id+'.webp'));
 for(const path of loaded)assert.doesNotMatch(path,/hall-preview|lotus-mural|ruins_(?:ward|icon|lotus|reclining|palace_icon|palace_relic)/);
 for (const phase of ['boot','lobby','load']) {
   const path='assets/ui/field/palace-'+phase+'.webp';
   assert.ok(loaded.has(path),path);
   assert.ok(await p.evaluate(async url=>{
     const art=new Image();
     art.src=url;
     await art.decode();
     return art.naturalWidth>=1600 && Math.abs(art.naturalWidth/art.naturalHeight-16/9)<.01;
   },'./'+path),phase+' artwork decodes as a widescreen image');
 }
 for(const path of loaded){
   assert.doesNotMatch(path,/^(?:assets\/(?:local|classic|bio)\/|models\/|audio\/(?!original\/)|assets\/map-posters\/(?!ruins\.jpg$)|assets\/ui\/field\/ops-(?:transport|blacktown|lingyin)\.)/);
   assert.doesNotMatch(path,/^scripts\/(?:transport_(?!geometry_index\.js$)|classic_map\.|blacktown_|lingyin_|zone13_|bio_|browse_|multiplayer\.)/);
 }
 console.log('PASS from nickname to ruins team deathmatch',match);
}finally{await browser.close()}
