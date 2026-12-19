// Run from the public root. node tools/test_field_motion_browser.mjs . OUTPUT [stats].
// Test a fixed camera at 30Hz. Cache one rendered background to isolate view motion.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'../lingyin-map/node_modules/playwright-core/index.mjs');
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]||'.');
const out=resolve(process.argv[3]||'artifacts/motion-check');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{{const map='transport';
 const p=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
 const files={},loaded=new Set(); p.on('request',r=>loaded.add(decodeURIComponent(new URL(r.url()).pathname).slice(1)));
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
 if(/^\/scripts\/(field_gloves|field_hands|original_armory|field_timing|main)\.js$/.test(relative)){
   const body=await readFile(file);
   files[relative]=createHash('sha256').update(body).digest('hex');
   return r.fulfill({body,contentType:'text/javascript'});
 }
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 await p.goto('http://127.0.0.1:8050/?publicDeploy&debug&debugAutoStart=1&debugMap=transport&debugMode=tdm',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport'&&__tactical.gameMenuState().state==='playing',null,{polling:180,timeout:50000});
 await p.evaluate(()=>{const t=__tactical;t.freezeEnemies(true);document.getElementById('viewport').requestPointerLock();});
 await p.waitForTimeout(600);
 await p.evaluate(()=>__tactical.pause());
 const spawn=await p.evaluate(()=>__tactical.player.pos.toArray());
 const tick=n=>p.evaluate(n=>{for(let i=0;i<n;i++)__tactical.simulationStep(.025)},n);
 const fps=30,frames=[], mode=process.argv[4]||'all', clips={};
 await tick(60);
 const meta=await p.evaluate(()=>{
   const t=__tactical,{player,camera,scene,vmCamera,vmScene,renderer:r}=t;
   player.pos.set(7,.0254,-15);player.vel.set(0,0,0);player.yaw=Math.PI;player.pitch=-.081;
   player.landingView=player.stepLift=0;camera.position.set(7,.0254+t.EYE,-15);
   camera.rotation.set(-.081,Math.PI,0,'YXZ');camera.updateMatrixWorld(true);
   for(const e of t.enemyManager.enemies){e.group.visible=false;e.wantShoot=false}
   r.setRenderTarget(null);r.clear();r.render(scene,camera);
   const cv=document.createElement('canvas');cv.width=r.domElement.width;cv.height=r.domElement.height;
   cv.getContext('2d').drawImage(r.domElement,0,0);
   window._motionBoard=cv;
   return {map:t.mapState().id,eye:camera.position.toArray(),size:[cv.width,cv.height],id:t.curId()};
 });
 meta.sources=files;
 assert.equal(Object.keys(files).length,5,'instrumented motion sources');
 console.log(meta);assert.equal(meta.map,'transport');assert.equal(meta.id,'ak');
 await p.evaluate(async()=>{
   const {CanvasTexture,SRGBColorSpace}=await import('three');
   const tex=new CanvasTexture(window._motionBoard);
   tex.colorSpace=SRGBColorSpace;__tactical.vmScene.background=tex;
 });
 const record=async(name,dur,expected)=>{
  const count=Math.ceil((dur+.13)*fps);
  clips[name]={start:frames.length,dur,count};
  for(let i=0;i<count;i+=6){
   const batch=await p.evaluate(({steps,fps})=>{
    const t=__tactical,{vmScene,vmCamera,renderer:r}=t;
    const out=[];
    for(let k=0;k<steps;k++){
      t.simulationStep(1/fps);r.setRenderTarget(null);r.clear();r.render(vmScene,vmCamera);
      const ss=t.switchState(),id=ss.visible,v=t.fieldViews[id],mag=v.body.getObjectByName('magazine');
      out.push({rgb:r.domElement.toDataURL('image/jpeg',.942).split(',')[1],id,cur:t.curId(),clip:v.clip,at:v.seconds,loading:t.reloadPhase(),s:ss.p,phase:ss.phase,mag:mag?.position.toArray(),gl:r.getContext().getError(),calls:r.info.render.calls});
    } return out;
   },{fps,steps:Math.min(6,count-i)});
   for(const {rgb,...rec} of batch){
    assert.equal(rec.cur,expected);assert.equal(rec.gl,0);
    const file=String(frames.length).padStart(4,'0')+'.jpg';
    if(mode!=='stats')await writeFile(resolve(out,file),Buffer.from(rgb,'base64'));
    frames.push({...rec,file,name});
   }
  }
  assert.equal(frames.at(-1).id,expected);assert.equal(frames.at(-1).loading,0);
  console.log(name,frames.length,dur);
  await writeFile(resolve(out,'shots.json'),JSON.stringify({meta,fps,clips,frames,errors},null,1));
 };
 const reload=async(id)=>{
   const dur=await p.evaluate(()=>{const st=__tactical.cur().state;st.mag=st.magSize-2;return st.reloadDur});
   await p.keyboard.press('r');assert(await p.evaluate(()=>__tactical.cur().state.reloading));
   await record('reload-'+id,dur,id);
   assert(await p.evaluate(()=>{const s=__tactical.cur().state;return !s.reloading&&s.mag===s.magSize}));
 };
 const swap=async(id,key)=>{
   if(key)await p.keyboard.press(key);else await p.evaluate(id=>__tactical.switchWeapon(id),id);
   const s=await p.evaluate(()=>__tactical.switchState());assert(s.active&&s.to===id);
   await record('select-'+id,s.dur,id);
 };
 await reload('ak');
 await swap('cfv_deagle','2');await reload('cfv_deagle');
 await swap('knife','3');await swap('ak','1');
 await swap('cfv_m4a1');await reload('cfv_m4a1');
 await swap('barrett');await reload('barrett');
 const stress=await p.evaluate(()=>{
   const t=__tactical,report={};
   const state=()=>t.cur().state;
   const view=()=>t.fieldViews[t.switchState().visible];
   const step=n=>{for(let i=0;i<n;i++)t.simulationStep(.01)};
   const expect=(truth,reason)=>{if(!truth)throw new Error(reason+' '+JSON.stringify(t.switchState()))};
   const sw=id=>t.switchWeapon(id);
   const visible=()=>Object.values(t.fieldViews).filter(v=>v.root.visible).map(v=>v.id);
   const all=()=>{expect(visible().length===1,'only one weapon visible');expect(visible()[0]===view().id,'visible id')};
   for(const id of ['ak','cfv_m4a1','cfv_deagle','barrett']){
     sw(id);step(155);all();
     const st=state();
     st.mag=st.magSize-2;const count=st.mag;
     t.startReload();step(Math.round(st.reloadDur*28));expect(st.reloading,'reload started');
     const v=view(),mag=v.body.getObjectByName('magazine'),oldMag=mag.position.clone();
     const old=v.body.position.clone(),to=id==='ak'?'cfv_deagle':'ak';
     sw(to);step(1);all();
     expect(t.switchBlocking()&&view()===v&&t.curId()===to&&v.clip==='lower','outgoing visibility');
     expect(!st.reloading&&mag.position.distanceTo(oldMag)<1e-6&&old.distanceTo(v.body.position)<.01,'cut from current pose');
     step(3);sw('knife');step(2);all();expect(view()===v,'rapid retarget');
     step(121);all();expect(t.curId()==='knife'&&!t.switchBlocking()&&st.mag===count,'cancel without refilling');
     sw(id);step(2);t.startReload();step(148);
     expect(state().reloading&&view().clip==='reload','R buffer');
     step(430);all();expect(!st.reloading&&st.mag===st.magSize,'R settlement');
     st.mag=0;t.startReload();step(Math.floor(st.reloadDur*24));
     expect(mag.geometry.drawRange.count===mag.userData.emptyCount,'empty mag');
     step(Math.ceil(st.reloadDur*22));expect(mag.geometry.drawRange.count===Infinity,'fresh mag');
     step(305);
     report[id]={visible:visible(),count:st.mag,rapid:true,buffered:true};
   }
   return report;
 });
 await writeFile(resolve(out,'interrupt.json'),JSON.stringify(stress,null,2));console.log('PASS interruptions',Object.keys(stress));

 assert.deepEqual(errors,[]);
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);console.log('PASS motion');
 }}finally{await browser.close()}
