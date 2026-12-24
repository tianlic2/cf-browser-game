// From the public tree, node tools/test_scope_visual_browser.mjs . OUTPUT
// Run against isolated public assets with a real WebGL map and right clicks.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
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

 await p.goto('http://127.0.0.1:8050/?publicDeploy&debug&debugAutoStart=1&debugNoEnemies=1&debugPlayer=0,0,23,0,0.04&debugMap=ruins&debugMode=tdm',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='ruins'&&__tactical.gameMenuState().state==='playing',null,{polling:180,timeout:50000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(600);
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
