// Isolated nickname, real lobby and renderer. Debug hooks drive deterministic combat events.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');

import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'artifacts/canal');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const recovery=process.env.CASES==='recovery';
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/feedback loop|INVALID_OPERATION/i.test(m.text())){errors.push(m.text());console.error(m.text().slice(-1400))}});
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


 await p.addInitScript(recovery=>{
  localStorage.setItem('tactical.nickname','Optics QA');
  if(recovery)localStorage.setItem('cf.graphicsRecoveryOnce','1');
 },recovery);
 await p.goto('http://127.0.0.1:8050/?debug=1',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:95000});
 await p.click('button[data-battle=canal]');
 assert.equal(await p.locator('#allyCount').textContent(),'7');
 for(let i=0;i<7;i++)await p.click('#allyMinus');
 assert.equal(await p.locator('#squadSize').textContent(),'1 对 8');
 await p.click('button[data-battle=quarter]');
 assert.equal(await p.locator('#allyCount').textContent(),'4');
 await p.click('button[data-battle=canal]');
 assert.equal(await p.locator('#allyCount').textContent(),'0');
 for(let i=0;i<7;i++)await p.click('#allyPlus');
 const shot=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:94});
 await p.waitForTimeout(550);await shot('lobby');
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.gameMenuState().state==='playing'||document.querySelector('#mapLoadScreen.is-error'),null,{timeout:110000});
 await p.evaluate(()=>{
  let t=__tactical;
  if(!t.canalState()?.nav)throw Error(document.body.innerText.slice(-480));
  t.freezeEnemies(true);t.player.invuln=500;
  window.framesFor=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
 });

 await p.waitForTimeout(1350);
 const edge=await p.evaluate(async()=>{
   const t=__tactical,{map}=t.canalState();
   const {sweepGrenade}=await import('./scripts/grenades.js?v=palace-1');
   const {mmVisible}=await import('./scripts/minimap.js');
   const a=t.player.pos.clone().set(7,1.6,8),b=a.clone().set(-7,1.6,8);
   const view={px:7,pz:8,yaw:Math.PI/2,colliders:map.physical};
   return [!!sweepGrenade(a,b,map.physical),mmVisible({x:-7,z:8},view),t.grenadeExposure(a,b),map.navigation.index(0,8)];
 });
 assert.deepEqual(edge,[false,'fov',true,-1]);
 for(const [name,x,y,z,yaw,pitch] of [
   ['bywater',7.24,0,17.92,.68,.11],['alley',-30.28,0,-8.6,-1.58,.069],
   ['arcade',8.78,0,16.61,.16,-.19],['quayside',7.91,0,10.27,.23,-.16],
   ['market',-33.35,0,-8.66,-1.74,-.27],['porch',7.31,0,16.33,.05,.22],
   ['dock',7.44,0,16.73,.58,.045],['corner',9.52,0,11.35,.31,-.14],
   ['tea',7.68,0,-4.12,1.92,.073],['towpath',-7.35,0,15.83,-.42,-.05],['bankside',7.33,0,9.55,.39,-.075],['puddles',8.19,0,12.88,.21,-.43],
   ['plaster',-30.9,0,-8.54,-1.29,.12],['gallery',-5.1,1.3,.4,-2.39,.18],
   ['bridge',7.55,0,8.7,.73,0],['quay',7.24,0,14.65,.35,0],['willow',-7.15,0,-11.67,-2.70,.035],['river',7.14,0,6.84,.32,.019],['walk',8.84,0,13.8,.51,0],['center',-12,0,0,-Math.PI/2,0],['north',11,0,-21,Math.PI/2,0],['south',-10,0,21,-1.57,0],['lane',-33,0,-8,-1.46,0]]){
   await p.evaluate(async([x,y,z,yaw,pitch])=>{
    let a=__tactical.player;
    a.pos.set(x,y,z);a.yaw=yaw;a.pitch=pitch;a.vel.set(0,0,0);a.groundY=y;
    await framesFor(9);
   },[x,y,z,yaw,pitch]);
   await shot(name);console.log(name,JSON.stringify(await p.evaluate(()=>__tactical.canalState().map.film.stats())));
 }
 const surfaces=await p.evaluate(()=>{
   const {map}=__tactical.canalState(),root=map.visuals[0],ret={};
   const paving=root.getObjectByName('canal-banks-paving').material;
   const probe={uniforms:{},vertexShader:'',fragmentShader:'#include <opaque_fragment>'};
   paving.onBeforeCompile(probe);
   const {uniforms:u}=probe;
   if(Object.keys(u).some(key=>/^road|mirror|reflect/i.test(key))||paving.envMapIntensity!==0)
     throw Error('Ground reflection capture present');
   if(!u.lampGrid?.value?.isDataTexture||!probe.fragmentShader.includes('cameraPosition-cPos'))
     throw Error('Missing per-view lantern lighting');
   const wet=u.laneway.value.image.data;
   const at=(x,z,c)=>wet[4*(Math.floor((z+33)*12)*1200+Math.floor((x+50)*12))+c];
   if(at(9.32,11,3)>5||at(7.05,11,3)<250)throw Error('Arcade not sheltered');
   if(!root.getObjectByName('canal-homes-1-13-silk'))throw Error('Missing silk merchant');
   const leaves=root.getObjectByName('canal-willow');
   if(!leaves.geometry.getAttribute('sway')||leaves.material.map.image.width<1024)throw Error('Garden missing');
   root.traverse(o=>{
     const m=o.material;
     if(['plaster','brick','wood','stone','paving'].includes(m?.name)){
       ret[m.name]=[m.map,m.normalMap,m.roughnessMap].map(t=>t.image.src.split('/').pop());
     }
   });
   return ret;
 });
 for(const [material,id] of Object.entries({plaster:'chalk',brick:'brick',wood:'wood',stone:'granite',paving:'flags'}))
   assert.deepEqual(surfaces[material],['albedo','normal','roughness'].map(kind=>'canal-'+id+'-'+kind+'.webp'));
 const preShot=await p.evaluate(()=>__tactical.cur().state.mag);
 await p.mouse.down();await p.waitForTimeout(164);await p.mouse.up();
 assert.ok(await p.evaluate(()=>__tactical.cur().state.mag)<preShot);
 await p.keyboard.press('r');await p.waitForFunction(()=>__tactical.cur().state.mag===__tactical.cur().state.magSize);
 const metrics=await p.evaluate(async recovery=>{
   const t=__tactical,{map,red,blue}=t.canalState(),r=t.renderer;
   const start=map.film.stats(),audio=t.audioState().ambience;
   const roster=[red.enemies.length,blue.enemies.length];
   const a=t.player;
   a.pos.set(7.55,0,8.7);a.yaw=.72;
   const timings=[];
   const jars=t.scene.getObjectByName('canal-jars'),m=jars.matrix.clone(),events=map.siteEvents;
   jars.getMatrixAt(0,m);const height=m.elements[13];
   const pottery=()=>[...t.sfx._scheduled].filter(h=>h.method==='prop'&&
     t.sfx._buffers.get('pottery').includes(h.src.buffer)).length;
   const n=pottery();
   events.hit({object:jars,instanceId:0},0);jars.getMatrixAt(0,m);
   if(pottery()!==n+1)throw Error('Missing ceramic break');
   events.hit({object:jars,instanceId:0},.01);
   if(pottery()!==n+1)throw Error('Duplicate ceramic break');
   console.log('PASS one ceramic sound for two hits');
   if(m.elements[13]>-100)throw Error('Prop not removed');
   events.reset(true);jars.getMatrixAt(0,m);
   if(m.elements[13]!==height)throw Error('Prop not reset');
   for(const level of (recovery?[0]:[0,1,2])){
     document.querySelector('[data-estate-quality="'+level+'"]').click();
     await framesFor(14);
     const elapsed=[];
     let now=performance.now();
     for(let i=0;i<70;i++){
       a.yaw+=.006*Math.sin(i*.08);
       await framesFor(1);
       const next=performance.now();
       elapsed.push(next-now);now=next;
     }
     elapsed.sort((a,b)=>a-b);
     timings.push({level,p50:elapsed[35],p95:elapsed[66],...map.film.stats()});
   }
   t.pause();t.freezeEnemies(false);
   for(let i=0;i<290;i++)t.simulationStep(.04);
   t.resume();
   const live=[];
   await framesFor(12);
   let then=performance.now();
   for(let i=0;i<120;i++){
     await framesFor(1);
     const now=performance.now();live.push(now-then);then=now;
   }
   live.sort((a,b)=>a-b);
   t.freezeEnemies(true);
   window.placements=[...red.enemies,...blue.enemies].map(e=>[e,e.group.position.clone()]);
   for(const [e] of placements)e.group.position.x+=e.group.position.x<0?-16:16;
   return {start,audio,roster,timings,live:{median:live[60],p95:live[114]},gl:r.getContext().getError(),target:r.getRenderTarget()===null};
 },recovery);
 console.log('performance',JSON.stringify(metrics));
 await writeFile(out+'/performance.json',JSON.stringify(metrics,null,2));
 assert.deepEqual(metrics.roster,[8,7]);
 assert.equal(metrics.gl,0);assert.ok(metrics.target);
 assert.equal(metrics.start.hdr,!recovery);
 for(const frame of [metrics.start,...metrics.timings])assert.ok(!('streetReflections' in frame));
 assert.ok(metrics.audio?.layers.some(l=>l.name==='rain'&&l.playing));
 assert.ok(recovery||metrics.start.age>1&&metrics.start.moving>0&&metrics.start.reflections>0);
 await p.evaluate(()=>{__tactical.pause();document.querySelector('#viewport').requestPointerLock()});
 await p.keyboard.down('w');
 const lanes=await p.evaluate(()=>{
   const t=__tactical,a=t.player,out=[];
   for(const z of [-21,0,21])for(const s of [-1,1]){
     a.pos.set(-s*10,0,z);a.yaw=-s*Math.PI/2;a.pitch=0;a.vel.set(0,0,0);a.groundY=0;
     let high=0;
     for(let j=0;j<450&&a.pos.x*s<9.3;j++){t.movementStep(1/60);high=Math.max(high,a.pos.y)}
     out.push([a.pos.x*s,high,z]);
   }
   return out;
 });
 await p.keyboard.up('w');
 console.log('lanes',JSON.stringify(lanes));
 assert.ok(lanes.every(([x,y,z])=>x>9&&Math.abs(y-(z===0?1.8:.055))<.001));
 const result=await p.evaluate(()=>{
   const t=__tactical,{red,blue,nav,map}=t.canalState();
   for(const [e,pos] of placements)e.group.position.copy(pos);
   t.pause();t.freezeEnemies(false);
   nav.update({x:-40,y:0,z:0});
   const nodes=[...map.spawns.player,...map.spawns.enemy,[0,1.8,0],[0,0,-21],[0,0,21]].map(([x,y,z])=>nav.distance[nav.nearest(x,z,y)]);
   const snapshots=[];
   for(let i=0;i<1100;i++){
     t.simulationStep(.04);
     if(i%120===0)snapshots.push([...blue.enemies,...red.enemies].map(a=>[Math.round(a.group.position.x),Math.round(a.group.position.z),a.objective.way]));
   }
   return {nodes,snapshots,scores:['teamScoreVal','enemyScoreVal'].map(id=>Number(document.getElementById(id).textContent))};
 });
 await writeFile(out+'/match.json',JSON.stringify(result));
 console.log(JSON.stringify(result.nodes),JSON.stringify(result.snapshots.at(-1)));
 assert.ok(result.nodes.every(n=>n>=0));
 assert.ok(result.scores[0]+result.scores[1]>0);
 const closed=await p.evaluate(()=>{
   const t=__tactical,{map,blue}=t.canalState();
   t.quitMatchToLobby();t.resume();
   return [blue.enemies.length,map.film.stats().size,t.gameMenuState().state];
 });
 assert.deepEqual(closed,[0,null,'menu']);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
