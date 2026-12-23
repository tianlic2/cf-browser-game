// Isolated nickname, real lobby and renderer. Debug hooks drive deterministic combat events.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');

import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'artifacts/film');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
for(const mode of (process.env.CASES||'quarter,ruins,recovery').split(',')){
 const mapId=mode==='quarter'?'quarter':'ruins';
 const p=await browser.newPage({viewport:{width:1120,height:700}}),errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(String(e))});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1400))}});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await p.addInitScript(()=>{
   let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
   HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};
   document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'))};
 });
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname);const file=resolve(root,'.'+(relative==='/'?'/index.html':relative));

 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });


 await p.addInitScript(mode=>{
  localStorage.setItem('tactical.nickname','Optics QA');
  if(mode==='recovery')localStorage.setItem('cf.graphicsRecoveryOnce','1');
 },mode);
 const url='http://127.0.0.1:8050/?debug=1'+(mapId==='quarter'?'':'&debugAutoStart=1&debugNoEnemies=1');
 await p.goto(url,{waitUntil:'domcontentloaded'});
 if(mapId==='quarter'){
   await p.waitForSelector('#bootScreen',{state:'detached',timeout:95000});
   await p.click('button[data-battle=quarter]');await p.click('#startBtn');
 }
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing',null,{timeout:110000});
 await p.evaluate(async map=>{
   const t=__tactical;
   if(t.mapState().id!==map||!t.scene.getObjectByName(map==='quarter'?'old-quarter':'ruins-grounds'))throw Error('Unexpected world');
   document.querySelector('#viewport').requestPointerLock();
   t.freezeEnemies(true);t.player.invuln=500;
   window.frame=async(n=1)=>{while(n-->0)await new Promise(requestAnimationFrame)};
   const {renderer:r}=t,gl=r.getContext();
   // Inspect the production GPU output in the test only. No game readback.
   const draw=r.render.bind(r),targets={};let jitter=[];
   r.render=(o,c)=>{
     const rt=r.getRenderTarget();
     if(rt?.texture.name?.startsWith('view-'))targets[rt.texture.name.split('-')[1]]=rt;
     if(o===t.vmScene)jitter.push(c.projectionMatrix.elements.slice(8,10).join(','));
     return draw(o,c);
   };
   window.resetJitter=()=>{jitter=[]};
   window.readFilm=()=>{
     const stats=t.filmState(),result={stats,samples:new Set(jitter).size};
     if(!stats.active)return result;
     let covered=0,moving=0,subpixels=0,peak=0,bright=0,invalid=0;
     for(const k of ['velocity','history','highlights']){
       const rt=targets[k],data=new Float32Array(rt.width*rt.height*4);
       r.setRenderTarget(rt);
       gl.readPixels(0,0,rt.width,rt.height,gl.RGBA,gl.FLOAT,data);
       r.setRenderTarget(null);
       for(let i=0;i<data.length;i+=4){
         if(!Number.isFinite(data[i]+data[i+1]+data[i+2]+data[i+3]))invalid++;
         if(k==='velocity'&&data[i+2]>.005){
           covered++;
           const v=Math.hypot(data[i],data[i+1]);
           if(v>2)moving++;
           peak=Math.max(peak,v);
         }
         if(k==='history'&&data[i+3]>.05&&data[i+3]<.95)subpixels++;
         if(k==='highlights'&&Math.max(data[i],data[i+1],data[i+2])>.002)bright++;
       }
     }
     const material=t.fieldViews[t.switchState().visible].gun.material;
     return {...result,covered,moving,subpixels,peak,bright,invalid,gl:gl.getError(),
       restored:r.getRenderTarget()===null&&!r.shadowMap.needsUpdate&&
         t.vmCamera.projectionMatrix.elements[8]===0&&t.vmCamera.projectionMatrix.elements[9]===0,
       maps:!!(material.normalMap&&material.roughnessMap)};
   };
   for(let i=0;i<240&&!t.filmState().captures&&t.filmState().supported;i++)await frame();
   await frame(30);t.switchWeapon('cfv_m4a1');t.clearSwitch();await frame(10);
   t.poseReload(.35);resetJitter();await frame(20);
 },mapId);
 const results={mode,still:await p.evaluate(()=>readFilm())};
 console.log(mode,'still',JSON.stringify(results.still));
 await p.screenshot({path:resolve(out,mode+'-magazine.png')});
 if(mode==='recovery'){
   assert(!results.still.stats.active&&!results.still.stats.supported);
 }else{
   results.motion=await p.evaluate(async()=>{
     const t=__tactical;
     t.poseReload(.386);await frame();
     return readFilm();
   });
   console.log(mode,'motion',JSON.stringify(results.motion));
   const a=results.still,b=results.motion;
   for(const f of [a,b]){
     assert(f.maps&&f.restored&&f.stats.shadow>0&&f.stats.deforming===4&&f.covered>5000);
     assert.equal(f.invalid+f.gl,0);
   }
   assert(a.samples===8&&a.subpixels>50&&a.moving<a.covered*.02);
   assert(b.moving>200&&b.stats.shutter>0);
   assert(a.stats.captures>0);
   results.shot=await p.evaluate(async()=>{
    const t=__tactical;t.clearReload();await frame(15);t.forceFire();await frame();return readFilm();
   });
   assert(results.shot.bright>0);
   results.scope=await p.evaluate(async()=>{
     const t=__tactical;t.switchWeapon('barrett');t.clearSwitch();await frame(12);
     const before=t.filmState();t.setScoped(true);await frame(8);
     const during=t.filmState();t.setScoped(false);await frame();const first=t.filmState();
     return {before,during,first};
   });
   console.log(mode,'scope',results.scope.during.active,results.scope.first.age);
   assert(!results.scope.during.active&&results.scope.first.age===1&&results.scope.first.shutter===0);
   await p.setViewportSize({width:1000,height:640});
   await p.evaluate(()=>frame(18));
   results.resized=await p.evaluate(()=>__tactical.filmState());
   assert.deepEqual(results.resized.viewport,[1000,640]);
   await p.screenshot({path:resolve(out,mode+'-scope-exit.png')});
 }
 const final=await p.evaluate(()=>[__tactical.loopErrors(),__tactical.renderer.getContext().getError()]);
 assert.deepEqual(final,[0,0]);assert.deepEqual(errors,[]);
 await writeFile(resolve(out,mode+'.json'),JSON.stringify({...results,final},null,2));
 await p.close();
}
}finally{await browser.close()}
