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
 await p.addInitScript(()=>{let owner=null;
   const random=Math.random;
   Math.random=()=>window.forceAxe ? .99999 : random();Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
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
 // A failed receiver shader still leaves badges and trim in a valid PNG.
 // Measure opaque coverage against the same model in its original finish.
 async function assertGunBodies(guns){
   const coverage=await p.locator('.inventory-item').evaluateAll(async items=>{
     const counts={};
     for(const item of items){
       const {weapon,level}=item.dataset;
       if(!level||Number(level)>4)continue;
       const img=item.querySelector('img');
       await img.decode();
       const canvas=document.createElement('canvas');
       canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
       const ctx=canvas.getContext('2d');
       ctx.drawImage(img,0,0);
       const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
       let solid=0;
       for(let i=3;i<pixels.length;i+=4)if(pixels[i]>100)solid++;
       (counts[weapon]??={})[level]=solid/(canvas.width*canvas.height);
     }
     return counts;
   });
   for(const id of guns){
     const base=coverage[id][1];
     assert.ok(base>.1,id+' base thumbnail');
     for(const tier of [2,3,4])assert.ok(coverage[id][tier]>.85*base,id+' tier '+tier+' missing body');
   }
   assert.deepEqual(errors,[]);
 }
 const testPack=async index=>p.locator('.inventory-pack-tab').nth(index).click();
 const slot=async key=>p.click('.inventory-slot[data-slot="'+key+'"]');
 const item=(id,skin,lv)=>p.locator('.inventory-item[data-weapon="'+id+'"][data-skin="'+skin+'"]'+(lv?'[data-level="'+lv+'"]':''));
 const equip=async(id,skin,lv)=>{const b=item(id,skin,lv);await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.inventory-item.active').count(),1)};
 const storage=()=>p.click('[data-tab="storage"]');
 const packs=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('cf.backpackLoadouts.v1')));
 const full={version:1,xp:{ak:20000,cfv_m4a1:20000,cfv_deagle:20000,barrett:20000},looks:{},fx:2};
 await storage();assert.equal(await p.locator('.inventory-item').count(),3);
 await slot('melee');assert.equal(await p.locator('.inventory-item').count(),1);
 await p.click('[data-tab=play]');await p.click('#openForge');await restore(full);
 const save=await read();
 assert.equal(Object.keys(save.owned).length,34);
 await p.click('[data-tab-v=book]');await p.click('[data-gun=knife]');
 assert.equal(await p.locator('.va-card.va-locked').count(),4);
 await p.click('[data-card="knife.thunder.5"]');assert.ok(await p.isDisabled('#fwEquip'));
 await shot('axe-locked');await p.click('#fwClose');await storage();await slot('primary');
 assert.equal(await p.locator('.inventory-item').count(),27);
 assert.equal(await p.locator('.inventory-item:not(:disabled)').count(),27);
 await assertGunBodies(['ak','cfv_m4a1','barrett']);
 await shot('warehouse');
 await equip('cfv_m4a1','stock',2);await slot('secondary');
 assert.equal(await p.locator('.inventory-item').count(),16);
 await assertGunBodies(['cfv_deagle']);
 await equip('cfv_deagle','thunder',5);
 await slot('melee');assert.equal(await p.locator('.inventory-item').count(),1);
 await testPack(1);await slot('primary');await equip('cfv_m4a1','stock',4);
 await slot('secondary');await equip('cfv_deagle','thunder',7);
 await testPack(2);await slot('primary');await equip('cfv_m4a1','thunder',5);
 await testPack(0);await slot('primary');assert.equal(await item('cfv_m4a1','stock',2).getAttribute('aria-pressed'),'true');
 await p.click('[data-tab=play]');await p.click('#openForge');
 // Force a legendary and the last eligible reward for this isolated test.
 await restore({...save,pity:[9,29,0]});
 await p.evaluate(()=>{window.forceAxe=true;
   try{document.querySelector('[data-count="1"]').click()}finally{window.forceAxe=false}
 });
 const draw=await read();console.log('draw',draw.history[0]);
 assert.equal(draw.history[0],'knife.thunder.5');assert.equal(draw.free,299);
 await p.waitForSelector('#vaNext');await shot('axe-reveal');await p.click('#vaNext');
 await p.click('.va-card');await p.selectOption('#fwPack','0');await p.click('#fwEquip');
 await p.click('#fwClose');await storage();await slot('melee');
 assert.equal(await p.locator('.inventory-item').count(),2);
 assert.equal(await item('knife','thunder').getAttribute('aria-pressed'),'true');await shot('axe-equipped');
 await p.reload();await p.waitForSelector('#menu:not(.hidden) #startBtn',{timeout:90000});
 const b=await packs();assert.equal(b[0].primaryLevel,2);assert.equal(b[0].secondaryLevel,5);assert.equal(b[0].meleeSkin,'thunder');
 assert.equal(b[1].primaryLevel,4);assert.equal(b[1].secondaryLevel,7);assert.equal(b[1].meleeSkin,'stock');assert.equal(b[2].primaryLevel,5);
 await p.click('#startBtn');await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:90000});
 const rows=await p.evaluate(()=>{
   const t=__tactical;t.pause();const rows=[];
   for(const i of [0,1,2,0]){
      t.setActed(false);t.clearSwitch();t.switchBackpack(i);t.clearSwitch();
      const row=[];
      for(const id of ['cfv_m4a1','cfv_deagle','knife']){
        t.switchWeapon(id,true);t.clearSwitch();t.animateWeapon(.016);
        row.push([t.curId(),t.weaponProgress().look,t.WEAPON_STATE.magSize,document.querySelector('#weaponName').textContent]);
      }
      rows.push(row);
   }
   return rows;
 });
 console.log(JSON.stringify(rows));
 assert.deepEqual(rows.map(r=>r[0][1]),[2,4,5,2]);assert.deepEqual(rows.map(r=>r[1][1]),[5,7,4,5]);
 assert.deepEqual(rows.map(r=>r[0][2]),[40,45,50,40]);assert.deepEqual(rows.map(r=>r[1][2]),[22,25,19,22]);
 assert.match(rows[0][2][3],/雷霆/);assert.doesNotMatch(rows[1][2][3],/雷霆/);
 assert.deepEqual(errors,[]);console.log('PASS warehouse, earned axes, cross-pack forms, live stats and persistence');
}finally{await browser.close()}
