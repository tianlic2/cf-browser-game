// Run with node tools/test_enemy_tracer_visibility_browser.mjs. Routes the
// isolated browser to the workspace. No server or current player is involved.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const out=resolve(process.env.CF_TRACER_OUT||'artifacts/enemy-tracer');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('request',r=>{if(/assets\/local\/|kukri_dragon|m4_ironbeast|\/models\/skins\//.test(r.url()))errors.push(r.url())});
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
 await p.goto('http://127.0.0.1:8050/?publicDeploy&debug&debugAutoStart=1&debugMap=ruins&debugMode=tdm');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='ruins' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:180000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(900);
 await p.evaluate(()=>__tactical.pause());
 const checks={map:await p.evaluate(()=>__tactical.mapState().id)};
 assert.equal(checks.map,'ruins');
 await p.evaluate(()=>{
   const t=__tactical,T=t.THREE,cam=t.camera,r=t.renderer,V=T.Vector3;
   // Use the open forecourt. The old station at (7,-15) is inside
   // the raised hall and masonry blocks the NPC's line of sight.
   t.player.pos.set(3,0,3);t.player.vel.set(0,0,0);
   t.player.yaw=Math.PI;t.player.pitch=-.01;
   t.player.eyeH=t.EYE;t.player.landingView=t.player.stepLift=0;
   cam.position.copy(t.player.pos);cam.position.y+=t.player.eyeH;cam.rotation.set(-.01,Math.PI,0,'YXZ');
   cam.updateMatrixWorld(true);
   t.clearImpactFx();
   const e=t.enemyManager.enemies.find(e=>!e.dead&&e.gunId==='ak')||t.enemyManager.enemies.find(e=>!e.dead);
   for(const other of t.enemyManager.enemies){other.wantShoot=false;other.group.visible=other===e}
   window.snapShot=(type,dt)=>{
     const t=__tactical;
     if(type){
       // Only control the pose, RNG and magazine gate. The NPC uses
       // enemiesShoot(), the current gun mesh, map and actual hit solver.
       if(type==='npc')e.rig.kick=0;
       t.clearImpactFx();
       e.group.visible=type==='npc';
       if(type==='npc'){
         e.group.position.set(0,0,11);e.group.rotation.y=Math.PI-Math.atan2(3,8);e.eyeline.set(0,1.68,11);
         e.group.updateMatrixWorld(true);e.wantShoot=true;e.blindT=0;e.aimFocus=1;
         const rand=Math.random,shot=e.onShot; e.onShot=()=>true;Math.random=()=>.6;
         try{t.enemiesShoot()}finally{e.onShot=shot;Math.random=rand;e.wantShoot=false}
         const q=e.muzzleWorld(new V()),f=e.rig.muzzleFlash?.getWorldPosition(new V());
         window.muzzleData={weapon:e.gunId,point:q.toArray(),flash:f?.toArray(),screen:q.clone().project(cam).toArray()};
       }else{
         const c=cam.position.clone(),a=c.clone(),b=c.clone();
         if(type==='blocked'){a.add(new V(-7.4,.15,39));b.add(new V(10.6,.15,39))}
         if(type==='cross'){a.add(new V(-9,.15,6));b.add(new V(9,.15,6))}
         if(type==='miss'){a.add(new V(.01,-.26,14));b.add(new V(-1.6,.26,-14))}
         if(type==='hit'){a.add(new V(1.9,-.24,8))}
         if(type==='far'){a.add(new V(-8,14,34));b.add(new V(12,14,34))}
         t.enemyRoundFx(a.toArray(),b.toArray(),'ak');
       }
     }
     if(dt)t.stepImpactFx(dt);
     const {scene}=t,gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
     const tracers=[];scene.traverseVisible(o=>{if(o.material?.name==='enemy-tracer-optical')tracers.push(o)});
     function draw(){
       r.setRenderTarget(null);r.clear();r.render(scene,cam);
       const pix=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);return pix;
     }
     // Compare the same GPU frame with and without the tracer. Exclude
     // muzzle flash, scenery contrast, HUD, and post-encode differences.
     for(const o of tracers)o.visible=false;
     const baseline=draw();
     for(const o of tracers)o.visible=true;
     const after=draw();
     let peak=0,bright=0,x0=w,x1=-1,y0=h,y1=-1,total=0;
     for(let j=0;j<after.length;j+=4){
       const val=Math.max(Math.abs(after[j]-baseline[j]),Math.abs(after[j+1]-baseline[j+1]),
         Math.abs(after[j+2]-baseline[j+2]));
       if(val<12)continue;
       total++; if(val>=45)bright++;peak=Math.max(val,peak);
       const x=(j/4)%w,y=h-1-Math.floor(j/4/w);
       x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
     }
     return {w,h,peak,bright,total,rect:[x0,y0,x1,y1],shots:t.enemyBulletState().tracers,gl:gl.getError(),image:r.domElement.toDataURL().split(',')[1]};
   };
 });
 for(const [label,type,dt] of [['npc-start','npc',0],['npc-60',null,1/60],['npc-contact',null,1/60],['npc-clear',null,1/60],['npc-120','npc',1/120],['npc-30','npc',1/30],['blocked','blocked',.012],['cross','cross',.012],['far','far',.014],['miss','miss',1/60],['miss30','miss',1/30],['hit-start','hit',0],['hit-60',null,1/60],['hit-end',null,.2]]){
   const {image,...v}=await p.evaluate(([type,dt])=>snapShot(type,dt),[type,dt]);
   checks[label]=v;console.log(label,v.peak,v.total,v.bright,v.rect,v.gl);
   assert.equal(v.gl,0);
   for(const shot of v.shots){
     assert(shot.exposedTail>=0&&shot.exposedHead<=shot.head+1e-6);
     assert(shot.exposedHead-shot.exposedTail<=shot.segment+1e-6);
   }
   await writeFile(resolve(out,label+'.png'),Buffer.from(image,'base64'));
 }
 checks.muzzle=await p.evaluate(()=>muzzleData);console.log(checks.muzzle);
 // The .6 random sequence selects a 1 m lateral offset and 5 cm rise.
 const round=checks['npc-start'].shots[0],a=round.start,b=round.end;
 const target=[3+8/Math.sqrt(73),checks['hit-60'].shots[0].end[1]+.05,3+3/Math.sqrt(73)];
 const d=b.map((v,i)=>v-a[i]);
 const u=d.reduce((sum,v,i)=>sum+v*(target[i]-a[i]),0)/d.reduce((sum,v)=>sum+v*v,0);
 checks.missError=Math.hypot(...a.map((v,i)=>v+d[i]*u-target[i]));
 checks.errors=errors;
 await writeFile(resolve(out,'checks.json'),JSON.stringify(checks,null,2));
 assert.deepEqual(errors,[]);
 assert(u>0&&u<1&&checks.missError<1e-5,'intended pass lies on resolved ray');
 assert(Math.hypot(...a.map((v,i)=>v-checks.muzzle.flash[i]))<1e-5);
 for(const name of ['npc-120','npc-60','npc-30','miss','miss30','cross','far']){
   assert(checks[name].bright>16&&checks[name].peak>55,name+' lost to temporal or spatial sampling');
 }
 const direct=checks['hit-60'];
 assert(direct.bright>6&&direct.rect[2]-direct.rect[0]<30,'head-on pulse must stay compact');
 assert.equal(checks['hit-end'].total,0);
 assert.equal(checks.blocked.total,0,'no brightening behind the southern perimeter wall');
 // A changed fire position can put wall contact into frame two. The final
 // exposure must stop at the wall and be recycled by the very next render.
 const contact=checks['npc-contact'].shots;
 if(contact.length){
   assert.equal(contact.length,1);
   const s=contact[0],distance=Math.hypot(...s.end.map((q,i)=>q-s.start[i]));
   assert(Math.abs(s.exposedHead-distance)<1e-5,'terminal exposure misses impact');
 }
 assert.equal(checks['npc-clear'].shots.length,0);
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 console.log('PASS ruins muzzle, clipped pass, exposure and GPU visibility');
}finally{await Promise.all(browser.contexts().map(c=>c.close()));await browser.close()}

