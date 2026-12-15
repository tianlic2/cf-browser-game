import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(process.env.CF_PUBLIC_ROOT||process.cwd()),out=process.env.CF_REFIT_OUT||'artifacts/transport-refit-check';
const {chromium}=await import(pathToFileURL(resolve('lingyin-map/node_modules/playwright-core/index.mjs')));
const live=process.env.CF_LIVE==='1',published=live||!!process.env.CF_PUBLIC_ROOT;
const origin=published?'https://tianlic2.github.io':'http://127.0.0.1:8000';
const prefix=published?'/cf-browser-game/':'/',width=1280,height=720,timeout=120000;
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml',
  '.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.wasm':'application/wasm'};
async function record(){
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    page.setDefaultTimeout(timeout);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(String(e).slice(0,1400))});
    page.on('console',m=>{if(m.text().startsWith('{'))console.log(m.text());if(m.type()==='error'&&!m.text().includes('404')){errors.push(m.text());console.error(m.text().slice(0,1400));}});
    if(published){
      page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
      page.on('request',r=>{if(/assets\/local\/(?!fox_npc)|kukri_dragon|m4_ironbeast|\/models\/skins\//.test(r.url()))errors.push(r.url());});
    }
    if(!live)await page.route('**/*',async r=>{
      const u=new URL(r.request().url()),p=decodeURIComponent(u.pathname);
      if(u.origin!==origin||!p.startsWith(prefix))return r.abort();
      const file=resolve(root,p.slice(prefix.length)||'index.html');
      if(!file.startsWith(root+sep))return r.abort();
      try{await r.fulfill({path:file,contentType:mime[extname(file)]||'application/octet-stream'});}
      catch{await r.fulfill({status:404,body:'missing'}).catch(()=>{});}
    });
    await page.addInitScript(()=>{
      localStorage.setItem('tactical.nickname','Ship test');
      let owner=null;
      const setOwner=e=>{owner=e;document.dispatchEvent(new Event('pointerlockchange'));};
      Object.defineProperty(document,'pointerLockElement',{get:()=>owner});
      HTMLElement.prototype.requestPointerLock=async function(){setOwner(this)};
      document.exitPointerLock=()=>setOwner(null);
    });
    if(process.argv.includes('--rays'))await page.addInitScript(()=>{
      localStorage.setItem('cf.transportRayLighting','true');
      localStorage.setItem('cf.transportRayReflections','true');
    });
    await page.goto(origin+prefix+'?debug&debugMap=transport&debugMode=tdm&debugAutoStart=1&debugNoEnemies=1',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__tactical?.mapState().colliders>0&&__tactical.gameMenuState().state==='playing',null,{polling:150,timeout});
    await page.evaluate(()=>{
      const t=__tactical;t.freezeEnemies(true);t.player.vel.set(0,0,0);
      document.getElementById('viewport').requestPointerLock();
    });
    await page.locator('#bootScreen').waitFor({state:'detached'});
    await page.evaluate(()=>{const t=__tactical;t.pause();for(let i=0;i<55;i++)t.simulationStep(.025);});
    await mkdir(out,{recursive:true});
    const result=await page.evaluate(()=>{
      const t=__tactical,nav=t.enemyManager.navigation;
      const root=t.scene.getObjectByName('transport-refit');
      for(const name of ['transport-distant-quay','transport-bulk-terminal','transport-quay-fenders','transport-boiler-vapour']){
        if(t.scene.getObjectByName(name))throw Error('unexpected shore scenery '+name);
      }
      let triangles=0,meshes=0;
      root.traverse(m=>{
        if(!m.isMesh)return;
        meshes++;
        const g=m.geometry;
        for(const a of Object.values(g.attributes))if(!a.array.every(Number.isFinite))throw Error(m.name);
        triangles+=(g.index?.count??g.attributes.position.count)*(m.count??1)/3;
      });
      const state=t.mapState(),points=[
        [-19,.0254,2],[-20.7,1.1054,-10],[-5.3,-2.4384,6.1],[-10.4,-5.15,11.1],
        [13.98,3.58,11.78],[13.98,.0254,11.78],[18.6,.0254,-16],[0,.0254,0],
        [-18.18,3.19,-56],[18.18,3.19,56],[-21.91,-3.76,4.84],[-20.10,-5.15,11.35],
        [-6,.0254,-59],[4,.0254,60],[18.66,.0254,-56],[-18.66,.0254,56],
        [-1,.0254,71],[1,.0254,-71],
      ];
      const distances=Object.values(state.spawns).map(team=>{
        const [x,y,z]=team[0];nav.update({x,y,z});
        return points.map(([px,py,pz])=>{
          const id=nav.nearest(px,pz,py),p=nav.point(id);
          if(!p||Math.abs(p.y-py)>.1||Math.hypot(p.x-px,p.z-pz)>1)throw Error('nav surface '+[px,py,pz]);
          return nav.distance[id];
        });
      });
      return {colliders:state.colliders,obstacles:state.obstacles,nodes:state.navNodes,triangles,meshes,distances,
        connected:nav.distance.filter(d=>d>=0).length,columns:nav.xs.length};
    });
    console.log(result);
    assert.deepEqual([result.colliders,result.obstacles],[1521,93]);
    assert(result.triangles<230000 && result.meshes<58);
    assert(result.distances.flat().every(n=>n>0));
    const paths={
      gallery:[[13.98,.0254,-1],[13.98,3.58,11.78],[13.98,.0254,24.69]],
      beneath:[[9,.0254,11.75],[20,.0254,11.75]],
      cabin:[[-5.3,.0254,12.85],[-5.3,-2.4384,1.05],[-10.44,-2.4384,1.05],[-10.44,-5.15,11.38]],
      passage:[[-5.3,-2.4384,6.1],[6,-2.4384,6.1]],
      boat:[[-9.6,.0254,1.56],[-21,.0254,1.56],[-21,1.1054,-10.52],[-21,.0254,-16.8],[-9.5,.0254,-16.8]],
      aft:[[-9.7,.0254,21.56],[-18.6,.0254,21.56]],
      bow:[[9.1,.0254,-25],[17.7,.0254,-25]]
    };
    const station=(x,z,y=.0254)=>[x,y,z];
    const lower=(x,z)=>station(x,z,-5.15);
    const bench=(x,z)=>station(x,z,-3.76);
    paths.dive=[lower(-10.35,11.35),lower(-20.10,11.35),station(-20.10,21.56)];
    paths.ring=[lower(-16.945,11.35),bench(-16.945,8.04),bench(-16.49,7.89),
      bench(-16.49,2.05),bench(-21.97,2.05),bench(-21.97,7.88),bench(-21.535,8.04),lower(-21.535,11.35)];
    for(const sign of [-1,1]){
      const prefix=sign<0?'flight':'recovery';
      const at=(x,z,y)=>station(sign*x,sign*z,y);
      for(const side of [-1,1]){
        paths[prefix+side]=[at(9*side,42),at(9*side,47.96),at(12*side,47.96),at(12*side,68.50)];
        paths[prefix+'Door'+side]=[at(9*side,42),at(9*side,53.1)];
      }
      paths[prefix+'Rim']=[at(-12,68.5),at(12,68.5)];
      paths[prefix+'Rack']=[at(-19.66,27),at(-19.66,48.5),at(-18.66,48.5),at(-18.66,64.74)];
      paths[prefix+'Tower']=[at(18.73,27),at(18.73,44.5),at(18.18,44.5),at(18.18,55,3.19),at(18.18,sign<0?64.87:66.92)];
      paths[prefix+'Below']=[at(12,56.3),at(21.6,56.3)];
    }
    paths.submersible=[station(0,52.4),station(0,70.6)];
    const walks=[];
    for(const [name,route] of Object.entries(paths))for(const stations of [route,[...route].reverse()]){
      const start=stations[0];
      await page.evaluate(pt=>{
        const t=__tactical,p=t.player;
        p.pos.set(...pt);p.vel.set(0,0,0);p.groundY=pt[1];p.onGround=true;p.jumpBuf=0;
        for(let i=0;i<5;i++)t.simulationStep(1/60);
      },start);
      await page.keyboard.down('w');
      const walk=await page.evaluate(stations=>{
        const t=__tactical,p=t.player,pts=[];
        for(const [x,y,z] of stations.slice(1)){
          p.yaw=Math.atan2(p.pos.x-x,p.pos.z-z);
          let count=0,high=p.pos.y,low=high,airborne=0;
          while(Math.hypot(x-p.pos.x,z-p.pos.z)>.13&&count++<420){
            t.simulationStep(1/60);high=Math.max(high,p.pos.y);low=Math.min(low,p.pos.y);
            if(!p.onGround)airborne++;
          }
          const ok=count<420&&Math.abs(p.pos.y-y)<.09&&airborne===0;
          pts.push({ok,at:p.pos.toArray().map(v=>Number(v.toFixed(3))),high,low,count,airborne});
          if(!ok)break;
          p.vel.set(0,0,0);
        }
        return pts;
      },stations);
      await page.keyboard.up('w');
      walks.push({name,start,walk});
      console.log(name,walk.map(v=>v.ok?'ok':v.at).join('/'));
    }
    await writeFile(resolve(out,'walks.json'),JSON.stringify({result,walks},null,2));
    const report=await page.evaluate(async()=>{
      const t=__tactical,box=t.scene.getObjectByName('classic-transport-ship');
      t.player.pos.set(-7.7,.0254,-52.2);t.player.yaw=-.75;t.player.pitch=-.1;
      t.player.vel.set(0,0,0);t.resume();
      for(let i=0;i<14;i++)await new Promise(requestAnimationFrame);
      t.pause();
      const stats=box.userData.reflectionStats();
      return {active:t.scene.getObjectByName('transport-refit').visible,reflections:stats,lighting:box.userData.rayLightingStatus()};
    });
    console.log('Reflections',JSON.stringify(report).slice(0,870));
    assert.equal(report.reflections.captureFailures,0);
    assert(report.reflections.frames>0);
    assert.equal(report.reflections.ray.active,process.argv.includes('--rays'));
    assert.equal(report.lighting.active,process.argv.includes('--rays'));
    assert(report.active);
    await page.screenshot({path:resolve(out,'flight-deck.png')});
    assert(walks.every(w=>w.walk.every(pt=>pt.ok)));
    if(process.argv.includes('--switch')){
      await page.evaluate(()=>{__tactical.resume();__tactical.quitMatchToLobby();});
      const stopped=await page.evaluate(()=>__tactical.scene.getObjectByName('transport-wet-reflections').userData.stats().frames);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(()=>__tactical.scene.getObjectByName('transport-wet-reflections').userData.stats().frames),stopped);
      await page.locator('[data-map="blacktown"]').first().click({timeout:9000});
      await page.locator('#startBtn').click({timeout:9000});
      await page.waitForFunction(()=>__tactical.mapState().id==='blacktown'&&__tactical.gameMenuState().state==='playing');
      assert(await page.evaluate(()=>{
        const t=__tactical;
        return !t.scene.getObjectByName('transport-refit')?.visible && !t.enemyManager.entryPatrols &&
          !t.scene.getObjectByName('transport-wet-reflections')?.visible && t.loopErrors()===0;
      }));
      console.log('PASS paused reflections and map switch');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS transport refit');
  }finally{await browser.close()}
}
await record();
