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

 await p.goto('http://127.0.0.1:8050/?debug=1&debugNoEnemies=0',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:90000});
 await p.locator('#nicknameInput').fill('试飞员');
 await p.locator('#nicknameEnter').click();
 await p.waitForSelector('#menu:not(.hidden) #startBtn');
 await p.click('button[data-battle=quarter]');
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='quarter'&&
   __tactical.gameMenuState().state==='playing',null,{timeout:60000});
 await p.evaluate(()=>{
   document.getElementById('viewport').requestPointerLock();
   __tactical.pause();
 });
 const out=await p.evaluate(()=>{
   const t=__tactical,{red,blue}=t.demolitionActors(),actors=[...red,...blue];
   // Isolate locomotion from eliminations. No spawn or route overrides.
   const ranges=actors.map(a=>a.fireRange);
   for(const a of actors)a.fireRange=0;
   const events=[],orders=new Set(),samples=[];
   const check=(ok,msg)=>{if(!ok)throw Error(msg)};
   const {velocity,gravity}=t.jumpProfile();
   let bodyRise=0;
   let shifted=0,frames=0,responders=0,delay=null,maxStep=0;
   const motion=red.map(a=>({at:a.group.position.clone(),last:a.group.position.clone(),cross:null}));
   for(let j=0;j<48*30;j++){
     if(j===25*30)red[1].takeDamage(1000);
     t.simulationStep(1/30);
     let calls=0;
     red.forEach((a,i)=>{
       if(a.dead)return;
       const p=a.group.position,m=a.objective,k=motion[i],c=m.crossing;
       check(Number.isFinite(p.x+p.y+p.z),'invalid position');
       if(m.order==='reinforce'){
         calls++;if(delay===null)delay=j/30-25;
       }
       orders.add(m.order);
       if(c){
         const dh=c.link.on.y-c.link.start.y;
         check(dh<=1.51&&c.tuck<=.46,'out-of-reach target');
         if(c.stage==='up'){
           check(Math.abs(c.apex*gravity-velocity)<.001,'different player and NPC launch speeds');
           bodyRise=Math.max(bodyRise,p.y-c.link.start.y-c.tuck);
           check(p.y-c.link.start.y<=1.512,'excessive jump height');
         }
       }
       if(c||k.cross){
         maxStep=Math.max(maxStep,Math.hypot(p.x-k.last.x,p.z-k.last.z));
         if(c?.stage==='watch'){
           check(Math.abs(t.supportAt(p.x,p.z,p.y+.01,0)-p.y)<.035,'missing box under feet');
           if(!k.watched){events.push(['box',i,c.link.key,p.y]);k.watched=true}
         }
         if(c?.link.window&&a.airborne&&p.x<5.2&&p.x>4.75){
           check(p.y>=2.468&&p.y+1.78<4.92,'window frame');
           k.through=true;
         }
         if(k.cross?.link.window&&!c&&k.through){
           check(p.x<4.31&&p.y<1.3,'not on far side');
           events.push(['window',i,k.cross.link.key,p.y]);
         }
       }
       k.cross=c;k.last.copy(p);
       if(j>600&&p.z>0)shifted++;
     });
     responders=Math.max(responders,calls);
     if(j%90===0)samples.push(red.map(a=>a.dead?null:[a.objective.order,...a.group.position.toArray()]));
     frames++;
   }
   const stats=red.map(a=>a.objective.stats);
   const arrivals=stats.reduce((v,a)=>a.arrivals+v,0);
   actors.forEach((a,i)=>a.fireRange=ranges[i]);
   return {frames,bodyRise,maxStep,shifted,orders:[...orders],events,responders,arrivals,delay,stats,samples};
 });
 console.log(JSON.stringify({...out,samples:undefined}));
 assert.ok(out.events.some(a=>a[0]==='box'));
 assert.ok(out.events.some(a=>a[0]==='window'));
 assert.ok(Math.abs(out.bodyRise-1.05)<.004);
 assert.ok(out.maxStep<.28&&out.shifted>0);
 assert.ok(out.responders>=1&&out.responders<=2&&out.arrivals>=1);
 assert.ok(out.delay>=.24);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
