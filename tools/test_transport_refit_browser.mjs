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
      for(const name of ['palace-signage','xuanhai-enamel']){
        if(root.getObjectByName(name))throw Error('unexpected interior sign '+name);
      }
      for(const name of ['palace-panorama','xuanhai-sunset-panorama']){
        if(root.getObjectByName(name))throw Error('unexpected ocean inside theatre wall '+name);
      }
      const lettering=root.getObjectByName('transport-station-enamel').geometry.attributes.position;
      for(let i=0;i<lettering.count;i++)if(lettering.getY(i)<2)throw Error('unexpected hold or hatch sign');
      let triangles=0,meshes=0,interiorTriangles=0,interiorMeshes=0,wingTriangles=0,wingMeshes=0;
      const wings=['library','ascent','skydeck','theatre'];
      const wingDetail=Object.fromEntries(wings.map(name=>[name,0]));
      root.traverse(m=>{
        if(!m.isMesh)return;
        meshes++;
        const g=m.geometry;
        for(const a of Object.values(g.attributes))if(!a.array.every(Number.isFinite))throw Error(m.name);
        triangles+=(g.index?.count??g.attributes.position.count)*(m.count??1)/3;
      });
      root.getObjectByName('transport-palace').traverse(m=>{
        if(!m.isMesh)return;
        const count=(m.geometry.index?.count??m.geometry.attributes.position.count)*(m.count??1)/3;
        interiorMeshes++;interiorTriangles+=count;
        const part=m.parent.name.slice('palace-'.length);
        if(wings.includes(part))wingDetail[part]+=count;
        if(wings.some(name=>m.parent.name==='palace-'+name||m.name==='xuanhai-structure-'+name)){
          wingMeshes++;wingTriangles+=count;
        }
      });
      const state=t.mapState(),points=[
        [10.1,-7.70,41],[20.59,-7.70,41],[-10.1,-7.7,51.63],[-13.5,-11.15,41],
        [-13.5,-15.65,41],[0,-11.15,55],[0,-14.75,67.42],[15.4,-15.65,66.36],
        [20.75,-6.55,25.87],[10,-11.15,25.87],[-10,-11.15,27.42],[0,-15.65,27.42],
        [0,-15.65,41],[20.5,-15.65,41],[-10,-11.15,51.45],[10,-11.15,51.45],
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
      const light=root.getObjectByName('palace-suite-surface').material.uniforms;
      const atlas=light.lightAtlas.value?.image;
      return {visibility:[light.baked.value,atlas?.width,atlas?.height,light.rowStart.value],
        colliders:state.colliders,obstacles:state.obstacles,nodes:state.navNodes,triangles,meshes,interiorTriangles,interiorMeshes,wingTriangles,wingMeshes,wingDetail,distances,
        connected:nav.distance.filter(d=>d>=0).length,columns:nav.xs.length};
    });
    console.log(result);
    assert.deepEqual([result.colliders,result.obstacles],[2345,102]);
    assert(result.triangles-result.interiorTriangles<230000 && result.meshes-result.interiorMeshes<58);
    assert(result.interiorTriangles-result.wingTriangles<400000 && result.interiorMeshes-result.wingMeshes<34);
    // Separate per-room limits for the profiled seats, planters, coffered
    // ceiling and stair lamps. No new draws or additional collision meshes.
    for(const [room,budget] of Object.entries({theatre:83000,library:49000,skydeck:39000,ascent:21500})){
      assert(result.wingDetail[room]>0&&result.wingDetail[room]<=budget,room);
    }
    assert(result.wingTriangles<195000 && result.wingMeshes<=19);
    assert(result.distances.flat().every(n=>n>0));
    const [baked,atlasWidth,atlasHeight,offset]=result.visibility;
    assert(baked&&atlasWidth===1536&&atlasHeight>2496&&offset>0);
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
    const marble=(x,z)=>station(x,z,-15.65),gallery=(x,z)=>station(x,z,-11.15);
    paths.starboard=[station(20.75,11.63),station(20.75,25.87,-6.55),gallery(10,25.87),gallery(10,51.45)];
    paths.rose=[lower(-10,11.51),gallery(-10,27.42),marble(0,27.42),marble(0,41),marble(20.8,41)];
    paths.stateroom=[marble(20.65,41),marble(20.65,43.32),marble(16.95,43.32)];
    paths.portico=[gallery(-10,27.42),gallery(-10,51.45)];
    paths.bridge=[gallery(-10,51.45),gallery(10,51.45)];
    paths.balcony=[gallery(-10,30.38),gallery(10,30.38)];
    for(const s of [-1,1])paths['sweep'+s]=[gallery(s*3.76,51.45),marble(s*3.76,41),marble(0,41)];
    const floor=(x,z,h=0)=>[x,h-15.65,z+41];
    const middle=(x,z)=>floor(x,z,4.5),garden=(x,z)=>floor(x,z,7.95);
    paths.dawn=[middle(10.1,0),garden(20.59,0)];
    for(const s of [-1,1]){
      paths['return'+s]=[garden(20.59,0),garden(20.59,5.6*s),garden(10.1,5.6*s)];
      paths['skySide'+s]=[garden(s*10.1,-10.63),garden(s*10.1,10.63)];
      paths['skyEnd'+s]=[garden(-10.1,s*10.63),garden(10.1,s*10.63)];
      paths['theatre'+s]=[floor(s*8.79,9.9),floor(s*8.79,23.33),floor(0,23.33),floor(0,26.42,.9)];
      paths['box'+s]=[middle(s*8.79,10.59),middle(s*8.79,14.03)];
    }
    paths.reader=[floor(-10.08,0),floor(-13.5,0),floor(-13.5,2.5),floor(-20.38,2.5),middle(-20.38,-9.68),middle(-13.5,-9.68),middle(-13.5,10.6),middle(-17,10.6),middle(-17,14.03)];
    paths.stacks=[floor(-13.5,0),floor(-13.5,10.6),floor(-17,10.6),floor(-17,14.03)];
    paths.readingRoom=[middle(-10,0),middle(-13.5,0)];
    paths.circle=[middle(-17,14.03),middle(15.4,14.03),floor(15.4,25.36)];
    paths.skyApproach=[middle(10.04,-10.64),middle(10.04,10.71)];
    // A continuous walk from the cargo hold, up the grand stair and
    // around all four sides, returning to the landing through the other door.
    paths.skyTour=[lower(-10,11.51),gallery(-10,27.42),marble(0,27.42),floor(0,0),
      floor(3.76,0),middle(3.76,10.45),middle(10.1,10.45),middle(10.1,0),garden(20.59,0),
      garden(20.59,5.6),garden(10.1,5.6),garden(10.1,10.63),garden(-10.1,10.63),
      garden(-10.1,-10.63),garden(10.1,-10.63),garden(10.1,-5.6),garden(20.59,-5.6),garden(20.59,0)];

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
    // Exercise the normal frame loop as well as deterministic movement.
    // The sub-deck is hidden in exterior play and the marble target must
    // never remain bound or keep refreshing when back on deck.
    const stages=[];
    for(const [label,x,y,z,yaw,pitch] of [
      ['atrium',0,-15.65,30.91,Math.PI,.14],
      ['gallery',.24,-11.15,30.37,Math.PI,-.14],
      ['suite',10.92,-15.65,41,-Math.PI/2,-.023],
      ['vanity',15,-15.65,45.32,2.02,.07],
      ['ascent',9.95,-11.15,41,-Math.PI/2,.21],
      ['skydeck',.22,-7.7,30.35,Math.PI,-.27],
      ['garden',-10.15,-7.7,32.9,Math.PI,-.02],
      ['library',-14.55,-15.65,48.5,.347,.146],
      ['theatre',0,-11.15,56.16,Math.PI,-.177],
      ['stage',0,-14.75,67.42,0,.13],
      ['stalls-window',0,-15.65,51.38,Math.PI,.07],
      ['turned-away',0,-15.65,51.38,0,.07],
      ['lobby-window',0,-15.65,54.88,0,.23],
      ['upper-window',1.4825,-7.70,51.45,Math.PI,-.20],
      ['coaming',20.75,.0254,11.48,Math.PI,-.41],
    ]){
      const stage=await page.evaluate(async ([x,y,z,yaw,pitch])=>{
        const t=__tactical,p=t.player;
        p.pos.set(x,y,z);p.vel.set(0,0,0);p.yaw=yaw;p.pitch=pitch;p.onGround=true;p.groundY=y;
        t.resume();for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);t.pause();
        const room=t.scene.getObjectByName('xuanhai-atrium');
        const ship=t.scene.getObjectByName('classic-transport-ship');
        const visible=room.children.filter(o=>o.isGroup&&o.visible).map(o=>o.name);
        return {ship:ship.visible,room:room.visible,visible,stats:room.userData.mirrorStats(),
          restored:t.renderer.getRenderTarget()===null,loopErrors:t.loopErrors(),y:p.pos.y};
      },[x,y,z,yaw,pitch]);
      stages.push({label,...stage});
      assert.equal(stage.ship,label==='coaming');assert.equal(stage.room,!stage.ship);
      assert(stage.restored&&stage.loopErrors===0&&Math.abs(y-stage.y)<.04);
      const wing={vanity:'suite',garden:'skydeck',stage:'theatre','turned-away':'crown',
        'stalls-window':'theatre','lobby-window':'crown','upper-window':'skydeck'}[label]||label;
      if(label!=='coaming'&&label!=='atrium')assert(stage.visible.includes('palace-'+wing),label);
      if(label.endsWith('-window')){
        // The side entrances are outside the view from close to the glass.
        // Both rooms must still be drawn after the reflection pass.
        for(const part of ['theatre','crown','skydeck'])
          assert(stage.visible.includes('palace-'+part),label+' missing '+part);
      }
      if(label==='turned-away')assert(!stage.visible.includes('palace-theatre'));
      if(label==='theatre'){
        // Looking at the stage from the boxes, the hall is entirely behind us.
        assert(!stage.visible.includes('palace-crown'));
        assert.equal(stage.stats.captures,stages.at(-2).stats.captures);
      }
      if(label!=='coaming')assert(stage.stats.captures>0&&stage.stats.width<=768);
      await page.screenshot({path:resolve(out,label+'.png')});
    }
    console.log('Interior passes',stages.map(s=>s.stats.captures));
    assert.equal(stages[1].stats.faces,12);
    const lastInterior=stages.at(-2).stats;
    assert(lastInterior.portraits>stages[2].stats.portraits);
    assert.deepEqual(lastInterior,stages.at(-1).stats);
    await writeFile(resolve(out,'palace.json'),JSON.stringify(stages,null,2));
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
