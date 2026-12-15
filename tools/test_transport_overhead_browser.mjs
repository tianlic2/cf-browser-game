import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const out=root+'/artifacts/transport-match-audit';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
 if(u.hostname!=='127.0.0.1'||!file.startsWith(root+'/'))return r.abort();
 const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto('http://127.0.0.1:8000/?debug&debugAutoStart=1&debugMap=transport&debugMode=training&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;document.getElementById('viewport').requestPointerLock();t.pause();t.freezeEnemies(true);});
 const result=await p.evaluate(()=>{
  const t=__tactical,a=t.player,fixtures=t.scene.getObjectByName('transport-tween-decks'),q=fixtures.userData;
  const x=6.584743271568993,z=40.22387464208178;
  a.pos.set(x,.0254,z);a.vel.set(0,0,0);a.onGround=true;a.coyote=a.jumpBuf=a.stepLift=0;a.eyeH=1.62;a.yaw=0;a.pitch=0;
  return {bounds:q.overheadBounds.length,ceiling:q.ceilingSurfaceAt(x,z,1.8,3.5,.45),walk:q.canMoveSegment(5,z,8,z,.0254,0,1.78,.45),air:q.canMoveSegment(5,z,8,z,1.55,0,1.78,.45),clear:q.ceilingSurfaceAt(8,z,1.8,3.5,.45)};
 });
 assert(result.bounds>40);assert(Math.abs(result.ceiling-3.2985)<1e-6);assert(result.walk);assert(!result.air);assert.equal(result.clear,Infinity);
 await p.keyboard.down('Space');
 const frames=await p.evaluate(()=>{const t=__tactical,a=t.player,out=[];for(let i=0;i<120;i++){t.simulationStep(1/120);out.push({y:a.pos.y,top:a.pos.y+1.78,vy:a.vel.y});}return out;});
 await p.keyboard.up('Space');
 const peak=Math.max(...frames.map(f=>f.y));assert(peak>1.3&&peak<=result.ceiling-1.78+1e-5,'actual jump stops at render-authored beam');
 await p.evaluate(y=>{const t=__tactical;t.player.pos.y=y;t.camera.position.set(t.player.pos.x,y+t.player.eyeH,t.player.pos.z);t.camera.rotation.set(0,0,0,'YXZ');t.camera.updateMatrixWorld(true);t.renderer.setRenderTarget(null);t.renderer.clear();t.renderer.render(t.scene,t.camera);},peak);
 const pixels=await p.evaluate(()=>{const t=__tactical;t.renderer.clear();t.renderer.render(t.scene,t.camera);return t.renderer.domElement.toDataURL('image/png').split(',')[1];});
 await writeFile(out+'/overhead-current-gl.png',Buffer.from(pixels,'base64'));
 const map=await p.evaluate(()=>__tactical.mapState());assert.equal(map.colliders,2345);assert.equal(map.obstacles,102);assert.deepEqual(errors,[]);
 await writeFile(out+'/overhead-clearance.json',JSON.stringify({result,peak,frames,errors},null,2));console.log({result,peak});
}finally{await browser.close()}
