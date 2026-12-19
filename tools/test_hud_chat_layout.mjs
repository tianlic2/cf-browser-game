// Validate the public overlay in the actual HUD. Serve the game's static files
// through Playwright so this test never writes messages to a live service.
const {chromium}=await import(process.env.CF_PLAYWRIGHT||'playwright-core');
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.env.CF_PUBLIC_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(process.argv[2]||'artifacts/field-chat');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];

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


 await p.goto('http://127.0.0.1:8050/?debug=1&debugAutoStart=1&debugNoEnemies=1&debugPlayer=0,0,12,0,0',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('#hud:not(.hidden)',{timeout:150000});
 await p.waitForTimeout(1800);
 await p.evaluate(()=>{
   document.getElementById('viewport').requestPointerLock();
   const t=__tactical;t.pause();t.chatClear();
   t.chat.push('战地广播','距离胜利还差 5 次击杀。','system');
   t.chat.push('夜行者','大殿有人，注意右边的回廊。');
   t.chat.push('我','收到，我走钟楼。','me');
   t.chat.push('山间守卫','石阶上还有一个，别急。');
   t.chat.update(.25);
 });
 const shot=async name=>{
   await p.waitForTimeout(170);
   await p.screenshot({path:resolve(out,name+'.jpg'),quality:96});
   const state=await p.evaluate(()=>{
     const b=id=>document.getElementById(id).getBoundingClientRect();
     const open=__tactical.chatIsTyping(),active=b(open?'chatInputWrap':'chatLog'),health=b('vitals');
     return {active:[active.x,active.y,active.width,active.height],open,clear:active.bottom<health.top&&(active.right<innerWidth/2||active.top>innerHeight/2),overflow:chat.scrollWidth-chat.offsetWidth,focus:document.activeElement.id};
   });
   assert.ok(state.clear,name+' must clear the reticle and vitals');
   assert.equal(state.overflow,0);
   if(state.open)assert.equal(state.focus,'chatInput');
 };
 await shot('traffic');
 await p.keyboard.press('Enter');
 await p.keyboard.insertText('我从左边上去，门口见。');
 await shot('radio');
 assert.equal(await p.locator('#chatCount').textContent(),'11 / 60');
 await p.evaluate(()=>{chatInput.dispatchEvent(new CompositionEvent('compositionstart'));chatInput.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true,isComposing:true}));chatInput.dispatchEvent(new CompositionEvent('compositionend'))});
 assert.ok(await p.evaluate(()=>__tactical.chatIsTyping()));
 await p.keyboard.press('Enter');
 assert.equal(await p.locator('#chatLog .chat-text').last().textContent(),'我从左边上去，门口见。');
 await p.evaluate(()=>{const c=__tactical.chat;c.clear();for(let i=0;i<7;i++)c.push('非常长的昵称测试第'+i+'号','<b>这条消息很长</b>'+'保存完整内容。'.repeat(6));c.update(.5)});
 await p.keyboard.press('Enter');await p.keyboard.insertText('山'.repeat(61));
 assert.equal(await p.locator('#chatHistory .chat-line').count(),6);
 assert.equal(await p.locator('#chatHistory b').count(),0);
 assert.equal(await p.locator('#chatCount').textContent(),'60 / 60');
 const before=await p.evaluate(()=>chatHistory.scrollTop);
 await p.keyboard.press('PageUp');
 const scrolled=await p.evaluate(()=>chatHistory.scrollTop);
 assert.ok(before>scrolled);
 await p.mouse.wheel(0,400);
 await p.waitForFunction(y=>chatHistory.scrollTop>y,scrolled);
 await shot('long');
 for (const [width,height] of [[810,480],[390,844],[540,360]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>__tactical.resume());await p.waitForTimeout(450);await p.evaluate(()=>__tactical.pause());
   await shot('small'+width);
 }
 await p.keyboard.press('Enter');
 await p.evaluate(()=>{const c=__tactical.chat;c.update(10);c.update(10)});
 assert.ok(await p.evaluate(()=>__tactical.chatLines().every(l=>l.age<9)));
 await p.keyboard.press('Enter');
 assert.equal(await p.locator('#chatHistory .chat-line').count(),6);
 await p.evaluate(()=>{__tactical.chatClose();__tactical.chatClear()});
 assert.equal(await p.locator('#chatHistory .chat-line').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS match chat: input, IME, plain text, scrollback, timing and layout');
}finally{await browser.close()}
