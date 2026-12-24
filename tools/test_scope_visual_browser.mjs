// From the public tree, node tools/test_scope_visual_browser.mjs . OUTPUT
// Run against isolated public assets with a real WebGL map and right clicks.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createProgress,key} from '../scripts/progression.js';
const root=resolve(process.argv[2]||'.');
const out=resolve(process.argv[3]||'artifacts/scope-check');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];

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
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 const progress=createProgress({getItem:()=>null,setItem:()=>{}});
 progress.importSave(JSON.stringify({version:1,xp:{ak:20000,cfv_m4a1:20000,cfv_deagle:0,barrett:0}}));
 assert(progress.choose('ak','eclipse',8)&&progress.choose('cfv_m4a1','thunder',7));
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,progress.exportSave()]);
 await p.goto('http://127.0.0.1:8050/?publicDeploy&debug&debugAutoStart=1&debugNoEnemies=1&debugMap=ruins&debugMode=tdm',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='ruins'&&__tactical.gameMenuState().state==='playing',null,{polling:180,timeout:50000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(600);
 // Check world magnification independently of viewmodel centring.
 const right=()=>p.mouse.click(720,450,{button:'right'});
 const reset=()=>p.waitForFunction(()=>!__tactical.scopeStage()&&Math.abs(__tactical.fov()-75)<.05);
 for(const [pack,id,look] of [[4,'ak',8],[6,'cfv_m4a1',7]]){
   const equip=await p.evaluate(i=>{
     const t=__tactical;t.switchBackpack(i);t.clearSwitch();
     return [t.curId(),t.weaponProgress().look];
   },pack);
   assert.deepEqual(equip,[id,look]);
   await reset();
   await right();
   await p.waitForFunction(()=>__tactical.scopeStage()===1&&Math.abs(__tactical.fov()-__tactical.scopeCombatProfile().fov)<.01);
   const info=await p.evaluate(()=>{
     const t=__tactical,f=t.fov(),profile=t.scopeCombatProfile();
     return [Math.tan(75*Math.PI/360)/Math.tan(f*Math.PI/360),profile.singleStage,profile.fov,f];
   });
   console.log(id,'zoom',info);
   assert(Math.abs(info[0]-1.65)<.005&&info[1]&&Math.abs(info[2]-info[3])<.08);
   await p.screenshot({path:out+'/'+id+'-optic.jpg',quality:96});
   await right();await reset();
 }
 await p.evaluate(async()=>{const t=__tactical;t.sfx.ensure();await t.sfx.preload(); t.switchWeapon('barrett',true);t.clearSwitch()});
 await p.waitForTimeout(420);
 await p.evaluate(()=>{
    window.contacts=[];
    const a=__tactical.sfx,old=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(t,offset,duration){
      for(const key of ['sw_scope_in','sw_scope_out'])if(a._buffers.get(key).includes(this.buffer))
        contacts.push([key,offset,duration]);
      return old.apply(this,arguments);
    };
 });
 for(const n of [1,2,0]){
   await p.mouse.click(705,450,{button:'right'});
   await p.waitForFunction(n=>__tactical.scopeStage()===n&&Math.abs(__tactical.fov()-[75,30.5,7.5][n])<.01,n);
   await p.waitForTimeout(200);
   const state=await p.evaluate(()=>{const t=__tactical,d=document.querySelector('.sc-dot').getBoundingClientRect();
   return {map:t.mapState().id,id:t.curId(),stage:t.scopeStage(),fov:t.fov(),center:[d.x+d.width/2,d.y+d.height/2],cross:document.querySelector('#crosshair').classList.contains('hidden'),last:t.audioState().lastAttempt}});
   console.log(state); assert.equal(state.stage,n);
   assert.deepEqual([state.map,state.id],['ruins','barrett']);
   if(n)assert.deepEqual(state.center,[720,450]);
   if(n){
     const optical=await p.evaluate(stage=>{
       const bore=document.querySelector('.sc-tube').getBoundingClientRect();
       const scale=document.querySelector('.sc-power-'+stage);
       return [bore.width/innerHeight,scale.getBoundingClientRect().width>0,
         document.querySelector('.sc-housing').getBoundingClientRect().width>0,
         !document.getElementById('hud').classList.contains('hidden')];
     },n);
     assert(state.cross && optical[0]>.86 && optical.slice(1).every(Boolean));
   }
   if(n)await p.screenshot({path:out+'/scope'+n+'.jpg',quality:96});
 }
 const seen=await p.evaluate(()=>contacts);
 console.log('events',seen);
 assert.deepEqual(seen.map(x=>x[1]),[0,.5,0]);
 await p.mouse.click(710,440,{button:'right'});
 await p.waitForFunction(()=>__tactical.scopeStage()===1);
 await p.mouse.click(710,440);
 await p.waitForFunction(()=>__tactical.WEAPON_STATE.boltT>0&&!__tactical.scopeStage());
 await p.mouse.click(710,440,{button:'right'});
 assert.equal(await p.evaluate(()=>contacts.length),5);
 await p.waitForFunction(()=>__tactical.scopeStage()===1);
 await p.keyboard.press('r');
 await p.waitForFunction(()=>__tactical.WEAPON_STATE.reloading&&!__tactical.scopeStage());
 await p.mouse.click(710,440,{button:'right'});
 assert.equal(await p.evaluate(()=>contacts.length),7);
 console.log('PASS manual stages, bolt lockout, automatic return, reload silence');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
