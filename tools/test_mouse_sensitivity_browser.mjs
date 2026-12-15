import {chromium} from '../lingyin-map/node_modules/playwright-core/index.mjs';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const publicQA=!!process.env.CF_PUBLIC_ROOT;
const out=fileURLToPath(new URL('../artifacts/mouse-sensitivity',import.meta.url));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{let owner=null;Object.defineProperty(document,'pointerLockElement',{get:()=>owner});HTMLElement.prototype.requestPointerLock=function(){owner=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve()};document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'));};});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),relative=decodeURIComponent(u.pathname).replace(/^\/cf-browser-game\//,'/'),file=resolve(root,'.'+(relative==='/'?'/index.html':relative));
 if(!['127.0.0.1','tianlic2.github.io'].includes(u.hostname)||!file.startsWith(root+'/'))return r.abort();
 const mime={'.svg':'image/svg+xml','.ttf':'font/ttf','.jpg':'image/jpeg','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });
 await p.goto((publicQA?'https://tianlic2.github.io/cf-browser-game/':'http://127.0.0.1:8000/')+'?debug&debugAutoStart=1&debugMap=transport&debugMode=training&debugNoEnemies=1');
 await p.waitForFunction(()=>window.__tactical?.mapState().id==='transport' && __tactical.mapState().navNodes>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout:120000});
 await p.evaluate(()=>{const t=__tactical;t.pause();t.freezeEnemies(true);t.player.pos.set(7,.0254,-15);t.player.vel.set(0,0,0);t.player.onGround=true;t.player.coyote=t.player.jumpBuf=0;t.player.yaw=Math.PI;document.getElementById('viewport').requestPointerLock();});
 const open=async()=>{await p.evaluate(()=>__tactical.openGameMenu());await p.locator('#gameMenuSettingsOpen').click();};
 const close=async()=>{await p.locator('#gameMenuSettingsBack').click();await p.locator('#gameMenuResume').click();await p.waitForTimeout(320);};
 const change=async(key,value)=>{await p.locator('#mouseSensitivity'+key).evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);};
 const motion=()=>p.evaluate(()=>{const t=__tactical;t.player.yaw=0;t.player.pitch=0;document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:100,movementY:20,clientX:100,clientY:100}));return {yaw:t.player.yaw,pitch:t.player.pitch,stage:t.scopeStage(),gun:t.curId()};});
 await open();assert.equal(await p.locator('#mouseSensitivityNormal').inputValue(),'1');assert.equal(await p.locator('#mouseSensitivitySniper').inputValue(),'1');
 await p.locator('#mouseSensitivityNormal').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'mouseSensitivitySniper','keyboard trap includes sliders');
 await change('Normal',2);await change('Sniper',.5);assert.deepEqual(await p.evaluate(()=>__tactical.mouseSensitivity()),{normal:2,sniper:.5});
 await p.setViewportSize({width:1280,height:720});await p.screenshot({path:out+'/settings-1280.png'});
 await p.setViewportSize({width:390,height:844});await p.screenshot({path:out+'/settings-390.png'});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);await p.setViewportSize({width:1280,height:720});
 await close();const normal=await motion();assert(Math.abs(normal.yaw+.44)<1e-10);assert(Math.abs(normal.pitch+.088)<1e-10);
 await p.evaluate(()=>{const t=__tactical;t.switchWeapon('barrett');for(let i=0;i<60;i++)t.simulationStep(.05);t.setScoped(true);});
 const sniperA=await motion();assert.equal(sniperA.gun,'barrett');assert.equal(sniperA.stage,1);assert(Math.abs(sniperA.yaw+.0022*.5*(40/90)*100)<1e-10);
 await open();await change('Normal',.3);await close();const sniperNormalChanged=await motion();assert(Math.abs(sniperA.yaw-sniperNormalChanged.yaw)<1e-10,'normal slider cannot change scoped sniper');
 await open();await change('Sniper',1.5);await close();const sniperB=await motion();assert(Math.abs(sniperB.yaw-sniperA.yaw*3)<1e-10);
 await p.mouse.click(640,360,{button:'right'});const secondZoom=await motion();assert.equal(secondZoom.stage,2);assert(Math.abs(secondZoom.yaw+.0022*1.5*(10/90)*100)<1e-10);
 await p.evaluate(()=>__tactical.setScoped(false));const normalB=await motion();assert(Math.abs(normalB.yaw+.0022*.3*100)<1e-10,'sniper hip fire uses ordinary sensitivity');
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('cf.mouseSensitivity')));assert.deepEqual(saved,{normal:.3,sniper:1.5});
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#bootScreen',{state:'detached',timeout:150000});const restored=await p.evaluate(()=>__tactical.mouseSensitivity());assert.deepEqual(restored,saved);
 await p.waitForFunction(()=>__tactical.gameMenuState().state==='playing',null,{timeout:150000});await open();await p.locator('#mouseSensitivityReset').click();assert.deepEqual(await p.evaluate(()=>__tactical.mouseSensitivity()),{normal:1,sniper:1});
 assert.deepEqual(errors,[]);await writeFile(out+'/report.json',JSON.stringify({publicQA,normal,sniperA,sniperNormalChanged,sniperB,secondZoom,normalB,saved,restored,errors},null,2));console.log('PASS: normal/sniper independence, real mouse handler angles, both zoom levels, keyboard sliders, viewport fit, reload persistence and reset');
}finally{await browser.close()}
