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
 // Waterway stairs and the two tilted boxes. Only set the initial pose.
 // The second jump starts where the first one actually settled.
 const waterway=[];
 for(const hz of [20,30,60,90,120,144,240]){
   for(const weapon of ['ak','knife']){
     await p.evaluate(weapon=>{
       const t=__tactical;t.switchWeapon(weapon,true);t.clearSwitch();
       if(t.curId()!==weapon)throw Error('unexpected weapon '+t.curId());
     },weapon);
     const place=async(x,z,yaw)=>p.evaluate(({x,z,yaw})=>{
       const t=__tactical,a=t.player,y=t.demolitionActors().nav.surfaceAt(x,z,-1);
       if(!Number.isFinite(y))throw Error('Missing start floor');
       a.pos.set(x,y,z);a.vel.set(0,0,0);
       Object.assign(a,{groundY:y,yaw,eyeH:1.62,onGround:true,crouching:false,jumpBuf:0,coyote:0});
     },{x,z,yaw});
     async function move(key,jump,hold,settle=.48){
       await p.keyboard.down(key);
       if(jump)await p.keyboard.down('Space');
       const step=(seconds)=>p.evaluate(({seconds,hz})=>{
         const t=__tactical,a=t.player,out=[];
         for(let i=0;i<Math.round(seconds*hz);i++){
           const x=a.pos.x,z=a.pos.z;
           t.movementStep(1/hz);
           const speed=Math.hypot(a.pos.x-x,a.pos.z-z)*hz;
           if(!Number.isFinite(a.pos.y+speed)||speed>7.21)throw Error('Invalid displacement '+[hz,speed,...a.pos.toArray()]);
           out.push({x:a.pos.x,y:a.pos.y,z:a.pos.z,ground:a.onGround});
         }
         return out;
       },{seconds,hz});
       const path=await step(hold);
       await p.keyboard.up(key);
       if(jump)await p.keyboard.up('Space');
       path.push(...await step(settle));
       return path;
     }
     const verify=async(path,kind)=>{
       const end=path.at(-1),label=JSON.stringify({kind,hz,weapon,end});
       assert.ok(path.slice(-Math.ceil(.2*hz)).every(f=>f.ground),label);
       const support=await p.evaluate(({kind,x,z,y})=>{
         const t=__tactical,ray=new t.THREE.Raycaster();
         // An off-centre foot may overlap a cap while the player's middle
         // is above a lower tread. Cast through the actual strip.
         if(kind==='cap')z=-5.03;
         ray.set(new t.THREE.Vector3(x,y+.05,z),new t.THREE.Vector3(0,-1,0));
         const hit=ray.intersectObjects(t.scene.getObjectByName('foundry-district').children,false)[0];
         return {height:hit?.point.y,name:hit?.object.name};
       },{kind,...end});
       assert.ok(Math.abs(support.height-end.y)<.005,label+' '+JSON.stringify(support));
       if(kind==='cap')assert.ok(Math.abs(end.z+5.03)<.41,label);
       if(kind==='small'||kind==='high')assert.equal(support.name,'district-packing',label);
       if(kind==='small')assert.ok(end.y> -2.05&&end.y< -1.88,label);
       if(kind==='high')assert.ok(end.y> -1.2&&end.y< -1,label);
       if(kind==='floor')assert.ok(path.every(f=>f.z>=-2.508&&f.y< -1.65)&&end.y< -2.85,label);
       waterway.push({kind,hz,weapon,end});
     };
     await place(-41.5447,-4.21,-Math.PI/2);
     await verify(await move('w',true,.55),'small');
     await verify(await move('w',true,.52),'high');
     for(const [x,z] of [[-40.63,-3.22],[-40.22,-2.588]]){
       await place(x,z,0);
       await verify(await move('w',true,.52),'small');
     }
     await place(-38.86,-2.45,0);
     await verify(await move('w',true,.8),'floor');
     await place(-41.6,-5.68,-Math.PI/2);
     await verify(await move('d',false,.105),'cap');
     await place(-41.6,-5.68,-Math.PI/2);
     await verify(await move('d',true,.24),'cap');
     const up=await move('w',false,weapon==='knife'?.85:1.09);
     assert.ok(up.every(f=>f.ground)&&up.at(-1).x> -35.9,JSON.stringify({weapon,hz,start:up[0],end:up.at(-1),air:up.find(f=>!f.ground)}));
     await verify(up,'cap');
     const down=await move('s',false,weapon==='knife'?1.10:1.4);
     assert.ok(down.every(f=>f.ground)&&down.at(-1).x< -43,JSON.stringify({weapon,hz,start:down[0],end:down.at(-1),air:down.find(f=>!f.ground)}));
     await verify(down,'cap');
     await place(-44.55,-5.03,-Math.PI/2);
     const climb=await move('w',true,weapon==='knife'?1.7:2.0);
     const contact=climb.findIndex(f=>f.ground);
     assert.ok(contact>0&&climb.slice(contact).every(f=>f.ground)&&climb.at(-1).x> -35.7,
       JSON.stringify({hz,weapon,contact,last:climb.at(-1)}));
     await verify(climb,'cap');
   }
 }
 assert.equal(await p.evaluate(()=>__tactical.loopErrors()),0);
 console.log('Waterway checks passed',waterway.length);
 console.log({checked:rows.length,failed,errors});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{await browser.close()}
