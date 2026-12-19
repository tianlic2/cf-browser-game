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
       const buffer=new Uint8Array(w*h*4);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
       return buffer;
     }
     const off=draw(false),on=draw(true);
     let changed=0,peak=0;
     for(let i=0;i<on.length;i+=4){
       const delta=Math.max(Math.abs(on[i]-off[i]),Math.abs(on[i+1]-off[i+1]),Math.abs(on[i+2]-off[i+2]));
       if(delta>12)changed++;
       peak=Math.max(peak,delta);
     }
     return {changed,peak};
   }
   const results=[];
   for(const [id,speed,mode] of [['ak',715,'aim'],['cfv_m4a1',880,'move'],['cfv_deagle',330,'close'],
        ['barrett',820,'scope'],['barrett',820,'hip'],['ak',715,'sky'],['ak',715,'wood']]){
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
     if(mode==='wood'){
       panel=new T.Mesh(new T.BoxGeometry(3,3,.2),new T.MeshBasicMaterial({side:T.DoubleSide}));
       panel.position.set(0,player.eyeH,9);panel.updateMatrixWorld(true);
       panel.userData.bulletMaterial='wood';t.obstacles().push(panel);
     }
     const before=st.mag;shot=null;t.fire();
     if(panel){t.obstacles().pop();panel.geometry.dispose();panel.material.dispose()}
     check(shot&&before===st.mag+1,'no shot '+mode);
     const stop=shot.hits.find(h=>h.object.userData.bulletMaterial!=='wood');
     const distance=stop?.distance??shot.far;
     if(mode==='wood')check(shot.hits[0]?.object===panel&&distance>3.2,'wood stopped projectile');
     if(mode==='sky')check(distance===300,'sky unexpectedly blocked');
     const [tr]=t.playerBulletState();
     check(tr&&tr.speed===speed&&vec(tr.start).distanceTo(shot.origin)<1e-6,'wrong start '+mode);
     const target=shot.origin.clone().addScaledVector(shot.dir,distance);
     check(vec(tr.end).distanceTo(target)<1e-5,'wrong impact '+mode);
     const inspect=()=>{
       const [a]=t.playerBulletState();
       check(a&&a.head<=distance+.00001&&a.tail>=0&&a.head>a.tail,'invalid clipping '+mode);
       const mid=shot.origin.clone().addScaledVector(shot.dir,(a.head+a.tail)*.5);
       check(vec(a.position).distanceTo(mid)<1e-5,'off ray '+mode);
       return a;
     };
     inspect();t.stepImpactFx(1/60);const first=inspect();
     let visible;
     if(mode==='aim'||mode==='close'||mode==='move'){
       if(mode==='move')camera.position.x+=.085;
       visible=pixels();
       check(visible.changed>3&&visible.peak>28,'invisible '+mode+JSON.stringify(visible));
     }
     t.stepImpactFx(Math.max(0,tr.life-.032-first.age));
     const last=inspect();
     check(Math.abs(last.head-distance)<1e-5&&last.opacity<1,'no fade at contact');
     t.stepImpactFx(.04);check(!t.playerBulletState().length,'tracer not retired');
     results.push({id,mode,distance,visible});
   }
   proto.intersectObjects=cast;
   t.switchWeapon('knife',true);t.clearSwitch();check(!t.playerTracerEnabled(),'melee tracer');
   t.clearImpactFx();check(t.loopErrors()===0,'loop error');
   return results;
 });
 console.log(report);assert.deepEqual(errors,[]);
 console.log('PASS public player shot paths and rendered pixels');
}finally{await browser.close()}
