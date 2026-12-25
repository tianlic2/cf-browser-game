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
 await p.click('button[data-battle=ruins]');
 await p.click('#startBtn');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==="ruins"&&
   __tactical.gameMenuState().state==='playing',null,{timeout:60000});
 await p.evaluate(()=>{
   document.getElementById('viewport').requestPointerLock();
   __tactical.pause();
 });
// Movement-only run with perception disabled. Keep the real spawn positions,
// graph, velocity integration and collision. No teleport inside a scenario.
const run=await p.evaluate(()=>{
 const t=__tactical,m=t.enemyManager,n=m.navigation;
 const tick=()=>m.update(1/30,t.player,n.colliders,m._bounds,true,()=>false);
 const actors=[...m.enemies],seen=new Set(),maxZ=actors.map(()=>-Infinity);
 let minY=0,maxY=0,peakYStep=0;
 m.lastNoise=m.callout=null;
 const ys=actors.map(a=>a.group.position.y);
 for(let frame=0;frame<1800;frame++){
  tick();
  actors.forEach((a,i)=>{
   const q=a.group.position;
   if(!Number.isFinite(q.x+q.y+q.z)||a.wantShoot)throw Error('invalid movement or blind shot');
   minY=Math.min(minY,q.y);maxY=Math.max(maxY,q.y);
   peakYStep=Math.max(peakYStep,Math.abs(q.y-ys[i]));ys[i]=q.y;
   maxZ[i]=Math.max(maxZ[i],q.z);
   if(q.z>6&&q.y>-.5)seen.add(q.x<-11?'west':q.x>11?'east':'centre');
  });
 }
 return {actors:actors.length,minY,maxY,peakYStep,maxZ,lanes:[...seen]};
});
console.log('patrol',JSON.stringify(run));
assert.ok(run.lanes.length>=2&&run.maxZ.some(z=>z>18)&&run.peakYStep<1);
// Preserve real sight and radio. Delay bursts so eliminations cannot end the cover tests.
const result=await p.evaluate(()=>{
 const t=__tactical,m=t.enemyManager,n=m.navigation;
 const pts=[[0,0,17],[2,-16.2,12]];
 const cases=[];
 for(const [k,pt] of pts.entries()){
  const spots=k?[[2,-16.2,5],[-6,-16.2,12],[9,-16.2,12],[2,-15.12,19],[-9,-16.2,21],[12,-16.2,21],[-5,-16.2,27],[10,-16.2,27]]:
    [[-3,1.28,-10],[3,1.28,-9],[-10,0,10],[15,0,15],[0,0,3],[5,0,4],[-7,0,15],[4,.48,23]];
  const q=([x,y,z])=>n.point(n.nearest(x,z,y));
  t.player.pos.copy(q(pt));t.player.vel.set(0,0,0);t.player.onGround=true;
  m.callout=m.lastNoise=null;
  for(const [i,a] of m.enemies.entries()){
   a.group.position.copy(q(spots[i]));a.vel.set(0,0,0);a.burstLeft=0;a.burstPause=1000;a.airborne=false;
   a.group.rotation.y=Math.atan2(pt[0]-a.group.position.x,pt[2]-a.group.position.z);
   a.awareness.memory=0;m.palace.assign(a,i);a.routeWaypoint=null;
  }
  const start=m.enemies.map(a=>a.group.position.toArray());
  const states={},events=[],prev=new Map();
  let lost=0,seen=0;
  for(let j=0;j<450;j++){
   t.simulationStep(1/30);
   for(const [i,a] of m.enemies.entries()){
    const h=a.palace;states[h.order]=(states[h.order]||0)+1;
    if(prev.get(a)!==h.order&&h.pair){
      events.push([j,i,h.order,a.awareness.visible,...a.group.position.toArray().map(x=>+x.toFixed(1))]);
    }
    if(h.order==='shelter'&&!a.awareness.visible)lost++;
    if(h.order==='peek'&&a.awareness.visible)seen++;
    prev.set(a,h.order);
   }
  }
  cases.push({states,lost,seen,start,events});
 }
 return cases;
});
for(const c of result){
 console.log('cover',JSON.stringify({states:c.states,hidden:c.lost,reacquired:c.seen}));
 assert.ok(c.lost>0&&c.states.peek>0);
}
assert.ok(result.some(c=>c.seen>0));
// Force a real scoring death, then isolate the response from new contacts.
// At the second site a ground-level soldier stands directly above the body.
const assistance=await p.evaluate(()=>{
 const t=__tactical,m=t.enemyManager,n=m.navigation;
 const report=[];
 const setups=[
  [[0,0,16],[-12,0,16],[14,0,16],[-3,1.28,-9],[19.5,.136,6],[-20,0,-9],[25,0,-21],[-13,0,-19]],
  [[2,-16.2,10],[2,0,10],[2,-11.52,-5.8],[-11.55,-11.52,30],[18.53,-11.52,31],[-25.4,-16.2,10],[-3,0,12]]
 ];
 for(const [k,points] of setups.entries()){
  m.palace.reset();m.callout=m.lastNoise=null;
  const bots=[...m.enemies];
  for(const [i,a] of bots.entries()){
   const [x,y,z]=points[i],q=n.point(n.nearest(x,z,y));
   a.group.position.copy(q);a.vel.set(0,0,0);a.routeWaypoint=null;
   a.airborne=false;a.reloadT=a.coverT=a.awareness.memory=a.blindT=a.pressure=0;
   m.palace.assign(a,i);
  }
  if(!t.forceKillEnemy(0))throw Error('scoring death failed');
  const calls=[],arrivals=[];
  for(let j=0;j<600;j++){
   m.update(1/30,t.player,n.colliders,m._bounds,true,()=>false);
   for(const [i,a] of bots.entries()){
    const h=a.palace.help;
    if(!h)continue;
    if(a.palace.order==='reinforce'&&!calls.some(c=>c.i===i))
      calls.push({i,time:j/30,goal:h.q});
    if(h.arrived&&!arrivals.some(c=>c.i===i))arrivals.push({i,time:j/30,y:a.group.position.y});
   }
  }
  report.push({calls,arrivals});
 }
 m.loseTarget(null,t.player.pos);
 if(m.enemies.some(a=>a.palace.help||a.palace.pair))throw Error('stale orders');
 return report;
});
console.log('support',JSON.stringify(assistance));
for(const {calls,arrivals} of assistance){
 assert.ok(calls.length>=1&&calls.length<=2&&calls[0].time>=.24&&arrivals.length>=1);
 if(calls.length>1){
  const [a,b]=calls;
  assert.ok(b.time-a.time>.12&&Math.hypot(b.goal.x-a.goal.x,b.goal.z-a.goal.z)>2);
 }
}
assert.ok(assistance[1].calls.every(c=>c.i!==1&&c.goal.y< -15));
assert.deepEqual(errors,[]);
await p.close();
}finally{await browser.close()}
