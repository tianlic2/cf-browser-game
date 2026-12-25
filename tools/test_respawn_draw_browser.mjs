// Isolated browser. Use the local lobby and real movement controller at fixed timesteps.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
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

 await p.goto('http://127.0.0.1:8050/?publicDeploy&debug&debugAutoStart=1&debugMap=ruins&debugMode=tdm&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='ruins'&&
   __tactical.gameMenuState().state==='playing',null,{timeout:60000});
 const draws=await p.evaluate(()=>{
   const t=__tactical;
   document.getElementById('viewport').requestPointerLock();
   t.pause();
   const records=[];
   for(const id of ['ak','cfv_m4a1','barrett']){
     const bag=t.BACKPACKS[t.backpackState().curBp];
     Object.assign(bag,t.BACKPACKS.find(b=>b.primary===id));
     t.player.invuln=0;
     t.killSelf();
     if(!t.deathState().dead)throw Error('death missing');
     for(let j=0;j<180&&t.deathState().dead;j++)t.simulationStep(.04);
     const s=t.switchState(),state=t.WEAPON_STATE,mag=state.mag;
     if(t.curId()!==id||s.kind!=='draw'||!t.switchBlocking())throw Error(JSON.stringify({id,s,current:t.curId()}));
     t.fire();
     t.startReload();
     t.primaryFireFromInput();
     let ticks=0;
     while(t.switchState().active && ticks++<300){
       if(!t.switchBlocking()||t.fieldViews[id].clip!=='select'||state.mag!==mag)throw Error('early shot '+id);
       const {t:elapsed,dur}=t.switchState();
       t.simulationStep(Math.min(1/90,Math.max(.0001,dur-elapsed-.0005)));
       if(t.switchState().active)t.fire();
     }
     if(t.switchBlocking()||ticks>=300)throw Error('stuck '+id);
     const held=state.mag;
     document.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}));
     if(id==='barrett'){
       if(held!==mag)throw Error('queued a sniper shot');
       t.fire();
       t.fire();
       if(state.boltT<=0)throw Error('missing bolt lock');
     }
     if(state.mag!==mag-1)throw Error('ready '+JSON.stringify({id,mag,held,after:state.mag}));
     records.push({id,duration:s.dur,mag,held,after:state.mag});
   }
   return records;
 });
 console.log({draws,errors});
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
