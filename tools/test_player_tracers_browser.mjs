// Exercise the public game with the normal shot solver and renderer.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({channel:'chrome',headless:true});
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
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 await p.goto('http://127.0.0.1:8050/?debug=1&debugAutoStart=1&debugNoEnemies=1&debugPlayer=0,0,12,0,0',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#hud:not(.hidden)',{timeout:150000});

 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing');
 await p.waitForSelector('#bootScreen',{state:'detached'});await p.waitForTimeout(1800);
 await p.evaluate(()=>{document.getElementById('viewport').requestPointerLock();});
 // Check a real click through the unpaused production render loop first.
 await p.evaluate(()=>{
   const t=__tactical,render=t.renderer.render;
   window.liveFrames=[];
   t.renderer.render=function(scene,...args){
     const result=render.call(this,scene,...args);
     if(scene===t.vmScene){
       const [tr]=t.playerBulletState();
       if(tr||window.liveFrames.length)window.liveFrames.push(tr??null);
     }
     return result;
   };
   window.restoreRenderer=()=>{t.renderer.render=render};
 });
 await p.mouse.click(720,450);
 await p.waitForFunction(()=>window.liveFrames.length>=2,null,{timeout:10000});
 const live=await p.evaluate(()=>{window.restoreRenderer();return window.liveFrames});
 assert.equal(live[0].tail,0);
 // At low frame rates the whole shot can finish between two renders.
 if(live[1]){
   assert(live[1].head>live[0].head);
   assert.deepEqual(live[0].start,live[1].start);
   assert.deepEqual(live[0].end,live[1].end);
 }else assert(live[0].life<=.05);
 const report=await p.evaluate(()=>{
   const t=__tactical,T=t.THREE,{camera,player,scene,renderer}=t;
   t.pause();
   const vec=a=>new T.Vector3(...a);
   const check=(pass,msg)=>{if(!pass)throw Error(msg)};
   // Observe the firing ray before any damage, recoil or camera shake.
   const proto=T.Raycaster.prototype,cast=proto.intersectObjects;
   let shot;
   proto.intersectObjects=function(objects,...args){
     const hits=cast.call(this,objects,...args);
     if(this.far===300&&!shot)shot={origin:this.ray.origin.clone(),dir:this.ray.direction.clone(),hits,far:this.far};
     return hits;
   };
   function pixels(){
     const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
     const line=scene.children.find(m=>m.visible&&m.material?.name==='player-tracer-optical');
     check(line,'no rendered player streak');
     function draw(visible){
       line.visible=visible;renderer.clear();renderer.render(scene,camera);
       renderer.clearDepth();renderer.render(t.vmScene,t.vmCamera);
       const buffer=new Uint8Array(w*h*4);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
       return buffer;
     }
     const off=draw(false),on=draw(true);
     let changed=0,peak=0,x0=w,x1=0,y0=h,y1=0;
     for(let i=0;i<on.length;i+=4){
       const delta=Math.max(Math.abs(on[i]-off[i]),Math.abs(on[i+1]-off[i+1]),Math.abs(on[i+2]-off[i+2]));
       if(delta>12){
         changed++;
         const x=(i/4)%w,y=Math.floor(i/(4*w));
         x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
       }
       peak=Math.max(peak,delta);
     }
     return {changed,peak,span:changed?Math.hypot(x1-x0,y1-y0):0};
   }
   const results=[];
   for(const [id,speed,mode] of [['ak',715,'aim'],['cfv_m4a1',880,'move'],['cfv_deagle',330,'close'],
        ['barrett',820,'scope'],['barrett',820,'hip'],['ak',715,'sky'],['ak',715,'wood'],['ak',715,'pointblank']]){
     t.switchWeapon(id,true);t.clearSwitch();t.resetRecoil();t.clearImpactFx();
     check(t.curId()===id&&t.playerTracerEnabled(),id+' unavailable');
     const st=t.WEAPON_STATE;st.nextFireAt=0;st.boltT=0;st.cooldown=0;
     player.pos.set(0,0,12);player.onGround=true;player.vel.set(mode==='move'?5:0,0,0);
     player.yaw=0;player.pitch=mode==='sky'?1.55:mode==='close'?-1.37:0;
     if(mode==='move')t.setPunch(1.6,-.9);
     if(mode==='scope')t.setScoped(true);
     camera.position.set(0,player.eyeH,12);camera.rotation.set(player.pitch,0,0,'YXZ');
     camera.updateMatrixWorld(true);
     let panel;
     if(mode==='wood'||mode==='pointblank'){
       panel=new T.Mesh(new T.BoxGeometry(3,3,.2),new T.MeshBasicMaterial({side:T.DoubleSide}));
       panel.position.set(0,player.eyeH,mode==='wood'?9:11.55);panel.updateMatrixWorld(true);
       panel.userData.bulletMaterial=mode==='wood'?'wood':'stone';t.obstacles().push(panel);
     }
     // Aim the random hip-fire sample into open space, away from the
     // Barrett's wide muzzle brake. Keep the normal spread solver active.
     const before=st.mag,random=Math.random;
     shot=null;
     if(mode==='hip'||mode==='move')Math.random=()=>.375;
     try{t.fire()}finally{Math.random=random}
     if(panel){t.obstacles().pop();panel.geometry.dispose();panel.material.dispose()}
     check(shot&&before===st.mag+1,'no shot '+mode);
     const stop=shot.hits.find(h=>h.object.userData.bulletMaterial!=='wood');
     const distance=stop?.distance??shot.far;
     if(mode==='wood')check(shot.hits[0]?.object===panel&&distance>3.2,'wood stopped projectile');
     if(mode==='sky')check(distance===300,'sky unexpectedly blocked');
     t.animateWeapon(1/60);camera.updateProjectionMatrix();t.vmCamera.updateProjectionMatrix();
     t.flushPlayerTracers();
     const [tr]=t.playerBulletState();
     check(tr&&tr.speed===speed&&vec(tr.start).distanceTo(shot.origin)>.1,'wrong start '+mode);
     const muzzle=t.fieldViews[id].muzzle(new T.Vector3()).project(t.vmCamera);
     const start=vec(tr.start).project(camera);
     check(Math.hypot(muzzle.x-start.x,muzzle.y-start.y)<1e-6,'misaligned muzzle '+mode);
     const target=shot.origin.clone().addScaledVector(shot.dir,distance);
     check(vec(tr.end).distanceTo(target)<1e-5,'wrong impact '+mode);
     if(mode==='pointblank')check(distance<.5&&start.z<target.clone().project(camera).z,'behind wall');
     const dir=target.clone().sub(vec(tr.start)),length=dir.length();dir.normalize();
     const inspect=()=>{
       const [a]=t.playerBulletState();
       check(a&&a.head<=length+.00001&&a.tail>=0&&a.head>a.tail,'invalid clipping '+mode);
       const mid=vec(tr.start).addScaledVector(dir,(a.head+a.tail)*.5);
       check(vec(a.position).distanceTo(mid)<1e-5,'off ray '+mode);
       return a;
     };
     const launch=inspect();
     check(launch.tail===0&&launch.head<length,'no launch '+mode);
     check(Math.abs(tr.arrival-(length-launch.head)/speed)<1e-6,'incorrect flight time '+mode);
     check(tr.life<=Math.max(.028,tr.arrival+.013),'long lingering glow '+mode);
     // At 30 Hz this can be the only visible frame of a close shot.
     if(mode==='aim'||mode==='close'||mode==='pointblank'){
       const flash=pixels();
       check(flash.span>18&&flash.peak>50,'streak lost in muzzle flash '+mode);
     }
     t.stepImpactFx(1/60);const first=inspect();
     check(Math.abs(first.head-Math.min(length,launch.head+speed/60))<1e-5,'wrong speed '+mode);
     check(first.tail>0&&first.head>launch.head,'stationary streak '+mode);
     if(mode==='move')camera.position.x+=.085;
     const visible=pixels();
     check(visible.changed>18&&visible.peak>40&&visible.span>14,'invisible '+mode+JSON.stringify(visible));
     if(mode==='aim')check(visible.changed/visible.span<5,'oversized streak');
     t.stepImpactFx(tr.life-.005-first.age);
     const last=inspect();
     check(Math.abs(last.head-length)<1e-5&&last.opacity<1,'no fade at contact');
     t.stepImpactFx(.04);check(!t.playerBulletState().length,'tracer not retired');
     results.push({id,mode,distance,arrival:tr.arrival,visible});
   }
   proto.intersectObjects=cast;
   t.switchWeapon('knife',true);t.clearSwitch();check(!t.playerTracerEnabled(),'melee tracer');
   t.clearImpactFx();check(t.loopErrors()===0,'loop error');
   return results;
 });
 console.log(report);assert.deepEqual(errors,[]);
 console.log('PASS public player shot paths and rendered pixels');
}finally{await browser.close()}
