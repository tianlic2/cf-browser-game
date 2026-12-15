import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const publicQA=!!process.env.CF_PUBLIC_ROOT;
const out=process.env.CF_REFIT_OUT||fileURLToPath(new URL('../artifacts/transport-cf-jump',import.meta.url));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'/');let file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(process.argv.includes('--baseline')&&['/scripts/main.js','/scripts/classic_map.js','/scripts/player_jump_motion.js'].includes(u.pathname))file='/private/tmp/cf-edge-public-20261206'+u.pathname;
 if(!['127.0.0.1','tianlic2.github.io'].includes(u.hostname)||(!file.startsWith(root+'/')&&!file.startsWith('/private/tmp/cf-edge-public-20261206/')))return r.abort();
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto((publicQA?'https://tianlic2.github.io/cf-browser-game/':'http://127.0.0.1:8000/')+'?debug&debugAutoStart=1&debugMap=transport&debugMode=training&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.pause();t.freezeEnemies(true);t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);t.player.onGround=true;t.player.coyote=t.player.jumpBuf=0;t.player.yaw=Math.PI;document.getElementById('viewport').requestPointerLock();});
 const cases=await p.evaluate(async()=>{
  const t=__tactical,all=t.colliders(),{intersectsBrush,canMoveThroughBrushes}=await import('./scripts/brush_collision.js');
  const chosen=[139,140,141,144,145,169,173,236,340,341,142,158],out=[];
  const byId=id=>all[0].sourceBrush===undefined?all[id]:all.find(c=>c.sourceBrush===id);
  for(const id of chosen){const c=byId(id);for(const axis of ['x','z'])for(const side of [-1,1])for(const approach of (c.h<1.3?['near']:['run'])){
   const gap=approach==='run'?3:.04,half=axis==='x'?c.hx:c.hz;
   const x=c.x+(axis==='x'?side*(half+.45+gap):0),z=c.z+(axis==='z'?side*(half+.45+gap):0),floor=t.supportAt(x,z,.4,0);
   if(Math.abs(x)>t.bounds().hw-.45||Math.abs(z)>t.bounds().hl-.45||!Number.isFinite(floor)||Math.abs(floor-.0254)>.08)continue;
   const others=all.filter(b=>b!==c);
   if(all.some(b=>intersectsBrush(b,x,z,floor,.45,0,1.78,all)))continue;
   let clear=true;const steps=Math.ceil(Math.hypot(c.x-x,c.z-z)/.10);
   for(let i=1;i<=steps;i++){const px=x+(c.x-x)*i/steps,pz=z+(c.z-z)*i/steps;if(others.some(b=>intersectsBrush(b,px,pz,floor,.45,0,1.78,all))){clear=false;break;}}
   if(!clear)continue;
   out.push({id,box:{x:c.x,z:c.z,h:c.h,hx:c.hx,hz:c.hz},axis,side,approach,x,z,floor,yaw:axis==='x'?(side>0?Math.PI/2:-Math.PI/2):(side>0?0:Math.PI)});
  }}
  // Taller adjacent cargo must remain reachable from the actual lower crate,
  // rather than granting an oversized ordinary jump from the deck.
  for(const [from,id] of [[139,140],[236,340]]){
   const start=byId(from),c=byId(id),dx=c.x-start.x,dz=c.z-start.z;
   out.push({id,from,box:{x:c.x,z:c.z,h:c.h,hx:c.hx,hz:c.hz},axis:'adjacent',side:0,approach:'near',x:start.x,z:start.z,floor:start.h,yaw:Math.atan2(-dx,-dz)});
  }
  return out;
 });
 assert(cases.length>10,'multiple real open approaches');assert(cases.some(c=>c.box.h>2.5),'actual tall cargo guard');const runs=[];
 for(const fps of [30,120,240])for(const item of cases)for(const mode of (item.box.h-item.floor>1.5?['normal','duck']:['normal'])){
  await p.evaluate(item=>{const a=__tactical.player;a.pos.set(item.x,item.floor,item.z);a.vel.set(0,0,0);a.onGround=true;a.groundY=item.floor;a.coyote=a.jumpBuf=a.stepLift=a.viewDip=a.landingView=0;a.crouching=false;a.airDuckLift=0;a.eyeH=1.62;a.yaw=item.yaw;},item);
  await p.keyboard.down('w');if(item.approach==='run')await p.evaluate(fps=>{for(let i=0;i<Math.round(.2*fps);i++)__tactical.simulationStep(1/fps);},fps);
  await p.keyboard.down('Space');
  const initial=await p.evaluate(fps=>{const a=__tactical.player,frames=[];for(let i=0;i<Math.round(.12*fps);i++){__tactical.simulationStep(1/fps);frames.push({x:a.pos.x,y:a.pos.y,z:a.pos.z,vx:a.vel.x,vz:a.vel.z,ground:a.onGround,lift:a.airDuckLift});}return frames;},fps);
  if(mode==='duck')await p.keyboard.down('ControlLeft');
  const run=await p.evaluate(({item,fps,mode,initial})=>{const a=__tactical.player,frames=[...initial];let landed=false,landFrame=-1;
   for(let i=0;i<Math.round(1.6*fps);i++){
    __tactical.simulationStep(1/fps);frames.push({x:a.pos.x,y:a.pos.y,z:a.pos.z,vx:a.vel.x,vz:a.vel.z,ground:a.onGround,lift:a.airDuckLift});
    if(!landed&&a.onGround&&Math.abs(a.pos.y-item.box.h)<.015){landed=true;landFrame=i;document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));}
    if(landed&&i-landFrame>fps*.4)break;
   }
   const finite=frames.every(f=>[f.x,f.y,f.z,f.vx,f.vz].every(Number.isFinite));
   return {landed,stable:landed&&a.onGround&&Math.abs(a.pos.y-item.box.h)<.015,expectedReachable:(mode==='duck'&&item.box.h-item.floor<2.17)||item.box.h-item.floor<1.5,finite,peak:Math.max(...frames.map(f=>f.y)),end:frames.at(-1),frames};
  },{item,fps,mode,initial});
  await p.keyboard.up('w');await p.keyboard.up('Space');await p.keyboard.up('ControlLeft');
  const stand=await p.evaluate(fps=>{for(let i=0;i<Math.round(.2*fps);i++)__tactical.simulationStep(1/fps);const a=__tactical.player;return {ground:a.onGround,y:a.pos.y,crouching:a.crouching,lift:a.airDuckLift};},fps);
  if(run.stable){assert(stand.ground&&!stand.crouching&&stand.lift===0&&Math.abs(stand.y-item.box.h)<.015,'release duck on top extends upward, never into crate');}
  runs.push({...item,fps,mode,...run,stand});
 }
 // Normal and duck jumps now have distinct reach, with the same launch velocity.
 const baseline=process.argv.includes('--baseline');const summary={publicQA,cases:cases.length,boxes:[...new Set(cases.map(c=>c.id))],attempts:runs.length,landed:runs.filter(r=>r.landed).length,stable:runs.filter(r=>r.stable).length,reachable:runs.filter(r=>r.expectedReachable===true).length,nearApex:runs.filter(r=>r.expectedReachable===null).map(({frames,...r})=>({id:r.id,fps:r.fps,landed:r.landed})),blockedHigh:runs.filter(r=>r.expectedReachable===false&&!r.landed).length,failed:runs.filter(r=>r.expectedReachable!==null&&r.stable!==r.expectedReachable).map(({frames,...r})=>r),errors:await p.evaluate(()=>__tactical.loopErrors())};
 assert(runs.every(r=>r.finite));assert.equal(summary.errors,0);
 await writeFile(out+'/'+(baseline?'before':'after')+'.json',JSON.stringify({summary,runs},null,2));console.log(JSON.stringify({...summary,failed:summary.failed.map(r=>({id:r.id,axis:r.axis,side:r.side,approach:r.approach,fps:r.fps,peak:r.peak,end:r.end}))}));
 if(!baseline)assert.equal(summary.failed.length,0,'ordinary low/adjacent routes and duck cargo routes reachable; standing high jumps blocked');
}finally{await browser.close()}
