// Run against the game next to this script, via a simulated HTTP subpath.
// node tools/test_operations_browser.mjs [output folder] [width] [height] [full|quick|error]
// CF_PLAYWRIGHT may be an absolute path to playwright-core/index.mjs.
const {chromium}=await import(process.env.CF_PLAYWRIGHT || 'playwright-core');
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '..');
const out = resolve(process.argv[2] || resolve(root,'artifacts/operations'));
const viewport = { width: Number(process.argv[3] || 1440), height: Number(process.argv[4] || 900) };
const origin = 'http://127.0.0.1:8050';
const mime = {'.svg':'image/svg+xml','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4'};
await mkdir(out, {recursive:true});
const start = Date.now();
const report = { viewport, pointerLock:'not required for lobby', debug:[], steps:{}, errors:[], requests:[] };
const save = () => writeFile(resolve(out, 'checks.json'), JSON.stringify(report, null, 2));
const error = s => { report.errors.push(String(s)); console.error(String(s).slice(-1200)); };
const browser = await chromium.launch({channel:'chrome',headless:true});
const page = await browser.newPage({viewport,deviceScaleFactor:1});
page.on('pageerror',e=>error(e.stack||e));
page.on('console',m=>{ if(m.type()==='error')error(m.text()); });
page.on('response',r=>{ if(r.status()>=400)error(r.status()+' '+r.url()); });

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY="1";
page.setDefaultTimeout(25000);
const click=s=>page.locator(s).click();
const wait=ms=>page.waitForTimeout(ms);
const shot=async (name,delay=345)=>{
  await page.mouse.move(1,1);
  await wait(delay);
  report.steps[name]=await page.evaluate(()=>{
    const rect=node=>{let {x,y,width,height}=node.getBoundingClientRect();return [x,y,width,height,node.scrollWidth,node.scrollHeight].map(Math.round)};
    return Object.fromEntries(Array.from(document.querySelectorAll('#menu,.ops-play,#menu .lobby-tab,#lobbyMapName,.ops-mission,.ops-locations,#startBtn,.ops-dock,.ops-intel,.ops-load-row,#mapLoadName,#mapLoadRetry,.ops-footer,.lobby-body,.lobby-pane:not(.hidden)')).map(node=>[node.id||node.className+' '+node.textContent.slice(0,5),rect(node)]))
  });
  await page.screenshot({path:resolve(out,name+'.jpg'),quality:94});
  console.log(Date.now()-start,name);
  await save();
};
let release;
const waitMain=new Promise(resolve=>{release=resolve});
try{
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=decodeURIComponent(u.pathname);
   if(u.origin!==origin||!path.startsWith('/game/')){error('Unexpected '+path);return r.abort()}
   const rel=path.slice(6)||'index.html',file=resolve(root,rel);
   if (!file.startsWith(root+'/'))return r.abort();
   if(rel==='scripts/main.js')await waitMain;
   report.requests.push(rel);
   if(rel==='scripts/ruins_map.js'&&process.argv[5]==='error'){
     return r.fulfill({status:200,contentType:'text/javascript',body:'throw Error("测试注入 · 资源暂不可用 · 模拟加载失败。A long module name should wrap without obscuring the retry button.")'})
   }
   try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'})}
   catch{await r.fulfill({status:404,body:'missing'}).catch(()=>{})}
 });
 await page.goto(origin+'/game/',{waitUntil:'commit'});
 await page.locator('.ops-top').first().waitFor();
 assert.equal(await page.title(),'暗潮行动 · UNDERTOW');
 assert.equal(await page.locator('.ops-title').textContent(),'UNDERTOW');
 assert.equal(await page.locator('.ops-kicker').first().textContent(),'暗潮行动');
 assert.equal(await page.locator('.ops-brand[aria-label="暗潮行动 UNDERTOW"]').count(),4);
 assert.match(await page.locator('#bootScreen .boot-grid').evaluate(el=>getComputedStyle(el).backgroundImage),/palace-boot\.webp/);
 await shot('boot'); release();
 await page.waitForFunction(()=>!document.querySelector('#bootScreen')||!!document.querySelector('#bootScreen.is-error'),null,{timeout:120000});
 if(await page.locator('#bootScreen.is-error').count())throw Error('failed to boot');
 assert.match(await page.locator('#nicknameGate').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/palace-boot\.webp/);
 await shot('name');
 await page.locator('#nicknameInput').fill('夜航员');
 await click('#nicknameEnter');
 await shot('lobby');
 assert.equal(await page.locator('#lobbyNickname').innerText(),'夜航员');
 assert.equal(await page.evaluate(()=>localStorage.getItem('tactical.nickname')),'夜航员');
 assert.equal(await page.locator('#mapSelect,#modeSelect,#opsInvite').count(),0);
 assert.equal(await page.locator('#lobbyMapName').innerText(),'霜林遗宫');
 assert.match(await page.locator('.ops-mission').innerText(),/团队竞技/);
 const poster=page.locator('.ops-locations img');
 assert.equal(await poster.count(),1);
 assert(await poster.isVisible());
 assert.equal(await poster.evaluate(async img=>{await img.decode();return new URL(img.currentSrc).pathname}),'/game/assets/map-posters/ruins.jpg');
 const tactics=page.locator('.ops-locations .ops-tactics p');
 assert(await tactics.isVisible());
 assert.match(await tactics.innerText(),/钟楼.*地宫/);
 assert.equal(report.requests.includes('scripts/ruins_map.js'),false,'map should load only after start');
 if(process.argv[5]==='quick'){assert.deepEqual(report.errors,[]);report.passed=true}
 else if(process.argv[5]==='error'){
  await click('#startBtn');
  await page.locator('#mapLoadRetry').waitFor();await shot('error');
  const result=await page.evaluate(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect();
    return {map:mapLoadScreen.dataset.map,status:rect('mapLoadDetail').bottom,button:rect('mapLoadRetry').top,focused:document.activeElement.id};
  });
  assert.equal(result.map,'ruins');
  assert.equal(await page.locator('#mapLoadName').innerText(),'霜林遗宫');
  assert(result.status<result.button);
  assert.equal(result.focused,'mapLoadRetry');
  assert.equal(report.errors.length,1);assert(report.errors[0].includes('测试注入'));
  report.expectedFailure=result;report.passed=true;
 } else {
  const count=async()=>Number(await page.locator('#enemyCountVal').innerText());
  const initialCount=await count();
  await click('#enemyMinus');
  assert.equal(await count(),initialCount-1);
  await click('#mlDiff [data-diff="hard"]');
  assert.equal(await page.locator('#mlDiff .active').getAttribute('data-diff'),'hard');
  assert.equal(await page.locator('#mlDiff [aria-pressed="true"]').getAttribute('data-diff'),'hard');
  await click('#opsMembers');await shot('roster');
  assert.equal(await page.locator('#roomEnemyList .occupied').count(),initialCount-1);
  assert.equal(await page.locator('#roomPlayerList .is-host .room-member-name').innerText(),'夜航员');
  await click('#opsRoster [data-close]');
  await click('#enemyPlus');assert.equal(await count(),initialCount);
  await click('#opsChat');await page.locator('#roomChatInput').fill('test');await page.keyboard.press('Enter');
  assert((await page.locator('#roomChatLog').innerText()).includes('test'));await page.keyboard.press('Escape');
  await click('#renameNicknameBtn');await shot('rename');
  await page.locator('#nicknameInput').fill('临时昵称');await click('#nicknameCancel');
  assert.equal(await page.locator('#lobbyNickname').innerText(),'夜航员');
  await click('#opsLoadout');await shot('storage');
  assert.equal(await page.locator('[data-tab="storage"]').getAttribute('aria-selected'),'true');
  await click('.inventory-slot[data-slot="secondary"]');
  assert.equal(await page.locator('.inventory-slot.active').getAttribute('data-slot'),'secondary');
  assert.deepEqual(await page.locator('#lobbyTabs button').allTextContents(),['游戏大厅','我的仓库','军械库']);
  await click('[data-tab="play"]');
  for(const [width,height] of [[1280,720],[1024,640],[820,480],[390,844],[1920,1080]]){
    await page.setViewportSize({width,height});await shot('width-'+width);
    const view=report.steps['width-'+width];
    const [x,y,w,h]=view.startBtn;
    assert(x>=0 && y>0 && x+w<=width+1 && y+h<=view['room-panel-play'][1]+view['room-panel-play'][3]+1, 'start button clipped at '+width);
    assert.equal(view['room-panel-play'][2],view['room-panel-play'][4],'horizontal lobby overflow at '+width);
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
 }
}catch(e){error(e.stack);await page.screenshot({path:resolve(out,'failure.jpg'),quality:90,timeout:4000}).catch(()=>{});process.exitCode=1}
finally{release();await save();await browser.close()}

