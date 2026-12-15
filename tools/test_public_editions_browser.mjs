import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||'/private/tmp/cf-public-release');
const out=resolve(process.env.CF_EDITION_OUT||'artifacts/public-editions');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(String(e))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-750))}});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 p.on('request',r=>{if(/assets\/local\/(?!fox_npc)|kukri_dragon|m4_ironbeast|\/models\/skins\//.test(r.url()))errors.push(r.url())});
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
   HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
   document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 if(!process.env.CF_LIVE)await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'/');let file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(u.hostname!=='tianlic2.github.io'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto('https://tianlic2.github.io/cf-browser-game/?debug&debugAutoStart=1&debugMap=transport&debugMode=tdm');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(900);
 await p.evaluate(()=>__tactical.pause());
 const tick=n=>p.evaluate(n=>{for(let i=0;i<n;i++)__tactical.simulationStep(.025)},n);
 const checks={};
 const spawn=await p.evaluate(()=>__tactical.player.pos.toArray());
 async function frame(name){
   const {image,...stat}=await p.evaluate(()=>{
     const t=__tactical,{renderer:r,scene,camera,vmScene,vmCamera}=t;
     camera.updateMatrixWorld(true);r.info.reset();r.setRenderTarget(null);r.clear();r.render(scene,camera);r.clearDepth();r.render(vmScene,vmCamera);
     const mats=[],awards=[];
     scene.traverseVisible(o=>{if(/-award$|thunder-strike/.test(o.name))awards.push(o.name)});
     vmScene.traverseVisible(o=>{if(o.material?.name)mats.push(o.material.name)});
     return {bp:t.backpackState().curBp+1,id:t.curId(),skin:t.skinState().cur,mats,awards,
       gl:r.getContext().getError(),image:r.domElement.toDataURL('image/jpeg',.94).split(',')[1]};
   });
   console.log(name,stat.bp,stat.id,stat.skin,stat.mats.join(' '),stat.gl);
   await writeFile(resolve(out,name+'.jpg'),Buffer.from(image,'base64'));checks[name]=stat;
   assert.equal(stat.gl,0);return stat;
 }
 await tick(55);
 const names=['classic','stock','stock','imperial','eclipse','aurora','thunder','imperial'];
 assert.deepEqual(await p.evaluate(()=>__tactical.backpackState().skins),names);
 for(const n of [4,5,6,7,8,2]){
   await p.evaluate(pos=>{const t=__tactical;t.setActed(false);t.player.pos.fromArray(pos)},spawn);
   await tick(2);
   await p.keyboard.press('b');await p.keyboard.press(String(n));await tick(65);
   await p.evaluate(()=>{
     const t=__tactical;t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);
     t.camera.position.copy(t.player.pos);t.camera.position.y+=t.player.eyeH;
     t.player.yaw=Math.PI;t.player.pitch=-.081;
   });
   await tick(24);
   for(const k of [1,2,3]){
     await p.keyboard.press(String(k));await tick(60);
     const f=await frame(n+'-'+k);
     assert.equal(f.bp,n);assert.equal(f.skin,names[n-1]);
     const applied=f.mats.some(m=>m.startsWith(names[n-1]+'-'));
     assert.equal(applied,n!==2);
     if(n!==2 && k===3){
       await p.evaluate(()=>{
         const t=__tactical;let e;
         t.scene.traverse(o=>{if(o.userData.enemy&&!o.userData.enemy.dead)e=o.userData.enemy});
         t.player.pos.set(7,.0254,-15);t.player.yaw=Math.PI;t.player.pitch=-.081;
         e.group.position.set(7,.0254,-13.75);e.group.rotation.y=Math.PI;e.group.updateMatrixWorld(true);
         e.health=1;window.actor=e;t.simulationStep(.025);t.camera.updateMatrixWorld(true);
       });
       await p.mouse.down();await tick(2);await p.mouse.up();await tick(6);
       const hit=await frame(n+'-hit');
       assert(await p.evaluate(()=>actor.dead));
       assert(hit.mats.includes('thunder-sweep'));
       assert.equal(hit.awards.length,1);
       await tick(54);
       const after=await frame(n+'-clear');
       assert(!after.awards.length&&!after.mats.includes('thunder-sweep'));
     }
   }
 }
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 assert.deepEqual(errors,[]);
 await writeFile(resolve(out,'checks.json'),JSON.stringify(checks,null,2));
 console.log('PASS public editions');
}finally{await browser.close()}
