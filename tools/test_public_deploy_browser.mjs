// Start from the public tree. No debug flags, no live URL.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'../lingyin-map/node_modules/playwright-core/index.mjs');
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||'.');
const out=resolve(process.argv[2]||'artifacts/field-lobby');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{{const map='transport';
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
 const mime={'.svg':'image/svg+xml','.woff':'font/woff','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
 try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}catch{await r.fulfill({status:404,body:'missing'})}
 });

 await p.goto('http://127.0.0.1:8050/',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#bootScreen',{state:'detached',timeout:50000});
 await p.locator('#nicknameInput').fill('试装员');
 await p.locator('#nicknameEnter').click();await p.waitForTimeout(500);
 const maps=()=>p.locator('[data-map]').evaluateAll(ns=>ns.filter(n=>!n.hidden).map(n=>n.dataset.map).sort());
 const groups={};
 for(const mode of ['tdm','training','browse']){
   await p.locator('[data-mode="'+mode+'"]').click();groups[mode]=await maps();
   console.log(mode,groups[mode]);
   if(mode==='tdm')await p.screenshot({path:resolve(out,'lobby.jpg'),quality:94});
 }
 await p.locator('[data-map="lingyin"]').click();await p.waitForTimeout(320);
 await p.locator('[data-mode="tdm"]').click();await p.locator('[data-map="ruins"]').click();
 await p.waitForTimeout(500);
 const fonts=await p.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].map(x=>[x.family,x.status])});
 console.log(fonts);
 await writeFile(resolve(out,'checks.json'),JSON.stringify({groups,fonts,errors,loaded:[...loaded]},null,2));
 assert.deepEqual(groups.tdm,['blacktown','ruins','transport']);assert.deepEqual(groups.training,groups.tdm);
 assert.deepEqual(groups.browse,['blacktown','lingyin','ruins','transport']);
 assert(!fonts.some(x=>x[1]==='error'));assert.deepEqual(errors,[]);
 assert(![...loaded].some(s=>/^(?:assets\/(?:local|bio)\/|models\/|audio\/(?!original\/))/.test(s)));
 console.log('PASS from nickname through map selection');
 }}finally{await browser.close()}
