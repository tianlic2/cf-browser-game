const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createProgress,axeCards} from '../scripts/progression.js';
import {editionPacks} from '../scripts/editions/catalog.js';
import {renderCard} from './render_public_edition_cards.mjs';
// Bake to a staging directory first. Run again without this flag on the
// assembled site to check the delivered images and all gameplay states.
const baking=process.env.CF_RENDER_CARDS==='1';
assert(!baking||!process.env.CF_LIVE);
const fx=Number(process.env.CF_EDITION_FX??2);
assert([0,1,2].includes(fx));
const root=resolve(process.env.CF_PUBLIC_ROOT||'/private/tmp/cf-public-release');
const out=resolve(process.env.CF_EDITION_OUT||'artifacts/public-editions');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(String(e))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-750))}});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 p.on('request',r=>{if(/assets\/local\/|kukri_dragon|m4_ironbeast|\/models\/skins\//.test(r.url()))errors.push(r.url())});
 // Exercise the existing Lv.5 collection and the unpainted comparison rifle.
 const fixture=createProgress({getItem:()=>JSON.stringify({
   version:1,xp:{ak:7000,cfv_m4a1:7000,barrett:7000,cfv_deagle:7000},looks:{'cfv_m4a1/stock':1},fx
 })});
 const save=JSON.parse(fixture.exportSave());
 for(const c of axeCards)save.owned[c.key]={star:0,cores:0,combat:0};
 await p.addInitScript(({save,packs})=>{
   localStorage.setItem('undertow.weapon-progress.v1',JSON.stringify(save));
   localStorage.setItem('cf.backpackLoadouts.v1',JSON.stringify(packs));
 },{save,packs:[null,null,null,...editionPacks.map(({skin})=>({meleeSkin:skin}))]});
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
   HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
   document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 if(!process.env.CF_LIVE)await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'/');let file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(baking&&relative.startsWith('/assets/edition-cards/'))return r.fulfill({status:204});
 if(u.hostname!=='tianlic2.github.io'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto('https://tianlic2.github.io/cf-browser-game/?debug&debugAutoStart=1&debugMap=ruins&debugMode=tdm');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='ruins' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(900);
 await p.evaluate(()=>__tactical.pause());
 const tick=n=>p.evaluate(n=>{for(let i=0;i<n;i++)__tactical.simulationStep(.025)},n);
 const checks={};
 // The south spawn has a level approach. The former test point now
 // overlaps courtyard cover, which returns thrown gear to the player's feet.
 const strip=[0,34];
 const spawn=await p.evaluate(()=>__tactical.player.pos.toArray());
 const names=['classic','stock','stock','imperial','eclipse','aurora','thunder','imperial'];
 const axeAwards={imperial:'imperial-moon-award',eclipse:'eclipse-award',aurora:'aurora-award',thunder:'thunder-strike'};
 const primaries=['ak','cfv_m4a1','barrett','cfv_m4a1','ak','cfv_m4a1','cfv_m4a1','barrett'];
 const kit=n=>[primaries[n-1],'cfv_deagle','knife'];
 const cards=new Set(),finishes=new Set();
 async function backpack(n){
   await p.locator('.bp-item[data-bp="'+(n-1)+'"]').hover({timeout:6000});
   const pictures=await p.evaluate(async n=>{
     const s=__tactical.backpackState();
     if(!s.open||s.previewBp!==n-1)throw new Error('Backpack preview inactive: '+n);
     return Promise.all(['primary','secondary','melee'].map(async slot=>{
       const card=document.querySelector('#bpLoadout .bp-slot-'+slot),img=card?.querySelector('img');
       if(!img)throw new Error('Missing image: '+n+' '+slot);
       await img.decode();
       if(!img.isConnected||!img.naturalWidth||!img.naturalHeight||!img.getClientRects().length)
         throw new Error('Invalid card: '+n+' '+slot);
       return {id:card.dataset.weapon,url:img.currentSrc,width:img.naturalWidth,height:img.naturalHeight};
     }));
   },n);
   for(const [i,id] of kit(n).entries()){
     const key=id+'-'+names[n-1];
     assert.equal(pictures[i].id,id);
     if(id==='knife'||id==='ak')assert.equal(pictures[i].url,new URL('assets/edition-cards/'+key+'.webp?v=alloy1',p.url()).href);
     else assert.ok(pictures[i].url.startsWith('data:image/png;base64,')&&pictures[i].width===512);
     cards.add(key);
   }
   checks['backpack-'+n]=pictures;
   await render();
   await p.screenshot({path:resolve(out,'backpack-'+n+'.png'),animations:'disabled'});
 }
 // The loop is paused for deterministic animation frames. Refresh both passes
 // explicitly, including before a browser screenshot of the DOM backpack.
 function render(capture=false){
   return p.evaluate(capture=>{
     const t=__tactical,{renderer:r,scene,camera,vmScene,vmCamera}=t;
     camera.updateMatrixWorld(true);r.info.reset();r.setRenderTarget(null);r.clear();r.render(scene,camera);r.clearDepth();r.render(vmScene,vmCamera);
     if(!capture)return;
     const mats=[],awards=[],atelier=[];
     scene.traverseVisible(o=>{if(/-award$|thunder-strike/.test(o.name))awards.push(o.name)});
     vmScene.traverseVisible(o=>{
       const name=o.material?.name;
       if(name)mats.push(name);
       if(!name?.includes('-atelier-'))return;
       const a=o.geometry?.attributes.atelierPos;
       if(!a||a.itemSize!==3||a.count!==o.geometry.attributes.position.count||!a.array.every(Number.isFinite))
         throw new Error('Invalid view projection: '+name);
       atelier.push({name,count:a.count});
     });
     return {bp:t.backpackState().curBp+1,id:t.curId(),skin:t.skinState().cur,mats,awards,atelier,
       gl:r.getContext().getError(),image:r.domElement.toDataURL('image/jpeg',.94).split(',')[1]};
   },capture);
 }
 async function frame(name,n,k){
   const {image,...stat}=await render(true);
   console.log(name,stat.bp,stat.id,stat.skin,stat.mats.join(' '),stat.gl);
   await writeFile(resolve(out,name+'.jpg'),Buffer.from(image,'base64'));checks[name]=stat;
   const id=kit(n)[k-1],skin=names[n-1];
   assert.equal(stat.bp,n);assert.equal(stat.id,id);assert.equal(stat.skin,skin);
   // Stock weapons retain baked vertex attributes. Only the visible material
   // determines whether the premium finish is still mounted.
   const visible=[...new Set(stat.atelier.map(m=>m.name))];
   assert.deepEqual(visible,n===2?[]:[skin+'-atelier-'+id],name);
   if(n!==2)finishes.add(id+'-'+skin);
   assert.equal(stat.gl,0);return stat;
 }
 async function playFrames(){
   // Use the production pass for the weapon FOV, view lighting and (for
   // Aurora) the scene colour copied between the world and first-person pass.
   await p.evaluate(async fx=>{
     const t=__tactical;
     t.resume();
     for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
     t.pause();
     if(fx&&t.skinState().cur==='aurora'){
       let captured=false;
       t.vmScene.traverseVisible(o=>{
         const u=o.material?.print;
         if(u?.crystalFrame?.value&&u.crystalSize.value.x>0)captured=true;
       });
       if(!captured)throw Error('No current scene texture on crystal finish');
     }
   },fx);
 }
 async function fireReload(n,k){
   const current=()=>p.evaluate(()=>({...__tactical.getAmmo(),reloading:__tactical.isReloading()}));
   const before=await current();
   await p.mouse.down();await tick(1);await p.mouse.up();await tick(2);
   const fired=await current();
   assert.equal(fired.mag,before.mag-1);
   await tick(69);
   await p.keyboard.press('r');await tick(23);
   assert.equal((await current()).reloading,true);
   await frame(n+'-'+k+'-reload',n,k);
   await tick(173);
   const end=await current();
   assert.equal(end.reloading,false);assert.equal(end.mag,before.mag);
   checks[n+'-'+k+'-ammo']=[before.mag,fired.mag,end.mag];
 }
 async function dropAndRecover(){
   await p.keyboard.press('g');await tick(27);
   const dropped=await p.evaluate(()=>{
     const t=__tactical,item=t.groundItems().find(it=>!it.enemyDrop&&it.slotKind==='primary');
     if(!item||item.inFlight||!item.inScene||!t.emptySlotState().primary)throw new Error('Primary did not land');
     // Locate this exact drop by its reported root position, excluding other
     // guns with the same skin carried by enemies elsewhere in the scene.
     const root=t.scene.children.find(o=>o.position.toArray().every((v,i)=>Math.abs(v-item.worldPosition[i])<.001));
     const mats=[];
     root?.traverseVisible(o=>{
       if(o.material?.name?.includes('-atelier-')&&o.geometry.attributes.atelierPos?.count===o.geometry.attributes.position.count)
         mats.push([o.name,o.material.name,!!o.material.normalMap,!!o.material.roughnessMap]);
     });
     t.player.pitch=-.82;
     return {item,mats};
   });
   checks.drop=dropped;
   assert.equal(dropped.item.id,'cfv_m4a1');assert.equal(dropped.item.skin,'imperial');
   // The dropped workshop model preserves each independently moving part.
   assert.deepEqual(dropped.mats.sort(),['action','magazine','receiver'].map(
     part=>[part,'imperial-atelier-cfv_m4a1',true,true]));
   await tick(4);await frame('4-dropped',4,2);
   await p.keyboard.down('w');await tick(9);await p.keyboard.up('w');await tick(55);
   const picked=await p.evaluate(()=>{
     const t=__tactical;
     t.player.pitch=-.081;
     return {held:t.backpackState().life.primary,remaining:t.groundItems().filter(it=>!it.enemyDrop).length};
   });
   assert.deepEqual(picked,{held:{id:'cfv_m4a1',skin:'imperial',lv:5},remaining:0});
   checks.pickup=picked;
   await tick(4);await frame('4-picked-up',4,1);
 }
 await tick(55);
 assert.deepEqual(await p.evaluate(()=>__tactical.backpackState().skins),names);
 for(const n of [4,5,6,7,8,2]){
   await p.evaluate(pos=>{const t=__tactical;t.setActed(false);t.player.pos.fromArray(pos)},spawn);
   await tick(2);
   await p.keyboard.press('b');
   if(n!==2&&!baking)await backpack(n);
   await p.keyboard.press(String(n));await tick(65);
   await p.evaluate(([x,z])=>{
     const t=__tactical;t.player.pos.set(x,.0254,z);t.player.vel.set(0,0,0);
     t.camera.position.copy(t.player.pos);t.camera.position.y+=t.player.eyeH;
     t.player.yaw=Math.PI;t.player.pitch=-.081;
   },strip);
   await tick(24);
   for(const k of [1,2,3]){
     await p.keyboard.press(String(k));await tick(60);
     if(!baking)await playFrames();
     const f=await frame(n+'-'+k,n,k);
     const applied=f.mats.some(m=>m.startsWith(names[n-1]+'-'));
     assert.equal(applied,n!==2);
     if(baking){
       const key=f.id+'-'+f.skin;
       if(n!==2&&!cards.has(key)){
         const image=await p.evaluate(renderCard,{id:f.id,skin:f.skin});
         await writeFile(resolve(out,key+'.webp'),Buffer.from(image,'base64'));
         cards.add(key);
       }
       continue;
     }
     if(n===4&&k===1)await dropAndRecover();
     if(k<3&&(n!==8||k===1))await fireReload(n,k);
     if(k===3){
       const before=await p.evaluate(([x,z])=>{
         const t=__tactical;let e;
         t.scene.traverse(o=>{if(o.userData.enemy&&!o.userData.enemy.dead)e=o.userData.enemy});
         t.player.pos.set(x,.0254,z);t.player.yaw=Math.PI;t.player.pitch=-.081;
         // The pickup test moved the player. With RAF paused, the normal
         // camera-follow pass won't run between placement and the sweep.
         t.player.vel.set(0,0,0);
         t.camera.position.copy(t.player.pos);t.camera.position.y+=t.player.eyeH;
         e.group.position.set(x,.0254,z+1.25);e.group.rotation.y=Math.PI;e.group.updateMatrixWorld(true);
         e.health=1;window.actor=e;t.simulationStep(.025);t.camera.updateMatrixWorld(true);
         return t.weaponProgress();
       },strip);
       // Pack 8 repeats the imperial skin. Cover a heavy strike as well as
       // light attacks and use pack 2 as the stock axe negative control.
       const heavy=n===8,button=heavy?'right':'left';
       await p.mouse.down({button});await tick(2);await p.mouse.up({button});await tick(heavy?17:6);
       const hit=await frame(n+'-hit',n,k);
       assert(await p.evaluate(()=>actor.dead));
       const expected=fx&&axeAwards[hit.skin];
       assert.equal(hit.mats.includes('thunder-sweep'),!!expected);
       assert.deepEqual(hit.awards,expected?[expected]:[]);
       if(expected){
         const image=await p.evaluate(async name=>{
           const t=__tactical,feet=actor.group.position.clone();
           // Let the badge open and the body fall. Capture the actual composite,
           // including the first-person pass, separately from the swing trail.
           for(let i=0;i<10;i++)t.simulationStep(.025);
           t.resume();await new Promise(requestAnimationFrame);t.pause();
           let at;
           t.scene.traverseVisible(o=>{if(o.name===name)at=o.position});
           if(!at||Math.hypot(at.x-feet.x,at.z-feet.z)>.01)throw Error('Misplaced '+name);
           return t.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
         },expected);
         await writeFile(resolve(out,n+'-award.jpg'),Buffer.from(image,'base64'));
       }
       const progress=await p.evaluate(()=>__tactical.weaponProgress());
       assert.deepEqual(progress.xp,before.xp);
       assert.equal(progress.stage,before.stage);
       await tick(54);
       const after=await frame(n+'-clear',n,k);
       assert(!after.awards.length&&!after.mats.includes('thunder-sweep'));
     }
   }
 }
 // One real bullet through the live damage and enemy death path must
 // credit the M4, independently of the preceding axe eliminations.
 await p.keyboard.press('1');await tick(65);
 const xp=await p.evaluate(([x,z])=>{
   const t=__tactical;let e;
   t.scene.traverse(o=>{if(o.userData.enemy&&!o.userData.enemy.dead)e=o.userData.enemy});
   t.player.pos.set(x,0,z);t.player.yaw=Math.PI;t.player.pitch=-.20;
   t.camera.position.copy(t.player.pos);t.camera.position.y+=t.player.eyeH;
   e.group.position.set(x,0,z+1.8);e.group.rotation.y=Math.PI;e.health=1;
   e.group.updateMatrixWorld(true);t.simulationStep(.025);t.camera.updateMatrixWorld(true);
   return t.weaponProgress().xp;
 },strip);
 await p.mouse.down();await tick(1);await p.mouse.up();await tick(4);
 const credited=await p.evaluate(()=>__tactical.weaponProgress().xp);
 assert.ok(credited.cfv_m4a1>=xp.cfv_m4a1+100,JSON.stringify({xp,credited}));
 assert.equal(credited.cfv_deagle,xp.cfv_deagle);
 assert.equal(cards.size,13);assert.deepEqual(finishes,cards);
 checks.combinations=[...cards].sort();
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 assert.deepEqual(errors,[]);
 await writeFile(resolve(out,'checks.json'),JSON.stringify(checks,null,2));
 console.log(baking?'Baked 13 edition cards':'PASS public editions');
}finally{await browser.close()}
