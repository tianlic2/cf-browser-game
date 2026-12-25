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
 const rows=[];
 // Start with a 6 cm gap between the body and each obstacle. Position and
 // height are sampled from the shipped survey. Never teleport during a jump.
 const routes=[
  // x, z, ground, direction X/Z, box top (or distance to clear a window)
  [32.575,-43.434,4.298,-1,0,6.248],
  [5.8298,-48.5546,1.372,1,0,2.835],
  [18.41,-33.1704,1.372,0,-1,2.835],
  [-5.021,-36.1188,1.372,1,0,3.322],
  [-11.56,15.0876,1.372,-1,0,3.322],
  [-32.3088,-40.0426,1.859,0,1,3.81],
  [-29.848,6.3094,1.859,-1,0,3.81],
  [-31.3558,-.5304,-2.53,1,0,-.579],
  [21.846,-32.9489,-1.554,-1,0,-.091],
  [-16.9246,-32.583,-.091,-1,0,1.128],
  [-24.1402,-11.5132,3.322,0,1,4.542],
  ...[-7.3456,-3.9319,-.5181,2.8956,6.3094].map(z=>[5.7526,z,1.859,-1,0,null,1.45]),
  [-20.139,-43.7997,3.322,1,0,null,1.7],
  [-18.3876,-43.7997,3.078,-1,0,null,1.7],
  [50.5746,4.3587,3.322,1,0,null,1.45],
  [52.0822,4.3587,3.81,-1,0,null,1.45],
  [28.629,-46.2992,5.639,1,0,null,1.94],
  [30.6242,-46.2992,5.273,-1,0,null,1.94],
 ];
 for(const hz of [30,60,120,144]){
  for(const route of routes){
   await p.evaluate(([x,z,y,u,v])=>{
    const t=__tactical,a=t.player;
    a.pos.set(x,t.supportAt(x,z,y+.01,0),z);
    if(Math.abs(a.pos.y-y)>.005)throw Error('Invalid takeoff surface '+[x,z,y,a.pos.y]);
    a.vel.set(0,0,0);
    Object.assign(a,{yaw:Math.atan2(-u,-v),onGround:true,crouching:false,jumpBuf:0,coyote:0,eyeH:1.62});
   },route);
   await p.keyboard.down('w');
   await p.keyboard.down('Space');
   const row=await p.evaluate(({route,hz})=>{
    const t=__tactical,a=t.player,[x,z,y,u,v,top,depth]=route;
    let landed=false,through=false,tucked=false,jumps=0,rise=0,advance=0;
    for(let i=0;i<1.25*hz;i++){
     const grounded=a.onGround;
     t.movementStep(1/hz);
     if(grounded&&a.vel.y>0)jumps++;
     const f=(a.pos.x-x)*u+(a.pos.z-z)*v;
     advance=Math.max(f,advance);
     rise=Math.max(rise,a.pos.y-y);
     if(top!==null&&a.onGround&&Math.abs(a.pos.y-top)<.01&&f>.51)landed=true;
     if(depth&&f>=depth)through=true;
     tucked||=a.crouching;
     if(!Number.isFinite(f+a.pos.y))throw Error('Nonfinite position');
    }
    return {hz,x,z,landed,through,tucked,jumps,high:top!==null&&top-y>1.51,rise,advance};
   },{hz,route});
   await p.keyboard.up('Space');await p.keyboard.up('w');
   rows.push(row);
  }
 }
 // A wall and the high side of a window must remain solid. No auto-vault
 // on walking contact, and no extra lift in an unassisted vertical jump.
 const controls=await p.evaluate(()=>{
   const t=__tactical,a=t.player;
   function run(x,z,y,walk,jump,runup=false,duck=false){
     a.pos.set(x,t.supportAt(x,z,y+.01,0),z);
     a.vel.set(0,0,0);
     Object.assign(a,{yaw:-Math.PI/2,onGround:true,crouching:false,jumpBuf:0,coyote:0,eyeH:1.62});
     const key=(code,d)=>document.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code,bubbles:true}));
     if(walk)key('KeyW',true);
     if(runup)for(let i=0;i<20;i++)t.movementStep(1/120);
     const takeoffSpeed=a.vel.x;
     if(jump)key('Space',true);
     let rise=0,peak=0;
     for(let i=0;i<144;i++){
       if(duck&&i===17)t.setCrouch(true);
       t.movementStep(1/120);
       rise=Math.max(rise,a.pos.y-y);peak=Math.max(peak,a.pos.x-x);
     }
     if(duck)t.setCrouch(false);
     key('Space',false);key('KeyW',false);
     return {rise,peak,takeoffSpeed};
   }
   return [run(-5.021,-36.1188,1.372,true,false),run(4.2452,-7.3456,-1.554,true,true),
     run(-5.021,-36.1188,1.372,false,true),
     run(-6.321,-36.1188,1.372,true,true,true),
     run(-5.021,-36.1188,1.372,true,true,false,true)];
 });
 assert.ok(controls[0].peak<.1 && controls[0].rise<.01);
 assert.ok(controls[1].peak<.1 && controls[1].rise<1.62);
 assert.ok(Math.abs(controls[2].rise-1.05)<.003 && controls[2].peak<.001);
 assert.ok(controls[3].takeoffSpeed>2 && controls[3].peak>1.25 && controls[3].peak<1.4 && controls[3].rise<1.06);
 assert.ok(controls[4].peak<.1 && controls[4].rise<1.06);
 console.log({controls,high:rows.filter(r=>r.high).length,landed:rows.filter(r=>r.landed).length,windows:rows.filter(r=>r.through).length});
 const failed=rows.filter(r=>r.jumps!==1||(r.high ? r.landed||r.advance>.11||r.rise>1.051 : !(r.landed||r.through)));
 console.log({checked:rows.length,failed,errors});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{await browser.close()}
